// Ligue saisonnière et profils publics, à partir des routes publiées par les joueurs (table reports).
//  - /api/league                classement du FE/h par stratégie (saison ou semaine), une route par joueur
//  - /api/league/challenge      défi de la semaine : la stratégie la plus jouée, et son meneur
//  - /api/profile/<pseudo>      profil public : routes publiées, builds partagés, records
//  - /api/league/live           top 3 en direct de la saison (par joueur), pour le badge des autres pages
//  - badges de fin de saison : table season_awards (top 3 de chaque ligue terminée, par user_id), voir plus bas
// Une route ne compte que si elle a au moins 10 cartes et 20 minutes (pas de record sur 2 cartes chanceuses).
// Classement sans les gros drops (objets à BIG_CUT FE ou plus l'unité) : un jackpot ne doit pas faire le classement.
// Une seule ligue à la fois (?league=…, ou l'ancien mode=hc ; sinon la ligue par défaut). Comptes bannis écartés.
module.exports = function ({ db, route, HttpError, L }) {
  const SEASON_MS = 120 * 86400000;
  const WEEK_MS = 7 * 86400000;
  const round = (v) => (v == null ? null : Math.round(v));
  const BIG_CUT = 100;
  // FE/h de la route sans ses gros drops : le FE/h baisse dans la même proportion que le profit (comme les Stratégies).
  function clean(r) {
    let removed = 0;
    try { for (const i of JSON.parse(r.json).loot || []) if (i.qty > 0 && i.unit >= BIG_CUT) removed += i.value || i.qty * i.unit; } catch { /* fiche illisible : rien retiré */ }
    const k = r.profit > 0 ? Math.max(0, r.profit - removed) / r.profit : 1;
    return { ...r, json: undefined, per_hour_raw: r.per_hour_real, per_hour_real: r.per_hour_real * k, big_removed: removed };
  }
  const startOfWeek = () => { const d = new Date(); const day = (d.getUTCDay() + 6) % 7; d.setUTCHours(0, 0, 0, 0); return d.getTime() - day * 86400000; };

  // ---------- Badges de fin de saison ----------
  // Quand une saison est finie (la ligue par défaut est passée à une saison plus récente), les 3 premiers de chaque
  // ligue (normale et HC) gardent un badge « Top FE » : ils savent farmer, leurs guides de la saison suivante le
  // montrent. Le classement final est le même que celui de la page (FE/h sans les gros drops, une route par joueur),
  // sur toutes les routes de la ligue. Attribué une seule fois par ligue, gardé en base.
  db.exec(`CREATE TABLE IF NOT EXISTS season_awards (
    league     TEXT NOT NULL,
    rank       INTEGER NOT NULL,
    user_id    TEXT NOT NULL,
    per_hour   REAL,
    report_id  TEXT,
    awarded_at INTEGER NOT NULL,
    PRIMARY KEY (league, rank)
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS season_awards_user ON season_awards (user_id)');
  function finalTop(lg, n = 3) {
    const rows = db.prepare(`SELECT r.id, r.user_id, r.per_hour_real, r.profit, r.json FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.league = ?`).all(lg).map(clean).sort((a, b) => b.per_hour_real - a.per_hour_real);
    const seen = new Set();
    return rows.filter((r) => (seen.has(r.user_id) ? false : seen.add(r.user_id))).slice(0, n);
  }
  function awardEnded() {
    const cur = L.get(L.DEFAULT).season;
    for (const l of L.list) {
      if (l.season >= cur) continue;
      if (db.prepare('SELECT 1 FROM season_awards WHERE league = ? LIMIT 1').get(l.id)) continue;
      const now = Date.now();
      finalTop(l.id).forEach((r, i) => db.prepare('INSERT OR IGNORE INTO season_awards (league, rank, user_id, per_hour, report_id, awarded_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(l.id, i + 1, r.user_id, r.per_hour_real, r.id, now));
    }
  }
  try { awardEnded(); } catch (e) { console.error('season awards', e.message); }
  setInterval(() => { try { awardEnded(); } catch (e) { console.error('season awards', e.message); } }, 3600000).unref();
  // Badges de joueurs : { userId: [{ league, name, season, hc, rank }] }.
  function awardsFor(ids) {
    const out = {};
    if (!ids.length) return out;
    for (const a of db.prepare(`SELECT league, rank, user_id FROM season_awards WHERE user_id IN (${ids.map(() => '?').join(',')}) ORDER BY league DESC, rank`).all(...ids)) {
      const l = L.get(a.league);
      (out[a.user_id] = out[a.user_id] || []).push({ league: a.league, name: l.name, season: l.season, hc: !!l.hc, rank: a.rank });
    }
    return out;
  }
  // Pas de recherche par pseudo : les pseudos ne sont pas uniques et se changent. Un badge suit le joueur (son
  // identifiant), pas son nom ; les autres pages (guides…) lisent season_awards par user_id côté serveur.

  // Top 3 en direct de la saison en cours (même classement que la page : FE/h sans les gros drops, une route par
  // joueur, ligue entière). Les autres pages (Stratégies, détail d'une route) mettent un badge sur ces joueurs.
  const liveCache = new Map(); // ligue -> { at, body }
  route('GET', /^\/api\/league\/live$/, (req, url) => {
    const lg = L.fromQuery(url.searchParams);
    const hit = liveCache.get(lg);
    if (hit && Date.now() - hit.at < 5 * 60000) return hit.body;
    const rows = db.prepare(`SELECT r.id, r.user_id, r.per_hour_real, r.profit, r.json FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.league = ? AND r.started_at > ?`).all(lg, Date.now() - SEASON_MS)
      .map(clean).sort((a, b) => b.per_hour_real - a.per_hour_real);
    const seen = new Set();
    const top = rows.filter((r) => (seen.has(r.user_id) ? false : seen.add(r.user_id))).slice(0, 3)
      .map((r, i) => ({ userId: r.user_id, rank: i + 1, perHour: round(r.per_hour_real) }));
    const body = { league: lg, name: L.get(lg).name, season: L.get(lg).season, hc: !!L.get(lg).hc, top };
    liveCache.set(lg, { at: Date.now(), body });
    return body;
  });

  function filters(q) {
    const where = ['u.banned = 0', 'r.runs >= 10', 'r.real_ms >= 1200000'];
    const args = [];
    where.push('r.league = ?'); args.push(L.fromQuery(q));
    if (q.get('region')) { where.push('r.region = ?'); args.push(q.get('region')); }
    if (q.get('tier')) { where.push('r.timemark = ?'); args.push(+q.get('tier')); }
    if (q.get('depth')) { where.push('r.depth = ?'); args.push(q.get('depth')); }
    if (q.get('tag')) { where.push('r.strategy_tag = ?'); args.push(q.get('tag')); }
    const since = q.get('period') === 'week' ? startOfWeek() : Date.now() - SEASON_MS;
    where.push('r.started_at > ?'); args.push(since);
    return { where, args };
  }

  route('GET', /^\/api\/league$/, (req, url) => {
    const q = url.searchParams;
    const { where, args } = filters(q);
    const rows = db.prepare(`SELECT r.id, r.user_id, u.name, r.hero_name, r.main_map, r.region, r.timemark, r.depth, r.strategy_tag, r.per_hour_real, r.profit, r.json, r.runs, r.real_ms, r.started_at, r.likes
      FROM reports r JOIN users u ON u.id = r.user_id WHERE ${where.join(' AND ')} ORDER BY r.per_hour_real DESC LIMIT 2000`).all(...args)
      .map(clean).sort((a, b) => b.per_hour_real - a.per_hour_real);
    // Une seule route par joueur (sa meilleure) : le classement montre des joueurs, pas des répétitions.
    const seen = new Set();
    const top = [];
    const aw = awardsFor([...new Set(rows.slice(0, 300).map((r) => r.user_id))]);
    for (const r of rows) {
      if (seen.has(r.user_id)) continue;
      seen.add(r.user_id);
      top.push({ rank: top.length + 1, id: r.id, name: r.name, hero: r.hero_name, map: r.main_map, region: r.region, timemark: r.timemark, depth: r.depth, tag: r.strategy_tag,
        perHour: round(r.per_hour_real), rawPerHour: round(r.per_hour_raw), bigRemoved: round(r.big_removed), awards: aw[r.user_id] || [], runs: r.runs, hours: Math.round(r.real_ms / 360000) / 10, at: r.started_at, likes: r.likes });
      if (top.length >= 50) break;
    }
    return { top, league: L.fromQuery(q), period: q.get('period') === 'week' ? 'week' : 'season', bigCut: BIG_CUT };
  });

  // Défi de la semaine : la stratégie (région + Timemark + profondeur) la plus publiée depuis lundi, et son meneur.
  route('GET', /^\/api\/league\/challenge$/, (req, url) => {
    const lg = L.fromQuery(url.searchParams);
    const since = startOfWeek();
    const g = db.prepare(`SELECT r.region, r.timemark, r.depth, COUNT(*) n FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.started_at > ? AND r.league = ? AND r.region IS NOT NULL
      GROUP BY r.region, r.timemark, r.depth ORDER BY n DESC LIMIT 1`).get(since, lg);
    if (!g) return { challenge: null, league: lg, weekStart: since };
    const leaders = db.prepare(`SELECT u.name, r.user_id, r.id, r.hero_name, r.per_hour_real, r.profit, r.json, r.runs FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.started_at > ? AND r.league = ? AND r.region = ? AND r.timemark IS ? AND r.depth IS ?
      ORDER BY r.per_hour_real DESC LIMIT 300`).all(since, lg, g.region, g.timemark, g.depth).map(clean).sort((a, b) => b.per_hour_real - a.per_hour_real);
    const seen = new Set();
    const pod = leaders.filter((x) => (seen.has(x.name) ? false : seen.add(x.name))).slice(0, 3);
    const aw = awardsFor(pod.map((x) => x.user_id));
    const podium = pod.map((x) => ({ name: x.name, id: x.id, hero: x.hero_name, perHour: round(x.per_hour_real), runs: x.runs, awards: aw[x.user_id] || [] }));
    return { challenge: { region: g.region, timemark: g.timemark, depth: g.depth, routes: g.n }, league: lg, podium, weekStart: since, weekEnd: since + WEEK_MS };
  });

  route('GET', /^\/api\/profile\/([^/]{2,40})$/, (req, url, m) => {
    let name;
    try { name = decodeURIComponent(m[1]); } catch { throw new HttpError(400, 'bad name'); }
    // Pseudos pas uniques : à nom égal, celui qui a partagé le plus de routes (pas un nouveau venu qui copie le nom).
    const u = db.prepare('SELECT id, name, created_at FROM users WHERE name = ? COLLATE NOCASE AND banned = 0 ORDER BY EXISTS (SELECT 1 FROM season_awards WHERE user_id = users.id) DESC, (SELECT COUNT(*) FROM reports WHERE user_id = users.id) DESC, created_at LIMIT 1').get(name);
    if (!u) throw new HttpError(404, 'player not found');
    const lg = L.fromQuery(url.searchParams);
    const routes = db.prepare(`SELECT id, title, main_map, hero_name, per_hour_real, runs, real_ms, started_at, likes FROM reports WHERE user_id = ? AND league = ?
      ORDER BY started_at DESC LIMIT 50`).all(u.id, lg).map((r) => ({ id: r.id, title: r.title, map: r.main_map, hero: r.hero_name, perHour: round(r.per_hour_real), runs: r.runs, hours: Math.round(r.real_ms / 360000) / 10, at: r.started_at, likes: r.likes }));
    const builds = db.prepare('SELECT id, title, hero_key, likes, updated_at FROM builds WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30').all(u.id)
      .map((b) => ({ id: b.id, title: b.title, heroKey: b.hero_key, likes: b.likes, at: b.updated_at }));
    const best = routes.filter((r) => r.runs >= 10).sort((a, b) => b.perHour - a.perHour)[0] || null;
    return {
      name: u.name, since: u.created_at, league: lg, routes, builds, awards: awardsFor([u.id])[u.id] || [],
      totals: { routes: routes.length, builds: builds.length, hours: Math.round(routes.reduce((a, r) => a + r.hours, 0) * 10) / 10, likes: routes.reduce((a, r) => a + r.likes, 0) + builds.reduce((a, b) => a + b.likes, 0) },
      best,
    };
  });
};
