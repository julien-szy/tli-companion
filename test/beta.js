// Programme bêta (server/beta.js) : codes d'invitation, accord obligatoire, accès au TOB, captures (nettoyées,
// privées, sans doublons), retours, admin, export, désinscription et suppression. Base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { cleanData } = require('../server/beta');

// ---------- Nettoyage des données (rien d'autre que ce qui est attendu) ----------
assert.strictEqual(cleanData('sheet', { values: { a: [1] } }), null, 'fiche trop courte refusée');
const sheet = cleanData('sheet', { values: { 'Total Life': [2270], 'Fire Resistance': [45], 'Total Main-Hand Attack Damage': [1, 2], X: ['oops'], Y: [3], Z: [4], W: [5, 6, 7] }, extra: 'jeté' });
assert.deepStrictEqual(Object.keys(sheet.values).sort(), ['Fire Resistance', 'Total Life', 'Total Main-Hand Attack Damage', 'W', 'Y', 'Z'].sort());
assert.deepStrictEqual(sheet.values.W, [5, 6], 'au plus 2 valeurs');
assert.ok(!('extra' in sheet));
assert.strictEqual(cleanData('dummy', { start: 10, end: 5 }), null);
assert.strictEqual(cleanData('dummy', { start: 1000, end: 31000, defense: 27988.08 }).durationS, 30);
assert.strictEqual(cleanData('run', { recountDps: -5 }).recountDps, null);
assert.strictEqual(cleanData('nope', {}), null);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-beta-'));
  const port = 22000 + Math.floor(Math.random() * 2000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const tok = () => crypto.randomBytes(32).toString('base64url');
  // Base créée par un premier démarrage, puis comptes ajoutés avant le vrai démarrage.
  // Fausse API Discord (OAuth, profil, serveurs, rôles) et faux webhook : le serveur y est branché par DISCORD_API.
  const GUILD = '1565490757790466280';
  const hooks = []; const roleCalls = []; const members = {}; const dIds = {};
  const mock = require('http').createServer((q, s2) => {
    let d = '';
    q.on('data', (c) => (d += c));
    q.on('end', () => {
      const who = String(q.headers.authorization || '').replace(/^Bearer tok-/, '');
      const json = (o, st = 200) => { s2.writeHead(st, { 'Content-Type': 'application/json' }); s2.end(JSON.stringify(o)); };
      if (q.url === '/hook') { hooks.push(JSON.parse(d)); return s2.end('ok'); }
      if (q.url === '/api/oauth2/token') { const code = new URLSearchParams(d).get('code'); return code === 'bad' ? json({ error: 'invalid_grant' }, 400) : json({ access_token: 'tok-' + code, expires_in: 604800 }); }
      if (q.url === '/api/users/@me') return dIds[who] ? json({ id: dIds[who], username: who, global_name: who.toUpperCase() }) : json({}, 401);
      if (q.url === '/api/users/@me/guilds') return json(members[who] ? [{ id: '42' }, { id: GUILD }] : [{ id: '42' }]);
      if (q.url.startsWith('/api/v10/guilds/')) { roleCalls.push(`${q.method} ${q.url} ${q.headers.authorization}`); return s2.end(); }
      json({}, 404);
    });
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const mockUrl = `http://127.0.0.1:${mock.address().port}`;
  const authCfg = { discordClientId: 'cid', discordClientSecret: 'csecret', discordBetaWebhook: mockUrl + '/hook' };
  fs.writeFileSync(path.join(dir, 'auth.local.json'), JSON.stringify(authCfg));
  const start = async () => {
    const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DISCORD_API: mockUrl + '/api' }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    srv.stdout.on('data', (d) => (log += d));
    srv.stderr.on('data', (d) => (log += d));
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    return srv;
  };
  let srv = await start();
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
    const users = {};
    for (const name of ['admin', 'alice', 'bob']) {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(tok()), Date.now());
      const web = tok(); const app = tok();
      for (const [t, kind] of [[web, 'web'], [app, 'app']]) db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(t), id, kind, Date.now(), Date.now() + 86400000);
      users[name] = { id, web, app };
    }
    fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [users.admin.id] }));
    const base = `http://127.0.0.1:${port}`;
    const site = (u) => ({ Cookie: `tlic_s=${u.web}`, 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099' });
    const appH = (u) => ({ Authorization: `Bearer ${u.app}`, 'X-TLI-Version': '9.9.9' });
    const call = async (method, p, headers, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
      return { status: r.status, json: await r.json().catch(() => ({})), location: r.headers.get('location') };
    };
    // Le TOB vu depuis le vrai domaine (le site local est toujours ouvert).
    // (fetch ne laisse pas changer Host : http.request.)
    const tob = (u) => new Promise((resolve, reject) => {
      require('http').get({ host: '127.0.0.1', port, path: '/builds/', headers: { ...site(u), Host: 'tlicompanion.com' } }, (res) => { res.resume(); resolve(res.statusCode === 302 ? 302 : 200); }).on('error', reject);
    });

    // Admin : profil, création de codes. Les autres : refusés.
    assert.strictEqual((await call('GET', '/api/me', site(users.admin))).json.admin, true);
    assert.strictEqual((await call('GET', '/api/me', site(users.alice))).json.admin, false);
    assert.strictEqual((await call('POST', '/api/admin/beta/invites', site(users.alice), { count: 1 })).status, 403);
    let r = await call('POST', '/api/admin/beta/invites', site(users.admin), { count: 2, days: 7, note: 'Discord #1' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const [code1, code2] = r.json.codes;
    assert.ok(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code1));
    assert.ok(!JSON.stringify(db.prepare('SELECT * FROM beta_invites').all()).includes(code1), 'code gardé haché seulement');

    // Avant la bêta : pas de TOB, pas de capture.
    assert.strictEqual(await tob(users.alice), 302);
    assert.strictEqual(await tob(users.admin), 200);
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'sheet', data: sheet })).status, 403);
    // Entrée : accord obligatoire, code valable une fois.
    assert.strictEqual((await call('POST', '/api/beta/join', site(users.alice), { code: code1 })).status, 400, 'sans accord');
    assert.strictEqual((await call('POST', '/api/beta/join', site(users.alice), { code: 'AAAA-AAAA', consent: true })).status, 400, 'mauvais code');
    r = await call('POST', '/api/beta/join', site(users.alice), { code: code1.toLowerCase(), consent: true });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    assert.strictEqual((await call('POST', '/api/beta/join', site(users.bob), { code: code1, consent: true })).status, 400, 'code déjà utilisé');
    const me = (await call('GET', '/api/me', site(users.alice))).json;
    assert.ok(me.beta && me.tob && !me.admin);
    assert.strictEqual(await tob(users.alice), 200, 'bêta-testeur : TOB ouvert');
    assert.strictEqual((await call('GET', '/api/beta/protocols', appH(users.alice))).json.protocols.length >= 3, true);
    assert.strictEqual((await call('GET', '/api/beta/protocols', appH(users.bob))).status, 403);

    // Captures : nettoyées, sans doublons, privées.
    r = await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'sheet', char: 'Alice#1', at: 1000, data: { values: sheet.values, secret: 'x' } });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const sheetId = r.json.id;
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'sheet', char: 'Alice#1', at: 2000, data: { values: sheet.values } })).json.duplicate, true, 'même fiche : doublon');
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'raw', data: {} })).status, 400);
    // Trop gros : refusé (le serveur coupe la connexion).
    assert.notStrictEqual(await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'sheet', data: { values: { log: 'x'.repeat(70000) } } }).then((x) => x.status, () => 413), 200);
    r = await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'dummy', char: 'Alice#1', at: 5000, protocolId: 'dummy-30s', runId: 'r1', data: { start: 5000, end: 35000, defense: 27988, samples: 30 } });
    const dummyId = r.json.id;
    r = await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'run', char: 'Alice#1', at: 36000, protocolId: 'dummy-30s', runId: 'r1', data: { recountDps: 68.6e9, settings: { skill: 'Corrosive Throw', dummyLevel: 85 }, captures: [dummyId, sheetId] } });
    assert.strictEqual(r.status, 200);
    let mine = (await call('GET', '/api/me/beta', site(users.alice))).json;
    assert.deepStrictEqual(mine.counts, { dummy: 1, run: 1, sheet: 1 });
    assert.strictEqual((await call('GET', `/api/me/beta/captures/${sheetId}`, site(users.alice))).json.data.secret, undefined);
    assert.strictEqual((await call('GET', `/api/me/beta/captures/${sheetId}`, site(users.bob))).status, 404, 'privé');

    // Retours.
    assert.strictEqual((await call('POST', '/api/beta/feedback', appH(users.alice), { kind: 'gap', message: '' })).status, 400);
    r = await call('POST', '/api/beta/feedback', appH(users.alice), { kind: 'gap', message: 'DPS du TOB 40 fois trop bas', captureId: dummyId, char: 'Alice#1' });
    const fbId = r.json.id;
    assert.strictEqual((await call('POST', '/api/beta/feedback', appH(users.bob), { kind: 'bug', message: 'hello' })).status, 403);

    // Admin : vue d'ensemble, réponse, export.
    const adm = (await call('GET', '/api/admin/beta', site(users.admin))).json;
    assert.strictEqual(adm.testers.length, 1);
    assert.strictEqual(adm.testers[0].note, 'Discord #1');
    assert.strictEqual(adm.feedback[0].captureId, dummyId);
    assert.strictEqual(adm.invites.filter((i) => !i.usedAt).length, 1);
    r = await call('PATCH', `/api/admin/beta/feedback/${fbId}`, site(users.admin), { status: 'seen', reply: 'Merci, on regarde' });
    assert.strictEqual(r.json.status, 'seen');
    mine = (await call('GET', '/api/me/beta', site(users.alice))).json;
    assert.strictEqual(mine.feedback[0].reply, 'Merci, on regarde');
    db.prepare("INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, 'Alice#1', 1601, 1, 'RecvMessage STT----GetPlayerData', ?)").run(users.alice.id, Date.now());
    db.prepare("INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, 'Bob#2', 1601, 1, 'RecvMessage STT----GetPlayerData', ?)").run(users.bob.id, Date.now());
    const exp = (await call('GET', '/api/admin/beta/export?since=0', appH(users.admin))).json;
    assert.strictEqual(exp.captures.length, 3);
    assert.strictEqual(exp.captures.find((c) => c.kind === 'run').data.recountDps, 68.6e9);
    assert.deepStrictEqual(exp.chars.map((c) => c.name), ['Alice#1'], 'personnages des testeurs seulement');
    assert.strictEqual((await call('GET', '/api/admin/beta/export', appH(users.alice))).status, 403);
    // Clé d'export : lecture de l'export seulement.
    const key = (await call('POST', '/api/admin/beta/export-key', site(users.admin))).json.key;
    const kh = { Authorization: `Bearer ${key}`, 'X-TLI-Version': '9.9.9' };
    assert.strictEqual((await call('GET', '/api/admin/beta/export?since=0', kh)).json.captures.length, 3);
    assert.strictEqual((await call('GET', '/api/admin/beta', kh)).status, 401, "seulement l'export avec la clé");
    assert.strictEqual((await call('GET', '/api/me', kh)).status, 401);
    assert.strictEqual((await call('POST', '/api/admin/beta/export-key', site(users.alice))).status, 403);
    await call('POST', '/api/admin/beta/export-key', site(users.admin));
    assert.strictEqual((await call('GET', '/api/admin/beta/export?since=0', kh)).status, 401, 'ancienne clé remplacée');

    // Désinscription : plus de bêta, plus de TOB, données effacées. Un admin peut aussi retirer un testeur.
    r = await call('POST', '/api/beta/join', site(users.bob), { code: code2, consent: true });
    assert.strictEqual(r.status, 200);
    r = await call('DELETE', '/api/me/beta', site(users.alice));
    assert.strictEqual(r.json.deleted, true);
    assert.strictEqual((await call('GET', '/api/me/beta', site(users.alice))).json.beta, false);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_captures WHERE user_id = ?').get(users.alice.id).n, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_feedback WHERE user_id = ?').get(users.alice.id).n, 0);
    assert.strictEqual(await tob(users.alice), 302);
    await call('POST', '/api/beta/captures', appH(users.bob), { kind: 'sheet', data: sheet });
    r = await call('DELETE', `/api/admin/beta/testers/${users.bob.id}`, site(users.admin));
    assert.strictEqual(r.json.removed, true);
    assert.strictEqual((await call('GET', '/api/me', site(users.bob))).json.beta, false);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_captures').get().n, 0);
    // Suppression du compte : données bêta et personnages partent aussi.
    const c3 = (await call('POST', '/api/admin/beta/invites', site(users.admin), {})).json.codes[0];
    await call('POST', '/api/beta/join', site(users.bob), { code: c3, consent: true });
    await call('POST', '/api/beta/feedback', appH(users.bob), { kind: 'idea', message: 'une idée' });
    r = await call('DELETE', '/api/me', site(users.bob), { confirm: 'DELETE' });
    assert.strictEqual(r.json.deleted, true);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_feedback').get().n, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM account_chars WHERE user_id = ?').get(users.bob.id).n, 0);
    // ---------- Connexion Discord ----------
    // Passe par /auth/discord (cookie = liaison au compte connecté) puis le retour de Discord avec ce code.
    const discordLogin = async (u, code, next = '/beta/apply') => {
      const h = u ? { Cookie: `tlic_s=${u.web}` } : {};
      const a = await fetch(`${base}/auth/discord?next=${encodeURIComponent(next)}`, { headers: h, redirect: 'manual' });
      const loc = new URL(a.headers.get('location'));
      assert.strictEqual(loc.host, 'discord.com');
      assert.strictEqual(loc.searchParams.get('scope'), 'identify guilds', 'pas d\'email demandé');
      const b2 = await fetch(`${base}/auth/discord/callback?code=${code}&state=${loc.searchParams.get('state')}`, { headers: h, redirect: 'manual' });
      return { location: b2.headers.get('location'), cookie: (b2.headers.get('set-cookie') || '').split(';')[0] };
    };
    assert.deepStrictEqual((await call('GET', '/api/auth/status', { 'User-Agent': 'Mozilla/5.0 test' })).json.discord, true);
    for (const name of ['carl', 'dana', 'eve', 'fred']) {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(tok()), Date.now());
      const web = tok(); const app = tok();
      for (const [t, kind] of [[web, 'web'], [app, 'app']]) db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(t), id, kind, Date.now(), Date.now() + 86400000);
      users[name] = { id, web, app };
      dIds[name] = String(100000 + Object.keys(dIds).length);
    }
    dIds.zed = '999999';
    // Connexion avec Discord sans compte : nouveau compte, connecté par cookie.
    let lg = await discordLogin(null, 'zed', '/account');
    assert.strictEqual(lg.location, '/account');
    const zedMe = (await call('GET', '/api/me', { Cookie: lg.cookie, 'User-Agent': 'Mozilla/5.0 test' })).json;
    assert.ok(zedMe.discord && zedMe.discordName === 'ZED (@zed)' && !zedMe.google);
    // Le même Discord lié ensuite depuis un autre compte (fred) : fusion, fred garde son compte et prend le Discord.
    lg = await discordLogin(users.fred, 'zed', '/account');
    assert.strictEqual(lg.location, '/account?linked=discord');
    const fredMe = (await call('GET', '/api/me', site(users.fred))).json;
    assert.ok(fredMe.discord && fredMe.discordName === 'ZED (@zed)');
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM users WHERE id = ?').get(zedMe.userId).n, 0, 'ancien compte Discord fusionné');
    assert.strictEqual((await discordLogin(null, 'bad')).location, '/account?error=discord');

    // ---------- Candidatures (Discord obligatoire) ----------
    const form = { mainClass: 'Erika', playtime: '20 h / semaine', plan: 'DPS au mannequin @everyone', agree: true, lang: 'fr' };
    assert.strictEqual((await call('POST', '/api/beta/apply', site(users.carl), { ...form, agree: false })).status, 400, 'accord obligatoire');
    assert.strictEqual((await call('POST', '/api/beta/apply', { 'User-Agent': 'Mozilla/5.0 test' }, form)).status, 401, 'connexion requise');
    assert.strictEqual((await call('POST', '/api/beta/apply', site(users.carl), form)).status, 428, 'Discord à lier');
    assert.deepStrictEqual((await call('POST', '/api/beta/discord-check', site(users.carl), {})).json, { linked: false });
    lg = await discordLogin(users.carl, 'carl');
    assert.strictEqual(lg.location, '/beta/apply', 'liaison : retour sur la candidature, même session');
    assert.strictEqual((await call('POST', '/api/beta/apply', site(users.carl), form)).status, 403, 'pas membre du serveur');
    members.carl = true; // « J'ai rejoint, vérifier à nouveau »
    assert.deepStrictEqual((await call('POST', '/api/beta/discord-check', site(users.carl), {})).json, { linked: true, name: 'CARL (@carl)', member: true });
    r = await call('POST', '/api/beta/apply', site(users.carl), { ...form, discord: 'tapé à la main : ignoré' });
    assert.strictEqual(r.json.application.status, 'pending');
    assert.strictEqual(r.json.application.discord, 'CARL (@carl)', 'pseudo Discord vérifié');
    assert.strictEqual((await call('GET', '/api/me', site(users.carl))).json.betaApply, 'pending');
    await new Promise((res) => setTimeout(res, 300));
    assert.strictEqual(hooks.length, 1, 'Discord prévenu');
    assert.ok(hooks[0].content.includes('CARL') && hooks[0].content.includes('/admin/beta'));
    assert.deepStrictEqual(hooks[0].allowed_mentions, { parse: [] }, 'aucune mention possible');
    assert.ok(!hooks[0].content.includes('@everyone'), '@everyone neutralisé');
    for (const n of ['dana', 'eve']) { members[n] = true; await discordLogin(users[n], n); }
    await call('POST', '/api/beta/apply', site(users.dana), form);
    let ad = (await call('GET', '/api/admin/beta', site(users.admin))).json;
    assert.deepStrictEqual(ad.applications.filter((a) => a.status === 'pending').map((a) => a.user).sort(), ['carl', 'dana']);
    assert.strictEqual(ad.applications.find((a) => a.user === 'dana').discord, 'DANA (@dana)');
    assert.strictEqual(ad.settings.webhook, true);
    assert.strictEqual((await call('POST', '/api/admin/beta/applications', site(users.carl), { action: 'accept', userIds: [users.carl.id] })).status, 403);
    // Accepter (en lot) : accès bêta, mais rien ne part sans l'accord de collecte. Rôle Discord : inactif par défaut.
    r = await call('POST', '/api/admin/beta/applications', site(users.admin), { action: 'accept', userIds: [users.carl.id] });
    assert.strictEqual(r.json.changed, 1);
    r = await call('POST', '/api/admin/beta/applications', site(users.admin), { action: 'refuse', userIds: [users.dana.id] });
    let pc = (await call('GET', '/api/me', site(users.carl))).json;
    assert.ok(pc.beta && pc.tob && !pc.betaConsent && pc.betaApply === 'accepted');
    assert.strictEqual(await tob(users.carl), 200);
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.carl), { kind: 'sheet', data: sheet })).status, 403, 'pas d\'envoi sans accord');
    assert.strictEqual((await call('POST', '/api/me/beta/consent', site(users.carl), {})).status, 400);
    assert.strictEqual((await call('POST', '/api/me/beta/consent', appH(users.carl), { consent: true })).status, 200);
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.carl), { kind: 'sheet', data: sheet })).status, 200);
    assert.strictEqual((await call('POST', '/api/me/beta/consent', site(users.dana), { consent: true })).status, 403, 'refusée : pas bêta');
    assert.strictEqual((await call('GET', '/api/me', site(users.dana))).json.betaApply, 'refused');
    assert.strictEqual((await call('POST', '/api/beta/apply', site(users.dana), form)).status, 429, 'pas de nouvelle candidature tout de suite');
    await new Promise((res) => setTimeout(res, 200));
    assert.strictEqual(roleCalls.length, 0, 'rôle Discord : rien sans configuration');
    // Rôle « Bêta » activé (bot) + places automatiques : acceptée dès la candidature, rôle donné.
    fs.writeFileSync(path.join(dir, 'auth.local.json'), JSON.stringify({ ...authCfg, discordBotToken: 'bot-secret', discordBetaRoleId: '777777', discordRoleSync: true }));
    const testers = (await call('GET', '/api/admin/beta', site(users.admin))).json.testers.length;
    assert.strictEqual((await call('PUT', '/api/admin/beta/settings', site(users.admin), { autoAccept: testers + 1 })).json.autoAccept, testers + 1);
    r = await call('POST', '/api/beta/apply', site(users.eve), form);
    assert.strictEqual(r.json.beta, true);
    assert.strictEqual((await call('GET', '/api/me', site(users.eve))).json.beta, true);
    await new Promise((res) => setTimeout(res, 300));
    assert.ok(hooks[hooks.length - 1].content.includes('automatiquement'));
    assert.deepStrictEqual(roleCalls, [`PUT /api/v10/guilds/${GUILD}/members/${dIds.eve}/roles/777777 Bot bot-secret`]);
    // Quitter la bêta efface aussi la candidature (et retire le rôle si la synchro est active).
    await call('DELETE', '/api/me/beta', site(users.eve));
    assert.strictEqual((await call('GET', '/api/me', site(users.eve))).json.betaApply, null);
    await new Promise((res) => setTimeout(res, 300));
    assert.ok(roleCalls[1].startsWith('DELETE '));
    mock.close();
    console.log('beta : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
