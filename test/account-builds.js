// Builds du compte : conversion app <-> format ouvert du TOB sur de vrais builds, puis routes du serveur
// (/api/me/builds) sur un serveur lancé avec une base vide. Lancé par npm test. Sort en erreur au premier écart.
//   fixtures/tob-build-erika.json : build importé du log du jeu dans le TOB (code + format ouvert) ;
//   fixtures/app-build-bing.json : build fait dans l'app, publié sur le site ;
//   fixtures/bing.via-tob.open.json : ce build Bing ouvert dans le TOB puis réécrit par le TOB (openImport.ts).
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ItemDb } = require('../src/prices');
const { cleanBuild } = require('../src/builds');
const O = require('../src/openbuild');

const fx = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const erika = fx('tob-build-erika.json');
const bing = cleanBuild(fx('app-build-bing.json'));

// ---------- TOB -> app ----------
const e = cleanBuild(O.fromOpen(erika.build, { itemDb: items, stepTitle: 'Build' }));
assert.strictEqual(e.heroKey, 'wind_stalker');
assert.deepStrictEqual(e.traits.length, 3, '3 traits choisis (le trait de base vient avec le héros)');
assert.deepStrictEqual(Object.keys(e.gear).sort(), ['belt', 'boots', 'chest', 'gloves', 'helmet', 'necklace', 'ring1', 'ring2', 'weapon1', 'weapon2']);
assert.deepStrictEqual(e.gear.helmet.rarity, 'legendary');
assert.strictEqual(e.gear.helmet.name, 'Blind Vision');
assert.strictEqual(e.gear.helmet.id, 112212, 'numéro du légendaire retrouvé par son nom (le même que celui du jeu)');
for (const g of erika.build.gear.filter((x) => x.rarity === 'legendary')) {
  assert.strictEqual(e.gear[{ neck: 'necklace', mainHand: 'weapon1', offHand: 'weapon2' }[g.slot] || g.slot].id, g.gameIds.legendaryId, g.legendaryName);
}
const rare = erika.build.gear.find((g) => g.rarity === 'rare' && g.prefixes.length === 4);
assert.ok(rare, 'le vrai build a une pièce rare à 4 préfixes');
assert.deepStrictEqual(e.gear[{ leftRing: 'ring1', rightRing: 'ring2', mainHand: 'weapon1' }[rare.slot] || rare.slot].prefixes, rare.prefixes, '4 préfixes gardés');
assert.strictEqual(e.gear.weapon1.type, 'Claw');
assert.deepStrictEqual(e.loadout.active.map((s) => s.skill), ['Corrosive_Throw', 'Shadow_Shot', 'Spiral_Strike', 'Aim', 'Timid']);
assert.deepStrictEqual(e.loadout.active[0].supports.map((s) => s.skill), ['Passivation', 'Willpower'], 'soutiens normaux (les spéciaux restent dans le code du TOB)');
assert.strictEqual(e.loadout.passive.length, 4);
const stepIds = e.steps[0].items.map((i) => i.id);
assert.ok(stepIds.includes(112212) && stepIds.includes(7060), 'étape du conseiller : légendaires et compétences');
assert.strictEqual(new Set(stepIds).size, stepIds.length, 'sans doublon');

// ---------- app -> format ouvert -> app ----------
const open = O.toOpen(bing);
assert.strictEqual(open.format, 'tlicompanion-build');
assert.strictEqual(open.hero.name, 'Escapist Bing: Blast Nova');
assert.deepStrictEqual(open.talents.map((t) => [t.slot, t.tree, t.points]), [['tree1', 'Goddess of Hunting', 29], ['tree2', 'Marksman', 19], ['tree3', 'Prophet', 0], ['tree4', 'Lich', 0]]);
assert.deepStrictEqual(open.talents[0].coreTalents, ['Impermanence', 'Steady Accumulation']);
const back = cleanBuild(O.fromOpen(open, { itemDb: items }));
for (const k of ['heroKey', 'loadout', 'talents', 'gear', 'traits']) assert.deepStrictEqual(back[k], bing[k], `aller-retour dans l'app : ${k}`);

