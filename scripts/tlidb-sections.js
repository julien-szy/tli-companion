#!/usr/bin/env node
// Sections « systèmes du jeu » de tlidb (craft, corrosion, rituels, greffes, boussoles, cartes du destin…) lues dans
// notre copie locale (scripts/tlidb-mirror.js), sans requête vers tlidb.
//
//   node scripts/tlidb-sections.js           toutes les sections de SECTIONS
//   node scripts/tlidb-sections.js Craft     une seule
//
// Chaque page tlidb est faite d'onglets ; chaque onglet a un tableau (en-têtes + lignes) ou une liste de cartes
// (icône, nom, texte). Écrit server/public/tlidb-sections/<slug>.json et index.json.
// Données du jeu (© XD Inc.) via tlidb.com : fichiers du site, crédités, jamais dans l'API CC0.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Sections des menus de tlidb qui ne sont pas déjà des types de /data (compétences, héros, talents, légendaires, pactes).
const SECTIONS = ['Craft', 'Corrosion', 'Blending_Rituals', 'Graft', 'TOWER_Sequence', 'Destiny', 'Ethereal_Prism', 'Compass',
  'Probe', 'Season_Compass', 'Netherrealm', 'Void_Chart', 'Confusion_Card_Library', 'Memory_Revival', 'Nether_Kings_Divinity',
  'Path_of_the_Brave', 'Path_of_Progression', 'Follower', 'Tip'];
const MIRROR = path.join(__dirname, '..', 'data', 'tlidb-mirror', 'en', 'pages');
const OUT = path.join(__dirname, '..', 'server', 'public', 'tlidb-sections');
const fileOf = (slug) => path.join(MIRROR, slug.replace(/[<>:"/\\|?*%]/g, (c) => '~' + c.charCodeAt(0).toString(16)) + '.html.gz');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', times: '×' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
// Texte d'un bout de HTML : <br> -> saut de ligne, balises retirées, espaces resserrés.
const text = (h) => decode(String(h).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
  .split('\n').map((l) => l.replace(/[ \t\r]+/g, ' ').trim()).filter(Boolean).join('\n');
const tlidbImg = (src) => (src ? src.replace('https://cdn.tlidb.com/', '/tlidb/') : null);
// Premier lien interne d'un bout de HTML (slug tlidb), pour relier nos fiches.
const linkOf = (h) => { const m = /href="(?![a-z]+:|\/|#)([^"#?]+)"/i.exec(h); return m ? decode(m[1]) : null; };

// Découpe en blocs <div …> équilibrés à partir d'une position (le HTML de tlidb est bien formé).
function divAt(html, start) {
  const re = /<div\b|<\/div>/gi;
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return html.slice(start, re.lastIndex);
  }
  return html.slice(start);
}

function parseTable(t) {
  const head = [...((/<thead>([\s\S]*?)<\/thead>/i.exec(t) || [])[1] || '').matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((m) => text(m[1]));
  const body = (/<tbody>([\s\S]*?)<\/tbody>/i.exec(t) || [])[1] || t;
  const rows = [];
  for (const r of body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
    if (!cells.length) continue;
    const row = { c: cells.map(text) };
    const img = /<img[^>]+src="([^"]+)"/i.exec(r[1]);
    if (img) row.img = tlidbImg(img[1]);
    const ln = linkOf(r[1]);
    if (ln) row.link = ln;
    const mid = /data-modifier-id="(\d+)"/.exec(r[1]);
    if (mid) row.mod = mid[1];
    const tier = /class="tier tier(\d+)"/.exec(r[1]);
    if (tier) row.tier = +tier[1];
    rows.push(row);
  }
  return { type: 'table', head, rows };
}

// Une carte (icône, nom, texte, lignes d'effets).
function parseCard(blk) {
  const img = /<img[^>]+src="([^"]+)"/i.exec(blk);
  const body = /<div class="flex-grow-1[^"]*">([\s\S]*)<\/div>\s*<\/div>\s*$/i.exec(blk);
  const inner = body ? body[1] : blk;
  const cut = inner.search(/<div/i);
  const name = text(cut >= 0 ? inner.slice(0, cut) : inner);
  const desc = cut >= 0 ? text(inner.slice(cut)) : '';
  if (!name && !desc) return null;
  return { name, text: desc, ...(img ? { img: tlidbImg(img[1]) } : {}), ...(linkOf(inner) ? { link: linkOf(inner) } : {}) };
}

// Retire les onglets imbriqués (ils sont lus à part).
function stripNested(pane) {
  let out = pane;
  for (;;) {
    const m = /<div id="[^"]+" class="tab-pane/i.exec(out.slice(1));
    if (!m) return out;
    const at = m.index + 1;
    out = out.slice(0, at) + out.slice(at + divAt(out, at).length);
  }
}

