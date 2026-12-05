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
level('Content/Art/Season/S10/Maps/YunDuanLvZhou/YunDuanLvZhou', 5830);
assert.strictEqual(view(), null, 'Port fermé : pas de bloc');

page('S10GamePlayBuildingAirport', 'Run');
let v = view();
assert.strictEqual(v.order, false);
assert.strictEqual(v.goods.length, 16);
assert.strictEqual(v.goods.find((g) => g.name === 'Quicksand Ingot').qty, 99981);
assert.strictEqual(v.goods.find((g) => g.name === 'Fresh Meat').qty, null);

page('S10GamePlayTradePortDetail', 'Run');
v = view();
assert.strictEqual(v.order, true);
let seq = v.seq;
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

page('S10GamePlayTradePortDetail', 'Destory');
assert.strictEqual(view().order, false);
assert.ok(view().seq > seq);
page('S10GamePlayBuildingAirport', 'Destory');
assert.strictEqual(view(), null);

// Changement de zone avec le Port resté « ouvert » : le bloc disparaît.
page('S10GamePlayBuildingAirport', 'Run');
level('Content/Art/Maps/01SD/XZ_YuJinZhiXiBiNanSuo200/XZ_YuJinZhiXiBiNanSuo200', 1);
assert.strictEqual(view(), null);

console.log('Port Sandlord : OK');
