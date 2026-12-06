// Port de l'oasis (Sandlord) : stocks des marchandises, écrans du Port et reroll lus dans le log du jeu
// (même format que UE_game.log), via le parseur et le tracker.
const assert = require('assert');
const os = require('os');
const path = require('path');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');

const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const prices = new PriceBook(path.join(os.tmpdir(), 'tli-sg-prices-' + process.pid + '.json'));
const tracker = new Tracker({ prices, items, settings: { hubPatterns: [] }, meta: { data: {}, save() {} } });
const parser = new LogParser((ev) => tracker.handle(ev));
const feed = (s) => parser.feed('[2026.12.05-19.00.00:000][  1]TLLua: Display: [Game] ' + s);
const level = (p, id) => { feed(`LevelMgr@:LevelPath, Model = ${p}.umap World`); feed('LevelMgr:_EnterLevelSuccess() ' + id); };
const page = (name, state) => feed(`TipMsgShowMgr@DispatchPageRunChange PageName = ${name} , PageRunState = ${state} `);
const view = () => tracker.snapshot().sandPort;

feed('ConsumMgr:ResreshConsumData Coin_811 Value 99981');
assert.strictEqual(view(), null, 'hors du Sandlord : pas de bloc');
level('Content/Art/Season/S10/Maps/YunDuanLvZhou/YunDuanLvZhou', 5830);
// Dans l'oasis, le bloc est là même Port fermé : la saisie ne dépend pas de la détection des écrans.
let v = view();
assert.ok(v, 'oasis : bloc affiché');
assert.strictEqual(v.port, false);
assert.strictEqual(v.goods.length, 16);
assert.strictEqual(v.goods.find((g) => g.name === 'Quicksand Ingot').qty, 99981);
assert.strictEqual(v.goods.find((g) => g.name === 'Fresh Meat').qty, null);
let seq = v.seq;
// « UIButton_Refresh » hors du Port (autre écran) : pas un reroll.
feed('UIButton@ normal-click UIButton_Refresh');
assert.strictEqual(view().seq, seq);

page('S10GamePlayBuildingAirport', 'Run');
assert.strictEqual(view().port, true);
// Reroll vu sur la carte du Port, sans écran de commande détecté : la saisie s'efface aussi.
feed('UIButton@ normal-click UIButton_Refresh');
assert.ok(view().seq > seq);
seq = view().seq;

// Ouvrir une commande ne touche pas la saisie (le joueur a pu taper avant).
page('S10GamePlayTradePortDetail', 'Run');
v = view();
assert.strictEqual(v.order, true);
assert.strictEqual(v.seq, seq);
// Écran de chargement et confirmation par-dessus : la commande reste la même.
page('S10GamePlayTradePickResource', 'Run');
page('ConfirmV2', 'Run');
assert.strictEqual(view().seq, seq);
// Reroll : la saisie doit s'effacer.
feed('UIButton@ normal-click UIButton_Refresh');
assert.ok(view().seq > seq);
seq = view().seq;
// Stock mis à jour en direct.
feed('ConsumMgr:ResreshConsumData Coin_811 Value 92036');
assert.strictEqual(view().goods.find((g) => g.key === 'Coin_811').qty, 92036);

// Fermeture de la commande : saisie effacée.
page('S10GamePlayTradePortDetail', 'Destory');
assert.strictEqual(view().order, false);
assert.ok(view().seq > seq);
seq = view().seq;
page('S10GamePlayBuildingAirport', 'Destory');
v = view();
assert.ok(v, "Port fermé, toujours dans l'oasis : bloc affiché");
assert.strictEqual(v.port, false);
assert.strictEqual(v.seq, seq, 'Port fermé sans commande ouverte : saisie gardée');

// Fermer le Port avec une commande encore ouverte efface la saisie.
page('S10GamePlayBuildingAirport', 'Run');
page('S10GamePlayTradePortDetail', 'Run');
page('S10GamePlayBuildingAirport', 'Destory');
assert.strictEqual(view().order, false);
assert.ok(view().seq > seq);
seq = view().seq;

// Changement de zone : bloc caché hors du Sandlord, saisie gardée (seq inchangé), écrans remis à zéro.
page('S10GamePlayBuildingAirport', 'Run');
level('Content/Art/Maps/01SD/XZ_YuJinZhiXiBiNanSuo200/XZ_YuJinZhiXiBiNanSuo200', 1);
assert.strictEqual(view(), null);
level('Content/Art/Season/S10/Maps/YunDuanLvZhou/YunDuanLvZhou', 5830);
assert.strictEqual(view().port, false);
assert.strictEqual(view().seq, seq);

// Saisie du joueur gardée par l'app (partagée widget / fenêtre détachée).
assert.deepStrictEqual(view().need, { key: null, qty: 0 });
assert.strictEqual(tracker.setSandNeed({ key: 'Coin_820', qty: '5764' }), true);
assert.deepStrictEqual(view().need, { key: 'Coin_820', qty: 5764 });
assert.strictEqual(tracker.setSandNeed({ key: 'Coin_820', qty: 5764 }), false, 'même saisie : rien ne change');
tracker.setSandNeed({ key: 'Pas_une_marchandise', qty: 3 });
assert.deepStrictEqual(view().need, { key: null, qty: 0 }, 'clé inconnue : saisie vidée');
tracker.setSandNeed({ key: 'Coin_809', qty: 100 });
// Changement de zone : gardée.
level('Content/Art/Season/S10/Maps/YunDuanLvZhou/YunDuanLvZhou', 5830);
assert.deepStrictEqual(view().need, { key: 'Coin_809', qty: 100 });
// Reroll au Port : effacée.
page('S10GamePlayBuildingAirport', 'Run');
feed('UIButton@ normal-click UIButton_Refresh');
assert.deepStrictEqual(view().need, { key: null, qty: 0 });
// Ouverture d'une commande : gardée ; fermeture : effacée.
tracker.setSandNeed({ key: 'Coin_809', qty: 100 });
page('S10GamePlayTradePortDetail', 'Run');
assert.strictEqual(view().need.qty, 100);
page('S10GamePlayTradePortDetail', 'Destory');
assert.deepStrictEqual(view().need, { key: null, qty: 0 });

console.log('Port Sandlord : OK');
