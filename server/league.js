// Ligue saisonnière et profils publics, à partir des routes publiées par les joueurs (table reports).
//  - /api/league                classement du FE/h par stratégie (saison ou semaine), une route par joueur
//  - /api/league/challenge      défi de la semaine : la stratégie la plus jouée, et son meneur
//  - /api/profile/<pseudo>      profil public : routes publiées, builds partagés, records
// Une route ne compte que si elle a au moins 10 cartes et 20 minutes (pas de record sur 2 cartes chanceuses).
// Les comptes bannis et les sessions Hardcore (mode à part) sont écartés, sauf mode=hc.
module.exports = function ({ db, route, HttpError }) {
  const SEASON_MS = 120 * 86400000;
  const WEEK_MS = 7 * 86400000;
  const round = (v) => (v == null ? null : Math.round(v));
  const startOfWeek = () => { const d = new Date(); const day = (d.getUTCDay() + 6) % 7; d.setUTCHours(0, 0, 0, 0); return d.getTime() - day * 86400000; };

  function filters(q) {
    const where = ['u.banned = 0', 'r.runs >= 10', 'r.real_ms >= 1200000'];
    const args = [];
    const hc = q.get('mode') === 'hc';
    where.push(hc ? "json_extract(r.json, '$.hardcore') = 1" : "COALESCE(json_extract(r.json, '$.hardcore'), 0) = 0");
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
    const rows = db.prepare(`SELECT r.id, r.user_id, u.name, r.hero_name, r.main_map, r.region, r.timemark, r.depth, r.strategy_tag, r.per_hour_real, r.runs, r.real_ms, r.started_at, r.likes
      FROM reports r JOIN users u ON u.id = r.user_id WHERE ${where.join(' AND ')} ORDER BY r.per_hour_real DESC LIMIT 500`).all(...args);
    // Une seule route par joueur (sa meilleure) : le classement montre des joueurs, pas des répétitions.
    const seen = new Set();
    const top = [];
    for (const r of rows) {
      if (seen.has(r.user_id)) continue;
      seen.add(r.user_id);
      top.push({ rank: top.length + 1, id: r.id, name: r.name, hero: r.hero_name, map: r.main_map, region: r.region, timemark: r.timemark, depth: r.depth, tag: r.strategy_tag,
        perHour: round(r.per_hour_real), runs: r.runs, hours: Math.round(r.real_ms / 360000) / 10, at: r.started_at, likes: r.likes });
      if (top.length >= 50) break;
    }
    return { top, period: q.get('period') === 'week' ? 'week' : 'season' };
  });

  // Défi de la semaine : la stratégie (région + Timemark + profondeur) la plus publiée depuis lundi, et son meneur.
  route('GET', /^\/api\/league\/challenge$/, (req, url) => {
    const hc = url.searchParams.get('mode') === 'hc';
    const since = startOfWeek();
    const mode = hc ? "json_extract(r.json, '$.hardcore') = 1" : "COALESCE(json_extract(r.json, '$.hardcore'), 0) = 0";
    const g = db.prepare(`SELECT r.region, r.timemark, r.depth, COUNT(*) n FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.started_at > ? AND ${mode} AND r.region IS NOT NULL
      GROUP BY r.region, r.timemark, r.depth ORDER BY n DESC LIMIT 1`).get(since);
    if (!g) return { challenge: null, weekStart: since };
    const leaders = db.prepare(`SELECT u.name, r.id, r.hero_name, r.per_hour_real, r.runs FROM reports r JOIN users u ON u.id = r.user_id
      WHERE u.banned = 0 AND r.runs >= 10 AND r.real_ms >= 1200000 AND r.started_at > ? AND ${mode} AND r.region = ? AND r.timemark IS ? AND r.depth IS ?
      ORDER BY r.per_hour_real DESC LIMIT 30`).all(since, g.region, g.timemark, g.depth);
    const seen = new Set();
    const podium = leaders.filter((x) => (seen.has(x.name) ? false : seen.add(x.name))).slice(0, 3).map((x) => ({ name: x.name, id: x.id, hero: x.hero_name, perHour: round(x.per_hour_real), runs: x.runs }));
    return { challenge: { region: g.region, timemark: g.timemark, depth: g.depth, routes: g.n }, podium, weekStart: since, weekEnd: since + WEEK_MS };
  });

  route('GET', /^\/api\/profile\/([^/]{2,40})$/, (req, url, m) => {
    let name;
    try { name = decodeURIComponent(m[1]); } catch { throw new HttpError(400, 'bad name'); }
    const u = db.prepare('SELECT id, name, created_at FROM users WHERE name = ? COLLATE NOCASE AND banned = 0').get(name);
    if (!u) throw new HttpError(404, 'player not found');
    const routes = db.prepare(`SELECT id, title, main_map, hero_name, per_hour_real, runs, real_ms, started_at, likes FROM reports WHERE user_id = ?
      ORDER BY started_at DESC LIMIT 50`).all(u.id).map((r) => ({ id: r.id, title: r.title, map: r.main_map, hero: r.hero_name, perHour: round(r.per_hour_real), runs: r.runs, hours: Math.round(r.real_ms / 360000) / 10, at: r.started_at, likes: r.likes }));
    const builds = db.prepare('SELECT id, title, hero_key, likes, updated_at FROM builds WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30').all(u.id)
      .map((b) => ({ id: b.id, title: b.title, heroKey: b.hero_key, likes: b.likes, at: b.updated_at }));
    const best = routes.filter((r) => r.runs >= 10).sort((a, b) => b.perHour - a.perHour)[0] || null;
    return {
      name: u.name, since: u.created_at, routes, builds,
      totals: { routes: routes.length, builds: builds.length, hours: Math.round(routes.reduce((a, r) => a + r.hours, 0) * 10) / 10, likes: routes.reduce((a, r) => a + r.likes, 0) + builds.reduce((a, b) => a + b.likes, 0) },
      best,
    };
  });
};
