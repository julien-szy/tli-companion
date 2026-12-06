// Minuteur Sandlord du widget : logique (src/sandtimer.js) et détection de l'entrée / sortie du Sandlord
// à partir de lignes du log du jeu (même format que UE_game.log), via le parseur et le tracker.
const assert = require('assert');
const os = require('os');
const path = require('path');
const T = require('../src/sandtimer');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');

// ---- Logique du minuteur ----
const t0 = 1_800_000_000_000;
let st = T.normalize({});
assert.deepStrictEqual([st.min, st.auto, st.seen, st.endsAt], [30, true, false, null]);
assert.strictEqual(T.normalize({ min: 0 }).min, 1);
assert.strictEqual(T.normalize({ min: 999 }).min, 180);
assert.strictEqual(T.normalize({ min: 'x' }).min, 30);
assert.strictEqual(T.view(st, false, t0).state, 'idle');

// Sortie du Sandlord : part pour la durée réglée.
st = T.onSandlord({ ...st, min: 35 }, false, t0);
assert.strictEqual(st.endsAt, t0 + 35 * 60000);
assert.ok(st.seen);
let v = T.view(st, false, t0 + 60000);
assert.deepStrictEqual([v.state, v.leftMs, v.totalMs], ['running', 34 * 60000, 35 * 60000]);
assert.ok(!T.due(st, t0 + 35 * 60000 - 1));
assert.ok(T.due(st, t0 + 35 * 60000));
st = { ...st, rang: true };
assert.ok(!T.due(st, t0 + 36 * 60000), 'une seule alerte');
assert.strictEqual(T.view(st, false, t0 + 36 * 60000).state, 'ready');
// Relance à la main.
st = T.start(st, t0 + 40 * 60000);
assert.ok(!st.rang && st.endsAt === t0 + 75 * 60000);
// Entrée dans le Sandlord : minuteur arrêté, état « dedans ».
st = T.onSandlord(st, true, t0 + 41 * 60000);
assert.strictEqual(st.endsAt, null);
assert.strictEqual(T.view(st, true, t0 + 41 * 60000).state, 'inside');
// Démarrage auto décoché : entrée et sortie ne changent rien.
let man = T.start({ auto: false, min: 30 }, t0);
assert.strictEqual(T.onSandlord(man, true, t0 + 1000).endsAt, man.endsAt);
assert.strictEqual(T.onSandlord(T.stop(man), false, t0 + 1000).endsAt, null);
assert.strictEqual(T.view(T.stop(man), true, t0).state, 'idle');
// Durée changée pendant que ça tourne : le minuteur en cours garde la sienne, la barre reste juste.
const ch = { ...T.start({ min: 30 }, t0), min: 10 };
assert.strictEqual(T.view(ch, false, t0).totalMs, 30 * 60000);
// Deploy du dirigeable : part pour la durée réglée, option cochée par défaut ; le dernier démarrage gagne.
let dp = T.onDeploy(T.normalize({ min: 20 }), t0);
assert.deepStrictEqual([dp.deploy, dp.src, dp.endsAt], [true, 'deploy', t0 + 20 * 60000]);
assert.strictEqual(T.onDeploy({ min: 20 }, t0, 1200 * 1000).endsAt, t0 + 1200 * 1000, 'durée donnée');
assert.strictEqual(T.onDeploy({ min: 20, deploy: false }, t0).endsAt, null, 'option décochée');
// Entrer dans le Sandlord ne coupe pas un minuteur du Deploy (le dirigeable voyage toujours)…
assert.strictEqual(T.onSandlord(dp, true, t0 + 60000).endsAt, dp.endsAt);
assert.strictEqual(T.view(dp, true, t0 + 60000).state, 'running');
// … mais la sortie, plus récente, le relance pour la durée réglée ; un Deploy après la sortie gagne à son tour.
let ex = T.onSandlord(dp, false, t0 + 5 * 60000);
assert.deepStrictEqual([ex.src, ex.endsAt], ['exit', t0 + 25 * 60000]);
ex = T.onDeploy(ex, t0 + 6 * 60000);
assert.deepStrictEqual([ex.src, ex.endsAt], ['deploy', t0 + 26 * 60000]);
// Minuteur lancé à la sortie : l'entrée l'arrête toujours.
assert.strictEqual(T.onSandlord(T.onSandlord({}, false, t0), true, t0 + 1000).endsAt, null);
// État sauvegardé abîmé : remis à zéro.
assert.strictEqual(T.normalize({ endsAt: 5, startedAt: null }).endsAt, null);

