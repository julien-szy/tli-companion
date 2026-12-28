// Popup des gains : additionne les gains ramassés pendant quelques secondes (réglable, 5 s par défaut) et les
// affiche en « +X FE ». Chaque ramassage relance le délai et fait « rebondir » le chiffre ; ensuite il monte et s'efface.
// Option « garder jusqu'à la fin de la carte » : le total reste affiché tant que la carte dure (sous-cartes comprises).
// Option « arrivée des gains » : chaque objet apparaît en petit (« +3 ») à un endroit au hasard, vole jusqu'au
// chiffre principal, et le total monte en défilant à son arrivée.
const BIG_FE = 50; // un seul objet à 50 FE ou plus : affichage plus gros et plus brillant
const RAINBOW_FE = 100; // total affiché à partir duquel le texte passe en arc-en-ciel (option)
const FLY_MS = 650; // durée du vol d'un petit gain jusqu'au total
const MAX_FLYING = 30; // au-delà (gros ramassage d'un coup), les gains arrivent directement
const END_MS = 400; // fin de carte : le temps que le total finisse de défiler, puis il s'efface
let holdMs = 5000, flyOn = true, keepMap = false;
// run : carte en cours (null hors carte). mapTotal : vrai total de cette carte, compté même si l'écran montre autre
// chose (test, placement) ou que l'option est coupée. testing : le total affiché vient du bouton Tester.
let run = null, mapTotal = 0, mapBig = false, testing = false;
let total = 0, shown = 0, timer = null, outTimer = null, big = false, rainbowOn = true, countRaf = null, flying = 0;
const el = document.getElementById('gain');
const fx = document.getElementById('fx');

function render() {
  el.innerHTML = `+${fe(shown)}<small>FE</small>`;
  el.className = 'gain show' + (big ? ' big' : '') + (rainbowOn && shown >= RAINBOW_FE ? ' rainbow' : '');
  void el.offsetWidth; // relance l'animation de rebond
  el.classList.add('bump');
}
// Le total affiché rejoint le vrai total en défilant (≈ 250 ms).
function countTo() {
  cancelAnimationFrame(countRaf);
  const from = shown, to = total, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 250);
    shown = from + (to - from) * k;
    render();
    if (k < 1) countRaf = requestAnimationFrame(step);
  };
  countRaf = requestAnimationFrame(step);
}
const placing = () => document.body.classList.contains('placing');
const visible = () => el.classList.contains('show') && !el.classList.contains('out');
// Le total de la carte en cours est (ou doit être) affiché en continu.
const held = () => keepMap && run != null && mapTotal > 0 && !testing;
function holdThenFade() {
  clearTimeout(timer); clearTimeout(outTimer);
  if (!held()) fadeAfter(keepMap && !testing ? END_MS : holdMs);
}
function fadeAfter(ms) {
  clearTimeout(timer); clearTimeout(outTimer);
  timer = setTimeout(() => {
    if (flying) return fadeAfter(ms); // des gains sont encore en vol
    el.classList.add('out');
    outTimer = setTimeout(() => { total = 0; shown = 0; big = false; testing = false; el.className = 'gain'; showMap(); }, 1000);
  }, ms);
}
// Remet à l'écran le total de la carte en cours (option activée en pleine carte, fin d'un test ou du placement).
function showMap() {
  if (!held() || placing() || mapTotal < SMALL_FE) return;
  clearTimeout(timer); clearTimeout(outTimer); cancelAnimationFrame(countRaf);
  total = shown = mapTotal; big = mapBig; smallBuf = 0;
  render();
}
// Changement de carte. Une sous-carte garde le même run : rien ne bouge.
function setRun(r) {
  if (r === run) return;
  run = r; mapTotal = 0; mapBig = false;
  if (!keepMap) return;
  smallBuf = 0;
  if (!testing && !placing() && (flying || visible())) fadeAfter(END_MS);
}
function add(value, isBig) {
  if (el.classList.contains('out')) { clearTimeout(outTimer); total = 0; shown = 0; big = false; }
  total += value;
  // Carte gardée à l'écran : une fois tout arrivé, le total affiché est exactement celui de la carte.
  if (held()) total = flying ? Math.min(total, mapTotal) : mapTotal;
  big = big || isBig;
  if (flyOn) countTo(); else { shown = total; render(); }
  holdThenFade();
}
// Petit « +X » qui part d'un point au hasard autour du total et vole jusqu'à lui.
function fly(value, isBig) {
  const p = document.createElement('div');
  p.className = 'part' + (isBig ? ' big' : '');
  p.textContent = `+${fe(value)}`;
  const W = innerWidth, H = innerHeight, a = Math.random() * Math.PI * 2;
  const rx = W * (0.32 + Math.random() * 0.14), ry = H * (0.3 + Math.random() * 0.15);
  p.style.left = `${W / 2 + Math.cos(a) * rx}px`; p.style.top = `${H / 2 + Math.sin(a) * ry}px`;
  fx.appendChild(p);
  flying++;
  holdThenFade(); // le total reste affiché pendant le vol
  requestAnimationFrame(() => requestAnimationFrame(() => { p.style.left = `${W / 2}px`; p.style.top = `${H / 2}px`; p.classList.add('go'); }));
  setTimeout(() => { p.remove(); flying--; add(value, isBig); }, FLY_MS);
}
// Petits gains (< 0,5 FE) : pas d'animation à eux seuls. Si le total est affiché, ils s'y ajoutent directement ;
// sinon ils s'accumulent et partent ensemble dès que le paquet atteint 0,5 FE.
const SMALL_FE = 0.5;
let smallBuf = 0;
function onGain(value, test) {
  if (test) {
    // Le test s'affiche seul : le total de la carte revient ensuite.
    if (!testing && keepMap) { clearTimeout(timer); clearTimeout(outTimer); cancelAnimationFrame(countRaf); total = 0; shown = 0; big = false; smallBuf = 0; el.className = 'gain'; }
    testing = true;
  } else if (run != null) {
    mapTotal += value;
    mapBig = mapBig || value >= BIG_FE;
    if (keepMap && (testing || placing())) return; // compté, affiché après
  }
  if (value >= SMALL_FE) return show(value, value >= BIG_FE);
  if (flying > 0 || visible()) { add(value, false); return; }
  smallBuf = !test && held() ? mapTotal : smallBuf + value;
  if (smallBuf >= SMALL_FE) { const v = smallBuf; smallBuf = 0; show(v, false); }
}
function show(value, isBig) {
  if (!el.classList.contains('show') || el.classList.contains('out')) { if (!flying) { total = 0; shown = 0; big = false; } }
  if (flyOn && flying < MAX_FLYING) {
    fly(value, isBig);
  } else add(value, isBig);
}

