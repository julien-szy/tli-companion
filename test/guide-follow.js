// « Suivre dans l'app » depuis un guide du site : un build du compte avec des versions (Early, Late…) devient UN
// build de l'app, une étape par version, et le conseiller d'achat avance d'étape en étape. Puis le serveur
// (/api/me/builds avec guide) sur une base vide. Lancé par npm test. Sort en erreur au premier écart.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ItemDb } = require('../src/prices');
const { cleanBuild, advise } = require('../src/builds');
const O = require('../src/openbuild');

const erika = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'tob-build-erika.json'), 'utf8'));
const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));

// Version « Early » : le même build avec un seul légendaire et deux compétences actives.
const late = erika.build;
const firstLeg = late.gear.find((g) => g.rarity === 'legendary');
const early = { ...structuredClone(late), name: 'Early',
  gear: late.gear.filter((g) => g.rarity !== 'legendary' || g === firstLeg),
  skills: { active: late.skills.active.slice(0, 2), passive: [] } };

// ---------- Build du compte -> build de l'app ----------
const remote = {
  id: crypto.randomUUID(), name: 'Erika CT (guide)', origin: 'tob', code: erika.code, build: late, app: null, updatedAt: 1,
  versions: { list: [{ id: 'e', name: 'Early', code: erika.code, build: early }, { id: 'l', name: 'Late', code: erika.code, build: late }], active: 1 },
};
const b = cleanBuild({ ...O.fromAccount(remote, { itemDb: items, stepTitle: 'Build' }), guide: { slug: 'erika-ct-abc123', title: 'Erika CT', author: 'bob', url: 'http://localhost:8091/guides/erika-ct-abc123', followAt: 5 } });
assert.strictEqual(b.title, 'Erika CT (guide)');
assert.deepStrictEqual(b.steps.map((s) => s.title), ['Early', 'Late'], 'une étape par version, dans l ordre, au nom de la version');
const ids = (s) => s.items.map((i) => i.id);
const lateOnly = cleanBuild(O.fromOpen(late, { itemDb: items }));
assert.deepStrictEqual(ids(b.steps[1]), ids(lateOnly.steps[0]), 'étape Late = légendaires + compétences de la version Late');
assert.ok(ids(b.steps[0]).length < ids(b.steps[1]).length, 'Early a moins d objets');
assert.ok(ids(b.steps[0]).includes(firstLeg.gameIds.legendaryId), 'le légendaire de la version Early');
assert.ok(ids(b.steps[0]).every((id) => ids(b.steps[1]).includes(id)));
for (const k of ['heroKey', 'gear', 'loadout', 'talents', 'traits']) assert.deepStrictEqual(b[k], lateOnly[k], `${k} : ceux de la dernière version`);
assert.deepStrictEqual(b.guide, { slug: 'erika-ct-abc123', title: 'Erika CT', author: 'bob', url: 'http://localhost:8091/guides/erika-ct-abc123', followAt: 5 });
assert.strictEqual(cleanBuild({ ...b, guide: { slug: 'Bad Slug!' } }).guide, null);
assert.ok(!('guide' in require('../src/builds').publicBuild(b)), 'le guide suivi ne part pas avec un build publié');

// Sans format ouvert pour chaque version (ancien enregistrement) : une seule étape, la version affichée.
const old = O.fromAccount({ ...remote, versions: { list: remote.versions.list.map(({ build, ...v }) => v), active: 1 } }, { itemDb: items, stepTitle: 'Build' });
assert.deepStrictEqual(old.steps.map((s) => s.title), ['Build']);
// Build envoyé par l'app : tel quel.
assert.strictEqual(O.fromAccount({ origin: 'app', app: { title: 'x', steps: [] } }).title, 'x');

// ---------- Conseiller : l'étape en cours, puis la suivante ----------
const PRICE = 10;
const ctx = (have) => ({
  items, prices: { get: () => ({ price: PRICE, source: 'test' }) },
  bagQty: (id) => (have.has(id) ? 1 : 0), perHour: 100, feInBag: 25,
});
let a = advise(b, ctx(new Set()));
assert.strictEqual(a.currentIndex, 0, 'rien possédé : étape Early');
assert.strictEqual(a.currentMissing, ids(b.steps[0]).length * PRICE, 'FE manquants de l étape Early');
assert.ok(a.next.every((i) => ids(b.steps[0]).includes(i.id)), 'achats conseillés : ceux de l étape en cours');
a = advise(b, ctx(new Set(ids(b.steps[0]))));
assert.strictEqual(a.currentIndex, 1, 'Early complète : on passe à Late');
const rest = ids(b.steps[1]).filter((id) => !ids(b.steps[0]).includes(id));
assert.strictEqual(a.currentMissing, rest.length * PRICE, 'il ne manque que ce que Late ajoute');
assert.ok(a.next.length && a.next.every((i) => rest.includes(i.id)));
assert.strictEqual(a.currentHours, (rest.length * PRICE) / 100);
a = advise(b, ctx(new Set(ids(b.steps[1]))));
assert.strictEqual(a.currentIndex, null, 'tout est là');
a = advise({ ...b, progress: { owned: {}, stage: 0 } }, ctx(new Set()));
assert.strictEqual(a.currentIndex, 1, 'le joueur dit être à Early : conseils pour Late');

