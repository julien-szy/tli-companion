// Pièces à identifier et objets ajoutés pendant la session : le log passe par le vrai parser.
// Usage : node test/live-loot.js
const assert = require('assert');
const path = require('path');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');
const { buildReport, addReportLoot, editReportLoot, removeReportLoot, sharedView, publicView } = require('../src/report');

const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const BASE = 4522, VORTEX = 113203, SNOW = 113256, SKIN = 113257; // une amulette et ses trois légendaires
const COMPASS = [...items.items].find(([, it]) => !it.base && it.type && it.type !== '信标' && it.type !== '英雄追忆' && it.type !== '异度棱镜')[0];
let n = 0;
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} != ${b}`);
function test(name, fn) { fn(); n++; console.log('ok  ' + name); }

function game(settings = {}) {
  const prices = new PriceBook(path.join(__dirname, 'absent', 'prices.json'));
  prices._scheduleSave = () => {};
  prices.isKnown = (id) => items.known(id);
  prices.setServerPrices({ [VORTEX]: { price: 100, ts: Date.now() }, [SNOW]: { price: 40, ts: Date.now() }, [COMPASS]: { price: 5, ts: Date.now() } });
  const mk = () => new Tracker({ prices, items, settings: { mode: 'farm', timeMode: 'map', hubPatterns: ['/XZ_'], ...settings } });
  const g = { prices, mk, ts: Date.now() - 20 * 60000, slot: 0 };
  g.use = (t) => { g.t = t; g.parser = new LogParser((ev) => t.handle(ev)); return g; };
  g.use(mk());
  g.wait = (s) => { g.ts += s * 1000; };
  g.line = (txt) => {
    const d = new Date(g.ts), p = (v, k = 2) => String(v).padStart(k, '0');
    g.parser.feed(`[${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}-${p(d.getUTCHours())}.${p(d.getUTCMinutes())}.${p(d.getUTCSeconds())}:${p(d.getUTCMilliseconds(), 3)}][  1]TLLua: Display: [Game] ${txt}`);
  };
  g.enter = (zone, level = 1) => { g.wait(5); g.line(`LevelMgr@:LevelPath, Model = /Game/Maps/${zone}/${zone}.umap`); g.line(`LevelMgr:_EnterLevelSuccess() ${level}`); };
  g.pick = (base = BASE) => {
    g.wait(5); g.slot++;
    g.line('ItemChange@ ProtoName=PickItems start');
    g.line(`ItemChange@ Update Id=${base}_f7b8f4e8-d0f1-11f1-aae3-00000000001f BagNum=1 in PageId=100 SlotId=${g.slot}`);
    g.line(`BagMgr@:Modfy BagItem PageId = 100 SlotId = ${g.slot} ConfigBaseId = ${base} Num = 1`);
    g.line('ItemChange@ ProtoName=PickItems end');
  };
  g.look = (gold, base = BASE) => { g.wait(15); g.line(`AttributeMgr:SetPlayerEquipment(BaseId=${base}, GoldId=${gold}, 5)`); };
  g.line('SelectRoleNetMgr@_EnterLevelStep5');
  g.t.startFarm();
  g.t.session.startedAt = g.ts;
  g.enter('CarteA');
  g.report = () => { const s = g.t.stopFarm(); return buildReport(s, g.t, { appVersion: 'test' }); };
  g.profit = () => g.t.snapshot().session.profit;
  g.wrow = () => g.t.gearView().wait;
  return g;
}

test('une base ramassée propose ses légendaires, sans rien compter', () => {
  const g = game(); g.pick();
  const [r] = g.wrow();
  assert.deepStrictEqual(r.options.map((o) => o.id).sort(), [VORTEX, SNOW, SKIN]);
  assert.ok(r.options.every((o) => o.img));
  assert.strictEqual(r.options.find((o) => o.id === VORTEX).price, 100);
  assert.strictEqual(g.t.snapshot().gearWaiting, 1);
  assert.strictEqual(g.profit(), 0);
});

test('le choix compte dans la carte et la sous-zone du ramassage, même après en être sorti', () => {
  const g = game();
  g.enter('SousCarte', 2); g.pick(); g.enter('CarteA');
  const { key } = g.wrow()[0];
  g.enter('XZ_Repaire'); g.enter('CarteB');
  assert.strictEqual(g.t.snapshot().gearWaiting, 0, 'le widget ne montre que la carte en cours');
  assert.ok(g.t.chooseLegend(key, VORTEX));
  const [b, a] = [g.t.session.currentRun, g.t.session.runs[0]];
  assert.strictEqual(g.t.runSummary(a).loot, 100);
  assert.deepStrictEqual(g.t.runSummary(a).parts.map((p) => p.loot), [0, 100]);
  assert.strictEqual(g.t.runSummary(b).loot, 0);
  assert.strictEqual(g.profit(), 100);
  assert.ok(!g.t.chooseLegend(key, COMPASS), 'un objet d\'une autre base est refusé');
});

test('choisir puis regarder la pièce en jeu (plusieurs fois) : un seul exemplaire', () => {
  const g = game(); g.pick();
  g.t.chooseLegend(g.wrow()[0].key, VORTEX);
  g.look(VORTEX); g.look(VORTEX); g.look(VORTEX);
  assert.strictEqual(g.t.session.loot[VORTEX], 1);
  assert.strictEqual(g.t.addedLines().length, 0);
  assert.strictEqual(g.profit(), 100);
  assert.strictEqual(g.t.session.feed.filter((e) => e.id === VORTEX).length, 1);
});

test('une autre pièce de la même base en attente ne crée pas de doublon', () => {
  const g = game(); g.pick(); g.pick();
  assert.strictEqual(g.wrow()[0].n, 2);
  g.t.chooseLegend(g.wrow()[0].key, VORTEX);
  g.look(VORTEX); g.look(VORTEX);
  assert.strictEqual(g.t.session.loot[VORTEX], 1);
  assert.strictEqual(g.wrow()[0].n, 1);
  g.pick(); g.look(VORTEX); // ramassée depuis : un deuxième exemplaire est possible
  assert.strictEqual(g.t.session.loot[VORTEX], 2);
});

test('le jeu corrige un mauvais choix', () => {
  const g = game(); g.pick();
  const { key } = g.wrow()[0];
  g.t.chooseLegend(key, VORTEX);
  g.look(SNOW);
  assert.strictEqual(g.profit(), 40);
  assert.deepStrictEqual(g.t.session.currentRun.loot[SNOW], 1);
  assert.strictEqual(g.t.addedLines().length, 0);
  assert.ok(!g.t.undoGear(key) && !g.t.chooseLegend(key, VORTEX), 'la réponse du jeu ne se change plus');
});

test('le jeu corrige aussi « Pas un légendaire » et un choix fait sur une pièce rare', () => {
  let g = game(); g.pick(); g.t.dismissGear(g.wrow()[0].key); g.look(SNOW);
  assert.strictEqual(g.profit(), 40);
  g = game(); g.pick(); g.t.chooseLegend(g.wrow()[0].key, VORTEX); g.look(0);
  assert.strictEqual(g.profit(), 0);
});

test('une pièce rare regardée laisse le choix fait sur une autre pièce', () => {
  const g = game(); g.pick(); g.pick();
  g.t.chooseLegend(g.wrow()[0].key, VORTEX);
  g.look(0); g.look(0);
  assert.strictEqual(g.profit(), 100);
  assert.strictEqual(g.wrow().length, 0);
});

test('annuler un choix et une mise de côté', () => {
  const g = game(); g.pick(); g.pick(); g.pick();
  const { key } = g.wrow()[0];
  g.t.chooseLegend(key, VORTEX);
  assert.ok(g.t.undoGear(key));
  assert.strictEqual(g.profit(), 0);
  assert.strictEqual(g.t.session.feed.filter((e) => e.id === VORTEX).length, 0);
  assert.strictEqual(g.wrow()[0].n, 3);
  g.t.dismissGear();
  assert.deepStrictEqual([g.wrow().length, g.t.gearView().dismissed], [0, 3]);
  g.t.undoGear();
  assert.strictEqual(g.wrow()[0].n, 3);
});

test('légendaire sans prix : prix saisi pour la session, gardé dans la fiche, jamais partagé', () => {
  const g = game(); g.pick();
  g.t.chooseLegend(g.wrow()[0].key, SKIN);
  assert.deepStrictEqual(g.t.unpricedList().map((i) => [i.id, i.qty]), [[SKIN, 1]]);
  g.t.setSessionPrice(SKIN, 250);
  assert.strictEqual(g.profit(), 250);
  assert.strictEqual(g.t.unpriced().length, 0);
  g.look(SKIN); // confirmé : le drop est partagé, pas son prix
  const r = g.report();
  assert.strictEqual(r.totals.profit, 250);
  const sv = sharedView(r), pub = publicView(r);
  assert.strictEqual(sv.profit, 0);
  assert.deepStrictEqual(sv.loot.map((i) => [i.id, i.unit]), [[SKIN, 0]]);
  assert.ok(!JSON.stringify(pub).includes('250'), 'le prix tapé ne sort pas');
});

test('ajout en direct : profit, carte en cours, hors carte, valeurs refusées', () => {
  const g = game();
  const key = g.t.addLoot({ id: COMPASS, qty: 3, price: 20 });
  assert.strictEqual(g.profit(), 60);
  assert.strictEqual(g.t.snapshot().current.loot, 60);
  assert.ok(g.t.snapshot().mapDrops.some((i) => i.id === COMPASS && i.qty === 3));
  g.t.editLoot(key, { qty: 2, price: 10 });
  assert.strictEqual(g.profit(), 20);
  g.enter('XZ_Repaire');
  const hub = g.t.addLoot({ id: COMPASS, qty: 1, price: 7 });
  assert.strictEqual(g.profit(), 27);
  assert.strictEqual(g.t.runSummary(g.t.session.runs[0]).loot, 20);
  g.t.removeLoot(hub); g.t.removeLoot(key);
  assert.strictEqual(g.profit(), 0);
  for (const bad of [{ id: COMPASS, qty: 0, price: 1 }, { id: COMPASS, qty: 1, price: '' }, { id: COMPASS, qty: 1, price: -1 }, { id: 987654321, qty: 1, price: 1 }]) assert.ok(!g.t.addLoot(bad));
  g.t.stopFarm();
  assert.ok(!g.t.addLoot({ id: COMPASS, qty: 1, price: 1 }), 'hors session');
});

test('la courbe de la session suit un choix fait sur une carte terminée', () => {
  const g = game(); g.pick(); g.enter('XZ_Repaire');
  assert.strictEqual(g.t.sessionCurve().pop().v, 0);
  g.t.chooseLegend(g.wrow()[0].key, VORTEX);
  assert.strictEqual(g.t.sessionCurve().pop().v, 100);
});

test('fiche : entrées « added », modifiables et supprimables, cartes et totaux justes', () => {
  const g = game({ afterTax: true, taxRate: 10 }); g.pick();
  g.t.chooseLegend(g.wrow()[0].key, VORTEX);
  const key = g.t.addLoot({ id: COMPASS, qty: 2, price: 50 });
  g.enter('XZ_Repaire');
  g.t.addLoot({ id: COMPASS, qty: 1, price: 10 });
  const live = g.profit(), r = g.report();
  near(live, 90 + 90 + 9); near(r.totals.profit, live);
  assert.strictEqual(r.loot.filter((i) => i.added).length, 3);
  near(r.runs[0].profit, 180); near(r.strategy.maps[0].profit, 180);
  assert.ok(editReportLoot(r, key, { qty: 1, price: 100 }));
  assert.ok(editReportLoot(r, key, { price: 200 }));
  near(r.runs[0].profit, 90 + 180); near(r.totals.profit, 90 + 180 + 9);
  const pub = publicView(r);
  near(pub.totals.profit, 0); near(pub.runs[0].profit, 0); near(pub.strategy.maps[0].profit, 0);
  assert.deepStrictEqual([pub.loot.length, pub.runs[0].top.length], [0, 0]);
  near(sharedView(r).profit, 0);
  for (const i of r.loot.filter((x) => x.added)) assert.ok(removeReportLoot(r, i.key));
  near(r.totals.profit, 0); near(r.runs[0].profit, 0);
  addReportLoot(r, { id: COMPASS, name: 'x', qty: 1, price: 10 }); near(r.totals.profit, 9); // ajout après coup : inchangé
});

test('stats partagées : choix exclu, choix confirmé par le jeu inclus', () => {
  const run = (confirm) => {
    const g = game(); g.pick(); g.t.chooseLegend(g.wrow()[0].key, VORTEX);
    g.t.addLoot({ id: COMPASS, qty: 1, price: 999 });
    if (confirm) g.look(VORTEX);
    return sharedView(g.report());
  };
  assert.deepStrictEqual([run(false).profit, run(false).loot.length], [0, 0]);
  const sv = run(true);
  assert.deepStrictEqual([sv.profit, sv.loot.map((i) => i.id)], [100, [VORTEX]]);
});

test('reprise après redémarrage : choix, ajouts et liste gardés, confirmation toujours sans doublon', () => {
  const g = game(); g.pick(); g.pick(BASE); g.pick(3711);
  g.t.chooseLegend(g.wrow().find((r) => r.options.some((o) => o.id === VORTEX)).key, VORTEX);
  const key = g.t.addLoot({ id: COMPASS, qty: 2, price: 30 });
  const saved = JSON.parse(JSON.stringify(g.t.session)), zone = g.t.zone;
  const t2 = g.mk(); t2.zone = { ...zone };
  assert.ok(t2.restoreSession(saved, Date.now()));
  g.use(t2);
  assert.strictEqual(g.profit(), 160);
  assert.strictEqual(g.wrow().length, 2);
  g.look(VORTEX);
  assert.strictEqual(g.profit(), 160);
  assert.strictEqual(t2.session.loot[VORTEX], 1);
  assert.ok(t2.editLoot(key, { qty: 1, price: 30 }));
  assert.strictEqual(g.profit(), 130);
  // Session sauvegardée par une version d'avant : pas de liste, pas d'erreur.
  const old = JSON.parse(JSON.stringify(saved)); delete old.added; delete old.currentRun.added; old.gearPicks = [{ base: BASE, ts: g.ts, run: 1, seg: 0 }];
  const t3 = g.mk(); t3.zone = { ...zone };
  assert.ok(t3.restoreSession(old, Date.now()));
  assert.strictEqual(t3.snapshot().gearWaiting, 0);
});

test('beaucoup de pièces rares : un choix du joueur n\'est jamais oublié', () => {
  const g = game(); g.pick();
  const { key } = g.wrow()[0];
  g.t.chooseLegend(key, VORTEX);
  for (let i = 0; i < 260; i++) g.pick();
  assert.ok(g.t.session.gearPicks.length <= 200);
  assert.ok(g.t.undoGear(key));
  assert.strictEqual(g.profit(), 0);
});

console.log(`\n${n} tests réussis.`);
