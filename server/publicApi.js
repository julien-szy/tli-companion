// API publique des prix (v1), pour les autres sites et outils, dans les deux sens. Fermée du 11/11/2026 au
// 03/12/2026, rouverte depuis.
// - Lecture : sans clé, ouverte à toutes les origines (CORS *), en cache 10 min, 60 requêtes par minute et par IP.
//   Nos prix seulement (joueurs de l'app + outils acceptés, jamais TITrack), avec leur provenance en nombres
//   (sources: { app, tools }). Un objet n'apparaît que s'il a été vu par au moins MIN_PLAYERS joueurs sur 7 jours
//   (une clé d'outil = un joueur) ; un jour de l'historique (joueurs de l'app seulement), s'il en a au moins autant.
// - Écriture : POST /api/public/v1/prices avec une clé d'outil (Authorization: Bearer), voir priceTools.js.
// - Ligues : GET /api/public/v1/leagues (sans clé, CORS *), ligues visibles et ligue par défaut.
// Format figé : ne rien retirer ni renommer en v1, seulement ajouter des champs. Documentation : /api
// (public/api.html). Les données du jeu (sans prix) sont sur /data (datahub.js).
// La lecture d'un build partagé (/api/public/v1/builds/<id>), pour le planner du site (/builds/), reste réservée au
// même site : pas d'en-têtes CORS sur cette route.
const SITE = 'https://tlicompanion.com';
const MIN_PLAYERS = 3;
const CACHE_S = 600;

