// Lecture de la commande Sandlord à l'écran (src/sandocr-core.js, src/sandocr.js) : lecture des textes OCR, vote,
// zones, déclenchement par le log (ouverture d'une commande, reroll validé), priorité de la saisie du joueur,
// durée lue pour le minuteur, et garde-fous de confidentialité dans le code (aucune écriture, aucun cache).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../src/sandocr-core');
const SandTimer = require('../src/sandtimer');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');

// ---------- Textes OCR ----------
assert.deepStrictEqual(Core.parseNeed('0/5764'), { have: 0, need: 5764 });
assert.deepStrictEqual(Core.parseNeed('Requirement0/5764'), { have: 0, need: 5764 });
assert.deepStrictEqual(Core.parseNeed('1,200 / 5 764'), { have: 1200, need: 5764 });
assert.deepStrictEqual(Core.parseNeed('12/3'), { have: 12, need: 3 });
assert.strictEqual(Core.parseNeed('5764'), null);
assert.strictEqual(Core.parseNeed('0/0'), null);
assert.strictEqual(Core.parseNeed(''), null);

const MIN = 60000;
assert.strictEqual(Core.parseTime('30m'), 30 * MIN);
assert.strictEqual(Core.parseTime('Time Taken: 1h 30m'), 90 * MIN);
assert.strictEqual(Core.parseTime('2h'), 120 * MIN);
assert.strictEqual(Core.parseTime('45 min'), 45 * MIN);
assert.strictEqual(Core.parseTime('1h30m20s'), 90 * MIN + 20000);
assert.strictEqual(Core.parseTime('01:30:00'), 90 * MIN);
assert.strictEqual(Core.parseTime('30:00'), 30 * MIN, 'mm:ss');
assert.strictEqual(Core.parseTime('3O:00'), 30 * MIN, 'O lu à la place de 0');
assert.strictEqual(Core.parseTime('12:75'), null);
assert.strictEqual(Core.parseTime('Time Taken'), null);

assert.deepStrictEqual(Core.vote(['a', 'a', 'b']), { value: 'a', count: 2, of: 3 });
assert.strictEqual(Core.vote(['a', 'b']), null, 'une seule lecture chacune : pas fiable');
assert.strictEqual(Core.vote(['a', 'a', 'b', 'b']), null, 'égalité : pas fiable');
assert.strictEqual(Core.vote([null, null]), null);

// ---------- Décision (6 lectures du besoin + 1 repérage, icône, 6 lectures du temps) ----------
const keys = new Set(['Coin_820', 'Coin_809']);
let d = Core.decide({ needTexts: ['0/5764', '0/5764', '0/5704', '0/5764', '', '0/5764', '0/5764'], good: { key: 'Coin_820', dist: 14.2, next: 30 }, timeTexts: ['30m', '30m', '3m', '', '30m', '30m'] }, keys);
assert.deepStrictEqual(d, { need: 5764, have: 0, key: 'Coin_820', timeMs: 30 * MIN });
d = Core.decide({ needTexts: ['0/5764', '0/5704'], good: { key: 'Coin_820', dist: 25, next: 27 } }, keys);
assert.deepStrictEqual(d, { need: null, have: null, key: null, timeMs: null }, 'désaccord et icône douteuse : rien');
assert.strictEqual(Core.decide({ good: { key: 'Coin_820', dist: 22.2, next: 29.5 } }, keys).key, 'Coin_820', 'icône bien devant la suivante');
assert.strictEqual(Core.decide({ good: { key: 'Coin_999', dist: 5, next: 30 } }, keys).key, null, 'clé inconnue');
assert.strictEqual(Core.decide({ timeTexts: ['500h', '500h'] }, keys).timeMs, null, 'durée hors des limites du minuteur');
assert.deepStrictEqual(Core.decide(null), { need: null, have: null, key: null, timeMs: null });

