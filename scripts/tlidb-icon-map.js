// Table des chemins d'images tlidb qui ont changé (server/tlidb-icons.json) : tlidb a déplacé ses images
// (« UI/Textures/S15Gameplay/… » -> « UIV2/S15Gameplay/… », « UI/Textures/Common/Icon/UI/Textures/… » -> « UIV2/Common/… »,
// tailles 128 -> 112…). Nos données citent encore les anciens chemins : l'image n'est ni dans notre copie
// (server/public/tlidb/) ni sur cdn.tlidb.com à cette adresse.
// Pour chaque chemin cité par nos données qui n'est pas dans notre copie, on cherche le même nom de fichier (taille à
// part) parmi les images de notre copie, puis parmi celles que citent les pages de tlidb (data/tlidb-mirror, en et cn).
// Le serveur (server.js, /tlidb/…) et les fiches (datahub-entities.js) s'en servent ; un chemin sans équivalent reste tel quel.
// Usage : node scripts/tlidb-icon-map.js   (après une mise à jour de data/tlidb-mirror ou des données)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'server', 'public');
const local = path.join(pub, 'tlidb');
const rel = (p) => p.split(path.sep).join('/');

// Chemins cités par nos données (comme mirror-tlidb-icons.js, plus les pages système et les objets).
const cited = new Set();
const scan = (s) => {
  for (const m of s.matchAll(/https:\/\/cdn\.tlidb\.com\/([\w./%'()-]+?\.(?:webp|png|jpg))/g)) cited.add(decodeURIComponent(m[1]));
  for (const m of s.matchAll(/["(]\/tlidb\/([\w./%'()-]+?\.(?:webp|png|jpg))/g)) cited.add(decodeURIComponent(m[1]));
};
const readAny = (p) => (p.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(p)).toString() : fs.readFileSync(p, 'utf8'));
const seed = path.join(root, 'server', 'datahub-seed');
if (fs.existsSync(seed)) for (const f of fs.readdirSync(seed)) scan(readAny(path.join(seed, f)));
for (const f of fs.readdirSync(pub).filter((x) => x.endsWith('.json'))) scan(fs.readFileSync(path.join(pub, f), 'utf8'));
for (const d of ['tlidb-sections', 'pactprog']) {
  const p = path.join(pub, d);
  if (fs.existsSync(p)) for (const f of fs.readdirSync(p).filter((x) => x.endsWith('.json'))) scan(fs.readFileSync(path.join(p, f), 'utf8'));
}
for (const f of ['goods_seed.json', 'item_names_seed.json']) scan(fs.readFileSync(path.join(root, 'server', f), 'utf8'));

// Images connues : notre copie, puis celles que citent les pages tlidb.
const key = (p) => path.basename(p).toLowerCase().replace(/_(64|108|112|128|160|256)(?=\.\w+$)/, '');
const known = new Map();
const addKnown = (p, prio) => { const k = key(p); const cur = known.get(k); if (!cur || prio < cur.prio) known.set(k, { p, prio }); };
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else if (/\.(webp|png|jpg)$/.test(f.name)) addKnown(rel(path.relative(local, p)), 0);
  }
})(local);
const localSet = new Set([...known.values()].map((x) => x.p));
for (const lang of ['en', 'cn']) {
  const dir = path.join(root, 'data', 'tlidb-mirror', lang, 'pages');
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    const h = readAny(path.join(dir, f));
    for (const m of h.matchAll(/https:\/\/cdn\.tlidb\.com\/([\w./%'()-]+?\.(?:webp|png|jpg))/g)) addKnown(decodeURIComponent(m[1]), 1);
  }
}

const map = {};
let same = 0, fixed = 0;
const rest = [];
for (const c of [...cited].sort()) {
  if (localSet.has(c) || fs.existsSync(path.join(local, c))) { same++; continue; }
  const k = known.get(key(c));
  if (k && k.p !== c) { map[c] = k.p; fixed++; } else rest.push(c);
}
// Avec --cdn : les autres sont vérifiés sur cdn.tlidb.com (HEAD) ; une image absente y est cherchée sous le chemin UIV2.
const v2 = (c) => (c.startsWith('UI/Textures/Common/Icon/UI/Textures/') ? 'UIV2/Common/Icon/UI/Textures/' + c.slice(36) : c.startsWith('UI/Textures/') ? 'UIV2/' + c.slice(12) : null);
const head = async (u) => { try { return (await fetch('https://cdn.tlidb.com/' + encodeURI(u), { method: 'HEAD', signal: AbortSignal.timeout(20000) })).ok; } catch { return false; } };
(async () => {
  let cdnOk = 0, viaV2 = 0, dead = 0;
  if (process.argv.includes('--cdn')) {
    const q = [...rest];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (q.length) {
        const c = q.shift();
        if (await head(c)) { cdnOk++; continue; }
        const alt = v2(c);
        if (alt && await head(alt)) { map[c] = alt; viaV2++; } else dead++;
      }
    }));
  } else {
    // Sans réseau : la règle UIV2 seulement si le chemin n'est pas déjà connu ailleurs (garde la table de la dernière vérification).
    try { const old = JSON.parse(fs.readFileSync(path.join(root, 'server', 'tlidb-icons.json'), 'utf8')); for (const c of rest) if (old[c]) { map[c] = old[c]; viaV2++; } } catch { /* première fois */ }
  }
  fs.writeFileSync(path.join(root, 'server', 'tlidb-icons.json'), JSON.stringify(map));
  console.log(`${cited.size} images citées : ${same} dans notre copie, ${fixed} retrouvées sous un autre chemin (nom de fichier), ${viaV2} par la règle UIV2, ${cdnOk} sur le cdn telles quelles, ${dead} introuvables${process.argv.includes('--cdn') ? '' : ' (sans --cdn : non vérifiées)'}`);
})();
