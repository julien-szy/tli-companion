// Prépare les tables de la base de données du jeu (/data sur le site, server/datahub.js) : lit server/datahub-sources.json,
// prend chaque table publiée à sa source et écrit server/datahub-seed/ (index.json + une table par fichier .json.gz),
// envoyé par server/deploy/deploy.ps1. Au démarrage, le serveur importe une table nouvelle ; une table déjà là et changée
// à sa source devient une proposition de modification à valider (rien n'est écrasé).
//
//   git clone https://github.com/SheF1k/tli-dps-calc ../tli-dps-calc   (une fois ; git pull ensuite)
//   node scripts/datahub-seed.js [--shef1k <dossier de tli-dps-calc>] [--names <dossier de tli-game-names>] [--out <dossier>]
//
// Noms en jeu : la table tli-game-names (../tli-game-names par défaut, ou --names / TLI_GAME_NAMES) passe devant nos
// correspondances ; absente, on garde nos correspondances seules (voir datahub-names.js).
//
// Tables de source tli-game-names (probes, compasses) : lues dans ce dossier ; « omit » retire les champs de noms (texte du
// jeu, pas sous CC0 : servis à part par names.json, voir datahub-names.js).
//
// Seules les tables de « tables » sont écrites : celles de « held » (licence pas claire) et « excluded » jamais.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const SHEF1K = path.resolve(arg('shef1k', process.env.SHEF1K_DIR || path.join(ROOT, '..', 'tli-dps-calc')));
const GAME_NAMES = path.resolve(arg('names', process.env.TLI_GAME_NAMES || path.join(ROOT, '..', 'tli-game-names')));
const OUT = path.resolve(arg('out', path.join(ROOT, 'server', 'datahub-seed')));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'datahub-sources.json'), 'utf8'));

