// Table dérivée slates (scripts/datahub-slates.js) : légendaires de tli-dps-calc recopiées telles quelles, tablettes de dieu
// et du Nether King de tli-game-names. Données synthétiques, puis (si ../tli-dps-calc et ../tli-game-names sont là, ou
// SHEF1K_DIR / TLI_GAME_NAMES) les vraies données. Lancé par npm test.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { derive, load } = require('../scripts/datahub-slates');
const { rowsOf } = require('../scripts/datahub-seed');

const legendary = [
  { id: 1002, shapeIds: [2011], influenceIds: [3001, 3002], limit: 4, slots: [{ slot: 1, filterIds: [1], talentIds: [700925, 700926] }] },
  { id: 1001, shapeIds: [2010], influenceIds: [1001], limit: 3, slots: [] },
];
const talentTrees = [{ id: '3', kind: 'god', name: 'Goddess of Knowledge' }, { id: '31', kind: 'class', name: 'Magister' }];
const godSlates = [{ id: '260201', name: "Goddess of Knowledge's Divinity", cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }], god: { god: 3, shape: 'Z1' } }];
const boardLocations = [{ id: '1010', row: 0, col: 2, level: 90 }, { id: '1230', row: 5, col: 3, level: 90 }];
const netherSlates = [{ id: '394006', name: "Nether King's Divinity: Banishment", cells: [{ r: 0, c: 2 }], type: 'banishment', anchors: { anchors: [1010, 1230], default: 1230 } }];

const out = derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations }).slates;
const by = Object.fromEntries(out.map((r) => [r.id, r]));
// Légendaires : mêmes lignes, mêmes champs, même ordre, en tête.
assert.deepStrictEqual(out.slice(0, 2), legendary);
// Tablette de dieu : dieu = arbre de talents, forme, cases, pas de pools (note).
assert.deepStrictEqual(by[260201], { id: 260201, kind: 'god', god: 3, shape: 'Z1', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }], notes: ['no-slot-pools'] });
assert.ok(!('slots' in by[260201]));
// Nether King : type, cases du plateau (rangée, colonne, niveau), case par défaut.
assert.deepStrictEqual(by[394006].anchors, [{ id: 1010, r: 0, c: 2, level: 90 }, { id: 1230, r: 5, c: 3, level: 90 }]);
assert.strictEqual(by[394006].defaultAnchor, 1230);
assert.deepStrictEqual(by[394006].notes, ['no-slot-pools']);
// Avec les pools (slate-pools.json) : par niveau et par arbre (dieu), par catégorie (Nether King) ; ids sans talent gardés.
const pools = {
  gods: { 3: { micro: { 30: [30010300], 31: [31010100] }, medium: { 30: [30020300] }, legendaryMedium: { 31: [31040300] } } },
  netherKing: { 801: [90000000], 803: [90000100], 805: [90000215, 90000216] },
};
const synthTalents = [30010300, 31010100, 30020300, 31040300, 90000000, 90000100, 90000215].map((id) => ({ id }));
const withPools = Object.fromEntries(derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations, pools, talents: synthTalents }).slates.map((r) => [r.id, r]));
assert.deepStrictEqual(withPools[260201].pools, { micro: { 30: [30010300], 31: [31010100] }, medium: { 30: [30020300] }, legendaryMedium: { 31: [31040300] } });
assert.deepStrictEqual(withPools[260201].notes, ['pool-slot-link-unknown']);
assert.ok(!('missingTalentIds' in withPools[260201]));
assert.deepStrictEqual(withPools[394006].pools['805'], [90000215, 90000216]);
assert.deepStrictEqual(withPools[394006].missingTalentIds, [90000216]);
assert.deepStrictEqual(withPools[394006].notes, ['pool-slot-link-unknown', 'category-804-not-in-pools', 'talent-missing']);
assert.deepStrictEqual(withPools[1002], legendary[0]);
// Erreurs : arbre d'un autre dieu, niveau ou catégorie inconnus.
assert.throws(() => derive({ legendary, godSlates, netherSlates: [], talentTrees, boardLocations, pools: { gods: { 3: { micro: { 40: [1] } } } } }), /hors du dieu/);
assert.throws(() => derive({ legendary, godSlates, netherSlates: [], talentTrees, boardLocations, pools: { gods: { 3: { huge: { 30: [1] } } } } }), /niveau/);
assert.throws(() => derive({ legendary, godSlates: [], netherSlates, talentTrees, boardLocations, pools: { netherKing: { 806: [1] } } }), /catégorie/);
// Erreurs : dieu dont le nom ne colle pas, id en double, case du plateau inconnue.
assert.throws(() => derive({ legendary, godSlates: [{ ...godSlates[0], name: "God of War's Divinity" }], netherSlates: [], talentTrees, boardLocations }), /ne correspond pas/);
assert.throws(() => derive({ legendary, godSlates: [{ ...godSlates[0], id: '1001' }], netherSlates: [], talentTrees, boardLocations }), /en double/);
assert.throws(() => derive({ legendary, godSlates: [], netherSlates: [{ ...netherSlates[0], anchors: { anchors: [9999] } }], talentTrees, boardLocations }), /inconnue/);
// Format de la base : une ligne par id.
assert.strictEqual(rowsOf(out, { id: 'slates' }).length, 4);
console.log('datahub-slates (synthétique) OK');

