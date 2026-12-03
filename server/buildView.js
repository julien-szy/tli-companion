// Visionneuse de builds (façon pobb.in) : on colle un code TOB1 (format de TorchOfBuilding, aussi lu par le TOB et
// tli-dps-calc) sur /v et on voit tout le build ; « Partager » garde le code et donne un lien court /b/<id>.
// Les liens /b/<id> partagent les identifiants de 8 caractères des partages du TOB (tobShare.js) :
//   - partage de la visionneuse : page publique, pour tout le monde ;
//   - partage du TOB : ouvre le TOB pour les comptes qui y ont accès (comme avant) ; pour les autres, la visionneuse
//     (le build s'affiche si le TOB a joint son code TOB1, sinon un message dit que le TOB n'est pas encore ouvert).
// Le code est décodé dans le navigateur pour l'affichage ; ici seulement pour vérifier un partage et écrire les
// balises Open Graph (aperçu Discord). Stocké : le code, le titre et l'auteur saisis (facultatifs), un résumé
// (héros, niveau, compétence, DPS) et la date. Pas de compte, pas d'adresse IP ; une clé secrète gardée par le
// navigateur qui partage (on n'en garde que l'empreinte) permet de retirer le partage.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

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

// DPS porté par le build : notre champ tlicompanion (s'il en a un), sinon le meilleur essai sur mannequin.
function buildDps(b) {
  const tc = b && b.tlicompanion;
  if (tc && Number.isFinite(Number(tc.dps)) && Number(tc.dps) > 0) return { value: Number(tc.dps), label: '' };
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
const oneLine = (s, max) => String(s || '').normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

module.exports = function ({ db, route, readJson, rateLimit, clientIp, sha256, HttpError, TobShare, PriceTools, PUBLIC_DIR, SECURITY_HEADERS }) {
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

  // Partager (visionneuse et API publique) : un code TOB1, un titre et un auteur facultatifs. Le même code avec le
  // même titre et le même auteur redonne le même lien, sans clé de retrait (seul le premier peut le retirer).
  // strict : refuse aussi ce que le lecteur strict de TorchOfBuilding refuse. source : nom de l'outil (clé d'API).
  function share({ code, title, author }, { strict = false, source = '' } = {}) {
    const d = decodeTob1(code);
    if (!d.ok) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS[d.error] || d.error}`), { reason: d.error });
    if (strict && !d.strict) throw Object.assign(new HttpError(400, `invalid TOB1 code: ${REASONS['bad-length']}`), { reason: 'bad-length' });
    title = oneLine(title, 80);
    author = oneLine(author, 40);
    const hash = sha256('bv:' + d.code + '\n' + title + '\n' + author);
    const dup = db.prepare('SELECT id FROM build_views WHERE code_hash = ?').get(hash);
    if (dup) return { id: dup.id, key: null, created: false };
    const since = Date.now() - 86400000;
    const n = db.prepare(`SELECT COUNT(*) n FROM build_views WHERE created_at > ? AND source ${source ? "<> ''" : "= ''"}`).get(since).n;
    if (n >= (source ? TOOL_DAY_CAP : DAY_CAP)) throw new HttpError(429, 'too many shared builds today, try again tomorrow');
    const id = newId();
    const key = crypto.randomBytes(18).toString('base64url');
    db.prepare('INSERT INTO build_views (id, code_hash, key_hash, code, title, author, summary, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, hash, sha256('bvkey:' + key), d.code, title, author, JSON.stringify(summaryOf(d.build)), oneLine(source, 60), Date.now());
    return { id, key, created: true };
  }
  const unshare = (id, key) => db.prepare('DELETE FROM build_views WHERE id = ? AND key_hash = ?').run(id, sha256('bvkey:' + String(key || ''))).changes > 0;

  // Visionneuse : { code, title?, author? } → { id, url, key? }.
  route('POST', /^\/api\/v\/share$/, async (req) => {
    if (!originOk(req)) throw new HttpError(403, 'bad origin');
    rateLimit('bvshare:' + clientIp(req), 20, 3600000);
    const b = await readJson(req, MAX_CODE + 4096);
    const r = share(b);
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
    const v = db.prepare('SELECT id, code, title, author, summary, created_at FROM build_views WHERE id = ?').get(id);
    if (v) {
      let summary = {};
      try { summary = JSON.parse(v.summary); } catch { /* vide */ }
      return { id, source: 'view', code: v.code, title: v.title, author: v.author, summary, created_at: v.created_at };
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
    return { id: r.id, source: r.source, code: r.code, title: r.title, author: r.author, created_at: r.created_at };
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

  // Page de la visionneuse, avec les balises Open Graph du build quand il y en a un.
  let tpl = null;
  function page(r) {
    const file = path.join(PUBLIC_DIR, 'viewer.html');
    const mtime = fs.statSync(file).mtimeMs;
    if (!tpl || tpl.mtime !== mtime) tpl = { mtime, html: fs.readFileSync(file, 'utf8') };
    let meta = '';
    let title = 'TLI Companion — Build viewer';
    if (r && r.code) {
      const s = r.summary || {};
      const hero = s.hero ? `${s.hero}${s.heroTitle ? ` (${s.heroTitle})` : ''}` : 'Torchlight: Infinite build';
      title = r.title || s.name || [hero, s.skill].filter(Boolean).join(' — ');
      const desc = [hero, s.level ? `Lv ${s.level}` : '', s.skill, s.dps ? `${compact(s.dps)} DPS` : '', r.author ? `by ${r.author}` : ''].filter(Boolean).join(' · ');
      const img = heroIcon(s.tree);
      meta = [
        ['og:type', 'website'], ['og:site_name', 'TLI Companion'], ['og:title', title], ['og:description', desc + ' — open it in TOB, TorchOfBuilding or tli-dps-calc with its TOB1 code.'],
        ['og:url', `${SITE}/b/${r.id}`], ...(img ? [['og:image', SITE + img]] : []),
      ].map(([p, c]) => `<meta property="${p}" content="${escAttr(c)}">`).join('\n')
        + `\n<meta name="twitter:card" content="summary">\n<meta name="theme-color" content="#ff8a3d">\n<meta name="description" content="${escAttr(desc)}">`;
      title = `${title} — TLI Companion`;
    }
    return tpl.html.replace(/<title>[^<]*<\/title>/, `<title>${escAttr(title)}</title>`).replace('<!--og-->', meta);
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
    const del = /^\/api\/public\/v1\/builds\/([A-Za-z0-9]{8})$/.exec(url.pathname);
    if (!create && !(del && (req.method === 'DELETE' || req.method === 'OPTIONS'))) return false;
    const json = (status, body, extra = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...API_CORS, ...extra });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, API_CORS); res.end(); return true; }
    try {
      if (create) {
        if (req.method !== 'POST') return json(405, { error: 'method not allowed: POST a TOB1 code' }, { Allow: 'POST, OPTIONS' }), true;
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
        } else body = { code: text };
        if (typeof body.code !== 'string' || !body.code.trim()) throw Object.assign(new HttpError(400, 'code required: a TOB1 code, as JSON { "code": "TOB1:…" } or a text/plain body'), { reason: 'no-code' });
        const r = share(body, { strict: true, source: k ? k.tool : '' });
        const link = `${SITE}/b/${r.id}`;
        return json(r.created ? 201 : 200, { id: r.id, url: link, raw: `${link}.tob1`, viewer: link, deleteKey: r.key, created: r.created }), true;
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
    const etag = '"' + sha256('bvraw:' + r.code).slice(0, 32) + '"';
    const cache = { ETag: etag, 'Cache-Control': 'public, max-age=300' };
    if (String(req.headers['if-none-match'] || '').split(',').map((x) => x.trim()).includes(etag)) { res.writeHead(304, { ...RAW_CORS, ...cache }); res.end(); return true; }
    text(200, r.code, { ...cache, 'Content-Length': Buffer.byteLength(r.code) });
    return true;
  }

  return {
    handleRaw,
    async handlePublic(req, res, url) { return handleRaw(req, res, url) || (await handleApi(req, res, url)); },
    decodeTob1,
    summaryOf,
    // /v : la page vide (coller un code).
    servePaste(req, res) { sendPage(res, 200, page(null)); },
    // /b/<id> : visionneuse publique, ou le TOB pour un partage du TOB quand on y a accès.
    serveShort(req, res, id, tobAllowed) {
      const r = lookup(id);
      if (r && r.source === 'tob' && tobAllowed) { res.writeHead(302, { Location: `/builds/?share=${id}` }); return res.end(); }
      sendPage(res, r ? 200 : 404, page(r));
    },
  };
};
module.exports.decodeTob1 = decodeTob1;
module.exports.summaryOf = summaryOf;
module.exports.buildDps = buildDps;
