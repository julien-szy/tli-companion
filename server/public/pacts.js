// Page Pactes : tous les pactes du jeu, ceux que les routes partagées utilisent le plus (petite flamme sur les
// plus utilisés), et ma collection. Connecté, la collection est gardée sur le compte : l'app s'en sert pour
// pré-remplir les pactes de loot quand on partage une route. Sans compte, elle reste dans ce navigateur et passe
// sur le compte à la première connexion.
const P = {
  en: {
    title: 'Pactspirits', sub: 'Every pactspirit in the game (combat and loot), the loot pactspirits farm routes use the most, and your collection.',
    loginT: 'Save your collection to your account', loginP: 'Signed in, TLI Companion fills in your loot pactspirits for you when you share a farm route. Without an account, your collection stays in this browser.',
    signIn: 'Sign in with Google', saved: 'Saved to your account', savedLocal: 'Saved in this browser', saving: 'Saving…',
    search: 'Search a pactspirit', all: 'All', drop: 'Drop pacts', mine: 'My collection', used: 'Used in routes',
    sortUse: 'Most used', sortName: 'Name', sortFe: 'Best FE/h',
    have: 'I have it', level: 'Level', lv: 'Lv. {n}', lvAny: 'Level ?',
    routes: '{n} routes', players: '{n} players', feh: '{v} FE/h on average (no big drops)', topLv: 'often level {n}',
    flame: 'Among the most used loot pactspirits in shared routes', flameTop: 'The most used loot pactspirit',
    none: 'No pactspirit found.', count: '{n} pactspirits, {m} in your collection',
    how: 'Usage: loot pactspirits picked by players when they share a route (last 120 days, {n} routes). FE/h on average is that of these routes, not the pactspirit alone, without big drops (items worth 100 FE or more each).',
    colName: 'Pactspirit', colType: 'Type', colRoutes: 'Routes', colPlayers: 'Players', colFeh: 'FE/h on avg.', colLevel: 'Usual level', colHave: 'In my collection',
    top: 'Top 5', top1: 'Most used',
    dropTag: 'Drop', r: { Legendary: 'Legendary', Rare: 'Rare', Magic: 'Magic' },
  },
  fr: {
    title: 'Pactes', sub: 'Tous les pactes du jeu (combat et loot), les pactes de loot les plus utilisés par les routes de farm, et ta collection.',
    loginT: 'Garde ta collection sur ton compte', loginP: 'Connecté, TLI Companion remplit tes pactes de loot à ta place quand tu partages une route de farm. Sans compte, ta collection reste dans ce navigateur.',
    signIn: 'Se connecter avec Google', saved: 'Enregistré sur ton compte', savedLocal: 'Enregistré dans ce navigateur', saving: 'Enregistrement…',
    search: 'Chercher un pacte', all: 'Tous', drop: 'Pactes de loot', mine: 'Ma collection', used: 'Utilisés dans des routes',
    sortUse: 'Les plus utilisés', sortName: 'Nom', sortFe: 'Meilleur FE/h',
    have: "Je l'ai", level: 'Niveau', lv: 'Niv. {n}', lvAny: 'Niveau ?',
    routes: '{n} routes', players: '{n} joueurs', feh: '{v} FE/h en moyenne (sans gros drops)', topLv: 'souvent niveau {n}',
    flame: 'Parmi les pactes de loot les plus utilisés dans les routes partagées', flameTop: 'Le pacte de loot le plus utilisé',
    none: 'Aucun pacte trouvé.', count: '{n} pactes, {m} dans ta collection',
    how: "Utilisation : pactes de loot choisis par les joueurs quand ils partagent une route (120 derniers jours, {n} routes). Le FE/h moyen est celui de ces routes, pas celui du pacte seul, sans les gros drops (objets à 100 FE ou plus l'unité).",
    colName: 'Pacte', colType: 'Type', colRoutes: 'Routes', colPlayers: 'Joueurs', colFeh: 'FE/h moyen', colLevel: 'Niveau courant', colHave: 'Dans ma collection',
    top: 'Top 5', top1: 'Le plus utilisé',
    dropTag: 'Loot', r: { Legendary: 'Légendaire', Rare: 'Rare', Magic: 'Magique' },
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Pactspirits",
    sub: "Все pactspirits игры (боевые и на лут), pactspirits на лут, которые чаще всего используют в маршрутах фарма, и твоя коллекция.",
    loginT: "Сохрани коллекцию в аккаунте",
    loginP: "Если ты вошёл, TLI Companion сам подставит твои pactspirits на лут, когда ты делишься маршрутом фарма. Без аккаунта коллекция хранится в этом браузере.",
    signIn: "Войти через Google",
    saved: "Сохранено в аккаунте",
    savedLocal: "Сохранено в этом браузере",
    saving: "Сохраняем…",
    search: "Найти pactspirit",
    all: "Все",
    drop: "На дроп",
    mine: "Моя коллекция",
    used: "Используются в маршрутах",
    sortUse: "Самые популярные",
    sortName: "Название",
    sortFe: "Лучший FE/h",
    have: "Есть у меня",
    level: "Уровень",
    lv: "Ур. {n}",
    lvAny: "Уровень ?",
    routes: "Маршрутов: {n}",
    players: "Игроков: {n}",
    feh: "В среднем {v} FE/h (без крупного дропа)",
    topLv: "часто уровень {n}",
    flame: "Среди самых популярных pactspirits на лут в опубликованных маршрутах",
    flameTop: "Самый популярный pactspirit на лут",
    none: "Pactspirit не найден.",
    count: "Pactspirits: {n}, в твоей коллекции: {m}",
    how: "Популярность: pactspirits на лут, выбранные игроками при публикации маршрута (последние 120 дней, маршрутов: {n}). Средний FE/h — это показатель этих маршрутов, а не самого pactspirit, без крупного дропа (предметы от 100 FE за штуку).",
    colName: "Pactspirit", colType: "Тип", colRoutes: "Маршруты", colPlayers: "Игроки", colFeh: "Средний FE/h", colLevel: "Обычный уровень", colHave: "В моей коллекции",
    top: "Топ-5", top1: "Самый популярный",
    dropTag: "Дроп",
    r: {"Legendary":"Легендарный","Rare":"Редкий","Magic":"Магический"},
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "契灵",
    sub: "游戏中的所有契灵（战斗和掉落）、刷图路线最常用的掉落契灵，以及你的收藏。",
    loginT: "将收藏保存到账号",
    loginP: "登录后，分享刷图路线时 TLI Companion 会自动填写你的掉落契灵。未登录时，收藏仅保存在此浏览器中。",
    signIn: "使用 Google 登录",
    saved: "已保存到你的账号",
    savedLocal: "已保存在此浏览器中",
    saving: "保存中…",
    search: "搜索契灵",
    all: "全部",
    drop: "掉落契灵",
    mine: "我的收藏",
    used: "路线中使用",
    sortUse: "最常用",
    sortName: "名称",
    sortFe: "最高 FE/h",
    have: "已拥有",
    level: "等级",
    lv: "Lv. {n}",
    lvAny: "等级 ?",
    routes: "{n} 条路线",
    players: "{n} 名玩家",
    feh: "平均 {v} FE/h（不含大掉落）",
    topLv: "常见 {n} 级",
    flame: "分享路线中最常用的掉落契灵之一",
    flameTop: "最常用的掉落契灵",
    none: "未找到契灵。",
    count: "{n} 个契灵，已收藏 {m} 个",
    how: "使用率：玩家分享路线时选择的掉落契灵（近 120 天，{n} 条路线）。平均 FE/h 为这些路线的数据，而非契灵单独的效果，不含大掉落（单价 100 FE 及以上的物品）。",
    colName: "契灵", colType: "类型", colRoutes: "路线", colPlayers: "玩家", colFeh: "平均 FE/h", colLevel: "常见等级", colHave: "我的收藏",
    top: "前 5", top1: "最常用",
    dropTag: "掉落",
    r: {"Legendary":"传奇","Rare":"稀有","Magic":"魔法"},
  },
};
const L = P[LANG] || P.en;
const pt = (k, v) => String(L[k] ?? P.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
document.title = `TLI Companion — ${pt('title')}`;

const LOCAL = 'tlicPacts';
let ALL = [];        // { name, img, rarity|null, drop }
let USE = {};        // nom -> usage
let routes = 0;
let mine = {};       // nom -> niveau (null = inconnu)
let signed = false;
let view = 'all', sort = 'use', q = '';
let flames = new Map(); // nom -> 2 (le plus utilisé) ou 1

const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '{}') || {}; } catch { return {}; } };
const writeLocal = () => { try { localStorage.setItem(LOCAL, JSON.stringify(mine)); } catch { /* navigation privée */ } };
const call = async (method, url, body) => {
  const r = await fetch(url, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};

let saveTimer = null;
function save() {
  writeLocal();
  const st = $('pkSave');
  if (!signed) { if (st) st.textContent = pt('savedLocal'); return; }
  if (st) st.textContent = pt('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await call('PUT', '/api/me/pacts', { pacts: Object.entries(mine).map(([name, level]) => ({ name, level })) });
      if ($('pkSave')) $('pkSave').textContent = pt('saved');
    } catch (e) { if ($('pkSave')) $('pkSave').textContent = e.message; }
  }, 600);
}

