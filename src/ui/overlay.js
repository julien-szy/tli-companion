const $ = (id) => document.getElementById(id);
let seen = new Set();
let firstRender = true;
// HUD modulable : la même page sert de fenêtre détachée pour un seul bloc (overlay.html?pane=<id>, HUD.PANES).
const PANE = (() => { const id = new URLSearchParams(location.search).get('pane'); return id && HUD.PANE[id] ? id : null; })();
const IC_OUT = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
const IC_IN = '<svg viewBox="0 0 24 24"><path d="M10 14l-6 6M4 14v6h6M14 4h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5M14 10l-4 4"/></svg>';
if (PANE) {
  document.body.classList.add('pane', 'pane-' + PANE);
  const panel = document.querySelector('.panel'), body = panel.querySelector('.body');
  const head = document.createElement('div');
  head.className = 'phead';
  head.innerHTML = `<span class="pname"></span><svg class="plock" viewBox="0 0 24 24"><path d="M12 17v4M8 3h8l-1 7 3 3H6l3-3z"/></svg><button class="pdone" hidden></button><button class="pattach">${IC_IN}</button>`;
  panel.insertBefore(head, panel.firstChild);
  head.querySelector('.pattach').onclick = () => tli.action('paneDetach', { id: PANE, on: false });
  head.querySelector('.pdone').onclick = () => tli.action('hudEdit', false);
  const empty = document.createElement('div');
  empty.className = 'pempty'; empty.hidden = true;
  body.insertBefore(empty, body.firstChild);
  // FE/h : sort de la barre du haut (cachée ici) et s'affiche en grand.
  if (PANE === 'rate') { const r = document.querySelector('[data-pane="rate"]'); r.classList.add('prate'); body.appendChild(r); }
  document.querySelectorAll(`[data-pane="${PANE}"]`).forEach((el) => el.classList.add('pane-on'));
} else {
  // Widget : petit bouton « détacher » dans chaque bloc (au survol) ; Oasis stock a le sien dans son titre.
  const HOST = { rate: ['.mini [data-pane="rate"]'], now: ['.now .top'], stats: ['#statGrid', true], line: ['#infoLine', true], tartarus: ['#tart'], sandlord: ['#sland'], drops: ['.dhead', false, '#dropsSwitch'] };
  for (const [id, [sel, abs, before]] of Object.entries(HOST)) {
    const host = document.querySelector(sel);
    const b = document.createElement('button');
    b.className = 'pdbtn' + (abs ? ' pdabs' : '');
    b.dataset.pd = id;
    b.innerHTML = IC_OUT;
    b.onclick = (e) => { e.stopPropagation(); tli.action('paneDetach', { id, on: true }); };
    host.insertBefore(b, before ? host.querySelector(before) : null);
  }
  // « Disposer le HUD » : poignée de chaque bloc du corps (glisser pour changer sa place).
  // (Oasis stock : ajoutée après la création de son contenu, plus bas.)
  const GRIP = { now: '.now', stats: '#statGrid', line: '#infoLine', tartarus: '#tart', sandlord: '#sland', drops: '.dhead' };
  for (const [id, sel] of Object.entries(GRIP)) addGrip(id, document.querySelector(sel));
  $('hudBarDone').onclick = () => tli.action('hudEdit', false);
}
function addGrip(id, host) {
  const g = document.createElement('button');
  g.className = 'pgrip'; g.dataset.grip = id;
  host.appendChild(g);
  g.addEventListener('pointerdown', (e) => startDrag(e, id, g));
}
// Ordre des blocs du widget (Réglages › Contenu du widget, ou glisser en mode « Disposer le HUD »).
let hudOrder = HUD.ORDER;
function applyOrder() {
  hudOrder.forEach((id, i) => document.querySelectorAll(`[data-pane="${id}"]`).forEach((el) => (el.style.order = i + 1)));
}
// Glisser une poignée : un trait montre où le bloc va ; au lâcher, l'app enregistre le nouvel ordre.
let drag = null;
// Suivi sur toute la fenêtre (la capture du pointeur n'est pas garantie sur une fenêtre transparente).
const onDragMove = (ev) => dragMove(ev.clientY);
const onDragUp = () => endDrag();
function startDrag(e, id, grip) {
  e.preventDefault(); e.stopPropagation();
  try { grip.setPointerCapture(e.pointerId); } catch { /* suivi par la fenêtre */ }
  drag = { id, before: null, after: null };
  document.querySelectorAll(`[data-pane="${id}"]`).forEach((el) => el.classList.add('dragging'));
  window.addEventListener('pointermove', onDragMove);
  window.addEventListener('pointerup', onDragUp);
  window.addEventListener('blur', onDragUp);
  dragMove(e.clientY);
}
function dragMove(y) {
  if (!drag) return;
  // Blocs visibles du corps, dans l'ordre affiché (premier élément de chacun ; les drops vont jusqu'à leur liste).
  const blocks = hudOrder.filter((id) => id !== drag.id).map((id) => {
    const els = [...document.querySelectorAll(`.body > [data-pane="${id}"]`)].filter((el) => getComputedStyle(el).display !== 'none');
    if (!els.length) return null;
    const r = els.map((el) => el.getBoundingClientRect());
    return { id, top: Math.min(...r.map((x) => x.top)), bottom: Math.max(...r.map((x) => x.bottom)) };
  }).filter(Boolean).sort((a, b) => a.top - b.top);
  const next = blocks.find((b) => y < (b.top + b.bottom) / 2);
  const prev = [...blocks].reverse().find((b) => b !== next && (!next || b.bottom <= next.top + 1));
  drag.before = next ? next.id : null; drag.after = next ? null : prev ? prev.id : null;
  const line = $('pDrop');
  line.hidden = !blocks.length;
  line.style.top = Math.round(next ? next.top - 5 : prev ? prev.bottom + 2 : y) + 'px';
}
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  window.removeEventListener('pointermove', onDragMove);
  window.removeEventListener('pointerup', onDragUp);
  window.removeEventListener('blur', onDragUp);
  $('pDrop').hidden = true;
  document.querySelectorAll('.dragging').forEach((el) => el.classList.remove('dragging'));
  const o = HUD.moveTo(hudOrder, d.id, d.before, d.after);
  if (o.join() !== hudOrder.join()) { hudOrder = o; applyOrder(); tli.action('hudOrder', o); }
}

