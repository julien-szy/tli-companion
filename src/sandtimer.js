// Minuteur Sandlord du widget : le joueur règle une durée (30 min par défaut) ; le minuteur part tout seul
// quand il quitte le Sandlord (zones Cloud Oasis / Quicksand Treasure Stash, voir MODES dans tracker.js),
// quand il envoie le dirigeable (bouton Deploy d'une commande du Port), ou à la main. Le dernier démarrage gagne. À 0, une alerte discrète. L'état est gardé dans settings.sandlordTimer (survit à un redémarrage).
// Fonctions pures : main.js garde l'état et le transmet au widget.
const MIN_LIMITS = [1, 180];
// deploy : démarrage au Deploy du dirigeable ; src : ce qui a lancé le minuteur en cours ('exit', 'deploy', 'manual').
// off : fonction désactivée (ni barre, ni démarrage auto, ni son) ; soundOnly : barre masquée, compte à rebours et
// son gardés ; remind : la barre revient dans la dernière minute ; pausedLeft : temps restant gelé (en pause).
const DEFAULTS = { min: 30, auto: true, deploy: true, off: false, soundOnly: false, remind: true, seen: false, startedAt: null, endsAt: null, rang: false, src: null, pausedLeft: null };
const REMIND_MS = 60000, REMIND_MIN_TOTAL = 2 * 60000; // rappel : dernière minute, minuteurs de 2 min ou plus

const clampMin = (v) => {
  const n = Math.round(+v);
  return Number.isFinite(n) ? Math.min(MIN_LIMITS[1], Math.max(MIN_LIMITS[0], n)) : DEFAULTS.min;
};

function normalize(st) {
  const s = { ...DEFAULTS, ...(st && typeof st === 'object' ? st : {}) };
  s.min = clampMin(s.min);
  s.auto = s.auto !== false;
  s.deploy = s.deploy !== false;
  s.off = !!s.off;
  s.soundOnly = !!s.soundOnly;
  s.remind = s.remind !== false;
  s.seen = !!s.seen;
  s.rang = !!s.rang;
  if (!(s.endsAt > 0) || !(s.startedAt > 0)) { s.endsAt = null; s.startedAt = null; s.rang = false; s.src = null; }
  if (!(s.pausedLeft > 0) || !s.endsAt) s.pausedLeft = null;
  return s;
}

// Démarre (ou relance) le minuteur pour la durée réglée (ou ms, durée donnée).
function start(st, now = Date.now(), src = 'manual', ms = null) {
  const s = normalize(st);
  const len = ms > 0 ? ms : s.min * 60000;
  return { ...s, seen: true, startedAt: now, endsAt: now + len, rang: false, src, pausedLeft: null };
}

function stop(st) { return { ...normalize(st), startedAt: null, endsAt: null, rang: false, src: null, pausedLeft: null }; }

// Pause : le temps restant est gelé. Seulement un minuteur qui tourne (pas arrivé à 0).
function pause(st, now = Date.now()) {
  const s = normalize(st);
  if (!s.endsAt || s.pausedLeft || now >= s.endsAt) return s;
  return { ...s, pausedLeft: s.endsAt - now };
}
// Reprise : repart du temps gelé ; la durée totale (barre) ne change pas.
function resume(st, now = Date.now()) {
  const s = normalize(st);
  if (!s.pausedLeft) return s;
  const total = s.endsAt - s.startedAt, endsAt = now + s.pausedLeft;
  return { ...s, endsAt, startedAt: endsAt - total, pausedLeft: null };
}
const togglePause = (st, now = Date.now()) => (normalize(st).pausedLeft ? resume(st, now) : pause(st, now));

// Fonction désactivée : le minuteur en cours est arrêté.
const setOff = (st, off) => (off ? { ...stop(st), off: true } : { ...normalize(st), off: false });

// Entrée ou sortie du Sandlord (événement « sandlord » du tracker). Démarrage auto seulement si l'option est cochée :
// en entrant, le minuteur en cours est arrêté (il a servi) ; en sortant, il repart pour la durée réglée.
function onSandlord(st, inside, now = Date.now()) {
  const s = { ...normalize(st), seen: true };
  if (!s.auto || s.off) return s;
  // En entrant, un minuteur lancé au Deploy continue : il compte le voyage du dirigeable, pas l'absence.
  if (inside) return s.src === 'deploy' && s.endsAt ? s : stop(s);
  return start(s, now, 'exit');
}

// Dirigeable envoyé (Deploy d'une commande du Port) : le minuteur (re)part si l'option est cochée. Le log ne donne
// pas la durée du voyage (« Time Taken » de la commande) : ms est prévu pour elle, sinon la durée réglée.
function onDeploy(st, now = Date.now(), ms = null) {
  const s = { ...normalize(st), seen: true };
  if (!s.deploy || s.off) return s;
  return start(s, now, 'deploy', ms);
}

// Le minuteur vient d'arriver à 0 et l'alerte n'a pas encore sonné.
const due = (st, now = Date.now()) => !!(st && st.endsAt && !st.rang && !st.off && !st.pausedLeft && now >= st.endsAt);

// Ce que le widget affiche. state : 'off' (désactivé), 'inside' (dans le Sandlord, minuteur auto), 'running',
// 'paused', 'ready' (arrivé à 0) ou 'idle'. remind : dernière minute d'un minuteur de 2 min ou plus (option) ;
// bar : la barre est à montrer (masquée en mode « son seulement », sauf pendant le rappel).
function view(st, inside, now = Date.now()) {
  const s = normalize(st);
  const totalMs = s.endsAt ? s.endsAt - s.startedAt : s.min * 60000;
  let state = 'idle', leftMs = totalMs;
  if (s.off) state = 'off';
  else if (s.pausedLeft) { state = 'paused'; leftMs = s.pausedLeft; }
  else if (inside && s.auto && !s.endsAt) state = 'inside';
  else if (s.endsAt) { leftMs = Math.max(0, s.endsAt - now); state = leftMs > 0 ? 'running' : 'ready'; }
  const remind = s.remind && (state === 'running' || state === 'paused') && totalMs >= REMIND_MIN_TOTAL && leftMs <= REMIND_MS;
  const bar = state !== 'off' && (!s.soundOnly || remind);
  return { min: s.min, auto: s.auto, deploy: s.deploy, off: s.off, soundOnly: s.soundOnly, remind: s.remind, src: s.src, seen: s.seen,
    state, leftMs, totalMs, endsAt: s.endsAt, reminding: remind, bar };
}

module.exports = { MIN_LIMITS, DEFAULTS, REMIND_MS, clampMin, normalize, start, stop, pause, resume, togglePause, setOff, onSandlord, onDeploy, due, view };
