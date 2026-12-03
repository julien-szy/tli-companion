// Demandes « Devenir validateur » (server/datahub-reviewers.js) : demande, doublon refusé, modification, annulation,
// refus avec commentaire, non-admin refusé, acceptation qui donne les droits de validation, liste publique, journal.
// Base vide, serveur lancé à part. Lancé par npm test.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-hubrev-'));
  const seedDir = path.join(dir, 'seed');
  const port = 26000 + Math.floor(Math.random() * 2000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const tok = () => crypto.randomBytes(32).toString('base64url');
  fs.mkdirSync(seedDir, { recursive: true });
  const rows = [{ id: '1', data: { id: 1, name: 'Fireball', dmg: 10 } }];
  const t = { id: 'skills', title: 'Skills', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', file: 'x.json' }, rows };
  fs.writeFileSync(path.join(seedDir, 'skills.json.gz'), zlib.gzipSync(JSON.stringify(t)));
  fs.writeFileSync(path.join(seedDir, 'index.json'), JSON.stringify({ patch: 'SS14', tables: [{ id: t.id, title: t.title, kind: t.kind, ref: t.ref, rows: 1, hash: sha(JSON.stringify(rows)) }] }));

  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DATAHUB_SEED: seedDir }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  try {
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
    const U = {};
    for (const name of ['admin', 'shef', 'bob', 'carl']) {
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(tok()), Date.now());
      const web = tok();
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      U[name] = { id, h: { Cookie: `tlic_s=${web}`, 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099' } };
    }
    fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [U.admin.id], adminIds: [U.admin.id] }));
    const base = `http://127.0.0.1:${port}`;
    const anon = { 'User-Agent': 'Mozilla/5.0 test' };
    const call = async (method, p, headers = anon, body) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      let json = {};
      try { json = JSON.parse(await r.text()); } catch { /* pas du JSON */ }
      return { status: r.status, json };
    };
    const ok = (r, msg) => { assert.strictEqual(r.status, 200, `${msg} : ${r.status} ${JSON.stringify(r.json)}`); return r.json; };
    const err = (r, status, re, msg) => { assert.strictEqual(r.status, status, `${msg} : ${r.status} ${JSON.stringify(r.json)}`); if (re) assert.ok(re.test(r.json.error), `${msg} : ${r.json.error}`); };
    const form = { discord: 'shef1k', tool: 'tli-dps-calc', toolUrl: 'https://github.com/SheF1k/tli-dps-calc', themes: ['skills', 'gear'], why: 'I measured most skill tables in game.', dev: true };

    // Hors connexion : rien ; liste publique vide.
    err(await call('POST', '/api/datahub/reviewer-requests', anon, form), 401, null, 'connexion requise');
    assert.deepStrictEqual(ok(await call('GET', '/api/datahub/reviewers'), 'liste publique').reviewers, []);
    // Champs vérifiés.
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, { ...form, discord: '' }), 400, /discord/, 'discord requis');
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, { ...form, themes: ['prices'] }), 400, /themes/, 'thème inconnu');
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, { ...form, toolUrl: 'javascript:alert(1)' }), 400, /toolUrl/, 'lien http(s) seulement');
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, { ...form, why: 'hi' }), 400, /why/, 'pourquoi requis');

    // Demande, doublon refusé, statut visible.
    let me = ok(await call('GET', '/api/datahub/reviewer-requests/mine', U.shef.h), 'ma demande (aucune)');
    assert.strictEqual(me.request, null);
    assert.strictEqual(me.pendingCount, undefined, 'compteur : admins seulement');
    const req1 = ok(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, form), 'demande').request;
    assert.strictEqual(req1.status, 'pending');
    assert.deepStrictEqual(req1.themes, ['skills', 'gear']);
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, form), 409, /pending request/, 'une seule demande en attente');
    // Modification.
    const ed = ok(await call('PUT', '/api/datahub/reviewer-requests/mine', U.shef.h, { ...form, themes: ['all', 'skills'], tool: 'TLI DPS calc' }), 'modifier').request;
    assert.deepStrictEqual(ed.themes, ['all']);
    assert.strictEqual(ed.id, req1.id);

    // Annulation, puis nouvelle demande possible.
    ok(await call('POST', '/api/datahub/reviewer-requests', U.bob.h, { ...form, discord: 'bob', tool: '', toolUrl: '' }), 'demande bob');
    assert.strictEqual(ok(await call('POST', '/api/datahub/reviewer-requests/mine/cancel', U.bob.h), 'annuler').request.status, 'cancelled');
    err(await call('POST', '/api/datahub/reviewer-requests/mine/cancel', U.bob.h), 404, /no pending/, 'rien à annuler');
    err(await call('PUT', '/api/datahub/reviewer-requests/mine', U.bob.h, form), 404, /no pending/, 'rien à modifier');
    const bob2 = ok(await call('POST', '/api/datahub/reviewer-requests', U.bob.h, { ...form, discord: 'bob', tool: '', toolUrl: '' }), 'nouvelle demande bob').request;
    ok(await call('POST', '/api/datahub/reviewer-requests', U.carl.h, { ...form, discord: 'carl', tool: '', toolUrl: '' }), 'demande carl');

    // Admin seulement.
    err(await call('GET', '/api/datahub/reviewer-requests', U.bob.h), 403, /admins only/, 'liste : admins');
    err(await call('POST', `/api/datahub/reviewer-requests/${req1.id}/decide`, U.bob.h, { decision: 'accept' }), 403, /admins only/, 'non-admin ne peut pas accepter');
    err(await call('POST', `/api/datahub/reviewer-requests/${req1.id}/decide`, U.carl.h, { decision: 'accept' }), 403, /admins only/, 'demandeur ne peut pas accepter');
    let list = ok(await call('GET', '/api/datahub/reviewer-requests', U.admin.h), 'liste admin');
    assert.strictEqual(list.pendingCount, 3);
    assert.deepStrictEqual(list.requests.map((r) => r.name), ['shef', 'bob', 'carl']);
    assert.strictEqual(list.requests[0].discord, 'shef1k');
    assert.strictEqual(list.requests[0].dev, true);
    assert.strictEqual(ok(await call('GET', '/api/datahub/reviewer-requests/mine', U.admin.h), 'compteur admin').pendingCount, 3);

    // Refus : commentaire obligatoire, visible par le demandeur.
    err(await call('POST', `/api/datahub/reviewer-requests/${bob2.id}/decide`, U.admin.h, { decision: 'refuse' }), 400, /comment/, 'refus sans commentaire');
    ok(await call('POST', `/api/datahub/reviewer-requests/${bob2.id}/decide`, U.admin.h, { decision: 'refuse', comment: 'Send a few corrections first.' }), 'refuser');
    me = ok(await call('GET', '/api/datahub/reviewer-requests/mine', U.bob.h), 'statut refusé');
    assert.deepStrictEqual([me.request.status, me.request.comment, me.reviewer], ['refused', 'Send a few corrections first.', false]);
    err(await call('POST', `/api/datahub/reviewer-requests/${bob2.id}/decide`, U.admin.h, { decision: 'accept' }), 409, /already refused/, 'déjà décidée');

    // Accepter donne les droits de validation.
    assert.strictEqual(ok(await call('GET', '/api/datahub/me', U.shef.h), 'avant').validator, false);
    err(await call('GET', '/api/datahub/proposals', U.shef.h), 403, /validators only/, 'pas encore validateur');
    const dec = ok(await call('POST', `/api/datahub/reviewer-requests/${req1.id}/decide`, U.admin.h, { decision: 'accept', comment: 'Welcome!' }), 'accepter');
    assert.strictEqual(dec.pendingCount, 1);
    assert.strictEqual(ok(await call('GET', '/api/datahub/me', U.shef.h), 'après').validator, true);
    ok(await call('GET', '/api/datahub/proposals', U.shef.h), 'peut vérifier les corrections');
    me = ok(await call('GET', '/api/datahub/reviewer-requests/mine', U.shef.h), 'statut accepté');
    assert.deepStrictEqual([me.request.status, me.request.comment, me.reviewer], ['accepted', 'Welcome!', true]);
    err(await call('POST', '/api/datahub/reviewer-requests', U.shef.h, form), 409, /already a reviewer/, 'déjà validateur');
    assert.ok(ok(await call('GET', '/api/datahub/validators', U.admin.h), 'validateurs').validators.some((v) => v.id === U.shef.id));

    // Liste publique : nom + outil, rien d'autre (ni id, ni Discord, ni motivation).
    const pub = ok(await call('GET', '/api/datahub/reviewers'), 'liste publique').reviewers;
    assert.deepStrictEqual(pub, [{ name: 'shef', tool: 'TLI DPS calc', toolUrl: 'https://github.com/SheF1k/tli-dps-calc' }]);
    // Validateur ajouté à la main (sans demande) : nom seul.
    ok(await call('PUT', '/api/datahub/validators', U.admin.h, { add: 'carl' }), 'ajout manuel');
    assert.deepStrictEqual(ok(await call('GET', '/api/datahub/reviewers'), 'liste').reviewers.map((r) => [r.name, r.tool]), [['carl', null], ['shef', 'TLI DPS calc']]);
    // Retiré : n'est plus listé.
    ok(await call('PUT', '/api/datahub/validators', U.admin.h, { remove: U.carl.id }), 'retrait');
    assert.deepStrictEqual(ok(await call('GET', '/api/datahub/reviewers'), 'liste').reviewers.map((r) => r.name), ['shef']);
    assert.strictEqual(ok(await call('GET', '/api/datahub/reviewer-requests?status=done', U.admin.h), 'décidées').requests.length, 2);

    // Journal.
    const acts = ok(await call('GET', '/api/datahub/audit', U.admin.h), 'journal').audit.map((a) => a.action);
    for (const a of ['reviewer-request', 'reviewer-request-edit', 'reviewer-request-cancel', 'reviewer-request-refuse', 'reviewer-request-accept']) assert.ok(acts.includes(a), `journal : ${a}`);

    console.log('datahub reviewers : OK');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
