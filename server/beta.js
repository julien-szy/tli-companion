// Programme bêta (ouvert) : tout compte connecté peut rejoindre (« Rejoindre et aider »), à une condition : accepter que
// son app envoie de quoi comparer le TOB au jeu. Testeur = inscrit + accord ; retirer l'accord = quitter la bêta (TOB et
// guides fermés, données bêta effacées). Les inscrits sans accord (ancienne bêta ouverte) n'ont plus accès tant qu'ils
// n'ont pas accepté. Jamais le log brut : seulement des valeurs
// extraites par l'app (src/betacapture.js) :
//   - sheet : fiche de stats du jeu (onglet Attributs, lignes RoleAttrMgr) { values: { "Total Life": [v] | [min, max] } }
//   - dummy : séance au mannequin (début, fin, défense relevée par le jeu, messages du mannequin)
//   - run   : fin d'un protocole de test (DPS du compteur Recount saisi par le joueur, réglages, remarque)
// Le personnage complet (build à chaque connexion) passe par /api/me/chars (accountChars.js) pour un compte, et par
// PUT /api/beta/anon/chars pour un contributeur anonyme (table beta_anon_chars, rattachée au compte au claim). Retours (bug, écart TOB / jeu, idée) liés
// à une capture. Les admins (tob-access.json, voir accounts.js) voient les testeurs, lisent tout et exportent en JSON.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_CAPTURES = 600;          // par compte : au-delà, les plus anciennes partent
const MAX_DATA = 64 * 1024;        // JSON d'une capture
const MAX_FEEDBACK = 300;          // par compte
const KINDS = new Set(['sheet', 'dummy', 'run']);
const FB_KINDS = new Set(['bug', 'gap', 'idea']);
const MAX_CHARS = 12;                // personnages par contributeur anonyme (comme un compte, accountChars.js)
const MAX_CHAR_EXCERPT = 900 * 1024;
const CHAR_START = 'RecvMessage STT----GetPlayerData';
const FB_STATUS = new Set(['new', 'seen', 'fixed', 'wontfix']);

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, n);
const id40 = (v) => (/^[\w.-]{1,40}$/.test(String(v || '')) ? String(v) : null);

// Données d'une capture, réduites à ce qui est attendu pour son type (tout le reste est jeté).
function cleanData(kind, d) {
  d = d && typeof d === 'object' ? d : {};
  if (kind === 'sheet') {
    const values = {};
    for (const [k, v] of Object.entries(d.values && typeof d.values === 'object' ? d.values : {}).slice(0, 500)) {
      const name = str(k, 80);
      const arr = (Array.isArray(v) ? v : [v]).slice(0, 2).map(num);
      if (name && arr.length && arr.every((x) => x !== null)) values[name] = arr;
    }
    if (Object.keys(values).length < 5) return null;
    return { values, inDummy: !!d.inDummy };
  }
  if (kind === 'dummy') {
    const start = num(d.start); const end = num(d.end);
    if (start === null || end === null || end < start || end - start > 6 * 3600000) return null;
    const notices = (Array.isArray(d.notices) ? d.notices : []).slice(0, 50)
      .map((n) => ({ n: Number.isInteger(n && n.n) && n.n >= 0 && n.n < 100 ? n.n : null, t: num(n && n.t) })).filter((n) => n.n !== null && n.t !== null);
    return { start, end, durationS: Math.round((end - start) / 100) / 10, defense: num(d.defense), defenseMin: num(d.defenseMin),
      defenseMax: num(d.defenseMax), samples: Number.isInteger(d.samples) ? Math.min(d.samples, 1e6) : 0, notices };
  }
  if (kind === 'run') {
    const settings = {};
    for (const [k, v] of Object.entries(d.settings && typeof d.settings === 'object' ? d.settings : {}).slice(0, 20)) {
      const key = id40(k);
      if (key) settings[key] = typeof v === 'number' ? num(v) : typeof v === 'boolean' ? v : str(v, 80);
    }
    return { recountDps: num(d.recountDps) !== null && d.recountDps >= 0 ? d.recountDps : null, durationS: num(d.durationS),
      settings, note: str(d.note, 1000), captures: (Array.isArray(d.captures) ? d.captures : []).filter(Number.isInteger).slice(0, 50) };
  }
  return null;
}

