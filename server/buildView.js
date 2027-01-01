// Visionneuse de builds (façon pobb.in) : on colle un code TOB1 (format de TorchOfBuilding, aussi lu par le TOB et
// tli-dps-calc) sur /v et on voit tout le build ; « Partager » garde le code et donne un lien court /b/<id>.
// Les liens /b/<id> partagent les identifiants de 8 caractères des partages du TOB (tobShare.js) :
//   - partage de la visionneuse : page publique, pour tout le monde ;
//   - partage du TOB : ouvre le TOB pour les comptes qui y ont accès (comme avant) ; pour les autres, la visionneuse
//     (le build s'affiche si le TOB a joint son code TOB1, sinon un message dit que le TOB n'est pas encore ouvert).
// Le code est décodé dans le navigateur pour l'affichage ; ici seulement pour vérifier un partage et écrire les
// balises Open Graph (aperçu Discord). Stocké : le code, le titre et l'auteur saisis (facultatifs), un résumé
// (héros, niveau, compétence, DPS) et la date. Pas d'adresse IP ; une clé secrète gardée par le navigateur qui partage
// (on n'en garde que l'empreinte) permet de retirer le partage, et de le rendre public. Le compte connecté au moment du
// partage sur /v (creator_id, jamais affiché) peut aussi le rendre public.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const createCard = require('./buildCard');
const createVersions = require('./buildVersions');

const ID_RE = /^[A-Za-z0-9]{8}$/;
const TAG = 'TOB1:';
const MAX_CODE = 256 * 1024; // comme le lecteur strict de TorchOfBuilding
const MAX_JSON = 8 * 1024 * 1024;
const SITE = 'https://tlicompanion.com';
// Champs d'un build (build-format.md §3) : un objet sans aucun d'eux n'est pas un build.
const BUILD_FIELDS = ['skills', 'items', 'inventory', 'equipped', 'traits', 'hero', 'talents', 'pactspirits', 'slates', 'hero_memories', 'config', 'character_level', 'follower', 'loadouts'];

// Lit un code TOB1. Permissif comme TorchOfBuilding 0.10.0 (longueur annoncée = indication, octets après le flux
// zlib ignorés), mais refuse ce qui n'est pas un build. { ok, build, strict } ou { ok: false, error }. strict : la
// longueur annoncée est exacte et rien ne suit le flux zlib (lecteur strict de TorchOfBuilding).
function decodeTob1(input) {
  const code = String(input || '').replace(/\s+/g, '');
  if (!code.startsWith(TAG)) return { ok: false, error: 'not-tob1' };
  if (code.length > MAX_CODE) return { ok: false, error: 'too-long' };
  const b64 = code.slice(TAG.length);
  if (!/^[A-Za-z0-9_-]+$/.test(b64) || b64.length % 4 === 1) return { ok: false, error: 'bad-base64' };
  const buf = Buffer.from(b64, 'base64url');
  if (buf.length < 5) return { ok: false, error: 'too-short' };
  const declared = buf.readUInt32BE(0);
  if (declared > MAX_JSON) return { ok: false, error: 'too-large' };
  let raw, used;
  try {
    const r = zlib.inflateSync(buf.subarray(4), { maxOutputLength: MAX_JSON, info: true });
    raw = r.buffer; used = r.engine.bytesWritten;
  } catch { return { ok: false, error: 'bad-zlib' }; }
  let build;
  try { build = JSON.parse(raw.toString('utf8')); } catch { return { ok: false, error: 'bad-json' }; }
  if (!build || typeof build !== 'object' || Array.isArray(build)) return { ok: false, error: 'not-object' };
  if (!BUILD_FIELDS.some((k) => Object.prototype.hasOwnProperty.call(build, k))) return { ok: false, error: 'not-a-build' };
  return { ok: true, build, code, strict: declared === raw.length && used === buf.length - 4 };
}

// DPS porté par le build : notre champ tlicompanion (s'il en a un), sinon le DPS que TorchOfBuilding (0.11.2 et
// après) écrit dans ses codes (reported : un par variante, lo = index de la variante, par défaut celle ouverte),
// sinon le meilleur essai sur mannequin.
function reportedDps(b, lo) {
  const r = b && b.reported;
  if (!r || typeof r !== 'object' || !Array.isArray(r.loadouts)) return null;
  const i = Number.isInteger(lo) ? lo : Number.isInteger(r.active) ? r.active : 0;
  const e = r.loadouts[i];
  const v = Number(e && e.dps);
  if (!Number.isFinite(v) || v <= 0) return null;
  const main = Number(e.main_skill_dps);
  return { value: v, label: '', tob: String(r.app || '').slice(0, 30), main: Number.isFinite(main) && main > 0 ? main : null };
}
function buildDps(b, lo) {
  const tc = b && b.tlicompanion;
  if (tc && Number.isFinite(Number(tc.dps)) && Number(tc.dps) > 0) return { value: Number(tc.dps), label: '' };
  const rep = reportedDps(b, lo);
  if (rep) return rep;
  let best = null;
  for (const d of Array.isArray(b && b.dummy_tests) ? b.dummy_tests : []) {
    const v = Number(d && d.average_dps);
    if (Number.isFinite(v) && v > 0 && (!best || v > best.value)) best = { value: v, label: String(d.label || '').slice(0, 80) };
  }
  return best;
}

// « Titre|Nom » → { name, title }.
function heroOf(b) {
  const [title, name] = String((b && b.hero) || '').split('|');
  return name ? { name: name.trim(), title: title.trim() } : { name: (title || '').trim(), title: '' };
}

function summaryOf(b) {
  const h = heroOf(b);
  const dps = buildDps(b);
  const skills = (b && b.skills) || {};
  const main = typeof skills.main === 'string' ? skills.main : ((Array.isArray(skills.active) && skills.active.find((s) => s && s.name)) || {}).name || '';
  const tc = (b && b.tlicompanion) || {};
  return {
    hero: h.name.slice(0, 60), heroTitle: h.title.slice(0, 60), tree: String((b.traits && b.traits.tree) || '').slice(0, 60),
    level: Number.isInteger(b.character_level) ? b.character_level : null, skill: String(main).slice(0, 80),
    dps: dps ? dps.value : null, name: typeof tc.name === 'string' ? tc.name.slice(0, 80) : '',
  };
}

// Objets portés (format TOB1 §6) : avec un inventaire, inventory + equipped (emplacement -> id, 0 = vide) priment sur
// items (leur copie refaite par l'appli) ; sinon items. Même règle que wornItems de viewer.js.
function wornItems(b) {
  const inv = (Array.isArray(b && b.inventory) ? b.inventory : []).filter((x) => x && x.id != null);
  const eq = b && b.equipped && typeof b.equipped === 'object' && !Array.isArray(b.equipped) ? b.equipped : null;
  if (inv.length && eq) {
    const out = [];
    for (const [slot, id] of Object.entries(eq)) {
      if (id == null || id === 0 || id === '') continue;
      const it = inv.find((x) => String(x.id) === String(id));
      if (it) out.push({ ...it, slot });
    }
    if (out.length || !Array.isArray(b.items)) return out;
  }
  return (Array.isArray(b && b.items) ? b.items : []).filter(Boolean);
}

