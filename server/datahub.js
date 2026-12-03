// Base de données ouverte du jeu (tlicompanion.com/data) : tables du JEU seulement (compétences, affixes, talents…),
// jamais de prix ni de données de joueurs.
//
// - Chaque valeur a un identifiant stable (table + ligne + chemin dans la ligne), un kind (measured | estimate |
//   game-file), une source (id + adresse) et un historique.
// - Lecture publique : /api/data/v1/… (CORS *, cache, limite de débit) et téléchargements JSON (une table ou tout le
//   paquet), régénérés par le serveur à chaque modification acceptée, versionnés par patch du jeu (jamais à la main).
// - Écriture : rien n'est écrasé. Un compte connecté envoie un JSON modifié (ou une valeur) : le serveur compare valeur
//   par valeur et crée une proposition (ancienne -> nouvelle valeur, source et raison obligatoires). Les validateurs
//   choisis par un admin (DATA_DIR/datahub-validators.json, page /data/review) acceptent ou refusent chaque valeur ;
//   accepter crée une nouvelle version de la table. Tout est journalisé ; un admin peut annuler un changement accepté.
// - Tables : server/datahub-seed/ (scripts/datahub-seed.js, d'après server/datahub-sources.json). Une table nouvelle est
//   importée ; une table changée à sa source devient une proposition comme une autre.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SITE = 'https://tlicompanion.com';
const KINDS = ['measured', 'estimate', 'game-file'];
const SYSTEM = 'system:seed';
const MAX_UPLOAD = 16 * 1024 * 1024;
const MAX_CHANGES = 5000;
const KEEP_FILES = 3; // versions gardées par table (et paquets complets)
const TABLE_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const ROW_RE = /^[^\u0000-\u001f]{1,120}$/;
// D'où vient une valeur proposée (formulaire simple) -> son type.
const METHODS = { 'in-game': 'measured', screenshot: 'measured', 'game-file': 'game-file', 'other-tool': 'estimate' };
const RETAINED = 'Retained from: ';
const METHOD_TEXT = { 'in-game': 'Measured in game', screenshot: 'Screenshot', 'game-file': 'Game file', 'other-tool': 'Other tool' };

// ---------- Comparaison valeur par valeur (aussi utilisée par les tests) ----------

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObj(a)) {
    if (!isObj(b)) return false;
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]));
  }
  return false;
}
// Changements de `next` par rapport à `prev` : [{ path, old, new }], au niveau le plus fin possible. Un tableau qui change
// de longueur, ou un objet qui gagne ou perd une clé, change en entier. `partial` : au premier niveau, un champ absent de
// `next` est laissé tel quel (envoi partiel), un champ inconnu est une erreur (problems).
function diffValues(prev, next, pathArr = [], out = [], partial = false, problems = null) {
  if (same(prev, next)) return out;
  if (isObj(prev) && isObj(next)) {
    const kp = Object.keys(prev);
    const kn = Object.keys(next);
    if (partial) {
      for (const k of kn) {
        if (!Object.prototype.hasOwnProperty.call(prev, k)) { if (problems) problems.push(`unknown field "${k}"`); continue; }
        diffValues(prev[k], next[k], [...pathArr, k], out);
      }
      return out;
    }
    if (kp.length === kn.length && kn.every((k) => Object.prototype.hasOwnProperty.call(prev, k))) {
      for (const k of kn) diffValues(prev[k], next[k], [...pathArr, k], out);
      return out;
    }
  } else if (Array.isArray(prev) && Array.isArray(next) && prev.length === next.length) {
    next.forEach((v, i) => diffValues(prev[i], v, [...pathArr, i], out));
    return out;
  }
  out.push({ path: pathArr, old: prev === undefined ? null : prev, new: next });
  return out;
}
const getAt = (o, p) => p.reduce((x, k) => (x == null ? undefined : x[k]), o);
function setAt(o, p, v) {
  if (!p.length) return v;
  const copy = Array.isArray(o) ? [...o] : { ...o };
  copy[p[0]] = setAt(o[p[0]], p.slice(1), v);
  return copy;
}
// Chemin lisible : levels[3].effectiveness
const pathText = (p) => p.map((k, i) => (typeof k === 'number' ? `[${k}]` : (i ? '.' : '') + k)).join('') || '(row)';
// Sources par valeur ({ '["levels",3]': {...} } en base) -> { 'levels[3]': {...} } pour les lecteurs.
const metaOut = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [pathText(JSON.parse(k)), v]));
const startsWith = (p, q) => q.length <= p.length && q.every((k, i) => p[i] === k);

