// Programme bêta : des joueurs invités (code à usage unique donné sur Discord) voient le TOB et les guides, et leur
// app envoie, avec leur accord explicite, de quoi comparer le TOB au jeu. Jamais le log brut : seulement des valeurs
// extraites par l'app (src/betacapture.js) :
//   - sheet : fiche de stats du jeu (onglet Attributs, lignes RoleAttrMgr) { values: { "Total Life": [v] | [min, max] } }
//   - dummy : séance au mannequin (début, fin, défense relevée par le jeu, messages du mannequin)
//   - run   : fin d'un protocole de test (DPS du compteur Recount saisi par le joueur, réglages, remarque)
// Le personnage complet passe déjà par /api/me/chars (accountChars.js). Retours (bug, écart TOB / jeu, idée) liés
// à une capture. Les admins (tob-access.json, voir accounts.js) créent les codes, lisent tout et exportent en JSON.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_CAPTURES = 600;          // par compte : au-delà, les plus anciennes partent
const MAX_DATA = 64 * 1024;        // JSON d'une capture
const MAX_FEEDBACK = 300;          // par compte
const KINDS = new Set(['sheet', 'dummy', 'run']);
const FB_KINDS = new Set(['bug', 'gap', 'idea']);
const FB_STATUS = new Set(['new', 'seen', 'fixed', 'wontfix']);
const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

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