// Vraies données, si les dossiers voisins sont là.
const ROOT = path.join(__dirname, '..');
const SHEF = process.env.SHEF1K_DIR || path.join(ROOT, '..', 'tli-dps-calc');
const GN = process.env.TLI_GAME_NAMES || path.join(ROOT, '..', 'tli-game-names');
const real = (dir) => [dir, path.join(ROOT, '..', '..', '..', '..', path.basename(dir))].find((d) => fs.existsSync(d));
const shef = real(SHEF);
const gn = real(GN);
if (!shef || !gn) { console.log('datahub-slates (vraies données) : ../tli-dps-calc ou ../tli-game-names absent, sauté'); process.exit(0); }
const derived = path.join(shef, 'data', 'derived');
const res = load(derived, gn);
assert.ok(!res.missing, `entrées absentes : ${res.missing}`);
const rows = res.slates;
const src = JSON.parse(fs.readFileSync(path.join(derived, 'slates.json'), 'utf8'));
// Les 11 légendaires inchangées.
assert.strictEqual(src.length, 11);
assert.deepStrictEqual(rows.slice(0, 11), src);
// 36 tablettes de dieu (6 dieux x 6 formes) et 3 du Nether King.
const gods = rows.filter((r) => r.kind === 'god');
const nether = rows.filter((r) => r.kind === 'nether');
assert.strictEqual(gods.length, 36);
assert.strictEqual(nether.length, 3);
assert.strictEqual(rows.length, 50);
for (let g = 1; g <= 6; g++) assert.deepStrictEqual(gods.filter((r) => r.god === g).map((r) => r.shape).sort(), ['L1', 'L2', 'O1', 'T1', 'Z1', 'Z2']);
assert.deepStrictEqual(nether.map((r) => r.type).sort(), ['banishment', 'contamination', 'judgment']);
for (const r of [...gods, ...nether]) {
  assert.ok(r.cells.length >= 3, `${r.id} : cases`);
  assert.ok(!('slots' in r));
  assert.ok(r.pools, `${r.id} : pools`);
  assert.ok(r.notes.includes('pool-slot-link-unknown') && !r.notes.includes('no-slot-pools'), `${r.id} : notes`);
}
// Pools des dieux : 3 niveaux x 5 arbres par dieu (30 arbres), 883 ids, les mêmes pour les 6 formes d'un dieu.
const poolSrc = JSON.parse(fs.readFileSync(path.join(derived, 'slate-pools.json'), 'utf8'));
let godIds = 0;
const treesSeen = new Set();
for (let g = 1; g <= 6; g++) {
  const rs = gods.filter((r) => r.god === g);
  for (const r of rs) assert.deepStrictEqual(r.pools, rs[0].pools);
  assert.deepStrictEqual(Object.keys(rs[0].pools).sort(), ['legendaryMedium', 'medium', 'micro']);
  for (const [tier, trees] of Object.entries(rs[0].pools)) {
    assert.deepStrictEqual(trees, poolSrc.gods[g][tier]);
    for (const [tree, list] of Object.entries(trees)) { treesSeen.add(tree); godIds += list.length; assert.strictEqual(tree[0], String(g)); }
  }
}
assert.strictEqual(treesSeen.size, 30);
assert.strictEqual(godIds, 883);
// Nether King : catégories 801, 802, 803, 805 (pas 804), 78 ids ; 803 sans 90000103-105 ; 90000216 gardé et signalé.
for (const r of nether) {
  assert.deepStrictEqual(Object.keys(r.pools).sort(), ['801', '802', '803', '805']);
  assert.deepStrictEqual(r.pools, poolSrc.netherKing);
  assert.strictEqual(Object.values(r.pools).flat().length, 78);
  for (const id of [90000103, 90000104, 90000105]) assert.ok(!r.pools['803'].includes(id));
  assert.ok(r.pools['805'].includes(90000216));
  assert.deepStrictEqual(r.missingTalentIds, [90000216]);
  assert.ok(r.notes.includes('category-804-not-in-pools') && r.notes.includes('talent-missing'));
}
// Goddess of Knowledge Z1 : BaseId 2602 01, dieu 3.
assert.strictEqual(rows.find((r) => r.id === 260201).god, 3);
// Aucun id de talent orphelin : chaque talent d'un pool est dans la table talents (sauf ceux listés dans missingTalentIds),
// et les dieux des tablettes existent.
const talents = JSON.parse(fs.readFileSync(path.join(derived, 'talents.json'), 'utf8'));
const tid = new Set(talents.map((t) => t.id));
const godsOfTalents = new Set(talents.map((t) => t.god));
for (const r of rows) for (const s of r.slots || []) for (const id of s.talentIds) assert.ok(tid.has(id), `${r.id} slot ${s.slot} : talent ${id} absent de talents`);
for (const r of gods) assert.ok(godsOfTalents.has(r.god), `${r.id} : dieu ${r.god} absent de talents`);
for (const r of [...gods, ...nether]) {
  const all = Object.values(r.pools).flatMap((x) => (Array.isArray(x) ? x : Object.values(x).flat()));
  const orphans = [...new Set(all.filter((id) => !tid.has(id)))].sort((a, b) => a - b);
  assert.deepStrictEqual(orphans, r.missingTalentIds || [], `${r.id} : talents absents non signalés`);
}
// Ids uniques (format de la base).
assert.strictEqual(rowsOf(rows, { id: 'slates' }).length, 50);
console.log('datahub-slates (vraies données) OK');
