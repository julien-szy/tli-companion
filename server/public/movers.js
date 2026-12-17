// Page Prix, vue « Ce qui bouge » (/prices?view=movers) : les objets dont le prix a le plus monté ou baissé
// sur 3 jours (moyenne des 3 derniers jours, variation en %), et ce que ça change par carte selon le loot réel
// des routes de farm (toutes, ou une stratégie : région, Timemark, type). L'app ouvre cette page avec la
// stratégie du joueur (?region=…&tier=…&tag=…).
const M = {
  en: {
    tabAll: 'All prices', tabMovers: 'What moves (3 days)',
    intro: 'Items whose price changed the most over the last 3 days, and what it changes per map with the loot of real farm routes.',
    route: 'Route', allRoutes: 'All routes', region: 'Region', tier: 'Timemark', tag: 'Type', any: 'Any',
    sortImpact: 'Effect per map', sortPct: 'Change in %', up: 'Rising', down: 'Falling',
    item: 'Item', price: 'Price', avg3: '3-day average', ch3: '3 days', perMap: 'Per map', impact: 'Effect per map',
    sum: 'Over 3 days, the price changes make this route earn {v} FE per map ({p}).', sumNone: 'Not enough farm sessions for this route yet.',
    base: 'Loot of {s} farm sessions ({r} maps, {p} players, last 30 days).', none: 'Nothing for now.',
    how: '3 days = current price compared with the median price 3 days ago. Per map = average quantity dropped per map on this route. Effect per map = per map × price change. Items seen by at least 2 players only.',
    loading: 'Loading…', mine: 'Open with my route from the app: Sessions › a session › “What moves”.',
  },
  fr: {
    tabAll: 'Tous les prix', tabMovers: 'Ce qui bouge (3 jours)',
    intro: "Les objets dont le prix a le plus changé ces 3 derniers jours, et ce que ça change par carte avec le loot de vraies routes de farm.",
    route: 'Route', allRoutes: 'Toutes les routes', region: 'Région', tier: 'Timemark', tag: 'Type', any: 'Tous',
    sortImpact: 'Effet par carte', sortPct: 'Variation en %', up: 'En hausse', down: 'En baisse',
    item: 'Objet', price: 'Prix', avg3: 'Moyenne 3 jours', ch3: '3 jours', perMap: 'Par carte', impact: 'Effet par carte',
    sum: 'Sur 3 jours, les changements de prix font gagner {v} FE par carte à cette route ({p}).', sumNone: "Pas encore assez de sessions de farm pour cette route.",
    base: 'Loot de {s} sessions de farm ({r} cartes, {p} joueurs, 30 derniers jours).', none: "Rien pour l'instant.",
    how: "3 jours = prix actuel comparé au prix médian d'il y a 3 jours. Par carte = quantité moyenne lootée par carte sur cette route. Effet par carte = par carte × variation du prix. Seulement les objets vus par au moins 2 joueurs.",
    loading: 'Chargement…', mine: "Ouvre-la avec ta route depuis l'app : Sessions › une session › « Ce qui bouge ».",
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    tabAll: "Все цены",
    tabMovers: "Что меняется (3 дня)",
    intro: "Предметы, цена которых сильнее всего изменилась за последние 3 дня, и как это влияет на доход с карты по луту реальных маршрутов фарма.",
    route: "Маршрут",
    allRoutes: "Все маршруты",
    region: "Регион",
    tier: "Timemark",
    tag: "Тип",
    any: "Любой",
    sortImpact: "Эффект на карту",
    sortPct: "Изменение в %",
    up: "Растут",
    down: "Падают",
    item: "Предмет",
    price: "Цена",
    avg3: "Среднее за 3 дня",
    ch3: "3 дня",
    perMap: "На карту",
    impact: "Эффект на карту",
    sum: "За 3 дня из-за изменения цен этот маршрут приносит {v} FE за карту ({p}).",
    sumNone: "Для этого маршрута пока мало сессий фарма.",
    base: "Лут из {s} сессий фарма ({r} карт, {p} игроков, последние 30 дней).",
    none: "Пока ничего.",
    how: "3 дня = текущая цена в сравнении с медианой 3 дня назад. На карту = среднее количество дропа за карту на этом маршруте. Эффект на карту = на карту × изменение цены. Только предметы, которые видели минимум 2 игрока.",
    loading: "Загрузка…",
    mine: "Открой со своим маршрутом из приложения: Сессии › сессия › «Что меняется».",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    tabAll: "全部价格",
    tabMovers: "价格异动（3 天）",
    intro: "近 3 天价格变化最大的物品，以及按真实刷图路线的掉落计算，对每图收益的影响。",
    route: "路线",
    allRoutes: "全部路线",
    region: "地区",
    tier: "Timemark",
    tag: "类型",
    any: "不限",
    sortImpact: "每图影响",
    sortPct: "涨跌幅 %",
    up: "上涨",
    down: "下跌",
    item: "物品",
    price: "价格",
    avg3: "3 天均价",
    ch3: "3 天",
    perMap: "每图",
    impact: "每图影响",
    sum: "近 3 天的价格变化使该路线每图收益变动 {v} FE（{p}）。",
    sumNone: "该路线的刷图记录暂时不足。",
    base: "基于 {s} 条刷图记录的掉落（{r} 张地图，{p} 名玩家，近 30 天）。",
    none: "暂无内容。",
    how: "3 天 = 当前价格与 3 天前中位价格对比。每图 = 该路线每张地图的平均掉落数量。每图影响 = 每图 × 价格变化。仅统计至少 2 名玩家见过的物品。",
    loading: "加载中…",
    mine: "从应用中用我的路线打开：记录 › 选择一条记录 › 「价格异动」。",
  },
};
const mt = (k, v) => String((M[LANG] || M.en)[k] ?? M.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
// Flèches de l'interface (SVG en trait, couleur du texte).
const ARROW_UP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/></svg>';
const ARROW_DOWN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l6 6 4-4 6 7"/><path d="M15 16h5v-5"/></svg>';
(function movers() {
  const qs = new URLSearchParams(location.search);
  const isMovers = qs.get('view') === 'movers';
  $('prViews').innerHTML = `<a class="${isMovers ? '' : 'on'}" href="/prices"${isMovers ? '' : ' aria-current="page"'}>${esc(mt('tabAll'))}</a><a class="${isMovers ? 'on' : ''}" href="/prices?view=movers"${isMovers ? ' aria-current="page"' : ''}>${esc(mt('tabMovers'))}</a>`;
  if (!isMovers) return;
  document.querySelector('.pr-layout').hidden = true;
  const box = $('moversBox');
  box.hidden = false;
  const TAGS = ['mapping', 'boss', 'netherrealm', 'dream', 'vorax', 'overrealm', 'sandlord', 'clockwork', 'blacksail', 'deepspace', 'leveling', 'other'];
  let sort = 'impact';
  let data = null;
  const f = { region: qs.get('region') || '', tier: qs.get('tier') || '', tag: qs.get('tag') || '' };
  box.innerHTML = `<p class="muted">${esc(mt('intro'))}</p>
    <div class="mv-tools">
      <label class="flt">${esc(mt('region'))}<select id="mvRegion"><option value="">${esc(mt('any'))}</option></select></label>
      <label class="flt">${esc(mt('tier'))}<select id="mvTier"><option value="">${esc(mt('any'))}</option></select></label>
      <label class="flt">${esc(mt('tag'))}<select id="mvTag"><option value="">${esc(mt('any'))}</option>${TAGS.map((k) => `<option value="${k}">${esc(t('tag_' + k))}</option>`).join('')}</select></label>
      <div class="seg mv-sort"><button data-sort="impact">${esc(mt('sortImpact'))}</button><button data-sort="pct">${esc(mt('sortPct'))}</button></div>
    </div>
    <div class="panel mv-sum" id="mvSum"><span class="muted">${esc(mt('loading'))}</span></div>
    <div class="mv-cols"><div class="panel"><h2 class="mv-h up">${ARROW_UP}${esc(mt('up'))}</h2><div id="mvUp"></div></div>
      <div class="panel"><h2 class="mv-h down">${ARROW_DOWN}${esc(mt('down'))}</h2><div id="mvDown"></div></div></div>
    <p class="muted small">${esc(mt('how'))}</p><p class="muted small">${esc(mt('mine'))}</p>`;
  api('/api/stats').catch(() => ({})).then((s) => {
    $('mvRegion').insertAdjacentHTML('beforeend', (s.regions || []).map((r) => `<option value="${esc(r.region)}">${esc(r.region)}</option>`).join(''));
    $('mvTier').insertAdjacentHTML('beforeend', (s.tiers || []).map((r) => `<option value="${r.timemark}">${esc(t('timemarkN', { n: r.timemark }))}</option>`).join(''));
    // Région ou Timemark venus du lien (app) mais absents de la liste : on les ajoute.
    for (const [id, v, label] of [['mvRegion', f.region, f.region], ['mvTier', f.tier, f.tier && t('timemarkN', { n: f.tier })]]) {
      if (v && ![...$(id).options].some((o) => o.value === v)) $(id).insertAdjacentHTML('beforeend', `<option value="${esc(v)}">${esc(label)}</option>`);
      $(id).value = v;
    }
  });
  $('mvTag').value = f.tag;
  for (const [id, k] of [['mvRegion', 'region'], ['mvTier', 'tier'], ['mvTag', 'tag']]) $(id).onchange = (e) => { f[k] = e.target.value; load(); };
  box.querySelectorAll('[data-sort]').forEach((b) => (b.onclick = () => { sort = b.dataset.sort; draw(); }));

  const pc = (v) => `<span class="${v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${(v * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} %</span>`;
  const feS = (v) => `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${Math.abs(v) >= 100 ? nf0.format(v) : v.toLocaleString(LOCALE, { maximumFractionDigits: 2 })}</span>`;
  const table = (rows) => (rows.length ? `<table class="mv-table"><thead><tr><th>${esc(mt('item'))}</th><th class="n">${esc(mt('price'))}</th><th class="n hide-sm">${esc(mt('avg3'))}</th>
      <th class="n">${esc(mt('ch3'))}</th><th class="n hide-sm">${esc(mt('perMap'))}</th><th class="n">${esc(mt('impact'))}</th></tr></thead><tbody>
      ${rows.map((i) => `<tr data-id="${i.id}"><td><span class="pr-name">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy">` : '<span class="pr-noimg"></span>'}<a class="row-l" href="/prices/${i.id}">${esc(i.name)}</a></span></td>
        <td class="n"><b>${esc(nfP(i.price))}</b></td><td class="n hide-sm muted">${i.avg3 != null ? esc(nfP(i.avg3)) : '–'}</td>
        <td class="n">${pc(i.ch3)}</td><td class="n hide-sm muted">${i.perMap ? i.perMap.toLocaleString(LOCALE, { maximumFractionDigits: 3 }) : '–'}</td>
        <td class="n">${i.perMap ? feS(i.impact) : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table>`
    : `<p class="muted">${esc(mt('none'))}</p>`);
  function draw() {
    box.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('on', b.dataset.sort === sort));
    if (!data) return;
    const key = sort === 'impact' && data.runs ? (i) => i.impact : (i) => i.ch3;
    const list = data.items.filter((i) => (sort === 'impact' && data.runs ? i.perMap > 0 : true));
    const up = list.filter((i) => key(i) > 0).sort((a, b) => key(b) - key(a)).slice(0, 15);
    const down = list.filter((i) => key(i) < 0).sort((a, b) => key(a) - key(b)).slice(0, 15);
    $('mvUp').innerHTML = table(up);
    $('mvDown').innerHTML = table(down);
    box.querySelectorAll('tr[data-id]').forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest('a')) location.href = `/prices/${tr.dataset.id}`; }));
    if (!data.runs) { $('mvSum').innerHTML = `<span class="muted">${esc(mt('sumNone'))}</span>`; return; }
    const total = data.items.reduce((s, i) => s + i.impact, 0);
    const before = data.items.reduce((s, i) => s + i.perMap * i.old3, 0);
    $('mvSum').innerHTML = `<b>${mt('sum', { v: feS(total), p: before ? pc(total / before) : '–' })}</b>
      <div class="muted small">${esc(mt('base', { s: data.sessions, r: nf0.format(data.runs), p: data.players }))}</div>`;
  }
  async function load() {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    history.replaceState(null, '', `/prices?view=movers${p.toString() ? '&' + p : ''}`);
    $('mvSum').innerHTML = `<span class="muted">${esc(mt('loading'))}</span>`;
    try { data = await api('/api/prices/movers?' + p); } catch (e) { $('mvSum').textContent = e.message; return; }
    draw();
  }
  load();
})();