// ---------- app -> TOB -> app (réécrit par le vrai code du TOB) ----------
const viaTob = cleanBuild(O.fromOpen(fx('bing.via-tob.open.json'), { itemDb: items }));
for (const k of ['heroKey', 'loadout', 'talents']) assert.deepStrictEqual(viaTob[k], bing[k], `aller-retour par le TOB : ${k}`);
assert.strictEqual(viaTob.title, 'Bing 1 - acts');

// Types d'objets dans les deux sens.
assert.strictEqual(O.typeToOpen('DEX_Helmet'), 'Helmet (DEX)');
assert.strictEqual(O.typeFromOpen('Helmet (DEX)'), 'DEX_Helmet');
assert.strictEqual(O.typeFromOpen('One-Handed Sword'), 'One-Handed_Sword');
assert.strictEqual(O.typeToOpen('Two-Handed_Axe'), 'Two-Handed Axe');
assert.throws(() => O.fromOpen({ format: 'other' }));

// cleanBuild garde le lien avec le build du compte.
const linked = cleanBuild({ ...bing, account: { id: bing.id, updatedAt: 123, origin: 'tob' } });
assert.deepStrictEqual(linked.account, { id: bing.id, updatedAt: 123, origin: 'tob' });
assert.strictEqual(cleanBuild({ ...bing, account: { id: 'x' } }).account, null);

