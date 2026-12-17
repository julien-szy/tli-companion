// Recherche globale du site (server/siteSearch.js, GET /api/search) : héros -> /b?tree=, builds publics -> /b/<id>,
// fiches de /data (compétence, légendaire, objet) avec le lien de prix quand l'objet a un prix, objets qui n'ont qu'un
// prix, pages de genre de /data, plafonds par groupe et en tout, limite de débit. Serveur lancé sur une petite graine
// de /data et une base vide. Plus les morceaux de layout.js (champ de l'en-tête, raccourcis, 4 langues) et le lien
// de la page Méta vers /b?tree=. Lancé par npm test.
const assert = require('assert');
const { tmpDir, openDb, cleanup } = require('./_tmp');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { GROUP_MAX, TOTAL_MAX, SEARCH_RATE } = require('../server/siteSearch');

// ---- Fichiers du site : le champ de recherche est dans l'en-tête, traduit, et ne charge rien avant d'être ouvert ----
{
  const pub = path.join(__dirname, '..', 'server', 'public');
  const layout = fs.readFileSync(path.join(pub, 'layout.js'), 'utf8');
  global.window = {};
  new Function(layout.replace(/\nfunction setTheme[\s\S]*$/, ''))(); // seulement le dictionnaire SITE_STR
  const S = global.window.SITE_STR;
  const keys = Object.keys(S.en).filter((k) => k.startsWith('srch'));
  assert.ok(keys.length >= 15, 'clés de la recherche');
  for (const l of ['fr', 'ru', 'zh']) for (const k of keys) assert.ok(S[l][k], `${l}.${k} traduit`);
  for (const l of ['en', 'fr', 'ru', 'zh']) assert.ok(S[l].srchBuildsN.includes('{n}') && S[l].srchEmpty.includes('{q}'), `${l} : variables gardées`);
  assert.ok(layout.includes('id="gsBtn"') && layout.includes('id="gsNav"'), 'bouton de l\'en-tête et lien du menu mobile');
  assert.ok(/e\.key === '\/'/.test(layout) && /toLowerCase\(\) === 'k'/.test(layout), 'raccourcis / et Ctrl+K');
  assert.ok(/\/api\/search\?q=/.test(layout), 'une seule requête');
  assert.ok(layout.includes("fetch('/api/me/session'") && !layout.includes("fetch('/api/me',"), 'en-tête : pas de 401 pour un visiteur');
  assert.ok(!/fetch\([^)]*\/api\/search/.test(layout.slice(0, layout.indexOf('async function runSearch'))), 'aucune recherche avant la frappe');
  const css = fs.readFileSync(path.join(pub, 'style.css'), 'utf8');
  for (const sel of ['.gs-bg', '.gs-opt', 'header.site .gs-btn']) assert.ok(css.includes(sel), sel);
  assert.ok(fs.readFileSync(path.join(pub, 'meta.css'), 'utf8').includes('.meta-pb'), '.meta-pb (meta.css)');
  // Thème clair : mêmes jetons, autres valeurs (html.light), plus de feuille générée pour le site.
  assert.ok(/html\.light\s*\{[^}]*--bg:/.test(css) && layout.includes("classList.toggle('light'"), 'thème clair par la classe html.light');
  const meta = fs.readFileSync(path.join(pub, 'meta.js'), 'utf8');
  assert.ok(meta.includes('/b?tree=') && meta.includes("/api/v/builds?limit=1"), 'Méta : lien vers les builds publics du héros (?tree=, comme pbuilds.js)');
  assert.ok(fs.readFileSync(path.join(pub, 'pbuilds.js'), 'utf8').includes("'tree'"), 'la liste /b lit bien ?tree=');
}

