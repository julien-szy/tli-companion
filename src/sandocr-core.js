// Lecture d'une commande Sandlord à l'écran (option « Lire la commande à l'écran », désactivée par défaut) :
// fonctions pures, sans Electron. La capture et l'OCR (sandocr.js, ui/sandocr-capture.js) ne rendent que du texte
// (une lecture par variante d'image) ; ici on vote et on en tire le besoin (« 0/5764 ») et la durée (« Time Taken »).

// Zone choisie par le joueur, en proportions de la fenêtre du jeu (0..1) : tient si la résolution change.
function normZone(z) {
  if (!z || typeof z !== 'object') return null;
  const c = (v) => Math.min(1, Math.max(0, +v));
  const x = c(z.x), y = c(z.y), w = Math.min(1 - x, c(z.w)), h = Math.min(1 - y, c(z.h));
  if (![x, y, w, h].every(Number.isFinite) || w < 0.005 || h < 0.005) return null;
  const r = (v) => Math.round(v * 10000) / 10000;
  return { x: r(x), y: r(y), w: r(w), h: r(h) };
}

const DEFAULTS = { on: false, dismissed: false, zones: { need: null, time: null } };
function normalize(s) {
  const o = s && typeof s === 'object' ? s : {};
  const z = o.zones && typeof o.zones === 'object' ? o.zones : {};
  return { on: !!o.on, dismissed: !!o.dismissed, zones: { need: normZone(z.need), time: normZone(z.time) } };
}

// Zone en pixels dans une image de taille W x H (arrondie, au moins 1 px).
function zoneRect(z, W, H) {
  const x = Math.round(z.x * W), y = Math.round(z.y * H);
  return { x, y, w: Math.max(1, Math.min(W - x, Math.round(z.w * W))), h: Math.max(1, Math.min(H - y, Math.round(z.h * H))) };
}

// « 0/5764 », « 1,200 / 5 764 » : livré / demandé. Les chiffres seulement (séparateurs de milliers ignorés).
const NEED_RE = /(\d[\d,.   ]*)\/\s*(\d[\d,.   ]*\d|\d)/;
function parseNeed(text) {
  const m = NEED_RE.exec(String(text || '').replace(/[|Il](?=\d{2,})/g, '1'));
  if (!m) return null;
  const have = parseInt(m[1].replace(/\D/g, ''), 10), need = parseInt(m[2].replace(/\D/g, ''), 10);
  if (!(need > 0) || need > 999999999 || !(have >= 0)) return null;
  return { have, need };
}

// Durée lue (« Time Taken ») en ms : « 1h 30m », « 30m », « 30 min », « 45s », « 01:30:00 », « 30:00 » (mm:ss).
function parseTime(text) {
  const s = String(text || '').toLowerCase().replace(/[oO](?=\d)|(?<=\d)[oO]/g, '0');
  const c = /(\d{1,2})\s*[:：]\s*(\d{2})(?:\s*[:：]\s*(\d{2}))?/.exec(s);
  if (c) {
    const [a, b, d] = [+c[1], +c[2], c[3] != null ? +c[3] : null];
    if (b > 59 || (d != null && d > 59)) return null;
    return d != null ? ((a * 60 + b) * 60 + d) * 1000 : (a * 60 + b) * 1000;
  }
  let ms = 0, any = false;
  const unit = (re, k) => { const m = re.exec(s); if (m) { ms += +m[1] * k; any = true; } };
  unit(/(\d+)\s*(?:d|day|days)\b/, 86400000);
  unit(/(\d+)\s*(?:h|hr|hrs|hour|hours)(?![a-z])/, 3600000);
  unit(/(\d+)\s*(?:m|min|mins|minute|minutes)(?![a-z])/, 60000);
  unit(/(\d+)\s*(?:s|sec|secs|second|seconds)(?![a-z])/, 1000);
  return any ? ms : null;
}

// Vote : la valeur la plus lue gagne si elle est lue au moins « min » fois et plus souvent que la suivante.
function vote(values, min = 2) {
  const n = new Map();
  for (const v of values) if (v != null) n.set(v, (n.get(v) || 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1]);
  if (!top.length || top[0][1] < min || (top[1] && top[1][1] === top[0][1])) return null;
  return { value: top[0][0], count: top[0][1], of: values.length };
}

// Résultat d'une lecture : textes OCR de la zone du besoin (une par variante), marchandise reconnue à l'icône,
// textes de la zone du temps. Renvoie { need, have, key, timeMs } (null pour ce qui n'est pas fiable).
const TIME_LIMITS = [60000, 180 * 60000]; // comme le minuteur (1 à 180 min)
function decide(r, goodKeys) {
  const out = { need: null, have: null, key: null, timeMs: null };
  if (!r) return out;
  const n = vote((r.needTexts || []).map((t) => { const p = parseNeed(t); return p ? p.have + '/' + p.need : null; }));
  if (n) { const [h, d] = n.value.split('/'); out.have = +h; out.need = +d; }
  // Icône : nettement proche d'une marchandise, ou assez proche et bien devant la suivante.
  const g = r.good;
  if (g && g.key && (!goodKeys || goodKeys.has(g.key)) && (g.dist < 20 || (g.dist < 30 && g.next - g.dist >= 5))) out.key = g.key;
  const t = vote((r.timeTexts || []).map(parseTime));
  if (t && t.value >= TIME_LIMITS[0] && t.value <= TIME_LIMITS[1]) out.timeMs = t.value;
  return out;
}

module.exports = { DEFAULTS, normalize, normZone, zoneRect, parseNeed, parseTime, vote, decide, TIME_LIMITS };
