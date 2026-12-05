// Niveau de craft de chaque famille d'affixe (Basic / Advanced / Ultimate Pre-fix ou Suffix) pour les badges B, A, U
// de la visionneuse de builds (/b, /v). Lit les tables Craft et Graft de notre copie (server/public/tlidb-sections/) ;
// la famille d'un affixe est son id sans les deux derniers chiffres (= « family » des mods du code TOB).
// Écrit server/public/craft-levels.json : { B: [familles], A: [...], U: [...], n: { famille: lignes } }. n ne garde que
// les familles dont l'affixe fait plusieurs lignes en jeu (« Shadow Quantity +2 » puis « +15% additional Shadow
// Damage ») : la visionneuse s'en sert pour retrouver quelle ligne est quel mod.
// Usage : node scripts/craft-levels.js
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'server', 'public');
// Seulement les pools de craft (« Basic Pre-fix », « Ultimate Suffix »…) : pas les séquences TOWER (« Advanced Sequence 1|4|5|7 »).
const level = (t) => { const m = /^(Basic|Advanced|Ultimate) (Pre-fix|Suffix)$/.exec(t); return m ? m[1][0] : null; };
const fam = new Map();
const lines = new Map();
for (const f of ['Craft', 'Graft']) {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, 'tlidb-sections', `${f}.json`), 'utf8'));
  for (const t of j.tabs || []) for (const p of t.parts || []) for (const r of p.rows || []) {
    if (!r.mod || !r.c) continue;
    const L = level(String(r.c[2] || ''));
    if (!L) continue;
    const f = Math.floor(+r.mod / 100);
    fam.set(f, L);
    const n = String(r.c[0] || '').split('\n').filter((x) => x.trim()).length;
    if (n > 1) lines.set(f, Math.max(lines.get(f) || 0, n));
  }
}
const out = { B: [], A: [], U: [], n: {} };
for (const [k, L] of [...fam].sort((a, b) => a[0] - b[0])) out[L].push(k);
for (const [k, n] of [...lines].sort((a, b) => a[0] - b[0])) out.n[k] = n;
fs.writeFileSync(path.join(DIR, 'craft-levels.json'), JSON.stringify(out));
console.log(`craft-levels.json : ${fam.size} familles (B ${out.B.length}, A ${out.A.length}, U ${out.U.length}, sur plusieurs lignes ${lines.size})`);
