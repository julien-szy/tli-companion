// Table « talents » (/data) : lignes de tli-dps-calc (data/derived/talents.json) telles quelles, plus un drapeau
// « inactive » sur les nœuds d'arbre qui ne sont pas dans le jeu (appelé par scripts/datahub-seed.js, spec « annotate »).
//
// Règle (rien n'est listé à la main) : un talent d'arbre est inactif quand
//   - son id est un id d'arbre à 8 chiffres TTCCRRxx (TT arbre, CC colonne, RR rangée) en colonne 8 ou 9 ;
//   - sa porte de points (gate) est 21 ou plus : les arbres en jeu s'arrêtent à 18 points (le cœur à 24 n'est pas un
//     nœud de colonne) ;
//   - il n'est dans aucun pool de tablette de dieu ni du Nether King (slate-pools.json de tli-dps-calc).
// Les filtres des tablettes légendaires (slates.json, filtres 2, 4 et 9 : listes larges, jusqu'à 2097 ids) les
// contiennent : ils ne comptent pas ici. Les valeurs brutes des effets (champs a / b / d du jeu) ne sont dans aucune de
// nos sources : la règle ne peut pas les lire.
const INACTIVE_COLUMNS = [8, 9];
const MIN_GATE = 21;
// Recoupé le 2026-12-11 avec talents-late-columns.json du paquet de forge de tli-toolkit (client SS14 build 26452573) :
// mêmes 172 ids, mêmes colonnes et portes de points (90 en colonne 8, 82 en colonne 9).
const REASON = 'Tree column 8-9 (21/24-point gate): live talent trees stop at 18 points, and no god or Nether King slate pool contains it. The same 172 ids are listed as catalogue rows the live board omits by tli-toolkit (SS14 client build 26452573).';

const columnOf = (id) => (/^\d{8}$/.test(String(id)) ? Math.floor(Number(id) / 10000) % 100 : null);

// Tous les ids de talents des pools de tablettes (dieux : niveau -> arbre -> ids ; Nether King : catégorie -> ids).
function poolIds(pools) {
  const out = new Set();
  const walk = (v) => {
    if (Array.isArray(v)) { for (const x of v) if (Number.isInteger(x)) out.add(x); else walk(x); }
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  };
  walk(pools && pools.gods);
  walk(pools && pools.netherKing);
  return out;
}

function annotate(talents, pools) {
  if (!pools || !pools.gods) throw new Error('talents : slate-pools.json sans pools de dieux');
  const inPool = poolIds(pools);
  let n = 0;
  const rows = talents.map((t) => {
    const col = columnOf(t.id);
    if (col == null || !INACTIVE_COLUMNS.includes(col) || !(Number(t.gate) >= MIN_GATE) || inPool.has(Number(t.id))) return t;
    n++;
    return { ...t, inactive: true, inactiveReason: REASON };
  });
  return { rows, inactive: n };
}

module.exports = { annotate, columnOf, poolIds, REASON };
