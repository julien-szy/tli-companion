// Profil public d'un joueur (/u/<pseudo>) : ses routes de farm publiées, ses builds partagés, ses records.
const PF = {
  en: { title: 'Player profile', since: 'Member since {d}', routes: 'Shared routes', builds: 'Shared builds', hours: 'Hours shared', likes: 'Likes received',
    best: 'Best route: {feh} FE/h on {map}', none: 'Nothing shared yet.', notFound: 'Player not found.', map: 'Route', feh: 'FE/h', maps: 'Maps', date: 'Date' },
  fr: { title: 'Profil du joueur', since: 'Membre depuis le {d}', routes: 'Routes partagées', builds: 'Builds partagés', hours: 'Heures partagées', likes: 'J’aime reçus',
    best: 'Meilleure route : {feh} FE/h sur {map}', none: 'Rien de partagé pour le moment.', notFound: 'Joueur introuvable.', map: 'Route', feh: 'FE/h', maps: 'Cartes', date: 'Date' },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Профиль игрока",
    since: "С нами с {d}",
    routes: "Опубликованные маршруты",
    builds: "Опубликованные билды",
    hours: "Часов опубликовано",
    likes: "Получено лайков",
    best: "Лучший маршрут: {feh} FE/h на {map}",
    none: "Пока ничего не опубликовано.",
    notFound: "Игрок не найден.",
    map: "Маршрут",
    feh: "FE/h",
    maps: "Карты",
    date: "Дата",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "玩家资料",
    since: "{d} 加入",
    routes: "分享的路线",
    builds: "分享的构筑",
    hours: "分享时长",
    likes: "获得点赞",
    best: "最佳路线：{map}，{feh} FE/h",
    none: "尚未分享任何内容。",
    notFound: "未找到该玩家。",
    map: "路线",
    feh: "FE/h",
    maps: "地图",
    date: "日期",
  },
};
const PL = PF[LANG] || PF.en;
const pft = (k, v) => String(PL[k] ?? PF.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));

(async () => {
  const root = document.getElementById('content');
  const name = decodeURIComponent(location.pathname.split('/')[2] || '');
  let p;
  try { p = await api('/api/profile/' + encodeURIComponent(name)); } catch { root.innerHTML = `<p class="muted">${esc(pft('notFound'))}</p>`; return; }
  document.title = `TLI Companion — ${p.name}`;
  const date = (ts) => new Date(ts).toLocaleDateString(LOCALE);
  const kpi = (k, v) => `<div><div class="v">${esc(String(v))}</div><div class="k">${esc(pft(k))}</div></div>`;
  const heart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>';
  root.innerHTML = `
    <section class="pagehead"><h1>${esc(p.name)}${awardBadges(p.awards)}</h1><p class="muted">${esc(pft('since', { d: date(p.since) }))}</p>
      ${p.best ? `<p>${esc(pft('best', { feh: fe(p.best.perHour), map: p.best.map || '?' }))}</p>` : ''}</section>
    <div class="stats pf-stats">${kpi('routes', p.totals.routes)}${kpi('builds', p.totals.builds)}${kpi('hours', p.totals.hours)}${kpi('likes', p.totals.likes)}</div>
    <section class="panel"><h2>${esc(pft('routes'))}</h2>${p.routes.length ? `<div class="tbl"><table><thead><tr><th>${esc(pft('map'))}</th><th class="n">${esc(pft('feh'))}</th><th class="n">${esc(pft('maps'))}</th><th class="n">${esc(pft('date'))}</th></tr></thead><tbody>
      ${p.routes.map((r) => `<tr><td><a href="/s/${r.id}">${esc(r.title || r.map || '?')}</a>${r.hero ? ` <span class="muted pf-hero">${esc(r.hero)}</span>` : ''}</td><td class="n"><b>${fe(r.perHour)}</b></td><td class="n">${r.runs}</td><td class="n muted">${date(r.at)}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="muted">${esc(pft('none'))}</p>`}</section>
    <section class="panel"><h2>${esc(pft('builds'))}</h2>${p.builds.length ? `<ul class="acc-list">${p.builds.map((b) => `<li><a href="/b/${b.id}"><b>${esc(b.title)}</b><span class="muted acc-likes">${heart}${b.likes}</span></a></li>`).join('')}</ul>` : `<p class="muted">${esc(pft('none'))}</p>`}</section>`;
})();