$('btnCollapse').onclick = () => tli.action('collapse');
$('btnDash').onclick = () => tli.action('dashboardToggle');
$('btnPause').onclick = () => tli.action('pause');
$('btnHide').onclick = () => tli.action('hideOverlay');
$('updBtn').onclick = () => tli.action('installUpdate');
// Menu ⋯ (pendant une session) : arrêter et relancer, ou réinitialiser avec un 2e clic dans les 3 secondes.
let resetTimer = null;
const disarm = () => {
  clearTimeout(resetTimer); resetTimer = null;
  $('btnReset').classList.remove('armed');
  $('resetLbl').textContent = t('ov.reset'); $('resetHelp').textContent = t('ov.resetHelp');
};
// Widget réduit : la fenêtre ne fait que la hauteur de la barre, on l'agrandit le temps que le menu est ouvert.
const closeMenu = () => {
  const wasOpen = !$('sMenu').hidden;
  $('sMenu').hidden = true; disarm();
  if (wasOpen) tli.action('menuSpace', 0);
};
const openMenu = () => {
  $('sMenu').hidden = false;
  if (document.body.classList.contains('collapsed')) tli.action('menuSpace', Math.ceil($('sMenu').getBoundingClientRect().bottom) + 10);
};
$('btnMore').onclick = (e) => { e.stopPropagation(); if ($('sMenu').hidden) openMenu(); else closeMenu(); };
$('btnRestart').onclick = () => { closeMenu(); tli.action('restartFarm'); };
$('btnReset').onclick = () => {
  if (!resetTimer) {
    $('btnReset').classList.add('armed');
    $('resetLbl').textContent = t('ov.resetConfirm'); $('resetHelp').textContent = t('ov.resetConfirmHelp');
    resetTimer = setTimeout(disarm, 3000);
    return;
  }
  closeMenu(); tli.action('resetFarm');
};
document.addEventListener('click', (e) => { if (!$('sMenu').hidden && !e.target.closest('#sMenu') && !e.target.closest('#btnMore')) closeMenu(); });
// Bouton du bas : derniers drops → plus rentables de la session → plus rentables de la carte.
const DROP_MODES = ['recent', 'value', 'map'];
let dropsSort = 'recent';
$('dropsSwitch').onclick = () => tli.action('dropsSort', DROP_MODES[(DROP_MODES.indexOf(dropsSort) + 1) % DROP_MODES.length]);
$('btnLock').onclick = () => tli.action('lock', true);
$('unpriced').onclick = () => tli.action('dashboard', 'unpriced');
$('gearWait').onclick = () => tli.action('dashboard', 'identify');
let prismId = null;
$('prismPurple').onclick = () => prismId && tli.action('prismRarity', { id: prismId, gold: false });
$('prismGold').onclick = () => prismId && tli.action('prismRarity', { id: prismId, gold: true });
let recording = false;
$('btnRec').onclick = () => tli.action(recording ? 'stopFarm' : 'startFarm');
$('slBtn').onclick = (e) => { e.stopPropagation(); tli.action('sandlordStart'); }; // minuteur Sandlord : démarrer ou relancer
$('slPause').onclick = (e) => { e.stopPropagation(); tli.action('sandlordPause'); }; // pause / reprise
$('slStop').onclick = (e) => { e.stopPropagation(); tli.action('sandlordStop'); }; // arrêter et effacer
// Bloc « Oasis stock » (sandgoods.js) : dans le Sandlord, sauf s'il est masqué (Contenu du widget) ou détaché
// dans sa propre fenêtre. Aussi en mode réduit (sous la barre) et ultra minimal (sous les lignes), plus serré :
// la fenêtre grandit alors de sa hauteur (action « sandSpace »).
const sGoods = SandGoods($('sGoods'), { detached: !!PANE });
if (!PANE) addGrip('sandgoods', $('sGoods'));
const sgHome = $('sGoods').parentNode, sgNext = $('sGoods').nextSibling;
const slHome = $('sland').parentNode, slNext = $('sland').nextSibling;
let sgSpace = 0;
// Hauteur ajoutée au widget réduit ou ultra : bloc « Oasis stock » et rappel du minuteur Sandlord, s'ils y sont.
function sandSpace() {
  if (PANE) return;
  const b = document.body, ultra = b.classList.contains('ultra'), small = ultra || b.classList.contains('collapsed');
  const kids = [$('sGoods'), $('sland')].filter((el) => small && !el.hidden && getComputedStyle(el).display !== 'none');
  const h = kids.length ? kids.reduce((n, el) => n + Math.ceil(el.getBoundingClientRect().height), 0) + (kids.length - 1) * (ultra ? 4 : 8) + (ultra ? 4 : 8) : 0;
  if (h !== sgSpace) { sgSpace = h; tli.action('sandSpace', h); }
}
new ResizeObserver(sandSpace).observe($('sGoods'));
new ResizeObserver(sandSpace).observe($('sland'));
function renderGoods(s, det) {
  const ov = s.settings.overlay, v = s.sandPort;
  const on = !!v && !(ov.hide || []).includes('sandgoods') && !det.has('sandgoods');
  const ultra = !PANE && !!ov.ultra, compact = on && (ultra || (!PANE && ov.collapsed));
  // Ultra : le panneau est caché, le bloc passe sous les lignes ; sinon il reste à sa place dans le widget.
  const el = $('sGoods');
  if (ultra && el.parentNode !== $('sgUltra')) $('sgUltra').appendChild(el);
  else if (!ultra && el.parentNode !== sgHome) sgHome.insertBefore(el, sgNext);
  // Minuteur Sandlord (rappel de la dernière minute) : en ultra, au-dessus du bloc.
  const sl = $('sland');
  if (ultra && sl.parentNode !== $('sgUltra')) $('sgUltra').insertBefore(sl, $('sgUltra').firstChild);
  else if (!ultra && sl.parentNode !== slHome) slHome.insertBefore(sl, slNext);
  if (ultra) {
    const n = (ov.ultraLines || ['rec', 'map', 'ph', 'sess']).length || 1;
    document.body.style.setProperty('--uh', (12 + n * 24) + 'px');
  }
  el.hidden = !on;
  el.classList.toggle('sg-compact', compact);
  document.body.classList.toggle('sgon', on);
  if (on) sGoods.render(v);
  sandSpace();
}