module.exports = function setupBeta({ db, route, readJson, rateLimit, HttpError, Accounts, clientIp, DATA_DIR, appOnly = () => {} }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS beta_invites (
      code_hash   TEXT PRIMARY KEY,
      created_at  INTEGER NOT NULL,
      created_by  TEXT,
      expires_at  INTEGER NOT NULL,
      note        TEXT,
      used_by     TEXT,
      used_at     INTEGER
    );
    CREATE TABLE IF NOT EXISTS beta_captures (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,
      char_name   TEXT,
      at          INTEGER NOT NULL,
      protocol_id TEXT,
      run_id      TEXT,
      app_version TEXT,
      hash        TEXT NOT NULL,
      data        TEXT NOT NULL,
      created_at  INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS beta_captures_hash ON beta_captures(user_id, hash);
    CREATE INDEX IF NOT EXISTS beta_captures_created ON beta_captures(created_at);
    CREATE TABLE IF NOT EXISTS beta_feedback (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,
      message     TEXT NOT NULL,
      capture_id  INTEGER,
      char_name   TEXT,
      build_id    TEXT,
      app_version TEXT,
      status      TEXT NOT NULL DEFAULT 'new',
      reply       TEXT,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS beta_feedback_created ON beta_feedback(created_at);
    -- Contributeurs anonymes (« Aider le TOB » dans l'app, sans compte) : seulement l'empreinte d'un identifiant
    -- aléatoire créé par l'app (jamais lié au matériel ni au nom). Leurs mesures, à part, ont la même forme.
    CREATE TABLE IF NOT EXISTS beta_anon (
      id_hash     TEXT PRIMARY KEY,
      created_at  INTEGER NOT NULL,
      consent_at  INTEGER NOT NULL,
      last_at     INTEGER NOT NULL,
      app_version TEXT
    );
    CREATE TABLE IF NOT EXISTS beta_anon_captures (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      anon_hash   TEXT NOT NULL REFERENCES beta_anon(id_hash) ON DELETE CASCADE,
      kind        TEXT NOT NULL,
      char_name   TEXT,
      at          INTEGER NOT NULL,
      protocol_id TEXT,
      run_id      TEXT,
      app_version TEXT,
      hash        TEXT NOT NULL,
      data        TEXT NOT NULL,
      created_at  INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS beta_anon_captures_hash ON beta_anon_captures(anon_hash, hash);
    -- Personnages des contributeurs anonymes : même extrait que /api/me/chars (accountChars.js) pour un compte.
    CREATE TABLE IF NOT EXISTS beta_anon_chars (
      anon_hash   TEXT NOT NULL,
      name        TEXT NOT NULL,
      season_id   INTEGER,
      at          INTEGER,
      excerpt     TEXT NOT NULL,
      updated_at  INTEGER NOT NULL,
      PRIMARY KEY (anon_hash, name)
    );
  `);

  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const version = (req) => str(req.headers['x-tli-version'], 20).replace(/[^\w.-]/g, '') || null;
  const protocolsFile = path.join(__dirname, 'beta-protocols.json');
  const protocols = () => { try { return JSON.parse(fs.readFileSync(protocolsFile, 'utf8')); } catch { return { version: 0, protocols: [] }; } };

  function betaUser(req) {
    const u = Accounts.auth(req);
    const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (!r.beta_at || !r.beta_consent_at) throw new HttpError(403, 'beta access required');
    return { ...u, consentAt: r.beta_consent_at };
  }
  function admin(req) {
    const u = Accounts.auth(req);
    if (!Accounts.isAdminId(u.id)) throw new HttpError(403, 'admin only');
    return u;
  }
  // Supprime toutes les données bêta d'un compte (désinscription, retrait par un admin).
  function wipe(userId) {
    if (typeof syncRole === 'function') syncRole(userId, false); // rôle « Bêta » retiré (si la synchro est activée)
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM beta_captures WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM beta_feedback WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM beta_applications WHERE user_id = ?').run(userId);
      db.prepare('UPDATE users SET beta_at = NULL, beta_consent_at = NULL WHERE id = ?').run(userId);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const appLinked = (userId) => !!(db.prepare("SELECT 1 FROM sessions WHERE user_id = ? AND kind = 'app' LIMIT 1").get(userId)
    || db.prepare('SELECT 1 FROM beta_captures WHERE user_id = ? LIMIT 1').get(userId));
  const captureView = (r, withData) => ({ id: r.id, kind: r.kind, char: r.char_name, at: r.at, protocolId: r.protocol_id, runId: r.run_id,
    appVersion: r.app_version, createdAt: r.created_at, ...(withData ? { data: JSON.parse(r.data) } : {}) });
  const fbView = (r) => ({ id: r.id, kind: r.kind, message: r.message, captureId: r.capture_id, char: r.char_name, buildId: r.build_id,
    appVersion: r.app_version, status: r.status, reply: r.reply, createdAt: r.created_at, updatedAt: r.updated_at });

  // ---------- Joueur ----------
  // Rejoindre la bêta : ouvert à tout compte connecté, avec l'accord d'envoi des mesures (obligatoire). Accès immédiat
  // (TOB, guides). Un inscrit sans accord (ancienne bêta ouverte) l'accepte par la même route et retrouve l'accès.
  route('POST', /^\/api\/beta\/join$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('betajoin:' + u.id, 10, 3600000);
    rateLimit('betajoin-ip:' + clientIp(req), 20, 3600000);
    const b = await readJson(req, 4096);
    if (b.consent !== true) throw new HttpError(400, 'consent required: the beta needs the app to send your measurements');
    const now = Date.now();
    const cur = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (cur.beta_at && cur.beta_consent_at) return { beta: true };
    db.prepare('UPDATE users SET beta_at = COALESCE(beta_at, ?), beta_consent_at = ? WHERE id = ?').run(now, now, u.id);
    syncRole(u.id, true);
    announce(u.id, !!cur.beta_at);
    return { beta: true, appLinked: appLinked(u.id) };
  });

  // État du joueur : rôle, accord, ce qu'il a envoyé (sans le détail), ses retours.
  route('GET', /^\/api\/me\/beta$/, (req) => {
    const u = Accounts.auth(req);
    const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (!r.beta_at || !r.beta_consent_at) return { beta: false, pending: !!r.beta_at };
    const counts = Object.fromEntries(db.prepare('SELECT kind, COUNT(*) n FROM beta_captures WHERE user_id = ? GROUP BY kind').all(u.id).map((x) => [x.kind, x.n]));
    return {
      beta: true, since: r.beta_at, consentAt: r.beta_consent_at, appLinked: appLinked(u.id), counts,
      captures: db.prepare('SELECT id, kind, char_name, at, protocol_id, run_id, app_version, created_at FROM beta_captures WHERE user_id = ? ORDER BY at DESC LIMIT 50').all(u.id).map((x) => captureView(x, false)),
      feedback: db.prepare('SELECT * FROM beta_feedback WHERE user_id = ? ORDER BY created_at DESC LIMIT 100').all(u.id).map(fbView),
    };
  });
  // Une capture en détail (pour la montrer au joueur avant / après envoi).
  route('GET', /^\/api\/me\/beta\/captures\/(\d+)$/, (req, url, m) => {
    const u = Accounts.auth(req);
    const r = db.prepare('SELECT * FROM beta_captures WHERE id = ? AND user_id = ?').get(+m[1], u.id);
    if (!r) throw new HttpError(404, 'capture not found');
    return captureView(r, true);
  });
  route('DELETE', /^\/api\/me\/beta\/captures\/(\d+)$/, (req, url, m) => {
    const u = Accounts.auth(req);
    if (!db.prepare('DELETE FROM beta_captures WHERE id = ? AND user_id = ?').run(+m[1], u.id).changes) throw new HttpError(404, 'capture not found');
    return { deleted: true };
  });
  // Quitter la bêta : plus d'accès bêta, captures et retours effacés (c'est aussi retirer son accord).
  route('DELETE', /^\/api\/me\/beta$/, (req) => {
    const u = Accounts.auth(req);
    wipe(u.id);
    return { beta: false, deleted: true };
  });

  route('GET', /^\/api\/beta\/protocols$/, (req) => {
    if (req.headers['x-tli-anon'] && !req.headers.authorization) { appOnly(req); if (!anonRow(anonHash(req))) throw new HttpError(403, 'consent required'); }
    else betaUser(req);
    return protocols();
  });

  // Capture envoyée par l'app (seulement avec l'accord du joueur). Doublons ignorés (même contenu). owner : compte
  // (table beta_captures, colonne user_id) ou contributeur anonyme (beta_anon_captures, anon_hash).
  async function storeCapture(req, table, col, owner) {
    const b = await readJson(req, MAX_DATA + 4096);
    const kind = String(b.kind || '');
    if (!KINDS.has(kind)) throw new HttpError(400, 'invalid kind');
    const data = cleanData(kind, b.data);
    if (!data) throw new HttpError(400, 'invalid data');
    const json = JSON.stringify(data);
    if (json.length > MAX_DATA) throw new HttpError(413, 'capture too large');
    const char = str(b.char, 60) || null;
    const at = num(b.at) !== null ? Math.round(b.at) : Date.now();
    const protocolId = id40(b.protocolId); const runId = id40(b.runId);
    const hash = sha([kind, char, kind === 'sheet' ? '' : at, protocolId, runId, json].join('|'));
    const dup = db.prepare(`SELECT id FROM ${table} WHERE ${col} = ? AND hash = ?`).get(owner, hash);
    if (dup) return { id: dup.id, duplicate: true };
    const r = db.prepare(`INSERT INTO ${table} (${col}, kind, char_name, at, protocol_id, run_id, app_version, hash, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(owner, kind, char, at, protocolId, runId, version(req), hash, json, Date.now());
    const n = db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${col} = ?`).get(owner).n;
    if (n > MAX_CAPTURES) db.prepare(`DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} WHERE ${col} = ? ORDER BY created_at ASC LIMIT ?)`).run(owner, n - MAX_CAPTURES);
    return { id: Number(r.lastInsertRowid) };
  }
  route('POST', /^\/api\/beta\/captures$/, async (req) => {
    const u = betaUser(req);
    rateLimit('betacap:' + u.id, 240, 3600000);
    return storeCapture(req, 'beta_captures', 'user_id', u.id);
  });

  // ---------- Contributeurs anonymes (« Aider le TOB » dans l'app, sans compte) ----------
  // L'app crée un identifiant aléatoire (en-tête X-TLI-Anon, gardé sur le PC) ; le serveur n'en garde que l'empreinte.
  // Seulement depuis l'app (demande signée, comme les autres envois de l'app), avec l'accord donné dans l'app.
  // Sans envoi pendant 12 mois : tout est effacé. Se connecter ensuite rattache les mesures au compte (claim).
  const ANON_KEEP_MS = 365 * 86400000;
  const anonHash = (req) => {
    const t = String(req.headers['x-tli-anon'] || '');
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(t)) throw new HttpError(400, 'anonymous id required');
    return sha('anon:' + t);
  };
  const anonRow = (h) => db.prepare('SELECT * FROM beta_anon WHERE id_hash = ?').get(h);
  const anonWipe = (h) => { db.prepare('DELETE FROM beta_anon_captures WHERE anon_hash = ?').run(h); db.prepare('DELETE FROM beta_anon_chars WHERE anon_hash = ?').run(h); db.prepare('DELETE FROM beta_anon WHERE id_hash = ?').run(h); };
  const anonPurge = () => {
    for (const r of db.prepare('SELECT id_hash FROM beta_anon WHERE last_at < ?').all(Date.now() - ANON_KEEP_MS)) anonWipe(r.id_hash);
  };
  anonPurge();
  setInterval(anonPurge, 86400000).unref();
  const anonState = (h) => {
    const r = anonRow(h);
    if (!r) return { on: false };
    const counts = Object.fromEntries(db.prepare('SELECT kind, COUNT(*) n FROM beta_anon_captures WHERE anon_hash = ? GROUP BY kind').all(h).map((x) => [x.kind, x.n]));
    const chars = db.prepare('SELECT COUNT(*) n FROM beta_anon_chars WHERE anon_hash = ?').get(h).n;
    return { on: true, since: r.created_at, counts, chars };
  };
  route('POST', /^\/api\/beta\/anon\/join$/, async (req) => {
    appOnly(req);
    const h = anonHash(req);
    rateLimit('betaanon-ip:' + clientIp(req), 10, 3600000);
    const b = await readJson(req, 1024);
    if (b.consent !== true) throw new HttpError(400, 'consent required: helping TOB means the app sends your measurements');
    if (!anonRow(h)) {
      const now = Date.now();
      db.prepare('INSERT INTO beta_anon (id_hash, created_at, consent_at, last_at, app_version) VALUES (?, ?, ?, ?, ?)').run(h, now, now, now, version(req));
      announceAnon();
    }
    return anonState(h);
  });
  route('GET', /^\/api\/beta\/anon$/, (req) => { appOnly(req); return anonState(anonHash(req)); });
  route('POST', /^\/api\/beta\/anon\/captures$/, async (req) => {
    appOnly(req);
    const h = anonHash(req);
    if (!anonRow(h)) throw new HttpError(403, 'consent required');
    rateLimit('betaanoncap:' + h, 240, 3600000);
    rateLimit('betaanoncap-ip:' + clientIp(req), 600, 3600000);
    const out = await storeCapture(req, 'beta_anon_captures', 'anon_hash', h);
    db.prepare('UPDATE beta_anon SET last_at = ?, app_version = ? WHERE id_hash = ?').run(Date.now(), version(req), h);
    return out;
  });
  // Personnage du jeu (même extrait que /api/me/chars pour un compte) : le build complet à chaque connexion.
  route('PUT', /^\/api\/beta\/anon\/chars$/, async (req) => {
    appOnly(req);
    const h = anonHash(req);
    if (!anonRow(h)) throw new HttpError(403, 'consent required');
    rateLimit('betaanonchar:' + h, 60, 3600000);
    const b = await readJson(req, MAX_CHAR_EXCERPT + 4096);
    const name = str(b.name, 60);
    const excerpt = String(b.excerpt || '');
    if (!name) throw new HttpError(400, 'name required');
    if (!excerpt.includes(CHAR_START) || excerpt.length > MAX_CHAR_EXCERPT) throw new HttpError(400, 'invalid excerpt');
    const now = Date.now();
    if (!db.prepare('SELECT 1 FROM beta_anon_chars WHERE anon_hash = ? AND name = ?').get(h, name)) {
      const n = db.prepare('SELECT COUNT(*) n FROM beta_anon_chars WHERE anon_hash = ?').get(h).n;
      if (n >= MAX_CHARS) db.prepare('DELETE FROM beta_anon_chars WHERE anon_hash = ? AND name = (SELECT name FROM beta_anon_chars WHERE anon_hash = ? ORDER BY at ASC LIMIT 1)').run(h, h);
    }
    db.prepare(`INSERT INTO beta_anon_chars (anon_hash, name, season_id, at, excerpt, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(anon_hash, name) DO UPDATE SET season_id = excluded.season_id, at = excluded.at, excerpt = excluded.excerpt, updated_at = excluded.updated_at`)
      .run(h, name, Number.isInteger(b.seasonId) ? b.seasonId : null, num(b.at) !== null ? Math.round(b.at) : now, excerpt, now);
    db.prepare('UPDATE beta_anon SET last_at = ?, app_version = ? WHERE id_hash = ?').run(now, version(req), h);
    return { saved: true };
  });
  // « Arrêter et effacer » : tout ce qui est lié à cet identifiant part.
  route('DELETE', /^\/api\/beta\/anon$/, (req) => {
    appOnly(req);
    anonWipe(anonHash(req));
    return { on: false, deleted: true };
  });
  // Connexion ensuite (Google ou Discord) : les mesures anonymes passent sur le compte, qui devient bêta-testeur avec
  // l'accord déjà donné dans l'app (pas redemandé). L'identifiant anonyme est ensuite effacé.
  route('POST', /^\/api\/beta\/anon\/claim$/, (req) => {
    appOnly(req);
    const u = Accounts.auth(req);
    const h = anonHash(req);
    const a = anonRow(h);
    if (!a) return { claimed: false };
    const ids = new Map();
    db.exec('BEGIN');
    try {
      for (const c of db.prepare('SELECT * FROM beta_anon_captures WHERE anon_hash = ? ORDER BY id').all(h)) {
        let data = c.data;
        if (c.kind === 'run') { const d = JSON.parse(data); d.captures = (d.captures || []).map((x) => ids.get(x) || x); data = JSON.stringify(d); }
        const r = db.prepare('INSERT OR IGNORE INTO beta_captures (user_id, kind, char_name, at, protocol_id, run_id, app_version, hash, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(u.id, c.kind, c.char_name, c.at, c.protocol_id, c.run_id, c.app_version, c.hash, data, c.created_at);
        if (r.changes) ids.set(c.id, Number(r.lastInsertRowid));
      }
      // Personnages : passent sur le compte (« Mes persos »), sauf si le compte a déjà une version plus récente.
      for (const c of db.prepare('SELECT * FROM beta_anon_chars WHERE anon_hash = ?').all(h)) {
        db.prepare(`INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, name) DO UPDATE SET season_id = excluded.season_id, at = excluded.at, excerpt = excluded.excerpt, updated_at = excluded.updated_at
          WHERE excluded.updated_at > account_chars.updated_at`).run(u.id, c.name, c.season_id, c.at, c.excerpt, c.updated_at);
      }
      const cur = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
      db.prepare('UPDATE users SET beta_at = COALESCE(beta_at, ?), beta_consent_at = COALESCE(beta_consent_at, ?) WHERE id = ?').run(a.created_at, a.consent_at, u.id);
      anonWipe(h);
      db.exec('COMMIT');
      if (!(cur.beta_at && cur.beta_consent_at)) { syncRole(u.id, true); announce(u.id, !!cur.beta_at); }
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    const n = db.prepare('SELECT COUNT(*) n FROM beta_captures WHERE user_id = ?').get(u.id).n;
    if (n > MAX_CAPTURES) db.prepare('DELETE FROM beta_captures WHERE id IN (SELECT id FROM beta_captures WHERE user_id = ? ORDER BY created_at ASC LIMIT ?)').run(u.id, n - MAX_CAPTURES);
    return { claimed: true, moved: ids.size, beta: true };
  });

  route('POST', /^\/api\/beta\/feedback$/, async (req) => {
    const u = betaUser(req);
    rateLimit('betafb:' + u.id, 30, 3600000);
    const b = await readJson(req, 16 * 1024);
    const kind = String(b.kind || '');
    if (!FB_KINDS.has(kind)) throw new HttpError(400, 'invalid kind');
    const message = str(b.message, 4000);
    if (message.length < 3) throw new HttpError(400, 'message required');
    let captureId = Number.isInteger(b.captureId) ? b.captureId : null;
    if (captureId && !db.prepare('SELECT 1 FROM beta_captures WHERE id = ? AND user_id = ?').get(captureId, u.id)) captureId = null;
    const buildId = /^[\w-]{1,64}$/.test(String(b.buildId || '')) ? String(b.buildId) : null;
    const now = Date.now();
    const r = db.prepare('INSERT INTO beta_feedback (user_id, kind, message, capture_id, char_name, build_id, app_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, kind, message, captureId, str(b.char, 60) || null, buildId, version(req), now, now);
    const n = db.prepare('SELECT COUNT(*) n FROM beta_feedback WHERE user_id = ?').get(u.id).n;
    if (n > MAX_FEEDBACK) db.prepare('DELETE FROM beta_feedback WHERE id IN (SELECT id FROM beta_feedback WHERE user_id = ? ORDER BY created_at ASC LIMIT ?)').run(u.id, n - MAX_FEEDBACK);
    return { id: Number(r.lastInsertRowid) };
  });


  // ---------- Anciennes candidatures ----------
  // La bêta était sur candidature (/beta/apply). Elle est ouverte : les candidatures encore en attente sont acceptées
  // au démarrage, sans accord : l'inscrit doit encore accepter l'envoi des mesures pour avoir l'accès. La table reste pour l'historique et part avec
  // la désinscription ou la suppression du compte ; les refusées sont effacées après 90 jours.
  db.exec(`
    CREATE TABLE IF NOT EXISTS beta_applications (
      user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      discord     TEXT NOT NULL,
      main_class  TEXT,
      playtime    TEXT,
      plan        TEXT,
      lang        TEXT,
      status      TEXT NOT NULL DEFAULT 'pending',
      auto        INTEGER NOT NULL DEFAULT 0,
      created_at  INTEGER NOT NULL,
      decided_at  INTEGER
    );
  `);
  {
    const now = Date.now();
    for (const r of db.prepare("SELECT user_id FROM beta_applications WHERE status = 'pending'").all()) {
      db.prepare("UPDATE beta_applications SET status = 'accepted', decided_at = ?, auto = 1 WHERE user_id = ?").run(now, r.user_id);
      db.prepare('UPDATE users SET beta_at = COALESCE(beta_at, ?) WHERE id = ?').run(now, r.user_id);
    }
  }
  const purge = () => db.prepare("DELETE FROM beta_applications WHERE status = 'refused' AND decided_at < ?").run(Date.now() - 90 * 86400000);
  purge();
  setInterval(purge, 86400000).unref();

  // Webhook Discord (salon privé) : DATA_DIR/auth.local.json { "discordBetaWebhook": "https://discord.com/api/webhooks/…" }
  // ou server/local/beta-webhook.json { "url": "…" }. Jamais dans git. Sans webhook : pas de notification.
  function webhookUrl() {
    for (const [f, k] of [[path.join(DATA_DIR, 'auth.local.json'), 'discordBetaWebhook'], [path.join(__dirname, 'local', 'beta-webhook.json'), 'url']]) {
      try { const v = JSON.parse(fs.readFileSync(f, 'utf8'))[k]; if (typeof v === 'string' && /^https?:\/\//.test(v)) return v; } catch { /* absent */ }
    }
    return null;
  }
  function notify(content) {
    const url = webhookUrl();
    if (!url) return Promise.resolve(false);
    // allowed_mentions vide : un pseudo ne peut pas faire de @everyone ni mentionner quelqu'un.
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ username: 'TLI Companion bêta', content: content.slice(0, 1900), allowed_mentions: { parse: [] } }) })
      .then((r) => r.ok, (e) => { console.error('webhook bêta :', e.message); return false; });
  }
  const md = (s) => String(s || '').replace(/[`*_~|>\\]/g, (c) => '\\' + c).replace(/@/g, '@​');

  // « Nouveau bêta-testeur » : au plus une notification par minute ; les inscriptions arrivées entre-temps sont
  // groupées dans la suivante.
  const NOTIFY_GAP = +process.env.BETA_NOTIFY_GAP_MS || 60000;
  let queue = []; let lastSent = 0; let timer = null;
  let anonNew = 0;
  function flush() {
    timer = null;
    if (!queue.length && !anonNew) return;
    const list = queue; queue = []; lastSent = Date.now();
    const anon = anonNew; anonNew = 0;
    const total = db.prepare('SELECT COUNT(*) n FROM users WHERE beta_at IS NOT NULL AND beta_consent_at IS NOT NULL').get().n;
    const anonTotal = db.prepare('SELECT COUNT(*) n FROM beta_anon').get().n;
    const lines = list.slice(0, 25).map((x) => `• ${md(x.name)}${x.discord ? ` · Discord : ${md(x.discord)}` : ''} · app reliée : ${appLinked(x.id) ? 'oui ✅' : 'non'}${x.back ? ' (a accepté l\'envoi)' : ''}`);
    if (list.length > 25) lines.push(`… et ${list.length - 25} autre(s)`);
    notify([...(list.length ? [list.length > 1 ? `**${list.length} nouveaux bêta-testeurs**` : '**Nouveau bêta-testeur**', ...lines] : []),
      ...(anon ? [anon > 1 ? `**${anon} nouveaux contributeurs anonymes** (app, sans compte)` : '**Nouveau contributeur anonyme** (app, sans compte)'] : []),
      `${total} testeur(s) · ${anonTotal} contributeur(s) anonyme(s) au total`].join('\n'));
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(flush, Math.max(0, lastSent + NOTIFY_GAP - Date.now()));
    timer.unref();
  }
  function announceAnon() { anonNew++; schedule(); }
  function announce(userId, back) {
    const r = db.prepare('SELECT name, discord_name FROM users WHERE id = ?').get(userId) || {};
    queue.push({ id: userId, name: r.name || '?', discord: r.discord_name, back });
    schedule();
  }

  // Rôle « Bêta » sur le serveur Discord pour les testeurs : PRÉPARÉ, INACTIF tant que DATA_DIR/auth.local.json n'a pas
  //   "discordBotToken": "…", "discordBetaRoleId": "…", "discordRoleSync": true
  // (bot invité sur le serveur avec la permission « Gérer les rôles », son rôle placé au-dessus du rôle Bêta).
  function roleCfg() {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'auth.local.json'), 'utf8'));
      return j.discordRoleSync === true && j.discordBotToken && /^\d{5,25}$/.test(String(j.discordBetaRoleId || '')) ? { token: j.discordBotToken, role: String(j.discordBetaRoleId), guild: String(j.discordGuildId || Accounts.discordGuild || '1565490757790466280') } : null;
    } catch { return null; }
  }
  function syncRole(userId, on) {
    const c = roleCfg();
    const d = c && (db.prepare('SELECT discord_id FROM users WHERE id = ?').get(userId) || {}).discord_id;
    if (!d) return Promise.resolve(false);
    const api = process.env.DISCORD_API || 'https://discord.com/api';
    return fetch(`${api}/v10/guilds/${c.guild}/members/${d}/roles/${c.role}`, { method: on ? 'PUT' : 'DELETE', headers: { Authorization: `Bot ${c.token}`, 'X-Audit-Log-Reason': on ? 'TLI Companion beta joined' : 'TLI Companion beta left' }, signal: AbortSignal.timeout(10000) })
      .then((r) => r.ok, (e) => { console.error('rôle Discord :', e.message); return false; });
  }

  // Accord d'envoi : true = rejoindre (comme /api/beta/join) ; false = quitter. Testeur : tout est effacé (comme
  // DELETE /api/me/beta). Inscrit en attente qui refuse : il perd seulement son statut bêta.
  route('POST', /^\/api\/me\/beta\/consent$/, async (req) => {
    const u = Accounts.auth(req);
    const b = await readJson(req, 1024);
    if (typeof b.consent !== 'boolean') throw new HttpError(400, 'consent must be true or false');
    const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (!r.beta_at) throw new HttpError(403, 'beta access required');
    if (b.consent) {
      if (!r.beta_consent_at) { db.prepare('UPDATE users SET beta_consent_at = ? WHERE id = ?').run(Date.now(), u.id); syncRole(u.id, true); announce(u.id, true); }
      return { consent: true, beta: true };
    }
    if (r.beta_consent_at) wipe(u.id);
    else db.prepare('UPDATE users SET beta_at = NULL WHERE id = ?').run(u.id);
    return { consent: false, beta: false };
  });
  const adminExtra = () => ({
    settings: { webhook: !!webhookUrl() },
    anon: {
      count: db.prepare('SELECT COUNT(*) n FROM beta_anon').get().n,
      captures: db.prepare('SELECT COUNT(*) n FROM beta_anon_captures').get().n,
      lastCapture: db.prepare('SELECT MAX(created_at) t FROM beta_anon_captures').get().t || null,
      list: db.prepare(`SELECT a.id_hash, a.created_at, a.app_version, (SELECT COUNT(*) FROM beta_anon_captures c WHERE c.anon_hash = a.id_hash) captures,
          (SELECT MAX(created_at) FROM beta_anon_captures c WHERE c.anon_hash = a.id_hash) last,
          (SELECT COUNT(*) FROM beta_anon_chars k WHERE k.anon_hash = a.id_hash) chars,
          (SELECT MAX(updated_at) FROM beta_anon_chars k WHERE k.anon_hash = a.id_hash) last_char FROM beta_anon a ORDER BY a.last_at DESC LIMIT 100`).all()
        .map((r) => ({ id: r.id_hash.slice(0, 8), since: r.created_at, appVersion: r.app_version, captures: r.captures, lastCapture: r.last, chars: r.chars, lastChar: r.last_char })),
    },
  });

  // ---------- Admin ----------
  route('GET', /^\/api\/admin\/beta$/, (req) => {
    admin(req);
    return {
      ...adminExtra(),
      testers: db.prepare(`SELECT u.id, u.name, u.discord_name, u.beta_at, u.beta_consent_at,
          (SELECT COUNT(*) FROM beta_captures c WHERE c.user_id = u.id) captures,
          (SELECT MAX(created_at) FROM beta_captures c WHERE c.user_id = u.id) last_capture,
          (SELECT COUNT(*) FROM beta_feedback f WHERE f.user_id = u.id) feedback,
          (SELECT COUNT(*) FROM account_chars k WHERE k.user_id = u.id) chars,
          (SELECT MAX(updated_at) FROM account_chars k WHERE k.user_id = u.id) last_char
        FROM users u WHERE u.beta_at IS NOT NULL AND u.beta_consent_at IS NOT NULL ORDER BY u.beta_at DESC`).all()
        .map((r) => ({ id: r.id, name: r.name, since: r.beta_at, consentAt: r.beta_consent_at, appLinked: appLinked(r.id), captures: r.captures, lastCapture: r.last_capture, feedback: r.feedback, discord: r.discord_name, chars: r.chars, lastChar: r.last_char })),
      // Inscrits sans accord d'envoi (avant qu'il soit obligatoire) : pas d'accès tant qu'ils n'ont pas accepté.
      pending: db.prepare('SELECT id, name, discord_id, discord_name, beta_at FROM users WHERE beta_at IS NOT NULL AND beta_consent_at IS NULL ORDER BY beta_at DESC').all()
        .map((r) => ({ id: r.id, name: r.name, since: r.beta_at, discordLinked: !!r.discord_id, discord: r.discord_name, appLinked: appLinked(r.id) })),
      feedback: db.prepare('SELECT f.*, u.name FROM beta_feedback f JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC LIMIT 300').all()
        .map((r) => ({ ...fbView(r), user: r.name, userId: r.user_id })),
      captures: db.prepare('SELECT c.id, c.kind, c.char_name, c.at, c.protocol_id, c.run_id, c.app_version, c.created_at, u.name FROM beta_captures c JOIN users u ON u.id = c.user_id ORDER BY c.created_at DESC LIMIT 200').all()
        .map((r) => ({ ...captureView(r, false), user: r.name })),
    };
  });
  route('GET', /^\/api\/admin\/beta\/captures\/(\d+)$/, (req, url, m) => {
    admin(req);
    const r = db.prepare('SELECT c.*, u.name FROM beta_captures c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(+m[1]);
    if (!r) throw new HttpError(404, 'capture not found');
    return { ...captureView(r, true), user: r.name, userId: r.user_id };
  });
  route('PATCH', /^\/api\/admin\/beta\/feedback\/(\d+)$/, async (req, url, m) => {
    admin(req);
    const b = await readJson(req, 8192);
    const f = db.prepare('SELECT * FROM beta_feedback WHERE id = ?').get(+m[1]);
    if (!f) throw new HttpError(404, 'feedback not found');
    const status = FB_STATUS.has(b.status) ? b.status : f.status;
    const reply = b.reply === undefined ? f.reply : (str(b.reply, 2000) || null);
    db.prepare('UPDATE beta_feedback SET status = ?, reply = ?, updated_at = ? WHERE id = ?').run(status, reply, Date.now(), f.id);
    return fbView(db.prepare('SELECT * FROM beta_feedback WHERE id = ?').get(f.id));
  });
  // Retirer un testeur : accès bêta retiré et ses données bêta effacées.
  route('DELETE', /^\/api\/admin\/beta\/testers\/([0-9a-f-]{36})$/, (req, url, m) => {
    admin(req);
    wipe(m[1]);
    return { removed: true };
  });
  // Export pour l'analyse (scripts/beta-pull.js) : captures avec leurs données, retours et extraits des personnages
  // des testeurs, depuis ?since=<ms>. Les comptes sont désignés par leur id.
  // Clé d'export (lecture seule) pour l'analyse automatique : ne sert qu'à GET /api/admin/beta/export, rien d'autre.
  // Une seule clé active par admin ; en créer une nouvelle remplace l'ancienne. Affichée une seule fois.
  route('POST', /^\/api\/admin\/beta\/export-key$/, (req) => {
    const a = admin(req);
    const key = 'bx_' + crypto.randomBytes(32).toString('base64url');
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND kind = 'beta-export'").run(a.id);
    db.prepare("INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, 'beta-export', ?, ?)").run(sha(key), a.id, Date.now(), Date.now() + 365 * 86400000);
    return { key };
  });
  const exportKeyUser = (req) => {
    const m = /^Bearer (bx_[A-Za-z0-9_-]{20,100})$/.exec(req.headers.authorization || '');
    if (!m) return null;
    const r = db.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ? AND kind = 'beta-export'").get(sha(m[1]));
    if (!r || r.expires_at < Date.now() || !Accounts.isAdminId(r.user_id)) throw new HttpError(401, 'invalid export key');
    return r.user_id;
  };
  route('GET', /^\/api\/admin\/beta\/export$/, (req, url) => {
    if (!exportKeyUser(req)) admin(req);
    const since = Math.max(0, +url.searchParams.get('since') || 0);
    const chars = url.searchParams.get('chars') !== '0';
    return {
      at: Date.now(), since,
      testers: db.prepare('SELECT id, name, beta_at FROM users WHERE beta_at IS NOT NULL AND beta_consent_at IS NOT NULL').all().map((r) => ({ id: r.id, name: r.name, since: r.beta_at })),
      captures: db.prepare('SELECT * FROM beta_captures WHERE created_at > ? ORDER BY created_at ASC LIMIT 5000').all(since)
        .map((r) => ({ ...captureView(r, true), userId: r.user_id }))
        .concat(db.prepare('SELECT * FROM beta_anon_captures WHERE created_at > ? ORDER BY created_at ASC LIMIT 5000').all(since)
          .map((r) => ({ ...captureView(r, true), id: 'a' + r.id, userId: 'anon-' + r.anon_hash.slice(0, 8), anonymous: true }))),
      feedback: db.prepare('SELECT * FROM beta_feedback WHERE updated_at > ? ORDER BY created_at ASC LIMIT 2000').all(since)
        .map((r) => ({ ...fbView(r), userId: r.user_id })),
      chars: chars ? db.prepare(`SELECT c.user_id, c.name, c.season_id, c.at, c.updated_at, c.excerpt FROM account_chars c JOIN users u ON u.id = c.user_id
          WHERE u.beta_at IS NOT NULL AND u.beta_consent_at IS NOT NULL AND c.updated_at > ? ORDER BY c.updated_at ASC LIMIT 200`).all(since)
        .map((r) => ({ userId: r.user_id, name: r.name, seasonId: r.season_id, at: r.at, updatedAt: r.updated_at, excerpt: r.excerpt }))
        .concat(db.prepare('SELECT * FROM beta_anon_chars WHERE updated_at > ? ORDER BY updated_at ASC LIMIT 200').all(since)
          .map((r) => ({ userId: 'anon-' + r.anon_hash.slice(0, 8), anonymous: true, name: r.name, seasonId: r.season_id, at: r.at, updatedAt: r.updated_at, excerpt: r.excerpt }))) : [],
    };
  });

  return { wipe };
};

module.exports.cleanData = cleanData;
