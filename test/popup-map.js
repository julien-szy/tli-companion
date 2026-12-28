// Popup des gains, option « garder le total jusqu'à la fin de la carte » : le vrai src/ui/popup.js tourne ici avec
// un faux DOM et une horloge simulée, et la carte en cours vient du vrai tracker (lignes du log du jeu).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { LogParser } = require('../src/parser');
const { Tracker } = require('../src/tracker');
const { ItemDb, PriceBook } = require('../src/prices');

const CODE = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'popup.js'), 'utf8');

function element() {
  const set = new Set();
  return {
    style: { setProperty() {} }, innerHTML: '', textContent: '', offsetWidth: 0, appendChild() {}, remove() {},
    get className() { return [...set].join(' '); },
    set className(v) { set.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => set.add(c)); },
    classList: { add: (c) => set.add(c), contains: (c) => set.has(c), toggle: (c, on) => { if (on) set.add(c); else set.delete(c); } },
  };
}

// Une fenêtre popup + un tracker en session, reliés comme dans src/main.js.
function setup(popup = {}) {
  let now = 0, seq = 0;
  const jobs = new Map();
  const later = (fn, ms) => { jobs.set(++seq, { at: now + (ms || 0), fn }); return seq; };
  const wait = (ms) => {
    const end = now + ms;
    for (;;) {
      const next = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      jobs.delete(next[0]); now = next[1].at; next[1].fn();
    }
    now = end;
  };
  const els = {};
  const get = (id) => (els[id] = els[id] || element());
  const cb = {};
  const document = { getElementById: get, createElement: element, body: element(), documentElement: element(), addEventListener() {} };
  vm.runInNewContext(CODE, {
    document, innerWidth: 460, innerHeight: 230, performance: { now: () => now },
    setTimeout: later, clearTimeout: (id) => jobs.delete(id),
    requestAnimationFrame: (fn) => later(() => fn(now), 16), cancelAnimationFrame: (id) => jobs.delete(id),
    fe: (v) => v.toFixed(2), t: (k) => k, setLang() {},
    tli: { onGain: (f) => (cb.gain = f), onState: (f) => (cb.state = f), action() {} },
  });

  const tracker = new Tracker({
    prices: new PriceBook(path.join(os.tmpdir(), 'tli-test-prices-popup.json')),
    items: new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json')),
    settings: { mode: 'farm', timeMode: 'map', hubPatterns: ['/XZ_'] },
  });
  tracker.replay = false;
  const parser = new LogParser((ev) => tracker.handle(ev));
  let sec = 0;
  const stamp = () => { sec++; return `[2026.12.02-16.${String(10 + Math.floor(sec / 60)).padStart(2, '0')}.${String(sec % 60).padStart(2, '0')}:224][824]`; };
  const settings = { enabled: true, hold: 5, fly: true, rainbow: true, keepMap: true, ...popup };
  let placing = false;
  const run = () => (tracker.session.currentRun ? tracker.session.currentRun.startedAt : null);
  const state = () => cb.state({ settings: { lang: 'fr', popup: { ...settings } }, popupPlacing: placing, run: run() });
  const enter = (dir, name, id) => {
    parser.feed(`${stamp()}TLLua: Display: [Game] LevelMgr@:LevelPath, Model = Content/Art/Maps/${dir}/${name}/${name}.umap World'/Game/Art/Maps/${dir}/${name}/${name}.${name}'`);
    parser.feed(`${stamp()}TLLua: Display: [Game] LevelMgr:_EnterLevelSuccess() ${id}`);
    state();
  };
  const gain = get('gain');
  state();
  return {
    tracker, wait, state, run,
    hub: () => enter('01SD', 'XZ_YuJinZhiXiBiNanSuo200', 110),
    map: () => enter('SL', 'YunDuanLvZhou', 9999999),
    sub: () => enter('SL', 'BaoZang', 9999997),
    gain: (value) => cb.gain({ value, run: run() }),
    test: (value) => cb.gain({ value, test: true }),
    set: (o) => { Object.assign(settings, o); state(); },
    place: (on) => { placing = on; state(); },
    visible: () => gain.classList.contains('show') && !gain.classList.contains('out'),
    fading: () => gain.classList.contains('out'),
    total: () => (gain.classList.contains('show') ? +/\+([\d.]+)/.exec(gain.innerHTML)[1] : null),
  };
}
const farm = (popup) => { const p = setup(popup); p.hub(); p.tracker.startFarm(); p.map(); assert.ok(p.run() != null); return p; };
const shows = (p, v, msg) => { assert.ok(p.visible(), `${msg} : doit être affiché`); assert.strictEqual(p.total(), v, msg); };

