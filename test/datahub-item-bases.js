// Tables dérivées des bases d'objets (scripts/datahub-item-bases.js) : item-kinds et item-base-details. Données
// synthétiques, puis (si ../tli-dps-calc et ../tli-game-names sont là, ou SHEF1K_DIR / TLI_GAME_NAMES) les vraies données.
// Lancé par npm test.
const assert = require('assert');
const { tmpDir } = require('./_tmp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { derive, load } = require('../scripts/datahub-item-bases');
const { rowsOf } = require('../scripts/datahub-seed');
const { buildNames } = require('../scripts/datahub-names');

const bases = [
  // Même nom, même genre, niveaux et stats fixes différents : chaque id garde les siens.
  { id: 3007, types: [1, 2, 14, 60], slots: [4], requiredLevel: 62, implicitRefs: [], baseAttributes: [550007] },
  { id: 3012, types: [1, 2, 14, 60], slots: [4], requiredLevel: 61, implicitRefs: [], baseAttributes: [] },
  // Deux genres « Wand » (2 et 32) ; la base 900 n'a rien de fixe, la 2000 du même nom si.
  { id: 900, types: [1, 1, 5, 2], slots: [2, 3], requiredLevel: 1, implicitRefs: [], baseAttributes: [] },
  { id: 2000, types: [1, 1, 5, 32], slots: [2, 3], requiredLevel: 1, implicitRefs: [520001], baseAttributes: [750000], weapon: { critRating: 500, attackSpeed: 1.2 } },
  // Genre sans aucune stat fixe.
  { id: 300, types: [1, 1, 8, 5], slots: [2, 3], requiredLevel: 1, implicitRefs: [], baseAttributes: [] },
  // Sans nom, une même référence dans les deux listes.
  { id: 88, types: [1, 2, 15, 72], slots: [1], requiredLevel: 1, implicitRefs: [60000011], baseAttributes: [60000011] },
  // Genre « Special Chest Armor » : pas de réserve d'affixes, lignes de craft vides.
  { id: 3299, types: [1, 2, 14, 17], slots: [4], requiredLevel: 1, implicitRefs: [], baseAttributes: [570000] },
];
const pools = ['1.2.14.60', '1.1.5.2', '1.1.5.32', '1.1.8.5', '1.2.15.72'].map((p) => ({ types: p.split('.').map(Number), entries: [] }));
const gearKinds = [
  { id: '60', name: 'STR Chest Armor', category: 2, slots: ['chest'] },
  { id: '2', name: 'Wand', category: 1, slots: ['main_hand', 'off_hand'] },
  { id: '32', name: 'Wand', category: 1, slots: ['main_hand', 'off_hand'] },
  { id: '5', name: 'Sacrificial Blade', category: 1, slots: ['main_hand', 'off_hand'] },
  { id: '72', name: 'INT Helmet', category: 2, slots: ['head'] },
  { id: '17', name: 'Special Chest Armor', category: 2, slots: ['chest'] },
];
const gearLines = gearKinds.map((k) => ({ id: k.id, kind: +k.id, prefix: k.id === '17' ? [] : [[1], [2]], suffix: k.id === '17' ? [] : [[3]] }));
const baseItems = [
  { id: '3007', name: "Divine Arbiter's Defense" }, { id: '3012', name: "Divine Arbiter's Defense" },
  { id: '900', name: 'Withervine Wand' }, { id: '2000', name: 'Withervine Wand' }, { id: '300', name: 'Expedition Sacrificial Blade' },
  { id: '88', name: null }, { id: '3299', name: 'Divine Body' },
];
const out = derive({ bases, pools, gearKinds, gearLines, baseItems, gearBase: [] });
const det = Object.fromEntries(out['item-base-details'].map((r) => [r.id, r]));
const kinds = Object.fromEntries(out['item-kinds'].map((r) => [r.id, r]));

// Emplacements en clair et main secondaire listée.
assert.deepStrictEqual(det[900].slots, ['main_hand', 'off_hand']);
assert.strictEqual(det[900].offHandSlot, true);
assert.strictEqual(det[3007].offHandSlot, false);
// Chemin de type et genre ; deux genres du même nom se citent l'un l'autre.
assert.strictEqual(det[900].typePath, '1.1.5.2');
assert.strictEqual(det[2000].kind, 32);
assert.deepStrictEqual(kinds[2].sameNameKinds, [32]);
assert.deepStrictEqual(kinds[32].sameNameKinds, [2]);
assert.ok(!('sameNameKinds' in kinds[60]));
// Withervine Wand 900 : rien de fixe, mais la 2000 du même nom en a.
assert.deepStrictEqual(det[900].sameNameIds, [2000]);
// (seule base du genre 2 ici : le genre entier est aussi sans stats fixes)
assert.deepStrictEqual(det[900].notes, ['no-fixed-refs', 'kind-has-no-fixed-refs', 'same-name-has-fixed-refs', 'no-weapon-stats']);
assert.deepStrictEqual(det[2000].notes, []);
// Expedition Sacrificial Blade 300 : tout son genre est sans stats fixes.
assert.deepStrictEqual(det[300].notes, ['no-fixed-refs', 'kind-has-no-fixed-refs', 'no-weapon-stats']);
assert.strictEqual(kinds[5].basesWithFixedRefs, 0);
// Casque 88 : sans nom, 60000011 dans les deux listes.
assert.strictEqual(det[88].named, false);
assert.deepStrictEqual(det[88].sharedRefs, [60000011]);
assert.deepStrictEqual(det[88].notes, ['no-name', 'ref-in-both-lists']);
// Divine Body 3299 : pas de réserve d'affixes, lignes de craft vides dans le fichier du jeu.
assert.strictEqual(det[3299].affixPool, null);
assert.deepStrictEqual(det[3299].notes, ['no-affix-pool', 'kind-craft-lines-empty']);
assert.deepStrictEqual(kinds[17].craftLines, { prefix: 0, suffix: 0 });
assert.deepStrictEqual(kinds[17].affixPools, []);
// Niveau requis gardé par id (3007 : 62, 3012 : 61), même nom et même chemin.
assert.strictEqual(det[3007].requiredLevel, 62);
assert.strictEqual(det[3012].requiredLevel, 61);
assert.deepStrictEqual(det[3007].sameNameIds, [3012]);
// La table item-bases du seed garde niveau et stats fixes de chaque id, même quand nom et type coïncident.
const seeded = Object.fromEntries(rowsOf(bases, { id: 'item-bases' }).map((r) => [r.id, r.data]));
assert.strictEqual(seeded['3007'].requiredLevel, 62);
assert.deepStrictEqual(seeded['3007'].baseAttributes, [550007]);
assert.strictEqual(seeded['3012'].requiredLevel, 61);
assert.deepStrictEqual(seeded['3012'].baseAttributes, []);
// Une seule ligne par id dans chaque table, ids identiques à item-bases.
assert.deepStrictEqual(out['item-base-details'].map((r) => r.id), bases.map((b) => b.id));
rowsOf(out['item-base-details'], { id: 'item-base-details' });
rowsOf(out['item-kinds'], { id: 'item-kinds' });

// Entrée absente : pas de table, la raison est donnée.
assert.ok(load(path.join(os.tmpdir(), 'nope-derived'), null).missing.length);

// Noms : sous-titre « genre » quand game-ids ne donne rien ; genres nommés avec leur chemin de type.
{
  const tmp = tmpDir('dh-ib-');
  const tables = path.join(tmp, 'derived');
  const gn = path.join(tmp, 'tli-game-names');
  fs.mkdirSync(tables);
  fs.mkdirSync(gn);
  const w = (dir, f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v));
  w(tables, 'item-bases.json', bases);
  w(gn, 'base-items.json', baseItems.map((b) => ({ ...b, names: {} })));
  w(gn, 'gear-kind.json', gearKinds.map((k) => ({ ...k, names: { 'zh-CN': `zh-${k.id}` } })));
  const names = buildNames(tables, gn);
  const ib = names.tables['item-bases'];
  assert.strictEqual(ib['900'].en, 'Withervine Wand');
  assert.ok(ib['900'].sub, 'sous-titre de type');
  assert.ok(!ib['88'], 'base sans nom : pas de nom inventé');
  assert.strictEqual(names.tables['item-base-details']['3299'].en, 'Divine Body');
  assert.strictEqual(names.tables['item-kinds']['32'].en, 'Wand');
  assert.strictEqual(names.tables['item-kinds']['32'].sub, '1.1.5.32');
  assert.strictEqual(names.tables['item-kinds']['2'].sub, '1.1.5.2');
  fs.rmSync(tmp, { recursive: true, force: true });
}

