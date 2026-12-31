// Serveur communautaire TLI Companion : API de partage des sessions de farm, prix partagés et site web.
// Aucune dépendance externe : node:http + node:sqlite (Node 22.13+).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { openDb } = require('./db');
const AI = require('./ai');
const { sanitizeReport, sanitizeBuild, sanitizeMeta, parseMapName, sanitizeFarmStats, sanitizeFeedback, depthOf, DEPTHS } = require('./sanitize');
// Ligues (saison + mode) : chaque donnée communautaire en a une, les lectures n'en mélangent jamais deux.
const L = require('./leagues').configure();
const { toolCap } = require('./priceTools');

const PORT = +(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 512 * 1024;

const db = openDb(DATA_DIR);
// Anciennes sessions : région et Timemark déduits du nom de la carte.
for (const row of db.prepare('SELECT id, main_map FROM reports WHERE region IS NULL AND main_map IS NOT NULL').all()) {
  const { region, timemark } = parseMapName(row.main_map);
  db.prepare('UPDATE reports SET region = ?, timemark = ? WHERE id = ?').run(region, timemark, row.id);
}
// Niveau de la carte (T8-1, Profound, Deep Space…) des fiches et stats qui n'en ont pas encore.
for (const row of db.prepare('SELECT id, main_map, json FROM reports WHERE depth IS NULL').all()) {
  let d = null;
  try {
    const r = JSON.parse(row.json);
    const main = r.strategy.maps[0] || {};
    const { region, timemark } = parseMapName(row.main_map);
    d = depthOf({ mainMap: row.main_map, timemark, areaIds: main.areaIds, consumables: r.strategy.consumables });
    if (region) db.prepare('UPDATE reports SET region = ? WHERE id = ? AND region IS NOT ?').run(region, row.id, region);
  } catch { /* fiche illisible : pas de niveau */ }
  db.prepare('UPDATE reports SET depth = ? WHERE id = ?').run(d || '', row.id);
}
for (const row of db.prepare('SELECT id, main_map, timemark, json FROM farm_stats WHERE depth IS NULL').all()) {
  let d = null;
  try { const j = JSON.parse(row.json); d = depthOf({ mainMap: row.main_map, timemark: row.timemark, areaIds: j.areaIds, consumables: j.consumables }); } catch { /* rien */ }
  db.prepare('UPDATE farm_stats SET depth = ? WHERE id = ?').run(d || '', row.id);
}
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Extensions locales facultatives (dossier non publié) : sans elles, le serveur fonctionne pareil.
const ext = (() => { try { return require('./local')({ db, DATA_DIR, clientIp: (req) => clientIp(req), sha256 }); } catch { return {}; } })();

// ---------------- Utilitaires HTTP ----------------

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(data);
}

// maxBody : taille max reçue ; les requêtes compressées (Content-Encoding: gzip) sont décompressées
// avec une limite de 8 Mo pour éviter les « bombes » de compression.
function readJson(req, maxBody = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBody) { reject(new HttpError(413, 'request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        let buf = Buffer.concat(chunks);
        if ((req.headers['content-encoding'] || '').toLowerCase() === 'gzip') buf = zlib.gunzipSync(buf, { maxOutputLength: 8 * 1024 * 1024 });
        resolve(buf.length ? JSON.parse(buf.toString('utf8')) : {});
      } catch { reject(new HttpError(400, 'invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// Limite de débit simple en mémoire : `max` requêtes par `windowMs` par clé.
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.reset) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
  if (++b.count > max) throw new HttpError(429, 'too many requests, try again later');
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k); }, 60000).unref();

function clientIp(req) {
  // Derrière Caddy : l'IP réelle est dans X-Forwarded-For (Caddy écrase la valeur fournie par le client).
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
}

// Qui fait la requête : jeton de l'app ou cookie du site (voir accounts.js).
function auth(req) { return Accounts.auth(req); }

function cleanName(n) {
  n = String(n || '').normalize('NFKC').replace(/[\u0000-\u001f<>]/g, '').trim();
  if (n.length < 2 || n.length > 24) throw new HttpError(400, 'username: 2 to 24 characters');
  return n;
}

// ---------------- Routes API ----------------

const routes = [];
const route = (method, pattern, handler) => routes.push({ method, pattern, handler });
const Accounts = require('./accounts')({ db, route, HttpError, sha256, clientIp, rateLimit, readJson, DATA_DIR });
const Social = require('./social')({ db, route, HttpError, rateLimit, readJson, Accounts });

route('GET', /^\/api\/health$/, () => ({ ok: true, time: Date.now() }));
// Ligues affichées dans les sélecteurs (site, app) et ligue par défaut. Les ligues masquées n'y sont pas.
route('GET', /^\/api\/leagues$/, () => ({ leagues: L.visible(), known: L.known(), default: L.DEFAULT, defaultHc: L.DEFAULT_HC }));

// Inscription anonyme : renvoie un jeton secret que l'app garde.
route('POST', /^\/api\/register$/, async (req) => {
  rateLimit('register:' + clientIp(req), 5, 3600000);
  const body = await readJson(req);
  const name = cleanName(body.name);
  const token = crypto.randomBytes(32).toString('base64url');
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha256(token), Date.now());
  return { userId: id, name, token };
});

// Publier (ou mettre à jour) une fiche de session.
route('POST', /^\/api\/reports$/, async (req) => {
  const u = auth(req);
  rateLimit('report:' + u.id, 30, 3600000);
  const r = sanitizeReport(await readJson(req));
  const existing = db.prepare('SELECT user_id FROM reports WHERE id = ?').get(r.id);
  if (existing && existing.user_id !== u.id) throw new HttpError(403, 'this session belongs to someone else');
  const mainMap = r.strategy.maps[0] ? r.strategy.maps[0].name : null;
  const t = r.totals;
  const { region, timemark } = parseMapName(mainMap);
  // Consommables (compas, sondes…) : « |id|id| » pour filtrer avec LIKE.
  const cons = r.strategy.consumables.length ? '|' + r.strategy.consumables.map((c) => c.id).join('|') + '|' : null;
  const depth = depthOf({ mainMap, timemark, areaIds: r.strategy.maps[0] ? r.strategy.maps[0].areaIds : null, consumables: r.strategy.consumables }) || '';
  const league = L.fromWrite({ seasonId: r.seasonId, league: r.league, hardcore: r.hardcore });
  r.league = league;
  db.prepare(`INSERT INTO reports (id, user_id, hero_id, hero_name, title, main_map, profit, per_hour_real, per_hour_map, runs, real_ms, started_at, created_at, json,
      region, timemark, strategy_tag, server_region, season, consumables, depth, league)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET hero_id = excluded.hero_id, hero_name = excluded.hero_name, title = excluded.title,
      main_map = excluded.main_map, profit = excluded.profit, per_hour_real = excluded.per_hour_real,
      per_hour_map = excluded.per_hour_map, runs = excluded.runs, real_ms = excluded.real_ms, json = excluded.json,
      region = excluded.region, timemark = excluded.timemark, strategy_tag = excluded.strategy_tag,
      server_region = excluded.server_region, season = excluded.season, consumables = excluded.consumables, depth = excluded.depth,
      league = excluded.league`)
    .run(r.id, u.id, r.hero ? r.hero.id : null, r.hero ? r.hero.name : null, r.title, mainMap,
      t.profit, t.perHourReal, t.perHourMap, t.runs, t.realMs, r.startedAt, Date.now(), JSON.stringify(r),
      region, timemark, r.strategyTag, r.context ? r.context.server : null, r.context ? r.context.season : null, cons, depth, league);
  bestCache.clear();
  if (r.hero && r.hero.name && !/^(Hero|Héros) \d+$/.test(r.hero.name)) {
    db.prepare('INSERT INTO hero_names (hero_id, user_id, name) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name')
      .run(r.hero.id, u.id, r.hero.name.slice(0, 60));
  }
  return { id: r.id, url: `/s/${r.id}`, league };
});

const SORTS = {
  perhour: 'r.per_hour_real DESC',
  perhourmap: 'r.per_hour_map DESC',
  profit: 'r.profit DESC',
  recent: 'r.created_at DESC',
  oldest: 'r.created_at ASC',
  likes: '(r.likes - r.dislikes) DESC, r.likes DESC, r.created_at DESC',
};

// Nom le plus proposé pour chaque héros.
function heroNameMap() {
  const rows = db.prepare('SELECT hero_id, name, COUNT(*) n FROM hero_names GROUP BY hero_id, name ORDER BY n DESC').all();
  const out = {};
  for (const r of rows) if (!(r.hero_id in out)) out[r.hero_id] = r.name;
  return out;
}

// Filtres communs : classe, région, Timemark, type de stratégie, consommable, serveur, carte exacte, joueur.
function reportFilters(q) {
  const where = ['u.banned = 0', 'r.league = ?', 'r.runs >= ?'];
  const args = [L.fromQuery(q), Math.max(1, +q.get('minRuns') || 3)];
  if (q.get('hero')) { where.push('r.hero_id = ?'); args.push(+q.get('hero')); }
  if (q.get('map')) { where.push('r.main_map = ?'); args.push(q.get('map')); }
  if (q.get('region')) { where.push('r.region = ?'); args.push(q.get('region')); }
  if (q.get('tier')) { where.push('r.timemark = ?'); args.push(+q.get('tier')); }
  if (DEPTHS.includes(q.get('depth'))) { where.push('r.depth = ?'); args.push(q.get('depth')); }
  if (q.get('tag')) { where.push('r.strategy_tag = ?'); args.push(q.get('tag')); }
  if (q.get('item')) { where.push('r.consumables LIKE ?'); args.push(`%|${+q.get('item')}|%`); }
  if (q.get('server')) { where.push('r.server_region = ?'); args.push(q.get('server')); }
  if (q.get('user')) { where.push('r.user_id = ?'); args.push(q.get('user')); }
  return { where, args };
}

// « Gros drops » : objets dont le prix à l'unité dépasse le seuil choisi (jackpots rares). Les retirer donne un
// FE/h plus proche d'une session normale. 0 = tout garder.
const BIG_CUTS = [0, 50, 100, 250, 500, 1000];
// Routes trop courtes pour juger un FE/h (moins de 10 cartes ou de 30 min) : listées après les autres quand on
// trie par FE/h. Route « chanceuse » : un seul gros drop (objet à 100 FE ou plus l'unité, pas le FE ramassé)
// fait au moins la moitié du profit.
const MIN_RUNS = 10, MIN_MS = 30 * 60000, LUCKY_SHARE = 0.5, LUCKY_UNIT = 100;
const isShort = (r) => !(r.runs >= MIN_RUNS && r.real_ms >= MIN_MS);
function luckyOf(json) {
  try {
    const j = JSON.parse(json);
    const profit = j.totals && j.totals.profit;
    if (!(profit > 0)) return null;
    let top = null;
    for (const i of j.loot || []) {
      const v = i.value || (i.qty || 0) * (i.unit || 0);
      if (v > 0 && (i.unit || 0) >= LUCKY_UNIT && (!top || v > top.value)) top = { name: i.name, value: v };
    }
    return top && top.value >= LUCKY_SHARE * profit ? { name: top.name, value: top.value, share: top.value / profit } : null;
  } catch { return null; }
}
const bigCut = (q) => { const v = +q.get('big') || 0; return BIG_CUTS.includes(v) ? v : 0; };

