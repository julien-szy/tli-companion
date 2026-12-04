// Niveau de craft de chaque famille d'affixe (Basic / Advanced / Ultimate Pre-fix ou Suffix) pour les badges B, A, U
// de la visionneuse de builds (/b, /v). Lit les tables Craft et Graft de notre copie (server/public/tlidb-sections/) ;
// la famille d'un affixe est son id sans les deux derniers chiffres (= « family » des mods du code TOB).
// Écrit server/public/craft-levels.json : { B: [familles], A: [...], U: [...] }.
// Usage : node scripts/craft-levels.js
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'server', 'public');
const level = (t) => (/^Basic /.test(t) ? 'B' : /^Advanced /.test(t) ? 'A' : /^Ultimate /.test(t) ? 'U' : null);
const fam = new Map();
for (const f of ['Craft', 'Graft']) {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, 'tlidb-sections', `${f}.json`), 'utf8'));
  for (const t of j.tabs || []) for (const p of t.parts || []) for (const r of p.rows || []) {
    if (!r.mod || !r.c) continue;
    const L = level(String(r.c[2] || ''));
    if (L) fam.set(Math.floor(+r.mod / 100), L);
  }
}
const out = { B: [], A: [], U: [] };
for (const [k, L] of [...fam].sort((a, b) => a[0] - b[0])) out[L].push(k);
fs.writeFileSync(path.join(DIR, 'craft-levels.json'), JSON.stringify(out));
console.log(`craft-levels.json : ${fam.size} familles (B ${out.B.length}, A ${out.A.length}, U ${out.U.length})`);
