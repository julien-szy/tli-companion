// Client du serveur communautaire (partage des sessions, prix partagés).
const zlib = require('zlib');
// Clé privée (src/pricekey.js, jamais publiée) : signe les demandes pour prouver qu'elles viennent de l'app.
const PRICE_KEY = (() => { try { return require('./pricekey'); } catch { return null; } })();
const priceSig = (version, day = Math.floor(Date.now() / 86400000)) =>
  require('crypto').createHash('sha256').update(`${PRICE_KEY}:${version}:${day}`).digest('hex').slice(0, 32);

class CommunityClient {
  constructor(settings, save) {
    this.settings = settings; // settings.server = { url, token, userId, name }
    this.save = save;
    this.queue = new Map();   // prix HdV observés en attente d'envoi : id -> { id, price, ts }
  }

  get cfg() { return this.settings.server; }
  get registered() { return !!(this.cfg && this.cfg.token); }

  async _req(method, path, body, authed = true, gzip = false, extra = null) {
    const version = require('electron').app.getVersion();
    const headers = { 'Content-Type': 'application/json', 'X-TLI-Version': version, ...(extra || {}) };
    // Signature du jour : les prix du serveur ne sont servis qu'à l'app (clé privée, hors du dépôt public).
    if (PRICE_KEY) headers['X-TLI-Key'] = priceSig(version);
    if (gzip) headers['Content-Encoding'] = 'gzip';
    if (authed === 'optional') { if (this.registered) headers.Authorization = `Bearer ${this.cfg.token}`; }
    else if (authed) {
      if (!this.registered) throw new Error('no username yet');
      headers.Authorization = `Bearer ${this.cfg.token}`;
    }
    const res = await fetch(this.cfg.url.replace(/\/$/, '') + path, {
      method, headers, signal: AbortSignal.timeout(gzip ? 60000 : 15000),
      body: body ? (gzip ? zlib.gzipSync(JSON.stringify(body)) : JSON.stringify(body)) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    // 426 = version trop ancienne pour le serveur : on prévient l'app pour qu'elle cherche la mise à jour tout de suite.
    if (res.status === 426 && this.onOutdated) this.onOutdated();
    if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
    return json;
  }

  async register(name) {
    if (this.registered) {
      const r = await this._req('PATCH', '/api/me', { name });
      this.cfg.name = r.name;
    } else {
      const r = await this._req('POST', '/api/register', { name }, false);
      Object.assign(this.cfg, { token: r.token, userId: r.userId, name: r.name });
    }
    this.save();
    return { name: this.cfg.name };
  }

  share(report) { return this._req('POST', '/api/reports', report); }
  // Compte Google (bêta) : l'app demande un code, ouvre le navigateur, puis attend son jeton.
  appLoginStart(provider) { return this._req('POST', `/api/auth/app/start${provider === 'discord' ? '?provider=discord' : ''}`, null, 'optional'); }
  appLoginPoll(code) { return this._req('GET', `/api/auth/app/poll?code=${encodeURIComponent(code)}`, null, false); }
  logout() { return this._req('POST', '/api/auth/logout', null, 'optional'); }
  myContent() { return this._req('GET', '/api/me/content'); }
  // Builds privés du compte (enregistrés dans le TOB du site ou envoyés par l'app) : voir server/accountBuilds.js.
  accountBuilds() { return this._req('GET', '/api/me/builds'); }
  accountBuild(id) { return this._req('GET', `/api/me/builds/${encodeURIComponent(id)}`); }
  putAccountBuild(id, body) { return this._req('PUT', `/api/me/builds/${encodeURIComponent(id)}`, body); }
  deleteAccountBuild(id) { return this._req('DELETE', `/api/me/builds/${encodeURIComponent(id)}`); }
  // Personnage du jeu (extrait du log de ses connexions, voir charcapture.js) : « Importer depuis l'app » dans le TOB.
  putChar(body) { return this._req('PUT', '/api/me/chars', body, true, true); }
  // Programme bêta (server/beta.js, ouvert) : rôle, entrée, accord d'envoi (facultatif), captures, protocoles, retours.
  me() { return this._req('GET', '/api/me'); }
  betaState() { return this._req('GET', '/api/me/beta'); }
  betaJoin(consent = false) { return this._req('POST', '/api/beta/join', { consent: consent === true }); }
  betaLeave() { return this._req('DELETE', '/api/me/beta'); }
  betaProtocols(anonId) { return anonId ? this._req('GET', '/api/beta/protocols', null, false, false, { 'X-TLI-Anon': anonId }) : this._req('GET', '/api/beta/protocols'); }
  // « Aider le TOB » sans compte : identifiant anonyme d'installation (aléatoire, créé par l'app) dans X-TLI-Anon.
  betaAnonJoin(anonId) { return this._req('POST', '/api/beta/anon/join', { consent: true }, false, false, { 'X-TLI-Anon': anonId }); }
  betaAnonState(anonId) { return this._req('GET', '/api/beta/anon', null, false, false, { 'X-TLI-Anon': anonId }); }
  betaAnonCapture(anonId, body) { return this._req('POST', '/api/beta/anon/captures', body, false, true, { 'X-TLI-Anon': anonId }); }
  betaAnonDelete(anonId) { return this._req('DELETE', '/api/beta/anon', null, false, false, { 'X-TLI-Anon': anonId }); }
  // Personnage du jeu d'un contributeur anonyme (même extrait que putChar pour un compte).
  betaAnonChar(anonId, body) { return this._req('PUT', '/api/beta/anon/chars', body, false, true, { 'X-TLI-Anon': anonId }); }
  betaAnonClaim(anonId) { return this._req('POST', '/api/beta/anon/claim', null, true, false, { 'X-TLI-Anon': anonId }); }
  betaCapture(body) { return this._req('POST', '/api/beta/captures', body, true, true); }
  betaFeedback(body) { return this._req('POST', '/api/beta/feedback', body); }
  betaConsent(on = true) { return this._req('POST', '/api/me/beta/consent', { consent: on === true }); }
  // Collection de pactes du compte (page Pactes du site) : pré-remplit les pactes de loot d'une route.
  myPacts() { return this._req('GET', '/api/me/pacts'); }
  saveMyPacts(pacts) { return this._req('PUT', '/api/me/pacts', { pacts }); }
  vote(kind, id, value) { return this._req('POST', '/api/votes', { kind, id, value }); }
  comments(kind, id) { return this._req('GET', `/api/comments?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`, null, 'optional'); }
  commentPost(kind, id, body, parentId) { return this._req('POST', '/api/comments', { kind, id, body, parentId }); }
  commentEdit(cid, body) { return this._req('PATCH', `/api/comments/${encodeURIComponent(cid)}`, { body }); }
  commentDelete(cid) { return this._req('DELETE', `/api/comments/${encodeURIComponent(cid)}`); }
  uploadMeta(payload) { return this._req('POST', '/api/meta', payload, this.registered, true); }
  metaPlayers(server, season, mode, hero, { sort = 'rank', limit = 50, offset = 0 } = {}) {
    const q = new URLSearchParams({ server, season: String(season), mode: String(mode), hero: String(hero), sort, limit: String(limit), offset: String(offset) });
    return this._req('GET', `/api/meta/players?${q}`, null, false);
  }
  aiStatus() { return this._req('GET', '/api/ai/status', null, false); }
  aiChat(body) { return this._req('POST', '/api/ai/chat', body, 'optional', true); }
  priceHistory(id, days) { return this._req('GET', `/api/prices/history/${+id}?days=${+days || 30}`, null, false); }
  sendFeedback(body) { return this._req('POST', '/api/feedback', body, false); }
  sendFarmStats(body) { return this._req('POST', '/api/stats/farm', body, false); }
  compareStats({ region, tier, league }) {
    return this._req('GET', `/api/stats/compare?region=${encodeURIComponent(region || '')}&tier=${encodeURIComponent(tier || '')}${league ? '&league=' + encodeURIComponent(league) : ''}`, null, false);
  }
  // Ligues proposées (saison + mode) et ligue par défaut.
  leagues() { return this._req('GET', '/api/leagues', null, false); }
  communityPrices() { return this._req('GET', '/api/prices/community', null, false); }
  version() { return this._req('GET', '/api/version', null, false); }
  metaIndex() { return this._req('GET', '/api/meta/index', null, false); }
  metaSnapshot(server, season, mode) {
    const q = new URLSearchParams({ server, season: String(season), mode: String(mode) });
    return this._req('GET', `/api/meta?${q}`, null, false);
  }
  voteHero(heroId, key) { return this._req('POST', '/api/heromap', { heroId, key }, this.registered); }
  heroMap() { return this._req('GET', '/api/heromap', null, false); }
  shareBuild(build) { return this._req('POST', '/api/builds', build); }
  unshareBuild(id) { return this._req('DELETE', `/api/builds/${id}`); }
  // Builds publiés : { hero, tree, q, sort } (tous facultatifs).
  listBuilds(f = {}) {
    if (typeof f === 'string') f = { hero: f };
    const p = new URLSearchParams();
    for (const k of ['hero', 'tree', 'q', 'sort']) if (f[k]) p.set(k, String(f[k]).slice(0, 60));
    const qs = p.toString();
    return this._req('GET', '/api/builds' + (qs ? '?' + qs : ''), null, false);
  }
  likeBuild(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('invalid id');
    return this._req('POST', `/api/builds/${id}/like`);
  }
  getBuild(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('invalid id');
    return this._req('GET', `/api/builds/${id}`, null, false);
  }
  unshare(id) { return this._req('DELETE', `/api/reports/${id}`); }
  siteUrl(path = '/') { return this.cfg.url.replace(/\/$/, '') + path; }

  // seasonId : saison du perso (le serveur range le prix dans sa ligue). hc : perso Hardcore (serveurs d'avant les ligues).
  queuePrice(id, price, ts, hc = false, seasonId = null) {
    this.queue.set(`${seasonId ?? (hc ? 'hc' : '')}:${id}`, { id, price, ts, ...(hc ? { hc: true } : {}), ...(seasonId != null ? { seasonId } : {}) });
  }

  // Prix vus à l'hôtel des ventes (lus dans le log). Avec un compte : envoyés avec le compte.
  // Sans compte : envoyés anonymement si les stats anonymes sont activées.
  async flushPrices() {
    const anon = !this.registered;
    if (!this.queue.size || (anon && !(this.settings.shareFarmStats && this.settings.anonId))) return 0;
    const observations = [...this.queue.values()];
    this.queue.clear();
    try {
      const r = anon
        ? await this._req('POST', '/api/prices/anon', { anonId: this.settings.anonId, observations }, false)
        : await this._req('POST', '/api/prices', { observations });
      return r.accepted;
    } catch (e) {
      for (const o of observations) { const k = `${o.seasonId ?? (o.hc ? 'hc' : '')}:${o.id}`; if (!this.queue.has(k)) this.queue.set(k, o); } // on réessaiera
      throw e;
    }
  }

  // Prix d'une ligue ; mode=hc en plus pour un serveur d'avant les ligues (il l'ignore sinon).
  async fetchPrices(league = null, hardcore = false) {
    const q = new URLSearchParams();
    if (league) q.set('league', league);
    if (hardcore) q.set('mode', 'hc');
    const qs = q.toString();
    const r = await this._req('GET', '/api/prices' + (qs ? '?' + qs : ''), null, false);
    return r.prices || {};
  }
}

module.exports = { CommunityClient };
