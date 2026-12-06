// HUD modulable : chaque bloc du widget peut sortir dans sa propre petite fenêtre au-dessus du jeu.
// Fonctions pures, partagées par le processus principal (require) et les fenêtres (<script>, global HUD).
(function (root) {
  // Blocs détachables. keys : infos de « Contenu du widget » (Réglages) qu'il contient ; w, h : taille par défaut
  // (px CSS, avant le zoom « Taille du widget ») ; free : hauteur libre (sinon elle suit le contenu).
  const PANES = [
    { id: 'rate', keys: ['barPerHour'], w: 190 },
    { id: 'now', keys: ['now'], w: 300 },
    { id: 'stats', keys: ['session', 'perHour', 'maps'], w: 300 },
    { id: 'line', keys: ['avg', 'avgTime', 'cost', 'total'], w: 330 },
    { id: 'tartarus', keys: ['tartarus'], w: 260 },
    { id: 'sandlord', keys: ['sandlord'], w: 300 },
    { id: 'sandgoods', keys: ['sandgoods'], w: 330 },
    { id: 'drops', keys: ['drops'], w: 320, h: 300, free: true },
  ];
  const PANE = Object.fromEntries(PANES.map((p) => [p.id, p]));
  const MIN_W = 140, MAX_W = 900, MIN_H = 90, MAX_H = 1400;
  const SNAP = 12; // aimant : distance (px écran) en dessous de laquelle un bord colle
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

  // Réglages des fenêtres : { panes: { id: { detached, x, y, w, h } } }. legacy : ancien réglage du seul bloc
  // « Oasis stock » détaché (settings.sandWin, 2.4.5), repris s'il n'y a rien d'autre pour lui.
  function normalize(hud, legacy) {
    const src = (hud && typeof hud === 'object' && hud.panes && typeof hud.panes === 'object') ? hud.panes : {};
    const panes = {};
    for (const p of PANES) {
      let o = src[p.id];
      if (!o && p.id === 'sandgoods' && legacy && typeof legacy === 'object') o = legacy;
      if (!o || typeof o !== 'object') continue;
      const w = num(o.w), h = num(o.h);
      panes[p.id] = {
        detached: !!o.detached, x: num(o.x), y: num(o.y),
        w: w == null ? p.w : Math.min(MAX_W, Math.max(MIN_W, w)),
        h: p.free ? (h == null ? p.h : Math.min(MAX_H, Math.max(MIN_H, h))) : null,
      };
    }
    return { panes };
  }
  const detachedIds = (hud) => PANES.filter((p) => hud && hud.panes && hud.panes[p.id] && hud.panes[p.id].detached).map((p) => p.id);

  // Fenêtre montrée : détachée, et soit en mode « Disposer le HUD » (toujours, même vide), soit avec le widget
  // affiché et le bloc qui a quelque chose à montrer (mêmes règles que dans le widget).
  const paneShown = ({ detached, edit, overlayVisible, blockVisible }) => !!detached && (!!edit || (!!overlayVisible && !!blockVisible));

  // État envoyé à une fenêtre détachée : ce dont le bloc a besoin (une seule source : l'état du widget), sans les
  // listes lourdes sauf pour le bloc des drops.
  const LITE = ['settings', 'status', 'logView', 'snapshotReady', 'session', 'recording', 'timeMode', 'current', 'lastRun',
    'tartarus', 'sandlord', 'sandPort', 'unpriced', 'viewHc', 'hardcore', 'prismAsk', 'update', 'hud'];
  function paneSnap(snap, id) {
    const out = {};
    for (const k of LITE) if (k in snap) out[k] = snap[k];
    if (id === 'drops') { out.recent = snap.recent; out.topDrops = snap.topDrops; out.mapDrops = snap.mapDrops; } else out.recent = [];
    return out;
  }

  const overlapV = (a, b, d) => a.y < b.y + b.h + d && a.y + a.h > b.y - d;
  const overlapH = (a, b, d) => a.x < b.x + b.w + d && a.x + a.w > b.x - d;
  // Aimant léger : position de r ({x, y, w, h}) collée aux bords des écrans (areas : zones de travail) et des
  // autres fenêtres (others) quand un bord en est à moins de dist px. Chaque axe à part ; le plus proche gagne.
  function snapRect(r, others = [], areas = [], dist = SNAP) {
    let bx = null, by = null;
    const tryX = (to) => { const d = to - r.x; if (Math.abs(d) <= dist && (bx == null || Math.abs(d) < Math.abs(bx))) bx = d; };
    const tryY = (to) => { const d = to - r.y; if (Math.abs(d) <= dist && (by == null || Math.abs(d) < Math.abs(by))) by = d; };
    for (const a of areas) {
      if (!overlapV(r, a, 0) || !overlapH(r, a, 0)) continue;
      tryX(a.x); tryX(a.x + a.w - r.w); tryY(a.y); tryY(a.y + a.h - r.h);
    }
    for (const o of others) {
      if (overlapV(r, o, dist)) { tryX(o.x + o.w); tryX(o.x - r.w); tryX(o.x); tryX(o.x + o.w - r.w); }
      if (overlapH(r, o, dist)) { tryY(o.y + o.h); tryY(o.y - r.h); tryY(o.y); tryY(o.y + o.h - r.h); }
    }
    return { x: r.x + (bx || 0), y: r.y + (by || 0) };
  }

  // Fenêtre hors de l'écran (moniteur débranché, résolution changée) : ramenée dans l'écran le plus proche.
  // Elle reste où elle est tant que sa ligne de titre est atteignable (au moins 60 px de large sur un écran).
  function clampToAreas(r, areas) {
    if (!areas || !areas.length) return { x: r.x, y: r.y };
    const head = { x: r.x, y: r.y, w: r.w, h: Math.min(r.h, 24) };
    const reach = areas.some((a) => {
      const w = Math.min(head.x + head.w, a.x + a.w) - Math.max(head.x, a.x);
      return w >= Math.min(60, r.w) && head.y >= a.y && head.y + 12 <= a.y + a.h;
    });
    if (reach) return { x: r.x, y: r.y };
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const dist = (a) => Math.hypot(Math.max(a.x - cx, 0, cx - (a.x + a.w)), Math.max(a.y - cy, 0, cy - (a.y + a.h)));
    const a = areas.reduce((best, x) => (dist(x) < dist(best) ? x : best), areas[0]);
    const clamp = (v, lo, hi) => (hi < lo ? lo : Math.min(hi, Math.max(lo, v)));
    return { x: Math.round(clamp(r.x, a.x, a.x + a.w - r.w)), y: Math.round(clamp(r.y, a.y, a.y + a.h - r.h)) };
  }

  const api = { PANES, PANE, MIN_W, MAX_W, MIN_H, MAX_H, SNAP, normalize, detachedIds, paneShown, paneSnap, snapRect, clampToAreas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HUD = api;
})(this);
