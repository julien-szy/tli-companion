// Minuteur Sandlord du widget : le joueur règle une durée (30 min par défaut) ; le minuteur part tout seul
// quand il quitte le Sandlord (zones Cloud Oasis / Quicksand Treasure Stash, voir MODES dans tracker.js),
// ou à la main. À 0, une alerte discrète. L'état est gardé dans settings.sandlordTimer (survit à un redémarrage).
// Fonctions pures : main.js garde l'état et le transmet au widget.
const MIN_LIMITS = [1, 180];
const DEFAULTS = { min: 30, auto: true, seen: false, startedAt: null, endsAt: null, rang: false };

const clampMin = (v) => {
  const n = Math.round(+v);
  return Number.isFinite(n) ? Math.min(MIN_LIMITS[1], Math.max(MIN_LIMITS[0], n)) : DEFAULTS.min;
};

function normalize(st) {
  const s = { ...DEFAULTS, ...(st && typeof st === 'object' ? st : {}) };
  s.min = clampMin(s.min);
  s.auto = s.auto !== false;
  s.seen = !!s.seen;
  s.rang = !!s.rang;
  if (!(s.endsAt > 0) || !(s.startedAt > 0)) { s.endsAt = null; s.startedAt = null; s.rang = false; }
  return s;
}

// Démarre (ou relance) le minuteur pour la durée réglée.
function start(st, now = Date.now()) {
  const s = normalize(st);
  return { ...s, seen: true, startedAt: now, endsAt: now + s.min * 60000, rang: false };
}

function stop(st) { return { ...normalize(st), startedAt: null, endsAt: null, rang: false }; }

// Entrée ou sortie du Sandlord (événement « sandlord » du tracker). Démarrage auto seulement si l'option est cochée :
// en entrant, le minuteur en cours est arrêté (il a servi) ; en sortant, il repart pour la durée réglée.
function onSandlord(st, inside, now = Date.now()) {
  const s = { ...normalize(st), seen: true };
  if (!s.auto) return s;
  return inside ? stop(s) : start(s, now);
}

// Le minuteur vient d'arriver à 0 et l'alerte n'a pas encore sonné.
const due = (st, now = Date.now()) => !!(st && st.endsAt && !st.rang && now >= st.endsAt);

// Ce que le widget affiche. state : 'inside' (dans le Sandlord, minuteur auto), 'running', 'ready' (arrivé à 0) ou 'idle'.
function view(st, inside, now = Date.now()) {
  const s = normalize(st);
  const totalMs = s.endsAt ? s.endsAt - s.startedAt : s.min * 60000;
  let state = 'idle', leftMs = totalMs;
  if (inside && s.auto && !s.endsAt) state = 'inside';
  else if (s.endsAt) { leftMs = Math.max(0, s.endsAt - now); state = leftMs > 0 ? 'running' : 'ready'; }
  return { min: s.min, auto: s.auto, seen: s.seen, state, leftMs, totalMs, endsAt: s.endsAt };
}

module.exports = { MIN_LIMITS, DEFAULTS, clampMin, normalize, start, stop, onSandlord, due, view };
