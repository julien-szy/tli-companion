// Stratégies de farm : les plus rentables au cours actuel + toutes les sessions partagées, avec filtres.
const FILTERS = ['hero', 'region', 'tier', 'depth', 'tag', 'item', 'server', 'big', 'sort'];
const DEPTHS = ['8-0', '8-1', '8-2', 'profound', 'deep'];
const TAGS = ['mapping', 'boss', 'netherrealm', 'dream', 'vorax', 'overrealm', 'sandlord', 'clockwork', 'blacksail', 'deepspace', 'leveling', 'other'];
const params = new URLSearchParams(location.search);
FILTERS.forEach((k) => { if (params.get(k)) $(k).dataset.want = params.get(k); });
document.title = `TLI Companion — ${t('pageTitle')}`;
$('likesH').insertAdjacentHTML('beforeend', `<span class="sr-only">${esc(t('sortLikes'))}</span>`);
$('likesH').title = t('sortLikes');
$('rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(t('loading'))}</td></tr>`;
const tagName = (k) => (k ? t('tag_' + k) : '');
// « Thunder Wastes · T8-1 », « Thunder Wastes · T8 Profound », « Deep Space ».
const mapLabel = (region, tier, depth) => (depth === 'deep' ? region || t('depth_deep')
  : `${region || '?'}${tier ? `, ${depth && depth !== 'profound' ? 'T' + depth : `T${tier}${depth === 'profound' ? ' ' + t('depth_profound') : ''}`}` : ''}`);

// Classes : numéro du jeu -> « Héros — Trait » (même correspondance que la page Méta).
let HERO_LIST = [], HERO_MAP = {};
const heroName = (id, fallback) => {
  const h = HERO_LIST.find((x) => x.gameId === +id) || (HERO_MAP[id] ? HERO_LIST.find((x) => x.key === HERO_MAP[id].key) : null);
  return h ? heroLabel(h) : fallback || t('unknownClass', { id });
};
async function loadFilters() {
  const [s, list, hm] = await Promise.all([api('/api/stats'), heroes().catch(() => []), api('/api/heromap').catch(() => ({ map: {} }))]);
  HERO_LIST = list || []; HERO_MAP = hm.map || {};
  const heroName = (h) => { const x = list.find((y) => y.gameId === h.hero_id); return x ? heroLabel(x) : h.name; };
  $('totals').textContent = t('totals', { reports: s.totals.reports, players: s.totals.players });
  const add = (id, html) => $(id).insertAdjacentHTML('beforeend', html);
  add('hero', s.heroes.map((h) => `<option value="${h.hero_id}">${esc(heroName(h))} (${h.n})</option>`).join(''));
  add('region', s.regions.map((r) => `<option value="${esc(r.region)}">${esc(r.region)} (${r.n})</option>`).join(''));
  add('tier', s.tiers.map((r) => `<option value="${r.timemark}">${esc(t('timemarkN', { n: r.timemark }))} (${r.n})</option>`).join(''));
  const depthN = Object.fromEntries((s.depths || []).map((x) => [x.depth, x.n]));
  add('depth', DEPTHS.map((d) => `<option value="${d}">${esc(t('depth_' + d))}${depthN[d] ? ` (${depthN[d]})` : ''}</option>`).join(''));
  const tagCount = Object.fromEntries(s.tags.map((x) => [x.tag, x.n]));
  add('tag', TAGS.map((k) => `<option value="${k}">${esc(tagName(k))}${tagCount[k] ? ` (${tagCount[k]})` : ''}</option>`).join(''));
  add('item', s.items.map((i) => `<option value="${i.id}">${esc(i.name)} (${i.n})</option>`).join(''));
  add('server', s.servers.map((x) => `<option value="${esc(x.server)}">${esc(x.server)} (${x.n})</option>`).join(''));
  FILTERS.forEach((k) => { if ($(k).dataset.want) $(k).value = $(k).dataset.want; });
}

function query() {
  const q = new URLSearchParams();
  FILTERS.forEach((k) => { if ($(k).value) q.set(k, $(k).value); });
  return q;
}


async function load() {
  const q = query();
  history.replaceState(null, '', q.toString() ? '/strategies?' + q : '/strategies');
  $('reset').hidden = ![...q.keys()].some((k) => k !== 'sort');
  const [{ reports }, bestRes, icons, live] = await Promise.all([api('/api/reports?' + q), api('/api/strategies/best?' + q), pactMeta(), liveTop()]);
  const best = bestRes.best;

  // Les plus rentables en ce moment (regroupées par carte + Timemark + type). Clic = détail qui se déplie.
  const pctf = (x) => `${Math.round(x * 100)} %`;
  const detail = (b) => {
    const loot = b.topLoot.length ? b.topLoot.map((l) => `<li>${icon(l.img)}<b>${esc(l.name || '#' + l.id)}</b>
        <span class="muted">${esc(t('dLootLine', { perMap: nf1.format(l.perMap), share: pctf(l.share), feh: fe(l.fePerHour) }))}</span></li>`).join('')
      : `<li class="muted">${esc(t('dNone'))}</li>`;
    const items = b.items.length ? b.items.map((c) => `<li>${icon(c.img)}<b>${esc(c.name)}</b>
        <span class="muted">${esc(t('dItemLine', { perMap: nf1.format(c.perMap), cost: fe(c.costPerMap) }))}</span></li>`).join('')
      : `<li class="muted">${esc(t('dNone'))}</li>`;
    const mech = voidChartBlock(b.mechanics) + modGroupsHtml(b.mechanics, t('dNoMech'));
    return `<div class="sdetail">
      <div class="sstats">
        <div><span>${esc(t('dMapsH'))}</span><b>${nf1.format(b.mapsPerHour)}</b></div>
        <div><span>${esc(t('dMapTime'))}</span><b>${b.avgMapMin != null ? nf1.format(b.avgMapMin) + ' min' : '–'}</b></div>
        <div><span>${esc(t('dEff'))}</span><b>${b.efficiency != null ? pctf(b.efficiency) : '–'}</b></div>
        <div><span>${esc(t('dClasses'))}</span><b>${esc(b.heroes.map((h) => heroName(h.id, h.name)).join(', ') || '–')}</b></div>
      </div>
      <div class="scols">
        <div><h4>${esc(t('dMech'))}</h4>${mech}
          ${b.mechanicsKnown < b.sessions ? `<p class="muted small">${esc(t('dMechPartial', { n: b.mechanicsKnown, total: b.sessions }))}</p>` : ''}</div>
        <div>${b.lootPacts ? `<h4>${esc(t('dPacts'))}</h4><div class="lp-tiles">${b.lootPacts.top.map((p) => pactTile(icons, p, p.share)).join('')}</div>
          <p class="muted small st-note">${esc(t('dPactsN', { n: b.lootPacts.routes }))}</p>` : ''}
          <h4>${esc(t('dLoot'))}</h4><ul class="lootl">${loot}</ul>
          <h4 class="st-h4b">${esc(t('dItems'))}</h4><ul class="lootl">${items}</ul></div>
      </div>
      <button class="btn sm" data-routes="${esc(b.region || '')}|${b.timemark ?? ''}|${esc(b.tag || '')}|${esc(b.depth || '')}">${esc(t('dRoutes'))}</button>
    </div>`;
  };
  $('best').innerHTML = best.length ? best.slice(0, 12).map((b, i) => `<tr class="click" data-i="${i}" tabindex="0" aria-expanded="false">
      <td class="n muted">${i + 1}</td>
      <td><b>${esc(mapLabel(b.region, b.timemark, b.depth))}</b>${b.tag ? ` <span class="tag">${esc(tagName(b.tag))}</span>` : ''} <span class="muted st-chev"><svg class="chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></td>
      <td class="hide-sm">${b.items.map((it) => `<span title="${esc(it.name)}">${icon(it.img)}</span>`).join('') || '<span class="muted">–</span>'}</td>
      <td class="n hide-sm">${b.sessions} <span class="muted">/ ${b.players}</span></td>
      <td class="n hide-sm muted">${nf1.format(b.hours)} h</td>
      <td class="n"><b class="pos">${fe(b.perHourNow)}</b></td>
      <td class="n hide-sm muted">${fe(b.perHourThen)}</td></tr>
    <tr class="drow" data-d="${i}" hidden><td colspan="7">${detail(b)}</td></tr>`).join('')
    : `<tr><td colspan="7" class="empty">${esc(bestRes.pending ? t('bestPending', { n: bestRes.pending }) : t('bestEmpty'))}</td></tr>`;
  document.querySelectorAll('#best tr.click').forEach((tr) => (tr.onclick = () => {
    const d = document.querySelector(`#best tr[data-d="${tr.dataset.i}"]`);
    d.hidden = !d.hidden;
    tr.classList.toggle('open', !d.hidden);
    tr.setAttribute('aria-expanded', String(!d.hidden));
    if (!d.hidden) hydrateVoidCharts(d);
  }));
  document.querySelectorAll('#best tr.click').forEach((tr) => (tr.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); tr.click(); } }));
  document.querySelectorAll('#best [data-routes]').forEach((btn) => (btn.onclick = (e) => {
    e.stopPropagation();
    const [region, tier, tag, depth] = btn.dataset.routes.split('|');
    $('region').value = region; $('tier').value = tier; $('tag').value = tag; $('depth').value = depth || '';
    load().then(() => $('allTitle').scrollIntoView({ behavior: 'smooth' }));
  }));

  $('rows').innerHTML = reports.map((r) => `<tr class="click" data-id="${esc(r.id)}">
      <td><a class="row-l" href="/s/${esc(r.id)}">${esc(r.title || r.main_map || t('farmSession'))}</a>${routeBadges(r.short, r.lucky)}<br><span class="muted">${esc(mapLabel(r.region, r.timemark, r.depth))}${r.strategy_tag ? ', ' + esc(tagName(r.strategy_tag)) : ''}</span>
        ${(r.loot_pacts || []).length ? `<div class="lp-tiles sm">${r.loot_pacts.map((p) => pactTile(icons, p)).join('')}</div>` : ''}</td>
      <td>${esc(r.hero_id != null ? heroName(r.hero_id, r.hero_display) : '–')}</td><td class="hide-sm muted">${esc(r.author)}${liveBadge(live, r.user_id)}${r.server_region ? `<br><span class="small">${esc(r.server_region)}</span>` : ''}</td>
      <td class="n">${r.runs}</td><td class="n hide-sm">${dur(r.real_ms)}</td>
      <td class="n ${cls(r.profit)}">${fe(r.profit, true)}${r.big_removed > 0 ? `<br><span class="muted small" title="${esc(t('bigRemovedTip'))}">−${fe(r.big_removed)} ${esc(t('bigRemoved'))}</span>` : ''}</td><td class="n"><b>${fe(r.per_hour_real)}</b></td>
      <td class="n hide-sm muted">${r.likes || ''}</td>
      <td class="n muted nowrap" title="${esc(new Date(r.created_at).toLocaleString(LOCALE))}">${esc(new Date(r.created_at).toLocaleDateString(LOCALE))}</td></tr>`).join('')
    || `<tr><td colspan="9" class="empty">${esc(t('empty'))}</td></tr>`;
  document.querySelectorAll('#rows tr.click').forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest('a')) location.href = '/s/' + tr.dataset.id; }));
}

FILTERS.forEach((k) => ($(k).onchange = load));
$('reset').onclick = () => { FILTERS.forEach((k) => { if (k !== 'sort') $(k).value = ''; }); load(); };
loadFilters().then(load).catch((e) => { $('rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(t('error', { msg: e.message }))}</td></tr>`; });

// Affichage des pactes dans la liste des routes : icônes seules (par défaut, prend moins de place), icônes et
// noms, ou masqués. Choix gardé dans ce navigateur.
(function pactView() {
  const sel = $('pactView');
  const table = $('rows').closest('table');
  let v = 'icons';
  try { v = localStorage.getItem('tlicPactView') || v; } catch { /* stockage bloqué */ }
  if (![...sel.options].some((o) => o.value === v)) v = 'icons';
  const apply = () => { table.dataset.pacts = sel.value; };
  sel.value = v;
  apply();
  sel.onchange = () => { apply(); try { localStorage.setItem('tlicPactView', sel.value); } catch { /* ignoré */ } };
})();
