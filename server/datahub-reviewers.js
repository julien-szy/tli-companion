// Demandes « Devenir validateur » de la base de données du jeu (/data) et liste publique des validateurs.
// - Un compte connecté envoie UNE demande en attente à la fois (nom Discord, outil + lien facultatifs, thèmes, pourquoi,
//   « je développe un outil TLI ») ; il peut la modifier ou l'annuler tant qu'elle attend, et voit son statut.
// - Un admin (adminIds de tob-access.json) accepte ou refuse avec un commentaire. Accepter ajoute le compte aux
//   validateurs (datahub-validators.json). Les thèmes demandés sont gardés pour information seulement : les droits de
//   validation sont globaux (le modèle actuel n'a pas de droits par table). Tout est journalisé (hub_audit).
// - Liste publique : nom du compte de chaque validateur + son outil (dit dans la page de confidentialité).
const THEMES = ['skills', 'gear', 'heroes', 'talents', 'enemies', 'all'];
const URL_RE = /^https?:\/\/[^\s<>"']{3,300}$/i;

module.exports = function setupReviewers({ db, route, readJson, rateLimit, clientIp, HttpError, Accounts, audit, isAdmin, isValidator, needAdmin, validatorIds, addValidator, cleanText }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hub_reviewer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, discord TEXT NOT NULL, tool TEXT, tool_url TEXT,
      themes TEXT NOT NULL, why TEXT NOT NULL, dev INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL,
      comment TEXT, decided_by TEXT, decided_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS hub_reviewer_requests_user ON hub_reviewer_requests (user_id, id);
    CREATE UNIQUE INDEX IF NOT EXISTS hub_reviewer_requests_one ON hub_reviewer_requests (user_id) WHERE status = 'pending';
  `);
  const userName = (id) => (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || null;

  function fields(b) {
    const discord = cleanText(b.discord, 60);
    const tool = cleanText(b.tool, 80) || null;
    const toolUrl = cleanText(b.toolUrl, 300) || null;
    const why = cleanText(b.why, 1500);
    const themes = [...new Set((Array.isArray(b.themes) ? b.themes : []).map(String))];
    if (discord.length < 2) throw new HttpError(400, 'discord: your Discord name is required');
    if (toolUrl && !URL_RE.test(toolUrl)) throw new HttpError(400, 'toolUrl: a link starting with https://');
    if (!themes.length || themes.some((t) => !THEMES.includes(t))) throw new HttpError(400, `themes: pick one or more of ${THEMES.join(', ')}`);
    if (why.length < 10) throw new HttpError(400, 'why: tell us a bit about your experience (10 characters or more)');
    return { discord, tool, toolUrl, why, themes: themes.includes('all') ? ['all'] : themes, dev: b.dev ? 1 : 0 };
  }
  const out = (r, admin = false) => (r ? {
    id: r.id, status: r.status, discord: r.discord, tool: r.tool, toolUrl: r.tool_url, themes: JSON.parse(r.themes), why: r.why, dev: !!r.dev,
    comment: r.comment || null, decidedAt: r.decided_at || null, createdAt: r.created_at, updatedAt: r.updated_at,
    ...(admin ? { userId: r.user_id, name: userName(r.user_id), decidedBy: r.decided_by ? userName(r.decided_by) : null, reviewer: isValidator(r.user_id) } : {}),
  } : null);
  const latest = (uid) => db.prepare('SELECT * FROM hub_reviewer_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(uid);
  const pendingOf = (uid) => db.prepare("SELECT * FROM hub_reviewer_requests WHERE user_id = ? AND status = 'pending'").get(uid);
  const pendingCount = () => db.prepare("SELECT COUNT(*) n FROM hub_reviewer_requests WHERE status = 'pending'").get().n;

  // Ma demande (la dernière), si je suis déjà validateur, et pour un admin le nombre de demandes en attente.
  route('GET', /^\/api\/datahub\/reviewer-requests\/mine$/, (req) => {
    const u = Accounts.auth(req);
    return { request: out(latest(u.id)), reviewer: isValidator(u.id), ...(isAdmin(u.id) ? { pendingCount: pendingCount() } : {}) };
  });
  route('POST', /^\/api\/datahub\/reviewer-requests$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('hub-revreq:' + u.id, 10, 3600000);
    const f = fields(await readJson(req, 16 * 1024));
    if (isValidator(u.id)) throw new HttpError(409, 'you are already a reviewer');
    if (pendingOf(u.id)) throw new HttpError(409, 'you already have a pending request: edit or cancel it');
    const now = Date.now();
    const r = db.prepare('INSERT INTO hub_reviewer_requests (user_id, discord, tool, tool_url, themes, why, dev, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, f.discord, f.tool, f.toolUrl, JSON.stringify(f.themes), f.why, f.dev, 'pending', now, now);
    audit(u.id, 'reviewer-request', null, { request: Number(r.lastInsertRowid), themes: f.themes, tool: f.tool });
    return { request: out(latest(u.id)) };
  });
  route('PUT', /^\/api\/datahub\/reviewer-requests\/mine$/, async (req) => {
    const u = Accounts.auth(req);
    rateLimit('hub-revreq:' + u.id, 30, 3600000);
    const f = fields(await readJson(req, 16 * 1024));
    const p = pendingOf(u.id);
    if (!p) throw new HttpError(404, 'no pending request to edit');
    db.prepare('UPDATE hub_reviewer_requests SET discord = ?, tool = ?, tool_url = ?, themes = ?, why = ?, dev = ?, updated_at = ? WHERE id = ?')
      .run(f.discord, f.tool, f.toolUrl, JSON.stringify(f.themes), f.why, f.dev, Date.now(), p.id);
    audit(u.id, 'reviewer-request-edit', null, { request: p.id });
    return { request: out(latest(u.id)) };
  });
  route('POST', /^\/api\/datahub\/reviewer-requests\/mine\/cancel$/, (req) => {
    const u = Accounts.auth(req);
    const p = pendingOf(u.id);
    if (!p) throw new HttpError(404, 'no pending request to cancel');
    db.prepare("UPDATE hub_reviewer_requests SET status = 'cancelled', updated_at = ? WHERE id = ?").run(Date.now(), p.id);
    audit(u.id, 'reviewer-request-cancel', null, { request: p.id });
    return { request: out(latest(u.id)) };
  });

  // Admin : demandes (en attente par défaut, ou ?status=done) et décision.
  route('GET', /^\/api\/datahub\/reviewer-requests$/, (req, url) => {
    needAdmin(req);
    const done = url.searchParams.get('status') === 'done';
    const list = db.prepare(`SELECT * FROM hub_reviewer_requests WHERE ${done ? "status IN ('accepted', 'refused')" : "status = 'pending'"} ORDER BY id ${done ? 'DESC' : 'ASC'} LIMIT 100`).all();
    return { requests: list.map((r) => out(r, true)), pendingCount: pendingCount() };
  });
  route('POST', /^\/api\/datahub\/reviewer-requests\/(\d+)\/decide$/, async (req, url, m) => {
    const u = needAdmin(req);
    const b = await readJson(req, 8 * 1024);
    const decision = b.decision;
    const comment = cleanText(b.comment, 500) || null;
    if (!['accept', 'refuse'].includes(decision)) throw new HttpError(400, 'decision: accept or refuse');
    if (decision === 'refuse' && !comment) throw new HttpError(400, 'comment: say why you refuse');
    const r = db.prepare('SELECT * FROM hub_reviewer_requests WHERE id = ?').get(Number(m[1]));
    if (!r) throw new HttpError(404, 'unknown request');
    if (r.status !== 'pending') throw new HttpError(409, `this request is already ${r.status}`);
    const status = decision === 'accept' ? 'accepted' : 'refused';
    db.prepare('UPDATE hub_reviewer_requests SET status = ?, comment = ?, decided_by = ?, decided_at = ?, updated_at = ? WHERE id = ?')
      .run(status, comment, u.id, Date.now(), Date.now(), r.id);
    if (status === 'accepted') addValidator(r.user_id);
    audit(u.id, `reviewer-request-${decision}`, null, { request: r.id, id: r.user_id, name: userName(r.user_id), themes: JSON.parse(r.themes), comment });
    return { request: out(db.prepare('SELECT * FROM hub_reviewer_requests WHERE id = ?').get(r.id), true), pendingCount: pendingCount() };
  });

  // Public : validateurs (nom du compte + outil de leur dernière demande acceptée). Les admins ne sont listés que s'ils
  // sont aussi dans le fichier des validateurs.
  route('GET', /^\/api\/datahub\/reviewers$/, (req) => {
    rateLimit('hub-reviewers:' + clientIp(req), 60, 60000);
    const reviewers = [...validatorIds()].map((id) => {
      const name = userName(id);
      if (!name) return null;
      const a = db.prepare("SELECT tool, tool_url FROM hub_reviewer_requests WHERE user_id = ? AND status = 'accepted' ORDER BY id DESC LIMIT 1").get(id) || {};
      return { name, tool: a.tool || null, toolUrl: a.tool_url || null };
    }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    return { reviewers };
  });
};
module.exports.THEMES = THEMES;