tli.onGain((g) => {
  if (!g || !(g.value > 0)) return;
  if (!g.test) setRun(g.run ?? null); // le gain peut arriver avant l'état de la nouvelle carte
  onGain(g.value, !!g.test);
});
// Couleur choisie -> variantes claire, sombre, contour et halo (mêmes effets quelle que soit la couleur).
function mix(hex, to, k) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return '#' + c.map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join(''); }
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
let lastStyle = '';
function applyStyle(p) {
  const c = /^#[0-9a-f]{6}$/i.test((p && p.color) || '') ? p.color : '#ffd447';
  const sz = Math.min(2, Math.max(0.3, +(p && p.size) || 1));
  const g = Math.min(1, Math.max(0, p && p.glow != null ? +p.glow : 1));
  rainbowOn = !(p && p.rainbow === false);
  holdMs = Math.min(15, Math.max(1, +(p && p.hold) || 5)) * 1000;
  flyOn = !(p && p.fly === false);
  const keep = !!(p && p.keepMap);
  if (keep !== keepMap) {
    keepMap = keep;
    // En pleine carte : activé, le total de la carte s'affiche ; coupé, il s'efface après la durée réglée.
    if (keep) showMap(); else if (visible() && !testing && !placing()) fadeAfter(holdMs);
  }
  const key = c + sz + '|' + g;
  if (key === lastStyle) return;
  lastStyle = key;
  const r = document.documentElement.style;
  r.setProperty('--c', c); r.setProperty('--c2', mix(c, 255, 0.55)); r.setProperty('--dk', mix(c, 0, 0.6)); r.setProperty('--ol', mix(c, 0, 0.88));
  // Halo réglable : 0 = seulement le contour, 1 = lueur complète.
  r.setProperty('--halo', rgba(c, 0.55 * g)); r.setProperty('--halo2', rgba(mix(c, 255, 0.3), 0.9 * g)); r.setProperty('--s', String(sz)); r.setProperty('--g', String(g));
}
tli.onState((s) => {
  setLang(s.settings.lang, s.settings.shortcuts);
  applyStyle(s.settings.popup);
  setRun(s.run ?? null);
  const place = !!(s.popupPlacing);
  const was = document.body.classList.contains('placing');
  document.body.classList.toggle('placing', place);
  // Pendant le placement : un exemple fixe pour voir la taille ; ensuite on revient à l'affichage normal.
  if (place && !was) { clearTimeout(timer); clearTimeout(outTimer); total = 0; big = false; el.innerHTML = `+${fe(12.3)}<small>FE</small>`; el.className = 'gain show'; }
  if (!place && was) { total = 0; shown = 0; big = false; testing = false; el.className = 'gain'; showMap(); }
  document.getElementById('placeTxt').textContent = t('pop.placeHelp');
});
document.getElementById('placeOk').onclick = () => tli.action('popupPlaced');
// Entrée ou Échap : valide la position (la fenêtre a le focus pendant le placement).
document.addEventListener('keydown', (e) => { if (document.body.classList.contains('placing') && (e.key === 'Enter' || e.key === 'Escape')) tli.action('popupPlaced'); });
