// Recale les icônes de nos objets sur celles de tlidb (server/public/tlidb-sections, lues depuis notre copie de tlidb).
// Nos données d'objets (data/items_seed_en.json pour l'app, server/goods_seed.json et server/item_names_seed.json pour le
// site) ont gardé d'anciennes images : tlidb a corrigé des icônes inversées (ex. Sinful Plunder Compass (Artifact) et
// Transgression Plunder Compass, l'une rouge l'autre bleue) et donné aux astrolabes leurs propres images (UI_AstroCompass_…).
// Pour chaque objet dont le nom est dans une section tlidb avec une seule image, on prend l'image de tlidb si son NOM
// DE FICHIER diffère du nôtre (un simple changement de dossier, UI/ -> UIV2/, est réglé par scripts/tlidb-icon-map.js).
// Les icônes copiées sur notre serveur (tlicompanion.com/icons/…) restent : elles sont choisies à la main.
// Usage : node scripts/seed-icons-tlidb.js           corrige les trois fichiers
//         node scripts/seed-icons-tlidb.js --check   liste les écarts sans rien écrire (code 1 s'il y en a)
// Après une correction : npx electron scripts/bundleicons.js (images intégrées à l'app).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CDN = 'https://cdn.tlidb.com/';
const FILES = [
  { file: path.join(ROOT, 'data', 'items_seed_en.json'), indent: 2 },
  { file: path.join(ROOT, 'server', 'goods_seed.json') },
  { file: path.join(ROOT, 'server', 'item_names_seed.json'), pairs: true }, // { id: [nom, image] }
];

// Nom anglais -> image tlidb (adresse cdn), pour les noms qui n'ont qu'une image dans les sections.
function tlidbIcons(dir = path.join(ROOT, 'server', 'public', 'tlidb-sections')) {
  const seen = new Map();
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    if (typeof v.name === 'string' && typeof v.img === 'string' && /\.(webp|png|jpg)$/.test(v.img)) {
      const img = v.img.startsWith('/tlidb/') ? CDN + v.img.slice(7) : v.img;
      if (img.startsWith(CDN)) (seen.get(v.name) || seen.set(v.name, new Set()).get(v.name)).add(img);
    }
    Object.values(v).forEach(walk);
  };
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'index.json')) walk(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const out = new Map();
  for (const [name, set] of seen) if (set.size === 1) out.set(name, [...set][0]);
  return out;
}

const fileName = (u) => u.split('/').pop().toLowerCase();

// Écarts : [{ id, name, from, to }] pour une liste d'objets { id, name, img }.
function iconFixes(items, icons) {
  const out = [];
  for (const it of items) {
    const to = icons.get(it.name);
    if (!to || !it.img || !it.img.startsWith(CDN)) continue;
    if (fileName(it.img) !== fileName(to)) out.push({ id: String(it.id), name: it.name, from: it.img, to });
  }
  return out;
}

const rows = (data, pairs) => (pairs
  ? Object.entries(data).map(([id, v]) => ({ id, name: v[0], img: v[1], set: (u) => { v[1] = u; } }))
  : data.items.map((x) => ({ id: x.id, name: x.name_en, img: x.img, set: (u) => { x.img = u; } })));

function run({ check = false, log = console.log } = {}) {
  const icons = tlidbIcons();
  let total = 0;
  for (const f of FILES) {
    if (!fs.existsSync(f.file)) continue;
    const data = JSON.parse(fs.readFileSync(f.file, 'utf8'));
    const list = rows(data, f.pairs);
    const fixes = iconFixes(list, icons);
    total += fixes.length;
    for (const x of fixes) log(`${path.relative(ROOT, f.file)}  ${x.id}  ${x.name}  ${x.from.split('/').pop()} -> ${x.to.split('/').pop()}`);
    if (check || !fixes.length) continue;
    const byId = new Map(fixes.map((x) => [x.id, x.to]));
    for (const r of list) if (byId.has(String(r.id))) r.set(byId.get(String(r.id)));
    fs.writeFileSync(f.file, JSON.stringify(data, null, f.indent));
  }
  return total;
}

module.exports = { tlidbIcons, iconFixes };

if (require.main === module) {
  const check = process.argv.includes('--check');
  const n = run({ check });
  console.log(n ? `${n} icône(s) ${check ? 'à corriger' : 'corrigée(s)'}` : 'icônes conformes à tlidb');
  if (check && n) process.exitCode = 1;
}
