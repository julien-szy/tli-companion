// Programme bêta (server/beta.js, ouvert) : rejoindre = accord d'envoi obligatoire, inscrits en attente d'accord, accès au TOB,
// captures (nettoyées, privées, sans doublons), retours, admin, export, notification groupée, reprise des anciennes
// candidatures, connexion Discord, désinscription et suppression. Base vide. Lancé par npm test.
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
  // Fausse API Discord (OAuth, profil, rôles) et faux webhook : le serveur y est branché par DISCORD_API.
  const GUILD = '1565490757790466280';
  const hooks = []; const roleCalls = []; const dIds = {}; const asked = [];
  const mock = require('http').createServer((q, s2) => {
    let d = '';
    q.on('data', (c) => (d += c));
    q.on('end', () => {
      const who = String(q.headers.authorization || '').replace(/^Bearer tok-/, '');
      const json = (o, st = 200) => { s2.writeHead(st, { 'Content-Type': 'application/json' }); s2.end(JSON.stringify(o)); };
      if (q.url === '/hook') { hooks.push(JSON.parse(d)); return s2.end('ok'); }
      if (q.url === '/api/oauth2/token') { const code = new URLSearchParams(d).get('code'); return code === 'bad' ? json({ error: 'invalid_grant' }, 400) : json({ access_token: 'tok-' + code, expires_in: 604800 }); }
      if (q.url === '/api/users/@me') return dIds[who] ? json({ id: dIds[who], username: who, global_name: who.toUpperCase() }) : json({}, 401);
      asked.push(q.url);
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
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DISCORD_API: mockUrl + '/api', BETA_NOTIFY_GAP_MS: '700', BETA_OPEN: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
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
    for (const name of ['admin', 'alice', 'bob', 'carl', 'dana', 'eve', 'fred', 'gina', 'ivy']) {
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

    const me = async (u) => (await call('GET', '/api/me', site(u))).json;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    assert.strictEqual((await me(users.admin)).admin, true);
    assert.strictEqual((await me(users.alice)).admin, false);

    // Avant la bêta : pas de TOB, pas de capture, pas de protocoles.
    assert.strictEqual(await tob(users.alice), 302);
    assert.strictEqual(await tob(users.admin), 302); // PAGES_OFF : TOB désactivé, admins compris
    assert.strictEqual((await call('POST', '/api/beta/captures', appH(users.alice), { kind: 'sheet', data: sheet })).status, 403);
    assert.strictEqual((await call('GET', '/api/beta/protocols', appH(users.bob))).status, 403);
    // /beta/apply n'existe plus : redirection vers /beta.
    assert.strictEqual((await call('GET', '/beta/apply', { 'User-Agent': 'Mozilla/5.0 test' })).location, '/beta');

    // Rejoindre : connecté ET accord d'envoi des mesures (obligatoire) ; accès immédiat.
    assert.strictEqual((await call('POST', '/api/beta/join', { 'User-Agent': 'Mozilla/5.0 test' }, { consent: true })).status, 401, 'connexion requise');
    assert.strictEqual((await call('POST', '/api/beta/join', site(users.alice), {})).status, 400, 'accord obligatoire');
    assert.strictEqual((await call('POST', '/api/beta/join', site(users.alice), { consent: false })).status, 400, 'accord obligatoire');
    assert.strictEqual((await me(users.alice)).beta, false);
    let r = await call('POST', '/api/beta/join', site(users.alice), { consent: true });
    assert.deepStrictEqual(r.json, { beta: true, appLinked: true });
    let m = await me(users.alice);
    assert.ok(m.beta && m.betaConsent && !m.betaPending && m.tob && !m.admin);
    // TOB désactivé pour l'instant (PAGES_OFF dans server.js) : fermé à tout le monde, bêta-testeurs et admins compris.
    assert.strictEqual(await tob(users.alice), 302, 'bêta-testeur : TOB désactivé (PAGES_OFF)');
    assert.ok((await call('GET', '/api/beta/protocols', appH(users.alice))).json.protocols.length >= 3);
    assert.strictEqual((await call('POST', '/api/me/beta/consent', site(users.alice), {})).status, 400);
    assert.strictEqual((await call('POST', '/api/me/beta/consent', site(users.bob), { consent: true })).status, 403, 'pas inscrit');
    // Anciennes apps (2.1.x) : code + accord ; le code est ignoré.
    r = await call('POST', '/api/beta/join', appH(users.bob), { code: 'ABCD-1234', consent: true });
    assert.strictEqual(r.json.beta, true);
    assert.strictEqual((await call('POST', '/api/beta/apply', site(users.dana), { agree: true })).status, 404, 'plus d\'entrée sans accord');

    // Notification « nouveau bêta-testeur » : la première part tout de suite, les suivantes (< 1 min) sont groupées.
    await wait(300);
    assert.strictEqual(hooks.length, 1, 'alice tout de suite, bob en attente');
    assert.ok(hooks[0].content.includes('Nouveau bêta-testeur') && hooks[0].content.includes('alice') && hooks[0].content.includes('app reliée : oui'));
    assert.deepStrictEqual(hooks[0].allowed_mentions, { parse: [] }, 'aucune mention possible');
    // carl n'a jamais connecté l'app : « app reliée : non ».
    db.prepare("UPDATE users SET name = '@everyone' WHERE id = ?").run(users.carl.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND kind = 'app'").run(users.carl.id);
    r = await call('POST', '/api/beta/join', site(users.carl), { consent: true });
    assert.strictEqual(r.json.appLinked, false);
    assert.strictEqual((await call('GET', '/api/me/beta', site(users.carl))).json.appLinked, false);
    await wait(700);
    assert.strictEqual(hooks.length, 2, 'bob et carl dans un seul message');
    assert.ok(hooks[1].content.includes('2 nouveaux bêta-testeurs') && hooks[1].content.includes('bob') && hooks[1].content.includes('app reliée : non'));
    assert.ok(!hooks[1].content.includes('@everyone'), '@everyone neutralisé');
    assert.strictEqual((await call('GET', '/api/admin/beta', site(users.admin))).json.testers.find((x) => x.id === users.carl.id).appLinked, false);
    await call('DELETE', '/api/me/beta', site(users.carl));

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
    assert.strictEqual((await call('POST', '/api/beta/feedback', appH(users.dana), { kind: 'bug', message: 'hello' })).status, 403, 'pas testeur');

    // Admin : testeurs (avec accord ou non), réponse, export. Plus de candidatures, de places auto ni de codes.
    assert.strictEqual((await call('GET', '/api/admin/beta', site(users.alice))).status, 403);
    const adm = (await call('GET', '/api/admin/beta', site(users.admin))).json;
    assert.deepStrictEqual(adm.testers.map((x) => x.name).sort(), ['alice', 'bob']);
    assert.ok(adm.testers.every((x) => x.consentAt && x.appLinked));
    assert.deepStrictEqual(adm.pending, []);
    assert.strictEqual(adm.settings.webhook, true);
    assert.ok(!('applications' in adm) && !('invites' in adm) && !('autoAccept' in adm.settings));
    assert.strictEqual(adm.feedback[0].captureId, dummyId);
    assert.strictEqual((await call('POST', '/api/admin/beta/invites', site(users.admin), { count: 1 })).status, 404, 'plus de codes');
    assert.strictEqual((await call('PUT', '/api/admin/beta/settings', site(users.admin), { autoAccept: 5 })).status, 404, 'plus de places auto');
    r = await call('PATCH', `/api/admin/beta/feedback/${fbId}`, site(users.admin), { status: 'seen', reply: 'Merci, on regarde' });
    assert.strictEqual(r.json.status, 'seen');
    mine = (await call('GET', '/api/me/beta', site(users.alice))).json;
    assert.strictEqual(mine.feedback[0].reply, 'Merci, on regarde');
    db.prepare("INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, 'Alice#1', 1601, 1, 'RecvMessage STT----GetPlayerData', ?)").run(users.alice.id, Date.now());
    db.prepare("INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, 'Dana#2', 1601, 1, 'RecvMessage STT----GetPlayerData', ?)").run(users.dana.id, Date.now());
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

    // Retirer son accord = quitter la bêta : plus de TOB, données effacées. Un admin peut aussi retirer un testeur.
    assert.deepStrictEqual((await call('POST', '/api/me/beta/consent', appH(users.alice), { consent: false })).json, { consent: false, beta: false });
    assert.strictEqual((await call('GET', '/api/me/beta', site(users.alice))).json.beta, false);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_captures WHERE user_id = ?').get(users.alice.id).n, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_feedback WHERE user_id = ?').get(users.alice.id).n, 0);
    assert.strictEqual(await tob(users.alice), 302);
    await call('POST', '/api/beta/captures', appH(users.bob), { kind: 'sheet', data: sheet });
    r = await call('DELETE', `/api/admin/beta/testers/${users.bob.id}`, site(users.admin));
    assert.strictEqual(r.json.removed, true);
    assert.strictEqual((await me(users.bob)).beta, false);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_captures').get().n, 0);
    // Suppression du compte : données bêta et personnages partent aussi.
    await call('POST', '/api/beta/join', site(users.bob), { consent: true });
    await call('POST', '/api/beta/feedback', appH(users.bob), { kind: 'idea', message: 'une idée' });
    db.prepare("INSERT INTO account_chars (user_id, name, season_id, at, excerpt, updated_at) VALUES (?, 'Bob#2', 1601, 1, 'RecvMessage STT----GetPlayerData', ?)").run(users.bob.id, Date.now());
    r = await call('DELETE', '/api/me', site(users.bob), { confirm: 'DELETE' });
    assert.strictEqual(r.json.deleted, true);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_feedback').get().n, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM account_chars WHERE user_id = ?').get(users.bob.id).n, 0);

    // Inscrits sans accord (bêta ouverte d'avant, anciennes candidatures acceptées au démarrage) : plus d'accès tant
    // qu'ils n'ont pas accepté ; accepter rend l'accès, refuser retire seulement le statut bêta.
    db.prepare("INSERT INTO beta_applications (user_id, discord, status, created_at) VALUES (?, 'gina', 'pending', ?)").run(users.gina.id, Date.now());
    db.prepare('UPDATE users SET beta_at = ? WHERE id = ?').run(Date.now(), users.dana.id);
    db.prepare("INSERT INTO beta_feedback (user_id, kind, message, created_at, updated_at) VALUES (?, 'idea', 'ancienne idée', ?, ?)").run(users.dana.id, Date.now(), Date.now());
    srv.kill();
    await wait(300);
    srv = await start();
    for (const u of [users.gina, users.dana]) {
      m = await me(u);
      assert.ok(!m.beta && m.betaPending && !m.tob, 'en attente : pas d\'accès');
      assert.strictEqual(await tob(u), 302);
      assert.deepStrictEqual((await call('GET', '/api/me/beta', site(u))).json, { beta: false, pending: true });
      assert.strictEqual((await call('POST', '/api/beta/captures', appH(u), { kind: 'sheet', data: sheet })).status, 403);
    }
    const adp = (await call('GET', '/api/admin/beta', site(users.admin))).json;
    assert.deepStrictEqual(adp.pending.map((x) => x.name).sort(), ['dana', 'gina'], 'inscrits sans accord listés à part');
    assert.ok(!adp.testers.some((x) => x.id === users.gina.id));
    assert.ok(adp.pending.every((x) => x.appLinked && !x.discordLinked && x.since));
    assert.deepStrictEqual((await call('POST', '/api/me/beta/consent', site(users.gina), { consent: true })).json, { consent: true, beta: true });
    m = await me(users.gina);
    assert.ok(m.beta && !m.betaPending && m.tob);
    assert.deepStrictEqual((await call('POST', '/api/me/beta/consent', site(users.dana), { consent: false })).json, { consent: false, beta: false });
    m = await me(users.dana);
    assert.ok(!m.beta && !m.betaPending);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_feedback WHERE user_id = ?').get(users.dana.id).n, 1, 'refus : seulement le statut retiré');
    await wait(800);
    assert.ok(hooks[hooks.length - 1].content.includes('gina') && hooks[hooks.length - 1].content.includes("a accepté l'envoi"));

    // ---------- Contributeurs anonymes (« Aider le TOB » dans l'app, sans compte) ----------
    // Seulement depuis l'app : demande signée avec la clé de l'app (server/local/pricekey.js, si présente ici).
    const PK = (() => { try { return require('../server/local/pricekey'); } catch { return null; } })();
    const appSig = () => (PK ? { 'X-TLI-Key': sha(`${PK}:9.9.9:${Math.floor(Date.now() / 86400000)}`).slice(0, 32) } : {});
    const anonH = (id) => ({ 'X-TLI-Version': '9.9.9', 'X-TLI-Anon': id, ...appSig() });
    const A1 = tok(); const A2 = tok();
    hooks.length = 0;
    assert.strictEqual((await call('POST', '/api/beta/anon/join', anonH('court'), { consent: true })).status, 400, 'identifiant invalide');
    assert.strictEqual((await call('POST', '/api/beta/anon/join', anonH(A1), {})).status, 400, 'accord obligatoire');
    assert.strictEqual((await call('POST', '/api/beta/anon/captures', anonH(A1), { kind: 'sheet', data: sheet })).status, 403, 'pas d\'envoi sans accord');
    if (PK) {
      assert.strictEqual((await call('POST', '/api/beta/anon/join', { 'X-TLI-Version': '9.9.9', 'X-TLI-Anon': A1 }, { consent: true })).status, 403, 'pas depuis l\'app : refusé');
      assert.strictEqual((await call('POST', '/api/beta/anon/join', { 'User-Agent': 'Mozilla/5.0 test', 'X-TLI-Anon': A1 }, { consent: true })).status, 403, 'navigateur : refusé');
    }
    r = await call('POST', '/api/beta/anon/join', anonH(A1), { consent: true });
    assert.strictEqual(r.json.on, true);
    assert.ok(!JSON.stringify(db.prepare('SELECT * FROM beta_anon').all()).includes(A1), 'identifiant gardé haché seulement');
    r = await call('POST', '/api/beta/anon/captures', anonH(A1), { kind: 'sheet', char: 'Anon#1', at: 1000, data: { values: sheet.values } });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const anonSheet = r.json.id;
    assert.strictEqual((await call('POST', '/api/beta/anon/captures', anonH(A1), { kind: 'sheet', char: 'Anon#1', at: 2000, data: { values: sheet.values } })).json.duplicate, true);
    r = await call('POST', '/api/beta/anon/captures', anonH(A1), { kind: 'run', char: 'Anon#1', at: 3000, protocolId: 'dummy-30s', runId: 'r9', data: { recountDps: 1e9, captures: [anonSheet] } });
    assert.strictEqual(r.status, 200);
    assert.ok((await call('GET', '/api/beta/protocols', anonH(A1))).json.protocols.length >= 3, 'protocoles aussi pour l\'anonyme');
    assert.deepStrictEqual((await call('GET', '/api/beta/anon', anonH(A1))).json.counts, { run: 1, sheet: 1 });
    // Personnage à la connexion (même extrait que /api/me/chars pour un compte).
    const excerpt = '[2026.01.01-00.00.00:000][0]GameLog: Display: [Game] ----Socket RecvMessage STT----GetPlayerData----SynId = 1\n+player+Name [Anon#1]\n----Socket RecvMessage End----';
    assert.strictEqual((await call('PUT', '/api/beta/anon/chars', anonH(A2), { name: 'X', excerpt })).status, 403, 'pas de perso sans accord');
    assert.strictEqual((await call('PUT', '/api/beta/anon/chars', anonH(A1), { name: 'Anon#1', excerpt: 'pas un log' })).status, 400, 'extrait invalide');
    assert.deepStrictEqual((await call('PUT', '/api/beta/anon/chars', anonH(A1), { name: 'Anon#1', seasonId: 1601, at: 5000, excerpt })).json, { saved: true });
    assert.deepStrictEqual((await call('PUT', '/api/beta/anon/chars', anonH(A1), { name: 'Anon#1', seasonId: 1601, at: 6000, excerpt })).json, { saved: true }, 'mise à jour du même perso');
    assert.strictEqual((await call('GET', '/api/beta/anon', anonH(A1))).json.chars, 1);
    // Un deuxième contributeur, puis « Arrêter et effacer ».
    await call('POST', '/api/beta/anon/join', anonH(A2), { consent: true });
    await call('POST', '/api/beta/anon/captures', anonH(A2), { kind: 'sheet', data: sheet });
    await call('PUT', '/api/beta/anon/chars', anonH(A2), { name: 'Anon#2', excerpt });
    let ad = (await call('GET', '/api/admin/beta', site(users.admin))).json;
    assert.strictEqual(ad.anon.count, 2);
    assert.strictEqual(ad.anon.captures, 3);
    assert.ok(ad.anon.lastCapture && ad.anon.list.length === 2 && ad.anon.list[0].id.length === 8);
    assert.deepStrictEqual(ad.anon.list.map((x) => x.chars).sort(), [1, 1], 'persos reçus dans l\'admin');
    assert.ok(ad.anon.list.every((x) => x.lastChar), 'date du dernier perso');
    const ex = (await call('GET', '/api/admin/beta/export?since=0', appH(users.admin))).json;
    assert.strictEqual(ex.captures.filter((c) => c.anonymous).length, 3, 'mesures anonymes dans l\'export');
    assert.strictEqual(ex.chars.filter((c) => c.anonymous && c.excerpt === excerpt).length, 2, 'persos anonymes dans l\'export');
    assert.deepStrictEqual((await call('DELETE', '/api/beta/anon', anonH(A2))).json, { on: false, deleted: true });
    assert.strictEqual((await call('GET', '/api/beta/anon', anonH(A2))).json.on, false);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_anon_captures').get().n, 2, 'tout ce qui est lié à cet id est effacé');
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_anon_chars').get().n, 1, 'son perso aussi');
    await wait(800);
    assert.ok(hooks.some((h) => h.content.includes('nouveaux contributeurs anonymes') || h.content.includes('Nouveau contributeur anonyme')), 'webhook groupé');
    // Connexion ensuite : les mesures passent sur le compte, qui devient bêta-testeur (accord déjà donné), TOB ouvert.
    assert.strictEqual(await tob(users.ivy), 302);
    r = await call('POST', '/api/beta/anon/claim', { ...appH(users.ivy), ...anonH(A1) });
    assert.deepStrictEqual(r.json, { claimed: true, moved: 2, beta: true });
    m = await me(users.ivy);
    assert.ok(m.beta && m.betaConsent && m.tob);
    assert.strictEqual(await tob(users.ivy), 302); // PAGES_OFF : TOB désactivé sauf admins
    const ivyB = (await call('GET', '/api/me/beta', site(users.ivy))).json;
    assert.deepStrictEqual(ivyB.counts, { run: 1, sheet: 1 });
    const ivyRun = ivyB.captures.find((c) => c.kind === 'run');
    const ivySheet = ivyB.captures.find((c) => c.kind === 'sheet');
    assert.deepStrictEqual((await call('GET', `/api/me/beta/captures/${ivyRun.id}`, site(users.ivy))).json.data.captures, [ivySheet.id], 'liens du test suivis');
    assert.strictEqual((await call('GET', '/api/beta/anon', anonH(A1))).json.on, false, 'identifiant anonyme effacé');
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_anon').get().n, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM beta_anon_chars').get().n, 0, 'persos anonymes partis');
    const ivyChar = db.prepare('SELECT * FROM account_chars WHERE user_id = ? AND name = ?').get(users.ivy.id, 'Anon#1');
    assert.ok(ivyChar && ivyChar.excerpt === excerpt && ivyChar.at === 6000, 'perso rattaché au compte (« Mes persos »)');
    const ivyT = (await call('GET', '/api/admin/beta', site(users.admin))).json.testers.find((x) => x.id === users.ivy.id);
    assert.ok(ivyT.chars === 1 && ivyT.lastChar, 'persos du testeur dans l\'admin');
    assert.deepStrictEqual((await call('POST', '/api/beta/anon/claim', { ...appH(users.ivy), ...anonH(A1) })).json, { claimed: false });

    // ---------- Connexion Discord (méthode de connexion ; facultative pour la bêta) ----------
    // Passe par /auth/discord (cookie = liaison au compte connecté) puis le retour de Discord avec ce code.
    const discordLogin = async (u, code, next = '/beta') => {
      const h = u ? { Cookie: `tlic_s=${u.web}` } : {};
      const a = await fetch(`${base}/auth/discord?next=${encodeURIComponent(next)}`, { headers: h, redirect: 'manual' });
      const loc = new URL(a.headers.get('location'));
      assert.strictEqual(loc.host, 'discord.com');
      assert.strictEqual(loc.searchParams.get('scope'), 'identify', 'ni email ni liste des serveurs');
      const b2 = await fetch(`${base}/auth/discord/callback?code=${code}&state=${loc.searchParams.get('state')}`, { headers: h, redirect: 'manual' });
      return { location: b2.headers.get('location'), cookie: (b2.headers.get('set-cookie') || '').split(';')[0] };
    };
    assert.deepStrictEqual((await call('GET', '/api/auth/status', { 'User-Agent': 'Mozilla/5.0 test' })).json.discord, true);
    for (const name of ['eve', 'fred']) dIds[name] = String(100000 + Object.keys(dIds).length);
    dIds.zed = '999999';
    // Connexion avec Discord sans compte : nouveau compte, connecté par cookie.
    let lg = await discordLogin(null, 'zed', '/account');
    assert.strictEqual(lg.location, '/account');
    const zedMe = (await call('GET', '/api/me', { Cookie: lg.cookie, 'User-Agent': 'Mozilla/5.0 test' })).json;
    assert.ok(zedMe.discord && zedMe.discordName === 'ZED (@zed)' && !zedMe.google);
    // Le même Discord lié ensuite depuis un autre compte (fred) : fusion, fred garde son compte et prend le Discord.
    lg = await discordLogin(users.fred, 'zed', '/account');
    assert.strictEqual(lg.location, '/account?linked=discord');
    const fredMe = await me(users.fred);
    assert.ok(fredMe.discord && fredMe.discordName === 'ZED (@zed)');
    assert.strictEqual(db.prepare('SELECT COUNT(*) n FROM users WHERE id = ?').get(zedMe.userId).n, 0, 'ancien compte Discord fusionné');
    assert.strictEqual((await discordLogin(null, 'bad')).location, '/account?error=discord');
    lg = await discordLogin(users.eve, 'eve');
    assert.strictEqual(lg.location, '/beta', 'liaison : retour sur /beta, même session');
    assert.ok(!asked.some((u) => u.includes('guilds')), 'liste des serveurs jamais demandée');
    // Rôle « Bêta » (bot, inactif par défaut) : donné en rejoignant, retiré en quittant. Pseudo Discord dans la notification.
    await call('POST', '/api/beta/join', site(users.fred), { consent: true });
    await wait(800);
    assert.strictEqual(roleCalls.length, 0, 'rôle Discord : rien sans configuration');
    assert.ok(hooks[hooks.length - 1].content.includes('ZED'), 'pseudo Discord dans la notification');
    fs.writeFileSync(path.join(dir, 'auth.local.json'), JSON.stringify({ ...authCfg, discordBotToken: 'bot-secret', discordBetaRoleId: '777777', discordRoleSync: true }));
    r = await call('POST', '/api/beta/join', site(users.eve), { consent: true });
    assert.strictEqual(r.json.beta, true);
    await wait(300);
    assert.deepStrictEqual(roleCalls, [`PUT /api/v10/guilds/${GUILD}/members/${dIds.eve}/roles/777777 Bot bot-secret`]);
    await call('DELETE', '/api/me/beta', site(users.eve));
    await wait(300);
    assert.ok(roleCalls[1].startsWith('DELETE '));
    mock.close();
    console.log('beta : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
