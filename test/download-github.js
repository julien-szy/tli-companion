// Téléchargements hébergés sur GitHub Releases : avec github.json, l'installateur et le .blockmap redirigent vers
// GitHub (adresses github.com du dépôt seulement) ; latest.yml et les fichiers sans entrée restent servis ici.
'use strict';
const assert = require('assert');
const { tmpDir, cleanup } = require('./_tmp');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const get = (port, p) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: p, headers: { 'User-Agent': 'Mozilla/5.0 test' } }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location || null })); }).on('error', reject);
});

(async () => {
  const dir = tmpDir('tli-dlgh-');
  const dl = path.join(dir, 'downloads');
  fs.mkdirSync(dl);
  const exe = 'TLI-Companion-Setup-9.9.9.exe';
  fs.writeFileSync(path.join(dl, exe), 'exe');
  fs.writeFileSync(path.join(dl, exe + '.blockmap'), 'map');
  fs.writeFileSync(path.join(dl, 'TLI-Companion-Setup-9.9.8.exe'), 'old');
  fs.writeFileSync(path.join(dl, 'latest.yml'), 'version: 9.9.9\n');
  fs.writeFileSync(path.join(dl, 'latest.json'), JSON.stringify({ version: '9.9.9', file: exe }));
  const base = 'https://github.com/julien-szy/tli-companion/releases/download/v9.9.9';
  fs.writeFileSync(path.join(dl, 'github.json'), JSON.stringify({ [exe]: `${base}/${exe}`, [exe + '.blockmap']: `${base}/${exe}.blockmap`, 'TLI-Companion-Setup-9.9.8.exe': 'https://evil.example/x.exe' }));
  const port = await new Promise((r) => { const t = http.createServer(); t.listen(0, '127.0.0.1', () => { const p = t.address().port; t.close(() => r(p)); }); });
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    assert.deepStrictEqual(await get(port, `/download/${exe}`), { status: 302, location: `${base}/${exe}` }, 'installateur : GitHub');
    assert.deepStrictEqual(await get(port, `/download/${exe}.blockmap`), { status: 302, location: `${base}/${exe}.blockmap` }, 'blockmap : GitHub');
    assert.deepStrictEqual(await get(port, '/download/latest'), { status: 302, location: `/download/${exe}` }, 'latest → fichier');
    assert.deepStrictEqual(await get(port, '/download/latest.yml'), { status: 200, location: null }, 'latest.yml servi ici');
    assert.deepStrictEqual(await get(port, '/download/TLI-Companion-Setup-9.9.8.exe'), { status: 200, location: null }, 'adresse hors github.com ignorée : servi ici');
    fs.unlinkSync(path.join(dl, 'github.json'));
    assert.deepStrictEqual(await get(port, `/download/${exe}`), { status: 200, location: null }, 'sans github.json : servi ici');
    console.log('download-github : OK');
  } finally { await cleanup(srv, dir); }
})().catch((e) => { console.error(e); process.exit(1); });
