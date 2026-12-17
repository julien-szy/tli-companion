// Ligue saisonnière : classement du FE/h des routes publiées (une par joueur), par stratégie, sur la saison ou
// la semaine, et le défi de la semaine (stratégie la plus jouée, podium).
const LG = {
  en: {
    withBig: 'With big drops: {feh} FE/h ({fe} FE of big drops not counted)', title: 'Season league', sub: 'The best FE/h of shared farm routes, one route per player (at least 10 maps and 20 minutes). Big drops (items worth 100 FE or more each) are not counted: luck doesn’t decide the ranking. Share a route from the app to enter.',
    season: 'This season', week: 'This week', normal: 'Normal', hc: 'Hardcore', allMaps: 'All maps', allTiers: 'All Timemarks', allDepths: 'All depths',
    challenge: 'Challenge of the week', challengeOn: 'Most played strategy this week: {map}. Best FE/h until Sunday wins the podium!', noChallenge: 'No route shared this week yet: be the first!',
    rank: '#', player: 'Player', cls: 'Class', map: 'Map', feh: 'FE/h', maps: 'Maps', hours: 'Hours', none: 'No route matches these filters yet.',
    join: 'How to enter: in TLI Companion, finish a farm session, then « Share with the community ».',
  },
  fr: {
    withBig: 'Avec les gros drops : {feh} FE/h ({fe} FE de gros drops non comptés)', title: 'Ligue saisonnière', sub: 'Les meilleurs FE/h des routes de farm partagées, une route par joueur (au moins 10 cartes et 20 minutes). Les gros drops (objets à 100 FE ou plus l’unité) ne comptent pas : la chance ne fait pas le classement. Partage une route depuis l’app pour participer.',
    season: 'Cette saison', week: 'Cette semaine', normal: 'Normal', hc: 'Hardcore', allMaps: 'Toutes les cartes', allTiers: 'Tous les Timemarks', allDepths: 'Toutes les profondeurs',
    challenge: 'Défi de la semaine', challengeOn: 'Stratégie la plus jouée cette semaine : {map}. Le meilleur FE/h jusqu’à dimanche monte sur le podium !', noChallenge: 'Aucune route partagée cette semaine : sois le premier !',
    rank: 'n°', player: 'Joueur', cls: 'Classe', map: 'Carte', feh: 'FE/h', maps: 'Cartes', hours: 'Heures', none: 'Aucune route pour ces filtres pour le moment.',
    join: 'Pour participer : dans TLI Companion, termine une session de farm, puis « Partager à la communauté ».',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    withBig: "С крупным дропом: {feh} FE/h ({fe} FE крупного дропа не учтено)",
    title: "Лига сезона",
    sub: "Лучший FE/h среди опубликованных маршрутов фарма, один маршрут на игрока (минимум 10 карт и 20 минут). Крупный дроп (предметы от 100 FE за штуку) не учитывается: рейтинг решает не удача. Поделись маршрутом из приложения, чтобы участвовать.",
    season: "Этот сезон",
    week: "Эта неделя",
    normal: "Обычный",
    hc: "Хардкор",
    allMaps: "Все карты",
    allTiers: "Все Timemark",
    allDepths: "Любая глубина",
    challenge: "Испытание недели",
    challengeOn: "Самая популярная стратегия недели: {map}. Лучший FE/h до воскресенья забирает пьедестал!",
    noChallenge: "На этой неделе ещё никто не поделился маршрутом: будь первым!",
    rank: "#",
    player: "Игрок",
    cls: "Герой",
    map: "Карта",
    feh: "FE/h",
    maps: "Карты",
    hours: "Часы",
    none: "Под эти фильтры пока нет маршрутов.",
    join: "Как участвовать: в TLI Companion заверши сессию фарма, затем нажми «Поделиться с сообществом».",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    withBig: "含大额掉落：{feh} FE/h（未计入 {fe} FE 大额掉落）",
    title: "赛季联赛",
    sub: "分享的刷图路线中最高的 FE/h，每位玩家取一条路线（至少 10 张地图、20 分钟）。大额掉落（单价 100 FE 及以上的物品）不计入：排名不靠运气。在应用中分享路线即可参赛。",
    season: "本赛季",
    week: "本周",
    normal: "普通",
    hc: "专家模式",
    allMaps: "全部地图",
    allTiers: "全部 Timemark",
    allDepths: "全部深度",
    challenge: "本周挑战",
    challengeOn: "本周最热门攻略：{map}。周日前 FE/h 最高者登上领奖台！",
    noChallenge: "本周还没有人分享路线：来做第一个吧！",
    rank: "#",
    player: "玩家",
    cls: "英雄",
    map: "地图",
    feh: "FE/h",
    maps: "地图",
    hours: "小时",
    none: "暂无符合筛选条件的路线。",
    join: "参赛方式：在 TLI Companion 中完成一次刷图，然后点击「分享到社区」。",
  },
};
const LL = LG[LANG] || LG.en;
const lt = (k, v) => String(LL[k] ?? LG.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
document.title = `TLI Companion — ${lt('title')}`;
const f = { period: 'season', region: '', tier: '', depth: '' };
const DEPTHS = { '8-0': 'T8-0', '8-1': 'T8-1', '8-2': 'T8-2', profound: 'Profound', deep: 'Deep Space' };
const mapName = (x) => [x.region || x.map || '?', x.timemark ? 'T' + x.timemark : '', x.depth && DEPTHS[x.depth] ? DEPTHS[x.depth] : ''].filter(Boolean).join(', ');
const ARROW = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

async function load() {
  const p = new URLSearchParams();
  for (const k of Object.keys(f)) if (f[k]) p.set(k, f[k]);
  const [lg, ch, st] = await Promise.all([api('/api/league?' + p), api('/api/league/challenge'), api('/api/stats').catch(() => ({ regions: [], tiers: [] }))]);
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
  const c = ch.challenge;
  document.getElementById('content').innerHTML = `
    <section class="pagehead"><h1>${esc(lt('title'))}</h1><p>${esc(lt('sub'))}</p></section>
    <section class="panel lg-challenge"><h2>${esc(lt('challenge'))}</h2>
      ${c ? `<p class="soft">${esc(lt('challengeOn', { map: mapName(c) }))}</p>${(ch.podium || []).length ? `<table class="lg-pod"><tbody>${(ch.podium || []).map((x, i) => `<tr><td class="n lg-rank">${i + 1}</td><td><a href="/u/${encodeURIComponent(x.name)}"><b>${esc(x.name)}</b></a>${awardBadges(x.awards)}</td><td class="muted hide-sm">${esc(x.hero || '')}</td><td class="n"><b>${fe(x.perHour)}</b> <span class="muted">FE/h</span></td><td class="lg-go"><a href="/s/${x.id}" aria-label="${esc(mapName(c))}, ${esc(x.name)}">${ARROW}</a></td></tr>`).join('')}</tbody></table>` : ''}` : `<p class="muted">${esc(lt('noChallenge'))}</p>`}</section>
    <div class="filters lg-filters">
      <div class="seg" role="group">${['season', 'week'].map((k) => `<button type="button" class="${f.period === k ? 'on' : ''}" aria-pressed="${f.period === k}" data-p="${k}">${esc(lt(k))}</button>`).join('')}</div>
      <div class="seg" role="group">${LEAGUES.map((l) => `<button type="button" class="${curLeague().id === l.id ? 'on' : ''}" aria-pressed="${curLeague().id === l.id}" data-lg="${esc(l.id)}">${esc(l.name)}</button>`).join('')}</div>
      <select data-f="region" aria-label="${esc(lt('map'))}">${opt('', lt('allMaps'), f.region)}${(st.regions || []).map((r) => opt(r.region, r.region, f.region)).join('')}</select>
      <select data-f="tier" aria-label="Timemark">${opt('', lt('allTiers'), f.tier)}${(st.tiers || []).map((r) => opt(r.timemark, 'T' + r.timemark, f.tier)).join('')}</select>
      <select data-f="depth" aria-label="${esc(lt('allDepths'))}">${opt('', lt('allDepths'), f.depth)}${Object.entries(DEPTHS).map(([k, v]) => opt(k, v, f.depth)).join('')}</select>
    </div>
    <div class="lg-wrap">${lg.top.length ? `<table class="lg-table"><thead><tr><th class="n">${esc(lt('rank'))}</th><th>${esc(lt('player'))}</th><th class="hide-sm">${esc(lt('cls'))}</th><th>${esc(lt('map'))}</th><th class="n">${esc(lt('feh'))}</th><th class="n hide-sm">${esc(lt('maps'))}</th><th class="n hide-sm">${esc(lt('hours'))}</th></tr></thead><tbody>
      ${lg.top.map((x) => `<tr class="${x.rank <= 3 ? 'lg-top' : ''}"><td class="n lg-rank">${x.rank}</td><td><a href="/u/${encodeURIComponent(x.name)}">${esc(x.name)}</a>${awardBadges(x.awards)}</td><td class="muted hide-sm">${esc(x.hero || '–')}</td><td><a href="/s/${x.id}">${esc(mapName(x))}</a></td><td class="n"${x.bigRemoved > 0 ? ` title="${esc(lt('withBig', { feh: fe(x.rawPerHour), fe: fe(x.bigRemoved) }))}"` : ''}><b>${fe(x.perHour)}</b>${x.bigRemoved > 0 ? '<span class="muted lg-star">*</span>' : ''}</td><td class="n hide-sm">${x.runs}</td><td class="n muted hide-sm">${x.hours}</td></tr>`).join('')}
      </tbody></table>` : `<p class="empty">${esc(lt('none'))}</p>`}</div>
    <p class="muted small">${esc(lt('join'))}</p>`;
  document.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { f.period = b.dataset.p; load(); }));
  document.querySelectorAll('[data-lg]').forEach((b) => (b.onclick = () => setLeague(b.dataset.lg)));
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { f[s.dataset.f] = s.value; load(); }));
}
// Après la liste des ligues du serveur (boutons de ligue à jour).
leagueReady.then(load).catch(() => { document.getElementById('content').innerHTML = '<p class="muted">Error</p>'; });
