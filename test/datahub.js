// Base de données ouverte du jeu (server/datahub.js) : comparaison valeur par valeur, import des tables, API publique
// (CORS, téléchargements versionnés, paquet complet), propositions (rien n'est écrasé, erreurs claires), revue par les
// validateurs seulement (pas ses propres propositions), versions, annulation par un admin, journal, mise à jour de la
// source devenue proposition. Base vide. Lancé par npm test.
const assert = require('assert');
const { tmpDir, openDb, cleanup } = require('./_tmp');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { diffValues, same, setAt, pathText, dedupeDesc } = require('../server/datahub');
const { rowsOf } = require('../scripts/datahub-seed');
const { buildNames, statTemplate, tagNames } = require('../scripts/datahub-names');

// ---------- Texte d'une stat tiré d'un affixe : « +(91–117) Strength » -> « +{v} Strength » ----------
assert.deepStrictEqual(statTemplate('+(91–117) Strength', 91, 117).t, '+{v} Strength');
assert.deepStrictEqual(statTemplate('+90 Strength', 90, 90).t, '+{v} Strength');
assert.deepStrictEqual(statTemplate('+(10–20)% Attack Speed', 0.1, 0.2), { t: '+{v}% Attack Speed', k: 100, abs: undefined });
assert.strictEqual(statTemplate('+3% x, +3 y', 3, 3), null, 'deux fois la valeur : ambigu');
// Description du TOB : le dernier bloc qui répète des lignes déjà dites est retiré, pas un bloc qui apporte une ligne.
assert.deepStrictEqual(dedupeDesc(['Intro.\nA', 'Part:\nB +2', 'B +2\nA.']), ['Intro.\nA', 'Part:\nB +2']);
assert.deepStrictEqual(dedupeDesc(['A', 'A\nC']), ['A', 'A\nC']);
// Noms des tags : intersection des noms TOB sur les compétences qui portent le numéro, puis élimination.
assert.deepStrictEqual(tagNames(
  [{ name: 'A', tags: ['Fire', 'Attack'] }, { name: 'B', tags: ['Fire', 'Spell'] }, { name: 'C', tags: ['Attack'] }],
  [{ name: 'A', tags: [1, 2] }, { name: 'B', tags: [1, 3] }, { name: 'C', tags: [2] }, { name: 'Z', tags: [9] }]),
{ 1: 'Fire', 2: 'Attack', 3: 'Spell' });

// ---------- Noms en jeu : la table tli-game-names passe devant nos correspondances ----------
{
  const tmp = tmpDir('dh-names-');
  const tables = path.join(tmp, 'derived');
  const gn = path.join(tmp, 'tli-game-names');
  fs.mkdirSync(tables);
  fs.mkdirSync(gn);
  const w = (dir, f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v));
  w(tables, 'skill-stones.json', [{ id: 1370, items: [{ id: 7047 }] }, { id: 1371, items: [] }]);
  w(tables, 'supports.json', {});
  w(tables, 'talents.json', [{ id: 100011 }]);
  w(tables, 'character-buffs.json', [{ id: 5 }, { id: 6 }]);
  // 109010300 = « +(91–117) Strength » (data/gear_affixes.json) : la stat 101010001 devient « +{v} Strength ».
  w(tables, 'affixes.json', [{ id: 109010300, effects: [[101010001, [{ roll: 0 }]]], ranges: [[91, 117]] }, { id: 999999001, effects: [[101010001, []]], ranges: [[5, 8]] }]);
  w(gn, 'skills.json', [{ id: '7047', name: 'Chain Lightning Test', names: { ru: 'Цепная молния', 'zh-CN': '闪电链', ko: '번개 사슬' }, skillId: 1370 },
    { id: '7048', name: 'Other Test', names: { ru: 'Другое' }, skillId: 1371 }]);
  w(gn, 'talent-variants.json', [{ id: '100011', name: 'Elimination Test', names: { ru: 'Устранение', 'zh-CN': '淘汰' } }]);
  w(gn, 'buffs.json', [{ id: '5', name: 'Buff Test', names: {} }, { id: '6', name: null, names: {} }]);
  w(gn, 'probe-effects.json', [{ id: '12000', name: 'Probe Test', names: { ru: 'Зонд', 'zh-CN': '探针', ko: '탐침' }, rarity: 'rare', effects: [{ scope: 'drops', values: [20] }] }]);
  w(gn, 'compass-effects.json', [{ id: '10001', name: 'Compass Test', names: {}, rarity: 'legendary', effects: [] }]);
  const N = buildNames(tables, gn).tables;
  assert.deepStrictEqual([N.probes['12000'].en, N.probes['12000'].ru, N.probes['12000'].zh, N.probes['12000'].ko, N.probes['12000'].sub], ['Probe Test', 'Зонд', '探针', '탐침', 'Rare'], 'sonde : noms de tli-game-names');
  assert.match(N.probes['12000'].icon || '', /^https:\/\/tlicompanion\.com\/tlidb\/.+Probe.+\.webp$/, 'icône de l’objet du même id, servie par le site');
  assert.strictEqual(N.compasses['10001'].en, 'Compass Test');
  assert.deepStrictEqual([N['skill-stones']['1370'].en, N['skill-stones']['1370'].ru, N['skill-stones']['1370'].zh, N['skill-stones']['1370'].ko],
    ['Chain Lightning Test', 'Цепная молния', '闪电链', '번개 사슬'], 'un id -> noms en/ru/zh/ko (objet de la pierre)');
  assert.strictEqual(N['skill-stones']['1371'].en, 'Other Test', 'sinon skillId = numéro de la pierre');
  assert.deepStrictEqual([N.talents['100011'].en, N.talents['100011'].ru, N.talents['100011'].zh], ['Elimination Test', 'Устранение', '淘汰'], 'talent : passe devant le TOB');
  assert.strictEqual(N['character-buffs']['5'].en, 'Buff Test');
  assert.ok(!N['character-buffs']['6'], 'pas de nom : pas de ligne');
  const B = buildNames(tables, gn);
  assert.deepStrictEqual(B.stats['101010001'], { t: '+{v} Strength' }, 'modèle de la stat');
  assert.strictEqual(B.texts['999999001'], '+5–8 Strength', 'affixe sans texte : recomposé depuis la stat');
  assert.match(buildNames(tables, gn).notice, /tli-game-names.*CC0 1.0.*belong to XD Inc..*NOT covered by the CC0/);
  // Sans la table de noms : nos correspondances seules, et la notice ne la cite pas.
  const none = buildNames(tables, null);
  assert.ok(!(none.tables['character-buffs'] || {})['5'], 'sans tli-game-names');
  assert.doesNotMatch(none.notice, /tli-game-names/);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---------- Comparaison ----------
assert.ok(same({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }));
assert.ok(!same({ a: 1 }, { a: 1, b: undefined }));
assert.deepStrictEqual(diffValues({ id: 1, levels: [{ l: 1, d: 10 }, { l: 2, d: 20 }] }, { id: 1, levels: [{ l: 1, d: 10 }, { l: 2, d: 25 }] }),
  [{ path: ['levels', 1, 'd'], old: 20, new: 25 }], 'valeur la plus fine');
assert.deepStrictEqual(diffValues({ a: [1, 2] }, { a: [1, 2, 3] }), [{ path: ['a'], old: [1, 2], new: [1, 2, 3] }], 'longueur changée : tableau entier');
assert.deepStrictEqual(diffValues({ a: { x: 1 } }, { a: { x: 1, y: 2 } }), [{ path: ['a'], old: { x: 1 }, new: { x: 1, y: 2 } }]);
const probs = [];
assert.deepStrictEqual(diffValues({ a: 1, b: 2 }, { b: 3, zz: 1 }, [], [], true, probs), [{ path: ['b'], old: 2, new: 3 }], 'envoi partiel : champ absent laissé');
assert.deepStrictEqual(probs, ['unknown field "zz"']);
assert.deepStrictEqual(setAt({ a: [1, { b: 2 }] }, ['a', 1, 'b'], 5), { a: [1, { b: 5 }] });
assert.strictEqual(pathText(['levels', 3, 'effectiveness']), 'levels[3].effectiveness');
// Lignes d'une table : id, clé choisie, objet ; doublon refusé.
assert.deepStrictEqual(rowsOf([{ stoneId: 5, x: 1 }], { id: 't', key: ['stoneId'] }).map((r) => r.id), ['5']);
assert.deepStrictEqual(rowsOf([{ types: [1, 2], x: 1 }], { id: 't', key: ['types'] }).map((r) => r.id), ['1.2']);
assert.deepStrictEqual(rowsOf({ a: { g: 'P' }, b: [1] }, { id: 't' }).map((r) => r.data), [{ g: 'P' }, { value: [1] }]);
assert.throws(() => rowsOf([{ id: 1 }, { id: 1 }], { id: 't' }), /double/);

// Le manifeste ne publie rien de TorchOfBuilding ni de licence pas claire, jamais de prix.
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'datahub-sources.json'), 'utf8'));
for (const t of manifest.tables) {
  const s = manifest.sources[t.source];
  assert.ok(s && /^CC0/.test(s.license), `${t.id} : source CC0`);
  assert.ok(!/price|torchofbuilding|tlidb|tli-pob/i.test(JSON.stringify(t)), `${t.id} : rien de prix / TorchOfBuilding / tlidb`);
}

// Catégorie Cartes : sondes et compas lus dans tli-game-names, sans les champs de noms (texte du jeu, servi à part).
for (const [id, file] of [['probes', 'probe-effects.json'], ['compasses', 'compass-effects.json']]) {
  const t = manifest.tables.find((x) => x.id === id);
  assert.ok(t && t.source === 'tli-game-names' && t.file === file && t.kind === 'game-file', `${id} déclarée`);
  assert.deepStrictEqual(t.omit, ['name', 'names'], `${id} : noms retirés des valeurs`);
}

