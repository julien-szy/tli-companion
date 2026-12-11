// Table dérivée slates (scripts/datahub-slates.js) : légendaires de tli-dps-calc recopiées telles quelles, tablettes de dieu
// et du Nether King de tli-game-names. Données synthétiques, puis (si ../tli-dps-calc et ../tli-game-names sont là, ou
// SHEF1K_DIR / TLI_GAME_NAMES) les vraies données. Lancé par npm test.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { derive, load, retiredNether } = require('../scripts/datahub-slates');
const { annotate, columnOf } = require('../scripts/datahub-talents');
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
// Formes retirées du Nether King : objets du même type que les tablettes vivantes, absents de nether-slate ; type relié
// par le « kind » de l'objet ; gardées en lignes historiques (retired), sans cases ni pools.
const baseItems = [
  { id: '394003', name: "Nether King's Broken Divinity: Banishment", type: 45, kind: 3 },
  { id: '394006', name: "Nether King's Divinity: Banishment", type: 45, kind: 3 },
  { id: '394401', name: "Nether King's Divinity Fragment: Void", type: 47, kind: 1 },
  { id: '394002', name: 'Broken, but kind without a live slate', type: 45, kind: 2 },
];
assert.deepStrictEqual(retiredNether(baseItems, netherSlates), [{ id: 394003, type: 'banishment' }]);
assert.deepStrictEqual(retiredNether(null, netherSlates), []);
const withRetired = derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations, baseItems }).slates;
assert.deepStrictEqual(withRetired.find((r) => r.id === 394003), { id: 394003, kind: 'nether', type: 'banishment', retired: true, notes: ['retired'] });
assert.ok(!withRetired.find((r) => r.id === 394006).retired);
// Format de la base : une ligne par id.
assert.strictEqual(rowsOf(out, { id: 'slates' }).length, 4);
// Données d'un développeur (data/slate-observations.json) : previewCandidates à part des pools, observedLines en exemples.
const observations = {
  sources: { dev: { kind: 'developer-note' } },
  previewCandidates: { 394006: { label: 'preview', brand: 'ultimate', phase: 1, recipe: 30444, rarity: 4, quality: 'red', sockets: [1, 2, 3], filters: [19, 20], talentIds: [92100001, 92200104], source: 'dev' } },
  observedLines: [{ item: 394006, role: 'branded', index: 1, talentId: 92100006, quality: null, source: 'dev' }, { item: 260201, role: 'fixed', index: 0, talentId: 30010300, source: 'dev' }],
};
const withObs = Object.fromEntries(derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations, pools, talents: [...synthTalents, { id: 92100001 }], observations }).slates.map((r) => [r.id, r]));
assert.deepStrictEqual(withObs[394006].previewCandidates, { label: 'preview', brand: 'ultimate', phase: 1, recipe: 30444, rarity: 4, quality: 'red', sockets: [1, 2, 3], filters: [19, 20], talentIds: [92100001, 92200104], missingTalentIds: [92200104], source: 'dev' });
assert.deepStrictEqual(withObs[394006].pools, withPools[394006].pools, 'pools inchangés');
assert.deepStrictEqual(withObs[394006].missingTalentIds, [90000216], 'ids manquants des pools seulement');
assert.deepStrictEqual(withObs[394006].observedLines, [{ item: 394006, role: 'branded', index: 1, talentId: 92100006, quality: null, source: 'dev' }]);
assert.deepStrictEqual(withObs[394006].notes.slice(-2), ['preview-candidates', 'observed-lines']);
assert.deepStrictEqual(withObs[260201].observedLines, [{ item: 260201, role: 'fixed', index: 0, talentId: 30010300, quality: null, source: 'dev' }]);
assert.ok(!('previewCandidates' in withObs[260201]));
const bad = (o, re) => assert.throws(() => derive({ legendary, godSlates, netherSlates, talentTrees, boardLocations, observations: { ...observations, ...o } }), re);
bad({ previewCandidates: { 260201: observations.previewCandidates[394006] } }, /pas une tablette du Nether King/);
bad({ previewCandidates: { 394006: { ...observations.previewCandidates[394006], label: 'pool' } } }, /label/);
bad({ previewCandidates: { 394006: { ...observations.previewCandidates[394006], talentIds: [1, 1] } } }, /double/);
bad({ observedLines: [{ item: 394006, role: 'core?', index: 0, talentId: 1, source: 'dev' }] }, /rôle/);
bad({ observedLines: [{ item: 394006, role: 'fixed', index: -1, talentId: 1, source: 'dev' }] }, /index/);
bad({ observedLines: [{ item: 1002, role: 'fixed', index: 0, talentId: 1, source: 'dev' }] }, /pas une tablette/);
bad({ observedLines: [{ item: 394006, role: 'fixed', index: 0, talentId: 1, source: 'x' }] }, /source/);