const gitCommit = (dir) => { try { return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { return null; } };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
// Classe de source de tli-dps-calc (data/sources.json) -> kind de la base.
const KIND = { measured: 'measured', 'published estimate': 'estimate', estimate: 'estimate', 'game-file': 'game-file' };

// Lignes d'une table : { id, data }. Identifiant stable : champ id, sinon les champs de « key », sinon la clé de l'objet.
function rowsOf(json, spec) {
  if (spec.select) json = json[spec.select];
  let rows;
  if (Array.isArray(json)) {
    const keys = spec.key || ['id'];
    rows = json.map((d) => ({ id: keys.map((k) => (Array.isArray(d[k]) ? d[k].join('.') : String(d[k]))).join('-'), data: d }));
  } else if (json && typeof json === 'object') {
    // Objet : chaque clé est une ligne. Une valeur qui n'est pas un objet est rangée dans { value }.
    rows = Object.entries(json).map(([k, v]) => ({ id: k, data: v && typeof v === 'object' && !Array.isArray(v) ? v : { value: v } }));
  } else throw new Error(`${spec.id} : ni tableau ni objet`);
  const seen = new Set();
  for (const r of rows) {
    if (!r.id || r.id === 'undefined') throw new Error(`${spec.id} : ligne sans identifiant`);
    if (seen.has(r.id)) throw new Error(`${spec.id} : identifiant en double ${r.id}`);
    seen.add(r.id);
  }
  return rows;
}

function build() {
  if (!fs.existsSync(path.join(SHEF1K, 'data', 'derived'))) {
    console.error(`tli-dps-calc introuvable dans ${SHEF1K}\n  git clone https://github.com/SheF1k/tli-dps-calc ${SHEF1K}\n  ou --shef1k <dossier>`);
    process.exit(1);
  }
  const shefSources = JSON.parse(fs.readFileSync(path.join(SHEF1K, 'data', 'sources.json'), 'utf8'));
  const commits = { 'shef1k-tli-dps-calc': gitCommit(SHEF1K), 'tlicompanion-game-log': gitCommit(ROOT), 'tli-game-names': gitCommit(GAME_NAMES) };
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/\.json(\.gz)?$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const index = { builtAt: new Date().toISOString(), patch: manifest.patch, tables: [] };
  // Tables dérivées (spec.derive) : calculées ici à partir d'autres tables (scripts/datahub-item-bases.js, datahub-slates.js)
  // ou remises en lignes depuis un paquet vendu dans le dépôt (datahub-forge.js : data/forge/, tli-toolkit).
  const derived = {};
  const derivedOf = (spec) => {
    if (!derived[spec.derive]) {
      const mod = { 'item-bases': './datahub-item-bases', slates: './datahub-slates', forge: './datahub-forge' }[spec.derive];
      if (!mod) throw new Error(`${spec.id} : dérivation inconnue ${spec.derive}`);
      derived[spec.derive] = require(mod).load(path.join(SHEF1K, 'data', 'derived'), fs.existsSync(GAME_NAMES) ? GAME_NAMES : null);
    }
    const d = derived[spec.derive];
    if (d.missing) { console.warn(`${spec.id} : non écrite, entrées absentes : ${d.missing.join(', ')}`); return null; }
    return d[spec.id];
  };
  for (const spec of manifest.tables) {
    const src = manifest.sources[spec.source];
    if (!src) throw new Error(`${spec.id} : source inconnue ${spec.source}`);
    const shef = spec.source === 'shef1k-tli-dps-calc';
    const gn = spec.source === 'tli-game-names';
    if (gn && !fs.existsSync(path.join(GAME_NAMES, spec.file))) { console.warn(`${spec.id} : non écrite, ${spec.file} absent de ${GAME_NAMES}`); continue; }
    let json;
    if (spec.derive) { json = derivedOf(spec); if (!json) continue; } else json = JSON.parse(fs.readFileSync(path.join(shef ? SHEF1K : gn ? GAME_NAMES : ROOT, spec.file), 'utf8'));
    // Annotations calculées sur une table de source (talents : drapeau inactive, scripts/datahub-talents.js).
    if (spec.annotate === 'talents-inactive') {
      const r = require('./datahub-talents').annotate(json, JSON.parse(fs.readFileSync(path.join(SHEF1K, 'data', 'derived', 'slate-pools.json'), 'utf8')));
      json = r.rows;
      console.log(`talents : ${r.inactive} nœuds inactifs (colonnes 8-9, hors pools de tablettes)`);
    }
    if (spec.omit && Array.isArray(json)) json = json.map((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !spec.omit.includes(k))));
    const rows = rowsOf(json, spec);
    // Source de chaque valeur : celle de tli-dps-calc (fichier + sourceId + classe) ou la nôtre.
    const label = shef ? shefSources[spec.file.replace(/^data\//, '')] : null;
    if (shef && !label) throw new Error(`${spec.id} : absent de data/sources.json de tli-dps-calc`);
    const kind = shef ? KIND[label.sourceClass] : spec.kind || 'game-file';
    if (!kind) throw new Error(`${spec.id} : classe de source inconnue ${label && label.sourceClass}`);
    const commit = commits[spec.source] || (spec.derive ? commits['tlicompanion-game-log'] : null);
    const ref = {
      source: spec.source,
      sourceId: shef ? label.sourceId : null,
      file: spec.file + (spec.select ? `#${spec.select}` : ''),
      commit,
      url: shef ? `${src.url}/blob/${commit || 'main'}/${spec.file}` : src.url,
    };
    // Paquet de forge de tli-toolkit : build du client et limites du modèle, sur chaque table (servis par l'API dans source).
    if (spec.derive === 'forge') { const f = require('./datahub-forge'); ref.build = f.BUILD; ref.notes = f.NOTES; }
    const body = JSON.stringify({ table: spec.id, title: spec.title, kind, ref, rows });
    const hash = sha(JSON.stringify(rows));
    fs.writeFileSync(path.join(OUT, `${spec.id}.json.gz`), zlib.gzipSync(body, { level: 9 }));
    index.tables.push({ id: spec.id, title: spec.title, kind, ref, rows: rows.length, hash });
    console.log(`${spec.id.padEnd(22)} ${String(rows.length).padStart(6)} lignes  ${kind}`);
  }
  // Noms lisibles (pas sous CC0 : voir datahub-names.js), servis à part par le serveur.
  if (!fs.existsSync(GAME_NAMES)) console.warn(`tli-game-names introuvable dans ${GAME_NAMES} : noms de repli seulement (--names <dossier>)`);
  const names = require('./datahub-names').buildNames(path.join(SHEF1K, 'data', 'derived'), fs.existsSync(GAME_NAMES) ? GAME_NAMES : null);
  fs.writeFileSync(path.join(OUT, 'names.json.gz'), zlib.gzipSync(JSON.stringify(names), { level: 9 }));
  for (const t of index.tables) t.named = Object.keys(names.tables[t.id] || {}).length;
  console.log('\nnoms :', index.tables.map((t) => `${t.id} ${t.named}/${t.rows}`).join(', '));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1));
  console.log(`\n${index.tables.length} tables -> ${OUT}`);
}

if (require.main === module) build();
module.exports = { rowsOf };