route('GET', /^\/api\/reports$/, (req, url) => {
  const q = url.searchParams;
  const { where, args } = reportFilters(q);
  const sortKey = SORTS[q.get('sort')] ? q.get('sort') : 'perhour';
  const byFeh = sortKey === 'perhour' || sortKey === 'perhourmap';
  const sort = SORTS[sortKey];
  const limit = Math.min(100, Math.max(1, +q.get('limit') || 50));
  const offset = Math.max(0, +q.get('offset') || 0);
  const cut = bigCut(q);
  const cols = `r.id, r.user_id, u.name AS author, r.hero_id, r.hero_name, r.title, r.main_map, r.profit,
      r.per_hour_real, r.per_hour_map, r.runs, r.real_ms, r.started_at, r.created_at, r.likes, r.dislikes,
      r.region, r.timemark, r.strategy_tag, r.server_region, r.depth, json_extract(r.json, '$.lootPacts') AS loot_pacts`;
  let rows;
  if (!cut && !byFeh) {
    rows = db.prepare(`SELECT ${cols} FROM reports r JOIN users u ON u.id = r.user_id WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT ? OFFSET ?`)
      .all(...args, limit, offset);
  } else {
    // Tri par FE/h, ou sans les gros drops : tri et pagination ici. Par FE/h, les routes trop courtes ou
    // chanceuses passent après les autres. Sans les gros drops, profit et FE/h recalculés pour chaque session.
    rows = db.prepare(`SELECT ${cols}, r.json FROM reports r JOIN users u ON u.id = r.user_id WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT 5000`).all(...args);
    for (const r of rows) {
      r.lucky = luckyOf(r.json);
      r.short = isShort(r);
      if (!cut) { delete r.json; continue; }
      let removed = 0;
      try { for (const i of JSON.parse(r.json).loot || []) if (i.qty > 0 && i.unit >= cut) removed += i.value || i.qty * i.unit; } catch { /* fiche illisible : rien retiré */ }
      delete r.json;
      // Même base de temps que l'app : le FE/h baisse dans la même proportion que le profit.
      const k = r.profit > 0 ? Math.max(0, r.profit - removed) / r.profit : 1;
      r.big_removed = removed;
      r.profit -= removed;
      r.per_hour_real *= k;
      r.per_hour_map *= k;
    }
    const key = { perhour: 'per_hour_real', perhourmap: 'per_hour_map', profit: 'profit' }[sortKey];
    const late = (r) => (r.short || r.lucky ? 1 : 0);
    if (key) rows.sort((a, b) => (byFeh ? late(a) - late(b) : 0) || b[key] - a[key]);
    rows = rows.slice(offset, offset + limit);
  }
  const names = heroNameMap();
  const jsonOf = rows.length ? new Map(db.prepare(`SELECT id, json FROM reports WHERE id IN (${rows.map(() => '?').join(',')})`)
    .all(...rows.map((r) => r.id)).map((x) => [x.id, x.json])) : new Map();
  for (const r of rows) {
    r.hero_display = names[r.hero_id] || r.hero_name;
    try { r.loot_pacts = JSON.parse(r.loot_pacts || '[]') || []; } catch { r.loot_pacts = []; }
    if (!('short' in r)) { r.short = isShort(r); r.lucky = luckyOf(jsonOf.get(r.id)); }
  }
  // Vote du visiteur connecté sur chaque route de la liste (boutons j'aime / je n'aime pas).
  const me = Accounts.authOptional(req);
  if (me && rows.length) {
    const mine = new Map(db.prepare(`SELECT report_id, value FROM likes WHERE user_id = ? AND report_id IN (${rows.map(() => '?').join(',')})`)
      .all(me.id, ...rows.map((r) => r.id)).map((v) => [v.report_id, v.value]));
    for (const r of rows) { r.my_vote = mine.get(r.id) || 0; r.mine = r.user_id === me.id; }
  }
  return { reports: rows };
});

route('GET', /^\/api\/reports\/([0-9a-f-]{36})$/, (req, url, m) => {
  const row = db.prepare(`SELECT r.json, r.user_id, r.likes, r.dislikes, r.created_at, r.league, u.name AS author FROM reports r
    JOIN users u ON u.id = r.user_id WHERE r.id = ? AND u.banned = 0`).get(m[1]);
  if (!row) throw new HttpError(404, 'session not found');
  const names = heroNameMap();
  const report = JSON.parse(row.json);
  if (report.hero && names[report.hero.id]) report.hero.display = names[report.hero.id];
  return { report, author: row.author, userId: row.user_id, likes: row.likes, dislikes: row.dislikes, myVote: Social.myVote(req, 'report', m[1]), createdAt: row.created_at, league: row.league };
});

route('DELETE', /^\/api\/reports\/([0-9a-f-]{36})$/, (req, url, m) => {
  const u = auth(req);
  const r = db.prepare('DELETE FROM reports WHERE id = ? AND user_id = ?').run(m[1], u.id);
  if (!r.changes) throw new HttpError(404, 'session not found');
  return { deleted: true };
});

route('POST', /^\/api\/reports\/([0-9a-f-]{36})\/like$/, (req, url, m) => {
  const u = auth(req);
  rateLimit('like:' + u.id, 120, 3600000);
  const ins = db.prepare('INSERT OR IGNORE INTO likes (user_id, report_id) VALUES (?, ?)').run(u.id, m[1]);
  if (ins.changes) db.prepare('UPDATE reports SET likes = likes + 1 WHERE id = ?').run(m[1]);
  return { liked: true };
});

// Filtres disponibles pour le site / l'app.
// Tout est compté dans la ligue demandée (?league=…, défaut : la ligue par défaut).
route('GET', /^\/api\/stats$/, (req, url) => {
  const lg = L.fromQuery(url.searchParams);
  const names = heroNameMap();
  const heroes = db.prepare('SELECT hero_id, COUNT(*) n, AVG(per_hour_real) avg FROM reports WHERE league = ? AND hero_id IS NOT NULL GROUP BY hero_id ORDER BY n DESC').all(lg)
    .map((h) => ({ ...h, name: names[h.hero_id] || `Hero ${h.hero_id}` }));
  const maps = db.prepare('SELECT main_map, COUNT(*) n, AVG(per_hour_real) avg FROM reports WHERE league = ? AND main_map IS NOT NULL GROUP BY main_map ORDER BY n DESC LIMIT 50').all(lg);
  const totals = db.prepare('SELECT COUNT(*) reports, COUNT(DISTINCT user_id) players FROM reports WHERE league = ?').get(lg);
  // Chiffres de la page d'accueil : cartes des stats anonymes et objets dont le prix vient de nos joueurs.
  Object.assign(totals, db.prepare('SELECT COUNT(*) farmSessions, COALESCE(SUM(runs), 0) farmMaps FROM farm_stats WHERE league = ?').get(lg));
  totals.pricedItems = db.prepare('SELECT COUNT(*) n FROM (SELECT item_id FROM price_obs WHERE league = ? UNION SELECT item_id FROM price_obs_anon WHERE league = ?)').get(lg, lg).n;
  const regions = db.prepare('SELECT region, COUNT(*) n FROM reports WHERE league = ? AND region IS NOT NULL GROUP BY region ORDER BY n DESC LIMIT 60').all(lg);
  const tiers = db.prepare('SELECT timemark, COUNT(*) n FROM reports WHERE league = ? AND timemark IS NOT NULL GROUP BY timemark ORDER BY timemark DESC').all(lg);
  const tags = db.prepare('SELECT strategy_tag tag, COUNT(*) n FROM reports WHERE league = ? AND strategy_tag IS NOT NULL GROUP BY strategy_tag ORDER BY n DESC').all(lg);
  const servers = db.prepare('SELECT server_region server, COUNT(*) n FROM reports WHERE league = ? AND server_region IS NOT NULL GROUP BY server_region ORDER BY n DESC').all(lg);
  const depthN = Object.fromEntries(db.prepare("SELECT depth, COUNT(*) n FROM reports WHERE league = ? AND depth IS NOT NULL AND depth != '' GROUP BY depth").all(lg).map((x) => [x.depth, x.n]));
  const depths = DEPTHS.map((depth) => ({ depth, n: depthN[depth] || 0 }));
  // Consommables les plus utilisés (compas, sondes…), avec leur nom et icône.
  const items = {};
  for (const row of db.prepare('SELECT json FROM reports WHERE league = ? ORDER BY created_at DESC LIMIT 2000').all(lg)) {
    for (const c of JSON.parse(row.json).strategy.consumables || []) {
      const it = (items[c.id] = items[c.id] || { id: c.id, name: c.name, img: c.img, n: 0 });
      it.n++;
    }
  }
  return { league: lg, heroes, maps, totals, regions, tiers, tags, servers, depths, items: Object.values(items).sort((a, b) => b.n - a.n).slice(0, 60) };
});

// ---------------- Avis des joueurs ----------------
// Texte brut seulement (8 Ko max par envoi), requête préparée, 3 avis par heure et 10 par jour par adresse.
route('POST', /^\/api\/feedback$/, async (req) => {
  rateLimit('feedback-h:' + clientIp(req), 3, 3600000);
  rateLimit('feedback-d:' + clientIp(req), 10, 86400000);
  if (req.headers['content-encoding']) throw new HttpError(415, 'compressed body not accepted');
  const f = sanitizeFeedback(await readJson(req, 8 * 1024));
  const version = String(req.headers['x-tli-version'] || '').replace(/[^\w.-]/g, '').slice(0, 20) || null;
  db.prepare('INSERT INTO feedback (created_at, type, message, contact, version, source, lang) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(Date.now(), f.type, f.message, f.contact, version, f.source, f.lang);
  return { ok: true };
});

// ---------------- Statistiques de farm anonymes ----------------
const bestCache = new Map();
// Un chiffre n'est affiché que s'il repose sur au moins 3 joueurs différents (personne n'est identifiable).
const MIN_PLAYERS = 3;
route('POST', /^\/api\/stats\/farm$/, async (req) => {
  rateLimit('farmstats:' + clientIp(req), 30, 3600000);
  const s = sanitizeFarmStats(await readJson(req));
  const contributor = sha256('farm-stats:' + s.anonId);
  const existing = db.prepare('SELECT contributor FROM farm_stats WHERE id = ?').get(s.id);
  if (existing && existing.contributor !== contributor) throw new HttpError(403, 'not yours');
  const { region, timemark } = parseMapName(s.mainMap);
  const cons = s.consumables.length ? '|' + s.consumables.map((c) => c.id).join('|') + '|' : null;
  const depth = depthOf({ mainMap: s.mainMap, timemark, areaIds: s.areaIds, consumables: s.consumables }) || '';
  // Ligue : saison du perso lue dans le log (seasonId) ; les apps d'avant n'envoyaient jamais de stats Hardcore.
  const league = L.fromWrite({ seasonId: s.seasonId, league: s.league, hardcore: s.hardcore });
  db.prepare(`INSERT INTO farm_stats (id, contributor, created_at, hero_id, main_map, region, timemark, strategy_tag, server_region, season,
      runs, real_ms, map_ms, afk_ms, profit, per_hour, consumables, json, depth, league) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET strategy_tag = excluded.strategy_tag, json = excluded.json, depth = excluded.depth`)
    .run(s.id, contributor, Date.now(), s.heroId, s.mainMap, region, timemark, s.strategyTag, s.server, s.season,
      s.runs, s.realMs, s.mapMs, s.afkMs, s.profit, s.perHour, cons,
      JSON.stringify({ loot: s.loot, consumables: s.consumables, modifiers: s.modifiers, areaIds: s.areaIds }), depth, league);
  bestCache.clear();
  return { ok: true, league };
});

// Toujours une seule ligue (q.league, sinon la ligue par défaut).
function statsFilters(q) {
  const where = ['league = ?'];
  const args = [L.fromQuery(q)];
  if (q.get('hero')) { where.push('hero_id = ?'); args.push(+q.get('hero')); }
  if (q.get('region')) { where.push('region = ?'); args.push(q.get('region')); }
  if (q.get('tier')) { where.push('timemark = ?'); args.push(+q.get('tier')); }
  if (DEPTHS.includes(q.get('depth'))) { where.push('depth = ?'); args.push(q.get('depth')); }
  if (q.get('tag')) { where.push('strategy_tag = ?'); args.push(q.get('tag')); }
  if (q.get('item')) { where.push('consumables LIKE ?'); args.push(`%|${+q.get('item')}|%`); }
  if (q.get('server')) { where.push('server_region = ?'); args.push(q.get('server')); }
  // Saison en cours seulement (les 120 derniers jours au plus).
  where.push('created_at > ?'); args.push(Date.now() - 120 * 86400000);
  return { where, args };
}
const quantile = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1) + 0.5))] : 0);

// Comparaison pour l'app : « ton FE/h sur cette carte » face à la communauté (même carte, même Timemark).
route('GET', /^\/api\/stats\/compare$/, (req, url) => {
  const q = url.searchParams;
  const { where, args } = statsFilters(q);
  const rows = db.prepare(`SELECT contributor, per_hour, json FROM farm_stats WHERE ${where.join(' AND ')}`).all(...args);
  const players = new Set(rows.map((r) => r.contributor)).size;
  if (players < MIN_PLAYERS) return { enough: false, sessions: rows.length, players, needed: MIN_PLAYERS };
  const ph = rows.map((r) => r.per_hour).sort((a, b) => a - b);
  // Consommables des meilleures sessions (quart supérieur) : « ce que font ceux qui gagnent le plus ».
  const p75 = quantile(ph, 0.75);
  const items = {};
  for (const r of rows.filter((x) => x.per_hour >= p75)) {
    for (const c of JSON.parse(r.json).consumables || []) {
      const it = (items[c.id] = items[c.id] || { id: c.id, name: c.name, img: c.img, n: 0 });
      it.n++;
    }
  }
  return { enough: true, sessions: rows.length, players, median: quantile(ph, 0.5), p90: quantile(ph, 0.9),
    avg: ph.reduce((a, b) => a + b, 0) / ph.length, topItems: Object.values(items).sort((a, b) => b.n - a.n).slice(0, 4) };
});