// Talents inactifs (scripts/datahub-talents.js) : colonne 8-9 + porte >= 21 + dans aucun pool de dieu / Nether King.
assert.strictEqual(columnOf(61080400), 8);
assert.strictEqual(columnOf(13090300), 9);
assert.strictEqual(columnOf(120305), null);
const tal = [
  { id: 61080400, gate: 21 }, // colonne 8, hors pools : inactif
  { id: 13090300, gate: 24 }, // colonne 9 : inactif
  { id: 61070400, gate: 18 }, // colonne 7 : actif
  { id: 30080100, gate: 21 }, // colonne 8 mais dans un pool de dieu : actif
  { id: 90080100, gate: 21 }, // colonne 8 mais dans un pool du Nether King : actif
  { id: 100811, gate: 21 }, // id à 6 chiffres (copie tablette) : pas un nœud d'arbre
  { id: 22080200, gate: 12 }, // porte trop basse : actif
];
const ann = annotate(tal, { gods: { 3: { micro: { 30: [30080100] } } }, netherKing: { 801: [90080100] } });
assert.strictEqual(ann.inactive, 2);
assert.deepStrictEqual(ann.rows.filter((r) => r.inactive).map((r) => r.id), [61080400, 13090300]);
assert.ok(ann.rows.every((r) => !r.inactive || /column 8-9/.test(r.inactiveReason)));
assert.deepStrictEqual(ann.rows[2], tal[2], 'ligne active inchangée');
assert.throws(() => annotate(tal, {}), /pools/);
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
const nether = rows.filter((r) => r.kind === 'nether' && !r.retired);
const retired = rows.filter((r) => r.retired);
assert.strictEqual(gods.length, 36);
assert.strictEqual(nether.length, 3);
// Formes « Broken » retirées : 394001-394003, une par type, sans cases ni pools.
assert.deepStrictEqual(retired.map((r) => [r.id, r.kind, r.type]), [[394001, 'nether', 'judgment'], [394002, 'nether', 'contamination'], [394003, 'nether', 'banishment']]);
for (const r of retired) assert.ok(!r.cells && !r.pools && r.notes.includes('retired'));
assert.strictEqual(rows.length, 53);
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
// Candidats d'aperçu de l'Ultimate Brand (note d'un développeur) : 26 / 28 / 27 ids, filtres 17-19 + 20, tous dans talents,
// à part des pools.
const preview = Object.fromEntries(nether.map((r) => [r.id, r.previewCandidates]));
assert.deepStrictEqual([394004, 394005, 394006].map((id) => preview[id].talentIds.length), [26, 28, 27]);
assert.deepStrictEqual([394004, 394005, 394006].map((id) => preview[id].filters), [[17, 20], [18, 20], [19, 20]]);
for (const p of Object.values(preview)) {
  assert.ok(p.label === 'preview' && p.phase === 1 && p.recipe === 30444 && p.rarity === 4 && p.quality === 'red');
  assert.deepStrictEqual(p.sockets, [1, 2, 3]);
  assert.ok(!('missingTalentIds' in p), 'candidats d\'aperçu : tous dans talents');
}
for (const r of nether) assert.ok(r.notes.includes('preview-candidates'));
// Lignes observées : 260206 fixed[0] 30070400, 260506 fixed[0] 10010300, Banishment branded 0-2 dans l'ordre ; qualité inconnue.
const obsOf = (id) => (rows.find((r) => r.id === id).observedLines || []).map((l) => [l.role, l.index, l.talentId]);
assert.deepStrictEqual(obsOf(260206), [['fixed', 0, 30070400]]);
assert.deepStrictEqual(obsOf(260506), [['fixed', 0, 10010300]]);
assert.deepStrictEqual(obsOf(394006), [['fixed', 0, 90000205], ['branded', 0, 92100016], ['branded', 1, 92100006], ['branded', 2, 92200104]]);
assert.strictEqual(rows.flatMap((r) => r.observedLines || []).length, 11);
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
for (const r of rows) for (const l of r.observedLines || []) { assert.ok(tid.has(l.talentId), `${r.id} : ligne observée ${l.talentId} absente de talents`); assert.strictEqual(l.quality, null); }
// Ids uniques (format de la base).
assert.strictEqual(rowsOf(rows, { id: 'slates' }).length, 53);
// Talents inactifs sur les vraies données : 172 nœuds (colonnes 8-9), dont Machinist 61080400 et Warlord 13090300 ;
// aucun nœud des colonnes 0-7.
const annReal = annotate(talents, poolSrc);
assert.strictEqual(annReal.inactive, 172);
const off = new Set(annReal.rows.filter((r) => r.inactive).map((r) => r.id));
assert.ok(off.has(61080400) && off.has(13090300));
assert.ok([...off].every((id) => [8, 9].includes(columnOf(id))));
console.log('datahub-slates (vraies données) OK');
