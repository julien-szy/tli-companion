#!/usr/bin/env node
// Copie locale complète de tlidb.com (pages HTML), pour ne plus dépendre du site : craft, corrosion, objets,
// compétences, héros, cartes, boussoles… tout ce qui est lié depuis l'accueil, page par page.
//
//   node scripts/tlidb-mirror.js            parcourt le site (reprend là où il s'était arrêté)
//   node scripts/tlidb-mirror.js --lang cn  la version chinoise (dossier à part)
//   node scripts/tlidb-mirror.js --refresh  relit aussi les pages déjà copiées
//   node scripts/tlidb-mirror.js --stats    ce qui est déjà copié, par section
//
// Écrit data/tlidb-mirror/<lang>/pages/<slug>.html.gz + index.json (slug -> statut, titre, date, liens).
// Une requête à la fois, 400 ms entre deux, User-Agent identifié ; robots.txt de tlidb : « Allow: / ».
// Les textes et images restent ceux du jeu (© XD Inc.) via tlidb : copie de travail locale, jamais publiée telle quelle
// ni mise sous CC0 ; les tables qu'on en tire sont créditées comme le reste (builddata, skillprog, goods).
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const LANG = arg('--lang') || 'en';
const ORIGIN = 'https://tlidb.com';
const UA = { 'User-Agent': 'TLI Companion (tlicompanion.com) - build planner sync' };
const DIR = path.join(__dirname, '..', 'data', 'tlidb-mirror', LANG);
const PAGES = path.join(DIR, 'pages');
const INDEX = path.join(DIR, 'index.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(PAGES, { recursive: true });

// Nom de fichier sûr pour un slug (les slugs ont des « % », des « : »…).
const fileOf = (slug) => path.join(PAGES, (slug || '_home').replace(/[<>:"/\\|?*%]/g, (c) => '~' + c.charCodeAt(0).toString(16)) + '.html.gz');
const index = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : {};
const saveIndex = () => { fs.writeFileSync(INDEX + '.tmp', JSON.stringify(index)); fs.renameSync(INDEX + '.tmp', INDEX); };

// Liens internes d'une page : /<lang>/<slug>, sans ancre ni paramètres.
function linksOf(html) {
  const out = new Set();
  // /en/Slug (menus) ou Slug tout court (liens relatifs dans les pages) ; pas les liens externes, ancres ni fichiers.
  const re = new RegExp(`href="(?:/${LANG}/|(?![a-z]+:|/|#|\\.))([^"#?]*)`, 'gi');
  for (const m of html.matchAll(re)) {
    let s = m[1].replace(/&amp;/g, '&').replace(/^\.\//, '');
    if (!s || /\.(css|js|ico|png|webp|jpg|svg|json|xml)$/i.test(s) || s.includes('/')) continue;
    try { s = decodeURIComponent(s); } catch { /* garde tel quel */ }
    if (!/^(Help|Login|Logout|Register|Search)\b/i.test(s)) out.add(s);
  }
  return [...out];
}
const titleOf = (html) => ((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html) || [])[1] || (/<title>([^<]*)/.exec(html) || [])[1] || '').replace(/<[^>]+>/g, '').trim();

if (process.argv.includes('--stats')) {
  const by = {};
  for (const [s, v] of Object.entries(index)) { const k = v.status === 200 ? 'ok' : `http ${v.status}`; by[k] = (by[k] || 0) + 1; }
  let bytes = 0;
  for (const f of fs.readdirSync(PAGES)) bytes += fs.statSync(path.join(PAGES, f)).size;
  const known = new Set(Object.keys(index));
  for (const v of Object.values(index)) for (const l of v.links || []) known.add(l);
  console.log({ lang: LANG, pages: Object.keys(index).length, ...by, connues: known.size, restantes: known.size - Object.keys(index).length, Mo: +(bytes / 1e6).toFixed(1) });
  process.exit(0);
}

(async () => {
  const refresh = process.argv.includes('--refresh');
  const done = new Set(refresh ? [] : Object.keys(index).filter((s) => index[s].status === 200 || index[s].status === 404));
  const queue = [''];
  const seen = new Set(queue);
  // Reprise : toutes les pages déjà connues (copiées ou vues en lien) repartent dans la file.
  for (const [s, v] of Object.entries(index)) { if (!seen.has(s)) { seen.add(s); queue.push(s); } for (const l of v.links || []) if (!seen.has(l)) { seen.add(l); queue.push(l); } }
  let n = 0, fails = 0;
  const t0 = Date.now();
  while (queue.length) {
    const slug = queue.shift();
    let html = null, status = 0;
    if (done.has(slug)) {
      // déjà copiée : on relit le fichier pour suivre ses liens (pages ajoutées depuis)
      try { html = zlib.gunzipSync(fs.readFileSync(fileOf(slug))).toString('utf8'); status = 200; } catch { done.delete(slug); }
    }
    if (!done.has(slug)) {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch(`${ORIGIN}/${LANG}/${encodeURIComponent(slug).replace(/%2F/g, '/')}`, { headers: UA, signal: AbortSignal.timeout(45000) });
          status = res.status;
          if (status === 429 || status >= 500) { await sleep(30000 * (attempt + 1)); continue; }
          html = status === 200 ? await res.text() : null;
          break;
        } catch { await sleep(5000 * (attempt + 1)); }
      }
      await sleep(400);
      if (html) fs.writeFileSync(fileOf(slug), zlib.gzipSync(html));
      else fails++;
      index[slug] = { status, at: new Date().toISOString(), ...(html ? { title: titleOf(html) } : {}) };
      n++;
    }
    if (html) {
      const links = linksOf(html);
      index[slug].links = links;
      for (const l of links) if (!seen.has(l)) { seen.add(l); queue.push(l); }
    }
    if (n && n % 10 === 0 && !done.has(slug)) saveIndex();
    if (n && n % 50 === 0 && !done.has(slug)) {
      const rate = n / ((Date.now() - t0) / 1000);
      console.log(`${n} lues · ${queue.length} en file · ${fails} en échec · ~${Math.round(queue.length / rate / 60)} min restantes`);
    }
  }
  saveIndex();
  console.log(`fini : ${n} pages lues cette fois, ${fails} en échec, ${Object.keys(index).length} dans la copie (${DIR})`);
})().catch((e) => { saveIndex(); console.error(e); process.exit(1); });
