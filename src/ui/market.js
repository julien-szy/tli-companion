// Marché (onglet Prix) : la Bourse de la saison, le prédicteur de drop et les alertes de prix.
// - Bourse : plus fortes hausses et baisses sur 3 jours, objets qui pèsent le plus sur le farm, « actualités du marché »
// - Drops : pour une stratégie, chaque objet « 1 tous les N cartes », d'après les vraies cartes partagées
// - Alertes : préviens-moi quand un objet passe sous / au-dessus d'un prix ; bonnes affaires à l'hôtel des ventes
// trends() sert aussi à « Analyser mon sac » (vends vite ce qui baisse).
const Market = (() => {
  let movers = null, moversAt = 0;
  const vf = { region: '', tier: '', depth: '', tag: '' };
  let dropQ = '';
  let stats = null;
  const DEPTHS = ['8-0', '8-1', '8-2', 'profound', 'deep'];
  const pctTxt = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)} %`;
  const num = (v, d = 0) => (v == null || !Number.isFinite(+v) ? '–' : (+v).toLocaleString(LOCALE, { maximumFractionDigits: d }));

  async function loadMovers() {
    if (movers && Date.now() - moversAt < 10 * 60000) return movers;
    movers = await tli.siteGet('/api/prices/movers');
    moversAt = Date.now();
    return movers;
  }
  // Tendance sur 3 jours de chaque objet (id -> variation), pour l'analyse du sac.
  async function trends() {
    try { const m = await loadMovers(); return new Map(m.items.map((i) => [i.id, i.ch3])); } catch { return new Map(); }
  }
  // Petite courbe des 8 derniers jours (médiane par jour).
  function spark(trend) {
    const v = (trend || []).filter((x) => x != null);
    if (v.length < 2) return '';
    const mx = Math.max(...v), mn = Math.min(...v), W = 80, H = 22;
    const pts = trend.map((x, i) => (x == null ? null : `${(i / (trend.length - 1)) * W},${H - ((x - mn) / ((mx - mn) || 1)) * (H - 2) - 1}`)).filter(Boolean).join(' ');
    const up = v[v.length - 1] >= v[0];
    return `<svg class="mk-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><polyline points="${pts}" class="${up ? 'up' : 'down'}"/></svg>`;
  }
  const row = (i) => `<tr data-item="${i.id}"><td>${icon(i.img)}${esc(i.name)}</td><td class="r">${num(i.price, i.price < 10 ? 2 : 0)}</td>
    <td class="r ${i.ch3 >= 0 ? 'pos' : 'neg'}"><b>${pctTxt(i.ch3)}</b></td><td>${spark(i.trend)}</td></tr>`;

  // ---------- Bourse de la saison ----------
  async function showBourse() {
    const root = $('mkBourseView');
    root.innerHTML = `<p class="muted">${esc(t('fa.loading'))}</p>`;
    let m;
    try { m = await loadMovers(); } catch { root.innerHTML = `<div class="card"><p class="muted">${esc(t('fa.offline'))}</p></div>`; return; }
    // Pas encore de mouvements mesurés (début de saison, peu de vérifications) : un seul message plutôt que des cartes vides.
    if (!m.items.length) { root.innerHTML = `<div class="card fa-head"><h2>${esc(t('mk.bourseTitle'))}</h2><p class="muted">${esc(t('mk.empty'))}</p></div>`; return; }
    const liquid = m.items.filter((i) => i.price >= 0.5 && i.players >= 3);
    const up = liquid.filter((i) => i.ch3 > 0).sort((a, b) => b.ch3 - a.ch3).slice(0, 12);
    const down = liquid.filter((i) => i.ch3 < 0).sort((a, b) => a.ch3 - b.ch3).slice(0, 12);
    const impact = m.items.filter((i) => i.perMap > 0).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)).slice(0, 6);
    // Actualités : les mouvements qui pèsent le plus sur le farm, en phrases.
    const news = impact.map((i) => t(i.impact >= 0 ? 'mk.newsUp' : 'mk.newsDown', { name: i.name, pct: pctTxt(i.ch3), fe: num(Math.abs(i.impact) * 100, 1) }));
    const table = (title, list) => `<div class="card"><h2>${esc(title)}</h2>${list.length ? `<table><thead><tr><th>${esc(t('col.item'))}</th><th class="r">${esc(t('col.unit'))}</th><th class="r">${esc(t('mk.ch3'))}</th><th>${esc(t('mk.days8'))}</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>` : `<p class="muted">–</p>`}</div>`;
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('mk.bourseTitle'))}</h2><p class="muted">${esc(t('mk.bourseHelp', { players: m.players }))}</p></div>
      ${news.length ? `<div class="card"><h2>${esc(t('mk.newsTitle'))}</h2><ul class="fa-tips">${news.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      <div class="mm-cols">${table(t('mk.up'), up)}${table(t('mk.down'), down)}</div>`;
  }

  // ---------- Prédicteur de drop ----------
  async function showDrops() {
    const root = $('mkDropsView');
    root.innerHTML = `<p class="muted">${esc(t('fa.loading'))}</p>`;
    if (!stats) stats = await tli.siteGet('/api/stats').catch(() => null);
    if (!stats) { root.innerHTML = `<div class="card"><p class="muted">${esc(t('fa.offline'))}</p></div>`; return; }
    const p = new URLSearchParams();
    for (const k of Object.keys(vf)) if (vf[k]) p.set(k, vf[k]);
    if (dropQ) p.set('q', dropQ);
    let r;
    try { r = await tli.siteGet('/api/advice/drops?' + p.toString()); } catch { r = null; }
    const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
    const sel = (k, first, list) => `<select data-vf="${k}">${opt('', first, vf[k])}${list}</select>`;
    const every = (x) => (x.mapsPerDrop == null ? '–' : x.perMap >= 1 ? t('mk.perMapN', { n: num(x.perMap, 1) }) : t('mk.everyN', { n: num(x.mapsPerDrop) }));
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('mk.dropsTitle'))}</h2><p class="muted">${esc(t('mk.dropsHelp'))}</p>
      <div class="tools">
        ${sel('region', t('st.allMaps'), (stats.regions || []).map((x) => opt(x.region, `${x.region} (${x.n})`, vf.region)).join(''))}
        ${sel('tier', t('st.allTiers'), (stats.tiers || []).map((x) => opt(x.timemark, `T${x.timemark}`, vf.tier)).join(''))}
        ${sel('depth', t('st.allDepths'), DEPTHS.map((d) => opt(d, t('st.depth_' + d), vf.depth)).join(''))}
        ${sel('tag', t('st.allTypes'), STRATEGY_TAGS.map((k) => opt(k, t('tag.' + k), vf.tag)).join(''))}
        <input id="mkDropQ" placeholder="${esc(t('mk.dropSearch'))}" value="${esc(dropQ)}">
      </div></div>
      ${!r ? `<div class="card"><p class="muted">${esc(t('fa.offline'))}</p></div>` : !r.enough ? `<div class="card"><p class="muted">${esc(t('fa.notEnough', { n: r.players || 0, min: r.minPlayers }))}</p></div>`
        : `<div class="card"><p class="muted">${esc(t('mk.dropsBase', { runs: num(r.runs), players: r.players }))}</p>
          <table><thead><tr><th>${esc(t('col.item'))}</th><th class="r">${esc(t('mk.chance'))}</th><th class="r">${esc(t('col.unit'))}</th><th class="r">${esc(t('mk.valuePerMap'))}</th><th class="r">${esc(t('mk.finders'))}</th></tr></thead><tbody>
          ${r.items.map((x) => `<tr data-item="${x.id}"><td>${icon(x.img)}${esc(x.name || '#' + x.id)}</td><td class="r"><b>${esc(every(x))}</b></td><td class="r muted">${num(x.unit, x.unit < 10 ? 2 : 0)}</td><td class="r">${num(x.valuePerMap, 2)}</td><td class="r muted">${x.finders}</td></tr>`).join('') || `<tr><td colspan="5" class="muted">–</td></tr>`}
          </tbody></table></div><p class="muted fa-note">${esc(t('mk.dropsNote'))}</p>`}`;
    root.querySelectorAll('[data-vf]').forEach((s) => (s.onchange = () => { vf[s.dataset.vf] = s.value; showDrops(); }));
    let timer = null;
    const q = $('mkDropQ');
    if (q) q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { dropQ = q.value.trim(); showDrops().then(() => { const e = $('mkDropQ'); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }); }, 400); };
  }

  // ---------- Alertes de prix ----------
  async function showAlerts() {
    const root = $('mkAlertsView');
    const list = await tli.priceAlertsView();
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('pa.title'))}</h2><p class="muted">${esc(t('pa.help'))}</p>
      <div class="tools"><input id="paItem" placeholder="${esc(t('pa.search'))}" autocomplete="off">
        <input id="paBelow" type="number" min="0" step="any" placeholder="${esc(t('pa.belowPh'))}"><input id="paAbove" type="number" min="0" step="any" placeholder="${esc(t('pa.abovePh'))}">
        <button class="btn primary" id="paAdd">${esc(t('pa.add'))}</button></div>
      <div id="paRes" class="al-res"></div>
      <label class="muted"><input type="checkbox" id="paDeals" ${last && last.settings.dealAlerts !== false ? 'checked' : ''}> ${esc(t('pa.deals'))}</label></div>
      <div class="card">${list.length ? `<table><thead><tr><th>${esc(t('col.item'))}</th><th class="r">${esc(t('pa.now'))}</th><th class="r">${esc(t('pa.below'))}</th><th class="r">${esc(t('pa.above'))}</th><th></th></tr></thead><tbody>
        ${list.map((a) => `<tr><td>${icon(a.img)}${esc(a.name)}</td><td class="r">${num(a.price, a.price < 10 ? 2 : 0)}</td><td class="r">${a.below ? num(a.below, 2) : '–'}</td><td class="r">${a.above ? num(a.above, 2) : '–'}</td><td class="r"><button class="btn sm" data-del="${a.id}">${esc(t('btn.delete'))}</button></td></tr>`).join('')}
        </tbody></table>` : `<p class="muted">${esc(t('pa.empty'))}</p>`}</div>`;
    let picked = null, timer = null;
    $('paItem').oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const qv = $('paItem').value.trim();
        const res = qv.length < 2 ? [] : await tli.searchItems(qv);
        $('paRes').innerHTML = res.slice(0, 8).map((it) => `<button class="al-it" data-id="${it.id}" data-name="${esc(it.name)}">${icon(it.img)}<span>${esc(it.name)}</span>${it.price ? `<em class="muted">${num(it.price, 2)} FE</em>` : ''}</button>`).join('');
        $('paRes').querySelectorAll('.al-it').forEach((b) => (b.onclick = () => { picked = +b.dataset.id; $('paItem').value = b.dataset.name; $('paRes').innerHTML = ''; $('paBelow').focus(); }));
      }, 200);
    };
    $('paAdd').onclick = async () => {
      if (!picked) { $('paItem').focus(); return; }
      await tli.action('priceAlert', { id: picked, below: +$('paBelow').value || null, above: +$('paAbove').value || null });
      showAlerts();
    };
    $('paDeals').onchange = (e) => tli.action('dealAlerts', e.target.checked);
    root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { await tli.action('priceAlert', { id: +b.dataset.del }); showAlerts(); }));
  }

  function show(name) {
    if (name === 'mkBourse') return showBourse();
    if (name === 'mkDrops') return showDrops();
    if (name === 'mkAlerts') return showAlerts();
  }
  return { show, trends };
})();