module.exports = function setupBeta({ db, route, readJson, rateLimit, HttpError, Accounts, clientIp, DATA_DIR }) {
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
  `);

  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const version = (req) => str(req.headers['x-tli-version'], 20).replace(/[^\w.-]/g, '') || null;
  const protocolsFile = path.join(__dirname, 'beta-protocols.json');
  const protocols = () => { try { return JSON.parse(fs.readFileSync(protocolsFile, 'utf8')); } catch { return { version: 0, protocols: [] }; } };

  function betaUser(req) {
    const u = Accounts.auth(req);
    const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (!r.beta_at) throw new HttpError(403, 'beta access required');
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
  const captureView = (r, withData) => ({ id: r.id, kind: r.kind, char: r.char_name, at: r.at, protocolId: r.protocol_id, runId: r.run_id,
    appVersion: r.app_version, createdAt: r.created_at, ...(withData ? { data: JSON.parse(r.data) } : {}) });
  const fbView = (r) => ({ id: r.id, kind: r.kind, message: r.message, captureId: r.capture_id, char: r.char_name, buildId: r.build_id,
    appVersion: r.app_version, status: r.status, reply: r.reply, createdAt: r.created_at, updatedAt: r.updated_at });

  // ---------- Joueur ----------
  // Entrer dans la bêta : code d'invitation + accord explicite (consent: true), tous deux obligatoires.
  route('POST', /^\/api\/beta\/join$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('betajoin:' + u.id, 10, 3600000);
    rateLimit('betajoin-ip:' + clientIp(req), 20, 3600000);
    const b = await readJson(req, 4096);
    if (b.consent !== true) throw new HttpError(400, 'consent required');
    const cur = db.prepare('SELECT beta_at FROM users WHERE id = ?').get(u.id);
    if (cur && cur.beta_at) {
      db.prepare('UPDATE users SET beta_consent_at = COALESCE(beta_consent_at, ?) WHERE id = ?').run(Date.now(), u.id);
      return { beta: true };
    }
    const code = String(b.code || '').toUpperCase().replace(/\s+/g, '');
    if (!CODE_RE.test(code)) throw new HttpError(400, 'invalid code');
    const now = Date.now();
    const r = db.prepare('UPDATE beta_invites SET used_by = ?, used_at = ? WHERE code_hash = ? AND used_by IS NULL AND expires_at > ?').run(u.id, now, sha('beta:' + code), now);
    if (!r.changes) throw new HttpError(400, 'invalid code');
    db.prepare('UPDATE users SET beta_at = ?, beta_consent_at = ? WHERE id = ?').run(now, now, u.id);
    return { beta: true };
  });

  // État du joueur : rôle, accord, ce qu'il a envoyé (sans le détail), ses retours.
  route('GET', /^\/api\/me\/beta$/, (req) => {
    const u = Accounts.auth(req);
    const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(u.id) || {};
    if (!r.beta_at) return { beta: false, application: appView(db.prepare('SELECT * FROM beta_applications WHERE user_id = ?').get(u.id)) };
    const counts = Object.fromEntries(db.prepare('SELECT kind, COUNT(*) n FROM beta_captures WHERE user_id = ? GROUP BY kind').all(u.id).map((x) => [x.kind, x.n]));
    return {
      beta: true, since: r.beta_at, consentAt: r.beta_consent_at, counts,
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
  // Quitter la bêta : plus d'accès bêta, captures et retours effacés.
  route('DELETE', /^\/api\/me\/beta$/, (req) => {
    const u = Accounts.auth(req);
    wipe(u.id);
    return { beta: false, deleted: true };
  });

  route('GET', /^\/api\/beta\/protocols$/, (req) => { betaUser(req); return protocols(); });

  // Capture envoyée par l'app (seulement si le joueur a donné son accord). Doublons ignorés (même contenu).
  route('POST', /^\/api\/beta\/captures$/, async (req) => {
    const u = betaUser(req);
    if (!u.consentAt) throw new HttpError(403, 'consent required');
    rateLimit('betacap:' + u.id, 240, 3600000);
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
    const dup = db.prepare('SELECT id FROM beta_captures WHERE user_id = ? AND hash = ?').get(u.id, hash);
    if (dup) return { id: dup.id, duplicate: true };
    const r = db.prepare('INSERT INTO beta_captures (user_id, kind, char_name, at, protocol_id, run_id, app_version, hash, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, kind, char, at, protocolId, runId, version(req), hash, json, Date.now());
    const n = db.prepare('SELECT COUNT(*) n FROM beta_captures WHERE user_id = ?').get(u.id).n;
    if (n > MAX_CAPTURES) db.prepare('DELETE FROM beta_captures WHERE id IN (SELECT id FROM beta_captures WHERE user_id = ? ORDER BY created_at ASC LIMIT ?)').run(u.id, n - MAX_CAPTURES);
    return { id: Number(r.lastInsertRowid) };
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


  // ---------- Candidatures (page /beta/apply, lien posté sur Discord) ----------
  // Le joueur connecté postule ; l'admin est prévenu sur un salon Discord privé (webhook) et accepte / refuse sur
  // /admin/beta (ou acceptation automatique tant qu'il reste des places). Accepter donne l'accès bêta au compte,
  // sans accord de collecte : le joueur doit encore le donner (/beta ou l'app) avant que quoi que ce soit parte.
  // Conservation : candidature en attente ou acceptée gardée tant que le compte est dans la bêta ; refusée,
  // effacée après 90 jours ; tout part avec la désinscription ou la suppression du compte.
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
    CREATE TABLE IF NOT EXISTS beta_settings (key TEXT PRIMARY KEY, value TEXT);
  `);
  const REFUSED_KEEP_MS = 90 * 86400000;
  const REAPPLY_MS = 7 * 86400000;
  const purge = () => db.prepare("DELETE FROM beta_applications WHERE status = 'refused' AND decided_at < ?").run(Date.now() - REFUSED_KEEP_MS);
  purge();
  setInterval(purge, 86400000).unref();
  const getSetting = (k, d) => { const r = db.prepare('SELECT value FROM beta_settings WHERE key = ?').get(k); return r ? JSON.parse(r.value) : d; };
  const setSetting = (k, v) => db.prepare('INSERT INTO beta_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, JSON.stringify(v));
  const testerCount = () => db.prepare('SELECT COUNT(*) n FROM users WHERE beta_at IS NOT NULL').get().n;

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
    // allowed_mentions vide : un texte de joueur ne peut pas faire de @everyone ni mentionner quelqu'un.
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ username: 'TLI Companion bêta', content: content.slice(0, 1900), allowed_mentions: { parse: [] } }) })
      .then((r) => r.ok, (e) => { console.error('webhook bêta :', e.message); return false; });
  }
  const md = (s) => String(s || '').replace(/[`*_~|>\\]/g, (c) => '\\' + c).replace(/@/g, '@​');

  // Rôle « Bêta » sur le serveur Discord pour les acceptés : PRÉPARÉ, INACTIF tant que DATA_DIR/auth.local.json n'a pas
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
    return fetch(`${api}/v10/guilds/${c.guild}/members/${d}/roles/${c.role}`, { method: on ? 'PUT' : 'DELETE', headers: { Authorization: `Bot ${c.token}`, 'X-Audit-Log-Reason': on ? 'TLI Companion beta accepted' : 'TLI Companion beta left' }, signal: AbortSignal.timeout(10000) })
      .then((r) => r.ok, (e) => { console.error('rôle Discord :', e.message); return false; });
  }

  function accept(userIds, auto = false) {
    const now = Date.now();
    let n = 0;
    for (const id of userIds) {
      const r = db.prepare("UPDATE beta_applications SET status = 'accepted', decided_at = ?, auto = ? WHERE user_id = ? AND status != 'accepted'").run(now, auto ? 1 : 0, id);
      if (r.changes) { db.prepare('UPDATE users SET beta_at = COALESCE(beta_at, ?) WHERE id = ?').run(now, id); n++; syncRole(id, true); }
    }
    return n;
  }
  const appView = (r) => (r ? { status: r.status, discord: r.discord, mainClass: r.main_class, playtime: r.playtime, plan: r.plan, createdAt: r.created_at, decidedAt: r.decided_at } : null);

  route('GET', /^\/api\/me\/beta\/application$/, (req) => {
    const u = Accounts.auth(req);
    return { application: appView(db.prepare('SELECT * FROM beta_applications WHERE user_id = ?').get(u.id)) };
  });
  route('POST', /^\/api\/beta\/apply$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('betaapply:' + u.id, 5, 3600000);
    rateLimit('betaapply-ip:' + clientIp(req), 10, 3600000);
    const b = await readJson(req, 8192);
    if (b.agree !== true) throw new HttpError(400, 'agreement required');
    // Rejoindre le Discord TLI Companion est obligatoire : compte Discord lié (connexion Discord) et adhésion vérifiée
    // à l'instant auprès de Discord. 428 = Discord à lier ; 409 = repasser par Discord ; 403 = pas membre du serveur.
    const du = db.prepare('SELECT discord_id, discord_name FROM users WHERE id = ?').get(u.id) || {};
    if (!du.discord_id) throw new HttpError(428, 'discord account required');
    const chk = await Accounts.discordGuildCheck(u.id);
    if (chk.reauth) throw new HttpError(409, 'discord sign-in needed again');
    if (!chk.member) throw new HttpError(403, 'not a member of the TLI Companion Discord server');
    const discord = str(du.discord_name, 80) || du.discord_id;
    const cur = db.prepare('SELECT * FROM beta_applications WHERE user_id = ?').get(u.id);
    const isBeta = !!(db.prepare('SELECT beta_at FROM users WHERE id = ?').get(u.id) || {}).beta_at;
    if (isBeta) return { application: appView(cur), beta: true };
    if (cur && cur.status === 'refused' && Date.now() - cur.decided_at < REAPPLY_MS) throw new HttpError(429, 'refused recently, try again later');
    const now = Date.now();
    const row = [discord, str(b.mainClass, 60) || null, str(b.playtime, 60) || null, str(b.plan, 1000) || null, /^(en|fr|ru|zh)$/.test(b.lang) ? b.lang : null];
    if (cur) db.prepare("UPDATE beta_applications SET discord = ?, main_class = ?, playtime = ?, plan = ?, lang = ?, status = 'pending', auto = 0, created_at = ?, decided_at = NULL WHERE user_id = ?").run(...row, now, u.id);
    else db.prepare('INSERT INTO beta_applications (user_id, discord, main_class, playtime, plan, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(u.id, ...row, now);
    // Places automatiques : acceptée tout de suite tant que le nombre de testeurs est sous la limite.
    const slots = getSetting('autoAccept', 0);
    const auto = slots > 0 && testerCount() < slots && accept([u.id], true) > 0;
    const pending = db.prepare("SELECT COUNT(*) n FROM beta_applications WHERE status = 'pending'").get().n;
    const base = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(String(req.headers.host || '')) ? `http://${req.headers.host}` : 'https://tlicompanion.com';
    notify([`**Candidature bêta** ${auto ? '(acceptée automatiquement)' : ''}`.trim(),
      `Compte : ${md(u.name)} · Discord : ${md(discord)}`,
      row[1] ? `Classe : ${md(row[1])}` : null, row[2] ? `Temps de jeu : ${md(row[2])}` : null, row[3] ? `Veut tester : ${md(row[3]).slice(0, 600)}` : null,
      `${pending} en attente · ${testerCount()} testeur(s)${slots ? ` / ${slots} places auto` : ''} → ${base}/admin/beta`].filter(Boolean).join('\n'));
    return { application: appView(db.prepare('SELECT * FROM beta_applications WHERE user_id = ?').get(u.id)), beta: auto };
  });
  // État Discord pour la page de candidature : compte lié ? membre du serveur ? (« J'ai rejoint, vérifier à nouveau »)
  route('POST', /^\/api\/beta\/discord-check$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('betadc:' + u.id, 30, 3600000);
    const du = db.prepare('SELECT discord_id, discord_name FROM users WHERE id = ?').get(u.id) || {};
    if (!du.discord_id) return { linked: false };
    return { linked: true, name: du.discord_name, ...(await Accounts.discordGuildCheck(u.id)) };
  });
  // Accord de collecte, donné après une acceptation (sur /beta ou dans l'app).
  route('POST', /^\/api\/me\/beta\/consent$/, async (req) => {
    const u = betaUser(req);
    const b = await readJson(req, 1024);
    if (b.consent !== true) throw new HttpError(400, 'consent required');
    db.prepare('UPDATE users SET beta_consent_at = COALESCE(beta_consent_at, ?) WHERE id = ?').run(Date.now(), u.id);
    return { consent: true };
  });

  route('POST', /^\/api\/admin\/beta\/applications$/, async (req) => {
    admin(req);
    const b = await readJson(req, 64 * 1024);
    const ids = (Array.isArray(b.userIds) ? b.userIds : []).filter((x) => /^[0-9a-f-]{36}$/.test(String(x))).slice(0, 500);
    if (b.action === 'accept') return { changed: accept(ids) };
    if (b.action === 'refuse') {
      let n = 0;
      for (const id of ids) n += db.prepare("UPDATE beta_applications SET status = 'refused', decided_at = ? WHERE user_id = ? AND status = 'pending'").run(Date.now(), id).changes;
      return { changed: n };
    }
    throw new HttpError(400, 'invalid action');
  });
  route('PUT', /^\/api\/admin\/beta\/settings$/, async (req) => {
    admin(req);
    const b = await readJson(req, 1024);
    const n = Math.max(0, Math.min(10000, Math.trunc(+b.autoAccept) || 0));
    setSetting('autoAccept', n);
    return { autoAccept: n };
  });
  const adminExtra = () => ({
    settings: { autoAccept: getSetting('autoAccept', 0), webhook: !!webhookUrl() },
    applications: db.prepare("SELECT a.*, u.name FROM beta_applications a JOIN users u ON u.id = a.user_id ORDER BY CASE a.status WHEN 'pending' THEN 0 ELSE 1 END, a.created_at DESC LIMIT 500").all()
      .map((r) => ({ userId: r.user_id, user: r.name, auto: !!r.auto, ...appView(r) })),
  });

  // ---------- Admin ----------
  const newCode = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const b = crypto.randomBytes(8);
    const s = [...b].map((x) => A[x % A.length]).join('');
    return s.slice(0, 4) + '-' + s.slice(4);
  };
  route('POST', /^\/api\/admin\/beta\/invites$/, async (req) => {
    const a = admin(req);
    const b = await readJson(req, 4096);
    const count = Math.max(1, Math.min(50, Number.isInteger(b.count) ? b.count : 1));
    const days = Math.max(1, Math.min(90, Number.isInteger(b.days) ? b.days : 14));
    const note = str(b.note, 120) || null;
    const now = Date.now();
    const codes = [];
    for (let i = 0; i < count; i++) {
      const code = newCode();
      db.prepare('INSERT INTO beta_invites (code_hash, created_at, created_by, expires_at, note) VALUES (?, ?, ?, ?, ?)').run(sha('beta:' + code), now, a.id, now + days * 86400000, note);
      codes.push(code);
    }
    return { codes, expiresAt: now + days * 86400000 }; // codes en clair une seule fois : seul leur hash est gardé
  });
  route('GET', /^\/api\/admin\/beta$/, (req) => {
    admin(req);
    return {
      ...adminExtra(),
      testers: db.prepare(`SELECT u.id, u.name, u.beta_at, u.beta_consent_at,
          (SELECT COUNT(*) FROM beta_captures c WHERE c.user_id = u.id) captures,
          (SELECT MAX(created_at) FROM beta_captures c WHERE c.user_id = u.id) last_capture,
          (SELECT COUNT(*) FROM beta_feedback f WHERE f.user_id = u.id) feedback,
          (SELECT note FROM beta_invites i WHERE i.used_by = u.id ORDER BY used_at DESC LIMIT 1) note
        FROM users u WHERE u.beta_at IS NOT NULL ORDER BY u.beta_at DESC`).all()
        .map((r) => ({ id: r.id, name: r.name, since: r.beta_at, consentAt: r.beta_consent_at, captures: r.captures, lastCapture: r.last_capture, feedback: r.feedback, note: r.note })),
      invites: db.prepare('SELECT created_at, expires_at, note, used_at, (SELECT name FROM users WHERE id = used_by) used_by FROM beta_invites ORDER BY created_at DESC LIMIT 200').all()
        .map((r) => ({ createdAt: r.created_at, expiresAt: r.expires_at, note: r.note, usedAt: r.used_at, usedBy: r.used_by })),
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
      testers: db.prepare('SELECT id, name, beta_at FROM users WHERE beta_at IS NOT NULL').all().map((r) => ({ id: r.id, name: r.name, since: r.beta_at })),
      captures: db.prepare('SELECT * FROM beta_captures WHERE created_at > ? ORDER BY created_at ASC LIMIT 5000').all(since)
        .map((r) => ({ ...captureView(r, true), userId: r.user_id })),
      feedback: db.prepare('SELECT * FROM beta_feedback WHERE updated_at > ? ORDER BY created_at ASC LIMIT 2000').all(since)
        .map((r) => ({ ...fbView(r), userId: r.user_id })),
      chars: chars ? db.prepare(`SELECT c.user_id, c.name, c.season_id, c.at, c.updated_at, c.excerpt FROM account_chars c JOIN users u ON u.id = c.user_id
          WHERE u.beta_at IS NOT NULL AND u.beta_consent_at IS NOT NULL AND c.updated_at > ? ORDER BY c.updated_at ASC LIMIT 200`).all(since)
        .map((r) => ({ userId: r.user_id, name: r.name, seasonId: r.season_id, at: r.at, updatedAt: r.updated_at, excerpt: r.excerpt })) : [],
    };
  });

  return { wipe };
};

module.exports.cleanData = cleanData;