(async () => {
  const dir = tmpDir('tli-datahub-');
  const seedDir = path.join(dir, 'seed');
  const port = 24000 + Math.floor(Math.random() * 2000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const tok = () => crypto.randomBytes(32).toString('base64url');
  // Noms en jeu, à part (pas sous CC0) : « Flame Orb » n'est pas dans les données, on le trouve quand même.
  const NAMES1 = { notice: 'Names: (c) XD Inc., NOT CC0', tables: { skills: { 1: { en: 'Flame Orb', zh: '火球', ru: 'Огненный шар', ko: '화염 구슬', icon: '/i/orb.webp', sub: 'Spell' } },
    probes: { 12000: { en: 'Flourishing Profound Probe', zh: '繁荣之幽邃探针', sub: 'Rare' } }, compasses: { 10001: { en: 'Sinful Plunder Compass', sub: 'Rare' } } },
    texts: { 20: '+20 Test' }, stats: { 5: { t: '+{v} Frost' } } };
  const writeSeed = (skills, names = NAMES1) => {
    fs.mkdirSync(seedDir, { recursive: true });
    fs.writeFileSync(path.join(seedDir, 'names.json.gz'), zlib.gzipSync(JSON.stringify(names)));
    const tables = [
      { id: 'skills', title: 'Skills', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', sourceId: 'src:abc', file: 'data/derived/skills.json', commit: 'c1', url: 'https://github.com/SheF1k/tli-dps-calc/blob/c1/data/derived/skills.json' }, rows: skills },
      { id: 'refers', title: 'Refers', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'data/xchg-affixes.json#refers' }, rows: [{ id: '1|a_b', data: { id: '51', g: 'Prefix' } }] },
    ];
    const index = { patch: 'SS14', tables: [] };
    for (const t of tables) {
      fs.writeFileSync(path.join(seedDir, `${t.id}.json.gz`), zlib.gzipSync(JSON.stringify(t)));
      index.tables.push({ id: t.id, title: t.title, kind: t.kind, ref: t.ref, rows: t.rows.length, hash: sha(JSON.stringify(t.rows)) });
    }
    fs.writeFileSync(path.join(seedDir, 'index.json'), JSON.stringify(index));
  };
  const skills = [
    { id: '1', data: { id: 1, name: 'Fireball', levels: [{ level: 1, dmg: 10 }, { level: 2, dmg: 20 }] } },
    { id: '2', data: { id: 2, name: 'Frost Nova', levels: [{ level: 1, dmg: 5 }] } },
  ];
  writeSeed(skills);
  // Guides des systèmes du jeu (table « system ») : un système avec deux parties de texte, et « Tip » (pas un système).
  const sysDir = path.join(dir, 'systems');
  fs.mkdirSync(sysDir);
  fs.writeFileSync(path.join(sysDir, 'index.json'), JSON.stringify([{ slug: 'Craft', title: 'Craft', tabs: [] }, { slug: 'Tip', title: 'Tip', tabs: [] }]));
  fs.writeFileSync(path.join(sysDir, 'Craft.json'), JSON.stringify({ slug: 'Craft', tabs: [
    { id: 'Affix', parts: [{ type: 'table', head: [], rows: [] }] },
    { id: 'Craft', parts: [{ type: 'text', text: 'Crafting adds affixes.\nTruth Embers can be used to re-roll the values.' }, { type: 'text', text: 'Second part.' }] },
  ] }));
  fs.writeFileSync(path.join(sysDir, 'Tip.json'), JSON.stringify({ slug: 'Tip', tabs: [{ id: 'Tip', parts: [{ type: 'text', text: 'A tip.' }] }] }));
  const start = async () => {
    const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DATAHUB_SEED: seedDir, DATAHUB_SYSTEM_DIR: sysDir }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    srv.stdout.on('data', (d) => (log += d));
    srv.stderr.on('data', (d) => (log += d));
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    srv.log = () => log;
    return srv;
  };
  let srv = await start();
  try {
    const db = openDb(path.join(dir, 'tli.db'));
    const users = {};
    for (const name of ['admin', 'val', 'bob', 'carl']) {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(tok()), Date.now());
      const web = tok();
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      users[name] = { id, web };
    }
    fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [users.admin.id], adminIds: [users.admin.id] }));
    const base = `http://127.0.0.1:${port}`;
    const anon = { 'User-Agent': 'Mozilla/5.0 test' };
    const site = (u) => ({ Cookie: `tlic_s=${u.web}`, 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099' });
    const call = async (method, p, headers = anon, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
      const text = await r.text();
      let json = {};
      try { json = JSON.parse(text); } catch { /* pas du JSON */ }
      return { status: r.status, json, headers: r.headers };
    };
    const ok = (r, msg) => { assert.strictEqual(r.status, 200, `${msg} : ${r.status} ${JSON.stringify(r.json)}`); return r.json; };
    const err = (r, status, re, msg) => { assert.strictEqual(r.status, status, `${msg} : ${r.status} ${JSON.stringify(r.json)}`); if (re) assert.ok(re.test(r.json.error), `${msg} : ${r.json.error}`); };

    // ---------- Lecture publique ----------
    let r = await call('GET', '/api/data/v1');
    let idx = ok(r, 'index');
    assert.strictEqual(r.headers.get('access-control-allow-origin'), '*');
    assert.match(r.headers.get('cache-control'), /max-age/);
    assert.deepStrictEqual(idx.tables.map((t) => [t.id, t.version, t.rows, t.kind]), [['community-names', 1, 0, 'measured'], ['refers', 1, 1, 'game-file'], ['skills', 1, 2, 'measured'], ['system', 1, 1, 'game-file'], ['translations', 1, 0, 'measured']]);
    assert.strictEqual(idx.license, 'CC0-1.0');
    assert.strictEqual(idx.patch, 'SS14');
    assert.ok(idx.credits.some((c) => c.url === 'https://github.com/SheF1k/tli-dps-calc'), 'crédit SheF1k');
    assert.ok(idx.notPublished.excluded.some((x) => /TorchOfBuilding/.test(x.what)));
    assert.ok(!/"price/i.test(JSON.stringify(idx.tables)), 'aucun prix');
    const pre = await fetch(base + '/api/data/v1', { method: 'OPTIONS' });
    assert.strictEqual(pre.status, 204);
    assert.strictEqual(pre.headers.get('access-control-allow-origin'), '*');
    err(await call('POST', '/api/data/v1'), 405, /read-only/, 'API en lecture seule');
    err(await call('GET', '/api/data/v1/tables/nope'), 404, /unknown table/, 'table inconnue');
    let t = ok(await call('GET', '/api/data/v1/tables/skills'), 'table');
    assert.strictEqual(t.total, 2);
    assert.strictEqual(t.table.source.sourceId, 'src:abc');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills?q=frost'), 'recherche').rows[0].id, '2');
    // ---------- Noms lisibles ----------
    const r1 = t.rows.find((x) => x.id === '1');
    assert.strictEqual(r1.label, 'Flame Orb');
    assert.strictEqual(r1.name, 'Flame Orb');
    assert.deepStrictEqual(r1.names, { en: 'Flame Orb', zh: '火球', ru: 'Огненный шар', ko: '화염 구슬' });
    assert.strictEqual(r1.icon, '/i/orb.webp');
    assert.strictEqual(t.rows[0].id, '1', "lignes nommées d'abord");
    assert.match(t.rows.find((x) => x.id === '2').label, /#2$/, 'sans nom : « Table #id », jamais un hachage');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills?q=orb'), 'recherche par nom').rows[0].id, '1');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills?lang=zh'), 'zh').rows.find((x) => x.id === '1').label, '火球');
    // Un id -> nom en/ru/zh/ko selon ?lang= ; fr reste en anglais (le jeu n'existe pas en français).
    for (const [lang, want] of [['en', 'Flame Orb'], ['fr', 'Flame Orb'], ['ru', 'Огненный шар'], ['zh', '火球'], ['ko', '화염 구슬']]) {
      const row = ok(await call('GET', `/api/data/v1/tables/skills/rows/1?lang=${lang}`), lang);
      assert.strictEqual(row.label, want, `label ${lang}`);
      const lst = ok(await call('GET', `/api/data/v1/tables/skills?lang=${lang}`), lang).rows.find((x) => x.id === '1');
      assert.deepStrictEqual([lst.name, lst.label], [want, want], `name ${lang}`);
    }
    assert.strictEqual(ok(await call('GET', '/api/data/v1/search?q=' + encodeURIComponent('огненный') + '&lang=ru'), 'nom russe').results[0].label, 'Огненный шар');
    assert.deepStrictEqual(ok(await call('GET', '/api/data/v1'), 'langues').names.languages, ['en', 'zh', 'ru', 'ko']);
    // Textes en jeu des numéros cités dans la fiche (affixes, stats), avec la notice des noms.
    const tx1 = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'textes');
    assert.deepStrictEqual([tx1.texts, tx1.stats], [{ 20: '+20 Test' }, {}]);
    assert.match(tx1.textsNotice, /NOT CC0/);
    assert.deepStrictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'stats').stats, { 5: { t: '+{v} Frost' } });
    const idxFr = ok(await call('GET', '/api/data/v1?lang=fr'), 'index fr');
    assert.strictEqual(idxFr.lang, 'fr');
    assert.strictEqual(idxFr.kinds.measured.label, 'Mesuré en jeu');
    assert.ok(idxFr.kinds.measured.help.length > 10, 'explication du type');
    assert.match(idxFr.names.notice, /NOT CC0/);
    assert.ok(Array.isArray(idxFr.groups) && idxFr.groups.length, 'thèmes');
    assert.strictEqual(ok(await call('GET', '/api/data/v1?lang=xx'), 'langue inconnue').lang, 'en');
    let sr = ok(await call('GET', '/api/data/v1/search?q=flame&lang=zh'), 'recherche globale');
    assert.deepStrictEqual(sr.results.map((x) => [x.table, x.id, x.label, x.icon, x.kind]), [['skills', '1', '火球', '/i/orb.webp', 'measured']]);
    assert.strictEqual(sr.results[0].url, '/api/data/v1/tables/skills/rows/1');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/search?q=' + encodeURIComponent('火球')), 'nom chinois').results[0].id, '1');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/search?q=a_b'), 'id exact').total, 0);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/search?q=' + encodeURIComponent('1|a_b')), 'id exact').results[0].table, 'refers');
    err(await call('GET', '/api/data/v1/search?q=f'), 400, /2 characters/, 'recherche trop courte');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/search?q=flame'), 'CORS').results.length, 1);
    const rd = ok(await call('GET', '/api/data/v1/tables/skills/rows/1?lang=fr'), 'fiche fr');
    assert.strictEqual(rd.label, 'Flame Orb');
    assert.strictEqual(rd.kindLabel, 'Mesuré en jeu');
    assert.match(rd.namesNotice, /NOT CC0/);
    let row = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'ligne');
    assert.deepStrictEqual(row.history, []);
    assert.strictEqual(row.kind, 'measured');
    assert.strictEqual(row.imported.version, 1);
    ok(await call('GET', '/api/data/v1/tables/refers/rows/' + encodeURIComponent('1|a_b')), 'id avec caractères spéciaux');
    r = await call('GET', '/api/data/v1/download/skills.json');
    let file = ok(r, 'téléchargement');
    assert.strictEqual(r.headers.get('access-control-allow-origin'), '*');
    assert.strictEqual(r.headers.get('cache-control'), 'public, max-age=300', 'dernière version : cache court');
    assert.strictEqual(file.format, 'tlicompanion-gamedata');
    assert.strictEqual(file.version, 1);
    assert.strictEqual(file.license, 'CC0-1.0');
    assert.strictEqual(file.rows.length, 2);
    assert.strictEqual(file.rows.find((x) => x.id === '1').label, 'Flame Orb', 'nom dans le fichier');
    assert.match(file.namesNotice, /NOT CC0/);
    r = await call('GET', '/api/data/v1/download/skills.ss14-v1.json');
    ok(r, 'version 1');
    assert.match(r.headers.get('cache-control'), /immutable/);
    let pack = ok(await call('GET', '/api/data/v1/download/pack.json'), 'paquet');
    assert.strictEqual(pack.tables.length, 5);
    const rev0 = pack.revision;

    // ---------- Propositions ----------
    err(await call('POST', '/api/datahub/proposals', anon, { table: 'skills' }), 401, null, 'connexion requise');
    const bob = site(users.bob);
    const good = { table: 'skills', kind: 'measured', source: 'https://example.com/test-run', reason: 'Measured in game at level 2' };
    err(await call('POST', '/api/datahub/proposals', bob, '{oops'), 400, /invalid JSON/, 'JSON invalide');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, table: 'nope', rows: [] }), 404, /unknown table/, 'table inconnue');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, rows: [{ id: '99', data: { name: 'x' } }] }), 400, /unknown id "99"/, 'id inconnu');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, rows: [{ id: '1', data: { color: 'red' } }] }), 400, /unknown field "color"/, 'champ inconnu');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, rows: [{ id: '1', data: { id: 7 } }] }), 400, /cannot be changed/, 'id non modifiable');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, rows: [{ id: '1', data: { name: 'Fireball' } }] }), 400, /nothing changed/, 'rien de changé');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, source: '', rows: [{ id: '1', data: { name: 'X' } }] }), 400, /source required/, 'source obligatoire');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, reason: '', rows: [{ id: '1', data: { name: 'X' } }] }), 400, /reason required/, 'raison obligatoire');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, kind: 'guess', rows: [{ id: '1', data: { name: 'X' } }] }), 400, /kind/, 'kind');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, file: { ...file, table: 'refers' } }), 400, /this file is for table "refers"/, 'mauvaise table');
    // Le fichier téléchargé, modifié et renvoyé : 2 valeurs changées.
    const edited = JSON.parse(JSON.stringify(file));
    edited.rows[0].data.levels[1].dmg = 25;
    edited.rows[1].data.name = 'Frost Nova II';
    let p1 = ok(await call('POST', '/api/datahub/proposals', bob, { ...good, file: edited }), 'proposition');
    assert.strictEqual(p1.changes, 2);
    assert.strictEqual(p1.status, 'pending');
    // Rien n'est écrasé : la table publique ne change pas.
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'ligne').data.levels[1].dmg, 20);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'ligne').pendingChanges, 1);
    // Une valeur seule.
    const p2 = ok(await call('POST', '/api/datahub/proposals', bob, { ...good, row: '1', path: 'levels.0.dmg', value: 11 }), 'une valeur');
    err(await call('POST', '/api/datahub/proposals', bob, { ...good, row: '1', path: 'levels.9.dmg', value: 1 }), 400, /unknown value "levels\[9\]\.dmg"/, 'chemin inconnu');
    let mine = ok(await call('GET', '/api/datahub/proposals?mine=1', bob), 'mes propositions').proposals;
    assert.strictEqual(mine.length, 2);
    const pr1 = mine.find((x) => x.id === p1.id);
    assert.deepStrictEqual(pr1.changes.map((c) => [c.row, c.pathText, c.old, c.new, c.status]), [['1', 'levels[1].dmg', 20, 25, 'pending'], ['2', 'name', 'Frost Nova', 'Frost Nova II', 'pending']]);

    // ---------- Permissions ----------
    err(await call('GET', '/api/datahub/proposals', bob), 403, /validators only/, 'liste : validateurs seulement');
    err(await call('POST', '/api/datahub/decide', bob, { changeIds: [pr1.changes[0].id], decision: 'accept' }), 403, /validators only/, 'non-validateur ne peut pas accepter');
    err(await call('PUT', '/api/datahub/validators', bob, { add: 'carl' }), 403, /admins only/, 'validateurs : admins seulement');
    let meVal = ok(await call('GET', '/api/datahub/me', site(users.val)), 'me');
    assert.strictEqual(meVal.validator, false);
    assert.deepStrictEqual(ok(await call('PUT', '/api/datahub/validators', site(users.admin), { add: 'val' }), 'ajout validateur').validators, [users.val.id]);
    err(await call('PUT', '/api/datahub/validators', site(users.admin), { add: 'nobody' }), 404, /unknown account/, 'compte inconnu');
    assert.strictEqual(ok(await call('GET', '/api/datahub/me', site(users.val)), 'me').validator, true);
    assert.strictEqual(ok(await call('GET', '/api/datahub/validators', site(users.admin)), 'liste').validators[0].name, 'val');
    const val = site(users.val);

    // ---------- Revue ----------
    let pending = ok(await call('GET', '/api/datahub/proposals', val), 'à revoir').proposals;
    assert.deepStrictEqual(pending.map((x) => x.id), [p1.id, p2.id]);
    assert.strictEqual(pending[0].by, 'bob');
    assert.strictEqual(pending[0].changes[0].conflict, false);
    const [cA, cB] = pending[0].changes;
    err(await call('POST', '/api/datahub/decide', val, { changeIds: [cB.id], decision: 'reject' }), 400, /comment is required/, 'refus : commentaire obligatoire');
    let d = ok(await call('POST', '/api/datahub/decide', val, { changeIds: [cA.id], decision: 'accept', comment: 'Checked in game' }), 'accepter');
    assert.deepStrictEqual(d.versions, { skills: 2 });
    ok(await call('POST', '/api/datahub/decide', val, { changeIds: [cB.id], decision: 'reject', comment: 'The name did not change' }), 'refuser');
    err(await call('POST', '/api/datahub/decide', val, { changeIds: [cA.id], decision: 'accept' }), 409, /already accepted/, 'déjà décidé');
    row = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'ligne après');
    assert.strictEqual(row.data.levels[1].dmg, 25);
    assert.strictEqual(row.version, 2);
    assert.deepStrictEqual(Object.keys(row.values), ['levels[1].dmg'], 'source propre à la valeur changée');
    assert.strictEqual(row.values['levels[1].dmg'].source, good.source);
    assert.strictEqual(row.values['levels[1].dmg'].kind, 'measured');
    assert.strictEqual(row.history.length, 1);
    assert.strictEqual(row.history[0].reason, good.reason);
    assert.strictEqual(row.history[0].by, 'bob');
    assert.strictEqual(row.history[0].reviewer, 'val');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'refusé').data.name, 'Frost Nova', 'valeur refusée non appliquée');
    mine = ok(await call('GET', '/api/datahub/proposals?mine=1', bob), 'statut').proposals;
    const done1 = mine.find((x) => x.id === p1.id);
    assert.strictEqual(done1.status, 'done');
    assert.deepStrictEqual(done1.counts, { accepted: 1, rejected: 1 });
    assert.strictEqual(done1.changes[1].comment, 'The name did not change');
    // Nouvelle version : fichier régénéré, l'ancien reste téléchargeable, paquet à jour.
    file = ok(await call('GET', '/api/data/v1/download/skills.json'), 'v2');
    assert.strictEqual(file.version, 2);
    assert.strictEqual(file.rows[0].data.levels[1].dmg, 25);
    assert.ok(file.rows[0].values['levels[1].dmg']);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/download/skills.ss14-v1.json'), 'v1').rows[0].data.levels[1].dmg, 20);
    pack = ok(await call('GET', '/api/data/v1/download/pack.json'), 'paquet 2');
    assert.ok(pack.revision > rev0);
    assert.strictEqual(pack.tables.find((x) => x.table === 'skills').version, 2);
    idx = ok(await call('GET', '/api/data/v1'), 'index 2');
    assert.strictEqual(idx.tables.find((x) => x.id === 'skills').download.versioned, '/api/data/v1/download/skills.ss14-v2.json');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/changes'), 'journal').changes[0].new, 25);

    // Pas ses propres propositions ; un autre validateur (ici l'admin) peut.
    const p3 = ok(await call('POST', '/api/datahub/proposals', val, { ...good, row: '2', path: 'levels.0.dmg', value: 6 }), 'proposition du validateur');
    const c3 = ok(await call('GET', `/api/datahub/proposals/${p3.id}`, val), 'détail').changes[0];
    err(await call('POST', '/api/datahub/decide', val, { changeIds: [c3.id], decision: 'accept' }), 403, /your own proposal/, 'pas sa propre proposition');
    err(await call('GET', `/api/datahub/proposals/${p3.id}`, bob), 404, null, "pas la proposition d'un autre");
    ok(await call('POST', '/api/datahub/decide', site(users.admin), { changeIds: [c3.id], decision: 'accept' }), 'admin accepte');

    // Conflit : la valeur a changé depuis la proposition.
    const pA = ok(await call('POST', '/api/datahub/proposals', bob, { ...good, row: '2', path: 'name', value: 'Nova A' }), 'A');
    const pB = ok(await call('POST', '/api/datahub/proposals', site(users.carl), { ...good, row: '2', path: 'name', value: 'Nova B' }), 'B');
    const cPA = ok(await call('GET', `/api/datahub/proposals/${pA.id}`, val), 'A').changes[0];
    ok(await call('POST', '/api/datahub/decide', val, { changeIds: [cPA.id], decision: 'accept' }), 'accepte A');
    const cPB = ok(await call('GET', `/api/datahub/proposals/${pB.id}`, val), 'B').changes[0];
    assert.match(cPB.rowLabel, /#2$/, 'entrée lisible dans la revue');
    assert.strictEqual(cPB.conflict, true);
    assert.strictEqual(cPB.current, 'Nova A');
    err(await call('POST', '/api/datahub/decide', val, { changeIds: [cPB.id], decision: 'accept' }), 409, /live value changed/, 'conflit');
    // Retrait par son auteur.
    ok(await call('POST', `/api/datahub/proposals/${pB.id}/withdraw`, site(users.carl)), 'retrait');
    assert.strictEqual(ok(await call('GET', '/api/datahub/proposals?mine=1', site(users.carl)), 'carl').proposals[0].status, 'withdrawn');

    // ---------- Annulation (admin) ----------
    err(await call('POST', '/api/datahub/revert', val, { changeIds: [cA.id], reason: 'oops' }), 403, /admins only/, 'annulation : admin');
    let rv = ok(await call('POST', '/api/datahub/revert', site(users.admin), { changeIds: [cA.id], reason: 'Wrong test' }), 'annuler');
    const vAfter = rv.versions.skills;
    row = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'annulé');
    assert.strictEqual(row.data.levels[1].dmg, 20, 'ancienne valeur remise');
    assert.strictEqual(row.values, undefined, 'source de la table retrouvée');
    assert.strictEqual(row.version, vAfter);
    assert.deepStrictEqual(row.history.map((h) => [h.status, h.new]), [['reverted', 25], ['accepted', 20]]);
    err(await call('POST', '/api/datahub/revert', site(users.admin), { changeIds: [cA.id], reason: 'again' }), 409, /only accepted/, 'déjà annulé');
    // Annuler toute une version.
    rv = ok(await call('POST', '/api/datahub/revert', site(users.admin), { table: 'skills', version: ok(await call('GET', `/api/datahub/proposals/${pA.id}`, bob), 'A').changes[0].version, reason: 'Bad name' }), 'annuler une version');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'nom').data.name, 'Frost Nova');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/download/skills.json'), 'fichier').version, rv.versions.skills);

    // Journal (admin seulement).
    err(await call('GET', '/api/datahub/audit', val), 403, null, 'journal : admin');
    const acts = ok(await call('GET', '/api/datahub/audit', site(users.admin)), 'journal').audit.map((a) => a.action);
    for (const a of ['import', 'propose', 'accept', 'reject', 'withdraw', 'revert', 'validator-add']) assert.ok(acts.includes(a), `journal : ${a}`);

    // ---------- Source mise à jour : une proposition, rien d'écrasé ----------
    // D'abord une première version, laissée en attente : la suivante la remplace (une seule à valider).
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    writeSeed([...skills, { id: '3', data: { id: 3, name: 'Blink v1', levels: [] } }]);
    srv = await start();
    const waiting = async () => ok(await call('GET', '/api/datahub/proposals', val), 'en attente').proposals;
    const before = await waiting();
    const firstSrc = before.filter((x) => x.by === 'Source update');
    assert.strictEqual(firstSrc.length, 1, 'première proposition de la source');
    const pPlayer = ok(await call('POST', '/api/datahub/proposals', bob, { table: 'skills', row: '1', path: ['levels', 0, 'dmg'], value: 11, kind: 'measured', source: 'Seen in game (tooltip)', reason: 'Wrong value at level 1' }), 'proposition d un joueur');
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    writeSeed([
      { id: '1', data: { id: 1, name: 'Fireball', levels: [{ level: 1, dmg: 10 }, { level: 2, dmg: 20 }] } },
      { id: '2', data: { id: 2, name: 'Frost Nova', levels: [{ level: 1, dmg: 5 }], tags: ['cold'] } },
      { id: '3', data: { id: 3, name: 'Blink', levels: [] } },
    ], { notice: NAMES1.notice, tables: { ...NAMES1.tables, skills: { ...NAMES1.tables.skills, 2: { en: 'Frost Nova' } } } });
    srv = await start();
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills'), 'table').total, 2, 'pas de nouvelle ligne avant validation');
    // Noms changés : servis tout de suite, fichiers refaits (sans nouvelle version des valeurs).
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'nom ajouté').label, 'Frost Nova');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/download/skills.json'), 'fichier refait').rows.find((x) => x.id === '2').label, 'Frost Nova');
    pending = ok(await call('GET', '/api/datahub/proposals', val), 'source').proposals.filter((x) => x.by === 'Source update');
    assert.strictEqual(pending.length, 1);
    assert.notStrictEqual(pending[0].id, firstSrc[0].id, 'la nouvelle proposition remplace la première');
    err(await call('POST', '/api/datahub/decide', val, { proposalId: firstSrc[0].id, decision: 'accept' }), 404, /no pending value/, 'première proposition retirée');
    assert.ok((await waiting()).some((x) => x.id === pPlayer.id), 'celle du joueur attend toujours');
    ok(await call('POST', `/api/datahub/proposals/${pPlayer.id}/withdraw`, bob), 'retirée par le joueur');
    const srcChanges = pending[0].changes;
    // Ligne 2 : la valeur 6 acceptée plus tôt reste (pas dans la source) ; la source change la ligne entière (nouveau champ).
    assert.deepStrictEqual(srcChanges.map((c) => [c.row, c.pathText]).sort(), [['2', '(row)'], ['3', '(row)']].sort());
    ok(await call('POST', '/api/datahub/decide', val, { proposalId: pending[0].id, decision: 'accept' }), 'accepter toute la proposition de la source');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills'), 'table').total, 3);
    // ---------- Noms proposés par les joueurs : sur l'id lui-même (tag:2, stat:5), validés, puis partout ----------
    const nm = { table: 'community-names', kind: 'measured', source: 'Seen in game (tooltip)', reason: 'This id has no name yet' };
    err(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'skill:1', value: { en: 'x' } }), 400, /tag:<id>/, 'id de nom invalide');
    err(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'tag:2', value: { fr: 'Feu' } }), 400, /English text is required/, 'anglais obligatoire');
    err(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'desc:1', value: { en: 'Text' } }), 404, /unknown skill/, 'description : compétence inconnue');
    const pT = ok(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'tag:2', value: { en: 'Fire', fr: 'Feu', ru: '' } }), 'nom de tag');
    const pS = ok(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'stat:5', value: { en: '+{v}% Frost Damage' } }), 'nom de stat');
    for (const p of [pT, pS]) ok(await call('POST', '/api/datahub/decide', val, { proposalId: p.id, decision: 'accept' }), 'accepter le nom');
    const rT = ok(await call('GET', '/api/data/v1/tables/skills/rows/1?lang=fr'), 'tag nommé');
    assert.deepStrictEqual([rT.tags['2'].en, rT.tags['2'].fr, rT.tags['2'].community], ['Fire', 'Feu', true]);
    assert.deepStrictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'stat nommée').stats['5'], { t: '+{v}% Frost Damage', community: true });
    err(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'tag:2', value: { en: 'Fire', fr: 'Feu' } }), 400, /nothing changed/, 'même nom');
    const cn = ok(await call('GET', '/api/data/v1/download/community-names.json'), 'fichier des noms');
    assert.deepStrictEqual(cn.rows.map((x) => [x.id, x.label, x.data]).sort(), [['stat:5', 'Stat 5', { en: '+{v}% Frost Damage' }], ['tag:2', 'Tag 2', { en: 'Fire', fr: 'Feu' }]]);
    // Un meilleur nom remplace l'accepté (ancienne valeur = le nom actuel).
    const pT2 = ok(await call('POST', '/api/datahub/proposals', bob, { ...nm, row: 'tag:2', value: { en: 'Fire Skill' }, reason: 'Better name' }), 'meilleur nom');
    assert.deepStrictEqual(ok(await call('GET', `/api/datahub/proposals/${pT2.id}`, bob), 'ancien').changes[0].old, { en: 'Fire', fr: 'Feu' });
    // ---------- Écriture par l'API (outil avec une clé data) : propositions relues comme celles du site ----------
    const keyData = 'tlic_' + 'D'.repeat(43);
    const keyPrices = 'tlic_' + 'P'.repeat(43);
    const keyOther = 'tlic_' + 'O'.repeat(43);
    const insKey = db.prepare("INSERT INTO api_keys (user_id, tool, url, contact, sends, scope, status, key_hash, key_hint, created_at) VALUES (?, ?, 'https://tool.example', 'dev', 'x', ?, 'active', ?, 'xx', ?)");
    insKey.run(users.carl.id, 'TorchOfBuilding', 'data', sha(keyData), Date.now());
    insKey.run(users.carl.id, 'Prices Only', 'prices', sha(keyPrices), Date.now());
    insKey.run(users.bob.id, 'Other Tool', 'both', sha(keyOther), Date.now());
    const kh = (k) => ({ ...anon, Authorization: `Bearer ${k}` });
    const P = '/api/data/v1/proposals';
    err(await call('POST', P, anon, { items: [] }), 401, /api key required/, 'écriture : clé requise');
    err(await call('GET', P + '?mine=1', anon), 401, /api key required/, 'lecture des siennes : clé requise');
    err(await call('POST', P, kh(keyPrices), { items: [] }), 403, /not for game data/, 'clé prix seulement');
    err(await call('POST', P, kh('tlic_' + 'Z'.repeat(43)), { items: [] }), 401, null, 'clé inconnue');
    const preW = await fetch(base + P, { method: 'OPTIONS' });
    assert.match(preW.headers.get('access-control-allow-methods'), /POST/);
    err(await call('POST', P, kh(keyData), { items: Array.from({ length: 201 }, () => ({})) }), 413, /at most 200/, 'lot trop gros');
    const cur0 = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'ligne 1').data.levels[0].dmg;
    const src = { source: 'Tested in game, 3 runs' };
    const batch = ok(await call('POST', P, kh(keyData), { items: [
      { type: 'value', table: 'skills', row: '1', path: 'levels.0.dmg', value: cur0 + 1000, ...src },
      { type: 'measured', table: 'skills', row: '2', path: ['levels', 0, 'dmg'], value: 7, url: 'https://example.com/clip', patch: 'SS14', ...src },
      { type: 'value', table: 'skills', row: '1', path: 'levels.0.dmg', value: 'abc', ...src },
      { type: 'value', table: 'nope', row: '1', path: 'x', value: 1, ...src },
      { type: 'value', table: 'skills', row: '1', path: 'levels.0.dmg', value: 3, color: 'red', ...src },
      { type: 'value', table: 'skills', row: '1', path: 'levels.0.nothere', value: 3, ...src },
      { type: 'value', table: 'skills', row: '1', path: 'levels.0.dmg', value: 4 },
      { type: 'name', id: 'tag:999', names: { en: 'Lightning', fr: 'Foudre' }, ...src },
      { type: 'name', id: 'stat:5', names: { de: 'Frost' }, ...src },
      { type: 'description', skill: 1, text: { en: 'Deals damage.' }, ...src },
      { type: 'measured', table: 'skills', row: '1', path: 'levels.0.dmg', value: 5, url: 'javascript:alert(1)', ...src },
    ] }), 'lot');
    assert.deepStrictEqual([batch.accepted, batch.rejected], [3, 8]);
    assert.deepStrictEqual(batch.results.map((x) => x.ok), [true, true, false, false, false, false, false, true, false, false, false]);
    const why = batch.results.map((x) => x.error || '');
    assert.match(why[2], /expected number, got string/);
    assert.match(why[3], /unknown table/);
    assert.match(why[4], /unknown field.*color/);
    assert.match(why[5], /unknown value/);
    assert.match(why[6], /source required/);
    assert.match(why[8], /languages/);
    assert.match(why[9], /unknown skill/);
    assert.match(why[10], /url/);
    const [idV, idM, idN] = [batch.results[0].id, batch.results[1].id, batch.results[7].id];
    // Même changement déjà en attente : la proposition existante, pas une nouvelle.
    const again = ok(await call('POST', P, kh(keyData), { type: 'value', table: 'skills', row: '1', path: 'levels.0.dmg', value: cur0 + 1000, ...src }), 'doublon');
    assert.deepStrictEqual([again.results[0].id, again.results[0].duplicate], [idV, true]);
    // Le même changement déjà proposé sur le site par un joueur : son id, lisible (pas retirable) avec la clé.
    const pendSite = ok(await call('GET', '/api/datahub/proposals', site(users.val)), 'en attente').proposals.find((x) => !x.api && x.changes.some((c) => c.row === '1' && c.status === 'pending'));
    const cS = pendSite.changes.find((c) => c.status === 'pending');
    const dupS = ok(await call('POST', P, kh(keyData), { table: pendSite.table, row: cS.row, path: cS.path, value: cS.new, ...src }), 'doublon du site').results[0];
    assert.deepStrictEqual([dupS.id, dupS.duplicate], [pendSite.id, true]);
    assert.strictEqual(ok(await call('GET', `${P}/${pendSite.id}`, kh(keyData)), 'lisible').status, 'pending');
    err(await call('DELETE', `${P}/${pendSite.id}`, kh(keyData)), 404, null, 'pas retirable');
    const mineW = ok(await call('GET', P + '?mine=1', kh(keyData)), 'les miennes').proposals;
    assert.deepStrictEqual(mineW.map((x) => [x.id, x.status]), [[idN, 'pending'], [idM, 'pending'], [idV, 'pending']]);
    assert.deepStrictEqual(ok(await call('GET', P + '?mine=1', kh(keyOther)), 'pas celles des autres').proposals, []);
    // File des validateurs : le nom de l'outil, le badge API, le lien et la version.
    const queue = ok(await call('GET', '/api/datahub/proposals', site(users.val)), 'file').proposals;
    const qM = queue.find((x) => x.id === idM);
    assert.deepStrictEqual([qM.by, qM.api, qM.url, qM.patch, qM.kind], ['TorchOfBuilding', true, 'https://example.com/clip', 'SS14', 'measured']);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'rien avant validation').data.levels[0].dmg !== 7, true);
    // Le propriétaire de la clé ne peut pas accepter les propositions de son outil.
    err(await call('POST', '/api/datahub/decide', site(users.carl), { proposalId: idM, decision: 'accept' }), 403, null, 'pas un validateur');
    ok(await call('POST', '/api/datahub/decide', site(users.val), { proposalId: idM, decision: 'accept', comment: 'Matches my test' }), 'accepter');
    ok(await call('POST', '/api/datahub/decide', site(users.val), { proposalId: idV, decision: 'reject', comment: 'Off by one: see the clip' }), 'refuser');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'appliqué').data.levels[0].dmg, 7);
    const histM = ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'historique').history.pop();
    assert.deepStrictEqual([histM.by, histM.api], ['TorchOfBuilding', true], 'historique public : le nom de l outil, pas le compte');
    const gM = ok(await call('GET', `${P}/${idM}`, kh(keyData)), 'acceptée');
    assert.deepStrictEqual([gM.status, gM.changes[0].status, gM.changes[0].reviewer, gM.changes[0].note, gM.patch], ['accepted', 'accepted', 'val', 'Matches my test', 'SS14']);
    const gV = ok(await call('GET', `${P}/${idV}`, kh(keyData)), 'refusée');
    assert.deepStrictEqual([gV.status, gV.changes[0].note], ['refused', 'Off by one: see the clip']);
    // Retirer une proposition encore en attente ; plus possible ensuite.
    assert.strictEqual(ok(await call('DELETE', `${P}/${idN}`, kh(keyData)), 'retirer').status, 'withdrawn');
    err(await call('DELETE', `${P}/${idN}`, kh(keyData)), 409, /no longer pending/, 'déjà retirée');
    err(await call('DELETE', `${P}/${idM}`, kh(keyOther)), 404, null, 'pas la sienne');
    assert.deepStrictEqual(ok(await call('GET', P + '?mine=1&status=pending', kh(keyData)), 'filtre').proposals, []);
    // Redémarrage sans changement de la source : rien de nouveau.
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    srv = await start();
    assert.strictEqual(ok(await call('GET', '/api/datahub/proposals', val), 'rien').proposals.filter((x) => x.by === 'Source update').length, 0);

    // ---------- Textes des systèmes (table « system ») : proposés, validés et annulés comme les autres valeurs ----------
    const sysRow = ok(await call('GET', '/api/data/v1/tables/system/rows/Craft'), 'ligne système');
    assert.deepStrictEqual(sysRow.data, { title: 'Craft', text: ['Crafting adds affixes.', 'Truth Embers can be used to re-roll the values.', '', 'Second part.'] }, 'guide : une valeur par ligne, une ligne vide entre les parties');
    err(await call('GET', '/api/data/v1/tables/system/rows/Tip'), 404, null, 'Tip : pas un système');
    const sy = { table: 'system', kind: 'game-file', source: 'https://torchlight.xd.com/ss14pn?lang=en', reason: 'Wrong item name' };
    const fixed = 'Truth Fossils can be used to re-roll the values.';
    err(await call('POST', '/api/datahub/proposals', anon, { ...sy, row: 'Craft', path: 'text.1', value: fixed }), 401, null, 'compte requis');
    err(await call('POST', '/api/datahub/proposals', bob, { ...sy, row: 'Nope', path: 'text.1', value: fixed }), 400, /unknown id "Nope"/, 'système inconnu');
    err(await call('POST', '/api/datahub/proposals', bob, { ...sy, row: 'Craft', path: 'text.9', value: fixed }), 400, /unknown value "text\[9\]"/, 'ligne inconnue');
    err(await call('POST', '/api/datahub/proposals', bob, { ...sy, reason: '', row: 'Craft', path: 'text.1', value: fixed }), 400, /reason required/, 'raison obligatoire');
    err(await call('POST', '/api/datahub/proposals', bob, { ...sy, rows: [{ id: 'Craft', data: { text: sysRow.data.text } }] }), 400, /nothing changed/, 'rien de changé');
    // Le texte entier envoyé (formulaire de la page) : seule la ligne changée devient une valeur à valider.
    const pSys = ok(await call('POST', '/api/datahub/proposals', bob, { ...sy, rows: [{ id: 'Craft', data: { text: [sysRow.data.text[0], fixed, '', 'Second part.'] } }] }), 'proposition système');
    assert.strictEqual(pSys.table, 'system');
    const qSys = ok(await call('GET', `/api/datahub/proposals/${pSys.id}`, val), 'détail');
    assert.deepStrictEqual(qSys.changes.map((c) => [c.row, c.pathText, c.old, c.new]), [['Craft', 'text[1]', 'Truth Embers can be used to re-roll the values.', fixed]]);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/system/rows/Craft'), 'rien avant validation').data.text[1], 'Truth Embers can be used to re-roll the values.');
    err(await call('POST', '/api/datahub/decide', bob, { proposalId: pSys.id, decision: 'accept' }), 403, null, 'pas sa propre proposition');
    ok(await call('POST', '/api/datahub/decide', val, { proposalId: pSys.id, decision: 'accept' }), 'accepter le texte');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/system/rows/Craft'), 'appliqué').data.text[1], fixed);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/download/system.json'), 'fichier refait').rows.find((x) => x.id === 'Craft').data.text[1], fixed);
    // Par l'API (clé data) : une ligne du texte, comme toute valeur ; un texte trop long ou d'un autre type est refusé.
    const sysApi = ok(await call('POST', P, kh(keyData), { items: [
      { type: 'value', table: 'system', row: 'Craft', path: 'text.3', value: 'Second part, fixed.', patch: 'SS14', source: 'SS14 patch notes' },
      { type: 'value', table: 'system', row: 'Craft', path: 'text.3', value: 3, source: 'SS14 patch notes' },
      { type: 'value', table: 'system', row: 'Craft', path: 'text.3', value: 'x'.repeat(2001), source: 'SS14 patch notes' },
    ] }), 'API système');
    assert.deepStrictEqual(sysApi.results.map((x) => x.ok), [true, false, false]);
    assert.match(sysApi.results[1].error, /expected string/);
    assert.match(sysApi.results[2].error, /at most 2000/);
    assert.strictEqual(ok(await call('GET', `${P}/${sysApi.results[0].id}`, kh(keyData)), 'en attente').status, 'pending');

    // ---------- Revue en masse : vrai total, pages, groupes, sélection acceptée ou refusée d'un coup ----------
    const pend0 = ok(await call('GET', '/api/datahub/proposals', val), 'total avant').total;
    const nmItem = (id) => ({ type: 'name', id, names: { en: `Name ${id}` }, source: 'Wizard SS14 export', patch: 'SS14' });
    const b1 = ok(await call('POST', P, kh(keyData), { items: Array.from({ length: 120 }, (_, i) => nmItem(`tag:${5000 + i}`)) }), 'envoi 1');
    assert.strictEqual(b1.accepted, 120);
    const live2 = ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'ligne 2').data.levels[0].dmg;
    const b2 = ok(await call('POST', P, kh(keyData), { items: [...Array.from({ length: 30 }, (_, i) => nmItem(`tag:${6000 + i}`)),
      { type: 'value', table: 'skills', row: '2', path: 'levels.0.dmg', value: live2 + 901, source: 'Run A' },
      { type: 'value', table: 'skills', row: '2', path: 'levels.0.dmg', value: live2 + 902, source: 'Run B' }] }), 'envoi 2');
    assert.strictEqual(b2.accepted, 32);
    const [cfA, cfB] = [b2.results[30].id, b2.results[31].id];
    // Proposition du validateur lui-même : jamais acceptée par lui, même dans « tout ».
    const own = ok(await call('POST', '/api/datahub/proposals', val, { table: 'skills', kind: 'measured', source: 'my run', reason: 'Tested', row: '1', path: 'name', value: 'Val Orb' }), 'la sienne').id;
    const totalAll = pend0 + 153;
    // Pages de 50 : le vrai total, toutes les propositions une fois.
    let pg = ok(await call('GET', '/api/datahub/proposals?limit=50', val), 'page 1');
    assert.strictEqual(pg.total, totalAll, 'vrai total');
    assert.strictEqual(pg.proposals.length, 50);
    assert.strictEqual(pg.nextOffset, 50);
    const seenIds = new Set(pg.proposals.map((x) => x.id));
    while (pg.nextOffset != null) { pg = ok(await call('GET', `/api/datahub/proposals?limit=50&offset=${pg.nextOffset}`, val), 'page suivante'); pg.proposals.forEach((x) => seenIds.add(x.id)); }
    assert.strictEqual(seenIds.size, totalAll, 'toutes chargées, sans doublon');
    // Groupes : table, auteur (clé API), envoi ; exemples avant / après.
    err(await call('GET', '/api/datahub/proposals/groups', bob), 403, /validators only/, 'groupes : validateurs seulement');
    const G = ok(await call('GET', '/api/datahub/proposals/groups', val), 'groupes');
    assert.strictEqual(G.total, totalAll);
    const gB1 = G.batches.find((g) => g.n === 120);
    assert.ok(gB1 && /^b-[0-9a-f]{12}$/.test(gB1.batch) && gB1.api && gB1.label === 'TorchOfBuilding', 'envoi 1 : ' + JSON.stringify(G.batches.map((g) => [g.batch, g.n])));
    assert.deepStrictEqual(gB1.tables, ['community-names']);
    assert.strictEqual(gB1.samples.length, 3);
    assert.deepStrictEqual([gB1.samples[0].row, gB1.samples[0].old, gB1.samples[0].new], ['tag:5000', null, { en: 'Name tag:5000' }], 'exemple avant / après');
    const gB2 = G.batches.find((g) => g.n === 32);
    assert.deepStrictEqual(gB2.tables.sort(), ['community-names', 'skills']);
    const gKey = G.authors.find((g) => g.label === 'TorchOfBuilding');
    assert.ok(gKey && /^key:\d+$/.test(gKey.author) && gKey.n >= 152, 'groupe de la clé');
    assert.ok(G.authors.some((g) => g.author === `user:${users.val.id}` && g.mine === 1), 'groupe du validateur, avec « à toi »');
    assert.ok(G.tables.find((g) => g.table === 'community-names').n >= 150, 'groupe de la table');
    // Liste filtrée par groupe.
    const fB1 = ok(await call('GET', `/api/datahub/proposals?batch=${gB1.batch}&limit=200`, val), 'filtre envoi');
    assert.deepStrictEqual([fB1.total, fB1.proposals.length, fB1.proposals[0].batch, fB1.proposals[0].author], [120, 120, gB1.batch, gKey.author]);
    assert.strictEqual(ok(await call('GET', `/api/datahub/proposals?table=skills&author=${gKey.author}`, val), 'filtre table + auteur').proposals.every((x) => x.table === 'skills' && x.api), true);
    err(await call('GET', '/api/datahub/proposals?author=nobody', val), 400, /author/, 'filtre invalide');
    // Non-validateur : ni compter, ni décider.
    err(await call('POST', '/api/datahub/decide-bulk', bob, { selection: { all: true }, decision: 'accept', dryRun: true }), 403, /validators only/, 'compte : validateurs seulement');
    err(await call('POST', '/api/datahub/decide-bulk', site(users.carl), { selection: { all: true }, decision: 'accept' }), 403, /validators only/, 'non-validateur refusé');
    err(await call('POST', '/api/datahub/decide-bulk', val, { selection: { ids: [] }, decision: 'accept' }), 400, /nothing selected/, 'rien de coché');
    // Refuser une sélection : 5 propositions de l'envoi 1 cochées une à une ; commentaire obligatoire.
    const rej = fB1.proposals.slice(0, 5).map((x) => x.id);
    err(await call('POST', '/api/datahub/decide-bulk', val, { selection: { ids: rej }, decision: 'reject' }), 400, /comment is required/, 'refus : commentaire');
    let dr = ok(await call('POST', '/api/datahub/decide-bulk', val, { selection: { groups: [{ batch: gB1.batch }], exclude: rej }, decision: 'accept', dryRun: true }), 'compte');
    assert.deepStrictEqual([dr.selected, dr.decided, dr.changes, dr.skipped.length], [115, 115, 115, 0], 'groupe moins les décochées');
    assert.strictEqual(ok(await call('GET', '/api/datahub/proposals', val), 'rien changé').total, totalAll, 'le compte ne décide rien');
    let rr = ok(await call('POST', '/api/datahub/decide-bulk', val, { selection: { ids: rej }, decision: 'reject', comment: 'Duplicates of the official names' }), 'refuser la sélection');
    assert.deepStrictEqual([rr.decided, rr.changes, rr.skipped], [5, 5, []]);
    assert.deepStrictEqual(ok(await call('GET', `${P}/${rej[0]}`, kh(keyData)), 'refusée').changes[0].note, 'Duplicates of the official names');
    // Envoi enregistré avant la colonne « batch » (base déjà en service) : regroupé à la migration par clé et proximité.
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    db.exec('DROP INDEX hub_proposals_batch');
    db.exec('ALTER TABLE hub_proposals DROP COLUMN batch');
    srv = await start();
    const GL = ok(await call('GET', '/api/datahub/proposals/groups', val), 'groupes après migration');
    const leg = GL.batches.filter((g) => g.label === 'TorchOfBuilding');
    assert.ok(leg.length && leg.every((g) => /^legacy-\d+$/.test(g.batch)), 'envois retrouvés : ' + JSON.stringify(leg.map((g) => [g.batch, g.n])));
    assert.ok(leg.some((g) => g.n >= 147 && g.samples.length === 3), 'les envois rapprochés (moins de 10 s d’écart) : un seul groupe ' + JSON.stringify(leg.map((g) => [g.batch, g.n])));
    assert.strictEqual(GL.total, totalAll - 5);
    // Accepter « tout » : une version par table, conflit et proposition du validateur laissés en attente.
    const verOf = async (id) => ok(await call('GET', '/api/data/v1'), 'index').tables.find((x) => x.id === id).version;
    const [vC0, vS0] = [await verOf('community-names'), await verOf('skills')];
    dr = ok(await call('POST', '/api/datahub/decide-bulk', val, { selection: { all: true }, decision: 'accept', dryRun: true }), 'compte tout');
    assert.strictEqual(dr.selected, totalAll - 5);
    const ra = ok(await call('POST', '/api/datahub/decide-bulk', val, { selection: { all: true }, decision: 'accept', comment: 'Checked against SS14' }), 'tout accepter');
    assert.strictEqual(ra.selected, totalAll - 5);
    assert.strictEqual(ra.decided + ra.skipped.length, ra.selected);
    assert.deepStrictEqual([ra.decided, ra.skipped.length], [dr.decided, dr.skipped.length], 'le compte annoncé = ce qui est fait');
    const sk = new Map(ra.skipped.map((s) => [s.id, s]));
    assert.strictEqual(sk.get(own).reason, 'own', 'la sienne reste en attente');
    assert.ok(!sk.has(cfA), 'la première des deux valeurs concurrentes passe');
    assert.strictEqual(sk.get(cfB).reason, 'conflict', 'la seconde : conflit, laissée en attente');
    assert.match(sk.get(cfB).detail, /levels\[0\]\.dmg: now/);
    assert.strictEqual(await verOf('community-names'), vC0 + 1, 'une seule version pour toute la sélection');
    assert.strictEqual(await verOf('skills'), vS0 + 1);
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'appliqué').data.levels[0].dmg, live2 + 901);
    const left = ok(await call('GET', '/api/datahub/proposals?limit=200', val), 'restantes');
    assert.deepStrictEqual(left.proposals.map((x) => x.id).sort((a, b) => a - b), [...sk.keys()].sort((a, b) => a - b), 'restent : exactement celles signalées');
    assert.strictEqual(left.total, ra.skipped.length);
    assert.strictEqual(ok(await call('GET', `${P}/${cfB}`, kh(keyData)), 'conflit').status, 'pending');
    assert.deepStrictEqual(ok(await call('GET', `${P}/${fB1.proposals[7].id}`, kh(keyData)), 'acceptée').changes[0].note, 'Checked against SS14');
    assert.ok(ok(await call('GET', '/api/data/v1/download/community-names.json'), 'fichier refait').rows.some((x) => x.id === 'tag:6029'), 'fichier de la table refait');
    const au = ok(await call('GET', '/api/datahub/audit', site(users.admin)), 'journal').audit;
    assert.ok(au.some((a) => a.action === 'accept' && a.table === 'community-names' && a.detail.bulk && a.detail.changes.length >= 145), 'journal : une ligne par table');
    assert.ok(au.some((a) => a.action === 'accept-skipped' && a.detail.skipped.some((s) => s.id === cfB)), 'journal : les laissées en attente');
    assert.ok(au.some((a) => a.action === 'reject' && a.detail.bulk && a.detail.proposals.length === 5), 'journal : refus groupé');
    // Une seconde action groupée ne redécide rien : déjà plus en attente.
    assert.strictEqual(ok(await call('POST', '/api/datahub/decide-bulk', val, { selection: { ids: [fB1.proposals[7].id] }, decision: 'accept', dryRun: true }), 'déjà décidée').selected, 0);
    // ---------- Historique public des corrections acceptées : total, pages, ordre, filtres, une ligne par validation ----------
    {
      const CH = '/api/data/v1/changes';
      const legacy = ok(await call('GET', `${CH}?limit=5`), 'format actuel');
      assert.strictEqual(legacy.changes.length, 5);
      assert.ok(legacy.total > 150 && legacy.page === undefined, 'sans page : changes et total, comme avant');
      const p1 = ok(await call('GET', `${CH}?limit=40&page=1`), 'page 1');
      assert.deepStrictEqual([p1.total, p1.page, p1.pages, p1.limit, p1.changes.length], [legacy.total, 1, Math.ceil(legacy.total / 40), 40, 40], 'total et pages');
      const all = [];
      for (let n = 1; n <= p1.pages; n++) all.push(...ok(await call('GET', `${CH}?limit=40&page=${n}`), `page ${n}`).changes);
      assert.strictEqual(all.length, p1.total, 'chaque correction une fois');
      assert.ok(all.every((c, i) => !i || c.id < all[i - 1].id), 'de la plus récente à la plus ancienne');
      assert.strictEqual(ok(await call('GET', `${CH}?limit=40&page=${p1.pages}`), 'dernière').changes.length, p1.total - 40 * (p1.pages - 1));
      const out = ok(await call('GET', `${CH}?limit=40&page=${p1.pages + 1}`), 'hors limite');
      assert.deepStrictEqual([out.changes.length, out.total, out.pages, out.page], [0, p1.total, p1.pages, p1.pages + 1], 'page hors limite : vide, avec le nombre de pages');
      for (const bad of ['0', '-1', 'abc', '1.5']) err(await call('GET', `${CH}?page=${bad}`), 400, /page/, `page ${bad}`);
      err(await call('GET', `${CH}?table=nope`), 404, null, 'table inconnue');
      err(await call('GET', `${CH}?decision=x`), 400, /decision/, 'validation invalide');
      // Filtres : table, auteur (nom affiché), les deux.
      const fs1 = ok(await call('GET', `${CH}?table=skills&limit=100&page=1`), 'table');
      assert.ok(fs1.total >= 2 && fs1.total < p1.total && fs1.changes.every((c) => c.table === 'skills'), 'filtre table');
      const fa = ok(await call('GET', `${CH}?author=TorchOfBuilding&limit=100&page=1`), 'auteur');
      assert.ok(fa.total >= 145 && fa.changes.every((c) => c.by === 'TorchOfBuilding' && c.api), 'filtre auteur (outil)');
      const fta = ok(await call('GET', `${CH}?author=TorchOfBuilding&table=skills&limit=100&page=1`), 'auteur + table');
      assert.ok(fta.total >= 1 && fta.changes.every((c) => c.by === 'TorchOfBuilding' && c.table === 'skills'), 'table + auteur');
      const human = all.find((c) => !c.api && c.by && c.by !== 'Source update');
      const fh = ok(await call('GET', `${CH}?author=${encodeURIComponent(human.by)}&limit=100&page=1`), 'auteur (compte)');
      assert.ok(fh.total >= 1 && fh.changes.every((c) => c.by === human.by), 'filtre auteur (compte, par son nom)');
      assert.strictEqual(ok(await call('GET', `${CH}?author=Nobody%20at%20all&page=1`), 'auteur inconnu').total, 0);
      // Une ligne par validation : la validation groupée (des centaines de valeurs) = un seul groupe, le plus récent.
      const G1 = ok(await call('GET', `${CH}/groups?limit=3&page=1`), 'groupes');
      assert.strictEqual(G1.totalChanges, p1.total);
      assert.strictEqual(G1.pages, Math.ceil(G1.total / 3));
      const big = G1.groups[0];
      assert.ok(big.n >= 145 && big.n === ra.changes, `validation groupée : un groupe (${big.n} / ${ra.changes})`);
      assert.ok(['community-names', 'skills'].every((t) => big.tables.includes(t)), 'tables de la validation');
      assert.ok(big.authors.some((x) => x.name === 'TorchOfBuilding') && typeof big.reviewer === 'string' && big.changes.length === 3, 'auteurs, validateur, aperçu');
      let gsum = 0;
      let last = Infinity;
      for (let n = 1; n <= G1.pages; n++) {
        for (const g of ok(await call('GET', `${CH}/groups?limit=3&page=${n}`), `groupes ${n}`).groups) { gsum += g.n; assert.ok(g.changes[0].id < last, 'groupes du plus récent au plus ancien'); last = g.changes[0].id; }
      }
      assert.strictEqual(gsum, G1.totalChanges, 'chaque correction dans un seul groupe');
      assert.strictEqual(ok(await call('GET', `${CH}/groups?page=${G1.pages + 9}&limit=3`), 'groupes hors limite').groups.length, 0);
      const gd = ok(await call('GET', `${CH}?decision=${big.key}&limit=50&page=2`), 'valeurs du groupe');
      assert.deepStrictEqual([gd.total, gd.pages], [big.n, Math.ceil(big.n / 50)]);
      assert.ok(gd.changes.length === 50 && gd.changes.every((c) => String(c.decidedAt) === big.key), 'valeurs d’une validation, page 2');
      assert.ok(ok(await call('GET', `${CH}/groups?table=skills&page=1`), 'groupes filtrés').groups.every((g) => g.tables.join() === 'skills'), 'groupes : filtre table');
      // Filtres proposés : tables et auteurs ; aucun id de compte dans le journal public.
      const F = ok(await call('GET', `${CH}/facets`), 'facettes');
      assert.ok(F.tables.some((t) => t.id === 'community-names' && t.n >= 145) && F.authors.some((x) => x.name === 'TorchOfBuilding'), 'facettes');
      assert.strictEqual(F.tables.reduce((n, t) => n + t.n, 0), p1.total);
      const pub = JSON.stringify([F, G1, p1]);
      for (const u of Object.values(users)) assert.ok(!pub.includes(u.id), 'pas d’id de compte dans le journal public');
    }
    // ---------- Catégories : tout le contenu d'un thème en un appel (TorchOfBuilding) ----------
    // Une table de 250 lignes (plus que la page maximale de 100) dans le thème « technique ».
    {
      const now = Date.now();
      db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)')
        .run('stats', 'Stats', 'game-file', JSON.stringify({ source: 'tlicompanion-game-log' }), 'x', 250, now, now);
      const ins = db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, NULL, 1, ?)');
      for (let i = 1; i <= 250; i++) ins.run('stats', String(i), JSON.stringify({ id: i }), now);
    }
    let cats = ok(await call('GET', '/api/data/v1/categories'), 'liste des catégories');
    const tech = cats.categories.find((c) => c.id === 'technical');
    assert.ok(tech && tech.kind === 'group', 'un thème est une catégorie');
    assert.ok(['skills', 'refers', 'system', 'stats'].every((id) => tech.tables.some((x) => x.id === id)), 'tables du thème');
    assert.strictEqual(tech.tables.find((x) => x.id === 'stats').rows, 250, 'nombre de lignes');
    assert.strictEqual(tech.rows, tech.tables.reduce((n, x) => n + x.rows, 0));
    assert.strictEqual(tech.url, '/api/data/v1/categories/technical');
    assert.ok(!cats.categories.some((c) => c.id === 'supports'), 'catégorie fine sans table : absente');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/categories?lang=fr'), 'fr').categories.find((c) => c.id === 'technical').title, 'Tables techniques');
    r = await call('GET', '/api/data/v1/categories/technical');
    const cat = ok(r, 'catégorie entière');
    assert.strictEqual(r.headers.get('access-control-allow-origin'), '*', 'ouvert sans clé, CORS');
    assert.strictEqual(r.headers.get('content-encoding'), 'gzip', 'gzip');
    assert.match(r.headers.get('vary'), /Accept-Encoding/);
    const etag = r.headers.get('etag');
    assert.match(etag, /^W\/"cat-technical-en-[0-9a-f]+"$/);
    assert.strictEqual(cat.format, 'tlicompanion-gamedata-category');
    assert.strictEqual(cat.category.id, 'technical');
    assert.strictEqual(cat.revision, ok(await call('GET', '/api/data/v1'), 'index').pack.revision, 'révision du paquet');
    assert.strictEqual(cat.patch, 'SS14');
    const st = cat.tables.find((x) => x.id === 'stats');
    assert.strictEqual(st.rows.length, 250, 'toutes les lignes, sans plafond');
    assert.strictEqual(st.rowCount, 250);
    for (const x of cat.tables) assert.strictEqual(x.rows.length, tech.tables.find((y) => y.id === x.id).rows, `lignes de ${x.id}`);
    assert.deepStrictEqual(cat.tables.map((x) => x.id), tech.tables.map((x) => x.id), 'toutes les tables du thème');
    // Même état : 304 sans corps ; la liste d'ETag et * aussi.
    r = await call('GET', '/api/data/v1/categories/technical', { ...anon, 'If-None-Match': etag });
    assert.strictEqual(r.status, 304, 'If-None-Match -> 304');
    assert.strictEqual(r.headers.get('etag'), etag);
    assert.strictEqual((await call('GET', '/api/data/v1/categories/technical', { ...anon, 'If-None-Match': `"x", ${etag}` })).status, 304);
    assert.strictEqual((await call('GET', '/api/data/v1/categories/technical', { ...anon, 'If-None-Match': '"other"' })).status, 200, 'autre ETag : contenu');
    // Langue et sous-ensemble de tables : autre ETag.
    r = await call('GET', '/api/data/v1/categories/technical?lang=zh&tables=skills,stats');
    const sub = ok(r, 'sous-ensemble');
    assert.deepStrictEqual(sub.tables.map((x) => x.id).sort(), ['skills', 'stats'], "ordre de la catégorie");
    assert.strictEqual(sub.tables.find((x) => x.id === 'skills').rows.find((x) => x.id === '1').name, '火球', 'nom dans la langue');
    assert.notStrictEqual(r.headers.get('etag'), etag);
    err(await call('GET', '/api/data/v1/categories/technical?tables=skills,nope'), 400, /not in category "technical": nope/, 'table hors catégorie');
    err(await call('GET', '/api/data/v1/categories/nope'), 404, /unknown category "nope"/, 'catégorie inconnue');
    err(await call('GET', '/api/data/v1/categories/technical/x'), 404, /unknown category/, 'chemin inconnu');
    // Données changées : nouvel ETag, l'ancien ne donne plus 304.
    db.prepare("UPDATE hub_tables SET row_count = 251 WHERE id = 'stats'").run();
    db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, NULL, 1, ?)').run('stats', '251', '{"id":251}', Date.now());
    r = await call('GET', '/api/data/v1/categories/technical', { ...anon, 'If-None-Match': etag });
    assert.strictEqual(r.status, 200, 'changé : contenu');
    assert.notStrictEqual(r.headers.get('etag'), etag);
    assert.strictEqual(r.json.tables.find((x) => x.id === 'stats').rows.length, 251);

    // ---------- Catégorie réservée « maps » (planificateur de cartes) : tables coming-soon, 0 ligne ----------
    {
      const SOON = ['map-mods', 'monster-damage-reduction', 'map-tiers'];
      cats = ok(await call('GET', '/api/data/v1/categories'), 'liste avec maps');
      const maps = cats.categories.find((c) => c.id === 'maps');
      assert.ok(maps, 'catégorie maps listée');
      assert.strictEqual(maps.kind, 'group');
      assert.strictEqual(maps.status, 'coming-soon');
      assert.strictEqual(maps.rows, 0);
      assert.deepStrictEqual(maps.tables.map((x) => x.id), SOON, 'ids stables, dans l’ordre');
      for (const x of maps.tables) { assert.strictEqual(x.status, 'coming-soon', x.id); assert.strictEqual(x.rows, 0, x.id); assert.ok(x.description, `description de ${x.id}`); }
      assert.ok(cats.categories.filter((c) => c.id !== 'maps').every((c) => c.status === 'available' && c.tables.every((x) => x.status === 'available')), 'les autres : available');
      for (const [lang, title] of [['fr', 'Cartes'], ['ru', 'Карты'], ['zh', '地图']]) {
        const c = ok(await call('GET', `/api/data/v1/categories?lang=${lang}`), lang).categories.find((x) => x.id === 'maps');
        assert.strictEqual(c.title, title, `titre ${lang}`);
        assert.ok(c.tables.every((x) => x.title && x.description), `tables traduites ${lang}`);
      }
      r = await call('GET', '/api/data/v1/categories/maps');
      const mc = ok(r, 'catégorie maps entière');
      assert.strictEqual(mc.format, 'tlicompanion-gamedata-category');
      assert.strictEqual(mc.category.id, 'maps');
      assert.strictEqual(mc.category.status, 'coming-soon');
      assert.deepStrictEqual(mc.tables.map((x) => x.id), SOON);
      for (const x of mc.tables) { assert.deepStrictEqual(x.rows, [], `${x.id} vide`); assert.strictEqual(x.rowCount, 0); assert.strictEqual(x.status, 'coming-soon'); assert.strictEqual(x.group, 'maps'); }
      assert.ok(r.headers.get('etag').startsWith('W/"cat-maps-en-'), 'ETag maps');
      assert.strictEqual((await call('GET', '/api/data/v1/categories/maps', { ...anon, 'If-None-Match': r.headers.get('etag') })).status, 304, 'maps : 304');
      assert.deepStrictEqual(ok(await call('GET', '/api/data/v1/categories/maps?tables=map-tiers&lang=fr'), 'maps sous-ensemble').tables.map((x) => [x.id, x.title]), [['map-tiers', 'Paliers de carte']]);
      err(await call('GET', '/api/data/v1/categories/maps?tables=stats'), 400, /not in category "maps"/, 'table hors maps');
      // Index : à part (planned), pas dans tables ni groups ; rien à télécharger ni à proposer.
      const ix = ok(await call('GET', '/api/data/v1'), 'index');
      assert.deepStrictEqual(ix.planned.map((x) => x.id), SOON);
      assert.deepStrictEqual(ix.plannedGroups, [{ id: 'maps', title: 'Maps', icon: '🗺️', tables: SOON }]);
      assert.ok(!ix.tables.some((x) => SOON.includes(x.id)) && !ix.groups.some((g) => g.id === 'maps'), 'pas dans tables / groups');
      err(await call('GET', '/api/data/v1/tables/map-tiers'), 404, /coming soon/, 'table prévue : 404 clair');
      err(await call('GET', '/api/data/v1/download/map-mods.json'), 404, /coming soon/, 'pas de téléchargement');
      const pk = ok(await call('GET', '/api/data/v1/download/pack.json'), 'paquet');
      assert.ok(!SOON.some((id) => JSON.stringify(Object.keys(pk.tables || {})).includes(id)), 'paquet sans tables prévues');
      assert.ok(!ok(await call('GET', '/api/data/v1/search?q=map tiers'), 'recherche').results.some((x) => SOON.includes(x.table)));
      // Page /data : badge Coming soon traduit, bloc des tables prévues sur l'accueil et page de chaque table.
      const js = fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'data.js'), 'utf8');
      for (const w of ["soon: 'Coming soon'", "soon: 'Bientôt'", "soon: 'Скоро'", "soon: '即将推出'"]) assert.ok(js.includes(w), `badge : ${w}`);
      assert.ok(js.includes('${plannedHtml(I)}'), 'accueil : bloc Coming soon');
      assert.ok(js.includes('(IDX.planned || []).some((x) => x.id === t)) pagePlanned(t)'), '/data?t=map-tiers');
      assert.ok(fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'data.css'), 'utf8').includes('.dx-soon {'), 'style du badge');
    }

    // ---------- Sondes et compas (tli-game-names) : tables publiées comme les autres, reliées à la fiche de l'objet ----------
    {
      const now = Date.now();
      const ref = JSON.stringify({ source: 'tli-game-names', file: 'probe-effects.json' });
      const addT = (id, rows) => {
        db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)').run(id, id, 'game-file', ref, 'x', rows.length, now, now);
        for (const r of rows) db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, NULL, 1, ?)').run(id, r.id, JSON.stringify(r), now);
      };
      addT('probes', [{ id: '12000', rarity: 'rare', effects: [{ scope: 'drops', values: [20] }, { scope: 'yourDamage', values: [-25] }] }]);
      addT('compasses', [{ id: '10001', rarity: 'rare', effects: [{ scope: 'monsterLife', values: [10] }] }]);
      const maps = ok(await call('GET', '/api/data/v1/categories'), 'liste').categories.find((c) => c.id === 'maps');
      assert.strictEqual(maps.status, 'available', 'catégorie avec des données');
      assert.deepStrictEqual(maps.tables.map((x) => [x.id, x.status, x.rows]), [['map-mods', 'coming-soon', 0], ['monster-damage-reduction', 'coming-soon', 0], ['probes', 'available', 1], ['compasses', 'available', 1], ['map-tiers', 'coming-soon', 0]]);
      const mc = ok(await call('GET', '/api/data/v1/categories/maps?lang=zh'), 'maps remplie');
      assert.strictEqual(mc.category.status, 'available');
      const pr = mc.tables.find((x) => x.id === 'probes');
      assert.strictEqual(pr.title, '探针');
      assert.strictEqual(pr.rows[0].name, '繁荣之幽邃探针', 'nom traduit');
      assert.deepStrictEqual(pr.rows[0].data.effects[0], { scope: 'drops', values: [20] });
      assert.strictEqual(pr.kind, 'game-file');
      // Index, table, paquet, recherche
      const ix = ok(await call('GET', '/api/data/v1'), 'index');
      assert.ok(ix.tables.some((x) => x.id === 'probes') && ix.groups.find((g) => g.id === 'maps').tables.includes('compasses'), 'dans l’index');
      assert.ok(!ix.planned.some((x) => x.id === 'probes'), 'plus prévue');
      ok(await call('GET', '/api/data/v1/tables/probes'), 'table probes');
      ok(await call('GET', '/api/data/v1/download/compasses.json'), 'téléchargement');
      const hit = ok(await call('GET', '/api/data/v1/search?q=Flourishing'), 'recherche').results.find((x) => x.table === 'probes');
      assert.ok(hit, 'recherche : la sonde');
      assert.deepStrictEqual(hit.entity && [hit.entity.kind, hit.entity.id], ['goods', '12000'], 'reliée à la fiche de l’objet');
      // Fiche de l'objet (dans le sitemap) : effets de la carte et la ligne source (corrections possibles).
      const ent = ok(await call('GET', '/api/data/v1/entities/goods/12000'), 'fiche sonde');
      const fx = ent.sections.find((x) => x.id === 'map-probes');
      assert.deepStrictEqual(fx.items.map((x) => x.text), ['Drops: 20', 'Your damage: -25'], 'effets lus tels quels');
      assert.deepStrictEqual(ent.rows.map((x) => [x.table, x.row]), [['probes', '12000']]);
      assert.match(await (await fetch(base + '/sitemap-data.xml')).text(), /k=goods&amp;id=12000/, 'sitemap : la fiche de la sonde');
    }

    console.log('datahub : OK');
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
