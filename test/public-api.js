// API publique des prix (server/publicApi.js), rouverte le 03/12/2026 : forme des réponses (bloc meta, objets,
// historique), CORS * sur les prix seulement (les builds partagés restent réservés au site), règle des 3 joueurs
// (liste, objet, jours de l'historique), limite de 60 requêtes par minute et par IP, page /api servie.
// Serveur lancé sur une base vide. Lancé par npm test.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { MIN_PLAYERS } = require('../server/publicApi');

assert.strictEqual(MIN_PLAYERS, 3, 'au moins 3 joueurs');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-public-api-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
  try {
    // Prix : objet A vu par 3 joueurs (dont 3 le même jour), objet B par 2 seulement.
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'tli.db'));
    const A = 990001, B = 990002, now = Date.now(), DAY = 86400000;
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(A, 'Test Sand', '/img/a.webp');
    db.prepare('INSERT INTO item_names (id, name, img) VALUES (?, ?, ?)').run(B, 'Rare Thing', null);
    const obs = db.prepare("INSERT INTO price_obs_anon (league, contributor, item_id, price, ts) VALUES ('ss14', ?, ?, ?, ?)");
    const hist = db.prepare("INSERT INTO price_hist (league, item_id, user_id, price, ts) VALUES ('ss14', ?, ?, ?, ?)");
    [['p1', 10], ['p2', 12], ['p3', 14]].forEach(([u, p], k) => { obs.run(u, A, p, now - 1000 * (k + 1)); hist.run(A, u, p, now - 1000 * (k + 1)); });
    hist.run(A, 'p1', 8, now - 3 * DAY); // jour avec un seul joueur : absent de l'historique
    [['p1', 50], ['p2', 60]].forEach(([u, p]) => { obs.run(u, B, p, now - 5000); hist.run(B, u, p, now - 5000); });
    db.close();

    const base = `http://127.0.0.1:${port}`;
    const get = async (p, headers = {}, method = 'GET') => {
      const r = await fetch(base + p, { method, headers: { 'X-Forwarded-For': '10.1.0.1', ...headers }, redirect: 'manual' });
      const text = await r.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* pas du JSON */ }
      return { status: r.status, h: r.headers, json, text };
    };
    const checkMeta = (b) => {
      assert.strictEqual(b.source, 'TLI Companion');
      assert.strictEqual(b.sourceUrl, 'https://tlicompanion.com');
      assert.strictEqual(b.attribution, 'Prices: tlicompanion.com');
      assert.strictEqual(b.docs, 'https://tlicompanion.com/api');
      assert.strictEqual(b.currency, 'FE');
      assert.strictEqual(b.minPlayers, 3);
    };

    // Liste : CORS *, cache, meta, objet A seulement (B n'a que 2 joueurs).
    let r = await get('/api/public/v1/prices', { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*', 'CORS ouvert');
    assert.match(r.h.get('cache-control'), /public, max-age=600/);
    checkMeta(r.json);
    assert.ok(!Number.isNaN(Date.parse(r.json.updatedAt)));
    assert.strictEqual(r.json.count, 1);
    assert.deepStrictEqual(r.json.items.map((i) => i.id), [A], 'objet vu par moins de 3 joueurs absent');
    const a = r.json.items[0];
    assert.deepStrictEqual(Object.keys(a).sort(), ['category', 'change24h', 'change7d', 'icon', 'id', 'name', 'players7d', 'price', 'updatedAt'].sort());
    assert.strictEqual(a.name, 'Test Sand');
    assert.strictEqual(a.icon, 'https://tlicompanion.com/img/a.webp', 'icône en adresse complète');
    assert.strictEqual(a.price, 12, 'médiane');
    assert.strictEqual(a.players7d, 3);
    assert.strictEqual(a.category, 'other');

    // Un objet : meta, historique par jour avec au moins 3 joueurs.
    r = await get(`/api/public/v1/prices/${A}?days=10`, { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    checkMeta(r.json);
    assert.strictEqual(r.json.id, A);
    assert.strictEqual(r.json.days, 10);
    assert.strictEqual(r.json.history.length, 1, 'jour à 1 joueur absent');
    assert.deepStrictEqual(Object.keys(r.json.history[0]).sort(), ['day', 'high', 'low', 'median', 'players']);
    assert.strictEqual(r.json.history[0].players, 3);
    assert.strictEqual(r.json.history[0].median, 12);
    assert.strictEqual(r.json.history[0].low, 10);
    assert.strictEqual(r.json.history[0].high, 14);
    assert.strictEqual((await get(`/api/public/v1/prices/${A}?days=999`)).json.days, 120, 'days plafonné à 120');
    assert.strictEqual((await get(`/api/public/v1/prices/${A}`)).json.days, 30, '30 jours par défaut');

    // Objet à 2 joueurs ou inconnu : 404 avec CORS (l'erreur reste lisible par l'autre site).
    r = await get(`/api/public/v1/prices/${B}`);
    assert.strictEqual(r.status, 404);
    assert.match(r.json.error, /fewer than 3 players/);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await get('/api/public/v1/prices/123456789')).status, 404);
    assert.strictEqual((await get('/api/public/v1/nope')).status, 404);

    // Pré-vol CORS et méthodes.
    r = await get('/api/public/v1/prices', { Origin: 'https://other.example' }, 'OPTIONS');
    assert.strictEqual(r.status, 204);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.match(r.h.get('access-control-allow-methods'), /GET/);
    assert.strictEqual((await get('/api/public/v1/prices', {}, 'POST')).status, 405);

    // Builds partagés : toujours réservés au site (pas de CORS, pas de pré-vol).
    r = await get('/api/public/v1/builds/Abcdefgh', { Origin: 'https://other.example' });
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.h.get('access-control-allow-origin'), null, 'pas de CORS sur les builds');
    assert.strictEqual((await get('/api/public/v1/builds/Abcdefgh', {}, 'OPTIONS')).status, 405);

    // Limite : 60 requêtes par minute et par IP, puis 429 (avec CORS) ; une autre IP passe encore.
    const ip = { 'X-Forwarded-For': '10.9.9.9' };
    for (let i = 0; i < 60; i++) assert.strictEqual((await get('/api/public/v1/prices', ip)).status, 200, `requête ${i + 1}`);
    r = await get('/api/public/v1/prices', ip);
    assert.strictEqual(r.status, 429);
    assert.strictEqual(r.h.get('access-control-allow-origin'), '*');
    assert.strictEqual((await get('/api/public/v1/prices', { 'X-Forwarded-For': '10.9.9.10' })).status, 200);

    // Page de documentation servie (plus de renvoi vers l'accueil), lien dans le pied de page.
    r = await get('/api');
    assert.strictEqual(r.status, 200);
    assert.match(r.text, /Prices: tlicompanion\.com/);
    assert.match(r.text, /href="\/data"/);
    assert.match(r.text, /data-l="fr"/);
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'layout.js'), 'utf8'), /href="\/api"/, 'lien /api dans le pied de page');

    console.log('public-api : OK');
  } finally {
    srv.kill();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* base encore ouverte sous Windows */ }
  }
})().catch((e) => { console.error(e); process.exit(1); });