function row(p) {
  const u = USE[p.name];
  const have = p.name in mine;
  const f = flames.get(p.name);
  const lvSel = `<select data-lv="${esc(p.name)}" aria-label="${esc(pt('level'))}: ${esc(p.name)}"><option value="">${esc(pt('lvAny'))}</option>${[1, 2, 3, 4, 5, 6]
    .map((n) => `<option value="${n}"${mine[p.name] === n ? ' selected' : ''}>${esc(pt('lv', { n }))}</option>`).join('')}</select>`;
  const dash = '<span class="muted">–</span>';
  return `<tr class="${have ? 'have' : ''}">
    <td><span class="pk-name"><span class="pk-img">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ''}</span><b>${esc(p.name)}</b>${f ? `<span class="tag pk-top" title="${esc(pt(f === 2 ? 'flameTop' : 'flame'))}">${esc(pt(f === 2 ? 'top1' : 'top'))}</span>` : ''}</span></td>
    <td class="hide-sm">${p.drop ? `<span class="tag">${esc(pt('dropTag'))}</span> ` : ''}${p.rarity ? `<span class="pk-r ${p.rarity.toLowerCase()}">${esc(L.r[p.rarity] || p.rarity)}</span>` : ''}</td>
    <td class="n">${u ? u.routes : dash}</td>
    <td class="n hide-sm">${u ? u.players : dash}</td>
    <td class="n" ${u ? `title="${esc(pt('feh', { v: nf0.format(u.avgFeH) }))}"` : ''}>${u ? nf0.format(u.avgFeH) : dash}</td>
    <td class="n hide-sm">${u && u.topLevel ? esc(pt('lv', { n: u.topLevel })) : dash}</td>
    <td class="pk-have"><label><input type="checkbox" data-have="${esc(p.name)}"${have ? ' checked' : ''}> <span class="sr-only">${esc(pt('have'))}: ${esc(p.name)}</span><span aria-hidden="true">${esc(pt('have'))}</span></label>${have ? lvSel : ''}</td>
  </tr>`;
}

