// Builds publics (/b), façon poe.ninja/builds mais dans le style du site : les builds que leurs auteurs ont rendus
// publics depuis la visionneuse (/b/<id>, « Rendre ce build public », connecté seulement). En haut, les héros qui ont
// des builds (puces : portrait et nombre) ; à gauche, des filtres avec leur part (compétence principale, objets
// légendaires, traits) ; au centre, des cartes (ou la table, au choix, gardé dans le navigateur), triées par date,
// DPS ou vues. Badges : saison du build (SS14) et « ancienne saison ». Les filtres sont dans l'adresse (lien
// partageable). Liste et filtres côté serveur : GET /api/v/builds (buildView.js, queryPublic).
'use strict';

const PS = {
  en: {
    title: 'Public builds', sub: 'Builds that players made public from the build viewer. Pick a hero, a skill or an item to narrow the list, then open a build to copy its TOB1 code.',
    found: 'Found {n} builds', foundOne: 'Found 1 build', of: 'of {n}', search: 'Search a build, an author, a skill, an item…', searchF: 'Search filters…',
    fSkill: 'Main skill', fItem: 'Items', fTrait: 'Traits', showAll: 'Show all ({n})', showLess: 'Show less', reset: 'Reset filters',
    cBuild: 'Build', cHero: 'Hero', cLevel: 'Level', cSkill: 'Main skill', cDps: 'DPS', cItems: 'Key items', cDate: 'Published',
    level: 'Level', dps: 'DPS', min: 'min', max: 'max', dpsPh: 'e.g. 1.5M', by: 'by {a}', loadMore: 'Show more', loading: 'Loading…', err: 'Could not load the builds',
    empty: 'No public build matches these filters.', none: 'No public build yet.', cta: 'Paste a TOB1 code in the build viewer, then log in and click “Make this build public”.', viewer: 'Open the build viewer',
    filters: 'Filters', allHeroes: 'All heroes', noFacet: 'nothing here',
    sortBy: 'Sort', sRecent: 'Recent', sDps: 'DPS', sPopular: 'Popular', vCards: 'Cards', vTable: 'Table', views: '{n} views', viewsOne: '1 view',
    cViews: 'Views', oldSeason: 'Old season', oldSeasonT: 'Made before the current season (SS{s}): it may not match the game anymore.', seasonT: 'Made during season {s}', lv: 'Lv {n}', noSkill: 'No main skill',
  },
  fr: {
    title: 'Builds publics', sub: 'Les builds que les joueurs ont rendus publics depuis la visionneuse. Choisis un héros, une compétence ou un objet pour affiner la liste, puis ouvre un build pour copier son code TOB1.',
    found: '{n} builds trouvés', foundOne: '1 build trouvé', of: 'sur {n}', search: 'Chercher un build, un auteur, une compétence, un objet…', searchF: 'Chercher un filtre…',
    fSkill: 'Compétence principale', fItem: 'Objets', fTrait: 'Traits', showAll: 'Tout voir ({n})', showLess: 'Voir moins', reset: 'Effacer les filtres',
    cBuild: 'Build', cHero: 'Héros', cLevel: 'Niveau', cSkill: 'Compétence', cDps: 'DPS', cItems: 'Objets clés', cDate: 'Publié',
    level: 'Niveau', dps: 'DPS', min: 'min', max: 'max', dpsPh: 'ex. 1.5M', by: 'par {a}', loadMore: 'Voir plus', loading: 'Chargement…', err: 'Impossible de charger les builds',
    empty: 'Aucun build public ne correspond à ces filtres.', none: "Pas encore de build public.", cta: 'Colle un code TOB1 dans la visionneuse, puis connecte-toi et clique sur « Rendre ce build public ».', viewer: 'Ouvrir la visionneuse',
    filters: 'Filtres', allHeroes: 'Tous les héros', noFacet: 'rien ici',
    sortBy: 'Trier', sRecent: 'Récents', sDps: 'DPS', sPopular: 'Populaires', vCards: 'Cartes', vTable: 'Tableau', views: '{n} vues', viewsOne: '1 vue',
    cViews: 'Vues', oldSeason: 'Ancienne saison', oldSeasonT: 'Créé avant la saison en cours (SS{s}) : il peut ne plus correspondre au jeu.', seasonT: 'Créé pendant la saison {s}', lv: 'Niv. {n}', noSkill: 'Pas de compétence principale',
  },
  ru: {
    title: 'Публичные билды', sub: 'Билды, которые игроки сделали публичными в просмотрщике. Выберите героя, умение или предмет, чтобы сузить список, и откройте билд, чтобы скопировать его код TOB1.',
    found: 'Найдено билдов: {n}', foundOne: 'Найден 1 билд', of: 'из {n}', search: 'Поиск билда, автора, умения, предмета…', searchF: 'Поиск фильтров…',
    fSkill: 'Основное умение', fItem: 'Предметы', fTrait: 'Черты', showAll: 'Показать все ({n})', showLess: 'Свернуть', reset: 'Сбросить фильтры',
    cBuild: 'Билд', cHero: 'Герой', cLevel: 'Уровень', cSkill: 'Умение', cDps: 'DPS', cItems: 'Ключевые предметы', cDate: 'Опубликован',
    level: 'Уровень', dps: 'DPS', min: 'мин', max: 'макс', dpsPh: 'напр. 1.5M', by: 'автор: {a}', loadMore: 'Показать ещё', loading: 'Загрузка…', err: 'Не удалось загрузить билды',
    empty: 'Нет публичных билдов с такими фильтрами.', none: 'Публичных билдов пока нет.', cta: 'Вставьте код TOB1 в просмотрщик, затем войдите в аккаунт и нажмите «Сделать билд публичным».', viewer: 'Открыть просмотрщик',
    filters: 'Фильтры', allHeroes: 'Все герои', noFacet: 'пусто',
    sortBy: 'Сортировка', sRecent: 'Новые', sDps: 'DPS', sPopular: 'Популярные', vCards: 'Карточки', vTable: 'Таблица', views: 'Просмотров: {n}', viewsOne: '1 просмотр',
    cViews: 'Просмотры', oldSeason: 'Прошлый сезон', oldSeasonT: 'Создан до текущего сезона (SS{s}): может уже не соответствовать игре.', seasonT: 'Создан в сезоне {s}', lv: 'Ур. {n}', noSkill: 'Нет основного умения',
  },
  zh: {
    title: '公开构筑', sub: '玩家在构筑查看器中公开的构筑。选择英雄、技能或装备来筛选列表，然后打开构筑复制其 TOB1 代码。',
    found: '找到 {n} 个构筑', foundOne: '找到 1 个构筑', of: '共 {n} 个', search: '搜索构筑、作者、技能、装备…', searchF: '搜索筛选项…',
    fSkill: '主技能', fItem: '装备', fTrait: '特性', showAll: '显示全部（{n}）', showLess: '收起', reset: '清除筛选',
    cBuild: '构筑', cHero: '英雄', cLevel: '等级', cSkill: '主技能', cDps: 'DPS', cItems: '关键装备', cDate: '发布时间',
    level: '等级', dps: 'DPS', min: '最小', max: '最大', dpsPh: '如 1.5M', by: '作者：{a}', loadMore: '显示更多', loading: '加载中…', err: '无法加载构筑',
    empty: '没有符合这些筛选条件的公开构筑。', none: '还没有公开构筑。', cta: '在构筑查看器中粘贴 TOB1 代码，然后登录并点击“公开此构筑”。', viewer: '打开构筑查看器',
    filters: '筛选', allHeroes: '全部英雄', noFacet: '无',
    sortBy: '排序', sRecent: '最新', sDps: 'DPS', sPopular: '热门', vCards: '卡片', vTable: '表格', views: '{n} 次浏览', viewsOne: '1 次浏览',
    cViews: '浏览', oldSeason: '旧赛季', oldSeasonT: '创建于当前赛季（SS{s}）之前：可能已与游戏不符。', seasonT: '创建于赛季 {s}', lv: '等级 {n}', noSkill: '无主技能',
  },
};
const ps = (k, vars) => {
  let s = (PS[LANG] || PS.en)[k] ?? PS.en[k] ?? k;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, n) => (vars[n] != null ? vars[n] : m));
  return s;
};

