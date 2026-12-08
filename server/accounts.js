// Comptes (bêta) : connexion avec Google sur le site et dans l'app, profil modifiable, raccourcis vers son
// contenu, suppression du compte. Seul l'identifiant Google (« sub ») est gardé : ni email ni vrai nom
// (on ne demande que le niveau d'accès « openid »). Les clés Google sont lues dans DATA_DIR/auth.local.json :
//   { "googleClientId": "…", "googleClientSecret": "…" }
// Sans ce fichier, la connexion Google est simplement indisponible ; le reste du serveur marche pareil.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COOKIE = 'tlic_s';
const WEB_DAYS = 60;
const APP_DAYS = 365;
// DEV_ORIGINS (tests locaux seulement, vide en production) : autres origines locales, séparées par des virgules.
const ORIGINS = new Set(['https://tlicompanion.com', 'http://127.0.0.1:8099', 'http://localhost:8099',
  ...String(process.env.DEV_ORIGINS || '').split(',').map((s) => s.trim()).filter((s) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(s))]);

module.exports = function setupAccounts({ db, route, HttpError, sha256, clientIp, rateLimit, readJson, DATA_DIR }) {
  const cfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'auth.local.json'), 'utf8')); } catch { return {}; } })();
  const googleOn = !!(cfg.googleClientId && cfg.googleClientSecret);
  // Connexion Discord (OAuth2, niveau d'accès « identify » seulement : ni email ni liste des serveurs) : DATA_DIR/auth.local.json
  //   { "discordClientId": "…", "discordClientSecret": "…" }  ou server/local/discord-oauth.json
  //   { "clientId", "clientSecret", "redirectUri" (adresse de retour enregistrée sur le portail), "guildId" }.
  // Serveur Discord TLI Companion (rôle « Bêta », synchro préparée dans beta.js) : discordGuildId, sinon celui-ci.
  const dcfg = (() => {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'local', 'discord-oauth.json'), 'utf8'));
      return { id: j.clientId, secret: j.clientSecret, redirect: /^https:\/\//.test(j.redirectUri || '') ? j.redirectUri : null, guild: j.guildId };
    } catch { /* absent */ }
    return { id: cfg.discordClientId, secret: cfg.discordClientSecret, redirect: null, guild: null };
  })();
  const discordOn = !!(dcfg.id && dcfg.secret);
  const DISCORD_API = process.env.DISCORD_API || 'https://discord.com/api'; // DISCORD_API : tests seulement
  // Connexion Steam (OpenID 2.0 : SteamID64 ; nom et avatar Steam en plus si une clé Steam Web API est là).
  const STEAM_OPENID = process.env.STEAM_OPENID || 'https://steamcommunity.com/openid/login'; // STEAM_OPENID : tests seulement
  const OPENID_NS = 'http://specs.openid.net/auth/2.0';
  // Nom et avatar Steam (avec la clé Steam Web API) : colonnes ajoutées ici, à côté de steam_id (db.js).
  { const uc = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)); for (const c of ['steam_name', 'steam_avatar']) if (!uc.has(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} TEXT`); }
  const OPENID_SELECT = 'http://specs.openid.net/auth/2.0/identifier_select';
  const STEAM_BIND = 'tlic_steam'; // cookie qui lie le « state » Steam au navigateur qui a commencé la connexion
  const NONCE_MS = 5 * 60000;
  const steamNonces = new Map(); // response_nonce déjà acceptés -> date
  setInterval(() => { const old = Date.now() - 2 * NONCE_MS; for (const [k, v] of steamNonces) if (v < old) steamNonces.delete(k); }, 60000).unref();
  // Nom et avatar Steam (facultatif) : clé Steam Web API dans STEAM_API_KEY, sinon server/local/steam-api-key.txt.
  // STEAM_API_KEY vide = pas de clé (tests). La clé n'est jamais affichée ni écrite dans un journal.
  const STEAM_API = process.env.STEAM_API || 'https://api.steampowered.com'; // STEAM_API : tests seulement
  const steamKey = () => {
    let k = 'STEAM_API_KEY' in process.env ? process.env.STEAM_API_KEY : null;
    if (k === null) { try { k = fs.readFileSync(path.join(__dirname, 'local', 'steam-api-key.txt'), 'utf8'); } catch { k = ''; } }
    k = String(k).trim();
    return /^[0-9A-Fa-f]{32}$/.test(k) ? k : null;
  };
  // { name, avatar } du joueur, ou {} si pas de clé ou si Steam ne répond pas (la connexion marche quand même).
  async function steamSummary(steamId) {
    const key = steamKey();
    if (!key) return {};
    try {
      const r = await fetch(`${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/?${new URLSearchParams({ key, steamids: steamId })}`, { signal: AbortSignal.timeout(4000) });
      if (!r.ok) return {};
      const pl = ((((await r.json()) || {}).response || {}).players || []).find((x) => x && String(x.steamid) === steamId);
      if (!pl) return {};
      const name = String(pl.personaname || '').normalize('NFKC').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24).trim();
      const av = String(pl.avatarfull || pl.avatarmedium || pl.avatar || '');
      const avatar = /^https:\/\/([a-z0-9-]+\.)*(steamstatic\.com|akamaihd\.net)\/[\w./-]{1,200}$/.test(av) ? av : null;
      return { name: name.length >= 2 ? name : null, avatar };
    } catch { return {}; } // jamais de journal : l'adresse contient la clé
  }
  const DISCORD_GUILD = String(dcfg.guild || cfg.discordGuildId || '1565490757790466280');
  // Adresse de retour : celle du portail en production (redirectUri), celle du site local en développement.
  const discordRedirect = (req) => (dcfg.redirect && !/^http:\/\//.test(baseUrl(req)) ? dcfg.redirect : baseUrl(req) + '/auth/discord/callback');
  const newToken = () => crypto.randomBytes(32).toString('base64url');

  // ---------- Qui fait la requête : jeton de l'app (Bearer) ou cookie du site ----------
  function cookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return out;
  }
  function userFromSession(token, kinds) {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(token || '')) return null;
    const s = db.prepare('SELECT user_id, kind, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token));
    if (!s || !kinds.includes(s.kind) || s.expires_at < Date.now()) return null;
    return db.prepare('SELECT id, name, banned FROM users WHERE id = ?').get(s.user_id) || null;
  }
  function auth(req) {
    const h = req.headers.authorization || '';
    const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(h);
    let user = null;
    if (m) {
      user = db.prepare('SELECT id, name, banned FROM users WHERE token_hash = ?').get(sha256(m[1])) || userFromSession(m[1], ['app']);
      if (!user) throw new HttpError(401, 'unknown token');
    } else {
      user = userFromSession(cookies(req)[COOKIE], ['web']);
      if (!user) throw new HttpError(401, 'login required');
      // Cookie : une requête qui modifie quelque chose doit venir du site lui-même.
      if (req.method !== 'GET' && !ORIGINS.has(String(req.headers.origin || ''))) throw new HttpError(403, 'bad origin');
    }
    if (user.banned) throw new HttpError(403, 'account suspended');
    return user;
  }
  const authOptional = (req) => { try { return auth(req); } catch { return null; } };

  function newSession(userId, kind) {
    const token = newToken();
    const days = kind === 'web' ? WEB_DAYS : APP_DAYS;
    db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .run(sha256(token), userId, kind, Date.now(), Date.now() + days * 86400000);
    return token;
  }
  setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now()), 3600000).unref();

  // Tables du programme bêta (créées par beta.js), effacées / déplacées avec le compte.
  const betaTables = () => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('beta_captures', 'beta_feedback', 'beta_applications')").all().map((r) => r.name);

  // ---------- Comptes : création, rattachement, fusion ----------
  function createGoogleUser(sub) {
    const id = crypto.randomUUID();
    const name = 'Player-' + id.slice(0, 4).toUpperCase();
    db.prepare('INSERT INTO users (id, name, token_hash, created_at, google_sub, named) VALUES (?, ?, ?, ?, ?, 0)')
      .run(id, name, sha256(newToken()), Date.now(), sub); // jeton inutilisable : ce compte se connecte par Google
    return id;
  }
  // Déplace tout le contenu d'un ancien pseudo (app) vers le compte Google, puis supprime l'ancien pseudo.
  // Compteurs de likes recalculés après une fusion ou une suppression (rare).
  function recountLikes() {
    db.prepare('UPDATE reports SET likes = (SELECT COUNT(*) FROM likes WHERE likes.report_id = reports.id AND value = 1), dislikes = (SELECT COUNT(*) FROM likes WHERE likes.report_id = reports.id AND value = -1)').run();
    db.prepare('UPDATE builds SET likes = (SELECT COUNT(*) FROM build_likes WHERE build_likes.build_id = builds.id AND value = 1), dislikes = (SELECT COUNT(*) FROM build_likes WHERE build_likes.build_id = builds.id AND value = -1)').run();
  }
  function mergeUsers(fromId, toId) {
    if (fromId === toId) return;
    // Identités de connexion de l'ancien compte (Google, Discord) : reportées sur le compte gardé s'il ne les a pas.
    const ids = db.prepare('SELECT google_sub, discord_id, discord_name, steam_id, steam_name, steam_avatar FROM users WHERE id = ?').get(fromId) || {};
    db.exec('BEGIN');
    try {
      for (const t of ['reports', 'builds', 'sessions', 'comments', 'account_builds', 'guides']) db.prepare(`UPDATE ${t} SET user_id = ? WHERE user_id = ?`).run(toId, fromId);
      // Bêta : une candidature et des mesures uniques par compte ; ce qui fait doublon reste à l'ancien et part avec lui.
      for (const t of betaTables()) { db.prepare(`UPDATE OR IGNORE ${t} SET user_id = ? WHERE user_id = ?`).run(toId, fromId); db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(fromId); }
      // Bêta : le compte gardé hérite du rôle si l'ancien l'avait.
      db.prepare('UPDATE users SET beta_at = COALESCE(beta_at, (SELECT beta_at FROM users WHERE id = ?)), beta_consent_at = COALESCE(beta_consent_at, (SELECT beta_consent_at FROM users WHERE id = ?)) WHERE id = ?').run(fromId, fromId, toId);
      db.prepare('UPDATE OR IGNORE account_chars SET user_id = ? WHERE user_id = ?').run(toId, fromId);
      db.prepare('DELETE FROM account_chars WHERE user_id = ?').run(fromId);
      db.prepare('UPDATE OR IGNORE likes SET user_id = ? WHERE user_id = ?').run(toId, fromId);
      db.prepare('UPDATE OR IGNORE build_likes SET user_id = ? WHERE user_id = ?').run(toId, fromId);
      db.prepare('UPDATE OR IGNORE hero_names SET user_id = ? WHERE user_id = ?').run(toId, fromId);
      for (const t of ['likes', 'build_likes', 'hero_names']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(fromId);
      db.prepare('DELETE FROM users WHERE id = ?').run(fromId);
      if (ids.google_sub) db.prepare('UPDATE users SET google_sub = COALESCE(google_sub, ?) WHERE id = ?').run(ids.google_sub, toId);
      if (ids.discord_id) db.prepare('UPDATE users SET discord_id = COALESCE(discord_id, ?), discord_name = COALESCE(discord_name, ?) WHERE id = ?').run(ids.discord_id, ids.discord_name, toId);
      if (ids.steam_id) {
        db.prepare('UPDATE users SET steam_name = ?, steam_avatar = ? WHERE id = ? AND steam_id IS NULL').run(ids.steam_name, ids.steam_avatar, toId);
        db.prepare('UPDATE users SET steam_id = COALESCE(steam_id, ?) WHERE id = ?').run(ids.steam_id, toId);
      }
      recountLikes();
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  // Compte Steam : même principe que Discord (lié au compte connecté, fusion si besoin, sinon nouveau compte).
  // info = { name, avatar } de Steam (steamSummary), vide sans clé ou si Steam n'a pas répondu : rien n'est alors effacé.
  // Le nom Steam sert de pseudo tant que le joueur n'en a pas choisi un (named = 0) ; l'avatar Steam est gardé à part
  // (users.avatar est le héros choisi par le joueur).
  function userForSteam(steamId, currentId, info = {}) {
    const existing = db.prepare('SELECT id FROM users WHERE steam_id = ?').get(steamId);
    let id;
    if (currentId && db.prepare('SELECT 1 FROM users WHERE id = ?').get(currentId)) {
      if (existing && existing.id !== currentId) mergeUsers(existing.id, currentId);
      const cur = db.prepare('SELECT steam_id FROM users WHERE id = ?').get(currentId);
      if (!cur.steam_id || cur.steam_id === steamId) db.prepare('UPDATE users SET steam_id = ? WHERE id = ?').run(steamId, currentId);
      id = currentId;
    } else if (existing) id = existing.id;
    else {
      id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at, steam_id, named) VALUES (?, ?, ?, ?, ?, 0)')
        .run(id, 'Player-' + id.slice(0, 4).toUpperCase(), sha256(newToken()), Date.now(), steamId);
    }
    // Nom et avatar seulement pour le compte qui porte bien ce Steam (pas un compte déjà lié à un autre Steam).
    if (info.name) db.prepare('UPDATE users SET steam_name = ? WHERE id = ? AND steam_id = ?').run(info.name, id, steamId);
    if (info.name) db.prepare('UPDATE users SET name = ? WHERE id = ? AND steam_id = ? AND named = 0').run(info.name, id, steamId);
    if (info.avatar) db.prepare('UPDATE users SET steam_avatar = ? WHERE id = ? AND steam_id = ?').run(info.avatar, id, steamId);
    return id;
  }
  // Compte Discord : celui déjà lié à ce Discord, ou le compte connecté (currentId) qui le lie ; si les deux existent
  // et diffèrent, l'autre est fusionné dans le compte connecté. Sinon, nouveau compte.
  function userForDiscord(discordId, discordName, currentId) {
    const existing = db.prepare('SELECT id FROM users WHERE discord_id = ?').get(discordId);
    if (currentId && db.prepare('SELECT 1 FROM users WHERE id = ?').get(currentId)) {
      if (existing && existing.id !== currentId) mergeUsers(existing.id, currentId);
      const cur = db.prepare('SELECT discord_id FROM users WHERE id = ?').get(currentId);
      if (!cur.discord_id || cur.discord_id === discordId) db.prepare('UPDATE users SET discord_id = ?, discord_name = ? WHERE id = ?').run(discordId, discordName, currentId);
      return currentId;
    }
    if (existing) { db.prepare('UPDATE users SET discord_name = ? WHERE id = ?').run(discordName, existing.id); return existing.id; }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO users (id, name, token_hash, created_at, discord_id, discord_name, named) VALUES (?, ?, ?, ?, ?, ?, 0)')
      .run(id, 'Player-' + id.slice(0, 4).toUpperCase(), sha256(newToken()), Date.now(), discordId, discordName);
    return id;
  }
  // Compte Google pour ce « sub » : l'ancien pseudo de l'app est rattaché (ou fusionné) s'il y en a un.
  function userForGoogle(sub, appUserId) {
    const existing = db.prepare('SELECT id FROM users WHERE google_sub = ?').get(sub);
    if (existing) { if (appUserId) mergeUsers(appUserId, existing.id); return existing.id; }
    if (appUserId) {
      const u = db.prepare('SELECT id, google_sub FROM users WHERE id = ?').get(appUserId);
      if (u && !u.google_sub) { db.prepare('UPDATE users SET google_sub = ? WHERE id = ?').run(sub, u.id); return u.id; }
    }
    return createGoogleUser(sub);
  }

  // ---------- Connexion Google (OAuth « code », niveau d'accès openid seulement) ----------
  const states = new Map();   // state -> { kind, appCode, next, at }
  const appCodes = new Map(); // code -> { userId (ancien pseudo de l'app), token, at }
  setInterval(() => {
    const old = Date.now() - 15 * 60000;
    for (const [k, v] of states) if (v.at < old) states.delete(k);
    for (const [k, v] of appCodes) if (v.at < old) appCodes.delete(k);
  }, 60000).unref();
  const baseUrl = (req) => {
    const host = String(req.headers.host || '');
    if (/^(127\.0\.0\.1|localhost):8099$/.test(host)) return `http://${host}`;
    return 'https://tlicompanion.com';
  };
  const steamReturnTo = (req, state) => `${baseUrl(req)}/auth/steam/callback?state=${encodeURIComponent(state)}`;
  const safeNext = (n) => (typeof n === 'string' && /^\/[\w\-/?=&.%]*$/.test(n) && !n.startsWith('//') ? n : '/account');

  // Pages /auth/… (redirections, pas de JSON). Renvoie true si la requête a été traitée.
  async function handlePage(req, res, url) {
    const redirect = (to, headers = {}) => { res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', ...headers }); res.end(); return true; };
    if (url.pathname === '/auth/google') {
      if (!googleOn) return redirect('/account?error=unavailable');
      const kind = url.searchParams.get('app') ? 'app' : 'web';
      const appCode = url.searchParams.get('app');
      if (kind === 'app' && !appCodes.has(appCode)) return redirect('/account?error=expired');
      const state = newToken();
      // Déjà connecté sur le site (ex. avec Discord) : Google est lié à ce compte (fusion si le compte Google existe déjà).
      const cur = kind === 'web' ? userFromSession(cookies(req)[COOKIE], ['web']) : null;
      states.set(state, { kind, appCode, next: safeNext(url.searchParams.get('next')), at: Date.now(), linkUserId: cur ? cur.id : null });
      const q = new URLSearchParams({
        client_id: cfg.googleClientId, redirect_uri: baseUrl(req) + '/auth/google/callback', response_type: 'code',
        scope: 'openid', state, prompt: 'select_account',
      });
      return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q);
    }
    if (url.pathname === '/auth/google/callback') {
      const st = states.get(url.searchParams.get('state') || '');
      states.delete(url.searchParams.get('state') || '');
      if (!st || st.provider) return redirect('/account?error=expired');
      if (url.searchParams.get('error') || !url.searchParams.get('code')) return redirect('/account?error=cancelled');
      let sub;
      try {
        const r = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
          body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: cfg.googleClientId, client_secret: cfg.googleClientSecret,
            redirect_uri: baseUrl(req) + '/auth/google/callback', grant_type: 'authorization_code' }),
        });
        const j = await r.json();
        if (!r.ok || !j.id_token) throw new Error('token');
        // Jeton reçu directement de Google (HTTPS) : on vérifie l'émetteur, le destinataire et l'expiration.
        const p = JSON.parse(Buffer.from(j.id_token.split('.')[1], 'base64url').toString('utf8'));
        if (!['https://accounts.google.com', 'accounts.google.com'].includes(p.iss) || p.aud !== cfg.googleClientId || p.exp * 1000 < Date.now() || !p.sub) throw new Error('claims');
        sub = String(p.sub);
      } catch { return redirect('/account?error=google'); }
      if (st.kind === 'app') {
        const ac = appCodes.get(st.appCode);
        if (!ac) return redirect('/account?error=expired');
        const userId = userForGoogle(sub, ac.userId);
        ac.token = newSession(userId, 'app');
        ac.userId = userId;
        // Connecté aussi sur le site, pour retrouver tout de suite son compte.
        const web = newSession(userId, 'web');
        return redirect('/account?linked=app', { 'Set-Cookie': cookie(req, web, WEB_DAYS) });
      }
      const userId = userForGoogle(sub, st.linkUserId || null);
      const web = newSession(userId, 'web');
      return redirect(st.next, { 'Set-Cookie': cookie(req, web, WEB_DAYS) });
    }
    // Discord : même principe. Déjà connecté sur le site (cookie) : le Discord est lié à ce compte (fusion si besoin).
    if (url.pathname === '/auth/discord') {
      if (!discordOn) return redirect('/account?error=unavailable');
      const kind = url.searchParams.get('app') ? 'app' : 'web';
      const appCode = url.searchParams.get('app');
      if (kind === 'app' && !appCodes.has(appCode)) return redirect('/account?error=expired');
      const cur = kind === 'web' ? userFromSession(cookies(req)[COOKIE], ['web']) : null;
      const state = newToken();
      states.set(state, { kind, appCode, next: safeNext(url.searchParams.get('next')), at: Date.now(), provider: 'discord', linkUserId: cur ? cur.id : null });
      const q = new URLSearchParams({ client_id: dcfg.id, redirect_uri: discordRedirect(req), response_type: 'code', scope: 'identify', state, prompt: 'consent' });
      return redirect('https://discord.com/oauth2/authorize?' + q);
    }
    if (url.pathname === '/auth/discord/callback') {
      const st = states.get(url.searchParams.get('state') || '');
      states.delete(url.searchParams.get('state') || '');
      if (!st || st.provider !== 'discord') return redirect('/account?error=expired');
      if (url.searchParams.get('error') || !url.searchParams.get('code')) return redirect('/account?error=cancelled');
      let me; let token;
      try {
        const r = await fetch(DISCORD_API + '/oauth2/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
          body: new URLSearchParams({ client_id: dcfg.id, client_secret: dcfg.secret, grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: discordRedirect(req) }),
        });
        const j = await r.json();
        if (!r.ok || !j.access_token) throw new Error('token');
        token = j.access_token;
        const u = await fetch(DISCORD_API + '/users/@me', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
        me = await u.json();
        if (!u.ok || !/^\d{5,25}$/.test(String(me.id || ''))) throw new Error('me');
      } catch { return redirect('/account?error=discord'); }
      const dname = String(me.global_name || me.username || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 40) || 'Discord';
      const dname2 = me.username && me.global_name && me.username !== me.global_name ? `${dname} (@${String(me.username).slice(0, 32)})` : dname;
      if (st.kind === 'app') {
        const ac = appCodes.get(st.appCode);
        if (!ac) return redirect('/account?error=expired');
        const userId = userForDiscord(String(me.id), dname2, ac.userId);
        ac.token = newSession(userId, 'app');
        ac.userId = userId;
        const web = newSession(userId, 'web');
        return redirect('/account?linked=app', { 'Set-Cookie': cookie(req, web, WEB_DAYS) });
      }
      const userId = userForDiscord(String(me.id), dname2, st.linkUserId);
      if (st.linkUserId === userId) return redirect(st.next === '/account' ? '/account?linked=discord' : st.next);
      const web = newSession(userId, 'web');
      return redirect(st.next, { 'Set-Cookie': cookie(req, web, WEB_DAYS) });
    }
    // Steam (OpenID 2.0) : Steam renvoie ici avec une réponse signée, que l'on fait vérifier par Steam lui-même
    // (check_authentication) avant de croire l'identifiant. Même logique de compte que Discord.
    // Le « state » est à usage unique et lié au navigateur qui a commencé (cookie tlic_steam), la réponse doit revenir
    // exactement à l'adresse demandée, et chaque « response_nonce » de Steam n'est accepté qu'une fois.
    if (url.pathname === '/auth/steam') {
      const kind = url.searchParams.get('app') ? 'app' : 'web';
      const appCode = url.searchParams.get('app');
      if (kind === 'app' && !appCodes.has(appCode)) return redirect('/account?error=expired');
      const cur = kind === 'web' ? userFromSession(cookies(req)[COOKIE], ['web']) : null;
      const state = newToken();
      const bind = newToken();
      states.set(state, { kind, appCode, next: safeNext(url.searchParams.get('next')), at: Date.now(), provider: 'steam', linkUserId: cur ? cur.id : null, bind });
      const q = new URLSearchParams({
        'openid.ns': OPENID_NS, 'openid.mode': 'checkid_setup',
        'openid.return_to': steamReturnTo(req, state), 'openid.realm': baseUrl(req),
        'openid.identity': OPENID_SELECT, 'openid.claimed_id': OPENID_SELECT,
      });
      const secure = baseUrl(req).startsWith('https') ? '; Secure' : '';
      return redirect(STEAM_OPENID + '?' + q, { 'Set-Cookie': `${STEAM_BIND}=${bind}; Path=/auth/steam; HttpOnly; SameSite=Lax; Max-Age=900${secure}` });
    }
    if (url.pathname === '/auth/steam/callback') {
      const sp = url.searchParams;
      const stateId = sp.get('state') || '';
      const st = states.get(stateId);
      states.delete(stateId);
      const clearBind = { 'Set-Cookie': `${STEAM_BIND}=; Path=/auth/steam; HttpOnly; SameSite=Lax; Max-Age=0` };
      if (!st || st.provider !== 'steam' || cookies(req)[STEAM_BIND] !== st.bind) return redirect('/account?error=expired', clearBind);
      if (sp.get('openid.mode') !== 'id_res') return redirect('/account?error=cancelled', clearBind);
      let steamId;
      try {
        // Chaque champ une seule fois : sinon on pourrait vérifier une valeur et faire signer une autre par Steam.
        const keys = [...sp.keys()];
        if (new Set(keys).size !== keys.length) throw new Error('duplicate');
        const m = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(sp.get('openid.claimed_id') || '');
        const signed = String(sp.get('openid.signed') || '').split(',');
        if (!m || sp.get('openid.ns') !== OPENID_NS || sp.get('openid.identity') !== sp.get('openid.claimed_id')
          || sp.get('openid.op_endpoint') !== STEAM_OPENID || sp.get('openid.return_to') !== steamReturnTo(req, stateId)
          || !['claimed_id', 'identity', 'return_to', 'op_endpoint', 'response_nonce'].every((f) => signed.includes(f))) throw new Error('fields');
        // response_nonce : « 2026-12-03T10:00:00Z… », récent (5 min) et jamais vu.
        const nonce = sp.get('openid.response_nonce') || '';
        const nm = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)/.exec(nonce);
        const nt = nm ? Date.parse(nm[1]) : NaN;
        if (!(Math.abs(Date.now() - nt) < NONCE_MS) || nonce.length > 255 || steamNonces.has(nonce)) throw new Error('nonce');
        const body = new URLSearchParams();
        for (const [k, v] of sp) if (k.startsWith('openid.')) body.set(k, v);
        body.set('openid.mode', 'check_authentication');
        const r = await fetch(STEAM_OPENID, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(15000) });
        if (!r.ok || !/(^|\n)is_valid:true(\n|$)/.test(await r.text())) throw new Error('invalid');
        if (steamNonces.has(nonce)) throw new Error('nonce'); // deux réponses identiques en même temps
        steamNonces.set(nonce, Date.now());
        steamId = m[1];
      } catch { return redirect('/account?error=steam', clearBind); }
      const info = await steamSummary(steamId);
      if (st.kind === 'app') {
        const ac = appCodes.get(st.appCode);
        if (!ac) return redirect('/account?error=expired', clearBind);
        const userId = userForSteam(steamId, ac.userId, info);
        ac.token = newSession(userId, 'app');
        ac.userId = userId;
        const web = newSession(userId, 'web');
        return redirect('/account?linked=app', { 'Set-Cookie': [clearBind['Set-Cookie'], cookie(req, web, WEB_DAYS)] });
      }
      const userId = userForSteam(steamId, st.linkUserId, info);
      if (st.linkUserId === userId) return redirect(st.next === '/account' ? '/account?linked=steam' : st.next, clearBind);
      const web = newSession(userId, 'web');
      return redirect(st.next, { 'Set-Cookie': [clearBind['Set-Cookie'], cookie(req, web, WEB_DAYS)] });
    }
    return false;
  }
  const cookie = (req, token, days) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${baseUrl(req).startsWith('https') ? '; Secure' : ''}`;

  // ---------- API ----------
  route('GET', /^\/api\/auth\/status$/, () => ({ google: googleOn, discord: discordOn, steam: true }));

  // L'app demande un code de connexion, ouvre le navigateur, puis interroge jusqu'à recevoir son jeton.
  route('POST', /^\/api\/auth\/app\/start$/, (req) => {
    rateLimit('applogin:' + clientIp(req), 20, 3600000);
    const provider = (() => { try { const p = new URL(req.url, 'http://x').searchParams.get('provider'); return ['discord', 'steam'].includes(p) ? p : 'google'; } catch { return 'google'; } })();
    if (provider === 'google' ? !googleOn : provider === 'discord' ? !discordOn : false) throw new HttpError(503, `${provider === 'google' ? 'Google' : 'Discord'} sign-in is not available yet`);
    const old = (() => { try { return auth(req); } catch { return null; } })();
    const code = newToken();
    appCodes.set(code, { userId: old ? old.id : null, token: null, at: Date.now() });
    return { code, url: `/auth/${provider}?app=${encodeURIComponent(code)}` };
  });
  route('GET', /^\/api\/auth\/app\/poll$/, (req, url) => {
    const code = url.searchParams.get('code') || '';
    const ac = appCodes.get(code);
    if (!ac) throw new HttpError(410, 'expired');
    if (!ac.token) return { pending: true };
    appCodes.delete(code);
    const u = db.prepare('SELECT id, name, named FROM users WHERE id = ?').get(ac.userId);
    return { token: ac.token, userId: u.id, name: u.name, named: !!u.named };
  });
  route('POST', /^\/api\/auth\/logout$/, (req) => {
    const h = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.authorization || '');
    const token = h ? h[1] : cookies(req)[COOKIE];
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ? AND kind IN ('web', 'app')").run(sha256(token));
    return { ok: true, __cookie: `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` };
  });

  // TOB et guides (/builds/, /guides) : réservés aux comptes listés dans tob-access.json ({ "userIds": ["…"], "adminIds": ["…"] })
  // et aux bêta-testeurs (users.beta_at, voir beta.js). Fichier dans DATA_DIR ou dans server/local/ (envoyé par le
  // déploiement, jamais publié). Sans ce fichier, ouverts à tous. Admins (page /admin/beta) : adminIds, sinon userIds.
  let tobAcc = { at: 0, ids: null, admins: new Set() };
  function tobFile() {
    const f = [path.join(DATA_DIR, 'tob-access.json'), path.join(__dirname, 'local', 'tob-access.json')].find((p) => fs.existsSync(p));
    if (!f) return null;
    let m = 0;
    try { m = fs.statSync(f).mtimeMs; } catch { return null; }
    if (m !== tobAcc.at) {
      try {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        const ids = new Set((j.userIds || []).map(String));
        tobAcc = { at: m, ids, admins: new Set((Array.isArray(j.adminIds) ? j.adminIds : [...ids]).map(String)) };
      } catch { tobAcc = { at: m, ids: new Set(), admins: new Set() }; }
    }
    return tobAcc;
  }
  const tobIds = () => { const f = tobFile(); return f ? f.ids : null; };
  // Bêta-testeur = inscrit ET accord d'envoi des mesures donné (obligatoire). Inscrit sans accord (ancienne bêta ouverte) :
  // en attente, sans accès tant qu'il n'a pas accepté (profil.betaPending).
  const isBeta = (id) => { try { const r = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(id) || {}; return !!(r.beta_at && r.beta_consent_at); } catch { return false; } };
  const isAdminId = (id) => { const f = tobFile(); return !!(f && id && f.admins.has(id)); };
  const tobOk = (id) => { const ids = tobIds(); return !ids || ids.has(id) || isBeta(id); };
  function tobAllowed(req) {
    if (!tobIds()) return true;
    // Site local (développement, aperçus) : toujours ouvert.
    if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(req.headers.host || ''))) return true;
    const u = authOptional(req);
    return !!(u && tobOk(u.id));
  }
  function profile(id) {
    const u = db.prepare('SELECT id, name, avatar, bio, google_sub, discord_id, discord_name, steam_id, steam_name, steam_avatar, named, created_at, beta_at, beta_consent_at FROM users WHERE id = ?').get(id);
    // Candidature bêta (beta.js) : 'pending', 'accepted', 'refused' ou null.
    let betaApply = null;
    try { betaApply = (db.prepare('SELECT status FROM beta_applications WHERE user_id = ?').get(id) || {}).status || null; } catch { /* table pas encore créée */ }
    return { userId: u.id, name: u.name, avatar: u.avatar || null, bio: u.bio || '', google: !!u.google_sub, discord: !!u.discord_id, discordName: u.discord_name || null, steam: !!u.steam_id, steamName: u.steam_name || null, steamAvatar: u.steam_avatar || null, named: !!u.named, createdAt: u.created_at,
      tob: tobOk(u.id), beta: !!(u.beta_at && u.beta_consent_at), betaConsent: !!(u.beta_at && u.beta_consent_at), betaPending: !!(u.beta_at && !u.beta_consent_at), betaApply, admin: isAdminId(u.id) };
  }
  route('GET', /^\/api\/me$/, (req) => profile(auth(req).id));
  // En-tête du site (layout.js, sur chaque page) : le même profil, ou { me: null } en 200 pour un visiteur sans compte,
  // pour ne pas laisser une erreur 401 dans la console. /api/me garde son 401 (page compte, bêta, app).
  route('GET', /^\/api\/me\/session$/, (req) => { const u = authOptional(req); return { me: u ? profile(u.id) : null }; });
  route('PATCH', /^\/api\/me$/, async (req) => {
    const u = auth(req);
    const b = await readJson(req);
    if (b.name !== undefined) {
      const name = String(b.name || '').normalize('NFKC').replace(/[\u0000-\u001f<>]/g, '').trim();
      if (name.length < 2 || name.length > 24) throw new HttpError(400, 'username: 2 to 24 characters');
      db.prepare('UPDATE users SET name = ?, named = 1 WHERE id = ?').run(name, u.id);
    }
    if (b.bio !== undefined) db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(String(b.bio || '').replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').slice(0, 300), u.id);
    if (b.avatar !== undefined) db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(/^[a-z0-9_-]{1,40}$/.test(b.avatar || '') ? b.avatar : null, u.id);
    return profile(u.id);
  });
  // Raccourcis du compte : mes builds, mes routes, ce que j'ai aimé.
  route('GET', /^\/api\/me\/content$/, (req) => {
    const u = auth(req);
    return {
      builds: db.prepare('SELECT id, title, hero_key, likes, updated_at FROM builds WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200').all(u.id),
      reports: db.prepare('SELECT id, title, main_map, region, timemark, likes, created_at FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(u.id),
      likedBuilds: db.prepare(`SELECT b.id, b.title, b.hero_key, b.likes, b.updated_at, w.name AS author FROM build_likes l JOIN builds b ON b.id = l.build_id
        JOIN users w ON w.id = b.user_id WHERE l.user_id = ? AND l.value = 1 ORDER BY b.updated_at DESC LIMIT 200`).all(u.id),
      likedReports: db.prepare(`SELECT r.id, r.title, r.main_map, r.likes, r.created_at, w.name AS author FROM likes l JOIN reports r ON r.id = l.report_id
        JOIN users w ON w.id = r.user_id WHERE l.user_id = ? AND l.value = 1 ORDER BY r.created_at DESC LIMIT 200`).all(u.id),
    };
  });
  // Collection de pactes : sert à la page Pactes du site et à pré-remplir les pactes de loot quand l'app
  // partage une route. Noms connus seulement (icônes des pactes), niveau 1 à 6 ou inconnu.
  const PACT_NAMES = (() => {
    try {
      const icons = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'extra_icons.json'), 'utf8')).icons || {};
      return new Set(Object.keys(icons).filter((k) => /\/icons\/servants\//.test(icons[k])));
    } catch { return new Set(); }
  })();
  const cleanPacts = (v) => {
    const seen = new Set();
    return (Array.isArray(v) ? v.slice(0, 400) : []).filter((p) => p && PACT_NAMES.has(p.name) && !seen.has(p.name) && seen.add(p.name))
      .map((p) => ({ name: p.name, level: Number.isInteger(p.level) && p.level >= 1 && p.level <= 6 ? p.level : null }));
  };
  const readJsonCol = (id, col, def) => { try { return JSON.parse(db.prepare(`SELECT ${col} FROM users WHERE id = ?`).get(id)[col] || 'null') ?? def; } catch { return def; } };
  route('GET', /^\/api\/me\/pacts$/, (req) => ({ pacts: readJsonCol(auth(req).id, 'pacts', []) }));
  route('PUT', /^\/api\/me\/pacts$/, async (req) => {
    const u = auth(req);
    rateLimit('pacts:' + u.id, 120, 3600000);
    const b = await readJson(req);
    const pacts = cleanPacts(b.pacts);
    db.prepare('UPDATE users SET pacts = ? WHERE id = ?').run(JSON.stringify(pacts), u.id);
    return { pacts };
  });
  // Guide de progression : cases cochées ({ id: date }), pour les retrouver sur un autre ordinateur.
  route('GET', /^\/api\/me\/progress$/, (req) => ({ progress: readJsonCol(auth(req).id, 'progress', {}) }));
  route('PUT', /^\/api\/me\/progress$/, async (req) => {
    const u = auth(req);
    rateLimit('progress:' + u.id, 300, 3600000);
    const b = await readJson(req);
    const out = {};
    for (const [k, v] of Object.entries(b.progress && typeof b.progress === 'object' ? b.progress : {}).slice(0, 600)) { // 390 tâches dans Path of Progression
      if (/^[a-z0-9_-]{1,40}$/.test(k) && Number.isFinite(v) && v > 0) out[k] = Math.trunc(v);
    }
    db.prepare('UPDATE users SET progress = ? WHERE id = ?').run(JSON.stringify(out), u.id);
    return { progress: out };
  });

  // Supprimer son compte et tout ce qu'il a partagé.
  route('DELETE', /^\/api\/me$/, async (req) => {
    const u = auth(req);
    const b = await readJson(req);
    if (b.confirm !== 'DELETE') throw new HttpError(400, 'confirmation missing');
    db.exec('BEGIN');
    try {
      // Ses commentaires : ceux qui ont des réponses restent en « supprimé », les autres partent.
      db.prepare("UPDATE comments SET deleted = 1, body = '' WHERE user_id = ? AND id IN (SELECT parent_id FROM comments WHERE parent_id IS NOT NULL)").run(u.id);
      db.prepare('DELETE FROM comments WHERE user_id = ? AND deleted = 0').run(u.id);
      for (const t of ['likes', 'build_likes', 'hero_names', 'reports', 'builds', 'account_builds', 'account_chars', 'guides', 'sessions', ...betaTables()]) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(u.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
      recountLikes();
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { deleted: true, __cookie: `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` };
  });

  return { auth, authOptional, handlePage, googleOn, discordOn, discordGuild: DISCORD_GUILD, userForGoogle, userForDiscord, tobAllowed, isBeta, isAdminId };
};
