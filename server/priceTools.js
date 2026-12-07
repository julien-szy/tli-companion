// Clés d'outils (une seule clé pour les deux API, documentées sur /api) et prix envoyés par ces outils
// (API publique en écriture, POST /api/public/v1/prices).
// - Un outil demande une clé depuis la page /api (compte connecté) : nom, lien, contact Discord, ce qu'il enverra, et
//   ce dont il a besoin : droits prices (envoyer des prix) et/ou data (données du jeu, /api/data/v1), voir RIGHTS.
//   Un admin peut ensuite cocher ou décocher chaque droit sur la clé existante (l'outil garde sa clé).
//   Un admin accepte, refuse ou révoque (/admin/api-keys). Le demandeur génère ensuite sa clé : affichée une seule
//   fois, gardée hachée (sha256), jamais écrite dans les logs ; en générer une autre remplace l'ancienne.
// - Chaque observation reçue est gardée telle quelle dans price_obs_tool (avec la clé qui l'a envoyée). Celles qui
//   comptent pour les prix sont recopiées dans price_obs_anon avec le contributeur « t:<id de la clé> » : une clé =
//   un seul « joueur » (son dernier prix par objet et par ligue), comme une app sans compte ; avec un poids w réglé
//   par un admin (outil de confiance qui agrège beaucoup de joueurs), ce prix compte w voix (voir toolCap).
// - Poids 0 = illimité (outil de confiance qui a beaucoup de joueurs, ex. tlitoolkit.com) : hors du plafond toolCap, et
//   une voix par joueur de l'outil. Chaque observation peut porter « player » (identifiant opaque côté outil, 64
//   caractères au plus) : gardé seulement haché (avec l'id de la clé, jamais en clair), le contributeur devient
//   « t:<clé>:<empreinte> » (une ligne par clé, joueur, objet et ligue, la plus récente gagne). Sans player, une
//   clé illimitée compte une seule voix (« t:<clé> »). Sur une clé de poids 1 à 10, player est ignoré.
//   Ces voix peuvent atteindre minPlayers sans joueur de l'app : c'est voulu, réservé aux outils de confiance. Rien dans price_hist :
//   l'historique et les tendances restent ceux des joueurs de l'app.
// - Anti-manipulation : poids limité des outils dans la médiane (toolCap, poids par clé réglé par un admin), prix très loin de la médiane actuelle
//   refusés (gardés de côté, statut « outlier ») sauf pour les clés illimitées, et repêchés quand plusieurs sources
//   confirment (vrai décollage de prix, voir rescue), objets avec affixes gardés sans compter, et un admin peut ignorer
//   d'un coup toutes les observations d'une clé (et les remettre).
// - Données du jeu : la lecture reste ouverte sans clé. Avec une clé qui a le droit data (dataKey, appelé par server.js avant
//   datahub.js), l'outil est identifié (dernier usage, nombre de requêtes) et a une limite de débit plus haute.
const crypto = require('crypto');

const MAX_BATCH = 500;
const PRICE_MAX = 1e7;
const MAX_AGE = 7 * 86400000;
const FUTURE_SLACK = 5 * 60000;
const OUTLIER_RATIO = 4; // plus de ×4 ou moins de ÷4 de la médiane actuelle : refusé
const OUTLIER_MIN_N = 3; // seulement quand la médiane actuelle repose sur au moins 3 relevés
// Repêchage d'un prix refusé : un objet à 30 FE qui décolle d'un coup à 1 000 FE ne doit pas rester collé à l'ancien
// prix jusqu'à 7 jours. Un prix refusé de moins de 6 h compte quand au moins 3 sources distinctes (joueur de l'app,
// clé d'outil, ou joueur d'une clé illimitée) ont vu un prix proche (÷1,5 à ×1,5) dans les 6 dernières heures. La
// source qui a envoyé le prix compte pour une : à elle seule, même en répétant le même prix, elle ne repêche rien.
const RESCUE_WINDOW = 6 * 3600000;
const RESCUE_RATIO = 1.5;
const RESCUE_SOURCES = 3;
const KEY_RE = /^Bearer (tlic_[A-Za-z0-9_-]{43})$/;
// Droits d'une clé : ce qu'elle peut faire (prices : envoyer des prix ; data : données du jeu, lecture avec limite
// plus haute et envoi de corrections). Un admin les coche sur /admin/api-keys, sans que l'outil redemande une clé.
// Ajouter un droit = l'ajouter à cette liste (sa traduction sur la page admin est facultative). Gardés en texte
// « prices,data » dans api_keys.rights, toujours dans l'ordre de RIGHTS.
const RIGHTS = ['prices', 'data'];
// Ancienne portée unique (avant le 07/12/2026), encore acceptée à la demande et renvoyée pour compatibilité :
// prices -> [prices], data -> [data], both -> [prices, data]. Sans droit du tout : « none ».
const SCOPES = ['prices', 'data', 'both'];
const SCOPE_RIGHTS = { prices: ['prices'], data: ['data'], both: ['prices', 'data'] };
const rightsOf = (r) => (r.rights != null
  ? RIGHTS.filter((x) => String(r.rights).split(',').includes(x))
  : (SCOPE_RIGHTS[r.scope] || ['prices']).slice());
