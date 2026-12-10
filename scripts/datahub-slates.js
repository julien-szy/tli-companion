// Table dérivée « slates » pour /data (appelé par scripts/datahub-seed.js, spec « derive » de datahub-sources.json) :
//   - les 11 tablettes légendaires de tli-dps-calc (data/derived/slates.json), recopiées telles quelles (mêmes ids, mêmes
//     champs : shapeIds, influenceIds, limit, slots[{ slot, filterIds, talentIds }]) ;
//   - les 36 tablettes de Divinité ordinaires (6 dieux x 6 formes, god-slate de tli-game-names) : kind « god » ;
//   - les 3 tablettes du Nether King (nether-slate de tli-game-names) : kind « nether » ;
//   - leurs pools de talents (slate-pools.json de tli-dps-calc, voir plus bas).
//
// Ids : ceux du jeu. Légendaires = UniqueItmId (1001…1012) ; ordinaires = BaseId 2600GS (260001…260506) ; Nether King =
// BaseId 394004…394006. Aucun recouvrement : un id désigne une seule tablette.
//
// Pools (tli-dps-calc data/derived/slate-pools.json, CC0, d'après la table du jeu dropfilter_sys_selector_talent) :
//   - tablette de dieu : pools.{ micro, medium, legendaryMedium }.{ <arbre> : [ids de talents] }, les 5 arbres du dieu
//     (le sien et ses 4 classes), ids à 8 chiffres de la table talents. Les mêmes pour les 6 formes d'un dieu (le fichier
//     ne les distingue pas). Niveaux = lignes 1003 / 1002 / 1001 du sélecteur.
//   - Nether King : pools.{ 801, 802, 803, 805 } (catégorie de talent ; lignes 2005…2002), les mêmes pour les 3 types.
//     Les ids sans ligne dans talents sont gardés et listés dans missingTalentIds (90000216 en SS14).
// Toujours inconnu (notes) : quel emplacement (fixe, cœur, marqué) et quelle qualité de tablette tirent dans quel niveau
// ou quelle catégorie ; la catégorie 804 (Ultimate) n'est dans aucun filtre. Rien n'est deviné.
// (Les 36 talents du dieu 7 « New God » sont les pools des légendaires — filtres 1, 3, 6, 10.)
//
// Formes retirées du Nether King (« Nether King's Broken Divinity: … », 394001…394003) : objets de base-items du même type
// d'objet que les tablettes du Nether King, mais absents de nether-slate (plus dans le jeu). Gardées comme lignes
// historiques : kind « nether », type (par le « kind » de l'objet, comme les tablettes vivantes), retired: true, sans
// cases ni pools (pas dans nos sources), note « retired ».
//
// Les noms (texte du jeu, pas sous CC0) restent dans names.json (datahub-names.js) : ici seulement des numéros.
const fs = require('fs');
const path = require('path');

const SHAPES = ['Z1', 'Z2', 'L1', 'L2', 'O1', 'T1'];
const NETHER_TYPES = ['judgment', 'contamination', 'banishment'];
const cellsOf = (x) => (x.cells || []).map((c) => ({ r: c.r, c: c.c }));

const TIERS = ['micro', 'medium', 'legendaryMedium'];
const NK_CATEGORIES = ['801', '802', '803', '804', '805'];

// Codes de notes (libellés publics dans server/datahub-labels.json, notes ; doc dans /api) :
//   no-slot-pools            pas de pool pour cette tablette dans nos sources
//   pool-slot-link-unknown   les pools sont donnés par niveau (dieu) ou par catégorie (Nether King) ; quel emplacement
//                            (fixe, cœur, marqué) et quelle qualité de tablette tirent dans lequel n'est pas dans nos sources
//   category-804-not-in-pools  la catégorie 804 (Ultimate du Nether King) n'est dans aucun filtre de butin
//   talent-missing           un id de pool n'a pas de ligne dans talents (gardé, listé dans missingTalentIds)
//   retired                  forme retirée du jeu, gardée comme ligne historique (retired: true)
// Formes retirées du Nether King : [{ id, type }] (voir plus haut). Le type vient du « kind » de l'objet, relié au type
// des tablettes vivantes par leurs propres lignes de base-items.
function retiredNether(baseItems, netherSlates) {
  if (!Array.isArray(baseItems) || !baseItems.length) return [];
  const items = new Map(baseItems.map((b) => [String(b.id), b]));
  const live = new Set(netherSlates.map((x) => String(x.id)));
  const typeOf = new Map();
  const itemTypes = new Set();
  for (const x of netherSlates) {
    const b = items.get(String(x.id));
    if (!b) continue;
    itemTypes.add(b.type);
    typeOf.set(b.kind, x.type);
  }
  return baseItems
    .filter((b) => itemTypes.has(b.type) && !live.has(String(b.id)) && typeOf.has(b.kind))
    .map((b) => ({ id: Number(b.id), type: typeOf.get(b.kind) }))
    .sort((a, b) => a.id - b.id);
}

function derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations, pools, talents, baseItems }) {
  const known = new Set((talents || []).map((t) => Number(t.id)));
  const missingIn = (ids) => (talents ? [...new Set(ids)].filter((i) => !known.has(i)).sort((a, b) => a - b) : []);
  const ids = (a, what) => {
    if (!Array.isArray(a) || !a.every((i) => Number.isInteger(i))) throw new Error(`slates : pool ${what} pas une liste d'ids`);
    return a.slice();
  };
  // Pools d'un dieu : niveaux connus, arbres du dieu seulement (le premier chiffre de l'arbre est le dieu).
  const godPools = (god) => {
    const g = pools && pools.gods && pools.gods[String(god)];
    if (!g) return null;
    const out = {};
    for (const [tier, trees] of Object.entries(g)) {
      if (!TIERS.includes(tier)) throw new Error(`slates : niveau de pool inconnu ${tier} (dieu ${god})`);
      out[tier] = {};
      for (const [tree, list] of Object.entries(trees)) {
        if (String(tree)[0] !== String(god)) throw new Error(`slates : arbre ${tree} hors du dieu ${god}`);
        out[tier][tree] = ids(list, `${god}.${tier}.${tree}`);
      }
    }
    return out;
  };
  const nkPools = (() => {
    const n = pools && pools.netherKing;
    if (!n) return null;
    const out = {};
    for (const [cat, list] of Object.entries(n)) {
      if (!NK_CATEGORIES.includes(String(cat))) throw new Error(`slates : catégorie Nether King inconnue ${cat}`);
      out[cat] = ids(list, `netherKing.${cat}`);
    }
    return out;
  })();
  const out = legendary.map((r) => ({ ...r }));
  const seen = new Set(out.map((r) => String(r.id)));
  const add = (r) => {
    if (seen.has(String(r.id))) throw new Error(`slates : id en double ${r.id}`);
    seen.add(String(r.id));
    out.push(r);
  };
  // Dieu de la tablette = numéro d'arbre de talents du dieu (talent-tree, kind « god » : 1 Might… 6 Machines), le même que
  // le champ god de la table talents. Vérifié par le nom : « Goddess of Hunting's Divinity » <-> « Goddess of Hunting ».
  const gods = new Map((talentTrees || []).filter((t) => t.kind === 'god').map((t) => [Number(t.id), t.name]));
  for (const x of godSlates) {
    const god = Number(x.god && x.god.god);
    const shape = x.god && x.god.shape;
    if (!gods.has(god)) throw new Error(`slates : dieu inconnu ${god} pour ${x.id}`);
    if (x.name && !String(x.name).startsWith(gods.get(god))) throw new Error(`slates : ${x.id} « ${x.name} » ne correspond pas au dieu ${god} (${gods.get(god)})`);
    if (!SHAPES.includes(shape)) throw new Error(`slates : forme inconnue ${shape} pour ${x.id}`);
    const gp = godPools(god);
    const miss = gp ? missingIn(Object.values(gp).flatMap((t) => Object.values(t).flat())) : [];
    add({
      id: Number(x.id), kind: 'god', god, shape, cells: cellsOf(x),
      ...(gp ? { pools: gp, ...(miss.length ? { missingTalentIds: miss } : {}) } : {}),
      notes: gp ? ['pool-slot-link-unknown', ...(miss.length ? ['talent-missing'] : [])] : ['no-slot-pools'],
    });
  }
  const nkMissing = nkPools ? missingIn(Object.values(nkPools).flat()) : [];
  const loc = new Map((boardLocations || []).map((b) => [Number(b.id), b]));
  for (const x of netherSlates) {
    if (!NETHER_TYPES.includes(x.type)) throw new Error(`slates : type de Nether King inconnu ${x.type} pour ${x.id}`);
    const a = x.anchors || {};
    const anchors = (a.anchors || []).map(Number);
    for (const id of anchors) if (!loc.has(id)) throw new Error(`slates : case du plateau inconnue ${id} pour ${x.id}`);
    add({
      id: Number(x.id), kind: 'nether', type: x.type, cells: cellsOf(x),
      // Cases du plateau où la tablette peut se poser (board-locations : rangée, colonne, niveau requis).
      anchors: anchors.map((id) => ({ id, r: loc.get(id).row, c: loc.get(id).col, level: loc.get(id).level })),
      defaultAnchor: a.default != null ? Number(a.default) : null,
      ...(nkPools ? { pools: nkPools, ...(nkMissing.length ? { missingTalentIds: nkMissing } : {}) } : {}),
      notes: nkPools
        ? ['pool-slot-link-unknown', ...(nkPools['804'] ? [] : ['category-804-not-in-pools']), ...(nkMissing.length ? ['talent-missing'] : [])]
        : ['no-slot-pools'],
    });
  }
  for (const x of retiredNether(baseItems, netherSlates)) add({ id: x.id, kind: 'nether', type: x.type, retired: true, notes: ['retired'] });
  return { slates: out };
}

function load(shefDerived, gameNamesDir) {
  const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const need = ['slates', 'slate-pools', 'talents'].map((f) => path.join(shefDerived, `${f}.json`));
  const gn = gameNamesDir ? ['god-slate', 'nether-slate', 'talent-tree', 'board-locations'].map((f) => path.join(gameNamesDir, `${f}.json`)) : [];
  const missing = [...need, ...gn].filter((f) => !fs.existsSync(f));
  if (!gameNamesDir) missing.push('tli-game-names');
  if (missing.length) return { missing };
  return derive({
    legendary: rd(need[0]), pools: rd(need[1]), talents: rd(need[2]),
    godSlates: rd(gn[0]), netherSlates: rd(gn[1]), talentTrees: rd(gn[2]), boardLocations: rd(gn[3]),
    baseItems: fs.existsSync(path.join(gameNamesDir, 'base-items.json')) ? rd(path.join(gameNamesDir, 'base-items.json')) : null,
  });
}

module.exports = { derive, load, retiredNether };
