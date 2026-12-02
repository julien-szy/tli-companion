// Guides de build (façon tlicompendium) : un joueur connecté écrit une page à partir d'un de ses builds du TOB
// (copié dans le guide avec toutes ses versions : début, milieu, fin…). La page alterne des blocs de texte et
// des modules qui montrent une partie d'une version du build (arbres de talents, équipement, compétences,
// héros, pactes, stats). Les pages sont affichées par le TOB (/guides, /guides/<slug>).
const crypto = require('crypto');

const MAX_GUIDES = 20;          // par compte
const MAX_VERSIONS = 8;
const MAX_CODE = 60000;
const MAX_BLOCKS = 80;
const MAX_TEXT = 8000;
const MAX_TOTAL = 600 * 1024;
const CODE_RE = /^[A-Za-z0-9_-]+$/;
const MODULES = ['talents', 'gear', 'skills', 'hero', 'pacts', 'stats'];
const TAGS = ['league-starter', 'endgame', 'mapping', 'bossing', 'budget', 'hardcore', 'beginner'];
const PLAYSTYLES = ['melee', 'ranged', 'spell', 'minion', 'dot', 'hybrid'];

module.exports = function ({ db, route, readJson, rateLimit, HttpError, auth, clientIp, L }) {
  db.exec(`CREATE TABLE IF NOT EXISTS guides (
    id          TEXT PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    user_id     TEXT NOT NULL,
    title       TEXT NOT NULL,
    summary     TEXT NOT NULL DEFAULT '',
    hero        TEXT,
    playstyle   TEXT,
    tags        TEXT NOT NULL DEFAULT '[]',
    build       TEXT NOT NULL,
    blocks      TEXT NOT NULL,
    published   INTEGER NOT NULL DEFAULT 0,
    views       INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS guides_pub ON guides (published, updated_at)');
  db.exec('CREATE INDEX IF NOT EXISTS guides_user ON guides (user_id, updated_at)');

  const authOptional = (req) => { try { return auth(req); } catch { return null; } };
  // Texte sans caractères de contrôle (les retours à la ligne restent dans les blocs de texte).
  const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{4,}/g, '\n\n\n').slice(0, max);
  const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'guide';

  function cleanBuild(b) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.versions)) throw new HttpError(400, 'build: versions required');
    if (b.versions.length < 1 || b.versions.length > MAX_VERSIONS) throw new HttpError(400, `build: 1 to ${MAX_VERSIONS} versions`);
    const ids = new Set();
    const versions = b.versions.map((v, i) => {
      const code = String((v && v.code) || '');
      if (!code || code.length > MAX_CODE || !CODE_RE.test(code)) throw new HttpError(400, 'build: invalid code');
      let id = String((v && v.id) || i).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || String(i);
      if (ids.has(id)) id = `${id}-${i}`;
      ids.add(id);
      return { id, name: line(v && v.name, 40) || `Version ${i + 1}`, code };
    });
    return { name: line(b.name, 80) || 'Build', versions };
  }

  function cleanBlocks(list, build) {
    if (!Array.isArray(list) || list.length > MAX_BLOCKS) throw new HttpError(400, `blocks: up to ${MAX_BLOCKS}`);
    const ids = new Set(build.versions.map((v) => v.id));
    return list.map((x) => {
      const t = x && x.type;
      if (t === 'h') return { type: 'h', text: line(x.text, 90) };
      if (t === 'text') return { type: 'text', md: text(x.md, MAX_TEXT) };
      if (t === 'module') {
        if (!MODULES.includes(x.module)) throw new HttpError(400, 'blocks: unknown module');
        const version = String(x.version || '');
        if (!ids.has(version)) throw new HttpError(400, 'blocks: unknown version');
        return { type: 'module', module: x.module, version };
      }
      throw new HttpError(400, 'blocks: unknown block');
    });
  }

  function checkBody(b) {
    const title = line(b.title, 90);
    if (title.length < 3) throw new HttpError(400, 'title too short');
    const build = cleanBuild(b.build);
    const blocks = cleanBlocks(b.blocks || [], build);
    const tags = [...new Set((Array.isArray(b.tags) ? b.tags : []).filter((x) => TAGS.includes(x)))];
    const playstyle = PLAYSTYLES.includes(b.playstyle) ? b.playstyle : null;
    const out = {
      title, summary: line(b.summary, 300), hero: line(b.hero, 80) || null, playstyle, tags: JSON.stringify(tags),
      build: JSON.stringify(build), blocks: JSON.stringify(blocks), published: b.published ? 1 : 0,
    };
    if (out.build.length + out.blocks.length > MAX_TOTAL) throw new HttpError(413, 'guide too large');
    return out;
  }

  // Guides d'exemple (server/local/seed-guides.json, envoyé par le déploiement, jamais publié) : créés au démarrage
  // s'ils n'existent pas encore, au nom du compte indiqué ; ensuite ce sont des guides normaux (modifiables, supprimables).
  try {
    const file = require('path').join(__dirname, 'local', 'seed-guides.json');
    if (require('fs').existsSync(file)) {
      for (const g of JSON.parse(require('fs').readFileSync(file, 'utf8'))) {
        const slug = String(g.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
        if (slug.length < 3 || !g.userId || db.prepare('SELECT 1 FROM guides WHERE slug = ?').get(slug)) continue;
        if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(String(g.userId))) continue;
        const v = checkBody(g);
        const now = Date.now();
        db.prepare(`INSERT INTO guides (id, slug, user_id, title, summary, hero, playstyle, tags, build, blocks, published, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(crypto.randomUUID(), slug, String(g.userId), v.title, v.summary, v.hero, v.playstyle, v.tags, v.build, v.blocks, v.published, now, now);
      }
    }
  } catch (e) { console.error('seed-guides:', e.message); }

  const authorName = (id) => (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || '?';
  // Badges « Top FE » de fin de saison de l'auteur (table season_awards de league.js), toujours par identifiant :
  // les pseudos ne sont pas uniques et peuvent changer.
  const authorAwards = (id) => {
    try {
      return db.prepare('SELECT league, rank FROM season_awards WHERE user_id = ? ORDER BY league DESC, rank').all(id).map((a) => {
        const l = L && L.get(a.league);
        return { league: a.league, name: l ? l.name : a.league, season: l ? l.season : null, hc: !!(l && l.hc), rank: a.rank };
      });
    } catch { return []; } // table pas encore créée
  };
  // Badge « Testeur TOB » : l'auteur est bêta-testeur (inscrit + accord d'envoi des mesures, voir beta.js).
  const isTester = (id) => { try { const u = db.prepare('SELECT beta_at, beta_consent_at FROM users WHERE id = ?').get(id) || {}; return !!(u.beta_at && u.beta_consent_at); } catch { return false; } };
  const card = (r) => ({
    id: r.id, slug: r.slug, title: r.title, summary: r.summary, hero: r.hero, playstyle: r.playstyle, tags: JSON.parse(r.tags),
    author: authorName(r.user_id), awards: authorAwards(r.user_id), tester: isTester(r.user_id), published: !!r.published, views: r.views, createdAt: r.created_at, updatedAt: r.updated_at,
  });
  const full = (r, me) => ({ ...card(r), build: JSON.parse(r.build), blocks: JSON.parse(r.blocks), mine: !!me && me.id === r.user_id });
  const mineOr404 = (id, u) => {
    const r = db.prepare('SELECT * FROM guides WHERE id = ?').get(id);
    if (!r || r.user_id !== u.id) throw new HttpError(404, 'guide not found');
    return r;
  };

  // Liste publique : recherche dans le titre / le résumé / le héros, filtres héros et étiquette.
  route('GET', /^\/api\/guides$/, (req, url) => {
    const q = line(url.searchParams.get('q'), 60).toLowerCase();
    const hero = line(url.searchParams.get('hero'), 80);
    const tag = url.searchParams.get('tag');
    let rows = db.prepare('SELECT * FROM guides WHERE published = 1 ORDER BY updated_at DESC LIMIT 500').all();
    if (hero) rows = rows.filter((r) => r.hero === hero);
    if (TAGS.includes(tag)) rows = rows.filter((r) => JSON.parse(r.tags).includes(tag));
    if (q) rows = rows.filter((r) => `${r.title} ${r.summary} ${r.hero || ''}`.toLowerCase().includes(q));
    if (url.searchParams.get('sort') === 'views') rows.sort((a, b) => b.views - a.views);
    return { guides: rows.slice(0, 60).map(card), tags: TAGS, playstyles: PLAYSTYLES };
  });

  // Un guide : publié, ou brouillon de celui qui le lit. Une vue comptée par adresse et par heure.
  const seen = new Map();
  setInterval(() => seen.clear(), 3600000).unref();
  route('GET', /^\/api\/guides\/([a-z0-9-]{3,80})$/, (req, url, m) => {
    const r = db.prepare('SELECT * FROM guides WHERE slug = ?').get(m[1]);
    const me = authOptional(req);
    if (!r || (!r.published && (!me || me.id !== r.user_id))) throw new HttpError(404, 'guide not found');
    const k = `${clientIp(req)}|${r.id}`;
    if (r.published && !seen.has(k)) { seen.set(k, 1); db.prepare('UPDATE guides SET views = views + 1 WHERE id = ?').run(r.id); }
    return full(r, me);
  });

  route('GET', /^\/api\/me\/guides$/, (req) => {
    const u = auth(req);
    return { guides: db.prepare('SELECT * FROM guides WHERE user_id = ? ORDER BY updated_at DESC').all(u.id).map(card), max: MAX_GUIDES };
  });

  route('POST', /^\/api\/guides$/, async (req) => {
    const u = auth(req);
    rateLimit('guide:' + u.id, 60, 3600000);
    const v = checkBody(await readJson(req, MAX_TOTAL + 64 * 1024));
    if (db.prepare('SELECT COUNT(*) AS n FROM guides WHERE user_id = ?').get(u.id).n >= MAX_GUIDES) throw new HttpError(409, `limit reached: ${MAX_GUIDES} guides per account`);
    const id = crypto.randomUUID();
    const slug = `${slugify(v.title)}-${id.slice(0, 6)}`;
    const now = Date.now();
    db.prepare(`INSERT INTO guides (id, slug, user_id, title, summary, hero, playstyle, tags, build, blocks, published, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, slug, u.id, v.title, v.summary, v.hero, v.playstyle, v.tags, v.build, v.blocks, v.published, now, now);
    return { id, slug };
  });

  route('PUT', /^\/api\/guides\/([0-9a-f-]{36})$/, async (req, url, m) => {
    const u = auth(req);
    rateLimit('guide:' + u.id, 240, 3600000);
    const r = mineOr404(m[1], u);
    const v = checkBody(await readJson(req, MAX_TOTAL + 64 * 1024));
    db.prepare(`UPDATE guides SET title = ?, summary = ?, hero = ?, playstyle = ?, tags = ?, build = ?, blocks = ?, published = ?, updated_at = ?
      WHERE id = ?`).run(v.title, v.summary, v.hero, v.playstyle, v.tags, v.build, v.blocks, v.published, Date.now(), r.id);
    return { id: r.id, slug: r.slug };
  });

  route('DELETE', /^\/api\/guides\/([0-9a-f-]{36})$/, (req, url, m) => {
    const u = auth(req);
    const r = mineOr404(m[1], u);
    db.prepare('DELETE FROM guides WHERE id = ?').run(r.id);
    return { deleted: true };
  });

  return { TAGS, PLAYSTYLES, MODULES };
};
