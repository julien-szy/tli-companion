// Connexion Steam (OpenID 2.0, server/accounts.js) : un faux Steam (STEAM_OPENID) répond is_valid:true ou false à
// check_authentication. Nouveau compte, connexion au même compte, liaison au compte connecté, fusion, flux de l'app,
// et tout ce qui doit être refusé : claimed_id forgé, identity différente, op_endpoint ou return_to faux, champ en
// double, is_valid:false, state rejoué, nonce rejoué ou trop vieux, navigateur sans le cookie de départ.
// Serveur lancé sur une base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const NS = 'http://specs.openid.net/auth/2.0';
const BASE_URL = 'https://tlicompanion.com'; // baseUrl() du serveur pour un hôte qui n'est pas 127.0.0.1:8099
const sid = (n) => String(76561197960265728n + BigInt(n)); // SteamID64 (17 chiffres)
const idUrl = (n) => `https://steamcommunity.com/openid/id/${sid(n)}`;

(async () => {
  // ---- Faux Steam : check_authentication → is_valid selon la signature reçue ----
  const checks = [];
  // Faux Steam Web API (STEAM_API) : GetPlayerSummaries répond selon le SteamID demandé (voir PROFILES).
  const KEY = '0123456789ABCDEF0123456789ABCDEF';
  const summaries = [];
  const PROFILES = {
    [sid(20)]: { personaname: '  <b>Ｇａｌｅ</b>Runner\u0007 with a very long Steam name  ', avatarfull: 'https://avatars.steamstatic.com/abc123_full.jpg' },
    [sid(21)]: { personaname: 'Alice On Steam', avatarfull: 'https://avatars.steamstatic.com/alice_full.jpg' },
    [sid(22)]: { personaname: 'Evil', avatarfull: 'javascript:alert(1)' },
    [sid(23)]: { personaname: 'X', avatarfull: 'https://evil.example/a.jpg' },
  };
  const fake = http.createServer((req, res) => {
    if (req.url.startsWith('/ISteamUser/GetPlayerSummaries/v2/')) {
      const q = new URL(req.url, 'http://x').searchParams;
      summaries.push(q);
      const id = q.get('steamids');
      if (id === sid(24)) { res.writeHead(500); return res.end('down'); }
      if (id === sid(25)) return req.socket.destroy();
      if (id === sid(26)) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('not json'); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ response: { players: PROFILES[id] ? [{ steamid: id, ...PROFILES[id] }] : [] } }));
    }
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const p = new URLSearchParams(body);
      checks.push(p);
      const ok = req.method === 'POST' && p.get('openid.mode') === 'check_authentication' && p.get('openid.sig') === 'good-sig';
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(`ns:${NS}\nis_valid:${ok ? 'true' : 'false'}\n`);
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const OP = `http://127.0.0.1:${fake.address().port}/openid/login`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-steam-'));
  // Port libre donné par le système (un port au hasard peut tomber dans une plage réservée par Windows : EACCES).
  const port = await new Promise((r) => { const t = require('http').createServer(); t.listen(0, '127.0.0.1', () => { const p = t.address().port; t.close(() => r(p)); }); });
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', STEAM_OPENID: OP, STEAM_API: `http://127.0.0.1:${fake.address().port}`, STEAM_API_KEY: KEY }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);

    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
    const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
    const webSession = (userId) => {
      const t = crypto.randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(t), userId, 'web', Date.now(), Date.now() + 86400000);
      return t;
    };
    const newUser = (name) => {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at, named) VALUES (?, ?, ?, ?, 1)').run(id, name, sha(crypto.randomBytes(8).toString('hex')), Date.now());
      return { id, web: webSession(id) };
    };
    const userOfSteam = (n) => db.prepare('SELECT id FROM users WHERE steam_id = ?').get(sid(n));

    const base = `http://127.0.0.1:${port}`;
    const get = (p, cookie) => fetch(base + p, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 test', ...(cookie ? { Cookie: cookie } : {}) } });
    const setCookies = (r) => (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']);
    const cookieVal = (r, name) => { for (const c of setCookies(r)) { const m = new RegExp(`(?:^|, )${name}=([^;]*)`).exec(c); if (m) return m[1]; } return null; };

    // Début : /auth/steam → Steam, avec les bons paramètres et le cookie qui lie le state à ce navigateur.
    async function start(qs = 'next=/account', web) {
      const r = await get('/auth/steam?' + qs, web ? `tlic_s=${web}` : '');
      assert.strictEqual(r.status, 302, 'redirection vers Steam');
      const loc = new URL(r.headers.get('location'));
      assert.strictEqual(loc.origin + loc.pathname, OP, 'vers le point OpenID de Steam');
      const q = loc.searchParams;
      assert.deepStrictEqual([q.get('openid.ns'), q.get('openid.mode'), q.get('openid.realm'), q.get('openid.identity'), q.get('openid.claimed_id')],
        [NS, 'checkid_setup', BASE_URL, `${NS}/identifier_select`, `${NS}/identifier_select`], 'paramètres OpenID');
      const rt = new URL(q.get('openid.return_to'));
      assert.strictEqual(rt.origin + rt.pathname, BASE_URL + '/auth/steam/callback', 'adresse de retour');
      const bind = cookieVal(r, 'tlic_steam');
      assert.ok(bind && bind.length >= 40, 'cookie de liaison posé');
      assert.ok(setCookies(r).some((c) => /tlic_steam=.*HttpOnly.*SameSite=Lax/i.test(c)), 'cookie HttpOnly, SameSite=Lax');
      return { state: rt.searchParams.get('state'), returnTo: q.get('openid.return_to'), bind };
    }
    // Réponse de Steam (ce que le navigateur rapporte au callback).
    const nonce = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z') + crypto.randomBytes(6).toString('hex');
    const answer = (s, n, o = {}) => {
      const f = {
        'openid.ns': NS, 'openid.mode': 'id_res', 'openid.op_endpoint': OP, 'openid.claimed_id': idUrl(n), 'openid.identity': idUrl(n),
        'openid.return_to': s.returnTo, 'openid.response_nonce': nonce(), 'openid.assoc_handle': '1234567890',
        'openid.signed': 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle', 'openid.sig': 'good-sig', ...o,
      };
      const p = new URLSearchParams({ state: s.state });
      for (const [k, v] of Object.entries(f)) if (v != null) p.append(k, v);
      return p;
    };
    const callback = (s, params, web, bind = s.bind) => get('/auth/steam/callback?' + params, [bind != null ? `tlic_steam=${bind}` : '', web ? `tlic_s=${web}` : ''].filter(Boolean).join('; '));
    const me = async (web) => (await get('/api/me', `tlic_s=${web}`)).json();

    // ---- Statut ----
    assert.strictEqual((await (await get('/api/auth/status')).json()).steam, true, 'Steam annoncé');

    // ---- Nouveau compte ----
    let s = await start('next=/b');
    let r = await callback(s, answer(s, 1));
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.get('location'), '/b', 'retour à la page demandée');
    const web1 = cookieVal(r, 'tlic_s');
    assert.ok(web1, 'connecté');
    assert.strictEqual(cookieVal(r, 'tlic_steam'), '', 'cookie de liaison effacé');
    const u1 = userOfSteam(1);
    assert.ok(u1, 'compte créé avec ce SteamID64');
    let p = await me(web1);
    assert.deepStrictEqual([p.userId, p.steam, p.google, p.discord, p.named], [u1.id, true, false, false, false], 'profil : Steam lié, pseudo à choisir');
    assert.ok(/^Player-/.test(p.name), 'pseudo par défaut');
    const last = checks[checks.length - 1];
    assert.strictEqual(last.get('openid.mode'), 'check_authentication', 'Steam a vérifié la réponse');
    assert.strictEqual(last.get('openid.claimed_id'), idUrl(1), 'les champs reçus sont envoyés tels quels');
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(u1.id);
    assert.deepStrictEqual([row.google_sub, row.discord_id, row.discord_name, row.avatar], [null, null, null, null], 'rien d\'autre que le SteamID64');

    // Même Steam, plus tard : même compte.
    s = await start();
    r = await callback(s, answer(s, 1));
    assert.strictEqual(r.headers.get('location'), '/account');
    assert.strictEqual((await me(cookieVal(r, 'tlic_s'))).userId, u1.id, 'reconnexion au même compte');
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM users WHERE steam_id IS NOT NULL').get().n, 1, 'pas de doublon');

    // ---- Liaison au compte connecté ----
    const alice = newUser('alice');
    s = await start('next=/account', alice.web);
    r = await callback(s, answer(s, 2), alice.web);
    assert.strictEqual(r.headers.get('location'), '/account?linked=steam', 'message « Steam lié »');
    assert.strictEqual(userOfSteam(2).id, alice.id, 'Steam lié au compte d\'alice');
    p = await me(alice.web);
    assert.deepStrictEqual([p.name, p.steam], ['alice', true], 'pseudo gardé, Steam lié');

    // ---- Fusion : bob connecté lie le Steam du compte u1 (avec un build) → u1 fusionné dans bob ----
    const bob = newUser('bob');
    db.prepare('INSERT INTO account_builds (id, user_id, name, origin, build, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('ab1', u1.id, 'Build u1', 'planner', '{}', Date.now(), Date.now());
    s = await start('next=/account', bob.web);
    r = await callback(s, answer(s, 1), bob.web);
    assert.strictEqual(r.headers.get('location'), '/account?linked=steam');
    assert.strictEqual(userOfSteam(1).id, bob.id, 'Steam passé sur bob');
    assert.strictEqual(db.prepare('SELECT 1 FROM users WHERE id = ?').get(u1.id), undefined, 'ancien compte supprimé');
    assert.strictEqual(db.prepare('SELECT user_id FROM account_builds WHERE id = ?').get('ab1').user_id, bob.id, 'contenu déplacé');
    assert.strictEqual((await me(web1)).userId, bob.id, "sessions de l'ancien compte passées sur bob (mergeUsers)");

    // Le compte connecté a déjà un autre Steam : il le garde (pas d'écrasement), l'autre compte est fusionné dedans.
    s = await start('next=/account', bob.web);
    r = await callback(s, answer(s, 2), bob.web);
    assert.strictEqual(userOfSteam(1).id, bob.id, 'bob garde son Steam');
    assert.strictEqual(userOfSteam(2), undefined, "le Steam d'alice ne se pose pas par-dessus");
    assert.strictEqual(db.prepare('SELECT 1 FROM users WHERE id = ?').get(alice.id), undefined, 'alice fusionnée dans bob (comme Discord)');

    // ---- Flux de l'app ----
    const st = await (await fetch(base + '/api/auth/app/start?provider=steam', { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0 test' } })).json();
    assert.ok(/^\/auth\/steam\?app=/.test(st.url), 'l\'app ouvre /auth/steam');
    s = await start(st.url.split('?')[1]);
    r = await callback(s, answer(s, 4));
    assert.strictEqual(r.headers.get('location'), '/account?linked=app');
    assert.ok(cookieVal(r, 'tlic_s'), 'connecté aussi sur le site');
    const poll = await (await get('/api/auth/app/poll?code=' + encodeURIComponent(st.code))).json();
    assert.ok(poll.token && poll.userId === userOfSteam(4).id, 'l\'app reçoit son jeton');

    // ---- Refus ----
    const before = () => db.prepare('SELECT COUNT(*) n FROM users').get().n;
    const refused = async (label, mk, expect = '/account?error=steam') => {
      const n0 = before();
      const c0 = checks.length;
      const s2 = await start();
      const rr = await mk(s2);
      assert.strictEqual(rr.status, 302, label);
      assert.strictEqual(rr.headers.get('location'), expect, label);
      assert.strictEqual(cookieVal(rr, 'tlic_s'), null, label + ' : pas de session');
      assert.strictEqual(before(), n0, label + ' : pas de compte créé');
      return checks.length - c0;
    };
    assert.strictEqual(await refused('claimed_id forgé', (x) => callback(x, answer(x, 9, { 'openid.claimed_id': 'https://evil.example/openid/id/76561197960265737', 'openid.identity': 'https://evil.example/openid/id/76561197960265737' }))), 0, 'Steam pas même interrogé');
    await refused('claimed_id en http', (x) => callback(x, answer(x, 9, { 'openid.claimed_id': `http://steamcommunity.com/openid/id/${sid(9)}`, 'openid.identity': `http://steamcommunity.com/openid/id/${sid(9)}` })));
    await refused('claimed_id trop court', (x) => callback(x, answer(x, 9, { 'openid.claimed_id': 'https://steamcommunity.com/openid/id/123', 'openid.identity': 'https://steamcommunity.com/openid/id/123' })));
    await refused('identity différente', (x) => callback(x, answer(x, 9, { 'openid.identity': idUrl(10) })));
    assert.strictEqual(await refused('op_endpoint faux', (x) => callback(x, answer(x, 9, { 'openid.op_endpoint': 'https://evil.example/openid/login' }))), 0);
    await refused('return_to d\'un autre site', (x) => callback(x, answer(x, 9, { 'openid.return_to': x.returnTo.replace(BASE_URL, 'https://evil.example') })));
    await refused('return_to avec un autre state', async (x) => {
      const other = await start();
      return callback(x, answer(x, 9, { 'openid.return_to': other.returnTo }));
    });
    await refused('return_to non signé', (x) => callback(x, answer(x, 9, { 'openid.signed': 'signed,op_endpoint,claimed_id,identity,response_nonce,assoc_handle' })));
    await refused('ns faux', (x) => callback(x, answer(x, 9, { 'openid.ns': 'http://openid.net/signon/1.1' })));
    // Champ en double : vérifier la 1re valeur et faire signer la 2e (celle d'un compte de l'attaquant) ne doit pas marcher.
    assert.strictEqual(await refused('claimed_id en double', (x) => { const q = answer(x, 9); q.append('openid.claimed_id', idUrl(11)); return callback(x, q); }), 0);
    assert.strictEqual(await refused('is_valid:false', (x) => callback(x, answer(x, 9, { 'openid.sig': 'forged' }))), 1, 'Steam interrogé, réponse refusée');
    await refused('annulé sur Steam', (x) => callback(x, answer(x, 9, { 'openid.mode': 'cancel' })), '/account?error=cancelled');
    await refused('sans le cookie de départ (autre navigateur)', (x) => callback(x, answer(x, 9), null, null), '/account?error=expired');
    await refused('cookie de départ d\'un autre essai', async (x) => { const other = await start(); return callback(x, answer(x, 9), null, other.bind); }, '/account?error=expired');
    await refused('state inconnu', (x) => callback(x, answer({ ...x, state: 'nope' }, 9)), '/account?error=expired');
    await refused('nonce trop vieux', (x) => callback(x, answer(x, 9, { 'openid.response_nonce': nonce(Date.now() - 10 * 60000) })));
    await refused('nonce illisible', (x) => callback(x, answer(x, 9, { 'openid.response_nonce': 'abc' })));

    // State rejoué : la même réponse, une deuxième fois.
    s = await start();
    const q1 = answer(s, 12);
    r = await callback(s, q1);
    assert.ok(cookieVal(r, 'tlic_s'), '1re fois acceptée');
    const n0 = before();
    r = await callback(s, q1);
    assert.deepStrictEqual([r.headers.get('location'), cookieVal(r, 'tlic_s')], ['/account?error=expired', null], 'state rejoué refusé');
    // Nonce rejoué avec un state neuf (même réponse signée de Steam, return_to recopié) : refusé aussi.
    const s2 = await start();
    const q2 = new URLSearchParams(q1);
    q2.set('state', s2.state);
    r = await callback(s2, q2);
    assert.deepStrictEqual([r.headers.get('location'), cookieVal(r, 'tlic_s')], ['/account?error=steam', null], 'réponse rejouée refusée');
    q2.set('openid.return_to', s2.returnTo); // même nonce, return_to ajusté (la signature ne tiendrait plus, mais on refuse avant)
    const c0 = checks.length;
    const s3 = await start();
    q2.set('state', s3.state); q2.set('openid.return_to', s3.returnTo);
    r = await callback(s3, q2);
    assert.deepStrictEqual([r.headers.get('location'), checks.length - c0], ['/account?error=steam', 0], 'nonce déjà vu : refusé sans interroger Steam');
    assert.strictEqual(before(), n0, 'pas de compte créé par un rejeu');

    // ---- Nom et avatar Steam (clé Steam Web API) ----
    assert.ok(summaries.length > 0 && summaries.every((q) => q.get('key') === KEY), 'clé envoyée à GetPlayerSummaries');
    // Nouveau compte : nom Steam nettoyé (NFKC, sans < >, 24 caractères) comme pseudo de départ, avatar gardé à part.
    s = await start();
    r = await callback(s, answer(s, 20));
    let pr = await me(cookieVal(r, 'tlic_s'));
    assert.deepStrictEqual([pr.name, pr.named, pr.steamName, pr.steamAvatar, pr.avatar],
      ['bGale/bRunner with a ver', false, 'bGale/bRunner with a ver', 'https://avatars.steamstatic.com/abc123_full.jpg', null], 'nom et avatar Steam');
    // Le joueur choisit son pseudo : une connexion Steam suivante ne l'écrase pas.
    db.prepare('UPDATE users SET name = ?, named = 1 WHERE id = ?').run('Mon pseudo', pr.userId);
    PROFILES[sid(20)].personaname = 'Renamed On Steam';
    s = await start();
    r = await callback(s, answer(s, 20));
    pr = await me(cookieVal(r, 'tlic_s'));
    assert.deepStrictEqual([pr.name, pr.steamName], ['Mon pseudo', 'Renamed On Steam'], 'pseudo choisi gardé, nom Steam à jour');
    // Compte connecté sans pseudo choisi (Player-…) qui lie Steam : prend le nom Steam ; avec un pseudo choisi : le garde.
    const dave = newUser('dave');
    db.prepare('UPDATE users SET named = 0, name = ? WHERE id = ?').run('Player-ABCD', dave.id);
    s = await start('next=/account', dave.web);
    await callback(s, answer(s, 21), dave.web);
    pr = await me(dave.web);
    assert.deepStrictEqual([pr.name, pr.steamName, pr.steamAvatar], ['Alice On Steam', 'Alice On Steam', 'https://avatars.steamstatic.com/alice_full.jpg'], 'liaison : nom Steam');
    // Avatar qui n'est pas une image de Steam : ignoré. Nom trop court : pseudo par défaut.
    s = await start();
    r = await callback(s, answer(s, 22));
    pr = await me(cookieVal(r, 'tlic_s'));
    assert.deepStrictEqual([pr.name, pr.steamAvatar], ['Evil', null], 'avatar javascript: refusé');
    s = await start();
    r = await callback(s, answer(s, 23));
    pr = await me(cookieVal(r, 'tlic_s'));
    assert.ok(/^Player-/.test(pr.name) && pr.steamName === null && pr.steamAvatar === null, "nom d'un caractère et avatar d'un autre site ignorés");
    // Steam Web API en panne (500, connexion coupée, réponse illisible) : connexion quand même, sans nom.
    for (const n of [24, 25, 26]) {
      s = await start();
      r = await callback(s, answer(s, n));
      assert.strictEqual(r.headers.get('location'), '/account', `Steam API en panne (${n}) : connexion quand même`);
      pr = await me(cookieVal(r, 'tlic_s'));
      assert.ok(pr.steam && /^Player-/.test(pr.name) && pr.steamName === null, `Steam API en panne (${n}) : pas de nom`);
    }
    // Fusion : le nom et l'avatar Steam suivent le SteamID.
    const erin = newUser('erin');
    s = await start('next=/account', erin.web);
    await callback(s, answer(s, 22), erin.web);
    pr = await me(erin.web);
    assert.deepStrictEqual([pr.name, pr.steam, pr.steamName], ['erin', true, 'Evil'], 'fusion : pseudo choisi gardé, nom Steam repris');
    assert.ok(!log.includes(KEY), "la clé n'apparaît jamais dans le journal du serveur");

    console.log('steam-login: OK');
  } finally {
    srv.kill();
    fake.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