function render() {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = ALL.filter((p) => words.every((w) => p.name.toLowerCase().includes(w))
    && (view === 'all' || (view === 'drop' && p.drop) || (view === 'mine' && p.name in mine) || (view === 'used' && USE[p.name])));
  const use = (p) => (USE[p.name] ? USE[p.name].routes : 0);
  const fe = (p) => (USE[p.name] ? USE[p.name].avgFeH : -1);
  list = list.slice().sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name)
    : sort === 'fe' ? (a, b) => fe(b) - fe(a) || a.name.localeCompare(b.name)
      : (a, b) => use(b) - use(a) || (b.drop - a.drop) || a.name.localeCompare(b.name));
  $('pkCount').textContent = pt('count', { n: list.length, m: Object.keys(mine).length });
  $('pkRows').innerHTML = list.map(row).join('') || `<tr><td colspan="7" class="empty">${esc(pt('none'))}</td></tr>`;
  document.querySelectorAll('[data-view]').forEach((b) => { b.classList.toggle('on', b.dataset.view === view); b.setAttribute('aria-pressed', String(b.dataset.view === view)); });
  document.querySelectorAll('[data-have]').forEach((c) => (c.onchange = () => {
    if (c.checked) mine[c.dataset.have] = mine[c.dataset.have] ?? null; else delete mine[c.dataset.have];
    save(); render();
  }));
  document.querySelectorAll('[data-lv]').forEach((s) => (s.onchange = () => { mine[s.dataset.lv] = +s.value || null; save(); }));
}

