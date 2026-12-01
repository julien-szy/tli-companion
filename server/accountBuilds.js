// Builds privés du compte : enregistrés depuis le TOB (planificateur du site, /builds/) ou envoyés par l'app, et
// retrouvés de l'autre côté avec le même compte TLI Companion. Rien n'est public ici (les builds publiés restent
// dans /api/builds, les liens de partage dans tobShare.js).
//
// Un build est toujours gardé au format ouvert « tlicompanion-build » v1 (champ build, des noms lisibles), que les
// deux côtés savent lire. En plus, le format exact de celui qui l'a écrit :
//   origin 'tob' : code = code du TOB (le build complet, au même format que Torchlight of Building) ;
//   origin 'app' : app  = build de l'app (étapes, notes, objets par numéro).
// Le dernier qui écrit gagne : enregistrer depuis le TOB efface la version app, et l'inverse.
const MAX_BUILDS = 50;
const MAX_CODE = 60000;
const MAX_OPEN = 300 * 1024;
const MAX_APP = 200 * 1024;
const ID_RE = /^[0-9a-f-]{36}$/;
// Versions d'un build du TOB (début, milieu, fin…) : chacune son code ; code/build restent la version affichée.
const MAX_VERSIONS = 8;
const CODE_RE = /^[A-Za-z0-9_-]+$/;

module.exports = function ({ db, route, readJson, rateLimit, HttpError, auth, cleanOpen, sanitizeBuild }) {
  db.exec(`CREATE TABLE IF NOT EXISTS account_builds (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    name        TEXT NOT NULL,
    hero        TEXT,
    origin      TEXT NOT NULL,
    code        TEXT,
    build       TEXT NOT NULL,
    app         TEXT,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS account_builds_user ON account_builds (user_id, updated_at)');
  if (!db.prepare('PRAGMA table_info(account_builds)').all().some((c) => c.name === 'versions')) db.exec('ALTER TABLE account_builds ADD COLUMN versions TEXT');

  // [{ id, name, code }] et l'index de la version affichée ; null si une seule version.
  function cleanVersions(v, active) {
    if (v === undefined || v === null) return null;
    if (!Array.isArray(v) || v.length < 2 || v.length > MAX_VERSIONS) throw new HttpError(400, `versions: 2 to ${MAX_VERSIONS}`);
    const list = v.map((x, i) => {
      const code = String((x && x.code) || '');
      if (!code || code.length > MAX_CODE || !CODE_RE.test(code)) throw new HttpError(400, 'invalid version code');
      const id = String((x && x.id) || i).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || String(i);
      return { id, name: cleanName(x && x.name).slice(0, 40), code };
    });
    const a = Number.isInteger(active) && active >= 0 && active < list.length ? active : 0;
    return { list, active: a };
  }

  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Build';

  function checkBody(b) {
    const origin = b.origin === 'app' ? 'app' : b.origin === 'tob' ? 'tob' : null;
    if (!origin) throw new HttpError(400, 'origin must be tob or app');
    const build = cleanOpen(b.build);
    if (!build || build.format !== 'tlicompanion-build' || build.version !== 1) throw new HttpError(400, 'invalid build');
    const name = cleanName(b.name || build.name);
    build.name = name;
    const json = JSON.stringify(build);
    if (json.length > MAX_OPEN) throw new HttpError(413, 'build too large');
    let code = null;
    let app = null;
    if (origin === 'tob') {
      code = String(b.code || '');
      if (!code || code.length > MAX_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) throw new HttpError(400, 'invalid build code');
    } else {
      let a;
      try { a = sanitizeBuild(b.app); } catch (e) { throw new HttpError(400, e.message || 'invalid app build'); }
      app = JSON.stringify({ ...a, title: name });
      if (app.length > MAX_APP) throw new HttpError(413, 'build too large');
    }
    const hero = build.hero && typeof build.hero.name === 'string' ? build.hero.name.slice(0, 80) : null;
    const versions = origin === 'tob' ? cleanVersions(b.versions, b.active) : null;
    const vjson = versions ? JSON.stringify(versions) : null;
    if (vjson && vjson.length > MAX_CODE * 4) throw new HttpError(413, 'build too large');
    return { origin, name, hero, code, app, json, versions: vjson };
  }

  const row = (id, userId) => db.prepare('SELECT * FROM account_builds WHERE id = ? AND user_id = ?').get(id, userId);
  const view = (r) => ({
    id: r.id, name: r.name, hero: r.hero, origin: r.origin, createdAt: r.created_at, updatedAt: r.updated_at,
    code: r.code || null, build: JSON.parse(r.build), app: r.app ? JSON.parse(r.app) : null,
    versions: r.versions ? JSON.parse(r.versions) : null,
  });

  // Liste (sans le contenu) : nom, héros, d'où il vient, dernière modification.
  route('GET', /^\/api\/me\/builds$/, (req) => {
    const u = auth(req);
    const builds = db.prepare('SELECT id, name, hero, origin, created_at, updated_at FROM account_builds WHERE user_id = ? ORDER BY updated_at DESC')
      .all(u.id).map((r) => ({ id: r.id, name: r.name, hero: r.hero, origin: r.origin, createdAt: r.created_at, updatedAt: r.updated_at }));
    return { builds, max: MAX_BUILDS };
  });

  route('GET', /^\/api\/me\/builds\/([0-9a-f-]{36})$/, (req, url, m) => {
    const u = auth(req);
    const r = row(m[1], u.id);
    if (!r) throw new HttpError(404, 'build not found');
    return view(r);
  });

  // Créer ou remplacer (l'identifiant vient du TOB ou de l'app, un UUID).
  route('PUT', /^\/api\/me\/builds\/([0-9a-f-]{36})$/, async (req, url, m) => {
    const u = auth(req);
    rateLimit('acctbuild:' + u.id, 240, 3600000);
    const b = await readJson(req, MAX_OPEN + MAX_CODE * 5 + MAX_APP + 8192);
    const v = checkBody(b);
    const id = m[1];
    if (!ID_RE.test(id)) throw new HttpError(400, 'invalid id');
    const owner = db.prepare('SELECT user_id FROM account_builds WHERE id = ?').get(id);
    if (owner && owner.user_id !== u.id) throw new HttpError(403, 'this build belongs to someone else');
    if (!owner) {
      const n = db.prepare('SELECT COUNT(*) AS n FROM account_builds WHERE user_id = ?').get(u.id).n;
      if (n >= MAX_BUILDS) throw new HttpError(409, `limit reached: ${MAX_BUILDS} builds per account`);
    }
    const now = Date.now();
    db.prepare(`INSERT INTO account_builds (id, user_id, name, hero, origin, code, build, app, versions, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, hero = excluded.hero, origin = excluded.origin, code = excluded.code,
        build = excluded.build, app = excluded.app, versions = excluded.versions, updated_at = excluded.updated_at`)
      .run(id, u.id, v.name, v.hero, v.origin, v.code, v.json, v.app, v.versions, now, now);
    return { id, name: v.name, origin: v.origin, updatedAt: now };
  });

  route('DELETE', /^\/api\/me\/builds\/([0-9a-f-]{36})$/, (req, url, m) => {
    const u = auth(req);
    const r = db.prepare('DELETE FROM account_builds WHERE id = ? AND user_id = ?').run(m[1], u.id);
    if (!r.changes) throw new HttpError(404, 'build not found');
    return { deleted: true };
  });

  return { MAX_BUILDS, view, row: (id) => db.prepare('SELECT * FROM account_builds WHERE id = ?').get(id) };
};