// ---------------- Données du site (héros, icônes), comme viewer.js ----------------
let ICONS = { gear: {}, skill: {}, trait: {} };
let BD = { heroes: [] };
const PORTRAITS = new Map();
const loadData = Promise.all([
  fetch('/tob-icons.json?v=2') // même version que TOB_ICONS_V de viewer.js
    .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) ICONS = j; }).catch(() => {}),
  fetch('/builddata.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) BD = j; }).catch(() => {}),
  // Portrait de chaque trait (une tête par trait, comme en jeu).
  fetch('/heroes.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const h of j.heroes || []) if (h.trait && h.portrait) PORTRAITS.set(h.trait.toLowerCase(), h.portrait); }).catch(() => {}),
]);
const tlidb = (u) => String(u || '').replace('https://cdn.tlidb.com/', '/tlidb/');
const heroBySlug = (slug) => BD.heroes.find((h) => h.slug === slug) || null;
const heroPortrait = (h) => (h && PORTRAITS.get(String(h.name || h.slug || '').toLowerCase()) ? tlidb(PORTRAITS.get(String(h.name || h.slug).toLowerCase())) : h && h.traits && h.traits[0] && h.traits[0].icon ? tlidb(h.traits[0].icon) : '');
const traitIcon = (n) => {
  if (ICONS.trait && ICONS.trait[n]) return ICONS.trait[n];
  for (const h of BD.heroes) { const x = (h.traits || []).find((t) => t.name === n); if (x && x.icon) return tlidb(x.icon); }
  return '';
};
const img = (src, cls) => (src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="${cls} ph"></span>`);
function compact(n) {
  if (!Number.isFinite(n)) return '';
  try { return new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 2 }).format(n); } catch { return String(Math.round(n)); }
}
// « 1.5M », « 800k », « 2,5 B » → nombre ; vide → null.
function parseNum(s) {
  const m = /^\s*([\d.,]+)\s*([kmbt])?\s*$/i.exec(String(s || ''));
  if (!m) return null;
  const v = Number(m[1].replace(',', '.'));
  return Number.isFinite(v) ? v * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[(m[2] || '').toLowerCase()] || 1) : null;
}
const pct = (n, of) => (of ? (n / of) * 100 : 0);
const fmtPct = (p) => (p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1) : p > 0 ? p.toFixed(1) : '0') + '%';

// ---------------- État (dans l'adresse) ----------------
const F = { tree: '', skill: '', item: [], trait: [], q: '', levelMin: '', levelMax: '', dpsMin: '', dpsMax: '', sort: 'date', dir: '' };
(() => {
  const p = new URLSearchParams(location.search);
  for (const k of ['tree', 'skill', 'q', 'levelMin', 'levelMax', 'dpsMin', 'dpsMax', 'sort', 'dir']) if (p.get(k)) F[k] = p.get(k);
  for (const k of ['item', 'trait']) F[k] = p.getAll(k).filter(Boolean);
})();
// Vue : table ou cartes ; ?view= dans l'adresse, sinon le dernier choix (localStorage), sinon la table sur bureau et
// les cartes sur téléphone (sous 701 px, la table perd trop de colonnes).
const VIEW_KEY = 'pbView';
const VIEW_DEF = window.matchMedia && window.matchMedia('(max-width: 700px)').matches ? 'cards' : 'table';
let VIEW = (() => {
  const v = new URLSearchParams(location.search).get('view') || (() => { try { return localStorage.getItem(VIEW_KEY); } catch { return ''; } })();
  return v === 'table' || v === 'cards' ? v : VIEW_DEF;
})();
// Icônes de la bascule de vue : SVG en trait de 1,8 px (docs/design/tokens.md, règle 7).
const VIEW_IC = {
  table: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  cards: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
};
const st = { data: null, rows: [], open: { skill: false, item: false, trait: false }, fq: '', seq: 0 };
function params(extra = {}) {
  const p = new URLSearchParams();
  for (const k of ['tree', 'skill', 'q', 'levelMin', 'levelMax', 'sort', 'dir']) if (F[k] !== '' && F[k] != null) p.set(k, F[k]);
  for (const k of ['dpsMin', 'dpsMax']) { const v = parseNum(F[k]); if (v != null) p.set(k, String(v)); }
  for (const k of ['item', 'trait']) F[k].forEach((x) => p.append(k, x));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p;
}
function syncUrl() {
  const p = params();
  if (p.get('sort') === 'date' && !F.dir) p.delete('sort');
  for (const k of ['dpsMin', 'dpsMax']) if (F[k]) p.set(k, F[k]);
  if (VIEW !== VIEW_DEF) p.set('view', VIEW);
  const lang = new URLSearchParams(location.search).get('lang');
  if (lang) p.set('lang', lang);
  const qs = p.toString();
  history.replaceState(null, '', '/b' + (qs ? '?' + qs : ''));
}

async function load(more = false) {
  const seq = ++st.seq;
  const p = params({ limit: '50', offset: String(more ? st.rows.length : 0) });
  try {
    const r = await fetch('/api/v/builds?' + p.toString());
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.status);
    if (seq !== st.seq) return;
    st.data = j;
    st.rows = more ? st.rows.concat(j.builds) : j.builds;
    if (!more) syncUrl();
    draw();
  } catch (e) {
    if (seq !== st.seq) return;
    const t = document.getElementById('pbTable');
    if (t) t.innerHTML = `<p class="neg">${esc(ps('err'))} (${esc(e.message)})</p>`;
  }
}
let timer = 0;
const later = (fn, ms = 250) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

// ---------------- Rendu ----------------
const main = document.getElementById('content');
// Petit écran : filtres repliés sous un titre (la table d'abord) ; grand écran : toujours ouverts.
const NARROW = matchMedia('(max-width: 900px)');
function shell() {
  document.title = `${ps('title')} — TLI Companion`;
  main.innerHTML = `
    <div class="pb-head"><div><h1>${esc(ps('title'))}</h1><p class="muted">${esc(ps('sub'))}</p></div><a class="btn primary" href="/v">${esc(ps('viewer'))}</a></div>
    <div class="pb-heroes" id="pbHeroes"></div>
    <div class="pb-body">
      <aside class="pb-side" id="pbSide">
        <details class="pb-fold"${NARROW.matches ? '' : ' open'}><summary>${esc(ps('filters'))}</summary>
          <input id="pbFq" class="pb-fq" type="search" placeholder="${esc(ps('searchF'))}" autocomplete="off">
          <div id="pbFacets"></div>
        </details>
      </aside>
      <section class="pb-main">
        <div class="pb-bar">
          <div class="pb-count" id="pbCount"></div>
          <input id="pbQ" class="pb-q" type="search" placeholder="${esc(ps('search'))}" autocomplete="off" value="${esc(F.q)}">
          <button class="btn" id="pbReset" hidden>${esc(ps('reset'))}</button>
        </div>
        <div class="pb-ranges">
          <label class="pb-range"><span>${esc(ps('level'))}</span><input id="pbLvMin" type="number" min="1" max="100" inputmode="numeric" placeholder="${esc(ps('min'))}" value="${esc(F.levelMin)}"><i>–</i><input id="pbLvMax" type="number" min="1" max="100" inputmode="numeric" placeholder="${esc(ps('max'))}" value="${esc(F.levelMax)}"></label>
          <label class="pb-range"><span>${esc(ps('dps'))}</span><input id="pbDpsMin" placeholder="${esc(ps('dpsPh'))}" value="${esc(F.dpsMin)}"><i>–</i><input id="pbDpsMax" placeholder="${esc(ps('max'))}" value="${esc(F.dpsMax)}"></label>
          <div class="pb-chips" id="pbChips"></div>
        </div>
        <div class="pb-tools">
          <div class="pb-seg" id="pbSort" role="group" aria-label="${esc(ps('sortBy'))}"><span class="pb-seg-l">${esc(ps('sortBy'))}</span>${[['date', 'sRecent'], ['dps', 'sDps'], ['popular', 'sPopular']].map(([k, l]) => `<button type="button" data-act="sortby" data-v="${k}">${esc(ps(l))}</button>`).join('')}</div>
          <div class="pb-seg" id="pbView" role="group">${[['table', 'vTable'], ['cards', 'vCards']].map(([k, l]) => `<button type="button" data-act="view" data-v="${k}" title="${esc(ps(l))}"><svg class="pb-vic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VIEW_IC[k]}</svg>${esc(ps(l))}</button>`).join('')}</div>
        </div>
        <div id="pbTable"><p class="muted">${esc(ps('loading'))}</p></div>
      </section>
    </div>`;
  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  main.querySelector('.pb-fold > summary').addEventListener('click', (e) => { if (!NARROW.matches) e.preventDefault(); });
  on('pbQ', 'input', (e) => { F.q = e.target.value; later(() => load()); });
  on('pbFq', 'input', (e) => { st.fq = e.target.value.trim().toLowerCase(); drawFacets(); });
  const range = (id, k) => on(id, 'input', (e) => { F[k] = e.target.value.trim(); later(() => load(), 400); });
  range('pbLvMin', 'levelMin'); range('pbLvMax', 'levelMax'); range('pbDpsMin', 'dpsMin'); range('pbDpsMax', 'dpsMax');
  on('pbReset', 'click', () => {
    Object.assign(F, { tree: '', skill: '', item: [], trait: [], q: '', levelMin: '', levelMax: '', dpsMin: '', dpsMax: '' });
    for (const [id, v] of [['pbQ', ''], ['pbLvMin', ''], ['pbLvMax', ''], ['pbDpsMin', ''], ['pbDpsMax', '']]) document.getElementById(id).value = v;
    load();
  });
  // Clics : tuiles de héros, lignes de filtres, puces, tri, « voir plus », lignes de la table.
  main.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) {
      const { act, k, v } = el.dataset;
      if (act === 'tree') { F.tree = !v || F.tree === v ? '' : v; load(); }
      else if (act === 'facet') {
        if (k === 'skill') F.skill = F.skill === v ? '' : v;
        else F[k] = F[k].includes(v) ? F[k].filter((x) => x !== v) : F[k].concat(v);
        load();
      } else if (act === 'drop') {
        if (k === 'tree' || k === 'skill') F[k] = ''; else if (k === 'item' || k === 'trait') F[k] = F[k].filter((x) => x !== v);
        load();
      } else if (act === 'more') { st.open[k] = !st.open[k]; drawFacets(); }
      else if (act === 'sort') {
        if (F.sort === v) F.dir = (F.dir || (v === 'title' ? 'asc' : 'desc')) === 'asc' ? 'desc' : 'asc';
        else { F.sort = v; F.dir = ''; }
        load();
      } else if (act === 'sortby') {
        if (F.sort !== v || F.dir) { F.sort = v; F.dir = ''; load(); }
      } else if (act === 'view') {
        if (VIEW !== v) { VIEW = v; try { localStorage.setItem(VIEW_KEY, v); } catch { /* privé */ } syncUrl(); drawTable(); }
      } else if (act === 'page') load(true);
      return;
    }
    // Ligne de la table : ouvre le build (le lien du titre garde le clic du milieu / Ctrl+clic).
    const tr = e.target.closest('tr[data-id]');
    if (tr && !e.target.closest('a')) location.href = `/b/${tr.dataset.id}`;
  });
}

// Héros : seulement ceux qui ont au moins un build (avec les autres filtres), en puces compactes (portrait et
// nombre), plus « Tous les héros » qui retire le filtre. Le héros choisi reste affiché même à 0.
function drawHeroes() {
  const d = st.data;
  const tot = d.facetTotals.tree;
  const list = Object.entries(d.facets.tree).map(([slug, n]) => ({ h: heroBySlug(slug) || { slug, name: slug.replace(/_/g, ' '), hero: '' }, n }));
  if (F.tree && !list.some((x) => x.h.slug === F.tree)) list.push({ h: heroBySlug(F.tree) || { slug: F.tree, name: F.tree.replace(/_/g, ' '), hero: '' }, n: 0 });
  list.sort((a, b) => b.n - a.n || a.h.name.localeCompare(b.h.name));
  const box = document.getElementById('pbHeroes');
  if (!list.length) { box.innerHTML = ''; box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<button class="pb-hchip all${F.tree ? '' : ' on'}" data-act="tree" data-v="" aria-pressed="${!F.tree}"><span class="nm">${esc(ps('allHeroes'))}</span><span class="n">${tot}</span></button>`
    + list.map(({ h, n }) => {
      const on = F.tree === h.slug;
      return `<button class="pb-hchip${on ? ' on' : ''}" data-act="tree" data-v="${esc(h.slug)}" aria-pressed="${on}" title="${esc(`${h.hero ? h.hero + ' · ' : ''}${h.name} — ${n}`)}">
      ${img(heroPortrait(h), 'pb-hpor')}<span class="nm">${esc(h.name)}</span><span class="n">${n}</span></button>`;
    }).join('');
  // Petit écran (rangée qui défile) : le héros choisi reste en vue.
  const on = box.querySelector('.pb-hchip.on:not(.all)');
  if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, on.offsetLeft - box.offsetLeft - 40);
}