for (const fly of [true, false]) {
  // Toute la carte : le total reste et s'accumule, sous-carte comprise, puis s'efface au repaire.
  let p = farm({ fly });
  p.gain(3); p.wait(60000);
  shows(p, 3, 'une minute après');
  const r = p.run();
  p.sub(); p.wait(20000);
  assert.strictEqual(p.run(), r, 'la sous-carte garde le même run');
  shows(p, 3, 'sous-carte');
  p.gain(2); p.gain(0.2); p.wait(20000);
  shows(p, 5.2, 'ramassage en sous-carte');
  p.map(); p.wait(20000);
  shows(p, 5.2, 'retour dans la carte');
  p.gain(1); p.hub(); // ramassé juste avant de sortir
  p.wait(1200);
  assert.ok(p.fading(), 'animation de sortie');
  assert.strictEqual(p.total(), 6.2, 'le dernier gain est compté');
  p.wait(1500);
  assert.strictEqual(p.total(), null, 'effacé au repaire');
  // Carte suivante : repart de zéro.
  p.map(); p.wait(3000);
  assert.strictEqual(p.total(), null, 'rien avant le premier gain');
  p.gain(4); p.wait(30000);
  shows(p, 4, 'nouvelle carte');
  // Arrêt de la session en pleine carte.
  p.tracker.stopFarm(); p.state(); p.wait(3000);
  assert.strictEqual(p.total(), null, 'session arrêtée');
}

// Petits gains : affichés dès 0,5 FE, total exact.
let p = farm();
p.gain(0.3); p.wait(2000);
assert.strictEqual(p.total(), null);
p.gain(0.3); p.wait(30000);
shows(p, 0.6, 'petits gains');

// Bouton Tester en pleine carte : le test s'affiche seul, s'efface, et le vrai total revient.
p = farm();
p.gain(3); p.wait(5000);
p.test(10); p.wait(1000);
shows(p, 10, 'test seul');
p.gain(2); p.wait(1000);
shows(p, 10, 'gain réel pendant le test');
p.wait(10000);
shows(p, 5, 'vrai total après le test');
// Sans session : le test s'efface.
p = setup();
p.test(10); p.wait(1000);
shows(p, 10, 'test hors session');
p.wait(10000);
assert.strictEqual(p.total(), null, 'pas de total bloqué');

// Placement en pleine carte : le total revient ensuite.
p = farm();
p.gain(3); p.wait(5000);
p.place(true); p.gain(2); p.wait(20000);
p.place(false); p.wait(100);
shows(p, 5, 'après le placement');

// Réglage changé pendant la carte.
p = farm({ keepMap: false });
p.gain(3); p.wait(10000);
assert.strictEqual(p.total(), null, 'option coupée : durée normale');
p.set({ keepMap: true }); p.wait(60000);
shows(p, 3, 'activée : total de la carte');
p.gain(1); p.set({ keepMap: false }); p.wait(3000);
shows(p, 4, 'coupée : encore la durée réglée');
p.wait(10000);
assert.strictEqual(p.total(), null, 'puis effacé');
// Activée pendant un test : le test ne reste pas.
p.test(10); p.wait(1000); p.set({ keepMap: true }); p.wait(10000);
shows(p, 4, 'activée pendant un test');

console.log('popup-map OK');
