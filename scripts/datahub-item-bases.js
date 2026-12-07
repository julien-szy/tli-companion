// Tables dérivées des bases d'objets pour /data (appelé par scripts/datahub-seed.js, spec « derive » de datahub-sources.json) :
//   item-kinds         un genre d'objet par ligne (numéro de genre = 4e élément du chemin de type, ex. 32 pour 1.1.5.32) :
//                      catégorie, emplacements, chemins de type, réserve d'affixes (affix-pools), lignes de craft du fichier
//                      du jeu (gear-lines), nombre de bases, genres qui portent le même nom anglais.
//   item-base-details  une base par ligne (même id que item-bases) : genre, chemin de type, emplacements en clair, nom connu
//                      ou non, autres ids du même nom, références présentes à la fois dans implicitRefs et baseAttributes,
//                      et des notes (codes) qui disent ce que nos données n'ont PAS pour cette base.
//
// Entrées : data/derived de tli-dps-calc (item-bases.json, affix-pools.json) et tli-game-names (gear-kind, gear-lines,
// base-items, gear-base). Rien n'est deviné : pas de cycle de vie (ancienne / prédéfinie / spéciale / fabricable), pas
// d'association main principale / main secondaire, pas d'actions de craft : ces données ne sont dans aucun de ces fichiers.
// Les noms (texte du jeu, pas sous CC0) restent dans names.json : ici seulement des numéros et des booléens.
const fs = require('fs');
const path = require('path');

// Numéro d'emplacement de item-bases -> nom de gear-base (vérifié sur toutes les bases présentes dans les deux : 100 %).
const SLOT_NAMES = { 1: 'head', 2: 'main_hand', 3: 'off_hand', 4: 'chest', 5: 'necklace', 6: 'ring1', 7: 'ring2', 8: 'belt', 9: 'gloves', 10: 'boots' };
const WEAPON_CATEGORY = 1; // 2e élément du chemin de type : 1 armes, 2 armures, 3 boucliers, 4 bijoux

const typePath = (b) => (Array.isArray(b.types) ? b.types.join('.') : null);
const kindOf = (b) => (Array.isArray(b.types) && b.types.length >= 4 ? b.types[3] : null);
const hasRefs = (b) => (b.baseAttributes || []).length > 0 || (b.implicitRefs || []).length > 0;