const scopeOf = (rights) => {
  const p = rights.includes('prices'), d = rights.includes('data');
  return p && d ? 'both' : p ? 'prices' : d ? 'data' : 'none';
};
const hasRight = (rights, need) => rights.includes(need);
const FIELDS = new Set(['itemId', 'name', 'price', 'quantity', 'league', 'observedAt', 'rarity', 'affixes', 'player']);
const PLAYER_MAX = 64;

// Poids d'une clé (réglé par un admin, 1 par défaut) : une observation d'une clé de poids w compte comme w voix
// dans la médiane (outil de confiance qui agrège les prix de beaucoup de joueurs).
const WEIGHT_MIN = 1, WEIGHT_MAX = 10, UNLIMITED = 0;
// Voix des outils ensemble pour un objet (les plus récentes d'abord, une clé de poids w = w voix), plafond :
//   toolCap(nApp, maxW) = max( ceil(nApp / 2) (au moins 1),  min(maxW, max(nApp, TOOLS_ALONE)) )
// - outils de poids 1 seulement : au plus la moitié (arrondie au-dessus) des joueurs de l'app, au moins une voix
//   (la règle d'avant les poids, inchangée) ;
// - avec un outil plus lourd (maxW = poids le plus haut parmi les outils de l'objet) : jusqu'à son poids, mais pas
//   plus de voix que les joueurs de l'app (les outils ne pèsent jamais plus que l'app), sauf un petit plancher de
//   TOOLS_ALONE = MIN_PLAYERS - 1 = 2 voix ;
// - sans aucun joueur de l'app : 2 voix au plus, jamais assez pour minPlayers (3, publicApi.js) : un objet vu
//   seulement par des outils, même lourds, n'est jamais publié.
// Une clé lourde peut n'être comptée qu'en partie (ses voix au-delà du plafond sont laissées de côté).
const TOOLS_ALONE = 2;
const toolCap = (nApp, maxW = 1) => Math.max(1, Math.ceil(nApp / 2), Math.min(maxW, Math.max(nApp, TOOLS_ALONE)));
const weightOk = (w) => w === UNLIMITED || (Number.isInteger(w) && w >= WEIGHT_MIN && w <= WEIGHT_MAX);
const isTool = (who) => typeof who === 'string' && who.startsWith('t:');

