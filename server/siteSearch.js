// Recherche globale du site (champ de l'en-tête, layout.js) : GET /api/search?q=&lang=
// Une seule requête qui réunit :
//   - les héros (heroes.json) -> leurs builds publics (/b?tree=<slug>) ;
//   - les builds publics (/b/<id>) : titre, auteur, héros, compétence ;
//   - les fiches de /data (compétences, légendaires, objets, talents, pactes…) via datahub.js, avec un lien vers la
//     page de prix (/prices/<id>) quand l'objet a un prix ;
//   - les objets qui ont un prix mais pas de fiche ;
//   - les pages de genre de /data (/data?k=skill…).
// Limitée par IP (SEARCH_RATE par minute) et plafonnée (GROUP_MAX par groupe, TOTAL_MAX en tout).
const fs = require('fs');
const path = require('path');

const SEARCH_RATE = 90; // requêtes par minute et par IP (la frappe est déjà retardée côté page)
const GROUP_MAX = { hero: 4, build: 6, skill: 6, legendary: 6, item: 8, data: 8 };
const TOTAL_MAX = 40;
const Q_MIN = 2, Q_MAX = 60;

// Adresse d'image du jeu servie par notre copie (comme iconUrl de datahub-entities.js).
const localIcon = (u) => (u ? String(u).replace('https://cdn.tlidb.com/', '/tlidb/').replace(/^https:\/\/tlicompanion\.com\//, '/') : null);
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
// Clé d'un arbre de héros, pour relier heroes.json (« vendettas_sting ») aux arbres des builds (« Vendettas_Sting »).
const treeKey = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '_');

module.exports = function setupSiteSearch({ db, route, rateLimit, clientIp, HttpError, PUBLIC_DIR, dataSearch, pricedItems }) {
  // Héros : nom, trait, portrait et l'arbre tel que l'écrivent les builds (builddata.json, lu une fois).
  let HEROES = null;
  const heroes = () => {
    if (HEROES) return HEROES;
    const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, f), 'utf8')); } catch { return null; } };
    const slugs = new Map(((read('builddata.json') || {}).heroes || []).map((h) => [treeKey(h.slug), h.slug]));
    HEROES = ((read('heroes.json') || {}).heroes || []).map((h) => ({
      key: h.key, hero: h.hero, trait: h.trait, portrait: localIcon(h.portrait),
      slug: slugs.get(treeKey(h.key)) || slugs.get(treeKey(h.trait)) || h.trait.replace(/['’]/g, '').replace(/\s+/g, '_'),
    }));
    return HEROES;
  };
  const heroOfTree = (tree) => heroes().find((h) => treeKey(h.slug) === treeKey(tree)) || null;

  // Builds publics (même liste que /b, relue au plus une fois par minute).
  let pub = null, pubAt = 0;
  const publicBuilds = () => {
    if (pub && Date.now() - pubAt < 60000) return pub;
    pubAt = Date.now();
    try {
      pub = db.prepare(`SELECT v.id, v.title, COALESCE(u.name, '') author, v.listing FROM build_views v LEFT JOIN users u ON u.id = v.owner_id
        WHERE v.public_at IS NOT NULL ORDER BY v.public_at DESC`).all().map((r) => {
        let l = {};
        try { l = JSON.parse(r.listing) || {}; } catch { /* vide */ }
        const x = { id: r.id, title: r.title || '', author: r.author, hero: l.hero || '', heroTitle: l.heroTitle || '', tree: l.tree || '', skill: l.skill || '' };
        x.low = norm([x.title, x.author, x.hero, x.heroTitle, x.tree.replace(/_/g, ' '), x.skill].join('\n'));
        return x;
      });
    } catch { pub = []; }
    return pub;
  };

  function search(qRaw, lang) {
    const q = String(qRaw || '').trim().slice(0, Q_MAX);
    if (q.length < Q_MIN) throw new HttpError(400, `q: at least ${Q_MIN} characters`);
    const low = norm(q);
    const groups = { hero: [], build: [], skill: [], legendary: [], item: [], data: [] };
    const add = (g, x) => { if (groups[g].length < GROUP_MAX[g]) groups[g].push(x); };
    // Mieux classé : nom exact, puis début de nom, puis le reste.
    const rank = (name) => { const n = norm(name); return n === low ? 0 : n.startsWith(low) ? 1 : 2; };

    // Héros : nom ou trait.
    // Début d'un mot du nom ou du trait seulement (« ring » ne doit pas trouver « Lightbringer »).
    const words = (x) => ' ' + norm(x).replace(/[^\p{L}\p{N}]+/gu, ' ');
    const lowWords = ' ' + low.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const H = heroes().filter((h) => words(`${h.hero} ${h.trait}`).includes(lowWords)).sort((a, b) => Math.min(rank(a.trait), rank(a.hero)) - Math.min(rank(b.trait), rank(b.hero)));
    const pubs = publicBuilds();
    for (const h of H) {
      const n = pubs.filter((b) => treeKey(b.tree) === treeKey(h.slug)).length;
      add('hero', { name: h.trait, sub: h.hero, icon: h.portrait, url: `/b?tree=${encodeURIComponent(h.slug)}`, count: n });
    }

    // Builds publics.
    for (const b of pubs) {
      if (groups.build.length >= GROUP_MAX.build) break;
      if (!b.low.includes(low)) continue;
      const h = heroOfTree(b.tree);
      add('build', { name: b.title || [b.hero, b.skill].filter(Boolean).join(' · ') || b.id, sub: [b.heroTitle || (h ? h.trait : b.tree.replace(/_/g, ' ')), b.skill, b.author].filter(Boolean).join(' · '),
        icon: h ? h.portrait : null, url: `/b/${b.id}` });
    }

    // Fiches de /data, avec le prix quand il existe (par id, sinon par nom anglais).
    const P = pricedItems();
    const usedPrice = new Set();
    const priceOf = (c) => {
      const id = /^\d+$/.test(c.id) && P.byId.has(+c.id) ? +c.id : (c.en && P.byName.get(norm(c.en))) || null;
      if (id == null) return null;
      usedPrice.add(id);
      return `/prices/${id}`;
    };
    let cards = [], kinds = [];
    try { cards = dataSearch.entities(q, lang, 60); } catch { /* données absentes */ }
    try { kinds = dataSearch.kinds(lang); } catch { /* données absentes */ }
    const kindOne = Object.fromEntries(kinds.map((k) => [k.id, k.one]));
    // Pages de genre de /data (« Compétences », « Affixes »…), avant les fiches.
    for (const k of kinds) if (norm(`${k.title}\n${k.one}\n${k.id}`).includes(low)) add('data', { name: k.title, sub: k.count != null ? String(k.count) : null, kind: 'page', emoji: k.icon, url: `/data?k=${encodeURIComponent(k.id)}` });
    for (const c of cards) {
      const g = c.kind === 'skill' ? 'skill' : c.kind === 'legendary' ? 'legendary' : c.kind === 'item' || c.kind === 'goods' ? 'item' : 'data';
      if (groups[g].length >= GROUP_MAX[g]) continue;
      const price = c.kind === 'legendary' || c.kind === 'goods' || c.kind === 'item' ? priceOf(c) : null;
      add(g, { name: c.name, sub: (g === 'data' ? [kindOne[c.kind], c.type].filter(Boolean).join(' · ') : c.type) || null, kind: c.kind, icon: c.icon || null, url: `/data?k=${encodeURIComponent(c.kind)}&id=${encodeURIComponent(c.id)}`, ...(price ? { price } : {}) });
    }
    // Objets qui ont un prix mais pas de fiche trouvée : la page de prix directement.
    for (const it of P.list) {
      if (groups.item.length >= GROUP_MAX.item) break;
      if (usedPrice.has(it.id) || !norm(it.name).includes(low)) continue;
      usedPrice.add(it.id);
      add('item', { name: it.name, sub: null, kind: 'price', icon: it.img || null, url: `/prices/${it.id}`, price: `/prices/${it.id}` });
    }

    // Plafond total, dans l'ordre des groupes.
    let left = TOTAL_MAX;
    const out = [];
    for (const [id, items] of Object.entries(groups)) {
      if (!items.length || left <= 0) continue;
      const it = items.slice(0, left);
      left -= it.length;
      out.push({ id, items: it });
    }
    return { q, lang, groups: out };
  }

  route('GET', /^\/api\/search$/, (req, url) => {
    rateLimit('search:' + clientIp(req), SEARCH_RATE, 60000);
    return search(url.searchParams.get('q'), url.searchParams.get('lang') || 'en');
  });

  return { search, heroes };
};
module.exports.GROUP_MAX = GROUP_MAX;
module.exports.TOTAL_MAX = TOTAL_MAX;
module.exports.SEARCH_RATE = SEARCH_RATE;