// ---------- Zones (proportions de la fenêtre) ----------
assert.deepStrictEqual(Core.normalize(undefined), Core.DEFAULTS);
assert.strictEqual(Core.DEFAULTS.on, false, 'désactivée par défaut');
assert.deepStrictEqual(Core.normZone({ x: 0.7, y: 0.1, w: 0.5, h: 0.05 }), { x: 0.7, y: 0.1, w: 0.3, h: 0.05 }, 'coupée au bord');
assert.strictEqual(Core.normZone({ x: 0.1, y: 0.1, w: 0.001, h: 0.2 }), null, 'trop petite');
assert.strictEqual(Core.normZone({ x: 'a' }), null);
const s = Core.normalize({ on: 1, zones: { need: { x: 0.77, y: 0.135, w: 0.09, h: 0.04 }, time: 'x' } });
assert.deepStrictEqual(s, { on: true, dismissed: false, zones: { need: { x: 0.77, y: 0.135, w: 0.09, h: 0.04 }, time: null } });
// La même zone tient à deux résolutions.
assert.deepStrictEqual(Core.zoneRect(s.zones.need, 1920, 1080), { x: 1478, y: 146, w: 173, h: 43 });
assert.deepStrictEqual(Core.zoneRect(s.zones.need, 3840, 2160), { x: 2957, y: 292, w: 346, h: 86 });

// ---------- Déclenchement par le log et priorité de la saisie ----------
const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const prices = new PriceBook(path.join(os.tmpdir(), 'tli-ocr-prices-' + process.pid + '.json'));
const tracker = new Tracker({ prices, items, settings: { hubPatterns: [] }, meta: { data: {}, save() {} } });
const parser = new LogParser((ev) => tracker.handle(ev));
const feed = (l) => parser.feed('[2026.12.05-19.00.00:000][  1]TLLua: Display: [Game] ' + l);
const page = (name, state) => feed(`TipMsgShowMgr@DispatchPageRunChange PageName = ${name} , PageRunState = ${state} `);
const shown = [], refreshes = [];
tracker.on('sandOrderShown', (e) => shown.push(e));
tracker.on('sandRefresh', (e) => refreshes.push(e));
feed('LevelMgr@:LevelPath, Model = Content/Art/Season/S10/Maps/YunDuanLvZhou/YunDuanLvZhou.umap World');
feed('LevelMgr:_EnterLevelSuccess() 5830');
page('S10GamePlayBuildingAirport', 'Run');
page('S10GamePlayTradePortDetail', 'Run');
assert.strictEqual(shown.length, 1);
assert.strictEqual(shown[0].reason, 'open');
const view = () => tracker.snapshot().sandPort;
let seq = view().seq;
assert.strictEqual(shown[0].seq, seq);

// Lu à l'écran : rempli, marqué « ocr » (l'œil du widget).
assert.strictEqual(tracker.setSandNeedOcr({ key: 'Coin_820', qty: 5764 }, seq), true);
assert.deepStrictEqual(view().need, { key: 'Coin_820', qty: 5764, src: 'ocr' });
assert.strictEqual(tracker.setSandNeedOcr({ key: 'Coin_820', qty: 5764 }, seq), false, 'même lecture : rien ne change');
// Une lecture lancée pour une autre commande est ignorée.
assert.strictEqual(tracker.setSandNeedOcr({ key: 'Coin_809', qty: 10 }, seq - 1), false);
// La saisie du joueur prime : une quantité tapée n'est jamais remplacée.
tracker.setSandNeed({ key: 'Coin_809', qty: 300 });
assert.strictEqual(tracker.setSandNeedOcr({ key: 'Coin_820', qty: 5764 }, seq), false);
assert.deepStrictEqual(view().need, { key: 'Coin_809', qty: 300 });
// Marchandise choisie à la main sans quantité : la lecture donne la quantité, la marchandise reste.
tracker.setSandNeed({ key: 'Coin_809', qty: 0 });
assert.strictEqual(tracker.setSandNeedOcr({ key: 'Coin_820', qty: 5764 }, seq), true);
assert.deepStrictEqual(view().need, { key: 'Coin_809', qty: 5764, src: 'ocr' });
// Marchandise non reconnue et rien de choisi : rien.
tracker.setSandNeed({ key: null, qty: 0 });
assert.strictEqual(tracker.setSandNeedOcr({ key: null, qty: 5764 }, seq), false);