const encode = (obj) => {
  const json = Buffer.from(JSON.stringify(obj), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32BE(json.length);
  return 'TOB1:' + Buffer.concat([head, zlib.deflateSync(json)]).toString('base64url');
};
const build = (o = {}) => ({
  hero: o.hero || 'Cateye|Erika', character_level: 95, traits: { tree: o.tree || 'Wind_Stalker', nodes: [{ name: (o.tree || 'Wind_Stalker').replace(/_/g, ' '), level: 1 }] },
  skills: { main: o.skill || 'Corrosive Throw', active: [{ name: o.skill || 'Corrosive Throw' }] },
  items: [{ id: 99, slot: 'Boots', name: 'Plain Boots' }], dummy_tests: [],
});

(async () => {
  const dir = tmpDir('tli-site-search-');
  const seedDir = path.join(dir, 'seed');
  const port = 30000 + Math.floor(Math.random() * 5000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  // Petite graine de /data : une compétence, un légendaire.
  const NAMES = {
    notice: 'test', texts: {}, stats: {}, tags: { 1: { en: 'Spell' } },
    tables: { 'skill-stones': { 10: { en: 'Bolt', ru: 'Молния', icon: '/i/bolt.webp' } }, legendaries: { 5: { en: 'Ring of Test', sub: 'Ring · Ring' } } },
    skills: { 10: { kind: 'active', tags: [1] } },
  };
  const tables = [
    { id: 'skill-stones', title: 'Skills', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'x' }, rows: [{ id: '10', data: { id: 10 } }] },
    { id: 'legendaries', title: 'Legendaries', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'x' }, rows: [{ id: '5', data: { id: 5 } }] },
  ];
  fs.mkdirSync(seedDir, { recursive: true });
  fs.writeFileSync(path.join(seedDir, 'names.json.gz'), zlib.gzipSync(JSON.stringify(NAMES)));
  const index = { patch: 'SS14', tables: [] };
  for (const t of tables) {
    fs.writeFileSync(path.join(seedDir, `${t.id}.json.gz`), zlib.gzipSync(JSON.stringify(t)));
    index.tables.push({ id: t.id, title: t.title, kind: t.kind, ref: t.ref, rows: t.rows.length, hash: sha(JSON.stringify(t.rows)) });
  }
  fs.writeFileSync(path.join(seedDir, 'index.json'), JSON.stringify(index));

  // Prix (base créée par un premier lancement) : Elixir of Oblivion (5011, a une fiche « goods ») et Sparks of Moth
  // Fire (1001, prix seulement).
  const start = () => {
    const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DATAHUB_SEED: seedDir }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    srv.log = '';
    srv.stdout.on('data', (d) => (srv.log += d));
    srv.stderr.on('data', (d) => (srv.log += d));
    return srv;
  };
  const ready = async (srv) => {
    for (let i = 0; i < 150 && !/TLI Companion server sur/.test(srv.log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(srv.log), 'serveur démarré\n' + srv.log);
  };
  let srv = start();
  try {
    await ready(srv);
    const db = openDb(path.join(dir, 'tli.db'));
    const league = require('../server/leagues').configure().DEFAULT;
    for (const [id, price] of [[5011, 12], [1001, 3]]) for (let k = 0; k < 5; k++) {
      db.prepare('INSERT INTO price_obs_anon (league, contributor, item_id, price, ts) VALUES (?, ?, ?, ?, ?)').run(league, 'c' + k, id, price, Date.now() - 1000);
    }
    // Comptes : alice publie un build.
    const id = crypto.randomUUID();
    const web = crypto.randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, 'alice', sha('x'), Date.now());
    db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
    db.close();

    const base = `http://127.0.0.1:${port}`;
    const H = { 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099', Cookie: `tlic_s=${web}`, 'Content-Type': 'application/json', 'X-Forwarded-For': '10.3.0.1' };
    const sh = await (await fetch(base + '/api/v/share', { method: 'POST', headers: H, body: JSON.stringify({ code: encode(build()), title: 'Erika poison' }) })).json();
    assert.ok(sh.id, 'partagé ' + JSON.stringify(sh));
    assert.strictEqual((await fetch(`${base}/api/v/${sh.id}/publish`, { method: 'POST', headers: H, body: '{}' })).status, 200, 'publié');
    const priv = await (await fetch(base + '/api/v/share', { method: 'POST', headers: H, body: JSON.stringify({ code: encode(build({ tree: 'Anger', hero: 'Rehan', skill: 'Whirlwind' })), title: 'Erika secret' }) })).json();
    assert.ok(priv.id, 'build privé');

    // En-tête : /api/me/session répond 200 même sans compte (pas d'erreur 401 dans la console) ; /api/me garde son 401.
    const UA = { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': '10.6.0.1' };
    let r0 = await fetch(base + '/api/me/session', { headers: UA });
    assert.deepStrictEqual([r0.status, await r0.json()], [200, { me: null }], 'visiteur : 200, me null');
    r0 = await fetch(base + '/api/me/session', { headers: { ...UA, Cookie: 'tlic_s=wrong' } });
    assert.deepStrictEqual([r0.status, (await r0.json()).me], [200, null], 'cookie inconnu : 200, me null');
    r0 = await fetch(base + '/api/me/session', { headers: { ...UA, Cookie: `tlic_s=${web}` } });
    assert.strictEqual((await r0.json()).me.name, 'alice', 'connecté : le profil');
    assert.strictEqual((await fetch(base + '/api/me', { headers: UA })).status, 401, '/api/me inchangé');

    let ip = 1;
    const get = async (q, lang = 'en', status = 200) => {
      const r = await fetch(`${base}/api/search?q=${encodeURIComponent(q)}&lang=${lang}`, { headers: { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': `10.4.0.${ip++}` } });
      const j = await r.json();
      assert.strictEqual(r.status, status, `${q} : ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
      return j;
    };
    const group = (j, id) => (j.groups.find((g) => g.id === id) || { items: [] }).items;

    await get('x', 'en', 400);
    await get('', 'en', 400);

    // Héros : le nom ou le trait, vers les builds publics de son arbre (avec leur nombre).
    let j = await get('wind stalker');
    let h = group(j, 'hero');
    assert.strictEqual(h[0].url, '/b?tree=Wind_Stalker', 'héros -> /b?tree=');
    assert.strictEqual(h[0].count, 1, 'un build public');
    assert.ok(h[0].icon && h[0].icon.startsWith('/tlidb/'), 'portrait servi par le site');
    assert.strictEqual(group(await get('Vendetta'), 'hero').find((x) => x.name === "Vendetta's Sting").url, '/b?tree=Vendettas_Sting', 'arbre écrit comme dans les builds');
    assert.deepStrictEqual(group(await get('ring'), 'hero'), [], 'début de mot seulement (pas « Lightbringer »)');
    assert.strictEqual(group(await get('incarnation'), 'hero').find((x) => /Incarnation/.test(x.name)).url, '/b?tree=Incarnation_of_the_Gods', 'casse des builds');

    // Builds publics seulement : titre, auteur, compétence.
    j = await get('erika');
    assert.deepStrictEqual(group(j, 'build').map((b) => b.url), [`/b/${sh.id}`], 'build public, pas le privé');
    assert.ok(group(j, 'build')[0].sub.includes('alice'), 'auteur');
    assert.deepStrictEqual(group(await get('corrosive'), 'build').map((b) => b.url), [`/b/${sh.id}`], 'par compétence');

    // Fiches de /data : compétence (nom traduit), légendaire, objet avec son prix.
    j = await get('bolt', 'ru');
    assert.deepStrictEqual(group(j, 'skill').map((x) => [x.name, x.url]), [['Молния', '/data?k=skill&id=10']], 'compétence, nom traduit');
    assert.strictEqual(group(await get('молния', 'ru'), 'skill').length, 1, 'cherchée dans sa langue');
    assert.strictEqual(group(await get('ring of test'), 'legendary')[0].url, '/data?k=legendary&id=5', 'légendaire');
    j = await get('elixir of oblivion');
    const el = group(j, 'item').find((x) => x.name === 'Elixir of Oblivion');
    assert.ok(el, 'objet trouvé ' + JSON.stringify(j));
    assert.deepStrictEqual([el.url, el.price], ['/data?k=goods&id=5011', '/prices/5011'], 'fiche + page de prix');
    assert.ok(!group(j, 'item').some((x) => x.name === 'Bound Elixir of Oblivion' && x.price), 'pas de prix pour la version liée');
    j = await get('sparks of moth');
    assert.deepStrictEqual(group(j, 'item').map((x) => [x.url, x.price]), [['/prices/1001', '/prices/1001']], 'prix seulement');

    // Pages de genre de /data.
    assert.ok(group(await get('compét', 'fr'), 'data').some((x) => x.url === '/data?k=skill' && x.kind === 'page'), 'page « Compétences »');

    // Plafonds : par groupe et en tout.
    j = await get('or');
    let total = 0;
    for (const g of j.groups) { assert.ok(g.items.length <= GROUP_MAX[g.id], `${g.id} plafonné`); total += g.items.length; }
    assert.ok(total <= TOTAL_MAX && total > GROUP_MAX.item, 'plafond total ' + total);
    assert.strictEqual((await get('o'.repeat(200), 'en')).q.length, 60, 'texte coupé');

    // Limite de débit par IP.
    const one = () => fetch(`${base}/api/search?q=ab`, { headers: { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': '10.5.0.1' } });
    for (let k = 0; k < SEARCH_RATE; k++) assert.strictEqual((await one()).status, 200);
    assert.strictEqual((await one()).status, 429, 'limite par IP');
    console.log('site-search: OK');
  } catch (e) {
    console.error(srv.log.slice(-3000));
    throw e;
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
