// Table dérivée « slates » pour /data (appelé par scripts/datahub-seed.js, spec « derive » de datahub-sources.json) :
//   - les 11 tablettes légendaires de tli-dps-calc (data/derived/slates.json), recopiées telles quelles (mêmes ids, mêmes
//     champs : shapeIds, influenceIds, limit, slots[{ slot, filterIds, talentIds }]) ;
//   - les 36 tablettes de Divinité ordinaires (6 dieux x 6 formes, god-slate de tli-game-names) : kind « god » ;
//   - les 3 tablettes du Nether King (nether-slate de tli-game-names) : kind « nether ».
//
// Ids : ceux du jeu. Légendaires = UniqueItmId (1001…1012) ; ordinaires = BaseId 2600GS (260001…260506) ; Nether King =
// BaseId 394004…394006. Aucun recouvrement : un id désigne une seule tablette.
//
// Rien n'est deviné. Nos sources ne disent PAS quels talents chaque emplacement (fixe, cœur, marqué) d'une tablette
// ordinaire ou du Nether King peut tirer, ni la qualité d'un emplacement : ces lignes n'ont donc pas de « slots » et portent
// la note « no-slot-pools ». (Les 36 talents du dieu 7 « New God » sont les pools des légendaires — filtres 1, 3, 6, 10 —
// pas ceux des tablettes ordinaires ; les 119 du dieu 8 sont ceux du Nether King, sans lien vers une tablette.)
//
// Les noms (texte du jeu, pas sous CC0) restent dans names.json (datahub-names.js) : ici seulement des numéros.
const fs = require('fs');
const path = require('path');

const SHAPES = ['Z1', 'Z2', 'L1', 'L2', 'O1', 'T1'];
const NETHER_TYPES = ['judgment', 'contamination', 'banishment'];
const cellsOf = (x) => (x.cells || []).map((c) => ({ r: c.r, c: c.c }));

// Codes de notes (libellés publics dans server/datahub-labels.json, notes) :
//   no-slot-pools  nos sources n'ont pas la liste des talents que chaque emplacement de cette tablette peut tirer
function derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations }) {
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
    add({ id: Number(x.id), kind: 'god', god, shape, cells: cellsOf(x), notes: ['no-slot-pools'] });
  }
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
      notes: ['no-slot-pools'],
    });
  }
  return { slates: out };
}

function load(shefDerived, gameNamesDir) {
  const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const need = [path.join(shefDerived, 'slates.json')];
  const gn = gameNamesDir ? ['god-slate', 'nether-slate', 'talent-tree', 'board-locations'].map((f) => path.join(gameNamesDir, `${f}.json`)) : [];
  const missing = [...need, ...gn].filter((f) => !fs.existsSync(f));
  if (!gameNamesDir) missing.push('tli-game-names');
  if (missing.length) return { missing };
  return derive({ legendary: rd(need[0]), godSlates: rd(gn[0]), netherSlates: rd(gn[1]), talentTrees: rd(gn[2]), boardLocations: rd(gn[3]) });
}

module.exports = { derive, load };