// Reroll : « Refresh Orders » ouvre la confirmation (saisie effacée), le reroll a lieu quand on la valide.
tracker.setSandNeedOcr({ key: 'Coin_820', qty: 5764 }, seq);
feed('UIButton@ normal-click UIButton_Refresh');
assert.deepStrictEqual(view().need, { key: null, qty: 0 });
assert.strictEqual(refreshes.length, 1);
page('ConfirmV2', 'Run');
assert.strictEqual(shown.length, 1, 'confirmation ouverte : pas encore de reroll');
feed('UIButton@ normal-click Btn');
page('ConfirmV2', 'Destory');
assert.strictEqual(shown.length, 2);
assert.strictEqual(shown[1].reason, 'reroll');
assert.strictEqual(shown[1].seq, view().seq);
// Une autre fenêtre de confirmation, sans « Refresh Orders » : rien.
page('ConfirmV2', 'Run'); page('ConfirmV2', 'Destory');
assert.strictEqual(shown.length, 2);
// Changement de commande (fermeture puis ouverture) : nouvelle lecture.
page('S10GamePlayTradePortDetail', 'Destory');
page('S10GamePlayTradePortDetail', 'Run');
assert.strictEqual(shown.length, 3);
seq = view().seq;
assert.strictEqual(shown[2].seq, seq);

// Vieux log relu au lancement : aucune lecture.
tracker.replay = true;
page('S10GamePlayTradePortDetail', 'Destory');
page('S10GamePlayTradePortDetail', 'Run');
tracker.replay = false;
assert.strictEqual(shown.length, 3);

// ---------- Durée lue pour le minuteur lancé par Deploy ----------
const t0 = 1_000_000;
let st = SandTimer.onDeploy(SandTimer.DEFAULTS, t0, 42 * MIN);
assert.strictEqual(st.endsAt - st.startedAt, 42 * MIN, 'durée lue');
st = SandTimer.onDeploy(SandTimer.DEFAULTS, t0, null);
assert.strictEqual(st.endsAt - st.startedAt, SandTimer.DEFAULTS.min * MIN, 'sinon la durée des Réglages');

// ---------- Confidentialité : rien n'est écrit, rien n'est mis en cache, aucune fenêtre visible ----------
const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
const cap = src('ui/sandocr-capture.js'), pick = src('ui/sandocr-pick.js'), mod = src('sandocr.js');
const worker = fs.readFileSync(path.join(__dirname, '..', 'src', 'sandocr-worker.ps1'), 'utf8').replace(/^\s*#.*$/gm, '');
for (const [name, code] of [['capture', cap], ['pick', pick]]) {
  for (const bad of ['toDataURL', 'toBlob', 'createObjectURL', 'indexedDB', 'localStorage', 'sessionStorage', 'caches.', 'new Image(', 'console.', '<img', 'fetch(']) {
    assert.ok(!code.includes(bad), `${name} : pas de ${bad}`);
  }
  assert.ok(code.includes('.close()'), `${name} : l'image capturée est fermée`);
}
assert.ok(cap.includes('fill(0)'), 'capture : tampons mis à zéro');
for (const bad of ['writeFile', 'appendFile', 'createWriteStream', 'console.', "'persist:", 'thumbnailSize: { width: 1']) assert.ok(!mod.includes(bad), `sandocr.js : pas de ${bad}`);
assert.ok(/partition: PARTITION/.test(mod) && /const PARTITION = 'sandocr'/.test(mod), 'session Electron en mémoire');
assert.ok(/show: false, focusable: false/.test(mod), 'fenêtre de capture cachée, jamais au premier plan');
assert.ok(mod.includes("thumbnailSize: { width: 0, height: 0 }"), 'liste des fenêtres sans vignettes');
for (const bad of ['Out-File', 'Set-Content', 'Add-Content', 'StorageFile', 'SaveAs', 'WriteAllBytes', 'Export-', 'Invoke-WebRequest', 'Invoke-RestMethod', 'Net.WebClient']) assert.ok(!worker.includes(bad), `worker : pas de ${bad}`);
assert.ok(worker.includes('[Array]::Clear($px'), 'worker : pixels effacés');
assert.ok(worker.includes('CreateCopyFromBuffer'), 'worker : image passée en mémoire');

try { fs.unlinkSync(path.join(os.tmpdir(), 'tli-ocr-prices-' + process.pid + '.json')); } catch { /* pas créé */ }
console.log('sand-ocr OK');