function frame() {
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(pt('title'))}</h1><p>${esc(pt('sub'))}</p></div>
    ${signed ? '' : `<div class="card pk-login"><div><b>${esc(pt('loginT'))}</b><p class="muted">${esc(pt('loginP'))}</p></div>
      <div class="pk-auth"><a class="btn primary gbtn" href="/auth/google?next=/pacts"><span class="g">G</span>${esc(pt('signIn'))}</a><a class="btn dbtn" href="/auth/discord?next=/pacts">Discord</a><a class="btn sbtn" href="/auth/steam?next=/pacts">Steam</a></div></div>`}
    <div class="pk-tools">
      <input id="pkQ" type="search" autocomplete="off" placeholder="${esc(pt('search'))}" aria-label="${esc(pt('search'))}">
      <div class="seg pk-views">${['all', 'drop', 'used', 'mine'].map((v) => `<button type="button" data-view="${v}">${esc(pt(v))}</button>`).join('')}</div>
      <select id="pkSort" aria-label="${esc(pt('sortUse'))}"><option value="use">${esc(pt('sortUse'))}</option><option value="fe">${esc(pt('sortFe'))}</option><option value="name">${esc(pt('sortName'))}</option></select>
      <span class="muted small" id="pkCount"></span><span class="muted small" id="pkSave" role="status"></span>
    </div>
    <div class="pk-wrap"><table class="pk-table">
      <thead><tr><th>${esc(pt('colName'))}</th><th class="hide-sm">${esc(pt('colType'))}</th><th class="n">${esc(pt('colRoutes'))}</th><th class="n hide-sm">${esc(pt('colPlayers'))}</th><th class="n">${esc(pt('colFeh'))}</th><th class="n hide-sm">${esc(pt('colLevel'))}</th><th>${esc(pt('colHave'))}</th></tr></thead>
      <tbody id="pkRows"><tr><td colspan="7" class="empty">…</td></tr></tbody></table></div>
    <p class="muted small" id="pkHow"></p>`;
  $('pkQ').oninput = (e) => { q = e.target.value; render(); };
  $('pkSort').onchange = (e) => { sort = e.target.value; render(); };
  document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { view = b.dataset.view; render(); }));
}

async function load() {
  mine = readLocal();
  try {
    const me = await call('GET', '/api/me/pacts');
    signed = true;
    const remote = Object.fromEntries((me.pacts || []).map((p) => [p.name, p.level ?? null]));
    // Première connexion : ce qui avait été coché dans ce navigateur rejoint le compte.
    const extra = Object.keys(mine).some((k) => !(k in remote));
    mine = { ...mine, ...remote };
    if (extra) save();
  } catch { signed = false; }
  frame();
  const [icons, usage] = await Promise.all([api('/extra_icons.json'), api('/api/pacts/usage').catch(() => ({ routes: 0, pacts: [], drop: [] }))]);
  const drop = new Map((usage.drop || []).map((d) => [d.name, d.rarity]));
  ALL = Object.entries(icons.icons || icons).filter(([, url]) => /\/icons\/servants\//.test(url))
    .map(([name, url]) => ({ name, img: url.replace(/^https:\/\/tlicompanion\.com/, ''), rarity: drop.get(name) || null, drop: drop.has(name) }));
  USE = Object.fromEntries((usage.pacts || []).map((p) => [p.name, p]));
  routes = usage.routes || 0;
  // Flamme : les 5 pactes de loot les plus utilisés (au moins 2 routes) ; grande flamme pour le premier.
  flames = new Map((usage.pacts || []).filter((p) => p.routes >= 2).slice(0, 5).map((p, i) => [p.name, i === 0 ? 2 : 1]));
  $('pkHow').textContent = pt('how', { n: routes });
  render();
}
load();
