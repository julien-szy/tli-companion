// Octets envoyés par type (Admin › Stats) : le compteur posé sur chaque réponse ne change rien à ce qui est envoyé
// (texte, flux de fichier, HEAD, 304, client parti en route) et range chaque réponse dans le bon type.
// Le module est privé (server/local, absent des clones publics) : sans lui, le test ne fait rien. Dossier temporaire.
const assert = require('assert');
const { tmpDir } = require('./_tmp');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const MOD = path.join(__dirname, '..', 'server', 'local', 'traffic.js');
if (!fs.existsSync(MOD)) { console.log('traffic-bw : module privé absent, test ignoré'); process.exit(0); }

(async () => {
  const dir = tmpDir('tli-traffic-');
  const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const T = require(MOD)({ DATA_DIR: dir, clientIp: () => '127.0.0.1', sha256 });
  const big = 'x'.repeat(5000);
  const file = path.join(dir, 'blob.bin');
  fs.writeFileSync(file, crypto.randomBytes(200000));

  const srv = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    T.onRequest(req, p, res);
    if (p === '/geardata.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(big); }
    if (p === '/download/blob.bin') { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return fs.createReadStream(file).pipe(res); }
    if (p === '/icons/a.png') { res.writeHead(304); return res.end(); }
    if (p === '/api/data/v1/x') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.write('{"a":'); res.write(Buffer.from('1')); return res.end('}', 'utf8'); }
    if (p === '/cut') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.write(big); return; } // le client coupe
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : `<p>${big}</p>`);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const get = (p, headers = {}, method = 'GET') => new Promise((resolve, reject) => {
    const rq = http.request({ host: '127.0.0.1', port, path: p, method, headers }, (r) => {
      const ch = []; r.on('data', (c) => ch.push(c)); r.on('end', () => resolve({ status: r.statusCode, body: Buffer.concat(ch) }));
    });
    rq.on('error', reject); rq.end();
  });
  const gz = { 'Accept-Encoding': 'gzip', 'User-Agent': 'Mozilla/5.0 test' };

  // Les réponses arrivent intactes.
  assert.strictEqual((await get('/geardata.json', gz)).body.toString(), big);
  assert.strictEqual((await get('/download/blob.bin', gz)).body.length, 200000);
  assert.strictEqual((await get('/icons/a.png', gz)).status, 304);
  assert.strictEqual((await get('/api/data/v1/x', gz)).body.toString(), '{"a":1}');
  assert.strictEqual((await get('/', gz, 'HEAD')).body.length, 0);
  assert.strictEqual((await get('/', { ...gz, 'x-tli-version': '9.9.9' })).status, 200);
  assert.strictEqual((await get('/', { 'User-Agent': 'Googlebot/2.1' })).status, 200);
  for (let i = 0; i < 25; i++) await get('/', gz); // au moins une réponse texte compressée à part (une sur 20)
  await new Promise((resolve) => { // client parti en route : la réponse est quand même comptée, sans erreur
    const rq = http.get({ host: '127.0.0.1', port, path: '/cut', headers: gz }, (r) => r.once('data', () => { rq.destroy(); setTimeout(resolve, 150); }));
  });
  await new Promise((r) => setTimeout(r, 200)); // fin des compressions d'échantillon

  const bw = T.history()[new Date().toISOString().slice(0, 10)].bw;
  assert.deepStrictEqual(Object.keys(bw).sort(), ['api', 'app', 'bots', 'data', 'download', 'images', 'site'].sort(), JSON.stringify(bw));
  assert.strictEqual(bw.download.n, 1);
  assert.ok(bw.download.bytes >= 200000, 'fichier binaire compté en entier (pas de compression)');
  assert.strictEqual(bw.images.n, 1);
  assert.ok(bw.images.bytes < 1000, '304 : en-têtes seulement');
  assert.strictEqual(bw.site.n, 1 + 25 + 1, 'pages, HEAD et réponse coupée');
  const htmlGz = zlib.gzipSync(`<p>${big}</p>`, { level: 5 }).length;
  assert.ok(bw.site.bytes < 27 * (htmlGz + 400), `texte estimé après compression (${bw.site.bytes})`);
  assert.ok(bw.data.bytes > 300 && bw.data.bytes < 5000, 'JSON statique : taux estimé, pas la taille brute');
  srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('traffic-bw : OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