function facetRows(k, icon) {
  const d = st.data;
  const tot = d.facetTotals[k];
  const sel = k === 'skill' ? (F.skill ? [F.skill] : []) : F[k];
  let list = Object.entries(d.facets[k]).map(([v, n]) => ({ v, n }));
  for (const v of sel) if (!list.some((x) => x.v === v)) list.push({ v, n: 0 });
  list.sort((a, b) => sel.includes(b.v) - sel.includes(a.v) || b.n - a.n || a.v.localeCompare(b.v));
  if (st.fq) list = list.filter((x) => x.v.toLowerCase().includes(st.fq));
  const all = list.length;
  if (!st.open[k] && !st.fq) list = list.slice(0, 8);
  const rows = list.map(({ v, n }) => {
    const p = pct(n, tot);
    return `<button class="pb-frow${sel.includes(v) ? ' on' : ''}" data-act="facet" data-k="${k}" data-v="${esc(v)}" style="--p:${Math.min(100, p).toFixed(1)}%">
      ${img(icon(v), 'pb-fic')}<span class="nm">${esc(v)}</span><span class="pc">${fmtPct(p)}</span></button>`;
  }).join('');
  const more = !st.fq && all > 8 ? `<button class="linkbtn pb-more" data-act="more" data-k="${k}">${esc(st.open[k] ? ps('showLess') : ps('showAll', { n: all }))}</button>` : '';
  return rows ? rows + more : `<div class="muted small pb-none">${esc(ps('noFacet'))}</div>`;
}
function drawFacets() {
  if (!st.data) return;
  const sec = (k, label, icon) => `<div class="pb-fsec"><div class="pb-fh">${esc(label)}</div>${facetRows(k, icon)}</div>`;
  document.getElementById('pbFacets').innerHTML = sec('skill', ps('fSkill'), (n) => ICONS.skill && ICONS.skill[n])
    + sec('item', ps('fItem'), (n) => ICONS.gear && ICONS.gear[n]) + sec('trait', ps('fTrait'), traitIcon);
}