// Double-clic sur la barre = réduire / agrandir
document.querySelector('.mini').ondblclick = () => tli.action('collapse');
// Mode ultra minimal : double-clic = ouvrir le tableau de bord.
$('ultra').ondblclick = () => tli.action('dashboardToggle');
const uVal = (el, v, signed = true) => { el.textContent = fe(v, signed); el.className = v > 0 ? 'up' : v < 0 ? 'un' : 'uz'; };

// Icônes « agrandir » / « réduire » (coins vers l'extérieur ou vers l'intérieur).
const IC_EXPAND = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>';
const IC_COLLAPSE = '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>';

// Unité du gain affiché dans le widget : FE par minute, par heure (défaut) ou par jour (24 h au même rythme).
const RATE = { min: { k: 1 / 60, short: 'fe.min', long: 'ov.perMinShort' }, hour: { k: 1, short: 'fe.h', long: 'ov.perHourShort' }, day: { k: 24, short: 'fe.day', long: 'ov.perDayShort' } };
const rateUnit = (s) => (RATE[s.settings.overlay.rateUnit] ? s.settings.overlay.rateUnit : 'hour');
const rate = (s, perHour) => perHour * RATE[rateUnit(s)].k;

function setVal(el, v, signed = true) {
  el.textContent = fe(v, signed);
  el.className = el.className.replace(/\b(pos|neg|zero)\b/g, '').trim() + ' ' + cls(v);
}