// Stratégies les plus rentables : sessions regroupées par région + Timemark + type,
// profit recalculé avec les prix actuels de la communauté (sinon le prix au moment de la session).
// Prix « actuel » d'un objet pour la stratégie globale : nos joueurs si au moins 2 le confirment,
// sinon notre prix à 1 joueur, sinon le prix au moment de la session.
// Noms et icônes des objets (copie de la base de l'app), pour nommer le loot des stats anonymes.
let ITEM_NAMES = {};
try { ITEM_NAMES = JSON.parse(fs.readFileSync(path.join(__dirname, 'item_names_seed.json'), 'utf8')); } catch { /* facultatif */ }
// Prix de la ligue demandée : nos joueurs seulement (plus de base TITrack).
function reliablePrices(league = L.DEFAULT) {
  const ours = currentPrices(league).prices;
  return (id, old) => {
    const o = ours[id];
    if (o && o.n >= 2) return o.price;
    // Prix peu confirmés (ex. souvenirs de héros, dont la qualité change tout) : on garde le plus bas, par prudence.
    if (o && typeof o.price === 'number') return o.price;
    return old ?? 0;
  };
}

route('GET', /^\/api\/strategies\/best$/, (req, url) => {
  const q = url.searchParams;
  const lg = L.fromQuery(q);
  const key = lg + '|' + q.toString();
  const hit = bestCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.body;
  const { where, args } = statsFilters(q);
  const cut = bigCut(q);
  const rows = db.prepare(`SELECT contributor, region, timemark, strategy_tag, depth, hero_id, runs, real_ms, map_ms, afk_ms, per_hour, json
    FROM farm_stats WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 5000`).all(...args);
  const priceNow = reliablePrices(lg);
  const nameStmt = db.prepare('SELECT name, img FROM item_names WHERE id = ?');
  const nameOf = { get: (id) => { const n = ITEM_NAMES[id]; return n ? { name: n[0], img: n[1] } : nameStmt.get(id); } };
  const groups = {};
  for (const row of rows) {
    const d = JSON.parse(row.json);
    let value = 0;
    const k = `${row.region || '?'}|${row.timemark ?? ''}|${row.strategy_tag || ''}|${row.depth || ''}`;
    const g = (groups[k] = groups[k] || { region: row.region, timemark: row.timemark, tag: row.strategy_tag, depth: row.depth || null, sessions: 0, players: new Set(),
      hours: 0, mapHours: 0, runs: 0, valueNow: 0, valueThen: 0, cutValue: 0, heroes: {}, items: {}, loot: {}, mods: {}, modSessions: 0 });
    for (const i of d.loot) {
      const unitNow = priceNow(i.id, i.unit);
      const v = i.qty * unitNow;
      if (cut && i.qty > 0 && unitNow >= cut) { g.cutValue += v; continue; }
      value += v;
      const l = (g.loot[i.id] = g.loot[i.id] || { id: i.id, name: i.name || null, img: i.img || null, qty: 0, value: 0 });
      l.qty += i.qty; l.value += v;
      if (!l.name && i.name) { l.name = i.name; l.img = i.img || null; }
    }
    for (const c of d.consumables) {
      const v = (c.qty || 0) * priceNow(c.id, c.unit); // qty < 0 : coût
      value += v;
      const it = (g.items[c.id] = g.items[c.id] || { id: c.id, name: c.name, img: c.img, n: 0, qty: 0, cost: 0 });
      it.n++; it.qty += -(c.qty || 0); it.cost += -v;
    }
    if ((d.modifiers || []).length) {
      g.modSessions++;
      for (const m of d.modifiers) {
        const mm = (g.mods[m.desc] = g.mods[m.desc] || { desc: m.desc, sessions: 0, perMap: 0 });
        mm.sessions++; mm.perMap += m.perMap;
      }
    }
    const hours = Math.max(row.real_ms, 60000) / 3600000;
    g.sessions++; g.players.add(row.contributor); g.hours += hours; g.mapHours += row.map_ms / 3600000; g.runs += row.runs;
    g.valueNow += value; g.valueThen += row.per_hour * hours;
    if (row.hero_id != null) g.heroes[row.hero_id] = (g.heroes[row.hero_id] || 0) + 1;
  }
  const names = heroNameMap();
  const all = Object.values(groups);
  const pactsByGroup = groupLootPacts(lg);
  const best = all.filter((g) => g.players.size >= MIN_PLAYERS).map((g) => {
    const lootTotal = Object.values(g.loot).reduce((a, l) => a + Math.max(0, l.value), 0) || 1;
    const topLoot = Object.values(g.loot).filter((l) => l.value > 0).sort((a, b) => b.value - a.value).slice(0, 4).map((l) => {
      if (!l.name) { const n = nameOf.get(l.id); if (n) { l.name = n.name; l.img = n.img; } }
      return { id: l.id, name: l.name || null, img: l.img || null, perMap: l.qty / g.runs, share: l.value / lootTotal, fePerHour: l.value / g.hours };
    });
    return {
      region: g.region, timemark: g.timemark, tag: g.tag, depth: g.depth, sessions: g.sessions, players: g.players.size,
      hours: Math.round(g.hours * 10) / 10, efficiency: g.hours ? g.mapHours / g.hours : null,
      mapsPerHour: g.runs / g.hours, avgMapMin: g.runs ? (g.mapHours * 60) / g.runs : null,
      perHourNow: g.valueNow / g.hours, perHourThen: (g.valueThen - g.cutValue) / g.hours, cutPerHour: g.cutValue / g.hours,
      heroes: Object.entries(g.heroes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id: +id, name: names[id] || null, n })),
      items: Object.values(g.items).sort((a, b) => b.n - a.n).slice(0, 6).map((i) => ({ ...i, perMap: i.qty / g.runs, costPerMap: i.cost / g.runs })),
      topLoot,
      mechanics: Object.values(g.mods).sort((a, b) => b.sessions - a.sessions || b.perMap - a.perMap).slice(0, 12)
        .map((m) => ({ desc: m.desc, share: m.sessions / g.modSessions, perMap: m.perMap / m.sessions })),
      mechanicsKnown: g.modSessions,
      lootPacts: pactsByGroup[`${g.region || '?'}|${g.timemark ?? ''}|${g.tag || ''}|${g.depth || ''}`] || null,
    };
  }).sort((a, b) => b.perHourNow - a.perHourNow).slice(0, 30);
  // Groupes pas encore assez fournis : on dit juste combien de sessions attendent d'autres joueurs.
  const pending = all.filter((g) => g.players.size < MIN_PLAYERS).reduce((n, g) => n + g.sessions, 0);
  const body = { league: lg, best, sessions: rows.length, players: new Set(rows.map((r) => r.contributor)).size, pending, minPlayers: MIN_PLAYERS };
  bestCache.set(key, { at: Date.now(), body });
  if (bestCache.size > 300) bestCache.delete(bestCache.keys().next().value);
  return body;
});

// Pactes de loot des routes partagées, par groupe (région, Timemark, type, profondeur) : les 3 plus choisis,
// avec la part des routes du groupe qui les utilisent. Cache 10 min.
const lootPactsGroupCache = new Map(); // ligue -> { at, body }
function groupLootPacts(league) {
  const hit = lootPactsGroupCache.get(league);
  if (hit && Date.now() - hit.at < 10 * 60000) return hit.body;
  const rows = db.prepare(`SELECT region, timemark, strategy_tag, depth, json_extract(json, '$.lootPacts') AS lp FROM reports
    WHERE league = ? AND created_at > ? AND json_extract(json, '$.lootPacts') IS NOT NULL`).all(league, Date.now() - 120 * 86400000);
  const g = {};
  for (const r of rows) {
    let lp;
    try { lp = JSON.parse(r.lp) || []; } catch { lp = []; }
    if (!lp.length) continue;
    const k = `${r.region || '?'}|${r.timemark ?? ''}|${r.strategy_tag || ''}|${r.depth || ''}`;
    const x = (g[k] = g[k] || { routes: 0, pacts: {} });
    x.routes++;
    for (const p of lp) x.pacts[p.name] = (x.pacts[p.name] || 0) + 1;
  }
  const out = {};
  for (const [k, x] of Object.entries(g)) {
    out[k] = { routes: x.routes, top: Object.entries(x.pacts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, n]) => ({ name, share: n / x.routes })) };
  }
  lootPactsGroupCache.set(league, { at: Date.now(), body: out });
  return out;
}

// Conseiller de farm (tier list, « pour moi », valeur des mécaniques et consommables, simulateur, coach) : advice.js.
require('./advice')({ db, route, statsFilters, reliablePrices, MIN_PLAYERS, heroNameMap, DEPTHS, L });
// Ligue saisonnière, défi de la semaine et profils publics (routes publiées) : league.js.
require('./league')({ db, route, HttpError, L });

// ---------------- Builds ----------------

route('POST', /^\/api\/builds$/, async (req) => {
  const u = auth(req);
  rateLimit('build:' + u.id, 30, 3600000);
  const b = sanitizeBuild(await readJson(req));
  const existing = db.prepare('SELECT user_id FROM builds WHERE id = ?').get(b.id);
  if (existing && existing.user_id !== u.id) throw new HttpError(403, 'this build belongs to someone else');
  const steps = b.steps.length;
  db.prepare(`INSERT INTO builds (id, user_id, hero_key, title, steps, created_at, updated_at, json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET hero_key = excluded.hero_key, title = excluded.title, steps = excluded.steps,
      updated_at = excluded.updated_at, json = excluded.json`)
    .run(b.id, u.id, b.heroKey, b.title, steps, Date.now(), Date.now(), JSON.stringify(b));
  return { id: b.id, url: `/b/${b.id}` };
});

// Liste des builds publiés : filtres (classe, arbre de talents, texte) et tri (récents, aimés, nom, points).
// Le résumé (arbres, points, compétence principale) est tiré du JSON du build.
const BUILD_SORT = { recent: 'b.updated_at DESC', likes: '(b.likes - b.dislikes) DESC, b.likes DESC, b.updated_at DESC', name: 'b.title COLLATE NOCASE ASC' };
route('GET', /^\/api\/builds$/, (req, url) => {
  const q = url.searchParams;
  const where = ['u.banned = 0'];
  const args = [];
  if (q.get('hero')) { where.push('b.hero_key = ?'); args.push(String(q.get('hero')).slice(0, 40)); }
  const tree = String(q.get('tree') || '');
  if (/^[A-Za-z_]{3,40}$/.test(tree)) { where.push("instr(json_extract(b.json, '$.talents.trees'), ?) > 0"); args.push(`"${tree}"`); }
  const text = String(q.get('q') || '').trim().slice(0, 60);
  if (text) { where.push("(b.title LIKE ? ESCAPE '!' OR u.name LIKE ? ESCAPE '!')"); const like = '%' + text.replace(/[!%_]/g, (c) => '!' + c) + '%'; args.push(like, like); }
  const sort = BUILD_SORT[q.get('sort')] || BUILD_SORT.recent;
  const limit = Math.min(100, Math.max(1, +q.get('limit') || 60));
  const offset = Math.max(0, +q.get('offset') || 0);
  const rows = db.prepare(`SELECT b.id, b.hero_key, b.title, b.steps, b.likes, b.dislikes, b.created_at, b.updated_at, u.name AS author, b.json,
    (SELECT COUNT(*) FROM comments c WHERE c.kind = 'build' AND c.target_id = b.id AND c.deleted = 0) AS comments
    FROM builds b JOIN users u ON u.id = b.user_id WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT ? OFFSET ?`)
    .all(...args, limit, offset);
  const builds = rows.map(({ json, ...r }) => {
    let b = {};
    try { b = JSON.parse(json); } catch { /* ancien build illisible : résumé vide */ }
    const tal = b.talents || {};
    const points = Object.values(tal.nodes || {}).reduce((n, o) => n + Object.values(o).reduce((a, v) => a + v, 0), 0);
    const main = b.loadout && b.loadout.active && b.loadout.active[0];
    return { ...r, trees: (tal.trees || []).filter(Boolean), points, mainSkill: main ? { name: main.name, img: main.img } : null };
  });
  return { builds };
});

