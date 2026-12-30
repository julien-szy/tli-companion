// Pièces à identifier et objets ajoutés pendant la session : le log passe par le vrai parser.
// Usage : node test/live-loot.js
const assert = require('assert');
const path = require('path');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');
const { buildReport, addReportLoot, editReportLoot, removeReportLoot, setReportPrice, setReportCopyPrice, reportCopies, sharedView, publicView } = require('../src/report');

const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const BASE = 4522, VORTEX = 113203, SNOW = 113256, SKIN = 113257; // une amulette et ses trois légendaires
const CORNER = 1005; // ardoise : 261005 dans le log
const COMPASS = [...items.items].find(([, it]) => !it.base && it.type && it.type !== '信标' && it.type !== '英雄追忆' && it.type !== '异度棱镜')[0];
let n = 0;
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} != ${b}`);
function test(name, fn) { fn(); n++; console.log('ok  ' + name); }

function game(settings = {}) {
  const prices = new PriceBook(path.join(__dirname, 'absent', 'prices.json'));
  prices._scheduleSave = () => {};
  prices.isKnown = (id) => items.known(id);
  prices.setServerPrices({ [VORTEX]: { price: 100, ts: Date.now() }, [SNOW]: { price: 40, ts: Date.now() }, [CORNER]: { price: 10, ts: Date.now() }, [COMPASS]: { price: 5, ts: Date.now() } });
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
  // Ardoises : chaque exemplaire a son identifiant (uid). gone = l'exemplaire quitte le sac.
  g.at = {};
  g.slate = (uid, base = 261005, proto = 'PickItems') => {
    g.wait(5); g.at[uid] = ++g.slot;
    g.line(`ItemChange@ ProtoName=${proto} start`);
    g.line(`ItemChange@ Add Id=${base}_${uid} BagNum=1 in PageId=100 SlotId=${g.slot}`);
    g.line(`BagMgr@:Modfy BagItem PageId = 100 SlotId = ${g.slot} ConfigBaseId = ${base} Num = 1`);
    g.line(`ItemChange@ ProtoName=${proto} end`);
  };
  g.gone = (uid, proto = 'XchgPutOnSale', base = 261005) => {
    g.wait(5);
    g.line(`ItemChange@ ProtoName=${proto} start`);
    g.line(`ItemChange@ Delete Id=${base}_${uid} in PageId=100 SlotId=${g.at[uid]}`);
    g.line(`BagMgr@:RemoveBagItem PageId = 100 SlotId = ${g.at[uid]}`);
    g.line(`ItemChange@ ProtoName=${proto} end`);
  };
  g.copy = (uid) => g.t.copies().find((c) => c.uid === uid).key;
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

// ---------- Ardoises de divinité : un prix par exemplaire ----------
const A = 'aaaa0001-d0f1', B = 'bbbb0002-d0f1', C = 'cccc0003-d0f1';
// Tous les totaux de la session doivent dire la même chose.
function coherent(g, v) {
  const s = g.t.snapshot(), d = g.t.fullData();
  near(s.session.profit, v, 'profit');
  near(s.curve[s.curve.length - 1].v, v, 'courbe');
  near(d.runs.concat(s.current || []).reduce((a, r) => a + r.profit, 0), v, 'cartes');
  near(d.items.reduce((a, i) => a + i.value, 0), v, 'objets');
  near(d.feed.filter((e) => e.cat !== 'other').reduce((a, e) => a + e.value, 0), v, 'flux');
  assert.ok(d.items.every((i) => i.qty > 0), 'quantité négative');
}

test('ardoise : le prix vaut pour un exemplaire, les autres et les suivants gardent le prix normal', () => {
  const g = game(); g.slate(A); g.slate(B);
  coherent(g, 20);
  assert.ok(g.t.setCopyPrice(g.copy(A), 500));
  coherent(g, 510);
  g.slate(C);
  coherent(g, 520);
  assert.ok(g.t.setCopyPrice(g.copy(B), 70));
  coherent(g, 580);
  assert.ok(g.t.setCopyPrice(g.copy(A), 300)); // modifié
  coherent(g, 380);
  assert.ok(g.t.setCopyPrice(g.copy(A), null)); // retiré
  coherent(g, 90);
  assert.strictEqual(g.t.setCopyPrice(g.copy(A), -5), false);
  assert.strictEqual(g.t.setCopyPrice('inconnu', 5), false);
  assert.strictEqual(g.t.session.loot[CORNER], 3);
});

test('ardoise : « Appliquer à toutes » fixe le prix de toutes, suivantes comprises', () => {
  const g = game(); g.slate(A); g.slate(B);
  g.t.setCopyPrice(g.copy(A), 500);
  g.t.setSessionPrice(CORNER, 30);
  coherent(g, 60);
  g.slate(C);
  coherent(g, 90);
  g.t.setCopyPrice(g.copy(C), 200);
  coherent(g, 260);
  g.t.setSessionPrice(CORNER, null);
  coherent(g, 220);
});

test('ardoise : la carte et la sous-zone du drop, taxe et seuils compris', () => {
  const g = game(); g.slate(A);
  g.enter('ZhongZuiDiYu', 2); g.slate(B);
  g.t.setCopyPrice(g.copy(B), 100);
  const cur = () => g.t.snapshot().current;
  if (cur().parts) { near(cur().parts[0].loot, 10); near(cur().parts[1].loot, 100); }
  coherent(g, 110);
  g.enter('XZ_Hub'); g.enter('CarteB'); g.slate(C);
  coherent(g, 120);
  g.t.setCopyPrice(g.copy(A), 50); // la carte est finie : la courbe suit
  coherent(g, 160);
  const m = game({ minLootValue: 20 }); m.slate(A); m.slate(B);
  coherent(m, 0);
  m.t.setCopyPrice(m.copy(A), 25);
  coherent(m, 25);
  m.t.setCopyPrice(m.copy(A), 5);
  coherent(m, 0);
  const tx = game({ afterTax: true, taxRate: 10 }); tx.slate(A); tx.slate(B);
  tx.t.setCopyPrice(tx.copy(A), 100);
  coherent(tx, 99);
  const rep = tx.report();
  near(rep.totals.profit, 99);
  setReportCopyPrice(rep, reportCopies(rep, CORNER).find((c) => c.price == null).key, 50);
  near(rep.totals.profit, 135);
});

test('ardoise vendue, reprise ou déplacée : ni quantité négative, ni prix orphelin, ni drop en double', () => {
  const g = game(); g.slate(A); g.slate(B);
  g.t.setCopyPrice(g.copy(A), 500);
  g.gone(A);
  coherent(g, 510);
  g.slate(A, 261005, 'Push2');   // retirée de la vente pendant la carte
  coherent(g, 510);
  g.gone(A, 'Push2');            // jetée
  coherent(g, 510);
  g.slate(A);                    // ramassée à nouveau
  coherent(g, 510);
  assert.strictEqual(g.t.session.loot[CORNER], 2);
  assert.strictEqual(g.t.copies().length, 2);
  // Tout le sac : l'ardoise partie est retirée au prix qui lui a été donné.
  const all = game({ mode: 'all' }); all.slate(A); all.slate(B);
  all.t.setCopyPrice(all.copy(A), 500);
  all.gone(A);
  near(all.profit(), 10);
  const items = all.t.fullData().items;
  assert.deepStrictEqual(items.map((i) => [i.id, i.qty, i.value]), [[CORNER, 1, 10]]);
  all.gone(B);
  near(all.profit(), 0);
});

test('ardoise : prix gardés après un redémarrage et dans la fiche, stats partagées au prix du marché', () => {
  const g = game(); g.slate(A); g.slate(B); g.enter('XZ_Hub'); g.enter('CarteB'); g.slate(C);
  g.t.setCopyPrice(g.copy(A), 500); g.t.setCopyPrice(g.copy(C), 70);
  const zone = g.t.zone, t2 = g.mk(); t2.zone = { ...zone };
  assert.ok(t2.restoreSession(JSON.parse(JSON.stringify(g.t.session)), Date.now()));
  g.use(t2);
  coherent(g, 580);
  g.gone(A); g.slate(A); // reconnue après le redémarrage
  coherent(g, 580);
  const r = JSON.parse(JSON.stringify(g.report()));
  const sum = () => {
    near(r.loot.reduce((a, i) => a + i.value, 0), r.totals.profit, 'loot');
    near(r.runs.reduce((a, x) => a + x.profit, 0), r.totals.profit, 'cartes');
    near(r.strategy.maps.reduce((a, x) => a + x.profit, 0), r.totals.profit, 'par carte');
    const sv = sharedView(r), pv = publicView(r);
    near(sv.profit, 30); near(pv.totals.profit, 30);
    near(pv.runs.reduce((a, x) => a + x.profit, 0), 30);
    for (const v of [sv, pv]) assert.deepStrictEqual(v.loot.filter((i) => i.id === CORNER).map((i) => [i.qty, i.unit, i.value]), [[3, 10, 30]]);
    assert.strictEqual((/.{0,60}(copy|copies|:500[,}]|"price").{0,60}/.exec(JSON.stringify(pv)) || [''])[0], '', 'prix du joueur publié');
    for (const x of pv.runs) assert.ok(x.top.filter((i) => i.id === CORNER).length <= 1 && x.top.every((i) => i.value === i.qty * 10));
  };
  near(r.totals.profit, 580); sum();
  const key = (p) => reportCopies(r, CORNER).filter((c) => c.price === p)[0].key;
  assert.strictEqual(reportCopies(r, CORNER).length, 3);
  assert.ok(setReportCopyPrice(r, key(null), 40)); near(r.totals.profit, 610); sum(); // les trois ont leur prix
  assert.ok(setReportCopyPrice(r, key(500), 90)); near(r.totals.profit, 200); sum();
  assert.ok(setReportCopyPrice(r, key(70), null)); near(r.totals.profit, 140); sum();
  assert.strictEqual(setReportCopyPrice(r, key(40), -1), false);
  assert.ok(setReportPrice(r, CORNER, 20)); near(r.totals.profit, 60); sum(); // Appliquer à toutes
  assert.ok(setReportCopyPrice(r, reportCopies(r, CORNER)[0].key, 100)); near(r.totals.profit, 140); sum();
  assert.ok(setReportPrice(r, CORNER, null)); near(r.totals.profit, 120); sum();
});

test('ardoise : session et fiche d\'une version d\'avant', () => {
  const g = game(); g.slate(A); g.slate(B);
  const old = JSON.parse(JSON.stringify(g.t.session)); delete old.currentRun.copies;
  const t2 = g.mk(); t2.zone = { ...g.t.zone };
  t2.restoreSession(old, Date.now());
  assert.strictEqual(t2.copyList().length, 2);
  assert.ok(t2.setCopyPrice(t2.copyList()[0].key, 60));
  near(t2.snapshot().session.profit, 70);
  const r = g.report(); delete r.copies;
  const [c] = reportCopies(r, CORNER);
  assert.ok(setReportCopyPrice(r, c.key, 60));
  near(r.totals.profit, 70); near(r.runs[0].profit, 70);
  assert.deepStrictEqual(reportCopies(r, CORNER).map((x) => x.price).sort(), [60, null]);
});

test('prix à l\'unité : seulement les ardoises, pas les bases d\'équipement ni les objets normaux', () => {
  const g = game();
  assert.deepStrictEqual([CORNER, 1012, 260001, 260206, 261013].map((id) => g.t.isSlate(id)), [true, true, true, true, true]);
  assert.deepStrictEqual([1109, 1902, 4522, COMPASS, VORTEX, 360602, 394004].map((id) => g.t.isSlate(id)), [false, false, false, false, false, false, false]);
  g.pick(+COMPASS); g.pick(+COMPASS);
  assert.strictEqual(g.t.copies().length, 0);
  g.t.setSessionPrice(COMPASS, 50);
  g.pick(+COMPASS);
  coherent(g, 150);
});

test('recherche de prix avec affixes : une seule ardoise possible, sinon rien', () => {
  const g = game(); g.slate(A);
  g.t.handle({ type: 'priceFiltered', ts: g.ts, id: CORNER, prices: [80, 90] });
  coherent(g, 80);
  g.slate(B);
  g.t.handle({ type: 'priceFiltered', ts: g.ts, id: CORNER, prices: [300, 310] });
  coherent(g, 90);
});

test('ardoises sans prix : une ligne par exemplaire', () => {
  const g = game(); g.prices.setServerPrices({}); g.slate(A, 261009); g.slate(B, 261009);
  assert.strictEqual(g.t.unpricedList().length, 2);
  g.t.setCopyPrice(g.t.unpricedList()[0].key, 12);
  assert.strictEqual(g.t.unpricedList().length, 1);
  assert.strictEqual(g.t.snapshot().unpriced, 1);
  g.t.setCopyPrice(g.t.unpricedList()[0].key, 15);
  assert.strictEqual(g.t.snapshot().unpriced, 0);
  near(g.profit(), 27);
});

// SKIN n'a pas de prix récent : le serveur envoie son dernier prix connu à part.
const DAY = 86400000;
const oldGame = () => { const g = game(); g.prices.setServerPrices(g.prices.server, { [SKIN]: { price: 70, ts: Date.now() - 24.5 * DAY, n: 1 } }); return g; };
const chooseSkin = (g) => { g.pick(); const [r] = g.wrow(); g.t.chooseLegend(r.key, SKIN); };

test('prix ancien : compté dans le profit, avec son âge', () => {
  const g = oldGame(); g.pick();
  const o = g.wrow()[0].options;
  assert.deepStrictEqual([o.find((x) => x.id === SKIN).price, o.find((x) => x.id === SKIN).oldDays], [70, 24]);
  assert.strictEqual(o.find((x) => x.id === VORTEX).oldDays, undefined);
  g.t.chooseLegend(g.wrow()[0].key, SKIN);
  near(g.profit(), 70);
  assert.strictEqual(g.t.gearView().chosen[0].oldDays, 24);
  assert.strictEqual(g.t.snapshot().unpriced, 0);
});

test('prix ancien : un prix récent, vu ou tapé par le joueur passe devant', () => {
  const g = oldGame(); chooseSkin(g);
  g.prices.exchange[SKIN] = { price: 55, ts: Date.now() - 40 * DAY };
  near(g.profit(), 55);
  g.prices.server[SKIN] = { price: 90, ts: Date.now() };
  near(g.profit(), 90);
  g.t.setSessionPrice(SKIN, 200);
  near(g.profit(), 200);
  assert.strictEqual(g.t.gearView().chosen[0].oldDays, undefined);
});

test('prix ancien : dans la fiche, jamais dans les stats partagées ni les sessions publiées', () => {
  const g = oldGame(); g.pick(); g.look(SKIN);
  near(g.profit(), 70);
  assert.strictEqual(g.t.withMarket(() => g.t.unitPrice(SKIN)), 0);
  const r = g.report();
  near(r.totals.profit, 70);
  assert.strictEqual(r.loot.find((i) => i.id === SKIN).oldDays, 24);
  near(sharedView(r).profit, 0, 'stats partagées');
  const p = publicView(r);
  near(p.totals.profit, 0, 'session publiée');
  near(p.runs.reduce((a, x) => a + x.profit, 0), 0, 'cartes publiées');
  assert.strictEqual(p.loot.find((i) => i.id === SKIN).oldDays, undefined);
  assert.strictEqual(p.prices[SKIN], 0);
  setReportPrice(r, SKIN, 30);
  near(r.totals.profit, 30);
  setReportPrice(r, SKIN, null);
  near(r.totals.profit, 70, 'retour au prix ancien');
});

console.log(`\n${n} tests réussis.`);