// Morceaux d'un onglet, dans l'ordre : tableaux et listes de cartes, chacun titré par l'en-tête de carte qui le précède.
function partsOf(pane) {
  const heads = [...pane.matchAll(/<div class="card-header"[^>]*>([\s\S]*?)<\/div>/gi)].map((m) => ({ at: m.index, t: text(m[1]).replace(/\s*\/\s*\d+\s*$/, '') }));
  const titleAt = (i) => { let t = null; for (const h of heads) if (h.at < i) t = h.t; return t; };
  const found = [];
  for (const m of pane.matchAll(/<table[\s\S]*?<\/table>/gi)) { const p = parseTable(m[0]); if (p.rows.length) found.push({ at: m.index, p }); }
  let skipTo = -1;
  for (const m of pane.matchAll(/<div class="row row-cols[^"]*">/gi)) {
    if (m.index < skipTo) continue;
    const blk = divAt(pane, m.index);
    skipTo = m.index + blk.length;
    const items = [...blk.matchAll(/<div class="d-flex border-top rounded">/gi)].map((c) => parseCard(divAt(blk, c.index))).filter(Boolean);
    if (items.length) found.push({ at: m.index, p: { type: 'cards', items } });
  }
  found.sort((x, y) => x.at - y.at);
  return found.map((f) => ({ ...(titleAt(f.at) ? { title: titleAt(f.at) } : {}), ...f.p }));
}

function parsePage(html, slug) {
  const title = text((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html) || [])[1] || '') || slug.replace(/_/g, ' ');
  const tabs = [];
  const names = new Map([...html.matchAll(/<a class="nav-link[^"]*"[^>]*href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => [m[1], text(m[2]).replace(/\s*\/\s*\d+\s*$/, '')]));
  const panes = [...html.matchAll(/<div id="([^"]+)" class="tab-pane[^"]*"/gi)];
  if (!panes.length) {
    // Page sans onglets : tout le contenu est un seul onglet.
    const at = html.search(/<div class="page-content/i);
    const main = at >= 0 ? divAt(html, at) : html;
    const parts = partsOf(main);
    if (parts.length) tabs.push({ id: slug, title: parts[0].title || title, parts });
  }
  for (const m of panes) {
    const pane = stripNested(divAt(html, m.index));
    const title2 = names.get(m[1]) || text((/<div class="card-header">([\s\S]*?)<\/div>/i.exec(pane) || [])[1] || '').replace(/\s*\/\s*\d+\s*$/, '') || m[1];
    const parts = partsOf(pane);
    if (!parts.length) {
      // Onglet de texte (aide, règles) : ses paragraphes.
      const body = text(pane.replace(/<form[\s\S]*?<\/form>/gi, '').replace(/<div class="card-header">[\s\S]*?<\/div>/i, ''));
      if (body) parts.push({ type: 'text', text: body });
    }
    // Le titre d'un morceau égal à celui de l'onglet ne sert à rien.
    for (const x of parts) if (x.title === title2) delete x.title;
    // Tableaux qui se suivent avec les mêmes colonnes (Craft : un tableau par famille d'objets) : un seul tableau.
    for (let i = parts.length - 1; i > 0; i--) {
      const a = parts[i - 1], b = parts[i];
      if (a.type === 'table' && b.type === 'table' && a.title === b.title && a.head.join('|') === b.head.join('|') && a.head.length) { a.rows.push(...b.rows); parts.splice(i, 1); }
    }
    if (parts.length) tabs.push({ id: m[1], title: title2, parts });
  }
  return { slug, title, tabs };
}

if (require.main === module) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  fs.mkdirSync(OUT, { recursive: true });
  const idxFile = path.join(OUT, 'index.json');
  const idx = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : [];
  for (const slug of only.length ? only : SECTIONS) {
    let html;
    try { html = zlib.gunzipSync(fs.readFileSync(fileOf(slug))).toString('utf8'); } catch { console.log('pas dans la copie :', slug); continue; }
    const p = parsePage(html, slug);
    fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(p));
    const count = (t) => t.parts.reduce((a, x) => a + (x.rows ? x.rows.length : x.items ? x.items.length : 1), 0);
    const entry = { slug, title: p.title, tabs: p.tabs.map((t) => ({ id: t.id, title: t.title, n: count(t) })) };
    const i = idx.findIndex((x) => x.slug === slug);
    if (i >= 0) idx[i] = entry; else idx.push(entry);
    console.log(slug.padEnd(24), p.tabs.map((t) => `${t.title} (${t.parts.map((x) => (x.title ? x.title + ':' : '') + (x.rows ? x.rows.length : x.items ? x.items.length : 'txt')).join(',')})`).join(' · '));
  }
  const keep = idx.filter((x) => SECTIONS.includes(x.slug)).sort((a, b) => SECTIONS.indexOf(a.slug) - SECTIONS.indexOf(b.slug));
  fs.writeFileSync(idxFile, JSON.stringify(keep));
}
module.exports = { parsePage, SECTIONS };
