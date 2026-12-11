// Tables « craft » de /data (forge-weights, forge-tier-gates, forge-tables), tirées du paquet de données de forge de
// tli-toolkit (data/forge/ss14-26452573/, voir son README.md : client SS14 build 26452573, patch 6435787). Appelé par
// scripts/datahub-seed.js (spec derive "forge") et par scripts/datahub-names.js (noms des lignes de forge-weights).
//
// Le paquet est indexé par nos propres ids d'affixes (affix-pools de SheF1k, snapshot ss14-v1) et nos chemins de type
// (item-kinds) : on ne fait que le remettre en lignes, sans rien recalculer.
//   forge-weights    : une ligne par chemin de type et côté (3 préfixe, 4 suffixe), id « 1.2.15.70-3 » ; affixes = une
//                      entrée par affixe (affixId, tier, group, forgeLevel, weight, library, valid), lignes à poids nul et
//                      inactives gardées comme dans le paquet.
//   forge-tier-gates : une ligne par palier (1 à 7) de la règle Basic du premier tirage ; l'exemple du README sur le palier 2.
//   forge-tables     : les 69 lignes des quatre tables de recette du client, id « config_cost_forgel-10000 ».
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'data', 'forge', 'ss14-26452573');
const BUILD = { client: 'SS14 Steam client', build: 26452573, patch: 6435787, exported: '2026-11-22' };
const SIDES = { 3: 'prefix', 4: 'suffix' };
const NOTES = 'CC0 1.0, credited to tli-toolkit. First-roll estimates derived from the SS14 client (build 26452573) by tli-toolkit. Blemish, unchanged and failed-addition outcomes, retries and occupied-slot replacement are not modelled; live server rates were not measured.';
const TABLE_KIND = { config_cost_forgel: 'cost', config_forge_precise_config: 'precise', config_forge_s13_organ_config: 'organ', config_forge_upgarde_config: 'upgrade' };

const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const pathCmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

function weightRows(src = read('forge-weights.ss14.json')) {
  const rows = [];
  for (const p of Object.keys(src.weights).sort(pathCmp)) {
    const cov = (src.coverage || {})[p] || {};
    for (const side of Object.keys(src.weights[p]).sort()) {
      const affixes = [];
      for (const [tier, groups] of Object.entries(src.weights[p][side])) {
        for (const [group, ids] of Object.entries(groups)) {
          for (const [affixId, r] of Object.entries(ids)) {
            affixes.push({ affixId: Number(affixId), tier: Number(tier), group: Number(group), forgeLevel: r.forgeLevel, weight: r.weight, library: r.library, valid: r.valid });
          }
        }
      }
      affixes.sort((a, b) => a.tier - b.tier || a.group - b.group || a.affixId - b.affixId);
      const basic = affixes.filter((a) => a.library === 1 && a.valid && a.weight > 0);
      rows.push({
        id: `${p}-${side}`, itemTypePath: p, kind: Number(p.split('.')[3]), side: Number(side), sideName: SIDES[side] || null,
        affixCount: affixes.length, basicPositive: basic.length, basicPositiveWeight: basic.reduce((n, a) => n + a.weight, 0),
        pathMatched: cov.matched ?? null,
        unmatched: (cov.unmatched || []).filter((u) => String(u.side) === side),
        affixes,
      });
    }
  }
  return rows;
}

function gateRows(src = read('tier-gates.json')) {
  return src.gates.map((g) => ({
    id: String(g.tier), tier: g.tier, mode: g.mode, basisPoints: g.basisPoints, scale: src.scale, library: src.library,
    levelBand: src.basicLevelBand, sides: src.sides,
    rule: g.mode === 1 ? `min(1, ${g.basisPoints} * n / ${src.scale}) of the remaining mass (n = eligible affixes at this tier and side)` : 'absorbs the remaining mass when the tier has an eligible affix',
    ...(src.example && src.example.tier === g.tier ? { example: src.example } : {}),
  }));
}

function recipeRows(src = read('forge-tables.json')) {
  const rows = [];
  for (const [table, list] of Object.entries(src)) {
    for (const [rowId, r] of Object.entries(list)) rows.push({ id: `${table}-${rowId}`, table, recipe: TABLE_KIND[table] || null, rowId: Number(rowId), ...r });
  }
  return rows;
}

// Appel du seed : load(dossier derived de tli-dps-calc, dossier tli-game-names) -> { id de table : lignes }.
function load() {
  const need = ['forge-weights.ss14.json', 'tier-gates.json', 'forge-tables.json'].filter((f) => !fs.existsSync(path.join(DIR, f)));
  if (need.length) return { missing: need.map((f) => path.join('data/forge/ss14-26452573', f)) };
  return { 'forge-weights': weightRows(), 'forge-tier-gates': gateRows(), 'forge-tables': recipeRows() };
}

module.exports = { load, weightRows, gateRows, recipeRows, DIR, BUILD, NOTES, SIDES };