tli.onState((s) => {
  applyUserFont(s.settings.font); // polices choisies (Réglages › Général)
  if (setLang(s.settings.lang, s.settings.shortcuts)) { firstRender = true; $('recent').dataset.html = ''; }
  // Fenêtre détachée : jamais réduite ni ultra (ce sont des modes du widget).
  const collapsed = !PANE && !!s.settings.overlay.collapsed;
  // Blocs détachés dans leur propre fenêtre : absents du widget.
  const det = new Set(PANE ? [] : (s.hud && s.hud.detached) || HUD.detachedIds(s.settings.hud));
  document.querySelectorAll('[data-pane]').forEach((el) => el.classList.toggle('pdet', det.has(el.dataset.pane)));
  document.querySelectorAll('.pdbtn').forEach((b) => (b.title = t('sg.detach')));
  if (!drag) { hudOrder = HUD.normalizeOrder(s.settings.hud && s.settings.hud.order); applyOrder(); }
  // Infos choisies dans Réglages > Contenu du widget : les autres sont masquées.
  const off = new Set(s.settings.overlay.hide || []);
  document.querySelectorAll('[data-w]').forEach((el) => el.classList.toggle('woff', off.has(el.dataset.w)));
  const nStats = ['session', 'perHour', 'maps'].filter((k) => !off.has(k)).length;
  $('statGrid').classList.toggle('woff', !nStats);
  $('statGrid').style.gridTemplateColumns = `repeat(${Math.max(1, nStats)}, 1fr)`;
  $('infoLine').classList.toggle('woff', ['avg', 'avgTime', 'cost', 'total'].every((k) => off.has(k)));
  document.body.classList.toggle('collapsed', collapsed);
  $('icCollapse').innerHTML = collapsed ? IC_EXPAND : IC_COLLAPSE;
  $('btnCollapse').title = t(collapsed ? 'ov.expand' : 'ov.collapse.title');
  document.body.classList.toggle('solid', !!s.settings.overlay.solid);
  // Style du widget (Réglages › Apparence) et options de lisibilité : contour des chiffres, contraste renforcé.
  const ov = s.settings.overlay, skin = ov.skin || 'registre';
  const href = skin === 'classic' ? null : 'skins/' + skin + '.css';
  if ($('skinCss').getAttribute('href') !== href) { if (href) $('skinCss').setAttribute('href', href); else $('skinCss').removeAttribute('href'); }
  document.body.classList.toggle('hc', !!ov.hc);
  document.body.classList.toggle('outline', !!ov.outline);
  document.body.classList.toggle('plain', !!(ov.hc || ov.outline)); // texte plein : pas de dorure en dégradé
  // Contraste renforcé : fond presque opaque quoi qu'indique le réglage d'opacité.
  const bga = ov.hc ? Math.max(0.9, ov.bgOpacity ?? 1) : (ov.bgOpacity ?? 1);
  document.documentElement.style.setProperty('--bga', bga);
  document.body.classList.toggle('thinbg', bga < 0.6);
  document.body.classList.toggle('unitp', !!s.settings.overlay.unitPrice);
  document.body.classList.toggle('noflash', !!s.settings.overlay.noFlash);
  document.body.classList.toggle('compact', !!s.settings.overlay.compact);
  // Mode ultra minimal (Réglages > Widget) : enregistrement, carte en cours, FE/h, session.
  const ultra = !PANE && !!s.settings.overlay.ultra;
  document.body.classList.toggle('ultra', ultra);
  if (ultra) {
    const lines = s.settings.overlay.ultraLines || ['rec', 'map', 'ph', 'sess'];
    document.querySelectorAll('[data-ul]').forEach((el) => (el.hidden = !lines.includes(el.dataset.ul)));
    const ss = s.session, c = s.current || s.lastRun;
    const st = !s.recording ? 'off' : ss.paused ? 'pause' : 'rec';
    $('uRec').className = 'u' + st;
    $('uRec').innerHTML = st === 'rec' ? '<i></i>REC' : esc(t(st === 'pause' ? 'ov.u.pause' : 'ov.u.off'));
    $('uTime').textContent = s.recording ? dur(ss.realTimeMs) : '';
    if (c) { uVal($('uMap'), c.profit); $('uMapLbl').textContent = `${t(s.current ? 'ov.u.map' : 'ov.u.last')} · ${dur(c.durationMs)}`; }
    else { $('uMap').textContent = '–'; $('uMap').className = 'uz'; $('uMapLbl').textContent = t('ov.u.map'); }
    $('uPh').textContent = fe(rate(s, ss.perHour));
    $('uPhLbl').textContent = t(RATE[rateUnit(s)].short);
    uVal($('uSess'), ss.profit);
    $('uRuns').textContent = t('ov.u.session', { n: ss.runs });
  }
  // Verrouillé : rappel du raccourci quelques secondes juste après le verrouillage.
  // Fenêtre détachée : pas verrouillée pendant « Disposer le HUD ».
  const hudEdit = !!(PANE ? s.pane && s.pane.edit : s.hud && s.hud.edit);
  const locked = !!s.settings.overlay.locked && !hudEdit;
  if (locked && !PANE && !document.body.classList.contains('locked')) {
    $('lockHint').textContent = t('ov.lockedHint');
    $('lockHint').hidden = false;
    clearTimeout(window.lockHintTimer);
    window.lockHintTimer = setTimeout(() => ($('lockHint').hidden = true), 6000);
  }
  if (!locked) $('lockHint').hidden = true;
  document.body.classList.toggle('locked', locked);
  $('btnLock').title = t('ov.lock');
  $('lockMark').title = t('ov.lockedHint');

  // Bouton d'enregistrement : orange « Démarrer », vert « REC 12:34 » pendant une session.
  recording = s.recording;
  $('btnRec').classList.toggle('on', recording);
  // Bouton compact : ▶ seul à l'arrêt, ● + chrono pendant une session, ⏸ orange en pause.
  const paused = recording && s.session.paused;
  $('btnRec').classList.toggle('paused', paused);
  $('recLbl').textContent = recording ? dur(s.session.realTimeMs) : '';
  $('btnPause').hidden = !recording;
  $('btnMore').hidden = !recording;
  if (!recording && !$('sMenu').hidden) closeMenu();
  const np = recording ? s.unpriced || 0 : 0;
  $('unpriced').hidden = !np;
  if (np) { $('unpriced').textContent = t('ov.unpriced', { n: np }); $('unpriced').title = t('ov.unpricedTip'); }
  const gw = recording ? s.gearWaiting || 0 : 0; // pièces de la carte à identifier
  $('gearWait').hidden = !gw;
  if (gw) { $('gearWait').textContent = t('ov.identify', { n: gw }); $('gearWait').title = t('ov.identifyTip'); }
  const hcView = !!(s.viewHc ?? s.hardcore); // ligue affichée (Réglages › Général › Ligue)
  $('hcNote').hidden = !hcView;
  if (hcView) { $('hcNote').textContent = t('hc.badge'); $('hcNote').title = t('hc.tip'); }
  // Prisme ramassé : violet ou doré ?
  const pa = s.prismAsk;
  $('prismAsk').hidden = !pa;
  prismId = pa ? pa.id : null;
  if (pa) {
    if ($('prismImg').getAttribute('src') !== (pa.img || '')) $('prismImg').src = pa.img || '';
    $('prismTxt').textContent = t('prism.ask', { name: pa.name.replace(/^Ethereal Prism: /, '') }) + (pa.left > 1 ? ` (${pa.left})` : '');
    $('prismPurple').textContent = t('prism.purple', { fe: fe(pa.lo) });
    $('prismGold').textContent = t('prism.gold', { fe: fe(pa.hi) });
  }
  $('btnPause').innerHTML = paused ? '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>' : '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>';
  $('btnPause').title = paused ? t(s.session.pauseAuto ? 'ov.resumeAuto' : 'ov.resume') : t('ov.pause');
  $('btnRec').title = t(recording ? 'ov.recStop' : 'ov.recStart');

  // Mise à jour téléchargée : bouton pour redémarrer tout de suite (sinon elle s'installe toute seule au repaire).
  const ready = s.update && s.update.state === 'ready';
  $('updReady').hidden = !ready;
  if (ready) { $('updText').textContent = t('ov.updReady', { v: s.update.version }); $('updBtn').textContent = t('ov.updRestart'); }

  // Avertissements
  let warn = '';
  if (s.status.state === 'nolog') warn = t('warn.nolog');
  else if (s.status.state === 'loading') warn = t('warn.loading', { pct: Math.round(s.status.progress * 100) });
  else if (s.status.state === 'error') warn = t('warn.error', { msg: s.status.error || '' });
  else if (s.logView && s.logView.logsOn === false) warn = t('warn.logsOff');
  else if (!s.snapshotReady) warn = t('warn.nobag');
  $('warn').hidden = !warn;
  $('warn').textContent = warn;

  const ss = s.session;
  // Gain par minute, heure ou jour (Réglages > Widget).
  setVal($('perHour'), rate(s, ss.perHour), false);
  setVal($('sPerHour'), rate(s, ss.perHour), false);
  $('perHourLbl').textContent = t(RATE[rateUnit(s)].short);
  $('sPerHourLbl').textContent = t(RATE[rateUnit(s)].long);
  setVal($('sProfit'), ss.profit);
  $('sRuns').textContent = ss.runs;
  setVal($('sAvg'), ss.avgPerRun);
  $('sAvgT').textContent = ss.runs ? dur(ss.avgRunMs) : '–';
  $('sTime').textContent = dur(s.timeMode === 'map' ? ss.mapTimeMs : ss.realTimeMs);
  setVal($('sCost'), ss.cost);
  $('sCostBox').title = costTip(ss.costBreakdown);

  // Compteur Tartarus (x/48), avec le repère d'entrée à 36.
  const tt = s.tartarus;
  $('tart').hidden = !tt;
  if (tt) {
    $('tartVal').textContent = `${tt.value}/${tt.max}`;
    $('tartFill').style.width = `${Math.min(100, (tt.value / tt.max) * 100)}%`;
    $('tartMark').style.left = `${(tt.entry / tt.max) * 100}%`;
    $('tart').classList.toggle('full', tt.value >= tt.max);
    $('tart').classList.toggle('ready', tt.value < tt.max && tt.value >= tt.entry);
    $('tart').title = t('tart.tip', { entry: tt.entry, max: tt.max });
  }

  // Minuteur Sandlord : affiché dès que le joueur est passé par le Sandlord (ou l'a lancé), ou s'il tourne ; jamais
  // quand la fonction est désactivée. Mode « son seulement » : barre masquée, sauf le rappel de la dernière minute
  // (barre rouge, secondes), qui se montre aussi en mode réduit et ultra.
  const sl = s.sandlord;
  const small = !!(ultra || collapsed);
  const slOn = !!sl && !det.has('sandlord') && (sl.seen || sl.state !== 'idle') && (small ? sl.reminding : sl.bar);
  $('sland').hidden = !slOn;
  document.body.classList.toggle('slon', !!(slOn && small));
  if (slOn) {
    const warn = sl.reminding;
    $('slVal').textContent = sl.state === 'ready' ? t('sl.ready.short') : sl.state === 'inside' ? t('sl.inside')
      : warn ? t('sl.secs', { n: Math.ceil(sl.leftMs / 1000) }) : slClock(sl.leftMs);
    $('slFill').style.width = `${sl.state === 'idle' || sl.state === 'inside' ? 0 : Math.min(100, (1 - sl.leftMs / Math.max(1, sl.totalMs)) * 100)}%`;
    $('sland').classList.toggle('ready', sl.state === 'ready');
    $('sland').classList.toggle('inside', sl.state === 'inside');
    $('sland').classList.toggle('paused', sl.state === 'paused');
    $('sland').classList.toggle('warn', warn);
    const running = sl.state === 'running' || sl.state === 'ready' || sl.state === 'paused';
    $('slIc').setAttribute('d', running ? 'M12 4a8 8 0 1 0 8 8h-2.5A5.5 5.5 0 1 1 12 6.5V10l5-4.5L12 1z' : 'M7 4l13 8-13 8z');
    $('slBtn').title = t(running ? 'sl.restartTip' : 'sl.startTip', { n: sl.min });
    // Pause / reprise : minuteur en cours ; stop : en cours, en pause ou arrivé à 0.
    $('slPause').hidden = !(sl.state === 'running' || sl.state === 'paused');
    $('slPauseIc').setAttribute('d', sl.state === 'paused' ? 'M7 4l13 8-13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z');
    $('slPause').title = t(sl.state === 'paused' ? 'sl.resumeTip' : 'sl.pauseTip');
    $('slStop').hidden = !running;
    $('slStop').title = t('sl.stopTip');
    $('sland').title = sl.state === 'paused' ? t('sl.pausedTip') : t(sl.auto ? 'sl.tipAuto' : 'sl.tipManual', { n: sl.min });
  }

  renderGoods(s, det);
  // Widget en mode « Disposer le HUD » (déplié) : poignées pour réordonner ses blocs.
  const arrange = !PANE && hudEdit && !collapsed && !ultra;
  document.body.classList.toggle('hudedit', arrange);
  if (arrange) { $('hudBarTxt').textContent = t('hud.orderHint'); $('hudBarDone').textContent = t('hud.done'); }
  document.querySelectorAll('.pgrip').forEach((g) => (g.title = t('hud.grip')));

  // Carte en cours (ou dernière carte quand on est au repaire)
  const c = s.current || s.lastRun;
  $('curLabel').textContent = t(s.current ? 'ov.currentMap' : s.lastRun ? 'ov.lastMap' : 'ov.inHideout');
  if (c) {
    setVal($('curProfit'), c.profit);
    const place = mapPlace(c.name, c.zones);
    $('curName').textContent = place ? `${place} · ${c.name}` : c.name;
    $('curTime').textContent = dur(c.durationMs);
    $('curCost').textContent = c.cost ? t('ov.costOf', { fe: fe(c.cost, true) }) : '';
    // Sous-carte (Arcana, Vorax…) : son loot à part, le total de la carte reste au-dessus.
    $('curSub').hidden = !c.sub;
    if (c.sub) $('curSub').innerHTML = `<span>→ ${esc(c.sub.zone)}${ss.modeNow ? ` <em style="opacity:.7;font-style:normal">${dur(ss.modeNow.ms)}</em>` : ''}</span><b class="${cls(c.sub.loot)}">${fe(c.sub.loot, true)}</b>`;
    setVal($('miniMap'), c.profit);
    $('miniMapLbl').textContent = s.current ? dur(c.durationMs) : t('ov.last');
  } else {
    $('curProfit').textContent = '–'; $('curProfit').className = '';
    $('curName').textContent = t(recording ? 'ov.waiting' : 'ov.pressStart');
    $('curTime').textContent = ''; $('curCost').textContent = ''; $('curSub').hidden = true;
    $('miniMap').textContent = '–'; $('miniMapLbl').textContent = t('ov.map');
  }

  // Derniers drops, ou drops les plus rentables de la session (Réglages > Widget).
  // Les nouveaux (ou ceux dont la quantité a changé) clignotent.
  const sort = DROP_MODES.includes(s.settings.overlay.dropsSort) ? s.settings.overlay.dropsSort : 'recent';
  dropsSort = sort;
  $('dropsMode').textContent = t('ov.dm.' + sort);
  const byValue = sort === 'value' || sort === 'map';
  const titleKey = sort === 'map' ? 'ov.mapDrops' : byValue ? 'ov.topDrops' : 'ov.recentDrops';
  if ($('dropsTitle').dataset.i18n !== titleKey) {
    $('dropsTitle').dataset.i18n = titleKey;
    $('dropsTitle').textContent = t(titleKey);
    firstRender = true;
  }
  // Liste « Carte » dans une sous-carte : son nom à la place du titre.
  const subZone = sort === 'map' && s.current && s.current.sub ? s.current.sub.zone : null;
  const want = subZone ? `→ ${subZone}` : t(titleKey);
  if ($('dropsTitle').textContent !== want) { $('dropsTitle').textContent = want; firstRender = true; }
  const list = byValue
    ? ((sort === 'map' ? s.mapDrops : s.topDrops) || []).map((e) => ({ key: `${e.id}|${e.qty}`, img: e.img, name: e.name, tip: e.name, delta: e.qty, value: e.value, unit: e.unit, oldDays: e.oldDays }))
    : s.recent.slice(0, 40).map((e) => ({ key: `${e.ts}|${e.id}|${e.delta}`, img: e.img, name: e.name, tip: `${e.name} — ${zoneLabel(e.zone)}`, delta: e.delta, value: e.value, unit: e.unit, oldDays: e.oldDays }));
  const html = list.map((e) => {
    const isNew = !firstRender && !seen.has(e.key);
    return `<div class="row${isNew ? ' new' : ''}" data-k="${esc(e.key)}">${icon(e.img)}<span class="n" title="${esc(e.tip)}">${esc(e.name)}</span><span class="q">${qty(e.delta)}</span><span class="up1" title="${esc(t('ov.unitTip'))}">${e.unit ? '@' + fe(e.unit) : ''}</span><span class="val ${cls(e.value)}"${e.oldDays ? ` title="${esc(t('price.oldTip', { n: e.oldDays }))}"` : ''}>${e.oldDays ? '~' : ''}${fe(e.value, true)}</span></div>`;
  }).join('');
  const box = $('recent');
  if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
  seen = new Set(list.map((e) => e.key));
  firstRender = false;
  if (PANE) renderPane(s);
});

