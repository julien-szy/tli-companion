// Arbres du jeu, communs à /data (pages des données) et /b (fiche d'un build) : arbres de traits des héros
// (colonnes, cercle, éventail, ingrédients de Sage) et arbres de talents (grille, liaisons, talents principaux),
// avec l'infobulle flottante. Données : /api/data/v1/hero-trees et /builddata.json.
// Dépend de common.js (esc, LANG).
const TREES_LANG = ['fr', 'zh', 'ru'].includes(typeof LANG === 'string' ? LANG : '') ? LANG : 'en';
const entHref = (kind, id) => `/data?k=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
const pic = (src, cls = 'dx-pic', fallback = '◆') => (src ? `<img class="${cls}" src="${esc(src)}" loading="lazy" alt="">` : `<span class="${cls} dx-nopic">${esc(fallback)}</span>`);
const HX = {
  en: { scent: 'Scent Bottle ingredients', tier: 'tier {a}/{b}', tierPick: 'Trait level:', or: 'or', sub: 'Every hero variant and its trait tree.', trees: '{n} trait trees', tree1: '1 trait tree', lv: 'Lv {n}', pick: 'pick {n}', search: 'Search a hero or a trait…', fxSrc: 'Effect texts: in-game text (English).', noFx: 'Effects not known yet.', effects: 'Effects', byTier: 'Effect at each trait level', tierCol: 'Level', tierNote: 'The trait levels up in game (1 to 5). Numbers in colour change from one level to the next.', inTree: 'In the tree', fullTree: 'Open the whole tree →', unlocks: 'Unlocks', alts: 'Same level (pick one)', hero: 'Hero', treeF: 'Tree', tiersF: 'Trait levels', herbsAt: 'Scent ingredients at level {n}' },
  fr: { scent: 'Ingrédients des flacons de parfum', tier: 'palier {a}/{b}', tierPick: 'Niveau des traits :', or: 'ou', sub: 'Chaque variante de héros et son arbre de traits.', trees: '{n} arbres de traits', tree1: '1 arbre de traits', lv: 'Niv. {n}', pick: '{n} au choix', search: 'Chercher un héros ou un trait…', fxSrc: 'Textes des effets : texte du jeu (en anglais).', noFx: 'Effets pas encore connus.', effects: 'Effets', byTier: 'Effet à chaque niveau du trait', tierCol: 'Niveau', tierNote: 'Le trait monte de niveau en jeu (1 à 5). Les nombres en couleur changent d’un niveau à l’autre.', inTree: 'Dans l’arbre', fullTree: 'Ouvrir l’arbre complet →', unlocks: 'Débloque', alts: 'Au même niveau (un seul au choix)', hero: 'Héros', treeF: 'Arbre', tiersF: 'Niveaux du trait', herbsAt: 'Ingrédients de parfum au niveau {n}' },
  ru: { scent: 'Ингредиенты флаконов', tier: 'уровень {a}/{b}', tierPick: 'Уровень черт:', or: 'или', sub: 'Каждый вариант героя и его дерево черт.', trees: 'Деревьев черт: {n}', tree1: '1 дерево черт', lv: 'Ур. {n}', pick: 'выбор: {n}', search: 'Найти героя или черту…', fxSrc: 'Тексты эффектов: текст игры (на английском).', noFx: 'Эффекты пока неизвестны.', effects: 'Эффекты', byTier: 'Эффект на каждом уровне черты', tierCol: 'Ур.', tierNote: 'Черта повышает уровень в игре (1–5). Цветные числа меняются от уровня к уровню.', inTree: 'В дереве', fullTree: 'Открыть всё дерево →', unlocks: 'Открывает', alts: 'Тот же уровень (на выбор)', hero: 'Герой', treeF: 'Дерево', tiersF: 'Уровни черты', herbsAt: 'Ингредиенты на уровне {n}' },
  zh: { scent: '香水瓶材料', tier: '等级 {a}/{b}', tierPick: '特性等级：', or: '或', sub: '每个英雄变体及其特性树。', trees: '{n} 个特性树', tree1: '1 个特性树', lv: '{n} 级', pick: '{n} 选 1', search: '搜索英雄或特性…', fxSrc: '效果文本：游戏英文文本。', noFx: '效果暂未知。', effects: '效果', byTier: '特性各等级效果', tierCol: '等级', tierNote: '特性在游戏中可升级（1 至 5）。彩色数字随等级变化。', inTree: '所在特性树', fullTree: '打开完整特性树 →', unlocks: '解锁', alts: '同级（多选一）', hero: '英雄', treeF: '特性树', tiersF: '特性等级', herbsAt: '{n} 级香水材料' },
};
const hx = (k, v) => String((HX[LANG] || HX.en)[k] ?? HX.en[k]).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
let HX_HEROES = null;
let TRAIT_FX = null; // id du trait -> lignes d'effet (builddata.json)
const TRAIT_ICON = new Map(); // id du trait -> vraie icône du trait
const TRAIT_TIERS = new Map(); // id du trait -> effets de chaque palier (1 à 5)
const TRAIT_HERBS = new Map(); // id du trait -> ingrédients (flacons de Sage) : { herbs, herbTiers }
const TREE_DESC = new Map(); // id du trait de base -> texte de présentation de la variante
let HX_TIER = Math.min(5, Math.max(1, +localStorage.getItem('hxTier') || 1)); // niveau des traits choisi (1 par défaut, comme en jeu)
async function heroData() {
  if (!HX_HEROES) {
    const [h, bd] = await Promise.all([fetch(`/api/data/v1/hero-trees?lang=${TREES_LANG}`).then((r) => r.json()), fetch('/builddata.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
    HX_HEROES = h.heroes || [];
    TRAIT_FX = new Map();
    for (const x of (bd && bd.heroes) || []) if (x.desc && x.traits && x.traits[0]) TREE_DESC.set(String(x.traits[0].id), x.desc);
    for (const x of (bd && bd.heroes) || []) for (const t of x.traits || []) { if (t.icon) TRAIT_ICON.set(String(t.id), String(t.icon).replace('https://cdn.tlidb.com/', '/tlidb/')); const fx = (t.effects || []).filter((l) => !/\$\(|function\s*\(/.test(l)).map((l) => l.replace(/\s*Skill Shop\s*\/.*$/, '').trim()).filter(Boolean); if (fx.length) TRAIT_FX.set(String(t.id), fx); if (Array.isArray(t.tiers) && t.tiers.length > 1) TRAIT_TIERS.set(String(t.id), t.tiers); if (t.herbs) TRAIT_HERBS.set(String(t.id), { herbs: t.herbs, herbTiers: t.herbTiers || null }); }
  }
  return HX_HEROES;
}
const heroHref = (key, tree) => `/data?k=hero-trait&hero=${encodeURIComponent(key)}${tree != null ? `#tree-${tree}` : ''}`;
const treeHref = (id) => `/data?k=hero-trait&tree=${encodeURIComponent(id)}`;
const treeRoot = (t) => t.nodes.find((n) => n.level === 1) || t.nodes[0];
// opts.pick : noms des traits choisis dans un build (en minuscules) : ils ressortent, les autres s'effacent.
// opts.tier : niveau des traits à montrer (sinon celui choisi sur /data).
function treeHtml(t, opts = {}) {
  const pick = opts.pick && opts.pick.size ? opts.pick : null;
  const pk = (n) => (pick && pick.has(String(n.name).toLowerCase()) ? ' hx-picked' : '');
  const tierNow = opts.tier || HX_TIER;
  const levels = [...new Set(t.nodes.map((n) => n.level))].sort((a, b) => (a ?? 0) - (b ?? 0));
  const tip = (n) => {
    const tiers = TRAIT_TIERS.get(n.id);
    const ti = tiers ? Math.min(tierNow, tiers.length) - 1 : -1;
    // Nombres qui changent d'un palier à l'autre : en couleur.
    const mark = (l, i) => (tiers && tiers.some((x) => x[i] !== l) ? String(l).split(/([+-]?\d+(?:\.\d+)?)/).map((x, j) => (j % 2 ? `<b class="hx-var">${esc(x)}</b>` : esc(x))).join('') : esc(l));
    const fx = tiers ? tiers[ti] : TRAIT_FX.get(n.id) || [];
    return `<span class="hx-tipsrc" hidden><b>${esc(n.name)}</b><span class="hx-tiplv">${esc(hx('lv', { n: n.level ?? '?' }))}${tiers ? ` · ${esc(hx('tier', { a: ti + 1, b: tiers.length }))}` : ''}</span>
      ${fx.length ? `<ul class="hx-fx">${fx.map((l, i) => `<li${/:$/.test(l) ? ' class="hx-fxh"' : ''}>${mark(l, i)}</li>`).join('')}</ul>` : `<span class="muted small">${esc(hx('noFx'))}</span>`}</span>`;
  };
  const icon = (n) => TRAIT_ICON.get(n.id) || n.icon;
  const [root, ...rest] = levels;
  const rootNodes = t.nodes.filter((n) => n.level === root);
  // Arbre en branches (chaque trait a son propre parent, ex. Youga) : disposé en cercle autour du trait de base, comme en jeu.
  const branchy = rest.some((lv) => new Set(t.nodes.filter((n) => n.level === lv).map((n) => n.requires.slice().sort().join(','))).size > 1);
  if (branchy && rootNodes.length === 1) return radialHtml(t, rootNodes[0], tip, icon, pk, !!pick);
  return `<section class="card hx-tree" id="tree-${esc(t.id)}"><h2>${pic(t.portrait, 'hx-treepic', '◆')} ${esc(t.trait)}</h2>
    <div class="hx-board${pick ? ' hx-haspick' : ''}">
      <div class="hx-rootcol">${rootNodes.map((n) => `<a class="hx-root hx-n${pk(n)}" href="${entHref('hero-trait', n.id)}" aria-label="${esc(n.name)}">${pic(icon(n), 'hx-rootpic', '◆')}<span class="hx-lvtag">${esc(hx('lv', { n: n.level ?? '?' }))}</span>${tip(n)}</a>`).join('')}
        <span class="hx-rootname">${esc(rootNodes.map((n) => n.name).join(' / '))}</span></div>
      ${rest.map((lv) => {
        const ns = t.nodes.filter((n) => n.level === lv);
        return `<div class="hx-lcol"><span class="hx-lvhead">${esc(hx('lv', { n: lv ?? '?' }))}${ns.length > 1 ? ` · <span class="hx-pick">${esc(hx('pick', { n: 1 }))}</span>` : ''}</span>
          <div class="hx-stack">${ns.map((n) => `<a class="hx-hex hx-n${pk(n)}" href="${entHref('hero-trait', n.id)}" aria-label="${esc(n.name)}"><span class="hx-hexin">${pic(icon(n), 'hx-hexpic', '◆')}</span><span class="hx-hexname">${esc(n.name)}</span>${tip(n)}</a>`).join('')}</div></div>`;
      }).join('')}
    </div></section>`;
}
// Arbres en éventail (base en bas, branches vers le haut, comme en jeu) ; les autres arbres en branches font un cercle.
const FAN_TREES = new Map([[7001, 'up'], [17002, 'down']]);
// Ordre des branches de gauche à droite quand il diffère de l'ordre des ids (ids des traits de niveau 45).
const BRANCH_ORDER = { 17002: ['1710031', '1710011', '1710041', '1710021'] };
function radialHtml(t, rootNode, tip, icon, pk = () => '', hasPick = false) {
  const fan = FAN_TREES.get(+t.id) || null;
  const down = fan === 'down';
  const y0 = down ? 15 : 85;
  const kids = new Map();
  for (const n of t.nodes) if (n !== rootNode) { const p = n.requires[0] || rootNode.id; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(n); }
  const order = BRANCH_ORDER[+t.id];
  if (order && kids.has(rootNode.id)) kids.get(rootNode.id).sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
  // Angles : chaque feuille a sa part du cercle, un parent se place au milieu de ses enfants.
  const pos = new Map();
  let leaf = 0;
  const leaves = (id) => { const k = kids.get(id) || []; return k.length ? k.reduce((a, c) => a + leaves(c.id), 0) : 1; };
  const total = leaves(rootNode.id);
  const R = [0, 19, 32, 45];
  const place = (n, depth) => {
    const k = kids.get(n.id) || [];
    let ang;
    if (!k.length) ang = fan ? 10 + 80 * ((leaf++ + 0.5) / total) : ((leaf++ + 0.5) / total) * Math.PI * 2 - Math.PI / 2 - Math.PI / total;
    else { const a = k.map((c) => place(c, depth + 1)); ang = a.reduce((x, y) => x + y, 0) / a.length; }
    const d = Math.min(depth, 3);
    // Éventail : un étage par profondeur, ang = position en largeur (0-100).
    pos.set(n.id, fan ? { x: ang, y: y0 + (down ? 1 : -1) * d * 23, depth, n }
      : { x: 50 + Math.cos(ang) * R[d], y: 50 + Math.sin(ang) * R[d], depth, n });
    return ang;
  };
  place(rootNode, 0);
  if (!fan) pos.set(rootNode.id, { x: 50, y: 50, depth: 0, n: rootNode });
  const lines = [...pos.values()].filter((p) => p.depth > 0).map((p) => { const q = pos.get(p.n.requires[0]) || pos.get(rootNode.id); return `<line x1="${q.x}" y1="${q.y}" x2="${p.x}" y2="${p.y}"/>`; }).join('');
  const node = (p) => (p.depth === 0
    ? `<a class="hx-rnode hx-rroot hx-n${pk(p.n)}" style="left:${p.x}%;top:${p.y}%" href="${entHref('hero-trait', p.n.id)}" aria-label="${esc(p.n.name)}">${pic(icon(p.n), 'hx-rootpic', '◆')}<span class="hx-lvtag">${esc(hx('lv', { n: p.n.level ?? '?' }))}</span>${tip(p.n)}</a>`
    : `<a class="hx-rnode hx-n${pk(p.n)}" style="left:${p.x}%;top:${p.y}%" href="${entHref('hero-trait', p.n.id)}" aria-label="${esc(p.n.name)}">${pic(icon(p.n), 'hx-rpic', '◆')}<span class="hx-rlv">${esc(String(p.n.level ?? ''))}</span><span class="hx-rname">${esc(p.n.name)}</span>${tip(p.n)}</a>`);
  return `<section class="card hx-tree" id="tree-${esc(t.id)}"><h2>${pic(t.portrait, 'hx-treepic', '◆')} ${esc(t.trait)}</h2>
    <div class="hx-board hx-radialbox${hasPick ? ' hx-haspick' : ''}"><div class="hx-radial${fan ? ' hx-fan' : ''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${fan ? '' : [19, 32, 45].map((r) => `<circle cx="50" cy="50" r="${r}"/>`).join('')}${lines}</svg>${[...pos.values()].map(node).join('')}</div></div></section>`;
}
// Flacons de parfum (Sage) : les ingrédients du trait qui en donne, au palier choisi.
function herbsHtml(t) {
  const groups = [];
  for (const n of t.nodes) {
    const h = TRAIT_HERBS.get(n.id);
    if (!h) continue;
    const list = h.herbTiers ? h.herbTiers[Math.min(HX_TIER, h.herbTiers.length) - 1] : h.herbs;
    for (const g of list) groups.push({ ...g, from: n });
  }
  if (!groups.length) return '';
  return `<section class="card hx-tree hx-herbs"><h2>⚗️ ${esc(hx('scent'))} <span class="muted small">· ${esc(hx('tierPick'))} ${esc(String(HX_TIER))}</span></h2>
    <div class="hx-herbgrid">${groups.map((g) => `<div class="hx-herbgroup"><h3>${esc(g.group)}</h3><p class="hx-herbfrom">${pic(TRAIT_ICON.get(g.from.id) || g.from.icon, 'hx-mini', '◆')} ${esc(g.from.name)} · ${esc(hx('lv', { n: g.from.level ?? '?' }))}</p>
      ${g.items.map((it) => `<div class="hx-herb"><b>${esc(it.name)}</b><span>${esc(it.effect)}</span></div>`).join('')}</div>`).join('')}</div></section>`;
}
// Infobulle des nœuds : une seule, flottante (le cadre de l'arbre défile et couperait une infobulle interne).
function hxTipEvents(box) {
  let tipEl = document.getElementById('hxTip');
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'hxTip'; tipEl.className = 'hx-tip'; document.body.appendChild(tipEl); }
  const show = (n) => {
    tipEl.innerHTML = n.querySelector('.hx-tipsrc').innerHTML;
    tipEl.className = `hx-tip${['k-micro', 'k-medium', 'k-legendary'].filter((k) => n.classList.contains(k)).map((k) => ` ${k}`).join('')}`;
    tipEl.style.display = 'block';
    const r = n.getBoundingClientRect();
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = r.right + 10;
    if (x + w > innerWidth - 8) x = r.left - w - 10;
    if (x < 8) x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let y = r.top;
    if (y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  };
  const hide = () => { tipEl.style.display = 'none'; };
  box.querySelectorAll('.hx-n').forEach((n) => {
    n.addEventListener('mouseenter', () => show(n));
    n.addEventListener('focus', () => show(n));
    n.addEventListener('mouseleave', hide);
    n.addEventListener('blur', hide);
  });
  window.addEventListener('scroll', hide, { passive: true });
}
const TLX = {
  en: { altOnly: 'Only with the hero trait {t}:', altOn: 'Replaced by the hero trait {t}', mirrored: 'Reflected by the Inverse Image: effect {p}', withPts: 'With {n}/{m} points', inPrism: 'In the prism’s area', inInverse: 'In the Inverse Image’s area', needPts: 'unlocks at {n} points in the tree', per1: 'With 1 point', atMax: 'At max ({n} points)', sub: 'Each god and class, then its whole talent tree.', gods: 'Gods', classes: 'Classes of {g}', search: 'Search a god, a class or a talent…', core: 'Core talents', coreAt: 'at {n} points', pts: '{n} pts', max: 'up to {n} points', src: 'Talent trees: in-game text (English).', allNodes: 'Every talent node (list)', micro: 'Micro talent', medium: 'Medium talent', legendary: 'Legendary talent', from: 'Needs the linked talent' },
  fr: { altOnly: 'Seulement avec le trait de héros {t} :', altOn: 'Remplacé par le trait de héros {t}', mirrored: 'Reflet de l’image inversée : effet {p}', withPts: 'Avec {n}/{m} points', inPrism: 'Dans la zone du prisme', inInverse: 'Dans la zone de l’image inversée', needPts: 's’ouvre à {n} points dans l’arbre', per1: 'Avec 1 point', atMax: 'Au maximum ({n} points)', sub: 'Chaque dieu et chaque classe, puis tout son arbre de talents.', gods: 'Dieux', classes: 'Classes de {g}', search: 'Chercher un dieu, une classe ou un talent…', core: 'Talents principaux', coreAt: 'à {n} points', pts: '{n} pts', max: 'jusqu’à {n} points', src: 'Arbres de talents : texte du jeu (en anglais).', allNodes: 'Tous les nœuds de talents (liste)', micro: 'Petit talent', medium: 'Talent moyen', legendary: 'Talent légendaire', from: 'Demande le talent relié' },
  ru: { altOnly: 'Только с чертой героя {t}:', altOn: 'Заменено чертой героя {t}', mirrored: 'Отражение обратного образа: эффект {p}', withPts: '{n}/{m} очков', inPrism: 'В зоне призмы', inInverse: 'В зоне обратного образа', needPts: 'открывается при {n} очках в дереве', per1: 'За 1 очко', atMax: 'На максимуме ({n} очк.)', sub: 'Каждый бог и класс, затем всё его дерево талантов.', gods: 'Боги', classes: 'Классы: {g}', search: 'Найти бога, класс или талант…', core: 'Главные таланты', coreAt: 'при {n} очках', pts: '{n} оч.', max: 'до {n} очков', src: 'Деревья талантов: текст игры (на английском).', allNodes: 'Все узлы талантов (список)', micro: 'Малый талант', medium: 'Средний талант', legendary: 'Легендарный талант', from: 'Требует связанный талант' },
  zh: { altOnly: '仅限英雄特性 {t}：', altOn: '已被英雄特性 {t} 替换', mirrored: '逆像映射：效果 {p}', withPts: '{n}/{m} 点', inPrism: '在棱镜范围内', inInverse: '在逆像范围内', needPts: '树中投入 {n} 点解锁', per1: '1 点', atMax: '满级（{n} 点）', sub: '每个神与职业，以及完整的天赋树。', gods: '神', classes: '{g}的职业', search: '搜索神、职业或天赋…', core: '核心天赋', coreAt: '{n} 点', pts: '{n} 点', max: '最多 {n} 点', src: '天赋树：游戏英文文本。', allNodes: '全部天赋节点（列表）', micro: '小天赋', medium: '中天赋', legendary: '传奇天赋', from: '需要相连的天赋' },
};
const tx2 = (k, v) => String((TLX[LANG] || TLX.en)[k] ?? TLX.en[k]).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
let BD_TREES = null;
const tdb = (u) => String(u || '').replace('https://cdn.tlidb.com/', '/tlidb/');
async function talentTrees() {
  if (!BD_TREES) { const bd = await fetch('/builddata.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); BD_TREES = (bd && bd.trees) || []; }
  return BD_TREES;
}
const talentHref = (slug) => `/data?k=talent&tree=${encodeURIComponent(slug)}`;
// Valeur d'une ligne d'effet pour k points : le premier nombre multiplié (les deux pour « Adds X - Y »).
const nfx = (v) => String(Math.round(v * 100) / 100);
function effAt(line, k) {
  if (k === 1) return line;
  k = Math.round(k * 1000) / 1000;
  const m = /^Adds ([\d.]+) - ([\d.]+)/.exec(line);
  if (m) return line.replace(m[0], `Adds ${nfx(+m[1] * k)} - ${nfx(+m[2] * k)}`);
  return line.replace(/[\d.]*\d/, (x) => nfx(+x * k));
}
const hiNum = (l) => esc(l).replace(/[+-]?\d+(?:\.\d+)?%?/g, '<b class="hx-var">$&</b>');
// add : lignes données par le prisme (par point, comme les effets du nœud) ; got : points posés dans un build.
// Un nœud peut avoir une variante donnée par un trait de héros (« … Source:Hero Trait -Prophecy of Revelation »,
// après une ligne répétant le nom du nœud). -> { base: [lignes], alts: [{ src: 'Prophecy of Revelation', lines: [...] }] }.
function talentVariants(n) {
  const segs = [[]];
  for (const l of n.effects || []) { if (l === n.name) segs.push([]); else segs[segs.length - 1].push(l); }
  const base = [], alts = [];
  for (const sg of segs) {
    let src = null;
    const lines = sg.map((l) => { const m = /\s*Source:\s*Hero Trait\s*-\s*(.+)$/i.exec(l); if (m) { src = m[1].trim(); return l.slice(0, m.index).trim(); } return l; })
      .map((l) => l.replace(/\s*\(Max Active Divinity:\s*\d+\)\s*$/i, '').trim()).filter(Boolean);
    if (src) alts.push({ src, lines }); else base.push(...lines);
  }
  return { base, alts };
}
// traits : null = page de données (la variante est montrée à part, « seulement avec le trait ») ; Set des traits du
// build (minuscules) = fiche de build (la variante remplace le texte si le build a le trait, sinon elle est cachée).
function talentTip(n, extra, add = [], got = 0, note = '', mul = 1, traits = null) {
  const V = talentVariants(n);
  const alt = traits ? V.alts.find((a) => traits.has(a.src.toLowerCase())) : null;
  const fx = alt ? alt.lines : V.base;
  const altNote = alt ? tx2('altOn', { t: alt.src }) : '';
  const altShow = !traits && V.alts.length ? V.alts.map((a) => `<span class="tx-tipsec tx-altsec">${esc(tx2('altOnly', { t: a.src }))}</span><ul class="hx-fx tx-altfx">${a.lines.map((l) => `<li>${hiNum(l)}</li>`).join('')}</ul>`).join('') : '';
  const li = (k) => fx.map((l) => `<li>${hiNum(effAt(l, k * mul))}</li>`).join('') + add.map((l) => `<li class="tx-addfx">${hiNum(effAt(l, k))}</li>`).join('');
  const block = (title, k) => `<span class="tx-tipsec">${esc(title)}</span><ul class="hx-fx">${li(k)}</ul>`;
  const body = got ? block(tx2('withPts', { n: got, m: n.max }), got) : n.max > 1 ? block(tx2('per1'), 1) + block(tx2('atMax', { n: n.max }), n.max) : `<ul class="hx-fx">${li(1)}</ul>`;
  return `<span class="hx-tipsrc" hidden><b>${esc(n.name)}</b><span class="hx-tiplv">${esc(extra)}</span>
    ${body}${altShow}${altNote ? `<span class="tx-tipnote tx-altnote">${esc(altNote)}</span>` : ''}${note ? `<span class="tx-tipnote">${esc(note)}</span>` : ''}</span>`;
}
// Effets d'un prisme (code TOB) : « All Micro Talent within the area also gain: a | b » -> { micro: [a, b] }.
function prismAdds(pr) {
  const out = { micro: [], medium: [], legendary: [] };
  if (!pr) return out;
  for (const v of Object.values(pr)) {
    if (typeof v !== 'string') continue;
    const m = /All (Micro|Legendary Medium|Legendary|Medium) Talents? within the area also gains?:\s*(.*)$/i.exec(v);
    if (m) for (const l of m[2].split('|').map((x) => x.trim()).filter(Boolean)) { const k = /legendary/i.test(m[1]) ? 'legendary' : m[1].toLowerCase(); if (!out[k].includes(l)) out[k].push(l); }
  }
  return out;
}
// Zone d'un prisme : [colonnes, lignes], ou null s'il n'a aucun effet « within the area » ou une zone de 1x1.
function prismArea(pr) {
  if (!pr) return null;
  const txt = Object.values(pr).flat().filter((v) => typeof v === 'string');
  if (!txt.some((v) => /within the area/i.test(v))) return null;
  let m = /^(\d+)\s*x\s*(\d+)$/i.exec(String(pr.area || '').trim());
  if (!m) for (const v of txt) if ((m = /area of effect expands to (\d+)\s*x\s*(\d+)/i.exec(v))) break;
  const w = m ? +m[1] : 1, h = m ? +m[2] : 1;
  return w > 1 || h > 1 ? [w, h] : null;
}

// Grille d'un arbre de talents : colonnes de points (0, 3… 18), liaisons (calque SVG : colonnes de 92, en-tête de 44,
// lignes de 84, diagonales comprises), nœuds avec leur infobulle. opts.points : Map « col,row » -> points posés
// (fiche d'un build) : ces nœuds ressortent avec « posés/max », les autres s'effacent. opts.prism / opts.inverse :
// case « col,row » du prisme / de l'image inversée.
function talentBoardHtml(t, opts = {}) {
  const cols = Math.max(7, ...t.nodes.map((n) => n.col + 1));
  const rows = Math.max(5, ...t.nodes.map((n) => n.row + 1));
  const colPts = Array.from({ length: cols }, (_, c) => (t.nodes.find((n) => n.col === c) || { pts: c * 3 }).pts);
  const W = cols * 92, H = 44 + rows * 84;
  const cx = (c) => c * 92 + 46, cy = (r) => 44 + r * 84 + 42;
  const pts = opts.points || null;
  const gotAt = (c, r) => (pts ? pts.get(`${c},${r}`) || 0 : 0);
  const got = (n) => gotAt(n.col, n.row);
  // Zones d'effet (comme en jeu). Prisme : sa taille vient du code TOB (« 3x4 » = 3 colonnes × 4 lignes) ou de son
  // affixe « The area of effect expands to 3x4 Rectangle », autour de sa case (infobulles du jeu : 3x3, 3x4, 4x3 en 2e
  // ligne / 2e colonne, 2x2 en 1re / 1re, 7x1 en 1re / 4e, 2x4 en 2e / 1re, 4x2 en 1re / 2e : la formule de zone()) ;
  // sans cet affixe, 1x1 (sa seule case). La zone n'est dessinée que si le prisme a un effet « … within the area … » :
  // un prisme qui n'agit que sur le talent principal (ajout, remplacement) n'en a pas, seule sa case est marquée.
  // Image inversée : 3×3 autour d'elle et la zone miroir (symétrique par rapport au centre de la grille).
  // Les cases hors de la grille sont coupées.
  const zone = (c, r, w, h) => { const c0 = c - Math.floor((w - 1) / 2), r0 = r - Math.floor((h - 1) / 2); return { c0: Math.max(0, c0), r0: Math.max(0, r0), c1: Math.min(cols - 1, c0 + w - 1), r1: Math.min(rows - 1, r0 + h - 1) }; };
  const boxHtml = (z, cls) => `<span class="tx-area ${cls}" style="grid-row:${z.r0 + 2} / ${z.r1 + 3};grid-column:${z.c0 + 1} / ${z.c1 + 2}" aria-hidden="true"></span>`;
  const inZ = (z, n) => z && n.col >= z.c0 && n.col <= z.c1 && n.row >= z.r0 && n.row <= z.r1;
  let prismZ = null, invZ = null, mirZ = null;
  const pa = prismArea(opts.prismInfo);
  if (opts.prism && pa) {
    const [c, r] = opts.prism.split(',').map(Number);
    prismZ = zone(c, r, pa[0], pa[1]);
  }
  const flip = (c, r) => [cols - 1 - c, rows - 1 - r];
  if (opts.inverse) {
    const [c, r] = opts.inverse.split(',').map(Number);
    invZ = zone(c, r, 3, 3);
    const [mc, mr] = flip(c, r);
    mirZ = zone(mc, mr, 3, 3);
  }
  // Image inversée : les talents de sa zone sont reflétés (symétrie par le centre) dans la zone miroir, à la place
  // de ceux qui y étaient ; leur effet y est modifié selon leur genre (petit / moyen / légendaire, code TOB).
  const inv = opts.inverseInfo || {};
  let list = t.nodes;
  if (invZ) {
    const copies = t.nodes.filter((n) => inZ(invZ, n)).map((n) => { const [c, r] = flip(n.col, n.row); return { ...n, col: c, row: r, mirror: true, mul: 1 + (Number(inv[n.kind]) || 0) / 100 }; });
    list = t.nodes.filter((n) => !inZ(mirZ, n)).concat(copies.filter((n) => inZ(mirZ, n)));
  }
  // Règles TOB : le prisme remplace le talent de sa case (points ignorés), et sa case ne fait pas partie de sa zone.
  if (opts.prism) list = list.filter((n) => `${n.col},${n.row}` !== opts.prism);
  const at = new Set(list.map((n) => `${n.col},${n.row}`));
  // Liaisons par position : celles d'origine, gardées si une case occupée est aux deux bouts, sauf à l'intérieur de la
  // zone miroir (les reflets n'ont pas de liaison entre eux, comme en jeu).
  const byId = new Map(t.nodes.map((n) => [n.id, n]));
  const segs = [];
  for (const n of t.nodes) {
    const r = n.req && byId.get(n.req);
    if (!r) continue;
    if (!(inZ(mirZ, n) && inZ(mirZ, r))) segs.push([r.col, r.row, n.col, n.row]);
  }
  const links = `<svg class="tx-links" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${segs.filter(([a, b, c, e]) => at.has(`${a},${b}`) && at.has(`${c},${e}`)).map(([a, b, c, e]) => `<line class="${gotAt(a, b) && gotAt(c, e) ? 'on' : ''}" x1="${cx(a)}" y1="${cy(b)}" x2="${cx(c)}" y2="${cy(e)}"/>`).join('')}</svg>`;
  const areas = (prismZ ? boxHtml(prismZ, 'tx-area-prism') : '') + (invZ ? boxHtml(invZ, 'tx-area-inverse') + boxHtml(mirZ, 'tx-area-inverse tx-area-mirror') : '');
  const adds = prismAdds(opts.prismInfo);
  const pctTxt = (m) => `${m >= 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;
  const nodes = list.map((n) => {
    const g = got(n);
    const inP = inZ(prismZ, n);
    const note = n.mirror ? tx2('mirrored', { p: pctTxt(n.mul) }) : inP ? tx2('inPrism') : inZ(invZ, n) ? tx2('inInverse') : '';
    const hasAlt = !opts.traits && talentVariants(n).alts.length;
    return `<span class="tx-node k-${esc(n.kind)} hx-n${g ? ' tx-got' : ''}${n.mirror ? ' tx-mirror' : ''}${hasAlt ? ' tx-hasalt' : ''}" tabindex="0" style="grid-row:${n.row + 2};grid-column:${n.col + 1}" aria-label="${esc(n.name)}">${pic(tdb(n.icon), 'tx-nodeimg', '◆')}<span class="tx-max">${esc(g ? `${g}/${n.max}` : String(n.max))}</span>
    ${talentTip(n, `${tx2(n.kind)} · ${tx2('needPts', { n: n.pts })}${n.req ? ` · ${tx2('from')}` : ''}`, inP ? adds[n.kind] || [] : [], g, note, n.mirror ? n.mul : 1, opts.traits || null)}</span>`;
  }).join('');
  // Case du prisme / de l'image inversée : icône de l'objet quand on l'a, détails au survol (ou au clic) comme un talent.
  const slot = (at, cls, mark, name, icon, tip) => { if (!at) return ''; const [c, r] = at.split(',').map(Number); return `<span class="tx-node tx-special ${cls}${tip ? ' hx-n' : ''}" tabindex="0" style="grid-row:${r + 2};grid-column:${c + 1}"${tip ? '' : ` title="${esc(name || '')}"`} aria-label="${esc(name || '')}">${icon ? `<img class="tx-nodeimg" src="${esc(icon)}" alt="">` : mark}${tip ? `<span class="hx-tipsrc" hidden>${tip}</span>` : ''}</span>`; };
  return `<div class="tx-scroll"><div class="tx-grid${pts ? ' tx-haspts' : ''}" style="--cols:${cols};--rows:${rows}">
      ${colPts.map((p, c) => `<span class="tx-colhead" style="grid-row:1;grid-column:${c + 1}">${esc(String(p))}</span>`).join('')}
      ${areas}${links}${nodes}${slot(opts.prism, 'tx-prism', '◆', opts.prismName, opts.prismIcon, opts.prismTip)}${slot(opts.inverse, 'tx-inverse', '◇', opts.inverseName, opts.inverseIcon, opts.inverseTip)}</div></div>`;
}
