// Base de données ouverte du jeu (server/datahub.js) : comparaison valeur par valeur, import des tables, API publique
// (CORS, téléchargements versionnés, paquet complet), propositions (rien n'est écrasé, erreurs claires), revue par les
// validateurs seulement (pas ses propres propositions), versions, annulation par un admin, journal, mise à jour de la
// source devenue proposition. Base vide. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { diffValues, same, setAt, pathText } = require('../server/datahub');
const { rowsOf } = require('../scripts/datahub-seed');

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

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-datahub-'));
  const seedDir = path.join(dir, 'seed');
  const port = 24000 + Math.floor(Math.random() * 2000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const tok = () => crypto.randomBytes(32).toString('base64url');
  // Noms en jeu, à part (pas sous CC0) : « Flame Orb » n'est pas dans les données, on le trouve quand même.
  const NAMES1 = { notice: 'Names: (c) XD Inc., NOT CC0', tables: { skills: { 1: { en: 'Flame Orb', zh: '火球', icon: '/i/orb.webp', sub: 'Spell' } } } };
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
  const start = async () => {
    const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DATAHUB_SEED: seedDir }, stdio: ['ignore', 'pipe', 'pipe'],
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
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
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
    assert.deepStrictEqual(idx.tables.map((t) => [t.id, t.version, t.rows, t.kind]), [['refers', 1, 1, 'game-file'], ['skills', 1, 2, 'measured']]);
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
    assert.deepStrictEqual(r1.names, { en: 'Flame Orb', zh: '火球' });
    assert.strictEqual(r1.icon, '/i/orb.webp');
    assert.strictEqual(t.rows[0].id, '1', "lignes nommées d'abord");
    assert.match(t.rows.find((x) => x.id === '2').label, /#2$/, 'sans nom : « Table #id », jamais un hachage');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills?q=orb'), 'recherche par nom').rows[0].id, '1');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills?lang=zh'), 'zh').rows.find((x) => x.id === '1').label, '火球');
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
    assert.strictEqual(pack.tables.length, 2);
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

    // ---------- Formulaire simple : d'où vient la valeur, lien facultatif, pas de JSON ----------
    const carl = site(users.carl);
    const one2 = { table: 'skills', row: '2', path: 'levels.0.dmg', value: 7 };
    err(await call('POST', '/api/datahub/proposals', carl, { ...one2, method: 'guess' }), 400, /method/, 'méthode inconnue');
    err(await call('POST', '/api/datahub/proposals', carl, { ...one2, method: 'screenshot', link: 'javascript:alert(1)' }), 400, /link/, 'lien http(s) seulement');
    err(await call('POST', '/api/datahub/proposals', carl, { ...one2, method: 'other-tool' }), 400, /which tool/, 'autre outil : lequel');
    const pS = ok(await call('POST', '/api/datahub/proposals', carl, { ...one2, method: 'screenshot', link: 'https://example.com/shot.png' }), 'formulaire simple');
    const dS = ok(await call('GET', `/api/datahub/proposals/${pS.id}`, carl), 'détail');
    assert.deepStrictEqual([dS.kind, dS.method, dS.link, dS.source, dS.reason], ['measured', 'screenshot', 'https://example.com/shot.png', 'https://example.com/shot.png', '']);
    // Visible tout de suite sur la fiche, en attente, à côté des autres sources.
    row = ok(await call('GET', '/api/data/v1/tables/skills/rows/2?lang=fr'), 'sources');
    let sv = row.sources.find((x) => x.pathText === 'levels[0].dmg');
    assert.strictEqual(sv.retained, 6);
    assert.deepStrictEqual(sv.observations.map((o) => [o.from, o.value, o.status, o.by || null]), [['table-source', 5, 'source', null], ['proposal', 7, 'pending', 'carl'], ['proposal', 6, 'accepted', 'val']]);
    assert.deepStrictEqual(sv.observations.map((o) => o.diffPct), [-16.7, 16.7, 0]);
    assert.deepStrictEqual(sv.agreement, { status: 'differ', spreadPct: 33.3, count: 2 });
    assert.strictEqual(sv.observations[1].method, 'screenshot');
    assert.strictEqual(sv.observations[1].source.url, 'https://example.com/shot.png');
    // Plusieurs valeurs d'une fiche d'un coup (tableau éditable).
    const pM = ok(await call('POST', '/api/datahub/proposals', bob, { table: 'skills', row: '1', method: 'in-game', values: [{ path: 'levels.0.dmg', value: 12 }, { path: ['levels', 1, 'dmg'], value: 22 }] }), 'plusieurs valeurs');
    assert.strictEqual(pM.changes, 2);
    err(await call('POST', '/api/datahub/proposals', bob, { table: 'skills', row: '1', method: 'in-game', values: [{ path: 'name', value: 'A' }, { path: ['name'], value: 'B' }] }), 400, /sent twice/, 'valeur en double');
    err(await call('POST', '/api/datahub/proposals', bob, { table: 'skills', row: '1', method: 'in-game', values: [] }), 400, /values/, 'aucune valeur');

    // ---------- Autres sources ajoutées par un validateur ----------
    const obsBody = { table: 'skills', row: '1', path: 'levels.1.dmg' };
    err(await call('POST', '/api/datahub/observations', bob, { ...obsBody, source: 'tlicompanion-beta', value: 21 }), 403, /validators only/, 'observations : validateurs');
    err(await call('POST', '/api/datahub/observations', val, { ...obsBody, source: 'tlidb', value: 21, url: 'https://tlidb.com/x' }), 400, /cited only/, 'tlidb : citée, valeur non recopiée');
    err(await call('POST', '/api/datahub/observations', val, { ...obsBody, source: 'nope', value: 21 }), 400, /source/, 'source inconnue');
    const o1 = ok(await call('POST', '/api/datahub/observations', val, { ...obsBody, source: 'tlicompanion-beta', value: 21, note: 'Training dummy, 3 runs' }), 'mesure bêta');
    ok(await call('POST', '/api/datahub/observations', val, { ...obsBody, source: 'tlidb', url: 'https://tlidb.com/x' }), 'source citée');
    row = ok(await call('GET', '/api/data/v1/tables/skills/rows/1?sources=all'), 'toutes les valeurs');
    assert.ok(row.sourcesAll && row.sources.some((x) => x.pathText === 'name'), 'sources=all : chaque valeur');
    sv = row.sources.find((x) => x.pathText === 'levels[1].dmg');
    assert.deepStrictEqual(sv.observations.map((o) => [o.from, o.value, o.status]),
      [['table-source', 20, 'source'], ['proposal', 22, 'pending'], ['proposal', 25, 'reverted'], ['observation', 21, 'info'], ['observation', null, 'info']]);
    assert.strictEqual(sv.observations[4].cited, true);
    assert.strictEqual(sv.observations[4].source.url, 'https://tlidb.com/x');
    assert.deepStrictEqual(sv.agreement, { status: 'differ', spreadPct: 10, count: 3 }, 'citée et annulée : pas comparées');
    assert.deepStrictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'par défaut').sources.map((x) => x.pathText).sort(), ['levels[0].dmg', 'levels[1].dmg'], 'par défaut : valeurs à plusieurs sources');
    // Où les sources ne sont pas d'accord : les plus grands écarts d'abord.
    let dis = ok(await call('GET', '/api/data/v1/disagreements?table=skills'), 'désaccords');
    assert.deepStrictEqual(dis.disagreements.map((x) => [x.row, x.pathText, x.spreadPct, x.pending]), [['2', 'levels[0].dmg', 33.3, true], ['1', 'levels[0].dmg', 20, true], ['1', 'levels[1].dmg', 10, true]]);
    assert.match(dis.disagreements[0].label, /#2$/, 'nom lisible');
    assert.strictEqual(dis.disagreements[2].label, 'Flame Orb');
    // La revue montre toutes les sources de la valeur et l'écart.
    const revS = ok(await call('GET', '/api/datahub/proposals', val), 'revue').proposals.find((x) => x.id === pS.id);
    assert.strictEqual(revS.changes[0].sources.agreement.spreadPct, 33.3);
    assert.deepStrictEqual(revS.changes[0].sources.observations.map((o) => o.value), [5, 7, 6]);

    // ---------- Valeur retenue choisie parmi les sources ----------
    err(await call('POST', '/api/datahub/retain', bob, { ...obsBody, obs: o1.id, comment: 'x' }), 403, /validators only/, 'retenir : validateurs');
    err(await call('POST', '/api/datahub/retain', val, { ...obsBody, obs: o1.id }), 400, /comment required/, 'retenir : commentaire');
    ok(await call('POST', '/api/datahub/retain', val, { ...obsBody, obs: o1.id, comment: 'Beta dummy runs are the most recent' }), 'retenir la mesure bêta');
    row = ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'retenue');
    assert.strictEqual(row.data.levels[1].dmg, 21);
    assert.strictEqual(row.sources.find((x) => x.pathText === 'levels[1].dmg').observations[0].value, 20, 'la valeur de la source reste visible');
    assert.ok(!row.sources.find((x) => x.pathText === 'levels[1].dmg').observations.some((o) => o.from === 'proposal' && o.value === 21), "le choix du validateur n'est pas une source de plus");
    assert.strictEqual(row.history[row.history.length - 1].comment, 'Beta dummy runs are the most recent');
    ok(await call('POST', '/api/datahub/retain', val, { ...obsBody, source: true, comment: 'Back to SheF1k: new runs' }), 'retenir la source de la table');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/1'), 'source').data.levels[1].dmg, 20);
    err(await call('POST', '/api/datahub/retain', val, { ...obsBody, source: true, comment: 'again' }), 409, /already the retained/, 'déjà retenue');
    // Une proposition en attente : la retenir = l'accepter.
    ok(await call('POST', '/api/datahub/retain', val, { change: dS.changes[0].id, comment: 'Screenshot is clear' }), 'retenir une proposition');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'acceptée').data.levels[0].dmg, 7);
    assert.strictEqual(ok(await call('GET', `/api/datahub/proposals/${pS.id}`, carl), 'statut joueur').changes[0].status, 'accepted');

    // ---------- Devenir validateur ----------
    err(await call('GET', '/api/datahub/validator-requests/mine'), 401, null, 'demande : connexion');
    const reqBody = { discord: 'carl_tli', toolName: 'Carl calc', toolUrl: 'https://github.com/carl/calc', themes: ['gear'], why: 'I maintain a TLI damage calculator', dev: true };
    err(await call('POST', '/api/datahub/validator-requests', carl, { ...reqBody, themes: [] }), 400, /themes/, 'thèmes');
    err(await call('POST', '/api/datahub/validator-requests', carl, { ...reqBody, why: 'short' }), 400, /why/, 'pourquoi');
    err(await call('POST', '/api/datahub/validator-requests', carl, { ...reqBody, toolUrl: 'ftp://x' }), 400, /toolUrl/, 'lien de l\'outil');
    const rq = ok(await call('POST', '/api/datahub/validator-requests', carl, reqBody), 'demande');
    err(await call('POST', '/api/datahub/validator-requests', carl, reqBody), 409, /already have a request/, 'une seule demande en cours');
    ok(await call('PUT', '/api/datahub/validator-requests/mine', carl, { ...reqBody, themes: ['skills', 'gear'] }), 'demande modifiée');
    let rqMine = ok(await call('GET', '/api/datahub/validator-requests/mine', carl), 'ma demande');
    assert.deepStrictEqual([rqMine.request.status, rqMine.request.themes, rqMine.request.tool.name, rqMine.request.dev, rqMine.validator], ['pending', ['skills', 'gear'], 'Carl calc', true, false]);
    err(await call('POST', '/api/datahub/validator-requests', val, reqBody), 409, /already a validator/, 'déjà validateur');
    err(await call('GET', '/api/datahub/validator-requests', val), 403, /admins only/, 'liste des demandes : admins');
    err(await call('POST', `/api/datahub/validator-requests/${rq.id}/decide`, val, { decision: 'accept' }), 403, /admins only/, 'un non-admin ne peut pas accepter');
    const rqB = ok(await call('POST', '/api/datahub/validator-requests', bob, { ...reqBody, toolName: '', toolUrl: '', themes: ['all'], dev: false }), 'demande de bob');
    ok(await call('POST', '/api/datahub/validator-requests/mine/cancel', bob), 'annulée');
    err(await call('POST', '/api/datahub/validator-requests/mine/cancel', bob), 404, null, 'rien à annuler');
    const rqB2 = ok(await call('POST', '/api/datahub/validator-requests', bob, { ...reqBody, toolName: '', toolUrl: '', themes: ['all'], dev: false }), 'nouvelle demande de bob');
    assert.notStrictEqual(rqB2.id, rqB.id);
    const reqs = ok(await call('GET', '/api/datahub/validator-requests', site(users.admin)), 'demandes').requests;
    assert.deepStrictEqual(reqs.map((x) => [x.by, x.discord]), [['carl', 'carl_tli'], ['bob', 'carl_tli']]);
    assert.strictEqual(ok(await call('GET', '/api/datahub/me', site(users.admin)), 'compteur').requests, 2);
    err(await call('POST', `/api/datahub/validator-requests/${rqB2.id}/decide`, site(users.admin), { decision: 'reject' }), 400, /comment is required/, 'refus : commentaire');
    ok(await call('POST', `/api/datahub/validator-requests/${rqB2.id}/decide`, site(users.admin), { decision: 'reject', comment: 'Not enough history yet' }), 'refusée');
    rqMine = ok(await call('GET', '/api/datahub/validator-requests/mine', bob), 'statut bob');
    assert.deepStrictEqual([rqMine.request.status, rqMine.request.comment, rqMine.validator], ['rejected', 'Not enough history yet', false]);
    err(await call('GET', '/api/datahub/proposals', bob), 403, /validators only/, 'refusé : pas validateur');
    const acc = ok(await call('POST', `/api/datahub/validator-requests/${rq.id}/decide`, site(users.admin), { decision: 'accept', comment: 'Welcome' }), 'acceptée');
    assert.deepStrictEqual(acc.themes, ['skills', 'gear']);
    err(await call('POST', `/api/datahub/validator-requests/${rq.id}/decide`, site(users.admin), { decision: 'reject', comment: 'oops' }), 409, /already accepted/, 'déjà décidée');
    const meCarl = ok(await call('GET', '/api/datahub/me', carl), 'carl validateur');
    assert.deepStrictEqual([meCarl.validator, meCarl.themes], [true, ['skills', 'gear']]);
    // Limité à ses thèmes : la table de test (sans libellé) est « technique ».
    const p2c = ok(await call('GET', `/api/datahub/proposals/${p2.id}`, val), 'p2').changes[0];
    err(await call('POST', '/api/datahub/decide', carl, { changeIds: [p2c.id], decision: 'accept' }), 403, /outside the themes/, 'hors de ses thèmes');
    assert.strictEqual(ok(await call('GET', '/api/datahub/proposals', carl), 'revue filtrée').proposals.length, 0);
    // Liste publique : nom, outil, thèmes (jamais le Discord ni le texte de la demande).
    const pubV = ok(await call('GET', '/api/data/v1/validators?lang=fr'), 'validateurs publics');
    const vc = pubV.validators.find((x) => x.name === 'carl');
    assert.deepStrictEqual(vc.tool, { name: 'Carl calc', url: 'https://github.com/carl/calc' });
    assert.deepStrictEqual(vc.themes.map((x) => x.id), ['skills', 'gear']);
    assert.ok(pubV.validators.some((x) => x.name === 'val'));
    assert.ok(!/carl_tli|calculator/.test(JSON.stringify(pubV)), 'rien de la demande en public');
    // L'admin peut encore changer la liste sans perdre outil et thèmes.
    ok(await call('PUT', '/api/datahub/validators', site(users.admin), { remove: 'nobody-id' }), 'liste réécrite');
    assert.deepStrictEqual(ok(await call('GET', '/api/datahub/me', carl), 'thèmes gardés').themes, ['skills', 'gear']);
    const acts2 = ok(await call('GET', '/api/datahub/audit', site(users.admin)), 'journal').audit.map((a) => a.action);
    for (const a of ['observation-add', 'retain', 'validator-request', 'validator-request-cancel', 'validator-request-accept', 'validator-request-reject']) assert.ok(acts2.includes(a), `journal : ${a}`);

    // ---------- Source mise à jour : une proposition, rien d'écrasé ----------
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    writeSeed([
      { id: '1', data: { id: 1, name: 'Fireball', levels: [{ level: 1, dmg: 10 }, { level: 2, dmg: 20 }] } },
      { id: '2', data: { id: 2, name: 'Frost Nova', levels: [{ level: 1, dmg: 5 }], tags: ['cold'] } },
      { id: '3', data: { id: 3, name: 'Blink', levels: [] } },
    ], { notice: NAMES1.notice, tables: { skills: { ...NAMES1.tables.skills, 2: { en: 'Frost Nova' } } } });
    srv = await start();
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills'), 'table').total, 2, 'pas de nouvelle ligne avant validation');
    // Noms changés : servis tout de suite, fichiers refaits (sans nouvelle version des valeurs).
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills/rows/2'), 'nom ajouté').label, 'Frost Nova');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/download/skills.json'), 'fichier refait').rows.find((x) => x.id === '2').label, 'Frost Nova');
    pending = ok(await call('GET', '/api/datahub/proposals', val), 'source').proposals.filter((x) => x.by === 'Source update');
    assert.strictEqual(pending.length, 1);
    const srcChanges = pending[0].changes;
    // Ligne 2 : la valeur 6 acceptée plus tôt reste (pas dans la source) ; la source change la ligne entière (nouveau champ).
    assert.deepStrictEqual(srcChanges.map((c) => [c.row, c.pathText]).sort(), [['2', '(row)'], ['3', '(row)']].sort());
    ok(await call('POST', '/api/datahub/decide', val, { proposalId: pending[0].id, decision: 'accept' }), 'accepter toute la proposition de la source');
    assert.strictEqual(ok(await call('GET', '/api/data/v1/tables/skills'), 'table').total, 3);
    // Redémarrage sans changement de la source : rien de nouveau.
    srv.kill();
    await new Promise((res) => setTimeout(res, 300));
    srv = await start();
    assert.strictEqual(ok(await call('GET', '/api/datahub/proposals', val), 'rien').proposals.filter((x) => x.by === 'Source update').length, 0);

    console.log('datahub : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
