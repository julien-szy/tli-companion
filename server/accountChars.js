// Personnages du jeu envoyés par l'app (privés, par compte) : l'extrait du log de leurs dernières connexions
// (voir src/charcapture.js côté app). Le TOB du site s'en sert pour « Importer depuis l'app » : il recrée le build
// avec le même lecteur que pour UE_game.log, sans que le joueur ait à choisir le fichier.
//   PUT    /api/me/chars          { name, seasonId, at, excerpt }   (l'app, à chaque connexion / changement)
//   GET    /api/me/chars          liste (sans l'extrait)
//   GET    /api/me/chars/<name>   l'extrait d'un personnage
//   DELETE /api/me/chars/<name>
const MAX_CHARS = 12;
const MAX_EXCERPT = 900 * 1024;
const START = 'RecvMessage STT----GetPlayerData';

module.exports = function ({ db, route, readJson, rateLimit, HttpError, auth }) {
  db.exec(`CREATE TABLE IF NOT EXISTS account_chars (
    user_id     TEXT NOT NULL,
    name        TEXT NOT NULL,
    season_id   INTEGER,
    at          INTEGER,
    excerpt     TEXT NOT NULL,
    updated_at  INTEGER NOT NULL,
    PRIMARY KEY (user_id, name)
  )`);

  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
  const view = (r) => ({ name: r.name, seasonId: r.season_id, at: r.at, updatedAt: r.updated_at });

  route('GET', /^\/api\/me\/chars$/, (req) => {
    const u = auth(req);
    return { chars: db.prepare('SELECT name, season_id, at, updated_at FROM account_chars WHERE user_id = ? ORDER BY at DESC').all(u.id).map(view) };
  });

  route('GET', /^\/api\/me\/chars\/(.+)$/, (req, url, m) => {
    const u = auth(req);
    let name;
    try { name = decodeURIComponent(m[1]); } catch { throw new HttpError(400, 'bad name'); }
    const r = db.prepare('SELECT * FROM account_chars WHERE user_id = ? AND name = ?').get(u.id, name);
    if (!r) throw new HttpError(404, 'character not found');
    return { ...view(r), excerpt: r.excerpt };
  });

  route('PUT', /^\/api\/me\/chars$/, async (req) => {
    const u = auth(req);
    rateLimit('acctchar:' + u.id, 120, 3600000);
    const b = await readJson(req, MAX_EXCERPT + 4096);
    const name = cleanName(b.name);
    const excerpt = String(b.excerpt || '');
    if (!name) throw new HttpError(400, 'name required');
    if (!excerpt.includes(START) || excerpt.length > MAX_EXCERPT) throw new HttpError(400, 'invalid excerpt');
    const seasonId = Number.isInteger(b.seasonId) ? b.seasonId : null;
    const at = Number.isFinite(+b.at) ? Math.round(+b.at) : Date.now();
    const exists = db.prepare('SELECT 1 FROM account_chars WHERE user_id = ? AND name = ?').get(u.id, name);
    if (!exists) {
      // Au-delà de MAX_CHARS : le plus ancien personnage laisse sa place.
      const n = db.prepare('SELECT COUNT(*) n FROM account_chars WHERE user_id = ?').get(u.id).n;
      if (n >= MAX_CHARS) db.prepare('DELETE FROM account_chars WHERE user_id = ? AND name = (SELECT name FROM account_chars WHERE user_id = ? ORDER BY at ASC LIMIT 1)').run(u.id, u.id);
    }
    const now = Date.now();
    db.prepare(`INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, name) DO UPDATE SET season_id = excluded.season_id, at = excluded.at, excerpt = excluded.excerpt, updated_at = excluded.updated_at`)
      .run(u.id, name, seasonId, at, excerpt, now);
    return { name, updatedAt: now };
  });

  route('DELETE', /^\/api\/me\/chars\/(.+)$/, (req, url, m) => {
    const u = auth(req);
    let name;
    try { name = decodeURIComponent(m[1]); } catch { throw new HttpError(400, 'bad name'); }
    const r = db.prepare('DELETE FROM account_chars WHERE user_id = ? AND name = ?').run(u.id, name);
    if (!r.changes) throw new HttpError(404, 'character not found');
    return { deleted: true };
  });
};