function drawChips() {
  const chips = [];
  if (F.tree) { const h = heroBySlug(F.tree); chips.push(['tree', F.tree, h ? h.name : F.tree.replace(/_/g, ' ')]); }
  if (F.skill) chips.push(['skill', F.skill, F.skill]);
  F.item.forEach((v) => chips.push(['item', v, v]));
  F.trait.forEach((v) => chips.push(['trait', v, v]));
  document.getElementById('pbChips').innerHTML = chips.map(([k, v, label]) => `<button class="chip on" data-act="drop" data-k="${k}" data-v="${esc(v)}">${esc(label)} ✕</button>`).join('');
  const any = chips.length || F.q || F.levelMin || F.levelMax || F.dpsMin || F.dpsMax;
  document.getElementById('pbReset').hidden = !any;
}

function drawTable() {
  const d = st.data;
  if (!d) return;
  drawTools();
  document.getElementById('pbCount').innerHTML = `${esc(d.total === 1 ? ps('foundOne') : ps('found', { n: '\u0001' })).replace('\u0001', `<b>${esc(new Intl.NumberFormat(LOCALE).format(d.total))}</b>`)}${d.total !== d.all ? ` <span class="muted">${esc(ps('of', { n: d.all }))}</span>` : ''}`;
  const box = document.getElementById('pbTable');
  if (!d.all) {
    box.innerHTML = `<div class="pb-empty"><p>${esc(ps('none'))}</p><p class="muted">${esc(ps('cta'))}</p><p><a class="btn primary" href="/v">${esc(ps('viewer'))}</a></p></div>`;
    return;
  }
  if (!d.total) { box.innerHTML = `<div class="pb-empty"><p>${esc(ps('empty'))}</p></div>`; return; }
  const sortTh = (key, label, cls = '') => {
    const on = d.sort === key;
    return `<th class="${cls} sort${on ? ' on' : ''}" data-act="sort" data-v="${key}" aria-sort="${on ? (d.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${esc(label)}<span class="ar">${on ? (d.dir === 'asc' ? '▲' : '▼') : '↕'}</span></th>`;
  };
  const max = d.maxDps || 1;
  const pager = st.rows.length < d.total ? `<div class="pb-pager"><button class="btn" data-act="page">${esc(ps('loadMore'))} <span class="muted">${st.rows.length} / ${d.total}</span></button></div>` : '';
  if (VIEW === 'cards') { box.innerHTML = `<div class="pb-cards">${st.rows.map((x) => cardHtml(x, d)).join('')}</div>${pager}`; return; }
  const rows = st.rows.map((x) => {
    const h = heroBySlug(x.tree);
    const name = x.title || [x.hero, x.skill].filter(Boolean).join(' — ') || x.id;
    const items = x.items.slice(0, 5).map((n) => `<span class="pb-it" title="${esc(n)}">${img(ICONS.gear && ICONS.gear[n], 'pb-iic')}</span>`).join('') + (x.items.length > 5 ? `<span class="pb-itn">+${x.items.length - 5}</span>` : '');
    const bar = x.dps ? Math.max(3, Math.min(100, (Math.log10(x.dps + 1) / Math.log10(max + 1)) ** 4 * 100)) : 0;
    return `<tr data-id="${esc(x.id)}">
      <td class="c-name"><a href="/b/${esc(x.id)}">${esc(name)}</a>${badges(x, d)}${x.author ? `<div class="muted small">${esc(ps('by', { a: x.author }))}</div>` : ''}</td>
      <td class="c-hero"><div class="pb-cell">${img(heroPortrait(h), 'pb-hic')}<div><div>${esc(x.hero || (h ? h.hero : ''))}</div><div class="muted small">${esc(h ? h.name : x.tree.replace(/_/g, ' '))}</div></div></div></td>
      <td class="c-lv num">${x.level ?? '–'}</td>
      <td class="c-skill">${x.skill ? `<div class="pb-cell">${img(ICONS.skill && ICONS.skill[x.skill], 'pb-sic')}<span>${esc(x.skill)}</span></div>` : '<span class="muted">–</span>'}</td>
      <td class="c-dps num">${x.dps ? `<div class="pb-dps"><b>${esc(compact(x.dps))}</b><span class="bar"><i style="width:${bar.toFixed(1)}%"></i></span></div>` : '<span class="muted">–</span>'}</td>
      <td class="c-items"><div class="pb-items">${items}</div></td>
      <td class="c-views num muted">${esc(nfmt(x.views || 0))}</td>
      <td class="c-date muted small">${esc(fmtDate(x.date))}</td></tr>`;
  }).join('');
  box.innerHTML = `<div class="pb-tablewrap"><table class="pb-table">
    <thead><tr>${sortTh('title', ps('cBuild'), 'c-name')}<th class="c-hero">${esc(ps('cHero'))}</th>${sortTh('level', ps('cLevel'), 'c-lv num')}<th class="c-skill">${esc(ps('cSkill'))}</th>${sortTh('dps', ps('cDps'), 'c-dps num')}<th class="c-items">${esc(ps('cItems'))}</th>${sortTh('popular', ps('cViews'), 'c-views num')}${sortTh('date', ps('cDate'), 'c-date')}</tr></thead>
    <tbody>${rows}</tbody></table></div>${pager}`;
}

