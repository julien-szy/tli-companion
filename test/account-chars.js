// Personnages du jeu envoyés par l'app (/api/me/chars, voir server/accountChars.js et src/charcapture.js) :
// extrait du log gardé par l'app sur un faux log, puis routes du serveur sur une base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { CharCapture, charName } = require('../src/charcapture');

// ---------- Extrait gardé par l'app ----------
const block = (name, season, n) => [
  `[2026.11.30-10.0${n}.00:000][  0]GameLog: Display: [Game] RecvMessage STT----GetPlayerData`,
  '+player+Id [1]', `+player+Name [${name}]`, `+SeasonId [${season}]`, '+bag+wearItems+1+Index [1]',
  '----Socket RecvMessage End----',
];
const cc = new CharCapture();
let changes = 0;
cc.onChange = () => changes++;
for (const l of [
  'bruit avant',
  ...block('Alice#1', 1601, 1),
  '[x] ItemChange@ Update Id=5_aaaa-bb in PageId=-1 SlotId=3',
  '[x] ItemChange@ Update Id=5_cccc in PageId=100 SlotId=3', // pas l'équipement porté : ignoré
  'ligne sans rapport',
  ...block('Bob#2', 1631, 2),
  ...block('Alice#1', 1601, 3),
  '+ServantInfos+servantData', '+servantId [42]', '+starLevel [3]',
  ...block('Alice#1', 1601, 4),
]) cc.feed(l);
assert.strictEqual(charName(block('Zed#9', 1601, 1)), 'Zed#9');
assert.deepStrictEqual(cc.list().map((c) => [c.name, c.seasonId]).sort(), [['Alice#1', 1601], ['Bob#2', 1631]]);
const ex = cc.excerpt('Alice#1').split('\n');
assert.strictEqual(ex.filter((l) => l.includes('GetPlayerData')).length, 2, '2 dernières sessions seulement');
assert.ok(ex.includes('+servantId [42]') && ex.includes('+starLevel [3]'), 'étoiles des pactspirits gardées');
assert.ok(!ex.some((l) => /ItemChange|bruit|sans rapport|Bob#2/.test(l)), 'rien d\'autre (1re session sortie, autres persos, bruit)');
assert.ok(changes >= 5, 'prévient à chaque connexion et changement');
// Connexion sans groupe « +player » (le jeu coupe le bloc) : nom pris sur « _JoinFight Pseudo#1234:700 », ajouté au bloc.
const cut = new CharCapture();
for (const l of ['[x]TLLua: Display: [Game] SwitchBattleAreaUtil:_JoinFight Carl#77:700', '[2026.12.01-02.46.35:475][414]TLNetGame: Display: [Game] ----Socket RecvMessage STT----GetPlayerData----SynId = 9', '+bag+wearItems+1+Index [1]', '----Socket RecvMessage End----']) cut.feed(l);
assert.deepStrictEqual(cut.list().map((c) => c.name), ['Carl#77']);
assert.ok(cut.excerpt('Carl#77').split('\n').includes('+player+Name [Carl#77]'), 'nom ajouté au bloc pour le TOB');

// ---------- Serveur ----------
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-acctchars-'));
  const port = 20000 + Math.floor(Math.random() * 2000);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'],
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
    const tok = () => crypto.randomBytes(32).toString('base64url');
    const users = {};
    for (const name of ['alice', 'bob']) {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(tok()), Date.now());
      const web = tok(); const app = tok();
      for (const [t, kind] of [[web, 'web'], [app, 'app']]) db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(t), id, kind, Date.now(), Date.now() + 86400000);
      users[name] = { id, web, app };
    }
    const base = `http://127.0.0.1:${port}`;
    const site = (u) => ({ Cookie: `tlic_s=${u.web}`, 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099' });
    const appH = (u) => ({ Authorization: `Bearer ${u.app}`, 'X-TLI-Version': '9.9.9' });
    const call = async (method, p, headers, body, gzip) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(gzip ? { 'Content-Encoding': 'gzip' } : {}), ...headers },
        body: body ? (gzip ? zlib.gzipSync(JSON.stringify(body)) : JSON.stringify(body)) : undefined });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    };
    const body = { name: 'Alice#1', seasonId: 1601, at: 123, excerpt: cc.excerpt('Alice#1') };

    assert.strictEqual((await call('GET', '/api/me/chars', { 'User-Agent': 'Mozilla/5.0 test' })).status, 401, 'connexion requise');
    assert.strictEqual((await call('PUT', '/api/me/chars', appH(users.alice), { ...body, excerpt: 'pas un log' })).status, 400, 'extrait sans connexion refusé');
    let r = await call('PUT', '/api/me/chars', appH(users.alice), body, true);
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    // Lu par le site (cookie), comme le TOB.
    r = await call('GET', '/api/me/chars', site(users.alice));
    assert.deepStrictEqual(r.json.chars.map((c) => [c.name, c.seasonId, c.at]), [['Alice#1', 1601, 123]]);
    r = await call('GET', `/api/me/chars/${encodeURIComponent('Alice#1')}`, site(users.alice));
    assert.strictEqual(r.json.excerpt, body.excerpt);
    // Privé : Bob ne voit rien.
    assert.deepStrictEqual((await call('GET', '/api/me/chars', site(users.bob))).json.chars, []);
    assert.strictEqual((await call('GET', `/api/me/chars/${encodeURIComponent('Alice#1')}`, site(users.bob))).status, 404);
    // Remplacé à l'envoi suivant (même personnage).
    await call('PUT', '/api/me/chars', appH(users.alice), { ...body, at: 456 }, true);
    assert.deepStrictEqual((await call('GET', '/api/me/chars', appH(users.alice))).json.chars.map((c) => c.at), [456]);
    // Au plus 12 personnages : le plus ancien laisse sa place.
    for (let i = 0; i < 12; i++) await call('PUT', '/api/me/chars', appH(users.bob), { ...body, name: `B${i}`, at: 1000 + i }, true);
    const names = (await call('GET', '/api/me/chars', appH(users.bob))).json.chars.map((c) => c.name);
    assert.strictEqual(names.length, 12);
    await call('PUT', '/api/me/chars', appH(users.bob), { ...body, name: 'B12', at: 2000 }, true);
    const after = (await call('GET', '/api/me/chars', appH(users.bob))).json.chars.map((c) => c.name);
    assert.ok(after.length === 12 && after.includes('B12') && !after.includes('B0'), 'le plus ancien remplacé');
    r = await call('DELETE', `/api/me/chars/${encodeURIComponent('B12')}`, appH(users.bob));
    assert.strictEqual(r.status, 200);
    console.log('account-chars : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