// ---------- Serveur : /api/me/builds ----------
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-acctbuilds-'));
  const port = 18000 + Math.floor(Math.random() * 2000);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);

    // Deux comptes avec une session du site (cookie) et une de l'app (jeton), écrits directement dans la base.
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
    const site = (u, origin = 'http://localhost:8099') => ({ Cookie: `tlic_s=${u.web}`, 'User-Agent': 'Mozilla/5.0 test', ...(origin ? { Origin: origin } : {}) });
    const appH = (u) => ({ Authorization: `Bearer ${u.app}`, 'X-TLI-Version': '9.9.9' });
    const call = async (method, p, headers, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    };
    const id = crypto.randomUUID();
    const tobBody = { origin: 'tob', name: 'Erika (TOB)', code: erika.code, build: erika.build };

    assert.strictEqual((await call('GET', '/api/me/builds', { 'User-Agent': 'Mozilla/5.0 test' })).status, 401, 'connexion requise');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice, null), tobBody)).status, 403, 'cookie sans Origin du site refusé');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice, 'https://evil.example'), tobBody)).status, 403, 'autre site refusé');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, code: 'bad code!' })).status, 400);
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, origin: 'x' })).status, 400);

    // Enregistré depuis le TOB (cookie du site), retrouvé par l'app (jeton) avec le même compte.
    let r = await call('PUT', `/api/me/builds/${id}`, site(users.alice), tobBody);
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    r = await call('GET', '/api/me/builds', appH(users.alice));
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(r.json.builds.map((b) => [b.id, b.name, b.origin, b.hero]), [[id, 'Erika (TOB)', 'tob', 'Cateye Erika: Wind Stalker (#1)']]);
    assert.strictEqual(r.json.max, 50);
    r = await call('GET', `/api/me/builds/${id}`, appH(users.alice));
    assert.strictEqual(r.json.code, erika.code);
    assert.strictEqual(r.json.build.name, 'Erika (TOB)');
    assert.deepStrictEqual(r.json.build.gear, erika.build.gear, 'format ouvert gardé tel quel');
    const firstAt = r.json.updatedAt;
    assert.strictEqual(r.json.versions, null, 'une seule version');

    // Versions du TOB (début, milieu, fin) : gardées avec leur nom, la version affichée reste le code principal.
    const vers = [{ id: 'a', name: 'Early', code: erika.code }, { id: 'b', name: 'Late <b>', code: erika.code }];
    r = await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, versions: vers, active: 1 });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    r = await call('GET', `/api/me/builds/${id}`, appH(users.alice));
    assert.deepStrictEqual(r.json.versions, { list: [{ id: 'a', name: 'Early', code: erika.code }, { id: 'b', name: 'Late b', code: erika.code }], active: 1 });
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, versions: [vers[0]] })).status, 400, 'au moins 2 versions');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, versions: Array(9).fill(vers[0]) })).status, 400, '8 versions au plus');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...tobBody, versions: [vers[0], { name: 'x', code: 'bad!' }] })).status, 400);
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), tobBody)).status, 200);
    assert.strictEqual((await call('GET', `/api/me/builds/${id}`, appH(users.alice))).json.versions, null, 'repassé à une version');

    // Pas visible ni modifiable par un autre compte.
    assert.deepStrictEqual((await call('GET', '/api/me/builds', appH(users.bob))).json.builds, []);
    assert.strictEqual((await call('GET', `/api/me/builds/${id}`, appH(users.bob))).status, 404);
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, appH(users.bob), tobBody)).status, 403);
    assert.strictEqual((await call('DELETE', `/api/me/builds/${id}`, appH(users.bob))).status, 404);

    // Envoyé par l'app : le build de l'app remplace le code du TOB (le dernier qui écrit gagne).
    await new Promise((res) => setTimeout(res, 5));
    const { progress, shared, source, account, ...pub } = e;
    r = await call('PUT', `/api/me/builds/${id}`, appH(users.alice), { origin: 'app', name: 'Erika (app)', app: { ...pub, id }, build: O.toOpen(e) });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    r = await call('GET', `/api/me/builds/${id}`, site(users.alice, null));
    assert.strictEqual(r.json.origin, 'app');
    assert.strictEqual(r.json.code, null);
    assert.strictEqual(r.json.app.title, 'Erika (app)');
    const ids = (lo) => lo.active.map((x) => [x.skill, x.id, x.supports.map((y) => y.skill)]);
    assert.deepStrictEqual(ids(r.json.app.loadout), ids(e.loadout));
    assert.deepStrictEqual(r.json.app.gear.ring1.prefixes, e.gear.ring1.prefixes);
    assert.ok(r.json.updatedAt > firstAt);
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, appH(users.alice), { origin: 'app', build: O.toOpen(e), app: { bad: 1 } })).status, 400, 'build de l app invalide');

    // Limite par compte.
    for (let i = 1; i < 50; i++) assert.strictEqual((await call('PUT', `/api/me/builds/${crypto.randomUUID()}`, appH(users.alice), tobBody)).status, 200);
    assert.strictEqual((await call('PUT', `/api/me/builds/${crypto.randomUUID()}`, appH(users.alice), tobBody)).status, 409, '51e build refusé');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, appH(users.alice), tobBody)).status, 200, 'remplacer un build existant reste possible');

    // Retirer, puis suppression du compte : ses builds partent avec.
    assert.strictEqual((await call('DELETE', `/api/me/builds/${id}`, site(users.alice))).status, 200);
    assert.strictEqual((await call('GET', `/api/me/builds/${id}`, appH(users.alice))).status, 404);
    assert.strictEqual((await call('DELETE', '/api/me', appH(users.alice), { confirm: 'DELETE' })).status, 200);
    assert.strictEqual(db.prepare('SELECT COUNT(*) AS n FROM account_builds WHERE user_id = ?').get(users.alice.id).n, 0);
    db.close();
    console.log('account-builds : OK');
  } finally {
    srv.kill();
    await new Promise((r) => setTimeout(r, 200));
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* base encore ouverte sous Windows */ }
  }
})().catch((err) => { console.error(err); process.exit(1); });
