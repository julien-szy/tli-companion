// Complète notre copie des images de tlidb (server/public/tlidb/, non versionnée) avec toutes les images citées par
// les données du site : tables de /data (server/datahub-seed) et fichiers .json de server/public. Ne télécharge que
// ce qui manque, 4 à la fois, et met à jour tlidb/_manifest.json. Le serveur sert ensuite ces images lui-même
// (/image/...) ; une image absente donne une erreur 404 (plus de renvoi ailleurs).
// Usage : node scripts/mirror-tlidb-icons.js   (puis envoyer les nouveaux fichiers sur le serveur)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const out = path.join(root, 'server', 'public', 'tlidb');
const urls = new Set();
const scan = (s) => { for (const m of s.matchAll(/https:\/\/(?:cdn\.tlidb\.com|tlicompanion\.com\/tlidb)\/([\w./%-]+?\.(?:webp|png|jpg))/g)) urls.add(m[1]); };
const seed = path.join(root, 'server', 'datahub-seed');
for (const f of fs.readdirSync(seed)) {
  const p = path.join(seed, f);
  scan(f.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(p)).toString() : fs.readFileSync(p, 'utf8'));
}
const pub = path.join(root, 'server', 'public');
// Chemins déjà relatifs (« /tlidb/… ») : pages système (tlidb-sections), tob-icons.json (pièces Vorax, organes)…
// Sauf ceux que le serveur renvoie vers un nouveau chemin (server/tlidb-icons.json).
const moved = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'server', 'tlidb-icons.json'), 'utf8')); } catch { return {}; } })();
const scanLocal = (s) => { for (const m of s.matchAll(/["(]\/tlidb\/([\w./%-]+?\.(?:webp|png|jpg))/g)) if (!Object.prototype.hasOwnProperty.call(moved, decodeURIComponent(m[1]))) urls.add(m[1]); };
for (const f of fs.readdirSync(pub).filter((x) => x.endsWith('.json'))) { const s = fs.readFileSync(path.join(pub, f), 'utf8'); scan(s); scanLocal(s); }
const sections = path.join(pub, 'tlidb-sections');
if (fs.existsSync(sections)) for (const f of fs.readdirSync(sections).filter((x) => x.endsWith('.json'))) { const s = fs.readFileSync(path.join(sections, f), 'utf8'); scan(s); scanLocal(s); }

// Pactspirits (pactprog) et objets de base du serveur ; une adresse déplacée compte sous son nouveau chemin.
const prog = path.join(pub, 'pactprog');
if (fs.existsSync(prog)) for (const f of fs.readdirSync(prog).filter((x) => x.endsWith('.json'))) { const s = fs.readFileSync(path.join(prog, f), 'utf8'); scan(s); scanLocal(s); }
for (const f of ['goods_seed.json', 'item_names_seed.json', 'loot_pacts.json']) scan(fs.readFileSync(path.join(root, 'server', f), 'utf8'));
for (const u of [...urls]) { const to = moved[decodeURIComponent(u)]; if (to) { urls.delete(u); urls.add(to); } }

const manifestFile = path.join(out, '_manifest.json');
let manifest = {};
try { manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')); } catch { /* première fois */ }
const todo = [...urls].filter((u) => !u.includes('..') && !fs.existsSync(path.join(out, decodeURIComponent(u))));
console.log(`${urls.size} images citées, ${todo.length} à télécharger`);

let ok = 0, failed = 0;
async function one(u) {
  try {
    const r = await fetch('https://cdn.tlidb.com/' + u, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const file = path.join(out, decodeURIComponent(u));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    manifest[decodeURIComponent(u)] = { bytes: buf.length };
    ok++;
  } catch (e) { failed++; console.error('échec', u, e.message); }
}
(async () => {
  const queue = todo.slice();
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
  fs.writeFileSync(manifestFile, JSON.stringify(manifest));
  console.log(`${ok} téléchargées, ${failed} en échec`);
})();