module.exports = function setupDatahub({ db, route, readJson, rateLimit, clientIp, send, HttpError, Accounts, DATA_DIR, seedDir }) {
  const SEED_DIR = seedDir || process.env.DATAHUB_SEED || path.join(__dirname, 'datahub-seed');
  const OUT_DIR = path.join(DATA_DIR, 'datahub');
  const VALIDATORS_FILE = path.join(DATA_DIR, 'datahub-validators.json');
  const MANIFEST = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'datahub-sources.json'), 'utf8')); } catch { return { sources: {}, tables: [], held: [], excluded: [] }; } })();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Textes lisibles (thèmes, titres, phrases, champs) et noms en jeu des lignes (pas sous CC0 : names.notice).
  const LABELS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'datahub-labels.json'), 'utf8')); } catch { return { groups: [], tables: {}, fields: {}, kinds: {}, sources: {} }; } })();
  let NAMES = { notice: null, tables: {} };
  let NAME_INDEX = [];
  function loadNames(dir) {
    try { NAMES = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'names.json.gz'))).toString('utf8')); } catch { return null; }
    NAME_INDEX = [];
    for (const [tbl, rows] of Object.entries(NAMES.tables || {})) {
      for (const [id, n] of Object.entries(rows)) NAME_INDEX.push({ tbl, id, n, low: `${n.en} ${n.zh || ''} ${n.sub || ''}`.toLowerCase() });
    }
    return require('crypto').createHash('sha256').update(JSON.stringify(NAMES)).digest('hex');
  }
  const LANGS = ['en', 'fr', 'ru', 'zh'];
  const langOf = (q) => (LANGS.includes(q && q.get('lang')) ? q.get('lang') : 'en');
  const tr = (o, lang) => (o ? o[lang] || o.en || null : null);
  const humanize = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
  // Nom lisible d'une ligne : son nom en jeu (chinois si demandé et connu), sinon « Compétence #1370 », jamais un hachage.
  function nameOf(tbl, id) { const n = (NAMES.tables[tbl] || {})[id]; return n || null; }
  function labelOf(tbl, id, lang) {
    const n = nameOf(tbl, id);
    if (n) return (lang === 'zh' && n.zh) || n.en;
    if (/[a-z]/i.test(id) && !/\|/.test(id)) return humanize(id);
    const one = tr((LABELS.tables[tbl] || {}).one, lang) || humanize(tbl);
    return tbl === 'npc-reference' ? `${one} ${id}` : `${one} #${id}`;
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS hub_tables (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, version INTEGER NOT NULL,
      seed_hash TEXT, row_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS hub_rows (
      tbl TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, meta TEXT, version INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      PRIMARY KEY (tbl, id)
    );
    CREATE TABLE IF NOT EXISTS hub_versions (
      tbl TEXT NOT NULL, version INTEGER NOT NULL, patch TEXT NOT NULL, action TEXT NOT NULL, user_id TEXT, note TEXT, at INTEGER NOT NULL,
      PRIMARY KEY (tbl, version)
    );
    CREATE TABLE IF NOT EXISTS hub_proposals (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, tbl TEXT NOT NULL, kind TEXT NOT NULL, source TEXT NOT NULL,
      reason TEXT NOT NULL, base_version INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS hub_proposals_user ON hub_proposals (user_id, created_at);
    CREATE INDEX IF NOT EXISTS hub_proposals_status ON hub_proposals (status, created_at);
    CREATE TABLE IF NOT EXISTS hub_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER, tbl TEXT NOT NULL, row_id TEXT NOT NULL, path TEXT NOT NULL,
      old TEXT, new TEXT, status TEXT NOT NULL, reviewer_id TEXT, comment TEXT, decided_at INTEGER, version INTEGER,
      old_meta TEXT, revert_of INTEGER
    );
    CREATE INDEX IF NOT EXISTS hub_changes_prop ON hub_changes (proposal_id);
    CREATE INDEX IF NOT EXISTS hub_changes_row ON hub_changes (tbl, row_id);
    CREATE INDEX IF NOT EXISTS hub_changes_status ON hub_changes (status, decided_at);
    CREATE TABLE IF NOT EXISTS hub_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, user_id TEXT, action TEXT NOT NULL, tbl TEXT, detail TEXT
    );
    CREATE TABLE IF NOT EXISTS hub_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS hub_obs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, row_id TEXT NOT NULL, path TEXT NOT NULL, value TEXT, source TEXT NOT NULL,
      kind TEXT, url TEXT, note TEXT, user_id TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active'
    );
    CREATE INDEX IF NOT EXISTS hub_obs_row ON hub_obs (tbl, row_id);
    CREATE TABLE IF NOT EXISTS hub_val_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, discord TEXT, tool_name TEXT, tool_url TEXT, themes TEXT NOT NULL,
      why TEXT NOT NULL, dev INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, comment TEXT, decided_by TEXT, decided_at INTEGER,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS hub_val_requests_user ON hub_val_requests (user_id, created_at);
  `);
  // Colonnes ajoutées après coup (bases déjà créées) : src = valeurs de la source de la table quand elles diffèrent des
  // valeurs retenues (NULL = les mêmes) ; method / link = comment le joueur sait que la valeur est juste.
  const addCol = (tbl, col, type) => { if (!db.prepare(`PRAGMA table_info(${tbl})`).all().some((c) => c.name === col)) db.exec(`ALTER TABLE ${tbl} ADD COLUMN ${col} ${type}`); };
  addCol('hub_rows', 'src', 'TEXT');
  addCol('hub_proposals', 'method', 'TEXT');
  addCol('hub_proposals', 'link', 'TEXT');

  const metaGet = (k, d = null) => { const r = db.prepare('SELECT v FROM hub_meta WHERE k = ?').get(k); return r ? r.v : d; };
  const metaSet = (k, v) => db.prepare('INSERT INTO hub_meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, String(v));
  const patch = () => metaGet('patch', MANIFEST.patch || 'current');
  const audit = (userId, action, tbl, detail) => db.prepare('INSERT INTO hub_audit (at, user_id, action, tbl, detail) VALUES (?, ?, ?, ?, ?)')
    .run(Date.now(), userId || null, action, tbl || null, detail == null ? null : JSON.stringify(detail));
  function tx(fn) {
    db.exec('BEGIN');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const tableRow = (id) => db.prepare('SELECT * FROM hub_tables WHERE id = ?').get(id);
  function needTable(id) {
    const t = TABLE_RE.test(String(id || '')) && tableRow(id);
    if (!t) throw new HttpError(404, `unknown table "${String(id || '').slice(0, 40)}"`);
    return t;
  }
  const sourceInfo = (t) => {
    const ref = JSON.parse(t.ref);
    const s = MANIFEST.sources[ref.source] || {};
    return { id: ref.source, sourceId: ref.sourceId || null, label: s.label || ref.source, url: ref.url || s.url || null, license: s.license || null, file: ref.file || null, commit: ref.commit || null };
  };

  // ---------- Validateurs (fichier modifiable par les admins) ----------
  // { validatorIds: [...], scopes: { id: ["skills", "gear"] } (thèmes, absent = tout), tools: { id: { name, url } } }
  let valCache = { at: -1, ids: new Set(), scopes: {}, tools: {} };
  function validatorFile() {
    const f = [VALIDATORS_FILE, path.join(__dirname, 'local', 'datahub-validators.json')].find((p) => fs.existsSync(p));
    if (!f) return { at: -1, ids: new Set(), scopes: {}, tools: {} };
    let m = 0;
    try { m = fs.statSync(f).mtimeMs; } catch { return { at: -1, ids: new Set(), scopes: {}, tools: {} }; }
    if (m !== valCache.at) {
      try {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        valCache = { at: m, ids: new Set((j.validatorIds || []).map(String)), scopes: isObj(j.scopes) ? j.scopes : {}, tools: isObj(j.tools) ? j.tools : {} };
      } catch { valCache = { at: m, ids: new Set(), scopes: {}, tools: {} }; }
    }
    return valCache;
  }
  const validatorIds = () => validatorFile().ids;
  function saveValidators(ids, scopes, tools) {
    const keep = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k)));
    fs.writeFileSync(VALIDATORS_FILE, JSON.stringify({ validatorIds: [...ids], scopes: keep(scopes), tools: keep(tools) }, null, 1));
    valCache.at = -1;
  }
  const isAdmin = (id) => !!(id && Accounts.isAdminId(id));
  const isValidator = (id) => !!(id && (validatorIds().has(id) || isAdmin(id)));
  // Thème d'une table (datahub-labels.json) ; une table sans libellé est « technique ».
  const groupOfTable = (tbl) => { const g = (LABELS.tables[tbl] || {}).group; return g && LABELS.groups.some((x) => x.id === g) ? g : 'technical'; };
  // Un validateur limité à des thèmes ne décide que dans ces thèmes ; un admin partout.
  function canValidate(id, tbl) {
    if (isAdmin(id)) return true;
    if (!validatorIds().has(id)) return false;
    const sc = validatorFile().scopes[id];
    return !Array.isArray(sc) || !sc.length || sc.includes(groupOfTable(tbl));
  }
  function needValidator(req) {
    const u = Accounts.auth(req);
    if (!isValidator(u.id)) throw new HttpError(403, 'validators only');
    return u;
  }
  function needAdmin(req) {
    const u = Accounts.auth(req);
    if (!isAdmin(u.id)) throw new HttpError(403, 'admins only');
    return u;
  }

  // ---------- Fichiers téléchargeables (régénérés par le serveur, jamais à la main) ----------
  const fileName = (tbl, version, p = patch()) => `${tbl}.${String(p).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v${version}.json`;
  function tableDoc(t) {
    const src = sourceInfo(t);
    const rows = db.prepare('SELECT id, data, meta FROM hub_rows WHERE tbl = ? ORDER BY rowid').all(t.id).map((r) => {
      const n = nameOf(t.id, r.id);
      const o = { id: r.id, label: labelOf(t.id, r.id, 'en'), ...(n ? { names: { en: n.en, ...(n.zh ? { zh: n.zh } : {}) } } : {}), data: JSON.parse(r.data) };
      if (r.meta) o.values = metaOut(JSON.parse(r.meta));
      return o;
    });
    return {
      format: 'tlicompanion-gamedata', formatVersion: 1, table: t.id, title: tr(LABELS.tables[t.id], 'en') || t.title, description: tr((LABELS.tables[t.id] || {}).desc, 'en'),
      patch: patch(), version: t.version, namesNotice: NAMES.notice,
      generatedAt: new Date().toISOString(), license: MANIFEST.license || 'CC0-1.0', homepage: `${SITE}/data`,
      kind: t.kind, source: src,
      _values: 'Each row has the table kind and source unless its "values" map gives another kind/source for a path (dotted, [n] for array items).',
      rows,
    };
  }
  function prune(prefix) {
    const files = fs.readdirSync(OUT_DIR).filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
      .map((f) => ({ f, at: fs.statSync(path.join(OUT_DIR, f)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const x of files.slice(KEEP_FILES)) { for (const ext of ['', '.gz']) try { fs.unlinkSync(path.join(OUT_DIR, x.f + ext)); } catch { /* déjà parti */ } }
  }
  function writeOut(name, obj) {
    const body = Buffer.from(JSON.stringify(obj));
    fs.writeFileSync(path.join(OUT_DIR, name + '.tmp'), body);
    fs.renameSync(path.join(OUT_DIR, name + '.tmp'), path.join(OUT_DIR, name));
    fs.writeFileSync(path.join(OUT_DIR, name + '.gz'), zlib.gzipSync(body, { level: 6 }));
  }
  function writeTable(id) {
    const t = tableRow(id);
    const name = fileName(id, t.version);
    if (!fs.existsSync(path.join(OUT_DIR, name))) { writeOut(name, tableDoc(t)); prune(id + '.'); }
    return name;
  }
  const packName = () => `pack.${String(patch()).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-r${metaGet('pack_rev', '0')}.json`;
  let packTimer = null;
  function writePack() {
    clearTimeout(packTimer); packTimer = null;
    const name = packName();
    if (fs.existsSync(path.join(OUT_DIR, name))) return name;
    const tables = db.prepare('SELECT * FROM hub_tables ORDER BY id').all().map(tableDoc);
    writeOut(name, { format: 'tlicompanion-gamedata-pack', formatVersion: 1, patch: patch(), revision: +metaGet('pack_rev', '0'),
      generatedAt: new Date().toISOString(), license: MANIFEST.license || 'CC0-1.0', homepage: `${SITE}/data`, credits: credits(), tables });
    prune('pack.');
    return name;
  }
  // Après un changement : la table tout de suite, le paquet complet un peu après (plusieurs décisions d'affilée).
  function changed(tbls) {
    metaSet('pack_rev', +metaGet('pack_rev', '0') + 1);
    for (const t of tbls) writeTable(t);
    clearTimeout(packTimer);
    packTimer = setTimeout(() => { try { writePack(); } catch (e) { console.error('datahub pack', e); } }, 3000);
    packTimer.unref();
  }
  const credits = () => Object.entries(MANIFEST.sources).map(([id, s]) => ({ id, label: s.label, url: s.url, license: s.license, credit: s.credit }));

  // ---------- Import des tables (server/datahub-seed) ----------
  function syncSeed(dir = SEED_DIR) {
    let index;
    try { index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')); } catch { loadNames(dir); return { imported: [], proposed: [] }; }
    if (!metaGet('patch') && index.patch) metaSet('patch', index.patch);
    const imported = [];
    const proposed = [];
    for (const it of index.tables || []) {
      if (!TABLE_RE.test(it.id)) continue;
      const cur = tableRow(it.id);
      if (cur && cur.seed_hash === it.hash) continue;
      const seed = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${it.id}.json.gz`))).toString('utf8'));
      if (!KINDS.includes(seed.kind)) throw new Error(`datahub seed ${it.id}: bad kind ${seed.kind}`);
      const now = Date.now();
      if (!cur) {
        tx(() => {
          db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)')
            .run(it.id, seed.title || it.id, seed.kind, JSON.stringify(seed.ref || {}), it.hash, seed.rows.length, now, now);
          const ins = db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, NULL, 1, ?)');
          for (const r of seed.rows) ins.run(it.id, String(r.id), JSON.stringify(r.data), now);
          db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, 1, ?, ?, ?, ?, ?)')
            .run(it.id, patch(), 'import', SYSTEM, `Imported from ${(seed.ref && seed.ref.url) || 'source'}`, now);
          audit(SYSTEM, 'import', it.id, { rows: seed.rows.length, ref: seed.ref });
        });
        imported.push(it.id);
        continue;
      }
      // Table déjà là, changée à sa source : une proposition (rien n'est écrasé), à valider comme les autres.
      // Comparée aux valeurs que la source donnait avant (src), pas aux valeurs retenues : une correction acceptée d'un
      // joueur ne revient pas en proposition tant que la source n'a pas changé cette valeur-là.
      const live = new Map(db.prepare('SELECT id, data, src FROM hub_rows WHERE tbl = ?').all(it.id).map((r) => [r.id, { data: JSON.parse(r.data), src: r.src ? JSON.parse(r.src) : null }]));
      const changes = [];
      const silent = new Map(); // la source rejoint la valeur retenue : rien à valider, src mis à jour
      for (const r of seed.rows) {
        const id = String(r.id);
        if (!live.has(id)) { changes.push({ row: id, path: [], old: null, new: r.data }); continue; }
        const l = live.get(id);
        for (const c of diffValues(l.src || l.data, r.data)) {
          const cur = c.path.length ? getAt(l.data, c.path) : l.data;
          if (!same(cur === undefined ? null : cur, c.new)) changes.push({ row: id, ...c, old: cur === undefined ? null : cur });
          else if (l.src) silent.set(id, c.path.length ? setAt(silent.get(id) || l.src, c.path, c.new) : c.new);
        }
      }
      tx(() => {
        db.prepare('UPDATE hub_tables SET seed_hash = ? WHERE id = ?').run(it.hash, it.id);
        for (const [id, src] of silent) db.prepare('UPDATE hub_rows SET src = ? WHERE tbl = ? AND id = ?').run(same(src, live.get(id).data) ? null : JSON.stringify(src), it.id, id);
        if (!changes.length) return;
        const ref = seed.ref || {};
        const pid = createProposal({ userId: SYSTEM, tbl: it.id, kind: seed.kind, base: cur.version,
          source: `${ref.url || ref.source || 'source'}${ref.sourceId ? ` (${ref.sourceId})` : ''}`.slice(0, 300),
          reason: `The source of this table changed${ref.commit ? ` (commit ${String(ref.commit).slice(0, 12)})` : ''}: ${changes.length} value(s) differ from the live table.` }, changes);
        proposed.push({ table: it.id, proposal: pid, changes: changes.length });
      });
    }
    // Noms changés : les fichiers de la version en cours sont refaits (mêmes valeurs, noms à jour).
    const namesHash = loadNames(dir);
    if (namesHash && namesHash !== metaGet('names_hash')) {
      for (const t of db.prepare('SELECT id, version FROM hub_tables').all()) for (const ext of ['', '.gz']) try { fs.unlinkSync(path.join(OUT_DIR, fileName(t.id, t.version) + ext)); } catch { /* pas encore écrit */ }
      for (const ext of ['', '.gz']) try { fs.unlinkSync(path.join(OUT_DIR, packName() + ext)); } catch { /* pas encore écrit */ }
      metaSet('names_hash', namesHash);
    }
    for (const t of db.prepare('SELECT id FROM hub_tables').all()) writeTable(t.id);
    // Paquet complet : plus tard (gros fichier), ou à la première demande.
    if (!fs.existsSync(path.join(OUT_DIR, packName()))) { clearTimeout(packTimer); packTimer = setTimeout(() => { try { writePack(); } catch (e) { console.error('datahub pack', e); } }, 5000); packTimer.unref(); }
    return { imported, proposed };
  }

  // ---------- Propositions ----------
  function createProposal({ userId, tbl, kind, source, reason, base, method = null, link = null }, changes) {
    const now = Date.now();
    const pid = db.prepare('INSERT INTO hub_proposals (user_id, tbl, kind, source, reason, base_version, status, created_at, method, link) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(userId, tbl, kind, source, reason, base, 'pending', now, method, link).lastInsertRowid;
    const ins = db.prepare("INSERT INTO hub_changes (proposal_id, tbl, row_id, path, old, new, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')");
    for (const c of changes) ins.run(pid, tbl, c.row, JSON.stringify(c.path), JSON.stringify(c.old), JSON.stringify(c.new));
    audit(userId, 'propose', tbl, { proposal: Number(pid), changes: changes.length });
    return Number(pid);
  }
  const cleanText = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

  // Lignes envoyées : { rows: [{ id, data }] } (fichier téléchargé, modifié), { row, path, value } (une valeur) ou
  // { row, values: [{ path, value }] } (plusieurs valeurs d'une même fiche, ex. une colonne de niveaux).
  function proposalChanges(t, body) {
    const problems = [];
    let rows;
    const doc = isObj(body.file) ? body.file : body;
    if (doc.table !== undefined && doc.table !== t.id) throw new HttpError(400, `this file is for table "${String(doc.table).slice(0, 40)}", not "${t.id}"`);
    const toPath = (v) => (Array.isArray(v) ? v : String(v || '').split('.').filter(Boolean).map((k) => (/^\d+$/.test(k) ? +k : k)));
    if (body.row !== undefined && Array.isArray(body.values)) {
      if (!body.values.length || body.values.length > 500) throw new HttpError(400, 'values: 1 to 500 { "path", "value" }');
      const singles = body.values.map((v) => ({ path: toPath(v && v.path), value: v ? v.value : undefined }));
      if (singles.some((x) => !x.path.length || x.value === undefined)) throw new HttpError(400, 'values: each item needs "path" and "value"');
      rows = [{ id: body.row, data: null, singles }];
    } else if (body.row !== undefined) {
      const p = toPath(body.path);
      if (!p.length) throw new HttpError(400, 'path: which value of the row to change (e.g. levels.3.effectiveness)');
      rows = [{ id: body.row, data: null, singles: [{ path: p, value: body.value }] }];
    } else if (Array.isArray(doc.rows)) rows = doc.rows;
    else throw new HttpError(400, 'send the edited table file ({ "table", "rows": [{ "id", "data" }] }) or one value ({ "row", "path", "value" })');
    if (rows.length > 200000) throw new HttpError(413, 'too many rows');
    const get = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?');
    // Champs qui font l'identifiant de la ligne (id, ou « key » de datahub-sources.json) : jamais modifiables.
    const spec = (MANIFEST.tables || []).find((x) => x.id === t.id) || {};
    const keys = spec.key || ['id'];
    const seen = new Set();
    const changes = [];
    for (const [i, r] of rows.entries()) {
      if (problems.length >= 20) break;
      const id = r && r.id != null ? String(r.id) : '';
      if (!id || !ROW_RE.test(id)) { problems.push(`row ${i + 1}: missing or invalid "id"`); continue; }
      if (seen.has(id)) { problems.push(`row "${id}": sent twice`); continue; }
      seen.add(id);
      const live = get.get(t.id, id);
      if (!live) { problems.push(`unknown id "${id.slice(0, 60)}" (new rows are not accepted: only existing values can be corrected)`); continue; }
      const cur = JSON.parse(live.data);
      if (r.singles) {
        const done = new Set();
        for (const one of r.singles) {
          const p = one.path;
          const parent = getAt(cur, p.slice(0, -1));
          const last = p[p.length - 1];
          if (parent == null || typeof parent !== 'object' || !Object.prototype.hasOwnProperty.call(parent, last)) { problems.push(`row "${id}": unknown value "${pathText(p)}"`); continue; }
          if (keys.includes(p[0])) { problems.push(`row "${id}": "${p[0]}" is the row's id and cannot be changed`); continue; }
          if (done.has(JSON.stringify(p))) { problems.push(`row "${id}": "${pathText(p)}" sent twice`); continue; }
          done.add(JSON.stringify(p));
          if (!same(parent[last], one.value)) changes.push({ row: id, path: p, old: parent[last], new: one.value });
        }
        continue;
      }
      if (!isObj(r.data)) { problems.push(`row "${id}": "data" must be an object`); continue; }
      const rowProblems = [];
      const d = diffValues(cur, r.data, [], [], true, rowProblems);
      for (const p of rowProblems) problems.push(`row "${id}": ${p}`);
      for (const c of d) {
        if (keys.includes(c.path[0])) { problems.push(`row "${id}": "${c.path[0]}" is the row's id and cannot be changed`); continue; }
        changes.push({ row: id, ...c });
      }
    }
    if (problems.length) throw new HttpError(400, `${problems.length >= 20 ? '20+' : problems.length} problem(s): ${problems.join('; ')}`);
    if (!changes.length) throw new HttpError(400, 'nothing changed: every value sent is the same as the live table');
    if (changes.length > MAX_CHANGES) throw new HttpError(413, `too many changed values (${changes.length}, max ${MAX_CHANGES}): split the proposal`);
    return changes;
  }

  route('POST', /^\/api\/datahub\/proposals$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('datahub-propose:' + u.id, 20, 3600000);
    const body = await readJson(req, MAX_UPLOAD);
    const t = needTable(body.table || (isObj(body.file) && body.file.table));
    // Formulaire simple : « method » dit d'où vient la valeur (le type en découle), lien et commentaire facultatifs.
    const method = body.method == null || body.method === '' ? null : String(body.method);
    if (method && !METHODS[method]) throw new HttpError(400, `method: one of ${Object.keys(METHODS).join(', ')}`);
    const link = cleanText(body.link, 500);
    if (link && !/^https?:\/\/[^\s<>"]+$/i.test(link)) throw new HttpError(400, 'link: an http(s) address (a page, a screenshot, a video)');
    const kind = String(body.kind || (method ? METHODS[method] : ''));
    if (!KINDS.includes(kind)) throw new HttpError(400, `kind: one of ${KINDS.join(', ')} (how the new values were obtained)`);
    let source = cleanText(body.source, 300);
    if (method === 'other-tool' && source.length < 2) throw new HttpError(400, 'source: which tool gives this value');
    if (method && !source) source = link || METHOD_TEXT[method];
    if (source.length < 3) throw new HttpError(400, 'source required: where the new values come from (a link, a screenshot, a game file, a test you ran…)');
    const reason = cleanText(body.reason, 1000);
    if (!method && reason.length < 3) throw new HttpError(400, 'reason required: why the live values are wrong');
    const changes = proposalChanges(t, body);
    const id = tx(() => createProposal({ userId: u.id, tbl: t.id, kind, source, reason, base: t.version, method, link: link || null }, changes));
    return { id, table: t.id, changes: changes.length, status: 'pending' };
  });

  const userName = (id) => (id === SYSTEM ? 'Source update' : (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || 'unknown');
  function changeOut(c) {
    return { id: c.id, row: c.row_id, rowLabel: labelOf(c.tbl, c.row_id, 'en'), path: JSON.parse(c.path), pathText: pathText(JSON.parse(c.path)), old: JSON.parse(c.old), new: JSON.parse(c.new),
      status: c.status, comment: c.comment || null, reviewer: c.reviewer_id ? userName(c.reviewer_id) : null, decidedAt: c.decided_at || null, version: c.version || null };
  }
  function proposalOut(p, withChanges = 500, lang = 'en') {
    const counts = Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM hub_changes WHERE proposal_id = ? GROUP BY status').all(p.id).map((r) => [r.status, r.n]));
    const live = new Map();
    const getLive = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?');
    let withSources = 200;
    const changes = db.prepare('SELECT * FROM hub_changes WHERE proposal_id = ? ORDER BY id LIMIT ?').all(p.id, withChanges).map((c) => {
      const o = changeOut(c);
      // Valeur actuelle (la table a pu changer depuis la proposition) : conflit si elle n'est plus l'ancienne valeur.
      if (c.status === 'pending') {
        if (!live.has(c.row_id)) { const r = getLive.get(c.tbl, c.row_id); live.set(c.row_id, r ? JSON.parse(r.data) : undefined); }
        const cur = o.path.length ? getAt(live.get(c.row_id), o.path) : live.get(c.row_id);
        o.current = cur === undefined ? null : cur;
        o.conflict = !same(cur === undefined ? null : cur, o.old);
        // Toutes les sources de cette valeur et l'écart, pour décider vite (les 200 premières valeurs).
        if (withSources-- > 0 && o.path.length) {
          const row = db.prepare('SELECT id, data, src FROM hub_rows WHERE tbl = ? AND id = ?').get(c.tbl, c.row_id);
          const t = row && tableRow(c.tbl);
          const v = t && (cur === undefined || cur === null || typeof cur !== 'object') ? valueSources(t, row, { paths: [o.path], lang })[0] : null;
          if (v) o.sources = { agreement: v.agreement, observations: v.observations.map((x) => ({ from: x.from, source: x.source.text || x.source.label, method: x.method || null, by: x.by || null, value: x.value, status: x.status, diffPct: x.diffPct, cited: !!x.cited, change: x.change || null, url: x.source.url || null })) };
        }
      }
      return o;
    });
    return { id: p.id, table: p.tbl, by: userName(p.user_id), mine: undefined, kind: p.kind, source: p.source, sourceIsMethod: !!(p.method && p.source === METHOD_TEXT[p.method]), method: p.method || null, link: p.link || null, reason: p.reason, baseVersion: p.base_version,
      status: p.status, createdAt: p.created_at, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), changes };
  }

  route('GET', /^\/api\/datahub\/proposals$/, (req, url) => {
    const u = Accounts.auth(req);
    const q = url.searchParams;
    let rows;
    if (q.get('mine') === '1') rows = db.prepare('SELECT * FROM hub_proposals WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(u.id);
    else {
      if (!isValidator(u.id)) throw new HttpError(403, 'validators only');
      const status = ['pending', 'done', 'withdrawn'].includes(q.get('status')) ? q.get('status') : 'pending';
      rows = db.prepare(`SELECT * FROM hub_proposals WHERE status = ? ORDER BY created_at ${status === 'pending' ? 'ASC' : 'DESC'} LIMIT 200`).all(status).filter((p) => canValidate(u.id, p.tbl)).slice(0, 50);
    }
    return { proposals: rows.map((p) => ({ ...proposalOut(p, 200, langOf(q)), mine: p.user_id === u.id })) };
  });
  route('GET', /^\/api\/datahub\/proposals\/(\d+)$/, (req, url, m) => {
    const u = Accounts.auth(req);
    const p = db.prepare('SELECT * FROM hub_proposals WHERE id = ?').get(+m[1]);
    if (!p || (p.user_id !== u.id && !isValidator(u.id))) throw new HttpError(404, 'unknown proposal');
    return { ...proposalOut(p, MAX_CHANGES, langOf(url.searchParams)), mine: p.user_id === u.id };
  });
  route('POST', /^\/api\/datahub\/proposals\/(\d+)\/withdraw$/, (req, url, m) => {
    const u = Accounts.auth(req);
    const p = db.prepare('SELECT * FROM hub_proposals WHERE id = ?').get(+m[1]);
    if (!p || p.user_id !== u.id) throw new HttpError(404, 'unknown proposal');
    tx(() => {
      db.prepare("UPDATE hub_changes SET status = 'withdrawn', decided_at = ? WHERE proposal_id = ? AND status = 'pending'").run(Date.now(), p.id);
      closeIfDone(p.id);
      audit(u.id, 'withdraw', p.tbl, { proposal: p.id });
    });
    return { ok: true };
  });
  function closeIfDone(pid) {
    const left = db.prepare("SELECT COUNT(*) n FROM hub_changes WHERE proposal_id = ? AND status = 'pending'").get(pid).n;
    if (left) return;
    const any = db.prepare("SELECT COUNT(*) n FROM hub_changes WHERE proposal_id = ? AND status IN ('accepted', 'rejected', 'reverted')").get(pid).n;
    db.prepare('UPDATE hub_proposals SET status = ? WHERE id = ?').run(any ? 'done' : 'withdrawn', pid);
  }

  // Applique des changements (ancienne valeur vérifiée) en une nouvelle version par table. changes : lignes de hub_changes
  // (ou de quoi les créer pour une annulation). Renvoie { table: version }.
  function apply(list, { userId, action, note, metaFor }) {
    const byTable = new Map();
    for (const c of list) { if (!byTable.has(c.tbl)) byTable.set(c.tbl, []); byTable.get(c.tbl).push(c); }
    const now = Date.now();
    const versions = {};
    for (const [tbl, cs] of byTable) {
      const t = tableRow(tbl);
      const version = t.version + 1;
      const rows = new Map();
      const rowOf = (id) => {
        if (!rows.has(id)) { const r = db.prepare('SELECT data, meta, src FROM hub_rows WHERE tbl = ? AND id = ?').get(tbl, id); rows.set(id, r ? { data: JSON.parse(r.data), meta: r.meta ? JSON.parse(r.meta) : {}, src: r.src ? JSON.parse(r.src) : undefined, isNew: false } : { data: undefined, meta: {}, src: undefined, isNew: true }); }
        return rows.get(id);
      };
      for (const c of cs) {
        const r = rowOf(c.row_id);
        const p = JSON.parse(c.path);
        const oldMeta = {};
        for (const k of Object.keys(r.meta)) if (startsWith(JSON.parse(k), p)) { oldMeta[k] = r.meta[k]; delete r.meta[k]; }
        // Valeurs de la source de la table : suivent les mises à jour de la source (et leur annulation) ; un changement
        // d'un joueur les garde telles qu'elles étaient, pour les montrer à côté de la valeur retenue.
        if (c.proposer === SYSTEM) r.src = p.length && r.src !== undefined ? setAt(r.src, p, JSON.parse(c.new)) : undefined;
        else if (r.src === undefined) r.src = r.data;
        r.data = p.length ? setAt(r.data, p, JSON.parse(c.new)) : JSON.parse(c.new);
        r.remove = r.data === null; // annulation d'une ligne ajoutée par une mise à jour de la source
        const m = metaFor(c, version);
        if (m.restore) Object.assign(r.meta, m.restore);
        else r.meta[c.path] = m.value;
        c._oldMeta = oldMeta;
        c._version = version;
      }
      for (const [id, r] of rows) {
        const meta = Object.keys(r.meta).length ? JSON.stringify(r.meta) : null;
        if (r.remove) { if (!r.isNew) db.prepare('DELETE FROM hub_rows WHERE tbl = ? AND id = ?').run(tbl, id); continue; }
        const src = r.src === undefined || r.src === null || same(r.src, r.data) ? null : JSON.stringify(r.src);
        if (r.isNew) db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at, src) VALUES (?, ?, ?, ?, ?, ?, ?)').run(tbl, id, JSON.stringify(r.data), meta, version, now, src);
        else db.prepare('UPDATE hub_rows SET data = ?, meta = ?, version = ?, updated_at = ?, src = ? WHERE tbl = ? AND id = ?').run(JSON.stringify(r.data), meta, version, now, src, tbl, id);
      }
      const count = db.prepare('SELECT COUNT(*) n FROM hub_rows WHERE tbl = ?').get(tbl).n;
      db.prepare('UPDATE hub_tables SET version = ?, row_count = ?, updated_at = ? WHERE id = ?').run(version, count, now, tbl);
      db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(tbl, version, patch(), action, userId, note, now);
      versions[tbl] = version;
    }
    return versions;
  }
  const keyOfPath = (p) => JSON.stringify(p);

  function decide(u, ids, decision, comment, max = MAX_CHANGES, { allowOwn = false } = {}) {
    if (!['accept', 'reject'].includes(decision)) throw new HttpError(400, 'decision: accept or reject');
    comment = cleanText(comment, 500);
    if (decision === 'reject' && comment.length < 3) throw new HttpError(400, 'a comment is required to reject (tell the proposer why)');
    if (!Array.isArray(ids) || !ids.length || ids.length > max) throw new HttpError(400, 'changeIds (or proposalId): the values to decide');
    const list = [];
    for (const id of ids) {
      const c = db.prepare('SELECT c.*, p.user_id proposer, p.kind pkind, p.source psource, p.reason preason FROM hub_changes c JOIN hub_proposals p ON p.id = c.proposal_id WHERE c.id = ?').get(+id);
      if (!c) throw new HttpError(404, `unknown change #${+id}`);
      if (c.status !== 'pending') throw new HttpError(409, `change #${c.id} is already ${c.status}`);
      if (!canValidate(u.id, c.tbl)) throw new HttpError(403, `change #${c.id}: table "${c.tbl}" is outside the themes you validate`);
      if (decision === 'accept' && c.proposer === u.id && !allowOwn) throw new HttpError(403, `change #${c.id}: you cannot accept your own proposal (another validator must)`);
      list.push(c);
    }
    const now = Date.now();
    return tx(() => {
      let versions = {};
      if (decision === 'accept') {
        const conflicts = [];
        const cache = new Map();
        for (const c of list) {
          const k = c.tbl + '\u0000' + c.row_id;
          if (!cache.has(k)) { const r = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?').get(c.tbl, c.row_id); cache.set(k, r ? JSON.parse(r.data) : undefined); }
          const p = JSON.parse(c.path);
          const cur = p.length ? getAt(cache.get(k), p) : cache.get(k);
          if (!same(cur === undefined ? null : cur, JSON.parse(c.old))) conflicts.push(`#${c.id} (${c.row_id} ${pathText(p)})`);
        }
        if (conflicts.length) throw new HttpError(409, `the live value changed since the proposal for ${conflicts.slice(0, 10).join(', ')}: reject it and ask for a new proposal`);
        versions = apply(list, { userId: u.id, action: 'accept', note: `Proposal(s) ${[...new Set(list.map((c) => c.proposal_id))].map((x) => '#' + x).join(', ')}`,
          metaFor: (c, version) => ({ value: { kind: c.pkind, source: c.psource, version, change: c.id } }) });
      }
      for (const c of list) {
        db.prepare('UPDATE hub_changes SET status = ?, reviewer_id = ?, comment = ?, decided_at = ?, version = ?, old_meta = ? WHERE id = ?')
          .run(decision === 'accept' ? 'accepted' : 'rejected', u.id, comment || null, now, c._version || null, c._oldMeta && Object.keys(c._oldMeta).length ? JSON.stringify(c._oldMeta) : null, c.id);
      }
      for (const pid of new Set(list.map((c) => c.proposal_id))) closeIfDone(pid);
      audit(u.id, decision, list[0].tbl, { changes: list.map((c) => c.id), versions, comment: comment || null });
      return { decided: list.length, versions };
    });
  }
  route('POST', /^\/api\/datahub\/decide$/, async (req) => {
    const u = needValidator(req);
    rateLimit('datahub-decide:' + u.id, 300, 3600000);
    const b = await readJson(req, 256 * 1024);
    // { proposalId } : toutes les valeurs encore en attente d'une proposition (grosse mise à jour d'une source).
    let ids = b.changeIds;
    if (b.proposalId != null) {
      ids = db.prepare("SELECT id FROM hub_changes WHERE proposal_id = ? AND status = 'pending'").all(+b.proposalId).map((r) => r.id);
      if (!ids.length) throw new HttpError(404, 'no pending value in this proposal');
    }
    const out = decide(u, ids, b.decision, b.comment, b.proposalId != null ? 500000 : MAX_CHANGES);
    if (Object.keys(out.versions).length) changed(Object.keys(out.versions));
    return out;
  });

  // Annulation (admin) : remet l'ancienne valeur de changements acceptés, en une nouvelle version. Une valeur modifiée
  // depuis par un autre changement n'est pas touchée (conflit).
  function revert(u, ids, reason) {
    reason = cleanText(reason, 500);
    if (reason.length < 3) throw new HttpError(400, 'reason required');
    const list = ids.map((id) => {
      const c = db.prepare('SELECT * FROM hub_changes WHERE id = ?').get(+id);
      if (!c) throw new HttpError(404, `unknown change #${+id}`);
      if (c.status !== 'accepted') throw new HttpError(409, `change #${c.id} is ${c.status}, only accepted changes can be reverted`);
      return c;
    }).sort((a, b) => b.id - a.id);
    return tx(() => {
      const conflicts = [];
      for (const c of list) {
        const r = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?').get(c.tbl, c.row_id);
        const p = JSON.parse(c.path);
        const cur = r ? (p.length ? getAt(JSON.parse(r.data), p) : JSON.parse(r.data)) : undefined;
        if (!same(cur, JSON.parse(c.new))) conflicts.push(`#${c.id}`);
      }
      if (conflicts.length) throw new HttpError(409, `changed again since: ${conflicts.join(', ')} (revert the later change first)`);
      const now = Date.now();
      const rev = list.map((c) => {
        const id = db.prepare("INSERT INTO hub_changes (proposal_id, tbl, row_id, path, old, new, status, reviewer_id, comment, decided_at, revert_of) VALUES (NULL, ?, ?, ?, ?, ?, 'accepted', ?, ?, ?, ?)")
          .run(c.tbl, c.row_id, c.path, c.new, c.old, u.id, `Revert of #${c.id}: ${reason}`, now, c.id).lastInsertRowid;
        const proposer = c.proposal_id ? (db.prepare('SELECT user_id FROM hub_proposals WHERE id = ?').get(c.proposal_id) || {}).user_id : null;
        return { ...c, id: Number(id), old: c.new, new: c.old, origin: c, proposer };
      });
      const versions = apply(rev, { userId: u.id, action: 'revert', note: `Revert ${list.map((c) => '#' + c.id).join(', ')}: ${reason}`,
        metaFor: (c) => ({ restore: c.origin.old_meta ? JSON.parse(c.origin.old_meta) : {} }) });
      for (const c of rev) {
        db.prepare('UPDATE hub_changes SET version = ? WHERE id = ?').run(c._version, c.id);
        db.prepare("UPDATE hub_changes SET status = 'reverted' WHERE id = ?").run(c.origin.id);
      }
      audit(u.id, 'revert', list[0].tbl, { changes: list.map((c) => c.id), versions, reason });
      return { reverted: list.length, versions };
    });
  }
  route('POST', /^\/api\/datahub\/revert$/, async (req) => {
    const u = needAdmin(req);
    const b = await readJson(req, 64 * 1024);
    let ids = Array.isArray(b.changeIds) ? b.changeIds : [];
    if (b.table && b.version) ids = db.prepare("SELECT id FROM hub_changes WHERE tbl = ? AND version = ? AND status = 'accepted'").all(String(b.table), +b.version).map((r) => r.id);
    if (!ids.length || ids.length > MAX_CHANGES) throw new HttpError(400, 'changeIds (or table + version): the accepted changes to revert');
    const out = revert(u, ids, b.reason);
    changed(Object.keys(out.versions));
    return out;
  });

  route('GET', /^\/api\/datahub\/me$/, (req) => {
    const u = Accounts.authOptional(req);
    if (!u) return { user: null, validator: false, admin: false };
    const pending = isValidator(u.id) ? db.prepare("SELECT tbl FROM hub_proposals WHERE status = 'pending'").all().filter((p) => canValidate(u.id, p.tbl)).length : null;
    const requests = isAdmin(u.id) ? db.prepare("SELECT COUNT(*) n FROM hub_val_requests WHERE status = 'pending'").get().n : null;
    return { user: { id: u.id, name: u.name }, validator: isValidator(u.id), admin: isAdmin(u.id), themes: isAdmin(u.id) ? null : validatorFile().scopes[u.id] || null, pending, requests };
  });
  route('GET', /^\/api\/datahub\/validators$/, (req) => {
    needAdmin(req);
    const v = validatorFile();
    return { validators: [...v.ids].map((id) => ({ id, name: (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || null, themes: v.scopes[id] || null, tool: v.tools[id] || null })) };
  });
  // { add: "id ou nom" } ou { remove: "id" } : un admin choisit les validateurs.
  route('PUT', /^\/api\/datahub\/validators$/, async (req) => {
    const u = needAdmin(req);
    const b = await readJson(req, 16 * 1024);
    const ids = new Set(validatorIds());
    if (b.add) {
      const v = String(b.add).trim();
      const byId = db.prepare('SELECT id, name FROM users WHERE id = ?').get(v);
      const byName = byId ? [] : db.prepare('SELECT id, name FROM users WHERE name = ? COLLATE NOCASE').all(v);
      const who = byId || (byName.length === 1 ? byName[0] : null);
      if (!who) throw new HttpError(byName.length > 1 ? 409 : 404, byName.length > 1 ? 'several accounts have this name: give the account id' : 'unknown account (id or exact name)');
      ids.add(who.id);
      audit(u.id, 'validator-add', null, { id: who.id, name: who.name });
    }
    if (b.remove) { ids.delete(String(b.remove)); audit(u.id, 'validator-remove', null, { id: String(b.remove) }); }
    const v = validatorFile();
    saveValidators(ids, v.scopes, v.tools);
    return { validators: [...ids] };
  });
  route('PUT', /^\/api\/datahub\/patch$/, async (req) => {
    const u = needAdmin(req);
    const b = await readJson(req, 4096);
    const p = cleanText(b.patch, 24);
    if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,23}$/.test(p)) throw new HttpError(400, 'patch: e.g. SS15');
    metaSet('patch', p);
    audit(u.id, 'patch', null, { patch: p });
    changed(db.prepare('SELECT id FROM hub_tables').all().map((t) => t.id));
    return { patch: p };
  });
  route('GET', /^\/api\/datahub\/audit$/, (req, url) => {
    needAdmin(req);
    const before = +url.searchParams.get('before') || Number.MAX_SAFE_INTEGER;
    return { audit: db.prepare('SELECT * FROM hub_audit WHERE id < ? ORDER BY id DESC LIMIT 100').all(before)
      .map((a) => ({ id: a.id, at: a.at, by: a.user_id ? userName(a.user_id) : null, action: a.action, table: a.tbl, detail: a.detail ? JSON.parse(a.detail) : null })) };
  });
  // Changements acceptés récents, pour l'annulation (admin) et le journal public.
  function recentChanges(tbl, limit, before) {
    const args = [];
    let where = "c.status IN ('accepted', 'reverted')";
    if (tbl) { where += ' AND c.tbl = ?'; args.push(tbl); }
    if (before) { where += ' AND c.id < ?'; args.push(before); }
    return db.prepare(`SELECT c.*, p.kind pkind, p.source psource, p.reason preason, p.user_id proposer FROM hub_changes c LEFT JOIN hub_proposals p ON p.id = c.proposal_id
      WHERE ${where} ORDER BY c.id DESC LIMIT ?`).all(...args, limit).map((c) => ({
      ...changeOut(c), table: c.tbl, kind: c.pkind || null, source: c.psource || null, reason: c.preason || c.comment || null,
      by: c.proposer ? userName(c.proposer) : null, revertOf: c.revert_of || null,
    }));
  }

  // ---------- Plusieurs sources par valeur ----------
  // Pour une valeur (table + ligne + chemin), tout ce qu'on sait : la valeur de la source de la table (src, ou data si
  // personne ne l'a changée), les propositions des joueurs (en attente, acceptées, refusées, annulées), les mises à jour
  // de la source pas encore validées, et les observations ajoutées par un validateur (mesures de la bêta, autre outil,
  // ou source seulement citée quand sa licence interdit d'en recopier les valeurs). La valeur retenue reste data.
  const methodText = (m) => METHOD_TEXT[m] || 'community';
  const OBS_SOURCES = Object.fromEntries(Object.entries(MANIFEST.observationSources || {}).filter(([k]) => k !== '_doc'));
  const leavesOf = (v, p = [], out = []) => {
    if (v && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length)) {
      if (Array.isArray(v)) v.forEach((x, i) => leavesOf(x, [...p, i], out));
      else for (const [k, x] of Object.entries(v)) leavesOf(x, [...p, k], out);
    } else out.push(p);
    return out;
  };
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  // Écart entre les valeurs : (max - min) / |valeur retenue|, en %. null si une valeur n'est pas un nombre.
  function agreementOf(retained, values) {
    const all = [retained, ...values];
    const differ = all.some((v) => !same(v, retained));
    if (!differ) return { status: values.length <= 1 ? 'single' : 'agree', spreadPct: 0, count: values.length };
    if (!all.every(num)) return { status: 'differ', spreadPct: null, count: values.length };
    const spread = Math.max(...all) - Math.min(...all);
    return { status: 'differ', spreadPct: retained ? Math.round((spread / Math.abs(retained)) * 1000) / 10 : 100, count: values.length };
  }
  const diffPct = (v, retained) => (num(v) && num(retained) && retained ? Math.round(((v - retained) / Math.abs(retained)) * 1000) / 10 : null);
  const obsSourceOut = (id, lang) => { const s = OBS_SOURCES[id] || {}; return { id, label: s.label || id, text: tr(s, lang) || s.label || id, url: s.url || null, license: s.license || null, copy: s.copy !== false }; };
  // { all: toutes les valeurs de la ligne ; paths: seulement celles-ci ; sinon celles qui ont plus d'une source }
  function valueSources(t, r, { lang = 'en', all = false, paths = null } = {}) {
    const data = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    const src = r.src == null ? data : (typeof r.src === 'string' ? JSON.parse(r.src) : r.src);
    const changes = db.prepare(`SELECT c.*, p.user_id proposer, p.kind pkind, p.source psource, p.method pmethod, p.link plink, p.reason preason, p.created_at pat
      FROM hub_changes c JOIN hub_proposals p ON p.id = c.proposal_id WHERE c.tbl = ? AND c.row_id = ? AND c.status IN ('pending', 'accepted', 'rejected', 'reverted')
      ORDER BY c.id DESC LIMIT 3000`).all(t.id, r.id).map((c) => ({ ...c, p: JSON.parse(c.path), v: JSON.parse(c.new) }));
    const obs = db.prepare("SELECT * FROM hub_obs WHERE tbl = ? AND row_id = ? AND status = 'active' ORDER BY id").all(t.id, r.id).map((o) => ({ ...o, p: JSON.parse(o.path) }));
    const keys = ((MANIFEST.tables || []).find((x) => x.id === t.id) || {}).key || ['id'];
    let list;
    if (paths) list = paths;
    else if (all) list = leavesOf(data);
    else {
      const set = new Map();
      const add = (p) => set.set(JSON.stringify(p), p);
      for (const c of changes) { const sub = c.v && typeof c.v === 'object' ? leavesOf(c.v).map((q) => [...c.p, ...q]) : [c.p]; sub.forEach(add); }
      for (const o of obs) add(o.p);
      if (r.src != null) for (const d of diffValues(src, data)) leavesOf(d.new && typeof d.new === 'object' ? d.new : null).forEach((q) => add([...d.path, ...q]));
      list = [...set.values()];
    }
    const ref = sourceInfo(t);
    const tableSource = { id: ref.id, label: ref.label, text: tr(LABELS.sources[ref.id], lang) || ref.label, url: ref.url };
    const out = [];
    for (const p of list) {
      if (!p.length || keys.includes(p[0])) continue;
      const retained = getAt(data, p);
      if (retained === undefined || (retained !== null && typeof retained === 'object')) continue;
      const items = [];
      const sv = getAt(src, p);
      if (sv !== undefined) items.push({ from: 'table-source', source: tableSource, kind: t.kind, value: sv, status: 'source', diffPct: diffPct(sv, retained) });
      for (const c of changes) {
        if (!startsWith(p, c.p)) continue;
        const v = getAt(c.v, p.slice(c.p.length));
        if (v === undefined || (v !== null && typeof v === 'object')) continue;
        if (c.proposer === SYSTEM && c.status === 'accepted') continue; // déjà dans la valeur de la source
        if (String(c.psource).startsWith(RETAINED)) continue; // choix d'un validateur : dans l'historique, pas une source de plus
        items.push({ from: c.proposer === SYSTEM ? 'source-update' : 'proposal', change: c.id, proposal: c.proposal_id, by: c.proposer === SYSTEM ? null : userName(c.proposer),
          source: c.proposer === SYSTEM ? tableSource : { id: 'community', label: c.pmethod && c.psource === METHOD_TEXT[c.pmethod] ? null : c.psource, text: c.pmethod && c.psource === METHOD_TEXT[c.pmethod] ? null : c.psource, url: c.plink || (/^https?:\/\//.test(c.psource) ? c.psource : null) },
          kind: c.pkind, method: c.pmethod || null, value: v, status: c.status, comment: c.comment || null, reason: c.preason || null, at: c.pat, diffPct: diffPct(v, retained) });
      }
      for (const o of obs) {
        if (!same(o.p, p)) continue;
        const v = o.value == null ? null : JSON.parse(o.value);
        items.push({ from: 'observation', obs: o.id, source: { ...obsSourceOut(o.source, lang), url: o.url || obsSourceOut(o.source, lang).url }, kind: o.kind, value: v, cited: o.value == null,
          status: 'info', note: o.note || null, by: userName(o.user_id), at: o.at, diffPct: diffPct(v, retained) });
      }
      // Comparées : la source de la table, ce qui attend une décision et les autres sources (pas ce qui est déjà tranché).
      const cmp = items.filter((x) => (x.status === 'source' || x.status === 'pending' || (x.status === 'info' && !x.cited))).map((x) => x.value);
      const agreement = agreementOf(retained, cmp);
      if (!all && !paths && agreement.status === 'single' && items.every((x) => x.status === 'source')) continue;
      out.push({ path: p, pathText: pathText(p), retained, agreement, observations: items });
    }
    return out;
  }
  // Valeurs où les sources ne sont pas d'accord (ou une valeur proposée attend), les plus grands écarts d'abord.
  function disagreements(q) {
    const lang = langOf(q);
    const tbl = q.get('table');
    if (tbl) needTable(tbl);
    const limit = Math.min(500, Math.max(1, +q.get('limit') || 100));
    const where = tbl ? ' AND tbl = ?' : '';
    const args = tbl ? [tbl] : [];
    const cand = new Map();
    for (const r of db.prepare(`SELECT tbl, id FROM hub_rows WHERE src IS NOT NULL${where} LIMIT 3000`).all(...args)) cand.set(r.tbl + '\u0000' + r.id, r);
    for (const r of db.prepare(`SELECT DISTINCT tbl, row_id id FROM hub_changes WHERE status = 'pending'${where} LIMIT 3000`).all(...args)) cand.set(r.tbl + '\u0000' + r.id, r);
    for (const r of db.prepare(`SELECT DISTINCT tbl, row_id id FROM hub_obs WHERE status = 'active'${where} LIMIT 3000`).all(...args)) cand.set(r.tbl + '\u0000' + r.id, r);
    const tables = new Map();
    const out = [];
    for (const { tbl: tb, id } of cand.values()) {
      if (!tables.has(tb)) tables.set(tb, tableRow(tb));
      const t = tables.get(tb);
      const r = t && db.prepare('SELECT id, data, src FROM hub_rows WHERE tbl = ? AND id = ?').get(tb, id);
      if (!r) continue;
      for (const v of valueSources(t, r, { lang })) {
        if (v.agreement.status !== 'differ') continue;
        out.push({ table: tb, tableTitle: tr(LABELS.tables[tb], lang) || t.title, row: id, label: labelOf(tb, id, lang), path: v.path, pathText: v.pathText,
          retained: v.retained, spreadPct: v.agreement.spreadPct, sources: v.agreement.count, pending: v.observations.some((o) => o.status === 'pending'),
          values: v.observations.filter((o) => !o.cited && o.status !== 'rejected' && o.status !== 'reverted').map((o) => ({ value: o.value, source: o.source.label, status: o.status })),
          url: `/api/data/v1/tables/${tb}/rows/${encodeURIComponent(id)}?sources=all` });
      }
    }
    out.sort((a, b) => (b.spreadPct == null ? 1e9 : b.spreadPct) - (a.spreadPct == null ? 1e9 : a.spreadPct) || a.table.localeCompare(b.table));
    return { lang, total: out.length, disagreements: out.slice(0, limit) };
  }

  // Un validateur ajoute une autre source à côté d'une valeur (mesure de la bêta, autre outil, fichier du jeu), ou la
  // cite seulement (licence qui interdit de recopier : lien, pas de valeur).
  route('POST', /^\/api\/datahub\/observations$/, async (req) => {
    const u = needValidator(req);
    rateLimit('datahub-obs:' + u.id, 300, 3600000);
    const b = await readJson(req, 64 * 1024);
    const t = needTable(b.table);
    if (!canValidate(u.id, t.id)) throw new HttpError(403, 'this table is outside the themes you validate');
    const s = OBS_SOURCES[String(b.source || '')];
    if (!s) throw new HttpError(400, `source: one of ${Object.keys(OBS_SOURCES).join(', ')}`);
    const r = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?').get(t.id, String(b.row || ''));
    if (!r) throw new HttpError(404, 'unknown row');
    const p = Array.isArray(b.path) ? b.path : String(b.path || '').split('.').filter(Boolean).map((k) => (/^\d+$/.test(k) ? +k : k));
    const cur = p.length ? getAt(JSON.parse(r.data), p) : undefined;
    if (cur === undefined || (cur !== null && typeof cur === 'object')) throw new HttpError(400, 'path: one value of the row (e.g. levels.19.parts.0.0.values.1)');
    const url = cleanText(b.url, 500);
    if (url && !/^https?:\/\/[^\s<>"]+$/i.test(url)) throw new HttpError(400, 'url: an http(s) address');
    let value = null;
    if (s.copy === false) {
      if (b.value !== undefined && b.value !== null) throw new HttpError(400, `${s.label} is cited only: its values are not copied here (licence), give a link instead`);
      if (!url) throw new HttpError(400, 'url: where this source gives the value');
    } else {
      if (b.value === undefined || b.value === null || typeof b.value === 'object') throw new HttpError(400, 'value: the value this source gives');
      if (typeof b.value !== typeof cur && cur !== null) throw new HttpError(400, `value: a ${typeof cur}, like the current value`);
      value = JSON.stringify(b.value);
    }
    const kind = KINDS.includes(b.kind) ? b.kind : s.kind && KINDS.includes(s.kind) ? s.kind : null;
    const id = tx(() => {
      const x = db.prepare("INSERT INTO hub_obs (tbl, row_id, path, value, source, kind, url, note, user_id, at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')")
        .run(t.id, String(b.row), JSON.stringify(p), value, String(b.source), kind, url || null, cleanText(b.note, 500) || null, u.id, Date.now()).lastInsertRowid;
      audit(u.id, 'observation-add', t.id, { obs: Number(x), row: String(b.row), path: pathText(p), source: String(b.source) });
      return Number(x);
    });
    return { id };
  });
  route('POST', /^\/api\/datahub\/observations\/(\d+)\/remove$/, async (req, url, m) => {
    const u = needValidator(req);
    const b = await readJson(req, 16 * 1024);
    const o = db.prepare("SELECT * FROM hub_obs WHERE id = ? AND status = 'active'").get(+m[1]);
    if (!o) throw new HttpError(404, 'unknown observation');
    if (!canValidate(u.id, o.tbl)) throw new HttpError(403, 'this table is outside the themes you validate');
    const why = cleanText(b.reason, 500);
    if (why.length < 3) throw new HttpError(400, 'reason required');
    tx(() => { db.prepare("UPDATE hub_obs SET status = 'removed' WHERE id = ?").run(o.id); audit(u.id, 'observation-remove', o.tbl, { obs: o.id, reason: why }); });
    return { ok: true };
  });

  // Le validateur choisit la valeur retenue parmi les sources : une proposition en attente (= l'accepter), ou la valeur
  // d'une autre source (la source de la table, une proposition déjà tranchée, une observation). Commentaire obligatoire.
  route('POST', /^\/api\/datahub\/retain$/, async (req) => {
    const u = needValidator(req);
    rateLimit('datahub-decide:' + u.id, 300, 3600000);
    const b = await readJson(req, 64 * 1024);
    const comment = cleanText(b.comment, 500);
    if (comment.length < 3) throw new HttpError(400, 'comment required: why this source is the right one');
    if (b.change != null) {
      const c = db.prepare('SELECT * FROM hub_changes WHERE id = ?').get(+b.change);
      if (c && c.status === 'pending') {
        const out = decide(u, [c.id], 'accept', comment);
        if (Object.keys(out.versions).length) changed(Object.keys(out.versions));
        return out;
      }
    }
    const t = needTable(b.table);
    if (!canValidate(u.id, t.id)) throw new HttpError(403, 'this table is outside the themes you validate');
    const r = db.prepare('SELECT id, data, src FROM hub_rows WHERE tbl = ? AND id = ?').get(t.id, String(b.row || ''));
    if (!r) throw new HttpError(404, 'unknown row');
    const p = Array.isArray(b.path) ? b.path : String(b.path || '').split('.').filter(Boolean).map((k) => (/^\d+$/.test(k) ? +k : k));
    const v = valueSources(t, r, { paths: [p] })[0];
    if (!v) throw new HttpError(400, 'path: one value of the row');
    const pick = v.observations.find((o) => (b.change != null ? o.change === +b.change : b.obs != null ? o.obs === +b.obs : b.source === true && o.from === 'table-source'));
    if (!pick) throw new HttpError(404, 'choose one of the sources of this value (change, obs or source: true)');
    if (pick.cited) throw new HttpError(400, 'a cited source gives no value here');
    if (same(pick.value, v.retained)) throw new HttpError(409, 'this is already the retained value');
    const kind = pick.kind && KINDS.includes(pick.kind) ? pick.kind : t.kind;
    const pid = tx(() => createProposal({ userId: u.id, tbl: t.id, kind, base: t.version, source: `${RETAINED}${pick.source.label || methodText(pick.method)}${pick.by ? ` (${pick.by})` : ''}`.slice(0, 300), reason: comment },
      [{ row: r.id, path: p, old: v.retained, new: pick.value }]));
    const cid = db.prepare('SELECT id FROM hub_changes WHERE proposal_id = ?').get(pid).id;
    let out;
    try { out = decide(u, [cid], 'accept', comment, MAX_CHANGES, { allowOwn: true }); } catch (e) {
      tx(() => { db.prepare("UPDATE hub_changes SET status = 'withdrawn', decided_at = ? WHERE id = ?").run(Date.now(), cid); closeIfDone(pid); });
      throw e;
    }
    audit(u.id, 'retain', t.id, { row: r.id, path: pathText(p), from: pick.from, change: pick.change || null, obs: pick.obs || null });
    if (Object.keys(out.versions).length) changed(Object.keys(out.versions));
    return { ...out, proposal: pid };
  });

  // ---------- Devenir validateur ----------
  // Une demande en cours par compte (modifiable, annulable) ; un admin accepte (validateur, limité aux thèmes demandés)
  // ou refuse avec un commentaire. Le nom du compte, l'outil et les thèmes d'un validateur sont publics.
  function webhookUrl() {
    for (const [f, k] of [[path.join(DATA_DIR, 'auth.local.json'), 'discordBetaWebhook'], [path.join(__dirname, 'local', 'beta-webhook.json'), 'url']]) {
      try { const v = JSON.parse(fs.readFileSync(f, 'utf8'))[k]; if (typeof v === 'string' && /^https?:\/\//.test(v)) return v; } catch { /* absent */ }
    }
    return null;
  }
  const md = (s) => String(s || '').replace(/[`*_~|>\\[\]()]/g, (c) => '\\' + c).replace(/@/g, '@​');
  function notifyAdmins(content) {
    const url = webhookUrl();
    if (!url || process.env.DATAHUB_NO_NOTIFY) return;
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ username: 'TLI Companion data', content: content.slice(0, 1900), allowed_mentions: { parse: [] } }) })
      .catch((e) => console.error('webhook datahub :', e.message));
  }
  const THEMES = () => LABELS.groups.map((g) => g.id);
  function requestOut(x, full) {
    return { id: x.id, status: x.status, themes: JSON.parse(x.themes), tool: x.tool_name ? { name: x.tool_name, url: x.tool_url || null } : null, dev: !!x.dev,
      comment: x.comment || null, createdAt: x.created_at, updatedAt: x.updated_at, decidedAt: x.decided_at || null,
      ...(full ? { by: userName(x.user_id), userId: x.user_id, discord: x.discord || null, why: x.why, decidedBy: x.decided_by ? userName(x.decided_by) : null } : { discord: x.discord || null, why: x.why }) };
  }
  function requestFields(b) {
    const discord = cleanText(b.discord, 40);
    const toolName = cleanText(b.toolName, 80);
    const toolUrl = cleanText(b.toolUrl, 300);
    if (toolUrl && !/^https?:\/\/[^\s<>"]+$/i.test(toolUrl)) throw new HttpError(400, 'toolUrl: an http(s) address (GitHub, site)');
    const themes = Array.isArray(b.themes) ? [...new Set(b.themes.map(String))] : [];
    if (!themes.length) throw new HttpError(400, `themes: "all" or some of ${THEMES().join(', ')}`);
    if (!themes.every((x) => x === 'all' || THEMES().includes(x))) throw new HttpError(400, `themes: "all" or some of ${THEMES().join(', ')}`);
    const why = cleanText(b.why, 1500);
    if (why.length < 10) throw new HttpError(400, 'why: a few words on why and your experience (10 characters or more)');
    return { discord: discord || null, toolName: toolName || null, toolUrl: toolUrl || null, themes: themes.includes('all') ? ['all'] : themes, why, dev: b.dev ? 1 : 0 };
  }
  route('GET', /^\/api\/datahub\/validator-requests\/mine$/, (req) => {
    const u = Accounts.auth(req);
    const x = db.prepare('SELECT * FROM hub_val_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(u.id);
    return { request: x ? requestOut(x, false) : null, validator: isValidator(u.id), themes: validatorFile().scopes[u.id] || null };
  });
  route('POST', /^\/api\/datahub\/validator-requests$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('datahub-valreq:' + u.id, 10, 3600000);
    const b = await readJson(req, 16 * 1024);
    if (isValidator(u.id)) throw new HttpError(409, 'you are already a validator');
    if (db.prepare("SELECT 1 FROM hub_val_requests WHERE user_id = ? AND status = 'pending'").get(u.id)) throw new HttpError(409, 'you already have a request waiting: change or cancel it');
    const f = requestFields(b);
    const now = Date.now();
    const id = tx(() => {
      const x = Number(db.prepare("INSERT INTO hub_val_requests (user_id, discord, tool_name, tool_url, themes, why, dev, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)")
        .run(u.id, f.discord, f.toolName, f.toolUrl, JSON.stringify(f.themes), f.why, f.dev, now, now).lastInsertRowid);
      audit(u.id, 'validator-request', null, { request: x });
      return x;
    });
    const name = (db.prepare('SELECT name FROM users WHERE id = ?').get(u.id) || {}).name;
    notifyAdmins([`**Demande pour devenir validateur** (données du jeu) : ${md(name)}`, f.discord ? `Discord : ${md(f.discord)}` : null,
      f.toolName ? `Outil : ${md(f.toolName)}${f.toolUrl ? ` <${f.toolUrl.replace(/[<>]/g, '')}>` : ''}${f.dev ? ' (développe un outil TLI)' : ''}` : f.dev ? 'Développe un outil TLI' : null,
      `Thèmes : ${f.themes.join(', ')}`, `${SITE}/data/review`].filter(Boolean).join('\n'));
    return { id, status: 'pending' };
  });
  route('PUT', /^\/api\/datahub\/validator-requests\/mine$/, async (req) => {
    const u = Accounts.auth(req);
    const b = await readJson(req, 16 * 1024);
    const x = db.prepare("SELECT * FROM hub_val_requests WHERE user_id = ? AND status = 'pending'").get(u.id);
    if (!x) throw new HttpError(404, 'no request waiting');
    const f = requestFields(b);
    db.prepare('UPDATE hub_val_requests SET discord = ?, tool_name = ?, tool_url = ?, themes = ?, why = ?, dev = ?, updated_at = ? WHERE id = ?')
      .run(f.discord, f.toolName, f.toolUrl, JSON.stringify(f.themes), f.why, f.dev, Date.now(), x.id);
    return { id: x.id, status: 'pending' };
  });
  route('POST', /^\/api\/datahub\/validator-requests\/mine\/cancel$/, (req) => {
    const u = Accounts.auth(req);
    const x = db.prepare("SELECT * FROM hub_val_requests WHERE user_id = ? AND status = 'pending'").get(u.id);
    if (!x) throw new HttpError(404, 'no request waiting');
    tx(() => { db.prepare("UPDATE hub_val_requests SET status = 'cancelled', updated_at = ? WHERE id = ?").run(Date.now(), x.id); audit(u.id, 'validator-request-cancel', null, { request: x.id }); });
    return { ok: true };
  });
  route('GET', /^\/api\/datahub\/validator-requests$/, (req, url) => {
    needAdmin(req);
    const st = url.searchParams.get('status') === 'done' ? "status IN ('accepted', 'rejected', 'cancelled') ORDER BY updated_at DESC" : "status = 'pending' ORDER BY created_at";
    return { requests: db.prepare(`SELECT * FROM hub_val_requests WHERE ${st} LIMIT 100`).all().map((x) => requestOut(x, true)) };
  });
  route('POST', /^\/api\/datahub\/validator-requests\/(\d+)\/decide$/, async (req, url, m) => {
    const u = needAdmin(req);
    const b = await readJson(req, 16 * 1024);
    const x = db.prepare('SELECT * FROM hub_val_requests WHERE id = ?').get(+m[1]);
    if (!x) throw new HttpError(404, 'unknown request');
    if (x.status !== 'pending') throw new HttpError(409, `this request is already ${x.status}`);
    if (!['accept', 'reject'].includes(b.decision)) throw new HttpError(400, 'decision: accept or reject');
    const comment = cleanText(b.comment, 500);
    if (b.decision === 'reject' && comment.length < 3) throw new HttpError(400, 'a comment is required to refuse (tell them why)');
    // Thèmes : ceux demandés, ou ceux que l'admin choisit ; « all » = validateur général.
    let themes = Array.isArray(b.themes) ? b.themes.map(String) : JSON.parse(x.themes);
    if (!themes.every((y) => y === 'all' || THEMES().includes(y))) throw new HttpError(400, 'themes: "all" or theme ids');
    if (themes.includes('all')) themes = [];
    tx(() => {
      db.prepare('UPDATE hub_val_requests SET status = ?, comment = ?, decided_by = ?, decided_at = ?, updated_at = ? WHERE id = ?')
        .run(b.decision === 'accept' ? 'accepted' : 'rejected', comment || null, u.id, Date.now(), Date.now(), x.id);
      if (b.decision === 'accept') {
        const v = validatorFile();
        const ids = new Set(v.ids); ids.add(x.user_id);
        const scopes = { ...v.scopes }; if (themes.length) scopes[x.user_id] = themes; else delete scopes[x.user_id];
        const tools = { ...v.tools }; if (x.tool_name) tools[x.user_id] = { name: x.tool_name, url: x.tool_url || null };
        saveValidators(ids, scopes, tools);
      }
      audit(u.id, b.decision === 'accept' ? 'validator-request-accept' : 'validator-request-reject', null, { request: x.id, user: x.user_id, themes, comment: comment || null });
    });
    return { id: x.id, status: b.decision === 'accept' ? 'accepted' : 'rejected', themes };
  });
  // Validateurs publics : nom du compte, outil, thèmes (les admins du site valident aussi, sans être listés).
  function publicValidators(lang) {
    const v = validatorFile();
    return { validators: [...v.ids].map((id) => ({ name: (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || null,
      tool: v.tools[id] ? { name: v.tools[id].name, url: v.tools[id].url || null } : null,
      themes: (v.scopes[id] || []).map((g) => ({ id: g, title: tr(LABELS.groups.find((x) => x.id === g), lang) || g })) })).filter((x) => x.name),
    note: 'Site admins validate too.' };
  }

  // ---------- Lecture publique : /api/data/v1/… ----------
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
  function tableMeta(t, lang = 'en') {
    const latest = fileName(t.id, t.version);
    const L = LABELS.tables[t.id] || {};
    const g = LABELS.groups.find((x) => x.id === L.group) || { id: 'technical' };
    const src = sourceInfo(t);
    const k = LABELS.kinds[t.kind] || {};
    return { id: t.id, title: tr(L, lang) || t.title, description: tr(L.desc, lang), group: g.id, groupTitle: tr(g, lang) || g.id,
      rows: t.row_count, named: Object.keys(NAMES.tables[t.id] || {}).length, version: t.version, patch: patch(),
      kind: t.kind, kindLabel: tr(k, lang) || t.kind, kindHelp: tr(k.help, lang), source: { ...src, text: tr(LABELS.sources[src.id], lang) || src.label },
      updatedAt: new Date(t.updated_at).toISOString(),
      download: { latest: `/api/data/v1/download/${t.id}.json`, versioned: `/api/data/v1/download/${latest}` } };
  }
  function index(lang) {
    const pn = packName();
    const tables = db.prepare('SELECT * FROM hub_tables ORDER BY id').all().map((t) => tableMeta(t, lang));
    return {
      name: 'TLI Companion — Torchlight: Infinite game data', homepage: `${SITE}/data`, license: MANIFEST.license || 'CC0-1.0', patch: patch(), lang,
      about: 'Game data only (no prices, no player data). Every value has a stable id (table + row id + path), a kind (measured, estimate, game-file), a source and a history. Corrections are proposed on the site and accepted by validators; files are regenerated on each accepted change.',
      credits: credits(),
      endpoints: {
        search: '/api/data/v1/search?q={name}&lang={en|fr|ru|zh}',
        table: '/api/data/v1/tables/{table}?q={text}&lang=&offset=&limit=',
        row: '/api/data/v1/tables/{table}/rows/{id}?lang=&sources=all (sources: every source of each value, the retained one and the gap)',
        disagreements: '/api/data/v1/disagreements?table=&lang=&limit= (values where the sources do not agree, biggest gap first)',
        changes: '/api/data/v1/changes?table=&before=',
        validators: '/api/data/v1/validators',
        download: '/api/data/v1/download/{table}.json, /api/data/v1/download/pack.json',
        propose: 'POST /api/datahub/proposals (signed in on the site): { table, row, path, value } or { table, row, values: [{ path, value }] } or { table, rows: [{ id, data }] }, with method (in-game, screenshot, game-file, other-tool) or kind + source + reason',
      },
      observationSources: Object.fromEntries(Object.entries(OBS_SOURCES).map(([k, v]) => [k, { label: v.label, url: v.url || null, license: v.license || null, copy: v.copy !== false }])),
      names: { notice: NAMES.notice, languages: ['en', 'zh'] },
      kinds: Object.fromEntries(Object.entries(LABELS.kinds).map(([k, v]) => [k, { label: tr(v, lang), help: tr(v.help, lang) }])),
      fields: Object.fromEntries(Object.entries(LABELS.fields).map(([k, v]) => [k, { label: tr(v, lang), ...(v.unit ? { unit: v.unit } : {}) }])),
      // Une table sans libellé (ajoutée plus tard) va dans « Technique » plutôt que de disparaître de la page.
      groups: (() => {
        const order = [...Object.keys(LABELS.tables), ...tables.map((t) => t.id).filter((id) => !LABELS.tables[id])];
        const groupOf = (id) => (LABELS.tables[id] && LABELS.groups.some((g) => g.id === LABELS.tables[id].group) ? LABELS.tables[id].group : 'technical');
        const gs = LABELS.groups.some((g) => g.id === 'technical') ? LABELS.groups : [...LABELS.groups, { id: 'technical', en: 'Technical', fr: 'Technique' }];
        return gs.map((g) => ({ id: g.id, title: tr(g, lang), icon: g.icon, tables: order.filter((id) => groupOf(id) === g.id && tables.some((t) => t.id === id)) })).filter((g) => g.tables.length);
      })(),
      tables,
      pack: { latest: '/api/data/v1/download/pack.json', versioned: `/api/data/v1/download/${pn}`, revision: +metaGet('pack_rev', '0') },
      notPublished: { held: MANIFEST.held || [], excluded: MANIFEST.excluded || [] },
    };
  }
  // Ligne : id stable, name (nom en jeu dans la langue, ou null), names (toutes les langues connues), label (toujours lisible).
  function rowOut(t, r, lang = 'en') {
    const n = nameOf(t.id, r.id);
    const o = { id: r.id, label: labelOf(t.id, r.id, lang), name: n ? (lang === 'zh' && n.zh) || n.en : null };
    if (n) {
      o.names = { en: n.en, ...(n.zh ? { zh: n.zh } : {}) };
      if (n.sub) o.sub = n.sub;
      if (n.icon) o.icon = n.icon;
    }
    o.data = JSON.parse(r.data);
    o.version = r.version;
    if (r.meta) o.values = metaOut(JSON.parse(r.meta));
    return o;
  }
  // Lignes dont le nom contient le texte cherché (toutes langues), les plus proches d'abord.
  function nameMatches(s, tbl) {
    const low = s.toLowerCase();
    const out = [];
    for (const x of NAME_INDEX) {
      if (tbl && x.tbl !== tbl) continue;
      if (!x.low.includes(low)) continue;
      const en = x.n.en.toLowerCase();
      out.push({ ...x, score: en === low || x.n.zh === s ? 0 : en.startsWith(low) ? 1 : 2 });
    }
    return out.sort((a, b) => a.score - b.score || a.n.en.length - b.n.en.length);
  }
  function rows(t, q) {
    const lang = langOf(q);
    const limit = Math.min(100, Math.max(1, +q.get('limit') || 50));
    const offset = Math.max(0, +q.get('offset') || 0);
    const s = cleanText(q.get('q'), 80);
    const changed = q.get('changed') === '1' ? ' AND meta IS NOT NULL' : '';
    const get = db.prepare('SELECT id, data, meta, version FROM hub_rows WHERE tbl = ? AND id = ?');
    let list;
    let total;
    if (s) {
      // Par nom d'abord, puis par id ou valeur.
      const like = `%${s.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
      const ids = [];
      const seen = new Set();
      const allowed = changed ? new Set(db.prepare(`SELECT id FROM hub_rows WHERE tbl = ?${changed}`).all(t.id).map((r) => r.id)) : null;
      for (const x of nameMatches(s, t.id)) if (!seen.has(x.id) && (!allowed || allowed.has(x.id))) { seen.add(x.id); ids.push(x.id); }
      for (const r of db.prepare(`SELECT id FROM hub_rows WHERE tbl = ?${changed} AND (id LIKE ? ESCAPE '\\' OR data LIKE ? ESCAPE '\\') ORDER BY rowid`).all(t.id, like, like)) if (!seen.has(r.id)) { seen.add(r.id); ids.push(r.id); }
      total = ids.length;
      list = ids.slice(offset, offset + limit).map((id) => get.get(t.id, id)).filter(Boolean);
    } else {
      total = db.prepare(`SELECT COUNT(*) n FROM hub_rows WHERE tbl = ?${changed}`).get(t.id).n;
      // Lignes nommées d'abord (les plus utiles à un joueur), dans l'ordre de la table.
      list = db.prepare(`SELECT id, data, meta, version FROM hub_rows WHERE tbl = ?${changed} ORDER BY rowid`).all(t.id);
      const named = NAMES.tables[t.id] || {};
      list = [...list.filter((r) => named[r.id]), ...list.filter((r) => !named[r.id])].slice(offset, offset + limit);
    }
    return { table: tableMeta(t, lang), lang, total, offset, limit, rows: list.map((r) => rowOut(t, r, lang)) };
  }
  // Recherche par nom dans toutes les tables : /api/data/v1/search?q=chain lightning&lang=fr
  function search(q) {
    const lang = langOf(q);
    const s = cleanText(q.get('q'), 80);
    if (s.length < 2) throw new HttpError(400, 'q: at least 2 characters');
    const limit = Math.min(100, Math.max(1, +q.get('limit') || 40));
    const tables = new Map(db.prepare('SELECT * FROM hub_tables').all().map((t) => [t.id, t]));
    const order = LABELS.groups.map((g) => g.id);
    const groupOf = (tbl) => order.indexOf((LABELS.tables[tbl] || {}).group || 'technical');
    const hits = nameMatches(s).filter((x) => tables.has(x.tbl)).sort((a, b) => a.score - b.score || groupOf(a.tbl) - groupOf(b.tbl) || a.n.en.length - b.n.en.length);
    // Un id exact (pour les développeurs) aussi.
    for (const r of db.prepare('SELECT tbl, id FROM hub_rows WHERE id = ? LIMIT 20').all(s)) if (!hits.some((h) => h.tbl === r.tbl && h.id === r.id)) hits.push({ tbl: r.tbl, id: r.id, n: nameOf(r.tbl, r.id) });
    return {
      q: s, lang, total: hits.length,
      results: hits.slice(0, limit).map((x) => {
        const t = tables.get(x.tbl);
        const L = LABELS.tables[x.tbl] || {};
        const g = LABELS.groups.find((y) => y.id === L.group) || { id: 'technical' };
        return { table: x.tbl, tableTitle: tr(L, lang) || t.title, group: g.id, groupTitle: tr(g, lang) || g.id, id: x.id, label: labelOf(x.tbl, x.id, lang),
          name: x.n ? (lang === 'zh' && x.n.zh) || x.n.en : null, ...(x.n && x.n.sub ? { sub: x.n.sub } : {}), ...(x.n && x.n.icon ? { icon: x.n.icon } : {}),
          kind: t.kind, url: `/api/data/v1/tables/${x.tbl}/rows/${encodeURIComponent(x.id)}` };
      }),
    };
  }
  function rowDetail(t, id, lang = 'en', allSources = false) {
    const r = db.prepare('SELECT id, data, meta, version, src FROM hub_rows WHERE tbl = ? AND id = ?').get(t.id, id);
    if (!r) throw new HttpError(404, 'unknown row');
    const hist = db.prepare(`SELECT c.*, p.kind pkind, p.source psource, p.reason preason, p.user_id proposer FROM hub_changes c LEFT JOIN hub_proposals p ON p.id = c.proposal_id
      WHERE c.tbl = ? AND c.row_id = ? AND c.status IN ('accepted', 'reverted') ORDER BY c.version, c.id`).all(t.id, id).map((c) => ({
      ...changeOut(c), kind: c.pkind || null, source: c.psource || null, reason: c.preason || c.comment || null, by: c.proposer ? userName(c.proposer) : null, revertOf: c.revert_of || null,
    }));
    const pending = db.prepare("SELECT COUNT(*) n FROM hub_changes WHERE tbl = ? AND row_id = ? AND status = 'pending'").get(t.id, id).n;
    const imp = db.prepare("SELECT version, note, at FROM hub_versions WHERE tbl = ? AND action = 'import' ORDER BY version LIMIT 1").get(t.id);
    const meta = tableMeta(t, lang);
    return { table: meta, ...rowOut(t, r, lang), kind: t.kind, kindLabel: meta.kindLabel, kindHelp: meta.kindHelp, source: meta.source,
      imported: imp ? { version: imp.version, note: imp.note, at: imp.at } : null, history: hist, pendingChanges: pending, namesNotice: nameOf(t.id, id) ? NAMES.notice : null,
      // Ce que disent les sources : les valeurs qui en ont plus d'une (toutes avec ?sources=all). Les autres : seulement la
      // source de la table (« source »).
      sources: valueSources(t, r, { lang, all: allSources }), sourcesAll: allSources,
      // Même nom dans les autres tables (la compétence et ses dégâts par niveau…).
      related: (() => { const n = nameOf(t.id, id); if (!n) return []; return NAME_INDEX.filter((x) => x.n.en === n.en && !(x.tbl === t.id && x.id === id)).slice(0, 12)
        .map((x) => ({ table: x.tbl, tableTitle: tr(LABELS.tables[x.tbl], lang) || x.tbl, id: x.id, label: labelOf(x.tbl, x.id, lang), ...(x.n.sub ? { sub: x.n.sub } : {}) })); })() };
  }
  function serveFile(req, res, name, immutable) {
    const file = path.join(OUT_DIR, name);
    const gz = /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && fs.existsSync(file + '.gz');
    const data = fs.readFileSync(gz ? file + '.gz' : file);
    res.writeHead(200, {
      ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding',
      'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
      'Content-Disposition': `inline; filename="${name}"`, ...(gz ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/data/')) return false;
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return true; }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'read-only API: propose changes on https://tlicompanion.com/data');
      let m;
      const p = url.pathname.replace(/\/+$/, '');
      if ((m = /^\/api\/data\/v1\/download\/([a-z0-9.-]{1,80}\.json)$/.exec(p))) {
        rateLimit('data-dl:' + clientIp(req), 30, 60000);
        let name = m[1];
        const immutable = /-[vr]\d+\.json$/.test(name); // nom versionné : ne change jamais ; nom court : dernière version
        if (name === 'pack.json') name = writePack();
        else if (/^[a-z0-9-]+\.json$/.test(name)) name = writeTable(needTable(name.slice(0, -5)).id);
        else if (!/^[a-z0-9-]+\.[a-z0-9-]+-[vr]\d+\.json$/.test(name) || !fs.existsSync(path.join(OUT_DIR, name))) throw new HttpError(404, 'unknown file (old versions are kept for a while only)');
        serveFile(req, res, name, immutable);
        return true;
      }
      rateLimit('data:' + clientIp(req), 120, 60000);
      let body;
      if (p === '/api/data/v1') body = index(langOf(url.searchParams));
      else if (p === '/api/data/v1/search') body = search(url.searchParams);
      else if ((m = /^\/api\/data\/v1\/tables\/([a-z0-9-]{1,40})$/.exec(p))) body = rows(needTable(m[1]), url.searchParams);
      else if ((m = /^\/api\/data\/v1\/tables\/([a-z0-9-]{1,40})\/rows\/([^/]{1,200})$/.exec(p))) {
        let id;
        try { id = decodeURIComponent(m[2]); } catch { throw new HttpError(400, 'bad row id'); }
        body = rowDetail(needTable(m[1]), id, langOf(url.searchParams), url.searchParams.get('sources') === 'all');
      } else if (p === '/api/data/v1/disagreements') body = disagreements(url.searchParams);
      else if (p === '/api/data/v1/validators') body = publicValidators(langOf(url.searchParams));
      else if (p === '/api/data/v1/changes') {
        const tbl = url.searchParams.get('table');
        if (tbl) needTable(tbl);
        body = { changes: recentChanges(tbl, Math.min(100, +url.searchParams.get('limit') || 50), +url.searchParams.get('before') || 0) };
      } else throw new HttpError(404, 'unknown route: see /api/data/v1');
      const json = JSON.stringify(body);
      res.writeHead(200, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=60' });
      res.end(req.method === 'HEAD' ? undefined : json);
    } catch (e) {
      const status = e.status || 500;
      if (!e.status) console.error(new Date().toISOString(), 'data api', url.pathname, e);
      res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: e.status ? e.message : 'server error' }));
    }
    return true;
  }

  try { const r = syncSeed(); if (r.imported.length || r.proposed.length) console.log('datahub:', JSON.stringify(r)); } catch (e) { console.error('datahub seed', e); }
  return { handle, syncSeed, writePack };
};
module.exports.diffValues = diffValues;
module.exports.same = same;
module.exports.setAt = setAt;
module.exports.pathText = pathText;