route('POST', /^\/api\/builds\/([0-9a-f-]{36})\/like$/, (req, url, m) => {
  const u = auth(req);
  rateLimit('like:' + u.id, 120, 3600000);
  if (!db.prepare('SELECT 1 FROM builds WHERE id = ?').get(m[1])) throw new HttpError(404, 'build not found');
  const ins = db.prepare('INSERT OR IGNORE INTO build_likes (user_id, build_id) VALUES (?, ?)').run(u.id, m[1]);
  if (ins.changes) db.prepare('UPDATE builds SET likes = likes + 1 WHERE id = ?').run(m[1]);
  return { liked: true, likes: db.prepare('SELECT likes FROM builds WHERE id = ?').get(m[1]).likes };
});

route('GET', /^\/api\/builds\/([0-9a-f-]{36})$/, (req, url, m) => {
  const row = db.prepare(`SELECT b.json, b.likes, b.dislikes, b.updated_at, b.user_id, u.name AS author FROM builds b
    JOIN users u ON u.id = b.user_id WHERE b.id = ? AND u.banned = 0`).get(m[1]);
  if (!row) throw new HttpError(404, 'build not found');
  return { build: JSON.parse(row.json), author: row.author, userId: row.user_id, likes: row.likes, dislikes: row.dislikes, myVote: Social.myVote(req, 'build', m[1]), updatedAt: row.updated_at };
});

route('DELETE', /^\/api\/builds\/([0-9a-f-]{36})$/, (req, url, m) => {
  const u = auth(req);
  const r = db.prepare('DELETE FROM builds WHERE id = ? AND user_id = ?').run(m[1], u.id);
  if (!r.changes) throw new HttpError(404, 'build not found');
  db.prepare('DELETE FROM build_likes WHERE build_id = ?').run(m[1]);
  return { deleted: true };
});

// ---------------- Correspondance des numéros de classe ----------------

const HERO_KEYS = new Set(JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'heroes.json'), 'utf8')).heroes.map((h) => h.key));

// Un joueur indique quelle classe correspond au numéro de son héros. Sans compte, on vote par IP (hachée).
route('POST', /^\/api\/heromap$/, async (req) => {
  let voter;
  try { voter = 'u:' + auth(req).id; } catch { voter = 'ip:' + sha256(String(clientIp(req))).slice(0, 32); }
  rateLimit('heromap:' + voter, 20, 3600000);
  const body = await readJson(req);
  const heroId = Math.trunc(+body.heroId);
  if (!(heroId > 0 && heroId < 1e6) || !HERO_KEYS.has(body.key)) throw new HttpError(400, 'invalid hero');
  db.prepare(`INSERT INTO hero_map_votes (hero_id, voter, hero_key, ts) VALUES (?, ?, ?, ?)
    ON CONFLICT(hero_id, voter) DO UPDATE SET hero_key = excluded.hero_key, ts = excluded.ts`)
    .run(heroId, voter, body.key, Date.now());
  heroMapCache.at = 0;
  return { ok: true };
});

// Classe la plus votée pour chaque numéro.
const heroMapCache = { at: 0, body: null };
route('GET', /^\/api\/heromap$/, () => {
  if (Date.now() - heroMapCache.at < 60000) return heroMapCache.body;
  const rows = db.prepare('SELECT hero_id, hero_key, COUNT(*) n FROM hero_map_votes GROUP BY hero_id, hero_key ORDER BY n DESC').all();
  const map = {};
  for (const r of rows) {
    const e = map[r.hero_id] || (map[r.hero_id] = { key: r.hero_key, votes: r.n, total: 0 });
    e.total += r.n;
  }
  heroMapCache.at = Date.now();
  heroMapCache.body = { map };
  return heroMapCache.body;
});

// ---------------- Méta (Hero Ranking agrégé, par serveur + global) ----------------