// Codes de notes (doc publique dans datahub-labels.json, notes) :
//   no-name                 aucun nom anglais dans les tables de noms du jeu
//   no-fixed-refs           baseAttributes et implicitRefs vides
//   no-weapon-stats         arme sans objet weapon
//   kind-has-no-fixed-refs  aucune base de ce genre n'a de baseAttributes ni d'implicitRefs (le genre entier, pas cette base)
//   same-name-has-fixed-refs une autre base du même nom anglais en a
//   ref-in-both-lists       un même numéro est dans implicitRefs et dans baseAttributes (sharedRefs) : une ou deux
//                           applications en jeu, nos données ne le disent pas
//   no-affix-pool           pas de ligne dans affix-pools pour ce chemin de type
//   kind-craft-lines-empty  le fichier du jeu donne pour ce genre une liste de lignes de craft vide
function derive({ bases, pools, gearKinds, gearLines, baseItems, gearBase }) {
  const poolPaths = new Set((pools || []).map((p) => typePath(p)));
  const gk = new Map((gearKinds || []).map((k) => [Number(k.id), k]));
  const lines = new Map((gearLines || []).map((l) => [Number(l.kind != null ? l.kind : l.id), l]));
  const nameOf = new Map();
  for (const src of [baseItems || [], gearBase || []]) for (const x of src) if (x && x.name && !nameOf.has(String(x.id))) nameOf.set(String(x.id), x.name);
  const nm = (id) => nameOf.get(String(id)) || null;

  // Genres : bases et chemins de type de chaque genre, genres de même nom anglais.
  const byKind = new Map();
  for (const b of bases) {
    const k = kindOf(b);
    if (k == null) continue;
    if (!byKind.has(k)) byKind.set(k, []);
    byKind.get(k).push(b);
  }
  const kindIds = [...new Set([...gk.keys(), ...byKind.keys()])].sort((a, b) => a - b);
  const kindsByName = new Map();
  for (const k of kindIds) {
    const n = gk.get(k) && gk.get(k).name;
    if (n) kindsByName.set(n, [...(kindsByName.get(n) || []), k]);
  }
  const craftLinesOf = (k) => {
    const l = lines.get(k);
    return l ? { prefix: (l.prefix || []).length, suffix: (l.suffix || []).length } : null;
  };
  const kinds = kindIds.map((k) => {
    const g = gk.get(k) || {};
    const list = byKind.get(k) || [];
    const paths = [...new Set(list.map(typePath))].sort();
    const shared = g.name ? kindsByName.get(g.name).filter((x) => x !== k) : [];
    return {
      id: k,
      category: g.category != null ? g.category : (list[0] ? list[0].types[1] : null),
      slots: Array.isArray(g.slots) ? g.slots : [],
      typePaths: paths,
      affixPools: paths.filter((p) => poolPaths.has(p)),
      craftLines: craftLinesOf(k),
      bases: list.length,
      basesWithFixedRefs: list.filter(hasRefs).length,
      basesWithWeaponStats: list.filter((b) => b.weapon).length,
      ...(shared.length ? { sameNameKinds: shared } : {}),
    };
  });
  const kindRow = new Map(kinds.map((k) => [k.id, k]));

  const byName = new Map();
  for (const b of bases) {
    const n = nm(b.id);
    if (n) byName.set(n, [...(byName.get(n) || []), b]);
  }
  const details = bases.map((b) => {
    const k = kindOf(b);
    const p = typePath(b);
    const kr = kindRow.get(k) || {};
    const n = nm(b.id);
    const same = n ? byName.get(n).filter((x) => x.id !== b.id) : [];
    const ia = new Set(b.baseAttributes || []);
    const shared = (b.implicitRefs || []).filter((x) => ia.has(x));
    const slots = (b.slots || []).map((s) => SLOT_NAMES[s] || String(s));
    const notes = [];
    if (!n) notes.push('no-name');
    if (!hasRefs(b)) {
      notes.push('no-fixed-refs');
      if (!kr.basesWithFixedRefs) notes.push('kind-has-no-fixed-refs');
      if (same.some(hasRefs)) notes.push('same-name-has-fixed-refs');
    }
    if (Array.isArray(b.types) && b.types[1] === WEAPON_CATEGORY && !b.weapon) notes.push('no-weapon-stats');
    if (shared.length) notes.push('ref-in-both-lists');
    if (!poolPaths.has(p)) notes.push('no-affix-pool');
    if (kr.craftLines && !kr.craftLines.prefix && !kr.craftLines.suffix) notes.push('kind-craft-lines-empty');
    return {
      id: b.id,
      kind: k,
      typePath: p,
      slots,
      offHandSlot: slots.includes('off_hand'),
      requiredLevel: b.requiredLevel,
      named: !!n,
      affixPool: poolPaths.has(p) ? p : null,
      ...(same.length ? { sameNameIds: same.map((x) => x.id).sort((a, c) => a - c) } : {}),
      ...(shared.length ? { sharedRefs: shared } : {}),
      notes,
    };
  });
  return { 'item-kinds': kinds, 'item-base-details': details };
}

// Lit les fichiers et renvoie les lignes d'une table dérivée, ou null s'il manque une entrée (avec la raison).
function load(shefDerived, gameNamesDir) {
  const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const need = [path.join(shefDerived, 'item-bases.json'), path.join(shefDerived, 'affix-pools.json')];
  const gn = gameNamesDir ? ['gear-kind', 'gear-lines', 'base-items', 'gear-base'].map((f) => path.join(gameNamesDir, `${f}.json`)) : [];
  const missing = [...need, ...gn].filter((f) => !fs.existsSync(f));
  if (!gameNamesDir) missing.push('tli-game-names');
  if (missing.length) return { missing };
  return derive({
    bases: rd(need[0]), pools: rd(need[1]),
    gearKinds: rd(gn[0]), gearLines: rd(gn[1]), baseItems: rd(gn[2]), gearBase: rd(gn[3]),
  });
}

module.exports = { derive, load, SLOT_NAMES };