// Empreinte de ce qui fait le build (équipement, compétences, talents, pactes…), sans les notes, les noms donnés ni le
// DPS : la même pour une copie dont on a seulement changé le titre ou les notes. '' : build sans rien de tout ça.
function printOf(b) {
  const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
  const gear = wornItems(b).map((i) => [String(i.slot || ''), String(i.name || ''), canon(i.lines || [])]).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  const parts = [gear, ...['hero', 'traits', 'skills', 'talents', 'pactspirits', 'slates', 'hero_memories', 'follower'].map((k) => canon(b[k] ?? null))];
  const any = gear.length || ['skills', 'talents', 'pactspirits', 'slates'].some((k) => b[k] && JSON.stringify(b[k]).length > 2);
  return any ? crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex') : '';
}

// Ce que la liste des builds publics indexe (/b) : le résumé, plus les objets clés (légendaires portés), les
// compétences actives et les traits choisis. isLegendary(nom) : icône « Epic » de tob-icons.json (voir viewer.js).
function listingOf(b, isLegendary = () => false) {
  const s = summaryOf(b);
  const uniq = (a, max) => [...new Set(a.map((x) => String(x || '').slice(0, 80)).filter(Boolean))].slice(0, max);
  const items = wornItems(b).filter((i) => i && typeof i.name === 'string' && i.name)
    .filter((i) => (i.craft && i.craft.kind === 'legendary') || isLegendary(i.name)).map((i) => i.name);
  const sk = (b.skills && Array.isArray(b.skills.active)) ? b.skills.active : [];
  const tr = b.traits || {};
  const nodes = Array.isArray(tr.nodes) && tr.nodes.length ? tr.nodes.map((n) => n && n.name) : (Array.isArray(tr.picks) ? tr.picks : []);
  const base = String(tr.tree || '').replace(/_/g, ' ').toLowerCase();
  return {
    ...s, items: uniq(items, 12), skills: uniq(sk.map((x) => x && x.name), 6),
    // Version de TorchOfBuilding qui a fait le code (reported.app, codes de la 0.11.2 et après) : le build ne porte
    // ni saison ni version du jeu, seulement celle de l'appli.
    tob: String((b.reported && typeof b.reported === 'object' && b.reported.app) || '').slice(0, 30),
    traits: uniq(nodes.filter((n) => typeof n === 'string' && n.toLowerCase() !== base), 10),
  };
}

const compact = (n) => {
  if (!Number.isFinite(n)) return '';
  const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([x]) => n >= x);
  return u ? `${(n / u[0]).toFixed(n / u[0] >= 100 ? 0 : 2).replace(/\.?0+$/, '')}${u[1]}` : String(Math.round(n));
};
const escAttr = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Raisons données aux outils quand un code est refusé.
const REASONS = {
  'not-tob1': 'the code must start with "TOB1:"', 'too-long': 'the code is longer than 262144 characters', 'bad-base64': 'not base64url text after "TOB1:"',
  'too-short': 'too short to hold a length and a zlib stream', 'too-large': 'the build JSON is larger than 8 MB', 'bad-zlib': 'not a complete zlib stream (cut or damaged)',
  'bad-json': 'the inflated data is not UTF-8 JSON', 'not-object': 'the JSON is not an object', 'not-a-build': 'the JSON object has none of the build fields (skills, items, traits, talents…)',
  'bad-length': 'the declared length is not the JSON length, or bytes follow the zlib stream (TorchOfBuilding refuses it)',
};
// Saisons, pour les badges de la liste /b : début de chaque saison (UTC). Un build appartient à la saison où son lien
// a été créé (le code ne dit ni la saison ni la version du jeu). Saison suivante : SEASON_STARTS=15:2027-02-05T02:00Z
// (plusieurs, séparés par des virgules) dans l'environnement du serveur, ou une ligne ici.
const SEASONS = [{ season: 14, start: Date.UTC(2026, 9, 16, 2) }]; // SS14 Tartarus : 16 oct. 2026, 11 h KST
function seasonTable(env = process.env) {
  const out = SEASONS.slice();
  for (const part of String(env.SEASON_STARTS || '').split(',')) {
    const m = /^\s*(\d{1,3})\s*:\s*(\S+)\s*$/.exec(part);
    const t = m ? Date.parse(m[2]) : NaN;
    if (m && Number.isFinite(t)) { const i = out.findIndex((x) => x.season === +m[1]); if (i >= 0) out.splice(i, 1); out.push({ season: +m[1], start: t }); }
  }
  return out.sort((a, b) => a.start - b.start);
}
// Saison d'une date (null : avant la première connue).
const seasonAt = (table, t) => { let s = null; for (const x of table) if (x.start <= t) s = x.season; return s; };
// Robots d'aperçu (Discord, réseaux sociaux, moteurs) : leurs visites ne comptent pas comme des vues.
const BOT_UA = /bot|crawl|spider|slurp|preview|embed|discord|slack|telegram|whatsapp|facebookexternalhit|twitter|skype|curl|wget|python|node-fetch|go-http|java\/|headless/i;
const oneLine = (s, max) => String(s || '').normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