// Vraies données, si elles sont là.
{
  const ROOT = path.join(__dirname, '..');
  const shef = process.env.SHEF1K_DIR || path.join(ROOT, '..', 'tli-dps-calc');
  const gn = process.env.TLI_GAME_NAMES || path.join(ROOT, '..', 'tli-game-names');
  const real = fs.existsSync(path.join(shef, 'data', 'derived')) && fs.existsSync(gn) ? load(path.join(shef, 'data', 'derived'), gn) : null;
  if (!real || real.missing) console.log('datahub-item-bases : vraies données absentes, vérification sautée');
  else {
    const d = Object.fromEntries(real['item-base-details'].map((r) => [r.id, r]));
    const src = JSON.parse(fs.readFileSync(path.join(shef, 'data', 'derived', 'item-bases.json'), 'utf8'));
    assert.strictEqual(real['item-base-details'].length, src.length);
    for (const b of src) assert.strictEqual(d[b.id].requiredLevel, b.requiredLevel, `niveau de ${b.id}`);
    for (const [a, b] of [[3007, 3012], [3207, 3212], [3209, 3214]]) {
      assert.ok(d[a].sameNameIds.includes(b));
      assert.notStrictEqual(d[a].requiredLevel, d[b].requiredLevel);
    }
    assert.ok(d[3299].notes.includes('kind-craft-lines-empty'));
    assert.ok(d[900].notes.includes('same-name-has-fixed-refs'));
    assert.ok(d[88].sharedRefs.includes(60000011));
    assert.strictEqual(real['item-base-details'].filter((r) => !r.named).length, 180);
    console.log('datahub-item-bases : vraies données vérifiées');
  }
}
console.log('datahub-item-bases OK');