route('POST', /^\/api\/meta$/, async (req) => {
  let uploader;
  try { uploader = 'u:' + auth(req).id; } catch { uploader = 'ip:' + sha256(String(clientIp(req))).slice(0, 32); }
  rateLimit('meta:' + uploader, 30, 3600000);
  const { server, snapshot: s, names, players } = sanitizeMeta(await readJson(req, 2 * 1024 * 1024));
  const existing = db.prepare('SELECT captured_at, uploads FROM meta_snapshots WHERE server = ? AND season = ? AND mode = ?').get(server, s.season, s.mode);
  // On ne garde que le classement le plus récent pour chaque serveur / saison / classement.
  if (existing && existing.captured_at > s.capturedAt) return { stored: false, reason: 'older snapshot' };
  db.prepare(`INSERT INTO meta_snapshots (server, season, mode, captured_at, received_at, uploader, uploads, json)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(server, season, mode) DO UPDATE SET captured_at = excluded.captured_at, received_at = excluded.received_at,
      uploader = excluded.uploader, uploads = meta_snapshots.uploads + 1, json = excluded.json`)
    .run(server, s.season, s.mode, s.capturedAt, Date.now(), uploader, JSON.stringify(s));
  if (players) {
    // Remplace la liste des joueurs de ce classement.
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM meta_players WHERE server = ? AND season = ? AND mode = ?').run(server, s.season, s.mode);
      const insP = db.prepare(`INSERT INTO meta_players (server, season, mode, rank, hero_id, name, level, dps, build)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const p of players) insP.run(server, s.season, s.mode, p.r, p.h, p.n, p.l, p.d, JSON.stringify({ b: p.b, t: p.t, u: p.u, a: p.a, p: p.p, s: p.s }));
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const ins = db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, img = COALESCE(excluded.img, item_names.img)');
  for (const [id, [name, img]] of Object.entries(names)) if (name) ins.run(+id, name, img);
  metaCache.clear();
  return { stored: true };
});

// Liste des méta disponibles (une ligne « global » par saison/classement couvert par 2 serveurs ou plus).
route('GET', /^\/api\/meta\/index$/, () => {
  const rows = db.prepare('SELECT server, season, mode, captured_at, uploads, json FROM meta_snapshots ORDER BY season DESC, mode, server').all();
  const out = rows.map((r) => ({ server: r.server, season: r.season, mode: r.mode, capturedAt: r.captured_at, uploads: r.uploads, total: JSON.parse(r.json).total }));
  const groups = new Map();
  for (const r of out) {
    const k = `${r.season}|${r.mode}`;
    const g = groups.get(k) || { server: 'global', season: r.season, mode: r.mode, capturedAt: 0, uploads: 0, total: 0, servers: 0 };
    g.capturedAt = Math.max(g.capturedAt, r.capturedAt); g.uploads += r.uploads; g.total += r.total; g.servers++;
    groups.set(k, g);
  }
  return { snapshots: [...[...groups.values()].filter((g) => g.servers > 1), ...out] };
});

// Fusion de plusieurs serveurs : effectifs et comptages additionnés, DPS médian pondéré par l'échantillon.
function mergeSnapshots(list) {
  const byHero = new Map();
  const merged = { version: 1, season: list[0].season, mode: list[0].mode, capturedAt: 0, total: 0, withSkills: 0, classes: [] };
  for (const s of list) {
    merged.capturedAt = Math.max(merged.capturedAt, s.capturedAt);
    merged.total += s.total; merged.withSkills += s.withSkills;
    for (const c of s.classes) {
      const m = byHero.get(c.heroId) || { heroId: c.heroId, players: 0, inTop100: 0, bestRank: Infinity, dpsW: 0, lvlW: 0, maxDps: 0,
        sample: 0, sampleWithSkills: 0, uniques: new Map(), skills: new Map(), supports: new Map(), boards: new Map(), talents: new Map(), servants: new Map() };
      m.players += c.players; m.inTop100 += c.inTop100; m.bestRank = Math.min(m.bestRank, c.bestRank);
      m.dpsW += c.medianDps * c.sample; m.lvlW += c.medianLevel * c.sample; m.maxDps = Math.max(m.maxDps, c.maxDps);
      m.sample += c.sample; m.sampleWithSkills += c.sampleWithSkills;
      for (const k of ['uniques', 'skills', 'supports', 'boards', 'talents', 'servants']) for (const [id, n] of (c[k] || [])) m[k].set(id, (m[k].get(id) || 0) + n);
      byHero.set(c.heroId, m);
    }
  }
  merged.classes = [...byHero.values()].map((m) => ({
    heroId: m.heroId, players: m.players, inTop100: m.inTop100, bestRank: m.bestRank,
    medianDps: m.sample ? m.dpsW / m.sample : 0, medianLevel: m.sample ? m.lvlW / m.sample : 0, maxDps: m.maxDps,
    sample: m.sample, sampleWithSkills: m.sampleWithSkills,
    ...Object.fromEntries(['uniques', 'skills', 'supports', 'boards', 'talents', 'servants'].map((k) => [k, [...m[k].entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)])),
  }));
  merged.sources = list.length;
  return merged;
}

const metaCache = new Map();
route('GET', /^\/api\/meta$/, (req, url) => {
  const q = url.searchParams;
  const server = q.get('server') || 'global';
  const season = Math.trunc(+q.get('season')), mode = Math.trunc(+q.get('mode'));
  const k = `${server}|${season}|${mode}|${q.get('names') ? 1 : 0}`;
  if (metaCache.has(k)) return metaCache.get(k);
  const rows = server === 'global'
    ? db.prepare('SELECT server, json FROM meta_snapshots WHERE season = ? AND mode = ?').all(season, mode)
    : db.prepare('SELECT server, json FROM meta_snapshots WHERE server = ? AND season = ? AND mode = ?').all(server, season, mode);
  if (!rows.length) throw new HttpError(404, 'no meta for this server');
  const snap = rows.length === 1 ? { ...JSON.parse(rows[0].json), sources: 1 } : mergeSnapshots(rows.map((r) => JSON.parse(r.json)));
  snap.servers = rows.map((r) => r.server);
  if (q.get('names')) {
    // Pour le site : noms et icônes des objets cités.
    const ids = new Set();
    for (const c of snap.classes) for (const kk of ['uniques', 'skills', 'supports']) for (const [id] of c[kk]) ids.add(id);
    const get = db.prepare('SELECT name, img FROM item_names WHERE id = ?');
    snap.names = {};
    for (const id of ids) { const r = get.get(id); if (r) snap.names[id] = [r.name, r.img]; }
  }
  metaCache.set(k, snap);
  return snap;
});

// Joueurs d'une classe : un serveur (ordre du classement ou DPS) ou tous les serveurs (par DPS).
route('GET', /^\/api\/meta\/players$/, (req, url) => {
  const q = url.searchParams;
  const server = q.get('server') || 'global';
  const season = Math.trunc(+q.get('season')), mode = Math.trunc(+q.get('mode')), hero = Math.trunc(+q.get('hero'));
  const limit = Math.min(200, Math.max(1, +q.get('limit') || 50));
  const offset = Math.max(0, Math.min(20000, +q.get('offset') || 0));
  const byDps = server === 'global' || q.get('sort') === 'dps';
  const where = 'season = ? AND mode = ? AND hero_id = ?' + (server === 'global' ? '' : ' AND server = ?');
  const args = [season, mode, hero, ...(server === 'global' ? [] : [server])];
  const total = db.prepare(`SELECT COUNT(*) n FROM meta_players WHERE ${where}`).get(...args).n;
  const rows = db.prepare(`SELECT server, rank, name, level, dps, build FROM meta_players WHERE ${where}
    ORDER BY ${byDps ? 'dps DESC' : 'rank ASC'} LIMIT ? OFFSET ?`).all(...args, limit, offset);
  const ids = new Set();
  const players = rows.map((r, i) => {
    const b = JSON.parse(r.build);
    for (const id of b.u) ids.add(id);
    for (const [m, sup] of [...b.a, ...b.p]) { ids.add(m); for (const x of sup) ids.add(x); }
    return { pos: offset + i + 1, server: r.server, rank: r.rank, name: r.name, level: r.level, dps: r.dps,
      boards: b.b, talents: b.t, uniques: b.u, active: b.a, passive: b.p, servants: b.s || [] };
  });
  const names = {};
  const get = db.prepare('SELECT name, img FROM item_names WHERE id = ?');
  for (const id of ids) { const r = get.get(id); if (r) names[id] = [r.name, r.img]; }
  return { total, sort: byDps ? 'dps' : 'rank', players, names };
});

// ---------------- Prix partagés ----------------

// Enregistre les prix observés d'un contributeur (compte ou app anonyme).
// Chaque observation porte sa ligue : seasonId du perso (apps récentes), sinon league, sinon hc: true (apps 1.1.16
// à 2.0 : Hardcore de la saison par défaut), sinon la ligue par défaut. Historique gardé pour toutes les ligues.
function savePrices(table, who, observations) {
  const all = Array.isArray(observations) ? observations.slice(0, 500) : [];
  const now = Date.now();
  const col = table === 'price_obs' ? 'user_id' : 'contributor';
  const stmt = db.prepare(`INSERT INTO ${table} (league, ${col}, item_id, price, ts) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(league, ${col}, item_id) DO UPDATE SET price = excluded.price, ts = excluded.ts WHERE excluded.ts > ${table}.ts`);
  const hist = db.prepare('INSERT OR IGNORE INTO price_hist (league, item_id, user_id, price, ts) VALUES (?, ?, ?, ?, ?)');
  let n = 0;
  for (const o of all) {
    if (!o || typeof o !== 'object') continue;
    const id = Math.trunc(+o.id), price = +o.price, ts = Math.min(now, Math.trunc(+o.ts));
    if (!(id > 0) || !(price > 0 && price < 1e7) || !(ts > now - 7 * 86400000)) continue;
    const league = L.fromWrite({ seasonId: o.seasonId, league: o.league, hardcore: o.hc === true });
    stmt.run(league, who, id, price, ts);
    hist.run(league, id, who, price, ts);
    pricesCache.delete(league);
    n++;
  }
  return n;
}
route('POST', /^\/api\/prices$/, async (req) => {
  const u = auth(req);
  rateLimit('prices:' + u.id, 60, 3600000);
  const body = await readJson(req);
  return { accepted: savePrices('price_obs', u.id, body.observations) };
});
// Apps sans compte : prix lus dans le log du jeu (l'app n'envoie jamais les prix saisis à la main).
// Identifiant anonyme de l'app (jamais gardé tel quel), limites par app et par adresse.
route('POST', /^\/api\/prices\/anon$/, async (req) => {
  const body = await readJson(req);
  if (typeof body.anonId !== 'string' || !/^[0-9a-f-]{36}$/.test(body.anonId)) throw new HttpError(400, 'invalid anonymous id');
  const who = 'a:' + sha256('prices:' + body.anonId).slice(0, 32);
  rateLimit('prices-anon:' + who, 60, 3600000);
  rateLimit('prices-ip:' + clientIp(req), 120, 3600000);
  return { accepted: savePrices('price_obs_anon', who, body.observations) };
});

// Courbe de prix d'un objet : par jour, prix médian, plus bas, nombre de relevés et de joueurs.
route('GET', /^\/api\/prices\/history\/(\d+)$/, (req, url, m) => {
  const q = url.searchParams;
  const id = +m[1];
  const lg = L.fromQuery(q);
  const days = Math.min(120, Math.max(1, +q.get('days') || 30));
  const rows = db.prepare('SELECT price, ts, user_id FROM price_hist WHERE league = ? AND item_id = ? AND ts > ? ORDER BY ts')
    .all(lg, id, Date.now() - days * 86400000);
  const byDay = new Map();
  for (const r of rows) {
    const day = new Date(r.ts).toISOString().slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, { prices: [], users: new Set() });
    const d = byDay.get(day); d.prices.push(r.price); d.users.add(r.user_id);
  }
  const points = [...byDay.entries()].map(([day, d]) => {
    const p = d.prices.sort((a, b) => a - b);
    const mid = p.length >> 1;
    return { day, median: p.length % 2 ? p[mid] : (p[mid - 1] + p[mid]) / 2, low: p[0], n: p.length, players: d.users.size };
  });
  return { id, days, league: lg, points };
});
// Ménage quotidien de l'historique (plus de 120 jours).
setInterval(() => { try { db.prepare('DELETE FROM price_hist WHERE ts < ?').run(Date.now() - 120 * 86400000); } catch { /* rien */ } }, 24 * 3600000).unref();

// Ce qui bouge : objets dont le prix a le plus changé sur 3 jours, pesés par ce qu'ils rapportent par carte.
// Quantité par carte = loot des sessions de farm anonymes (toutes, ou celles d'une stratégie : région, Timemark,
// balise, profondeur). Effet par carte = quantité par carte × (prix actuel − prix d'il y a 3 jours).
const moversCache = new Map();
route('GET', /^\/api\/prices\/movers$/, (req, url) => {
  const q = url.searchParams;
  const lg = L.fromQuery(q);
  const key = lg + '|' + q.toString();
  const hit = moversCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60000) return hit.body;
  const table = priceTable(lg);
  const byId = new Map(table.items.map((i) => [i.id, i]));
  const { where, args } = statsFilters(q);
  where.push('created_at > ?'); args.push(Date.now() - 30 * 86400000);
  const rows = db.prepare(`SELECT contributor, runs, json FROM farm_stats WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 5000`).all(...args);
  const qty = {}; let runs = 0;
  const players = new Set();
  for (const r of rows) {
    runs += r.runs; players.add(r.contributor);
    for (const i of JSON.parse(r.json).loot || []) if (i.qty > 0) qty[i.id] = (qty[i.id] || 0) + i.qty;
  }
  const avg = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const items = [];
  for (const it of table.items) {
    const old = it.trend[4]; // prix médian d'il y a 3 jours
    if (!old || it.players < 2) continue;
    const perMap = runs ? (qty[it.id] || 0) / runs : 0;
    items.push({ id: it.id, name: it.name, img: it.img, cat: it.cat, price: it.price, avg3: avg(it.trend.slice(5)), old3: old,
      ch3: (it.price - old) / old, perMap, impact: perMap * (it.price - old), players: it.players, trend: it.trend });
  }
  const body = { league: lg, updatedAt: Date.now(), sessions: rows.length, players: players.size, runs, items };
  moversCache.set(key, { at: Date.now(), body });
  if (moversCache.size > 200) moversCache.delete(moversCache.keys().next().value);
  return body;
});

// Pactes : combien de routes partagées les utilisent comme pactes de loot, et leur FE/h moyen. Sert à la page
// Pactes (petite flamme sur les plus utilisés). Routes des 120 derniers jours. FE/h sans les gros drops (objets à
// PACT_BIG_CUT FE ou plus l'unité), comme le filtre des Stratégies : un jackpot ne doit pas faire la moyenne.
const pactsUsageCache = new Map(); // ligue -> { at, body }
const PACT_BIG_CUT = 100;
route('GET', /^\/api\/pacts\/usage$/, (req, url) => {
  const lg = L.fromQuery(url.searchParams);
  const hit = pactsUsageCache.get(lg);
  if (hit && Date.now() - hit.at < 10 * 60000) return hit.body;
  const rows = db.prepare('SELECT user_id, profit, per_hour_real, json FROM reports WHERE league = ? AND created_at > ?').all(lg, Date.now() - 120 * 86400000);
  const use = {}; let routes = 0;
  for (const r of rows) {
    let lp, j;
    try { j = JSON.parse(r.json); lp = j.lootPacts || []; } catch { lp = []; }
    if (!lp.length) continue;
    let removed = 0;
    for (const i of j.loot || []) if (i.qty > 0 && i.unit >= PACT_BIG_CUT) removed += i.value || i.qty * i.unit;
    r.feh = r.per_hour_real * (r.profit > 0 ? Math.max(0, r.profit - removed) / r.profit : 1);
    routes++;
    for (const p of lp) {
      const u = (use[p.name] = use[p.name] || { name: p.name, routes: 0, players: new Set(), fe: 0, levels: {} });
      u.routes++; u.players.add(r.user_id); u.fe += r.feh;
      if (p.level) u.levels[p.level] = (u.levels[p.level] || 0) + 1;
    }
  }
  const pacts = Object.values(use).map((u) => ({ name: u.name, routes: u.routes, players: u.players.size, share: u.routes / routes,
    avgFeH: u.fe / u.routes, topLevel: +(Object.entries(u.levels).sort((a, b) => b[1] - a[1])[0] || [null])[0] || null }))
    .sort((a, b) => b.routes - a.routes);
  let drop = [];
  try { drop = JSON.parse(fs.readFileSync(path.join(__dirname, 'loot_pacts.json'), 'utf8')).pacts || []; } catch { /* facultatif */ }
  const body = { league: lg, routes, pacts, drop, bigCut: PACT_BIG_CUT };
  pactsUsageCache.set(lg, { at: Date.now(), body });
  return body;
});

// Médiane des derniers prix de chaque joueur sur 7 jours.
const pricesCache = new Map(); // ligue -> { at, body }
// Prix de l'app : ?league=… (ou l'ancien ?mode=hc des apps 1.1.16 à 2.0).
route('GET', /^\/api\/prices$/, (req, url) => { appOnly(req);
  const body = currentPrices(L.fromQuery(url.searchParams));
  return { ...body, old: oldGearPrices(body.league, body.prices) };
});
// Légendaires que personne n'a relevés depuis 7 jours : dernier prix connu, à part des prix actuels (« old », lu par
// les apps à partir de la 2.6.1, qui l'affichent comme un prix ancien). { id: { price, ts, n } }, cache 10 min.
const oldGearCache = new Map(); // ligue -> { at, list }
function oldGearPrices(league, current) {
  let hit = oldGearCache.get(league);
  if (!hit || Date.now() - hit.at > 10 * 60000) {
    hit = { at: Date.now(), list: lastKnownPrices(league, current, (id) => ITEM_CATS[id] === 'gear') };
    oldGearCache.set(league, hit);
  }
  return Object.fromEntries(hit.list.filter((r) => !current[r.id]).map((r) => [r.id, { price: r.price, ts: r.ts, n: r.players }]));
}
// Page Prix du site : prix médian actuel de chaque objet (joueurs TLI Companion), courbe des 7 derniers jours
// (médiane par jour), variation sur 24 h et 7 jours, nombre de joueurs. Données à nous seulement. Cache 10 min.
let ITEM_CATS = {};
try { ITEM_CATS = JSON.parse(fs.readFileSync(path.join(__dirname, 'item_cats.json'), 'utf8')); } catch { /* facultatif */ }
const priceTableCache = new Map(); // ligue -> { at, body }
route('GET', /^\/api\/prices\/table$/, (req, url) => { siteOnly(req); return priceTable(L.fromQuery(url.searchParams)); });
function priceTable(league = L.DEFAULT) {
  const hit = priceTableCache.get(league);
  if (hit && Date.now() - hit.at < 10 * 60000) return hit.body;
  const now = Date.now(), DAY = 86400000;
  const cur = currentPrices(league).prices;
  const today = Math.floor(now / DAY);
  const days = {}; // id -> { jour -> [prix] }
  const users = {}; // id -> Set(joueurs) sur 7 jours
  for (const r of db.prepare('SELECT item_id, user_id, price, ts FROM price_hist WHERE league = ? AND ts > ?').all(league, now - 8 * DAY)) {
    const d = today - Math.floor(r.ts / DAY);
    if (d < 0 || d > 7) continue;
    ((days[r.item_id] = days[r.item_id] || {})[d] = days[r.item_id][d] || []).push(r.price);
    (users[r.item_id] = users[r.item_id] || new Set()).add(r.user_id);
  }
  const med = (a) => { if (!a || !a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const nameStmt = db.prepare('SELECT name, img FROM item_names WHERE id = ?');
  const items = [];
  for (const id in cur) {
    const n = ITEM_NAMES[id] ? { name: ITEM_NAMES[id][0], img: ITEM_NAMES[id][1] } : nameStmt.get(+id);
    if (!n || !n.name) continue;
    const d = days[id] || {};
    const trend = [7, 6, 5, 4, 3, 2, 1, 0].map((k) => med(d[k])); // du plus ancien à aujourd'hui
    const price = cur[id].price;
    const pct = (old) => (old ? (price - old) / old : null);
    const firstOld = trend.find((v) => v != null);
    items.push({ id: +id, name: n.name, img: n.img || null, cat: ITEM_CATS[id] || 'other', price,
      players: (users[id] ? users[id].size : 0) + (cur[id].tools || 0), sources: { app: users[id] ? users[id].size : 0, tools: cur[id].tools || 0 }, ts: cur[id].ts, trend,
      d1: pct(trend[6] ?? null), d7: pct(trend[0] ?? (firstOld !== trend[7] ? firstOld : null)) });
  }
  // Objets rares que personne n'a relevés depuis 7 jours : dernier prix connu (60 jours au plus), marqué « stale ».
  // Jamais envoyés à l'API publique (players 0) ni comptés dans les variations. L'app reçoit ceux des légendaires (oldGearPrices).
  for (const r of lastKnownPrices(league, cur)) {
    const n = ITEM_NAMES[r.id] ? { name: ITEM_NAMES[r.id][0], img: ITEM_NAMES[r.id][1] } : nameStmt.get(r.id);
    if (!n || !n.name) continue;
    items.push({ id: r.id, name: n.name, img: n.img || null, cat: ITEM_CATS[r.id] || 'other', price: r.price, players: 0,
      sources: { app: 0, tools: 0 }, ts: r.ts, trend: [null, null, null, null, null, null, null, null], d1: null, d7: null, stale: true, lastPlayers: r.players });
  }
  items.sort((a, b) => b.price - a.price);
  const body = { league, updatedAt: now, items };
  priceTableCache.set(league, { at: now, body });
  return body;
}
// Dernier prix connu des objets absents des prix actuels (skip : ids déjà cotés) : médiane des relevés des 24 h qui
// précèdent le dernier relevé, sur 60 jours au plus. [{ id, price, ts, players }]
const STALE_MAX_DAYS = 60;
function lastKnownPrices(league, skip = {}, only = null) {
  const since = Date.now() - STALE_MAX_DAYS * 86400000;
  const last = db.prepare('SELECT item_id, MAX(ts) AS ts FROM price_hist WHERE league = ? AND ts > ? GROUP BY item_id').all(league, since);
  const rowsOf = db.prepare('SELECT price, user_id FROM price_hist WHERE league = ? AND item_id = ? AND ts > ? AND ts <= ?');
  const out = [];
  for (const l of last) {
    if (skip[l.item_id] || (only && !only(l.item_id))) continue;
    const rows = rowsOf.all(league, l.item_id, l.ts - 86400000, l.ts);
    if (!rows.length) continue;
    const p = rows.map((r) => r.price).sort((a, b) => a - b), m = p.length >> 1;
    out.push({ id: l.item_id, price: p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2, ts: l.ts, players: new Set(rows.map((r) => r.user_id)).size });
  }
  return out;
}
// Partage des builds du TOB (liens /b/<id>) : voir tobShare.js.
const TobShare = require('./tobShare')({ db, route, readJson, rateLimit, clientIp, sha256, HttpError });
// Builds privés du compte (enregistrés dans le TOB ou envoyés par l'app, retrouvés de l'autre côté) : accountBuilds.js.
require('./accountBuilds')({ db, route, readJson, rateLimit, HttpError, auth, cleanOpen: require('./tobShare').cleanOpen, sanitizeBuild });
// Guides de build écrits à partir des builds du TOB (pages /guides, affichées par le TOB) : guides.js.
// Personnages du jeu envoyés par l'app (extrait du log), pour « Importer depuis l'app » dans le TOB : accountChars.js.
require('./accountChars')({ db, route, readJson, rateLimit, HttpError, auth });
// Programme bêta (ouvert ; captures envoyées par l'app avec l'accord du joueur, retours, admin) : beta.js.
require('./beta')({ db, route, readJson, rateLimit, HttpError, Accounts, clientIp, DATA_DIR, appOnly });
require('./guides')({ db, route, readJson, rateLimit, HttpError, auth, clientIp, L });
// Base de données ouverte du jeu (/data, /api/data/v1, propositions et validateurs) : datahub.js. Jamais de prix ici.
// Lecture sans clé, limitée par IP. Avec une clé d'outil (portée data ou both, vérifiée plus bas avant datahub.js),
// la limite est comptée à la clé et DATA_KEY_BOOST fois plus haute : clientIp rend « \u0000key:<id> » pour cette requête
// (\u0000 ne peut pas venir d'un header), rateLimit multiplie la limite pour ces compteurs-là.
const DATA_KEY_BOOST = 5;
const dataKeyOf = new WeakMap();
const dataClientIp = (req) => (dataKeyOf.has(req) ? '\u0000key:' + dataKeyOf.get(req) : clientIp(req));
const dataRateLimit = (key, max, windowMs) => rateLimit(key, String(key).includes(':\u0000key:') ? max * DATA_KEY_BOOST : max, windowMs);
const Datahub = require('./datahub')({ db, route, readJson, rateLimit: dataRateLimit, clientIp: dataClientIp, send, HttpError, Accounts, DATA_DIR, apiKeyOf: (req) => (dataKeyOf.has(req) ? dataKeyOf.get(req) : null) });
const itemNameOf = (id) => (ITEM_NAMES[id] ? { name: ITEM_NAMES[id][0], img: ITEM_NAMES[id][1] } : db.prepare('SELECT name, img FROM item_names WHERE id = ?').get(id));
// Nom anglais exact -> identifiant(s) de l'objet (pour les outils qui envoient un nom), table refaite toutes les 10 min.
let nameIndex = { at: 0, map: new Map() };
function idByName(name) {
  if (Date.now() - nameIndex.at > 10 * 60000) {
    const map = new Map();
    const add = (id, n) => { if (!n) return; const a = map.get(n) || []; if (!a.includes(+id)) a.push(+id); map.set(n, a); };
    for (const r of db.prepare('SELECT id, name FROM item_names').all()) add(r.id, r.name);
    for (const id in ITEM_NAMES) add(id, ITEM_NAMES[id][0]);
    nameIndex = { at: Date.now(), map };
  }
  return nameIndex.map.get(name) || [];
}
// Prix envoyés par d'autres outils avec une clé (demandée sur /api, accordée par un admin) : voir priceTools.js.
const PriceTools = require('./priceTools')({
  db, L, rateLimit, HttpError, Accounts, readJson, itemName: itemNameOf, idByName, currentPrices,
  invalidate: (lg) => { pricesCache.delete(lg); priceTableCache.delete(lg); },
});
const adminOnly = (req) => { const u = auth(req); if (!Accounts.isAdminId(u.id)) throw new HttpError(403, 'admin only'); return u; };
route('GET', /^\/api\/apikeys$/, (req) => ({ requests: PriceTools.mine(auth(req).id) }));
route('POST', /^\/api\/apikeys$/, async (req) => {
  const u = auth(req);
  rateLimit('apikey-req:' + u.id, 10, 86400000);
  return PriceTools.request(u.id, await readJson(req));
});
route('POST', /^\/api\/apikeys\/(\d+)\/key$/, (req, url, m) => {
  const u = auth(req);
  rateLimit('apikey-new:' + u.id, 10, 3600000);
  return PriceTools.newKey(u.id, +m[1]);
});
// Admin › Stats : joueurs actifs, trafic du site, usage de l'API publique, bande passante (server/local).
route('GET', /^\/api\/admin\/stats$/, (req) => { adminOnly(req); if (!ext.adminStats) throw new HttpError(501, 'stats module missing'); return ext.adminStats(); });
route('GET', /^\/api\/admin\/apikeys$/, (req) => { adminOnly(req); return { keys: PriceTools.adminList(), rights: PriceTools.RIGHTS }; });
// Actions admin sur une clé (accepter, révoquer, poids, droits cochés : { action: 'right', value: { right, on } }),
// journalisées avec l'admin dans api_keys_log (priceTools.js).
route('POST', /^\/api\/admin\/apikeys\/(\d+)$/, async (req, url, m) => { const u = adminOnly(req); const b = await readJson(req); return PriceTools.adminAct(+m[1], b.action, b.value, u.id); });
// API publique des prix pour les autres sites (lecture sans clé, CORS *, documentée sur /api ; écriture avec une clé
// d'outil) et lecture des builds partagés du TOB pour le planner du site (même site seulement) : voir publicApi.js.
const publicApi = require('./publicApi')({
  db, priceTable: () => priceTable(L.DEFAULT), league: L.DEFAULT, ITEM_CATS, rateLimit, clientIp, send, HttpError, TobShare,
  itemName: itemNameOf, PriceTools, L,
});
// Page d'un objet (/prices/<id>) : courbe du prix sur 24 h / 7 j / 30 j / tout (120 jours), par tranches de temps :
// médiane, plus bas et plus haut de chaque tranche, nombre de relevés et de joueurs. Plus les stats de la page.
const RANGES = { '24h': [86400000, 3600000], '7d': [7 * 86400000, 3 * 3600000], '30d': [30 * 86400000, 12 * 3600000], all: [120 * 86400000, 86400000] };
const itemPageCache = new Map();
route('GET', /^\/api\/prices\/item\/(\d+)$/, (req, url, m) => {
  const id = +m[1];
  const lg = L.fromQuery(url.searchParams);
  const range = RANGES[url.searchParams.get('range')] ? url.searchParams.get('range') : '7d';
  const key = `${lg}|${id}|${range}`;
  const hit = itemPageCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.body;
  const now = Date.now(), DAY = 86400000;
  const rows = db.prepare('SELECT price, ts, user_id FROM price_hist WHERE league = ? AND item_id = ? AND ts > ? ORDER BY ts').all(lg, id, now - 120 * DAY);
  const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  const bucketize = (since, step) => {
    const b = new Map();
    for (const r of rows) {
      if (r.ts <= since) continue;
      const k = Math.floor(r.ts / step) * step;
      if (!b.has(k)) b.set(k, { prices: [], users: new Set() });
      b.get(k).prices.push(r.price); b.get(k).users.add(r.user_id);
    }
    return [...b.entries()].sort((a, c) => a[0] - c[0]).map(([t, v]) => ({ t: t + step / 2, median: med(v.prices), low: Math.min(...v.prices), high: Math.max(...v.prices), n: v.prices.length, players: v.users.size }));
  };
  const [span, step] = RANGES[range];
  const points = bucketize(now - span, step);
  // Plus haut / plus bas : sur les médianes (par heure sur 24 h, par jour au-delà), pour ne pas garder une erreur isolée.
  const hours = bucketize(now - DAY, 3600000), days7 = bucketize(now - 7 * DAY, DAY), daysAll = bucketize(now - 120 * DAY, DAY);
  const hiLo = (l) => (l.length ? { high: Math.max(...l.map((p) => p.median)), low: Math.min(...l.map((p) => p.median)) } : { high: null, low: null });
  let cur = currentPrices(lg).prices[id] || null;
  let stale = false;
  if (!cur && rows.length && rows[rows.length - 1].ts > now - STALE_MAX_DAYS * DAY) {
    // Pas vu depuis 7 jours : dernier prix connu (médiane des 24 h avant le dernier relevé), marqué stale.
    const lastTs = rows[rows.length - 1].ts;
    const lastDay = rows.filter((r) => r.ts > lastTs - DAY).map((r) => r.price);
    cur = { price: med(lastDay) };
    stale = true;
  }
  const n = ITEM_NAMES[id] ? { name: ITEM_NAMES[id][0], img: ITEM_NAMES[id][1] } : db.prepare('SELECT name, img FROM item_names WHERE id = ?').get(id);
  const pct = (old) => (cur && !stale && old ? (cur.price - old) / old : null);
  const before = (ms) => { const l = daysAll.filter((p) => p.t <= now - ms + DAY / 2); return l.length ? l[l.length - 1].median : null; };
  const body = {
    id, league: lg, name: n ? n.name : null, img: n ? n.img || null : null, cat: ITEM_CATS[id] || 'other', range,
    price: cur ? cur.price : null, stale, updatedAt: rows.length ? rows[rows.length - 1].ts : null,
    d1: pct(before(DAY)), d7: pct(before(7 * DAY)),
    stats: { h24: hiLo(hours), d7: hiLo(days7), all: hiLo(daysAll),
      avgPlayers: days7.length ? Math.round((days7.reduce((a, p) => a + p.players, 0) / days7.length) * 10) / 10 : 0 },
    points,
  };
  itemPageCache.set(key, { at: now, body });
  if (itemPageCache.size > 2000) itemPageCache.clear();
  return body;
});
// Plus de copie TITrack : les apps jusqu'à la 2.3.4 reçoivent une liste vide.
route('GET', /^\/api\/prices\/community$/, (req) => { appOnly(req); return { fetchedAt: 0, prices: {} }; });
// Prix triés : coupure au plus grand écart (au moins ×4), avec au moins 3 prix de chaque côté.
// Renvoie { lo, hi } (médiane de chaque groupe) ou null si les prix ne forment qu'un groupe.
function priceSplit(sorted) {
  if (sorted.length < 6) return null;
  let best = 0, at = -1;
  for (let k = 3; k <= sorted.length - 3; k++) {
    const r = sorted[k - 1] > 0 ? sorted[k] / sorted[k - 1] : 0;
    if (r > best) { best = r; at = k; }
  }
  if (best < 4) return null;
  const med = (a) => { const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  return { lo: med(sorted.slice(0, at)), hi: med(sorted.slice(at)) };
}
// Prix d'une ligue (comptes et apps sans compte), cache 1 min par ligue.
function currentPrices(league = L.DEFAULT) {
  if (!L.isId(league)) league = L.DEFAULT;
  const hit = pricesCache.get(league);
  if (hit && Date.now() - hit.at < 60000) return hit.body;
  const since = Date.now() - 7 * 86400000;
  // tool = 1 pour l'observation d'un outil externe (contributeur « t:<clé> » ou « t:<clé>:<joueur> », voir
  // priceTools.js), 0 pour un joueur de l'app ; w = poids de la clé (1 par défaut, 0 = illimité) : voir plus bas.
  // CAST de « 12:abcd » en entier : 12 (préfixe numérique).
  const rows = db.prepare(`SELECT item_id, price, ts, tool, w FROM (SELECT item_id, price, ts, 0 AS tool, 0 AS w FROM price_obs WHERE league = ? AND ts > ?
    UNION ALL SELECT o.item_id, o.price, o.ts, o.contributor LIKE 't:%' AS tool, CASE WHEN o.contributor LIKE 't:%' THEN COALESCE(k.weight, 1) ELSE 0 END AS w
      FROM price_obs_anon o LEFT JOIN api_keys k ON o.contributor LIKE 't:%' AND k.id = CAST(substr(o.contributor, 3) AS INTEGER)
      WHERE o.league = ? AND o.ts > ?) ORDER BY item_id, price`).all(league, since, league, since);
  // Prix = médiane des observations les plus récentes : 24 h s'il y en a assez, sinon 3 jours, sinon 7 jours.
  // Une médiane sur 7 jours restait des jours sur l'ancien prix quand un objet s'effondrait (Siege Hunting
  // Astrolabe de 21 à 7 FE fin octobre : les apps comptaient encore ~20 FE).
  const now = Date.now();
  const WINDOWS = [86400000, 3 * 86400000, 7 * 86400000];
  const MIN_OBS = 5;
  const out = {};
  let i = 0;
  while (i < rows.length) {
    let j = i;
    while (j < rows.length && rows[j].item_id === rows[i].item_id) j++;
    let all = rows.slice(i, j); // triées par prix
    // Outils externes : une clé de poids w = w voix (son observation répétée w fois), au plus toolCap(joueurs de
    // l'app, poids le plus lourd) voix en tout, les plus récentes d'abord (règle du plafond : priceTools.js).
    // Clés illimitées (poids 0) : une voix par ligne (par joueur de l'outil), hors plafond.
    const tools = all.filter((r) => r.tool && r.w > 0);
    const free = all.filter((r) => r.tool && r.w === 0);
    let toolsKept = free.length;
    if (tools.length) {
      const cap = toolCap(all.filter((r) => !r.tool).length, Math.max(...tools.map((r) => r.w)));
      const voices = [];
      for (const r of tools.sort((a, b) => b.ts - a.ts)) for (let k = 0; k < r.w && voices.length < cap; k++) voices.push(r);
      toolsKept += voices.length;
      all = all.filter((r) => !r.tool || r.w === 0).concat(voices).sort((a, b) => a.price - b.price);
    }
    let group = all;
    for (const w of WINDOWS) { const g = all.filter((r) => r.ts > now - w); if (g.length >= MIN_OBS) { group = g; break; } }
    const mid = group.length >> 1;
    const median = group.length % 2 ? group[mid].price : (group[mid - 1].price + group[mid].price) / 2;
    out[rows[i].item_id] = { price: median, n: group.length, ts: Math.max(...group.map((g) => g.ts)) };
    if (toolsKept) out[rows[i].item_id].tools = toolsKept;
    // Deux groupes de prix bien séparés (prismes violets / dorés : même objet, deux raretés) : on envoie aussi
    // le prix médian de chaque groupe, pour que l'app compte un violet comme un violet.
    const split = priceSplit(all.map((r) => r.price));
    if (split) Object.assign(out[rows[i].item_id], split);
    i = j;
  }
  // mode: 'hc' gardé pour les apps 1.1.16 à 2.0 (elles ne lisent que prices).
  const body = { prices: out, league, ...(L.get(league).hc ? { mode: 'hc' } : {}) };
  pricesCache.set(league, { at: Date.now(), body });
  return body;
}

// ---------------- Fichiers statiques (site) ----------------

// Adresses publiques de nos images : /image/… (dossier public/tlidb) ; tables des systèmes : /systems/… (public/
// tlidb-sections). Les anciennes adresses /tlidb/ et /tlidb-sections/ répondent toujours (app installée, liens gardés).
// Tout ce qui sort en JSON ou HTML passe par imageUrls ; l'app de bureau garde les adresses qu'elle connaît.
function imageUrls(text, host = '') {
  return text.split('https://cdn.tlidb.com/').join(host + '/image/').split('/tlidb/').join('/image/').split('/tlidb-sections/').join('/systems/');
}
function rewriteOut(req, res) {
  if (req.headers['x-tli-version'] || !/^\/(api\/|data(\?|$)|b(\/|\?|$)|v(\/|\?|$))/.test(req.url)) return;
  const { end, writeHead } = res;
  const sent = {};
  res.writeHead = function (status, ...a) {
    for (const [k, v] of Object.entries(a[a.length - 1] || {})) sent[k.toLowerCase()] = v;
    return writeHead.call(this, status, ...a);
  };
  res.end = function (data, ...rest) {
    const h = (n) => String(sent[n] || res.getHeader(n) || '');
    if (data && !h('content-encoding') && !h('content-length') && /json|html/.test(h('content-type'))) {
      const s = Buffer.isBuffer(data) ? data.toString('utf8') : data;
      if (typeof s === 'string' && s.includes('tlidb')) data = imageUrls(s, 'https://tlicompanion.com');
    }
    return end.call(this, data, ...rest);
  };
}
// Données du site qui citent des images de tlidb : envoyées avec notre copie (/tlidb/, voir ../tli-pob
// companion/scripts/mirror-tlidb.ts) à la place de cdn.tlidb.com. Les fichiers eux-mêmes ne changent pas (l'app
// de bureau a les siens) ; le résultat est gardé tant que le fichier ne change pas.
// Chemins d'images tlidb déplacés (ancien -> nouveau), faits par scripts/tlidb-icon-map.js.
const TLIDB_MOVED = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'tlidb-icons.json'), 'utf8')); } catch { return {}; } })();
const TLIDB_JSON = /^\/(?:(?:builddata|geardata|heroes|voidchart|tob-icons|extra_icons)\.json|(?:pactprog|tlidb-sections)\/[^/]+\.json)$/;
const tlidbCache = new Map();
function tlidbJson(pathname, data) {
  const hit = tlidbCache.get(pathname);
  if (hit && hit.src.equals(data)) return hit.out;
  const out = Buffer.from(imageUrls(data.toString('utf8')).replace(/("(?:source|url)":\s*)"[^"]*tlidb[^"]*"/g, '$1""').split('\\ntlidb.com').join(''), 'utf8');
  tlidbCache.set(pathname, { src: data, out });
  return out;
}
const MIME = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' https://cdn.tlidb.com data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
};
// Visionneuse de builds (codes TOB1) : /v et les liens courts /b/<id>, voir buildView.js.
const BuildView = require('./buildView')({ db, route, readJson, rateLimit, clientIp, sha256, HttpError, TobShare, PriceTools, Accounts, PUBLIC_DIR, SECURITY_HEADERS });
// Recherche globale de l'en-tête (GET /api/search) : héros, builds publics, fiches de /data, objets avec un prix.
const pricedMemo = new WeakMap();
require('./siteSearch')({ db, route, rateLimit, clientIp, HttpError, PUBLIC_DIR, dataSearch: Datahub.siteSearch, pricedItems: () => {
  const t = priceTable(L.DEFAULT);
  if (!pricedMemo.has(t)) {
    const list = t.items.filter((x) => x.name).sort((a, b) => b.players - a.players);
    const byName = new Map();
    for (const x of list) { const k = x.name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); if (!byName.has(k)) byName.set(k, x.id); }
    pricedMemo.set(t, { list, byId: new Set(list.map((x) => x.id)), byName });
  }
  return pricedMemo.get(t);
} });

// ---------------- Téléchargement de l'application ----------------
// DOWNLOAD_DIR contient l'installateur et latest.json { version, file, size, sha256, date }.
const DOWNLOAD_DIR = process.env.DOWNLOAD_DIR || path.join(DATA_DIR, 'downloads');
// Fichiers de version hébergés sur GitHub Releases (voir serveDownload) : seulement des adresses github.com.
function githubAssets() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(DOWNLOAD_DIR, 'github.json'), 'utf8'));
    return Object.fromEntries(Object.entries(j || {}).filter(([k, v]) => /^[\w.-]+$/.test(k) && /^https:\/\/github\.com\/julien-szy\/tli-companion\/releases\/download\/[\w.-]+\/[\w.-]+$/.test(String(v))));
  } catch { return {}; }
}
function latestRelease() {
  try { return JSON.parse(fs.readFileSync(path.join(DOWNLOAD_DIR, 'latest.json'), 'utf8')); } catch { return null; }
}
// Version minimale acceptée : fichier min_version.txt à côté de l'installateur (vide = pas de minimum).
function minVersion() {
  try { return fs.readFileSync(path.join(DOWNLOAD_DIR, 'min_version.txt'), 'utf8').trim() || null; } catch { return null; }
}
const verNum = (v) => String(v || '0').split('.').map((x) => parseInt(x, 10) || 0).reduce((a, x) => a * 1000 + x, 0);
route('GET', /^\/api\/version$/, () => ({ ...(latestRelease() || { version: null }), minVersion: minVersion() }));

// L'app envoie X-TLI-Version depuis la 0.9.9. Les versions plus anciennes (sans mise à jour automatique
// avant la 0.9.4) n'envoient rien : on refuse leurs requêtes avec un message qui demande de télécharger la nouvelle version.
const OUTDATED_MSG = 'TLI Companion is out of date: download the new version on https://tlicompanion.com (TLI Companion n\'est plus à jour : télécharge la nouvelle version sur tlicompanion.com)';
// ---------------- Prix réservés à l'app et au site ----------------
// Les prix (médianes de tous les objets) ne sont servis qu'à notre app : elle signe chaque demande
// avec une clé privée (server/local/pricekey.js, jamais publiée) et la date du jour. Les versions sans signature
// (avant la 1.1.17) reçoivent « mets à jour » : la mise à jour automatique s'en occupe.
const PRICE_KEY = (() => { try { return require('./local/pricekey'); } catch { return null; } })();
const PRICE_SIG_FROM = '1.1.17';
function appOnly(req) {
  if (!PRICE_KEY) return; // clé absente (développement) : pas de contrôle
  const v = String(req.headers['x-tli-version'] || '');
  if (!v) throw new HttpError(403, 'forbidden');
  if (verNum(v) < verNum(PRICE_SIG_FROM)) throw new HttpError(426, OUTDATED_MSG);
  const k = String(req.headers['x-tli-key'] || '');
  const day = Math.floor(Date.now() / 86400000);
  const ok = [day, day - 1, day + 1].some((d) => k === sha256(`${PRICE_KEY}:${v}:${d}`).slice(0, 32));
  if (!ok) throw new HttpError(403, 'forbidden');
}
// Tableau de la page Prix : seulement depuis une page de notre site (le navigateur l'indique), et pas en boucle.
function siteOnly(req, limit = 30, bucket = 'table') {
  const site = String(req.headers['sec-fetch-site'] || '');
  const ref = String(req.headers.referer || '');
  const fromSite = site ? site === 'same-origin' : /^https:\/\/(www\.)?tlicompanion\.com\//.test(ref);
  if (!fromSite) throw new HttpError(403, 'forbidden');
  rateLimit(bucket + ':' + clientIp(req), limit, 600000);
}
// Données de la communauté (stratégies, routes, stats, méta, builds, courbes de prix) : seulement pour notre app
// (demande signée) ou pour les pages de notre site. Un script extérieur reçoit 403.
const GUARDED_GET = /^\/api\/(reports(\/[0-9a-f-]{36})?|stats(\/compare)?|strategies\/best|advice\/(tiers|forme|value|simulate|coach|drops)|builds(\/[0-9a-f-]{36})?|heromap|meta(\/index|\/players)?|prices\/(history\/\d+|movers|item\/\d+)|pacts\/usage|league(\/challenge)?|profile\/[^/]{2,40})$/;
function guardData(req) {
  if (req.headers['x-tli-version']) return appOnly(req);
  siteOnly(req, 300, 'site');
}

function checkClientVersion(req, pathname) {
  if (pathname === '/api/version' || pathname === '/api/health') return;
  const v = req.headers['x-tli-version'];
  const ua = String(req.headers['user-agent'] || '');
  if (!v) {
    if (/Mozilla/i.test(ua)) return; // navigateur : le site
    throw new HttpError(426, OUTDATED_MSG);
  }
  const min = minVersion();
  if (min && verNum(v) < verNum(min)) throw new HttpError(426, OUTDATED_MSG);
}

function serveDownload(req, res, name) {
  const rel = latestRelease();
  if (name === 'latest') {
    if (!rel) return send(res, 404, 'no release yet');
    res.writeHead(302, { Location: `/download/${encodeURIComponent(rel.file)}` });
    return res.end();
  }
  // Installateur, et pour les mises à jour automatiques : latest.yml + fichier .blockmap (téléchargement différentiel).
  // beta.yml : versions de test suivies par les bêta-testeurs qui l'ont choisi (server/deploy/release-beta.ps1).
  if (!/^[\w.-]+\.(exe|blockmap)$/.test(name) && name !== 'latest.yml' && name !== 'beta.yml') return send(res, 404, 'not found');
  if (ext.onDownload) ext.onDownload(req, name);
  // Installateur et .blockmap copiés sur GitHub Releases (release.ps1 écrit github.json : { "<fichier>": "<url>" }) :
  // c'est GitHub qui les envoie (gratuit, ne compte pas dans le trafic du serveur). latest.yml reste ici ; l'app
  // (electron-updater) suit la redirection. Sans entrée pour ce fichier : envoyé par le serveur, comme avant.
  const gh = githubAssets()[name];
  if (gh && /\.(exe|blockmap)$/.test(name)) { res.writeHead(302, { Location: gh, 'Cache-Control': 'public, max-age=300' }); return res.end(); }
  const file = path.join(DOWNLOAD_DIR, name);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found');
    const ext = path.extname(name);
    res.writeHead(200, {
      'Content-Type': ext === '.exe' ? 'application/vnd.microsoft.portable-executable' : ext === '.yml' ? 'text/yaml; charset=utf-8' : 'application/octet-stream',
      'Content-Length': st.size,
      ...(ext === '.exe' ? { 'Content-Disposition': `attachment; filename="${name}"` } : {}),
      'Cache-Control': ext === '.yml' ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const PAGES = {
  '/': '/home.html', '/strategies': '/strategies.html', '/meta': '/meta.html',
  '/download': '/download.html', '/prices': '/prices.html', '/pacts': '/pacts.html', '/guide': '/guide.html', '/account': '/account.html', '/planner': '/planner.html', '/privacy': '/privacy.html', '/api': '/api.html', '/beta': '/beta.html', '/login': '/login.html', '/admin/beta': '/admin-beta.html', '/admin/api-keys': '/admin-api-keys.html', '/admin/stats': '/admin-stats.html', '/terms': '/terms.html', '/league': '/league.html', '/why': '/why.html', '/data': '/data.html', '/data/review': '/data.html',
};
// TOB, le planificateur façon POB (alpha publique, application d'une seule page) : servi sous /builds/, ses
// propres routes renvoient vers son index.html ; les fichiers de assets/ ont un nom unique, donc gardés en
// cache longtemps. L'ancienne adresse de test /pob-test redirige vers /builds/.
const POB_DIRS = ['builds'];
// Interrupteur : true = TOB (/builds/), guides (/guides) et guide de l'app (/guide) désactivés pour tout le monde,
// admins compris, et retirés du menu. Mettre false (ici et dans public/layout.js) pour les rallumer.
const PAGES_OFF = true;
// Programme bêta fermé le 3/12/2026 (plus de TOB) : pages /beta et /admin/beta, inscriptions et envois coupés.
// BETA_OPEN=1 le rouvre (tests de server/beta.js).
const BETA_CLOSED = process.env.BETA_OPEN !== '1';
const pagesOffFor = () => PAGES_OFF;
function servePob(res, dir, pathname) {
  const root = path.join(PUBLIC_DIR, dir);
  let rel;
  try { rel = decodeURIComponent(pathname.slice(dir.length + 1)); } catch { return send(res, 400, 'bad path'); }
  let file = path.normalize(path.join(root, rel));
  if (file !== root && !file.startsWith(root + path.sep)) return send(res, 404, 'not found');
  fs.stat(file, (e, st) => {
    if (e || st.isDirectory()) file = path.join(root, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'not found');
      const hashed = file.includes(path.sep + 'assets' + path.sep);
      send(res, 200, data, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
        ...SECURITY_HEADERS,
      });
    });
  });
}

function serveStatic(req, res, pathname) {
  const dl = /^\/download\/([^/]+)$/.exec(pathname);
  if (dl) return serveDownload(req, res, decodeURIComponent(dl[1]));
  // Liens courts /b/<id> : visionneuse publique, ou le TOB pour un partage du TOB quand on y a accès (buildView.js).
  const short = /^\/b\/([A-Za-z0-9]{8})$/.exec(pathname);
  if (short) return BuildView.serveShort(req, res, short[1], !pagesOffFor(req) && Accounts.tobAllowed(req));
  if (pathname === '/v' || pathname === '/v/') return BuildView.servePaste(req, res);
  // /b : liste des builds publics (façon poe.ninja/builds), voir buildView.js et public/pbuilds.js.
  if (pathname === '/b' || pathname === '/b/') return BuildView.serveList(req, res);
  // TOB, guides de build et guide de l'app désactivés pour tout le monde (PAGES_OFF) : retour à l'accueil.
  if (/^\/(builds|guides|guide|guide\.html|pob-test)(\/|$)/.test(pathname) && pagesOffFor(req)) { res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' }); return res.end(); }
  // TOB et guides fermés au public pour l'instant (voir tobAllowed dans accounts.js) : retour à l'accueil.
  if (/^\/(builds|guides|pob-test)(\/|$)/.test(pathname)) {
    if (!Accounts.tobAllowed(req)) { res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' }); return res.end(); }
  }
  if (pathname === '/pob-test' || pathname.startsWith('/pob-test/')) { res.writeHead(301, { Location: '/builds/' }); return res.end(); }
  // Bêta fermée (3/12/2026) : ses pages renvoient vers l'accueil.
  if (BETA_CLOSED && /^\/(beta|admin\/beta)(\/|$)/.test(pathname)) { res.writeHead(302, { Location: '/' }); return res.end(); }
  if (pathname === '/beta/apply' || pathname === '/beta/apply/') { res.writeHead(301, { Location: '/beta' }); return res.end(); }
  for (const dir of POB_DIRS) {
    if (pathname === '/' + dir) { res.writeHead(301, { Location: '/' + dir + '/' }); return res.end(); }
    if (pathname.startsWith('/' + dir + '/')) return servePob(res, dir, pathname);
  }
  // Guides de build : pages du TOB (même application, autre écran).
  if (pathname === '/guides' || /^\/guides\/[a-z0-9-]{1,80}(\/edit)?$/.test(pathname)) return servePob(res, 'builds', '/builds/index.html');
  // /data : contenu pré-rempli par le serveur (fiche, liste, accueil) ; plan du site des données ; robots.txt.
  if (pathname === '/data') return Datahub.servePage(req, res, new URL(req.url, 'http://localhost'));
  if (pathname === '/sitemap-data.xml') return send(res, 200, Datahub.sitemap(), { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
  if (pathname === '/robots.txt') return send(res, 200, 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nSitemap: https://tlicompanion.com/sitemap-data.xml\n', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
  if (PAGES[pathname]) pathname = PAGES[pathname];
  else if (/^\/s\/[0-9a-f-]{36}$/.test(pathname)) pathname = '/strategy.html';
  else if (/^\/b\/[0-9a-f-]{36}$/.test(pathname)) pathname = '/build.html';
  else if (/^\/u\/[^/]{2,40}$/.test(pathname)) pathname = '/profile.html';
  else if (/^\/prices\/\d+$/.test(pathname)) pathname = '/price.html';
  // Les noms d'icônes contiennent des caractères encodés (%27, %28…).
  try { pathname = decodeURIComponent(pathname); } catch { return send(res, 400, 'bad path'); }
  if (pathname.startsWith('/image/')) pathname = '/tlidb/' + pathname.slice(7);
  if (pathname.startsWith('/systems/')) pathname = '/tlidb-sections/' + pathname.slice(9);
  // Ancien chemin tlidb (l'image a changé de dossier chez eux, voir scripts/tlidb-icon-map.js) : servi sous le nouveau.
  if (pathname.startsWith('/tlidb/') && Object.prototype.hasOwnProperty.call(TLIDB_MOVED, pathname.slice(7))) pathname = '/tlidb/' + TLIDB_MOVED[pathname.slice(7)];
  const file = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 404, 'not found');
  const isIcon = pathname.startsWith('/icons/') || pathname.startsWith('/img/');
  // Copie des images de tlidb (scripts mirror-tlidb.ts du TOB) : un chemin = une image, gardée en cache longtemps.
  const isTlidb = pathname.startsWith('/tlidb/');
  fs.readFile(file, (err, data) => {
    // Image absente de notre copie (elle ne couvre que ce qu'utilisait le TOB) : renvoyée vers tlidb (CSP img-src l'accepte).
    if (err && isTlidb && /^\/tlidb\/[\w./-]+\.(webp|png|jpg)$/.test(pathname) && !pathname.includes('..')) {
      res.writeHead(302, { Location: 'https://cdn.tlidb.com/' + pathname.slice(7), 'Cache-Control': 'public, max-age=86400' });
      return res.end();
    }
    if (err) return send(res, 404, 'not found');
    if (TLIDB_JSON.test(pathname)) data = tlidbJson(pathname, data);
    send(res, 200, data, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': isTlidb ? 'public, max-age=31536000, immutable' : isIcon ? 'public, max-age=604800' : 'public, max-age=300',
      // Les icônes sont aussi affichées dans l'app de bureau (autre origine).
      ...(isIcon || isTlidb ? { 'Cross-Origin-Resource-Policy': 'cross-origin' } : {}),
      ...SECURITY_HEADERS,
    });
  });
}

// ---------------- Serveur ----------------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  rewriteOut(req, res);
  if (ext.onRequest) ext.onRequest(req, url.pathname, res); // trafic, usage de l'API publique et octets envoyés par type (Admin › Stats), jamais bloquant
  try {
    // API publique : pas de contrôle de version de l'app, ouverte aux autres sites (CORS).
    // Liens de builds (buildView.js) : code TOB1 brut (/b/<id>.tob1, alias /api/public/v1/builds/<id>/tob1),
    // création (POST /api/public/v1/builds) et retrait (DELETE /api/public/v1/builds/<id>) par les outils.
    if (await BuildView.handlePublic(req, res, url)) return;
    if (publicApi(req, res, url)) return;
    // Données du jeu en lecture seule (CORS *) : /api/data/v1/… (datahub.js). Une clé d'outil facultative
    // (Authorization: Bearer) est vérifiée ici : fausse ou révoquée = 401, sans la portée data = 403.
    if (url.pathname.startsWith('/api/data/')) {
      const DATA_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' };
      if (req.method === 'OPTIONS') { res.writeHead(204, DATA_CORS); res.end(); return; }
      try {
        const k = PriceTools.dataKey(req);
        if (k) dataKeyOf.set(req, k.id);
      } catch (e) {
        if (!e.status) throw e;
        send(res, e.status, { error: e.message }, { ...DATA_CORS, 'Cache-Control': 'no-store' });
        return;
      }
    }
    if (Datahub.handle(req, res, url)) return;
    if (url.pathname.startsWith('/api/')) {
      // Bêta fermée : plus d'inscription ni de mesures (anciennes apps) ; on peut toujours voir et effacer les siennes.
      if (BETA_CLOSED && /^\/api\/beta\//.test(url.pathname)) throw new HttpError(410, 'the beta program is closed');
      rateLimit('ip:' + clientIp(req), 600, 60000);
      if (ext.onApiRequest) ext.onApiRequest(req); // avant le contrôle : le compteur voit aussi les demandes refusées
      checkClientVersion(req, url.pathname);
      if (req.method === 'GET' && GUARDED_GET.test(url.pathname)) guardData(req);
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.pattern.exec(url.pathname);
        if (m) {
          const out = await r.handler(req, url, m);
          const headers = { 'Cache-Control': 'no-store' };
          if (out && out.__cookie) { headers['Set-Cookie'] = out.__cookie; delete out.__cookie; }
          return send(res, 200, out, headers);
        }
      }
      throw new HttpError(404, 'unknown route');
    }
    if (url.pathname.startsWith('/auth/') && await Accounts.handlePage(req, res, url)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method not allowed');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    const status = e.status || 400;
    if (!e.status) console.error(new Date().toISOString(), req.method, url.pathname, e);
    send(res, status, { error: e.message || 'error' });
  }
});

server.listen(PORT, HOST, () => console.log(`TLI Companion server sur http://${HOST}:${PORT} (données : ${DATA_DIR})`));