// Fenêtre détachée : titre, mode « Disposer le HUD » (cadre, bouton Terminé, texte quand le bloc est vide) ;
// dit à l'app si le bloc a quelque chose à montrer (la fenêtre se montre ou se cache) et la hauteur du contenu.
let paneVis = null, paneH = 0;
function paneFit() {
  if (!PANE || HUD.PANE[PANE].free) return;
  const h = Math.ceil(document.querySelector('.panel').getBoundingClientRect().height);
  if (h && h !== paneH) { paneH = h; tli.action('paneFit', { id: PANE, h }); }
}
if (PANE) new ResizeObserver(paneFit).observe(document.querySelector('.panel'));
function renderPane(s) {
  const edit = !!(s.pane && s.pane.edit), head = document.querySelector('.phead');
  document.body.classList.toggle('editing', edit);
  head.querySelector('.pname').textContent = t('hud.p.' + PANE);
  head.querySelector('.pattach').title = t('sg.attach');
  const done = head.querySelector('.pdone');
  done.hidden = !edit; done.textContent = t('hud.done');
  const vis = [...document.querySelectorAll('.pane-on')].some((el) => !el.hidden && getComputedStyle(el).display !== 'none');
  const empty = document.querySelector('.pempty');
  empty.hidden = vis || !edit; empty.textContent = t('hud.empty');
  if (vis !== paneVis) { paneVis = vis; tli.action('paneVis', { id: PANE, on: vis }); }
  paneFit();
}


