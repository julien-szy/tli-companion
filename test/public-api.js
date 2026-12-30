// API publique des prix (server/publicApi.js, server/priceTools.js), rouverte le 03/12/2026 : forme des réponses
// (bloc meta, objets, historique, sources), CORS * sur les prix seulement (les builds partagés restent réservés au
// site), règle des 3 joueurs (liste, objet, jours de l'historique), limite de 60 requêtes par minute et par IP, page
// /api servie. Écriture par les outils : demande de clé, admin (accepter, révoquer, mettre de côté), clé requise,
// validation de chaque observation, limite par clé, valeur aberrante, une clé = un joueur, poids limité des outils,
// poids par clé réglé par l'admin (médiane, plafond, clé ignorée, bornes), poids 0 = illimité (une voix par player).
// Une clé pour les deux API : droits cochés par un admin (prices, data ; migration des anciennes portées prices, data, both),
// données du jeu sans clé ou avec (401, 403, limite plus haute, usage compté) ; page /api (menu fixe des API, doc des données), lien API du menu Dev vers /api.
// Observations des outils : index du repêchage (plan de requête), purge après 30 jours. Ligues publiques
// (GET /api/public/v1/leagues : ligues visibles seulement, CORS *) et leur doc.
// Serveur lancé sur une base vide. Lancé par npm test.
const assert = require('assert');
const { tmpDir, openDb, cleanup } = require('./_tmp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { MIN_PLAYERS } = require('../server/publicApi');
const { toolCap, schema, purgeOld, KEEP_MS, RIGHTS } = require('../server/priceTools');

assert.strictEqual(MIN_PLAYERS, 3, 'au moins 3 joueurs');
assert.deepStrictEqual([0, 1, 2, 3, 4, 5].map((n) => toolCap(n)), [1, 1, 1, 2, 2, 3], 'outils : au plus la moitié des joueurs de l app, au moins 1');
assert.ok(toolCap(0) < MIN_PLAYERS, 'des outils seuls n atteignent jamais minPlayers');
// Clés avec un poids : jusqu'au poids le plus lourd, pas plus de voix que les joueurs de l'app, 2 au plus sans eux.
assert.deepStrictEqual([0, 1, 2, 3, 6, 20].map((n) => toolCap(n, 3)), [2, 2, 2, 3, 3, 10]);
assert.deepStrictEqual([0, 1, 6, 10, 30].map((n) => toolCap(n, 10)), [2, 2, 6, 10, 15]);
for (let w = 1; w <= 10; w++) assert.ok(toolCap(0, w) < MIN_PLAYERS, 'des outils seuls, même lourds, n atteignent jamais minPlayers');
for (let n = 0; n < 40; n++) assert.ok(toolCap(n + 1, 10) >= toolCap(n, 10), 'le plafond ne baisse pas quand l app a plus de joueurs');

(async () => {
  // Observations des outils (base en mémoire, même schéma) : le repêchage passe par l'index (league, item_id, status,
  // ts), jamais par un parcours de toute la table ; la purge retire ce qui a plus de 30 jours, par paquets.
  {
    const { DatabaseSync } = require('node:sqlite');
    const mem = new DatabaseSync(':memory:');
    mem.exec("CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('u')");
    schema(mem);
    schema(mem); // relancé au démarrage : rien ne casse
    mem.exec("INSERT INTO api_keys (user_id, tool, url, contact, sends, status, created_at) VALUES ('u', 't', 'u', 'c', 's', 'active', 0)");
    const plan = (sql, ...a) => mem.prepare('EXPLAIN QUERY PLAN ' + sql).all(...a).map((r) => r.detail).join(' ; ');
    const out = plan(`SELECT t.id FROM price_obs_tool t JOIN api_keys k ON k.id = t.key_id
      WHERE t.league = ? AND t.item_id = ? AND t.status = 'outlier' AND t.ts > ? AND k.ignored = 0 ORDER BY t.ts`, 'ss14', 1, 0);
    assert.match(out, /SEARCH t USING INDEX price_obs_tool_item \(league=\? AND item_id=\? AND status=\? AND ts>\?\)/, 'repêchage : index ' + out);
    assert.ok(!/SCAN t/.test(out), 'repêchage : pas de parcours complet');
    const near = plan(`SELECT DISTINCT t.key_id FROM price_obs_tool t JOIN api_keys k ON k.id = t.key_id
      WHERE t.league = ? AND t.item_id = ? AND t.ts > ? AND t.price BETWEEN ? AND ? AND t.status IN ('counted', 'outlier') AND k.ignored = 0`, 'ss14', 1, 0, 1, 2);
    assert.match(near, /USING INDEX price_obs_tool_item/, 'sources proches : index ' + near);
    const now = Date.now(), DAY = 86400000;
    const ins = mem.prepare("INSERT INTO price_obs_tool (key_id, league, item_id, price, qty, ts, status, received_at) VALUES (1, 'ss14', 7, 1, 1, ?, 'counted', ?)");
    for (let i = 0; i < 250; i++) { const at = now - (40 - i * 0.04) * DAY; ins.run(at, at); } // de 40 jours à 30,04 jours
    for (let i = 0; i < 30; i++) { const at = now - (29 - i) * DAY; ins.run(at, at); } // moins de 30 jours
    assert.strictEqual(await purgeOld(mem, now, 40), 250, 'purge : tout ce qui a plus de 30 jours, par paquets de 40');
    const left = mem.prepare('SELECT COUNT(*) n, MIN(received_at) m FROM price_obs_tool').get();
    assert.strictEqual(left.n, 30, 'purge : le reste est gardé');
    assert.ok(now - left.m < KEEP_MS);
    assert.strictEqual(await purgeOld(mem, now, 40), 0, 'purge : rien de plus la deuxième fois');
    mem.close();
  }
  // Droits des clés (07/12/2026) : une base d'avant (portée unique, sans colonne rights) est migrée sans rien perdre :
  // prices -> [prices], data -> [data], both -> [prices, data] ; relancer le schéma ne change plus rien.
  {
    assert.deepStrictEqual(RIGHTS, ['prices', 'data']);
    const { DatabaseSync } = require('node:sqlite');
    const old = new DatabaseSync(':memory:');
    old.exec(`CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('u');
      CREATE TABLE api_keys (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, tool TEXT NOT NULL, url TEXT NOT NULL,
        contact TEXT NOT NULL, sends TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', ignored INTEGER NOT NULL DEFAULT 0,
        key_hash TEXT UNIQUE, key_hint TEXT, created_at INTEGER NOT NULL, decided_at INTEGER, last_used INTEGER,
        scope TEXT NOT NULL DEFAULT 'prices', data_requests INTEGER NOT NULL DEFAULT 0, data_used INTEGER, weight INTEGER NOT NULL DEFAULT 1)`);
    const ins = old.prepare("INSERT INTO api_keys (user_id, tool, url, contact, sends, status, scope, created_at) VALUES ('u', ?, 'u', 'c', 's', 'active', ?, 0)");
    for (const sc of ['prices', 'data', 'both']) ins.run(sc, sc);
    schema(old);
    const rows = () => old.prepare('SELECT tool, rights, scope FROM api_keys ORDER BY id').all().map((r) => [r.tool, r.rights, r.scope]);
    assert.deepStrictEqual(rows(), [['prices', 'prices', 'prices'], ['data', 'data', 'data'], ['both', 'prices,data', 'both']], 'migration des portées');
    old.exec("UPDATE api_keys SET rights = 'data', scope = 'data' WHERE tool = 'prices'");
    schema(old);
    assert.deepStrictEqual(rows()[0], ['prices', 'data', 'data'], 'relancé : les droits cochés ne sont pas écrasés');
    assert.ok(old.prepare("SELECT 1 FROM sqlite_master WHERE name = 'api_keys_log'").get(), 'journal des actions admin');
    old.close();
    // Page admin : une traduction de chaque droit dans les 4 langues.
    const page = fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'admin-api-keys.js'), 'utf8');
    const AK = new Function(page.slice(0, page.indexOf('const rtt')) + 'return AK;')();
    for (const lg of ['en', 'fr', 'ru', 'zh']) {
      for (const r of RIGHTS) assert.ok(AK[lg].rt[r], `admin : droit ${r} traduit en ${lg}`);
      assert.ok(AK[lg].rights && AK[lg].rightsHelp, `admin : libellés des droits en ${lg}`);
    }
  }

  const dir = tmpDir('tli-public-api-');
  const port = 20000 + Math.floor(Math.random() * 20000);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
  try {
    // Prix : objet A vu par 3 joueurs (dont 3 le même jour), objet B par 2 seulement.
    const { DatabaseSync } = require('node:sqlite');
    const db = openDb(path.join(dir, 'tli.db'));
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'price_obs_tool_item'").get(), 'index du repêchage créé au démarrage');
    const A = 990001, B = 990002, now = Date.now(), DAY = 86400000;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(A, 'Test Sand', '/img/a.webp');
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(B, 'Rare Thing', null);
    const obs = db.prepare("INSERT INTO price_obs_anon (league, contributor, item_id, price, ts) VALUES ('ss14', ?, ?, ?, ?)");
    const hist = db.prepare("INSERT INTO price_hist (league, item_id, user_id, price, ts) VALUES ('ss14', ?, ?, ?, ?)");
    [['p1', 10], ['p2', 12], ['p3', 14]].forEach(([u, p], k) => { obs.run(u, A, p, now - 1000 * (k + 1)); hist.run(A, u, p, now - 1000 * (k + 1)); });
    hist.run(A, 'p1', 8, now - 3 * DAY); // jour avec un seul joueur : absent de l'historique
    [['p1', 50], ['p2', 60]].forEach(([u, p]) => { obs.run(u, B, p, now - 5000); hist.run(B, u, p, now - 5000); });
    // Objet C : 4 joueurs de l'app autour de 100 FE. Objet D : aucun joueur de l'app.
    const C = 990003, D = 990004;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(C, 'Tool Item', null);
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(D, 'Only Tools', null);
    [['p1', 95], ['p2', 100], ['p3', 105], ['p4', 110]].forEach(([u, p]) => { obs.run(u, C, p, now - 4000); hist.run(C, u, p, now - 4000); });
    // Objet G : 6 joueurs de l'app de 10 à 15 FE (médiane 12,5), pour le poids des clés.
    const G = 990007;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(G, 'Weighted Thing', null);
    [10, 11, 12, 13, 14, 15].forEach((p, k) => { obs.run('g' + k, G, p, now - 4000); hist.run(G, 'g' + k, p, now - 4000); });
    // Objet H : aucun joueur de l'app, pour les clés illimitées.
    const H = 990008;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(H, 'Toolkit Only', null);
    // Objet I : 3 joueurs de l'app à 30 FE, pour un vrai décollage de prix (repêchage des prix refusés).
    const I = 990009;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(I, 'Sudden Spike', null);
    ['p1', 'p2', 'p3'].forEach((u) => { obs.run(u, I, 30, now - 4000); hist.run(I, u, 30, now - 4000); });
    // Objet E : vu par 3 joueurs il y a 10 jours, plus rien depuis (dernier prix connu). Objet F : vu il y a 90 jours (trop vieux).
    const E = 990005, F = 990006;
    // Légendaires : GO vu par une personne il y a 20 jours, GN vu aujourd'hui, GX vu il y a 90 jours.
    const [GO, GN, GX] = Object.entries(require('../server/item_cats.json')).filter(([, c]) => c === 'gear').slice(0, 3).map(([id]) => +id);
    hist.run(GO, 'p1', 700, now - 20 * DAY); hist.run(GN, 'p1', 300, now - 20 * DAY); hist.run(GX, 'p1', 5, now - 90 * DAY);
    obs.run('p1', GN, 400, now - 5000); hist.run(GN, 'p1', 400, now - 5000);
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(E, 'Iron Test Nest', null);
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(F, 'Ancient Thing', null);
    [['p1', 2500], ['p2', 2900], ['p3', 5000]].forEach(([u, p], k) => hist.run(E, u, p, now - 10 * DAY - k * 3600000));
    hist.run(E, 'p1', 1000, now - 20 * DAY); // relevé plus ancien : pas dans le dernier prix connu
    hist.run(F, 'p1', 77, now - 90 * DAY);
    // Comptes : un admin, un développeur d'outil, un autre joueur.
    const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
    const users = {};
    for (const name of ['admin', 'dev', 'joe']) {
      const id = crypto.randomUUID(), web = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(crypto.randomBytes(8).toString('hex')), Date.now());
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      users[name] = { id, web };
    }
    fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [users.admin.id], adminIds: [users.admin.id] }));
    db.close();

    const base = `http://127.0.0.1:${port}`;
    const get = async (p, headers = {}, method = 'GET') => {
      const r = await fetch(base + p, { method, headers: { 'X-Forwarded-For': '10.1.0.1', ...headers }, redirect: 'manual' });
      const text = await r.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* pas du JSON */ }
      return { status: r.status, h: r.headers, json, text };
    };
    const checkMeta = (b) => {
      assert.strictEqual(b.source, 'TLI Companion');
      assert.strictEqual(b.sourceUrl, 'https://tlicompanion.com');
      assert.strictEqual(b.attribution, 'Prices: tlicompanion.com');
      assert.strictEqual(b.docs, 'https://tlicompanion.com/api');
      assert.strictEqual(b.currency, 'FE');
      assert.strictEqual(b.minPlayers, 3);
    };

    // Liste : CORS *, cache, meta, objet A seulement (B n'a que 2 joueurs).
    let r = await get('/api/public/v1/prices', { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*', 'CORS ouvert');
    assert.match(r.h.get('cache-control'), /public, max-age=600/);
    checkMeta(r.json);
    assert.ok(!Number.isNaN(Date.parse(r.json.updatedAt)));
    assert.deepStrictEqual(r.json.items.map((i) => i.id).sort(), [A, C, G, I], 'objet vu par moins de 3 joueurs absent');
    const a = r.json.items.find((i) => i.id === A);
    assert.deepStrictEqual(Object.keys(a).sort(), ['category', 'change24h', 'change7d', 'icon', 'id', 'name', 'players7d', 'price', 'sources', 'updatedAt'].sort());
    assert.deepStrictEqual(a.sources, { app: 3, tools: 0 }, 'provenance agrégée');
    assert.strictEqual(a.name, 'Test Sand');
    assert.strictEqual(a.icon, 'https://tlicompanion.com/img/a.webp', 'icône en adresse complète');
    assert.strictEqual(a.price, 12, 'médiane');
    assert.strictEqual(a.players7d, 3);
    assert.strictEqual(a.category, 'other');

    // Un objet : meta, historique par jour avec au moins 3 joueurs.
    r = await get(`/api/public/v1/prices/${A}?days=10`, { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    checkMeta(r.json);
    assert.strictEqual(r.json.id, A);
    assert.strictEqual(r.json.days, 10);
    assert.deepStrictEqual(r.json.sources, { app: 3, tools: 0 });
    assert.strictEqual(r.json.history.length, 1, 'jour à 1 joueur absent');
    assert.deepStrictEqual(Object.keys(r.json.history[0]).sort(), ['day', 'high', 'low', 'median', 'players']);
    assert.strictEqual(r.json.history[0].players, 3);
    assert.strictEqual(r.json.history[0].median, 12);
    assert.strictEqual(r.json.history[0].low, 10);
    assert.strictEqual(r.json.history[0].high, 14);
    assert.strictEqual((await get(`/api/public/v1/prices/${A}?days=999`)).json.days, 120, 'days plafonné à 120');
    assert.strictEqual((await get(`/api/public/v1/prices/${A}`)).json.days, 30, '30 jours par défaut');

    // Dernier prix connu : sur la page Prix du site seulement, jamais dans l'API publique.
    const site = { 'Sec-Fetch-Site': 'same-origin', 'User-Agent': 'Mozilla/5.0' };
    // App : prix actuels, et derniers prix connus des légendaires à part (« old »).
    {
      let key = '';
      try { key = require('../src/pricekey'); key = key.PRICE_KEY || key.KEY || key; } catch { /* sans clé : pas de contrôle */ }
      const v = require('../package.json').version;
      const sig = require('crypto').createHash('sha256').update(`${key}:${v}:${Math.floor(Date.now() / 86400000)}`).digest('hex').slice(0, 32);
      const app = await get('/api/prices?league=ss14', { 'X-TLI-Version': v, 'X-TLI-Key': sig });
      assert.strictEqual(app.status, 200, app.text);
      const p = app.json;
      assert.strictEqual(p.prices[GN].price, 400);
      assert.strictEqual(p.prices[GO], undefined, 'prix ancien absent des prix actuels');
      assert.deepStrictEqual([p.old[GO].price, p.old[GO].n], [700, 1]);
      assert.deepStrictEqual([p.old[GN], p.old[GX], p.old[E]], [undefined, undefined, undefined], 'récent, trop vieux, pas un légendaire');
    }
    r = await get('/api/prices/table', site);
    assert.strictEqual(r.status, 200, r.text);
    const e = r.json.items.find((i) => i.id === E);
    assert.ok(e, 'objet pas vu depuis 7 jours présent sur la page Prix');
    assert.strictEqual(e.stale, true);
    assert.strictEqual(e.price, 2900, 'médiane des relevés du dernier jour');
    assert.strictEqual(e.players, 0);
    assert.strictEqual(e.lastPlayers, 3);
    assert.deepStrictEqual([e.d1, e.d7], [null, null]);
    assert.ok(!r.json.items.some((i) => i.id === F), 'au-delà de 60 jours : absent');
    assert.ok(!r.json.items.find((i) => i.id === A).stale, 'objet coté : pas stale');
    assert.ok(!(await get('/api/public/v1/prices')).json.items.some((i) => i.id === E), 'API publique : pas de dernier prix connu');
    r = await get(`/api/prices/item/${E}`, site);
    assert.strictEqual(r.status, 200, r.text);
    assert.deepStrictEqual([r.json.price, r.json.stale, r.json.d1, r.json.d7], [2900, true, null, null], 'page de l objet : dernier prix connu');
    r = await get(`/api/prices/item/${A}`, site);
    assert.deepStrictEqual([r.json.price, r.json.stale], [12, false]);

    // Objet à 2 joueurs ou inconnu : 404 avec CORS (l'erreur reste lisible par l'autre site).
    r = await get(`/api/public/v1/prices/${B}`);
    assert.strictEqual(r.status, 404);
    assert.match(r.json.error, /fewer than 3 players/);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await get('/api/public/v1/prices/123456789')).status, 404);
    assert.strictEqual((await get('/api/public/v1/nope')).status, 404);

    // Pré-vol CORS et méthodes.
    r = await get('/api/public/v1/prices', { Origin: 'https://other.example' }, 'OPTIONS');
    assert.strictEqual(r.status, 204);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.match(r.h.get('access-control-allow-methods'), /GET/);
    assert.strictEqual((await get('/api/public/v1/prices', {}, 'PUT')).status, 405);
    assert.strictEqual((await get('/api/public/v1/prices', {}, 'POST')).status, 401, 'écriture : clé requise');

    // Builds partagés (JSON du TOB) : lecture toujours réservée au site (pas de CORS sur GET). Le pré-vol de cette
    // adresse sert seulement au retrait d'un lien de build par les outils (DELETE, buildView.js), jamais à GET.
    r = await get('/api/public/v1/builds/Abcdefgh', { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.h.get('access-control-allow-origin'), null, 'pas de CORS sur les builds');
    r = await get('/api/public/v1/builds/Abcdefgh', {}, 'OPTIONS');
    assert.strictEqual(r.status, 204);
    assert.ok(!/GET/.test(r.h.get('access-control-allow-methods') || ''), 'pré-vol sans GET');

    // Ligues publiques : sans clé, CORS *, ligues visibles et ligue par défaut ; les ligues masquées (ss15) jamais.
    r = await get('/api/public/v1/leagues', { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*', 'ligues : CORS ouvert');
    assert.match(r.h.get('cache-control'), /public, max-age=600/);
    checkMeta(r.json);
    assert.strictEqual(r.json.default, 'ss14');
    assert.strictEqual(r.json.defaultHc, 'ss14-hc');
    assert.deepStrictEqual(r.json.leagues, [
      { id: 'ss14', season: 14, hc: false, name: 'SS14 Tartarus' },
      { id: 'ss14-hc', season: 14, hc: true, name: 'SS14 Tartarus HC' },
    ]);
    assert.strictEqual(r.json.count, 2);
    assert.ok(!/ss15/i.test(r.text), 'ss15 reste caché');
    r = await get('/api/public/v1/leagues', { Origin: 'https://other.example', 'Access-Control-Request-Method': 'GET' }, 'OPTIONS');
    assert.strictEqual(r.status, 204);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await get('/api/public/v1/leagues', {}, 'POST')).status, 405);
    assert.strictEqual((await get('/api/public/v1/leagues')).status, 200, 'sans Origin ni User-Agent de navigateur (scripts)');

    // ---------- Écriture par les outils ----------
    let ipN = 0;
    const call = async (method, p, { user, key, body, headers = {} } = {}) => {
      const h = { 'X-Forwarded-For': `10.3.${(ipN >> 8) & 255}.${ipN++ & 255}`, 'User-Agent': 'Mozilla/5.0 test', ...headers };
      if (user) Object.assign(h, { Cookie: `tlic_s=${users[user].web}`, Origin: 'http://localhost:8099' });
      if (key) h.Authorization = `Bearer ${key}`;
      if (body !== undefined) h['Content-Type'] = 'application/json';
      const res = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* pas du JSON */ }
      return { status: res.status, h: res.headers, json, text };
    };
    const send = (key, observations) => call('POST', '/api/public/v1/prices', { key, body: { observations } });
    const iso = (ms = 0) => new Date(Date.now() - ms).toISOString();
    const item = async (id) => (await get('/api/public/v1/prices', { 'X-Forwarded-For': `10.4.0.${ipN++ & 255}` })).json.items.find((i) => i.id === id);

    // Clé requise.
    r = await call('POST', '/api/public/v1/prices', { body: { observations: [{ itemId: A, price: 12, league: 'ss14', observedAt: iso() }] } });
    assert.strictEqual(r.status, 401);
    assert.match(r.json.error, /api key required/);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await send('tlic_' + 'x'.repeat(43), [])).status, 401, 'clé inconnue');
    assert.strictEqual((await send('nope', [])).status, 401, 'clé mal formée');
    r = await get('/api/public/v1/prices', { Origin: 'https://other.example', 'Access-Control-Request-Method': 'POST' }, 'OPTIONS');
    assert.match(r.h.get('access-control-allow-headers'), /Authorization/);
    assert.match(r.h.get('access-control-allow-methods'), /POST/);

    // Demande de clé : compte connecté seulement, validée par un admin.
    const req = { tool: 'Market Bot', url: 'https://example.org/bot', contact: 'dev#1234', sends: 'Currency prices every hour' };
    assert.strictEqual((await call('POST', '/api/apikeys', { body: req })).status, 401, 'connexion requise');
    assert.strictEqual((await call('POST', '/api/apikeys', { user: 'dev', body: { ...req, url: 'javascript:alert(1)' } })).status, 400, 'lien invalide');
    r = await call('POST', '/api/apikeys', { user: 'dev', body: req });
    assert.strictEqual(r.status, 200, r.text);
    const id1 = r.json.requests[0].id;
    assert.strictEqual(r.json.requests[0].status, 'pending');
    assert.strictEqual((await call('POST', `/api/apikeys/${id1}/key`, { user: 'dev' })).status, 403, 'pas de clé avant acceptation');
    assert.strictEqual((await call('GET', '/api/admin/apikeys', { user: 'dev' })).status, 403, 'admin seulement');
    assert.strictEqual((await call('POST', `/api/admin/apikeys/${id1}`, { user: 'dev', body: { action: 'accept' } })).status, 403);
    const ids = [id1];
    for (const t of ['Tool Two', 'Tool Three']) ids.push((await call('POST', '/api/apikeys', { user: 'dev', body: { ...req, tool: t } })).json.requests[0].id);
    assert.strictEqual((await call('POST', '/api/apikeys', { user: 'dev', body: req })).status, 429, 'au plus 3 demandes ouvertes');
    r = await call('GET', '/api/admin/apikeys', { user: 'admin' });
    assert.strictEqual(r.json.keys.filter((k) => k.status === 'pending').length, 3);
    assert.strictEqual(r.json.keys[0].user, 'dev');
    for (const id of ids) assert.strictEqual((await call('POST', `/api/admin/apikeys/${id}`, { user: 'admin', body: { action: 'accept' } })).status, 200);
    assert.strictEqual((await call('POST', `/api/apikeys/${id1}/key`, { user: 'joe' })).status, 404, 'pas la demande d un autre');
    const keys = [];
    for (const id of ids) {
      r = await call('POST', `/api/apikeys/${id}/key`, { user: 'dev' });
      assert.match(r.json.key, /^tlic_[A-Za-z0-9_-]{43}$/);
      keys.push(r.json.key);
    }
    const [k1, k2, k3] = keys;
    r = await call('GET', '/api/apikeys', { user: 'dev' });
    assert.ok(r.json.requests.every((x) => x.status === 'active' && x.hasKey && /^tlic_/.test(x.keyHint)));
    for (const k of keys) {
      assert.ok(!r.text.includes(k), 'clé jamais renvoyée une deuxième fois');
      assert.ok(!(await call('GET', '/api/admin/apikeys', { user: 'admin' })).text.includes(k), 'ni à l admin');
    }

    // Validation de chaque observation, raison de chaque refus.
    r = await send(k1, [
      { itemId: A, price: 12.5, quantity: 50, league: 'ss14', observedAt: iso(60000) }, // 0 compté
      { itemId: 123456789, price: 1, league: 'ss14', observedAt: iso() }, // 1 inconnu
      { itemId: A, price: -1, league: 'ss14', observedAt: iso() }, // 2 prix négatif
      { itemId: A, price: 2e7, league: 'ss14', observedAt: iso() }, // 3 prix trop haut
      { itemId: A, price: 12, league: 'ss14', observedAt: iso(-3600000) }, // 4 futur
      { itemId: A, price: 12, league: 'ss14', observedAt: iso(8 * 86400000) }, // 5 trop vieux
      { itemId: A, price: 12, league: 'ss99', observedAt: iso() }, // 6 ligue inconnue
      { itemId: A, price: 12, league: 'ss14', observedAt: iso(), seller: 'x' }, // 7 champ inconnu
      { name: 'Test Sand', price: 12, league: 'ss14-hc', observedAt: Date.now() - 1000 }, // 8 nom exact, compté
      { name: 'test sand', price: 12, league: 'ss14', observedAt: iso() }, // 9 nom pas exact
      { itemId: C, price: 1000, league: 'ss14', observedAt: iso() }, // 10 aberrant (médiane ~100)
      { itemId: A, price: 900, league: 'ss14', observedAt: iso(), rarity: 'legendary', affixes: ['+229 Max Life'] }, // 11 gardé
      { itemId: A, price: 12, quantity: 0, league: 'ss14', observedAt: iso() }, // 12 quantité
      'nope', // 13
      { price: 12, league: 'ss14', observedAt: iso() }, // 14 ni id ni nom
    ]);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual(r.json.accepted, 3);
    assert.strictEqual(r.json.counted, 2);
    assert.strictEqual(r.json.stored, 1);
    const why = Object.fromEntries(r.json.rejected.map((x) => [x.index, x.reason]));
    assert.deepStrictEqual(Object.keys(why).map(Number), [1, 2, 3, 4, 5, 6, 7, 9, 10, 12, 13, 14]);
    assert.match(why[1], /unknown itemId/);
    assert.match(why[2], /price/);
    assert.match(why[3], /at most/);
    assert.match(why[4], /future/);
    assert.match(why[5], /older than 7 days/);
    assert.match(why[6], /league/);
    assert.match(why[7], /unknown field "seller"/);
    assert.match(why[9], /unknown item name/);
    assert.match(why[10], /outlier/);
    assert.match(why[12], /quantity/);
    assert.match(why[14], /itemId or name/);
    assert.strictEqual((await send(k1, [])).status, 400, 'lot vide');
    assert.strictEqual((await send(k1, Array.from({ length: 501 }, () => ({ itemId: A, price: 12, league: 'ss14', observedAt: iso() })))).status, 413, 'lot trop grand');

    // Lecture : provenance agrégée, une clé = un joueur.
    let x = await item(A);
    assert.deepStrictEqual(x.sources, { app: 3, tools: 1 }, 'une clé compte pour un');
    assert.strictEqual(x.players7d, 4);
    r = await get(`/api/public/v1/prices/${A}`, { 'X-Forwarded-For': '10.5.0.1' });
    assert.deepStrictEqual(r.json.sources, { app: 3, tools: 1 });
    assert.strictEqual(r.json.history[0].players, 3, 'historique : joueurs de l app seulement');
    await send(k1, [{ itemId: C, price: 120, league: 'ss14', observedAt: iso(5000) }, { itemId: C, price: 115, league: 'ss14', observedAt: iso(1000) }]);
    assert.deepStrictEqual((await item(C)).sources, { app: 4, tools: 1 }, 'deux prix de la même clé : une voix');
    await send(k2, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }]);
    await send(k3, [{ itemId: C, price: 119, league: 'ss14', observedAt: iso() }]);
    x = await item(C);
    assert.deepStrictEqual(x.sources, { app: 4, tools: 2 }, 'poids limité : au plus la moitié des joueurs de l app');
    assert.strictEqual(x.players7d, 6);
    // Outils seuls : jamais assez pour être listés.
    for (const k of keys) assert.strictEqual((await send(k, [{ itemId: D, price: 7, league: 'ss14', observedAt: iso() }])).json.counted, 1);
    assert.strictEqual(await item(D), undefined, 'objet vu seulement par des outils : absent');
    assert.strictEqual((await get(`/api/public/v1/prices/${D}`, { 'X-Forwarded-For': '10.5.0.2' })).status, 404);

    // L'admin met de côté toutes les observations d'une clé, puis les remet.
    assert.strictEqual((await call('POST', `/api/admin/apikeys/${id1}`, { user: 'admin', body: { action: 'ignore' } })).status, 200);
    assert.deepStrictEqual((await item(A)).sources, { app: 3, tools: 0 }, 'clé mise de côté');
    r = await send(k1, [{ itemId: A, price: 12, league: 'ss14', observedAt: iso() }]);
    assert.strictEqual(r.json.accepted, 1, 'envoi accepté (gardé)');
    assert.deepStrictEqual((await item(A)).sources, { app: 3, tools: 0 }, 'mais pas compté');
    await call('POST', `/api/admin/apikeys/${id1}`, { user: 'admin', body: { action: 'unignore' } });
    assert.deepStrictEqual((await item(A)).sources, { app: 3, tools: 1 }, 'clé remise');
    r = await call('GET', '/api/admin/apikeys', { user: 'admin' });
    const a1 = r.json.keys.find((k) => k.id === id1);
    assert.deepStrictEqual(a1.observations, { counted: 6, stored: 1, outlier: 1 });

    // Poids d'une clé (réglé par l'admin) : une observation d'une clé de poids w compte w fois dans la médiane.
    const weight = (id, value) => call('POST', `/api/admin/apikeys/${id}`, { user: 'admin', body: { action: 'weight', value } });
    const k2id = ids[1];
    assert.strictEqual((await call('GET', '/api/admin/apikeys', { user: 'admin' })).json.keys.find((k) => k.id === k2id).weight, 1, 'poids 1 par défaut');
    x = await item(G);
    assert.strictEqual(x.price, 12.5);
    assert.strictEqual((await send(k2, [{ itemId: G, price: 15, league: 'ss14', observedAt: iso() }])).json.counted, 1);
    x = await item(G);
    assert.strictEqual(x.price, 13, 'poids 1 : une voix (10 11 12 13 14 15 15)');
    assert.deepStrictEqual(x.sources, { app: 6, tools: 1 });
    for (const v of [11, 2.5, '3', null, -1, '0']) assert.strictEqual((await weight(k2id, v)).status, 400, `poids hors bornes refusé : ${v}`);
    assert.strictEqual((await call('POST', `/api/admin/apikeys/${k2id}`, { user: 'dev', body: { action: 'weight', value: 3 } })).status, 403, 'admin seulement');
    r = await weight(k2id, 3);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.json.keys.find((k) => k.id === k2id).weight, 3);
    x = await item(G);
    assert.strictEqual(x.price, 14, 'poids 3 : trois voix (10 11 12 13 14 15 15 15 15)');
    assert.deepStrictEqual(x.sources, { app: 6, tools: 3 });
    // Plafond : poids 10 mais 6 joueurs de l'app, donc 6 voix d'outils au plus.
    await weight(k2id, 10);
    x = await item(G);
    assert.deepStrictEqual(x.sources, { app: 6, tools: 6 }, 'plafond : pas plus de voix que les joueurs de l app');
    assert.strictEqual(x.price, 15);
    // Outils seuls, même lourds : jamais listés.
    assert.strictEqual(await item(D), undefined, 'objet vu seulement par des outils, même lourds : absent');
    // Clé de poids 10 mise de côté : ne compte plus du tout ; remise : son poids revient.
    await call('POST', `/api/admin/apikeys/${k2id}`, { user: 'admin', body: { action: 'ignore' } });
    x = await item(G);
    assert.deepStrictEqual(x.sources, { app: 6, tools: 0 }, 'clé ignorée : aucune voix');
    assert.strictEqual(x.price, 12.5);
    await call('POST', `/api/admin/apikeys/${k2id}`, { user: 'admin', body: { action: 'unignore' } });
    assert.deepStrictEqual((await item(G)).sources, { app: 6, tools: 6 });
    // Historique : joueurs de l'app seulement, quel que soit le poids.
    r = await get(`/api/public/v1/prices/${G}`, { 'X-Forwarded-For': '10.5.0.3' });
    assert.ok(r.json.history.every((h) => h.players <= 6), 'historique sans les outils');
    await weight(k2id, 1);
    assert.deepStrictEqual((await item(G)).sources, { app: 6, tools: 1 });

    // Poids 0 = illimité : une voix par joueur de l'outil (champ player, gardé haché), hors plafond.
    const P = (n) => 'toolkit-player-' + n;
    const sendH = (price, player) => send(k2, [{ itemId: H, price, league: 'ss14', observedAt: iso(), ...(player ? { player } : {}) }]);
    r = await send(k2, [{ itemId: H, price: 7, league: 'ss14', observedAt: iso(), player: 'x'.repeat(65) }, { itemId: H, price: 7, league: 'ss14', observedAt: iso(), player: 42 },
      { itemId: H, price: 7, league: 'ss14', observedAt: iso(), player: '  ' }]);
    assert.deepStrictEqual(r.json.rejected.map((x) => x.index), [0, 1, 2], 'player : texte de 1 à 64 caractères');
    assert.match(r.json.rejected[0].reason, /player/);
    for (const n of [1, 2, 3]) assert.strictEqual((await sendH(6 + n, P(n))).json.counted, 1);
    assert.strictEqual(await item(H), undefined, 'poids 1 : player ignoré, une seule voix, objet absent');
    r = await weight(k2id, 0);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.json.keys.find((k) => k.id === k2id).weight, 0);
    x = await item(H);
    assert.ok(x, 'clé illimitée avec 3 joueurs : prix publié sans joueur de l app');
    assert.deepStrictEqual(x.sources, { app: 0, tools: 3 });
    assert.strictEqual(x.price, 8);
    await sendH(10, P(1));
    await sendH(11, P(1));
    x = await item(H);
    assert.deepStrictEqual(x.sources, { app: 0, tools: 3 }, 'le même player : une seule voix (son dernier prix)');
    assert.strictEqual(x.price, 9, '8 9 11');
    await sendH(7);
    await sendH(7.5);
    x = await item(H);
    assert.deepStrictEqual(x.sources, { app: 0, tools: 4 }, 'sans player : une seule voix pour la clé');
    assert.deepStrictEqual((await item(G)).sources, { app: 6, tools: 1 }, 'G : clé sans player, une voix');
    await call('POST', `/api/admin/apikeys/${k2id}`, { user: 'admin', body: { action: 'ignore' } });
    assert.strictEqual(await item(H), undefined, 'clé illimitée ignorée : toutes ses lignes retirées');
    assert.deepStrictEqual((await item(G)).sources, { app: 6, tools: 0 });
    await call('POST', `/api/admin/apikeys/${k2id}`, { user: 'admin', body: { action: 'unignore' } });
    assert.deepStrictEqual((await item(H)).sources, { app: 0, tools: 4 }, 'remise : les joueurs reviennent');
    r = await get(`/api/public/v1/prices/${H}`, { 'X-Forwarded-For': '10.5.0.4' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.history.length, 0, 'historique : pas d outils');
    {
      const { DatabaseSync } = require('node:sqlite');
      const rdb = openDb(path.join(dir, 'tli.db'), { readOnly: true });
      const dump = JSON.stringify([rdb.prepare('SELECT * FROM price_obs_tool').all(), rdb.prepare('SELECT * FROM price_obs_anon').all()]);
      rdb.close();
      assert.ok(!dump.includes('toolkit-player'), 'player jamais gardé en clair');
    }
    assert.ok(!log.includes('toolkit-player'), 'ni dans les logs');
    // Clé illimitée : pas de filtre des prix aberrants (×30 la médiane : compté).
    r = await sendH(250, P(4));
    assert.deepStrictEqual([r.json.counted, r.json.rejected.length], [1, 0], 'clé illimitée : ×30 compté');
    assert.deepStrictEqual((await item(H)).sources, { app: 0, tools: 5 });
    await weight(k2id, 1);
    assert.strictEqual(await item(H), undefined, 'retour au poids 1 : une seule voix');
    assert.deepStrictEqual((await item(G)).sources, { app: 6, tools: 1 });

    // Vrai décollage : l'objet I passe de 30 à ~1 000 FE.
    const sendI = (key, price) => send(key, [{ itemId: I, price, league: 'ss14', observedAt: iso() }]);
    assert.strictEqual((await item(I)).price, 30);
    r = await sendI(k1, 900);
    assert.deepStrictEqual([r.json.counted, r.json.rejected.length], [0, 1], 'clé de poids 1 : ×30 refusé');
    assert.match(r.json.rejected[0].reason, /outlier/);
    for (let n = 0; n < 2; n++) assert.strictEqual((await sendI(k1, 900)).json.rejected.length, 1, 'une seule source qui se répète : toujours refusé');
    assert.strictEqual((await item(I)).price, 30);
    assert.strictEqual((await sendI(k2, 1100)).json.rejected.length, 1, 'deux sources : pas assez');
    assert.strictEqual((await item(I)).price, 30);
    // Troisième source : un joueur de l'app (sans compte) voit ~1 000 FE.
    r = await call('POST', '/api/prices/anon', { body: { anonId: crypto.randomUUID(), observations: [{ id: I, price: 1000, ts: Date.now() - 1000, league: 'ss14' }] } });
    assert.strictEqual(r.json.accepted, 1, r.text);
    assert.strictEqual((await item(I)).price, 30, 'pas encore repêché (au prochain envoi d un outil)');
    r = await sendI(k1, 950);
    assert.deepStrictEqual([r.json.counted, r.json.rejected.length], [1, 0], 'trois sources : le prix de ce lot est compté');
    assert.ok(r.json.rescued >= 2, 'et les prix refusés de k2 repêchés : ' + r.text);
    x = await item(I);
    assert.deepStrictEqual(x.sources, { app: 4, tools: 2 });
    assert.ok(x.price > 300, 'la médiane bouge : ' + x.price);

    // Limite par clé : 60 envois par heure (chaque requête vient d'une adresse différente).
    let n = 0;
    for (; n < 70; n++) if ((await send(k3, [{ itemId: C, price: 119, league: 'ss14', observedAt: iso() }])).status === 429) break;
    assert.strictEqual(n, 60 - 2, 'k3 avait déjà envoyé 2 fois : 429 à la 61e');
    assert.strictEqual((await send(k2, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }])).status, 200, 'les autres clés passent');

    // Clé révoquée : refusée.
    await call('POST', `/api/admin/apikeys/${id1}`, { user: 'admin', body: { action: 'revoke' } });
    r = await send(k1, [{ itemId: A, price: 12, league: 'ss14', observedAt: iso() }]);
    assert.strictEqual(r.status, 401);
    assert.match(r.json.error, /revoked/);
    assert.strictEqual((await call('GET', '/api/apikeys', { user: 'dev' })).json.requests.find((q) => q.id === id1).status, 'revoked');
    // Nouvelle clé générée : l'ancienne ne marche plus.
    const k2b = (await call('POST', `/api/apikeys/${ids[1]}/key`, { user: 'dev' })).json.key;
    assert.strictEqual((await send(k2, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }])).status, 401, 'ancienne clé remplacée');
    assert.strictEqual((await send(k2b, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }])).status, 200);
    for (const k of [...keys, k2b]) assert.ok(!log.includes(k), 'jamais de clé dans les logs');

    // Une clé pour les deux API : portée choisie à la demande (prices, data, both), sans portée = prices (demandes d'avant).
    assert.strictEqual((await call('GET', '/api/apikeys', { user: 'dev' })).json.requests.find((q) => q.id === ids[1]).scope, 'prices', 'sans portée : prix');
    assert.strictEqual((await call('POST', '/api/apikeys', { user: 'joe', body: { ...req, tool: 'Wiki', scope: 'everything' } })).status, 400, 'portée inconnue');
    const jd = (await call('POST', '/api/apikeys', { user: 'joe', body: { ...req, tool: 'Wiki', scope: 'data' } })).json.requests[0];
    const jb = (await call('POST', '/api/apikeys', { user: 'joe', body: { ...req, tool: 'Planner', scope: 'both' } })).json.requests[0];
    assert.deepStrictEqual([jd.scope, jb.scope], ['data', 'both']);
    for (const id of [jd.id, jb.id]) await call('POST', `/api/admin/apikeys/${id}`, { user: 'admin', body: { action: 'accept' } });
    const kData = (await call('POST', `/api/apikeys/${jd.id}/key`, { user: 'joe' })).json.key;
    const kBoth = (await call('POST', `/api/apikeys/${jb.id}/key`, { user: 'joe' })).json.key;
    // Prix : une clé « données » seule ne peut pas en envoyer ; « both » oui.
    r = await send(kData, [{ itemId: C, price: 100, league: 'ss14', observedAt: iso() }]);
    assert.strictEqual(r.status, 403);
    assert.match(r.json.error, /not for prices/);
    assert.strictEqual((await send(kBoth, [{ itemId: C, price: 100, league: 'ss14', observedAt: iso() }])).status, 200);
    // Données du jeu : ouvertes sans clé ; clé fausse 401, clé « prix » seule 403 (avec CORS), clé data ou both 200.
    const dget = (key, ipx = '10.7.0.1') => call('GET', '/api/data/v1/changes?limit=1', { key, headers: { 'X-Forwarded-For': ipx } });
    r = await fetch(base + '/api/data/v1', { method: 'OPTIONS' });
    assert.strictEqual(r.status, 204);
    assert.match(r.headers.get('access-control-allow-headers'), /Authorization/, 'préflight : Authorization permis');
    assert.strictEqual((await dget()).status, 200, 'sans clé');
    r = await dget('tlic_' + 'x'.repeat(43));
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    r = await dget(k2b);
    assert.strictEqual(r.status, 403);
    assert.match(r.json.error, /not for game data/);
    assert.strictEqual((await dget(kData)).status, 200);
    assert.strictEqual((await dget(kBoth)).status, 200);
    // Limite : 120 par minute et par IP sans clé ; avec une clé, comptée à la clé et 5 fois plus haute (même IP).
    let dn = 0;
    for (; dn < 130; dn++) if ((await dget(undefined, '10.7.0.2')).status === 429) break;
    assert.strictEqual(dn, 120, 'sans clé : 429 à la 121e');
    for (let i = 0; i < 130; i++) assert.strictEqual((await dget(kData, '10.7.0.2')).status, 200, `avec clé : requête ${i + 1}`);
    // L'admin voit la portée et l'usage des données (compté en mémoire, écrit à la lecture de la liste).
    r = await call('GET', '/api/admin/apikeys', { user: 'admin' });
    const ad = r.json.keys.find((k) => k.id === jd.id);
    assert.strictEqual(ad.scope, 'data');
    assert.strictEqual(ad.dataRequests, 131, '1 + 130 lectures avec la clé');
    assert.ok(ad.dataUsed > 0);
    assert.strictEqual(r.json.keys.find((k) => k.id === jb.id).scope, 'both');
    // Droits : rendus en liste (avec la portée d'avant pour compatibilité) ; la liste des droits possibles aussi.
    assert.deepStrictEqual(r.json.rights, ['prices', 'data']);
    assert.deepStrictEqual([ad.rights, r.json.keys.find((k) => k.id === jb.id).rights], [['data'], ['prices', 'data']]);
    assert.deepStrictEqual((await call('GET', '/api/apikeys', { user: 'joe' })).json.requests.find((q) => q.id === jd.id).rights, ['data']);
    // Demande avec une liste de droits (rights) au lieu de scope.
    r = await call('POST', '/api/apikeys', { user: 'dev', body: { ...req, tool: 'Lister', rights: ['data', 'prices'] } });
    assert.strictEqual(r.status, 200, r.text);
    assert.deepStrictEqual([r.json.requests[0].rights, r.json.requests[0].scope], [['prices', 'data'], 'both']);
    for (const bad of [[], ['prices', 'everything'], 'data']) assert.strictEqual((await call('POST', '/api/apikeys', { user: 'dev', body: { ...req, tool: 'Bad', rights: bad } })).status, 400, 'droits invalides : ' + JSON.stringify(bad));
    // L'admin coche un droit sur la clé existante : la même clé (« prix » seule, 403 jusque-là) lit les données tout
    // de suite ; décoché, 403 à nouveau. Le message dit qu'un admin peut l'ajouter, sans nouvelle clé.
    r = await dget(k2b);
    assert.strictEqual(r.status, 403);
    assert.match(r.json.error, /not for game data: .*"data" right.*admin can add it to this key, no new key needed/);
    const setRight = (id, right, on, user = 'admin') => call('POST', `/api/admin/apikeys/${id}`, { user, body: { action: 'right', value: { right, on } } });
    assert.strictEqual((await setRight(ids[1], 'data', true, 'dev')).status, 403, 'réservé aux admins');
    r = await setRight(ids[1], 'data', true);
    assert.strictEqual(r.status, 200, r.text);
    assert.deepStrictEqual(r.json.keys.find((k) => k.id === ids[1]).rights, ['prices', 'data']);
    assert.strictEqual(r.json.keys.find((k) => k.id === ids[1]).scope, 'both');
    assert.strictEqual((await dget(k2b)).status, 200, 'droit coché : même clé, données permises');
    assert.strictEqual((await send(k2b, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }])).status, 200, 'et toujours les prix');
    r = await setRight(ids[1], 'prices', false);
    assert.deepStrictEqual(r.json.keys.find((k) => k.id === ids[1]).rights, ['data']);
    r = await send(k2b, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }]);
    assert.strictEqual(r.status, 403, 'prix décoché : refusé');
    assert.match(r.json.error, /not for prices/);
    r = await setRight(ids[1], 'data', false);
    assert.deepStrictEqual([r.json.keys.find((k) => k.id === ids[1]).rights, r.json.keys.find((k) => k.id === ids[1]).scope], [[], 'none']);
    assert.strictEqual((await dget(k2b)).status, 403, 'aucun droit : données refusées');
    for (const bad of [{ right: 'everything', on: true }, { right: 'data', on: 'yes' }, null]) assert.strictEqual((await call('POST', `/api/admin/apikeys/${ids[1]}`, { user: 'admin', body: { action: 'right', value: bad } })).status, 400);
    assert.strictEqual((await setRight(999999, 'data', true)).status, 404);
    r = await setRight(ids[1], 'prices', true);
    assert.deepStrictEqual(r.json.keys.find((k) => k.id === ids[1]).rights, ['prices']);
    assert.strictEqual((await send(k2b, [{ itemId: C, price: 118, league: 'ss14', observedAt: iso() }])).status, 200, 'prix recoché');
    {
      // Journal : chaque action admin réussie, avec l'admin, la clé et le détail (les refus ne sont pas écrits).
      const { DatabaseSync } = require('node:sqlite');
      const rdb = openDb(path.join(dir, 'tli.db'), { readOnly: true });
      const lg = rdb.prepare("SELECT admin_id, action, detail FROM api_keys_log WHERE key_id = ? AND action = 'right' ORDER BY id").all(ids[1]);
      rdb.close();
      assert.deepStrictEqual(lg.map((x) => JSON.parse(x.detail).rights), [['prices', 'data'], ['data'], [], ['prices']]);
      assert.ok(lg.every((x) => x.admin_id), 'admin noté');
    }
    // Clé révoquée : 401 sur les données aussi.
    await call('POST', `/api/admin/apikeys/${jd.id}`, { user: 'admin', body: { action: 'revoke' } });
    assert.strictEqual((await dget(kData)).status, 401);
    for (const k of [kData, kBoth]) assert.ok(!log.includes(k), 'jamais de clé dans les logs');

    // Pages : admin des clés servie.
    assert.strictEqual((await get('/admin/api-keys')).status, 200);

    // Limite : 60 requêtes par minute et par IP, puis 429 (avec CORS) ; une autre IP passe encore.
    const ip = { 'X-Forwarded-For': '10.9.9.9' };
    for (let i = 0; i < 60; i++) assert.strictEqual((await get('/api/public/v1/prices', ip)).status, 200, `requête ${i + 1}`);
    r = await get('/api/public/v1/prices', ip);
    assert.strictEqual(r.status, 429);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await get('/api/public/v1/prices', { 'X-Forwarded-For': '10.9.9.10' })).status, 200);

    // Page de documentation servie (plus de renvoi vers l'accueil), lien dans le pied de page.
    r = await get('/api');
    assert.strictEqual(r.status, 200);
    assert.match(r.text, /Prices: tlicompanion\.com/);
    assert.match(r.text, /href="\/data"/);
    assert.match(r.text, /data-l="fr"/);
    assert.match(r.text, /<nav class="toc">.*href="#prices">Price API<\/a>.*href="#data">Game data API<\/a>.*href="#keys">Keys<\/a>.*href="#keyform">/, 'menu des API');
    for (const id of ['prices', 'data', 'keys', 'prices-fr', 'data-fr', 'keys-fr']) assert.match(r.text, new RegExp(`id="${id}"`), `ancre ${id}`);
    for (const p of ['/api/data/v1/search', '/api/data/v1/tables/', '/api/data/v1/changes', '/api/data/v1/download/', 'CC0', 'XD Inc.']) assert.ok(r.text.includes(p), `doc des données : ${p}`);
    assert.match(r.text, /href="#data">Game data API<\/a><a href="#data-send">Send corrections<\/a>/, 'menu : envoyer des corrections');
    for (const p of ['id="data-send"', 'id="data-send-fr"', 'POST /api/data/v1/proposals', 'GET /api/data/v1/proposals?mine=1', 'DELETE /api/data/v1/proposals/']) assert.ok(r.text.includes(p), `doc des corrections : ${p}`);
    // Ligues, réponse d'un envoi, exception de resolve, adresse d'une fiche /data.
    for (const id of ['leagues', 'leagues-fr']) assert.match(r.text, new RegExp(`id="${id}"`), `ancre ${id}`);
    assert.ok(r.text.includes('https://tlicompanion.com/api/public/v1/leagues'), 'doc : ligues publiques');
    assert.ok(!r.text.includes('<code>/api/leagues</code>'), 'doc : plus de renvoi vers /api/leagues (réservé au site)');
    assert.ok(r.text.includes('"rescued": 0'), 'doc : rescued dans l exemple');
    for (const w of ['counted', 'stored', 'rescued']) assert.ok((r.text.match(new RegExp(`<li><code>${w}</code>`, 'g')) || []).length === 2, `doc : ${w} expliqué (en, fr)`);
    assert.ok((r.text.match(/<code>405<\/code>[^<]*\(sauf <code>POST \/api\/data\/v1\/resolve<\/code>|<code>405<\/code>[^<]*\(except <code>POST \/api\/data\/v1\/resolve<\/code>/g) || []).length === 2, 'doc : 405 sauf resolve (en, fr)');
    assert.ok((r.text.match(/https:\/\/tlicompanion\.com\/data\?k=&lt;kind&gt;&amp;id=&lt;id&gt;/g) || []).length === 2, 'doc : adresse d une fiche /data (en, fr)');
    const layout = fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'layout.js'), 'utf8');
    assert.match(layout, /href="\/api"/, 'lien /api dans le pied de page');
    assert.match(layout, /class="devmenu">.*<a href="\/api">/, 'menu Dev : un seul lien API vers /api');
    assert.ok(!/href="\/api\/data\/v1"/.test(layout), 'plus de lien vers le JSON brut');
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'data-reviewers.js'), 'utf8'), /href="\/api#data"/, 'bouton des validateurs vers la doc');

    console.log('public-api : OK');
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