module.exports = function ({ db, priceTable, league = 'ss14', itemName, ITEM_CATS, rateLimit, clientIp, send, HttpError, TobShare, PriceTools, L }) {
  const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  const meta = () => ({
    source: 'TLI Companion',
    sourceUrl: SITE,
    attribution: 'Prices: tlicompanion.com',
    docs: `${SITE}/api`,
    currency: 'FE',
    minPlayers: MIN_PLAYERS,
  });
  const icon = (img) => (!img ? null : /^https?:\/\//.test(img) ? img : SITE + (img.startsWith('/') ? '' : '/') + img);
  const round = (v, d = 4) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

  // Liste de tous les objets : reprend la table de la page Prix (déjà en cache 10 min).
  function list() {
    const t = priceTable();
    const items = t.items
      .filter((i) => i.players >= MIN_PLAYERS)
      .map((i) => ({
        id: i.id,
        name: i.name,
        icon: icon(i.img),
        category: i.cat,
        price: round(i.price),
        players7d: i.players,
        sources: i.sources || { app: i.players, tools: 0 },
        updatedAt: new Date(i.ts).toISOString(),
        change24h: round(i.d1),
        change7d: round(i.d7),
      }));
    return { ...meta(), updatedAt: new Date(t.updatedAt).toISOString(), count: items.length, items };
  }

  // Un objet, avec son historique : prix médian par jour (UTC), plus bas, plus haut, nombre de joueurs.
  const itemCache = new Map();
  function item(id, days) {
    const key = `${id}|${days}`;
    const hit = itemCache.get(key);
    if (hit && Date.now() - hit.at < CACHE_S * 1000) return hit.body;
    const cur = priceTable().items.find((i) => i.id === id && i.players >= MIN_PLAYERS);
    if (!cur) throw new HttpError(404, `unknown item, or seen by fewer than ${MIN_PLAYERS} players in the last 7 days`);
    const rows = db.prepare('SELECT price, ts, user_id FROM price_hist WHERE league = ? AND item_id = ? AND ts > ? ORDER BY ts')
      .all(league, id, Date.now() - days * 86400000);
    const byDay = new Map();
    for (const r of rows) {
      const day = new Date(r.ts).toISOString().slice(0, 10);
      if (!byDay.has(day)) byDay.set(day, { prices: [], users: new Set() });
      const d = byDay.get(day);
      d.prices.push(r.price);
      d.users.add(r.user_id);
    }
    const history = [];
    for (const [day, d] of byDay) {
      if (d.users.size < MIN_PLAYERS) continue;
      const p = d.prices.sort((a, b) => a - b);
      const mid = p.length >> 1;
      history.push({ day, median: round(p.length % 2 ? p[mid] : (p[mid - 1] + p[mid]) / 2), low: round(p[0]), high: round(p[p.length - 1]), players: d.users.size });
    }
    const n = itemName(id) || {};
    const body = {
      ...meta(),
      id,
      name: cur.name || n.name || null,
      icon: icon(cur.img || n.img),
      category: (ITEM_CATS && ITEM_CATS[id]) || cur.cat || 'other',
      price: round(cur.price),
      players7d: cur.players,
      sources: cur.sources || { app: cur.players, tools: 0 },
      updatedAt: new Date(cur.ts).toISOString(),
      change24h: round(cur.d1),
      change7d: round(cur.d7),
      days,
      history,
    };
    itemCache.set(key, { at: Date.now(), body });
    if (itemCache.size > 3000) itemCache.clear();
    return body;
  }

  // Build partagé depuis le TOB, au format ouvert « tlicompanion-build » v1 (voir openBuild.ts dans le TOB).
  function sharedBuild(id) {
    const row = TobShare && TobShare.get(id);
    if (!row) throw new HttpError(404, 'unknown build, or removed by its author');
    return {
      id: row.id,
      url: `${SITE}/b/${row.id}`,
      source: 'TLI Companion',
      sourceUrl: SITE,
      sharedAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
      // Code du build pour le planner de TLI Companion (même format que Torchlight of Building).
      tobCode: row.code,
      build: JSON.parse(row.json),
    };
  }

  // Ligues visibles (jamais les ligues masquées, ex. ss15 avant son ouverture), la ligue par défaut (celle des
  // lectures de prix) et sa version Hardcore : pour les outils, /api/leagues étant réservé au site et à l'app.
  function leagues() {
    const list = L ? L.visible().map(({ id, season, hc, name }) => ({ id, season, hc, name })) : [{ id: league, season: null, hc: false, name: league }];
    return { ...meta(), default: L ? L.DEFAULT : league, defaultHc: L ? L.DEFAULT_HC : null, count: list.length, leagues: list };
  }

  // Renvoie true si la requête était pour l'API publique (réponse envoyée).
  return function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/public/')) return false;
    // CORS seulement pour les prix et les ligues : les builds partagés restent lisibles par le site lui-même uniquement.
    const isPrices = url.pathname === '/api/public/v1/prices' || url.pathname.startsWith('/api/public/v1/prices/') || url.pathname === '/api/public/v1/leagues';
    const cors = isPrices ? CORS : {};
    try {
      if (req.method === 'OPTIONS' && isPrices) {
        res.writeHead(204, CORS);
        res.end();
        return true;
      }
      // Envoi de prix par un outil (clé obligatoire) : voir priceTools.js.
      if (req.method === 'POST' && url.pathname === '/api/public/v1/prices' && PriceTools) {
        rateLimit('public:' + clientIp(req), 60, 60000);
        PriceTools.submit(req).then((body) => {
          if (body.counted) itemCache.clear();
          send(res, 200, body, { ...CORS, 'Cache-Control': 'no-store' });
        }, (e) => {
          if (!e.status) console.error(new Date().toISOString(), 'public api POST', url.pathname, e);
          send(res, e.status || 500, { error: e.status ? e.message : 'server error' }, { ...CORS, 'Cache-Control': 'no-store' });
        });
        return true;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method not allowed');
      rateLimit('public:' + clientIp(req), 60, 60000);
      let body;
      let m;
      let cache = `public, max-age=${CACHE_S}`;
      if (url.pathname === '/api/public/v1/prices') body = list();
      else if (url.pathname === '/api/public/v1/leagues') body = leagues();
      else if ((m = /^\/api\/public\/v1\/prices\/(\d{1,12})$/.exec(url.pathname))) {
        const days = Math.min(120, Math.max(1, Math.trunc(+url.searchParams.get('days')) || 30));
        body = item(+m[1], days);
      } else if ((m = /^\/api\/public\/v1\/builds\/([A-Za-z0-9]{8})$/.exec(url.pathname))) {
        body = sharedBuild(m[1]);
        cache = 'no-cache'; // un build mis à jour ou retiré par son auteur doit changer tout de suite
      } else throw new HttpError(404, `unknown route, see ${SITE}/api`);
      send(res, 200, body, { ...cors, 'Cache-Control': cache });
    } catch (e) {
      const status = e.status || 500;
      if (!e.status) console.error(new Date().toISOString(), 'public api', url.pathname, e);
      send(res, status, { error: e.status ? e.message : 'server error' }, { ...cors, 'Cache-Control': 'no-store' });
    }
    return true;
  };
};
module.exports.MIN_PLAYERS = MIN_PLAYERS;
