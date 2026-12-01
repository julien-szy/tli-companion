// Guides de build (/api/guides) sur un serveur lancé avec une base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const erika = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'tob-build-erika.json'), 'utf8'));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-guides-'));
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
      const web = tok();
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      users[name] = { id, web };
    }
    const base = `http://127.0.0.1:${port}`;
    const as = (u) => (u ? { Cookie: `tlic_s=${u.web}`, Origin: 'http://localhost:8099' } : {});
    const call = async (method, p, u, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 test', ...as(u) }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    };

    const build = { name: 'Erika CT', versions: [{ id: 'early', name: 'Early', code: erika.code }, { id: 'late', name: 'Late', code: erika.code }] };
    const guide = {
      title: 'Erika Corrosive Throw <script>', summary: 'Starter\nfacile', hero: 'Cateye Erika: Wind Stalker (#1)', playstyle: 'ranged',
      tags: ['league-starter', 'nope', 'endgame'], build, published: false,
      blocks: [{ type: 'h', text: 'Early game' }, { type: 'text', md: 'Prends **ça**\navant le niveau 60.' }, { type: 'module', module: 'talents', version: 'early' }],
    };

    assert.strictEqual((await call('POST', '/api/guides', null, guide)).status, 401, 'connexion requise');
    assert.strictEqual((await call('POST', '/api/guides', users.alice, { ...guide, title: 'x' })).status, 400);
    assert.strictEqual((await call('POST', '/api/guides', users.alice, { ...guide, blocks: [{ type: 'module', module: 'talents', version: 'nope' }] })).status, 400, 'version inconnue');
    assert.strictEqual((await call('POST', '/api/guides', users.alice, { ...guide, blocks: [{ type: 'module', module: 'x', version: 'early' }] })).status, 400);
    assert.strictEqual((await call('POST', '/api/guides', users.alice, { ...guide, build: { versions: [{ name: 'a', code: 'bad!' }] } })).status, 400);

    let r = await call('POST', '/api/guides', users.alice, guide);
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const { id, slug } = r.json;
    assert.ok(/^erika-corrosive-throw-script-[0-9a-f]{6}$/.test(slug), slug);

    // Brouillon : visible par son auteur seulement, absent de la liste.
    assert.strictEqual((await call('GET', `/api/guides/${slug}`, null)).status, 404);
    assert.strictEqual((await call('GET', `/api/guides/${slug}`, users.bob)).status, 404);
    r = await call('GET', `/api/guides/${slug}`, users.alice);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.mine, true);
    assert.strictEqual(r.json.summary, 'Starter facile', 'résumé sur une ligne');
    assert.deepStrictEqual(r.json.tags, ['league-starter', 'endgame'], 'étiquettes inconnues retirées');
    assert.strictEqual(r.json.blocks[1].md, 'Prends **ça**\navant le niveau 60.', 'texte gardé tel quel (affiché échappé)');
    assert.strictEqual(r.json.build.versions[1].code, erika.code);
    assert.deepStrictEqual((await call('GET', '/api/guides', null)).json.guides, []);

    // Publié : dans la liste, filtres, compteur de vues.
    assert.strictEqual((await call('PUT', `/api/guides/${id}`, users.bob, { ...guide, published: true })).status, 404, 'pas le guide de bob');
    r = await call('PUT', `/api/guides/${id}`, users.alice, { ...guide, published: true });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.slug, slug, 'adresse stable');
    r = await call('GET', '/api/guides', null);
    assert.deepStrictEqual(r.json.guides.map((g) => [g.slug, g.author, g.published]), [[slug, 'alice', true]]);
    assert.strictEqual(r.json.guides[0].build, undefined, 'la liste ne contient pas le build');
    assert.deepStrictEqual(r.json.guides[0].awards, [], 'pas de badge');

    // Badges « Top FE » de l'auteur : par identifiant, jamais par nom (bob prend le pseudo d'alice : rien ne change).
    db.prepare('INSERT INTO season_awards (league, rank, user_id, per_hour, report_id, awarded_at) VALUES (?, ?, ?, ?, ?, ?)').run('ss14', 2, users.bob.id, 9000, 'x', Date.now());
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run('alice', users.bob.id);
    assert.deepStrictEqual((await call('GET', '/api/guides', null)).json.guides[0].awards, [], 'badge de bob pas donné à alice');
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run('bob', users.bob.id);
    db.prepare('INSERT INTO season_awards (league, rank, user_id, per_hour, report_id, awarded_at) VALUES (?, ?, ?, ?, ?, ?)').run('ss14-hc', 1, users.alice.id, 9000, 'y', Date.now());
    assert.deepStrictEqual((await call('GET', `/api/guides/${slug}`, null)).json.awards, [{ league: 'ss14-hc', name: 'SS14 Tartarus HC', season: 14, hc: true, rank: 1 }]);
    assert.strictEqual((await call('GET', '/api/guides?tag=bossing', null)).json.guides.length, 0);
    assert.strictEqual((await call('GET', '/api/guides?tag=endgame&q=corrosive', null)).json.guides.length, 1);
    r = await call('GET', `/api/guides/${slug}`, users.bob);
    assert.strictEqual(r.json.mine, false);
    await call('GET', `/api/guides/${slug}`, users.bob);
    assert.strictEqual((await call('GET', '/api/guides', null)).json.guides[0].views, 1, 'une vue par adresse et par heure');
    assert.deepStrictEqual((await call('GET', '/api/me/guides', users.alice)).json.guides.map((g) => g.id), [id]);

    // Page servie par le TOB.
    const page = await fetch(`${base}/guides/${slug}`);
    assert.strictEqual(page.status, fs.existsSync(path.join(__dirname, '..', 'server', 'public', 'builds', 'index.html')) ? 200 : 404);

    // Suppression : par son auteur, et avec son compte.
    assert.strictEqual((await call('DELETE', `/api/guides/${id}`, users.bob)).status, 404);
    r = await call('POST', '/api/guides', users.alice, { ...guide, published: true });
    assert.strictEqual((await call('DELETE', `/api/guides/${id}`, users.alice)).status, 200);
    assert.strictEqual((await call('DELETE', '/api/me', users.alice, { confirm: 'DELETE' })).status, 200);
    assert.strictEqual(db.prepare('SELECT COUNT(*) AS n FROM guides').get().n, 0);
    db.close();
    console.log('guides : OK');
  } finally {
    srv.kill();
    await new Promise((r) => setTimeout(r, 200));
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* base encore ouverte sous Windows */ }
  }
})().catch((err) => { console.error(err); process.exit(1); });