// Résumé de la carte qu'on vient de finir : profit, rang parmi les cartes du jour, écart avec la moyenne de la session.
let mapSumTimer = null;
tli.onMapSummary((m) => {
  const box = $('mapSum');
  const rank = m.of > 1 && m.rank > 0 && m.rank <= 3 ? t('ms.rank', { n: m.rank, of: m.of }) : '';
  const vs = m.avg != null ? `<span class="${m.profit >= m.avg ? 'pos' : 'neg'}">${t(m.profit >= m.avg ? 'ms.above' : 'ms.below')}</span>` : '';
  box.innerHTML = `<span>${esc(t('ms.done'))}</span><b class="${cls(m.profit)}">${fe(m.profit, true)} FE</b><span class="muted">${dur(m.durationMs)}</span>${rank ? `<span class="pos">${esc(rank)}</span>` : ''}${vs}`;
  box.hidden = false;
  clearTimeout(mapSumTimer);
  mapSumTimer = setTimeout(() => (box.hidden = true), 7000);
});

// Alerte de stock (balises, compas, sondes…) : bandeau quelques secondes + son.
let stockTimer = null;
tli.onStockAlert((a) => {
  const box = $('stockAlert');
  box.innerHTML = `${a.img ? `<img src="${esc(a.img)}" alt="">` : ''}<span>${esc(stockText(a))}</span>`;
  box.classList.toggle('last', a.qty <= 1);
  box.hidden = false;
  if (a.sound) alertSound(a);
  clearTimeout(stockTimer);
  stockTimer = setTimeout(() => (box.hidden = true), a.qty <= 1 ? 15000 : 8000);
});

// Coin de redimensionnement : tirer pour agrandir / réduire le widget.
$('grip').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  $('grip').setPointerCapture(e.pointerId);
  tli.action('resizeStart');
});
const stopResize = () => tli.action('resizeEnd');
$('grip').addEventListener('pointerup', stopResize);
$('grip').addEventListener('lostpointercapture', stopResize);
window.addEventListener('blur', stopResize);
