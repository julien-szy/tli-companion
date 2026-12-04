// Pactspirits : relit la page de chaque pactspirit dans notre copie de tlidb (data/tlidb-mirror, voir tlidb-mirror.js)
// et écrit server/public/pactprog/<slug>.json + index.json (nom anglais en minuscules -> slug).
// Par pactspirit : aperçu, nœuds du pacte (icône, nom, effet, anneau), effet de chaque palier (Upgrade Reward, 1 à 6).
// Données : tlidb.com (crédité sur la page, comme skillprog) ; jamais mises sous CC0.
// Dans les lignes, les nombres mis en avant par tlidb sont entre \u0001 (comme skillprog). Les Destiny Slots n'ont sur
// tlidb que des marqueurs ($+P1$%) : remplacés par « +# » (la valeur dépend du destin installé).
// Usage : node scripts/pactspirits-tlidb.js
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PAGES = path.join(__dirname, '..', 'data', 'tlidb-mirror', 'en', 'pages');
const OUT = path.join(__dirname, '..', 'server', 'public', 'pactprog');

const ent = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
// HTML d'un effet -> lignes de texte ; <span class="text-mod">n</span> -> \u0001n\u0001.
function lines(html) {
  let h = html.replace(/<small class="description">[\s\S]*?<\/small>/g, '');
  h = h.replace(/\\n/g, '<br>').replace(/\$([+-]?)[a-z]*\d+\$/gi, (m, s) => `\u0001${s || ''}#\u0001`);
  h = h.replace(/<span class="text-mod">([\s\S]*?)<\/span>/g, (m, x) => `\u0001${x.replace(/<[^>]+>/g, '')}\u0001`);
  h = h.replace(/<br\s*\/?>|<\/div>/g, '\n').replace(/<[^>]+>/g, '');
  return ent(h).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
const RING = { 'Inner ring effect': 'inner', 'Mid ring effect': 'mid', 'Outer ring effect': 'outer', Destiny: 'destiny' };
const icon = (u) => (u || '').replace('https://cdn.tlidb.com/', '/tlidb/');

function parse(s) {
  const h1 = /<h1>([\s\S]*?)<\/h1>/.exec(s);
  if (!h1 || !s.includes('class="pactspirit_bg"')) return null;
  const name = ent(h1[1].trim());
  const card = s.slice(s.indexOf('class="pactspirit_bg"'), s.indexOf('<div class="row row-cols-1 row-cols-lg-3 g-2 mt-3">'));
  const tags = [...card.matchAll(/<span class="btn btn-sm btn-secondary mb-1">([\s\S]*?)<\/span>/g)].map((m) => ent(m[1].trim()));
  const pic = /class="text-center icon pactspirit[^"]*" style="background-image: url\('([^']+)'\)/.exec(card);
  const desc = /<div data-src="des_effect">([\s\S]*?)<\/div>/.exec(card);
  const point = /<div data-src="point">([\s\S]*?)<\/div>/.exec(card);
  // Nœuds : une carte par point du pacte (data-level = numéro du point).
  const nodes = [];
  const grid = s.slice(s.indexOf('<div class="row row-cols-1 row-cols-lg-3 g-2 mt-3">'), s.indexOf('<table class="table">'));
  for (const m of grid.matchAll(/<img src="([^"]+)"[^>]*data-id="(\d+)" data-level="(\d+)"[^>]*\/><\/div>\s*<div class="flex-grow-1 ms-2"><div>([\s\S]*?)<\/div>([\s\S]*?)<div class="ring">([\s\S]*?)<\/div><\/div>/g)) {
    const ring = ent(m[6].trim());
    nodes.push({ point: +m[3], id: +m[2], name: ent(m[4].trim()), icon: icon(m[1]), lines: lines(m[5]), ring: RING[ring] || ring || null });
  }
  // Paliers : tableau « Upgrade Reward » (lv, effet).
  const tiers = [];
  const tbl = s.slice(s.indexOf('<table class="table">'), s.indexOf('</table>', s.indexOf('<table class="table">')));
  for (const m of tbl.matchAll(/<tr><td>(\d+)<td>([\s\S]*?)(?=<tr>|<\/tbody>)/g)) tiers.push({ tier: +m[1], lines: lines(m[2]) });
  return { name, tags, icon: icon(pic && pic[1]), desc: desc ? lines(desc[1]) : [], point: point ? lines(point[1]).join(' ') : null, nodes, tiers };
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));
  const index = {};
  let n = 0;
  for (const f of fs.readdirSync(PAGES).sort()) {
    const s = zlib.gunzipSync(fs.readFileSync(path.join(PAGES, f))).toString('utf8');
    if (!s.includes('class="pactspirit_bg"')) continue;
    const p = parse(s);
    if (!p || !p.nodes.length) continue;
    const slug = f.replace(/\.html\.gz$/, '');
    const key = p.name.toLowerCase();
    if (index[key]) continue; // même nom sur deux pages : la première suffit
    index[key] = slug;
    p.source = { site: 'tlidb.com', url: `https://tlidb.com/en/${slug.replace(/~([0-9a-f]{2})/g, (m, x) => encodeURIComponent(String.fromCharCode(parseInt(x, 16))))}` };
    fs.writeFileSync(path.join(OUT, slug + '.json'), JSON.stringify(p));
    n++;
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
  console.log(`${n} pactspirits -> ${path.relative(process.cwd(), OUT)}`);
}
main();