// ---------- Serveur : guide suivi sur le build du compte ----------
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-guidefollow-'));
  const port = 22000 + Math.floor(Math.random() * 2000);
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
    const call = async (method, p, headers, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    };

    // Bob publie un guide, garde un brouillon.
    const gbuild = { name: 'Erika CT', versions: [{ id: 'e', name: 'Early', code: erika.code }, { id: 'l', name: 'Late', code: erika.code }] };
    let r = await call('POST', '/api/guides', site(users.bob), { title: 'Erika CT guide', build: gbuild, blocks: [], published: true });
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const slug = r.json.slug;
    const draft = (await call('POST', '/api/guides', site(users.bob), { title: 'Bob draft', build: gbuild, blocks: [], published: false })).json.slug;

    // Alice clique « Suivre dans l'app » : build + versions (code et format ouvert) + guide.
    const id = crypto.randomUUID();
    const body = { origin: 'tob', name: 'Erika CT', code: erika.code, build: late, active: 1,
      versions: remote.versions.list, guide: { slug, follow: true, title: 'faux titre', author: 'faux' } };
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...body, guide: { slug: 'nope-123', follow: true } })).status, 400, 'guide inconnu');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...body, guide: { slug: draft, follow: true } })).status, 400, 'brouillon d un autre');
    assert.strictEqual((await call('PUT', `/api/me/builds/${crypto.randomUUID()}`, site(users.bob), { ...body, guide: { slug: draft, follow: true } })).status, 200, 'son propre brouillon');
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...body, versions: [body.versions[0], { ...body.versions[1], build: { format: 'x' } }] })).status, 400, 'format ouvert d une version invalide');
    r = await call('PUT', `/api/me/builds/${id}`, site(users.alice), body);
    assert.strictEqual(r.status, 200, JSON.stringify(r.json));
    const followAt = r.json.guide.followAt;
    assert.ok(followAt > 0);

    // L'app voit le guide dans la liste (titre et auteur relus sur le serveur), puis le build entier.
    r = await call('GET', '/api/me/builds', appH(users.alice));
    assert.deepStrictEqual(r.json.builds[0].guide, { slug, title: 'Erika CT guide', author: 'bob', followAt });
    r = await call('GET', `/api/me/builds/${id}`, appH(users.alice));
    assert.deepStrictEqual(r.json.versions.list.map((v) => [v.name, v.build.format]), [['Early', 'tlicompanion-build'], ['Late', 'tlicompanion-build']]);
    const conv = cleanBuild(O.fromAccount(r.json, { itemDb: items }));
    assert.deepStrictEqual(conv.steps.map((s) => s.title), ['Early', 'Late']);
    assert.deepStrictEqual(conv.steps.map(ids), b.steps.map(ids), 'mêmes étapes après passage par le serveur');

    // Réenregistré depuis TOB (sans guide) : le guide reste, followAt aussi. « Ajouter à mes builds » (follow false) : idem.
    await new Promise((res) => setTimeout(res, 5));
    const { guide, ...noGuide } = body;
    assert.strictEqual((await call('PUT', `/api/me/builds/${id}`, site(users.alice), noGuide)).status, 200);
    assert.strictEqual((await call('GET', `/api/me/builds/${id}`, appH(users.alice))).json.guide.followAt, followAt);
    r = await call('PUT', `/api/me/builds/${id}`, site(users.alice), { ...body, guide: { slug, follow: false } });
    assert.strictEqual(r.json.guide.followAt, followAt);
    // Suivre à nouveau : nouvelle date, l'app en refait son build suivi.
    await new Promise((res) => setTimeout(res, 5));
    r = await call('PUT', `/api/me/builds/${id}`, site(users.alice), body);
    assert.ok(r.json.guide.followAt > followAt);
    db.close();
    console.log('guide-follow : OK');
  } finally {
    srv.kill();
    await new Promise((res) => setTimeout(res, 200));
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* base encore ouverte sous Windows */ }
  }
})().catch((err) => { console.error(err); process.exit(1); });
