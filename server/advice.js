// Conseiller de farm : calculs sur les sessions de farm anonymes (table farm_stats), au cours actuel des prix.
//  - /api/advice/tiers     tier list des stratégies (S, A, B, C) par profondeur, calculée sur les vraies parties
//  - /api/advice/forme     « quoi farmer pour moi » : meilleures stratégies accessibles, ajustées à ta vitesse
//  - /api/advice/value     valeur observée de chaque mécanique (modificateur) et de chaque consommable
//  - /api/advice/simulate  simulateur de route : résultat des sessions qui ont utilisé les consommables choisis
//  - /api/advice/coach     repères de la communauté pour une stratégie (coach de fin de session)
// Règle de confidentialité commune : un chiffre n'est donné que s'il repose sur au moins MIN_PLAYERS joueurs.
// Les écarts « avec / sans » sont des corrélations observées, pas des causes : l'interface le dit au joueur.
// Une seule ligue par calcul (?league=…, sinon la ligue par défaut) : elle fait partie de toutes les clés de cache.
module.exports = function ({ db, route, statsFilters, reliablePrices, MIN_PLAYERS, heroNameMap, DEPTHS, L }) {
  const DEPTH_RANK = Object.fromEntries(DEPTHS.map((d, i) => [d, i]));
  const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const q = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
  const round = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
  const groupKey = (r) => `${r.region || '?'}|${r.timemark ?? ''}|${r.strategy_tag || ''}|${r.depth || ''}`;
  // Clé de cache : ligue résolue d'abord (absente = ligue par défaut, jamais confondue avec une autre).
  const cacheKey = (params) => L.fromQuery(params) + '|' + params.toString();

  // Route GET dont la réponse est gardée 10 min par jeu de paramètres (calculs lourds sur des milliers de sessions).
  function cachedRoute(re, fn) {
    const c = new Map();
    route('GET', re, (req, url) => {
      const k = cacheKey(url.searchParams);
      const hit = c.get(k);
      if (hit && Date.now() - hit.at < 10 * 60000) return hit.out;
      const out = fn(req, url);
      c.set(k, { at: Date.now(), out });
      if (c.size > 300) c.delete(c.keys().next().value);
      return out;
    });
  }

  // Sessions filtrées, chacune avec sa valeur au cours actuel (cache 10 min par jeu de filtres).
  const cache = new Map();
  function sessions(params) {
    const key = cacheKey(params);
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < 10 * 60000) return hit.rows;
    const { where, args } = statsFilters(params);
    const raw = db.prepare(`SELECT contributor, region, timemark, strategy_tag, depth, hero_id, runs, real_ms, map_ms, afk_ms, json
      FROM farm_stats WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 8000`).all(...args);
    const priceNow = reliablePrices(L.fromQuery(params));
    const rows = [];
    for (const r of raw) {
      let d;
      try { d = JSON.parse(r.json); } catch { continue; }
      if (!(r.runs > 0)) continue;
      let loot = 0, cost = 0;
      for (const i of d.loot || []) loot += i.qty * priceNow(i.id, i.unit);
      const items = new Set();
      for (const c of d.consumables || []) { cost += -(c.qty || 0) * priceNow(c.id, c.unit); items.add(c.id); }
      const hours = Math.max(r.real_ms, 60000) / 3600000;
      const value = loot - cost;
      rows.push({
        contributor: r.contributor, key: groupKey(r), region: r.region, timemark: r.timemark, tag: r.strategy_tag, depth: r.depth || null,
        hero: r.hero_id, runs: r.runs, hours, perHour: value / hours, perMap: value / r.runs, costPerMap: cost / r.runs,
        mapMin: r.map_ms / r.runs / 60000, efficiency: r.real_ms ? r.map_ms / r.real_ms : null, afkShare: r.real_ms ? (r.afk_ms || 0) / r.real_ms : 0,
        items, mods: new Map((d.modifiers || []).map((m) => [m.desc, m.perMap])),
        consumables: d.consumables || [],
      });
    }
    cache.set(key, { at: Date.now(), rows });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return rows;
  }

  // Résumé d'un ensemble de sessions (null si moins de MIN_PLAYERS joueurs).
  function summary(rows) {
    const players = new Set(rows.map((r) => r.contributor)).size;
    if (players < MIN_PLAYERS) return null;
    const ph = rows.map((r) => r.perHour);
    return {
      sessions: rows.length, players,
      median: round(median(ph), 0), p25: round(q(ph, 0.25), 0), p75: round(q(ph, 0.75), 0),
      perMap: round(median(rows.map((r) => r.perMap))), costPerMap: round(median(rows.map((r) => r.costPerMap))),
      mapMin: round(median(rows.map((r) => r.mapMin)), 2), efficiency: round(median(rows.map((r) => r.efficiency).filter((v) => v != null)), 3),
    };
  }
  // Sessions regroupées par stratégie (région + Timemark + type + profondeur).
  function strategies(rows) {
    const g = new Map();
    for (const r of rows) { if (!g.has(r.key)) g.set(r.key, []); g.get(r.key).push(r); }
    const out = [];
    for (const list of g.values()) {
      const s = summary(list);
      if (!s) continue;
      const r0 = list[0];
      out.push({ region: r0.region, timemark: r0.timemark, tag: r0.tag, depth: r0.depth, ...s, rows: list });
    }
    return out;
  }
  const strip = ({ rows, ...s }) => s;

  // ---------- Tier list (S / A / B / C), par profondeur ----------
  route('GET', /^\/api\/advice\/tiers$/, (req, url) => {
    const p = new URLSearchParams(url.searchParams);
    const all = strategies(sessions(p));
    const byDepth = {};
    for (const s of all) (byDepth[s.depth || 'other'] = byDepth[s.depth || 'other'] || []).push(s);
    const tiers = {};
    for (const [depth, list] of Object.entries(byDepth)) {
      list.sort((a, b) => b.median - a.median);
      // Rang dans la profondeur : S = 15 % du haut, A = 25 % suivants, B = 30 %, C = le reste.
      tiers[depth] = list.map((s, i) => {
        const r = list.length > 1 ? i / (list.length - 1) : 0;
        return { ...strip(s), tier: r <= 0.15 ? 'S' : r <= 0.4 ? 'A' : r <= 0.7 ? 'B' : 'C' };
      });
    }
    return { tiers, depths: DEPTHS.filter((d) => tiers[d]), minPlayers: MIN_PLAYERS, generatedAt: Date.now() };
  });

  // ---------- Quoi farmer pour moi ----------
  // hero = numéro de classe ; depth = profondeur la plus haute que le joueur fait ; mapMin = sa durée moyenne de
  // carte ; current = son FE/h actuel. Les stratégies plus profondes que lui sont écartées ; le FE/h attendu est
  // ajusté à sa vitesse (une carte 20 % plus lente que la médiane = environ 20 % de FE/h en moins, borné).
  route('GET', /^\/api\/advice\/forme$/, (req, url) => {
    const sp = url.searchParams;
    const hero = sp.get('hero') ? +sp.get('hero') : null;
    const maxDepth = DEPTH_RANK[sp.get('depth')] ?? null;
    const myMapMin = +sp.get('mapMin') || null;
    const current = +sp.get('current') || null;
    const base = new URLSearchParams();
    base.set('league', L.fromQuery(sp));
    if (sp.get('server')) base.set('server', sp.get('server'));
    const all = strategies(sessions(base)).filter((s) => maxDepth == null || s.depth == null || DEPTH_RANK[s.depth] <= maxDepth);
    const names = heroNameMap();
    const picks = all.map((s) => {
      // Même classe : si au moins MIN_PLAYERS joueurs de ta classe font cette stratégie, on prend leur médiane.
      const mine = hero != null ? summary(s.rows.filter((r) => r.hero === hero)) : null;
      const basis = mine || s;
      const speed = myMapMin && basis.mapMin ? Math.min(1.4, Math.max(0.6, basis.mapMin / myMapMin)) : 1;
      const expected = basis.median * speed;
      return {
        ...strip(s), sameClass: mine ? { players: mine.players, sessions: mine.sessions, median: mine.median } : null,
        speedFactor: round(speed, 2), expected: round(expected, 0), gain: current ? round(expected - current, 0) : null,
        heroName: hero != null ? names[hero] || null : null,
      };
    }).sort((a, b) => b.expected - a.expected);
    return { picks: picks.slice(0, 8), considered: all.length, minPlayers: MIN_PLAYERS };
  });

  // ---------- Valeur des mécaniques et des consommables ----------
  // Pour une stratégie (filtres), on compare le profit par carte des sessions AVEC et SANS chaque mécanique
  // (présente au moins une carte sur deux) ou consommable. Il faut MIN_PLAYERS joueurs de chaque côté.
  // Calcul lourd (une comparaison par mécanique) : le résultat est gardé 10 min par jeu de filtres, sinon chaque
  // ouverture de l'onglet bloquerait le serveur (Node n'a qu'un fil d'exécution).
  const valueCache = new Map();
  route('GET', /^\/api\/advice\/value$/, (req, url) => {
    const vkey = cacheKey(url.searchParams);
    const vhit = valueCache.get(vkey);
    if (vhit && Date.now() - vhit.at < 10 * 60000) return vhit.out;
    const out = adviceValue(url);
    valueCache.set(vkey, { at: Date.now(), out });
    if (valueCache.size > 200) valueCache.delete(valueCache.keys().next().value);
    return out;
  });
  function adviceValue(url) {
    const rows = sessions(new URLSearchParams(url.searchParams));
    const base = summary(rows);
    if (!base) return { enough: false, players: new Set(rows.map((r) => r.contributor)).size, minPlayers: MIN_PLAYERS };
    // Médianes « avec / sans » sans re-trier pour chaque mécanique : les sessions sont triées une fois par profit
    // par carte et par FE/h, puis la médiane d'un sous-ensemble se lit en parcourant la liste triée (mêmes valeurs
    // que median() : moyenne des deux du milieu pour un nombre pair).
    // Chaque comparaison reçoit la liste des sessions « avec » (indices) : le côté « avec » coûte sa taille, et le
    // côté « sans » se déduit par complément (marqueurs dans des tableaux typés, aucun tri ni Set par mécanique).
    const N = rows.length;
    const cid = new Map();
    const who = new Int32Array(N);
    rows.forEach((r, i) => { if (!cid.has(r.contributor)) cid.set(r.contributor, cid.size); who[i] = cid.get(r.contributor); });
    const P = cid.size;
    const perPlayer = new Int32Array(P);
    for (let i = 0; i < N; i++) perPlayer[who[i]]++;
    const order = (field) => Int32Array.from(rows.keys()).sort((a, b) => rows[a][field] - rows[b][field]);
    const byPerMap = order('perMap'), byPerHour = order('perHour');
    const mark = new Uint8Array(N), yesPerPlayer = new Int32Array(P);
    const medianIn = (sorted, field, want, n) => {
      if (!n) return null;
      const lo = (n - 1) >> 1, hi = n >> 1;
      let k = 0, a = null;
      for (let j = 0; j < N; j++) {
        const i = sorted[j];
        if (mark[i] !== want) continue;
        if (k === lo) a = rows[i][field];
        if (k === hi) return (a + rows[i][field]) / 2;
        k++;
      }
      return null;
    };
    const compare = (yes) => {
      const ny = yes.length, nn = N - ny;
      let py = 0, gone = 0; // joueurs du côté « avec », et joueurs dont TOUTES les sessions sont « avec »
      for (const i of yes) { const c = who[i]; if (yesPerPlayer[c]++ === 0) py++; if (yesPerPlayer[c] === perPlayer[c]) gone++; }
      const pn = P - gone;
      let out = null;
      if (py >= MIN_PLAYERS && pn >= MIN_PLAYERS) {
        for (const i of yes) mark[i] = 1;
        const yPerMap = round(medianIn(byPerMap, 'perMap', 1, ny)), nPerMap = round(medianIn(byPerMap, 'perMap', 0, nn));
        out = { withPerMap: yPerMap, withoutPerMap: nPerMap, uplift: round(yPerMap - nPerMap),
          withPerHour: round(medianIn(byPerHour, 'perHour', 1, ny), 0), withoutPerHour: round(medianIn(byPerHour, 'perHour', 0, nn), 0),
          players: Math.min(py, pn), sessions: ny };
        for (const i of yes) mark[i] = 0;
      }
      for (const i of yes) yesPerPlayer[who[i]] = 0;
      return out;
    };
    // Mécanique retenue si présente dans au moins 5 sessions ; « avec » = présente au moins une carte sur deux.
    const modSeen = new Map(), modYes = new Map();
    rows.forEach((r, i) => {
      for (const [desc, v] of r.mods) {
        modSeen.set(desc, (modSeen.get(desc) || 0) + 1);
        if ((v || 0) >= 0.5) { if (!modYes.has(desc)) modYes.set(desc, []); modYes.get(desc).push(i); }
      }
    });
    const mechanics = [];
    for (const [desc, n] of modSeen) {
      if (n < 5) continue;
      const c = compare(modYes.get(desc) || []);
      if (c) mechanics.push({ desc, ...c });
    }
    const itemInfo = new Map(), itemYes = new Map();
    rows.forEach((r, i) => {
      for (const c of r.consumables) {
        const it = itemInfo.get(c.id) || { id: c.id, name: c.name, img: c.img || null, n: 0, perMap: 0 };
        it.n++; it.perMap += -(c.qty || 0) / r.runs;
        itemInfo.set(c.id, it);
      }
      for (const id of r.items) { if (!itemYes.has(id)) itemYes.set(id, []); itemYes.get(id).push(i); }
    });
    const priceNow = reliablePrices(L.fromQuery(url.searchParams));
    const consumables = [];
    for (const it of itemInfo.values()) {
      if (it.n < 5) continue;
      const c = compare(itemYes.get(it.id) || []);
      if (!c) continue;
      const perMap = it.perMap / it.n;
      const costPerMap = perMap * priceNow(it.id, 0);
      consumables.push({ id: it.id, name: it.name, img: it.img, usedPerMap: round(perMap, 2), costPerMap: round(costPerMap), ...c, net: c.uplift != null ? round(c.uplift - costPerMap) : null });
    }
    mechanics.sort((a, b) => b.uplift - a.uplift);
    consumables.sort((a, b) => (b.net ?? -1e9) - (a.net ?? -1e9));
    return { enough: true, base, mechanics: mechanics.slice(0, 40), consumables: consumables.slice(0, 40), minPlayers: MIN_PLAYERS };
  }

  // ---------- Simulateur de route ----------
  // Filtres de stratégie + items=1,2,3 : résultat des sessions qui ont utilisé TOUS ces consommables, face à
  // l'ensemble de la stratégie. Renvoie aussi les consommables disponibles pour composer la route.
  route('GET', /^\/api\/advice\/simulate$/, (req, url) => {
    const p = new URLSearchParams(url.searchParams);
    const wanted = String(p.get('items') || '').split(',').map((x) => +x).filter((x) => x > 0).slice(0, 8);
    p.delete('items');
    const rows = sessions(p);
    const all = summary(rows);
    const picked = wanted.length ? rows.filter((r) => wanted.every((id) => r.items.has(id))) : rows;
    const sim = summary(picked);
    const counts = new Map();
    for (const r of rows) for (const c of r.consumables) {
      const x = counts.get(c.id) || { id: c.id, name: c.name, img: c.img || null, sessions: 0 };
      x.sessions++; counts.set(c.id, x);
    }
    return {
      all, sim, wanted, matched: picked.length, minPlayers: MIN_PLAYERS,
      available: [...counts.values()].filter((x) => x.sessions >= 3).sort((a, b) => b.sessions - a.sessions).slice(0, 40),
    };
  });

  // ---------- Prédicteur de drop ----------
  // Pour une stratégie (filtres) : chaque objet ramassé, sa quantité moyenne par carte et « 1 tous les N cartes »,
  // avec sa valeur au cours actuel. q=texte filtre par nom. Il faut MIN_PLAYERS joueurs qui ont trouvé l'objet.
  cachedRoute(/^\/api\/advice\/drops$/, (req, url) => {
    const p = new URLSearchParams(url.searchParams);
    const text = String(p.get('q') || '').toLowerCase().slice(0, 60);
    p.delete('q');
    const { where, args } = statsFilters(p);
    const raw = db.prepare(`SELECT contributor, runs, json FROM farm_stats WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 8000`).all(...args);
    const players = new Set(raw.map((r) => r.contributor)).size;
    if (players < MIN_PLAYERS) return { enough: false, players, minPlayers: MIN_PLAYERS };
    const priceNow = reliablePrices(L.fromQuery(p));
    let runs = 0;
    const it = new Map();
    for (const r of raw) {
      let d;
      try { d = JSON.parse(r.json); } catch { continue; }
      runs += r.runs;
      for (const l of d.loot || []) {
        if (!(l.qty > 0)) continue;
        const x = it.get(l.id) || { id: l.id, name: l.name || null, img: l.img || null, qty: 0, finders: new Set(), unit: l.unit };
        x.qty += l.qty; x.finders.add(r.contributor);
        if (!x.name && l.name) { x.name = l.name; x.img = l.img || null; }
        it.set(l.id, x);
      }
    }
    const list = [];
    for (const x of it.values()) {
      if (x.finders.size < MIN_PLAYERS) continue;
      if (text && !(x.name || '').toLowerCase().includes(text)) continue;
      const perMap = x.qty / runs;
      const unit = priceNow(x.id, x.unit);
      list.push({ id: x.id, name: x.name, img: x.img, perMap: round(perMap, 4), mapsPerDrop: perMap > 0 ? round(1 / perMap, perMap < 1 ? 0 : 2) : null,
        unit: round(unit, 2), valuePerMap: round(perMap * unit, 2), finders: x.finders.size });
    }
    list.sort((a, b) => (text ? a.mapsPerDrop - b.mapsPerDrop : b.valuePerMap - a.valuePerMap));
    return { enough: true, runs, players, items: list.slice(0, 150), minPlayers: MIN_PLAYERS };
  });

  // ---------- Coach de session ----------
  // Repères de la stratégie : médiane de tous et médiane du quart le plus rentable (« ce que font les meilleurs »).
  cachedRoute(/^\/api\/advice\/coach$/, (req, url) => {
    const rows = sessions(new URLSearchParams(url.searchParams));
    const all = summary(rows);
    if (!all) return { enough: false, minPlayers: MIN_PLAYERS };
    const cut = q(rows.map((r) => r.perHour), 0.75);
    const top = summary(rows.filter((r) => r.perHour >= cut)) || null;
    const topItems = new Map();
    const topRows = rows.filter((r) => r.perHour >= cut);
    for (const r of topRows) for (const c of r.consumables) {
      const x = topItems.get(c.id) || { id: c.id, name: c.name, img: c.img || null, n: 0 };
      x.n++; topItems.set(c.id, x);
    }
    return {
      enough: true, all, top,
      afkShare: round(median(rows.map((r) => r.afkShare)), 3),
      topItems: [...topItems.values()].map((x) => ({ ...x, share: round(x.n / topRows.length, 2) })).filter((x) => x.share >= 0.3).sort((a, b) => b.n - a.n).slice(0, 6),
    };
  });
};
