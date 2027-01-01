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
const DataHome = require('./public/data-home');
const DataLists = require('./public/data-lists');

const SITE = 'https://tlicompanion.com';
const KINDS = ['measured', 'estimate', 'game-file'];
const SYSTEM = 'system:seed';
const MAX_UPLOAD = 16 * 1024 * 1024;
const MAX_CHANGES = 5000;
const KEEP_FILES = 3; // versions gardées par table (et paquets complets)
const TABLE_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const ROW_RE = /^[^\u0000-\u001f]{1,120}$/;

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
// Description du TOB : un bloc final qui ne fait que répéter des lignes déjà dites plus haut est retiré.
function dedupeDesc(blocks) {
  if (!Array.isArray(blocks)) return blocks;
  const out = blocks.filter((b) => typeof b === 'string' && b.trim());
  const norm = (l) => l.trim().replace(/\s+/g, ' ').replace(/\.$/, '').toLowerCase();
  while (out.length > 1) {
    const before = new Set(out.slice(0, -1).flatMap((b) => b.split('\n')).map(norm));
    if (!out[out.length - 1].split('\n').map(norm).filter(Boolean).every((l) => before.has(l))) break;
    out.pop();
  }
  return out;
}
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

module.exports = function setupDatahub({ db, route, readJson, rateLimit, clientIp, send, HttpError, Accounts, DATA_DIR, seedDir, apiKeyOf = () => null }) {
  const SEED_DIR = seedDir || process.env.DATAHUB_SEED || path.join(__dirname, 'datahub-seed');
  const OUT_DIR = path.join(DATA_DIR, 'datahub');
  const VALIDATORS_FILE = path.join(DATA_DIR, 'datahub-validators.json');
  const MANIFEST = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'datahub-sources.json'), 'utf8')); } catch { return { sources: {}, tables: [], held: [], excluded: [] }; } })();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Textes lisibles (thèmes, titres, phrases, champs) et noms en jeu des lignes (pas sous CC0 : names.notice).
  const LABELS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'datahub-labels.json'), 'utf8')); } catch { return { groups: [], tables: {}, fields: {}, kinds: {}, sources: {} }; } })();
  // Langues de l'API : fr n'existe pas dans le jeu (noms en anglais) ; ko seulement dans l'API (le site n'a pas de coréen).
  const LANGS = ['en', 'fr', 'ru', 'zh', 'ko'];
  const NAME_LANGS = ['en', 'zh', 'ru', 'ko'];
  // Nom en jeu dans la langue demandée, sinon en anglais ; names : toutes les langues connues.
  // Un nom absent du jeu dans cette langue peut venir d'une traduction de joueur acceptée (table translations).
  const nameIn = (n, lang) => (n ? (lang !== 'en' && (n[lang] || trName(n.en, lang))) || n.en : null);
  const namesOut = (n) => Object.fromEntries(['en', 'fr', 'zh', 'ru', 'ko'].map((l) => [l, l === 'en' ? n.en : nameIn(n, l)]).filter(([l, v]) => v && (l === 'en' || v !== n.en)));
  let NAMES = { notice: null, tables: {} };
  let NAME_INDEX = [];
  function loadNames(dir) {
    try { NAMES = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'names.json.gz'))).toString('utf8').split('https://cdn.tlidb.com/').join('https://tlicompanion.com/image/').split('/tlidb/').join('/image/')); } catch { return null; }
    // Notice des noms : sans mention de site tiers (une table faite avant le retrait en garde une).
    if (NAMES.notice) NAMES.notice = String(NAMES.notice).split(' (from tlidb.com)').join('');
    NAME_INDEX = [];
    for (const [tbl, rows] of Object.entries(NAMES.tables || {})) {
      for (const [id, n] of Object.entries(rows)) NAME_INDEX.push({ tbl, id, n, low: `${NAME_LANGS.map((l) => n[l] || '').join(' ')} ${n.sub || ''}`.toLowerCase() });
    }
    return require('crypto').createHash('sha256').update(JSON.stringify(NAMES)).digest('hex');
  }
  const TRANS = 'translations';
  const TR_LANGS = { fr: 'French', ru: 'Russian', zh: 'Chinese', ko: 'Korean' };
  const TR_RE = /^(fr|ru|zh|ko):(name|skill|goods|system):(.+)$/;
  let trCache = null; // vidé par apply() quand la table change
  function trMap() {
    if (!trCache) trCache = new Map(db.prepare('SELECT id, data FROM hub_rows WHERE tbl = ?').all(TRANS).map((r) => [r.id, JSON.parse(r.data)]));
    return trCache;
  }
  const trName = (en, lang) => { const x = en && trMap().get(`${lang}:name:${en}`); return x ? x.text : null; };
  const langOf = (q) => (LANGS.includes(q && q.get('lang')) ? q.get('lang') : 'en');
  const tr = (o, lang) => (o ? o[lang] || o.en || null : null);
  const humanize = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
  // Nom lisible d'une ligne : son nom en jeu (dans la langue demandée si connue : zh, ru, ko), sinon « Compétence #1370 », jamais un hachage.
  function nameOf(tbl, id) { const n = (NAMES.tables[tbl] || {})[id]; return n || null; }
  const COMM_KIND = { tag: 'Tag', stat: 'Stat', weapon: 'Weapon kind', buff: 'Buff', desc: 'Skill description' };
  function labelOf(tbl, id, lang) {
    const cm = tbl === 'community-names' && /^(tag|stat|weapon|buff|desc):(\d+)$/.exec(id);
    if (cm) { const sk = (NAMES.tables['skill-stones'] || {})[cm[2]] || (NAMES.tables.supports || {})[cm[2]]; return `${COMM_KIND[cm[1]]} ${cm[2]}${cm[1] === 'desc' && sk ? ` (${nameIn(sk, lang)})` : ''}`; }
    if (tbl === TRANS) {
      const m = TR_RE.exec(id);
      if (m) return `${TR_LANGS[m[1]]}: ${m[2] === 'name' ? `name "${m[3]}"` : `text of ${Entities.titleOf(m[2], m[3]) || m[3]} (${m[2]})`}`;
    }
    const n = nameOf(tbl, id);
    if (n) return nameIn(n, lang);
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
  `);
  // Propositions envoyées par un outil (API, clé data) : la clé, le nom de l'outil, le lien de la preuve, la version du jeu.
  {
    const cols = new Set(db.prepare('PRAGMA table_info(hub_proposals)').all().map((c) => c.name));
    for (const [c, t] of [['api_key_id', 'INTEGER'], ['tool', 'TEXT'], ['url', 'TEXT'], ['game_patch', 'TEXT']]) if (!cols.has(c)) db.exec(`ALTER TABLE hub_proposals ADD COLUMN ${c} ${t}`);
    db.exec('CREATE INDEX IF NOT EXISTS hub_proposals_key ON hub_proposals (api_key_id, id)');
    // Envoi : toutes les propositions créées par une même requête de l'API ont le même identifiant (« cocher cet envoi »
    // dans la revue). Propositions d'outil d'avant cette colonne : regroupées par clé, ids qui se suivent à moins de
    // 10 s d'écart (un envoi crée ses propositions d'affilée).
    if (!cols.has('batch')) {
      db.exec('ALTER TABLE hub_proposals ADD COLUMN batch TEXT');
      const set = db.prepare('UPDATE hub_proposals SET batch = ? WHERE id = ?');
      let last = null;
      tx(() => {
        for (const p of db.prepare('SELECT id, api_key_id, created_at FROM hub_proposals WHERE api_key_id IS NOT NULL ORDER BY api_key_id, id').all()) {
          if (!last || last.key !== p.api_key_id || p.created_at - last.at > 10000) last = { key: p.api_key_id, b: `legacy-${p.id}` };
          last.at = p.created_at;
          set.run(last.b, p.id);
        }
      });
    }
    db.exec('CREATE INDEX IF NOT EXISTS hub_proposals_batch ON hub_proposals (batch)');
  }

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
    if (!t && plannedIds().includes(id)) throw new HttpError(404, `table "${id}" is coming soon: no data yet (see /api/data/v1/categories/${LABELS.tables[id].group})`);
    if (!t) throw new HttpError(404, `unknown table "${String(id || '').slice(0, 40)}"`);
    return t;
  }
  const sourceInfo = (t) => {
    const ref = JSON.parse(t.ref);
    const s = MANIFEST.sources[ref.source] || {};
    return { id: ref.source, sourceId: ref.sourceId || null, label: s.label || ref.source, url: ref.url || s.url || null, license: s.license || null, file: ref.file || null, commit: ref.commit || null,
      ...(ref.build ? { build: ref.build } : {}), ...(ref.notes ? { notes: ref.notes } : {}) };
  };

  // ---------- Noms et textes proposés par les joueurs (table community-names, CC0) ----------
  // Une ligne par id nommé : « tag:6001180 », « stat:101010438 », « weapon:99 » -> { en, fr?, ru?, zh?, ko? } ;
  // « desc:1110 » -> description d'une compétence (même forme, blocs séparés par une ligne vide). Proposée et validée
  // comme une valeur ; une fois acceptée, elle passe devant le nom connu partout où l'id apparaît (pages et API).
  const COMMUNITY = 'community-names';
  const COMM_RE = /^(tag|stat|weapon|buff|desc):(\d{1,12})$/;
  const COMM_LANGS = ['en', 'fr', 'ru', 'zh', 'ko'];
  if (!tableRow(COMMUNITY)) {
    const now = Date.now();
    tx(() => {
      db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NULL, 0, ?, ?)')
        .run(COMMUNITY, 'Names proposed by players', 'measured', JSON.stringify({ source: 'community' }), now, now);
      db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, 1, ?, ?, ?, ?, ?)')
        .run(COMMUNITY, patch(), 'import', SYSTEM, 'Created empty: names and texts proposed by players', now);
    });
  }
  // ---------- Traductions des joueurs (table translations) : une ligne par texte et par langue ----------
  // « fr:name:Chain Lightning » (un nom anglais, partout où il apparaît) ou « fr:skill:1690 », « ru:system:Craft »,
  // « zh:goods:200028 » (la description de la fiche) -> { en, text }. Chaque langue est à part : en ajouter une n'en
  // touche pas une autre. en : l'anglais traduit ; s'il change, la traduction n'est plus montrée (à refaire).
  if (!tableRow(TRANS)) {
    const now = Date.now();
    tx(() => {
      db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NULL, 0, ?, ?)')
        .run(TRANS, 'Translations by players', 'measured', JSON.stringify({ source: 'community' }), now, now);
      db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, 1, ?, ?, ?, ?, ?)')
        .run(TRANS, patch(), 'import', SYSTEM, 'Created empty: translations proposed by players', now);
    });
  }
  // ---------- Textes des systèmes du jeu (craft, corrosion, divinité…) : table « system » ----------
  // Une ligne par système (son slug : « Craft », « Nether_Kings_Divinity ») -> { title, text: [...] } : le guide de la
  // page, une ligne de texte par case (« » entre deux parties). Remplie depuis server/public/tlidb-sections (lignes
  // absentes seulement : rien n'est écrasé), puis corrigée par propositions validées comme les autres tables ; la page
  // du système (/data?e=system:…) montre ce texte-là.
  const SYSTEM_TABLE = 'system';
  const SYSTEM_DIR = process.env.DATAHUB_SYSTEM_DIR || path.join(__dirname, 'public', 'tlidb-sections');
  {
    const rows = [];
    try {
      const index = JSON.parse(fs.readFileSync(path.join(SYSTEM_DIR, 'index.json'), 'utf8'));
      for (const x of index) {
        // « Tip » (astuces de chargement, glossaire) n'est pas un système du jeu : hors de la liste comme sur /data.
        if (!x || x.slug === 'Tip' || !ROW_RE.test(String(x.slug || ''))) continue;
        let full;
        try { full = JSON.parse(fs.readFileSync(path.join(SYSTEM_DIR, `${x.slug}.json`), 'utf8')); } catch { continue; }
        const parts = [];
        for (const t of full.tabs || []) for (const pt of t.parts || []) if (pt.type === 'text' && String(pt.text || '').trim()) parts.push(String(pt.text).split('\n').map((l) => l.trim()).filter(Boolean));
        if (!parts.length) continue;
        rows.push({ id: String(x.slug), data: { title: String(x.title || x.slug), text: parts.flatMap((p, i) => (i ? ['', ...p] : p)) } });
      }
    } catch { /* pas de systèmes (tests) */ }
    if (rows.length) {
      const now = Date.now();
      tx(() => {
        let t = tableRow(SYSTEM_TABLE);
        if (!t) {
          db.prepare('INSERT INTO hub_tables (id, title, kind, ref, version, seed_hash, row_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NULL, 0, ?, ?)')
            .run(SYSTEM_TABLE, 'Game systems', 'game-file', JSON.stringify({ source: 'game-text' }), now, now);
          db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, 1, ?, ?, ?, ?, ?)')
            .run(SYSTEM_TABLE, patch(), 'import', SYSTEM, 'Texts of the game systems (crafting, corrosion, divinity…)', now);
          t = tableRow(SYSTEM_TABLE);
        }
        const has = db.prepare('SELECT 1 FROM hub_rows WHERE tbl = ? AND id = ?');
        const ins = db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, NULL, ?, ?)');
        let added = 0;
        for (const r of rows) if (!has.get(SYSTEM_TABLE, r.id)) { ins.run(SYSTEM_TABLE, r.id, JSON.stringify(r.data), t.version, now); added++; }
        if (added) {
          db.prepare('UPDATE hub_tables SET row_count = (SELECT COUNT(*) FROM hub_rows WHERE tbl = ?), updated_at = ? WHERE id = ?').run(SYSTEM_TABLE, now, SYSTEM_TABLE);
          audit(SYSTEM, 'import', SYSTEM_TABLE, { rows: added });
          // Fichier téléchargeable de cette version et paquet complet : refaits avec les nouvelles lignes.
          for (const f of fs.readdirSync(OUT_DIR)) if (f.startsWith(SYSTEM_TABLE + '.')) try { fs.unlinkSync(path.join(OUT_DIR, f)); } catch { /* déjà parti */ }
          metaSet('pack_rev', +metaGet('pack_rev', '0') + 1);
        }
      });
    }
  }
  let commCache = { v: -1, map: new Map() };
  function community() {
    const t = tableRow(COMMUNITY);
    if (t && t.version !== commCache.v) {
      commCache = { v: t.version, map: new Map(db.prepare('SELECT id, data FROM hub_rows WHERE tbl = ?').all(COMMUNITY).map((r) => [r.id, JSON.parse(r.data)])) };
    }
    return commCache.map;
  }
  const commIn = (x, lang) => (x ? x[lang] || (lang !== 'en' && trName(x.en, lang)) || x.en : null);
  // Nom d'un tag ou d'un type d'arme : celui des joueurs d'abord (toutes ses langues), sinon celui du jeu.
  function idName(kind, id) {
    const c = community().get(`${kind}:${id}`);
    const base = ((kind === 'tag' ? NAMES.tags : NAMES.weapons) || {})[id];
    return c ? { ...(base || {}), ...c, community: true } : base || null;
  }
  // Texte d'une stat : celui des joueurs (« +{v}% Fire Damage » ; sans {v}, la valeur va après), sinon le modèle appris.
  function statOf(id, lang) {
    const c = community().get(`stat:${id}`);
    if (!c) return (NAMES.stats || {})[id] || null;
    const t = commIn(c, lang);
    return { t: t.includes('{v}') ? t : `${t}: {v}`, community: true };
  }
  function communityChange(body) {
    const row = String(body.row || '');
    const m = COMM_RE.exec(row);
    if (!m) throw new HttpError(400, 'row: tag:<id>, stat:<id>, weapon:<id>, buff:<id> or desc:<skill id>');
    if (m[1] === 'desc' && !(NAMES.skills || {})[m[2]]) throw new HttpError(404, 'unknown skill');
    const max = m[1] === 'desc' ? 6000 : 120;
    const v = isObj(body.value) ? body.value : { en: body.value };
    const out = {};
    for (const l of COMM_LANGS) {
      const s = String(v[l] == null ? '' : v[l]).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim();
      if (s.length > max) throw new HttpError(400, `${l}: at most ${max} characters`);
      if (s) out[l] = s;
    }
    if (!out.en) throw new HttpError(400, 'en: the English text is required (other languages are optional)');
    const cur = community().get(row) || null;
    // Même anglais : les langues déjà acceptées et pas renvoyées restent (sinon ajouter le russe effacerait le français).
    if (cur && cur.en === out.en) for (const l of COMM_LANGS) if (cur[l] && !out[l]) out[l] = cur[l];
    if (same(cur, out)) throw new HttpError(400, 'nothing changed: same text as now');
    return [{ row, path: [], old: cur, new: out }];
  }

  // ---------- Validateurs (fichier modifiable par les admins) ----------
  let valCache = { at: -1, ids: new Set() };
  function validatorIds() {
    const f = [VALIDATORS_FILE, path.join(__dirname, 'local', 'datahub-validators.json')].find((p) => fs.existsSync(p));
    if (!f) return new Set();
    let m = 0;
    try { m = fs.statSync(f).mtimeMs; } catch { return new Set(); }
    if (m !== valCache.at) {
      try { valCache = { at: m, ids: new Set((JSON.parse(fs.readFileSync(f, 'utf8')).validatorIds || []).map(String)) }; } catch { valCache = { at: m, ids: new Set() }; }
    }
    return valCache.ids;
  }
  function saveValidators(ids) {
    fs.writeFileSync(VALIDATORS_FILE, JSON.stringify({ validatorIds: [...ids] }, null, 1));
    valCache.at = -1;
  }
  const addValidator = (id) => saveValidators(new Set([...validatorIds(), String(id)]));
  const isAdmin = (id) => !!(id && Accounts.isAdminId(id));
  const isValidator = (id) => !!(id && (validatorIds().has(id) || isAdmin(id)));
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
      const o = { id: r.id, label: labelOf(t.id, r.id, 'en'), ...(n ? { names: namesOut(n) } : {}), data: JSON.parse(r.data) };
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
  // Paquet complet puis catégories (/api/data/v1/categories/…) refaits pour la nouvelle révision.
  function packJob() {
    try { writePack(); } catch (e) { console.error('datahub pack', e); }
    try { prebuildCategories(); } catch (e) { console.error('datahub categories', e); }
  }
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
    packTimer = setTimeout(packJob, 3000);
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
      const live = new Map(db.prepare('SELECT id, data FROM hub_rows WHERE tbl = ?').all(it.id).map((r) => [r.id, JSON.parse(r.data)]));
      const changes = [];
      for (const r of seed.rows) {
        const id = String(r.id);
        if (!live.has(id)) changes.push({ row: id, path: [], old: null, new: r.data });
        else for (const c of diffValues(live.get(id), r.data)) changes.push({ row: id, ...c });
      }
      tx(() => {
        db.prepare('UPDATE hub_tables SET seed_hash = ? WHERE id = ?').run(it.hash, it.id);
        // La source a encore changé : ses propositions qui attendaient pour cette table sont retirées, la nouvelle les
        // remplace (comparée à la table en ligne, elle reprend tout ce qui diffère encore). Celles des joueurs restent.
        for (const p of db.prepare("SELECT id FROM hub_proposals WHERE tbl = ? AND user_id = ? AND status = 'pending'").all(it.id, SYSTEM)) {
          db.prepare("UPDATE hub_changes SET status = 'withdrawn', decided_at = ? WHERE proposal_id = ? AND status = 'pending'").run(now, p.id);
          closeIfDone(p.id);
          audit(SYSTEM, 'withdraw', it.id, { proposal: p.id, reason: 'source changed again' });
        }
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
    // Catégories : en mémoire seulement, donc refaites à chaque démarrage.
    clearTimeout(packTimer); packTimer = setTimeout(packJob, 5000); packTimer.unref();
    return { imported, proposed };
  }

  // ---------- Propositions ----------
  function createProposal({ userId, tbl, kind, source, reason, base, apiKeyId = null, tool = null, url = null, gamePatch = null, batch = null }, changes) {
    const now = Date.now();
    const pid = db.prepare('INSERT INTO hub_proposals (user_id, tbl, kind, source, reason, base_version, status, created_at, api_key_id, tool, url, game_patch, batch) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(userId, tbl, kind, source, reason, base, 'pending', now, apiKeyId, tool, url, gamePatch, batch).lastInsertRowid;
    const ins = db.prepare("INSERT INTO hub_changes (proposal_id, tbl, row_id, path, old, new, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')");
    for (const c of changes) ins.run(pid, tbl, c.row, JSON.stringify(c.path), JSON.stringify(c.old), JSON.stringify(c.new));
    audit(userId, 'propose', tbl, { proposal: Number(pid), changes: changes.length });
    return Number(pid);
  }
  const cleanText = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

  // Lignes envoyées : { rows: [{ id, data }] } (fichier téléchargé, modifié), ou { row, path, value } (une valeur).
  function proposalChanges(t, body) {
    const problems = [];
    let rows;
    const doc = isObj(body.file) ? body.file : body;
    if (doc.table !== undefined && doc.table !== t.id) throw new HttpError(400, `this file is for table "${String(doc.table).slice(0, 40)}", not "${t.id}"`);
    if (body.row !== undefined) {
      const p = Array.isArray(body.path) ? body.path : String(body.path || '').split('.').filter(Boolean).map((k) => (/^\d+$/.test(k) ? +k : k));
      if (!p.length) throw new HttpError(400, 'path: which value of the row to change (e.g. levels.3.effectiveness)');
      rows = [{ id: body.row, data: null, single: { path: p, value: body.value } }];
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
      if (r.single) {
        const p = r.single.path;
        const parent = getAt(cur, p.slice(0, -1));
        const last = p[p.length - 1];
        if (parent == null || typeof parent !== 'object' || !Object.prototype.hasOwnProperty.call(parent, last)) { problems.push(`row "${id}": unknown value "${pathText(p)}"`); continue; }
        if (keys.includes(p[0])) { problems.push(`row "${id}": "${p[0]}" is the row's id and cannot be changed`); continue; }
        if (!same(parent[last], r.single.value)) changes.push({ row: id, path: p, old: parent[last], new: r.single.value });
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
    const kind = String(body.kind || '');
    if (!KINDS.includes(kind)) throw new HttpError(400, `kind: one of ${KINDS.join(', ')} (how the new values were obtained)`);
    const source = cleanText(body.source, 300);
    if (source.length < 3) throw new HttpError(400, 'source required: where the new values come from (a link, a screenshot, a game file, a test you ran…)');
    const reason = cleanText(body.reason, 1000);
    if (reason.length < 3) throw new HttpError(400, 'reason required: why the live values are wrong');
    if (t.id === TRANS) throw new HttpError(400, 'translations: use "Translate" on the page of the entry');
    const changes = t.id === COMMUNITY ? communityChange(body) : proposalChanges(t, body);
    const id = tx(() => createProposal({ userId: u.id, tbl: t.id, kind, source, reason, base: t.version }, changes));
    return { id, table: t.id, changes: changes.length, status: 'pending' };
  });

  // ---------- Traduire une fiche : GET ce qui peut l'être (anglais, traduction actuelle), POST des propositions relues ----------
  route('GET', /^\/api\/datahub\/translate$/, (req, url) => {
    rateLimit('datahub-translate:' + clientIp(req), 120, 60000);
    const q = url.searchParams;
    const lang = String(q.get('lang') || '');
    if (!TR_LANGS[lang]) throw new HttpError(400, `lang: one of ${Object.keys(TR_LANGS).join(', ')}`);
    const waits = db.prepare("SELECT 1 FROM hub_changes WHERE tbl = ? AND row_id = ? AND status = 'pending'");
    return { lang, items: Entities.transItems(String(q.get('kind') || ''), String(q.get('id') || ''), lang).map((x) => ({ ...x, pending: !!waits.get(TRANS, x.key) })) };
  });
  route('POST', /^\/api\/datahub\/translate$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('datahub-translate-send:' + u.id, 60, 3600000);
    const body = await readJson(req, 200000);
    const lang = String(body.lang || '');
    if (!TR_LANGS[lang]) throw new HttpError(400, `lang: one of ${Object.keys(TR_LANGS).join(', ')}`);
    const can = new Map(Entities.transItems(String(body.kind || ''), String(body.id || ''), lang).map((x) => [x.key, x]));
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) throw new HttpError(400, 'items: 1 to 50 texts');
    const changes = [];
    for (const it of body.items) {
      const x = isObj(it) && can.get(String(it.key));
      if (!x) throw new HttpError(400, 'items: a text that is not on this page');
      if (changes.some((c) => c.row === x.key)) throw new HttpError(400, 'items: the same text twice');
      const max = x.field === 'text' ? 20000 : 120;
      let text = String(it.text == null ? '' : it.text).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim();
      if (x.field === 'text') text = text.replace(/：[ \t]*$/gm, ':').replace(/\n{3,}/g, '\n\n'); else text = text.replace(/\s+/g, ' ');
      if (!text || text === x.text) continue;
      if (text.length > max) throw new HttpError(400, `at most ${max} characters`);
      changes.push({ row: x.key, path: [], old: trMap().get(x.key) || null, new: { en: x.en, text } });
    }
    if (!changes.length) throw new HttpError(400, 'nothing changed: no new translation');
    const t = tableRow(TRANS);
    const id = tx(() => createProposal({ userId: u.id, tbl: TRANS, kind: 'measured', source: 'Translated on the site', reason: `${TR_LANGS[lang]} translation`, base: t.version }, changes));
    return { id, table: TRANS, changes: changes.length, status: 'pending' };
  });

  const userName = (id) => (id === SYSTEM ? 'Source update' : (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || 'unknown');
  // Page de la fiche traduite (un nom : la recherche de ce nom).
  const trPage = (row) => { const m = TR_RE.exec(row); return !m ? null : m[2] === 'name' ? `/data?q=${encodeURIComponent(m[3])}` : `/data?k=${m[2]}&id=${encodeURIComponent(m[3])}`; };
  function changeOut(c) {
    return { ...(c.tbl === TRANS ? { page: trPage(c.row_id) } : {}), id: c.id, row: c.row_id, rowLabel: labelOf(c.tbl, c.row_id, 'en'), path: JSON.parse(c.path), pathText: pathText(JSON.parse(c.path)), old: JSON.parse(c.old), new: JSON.parse(c.new),
      status: c.status, comment: c.comment || null, reviewer: c.reviewer_id ? userName(c.reviewer_id) : null, decidedAt: c.decided_at || null, version: c.version || null };
  }
  function proposalOut(p, withChanges = 500) {
    const counts = Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM hub_changes WHERE proposal_id = ? GROUP BY status').all(p.id).map((r) => [r.status, r.n]));
    const live = new Map();
    const getLive = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?');
    const changes = db.prepare('SELECT * FROM hub_changes WHERE proposal_id = ? ORDER BY id LIMIT ?').all(p.id, withChanges).map((c) => {
      const o = changeOut(c);
      // Valeur actuelle (la table a pu changer depuis la proposition) : conflit si elle n'est plus l'ancienne valeur.
      if (c.status === 'pending') {
        if (!live.has(c.row_id)) { const r = getLive.get(c.tbl, c.row_id); live.set(c.row_id, r ? JSON.parse(r.data) : undefined); }
        const cur = o.path.length ? getAt(live.get(c.row_id), o.path) : live.get(c.row_id);
        o.current = cur === undefined ? null : cur;
        o.conflict = !same(cur === undefined ? null : cur, o.old);
      }
      return o;
    });
    return { id: p.id, table: p.tbl, by: p.tool || userName(p.user_id), ...(p.api_key_id ? { api: true } : {}), ...(p.url ? { url: p.url } : {}), ...(p.game_patch ? { patch: p.game_patch } : {}), mine: undefined, kind: p.kind, source: p.source, reason: p.reason, baseVersion: p.base_version,
      status: p.status, createdAt: p.created_at, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), changes };
  }

  // Filtre d'un groupe de la revue : { table, author: "key:<id>" | "user:<id>", batch } (tous facultatifs, combinés).
  // Un envoi = une requête de l'API (colonne batch) ; une proposition du site est son propre envoi (« p<id> »).
  const batchOf = "COALESCE(batch, 'p' || id)";
  function groupFilter(f) {
    if (f != null && !isObj(f)) throw new HttpError(400, 'group: { table?, author?, batch? }');
    const out = {};
    const where = [];
    const args = [];
    if (f && f.table != null && f.table !== '') {
      out.table = String(f.table);
      if (!TABLE_RE.test(out.table)) throw new HttpError(400, 'table: a table id');
      where.push('tbl = ?'); args.push(out.table);
    }
    if (f && f.author != null && f.author !== '') {
      out.author = String(f.author);
      const m = /^(key|user):([\w:.-]{1,80})$/.exec(out.author);
      if (!m) throw new HttpError(400, 'author: key:<id> or user:<id>');
      if (m[1] === 'key') { where.push('api_key_id = ?'); args.push(+m[2]); } else { where.push('api_key_id IS NULL AND user_id = ?'); args.push(m[2]); }
    }
    if (f && f.batch != null && f.batch !== '') {
      out.batch = String(f.batch);
      if (!/^[\w-]{1,80}$/.test(out.batch)) throw new HttpError(400, 'batch: an id from the groups');
      where.push(`${batchOf} = ?`); args.push(out.batch);
    }
    return { f: out, where, args };
  }
  const authorOf = (p) => (p.api_key_id ? `key:${p.api_key_id}` : `user:${p.user_id}`);
  const authorLabel = (p) => (p.api_key_id ? p.tool || `API #${p.api_key_id}` : userName(p.user_id));

  route('GET', /^\/api\/datahub\/proposals$/, (req, url) => {
    const u = Accounts.auth(req);
    const q = url.searchParams;
    if (q.get('mine') === '1') {
      const rows = db.prepare('SELECT * FROM hub_proposals WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(u.id);
      return { proposals: rows.map((p) => ({ ...proposalOut(p, 200), mine: p.user_id === u.id })) };
    }
    if (!isValidator(u.id)) throw new HttpError(403, 'validators only');
    const status = ['pending', 'done', 'withdrawn'].includes(q.get('status')) ? q.get('status') : 'pending';
    // Vrai total et pages (offset) : plus de plafond à 50 ; filtres d'un groupe (table, auteur, envoi).
    const g = groupFilter({ table: q.get('table'), author: q.get('author'), batch: q.get('batch') });
    const where = ['status = ?', ...g.where].join(' AND ');
    const args = [status, ...g.args];
    const limit = Math.min(200, Math.max(1, +q.get('limit') || 50));
    const offset = Math.max(0, Math.floor(+q.get('offset') || 0));
    const total = db.prepare(`SELECT COUNT(*) n FROM hub_proposals WHERE ${where}`).get(...args).n;
    const rows = db.prepare(`SELECT * FROM hub_proposals WHERE ${where} ORDER BY created_at ${status === 'pending' ? 'ASC' : 'DESC'}, id ${status === 'pending' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`).all(...args, limit, offset);
    return { total, offset, limit, ...(offset + rows.length < total ? { nextOffset: offset + rows.length } : {}), filter: g.f,
      proposals: rows.map((p) => ({ ...proposalOut(p, 200), mine: p.user_id === u.id, author: authorOf(p), batch: p.batch || `p${p.id}` })) };
  });
  // Groupes des propositions en attente (par table, auteur ou clé, envoi) : nombre, et quelques exemples avant / après.
  route('GET', /^\/api\/datahub\/proposals\/groups$/, (req) => {
    const u = needValidator(req);
    const all = db.prepare(`SELECT id, user_id, tbl, api_key_id, tool, created_at, ${batchOf} b FROM hub_proposals WHERE status = 'pending' ORDER BY created_at, id`).all();
    const nChanges = new Map(db.prepare("SELECT proposal_id pid, COUNT(*) n FROM hub_changes WHERE status = 'pending' AND proposal_id IN (SELECT id FROM hub_proposals WHERE status = 'pending') GROUP BY proposal_id").all().map((r) => [r.pid, r.n]));
    const firstChange = db.prepare("SELECT * FROM hub_changes WHERE proposal_id = ? AND status = 'pending' ORDER BY id LIMIT 1");
    const sample = (p) => { const c = firstChange.get(p.id); if (!c) return null; const o = changeOut(c); return { proposal: p.id, table: p.tbl, row: o.row, rowLabel: o.rowLabel, path: o.path, pathText: o.pathText, old: o.old, new: o.new }; };
    const groups = { tables: new Map(), authors: new Map(), batches: new Map() };
    const add = (m, key, init, p) => {
      if (!m.has(key)) m.set(key, { ...init, n: 0, changes: 0, mine: 0, first: [] });
      const g = m.get(key);
      g.n++; g.changes += nChanges.get(p.id) || 0;
      if (p.user_id === u.id) g.mine++;
      if (g.first.length < 3) g.first.push(p);
    };
    for (const p of all) {
      add(groups.tables, p.tbl, { table: p.tbl }, p);
      add(groups.authors, authorOf(p), { author: authorOf(p), label: authorLabel(p), api: !!p.api_key_id }, p);
      add(groups.batches, p.b, { batch: p.b, label: authorLabel(p), api: !!p.api_key_id, at: p.created_at, tables: [] }, p);
      const bt = groups.batches.get(p.b).tables;
      if (!bt.includes(p.tbl)) bt.push(p.tbl);
    }
    const out = (m) => [...m.values()].sort((a, b) => b.n - a.n).map(({ first, ...g }) => ({ ...g, samples: first.map(sample).filter(Boolean) }));
    // Envois : les plus gros d'abord ; au plus 100 (une proposition du site seule est son propre envoi).
    return { total: all.length, tables: out(groups.tables), authors: out(groups.authors), batches: out(groups.batches).slice(0, 100), batchCount: groups.batches.size };
  });
  route('GET', /^\/api\/datahub\/proposals\/(\d+)$/, (req, url, m) => {
    const u = Accounts.auth(req);
    const p = db.prepare('SELECT * FROM hub_proposals WHERE id = ?').get(+m[1]);
    if (!p || (p.user_id !== u.id && !isValidator(u.id))) throw new HttpError(404, 'unknown proposal');
    return { ...proposalOut(p, MAX_CHANGES), mine: p.user_id === u.id };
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
        if (!rows.has(id)) { const r = db.prepare('SELECT data, meta FROM hub_rows WHERE tbl = ? AND id = ?').get(tbl, id); rows.set(id, r ? { data: JSON.parse(r.data), meta: r.meta ? JSON.parse(r.meta) : {}, isNew: false } : { data: undefined, meta: {}, isNew: true }); }
        return rows.get(id);
      };
      for (const c of cs) {
        const r = rowOf(c.row_id);
        const p = JSON.parse(c.path);
        const oldMeta = {};
        for (const k of Object.keys(r.meta)) if (startsWith(JSON.parse(k), p)) { oldMeta[k] = r.meta[k]; delete r.meta[k]; }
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
        if (r.isNew) db.prepare('INSERT INTO hub_rows (tbl, id, data, meta, version, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(tbl, id, JSON.stringify(r.data), meta, version, now);
        else db.prepare('UPDATE hub_rows SET data = ?, meta = ?, version = ?, updated_at = ? WHERE tbl = ? AND id = ?').run(JSON.stringify(r.data), meta, version, now, tbl, id);
      }
      const count = db.prepare('SELECT COUNT(*) n FROM hub_rows WHERE tbl = ?').get(tbl).n;
      db.prepare('UPDATE hub_tables SET version = ?, row_count = ?, updated_at = ? WHERE id = ?').run(version, count, now, tbl);
      db.prepare('INSERT INTO hub_versions (tbl, version, patch, action, user_id, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(tbl, version, patch(), action, userId, note, now);
      versions[tbl] = version;
      if (tbl === TRANS) trCache = null;
    }
    return versions;
  }
  const keyOfPath = (p) => JSON.stringify(p);

  function decide(u, ids, decision, comment, max = MAX_CHANGES) {
    if (!['accept', 'reject'].includes(decision)) throw new HttpError(400, 'decision: accept or reject');
    comment = cleanText(comment, 500);
    if (decision === 'reject' && comment.length < 3) throw new HttpError(400, 'a comment is required to reject (tell the proposer why)');
    if (!Array.isArray(ids) || !ids.length || ids.length > max) throw new HttpError(400, 'changeIds (or proposalId): the values to decide');
    const list = [];
    for (const id of ids) {
      const c = db.prepare('SELECT c.*, p.user_id proposer, p.kind pkind, p.source psource, p.reason preason FROM hub_changes c JOIN hub_proposals p ON p.id = c.proposal_id WHERE c.id = ?').get(+id);
      if (!c) throw new HttpError(404, `unknown change #${+id}`);
      if (c.status !== 'pending') throw new HttpError(409, `change #${c.id} is already ${c.status}`);
      if (decision === 'accept' && c.proposer === u.id) throw new HttpError(403, `change #${c.id}: you cannot accept your own proposal (another validator must)`);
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

  // ---------- Décision groupée (« Accepter / Refuser la sélection » de la revue) ----------
  // Sélection : { all: true } (toutes les propositions en attente), et / ou { groups: [{ table?, author?, batch? }] }
  // (réunion des groupes), { ids: [proposition] } (cases cochées une à une), moins { exclude: [proposition] }.
  const MAX_BULK = 20000;
  function selectionIds(sel) {
    if (!isObj(sel)) throw new HttpError(400, 'selection: { all?, groups?, ids?, exclude? }');
    const out = new Set();
    const groups = sel.all === true ? [{}] : Array.isArray(sel.groups) ? sel.groups : [];
    if (groups.length > 50) throw new HttpError(400, 'groups: at most 50');
    for (const f of groups) {
      const g = groupFilter(f);
      for (const r of db.prepare(`SELECT id FROM hub_proposals WHERE ${['status = \'pending\'', ...g.where].join(' AND ')}`).all(...g.args)) out.add(r.id);
    }
    const ids = Array.isArray(sel.ids) ? sel.ids : [];
    if (ids.length > MAX_BULK) throw new HttpError(413, `ids: at most ${MAX_BULK}`);
    const isPending = db.prepare("SELECT 1 FROM hub_proposals WHERE id = ? AND status = 'pending'");
    for (const id of ids) if (Number.isInteger(+id) && isPending.get(+id)) out.add(+id);
    for (const id of Array.isArray(sel.exclude) ? sel.exclude : []) out.delete(+id);
    if (out.size > MAX_BULK) throw new HttpError(413, `at most ${MAX_BULK} proposals at once`);
    return [...out].sort((a, b) => a - b);
  }
  // Ce que ferait la décision : les valeurs décidées, et les propositions laissées en attente (la sienne pour accepter,
  // valeur actuelle changée depuis la proposition, ligne ou table disparue, ou valeur déjà changée par une proposition
  // acceptée plus tôt dans la même sélection). Une proposition est décidée entière ou pas du tout.
  function bulkPlan(u, pids, decision) {
    const getC = db.prepare("SELECT c.*, p.user_id proposer, p.kind pkind, p.source psource, p.reason preason FROM hub_changes c JOIN hub_proposals p ON p.id = c.proposal_id WHERE c.proposal_id = ? AND c.status = 'pending' ORDER BY c.id");
    const getRow = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?');
    const cache = new Map();
    const list = [];
    const done = [];
    const skipped = [];
    for (const pid of pids) {
      const cs = getC.all(pid);
      if (!cs.length) { skipped.push({ id: pid, reason: 'empty' }); continue; }
      if (decision === 'accept' && cs[0].proposer === u.id) { skipped.push({ id: pid, reason: 'own' }); continue; }
      if (decision === 'accept') {
        const bad = [];
        for (const c of cs) {
          if (!tableRow(c.tbl)) { bad.push(`${c.tbl}: unknown table`); continue; }
          const k = c.tbl + '\u0000' + c.row_id;
          if (!cache.has(k)) { const r = getRow.get(c.tbl, c.row_id); cache.set(k, r ? JSON.parse(r.data) : undefined); }
          const p = JSON.parse(c.path);
          const cur = p.length ? getAt(cache.get(k), p) : cache.get(k);
          if (!same(cur === undefined ? null : cur, JSON.parse(c.old))) bad.push(`${c.row_id} ${pathText(p)}: now ${JSON.stringify(cur === undefined ? null : cur).slice(0, 80)}`);
        }
        if (bad.length) { skipped.push({ id: pid, reason: 'conflict', detail: bad.slice(0, 3).join('; ') }); continue; }
        // Valeurs acceptées : la suite de la sélection est comparée à elles (deux propositions sur la même valeur).
        for (const c of cs) {
          const k = c.tbl + '\u0000' + c.row_id;
          const p = JSON.parse(c.path);
          cache.set(k, p.length ? setAt(cache.get(k) ?? {}, p, JSON.parse(c.new)) : JSON.parse(c.new));
        }
      }
      list.push(...cs);
      done.push(pid);
    }
    return { list, done, skipped };
  }
  function decideBulk(u, pids, decision, comment) {
    if (!['accept', 'reject'].includes(decision)) throw new HttpError(400, 'decision: accept or reject');
    comment = cleanText(comment, 500);
    if (decision === 'reject' && comment.length < 3) throw new HttpError(400, 'a comment is required to reject (tell the proposers why)');
    return tx(() => {
      const { list, done, skipped } = bulkPlan(u, pids, decision);
      let versions = {};
      if (list.length && decision === 'accept') {
        versions = apply(list, { userId: u.id, action: 'accept', note: `${done.length} proposal(s) accepted together (#${done[0]}…#${done[done.length - 1]})`,
          metaFor: (c, version) => ({ value: { kind: c.pkind, source: c.psource, version, change: c.id } }) });
      }
      const now = Date.now();
      const upd = db.prepare('UPDATE hub_changes SET status = ?, reviewer_id = ?, comment = ?, decided_at = ?, version = ?, old_meta = ? WHERE id = ?');
      for (const c of list) upd.run(decision === 'accept' ? 'accepted' : 'rejected', u.id, comment || null, now, c._version || null, c._oldMeta && Object.keys(c._oldMeta).length ? JSON.stringify(c._oldMeta) : null, c.id);
      for (const pid of done) closeIfDone(pid);
      // Journal : une ligne par table (valeurs et propositions décidées ensemble).
      const byTable = new Map();
      for (const c of list) { if (!byTable.has(c.tbl)) byTable.set(c.tbl, { changes: [], proposals: new Set() }); byTable.get(c.tbl).changes.push(c.id); byTable.get(c.tbl).proposals.add(c.proposal_id); }
      for (const [tbl, x] of byTable) audit(u.id, decision, tbl, { bulk: true, proposals: [...x.proposals], changes: x.changes, versions: versions[tbl] ? { [tbl]: versions[tbl] } : {}, comment: comment || null });
      if (skipped.length) audit(u.id, `${decision}-skipped`, null, { bulk: true, skipped: skipped.slice(0, 500) });
      return { decided: done.length, changes: list.length, versions, skipped };
    });
  }
  // { selection, decision, comment, dryRun? } : dryRun compte sans rien changer (confirmation de la page).
  route('POST', /^\/api\/datahub\/decide-bulk$/, async (req) => {
    const u = needValidator(req);
    const b = await readJson(req, 1024 * 1024);
    const pids = selectionIds(b.selection);
    if (b.dryRun) {
      const decision = b.decision === 'reject' ? 'reject' : 'accept';
      const { list, done, skipped } = bulkPlan(u, pids, decision);
      return { selected: pids.length, decided: done.length, changes: list.length, skipped };
    }
    if (!pids.length) throw new HttpError(400, 'nothing selected (or nothing pending any more)');
    // Une action groupée compte pour une décision dans la limite horaire.
    rateLimit('datahub-decide:' + u.id, 300, 3600000);
    const out = decideBulk(u, pids, b.decision, b.comment);
    // Fichiers : chaque table changée une fois, le paquet complet une fois à la fin.
    if (Object.keys(out.versions).length) changed(Object.keys(out.versions));
    return { selected: pids.length, ...out };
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
        return { ...c, id: Number(id), old: c.new, new: c.old, origin: c };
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
    const pending = isValidator(u.id) ? db.prepare("SELECT COUNT(*) n FROM hub_proposals WHERE status = 'pending'").get().n : null;
    return { user: { id: u.id, name: u.name }, validator: isValidator(u.id), admin: isAdmin(u.id), pending };
  });
  route('GET', /^\/api\/datahub\/validators$/, (req) => {
    needAdmin(req);
    return { validators: [...validatorIds()].map((id) => ({ id, name: (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || null })) };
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
    saveValidators(ids);
    return { validators: [...ids] };
  });
  // Demandes « Devenir validateur » et liste publique des validateurs : datahub-reviewers.js.
  require('./datahub-reviewers')({ db, route, readJson, rateLimit, clientIp, HttpError, Accounts, audit, isAdmin, isValidator, needAdmin, validatorIds, addValidator, cleanText });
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
  // Filtres (journal public) : table, auteur par son nom affiché (outil de l'API ou nom du compte : jamais un id de
  // compte), validation (decided_at : toutes les valeurs d'une même décision, groupée ou non, ont la même date).
  function changesWhere({ tbl, author, decision, before } = {}) {
    const args = [];
    let where = "c.status IN ('accepted', 'reverted')";
    if (tbl) { where += ' AND c.tbl = ?'; args.push(tbl); }
    if (author) {
      const ids = db.prepare('SELECT id FROM users WHERE name = ?').all(author).map((r) => r.id);
      if (author === userName(SYSTEM)) ids.push(SYSTEM);
      where += ` AND (p.tool = ? OR (COALESCE(p.tool, '') = '' AND p.user_id IN (${ids.map(() => '?').join(', ') || 'NULL'})))`;
      args.push(author, ...ids);
    }
    if (decision) { where += ' AND c.decided_at = ?'; args.push(decision); }
    if (before) { where += ' AND c.id < ?'; args.push(before); }
    return { where, args };
  }
  const CHANGES_FROM = 'FROM hub_changes c LEFT JOIN hub_proposals p ON p.id = c.proposal_id';
  const changeRow = (c) => ({
    ...changeOut(c), table: c.tbl, kind: c.pkind || null, source: c.psource || null, reason: c.preason || c.comment || null,
    by: c.ptool || (c.proposer ? userName(c.proposer) : null), ...(c.ptool ? { api: true } : {}), revertOf: c.revert_of || null,
  });
  function recentChanges(tbl, limit, before, f = {}, offset = 0) {
    const { where, args } = changesWhere({ ...f, tbl, before });
    return db.prepare(`SELECT c.*, p.kind pkind, p.source psource, p.reason preason, p.user_id proposer, p.tool ptool ${CHANGES_FROM}
      WHERE ${where} ORDER BY c.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset).map(changeRow);
  }
  const countChanges = (f) => { const { where, args } = changesWhere(f); return db.prepare(`SELECT COUNT(*) n ${CHANGES_FROM} WHERE ${where}`).get(...args).n; };
  // Numéro de page (à partir de 1) ; une page au-delà de la dernière renvoie une liste vide (pages dit combien il y en a).
  function pageOf(sp, limit) {
    if (!sp.has('page')) return null;
    const page = Number(sp.get('page'));
    if (!Number.isInteger(page) || page < 1 || page > 1e6) throw new HttpError(400, 'page: a whole number, 1 or more');
    return { page, offset: (page - 1) * limit };
  }
  function changeFilters(sp) {
    const tbl = sp.get('table') || '';
    if (tbl) needTable(tbl);
    const author = (sp.get('author') || '').slice(0, 80);
    const d = sp.get('decision');
    if (d != null && d !== '' && !/^\d{1,15}$/.test(d)) throw new HttpError(400, 'decision: the key of a group (see /api/data/v1/changes/groups)');
    return { tbl, author, decision: d ? +d : 0 };
  }
  // GET /api/data/v1/changes : { changes } (les plus récentes d'abord), et total ; avec page=N : page, pages, limit.
  function changesPage(sp) {
    const f = changeFilters(sp);
    const limit = Math.min(100, Math.max(1, Math.floor(+sp.get('limit')) || 50));
    const pg = pageOf(sp, limit);
    const changes = recentChanges(f.tbl, limit, pg ? 0 : +sp.get('before') || 0, f, pg ? pg.offset : 0);
    const total = countChanges(f);
    return { changes, total, ...(pg ? { page: pg.page, pages: Math.ceil(total / limit), limit } : {}) };
  }
  // GET /api/data/v1/changes/groups : une ligne par validation (les valeurs décidées ensemble, souvent des centaines
  // pour un envoi d'outil), les plus récentes d'abord. key : à passer en decision= pour lister ses valeurs.
  function changeGroups(sp) {
    const f = changeFilters(sp);
    const limit = Math.min(100, Math.max(1, Math.floor(+sp.get('limit')) || 25));
    const pg = pageOf(sp, limit) || { page: 1, offset: 0 };
    const { where, args } = changesWhere(f);
    const grp = `${CHANGES_FROM} WHERE ${where} GROUP BY c.decided_at, c.reviewer_id`;
    const total = db.prepare(`SELECT COUNT(*) n FROM (SELECT 1 ${grp})`).get(...args).n;
    const totalChanges = countChanges(f);
    const preview = db.prepare(`SELECT c.*, p.kind pkind, p.source psource, p.reason preason, p.user_id proposer, p.tool ptool ${CHANGES_FROM}
      WHERE ${where} AND c.decided_at IS ? AND c.reviewer_id IS ? ORDER BY c.id DESC LIMIT 3`);
    const who = db.prepare(`SELECT p.tool, p.user_id, COUNT(*) n ${CHANGES_FROM} WHERE ${where} AND c.decided_at IS ? AND c.reviewer_id IS ? GROUP BY p.tool, p.user_id ORDER BY n DESC`);
    const groups = db.prepare(`SELECT c.decided_at d, c.reviewer_id r, COUNT(*) n, MAX(c.id) mx, GROUP_CONCAT(DISTINCT c.tbl) tbls ${grp} ORDER BY mx DESC LIMIT ? OFFSET ?`)
      .all(...args, limit, pg.offset).map((g) => {
        const authors = new Map();
        for (const a of who.all(...args, g.d, g.r)) { const name = a.tool || (a.user_id ? userName(a.user_id) : null); if (name) authors.set(name, (authors.get(name) || 0) + a.n); }
        return { key: String(g.d || 0), at: g.d || null, reviewer: g.r ? userName(g.r) : null, n: g.n, tables: String(g.tbls || '').split(',').filter(Boolean),
          authors: [...authors].map(([name, n]) => ({ name, n })), changes: preview.all(...args, g.d, g.r).map(changeRow) };
      });
    return { groups, total, totalChanges, page: pg.page, pages: Math.ceil(total / limit), limit };
  }
  // GET /api/data/v1/changes/facets : les tables et les auteurs du journal, pour les filtres.
  function changeFacets() {
    const where = "c.status IN ('accepted', 'reverted')";
    const tables = db.prepare(`SELECT c.tbl id, COUNT(*) n ${CHANGES_FROM} WHERE ${where} GROUP BY c.tbl ORDER BY n DESC`).all();
    const authors = new Map();
    for (const a of db.prepare(`SELECT p.tool, p.user_id, COUNT(*) n ${CHANGES_FROM} WHERE ${where} AND p.id IS NOT NULL GROUP BY p.tool, p.user_id`).all()) {
      const name = a.tool || userName(a.user_id);
      authors.set(name, (authors.get(name) || 0) + a.n);
    }
    return { tables, authors: [...authors].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)) };
  }

  // ---------- Lecture publique : /api/data/v1/… ----------
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' };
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
  // Tables prévues (datahub-labels.json, status "coming-soon") : une place réservée, sans ligne, tant qu'aucune table du
  // même id n'existe en base. Listées dans les catégories et sur /data (badge Coming soon) ; jamais dans le paquet, la
  // recherche, le sitemap ni les propositions. Dès qu'une vraie table de cet id arrive, elle prend sa place.
  const SOON = 'coming-soon';
  function plannedIds() {
    const have = new Set(db.prepare('SELECT id FROM hub_tables').all().map((t) => t.id));
    return Object.keys(LABELS.tables).filter((id) => LABELS.tables[id].status === SOON && !have.has(id));
  }
  function plannedMeta(id, lang = 'en') {
    const L = LABELS.tables[id] || {};
    const g = LABELS.groups.find((x) => x.id === L.group) || { id: 'technical' };
    return { id, title: tr(L, lang) || id, description: tr(L.desc, lang), group: g.id, groupTitle: tr(g, lang) || g.id, status: SOON, rows: 0 };
  }
  // Thèmes de la page /data : une table sans libellé (ajoutée plus tard) va dans « Technique » plutôt que de disparaître.
  function groupsOf(ids) {
    const order = [...Object.keys(LABELS.tables), ...ids.filter((id) => !LABELS.tables[id])];
    const groupOf = (id) => (LABELS.tables[id] && LABELS.groups.some((g) => g.id === LABELS.tables[id].group) ? LABELS.tables[id].group : 'technical');
    const gs = LABELS.groups.some((g) => g.id === 'technical') ? LABELS.groups : [...LABELS.groups, { id: 'technical', en: 'Technical', fr: 'Technique' }];
    return gs.map((g) => ({ ...g, tables: order.filter((id) => groupOf(id) === g.id && ids.includes(id)) })).filter((g) => g.tables.length);
  }

  // ---------- Catégories : tout le contenu d'un thème (ou d'une catégorie fine) en un appel ----------
  // Une catégorie = un thème de la page /data (kind "group"), ou un découpage plus fin pour un planificateur de builds
  // (kind "game", LABELS.categories : supports, items, affixes, legendaries). Réponse construite une fois par état des
  // données (révision du paquet, versions et nombres de lignes des tables, noms, patch), gardée gzippée en mémoire ;
  // ETag faible tiré de cet état : un If-None-Match juste répond 304 sans rien construire.
  function categoryDefs() {
    const ids = [...db.prepare('SELECT id FROM hub_tables ORDER BY id').all().map((t) => t.id), ...plannedIds()];
    const groups = groupsOf(ids).map((g) => ({ id: g.id, kind: 'group', en: g.en, fr: g.fr, ru: g.ru, zh: g.zh, ko: g.ko, icon: g.icon || null, desc: null, tables: g.tables }));
    const fine = (LABELS.categories || []).filter((c) => !groups.some((g) => g.id === c.id))
      .map((c) => ({ id: c.id, kind: 'game', en: c.en, fr: c.fr, ru: c.ru, zh: c.zh, ko: c.ko, icon: c.icon || null, desc: c.desc || null, tables: (c.tables || []).filter((t) => ids.includes(t)) }))
      .filter((c) => c.tables.length);
    return [...groups, ...fine];
  }
  const tablesState = () => db.prepare('SELECT id, version, row_count FROM hub_tables ORDER BY id').all().map((t) => `${t.id}:${t.version}:${t.row_count}`).join(',');
  function categories(lang) {
    const all = new Map(db.prepare('SELECT * FROM hub_tables').all().map((t) => [t.id, t]));
    return {
      lang, patch: patch(), revision: +metaGet('pack_rev', '0'),
      about: 'GET /api/data/v1/categories/{id} returns every table of a category with all its rows (no pagination). Optional: ?lang=en|fr|ru|zh|ko, ?tables=a,b (a subset of the category). ETag / If-None-Match -> 304.',
      _status: 'Each table has a status: "available" (rows published) or "coming-soon" (a reserved id, no rows yet, filled later). A category whose tables are all coming soon is "coming-soon" too.',
      categories: categoryDefs().map((c) => {
        const tables = c.tables.map((id) => { const t = all.get(id); return t ? { id, title: tr(LABELS.tables[id], lang) || t.title, status: 'available', rows: t.row_count, version: t.version } : { id, title: tr(LABELS.tables[id], lang) || id, description: tr((LABELS.tables[id] || {}).desc, lang), status: SOON, rows: 0, version: 0 }; });
        return { id: c.id, kind: c.kind, title: tr(c, lang) || c.id, description: tr(c.desc, lang), icon: c.icon,
          status: tables.every((t) => t.status === SOON) ? SOON : 'available',
          rows: tables.reduce((n, t) => n + t.rows, 0), tables, url: `/api/data/v1/categories/${c.id}` };
      }),
    };
  }
  const CAT_CACHE = new Map(); // clé -> { gz, etag }, état des données courant seulement
  let catState = '';
  const CAT_CACHE_BYTES = 64 * 1024 * 1024;
  function categoryPlan(id, q) {
    const c = categoryDefs().find((x) => x.id === id);
    if (!c) throw new HttpError(404, `unknown category "${String(id).slice(0, 40)}": see /api/data/v1/categories`);
    const lang = langOf(q);
    let tables = c.tables;
    const want = q.get('tables');
    if (want != null && want !== '') {
      const asked = [...new Set(want.split(',').map((s) => s.trim()).filter(Boolean))];
      const bad = asked.filter((t) => !c.tables.includes(t));
      if (bad.length) throw new HttpError(400, `not in category "${c.id}": ${bad.slice(0, 5).join(', ')} (its tables: ${c.tables.join(', ')})`);
      tables = c.tables.filter((t) => asked.includes(t));
    }
    const state = `img2|${patch()}|${metaGet('pack_rev', '0')}|${metaGet('names_hash', '')}|${tablesState()}`;
    if (state !== catState) { CAT_CACHE.clear(); catState = state; }
    const key = `${c.id}|${lang}|${tables.join(',')}`;
    const hash = require('crypto').createHash('sha1').update(`${state}|${key}`).digest('hex').slice(0, 20);
    return { c, lang, tables, key, etag: `W/"cat-${c.id}-${lang}-${hash}"`, hash };
  }
  function categoryBuild(plan) {
    const hit = CAT_CACHE.get(plan.key);
    if (hit && hit.etag === plan.etag) return hit;
    const { c, lang } = plan;
    const body = {
      format: 'tlicompanion-gamedata-category', formatVersion: 1,
      category: { id: c.id, kind: c.kind, title: tr(c, lang) || c.id, description: tr(c.desc, lang), status: c.tables.every((id) => !tableRow(id)) ? SOON : 'available' },
      lang, patch: patch(), revision: +metaGet('pack_rev', '0'), version: plan.hash,
      license: MANIFEST.license || 'CC0-1.0', homepage: `${SITE}/data`, namesNotice: NAMES.notice, credits: credits(),
      _values: 'Each row has the table kind and source unless its "values" map gives another kind/source for a path (dotted, [n] for array items).',
      tables: plan.tables.map((id) => {
        const t = tableRow(id);
        if (!t) { const { rows: count, ...meta } = plannedMeta(id, lang); return { ...meta, rowCount: count, rows: [] }; }
        const { rows: count, ...meta } = tableMeta(t, lang);
        const rows = db.prepare('SELECT id, data, meta, version FROM hub_rows WHERE tbl = ? ORDER BY rowid').all(id).map((r) => rowOut(t, r, lang));
        return { ...meta, rowCount: count, rows };
      }),
    };
    const out = { gz: zlib.gzipSync(Buffer.from(JSON.stringify(body)), { level: 6 }), etag: plan.etag };
    // Mémoire bornée : les plus anciennes réponses partent d'abord (Map garde l'ordre d'insertion).
    CAT_CACHE.delete(plan.key);
    CAT_CACHE.set(plan.key, out);
    let bytes = 0;
    for (const v of CAT_CACHE.values()) bytes += v.gz.length;
    for (const k of CAT_CACHE.keys()) { if (bytes <= CAT_CACHE_BYTES || CAT_CACHE.size <= 1) break; bytes -= CAT_CACHE.get(k).gz.length; CAT_CACHE.delete(k); }
    return out;
  }
  // Après un changement (avec le paquet) : les catégories en anglais, entières, prêtes avant la première demande.
  function prebuildCategories() {
    const none = new URLSearchParams();
    for (const c of categoryDefs()) categoryBuild(categoryPlan(c.id, none));
  }
  function serveCategory(req, res, id, q) {
    const plan = categoryPlan(id, q);
    const head = { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding',
      'Cache-Control': 'public, max-age=300', ETag: plan.etag, 'Access-Control-Expose-Headers': 'ETag' };
    const inm = String(req.headers['if-none-match'] || '');
    if (inm && (inm.trim() === '*' || inm.split(',').some((x) => x.trim().replace(/^W\//, '') === plan.etag.replace(/^W\//, '')))) {
      res.writeHead(304, head);
      res.end();
      return;
    }
    const built = categoryBuild(plan);
    const gz = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
    const data = gz ? built.gz : zlib.gunzipSync(built.gz);
    res.writeHead(200, { ...head, ...(gz ? { 'Content-Encoding': 'gzip' } : {}), 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  }

  function index(lang) {
    const pn = packName();
    const tables = db.prepare('SELECT * FROM hub_tables ORDER BY id').all().map((t) => tableMeta(t, lang));
    return {
      name: 'TLI Companion — Torchlight: Infinite game data', homepage: `${SITE}/data`, license: MANIFEST.license || 'CC0-1.0', patch: patch(), lang,
      about: 'Game data only (no prices, no player data). Every value has a stable id (table + row id + path), a kind (measured, estimate, game-file), a source and a history. Corrections are proposed on the site and accepted by validators; files are regenerated on each accepted change.',
      credits: credits(),
      names: { notice: NAMES.notice, languages: NAME_LANGS },
      kinds: Object.fromEntries(Object.entries(LABELS.kinds).map(([k, v]) => [k, { label: tr(v, lang), help: tr(v.help, lang) }])),
      fields: Object.fromEntries(Object.entries(LABELS.fields).map(([k, v]) => [k, { label: tr(v, lang), ...(v.unit ? { unit: v.unit } : {}) }])),
      groups: groupsOf(tables.map((t) => t.id)).map((g) => ({ id: g.id, title: tr(g, lang), icon: g.icon, tables: g.tables })),
      tables,
      pack: { latest: '/api/data/v1/download/pack.json', versioned: `/api/data/v1/download/${pn}`, revision: +metaGet('pack_rev', '0') },
      categories: { list: '/api/data/v1/categories', one: '/api/data/v1/categories/{id}' },
      // Tables réservées, sans données pour l'instant (pas dans tables : rien à télécharger).
      planned: plannedIds().map((id) => plannedMeta(id, lang)),
      plannedGroups: groupsOf(plannedIds()).map((g) => ({ id: g.id, title: tr(g, lang), icon: g.icon, tables: g.tables })),
      notPublished: { held: MANIFEST.held || [], excluded: MANIFEST.excluded || [] },
    };
  }
  // Ligne : id stable, name (nom en jeu dans la langue, ou null), names (toutes les langues connues), label (toujours lisible).
  function rowOut(t, r, lang = 'en') {
    const n = nameOf(t.id, r.id);
    const o = { id: r.id, label: labelOf(t.id, r.id, lang), name: nameIn(n, lang) };
    if (n) {
      o.names = namesOut(n);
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
    // Plusieurs mots : chacun doit être dans le nom ou le sous-titre (« hunting t1 » : nom + forme d'une tablette), après
    // les correspondances de la phrase entière.
    const words = low.split(/\s+/).filter(Boolean);
    const out = [];
    for (const x of NAME_INDEX) {
      if (tbl && x.tbl !== tbl) continue;
      const whole = x.low.includes(low);
      if (!whole && !(words.length > 1 && words.every((w) => x.low.includes(w)))) continue;
      out.push({ ...x, score: !whole ? 3 : NAME_LANGS.some((l) => x.n[l] && x.n[l].toLowerCase() === low) ? 0 : NAME_LANGS.some((l) => x.n[l] && x.n[l].toLowerCase().startsWith(low)) ? 1 : 2 });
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
          name: nameIn(x.n, lang), ...(x.n && x.n.sub ? { sub: x.n.sub } : {}), ...(x.n && x.n.icon ? { icon: x.n.icon } : {}),
          kind: t.kind, url: `/api/data/v1/tables/${x.tbl}/rows/${encodeURIComponent(x.id)}`, entity: entityLink(x.tbl, x.id) };
      }),
    };
  }
  // Textes en jeu (anglais) des numéros cités dans une ligne : texts (id d'affixe ou de palier -> « +90 Strength »),
  // stats (statId -> { t: « +{v} Strength », k: multiplicateur de la valeur, abs: valeur absolue }). Servis avec la notice des noms.
  function gameTexts(data, lang = 'en') {
    const texts = {};
    const stats = {};
    const T = NAMES.texts || {};
    const tags = {};
    const walk = (v) => {
      if (typeof v === 'number') {
        const k = String(v);
        if (T[k]) texts[k] = T[k];
        const st = statOf(k, lang); if (st) stats[k] = st;
        const tg = idName('tag', k); if (tg) tags[k] = lang !== 'en' && !tg[lang] && trName(tg.en, lang) ? { ...tg, [lang]: trName(tg.en, lang) } : tg;
      } else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
    };
    walk(data);
    return Object.keys(texts).length || Object.keys(stats).length || Object.keys(tags).length ? { texts, stats, tags, textsNotice: NAMES.notice } : {};
  }
  // Fiche complète d'une compétence (pierre ou support) : tli-game-names (type, tags, armes, niveau requis, mana, lignes
  // de stats, variantes), TOB (description, valeurs par niveau) et les lignes de dégâts du même nom dans les autres tables.
  const SKILL_TABLES = ['skill-stones', 'supports'];
  const DAMAGE_TABLES = ['skill-damage', 'attack-coefficients', 'direct-dot-curves'];
  function skillSheet(t, id, lang) {
    if (!SKILL_TABLES.includes(t.id)) return null;
    const sk = (NAMES.skills || {})[id];
    if (!sk) return null;
    const nm = (kind, x) => { const o = idName(kind, x); return o ? (o.community ? commIn(o, lang) : nameIn(o, lang)) : null; };
    const tagOf = (x) => ({ id: x, name: nm('tag', x) });
    const groupsOf = (gs) => (Array.isArray(gs) ? gs.map((g) => (Array.isArray(g) ? g : [g]).map(tagOf)) : undefined);
    const n = nameOf(t.id, id);
    const getRow = db.prepare('SELECT id, data FROM hub_rows WHERE tbl = ? AND id = ?');
    const damage = n ? NAME_INDEX.filter((x) => DAMAGE_TABLES.includes(x.tbl) && x.n.en === n.en).map((x) => {
      const r = getRow.get(x.tbl, x.id);
      return r ? { table: x.tbl, tableTitle: tr(LABELS.tables[x.tbl], lang) || x.tbl, id: x.id, sub: x.n.sub || null, data: JSON.parse(r.data) } : null;
    }).filter(Boolean) : [];
    // Description : celle des joueurs si acceptée, sinon le TOB sans le dernier bloc qui répète des lignes déjà dites.
    const cd = community().get(`desc:${id}`);
    const desc = cd ? { blocks: commIn(cd, lang).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), source: 'community', text: cd }
      : { blocks: dedupeDesc((sk.tob || {}).description), source: sk.tob && sk.tob.description ? 'tob' : null, text: null };
    const alts = (sk.alts || []).map((a) => {
      const tb = SKILL_TABLES.find((tt) => getRow.get(tt, a));
      return tb ? { id: a, table: tb, label: labelOf(tb, a, lang) } : null;
    }).filter(Boolean);
    return {
      ...sk,
      tags: (sk.tags || []).map(tagOf),
      ruleTags: sk.ruleTags ? sk.ruleTags.map(tagOf) : undefined,
      needs: groupsOf(sk.needs),
      excludes: groupsOf(sk.excludes),
      weapons: sk.weapons ? sk.weapons.map((w) => ({ id: w, name: nm('weapon', w) })) : undefined,
      tob: sk.tob ? { ...sk.tob, description: desc.blocks } : undefined,
      descSource: desc.source,
      descText: desc.text,
      alts,
      damage,
    };
  }
  // Corrections acceptées (ou annulées) d'une ligne, et combien attendent une vérification.
  function rowHistory(tbl, id) {
    const history = db.prepare(`SELECT c.*, p.kind pkind, p.source psource, p.reason preason, p.user_id proposer, p.tool ptool FROM hub_changes c LEFT JOIN hub_proposals p ON p.id = c.proposal_id
      WHERE c.tbl = ? AND c.row_id = ? AND c.status IN ('accepted', 'reverted') ORDER BY c.version, c.id`).all(tbl, id).map((c) => ({
      ...changeOut(c), kind: c.pkind || null, source: c.psource || null, reason: c.preason || c.comment || null, by: c.ptool || (c.proposer ? userName(c.proposer) : null), ...(c.ptool ? { api: true } : {}), revertOf: c.revert_of || null,
    }));
    const pending = db.prepare("SELECT COUNT(*) n FROM hub_changes WHERE tbl = ? AND row_id = ? AND status = 'pending'").get(tbl, id).n;
    return { history, pending };
  }
  function rowDetail(t, id, lang = 'en') {
    const r = db.prepare('SELECT id, data, meta, version FROM hub_rows WHERE tbl = ? AND id = ?').get(t.id, id);
    if (!r) throw new HttpError(404, 'unknown row');
    const { history: hist, pending } = rowHistory(t.id, id);
    const imp = db.prepare("SELECT version, note, at FROM hub_versions WHERE tbl = ? AND action = 'import' ORDER BY version LIMIT 1").get(t.id);
    const meta = tableMeta(t, lang);
    return { table: meta, ...rowOut(t, r, lang), kind: t.kind, kindLabel: meta.kindLabel, kindHelp: meta.kindHelp, source: meta.source,
      imported: imp ? { version: imp.version, note: imp.note, at: imp.at } : null, history: hist, pendingChanges: pending, namesNotice: nameOf(t.id, id) ? NAMES.notice : null,
      ...gameTexts(t.id === COMMUNITY ? {} : JSON.parse(r.data), lang),
      skill: skillSheet(t, id, lang) || undefined,
      // Même nom dans les autres tables (la compétence et ses dégâts par niveau…).
      related: (() => { const n = nameOf(t.id, id); if (!n) return []; return NAME_INDEX.filter((x) => x.n.en === n.en && !(x.tbl === t.id && x.id === id)).slice(0, 12)
        .map((x) => ({ table: x.tbl, tableTitle: tr(LABELS.tables[x.tbl], lang) || x.tbl, id: x.id, label: labelOf(x.tbl, x.id, lang), ...(x.n.sub ? { sub: x.n.sub } : {}) })); })(),
      // Fiche fusionnée de la chose du jeu (compétence, légendaire…) qui contient cette ligne : /api/data/v1/entities/…
      entity: entityLink(t.id, id) };
  }
  // ---------- Fiches fusionnées : une par chose du jeu (datahub-entities.js) ----------
  const Entities = require('./datahub-entities')({
    db, HttpError, names: () => NAMES, LABELS, nameIn, namesOut, idName, statOf, commIn, skillSheet, tableRow, rowHistory, NAME_LANGS: LANGS, trMap, communityOf: (row) => community().get(row) || null,
    kindLabel: (k, lang) => tr(LABELS.kinds[k], lang) || k,
    versionKey: () => `${metaGet('names_hash', '')}|${NAMES.tables ? Object.keys(NAMES.tables).length : 0}|${db.prepare('SELECT id, version FROM hub_tables ORDER BY id').all().map((t) => t.id + ':' + t.version).join(',')}`,
  });
  function entityLink(tbl, id) {
    try { const e = Entities.entityOf(tbl, id); return e ? { ...e, url: `/api/data/v1/entities/${e.kind}/${encodeURIComponent(e.id)}` } : null; } catch { return null; }
  }
  // ---------- Écriture par l'API : propositions d'un outil (clé data ou both), relues comme celles du site ----------
  // POST /api/data/v1/proposals { items: [...] } (ou un seul item) : chaque item devient une proposition en attente.
  // Rien n'est appliqué sans un validateur. Types d'item :
  //   value       { table, row, path, value }                       une valeur d'une ligne (comme le ✎ du site)
  //   measured    { table, row, path, value, url?, patch? }         la même, mesurée en jeu (kind = measured)
  //   name        { id: "tag:6001180" | "stat:…" | "weapon:…" | "buff:…", names: { en, fr?, ru?, zh?, ko? } }
  //   description { skill: 1110, text: { en, fr?, … } }
  // Champs communs : source (obligatoire : d'où vient la valeur), reason, kind (measured | estimate | game-file), url, patch.
  const API_MAX_ITEMS = 200;
  const ITEM_TYPES = ['value', 'measured', 'name', 'description'];
  const ITEM_FIELDS = {
    value: ['table', 'row', 'path', 'value'], measured: ['table', 'row', 'path', 'value'], name: ['id', 'names'], description: ['skill', 'text'],
  };
  const COMMON_FIELDS = ['type', 'source', 'reason', 'kind', 'url', 'patch'];
  const keyInfo = (id) => db.prepare('SELECT id, user_id, tool FROM api_keys WHERE id = ?').get(id);
  function needKey(req) {
    const id = apiKeyOf(req);
    if (id == null) throw new HttpError(401, 'api key required to send corrections: Authorization: Bearer <key> with the "data" right (request one, or ask an admin to add this right to your key, on https://tlicompanion.com/api)');
    const k = keyInfo(id);
    if (!k) throw new HttpError(401, 'invalid or revoked api key');
    return k;
  }
  // Une valeur envoyée doit avoir le type de la valeur actuelle (nombre, texte, oui/non, liste, objet) et une taille raisonnable.
  function checkType(cur, v) {
    const kind = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x);
    if (cur !== undefined && kind(cur) !== 'null' && kind(v) !== kind(cur)) throw new HttpError(400, `value: expected ${kind(cur)}, got ${kind(v)}`);
    if (typeof v === 'number' && !Number.isFinite(v)) throw new HttpError(400, 'value: not a finite number');
    if (typeof v === 'string' && v.length > 2000) throw new HttpError(400, 'value: at most 2000 characters');
    if (v && typeof v === 'object' && JSON.stringify(v).length > 20000) throw new HttpError(400, 'value: at most 20 KB of JSON');
  }
  function apiItem(it, k, batch = null) {
    if (!isObj(it)) throw new HttpError(400, 'each item must be an object');
    const type = it.type == null ? (it.id != null && it.names ? 'name' : it.skill != null ? 'description' : 'value') : String(it.type);
    if (!ITEM_TYPES.includes(type)) throw new HttpError(400, `type: one of ${ITEM_TYPES.join(', ')}`);
    const allowed = new Set([...COMMON_FIELDS, ...ITEM_FIELDS[type]]);
    const unknown = Object.keys(it).filter((x) => !allowed.has(x));
    if (unknown.length) throw new HttpError(400, `unknown field(s) for a "${type}" item: ${unknown.slice(0, 5).join(', ')}`);
    const kind = type === 'measured' ? 'measured' : String(it.kind || 'measured');
    if (!KINDS.includes(kind)) throw new HttpError(400, `kind: one of ${KINDS.join(', ')}`);
    const source = cleanText(it.source, 300);
    if (source.length < 3) throw new HttpError(400, 'source required: where the value comes from (in-game test, screenshot, game file…)');
    let url = null;
    if (it.url != null && it.url !== '') {
      url = cleanText(it.url, 300);
      if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new HttpError(400, 'url: an http(s) link');
    }
    let gamePatch = null;
    if (it.patch != null && it.patch !== '') {
      gamePatch = cleanText(it.patch, 24);
      if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,23}$/.test(gamePatch)) throw new HttpError(400, 'patch: a game version such as SS14 or 1.4.2');
    }
    const reason = cleanText(it.reason, 1000) || `Sent by ${k.tool} through the API`;
    let t;
    let changes;
    if (type === 'name' || type === 'description') {
      t = tableRow(COMMUNITY);
      const row = type === 'name' ? String(it.id || '') : `desc:${String(it.skill == null ? '' : it.skill)}`;
      if (type === 'name' && !/^(tag|stat|weapon|buff):/.test(row)) throw new HttpError(400, 'id: tag:<id>, stat:<id>, weapon:<id> or buff:<id>');
      const text = type === 'name' ? it.names : it.text;
      if (!isObj(text)) throw new HttpError(400, `${type === 'name' ? 'names' : 'text'}: an object { "en": "…", "fr"?: "…" }`);
      const extra = Object.keys(text).filter((l) => !COMM_LANGS.includes(l));
      if (extra.length) throw new HttpError(400, `languages: ${COMM_LANGS.join(', ')} (not ${extra.slice(0, 3).join(', ')})`);
      changes = communityChange({ row, value: text });
    } else {
      if (it.table === TRANS) throw new HttpError(400, 'translations are sent from the site, not through the API');
      if (it.table === COMMUNITY) throw new HttpError(400, 'names and descriptions: use a "name" or "description" item');
      t = needTable(it.table);
      if (it.row == null || it.path == null || !('value' in it)) throw new HttpError(400, 'row, path and value are required');
      const p = Array.isArray(it.path) ? it.path : String(it.path).split('.').filter(Boolean).map((x) => (/^\d+$/.test(x) ? +x : x));
      if (!p.length || p.length > 12 || p.some((x) => !(typeof x === 'string' ? x.length <= 80 : Number.isInteger(x) && x >= 0))) throw new HttpError(400, 'path: e.g. "levels.3.effectiveness" or ["levels", 3, "effectiveness"]');
      const live = db.prepare('SELECT data FROM hub_rows WHERE tbl = ? AND id = ?').get(t.id, String(it.row));
      if (live) checkType(getAt(JSON.parse(live.data), p), it.value);
      changes = proposalChanges(t, { row: String(it.row), path: p, value: it.value });
    }
    const c = changes[0];
    // Même changement déjà en attente : on rend la proposition existante au lieu d'en créer une autre.
    const dup = db.prepare("SELECT proposal_id FROM hub_changes WHERE tbl = ? AND row_id = ? AND path = ? AND new = ? AND status = 'pending' ORDER BY id LIMIT 1")
      .get(t.id, c.row, JSON.stringify(c.path), JSON.stringify(c.new));
    if (dup) return { id: dup.proposal_id, status: 'pending', duplicate: true };
    const id = createProposal({ userId: k.user_id, tbl: t.id, kind, source, reason, base: t.version, apiKeyId: k.id, tool: k.tool, url, gamePatch, batch }, changes);
    return { id, status: 'pending' };
  }
  // État lisible d'une proposition d'outil : pending, accepted, refused, withdrawn ou reverted, et la note du validateur.
  function apiProposal(p) {
    const o = proposalOut(p, 50);
    const st = o.changes.map((c) => c.status);
    const state = p.status === 'pending' ? 'pending' : st.includes('accepted') ? 'accepted' : st.includes('reverted') ? 'reverted' : st.includes('rejected') ? 'refused' : 'withdrawn';
    return { id: o.id, status: state, table: o.table, kind: o.kind, source: o.source, reason: o.reason, url: o.url || null, patch: o.patch || null, createdAt: new Date(o.createdAt).toISOString(),
      changes: o.changes.map((c) => ({ row: c.row, path: c.path, old: c.old, new: c.new, status: c.status === 'rejected' ? 'refused' : c.status, note: c.comment, reviewer: c.reviewer, decidedAt: c.decidedAt ? new Date(c.decidedAt).toISOString() : null, version: c.version })) };
  }
  async function writeApi(req, p, q) {
    rateLimit('data:' + clientIp(req), 120, 60000);
    const k = needKey(req);
    let m;
    if (p === '/api/data/v1/proposals' && req.method === 'POST') {
      rateLimit('data-write:' + k.id, 60, 3600000);
      const body = await readJson(req, 2 * 1024 * 1024);
      const items = Array.isArray(body) ? body : Array.isArray(body.items) ? body.items : [body];
      if (!items.length) throw new HttpError(400, 'items: at least one');
      if (items.length > API_MAX_ITEMS) throw new HttpError(413, `at most ${API_MAX_ITEMS} items per request`);
      const batch = `b-${require('crypto').randomBytes(6).toString('hex')}`;
      const results = items.map((it, index) => {
        try { return { index, ok: true, ...tx(() => apiItem(it, k, batch)) }; } catch (e) { if (!e.status) throw e; return { index, ok: false, status: 'rejected', error: e.message }; }
      });
      const created = results.filter((r) => r.ok && !r.duplicate).length;
      if (created) audit(k.user_id, 'api-propose', null, { key: k.id, created });
      return { accepted: results.filter((r) => r.ok).length, rejected: results.filter((r) => !r.ok).length, results,
        note: 'Every proposal is reviewed by a validator before it changes the data. Follow them with GET /api/data/v1/proposals?mine=1.' };
    }
    if (p === '/api/data/v1/proposals' && req.method === 'GET') {
      const limit = Math.min(100, Math.max(1, +q.get('limit') || 50));
      const before = +q.get('before') || Number.MAX_SAFE_INTEGER;
      const status = q.get('status');
      const list = db.prepare('SELECT * FROM hub_proposals WHERE api_key_id = ? AND id < ? ORDER BY id DESC LIMIT ?').all(k.id, before, limit).map(apiProposal);
      return { proposals: status ? list.filter((x) => x.status === status) : list, ...(list.length === limit ? { next: `/api/data/v1/proposals?mine=1&before=${list[list.length - 1].id}` } : {}) };
    }
    if ((m = /^\/api\/data\/v1\/proposals\/(\d+)$/.exec(p))) {
      // Lecture de toute proposition par son id (un doublon peut renvoyer celle d'un autre) ; retrait des siennes seulement.
      const pr = db.prepare('SELECT * FROM hub_proposals WHERE id = ?').get(+m[1]);
      if (!pr) throw new HttpError(404, 'unknown proposal');
      if (req.method === 'GET') return apiProposal(pr);
      if (req.method === 'DELETE') {
        if (pr.api_key_id !== k.id) throw new HttpError(404, 'unknown proposal (only the proposals sent with this key can be withdrawn)');
        if (pr.status !== 'pending') throw new HttpError(409, 'this proposal is no longer pending');
        tx(() => {
          db.prepare("UPDATE hub_changes SET status = 'withdrawn', decided_at = ? WHERE proposal_id = ? AND status = 'pending'").run(Date.now(), pr.id);
          closeIfDone(pr.id);
          audit(k.user_id, 'withdraw', pr.tbl, { proposal: pr.id, key: k.id });
        });
        return apiProposal(db.prepare('SELECT * FROM hub_proposals WHERE id = ?').get(pr.id));
      }
    }
    throw new HttpError(405, 'method not allowed here');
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
      // Propositions d'un outil (clé obligatoire) : lecture et écriture, réponse jamais mise en cache.
      const pw = url.pathname.replace(/\/+$/, '');
      if (/^\/api\/data\/v1\/proposals(\/\d+)?$/.test(pw)) {
        const out = (status, body) => { res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
        writeApi(req, pw, url.searchParams).then((body) => out(200, body), (e) => {
          if (!e.status) console.error(new Date().toISOString(), 'data api write', pw, e);
          out(e.status || 500, { error: e.status ? e.message : 'server error' });
        });
        return true;
      }
      // Résolution groupée (noms, lignes d'affixe -> fiches) : POST en lecture seule, sans clé, même limite par IP.
      if (pw === '/api/data/v1/resolve' && req.method === 'POST') {
        rateLimit('data:' + clientIp(req), 120, 60000);
        const out = (status, body) => { res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
        readJson(req, 256 * 1024).then((b) => out(200, Entities.resolve(b))).catch((e) => {
          if (!e.status) console.error(new Date().toISOString(), 'data api resolve', e);
          out(e.status || 500, { error: e.status ? e.message : 'server error' });
        });
        return true;
      }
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
      // Contenu entier d'une catégorie : gros comme un téléchargement, même limite.
      if ((m = /^\/api\/data\/v1\/categories\/([a-z0-9-]{1,40})$/.exec(p))) {
        rateLimit('data-dl:' + clientIp(req), 30, 60000);
        serveCategory(req, res, m[1], url.searchParams);
        return true;
      }
      if (/^\/api\/data\/v1\/categories\//.test(p)) throw new HttpError(404, 'unknown category: see /api/data/v1/categories');
      rateLimit('data:' + clientIp(req), 120, 60000);
      let body;
      if (p === '/api/data/v1') body = index(langOf(url.searchParams));
      else if (p === '/api/data/v1/categories') body = categories(langOf(url.searchParams));
      else if (p === '/api/data/v1/search') body = search(url.searchParams);
      else if (p === '/api/data/v1/entities') body = Entities.kinds(langOf(url.searchParams));
      else if (p === '/api/data/v1/hero-trees') body = Entities.heroTrees(langOf(url.searchParams));
      else if (p === '/api/data/v1/entities/search') body = Entities.search(url.searchParams, langOf(url.searchParams));
      else if ((m = /^\/api\/data\/v1\/entities\/([a-z-]{1,20})$/.exec(p))) body = Entities.list(m[1], url.searchParams, langOf(url.searchParams));
      else if ((m = /^\/api\/data\/v1\/entities\/([a-z-]{1,20})\/([^/]{1,80})$/.exec(p))) {
        let id;
        try { id = decodeURIComponent(m[2]); } catch { throw new HttpError(400, 'bad id'); }
        body = Entities.entity(m[1], id, langOf(url.searchParams));
      }
      else if ((m = /^\/api\/data\/v1\/tables\/([a-z0-9-]{1,40})$/.exec(p))) body = rows(needTable(m[1]), url.searchParams);
      else if ((m = /^\/api\/data\/v1\/tables\/([a-z0-9-]{1,40})\/rows\/([^/]{1,200})$/.exec(p))) {
        let id;
        try { id = decodeURIComponent(m[2]); } catch { throw new HttpError(400, 'bad row id'); }
        body = rowDetail(needTable(m[1]), id, langOf(url.searchParams));
      } else if (p === '/api/data/v1/changes') body = changesPage(url.searchParams);
      else if (p === '/api/data/v1/changes/groups') body = changeGroups(url.searchParams);
      else if (p === '/api/data/v1/changes/facets') body = changeFacets();
      else throw new HttpError(404, 'unknown route: see /api/data/v1');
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
  // ---------- Page /data pré-remplie par le serveur ----------
  // Le contenu principal (fiche, liste, accueil) arrive dans le HTML : Google l'indexe et personne ne voit de page vide
  // pendant les appels à l'API ; data.js le remplace ensuite par la page complète (filtres, curseur, courbes…).
  const h = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cut = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
  const dataHref = (k, id) => `/data?k=${encodeURIComponent(k)}${id != null ? `&id=${encodeURIComponent(id)}` : ''}`;
  let BD = { at: 0, fx: new Map() };
  function traitFx(id) {
    const f = path.join(__dirname, 'public', 'builddata.json');
    try {
      const st = fs.statSync(f);
      if (st.mtimeMs !== BD.at) {
        const fx = new Map();
        for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).heroes || []) for (const t of x.traits || []) fx.set(String(t.id), (t.effects || []).filter((l) => !/\$\(|function\s*\(/.test(l)));
        BD = { at: st.mtimeMs, fx };
      }
    } catch { /* pas de builddata */ }
    return BD.fx.get(String(id)) || [];
  }
  // Mêmes tables, pastilles et barres que data.js (dataTable, nameCell, tagChip) : la page ne saute pas quand il prend le relais.
  const num = (v) => Number(v || 0).toLocaleString('en-US');
  const EL = new Set(['fire', 'cold', 'lightning', 'erosion', 'physical']);
  const tagA = (name, key) => `<span class="dx-tag${EL.has(key) ? ` el-${key} tg tg-${key}` : ''}">${h(name)}</span>`;
  const typeA = (label, key) => `<span class="dx-type t-${h(key || 'x')}">${h(label)}</span>`;
  const nameA = (href, icon, name, sub) => `<span class="dx-name">${icon ? `<img src="${h(icon)}" alt="" loading="lazy">` : '<span class="dx-nopic"></span>'}<span><a href="${h(href)}">${h(name)}</a>${sub ? ` <span class="dx-sub">${h(sub)}</span>` : ''}</span></span>`;
  const pillA = (href, label, n, on) => `<a class="dx-pill${on ? ' on' : ''}" href="${h(href)}">${h(label)}${n != null ? ` <span>${num(n)}</span>` : ''}</a>`;
  const searchA = (ph, small) => `<label class="dx-search${small ? ' small' : ''}"><span class="dx-search-ic"></span><input type="search" placeholder="${h(ph)}" aria-label="${h(ph)}" disabled></label>`;
  const tableA = (cls, cols, items) => `<div class="dx-dtwrap"><table class="dx-dt ${cls}"><thead><tr>${cols.map((c) => `<th class="${c[1]}">${h(c[0])}</th>`).join('')}</tr></thead><tbody>${items.map((it) => `<tr>${cols.map((c) => `<td class="${c[1]}">${c[2](it)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  // Accueil de /data (public/data-home.js) : des légendaires et des compétences à lire, d'autres chaque jour, les héros,
  // les dieux, des pactspirits et les catégories. Refait quand le jour ou les données changent.
  const HOME_N = 10;
  const homeCache = new Map();
  function homeData(lang) {
    const day = Math.floor(Date.now() / 86400000);
    const key = `${day}|${metaGet('pack_rev', '0')}|${tableRow(TRANS).version}`;
    const hit = homeCache.get(lang);
    if (hit && hit.key === key) return hit.data;
    const list = (k, p = {}) => Entities.list(k, new URLSearchParams({ limit: '100', ...p }), lang);
    const every = (k, p) => { const out = []; for (let o = 0; o < 2000; o += 100) { const r = list(k, { ...p, offset: String(o) }); out.push(...r.items); if (out.length >= r.total || !r.items.length) break; } return out; };
    // Ordre fixe mais mélangé ; chaque jour avance de n fiches dans cette liste. ok : la fiche a de quoi être lue.
    const pick = (items, n, ok) => {
      const mixed = items.filter((x) => x.icon && !x.gaps).map((x) => [require('crypto').createHash('md5').update(`${x.kind}${x.id}`).digest('hex'), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
      const out = [];
      for (let i = 0; i < mixed.length && out.length < n; i++) { const x = ok(mixed[(day * n + i) % mixed.length]); if (x) out.push(x); }
      return out;
    };
    const legendary = pick(every('legendary'), HOME_N, (x) => {
      const lines = ((Entities.entity('legendary', x.id, lang).sections || [])[0] || { items: [] }).items.map((l) => l.text);
      return lines.length >= 3 ? { id: x.id, name: x.name, icon: x.icon, sub: String(x.sub || '').split(' · ').join(', '), lines: lines.slice(0, 5) } : null;
    });
    const skill = pick(every('skill', { type: 'active' }), HOME_N, (x) => {
      const b = ((Entities.entity('skill', x.id, lang).description || {}).blocks || [])[0];
      const text = String(b || '').split('\n').filter((l) => l.trim());
      return text.join(' ').length >= 80 ? { id: x.id, name: x.name, icon: x.icon, tags: (x.tags || []).slice(0, 5), tagKeys: (x.tagKeys || []).slice(0, 5), text: text.slice(0, 4) } : null;
    });
    let trees = [];
    try { trees = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'builddata.json'), 'utf8')).trees || []; } catch { /* pas de builddata */ }
    const local = (u) => String(u || '').replace('https://cdn.tlidb.com/', '/tlidb/');
    const flat = (t) => String(t).toLowerCase().replace(/-/g, ' '); // « STR Boots » et « Str Boots » : un seul lien
    const cat = (k) => (list(k, { limit: '1' }).cats || []).map((c) => ({ id: c.id, label: c.label, icon: c.icon || null, count: c.count }));
    const data = {
      kinds: Entities.kinds(lang).kinds.map((k) => ({ id: k.id, title: k.title, count: k.count, shown: k.shown })),
      heroes: (Entities.heroTrees(lang).heroes || []).filter((x) => x.portrait && x.trees.length && x.trees[0].id != null).map((x) => ({ name: x.name.split(' ').pop(), title: x.name.split(' ').slice(0, -1).join(' '), portrait: x.portrait, tree: x.trees[0].id })),
      legendary, skill,
      gods: trees.filter((t) => t.god).map((g) => ({ slug: g.slug, name: g.name, icon: local(g.icon), about: (g.about || [])[1] || '', classes: trees.filter((t) => t.parent === g.name).map((t) => ({ slug: t.slug, name: t.name })) })),
      pacts: pick(every('pactspirit'), 14, (x) => ({ id: x.id, name: x.name, icon: x.icon })),
      cats: { goods: cat('goods'), affix: cat('affix'), item: (list('item', { limit: '1' }).types || []).filter((t, i, all) => all.findIndex((x) => flat(x.label) === flat(t.label)) === i).map((t) => ({ id: t.id, label: t.label, count: t.count, type: true })) },
      systems: list('system').items.map((x) => ({ id: x.id, name: x.name, icon: x.icon || null })),
    };
    homeCache.set(lang, { key, data });
    return data;
  }
  route('GET', /^\/api\/datahub\/nav$/, (req, url) => { rateLimit('datahub-nav:' + clientIp(req), 240, 60000); return Entities.nav(langOf(url.searchParams)); });
  route('GET', /^\/api\/datahub\/home$/, (req, url) => { rateLimit('datahub-home:' + clientIp(req), 120, 60000); return homeData(langOf(url.searchParams)); });
  // Colonnes d'une liste de fiches : celles d'entCols (data.js), dans le même ordre.
  const entTable = (items) => {
    const stats = [...new Set(items.filter((c) => c.stat).map((c) => c.stat.label))];
    return tableA('', [
      ['Name', '', (c) => nameA(dataHref(c.kind, c.id), c.icon, c.name, String(c.sub || '').split(' · ').filter((x) => x !== c.type).join(', '))],
      ...(items.some((c) => c.type) ? [['Type', 'hide-sm', (c) => (c.kind === 'skill' && c.type ? typeA(c.type, c.typeKey) : h(c.type || ''))]] : []),
      ...(items.some((c) => (c.tags || []).length) ? [['Tags', 'hide-sm', (c) => `<span class="dx-tagcell">${(c.tags || []).slice(0, 5).map((t, i) => tagA(t, (c.tagKeys || [])[i])).join('')}</span>`]] : []),
      ...(stats.length ? [[stats.length === 1 ? stats[0] : 'Value', 'n', (c) => (c.stat ? h(c.stat.value) : '')]] : []),
    ], items);
  };
  function prerender(q) {
    const lang = langOf(q);
    const k = q.get('k');
    const id = q.get('id');
    const home = `<nav class="dx-crumbs"><a href="/data">Game data</a>`;
    if (k && id) {
      const e = Entities.entity(k, id, lang);
      const blocks = ((e.description && e.description.blocks) || []).map((b) => b.split('\n').filter((l) => l.trim()));
      if (k === 'hero-trait') { const fx = traitFx(e.id); if (fx.length) blocks.push(fx); }
      const text = blocks.flat().join(' ');
      const title = `${e.name} — ${e.kindTitle} — Torchlight: Infinite — TLI Companion`;
      const desc = cut(`${e.name} (${e.kindTitle}${e.type ? `, ${e.type}` : ''}) in Torchlight: Infinite. ${text}`, 158);
      const others = Object.entries(e.names || {}).filter(([, v]) => v && v !== e.name);
      const html = `${home} <span aria-hidden="true">/</span> <a href="${h(dataHref(k))}">${h((Entities.kinds(lang).kinds.find((x) => x.id === k) || { title: e.kindTitle }).title)}</a> <span aria-hidden="true">/</span> <span class="dx-here">${h(e.name)}</span></nav>
<section class="dx-ehead"><div class="dx-eicon">${e.icon ? `<img class="dx-bigpic" src="${h(e.icon)}" alt="${h(e.name)}">` : ''}</div><div class="dx-etitle"><p class="dx-kicker">${h(e.kindTitle)}${e.type && k !== 'skill' ? `, ${h(e.type)}` : ''}</p><h1>${h(e.name)}</h1>${others.length ? `<p class="dx-other">${others.map(([l, v]) => `<span lang="${h(l)}">${h(v)}</span>`).join('')}</p>` : ''}<div class="dx-badges">${k === 'skill' && e.type ? typeA(e.type, e.typeKey) : ''}${(e.tags || []).map((t) => tagA(t.name, t.key)).join('')}</div></div></section>
<div class="dx-cols"><div class="dx-main">${blocks.length ? `<section class="card dx-descard"><h2>Description</h2>${blocks.map((b) => `<div class="dx-dblock">${b.map((l) => `<p>${h(l)}</p>`).join('')}</div>`).join('')}</section>` : ''}
${(e.sections || []).map((sec) => `<section class="card dx-sec"><h2>${h(sec.title)}</h2><ul class="dx-lines">${sec.items.map((it) => `<li>${h(it.text)}</li>`).join('')}</ul></section>`).join('')}
${(e.links || []).map((l) => `<section class="dx-linkgroup"><h2>${h(l.title)}</h2>${entTable(l.items)}</section>`).join('')}</div>
<aside class="dx-side">${(e.facts || []).length ? `<section class="card"><h2>Details</h2><dl class="dx-facts-dl">${e.facts.map((f) => `<dt>${h(f.label)}</dt><dd>${h(f.chips ? f.chips.join(', ') : f.value)}</dd>`).join('')}</dl></section>` : ''}</aside></div>`;
      return { title, desc, html, canon: dataHref(k, e.id), image: e.icon || null };
    }
    if (k && !['hero-trait', 'talent'].includes(k) || (k && q.get('all'))) {
      // Mêmes filtres que la page (catégorie, type, recherche) : le HTML montre déjà ce que data.js va afficher.
      const lq = new URLSearchParams({ limit: '48', lines: '1' });
      for (const p of ['q', 'cat', 'slot', 'type', 'pos', 'tag', 'missing', 'tr']) if (q.get(p)) lq.set(p, q.get(p));
      const r = Entities.list(k, lq, lang);
      const C = r.cats;
      const cur = C && C.find((g) => g.id === r.cat);
      const title = `${cur ? `${cur.label} — ` : ''}${r.title} — Torchlight: Infinite game data — TLI Companion`;
      // Objets et monnaies sans catégorie ni recherche : les tuiles des catégories, pas la liste à plat.
      const landing = C && !r.cat && !q.get('q') && !q.get('missing') && !q.get('tr') && !r.pos;
      const typeL = k === 'skill' && q.get('type') ? ((r.types || []).find((t) => t.id === q.get('type')) || {}).label : null;
      const self = (extra) => `${dataHref(k)}${extra}`;
      const catQ = cur ? `&cat=${encodeURIComponent(cur.id)}` : '';
      const types = r.types || [];
      const type = q.get('type') || '';
      const body = landing
        ? `<p class="dx-foot">Pick a category, or search every ${k === 'affix' ? 'affix' : 'item'} above.</p>${DataLists.cats(k, C)}`
        : `${C ? `<div class="dx-pills dx-catpills${k === 'goods' ? ' dx-inmenu' : ''}">${pillA(self(''), 'All categories', null, !cur)}${C.filter((g) => g.count || g === cur).map((g) => pillA(self(`&cat=${encodeURIComponent(g.id)}`), g.label, g.count, g === cur)).join('')}</div>` : ''}${r.slots ? `<div class="dx-pills dx-slots">${pillA(self(''), 'All', null, !r.slot)}${r.slots.map((t) => pillA(self(`&slot=${encodeURIComponent(t.id)}`), t.label, t.count, t.id === r.slot)).join('')}</div>` : ''}${types.length > 1 && (!C || cur) && (!r.slots || r.slot) ? `<div class="dx-pills dx-subtypes${k === 'skill' ? ' dx-inmenu' : ''}">${pillA(self(catQ), 'All', null, !type)}${types.map((t) => pillA(self(`${catQ}&type=${encodeURIComponent(t.id)}`), t.label, t.count, t.id === type)).join('')}</div>` : ''}${(r.tags || []).length ? `<div class="dx-tagbar"><span class="muted small">Tags</span> ${r.tags.slice(0, 14).map((t) => `<a class="dx-tag${EL.has(t.key) ? ` el-${t.key} tg tg-${t.key}` : ''}" href="${h(self(`&tag=${encodeURIComponent(t.id)}`))}">${h(t.name)} <span>${num(t.count)}</span></a>`).join('')}</div>` : ''}<p class="dx-foot"><span class="num">${num(r.items.length)} of ${num(r.total)}</span></p>${DataLists.CARDS.has(k) ? DataLists.cards(r.items, { types, grouped: DataLists.GROUPED.has(k) && !q.get('q') && !type, lang }) : entTable(r.items)}`;
      const html = `${home} <span aria-hidden="true">/</span> ${cur ? `<a href="${h(dataHref(k))}">${h(r.title)}</a> <span aria-hidden="true">/</span> <span class="dx-here">${h(cur.label)}</span>` : typeL ? `<a href="${h(dataHref(k))}">${h(r.title)}</a> <span aria-hidden="true">/</span> <span class="dx-here">${h(typeL)}</span>` : `<span class="dx-here">${h(r.title)}</span>`}</nav>
<section class="pagehead dx-listhead"><h1>${h(cur ? (k === 'affix' ? `${r.title}: ${cur.label}` : cur.label) : typeL ? `${r.title}: ${typeL}` : r.title)}</h1></section>
<div class="dx-toolbar">${searchA(`Search in ${r.title.toLowerCase()}…`, true)}</div>
${body}`;
      return { title, desc: cut(`${r.description || r.title} ${r.total} entries, free API.`, 158), html, canon: dataHref(k) + (cur ? `&cat=${encodeURIComponent(cur.id)}` : '') };
    }
    if (!k) {
      const K = Entities.kinds(lang).kinds;
      const n = (v) => `<span class="num">${h(v)}</span>`;
      const html = `<section class="dx-home"><h1>Torchlight: Infinite game data</h1>
<p class="dx-facts">${n(num(K.reduce((a, x) => a + x.count, 0)))} entries in ${n(K.length)} categories, patch ${n(patch())}. Free to reuse (CC0).</p>
${searchA('Search a skill, a legendary, a talent… e.g. Chain Lightning')}
<p class="dx-try">Try ${['Chain Lightning', 'Hammer of Ash', 'Frost Nova', 'Ring'].map((x) => `<a href="/data?q=${encodeURIComponent(x)}">${h(x)}</a>`).join('')}</p></section>
<div id="dxCats" class="hm">${DataHome.render(homeData(lang), { lang })}</div>`;
      return { title: null, desc: null, html, canon: '/data' };
    }
    return null;
  }
  let PAGE = { at: 0, html: '' };
  function servePage(req, res, url) {
    const f = path.join(__dirname, 'public', 'data.html');
    const st = fs.statSync(f);
    if (st.mtimeMs !== PAGE.at) PAGE = { at: st.mtimeMs, html: fs.readFileSync(f, 'utf8') };
    let out = PAGE.html;
    let pr = null;
    try { pr = url.pathname === '/data' ? prerender(url.searchParams) : null; } catch { pr = null; } // fiche inconnue : la page fait son message
    if (pr) {
      if (pr.title) out = out.replace(/<title>[^<]*<\/title>/, `<title>${h(pr.title)}</title>`);
      if (pr.desc) out = out.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${h(pr.desc)}">`);
      const t = pr.title || 'TLI Companion — Game data';
      out = out.replace('</head>', `<link rel="canonical" href="${h(SITE + pr.canon)}">\n<meta property="og:title" content="${h(t)}">\n${pr.desc ? `<meta property="og:description" content="${h(pr.desc)}">\n` : ''}${pr.image ? `<meta property="og:image" content="${h(/^https?:/.test(pr.image) ? pr.image : SITE + pr.image)}">\n` : ''}</head>`);
      out = out.replace('<main id="content"></main>', `<main id="content"><div class="dx-ssr" data-lang="${h(langOf(url.searchParams))}">${pr.html}</div></main>`);
    }
    // Menu de gauche : sur l'accueil et toutes les pages d'un genre (?k=), pas sur les tables brutes.
    const q = url.searchParams;
    if (url.pathname === '/data' && (Entities.KINDS.includes(q.get('k')) || (!q.get('k') && !q.get('t')))) {
      const lang = langOf(q);
      out = out.replace('<div class="dx-shell"><nav id="dxNav" class="dl-nav" hidden></nav>', `<div class="dx-shell has-nav"><nav id="dxNav" class="dl-nav" data-lang="${h(lang)}">${DataLists.menu(Entities.nav(lang), { kind: q.get('k'), cat: q.get('cat'), type: q.get('type'), id: q.get('id') }, { lang })}</nav>`);
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : out);
  }
  // Plan du site des données : chaque fiche, les arbres des héros et des talents.
  let SMAP = { key: null, xml: '' };
  function sitemap() {
    const ids = Entities.allIds();
    const key = ids.length;
    if (SMAP.key === key) return SMAP.xml;
    const urls = ['/data', ...Entities.KINDS.map((k) => dataHref(k)), ...ids.map((x) => dataHref(x.kind, x.id))];
    try { for (const x of JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'builddata.json'), 'utf8')).trees || []) urls.push(`/data?k=talent&tree=${encodeURIComponent(x.slug)}`); } catch { /* rien */ }
    try { for (const hh of Entities.heroTrees('en').heroes || []) for (const t of hh.trees) urls.push(`/data?k=hero-trait&tree=${encodeURIComponent(t.id)}`); } catch { /* rien */ }
    SMAP = { key, xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${h(SITE + u)}</loc></url>`).join('\n')}\n</urlset>\n` };
    return SMAP.xml;
  }
  // Recherche du site (en-tête, siteSearch.js) : fiches et genres de /data, sans passer par la limite de l'API.
  const siteSearch = {
    entities: (q, lang, limit) => Entities.search(new URLSearchParams({ q, limit: String(limit) }), LANGS.includes(lang) ? lang : 'en', { withEn: true }).results,
    kinds: (lang) => Entities.kinds(LANGS.includes(lang) ? lang : 'en').kinds,
  };
  return { handle, syncSeed, writePack, servePage, sitemap, siteSearch };
};
module.exports.diffValues = diffValues;
module.exports.same = same;
module.exports.setAt = setAt;
module.exports.pathText = pathText;
module.exports.dedupeDesc = dedupeDesc;