// Tables des clés et des observations des outils, avec leurs ajouts (appelé au démarrage ; sert aussi aux tests).
function schema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tool       TEXT NOT NULL,
      url        TEXT NOT NULL,
      contact    TEXT NOT NULL,
      sends      TEXT NOT NULL,
      status     TEXT NOT NULL DEFAULT 'pending',  -- pending | active | refused | revoked
      ignored    INTEGER NOT NULL DEFAULT 0,       -- observations mises de côté par un admin
      key_hash   TEXT UNIQUE,
      key_hint   TEXT,
      created_at INTEGER NOT NULL,
      decided_at INTEGER,
      last_used  INTEGER
    );
    CREATE TABLE IF NOT EXISTS price_obs_tool (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      key_id      INTEGER NOT NULL,
      league      TEXT NOT NULL,
      item_id     INTEGER NOT NULL,
      price       REAL NOT NULL,
      qty         INTEGER NOT NULL,
      ts          INTEGER NOT NULL,
      rarity      TEXT,
      affixes     TEXT,
      status      TEXT NOT NULL,                   -- counted | stored (affixes) | outlier
      received_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS price_obs_tool_key ON price_obs_tool (key_id, ts);
    -- 05/12/2026 : repêchage (outliersOf, nearTool) par ligue, objet, statut et date. Sans lui, chaque objet d'un lot
    -- parcourait toute la table : un lot de 500 objets bloquait le serveur plusieurs secondes dès 300 000 lignes.
    CREATE INDEX IF NOT EXISTS price_obs_tool_item ON price_obs_tool (league, item_id, status, ts);
  `);
  // Ajouts du 03/12/2026 : ce dont l'outil a besoin (les clés d'avant ne servaient qu'aux prix), usage des données du jeu.
  const cols = new Set(db.prepare('PRAGMA table_info(api_keys)').all().map((c) => c.name));
  if (!cols.has('scope')) db.exec("ALTER TABLE api_keys ADD COLUMN scope TEXT NOT NULL DEFAULT 'prices'");
  if (!cols.has('data_requests')) db.exec('ALTER TABLE api_keys ADD COLUMN data_requests INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('data_used')) db.exec('ALTER TABLE api_keys ADD COLUMN data_used INTEGER');
  // 04/12/2026 : poids d'une clé dans la médiane (1 à 10, 1 = une voix comme avant).
  if (!cols.has('weight')) db.exec('ALTER TABLE api_keys ADD COLUMN weight INTEGER NOT NULL DEFAULT 1');
  // 04/12/2026 : joueur de l'outil (empreinte seulement), pour les clés illimitées.
  // 07/12/2026 : droits cochés par un admin (liste, voir RIGHTS) à la place de la portée unique. Les clés d'avant
  // gardent ce qu'elles avaient : prices -> prices, data -> data, both -> prices,data. La colonne scope reste tenue à
  // jour (scopeOf) pour un retour en arrière.
  if (!cols.has('rights')) db.exec('ALTER TABLE api_keys ADD COLUMN rights TEXT');
  db.exec("UPDATE api_keys SET rights = CASE scope WHEN 'both' THEN 'prices,data' WHEN 'data' THEN 'data' ELSE 'prices' END WHERE rights IS NULL");
  // 07/12/2026 : journal des actions admin sur les clés (qui, quand, quelle clé, quoi).
  db.exec(`CREATE TABLE IF NOT EXISTS api_keys_log (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    at       INTEGER NOT NULL,
    admin_id TEXT,
    key_id   INTEGER NOT NULL,
    action   TEXT NOT NULL,
    detail   TEXT
  )`);
  if (!new Set(db.prepare('PRAGMA table_info(price_obs_tool)').all().map((c) => c.name)).has('player')) db.exec('ALTER TABLE price_obs_tool ADD COLUMN player TEXT');
}

// Purge des observations reçues il y a plus de KEEP_MS (30 jours) : rien ne s'en sert après 7 jours (MAX_AGE, prix
// et remise d'une clé ignorée) ni après 6 h (repêchage). Les ids croissent avec received_at : on retire par paquets de
// `chunk` lignes prises au début de la table (jamais un parcours complet), en rendant la main entre deux paquets.
// Renvoie (promesse) le nombre de lignes retirées.
const KEEP_MS = 30 * 86400000;
const PURGE_CHUNK = 5000;
function purgeOld(db, now = Date.now(), chunk = PURGE_CHUNK) {
  const del = db.prepare(`DELETE FROM price_obs_tool WHERE id IN (
    SELECT id FROM (SELECT id, received_at FROM price_obs_tool ORDER BY id LIMIT ?) WHERE received_at < ?)`);
  const cutoff = now - KEEP_MS;
  return new Promise((resolve, reject) => {
    let total = 0;
    const step = () => {
      try {
        const n = Number(del.run(chunk, cutoff).changes);
        total += n;
        if (n < chunk) resolve(total);
        else setImmediate(step);
      } catch (e) { reject(e); }
    };
    step();
  });
}

module.exports = function ({ db, L, rateLimit, HttpError, Accounts, readJson, itemName, idByName, currentPrices, invalidate }) {
  schema(db);
  // Purge au démarrage (un peu après, pour ne pas ralentir le lancement) puis une fois par jour.
  const purge = () => purgeOld(db).then((n) => { if (n) console.log(new Date().toISOString(), 'price_obs_tool : ' + n + ' observations de plus de 30 jours retirées'); },
    (e) => console.error(new Date().toISOString(), 'price_obs_tool purge', e.message));
  setTimeout(purge, 60000).unref();
  setInterval(purge, 86400000).unref();
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const who = (keyId) => 't:' + keyId;
  // Contributeur d'une observation : un joueur de l'outil seulement pour une clé illimitée qui l'a donné.
  const whoObs = (keyId, weight, player) => (weight === UNLIMITED && player ? who(keyId) + ':' + player : who(keyId));
  const playerHash = (keyId, player) => sha(keyId + ':' + player).slice(0, 16);
  const project = db.prepare(`INSERT INTO price_obs_anon (league, contributor, item_id, price, ts) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(league, contributor, item_id) DO UPDATE SET price = excluded.price, ts = excluded.ts WHERE excluded.ts > price_obs_anon.ts`);
  // Toutes les lignes d'une clé : « t:<clé> » et « t:<clé>:<joueur> ».
  const leaguesOf = (keyId) => db.prepare('SELECT DISTINCT league FROM price_obs_anon WHERE contributor = ? OR contributor LIKE ?').all(who(keyId), who(keyId) + ':%').map((r) => r.league);

  // Retire (ignorer) ou remet (ne plus ignorer) toutes les observations d'une clé dans les prix.
  function unproject(keyId) {
    const lgs = leaguesOf(keyId);
    db.prepare('DELETE FROM price_obs_anon WHERE contributor = ? OR contributor LIKE ?').run(who(keyId), who(keyId) + ':%');
    for (const lg of lgs) invalidate(lg);
  }
  function reproject(keyId) {
    const weight = db.prepare('SELECT weight FROM api_keys WHERE id = ?').get(keyId).weight;
    const rows = db.prepare("SELECT league, item_id, price, ts, player FROM price_obs_tool WHERE key_id = ? AND status = 'counted' AND ts > ? ORDER BY ts")
      .all(keyId, Date.now() - MAX_AGE);
    const lgs = new Set();
    for (const r of rows) { project.run(r.league, whoObs(keyId, weight, r.player), r.item_id, r.price, r.ts); lgs.add(r.league); }
    for (const lg of lgs) invalidate(lg);
  }

  // ---------- Demandes de clé (compte connecté, depuis /api) ----------
  const str = (v, max, field, re) => {
    const s = String(v ?? '').normalize('NFKC').replace(/[\u0000-\u001f<>]/g, '').trim();
    if (!s || s.length > max) throw new HttpError(400, `${field}: 1 to ${max} characters`);
    if (re && !re.test(s)) throw new HttpError(400, `${field}: invalid`);
    return s;
  };
  // rights : droits de la clé (cochés par un admin) ; scope : la même chose avec l'ancienne portée (prices, data, both, none).
  const mine = (userId) => db.prepare('SELECT id, tool, url, contact, sends, scope, rights, status, key_hint, created_at, decided_at, last_used FROM api_keys WHERE user_id = ? ORDER BY id DESC').all(userId)
    .map((r) => ({ id: r.id, tool: r.tool, url: r.url, contact: r.contact, sends: r.sends, rights: rightsOf(r), scope: scopeOf(rightsOf(r)), status: r.status, keyHint: r.key_hint, hasKey: !!r.key_hint, createdAt: r.created_at, decidedAt: r.decided_at, lastUsed: r.last_used }));

  function request(userId, body) {
    const tool = str(body.tool, 60, 'tool');
    const url = str(body.url, 200, 'url', /^https?:\/\/[^\s]+$/);
    const contact = str(body.contact, 60, 'contact');
    const sends = str(body.sends, 1000, 'sends');
    // Ce dont l'outil a besoin : rights (liste de RIGHTS) ou l'ancienne portée scope (prices, data, both). Sans l'un
    // ni l'autre (demandes faites avant le choix) : prix seulement, comme avant. Un admin peut ensuite changer les droits.
    let rights;
    if (body.rights != null) {
      if (!Array.isArray(body.rights) || !body.rights.length || body.rights.some((x) => !RIGHTS.includes(x))) throw new HttpError(400, `rights: a list of ${RIGHTS.join(', ')}`);
      rights = RIGHTS.filter((x) => body.rights.includes(x));
    } else {
      const scope = body.scope == null || body.scope === '' ? 'prices' : body.scope;
      if (!SCOPES.includes(scope)) throw new HttpError(400, 'scope: prices, data or both');
      rights = SCOPE_RIGHTS[scope];
    }
    const open = db.prepare("SELECT COUNT(*) n FROM api_keys WHERE user_id = ? AND status IN ('pending', 'active')").get(userId).n;
    if (open >= 3) throw new HttpError(429, 'at most 3 open key requests per account');
    db.prepare('INSERT INTO api_keys (user_id, tool, url, contact, sends, scope, rights, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(userId, tool, url, contact, sends, scopeOf(rights), rights.join(','), Date.now());
    return { requests: mine(userId) };
  }
  // Génère la clé d'une demande acceptée : renvoyée une seule fois, l'ancienne (s'il y en avait une) ne marche plus.
  function newKey(userId, id) {
    const r = db.prepare('SELECT status FROM api_keys WHERE id = ? AND user_id = ?').get(id, userId);
    if (!r) throw new HttpError(404, 'unknown key request');
    if (r.status !== 'active') throw new HttpError(403, 'key request not accepted');
    const key = 'tlic_' + crypto.randomBytes(32).toString('base64url');
    db.prepare('UPDATE api_keys SET key_hash = ?, key_hint = ? WHERE id = ?').run(sha(key), key.slice(0, 9), id);
    return { key };
  }

  // ---------- Admin ----------
  function adminList() {
    flushData();
    const counts = new Map(db.prepare('SELECT key_id, status, COUNT(*) n, MAX(received_at) last FROM price_obs_tool GROUP BY key_id, status').all()
      .reduce((m, r) => { const c = m.get(r.key_id) || {}; c[r.status] = r.n; m.set(r.key_id, c); return m; }, new Map()));
    return db.prepare('SELECT k.*, u.name AS user_name FROM api_keys k LEFT JOIN users u ON u.id = k.user_id ORDER BY k.status = \'pending\' DESC, k.id DESC').all()
      .map((r) => ({ id: r.id, user: r.user_name, tool: r.tool, url: r.url, contact: r.contact, sends: r.sends, rights: rightsOf(r), scope: scopeOf(rightsOf(r)), status: r.status, ignored: !!r.ignored, weight: r.weight,
        keyHint: r.key_hint, createdAt: r.created_at, decidedAt: r.decided_at, lastUsed: r.last_used, dataRequests: r.data_requests, dataUsed: r.data_used, observations: counts.get(r.id) || {} }));
  }
  // Journal des actions admin sur les clés (api_keys_log) : chaque action réussie, avec l'admin et le détail.
  const logAct = (adminId, id, action, detail) => db.prepare('INSERT INTO api_keys_log (at, admin_id, key_id, action, detail) VALUES (?, ?, ?, ?, ?)')
    .run(Date.now(), adminId == null ? null : String(adminId), id, action, detail == null ? null : JSON.stringify(detail));
  // action : accept, refuse, revoke, ignore, unignore, weight (value : le poids), right (value : { right, on }, un droit
  // de RIGHTS coché ou décoché sur la clé, pris en compte à la requête suivante de l'outil, sans nouvelle clé).
  function adminAct(id, action, value, adminId = null) {
    const r = db.prepare('SELECT status, ignored, scope, rights FROM api_keys WHERE id = ?').get(id);
    let detail = null;
    if (!r) throw new HttpError(404, 'unknown key request');
    const set = (status) => db.prepare('UPDATE api_keys SET status = ?, decided_at = ? WHERE id = ?').run(status, Date.now(), id);
    if (action === 'accept') { if (r.status === 'active') throw new HttpError(409, 'already active'); set('active'); }
    else if (action === 'refuse') { if (r.status !== 'pending') throw new HttpError(409, 'not pending'); set('refused'); }
    else if (action === 'revoke') { set('revoked'); db.prepare('UPDATE api_keys SET key_hash = NULL WHERE id = ?').run(id); }
    else if (action === 'ignore') { db.prepare('UPDATE api_keys SET ignored = 1 WHERE id = ?').run(id); unproject(id); }
    else if (action === 'unignore') { db.prepare('UPDATE api_keys SET ignored = 0 WHERE id = ?').run(id); reproject(id); }
    else if (action === 'weight') {
      if (!weightOk(value)) throw new HttpError(400, `weight: 0 (unlimited) or an integer from ${WEIGHT_MIN} to ${WEIGHT_MAX}`);
      db.prepare('UPDATE api_keys SET weight = ? WHERE id = ?').run(value, id);
      // Les lignes changent de forme entre illimité (une par joueur) et limité (une pour la clé) : on les refait.
      if (r.ignored) for (const lg of leaguesOf(id)) invalidate(lg);
      else { unproject(id); reproject(id); }
      detail = { weight: value };
    }
    else if (action === 'right') {
      const name = value && value.right, on = value && value.on;
      if (!RIGHTS.includes(name) || typeof on !== 'boolean') throw new HttpError(400, `right: { "right": ${RIGHTS.map((x) => `"${x}"`).join(' | ')}, "on": true | false }`);
      const before = rightsOf(r);
      const rights = RIGHTS.filter((x) => (x === name ? on : before.includes(x)));
      db.prepare('UPDATE api_keys SET rights = ?, scope = ? WHERE id = ?').run(rights.join(','), scopeOf(rights), id);
      detail = { right: name, on, rights };
    }
    else throw new HttpError(400, 'unknown action');
    logAct(adminId, id, action, detail);
    return { keys: adminList(), rights: RIGHTS };
  }

  // ---------- Envoi de prix ----------
  // Clé du header Authorization ; 401 sans clé, clé inconnue ou révoquée, 403 si elle ne sert pas à ça (need : prices
  // ou data ; any : toute clé active, pour créer des liens de builds, buildView.js). Le message ne répète jamais la clé.
  function keyOf(req, need = 'prices') {
    const h = String(req.headers.authorization || '');
    if (!h) throw new HttpError(401, 'api key required: Authorization: Bearer <key> (request one on https://tlicompanion.com/api)');
    const m = KEY_RE.exec(h);
    if (!m) throw new HttpError(401, 'invalid api key');
    const r = db.prepare('SELECT id, status, ignored, scope, rights, tool, weight FROM api_keys WHERE key_hash = ?').get(sha(m[1]));
    if (!r) throw new HttpError(401, 'invalid or revoked api key');
    if (r.status !== 'active') throw new HttpError(401, 'api key revoked');
    r.rights = rightsOf(r);
    if (need !== 'any' && !hasRight(r.rights, need)) throw new HttpError(403, `this key is not for ${need === 'data' ? 'game data' : 'prices'}: it does not have the "${need}" right. An admin can add it to this key, no new key needed: ask on https://tlicompanion.com/api`);
    return r;
  }
  // Données du jeu : null sans header Authorization (lecture ouverte) ; sinon la clé (erreur si fausse, révoquée ou
  // sans le droit data). L'usage est compté en mémoire et écrit au plus une fois par minute.
  const dataUse = new Map();
  function flushData() {
    if (!dataUse.size) return;
    const up = db.prepare('UPDATE api_keys SET data_requests = data_requests + ?, data_used = ? WHERE id = ?');
    for (const [id, u] of dataUse) up.run(u.n, u.at, id);
    dataUse.clear();
  }
  setInterval(flushData, 60000).unref();
  function dataKey(req) {
    if (!req.headers.authorization) return null;
    const k = keyOf(req, 'data');
    const u = dataUse.get(k.id) || { n: 0, at: 0 };
    u.n++; u.at = Date.now();
    dataUse.set(k.id, u);
    return k;
  }
  function check(o, now) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { reason: 'not an object' };
    for (const k of Object.keys(o)) if (!FIELDS.has(k)) return { reason: `unknown field "${k}"` };
    let id;
    if (o.itemId != null) {
      id = o.itemId;
      if (!Number.isInteger(id) || id <= 0 || id > 1e12) return { reason: 'itemId: positive integer' };
      if (!itemName(id)) return { reason: 'unknown itemId' };
    } else if (typeof o.name === 'string' && o.name.trim()) {
      const ids = idByName(o.name.trim());
      if (!ids.length) return { reason: 'unknown item name (exact English name, or use itemId)' };
      if (ids.length > 1) return { reason: 'ambiguous item name, use itemId' };
      id = ids[0];
    } else return { reason: 'itemId or name required' };
    const price = o.price;
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return { reason: 'price: number above 0 (FE)' };
    if (price > PRICE_MAX) return { reason: `price: at most ${PRICE_MAX} FE` };
    const qty = o.quantity == null ? 1 : o.quantity;
    if (!Number.isInteger(qty) || qty < 1 || qty > 1e6) return { reason: 'quantity: integer from 1 to 1000000' };
    if (typeof o.league !== 'string' || !L.isId(o.league)) return { reason: `league: one of ${L.list.map((l) => l.id).join(', ')}` };
    const ts = typeof o.observedAt === 'number' ? o.observedAt : typeof o.observedAt === 'string' ? Date.parse(o.observedAt) : NaN;
    if (!Number.isFinite(ts)) return { reason: 'observedAt: ISO date or milliseconds' };
    if (ts > now + FUTURE_SLACK) return { reason: 'observedAt: in the future' };
    if (ts < now - MAX_AGE) return { reason: 'observedAt: older than 7 days' };
    let rarity = null, affixes = null;
    if (o.rarity != null) {
      if (typeof o.rarity !== 'string' || !/^[A-Za-z][A-Za-z -]{0,19}$/.test(o.rarity)) return { reason: 'rarity: short text' };
      rarity = o.rarity.toLowerCase();
    }
    if (o.affixes != null) {
      if (!Array.isArray(o.affixes) || o.affixes.length > 16 || o.affixes.some((a) => typeof a !== 'string' || !a.trim() || a.length > 200)) return { reason: 'affixes: up to 16 texts of 200 characters' };
      if (o.affixes.length) affixes = JSON.stringify(o.affixes.map((a) => a.trim()));
    }
    let player = null;
    if (o.player != null) {
      if (typeof o.player !== 'string' || !o.player.trim() || o.player.length > PLAYER_MAX) return { reason: `player: 1 to ${PLAYER_MAX} characters` };
      player = o.player.trim();
    }
    return { id, price, qty, league: o.league, ts: Math.min(ts, now), rarity, affixes, player };
  }
  // Sources distinctes qui ont vu un prix proche de price pour un objet depuis since (voir RESCUE_*). Les clés mises de
  // côté ne confirment rien ; les observations d'outils refusées comptent (c'est tout l'intérêt : plusieurs outils qui
  // voient le même décollage).
  const nearApp = db.prepare('SELECT user_id AS s FROM price_obs WHERE league = ? AND item_id = ? AND ts > ? AND price BETWEEN ? AND ?');
  const nearAnon = db.prepare("SELECT contributor AS s FROM price_obs_anon WHERE league = ? AND item_id = ? AND ts > ? AND price BETWEEN ? AND ? AND contributor NOT LIKE 't:%'");
  const nearTool = db.prepare(`SELECT DISTINCT t.key_id, t.player, k.weight FROM price_obs_tool t JOIN api_keys k ON k.id = t.key_id
    WHERE t.league = ? AND t.item_id = ? AND t.ts > ? AND t.price BETWEEN ? AND ? AND t.status IN ('counted', 'outlier') AND k.ignored = 0`);
  function sourcesNear(league, id, price, since) {
    const a = [league, id, since, price / RESCUE_RATIO, price * RESCUE_RATIO];
    const s = new Set();
    for (const r of nearApp.all(...a)) s.add('u:' + r.s);
    for (const r of nearAnon.all(...a)) s.add('a:' + r.s);
    for (const r of nearTool.all(...a)) s.add(r.weight === UNLIMITED && r.player ? `k:${r.key_id}:${r.player}` : 'k:' + r.key_id);
    return s;
  }
  // Repêche les prix refusés récents des objets donnés (league|id) quand ils sont confirmés : statut counted et recopiés
  // dans price_obs_anon comme s'ils avaient été acceptés. Renvoie les ids repêchés ; lgs reçoit les ligues touchées.
  const outliersOf = db.prepare(`SELECT t.id, t.key_id, t.league, t.item_id, t.price, t.ts, t.player, k.weight FROM price_obs_tool t JOIN api_keys k ON k.id = t.key_id
    WHERE t.league = ? AND t.item_id = ? AND t.status = 'outlier' AND t.ts > ? AND k.ignored = 0 ORDER BY t.ts`);
  const markCounted = db.prepare("UPDATE price_obs_tool SET status = 'counted' WHERE id = ?");
  function rescue(items, now, lgs) {
    const since = now - RESCUE_WINDOW, done = new Set();
    for (const li of items) {
      const [league, id] = [li.slice(0, li.lastIndexOf('|')), +li.slice(li.lastIndexOf('|') + 1)];
      for (const r of outliersOf.all(league, id, since)) {
        if (sourcesNear(league, id, r.price, since).size < RESCUE_SOURCES) continue;
        markCounted.run(r.id);
        project.run(league, whoObs(r.key_id, r.weight, r.player), id, r.price, r.ts);
        lgs.add(league);
        done.add(r.id);
      }
    }
    return done;
  }
  // Médiane actuelle (et groupes lo / hi) d'un objet : sert à refuser les prix aberrants.
  function outlier(league, id, price) {
    const cur = currentPrices(league).prices[id];
    if (!cur || cur.n < OUTLIER_MIN_N) return null;
    const refs = [cur.price, cur.lo, cur.hi].filter((v) => v > 0);
    const near = refs.some((v) => price <= v * OUTLIER_RATIO && price >= v / OUTLIER_RATIO);
    return near ? null : cur.price;
  }
  async function submit(req) {
    const k = keyOf(req);
    rateLimit('tool:' + k.id, 60, 3600000);
    const body = await readJson(req);
    const list = Array.isArray(body) ? body : body && body.observations;
    if (!Array.isArray(list) || !list.length) throw new HttpError(400, 'observations: non-empty array');
    if (list.length > MAX_BATCH) throw new HttpError(413, `at most ${MAX_BATCH} observations per request`);
    const now = Date.now();
    const ins0 = db.prepare('INSERT INTO price_obs_tool (key_id, league, item_id, price, qty, ts, rarity, affixes, status, received_at, player) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const rejected = [];
    let accepted = 0, counted = 0, stored = 0, rescued = 0;
    const lgs = new Set();
    const items = new Set(); // league|id des prix comptés ou refusés de ce lot : repêchage
    const ownOut = new Map(); // id de ligne refusée de ce lot -> place dans rejected
    db.exec('BEGIN');
    try {
      list.forEach((o, index) => {
        const c = check(o, now);
        if (c.reason) { rejected.push({ index, reason: c.reason }); return; }
        const ph = c.player ? playerHash(k.id, c.player) : null; // jamais en clair
        const ins = { run: (...a) => ins0.run(...a, ph) };
        if (c.affixes) {
          ins.run(k.id, c.league, c.id, c.price, c.qty, c.ts, c.rarity, c.affixes, 'stored', now);
          accepted++; stored++;
          return;
        }
        items.add(c.league + '|' + c.id);
        // Clés illimitées : pas de filtre (outil de confiance ; « Ignorer » reste le filet de sécurité).
        const far = k.weight === UNLIMITED ? null : outlier(c.league, c.id, c.price);
        if (far != null) {
          const row = ins.run(k.id, c.league, c.id, c.price, c.qty, c.ts, c.rarity, null, 'outlier', now);
          ownOut.set(Number(row.lastInsertRowid), rejected.length);
          rejected.push({ index, itemId: c.id, reason: `outlier: too far from the current median (${far} FE)` });
          return;
        }
        ins.run(k.id, c.league, c.id, c.price, c.qty, c.ts, c.rarity, null, 'counted', now);
        if (!k.ignored) { project.run(c.league, whoObs(k.id, k.weight, ph), c.id, c.price, c.ts); lgs.add(c.league); }
        accepted++; counted++;
      });
      // Repêchage (ce lot et les prix refusés récents d'autres envois, sur les mêmes objets).
      const back = rescue(items, now, lgs);
      for (const id of back) {
        rescued++;
        if (!ownOut.has(id)) continue;
        rejected[ownOut.get(id)] = null; // prix de ce lot repêché tout de suite : compté
        accepted++; counted++;
      }
      for (let i = rejected.length - 1; i >= 0; i--) if (!rejected[i]) rejected.splice(i, 1);
      db.prepare('UPDATE api_keys SET last_used = ? WHERE id = ?').run(now, k.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    for (const lg of lgs) invalidate(lg);
    return { accepted, counted, stored, rejected, rescued };
  }

  return { request, mine, newKey, adminList, adminAct, submit, dataKey, flushData, anyKey: (req) => keyOf(req, 'any'), RIGHTS };
};
module.exports.toolCap = toolCap;
module.exports.schema = schema;
module.exports.purgeOld = purgeOld;
module.exports.KEEP_MS = KEEP_MS;
module.exports.isTool = isTool;
module.exports.WEIGHT_MIN = WEIGHT_MIN;
module.exports.WEIGHT_MAX = WEIGHT_MAX;
module.exports.UNLIMITED = UNLIMITED;
module.exports.OUTLIER_RATIO = OUTLIER_RATIO;
module.exports.MAX_BATCH = MAX_BATCH;
module.exports.SCOPES = SCOPES;
module.exports.RIGHTS = RIGHTS;