module.exports = function ({ db, route, readJson, rateLimit, clientIp, sha256, HttpError, TobShare, PriceTools, Accounts, PUBLIC_DIR, SECURITY_HEADERS }) {
  // Image d'aperçu des liens (buildCard.js).
  const Card = createCard({ PUBLIC_DIR });
  db.exec(`CREATE TABLE IF NOT EXISTS build_views (
    id          TEXT PRIMARY KEY,
    code_hash   TEXT NOT NULL,
    key_hash    TEXT NOT NULL,
    code        TEXT NOT NULL,
    title       TEXT NOT NULL DEFAULT '',
    author      TEXT NOT NULL DEFAULT '',
    summary     TEXT NOT NULL DEFAULT '{}',
    created_at  INTEGER NOT NULL
  )`);
  // Outil qui a créé le lien par l'API publique avec sa clé (nom de l'outil), vide sinon.
  try { db.exec("ALTER TABLE build_views ADD COLUMN source TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  // Liste publique des builds (/b) : date de publication (NULL = pas public), compte qui l'a publié (obligatoire : on
  // ne publie que connecté), et l'index de la liste (listingOf, JSON). Ce compte (ou un admin) peut le rendre privé.
  try { db.exec('ALTER TABLE build_views ADD COLUMN public_at INTEGER'); } catch { /* déjà là */ }
  try { db.exec("ALTER TABLE build_views ADD COLUMN owner_id TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  try { db.exec("ALTER TABLE build_views ADD COLUMN listing TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  // Compte connecté qui a créé le lien sur /v (vide : anonyme, outil, ou lien antérieur). Seuls lui, la clé de
  // retrait et un admin peuvent rendre le build public.
  try { db.exec("ALTER TABLE build_views ADD COLUMN creator_id TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  // Compte qui l'avait publié puis rendu privé lui-même : il peut le republier (un lien d'outil n'a pas de créateur).
  // Vide si c'est un admin qui a retiré le build de la liste.
  try { db.exec("ALTER TABLE build_views ADD COLUMN last_owner_id TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  // Vues de la page d'un build public (/b/<id>), pour le tri « populaires » de la liste : voir countView.
  try { db.exec('ALTER TABLE build_views ADD COLUMN views INTEGER NOT NULL DEFAULT 0'); } catch { /* déjà là */ }
  // Empreinte du build (printOf), écrite quand il est publié ou mis à jour : voir publicTwin.
  try { db.exec("ALTER TABLE build_views ADD COLUMN print TEXT NOT NULL DEFAULT ''"); } catch { /* déjà là */ }
  for (const r of db.prepare("SELECT id, code FROM build_views WHERE public_at IS NOT NULL AND print = ''").all()) {
    const d = decodeTob1(r.code);
    if (d.ok) db.prepare('UPDATE build_views SET print = ? WHERE id = ?').run(printOf(d.build), r.id);
  }
  // Dernière mise à jour par l'auteur (NULL : jamais), voir buildVersions.js.
  try { db.exec('ALTER TABLE build_views ADD COLUMN updated_at INTEGER'); } catch { /* déjà là */ }
  const Versions = createVersions({ db, decodeTob1, summaryOf, wornItems });
  db.exec('CREATE INDEX IF NOT EXISTS build_views_public ON build_views (public_at)');
  db.exec('CREATE INDEX IF NOT EXISTS build_views_hash ON build_views (code_hash)');
  db.exec('CREATE INDEX IF NOT EXISTS build_views_created ON build_views (created_at)');

  // Même alphabet et même espace d'identifiants que les partages du TOB : un /b/<id> désigne un seul build.
  const newId = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    for (;;) {
      const id = [...crypto.randomBytes(8)].map((x) => A[x % A.length]).join('');
      if (!db.prepare('SELECT 1 FROM build_views WHERE id = ?').get(id) && !(TobShare && TobShare.get(id))) return id;
    }
  };
  const originOk = (req) => {
    const o = String(req.headers.origin || '');
    return o === SITE || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o);
  };
  const DAY_CAP = 3000; // partages par jour sans clé d'outil, tous visiteurs confondus
  const TOOL_DAY_CAP = 20000; // partages par jour avec une clé d'outil, toutes clés confondues

  // Empreinte d'un partage : même code, même titre et même auteur = même lien. Refaite quand le titre change.
  const shareHash = (code, title, author) => sha256('bv:' + code + '\n' + title + '\n' + author);

  // Partager (visionneuse et API publique) : un code TOB1, un titre et un auteur facultatifs. Le même code avec le
  // même titre et le même auteur redonne le même lien, sans clé de retrait (seul le premier peut le retirer).
  // strict : refuse aussi ce que le lecteur strict de TorchOfBuilding refuse. source : nom de l'outil (clé d'API).
  // creatorId : compte connecté qui partage depuis /v (un lien déjà là garde son créateur). own : ce compte veut un
  // lien à lui (pour le publier), même si quelqu'un d'autre a déjà partagé exactement le même build.
  function share({ code, title, author }, { strict = false, source = '', creatorId = '', own = false } = {}) {
    const d = decodeTob1(code);
    if (!d.ok) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS[d.error] || d.error}`), { reason: d.error });
    if (strict && !d.strict) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS['bad-length']}`), { reason: 'bad-length' });
    title = oneLine(title, 80);
    author = oneLine(author, 40);
    const hash = shareHash(d.code, title, author);
    const dup = own && creatorId
      ? db.prepare('SELECT id FROM build_views WHERE code_hash = ? AND (creator_id = ? OR owner_id = ? OR last_owner_id = ?)').get(hash, creatorId, creatorId, creatorId)
      : db.prepare('SELECT id FROM build_views WHERE code_hash = ? ORDER BY created_at, rowid').get(hash);
    if (dup) return { id: dup.id, key: null, created: false };
    const since = Date.now() - 86400000;
    const n = db.prepare(`SELECT COUNT(*) n FROM build_views WHERE created_at > ? AND source ${source ? "<> ''" : "= ''"}`).get(since).n;
    if (n >= (source ? TOOL_DAY_CAP : DAY_CAP)) throw new HttpError(429, 'too many shared builds today, try again tomorrow');
    const id = newId();
    const key = crypto.randomBytes(18).toString('base64url');
    db.prepare('INSERT INTO build_views (id, code_hash, key_hash, code, title, author, summary, source, creator_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, hash, sha256('bvkey:' + key), d.code, title, author, JSON.stringify(summaryOf(d.build)), oneLine(source, 60), String(creatorId || ''), Date.now());
    return { id, key, created: true };
  }
  const unshare = (id, key) => {
    const ok = db.prepare('DELETE FROM build_views WHERE id = ? AND key_hash = ?').run(id, sha256('bvkey:' + String(key || ''))).changes > 0;
    if (ok) { Versions.removeAll(id); pubList = null; }
    return ok;
  };

  // ---------------- Liste publique (/b) ----------------
  // Objets légendaires : icône « Epic » dans tob-icons.json (comme la couleur de rareté de la visionneuse).
  let gearIcons = null;
  const isLegendary = (name) => {
    if (!gearIcons) {
      try { gearIcons = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'tob-icons.json'), 'utf8')).gear || {}; } catch { gearIcons = {}; }
    }
    return /_Epic_/.test(gearIcons[name] || '');
  };
  const PUB_DAY_CAP = 2000; // publications par jour, tous visiteurs confondus
  // Qui peut rendre un lien public : le compte qui l'a créé sur /v, qui donne sa clé de retrait (le navigateur qui l'a
  // créé, ou un outil qui la passe à son utilisateur), ou un admin. Un lien d'outil n'a pas de créateur : clé ou admin.
  const keyOk = (v, key) => !!(key && typeof key === 'string' && v.key_hash === sha256('bvkey:' + key));
  const isAuthor = (v, userId) => !!userId && (v.creator_id === userId || v.last_owner_id === userId);
  const mayPublish = (v, userId, key) => !!userId && (isAuthor(v, userId) || keyOk(v, key) || (Accounts && Accounts.isAdminId(userId)));
  // Renommer un lien : son auteur (créateur, clé de retrait), le compte qui l'a rendu public, ou un admin. Titre vide
  // permis : la page montre alors le héros et la compétence.
  const mayRename = (v, userId, key) => keyOk(v, key) || (!!userId && (isAuthor(v, userId) || (!!v.public_at && v.owner_id === userId) || !!(Accounts && Accounts.isAdminId(userId))));
  function rename(id, { title, key } = {}, userId) {
    if (typeof title !== 'string') throw new HttpError(400, 'title required');
    const v = db.prepare('SELECT id, code, author, public_at, owner_id, key_hash, creator_id, last_owner_id FROM build_views WHERE id = ?').get(id);
    if (!v) throw new HttpError(404, 'build not found');
    if (!mayRename(v, userId, key)) throw new HttpError(403, 'only the author of this link can rename it');
    const t = oneLine(title, 80);
    db.prepare('UPDATE build_views SET title = ?, code_hash = ? WHERE id = ?').run(t, shareHash(v.code, t, v.author), id);
    pubList = null;
    return { id, title: t };
  }
  // Le même build déjà rendu public par un autre compte : on ne le republie pas. Exception : un lien créé avant celui-là
  // (since : date de création du nôtre) reste publiable, pour que l'auteur ne soit pas bloqué par sa copie.
  function refuseTwin(build, { id, userId, since }) {
    const print = printOf(build);
    const t = print && db.prepare('SELECT id FROM build_views WHERE print = ? AND public_at IS NOT NULL AND owner_id <> ? AND id <> ? AND created_at <= ? ORDER BY created_at LIMIT 1').get(print, String(userId || ''), id, since);
    if (t) throw Object.assign(new HttpError(409, `this build is already public: ${SITE}/b/${t.id}`), { reason: 'already-public' });
    return print;
  }
  // Rendre public : le lien garde son code. Un titre donné ici remplit celui du lien s'il est vide, et le remplace avec
  // editTitle (la case de la page, préremplie ; une page restée ouverte envoie un titre vide sans editTitle). ownerId : le
  // compte connecté (obligatoire), affiché comme auteur dans la liste. Déjà public : rien ne change (ni le compte).
  function publish(id, { title, key, editTitle } = {}, ownerId) {
    if (!ownerId) throw new HttpError(401, 'login required to make a build public');
    const v = db.prepare('SELECT id, code, title, author, created_at, public_at, key_hash, creator_id, last_owner_id FROM build_views WHERE id = ?').get(id);
    if (!v) throw new HttpError(404, 'build not found');
    if (!mayPublish(v, ownerId, key)) throw new HttpError(403, 'only the author of this link can make it public');
    if (v.public_at) return { id, public: true, already: true };
    const n = db.prepare('SELECT COUNT(*) n FROM build_views WHERE public_at > ?').get(Date.now() - 86400000).n;
    if (n >= PUB_DAY_CAP) throw new HttpError(429, 'too many public builds today, try again tomorrow');
    const d = decodeTob1(v.code);
    if (!d.ok) throw new HttpError(400, 'this link has no readable TOB1 code');
    const print = refuseTwin(d.build, { id, userId: ownerId, since: v.created_at });
    const t = editTitle === true && typeof title === 'string' ? oneLine(title, 80) : v.title || oneLine(title, 80);
    db.prepare('UPDATE build_views SET public_at = ?, owner_id = ?, last_owner_id = \'\', listing = ?, title = ?, code_hash = ?, print = ? WHERE id = ?')
      .run(Date.now(), String(ownerId), JSON.stringify(listingOf(d.build, isLegendary)), t, shareHash(v.code, t, v.author), print, id);
    pubList = null;
    return { id, public: true };
  }
  // Mettre à jour (nouvelle version) ou supprimer une ancienne version : l'auteur, sa clé, ou le compte qui l'a rendu
  // public. Pas les admins : ce n'est pas leur build.
  const mayUpdate = (v, userId, key) => keyOk(v, key) || isAuthor(v, userId) || (!!userId && !!v.public_at && v.owner_id === userId);
  const transaction = (fn) => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const updatable = (id, key, userId) => {
    const v = db.prepare('SELECT id, code, title, author, created_at, public_at, owner_id, key_hash, creator_id, last_owner_id FROM build_views WHERE id = ?').get(id);
    if (!v) throw new HttpError(404, 'build not found');
    if (!mayUpdate(v, userId, key)) throw new HttpError(403, 'only the author of this link can update it');
    return v;
  };
  function update(id, { code, note, key } = {}, userId, { strict = false } = {}) {
    const v = updatable(id, key, userId);
    const d = decodeTob1(code);
    if (!d.ok) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS[d.error] || d.error}`), { reason: d.error });
    if (strict && !d.strict) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS['bad-length']}`), { reason: 'bad-length' });
    if (d.code === v.code) throw Object.assign(new HttpError(409, 'this is already the current version'), { reason: 'same-code' });
    if (Versions.count(id) >= Versions.MAX_VERSIONS) throw Object.assign(new HttpError(409, `a build keeps ${Versions.MAX_VERSIONS} versions at most: delete an old one first`), { reason: 'too-many-versions' });
    // Un build public ne devient pas la copie d'un autre build public.
    const print = v.public_at ? refuseTwin(d.build, { id, userId: v.owner_id, since: Date.now() }) : '';
    const n = transaction(() => {
      const x = Versions.add(v, d, oneLine(note, 200));
      db.prepare('UPDATE build_views SET code = ?, code_hash = ?, summary = ?, listing = ?, print = ?, updated_at = ? WHERE id = ?')
        .run(d.code, shareHash(d.code, v.title, v.author), JSON.stringify(summaryOf(d.build)), v.public_at ? JSON.stringify(listingOf(d.build, isLegendary)) : '', print, Date.now(), id);
      return x;
    });
    pubList = null;
    return { id, version: n, versions: Versions.count(id) };
  }
  function removeVersion(id, { n, key } = {}, userId) {
    updatable(id, key, userId);
    if (!Number.isInteger(n)) throw new HttpError(400, 'n: version number');
    if (n === Versions.last(id)) throw new HttpError(409, 'the current version cannot be deleted');
    if (!transaction(() => Versions.remove(id, n))) throw new HttpError(404, 'version not found');
    return { id, deleted: n, versions: Versions.count(id) };
  }
  // userId : le compte qui le rend privé ; gardé si c'est celui qui l'avait publié.
  function unpublish(id, userId = '') {
    const ok = db.prepare("UPDATE build_views SET public_at = NULL, last_owner_id = CASE WHEN owner_id = ? THEN owner_id ELSE '' END, owner_id = '', listing = '' WHERE id = ? AND public_at IS NOT NULL").run(String(userId), id).changes > 0;
    if (ok) pubList = null;
    return ok;
  }

  // Builds publics gardés en mémoire (quelques milliers au plus), relus après chaque changement et au plus une
  // minute (author : le nom du compte qui l'a publié, qui peut changer).
  let pubList = null, pubAt = 0;
  const publicBuilds = () => {
    if (pubList && Date.now() - pubAt < 60000) return pubList;
    pubAt = Date.now();
    const seasons = seasonTable();
    const current = seasonAt(seasons, Date.now());
    pubList = db.prepare(`SELECT v.id, v.title, COALESCE(u.name, '') author, v.public_at, v.created_at, v.updated_at, v.views, v.listing FROM build_views v LEFT JOIN users u ON u.id = v.owner_id
      WHERE v.public_at IS NOT NULL ORDER BY v.public_at DESC`).all().map((r) => {
      let l = {};
      try { l = JSON.parse(r.listing) || {}; } catch { /* vide */ }
      return {
        id: r.id, title: r.title, author: r.author, date: r.public_at, hero: l.hero || '', heroTitle: l.heroTitle || '', tree: l.tree || '',
        level: Number.isInteger(l.level) ? l.level : null, skill: l.skill || '', dps: Number.isFinite(l.dps) ? l.dps : null,
        items: Array.isArray(l.items) ? l.items : [], skills: Array.isArray(l.skills) ? l.skills : [], traits: Array.isArray(l.traits) ? l.traits : [],
        views: r.views || 0, created: r.created_at, updated: r.updated_at || null, season: seasonAt(seasons, r.updated_at || r.created_at || r.public_at), tob: typeof l.tob === 'string' ? l.tob : '',
      };
    }).map((x) => ({ ...x, oldSeason: current != null && x.season !== current }));
    pubList.season = current;
    return pubList;
  };

  // Compteur de vues (tri « populaires ») : une vue par visiteur, par build et par jour (UTC). Rien de personnel
  // n'est gardé : en mémoire seulement, l'empreinte sha256(sel du processus + jour + IP + id), oubliée au changement
  // de jour (ou au redémarrage) ; en base, seulement le total par build. Les robots d'aperçu ne comptent pas.
  const viewSalt = crypto.randomBytes(16).toString('hex');
  let seen = new Set(), seenDay = '';
  function countView(req, id) {
    if (BOT_UA.test(String(req.headers['user-agent'] || '')) || !req.headers['user-agent']) return false;
    const day = new Date().toISOString().slice(0, 10);
    if (day !== seenDay || seen.size > 500000) { seen = new Set(); seenDay = day; }
    const h = sha256(viewSalt + day + clientIp(req) + id);
    if (seen.has(h)) return false;
    seen.add(h);
    if (!db.prepare('UPDATE build_views SET views = views + 1 WHERE id = ? AND public_at IS NOT NULL').run(id).changes) return false;
    const x = pubList && pubList.find((b) => b.id === id);
    if (x) x.views++;
    return true;
  }
  // Filtres : tree, skill (une valeur), item et trait (plusieurs, tous requis), q (texte : titre, auteur, héros,
  // compétence, objets), level / dps mini et maxi. Tri : dps, level, date, title. Facettes (nombre de builds par
  // valeur) calculées sur les builds qui passent tous les autres filtres, comme les pourcentages de poe.ninja.
  // popular : vues de la page du build (countView).
  const SORTS = { dps: (x) => x.dps ?? -1, level: (x) => x.level ?? -1, date: (x) => x.date, title: (x) => (x.title || x.hero).toLowerCase(), popular: (x) => x.views };
  function queryPublic(p) {
    const list = (k) => p.getAll(k).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean).slice(0, 10);
    const num = (k) => { const x = Number(p.get(k)); return p.get(k) != null && p.get(k) !== '' && Number.isFinite(x) ? x : null; };
    const f = { tree: p.get('tree') || '', skill: p.get('skill') || '', item: list('item'), trait: list('trait'), q: String(p.get('q') || '').trim().toLowerCase().slice(0, 80),
      lvMin: num('levelMin'), lvMax: num('levelMax'), dpsMin: num('dpsMin'), dpsMax: num('dpsMax') };
    const tests = {
      tree: (x) => !f.tree || x.tree === f.tree,
      skill: (x) => !f.skill || x.skill === f.skill,
      item: (x) => f.item.every((i) => x.items.includes(i)),
      trait: (x) => f.trait.every((i) => x.traits.includes(i)),
      rest: (x) => (f.lvMin == null || (x.level ?? 0) >= f.lvMin) && (f.lvMax == null || (x.level ?? 0) <= f.lvMax)
        && (f.dpsMin == null || (x.dps ?? 0) >= f.dpsMin) && (f.dpsMax == null || (x.dps ?? 0) <= f.dpsMax)
        && (!f.q || [x.title, x.author, x.hero, x.heroTitle, x.tree.replace(/_/g, ' '), x.skill, ...x.items].join('\n').toLowerCase().includes(f.q)),
    };
    const all = publicBuilds();
    const pass = (x, skip) => Object.entries(tests).every(([k, fn]) => k === skip || fn(x));
    const facets = { tree: {}, skill: {}, item: {}, trait: {} };
    const add = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
    for (const x of all) {
      if (pass(x, 'tree')) add(facets.tree, x.tree);
      if (pass(x, 'skill')) add(facets.skill, x.skill);
      if (pass(x, 'item')) x.items.forEach((i) => add(facets.item, i));
      if (pass(x, 'trait')) x.traits.forEach((i) => add(facets.trait, i));
    }
    const counts = { tree: all.filter((x) => pass(x, 'tree')).length, skill: all.filter((x) => pass(x, 'skill')).length, item: all.filter((x) => pass(x, 'item')).length, trait: all.filter((x) => pass(x, 'trait')).length };
    let rows = all.filter((x) => pass(x));
    const sort = SORTS[p.get('sort')] ? p.get('sort') : 'date';
    const dir = p.get('dir') === 'asc' ? 1 : p.get('dir') === 'desc' ? -1 : sort === 'title' ? 1 : -1;
    const key = SORTS[sort];
    rows = rows.slice().sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || b.date - a.date; });
    const offset = Math.max(0, Math.trunc(num('offset') || 0));
    const limit = Math.max(1, Math.min(200, Math.trunc(num('limit') || 50)));
    return {
      total: rows.length, all: all.length, offset, limit, sort, dir: dir > 0 ? 'asc' : 'desc', maxDps: rows.reduce((m, x) => Math.max(m, x.dps || 0), 0), season: all.season ?? null,
      facets, facetTotals: counts,
      builds: rows.slice(offset, offset + limit).map((x) => ({ ...x, url: `/b/${x.id}` })),
    };
  }

  // Liste des builds publics, pour la page /b (même réponse que GET /api/public/v1/builds).
  route('GET', /^\/api\/v\/builds$/, (req, url) => {
    rateLimit('bvlist:' + clientIp(req), 240, 60000);
    return queryPublic(url.searchParams);
  });

  // Rendre public : connecté seulement (401 sinon), et créateur du lien, bonne clé ({ key }) ou admin (403 sinon) ;
  // origine du site, 20 par heure et par IP.
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/publish$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    const me = Accounts && Accounts.authOptional(req);
    if (!me) throw new HttpError(401, 'login required to make a build public');
    rateLimit('bvpub:' + clientIp(req), 20, 3600000);
    const b = await readJson(req, 4096);
    return publish(m[1], b || {}, me.id);
  });
  // Renommer : { title, key? }. Sans compte, il faut la clé de retrait.
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/rename$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvrename:' + clientIp(req), 60, 3600000);
    const me = Accounts && Accounts.authOptional(req);
    const b = await readJson(req, 4096);
    return rename(m[1], b || {}, me ? me.id : '');
  });
  // Nouvelle version : { code, note?, key? }. Supprimer une ancienne : { n, key? }. Sans compte, il faut la clé.
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/version$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvver:' + clientIp(req), 30, 3600000);
    const me = Accounts && Accounts.authOptional(req);
    return update(m[1], (await readJson(req, MAX_CODE + 4096)) || {}, me ? me.id : '');
  });
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/version\/delete$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvverdel:' + clientIp(req), 60, 3600000);
    const me = Accounts && Accounts.authOptional(req);
    return removeVersion(m[1], (await readJson(req, 4096)) || {}, me ? me.id : '');
  });
  // Rendre privé : seulement le compte qui l'a publié, ou un admin.
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/unpublish$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvunpub:' + clientIp(req), 60, 3600000);
    const me = Accounts && Accounts.authOptional(req);
    if (!me) throw new HttpError(401, 'login required');
    const v = db.prepare('SELECT owner_id, public_at FROM build_views WHERE id = ?').get(m[1]);
    if (!v || !v.public_at) throw new HttpError(404, 'not a public build');
    if (v.owner_id !== me.id && !Accounts.isAdminId(me.id)) throw new HttpError(403, 'only the account that made it public (or an admin) can make it private');
    unpublish(m[1], me.id);
    return { id: m[1], public: false };
  });

  // Visionneuse : { code, title?, author? } → { id, url, key? }.
  route('POST', /^\/api\/v\/share$/, async (req) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvshare:' + clientIp(req), 20, 3600000);
    const b = await readJson(req, MAX_CODE + 4096);
    const me = Accounts && Accounts.authOptional(req);
    const r = share(b, { creatorId: me ? me.id : '', own: b.own === true });
    return r.created ? { id: r.id, key: r.key, url: `/b/${r.id}` } : { id: r.id, url: `/b/${r.id}`, existing: true };
  });

  // Retirer son partage (clé donnée au partage).
  route('POST', /^\/api\/v\/([A-Za-z0-9]{8})\/delete$/, async (req, url, m) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    const b = await readJson(req, 4096);
    if (!unshare(m[1], b.key)) throw new HttpError(404, 'share not found');
    return { deleted: true };
  });

  // Ce qu'un lien court contient : un code TOB1 (partage de la visionneuse, ou du TOB avec son code joint), ou rien
  // d'affichable (partage du TOB sans code TOB1).
  function lookup(id) {
    if (!ID_RE.test(id)) return null;
    const v = db.prepare('SELECT id, code, title, author, summary, created_at, public_at, owner_id, creator_id, last_owner_id, source FROM build_views WHERE id = ?').get(id);
    if (v) {
      let summary = {};
      try { summary = JSON.parse(v.summary); } catch { /* vide */ }
      return { id, source: 'view', code: v.code, title: v.title, author: v.author, summary, created_at: v.created_at, public_at: v.public_at || null, owner_id: v.owner_id || '', creator_id: v.creator_id || '', last_owner_id: v.last_owner_id || '', tool: v.source || '' };
    }
    const t = TobShare && TobShare.get(id);
    if (!t) return null;
    if (!t.tob1) return { id, source: 'tob', code: null, title: t.name || '', author: '', summary: {}, created_at: t.created_at };
    const d = decodeTob1(t.tob1);
    return { id, source: 'tob', code: d.ok ? d.code : null, title: t.name || '', author: '', summary: d.ok ? summaryOf(d.build) : {}, created_at: t.created_at };
  }

  route('GET', /^\/api\/v\/([A-Za-z0-9]{8})$/, (req, url, m) => {
    const r = lookup(m[1]);
    if (!r) throw new HttpError(404, 'build not found');
    // public : dans la liste /b ; canUnpublish : le compte connecté l'a publié, ou est admin. canPublish : le compte
    // connecté a créé ce lien, l'avait publié, ou est admin ; isAuthor : pareil sans les admins (le navigateur qui garde la clé de retrait peut aussi le publier) ;
    // byTool : lien créé par un outil (pas de créateur : clé ou admin). account : le compte connecté ({ name }) ou
    // null, pour que la page n'appelle pas /api/me (401 pour un visiteur sans compte) avant de proposer la publication.
    const me = Accounts ? Accounts.authOptional(req) : null;
    const canUnpublish = !!(r.public_at && me && ((r.owner_id && r.owner_id === me.id) || Accounts.isAdminId(me.id)));
    const canPublish = !!(r.source === 'view' && !r.public_at && me && (isAuthor(r, me.id) || Accounts.isAdminId(me.id)));
    // canRename : le compte connecté peut changer le titre (le navigateur qui garde la clé de retrait aussi).
    // versions : historique (vide si jamais mis à jour). ?v=<n> : le code de cette version ; version : celle renvoyée.
    const versions = r.source === 'view' ? Versions.list(r.id) : [];
    const latest = versions.length ? versions[0].n : 1;
    const q = url.searchParams.get('v');
    let version = latest, code = r.code;
    if (q != null && q !== '' && Number(q) !== latest) {
      const old = /^\d{1,6}$/.test(q) && r.source === 'view' ? Versions.get(r.id, Number(q)) : null;
      if (!old) throw new HttpError(404, 'version not found');
      version = old.n; code = old.code;
    }
    const canUpdate = r.source === 'view' && !!me && mayUpdate(r, me.id);
    const canRename = r.source === 'view' && !!me && mayRename(r, me.id);
    return { id: r.id, source: r.source, code, version, latest, versions, canUpdate, title: r.title, author: r.author, created_at: r.created_at, public: !!r.public_at, publishedAt: r.public_at || null,
      mine: !!(me && r.public_at && r.owner_id === me.id), canUnpublish, canPublish, isAuthor: !!me && isAuthor(r, me.id), canRename, byTool: !!r.tool, account: me ? { name: String(me.name || '') } : null };
  });

  // Icône du héros pour l'aperçu (arbre de traits → icône du trait de base, copie /tlidb/ de builddata.json).
  let traitIcons = null;
  const heroIcon = (tree) => {
    if (!traitIcons) {
      traitIcons = new Map();
      try {
        for (const h of JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'builddata.json'), 'utf8')).heroes || []) {
          const ic = h.traits && h.traits[0] && h.traits[0].icon;
          if (ic) traitIcons.set(h.slug, ic.replace('https://cdn.tlidb.com/', '/tlidb/'));
        }
      } catch { /* pas d'icône */ }
    }
    return traitIcons.get(tree) || '';
  };

  // Aperçu d'un lien (Discord…) : ce que montre la carte /b/<id>/card.png et les balises Open Graph. tag : empreinte
  // du contenu (change quand le partage du TOB est mis à jour), mise dans l'adresse de l'image pour les caches.
  const CARD_VERSION = '1';
  function cardInfo(r) {
    const s = r.summary || {};
    const h = Card.heroInfo(s.tree);
    const hero = h.hero || [s.heroTitle, s.hero].filter(Boolean).join(' ');
    return {
      title: r.title || s.name || [hero || 'Torchlight: Infinite build', s.skill].filter(Boolean).join(' — '),
      hero, trait: h.trait, portraitUrl: h.portrait, level: s.level || null, skill: s.skill || '', dps: s.dps || null, author: r.author || '',
      tag: sha256(['bvcard', CARD_VERSION, r.code, r.title, r.author].join('\n')).slice(0, 12),
    };
  }
  // Page de la visionneuse, avec les balises Open Graph : celles du build quand il y en a un, sinon celles du site
  // (lien inconnu ou retiré, partage du TOB sans code, /v). id : l'id demandé (lien inconnu compris).
  let tpl = null;
  function page(r, id) {
    const file = path.join(PUBLIC_DIR, 'viewer.html');
    const mtime = fs.statSync(file).mtimeMs;
    if (!tpl || tpl.mtime !== mtime) tpl = { mtime, html: fs.readFileSync(file, 'utf8') };
    const card = Card.available();
    let title, desc, img = '', alt = '';
    if (r && r.code) {
      const c = cardInfo(r);
      title = c.title;
      desc = [c.hero, c.trait, c.level ? `Lv ${c.level}` : '', c.skill, c.dps ? `${compact(c.dps)} DPS` : '', c.author ? `by ${c.author}` : ''].filter(Boolean).join(' · ');
      if (card) { img = `${SITE}/b/${r.id}/card.png?v=${c.tag}`; alt = [c.title, c.hero, c.skill].filter(Boolean).join(' — '); } else if (heroIcon((r.summary || {}).tree)) img = SITE + heroIcon(r.summary.tree);
    } else {
      title = r ? r.title || 'Torchlight: Infinite build' : id ? 'Build not found' : 'Build viewer';
      desc = r ? 'A Torchlight: Infinite build shared from the TOB planner.'
        : id ? 'This build link is unknown or was removed by its author. Share and browse Torchlight: Infinite builds on TLI Companion.'
          : 'Paste a TOB1 code to see a whole Torchlight: Infinite build: gear, skills, talents and DPS, and share it with a short link.';
      if (card) { img = `${SITE}/b/card.png?v=${CARD_VERSION}`; alt = 'TLI Companion — Torchlight: Infinite builds'; }
    }
    const tags = [
      ['og:type', 'website'], ['og:site_name', 'TLI Companion'], ['og:title', title], ['og:description', desc],
      ['og:url', id ? `${SITE}/b/${id}` : `${SITE}/v`],
      ...(img ? [['og:image', img]] : []),
      ...(img && card ? [['og:image:type', 'image/png'], ['og:image:width', String(Card.W)], ['og:image:height', String(Card.H)], ['og:image:alt', alt]] : []),
    ].map(([p, c]) => `<meta property="${p}" content="${escAttr(c)}">`);
    tags.push(...[
      ['twitter:card', img && card ? 'summary_large_image' : 'summary'], ['twitter:title', title], ['twitter:description', desc], ...(img ? [['twitter:image', img]] : []),
      ['theme-color', '#ff8a3d'], ['description', desc],
    ].map(([n, c]) => `<meta name="${n}" content="${escAttr(c)}">`));
    return tpl.html.replace(/<title>[^<]*<\/title>/, `<title>${escAttr(`${title} — TLI Companion`)}</title>`).replace('<!--og-->', tags.join('\n'));
  }

  // Image d'aperçu : /b/<id>/card.png (le build), /b/card.png (le site, pour les liens inconnus et /v). PNG gardés en
  // mémoire par contenu (64 au plus) ; un rendu prend ~0,2 s : 60 demandes par minute et par IP, dont 12 rendus, et
  // 240 rendus par minute en tout. ?v= : empreinte du contenu, l'image est alors gardée longtemps par les caches.
  const CARD_RE = /^\/b\/(?:([A-Za-z0-9]{8})\/)?card\.png$/;
  const cards = new Map(); // clé -> Promise<Buffer>
  function cardPng(key, info, generic) {
    if (cards.has(key)) { const p = cards.get(key); cards.delete(key); cards.set(key, p); return { png: p, cached: true }; }
    const p = Card.render(info, generic);
    cards.set(key, p);
    p.catch(() => cards.delete(key));
    while (cards.size > 64) cards.delete(cards.keys().next().value);
    return { png: p, cached: false };
  }
  async function handleCard(req, res, url) {
    const m = CARD_RE.exec(url.pathname);
    if (!m) return false;
    const send = (status, body, headers) => {
      res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin', ...headers });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const text = (status, msg, extra = {}) => send(status, msg + '\n', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
    if (req.method !== 'GET' && req.method !== 'HEAD') return text(405, 'method not allowed', { Allow: 'GET, HEAD' }), true;
    if (!Card.available()) return text(503, 'preview images are not available on this server'), true;
    const ip = clientIp(req);
    try { rateLimit('bvcard:' + ip, 60, 60000); } catch { return text(429, 'too many requests, try again in a minute', { 'Retry-After': '60' }), true; }
    const r = m[1] ? lookup(m[1]) : null;
    const known = !!(r && r.code);
    const info = known ? cardInfo(r) : { title: 'Torchlight: Infinite builds' };
    const key = known ? `${r.id}:${info.tag}` : 'site';
    const etag = `"${known ? info.tag : 'site' + CARD_VERSION}"`;
    const fresh = known ? url.searchParams.get('v') === info.tag : url.searchParams.get('v') === CARD_VERSION;
    // Lien inconnu, retiré ou sans code : la carte du site, avec un 404.
    const status = !m[1] || known ? 200 : 404;
    const cache = status === 404 ? 'public, max-age=300' : fresh ? 'public, max-age=604800, immutable' : 'public, max-age=600';
    if (status === 200 && String(req.headers['if-none-match'] || '').split(',').map((x) => x.trim()).includes(etag)) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': cache }); res.end(); return true;
    }
    if (!cards.has(key)) {
      try { rateLimit('bvcardr:' + ip, 12, 60000); rateLimit('bvcardr:all', 240, 60000); } catch { return text(429, 'too many preview images, try again in a minute', { 'Retry-After': '60' }), true; }
    }
    let png;
    try { png = await cardPng(key, info, !known).png; } catch (e) {
      console.error('carte de build', e && e.message);
      return text(500, 'could not draw the preview image'), true;
    }
    send(status, png, { 'Content-Type': 'image/png', 'Content-Length': png.length, 'Cache-Control': cache, ...(status === 200 ? { ETag: etag } : {}) });
    return true;
  }
  const sendPage = (res, status, html) => {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...SECURITY_HEADERS });
    res.end(html);
  };

  // Code TOB1 brut d'un lien court, pour « Importer depuis un lien » dans les autres outils (TorchOfBuilding…).
  // Adresse : /b/<id>.tob1 ; alias /api/public/v1/builds/<id>/tob1. Texte seul, exactement le code, CORS ouvert.
  // Un partage du TOB peut être mis à jour sous le même id et un partage peut être retiré : cache court + ETag.
  const RAW_RE = /^(?:\/b\/([A-Za-z0-9]{8})\.tob1|\/api\/public\/v1\/builds\/([A-Za-z0-9]{8})\/tob1)$/;
  const RAW_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'If-None-Match', 'Access-Control-Expose-Headers': 'ETag', 'Access-Control-Max-Age': '86400' };
  // API publique des liens (CORS ouvert) : créer (POST /api/public/v1/builds), retirer (DELETE …/builds/<id>).
  const API_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Delete-Key', 'Access-Control-Max-Age': '86400' };
  const readBody = (req, max) => new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > max) { reject(new HttpError(413, 'request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
  async function handleApi(req, res, url) {
    const create = url.pathname === '/api/public/v1/builds';
    const ver = /^\/api\/public\/v1\/builds\/([A-Za-z0-9]{8})\/versions$/.exec(url.pathname);
    const del = /^\/api\/public\/v1\/builds\/([A-Za-z0-9]{8})$/.exec(url.pathname);
    if (!create && !ver && !(del && (req.method === 'DELETE' || req.method === 'OPTIONS'))) return false;
    // /api/public/v1/builds : liste (GET) et création (POST) ; …/builds/<id> : retrait (DELETE) seulement.
    const cors = create ? { ...API_CORS, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } : API_CORS;
    const json = (status, body, extra = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...cors, ...extra });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return true; }
    try {
      // Nouvelle version d'un lien : { code, note? } et la clé de retrait dans X-Delete-Key (ou deleteKey).
      if (ver) {
        if (req.method !== 'POST') return json(405, { error: 'method not allowed: POST a TOB1 code' }, { Allow: 'POST, OPTIONS' }), true;
        const k = req.headers.authorization ? PriceTools.anyKey(req) : null;
        if (k) rateLimit('bvapi:key:' + k.id, 600, 3600000);
        else rateLimit('bvver:' + clientIp(req), 30, 3600000);
        let body;
        try { body = JSON.parse(await readBody(req, MAX_CODE + 8192)); } catch (e) { if (e.status) throw e; }
        if (!body || typeof body !== 'object') throw new HttpError(400, 'invalid JSON: send { "code": "TOB1:…" }');
        if (typeof body.code !== 'string' || !body.code.trim()) throw Object.assign(new HttpError(400, 'code required: a TOB1 code'), { reason: 'no-code' });
        if (body.note != null && typeof body.note !== 'string') throw new HttpError(400, 'note: text');
        const key = String(req.headers['x-delete-key'] || body.deleteKey || '');
        if (!key) throw new HttpError(400, 'deleteKey required: X-Delete-Key header or JSON { "deleteKey": "…" }');
        const r = update(ver[1], { code: body.code, note: body.note, key }, '', { strict: true });
        return json(201, { ...r, url: `${SITE}/b/${r.id}`, raw: `${SITE}/b/${r.id}.tob1` }), true;
      }
      if (create) {
        // Liste des builds publics (filtres : voir queryPublic), 120 par minute et par IP.
        if (req.method === 'GET' || req.method === 'HEAD') {
          rateLimit('bvlist:' + clientIp(req), 120, 60000);
          return json(200, queryPublic(url.searchParams), { 'Cache-Control': 'public, max-age=60' }), true;
        }
        if (req.method !== 'POST') return json(405, { error: 'method not allowed: GET the public list or POST a TOB1 code' }, { Allow: 'GET, POST, OPTIONS' }), true;
        // Clé d'outil facultative (toute portée) : limite par clé plus haute, nom de l'outil gardé comme source.
        const k = req.headers.authorization ? PriceTools.anyKey(req) : null;
        if (k) rateLimit('bvapi:key:' + k.id, 600, 3600000);
        else rateLimit('bvshare:' + clientIp(req), 20, 3600000);
        const text = await readBody(req, MAX_CODE + 8192);
        let body;
        if (/^application\/json/i.test(String(req.headers['content-type'] || ''))) {
          try { body = JSON.parse(text); } catch { throw new HttpError(400, 'invalid JSON'); }
          if (!body || typeof body !== 'object') throw new HttpError(400, 'invalid JSON: send { "code": "TOB1:…" }');
          for (const f of ['title', 'author']) if (body[f] != null && typeof body[f] !== 'string') throw new HttpError(400, `${f}: text`);
          // Rendre public demande un compte connecté sur le site (bouton de la visionneuse), pas une clé d'outil.
          if (body.public === true) throw Object.assign(new HttpError(400, 'public: a build is made public from its page on tlicompanion.com, by a logged-in account'), { reason: 'public-needs-login' });
        } else body = { code: text };
        if (typeof body.code !== 'string' || !body.code.trim()) throw Object.assign(new HttpError(400, 'code required: a TOB1 code, as JSON { "code": "TOB1:…" } or a text/plain body'), { reason: 'no-code' });
        const r = share(body, { strict: true, source: k ? k.tool : '' });
        const pub = !!(db.prepare('SELECT public_at FROM build_views WHERE id = ?').get(r.id) || {}).public_at;
        const link = `${SITE}/b/${r.id}`;
        return json(r.created ? 201 : 200, { id: r.id, url: link, raw: `${link}.tob1`, viewer: link, deleteKey: r.key, created: r.created, public: pub }), true;
      }
      if (req.method !== 'DELETE') return false;
      let key = String(req.headers['x-delete-key'] || '');
      if (!key) {
        const text = await readBody(req, 4096);
        try { key = String((JSON.parse(text || '{}') || {}).deleteKey || ''); } catch { throw new HttpError(400, 'invalid JSON'); }
      }
      if (!key) throw new HttpError(400, 'deleteKey required: X-Delete-Key header or JSON { "deleteKey": "…" }');
      rateLimit('bvdel:' + clientIp(req), 60, 3600000);
      if (!unshare(del[1], key)) throw new HttpError(404, 'unknown build, or wrong deleteKey');
      return json(200, { id: del[1], deleted: true }), true;
    } catch (e) {
      if (!e.status) throw e;
      const extra = e.status === 429 ? { 'Retry-After': '3600' } : {};
      return json(e.status, { error: e.message, ...(e.reason ? { reason: e.reason } : {}) }, extra), true;
    }
  }

  function handleRaw(req, res, url) {
    const m = RAW_RE.exec(url.pathname);
    if (!m) return false;
    const text = (status, body, extra = {}) => {
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...RAW_CORS, ...extra });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, RAW_CORS); res.end(); return true; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { text(405, 'method not allowed\n', { Allow: 'GET, HEAD, OPTIONS' }); return true; }
    try { rateLimit('bvraw:' + clientIp(req), 120, 60000); } catch {
      text(429, 'too many requests, try again in a minute\n', { 'Retry-After': '60', 'Cache-Control': 'no-store' });
      return true;
    }
    const r = lookup(m[1] || m[2]);
    if (!r) { text(404, 'unknown build, or removed by its author\n', { 'Cache-Control': 'no-store' }); return true; }
    if (!r.code) { text(404, 'this build was shared from the TOB planner without a TOB1 code\n', { 'Cache-Control': 'no-store' }); return true; }
    // ?v=<n> : une version précise.
    const q = url.searchParams.get('v');
    if (q != null && q !== '') {
      const old = /^\d{1,6}$/.test(q) ? Versions.get(r.id, Number(q)) : null;
      if (old) r.code = old.code;
      else if (!(q === '1' && !Versions.count(r.id))) { text(404, 'unknown version\n', { 'Cache-Control': 'no-store' }); return true; }
    }
    const etag = '"' + sha256('bvraw:' + r.code).slice(0, 32) + '"';
    const cache = { ETag: etag, 'Cache-Control': 'public, max-age=300' };
    if (String(req.headers['if-none-match'] || '').split(',').map((x) => x.trim()).includes(etag)) { res.writeHead(304, { ...RAW_CORS, ...cache }); res.end(); return true; }
    text(200, r.code, { ...cache, 'Content-Length': Buffer.byteLength(r.code) });
    return true;
  }

  return {
    handleRaw,
    async handlePublic(req, res, url) { return handleRaw(req, res, url) || (await handleCard(req, res, url)) || (await handleApi(req, res, url)); },
    decodeTob1,
    summaryOf,
    // /b : la liste des builds publics.
    serveList(req, res) {
      const file = path.join(PUBLIC_DIR, 'pbuilds.html');
      fs.readFile(file, 'utf8', (e, html) => (e ? sendPage(res, 404, 'not found') : sendPage(res, 200, html)));
    },
    // /v : la page vide (coller un code).
    servePaste(req, res) { sendPage(res, 200, page(null, '')); },
    // /b/<id> : visionneuse publique, ou le TOB pour un partage du TOB quand on y a accès.
    serveShort(req, res, id, tobAllowed) {
      const r = lookup(id);
      if (r && r.public_at && req.method === 'GET') countView(req, id);
      if (r && r.source === 'tob' && tobAllowed) { res.writeHead(302, { Location: `/builds/?share=${id}` }); return res.end(); }
      sendPage(res, r ? 200 : 404, page(r, id));
    },
  };
};
module.exports.decodeTob1 = decodeTob1;
module.exports.summaryOf = summaryOf;
module.exports.buildDps = buildDps;
module.exports.listingOf = listingOf;
module.exports.seasonTable = seasonTable;
module.exports.seasonAt = seasonAt;
