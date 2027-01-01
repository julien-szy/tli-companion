// Menu de gauche et cartes des listes de /data : le même HTML côté serveur (prerender de server/datahub.js) et dans la
// page (data.js). Les noms et les comptes viennent de l'API, déjà traduits.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.DataLists = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const EL = new Set(['fire', 'cold', 'lightning', 'erosion', 'physical']);
  const STR = {
    en: { menu: 'Categories', other: 'Other', more: '{n} more', moreOne: '1 more' },
    fr: { menu: 'Catégories', other: 'Autres', more: '{n} de plus', moreOne: '1 de plus' },
    ru: { menu: 'Категории', other: 'Прочее', more: 'ещё {n}', moreOne: 'ещё 1' },
    zh: { menu: '分类', other: '其他', more: '还有 {n} 条', moreOne: '还有 1 条' },
  };
  const str = (lang) => STR[lang] || STR.en;
  const href = (k, p = {}) => `/data?k=${enc(k)}${Object.entries(p).filter(([, v]) => v != null && v !== '').map(([a, v]) => `&${a}=${enc(v)}`).join('')}`;
  const nums = (t) => esc(t).replace(/(?<![&#\w])(?:[+-]?\([+-]?\d[\d,.]*[–-][+-]?\d[\d,.]*\)|[+-]?\d[\d,]*(?:\.\d+)?(?:[–-]\d[\d,]*(?:\.\d+)?)?)%?/g, '<b>$&</b>');

  // ---------- Silhouettes : un objet dont l'image manque garde la forme de son emplacement ----------
  const SHAPE = {
    weapon: '<path d="M19 3h2v2L10 16l-2-2z"/><path d="m5 13 6 6"/><path d="m7 16-4 4 1 1 4-4"/>',
    helmet: '<path d="M4 18v-5a8 8 0 0 1 16 0v5l-4 2v-6h-3v-3h-2v3H8v6z"/>',
    chest: '<path d="M8 3 3 6l2 6 2-1v10h10V11l2 1 2-6-5-3a4 4 0 0 1-8 0z"/>',
    gloves: '<path d="M7 21v-5l-3-5 2-1 2 3V5a1.3 1.3 0 0 1 2.6 0V4a1.3 1.3 0 0 1 2.7 0v1a1.3 1.3 0 0 1 2.7 0v1.5a1.3 1.3 0 0 1 2.5 0V14l-2 4v3z"/>',
    boots: '<path d="M8 3h7v10l5 4v4H7v-7z"/><path d="M7 18h13"/>',
    shield: '<path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z"/><path d="M12 7v10M8 11h8"/>',
    jewelry: '<circle cx="12" cy="15" r="6"/><path d="m9 5 1.5-2h3L15 5l-3 4z"/>',
    other: '<path d="m12 3 8 5v8l-8 5-8-5V8z"/><path d="m4 8 8 5 8-5M12 13v8"/>',
    round: '<circle cx="12" cy="12" r="8"/><path d="m12 7 1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5z"/>',
  };
  const ROUND = new Set(['skill', 'talent', 'hero-trait']);
  const shape = (c) => `<svg class="dl-shape" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${SHAPE[c.slot] || (ROUND.has(c.kind) ? SHAPE.round : SHAPE.other)}</svg>`;

  // ---------- Menu ----------
  // cur : { kind, cat, type, id } de la page affichée. L'entrée la plus précise qui lui correspond est marquée.
  function active(nav, cur) {
    const all = nav.groups.flatMap((g) => g.items.map((x) => ({ g: g.id, x })));
    const ok = ({ x }) => x.kind === cur.kind && (x.cat == null || x.cat === cur.cat) && (x.type == null || x.type === cur.type) && (x.id == null || x.id === cur.id);
    const rank = ({ x }) => (x.cat != null) + (x.type != null) + (x.id != null);
    return all.filter(ok).sort((a, b) => rank(b) - rank(a))[0] || null;
  }
  const keyOf = (x) => [x.kind, x.cat || '', x.type || '', x.id || ''].join('|');
  function menu(nav, cur, { locale = 'en-US', lang = 'en' } = {}) {
    const nf = new Intl.NumberFormat(locale);
    const on = active(nav, cur);
    const t = str(lang);
    return `<button type="button" class="dl-navbtn" aria-expanded="false" aria-controls="dlNavIn"><span>${esc(t.menu)}</span><b data-navcur>${on ? esc(on.x.label) : ''}</b></button>
      <div class="dl-navin" id="dlNavIn">${nav.groups.map((g) => `<details data-g="${esc(g.id)}"${g.id !== 'system' || (on && on.g === g.id) || cur.kind === 'system' ? ' open' : ''}><summary>${esc(g.label)}</summary><ul>${g.items.map((x) => `<li><a href="${esc(href(x.kind, { cat: x.cat, type: x.type, id: x.id }))}" data-key="${esc(keyOf(x))}"${on && on.x === x ? ' aria-current="page"' : ''}><span>${esc(x.label)}</span>${x.count != null ? `<span class="n">${esc(nf.format(x.count))}</span>` : ''}</a></li>`).join('')}</ul></details>`).join('')}</div>`;
  }
  // Autre page, même menu : seule la marque change de place (le menu garde son défilement et ses groupes ouverts).
  function mark(box, nav, cur) {
    const on = active(nav, cur);
    box.querySelectorAll('a[data-key]').forEach((a) => { if (on && a.dataset.key === keyOf(on.x)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const lab = box.querySelector('[data-navcur]');
    if (lab) lab.textContent = on ? on.x.label : '';
    const d = on && box.querySelector(`details[data-g="${on.g}"]`);
    if (d) d.open = true;
  }

  // ---------- Cartes ----------
  const tag = (name, key) => `<span class="dx-tag${EL.has(key) ? ` el-${key} tg tg-${key}` : ''}">${esc(name)}</span>`;
  function card(c, { lang = 'en', headed = false, flag = null } = {}) {
    const t = str(lang);
    const sub = String(c.sub || '').split(' · ').filter((x) => x && x !== c.type);
    if (c.type && !headed) sub.push(c.type);
    const lines = c.lines || [];
    const more = c.more ? `<li class="dl-more">${esc(c.more === 1 ? t.moreOne : t.more.replace('{n}', c.more))}</li>` : '';
    return `<article class="dl-card k-${esc(c.kind)}"><div class="dl-pic">${c.icon ? `<img src="${esc(c.icon)}" alt="" loading="lazy">` : shape(c)}</div>
      <div class="dl-body"><h3><a href="${esc(href(c.kind, { id: c.id }))}">${esc(c.name)}</a>${flag ? flag(c) : ''}</h3>${c.en ? `<p class="dl-sub" lang="en">${esc(c.en)}</p>` : ''}${sub.length ? `<p class="dl-sub">${esc(sub.join(', '))}</p>` : ''}
      ${(c.tags || []).length ? `<p class="dl-tags">${c.tags.slice(0, 5).map((x, i) => tag(x, (c.tagKeys || [])[i])).join('')}</p>` : ''}
      ${lines.length ? (c.kind === 'skill' || c.kind === 'system' ? `<div class="dl-desc">${lines.map((l) => `<p>${nums(l)}</p>`).join('')}</div>` : `<ul class="dl-lines">${lines.map((l) => `<li>${nums(l)}</li>`).join('')}${more}</ul>`) : ''}</div></article>`;
  }
  // items dans l'ordre de l'API ; types : ses filtres (nom et nombre). grouped : un titre à chaque nouveau type.
  function cards(items, { types = [], grouped = false, locale = 'en-US', lang = 'en', flag = null } = {}) {
    const nf = new Intl.NumberFormat(locale);
    const grid = (list, headed) => `<div class="dl-grid">${list.map((c) => card(c, { lang, headed, flag })).join('')}</div>`;
    if (!grouped) return grid(items, false);
    const groups = [];
    for (const c of items) { const k = c.typeKey || c.type || ''; if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, label: c.type || str(lang).other, list: [] }); groups[groups.length - 1].list.push(c); }
    return groups.map((g) => { const n = (types.find((x) => x.id === g.k) || {}).count; return `<section class="dl-group"><h2>${esc(g.label)}${n != null ? ` <span>${esc(nf.format(n))}</span>` : ''}</h2>${grid(g.list, true)}</section>`; }).join('');
  }
  const GROUPED = new Set(['skill', 'legendary', 'item']);
  const CARDS = new Set(['skill', 'legendary', 'item', 'talent', 'hero-trait', 'pactspirit', 'goods', 'system']);
  // Choix d'une catégorie (objets, affixes) : ses tuiles.
  function cats(kind, list, { locale = 'en-US' } = {}) {
    const nf = new Intl.NumberFormat(locale);
    return `<ul class="dl-cats">${list.filter((g) => g.count).map((g) => `<li><a href="${esc(href(kind, { cat: g.id }))}" data-cat="${esc(g.id)}">${g.icon ? `<img src="${esc(g.icon)}" alt="" loading="lazy">` : shape({})}<span><b>${esc(g.label)}</b><span>${esc(nf.format(g.count))}</span></span></a></li>`).join('')}</ul>`;
  }
  return { menu, mark, cards, cats, CARDS, GROUPED };
});