// ---- Détection dans le log ----
const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const prices = new PriceBook(path.join(os.tmpdir(), 'tli-test-prices-sandlord.json'));
const tracker = new Tracker({ prices, items, settings: { mode: 'farm', timeMode: 'map', hubPatterns: ['/XZ_'] } });
const events = [];
tracker.on('sandlord', (e) => events.push(e.inside));
const parser = new LogParser((ev) => tracker.handle(ev));
let sec = 0;
const stamp = () => { sec++; return `[2026.12.02-16.${String(10 + Math.floor(sec / 60)).padStart(2, '0')}.${String(sec % 60).padStart(2, '0')}:224][824]`; };
const enter = (dir, name, levelId) => {
  const lines = [
    `${stamp()}TLLua: Display: [Game] LevelMgr@:LevelPath, Model = Content/Art/Maps/${dir}/${name}/${name}.umap World'/Game/Art/Maps/${dir}/${name}/${name}.${name}'`,
    `${stamp()}TLLua: Display: [Game] LevelMgr:_EnterLevelSuccess() ${levelId}`,
  ];
  for (const l of lines) parser.feed(l);
};
enter('01SD', 'XZ_YuJinZhiXiBiNanSuo200', 110);   // repaire
enter('SL', 'YunDuanLvZhou', 9999999);            // Cloud Oasis (Sandlord) : entrée
enter('SL', 'BaoZang', 9999997);                  // Quicksand Treasure Stash : toujours dans le Sandlord
enter('SL', 'YunDuanLvZhou', 9999999);            // retour à l'oasis
enter('01SD', 'XZ_YuJinZhiXiBiNanSuo200', 110);   // repaire : sortie
assert.deepStrictEqual(events, [true, false], `entrée puis sortie, reçu ${JSON.stringify(events)}`);

// Deploy (lignes du log du jeu au clic, 2026-12) : le son du bouton donne l'événement, une seule fois.
const deploys = [];
tracker.on('sandDeploy', (e) => deploys.push(e.ts));
for (const l of [
  `${stamp()}TLLua: Display: [Game] AudioMgr@PlayAudio  AudioEnum  == UI_S10_SMDH_Send`,
  `${stamp()}TLNetBase: Display: [Game] NetGame ShowWaiting`,
  `${stamp()}TLGame: Display: [Game] UIButton@ normal-click UIButton_Send`,
  `${stamp()}TLLua: Display: [Game] TipMsgShowMgr@DispatchPageRunChange PageName = S10GamePlayTradePortDetail , PageRunState = Destory `,
]) parser.feed(l);
assert.strictEqual(deploys.length, 1);

// Pendant la relecture du log au démarrage : aucun événement (le minuteur ne repart pas sur du vieux log).
tracker.replay = true;
enter('SL', 'YunDuanLvZhou', 9999999);
enter('01SD', 'XZ_YuJinZhiXiBiNanSuo200', 110);
parser.feed(`${stamp()}TLLua: Display: [Game] AudioMgr@PlayAudio  AudioEnum  == UI_S10_SMDH_Send`);
assert.strictEqual(events.length, 2);
assert.strictEqual(deploys.length, 1, 'pas de Deploy sur du vieux log');

console.log('sandlord-timer OK');
