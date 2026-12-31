// Accueil de /data : le même HTML côté serveur (prerender de server/datahub.js) et dans la page (data.js), pour que rien
// ne saute quand data.js prend le relais. d : réponse de GET /api/datahub/home. Les noms viennent de l'API, déjà traduits.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.DataHome = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const EL = new Set(['fire', 'cold', 'lightning', 'erosion', 'physical']);
  const href = (k, id) => `/data?k=${enc(k)}${id != null ? `&id=${enc(id)}` : ''}`;
  const img = (src, cls, alt = '', lazy = true) => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>` : '');
  const nums = (t) => esc(t).replace(/(?<![&#\w])(?:[+-]?\([+-]?\d[\d,.]*[–-][+-]?\d[\d,.]*\)|[+-]?\d[\d,]*(?:\.\d+)?(?:[–-]\d[\d,]*(?:\.\d+)?)?)%?/g, '<b>$&</b>');
  const ALL = { en: 'See all {n}', fr: 'Voir les {n}', ru: 'Смотреть все {n}', zh: '查看全部 {n}' };
  function render(d, { locale = 'en-US', lang = 'en' } = {}) {
    const nf = new Intl.NumberFormat(locale);
    const kind = (id) => d.kinds.find((x) => x.id === id) || { id, title: id, count: 0 };
    // Le nom de la catégorie et, à côté, le lien vers sa liste complète.
    const head = (id) => {
      const k = kind(id);
      const all = (ALL[lang] || ALL.en).replace('{n}', nf.format(k.shown ?? k.count));
      return `<div class="hm-head"><h2 class="hm-h"><a href="${href(id)}">${esc(k.title)}</a></h2><a class="hm-all" href="${href(id)}" aria-label="${esc(all)} ${esc(k.title)}">${esc(all)}<svg viewBox="0 0 8 12" width="7" height="11" aria-hidden="true"><path d="M1.5 1.5 6 6l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>`;
    };
    // Une fiche à lire et, au-dessus, les icônes qui la changent. Toutes sont empilées dans la même case : rien ne bouge.
    const reader = (id, list, body) => (list.length ? `<section class="hm-read hm-${id}">${head(id)}
      <div class="hm-picks">${list.map((x, i) => `<button type="button" class="hm-pick${i ? '' : ' on'}" data-hmpick="${i}" aria-pressed="${i ? 'false' : 'true'}" aria-label="${esc(x.name)}" title="${esc(x.name)}">${img(x.icon, '')}</button>`).join('')}</div>
      <div class="hm-panes">${list.map((x, i) => `<article class="hm-pane${i ? '' : ' on'}" data-hmpane="${i}">
        <span class="hm-pic">${img(x.icon, '', '', i > 0)}</span><div class="hm-txt"><h3><a href="${href(id, x.id)}">${esc(x.name)}</a></h3>${body(x)}</div></article>`).join('')}</div></section>` : '');
    const cats = (id) => `<section>${head(id)}<ul class="hm-cats">${(d.cats[id] || []).map((c) => `<li><a href="${href(id)}&${c.type ? 'type' : 'cat'}=${enc(c.id)}">${img(c.icon, '') || '<span class="hm-nopic"></span>'}<span>${esc(c.label)}</span></a><span class="num">${esc(nf.format(c.count))}</span></li>`).join('')}</ul></section>`;
    return `<section class="hm-heroes">${head('hero-trait')}<ul>${d.heroes.map((x) => `<li><a href="/data?k=hero-trait&tree=${enc(x.tree)}">${img(x.portrait, '', '', false)}<b>${esc(x.name)}</b><span>${esc(x.title)}</span></a></li>`).join('')}</ul></section>
      <div class="hm-two">
        ${reader('legendary', d.legendary, (x) => `<p class="hm-sub">${esc(x.sub)}</p><ul class="hm-lines">${x.lines.map((l) => `<li>${nums(l)}</li>`).join('')}</ul>`)}
        ${reader('skill', d.skill, (x) => `<p class="hm-tags">${x.tags.map((t, i) => `<span class="dx-tag${EL.has(x.tagKeys[i]) ? ` el-${x.tagKeys[i]} tg tg-${x.tagKeys[i]}` : ''}">${esc(t)}</span>`).join('')}</p><div class="hm-desc">${x.text.map((l) => `<p>${nums(l)}</p>`).join('')}</div>`)}
      </div>
      <section class="hm-gods">${head('talent')}<div>${d.gods.map((g) => `<article>${img(g.icon, 'hm-god')}<div><h3><a href="/data?k=talent&tree=${enc(g.slug)}">${esc(g.name)}</a></h3><p>${esc(g.about)}</p>
        <nav aria-label="${esc(g.name)}">${g.classes.map((c) => `<a href="/data?k=talent&tree=${enc(c.slug)}">${esc(c.name)}</a>`).join('')}</nav></div></article>`).join('')}</div></section>
      <section class="hm-pets">${head('pactspirit')}<ul>${d.pacts.map((x) => `<li><a href="${href('pactspirit', x.id)}">${img(x.icon, '')}<span>${esc(x.name)}</span></a></li>`).join('')}</ul></section>
      <div class="hm-three">${cats('goods')}${cats('affix')}
        <section class="hm-sys">${head('system')}<ul class="hm-cats">${d.systems.map((x) => `<li><a href="${href('system', x.id)}">${img(x.icon, '') || '<span class="hm-nopic"></span>'}<span>${esc(x.name)}</span></a></li>`).join('')}</ul></section></div>
      <section class="hm-bases">${head('item')}<p>${(d.cats.item || []).map((c) => `<a href="${href('item')}&type=${enc(c.id)}">${esc(c.label)}</a>`).join('')}</p></section>`;
  }
  // Clic sur une icône : sa fiche passe devant.
  function mount(box) {
    box.querySelectorAll('.hm-read').forEach((sec) => sec.querySelectorAll('[data-hmpick]').forEach((b) => (b.onclick = () => {
      sec.querySelectorAll('[data-hmpick]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      sec.querySelectorAll('[data-hmpane]').forEach((x) => x.classList.toggle('on', x.dataset.hmpane === b.dataset.hmpick));
    })));
  }
  return { render, mount };
});
