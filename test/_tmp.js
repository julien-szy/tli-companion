'use strict';
// Dossiers temporaires des tests (os.tmpdir()). Chaque dossier est supprimé :
//  - par cleanup(srv, dir) dans le finally du test : on attend la vraie fin du serveur
//    (sous Windows, tli.db reste verrouillé tant que le processus vit), on ferme les bases ouvertes
//    par openDb(), puis rmSync avec réessais ;
//  - à la sortie du processus, même si le test a échoué ;
//  - sinon au prochain lancement : les restes du même préfixe de plus d'une heure sont balayés.
const fs = require('fs');
const os = require('os');
const path = require('path');

const STALE_MS = 60 * 60 * 1000;
const dirs = new Set();
const dbs = new Set();

function rm(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    dirs.delete(dir);
    return true;
  } catch { return false; }
}

// Restes d'anciens lancements (mkdtemp ajoute 6 caractères au préfixe).
function sweep(prefix) {
  const root = os.tmpdir();
  let names;
  try { names = fs.readdirSync(root); } catch { return; }
  const now = Date.now();
  for (const name of names) {
    if (!name.startsWith(prefix) || name.length !== prefix.length + 6) continue;
    const p = path.join(root, name);
    try { if (now - fs.statSync(p).mtimeMs > STALE_MS) fs.rmSync(p, { recursive: true, force: true }); } catch { /* encore utilisé */ }
  }
}

function tmpDir(prefix) {
  sweep(prefix);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  dirs.add(dir);
  return dir;
}

// Base SQLite ouverte par le test : fermée avant la suppression (un handle ouvert verrouille le dossier).
function openDb(file, opts) {
  const { DatabaseSync } = require('node:sqlite');
  const db = opts ? new DatabaseSync(file, opts) : new DatabaseSync(file);
  dbs.add(db);
  return db;
}

function closeDbs() {
  for (const db of dbs) { try { db.close(); } catch { /* déjà fermée */ } }
  dbs.clear();
}

function stop(child, ms = 5000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    child.once('exit', () => { clearTimeout(t); resolve(); });
    child.kill();
  });
}

async function cleanup(child, dir) {
  await stop(child);
  closeDbs();
  if (dir) rm(dir);
}

process.on('exit', () => {
  closeDbs();
  for (const d of [...dirs]) rm(d);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => process.exit(130));

module.exports = { tmpDir, openDb, cleanup, stop };