const nfmt = (n) => new Intl.NumberFormat(LOCALE).format(n);
const fmtDate = (t) => new Date(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
// Badges : saison du build (date de création de son lien), et « ancienne saison » si ce n'est pas la saison en cours.
function badges(x, d) {
  const out = [];
  if (x.season != null) out.push(`<span class="pb-badge season" title="${esc(ps('seasonT', { s: x.season }))}">SS${esc(String(x.season))}</span>`);
  if (x.oldSeason && d.season != null) out.push(`<span class="pb-badge old" title="${esc(ps('oldSeasonT', { s: d.season }))}">${esc(ps('oldSeason'))}</span>`);
  return out.length ? `<span class="pb-badges">${out.join('')}</span>` : '';
}
// Carte : toute la carte est un lien vers /b/<id>.
function cardHtml(x, d) {
  const h = heroBySlug(x.tree);
  const name = x.title || [x.hero, x.skill].filter(Boolean).join(' — ') || x.id;
  const items = x.items.slice(0, 6).map((n) => `<span class="pb-it" title="${esc(n)}">${img(ICONS.gear && ICONS.gear[n], 'pb-iic')}</span>`).join('') + (x.items.length > 6 ? `<span class="pb-itn">+${x.items.length - 6}</span>` : '');
  const hero = [x.hero || (h ? h.hero : ''), h ? h.name : x.tree.replace(/_/g, ' ')].filter(Boolean).join(' · ');
  return `<a class="pb-card" href="/b/${esc(x.id)}">
    <div class="pb-card-top">${img(heroPortrait(h), 'pb-cpor')}${badges(x, d)}${x.level ? `<span class="pb-clv">${esc(ps('lv', { n: x.level }))}</span>` : ''}</div>
    <div class="pb-card-body">
      <div class="pb-ctitle">${esc(name)}</div>
      <div class="pb-chero muted small">${esc(hero)}</div>
      <div class="pb-cskill">${x.skill ? `${img(ICONS.skill && ICONS.skill[x.skill], 'pb-sic')}<span>${esc(x.skill)}</span>` : `<span class="muted">${esc(ps('noSkill'))}</span>`}${x.dps ? `<b class="pb-cdps" title="DPS">${esc(compact(x.dps))}<small> DPS</small></b>` : ''}</div>
      ${items ? `<div class="pb-items">${items}</div>` : ''}
      <div class="pb-cfoot muted small"><span class="au">${x.author ? esc(ps('by', { a: x.author })) : ''}</span><span>${x.views ? `${esc(x.views === 1 ? ps('viewsOne') : ps('views', { n: nfmt(x.views) }))} · ` : ''}${esc(fmtDate(x.date))}</span></div>
    </div></a>`;
}

function drawTools() {
  const sort = st.data ? st.data.sort : F.sort;
  for (const b of document.querySelectorAll('#pbSort button')) { const on = b.dataset.v === sort; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  for (const b of document.querySelectorAll('#pbView button')) { const on = b.dataset.v === VIEW; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
}
function draw() {
  drawTools();
  drawHeroes();
  drawFacets();
  drawChips();
  drawTable();
}

(async () => {
  shell();
  await loadData;
  load();
})();
