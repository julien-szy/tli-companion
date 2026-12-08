// Builds publics (server/buildView.js) : « Rendre ce build public » depuis la visionneuse, connecté seulement (401
// sinon) et créateur du lien (403 sinon, détail dans test/build-view.js), « Rendre privé » réservé au compte qui l'a publié et aux admins, limites, index de la liste (listingOf),
// liste filtrée et triée (GET /api/v/builds, GET /api/public/v1/builds) avec ses facettes (auteur = nom du compte),
// POST de l'API sans public: true, page /b. Serveur lancé sur une base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { listingOf, seasonTable, seasonAt } = require('../server/buildView');

const encode = (obj) => {
  const json = Buffer.from(JSON.stringify(obj), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32BE(json.length);
  return 'TOB1:' + Buffer.concat([head, zlib.deflateSync(json)]).toString('base64url');
};
const build = (o = {}) => ({
  hero: o.hero || 'Cateye|Erika', character_level: o.level ?? 95, traits: { tree: o.tree || 'Wind_Stalker', nodes: [{ name: (o.tree || 'Wind_Stalker').replace(/_/g, ' '), level: 1 }, ...(o.traits || []).map((name) => ({ name, level: 1 }))] },
  skills: { main: o.skill || 'Corrosive Throw', active: [{ name: o.skill || 'Corrosive Throw' }, { name: 'Blink' }] },
  items: (o.items || []).map((name, i) => ({ id: i + 1, slot: 'Helmet', name, craft: { kind: 'legendary' } })).concat([{ id: 99, slot: 'Boots', name: 'Plain Boots' }]),
  dummy_tests: o.dps ? [{ label: 'run', average_dps: o.dps }] : [],
});

// ---- Index d'un build ----
{
  const l = listingOf(build({ items: ['Blind Vision', 'Blind Vision', 'Air Treaders'], traits: ['Gale', 'Hunt'], dps: 2e9 }), (n) => n === 'Rare Thing');
  assert.deepStrictEqual([l.hero, l.tree, l.level, l.skill, l.dps], ['Erika', 'Wind_Stalker', 95, 'Corrosive Throw', 2e9], 'résumé');
  assert.deepStrictEqual(l.items, ['Blind Vision', 'Air Treaders'], 'légendaires seulement, sans doublon');
  assert.deepStrictEqual(l.skills, ['Corrosive Throw', 'Blink'], 'compétences actives');
  assert.deepStrictEqual(l.traits, ['Gale', 'Hunt'], 'traits choisis, sans le trait de base');
  assert.deepStrictEqual(listingOf({ items: [{ name: 'Rare Thing' }], skills: {} }, (n) => n === 'Rare Thing').items, ['Rare Thing'], 'légendaire par son icône');
}

// ---- Saisons (badges) ----
{
  const t = seasonTable({});
  assert.strictEqual(seasonAt(t, Date.UTC(2026, 9, 16, 3)), 14, 'SS14 depuis le 16 oct. 2026');
  assert.strictEqual(seasonAt(t, Date.UTC(2026, 9, 15)), null, 'avant SS14 : inconnue');
  const t2 = seasonTable({ SEASON_STARTS: '15:2027-02-05T02:00Z, bad, 16:nope' });
  assert.deepStrictEqual(t2.map((x) => x.season), [14, 15], 'SEASON_STARTS ajoute une saison, ignore le reste');
  assert.strictEqual(seasonAt(t2, Date.UTC(2027, 2, 1)), 15, 'SS15 après son début');
  assert.strictEqual(listingOf({ skills: {}, reported: { app: 'TorchOfBuilding 0.11.2', loadouts: [] } }).tob, 'TorchOfBuilding 0.11.2', 'version de TorchOfBuilding gardée');
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-public-builds-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);

    // Comptes : alice, bob (sessions du site) et un admin (tob-access.json).
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
    const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
    const users = {};
    for (const name of ['alice', 'bob', 'boss']) {
      const id = crypto.randomUUID();
      const web = crypto.randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(crypto.randomBytes(8).toString('hex')), Date.now());
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      users[name] = { id, web };
    }
    fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [users.boss.id], adminIds: [users.boss.id] }));

    const base = `http://127.0.0.1:${port}`;
    const ORIGIN = 'http://localhost:8099'; // origine acceptée par le cookie (accounts.js) et par buildView.js
    const req = (p, { method = 'GET', body, ip = '10.2.0.1', user, origin = ORIGIN } = {}) => fetch(base + p, {
      method,
      headers: { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': ip, ...(origin ? { Origin: origin } : {}), ...(user ? { Cookie: `tlic_s=${users[user].web}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const share = async (b, extra = {}, user) => (await (await req('/api/v/share', { method: 'POST', body: { code: encode(b), ...extra }, ip: '10.2.0.2', user })).json()).id;
    const info = async (id, user) => (await req(`/api/v/${id}`, { user, origin: null })).json();
    const list = async (qs = '') => (await req('/api/v/builds' + qs, { origin: null })).json();

    // Partager puis rendre public
    const a = await share(build({ items: ['Blind Vision'], traits: ['Gale'], dps: 3e12, level: 100 }), { title: 'Erika crit' }, 'alice');
    let j = await info(a);
    assert.deepStrictEqual([j.public, j.canUnpublish], [false, false], 'pas public au partage');
    assert.strictEqual((await req(`/api/v/${a}/publish`, { method: 'POST', body: {}, origin: 'https://evil.example' })).status, 403, 'autre site refusé');
    assert.strictEqual((await req('/api/v/zzzzzzzz/publish', { method: 'POST', body: {}, user: 'alice' })).status, 404, 'lien inconnu');
    let r = await req(`/api/v/${a}/publish`, { method: 'POST', body: {} });
    assert.strictEqual(r.status, 401, 'sans compte : 401');
    assert.strictEqual((await info(a)).public, false, 'toujours privé');
    r = await req(`/api/v/${a}/publish`, { method: 'POST', body: { title: 'ignored' }, user: 'alice' });
    assert.ok(r.ok && (await r.json()).public === true, 'publié par alice');
    j = await info(a, 'alice');
    assert.deepStrictEqual([j.public, j.mine, j.canUnpublish, j.title], [true, true, true, 'Erika crit'], 'public, à alice ; titre du lien gardé');
    assert.strictEqual((await info(a, 'bob')).canUnpublish, false, 'bob ne peut pas le retirer');
    assert.strictEqual((await info(a)).canUnpublish, false, 'sans compte non plus');
    r = await req(`/api/v/${a}/publish`, { method: 'POST', body: {}, user: 'bob' });
    assert.strictEqual(r.status, 403, 'pas créé par bob : 403');
    r = await req(`/api/v/${a}/publish`, { method: 'POST', body: {}, user: 'alice' });
    assert.ok(r.ok && (await r.json()).already, 'déjà public : rien ne change');
    assert.strictEqual((await info(a, 'alice')).canUnpublish, true, 'toujours à alice');

    // Publié par bob : alice ne peut pas le rendre privé, l'admin si
    const b = await share(build({ hero: 'Escapist|Bing', tree: 'Blast_Nova', skill: 'Mind Control', items: ['Blind Vision', 'Air Treaders'], dps: 5e8, level: 80 }), {}, 'bob');
    r = await req(`/api/v/${b}/publish`, { method: 'POST', body: { title: 'Bing minions' }, user: 'bob' });
    assert.ok(r.ok, 'publié par bob');
    j = await info(b, 'alice');
    assert.deepStrictEqual([j.public, j.mine, j.canUnpublish, j.title], [true, false, false, 'Bing minions'], 'pas à alice');
    assert.strictEqual((await info(b, 'boss')).canUnpublish, true, 'admin : peut le rendre privé');

    // Rendre privé
    assert.strictEqual((await req(`/api/v/${a}/unpublish`, { method: 'POST', body: {} })).status, 401, 'sans compte : 401');
    assert.strictEqual((await req(`/api/v/${a}/unpublish`, { method: 'POST', body: {}, user: 'bob' })).status, 403, 'autre compte : 403');
    assert.strictEqual((await req(`/api/v/${b}/unpublish`, { method: 'POST', body: {}, user: 'alice' })).status, 403, 'publié par bob : 403 pour alice');

    // API : un outil crée un lien (privé) ; public: true refusé (il faut un compte connecté sur le site)
    const c = await (await fetch(base + '/api/public/v1/builds', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.2.0.3' }, body: JSON.stringify({ code: encode(build({ level: 90, dps: 8e10, traits: ['Hunt'] })), title: 'Tool build' }) })).json();
    assert.strictEqual(c.public, false, 'API : privé');
    r = await fetch(base + '/api/public/v1/builds', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.2.0.3' }, body: JSON.stringify({ code: encode(build()), public: true }) });
    assert.deepStrictEqual([r.status, (await r.json()).reason], [400, 'public-needs-login'], 'API : public: true refusé');
    assert.strictEqual((await req(`/api/v/${c.id}/publish`, { method: 'POST', body: {}, user: 'alice' })).status, 403, 'lien de l outil : pas par un compte');
    assert.ok((await req(`/api/v/${c.id}/publish`, { method: 'POST', body: {}, user: 'boss' })).ok, 'lien de l outil publié par un admin');
    const priv = await (await fetch(base + '/api/public/v1/builds', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.2.0.3' }, body: JSON.stringify({ code: encode(build({ level: 70 })), title: 'Private' }) })).json();

    let L = await list();
    assert.deepStrictEqual([L.total, L.all], [3, 3], 'trois builds publics');
    assert.deepStrictEqual(L.builds.map((x) => x.title), ['Tool build', 'Bing minions', 'Erika crit'], 'plus récents d abord');
    assert.ok(!L.builds.some((x) => x.title === 'Private'), 'le privé n est pas listé');
    const e = L.builds.find((x) => x.id === a);
    assert.deepStrictEqual([e.url, e.hero, e.tree, e.level, e.skill, e.dps, e.items, e.traits, e.author], [`/b/${a}`, 'Erika', 'Wind_Stalker', 100, 'Corrosive Throw', 3e12, ['Blind Vision'], ['Gale'], 'alice'], 'ligne de la liste (auteur : nom du compte)');
    assert.ok(!('code' in e) && !('owner' in e) && !('owner_id' in e), 'ni code ni compte dans la liste');
    assert.deepStrictEqual(L.facets.tree, { Wind_Stalker: 2, Blast_Nova: 1 }, 'facette héros');
    assert.deepStrictEqual(L.facets.item, { 'Blind Vision': 2, 'Air Treaders': 1 }, 'facette objets');
    assert.strictEqual(L.maxDps, 3e12, 'DPS maxi');
    // Filtres
    L = await list('?tree=Wind_Stalker');
    assert.deepStrictEqual([L.total, L.facets.tree.Blast_Nova, L.facetTotals.tree], [2, 1, 3], 'héros : facette des héros sans son propre filtre');
    assert.strictEqual(L.facets.item['Air Treaders'], undefined, 'autres facettes filtrées');
    assert.strictEqual((await list('?item=Blind%20Vision&item=Air%20Treaders')).total, 1, 'objets : tous requis');
    assert.strictEqual((await list('?skill=Mind%20Control')).builds[0].id, b, 'compétence');
    assert.strictEqual((await list('?trait=Hunt')).builds[0].id, c.id, 'trait');
    assert.strictEqual((await list('?levelMin=85&levelMax=95')).builds[0].id, c.id, 'niveau');
    assert.strictEqual((await list('?dpsMin=1e9')).total, 2, 'DPS mini');
    assert.strictEqual((await list('?dpsMax=1e9')).total, 1, 'DPS maxi');
    assert.deepStrictEqual((await list('?q=alice')).builds.map((x) => x.id), [a], 'texte : auteur (compte)');
    assert.strictEqual((await list('?q=air%20treaders')).builds[0].id, b, 'texte : objet');
    // Tri et pages
    assert.deepStrictEqual((await list('?sort=dps')).builds.map((x) => x.id), [a, c.id, b], 'tri DPS décroissant');
    assert.deepStrictEqual((await list('?sort=level&dir=asc')).builds.map((x) => x.id), [b, c.id, a], 'tri niveau croissant');
    assert.deepStrictEqual((await list('?sort=title')).builds.map((x) => x.title), ['Bing minions', 'Erika crit', 'Tool build'], 'tri titre A→Z');
    L = await list('?sort=dps&limit=1&offset=1');
    assert.deepStrictEqual([L.total, L.builds.length, L.builds[0].id], [3, 1, c.id], 'pages');
    // Saison : créé pendant SS14, saison en cours (tant que SS15 n'est pas configurée)
    L = await list();
    assert.deepStrictEqual([L.season, L.builds[0].season, L.builds[0].oldSeason], [14, 14, false], 'badge SS14');
    // Vues : une par visiteur (IP), par build et par jour ; robots et builds privés non comptés
    const page = (id, ip, ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130') => fetch(base + '/b/' + id, { headers: { 'User-Agent': ua, 'X-Forwarded-For': ip } });
    await page(b, '10.3.0.1'); await page(b, '10.3.0.1'); await page(b, '10.3.0.2');
    await page(b, '10.3.0.3', 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)');
    await page(c.id, '10.3.0.1');
    await page(priv.id, '10.3.0.1');
    const views = (id) => db.prepare('SELECT views FROM build_views WHERE id = ?').get(id).views;
    assert.deepStrictEqual([views(b), views(c.id), views(a), views(priv.id)], [2, 1, 0, 0], 'vues : une par IP et par jour, sans robots ni privés');
    L = await list('?sort=popular');
    assert.deepStrictEqual(L.builds.map((x) => [x.id, x.views]), [[b, 2], [c.id, 1], [a, 0]], 'tri populaires');
    assert.strictEqual(L.sort, 'popular', 'tri populaires reconnu');
    assert.deepStrictEqual((await list('?sort=popular&dir=asc')).builds.map((x) => x.id), [a, c.id, b], 'populaires croissant');
    assert.deepStrictEqual((await list('?sort=popular&tree=Wind_Stalker')).builds.map((x) => x.id), [c.id, a], 'populaires + filtre héros');
    // Ancienne saison : lien créé avant le début de la saison en cours
    db.prepare('UPDATE build_views SET created_at = ? WHERE id = ?').run(Date.UTC(2026, 8, 1), a);
    await req(`/api/v/${priv.id}/publish`, { method: 'POST', body: {}, user: 'boss' }); // relit la liste
    await req(`/api/v/${priv.id}/unpublish`, { method: 'POST', body: {}, user: 'boss' });
    const old = (await list()).builds.find((x) => x.id === a);
    assert.deepStrictEqual([old.season, old.oldSeason], [null, true], 'ancienne saison');
    assert.strictEqual((await list()).builds.find((x) => x.id === b).oldSeason, false, 'les autres restent de la saison');
    // API publique : même liste, CORS ouvert
    r = await fetch(base + '/api/public/v1/builds?tree=Blast_Nova', { headers: { Origin: 'https://some-tool.example', 'X-Forwarded-For': '10.2.0.4' } });
    assert.strictEqual(r.headers.get('access-control-allow-origin'), '*', 'CORS');
    assert.deepStrictEqual((await r.json()).builds.map((x) => x.id), [b], 'GET /api/public/v1/builds');

    // Rendre privé : alice pour le sien, l'admin pour celui sans compte
    r = await req(`/api/v/${a}/unpublish`, { method: 'POST', body: {}, user: 'alice' });
    assert.ok(r.ok && (await r.json()).public === false, 'alice rend le sien privé');
    assert.strictEqual((await info(a)).public, false, 'plus public');
    assert.strictEqual((await req(`/api/v/${a}`, { origin: null })).status, 200, 'le lien marche toujours');
    assert.ok(!(await list()).builds.some((x) => x.id === a), 'sorti de la liste');
    assert.ok((await req(`/api/v/${b}/unpublish`, { method: 'POST', body: {}, user: 'boss' })).ok, 'admin : rend privé celui de bob');
    assert.strictEqual((await req(`/api/v/${b}/unpublish`, { method: 'POST', body: {}, user: 'boss' })).status, 404, 'déjà privé : 404');
    assert.strictEqual(db.prepare('SELECT owner_id FROM build_views WHERE id = ?').get(a).owner_id, '', 'compte effacé en le rendant privé');
    // Republier : bob ne peut pas (pas son lien), alice si
    assert.strictEqual((await req(`/api/v/${a}/publish`, { method: 'POST', body: {}, user: 'bob' })).status, 403, 'bob ne republie pas le lien d alice');
    assert.ok((await req(`/api/v/${a}/publish`, { method: 'POST', body: {}, user: 'alice' })).ok, 'republié par alice');
    assert.deepStrictEqual([(await info(a, 'alice')).canUnpublish, (await info(a, 'bob')).canUnpublish], [true, false], 'republié : à alice');
    assert.strictEqual((await list()).builds.find((x) => x.id === a).author, 'alice', 'auteur : alice');
    assert.strictEqual(db.prepare("SELECT COUNT(*) n FROM build_views WHERE public_at IS NOT NULL AND owner_id = ''").get().n, 0, 'tout build public a un compte');
    // Retrait du lien avec sa clé : sorti de la liste aussi
    const del = await fetch(base + `/api/public/v1/builds/${c.id}`, { method: 'DELETE', headers: { 'X-Delete-Key': c.deleteKey, 'X-Forwarded-For': '10.2.0.3' } });
    assert.strictEqual(del.status, 200, 'lien retiré');
    assert.ok(!(await list()).builds.some((x) => x.id === c.id), 'lien retiré : hors de la liste');

    // Limite : 20 publications par heure et par IP
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await req(`/api/v/${priv.id}/publish`, { method: 'POST', body: {}, ip: '10.2.0.9', user: 'alice' })).status;
    assert.strictEqual(last, 429, '21e publication dans l heure refusée');

    // Page /b
    r = await req('/b', { origin: null });
    const html = await r.text();
    assert.ok(r.status === 200 && /<script src="\/pbuilds\.js/.test(html) && !/<script>/.test(html), 'page /b, script externe seulement');
    assert.ok(/script-src 'self'/.test(r.headers.get('content-security-policy') || ''), 'CSP');
    assert.strictEqual((await req('/b/', { origin: null })).status, 200, '/b/ aussi');
    db.close();
    console.log('public-builds : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
