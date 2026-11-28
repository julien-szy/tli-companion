// Conseiller de farm (onglet Stratégies) : calculs faits par tlicompanion.com sur les sessions de farm anonymes.
// - « Pour moi »   : les meilleures stratégies accessibles, ajustées à ta classe et à ta vitesse
// - « Tier list »  : S / A / B / C par profondeur, d'après les vraies parties
// - « Valeur »     : ce que rapporte chaque mécanique et chaque consommable (avec / sans, coût déduit)
// - « Simulateur » : le résultat des sessions qui ont utilisé les consommables choisis
// - « Objectifs »  : un montant de FE à atteindre, la progression et le temps qu'il reste
// - coach de fin de session (fiche de session) : tes chiffres face à la médiane et aux meilleurs
const FarmAdvisor = (() => {
  const DEPTHS = ['8-0', '8-1', '8-2', 'profound', 'deep'];
  let heroes = null;
  let stats = null; // /api/stats : listes des régions, Timemarks… pour les filtres
  const vf = { region: '', tier: '', depth: '', tag: '' }; // filtres Valeur / Simulateur
  let simItems = [];
  let tierDepth = null;

  const get = (p) => tli.siteGet(p);
  const num = (v, d = 0) => (v == null || !Number.isFinite(+v) ? '–' : (+v).toLocaleString(LOCALE, { maximumFractionDigits: d }));
  const signed = (v, d = 0) => (v == null ? '–' : `${v > 0 ? '+' : ''}${num(v, d)}`);
  const pct = (v) => (v == null ? '–' : `${Math.round(v * 100)} %`);
  const tagName = (k) => (k ? t('tag.' + k) : '');
  const place = (s) => (s.depth === 'deep' ? s.region || t('st.depth_deep')
    : `${s.region || '?'}${s.timemark ? ` · ${s.depth && s.depth !== 'profound' ? 'T' + s.depth : `T${s.timemark}${s.depth === 'profound' ? ' ' + t('st.depth_profound') : ''}`}` : ''}`);
  const loading = (root) => { root.innerHTML = `<p class="muted">${esc(t('fa.loading'))}</p>`; };
  const failed = (root) => { root.innerHTML = `<div class="card"><p class="muted">${esc(t('fa.offline'))}</p></div>`; };
  async function needHeroes() { if (!heroes) heroes = await tli.getHeroes().catch(() => []); return heroes; }
  async function needStats() { if (!stats) stats = await get('/api/stats').catch(() => null); return stats; }
  const heroLabel = (id) => { const h = (heroes || []).find((x) => x.gameId === +id); return h ? `${h.hero} — ${h.trait}` : t('st.unknownClass', { id }); };

  // Ton profil de farm : tes 10 dernières sessions de la ligue affichée → durée de carte et FE/h médians.
  async function profile() {
    const lg = await tli.leagueInfo().catch(() => null);
    const list = (await tli.listReports()).filter((r) => (lg ? r.league === lg.current : !r.hardcore) && r.totals && r.totals.runs >= 3).slice(0, 10);
    const med = (a) => { const s = a.filter((v) => Number.isFinite(v)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    return {
      sessions: list.length,
      mapMin: med(list.map((r) => r.totals.avgMapMs / 60000)),
      perHour: med(list.map((r) => r.totals.perHourReal)),
    };
  }

  // ---------- Pour moi ----------
  async function showForMe() {
    const root = $('stratForMeView');
    loading(root);
    await needHeroes();
    const me = await profile();
    const s = last && last.settings;
    const heroId = last && last.hero ? last.hero.id : '';
    const depth = (s && s.farmDepth) || '8-1';
    const known = heroes.filter((h) => h.gameId);
    const head = `<div class="card fa-head"><h2>${esc(t('fa.forMeTitle'))}</h2><p class="muted">${esc(t('fa.forMeHelp'))}</p>
      <div class="tools">
        <label>${esc(t('fa.myClass'))} <select id="faHero"><option value="">${esc(t('fa.anyClass'))}</option>${known.map((h) => `<option value="${h.gameId}" ${String(h.gameId) === String(heroId) ? 'selected' : ''}>${esc(h.hero + ' — ' + h.trait)}</option>`).join('')}</select></label>
        <label>${esc(t('fa.myDepth'))} <select id="faDepth">${DEPTHS.map((d) => `<option value="${d}" ${d === depth ? 'selected' : ''}>${esc(t('st.depth_' + d))}</option>`).join('')}</select></label>
      </div>
      <p class="muted fa-me">${me.sessions ? esc(t('fa.myProfile', { n: me.sessions, min: num(me.mapMin, 1), fe: num(me.perHour) })) : esc(t('fa.noProfile'))}</p></div>
      <div id="faPicks"></div>`;
    root.innerHTML = head;
    const run = async () => {
      const box = $('faPicks');
      loading(box);
      const p = new URLSearchParams({ depth: $('faDepth').value });
      if ($('faHero').value) p.set('hero', $('faHero').value);
      if (me.mapMin) p.set('mapMin', me.mapMin.toFixed(2));
      if (me.perHour) p.set('current', Math.round(me.perHour));
      let r;
      try { r = await get('/api/advice/forme?' + p.toString()); } catch { return failed(box); }
      if (!r.picks.length) { box.innerHTML = `<div class="card"><p class="muted">${esc(t('fa.noPicks'))}</p></div>`; return; }
      box.innerHTML = r.picks.map((x, i) => `<div class="card fa-pick">
        <div class="fa-rank">${i + 1}</div>
        <div class="fa-main"><b>${esc(place(x))}</b>${x.tag ? ` <span class="tag">${esc(tagName(x.tag))}</span>` : ''}
          <div class="muted">${esc(t('fa.basis', { players: x.players, sessions: x.sessions }))}${x.sameClass ? ' · ' + esc(t('fa.sameClass', { n: x.sameClass.players })) : ''}${x.speedFactor && x.speedFactor !== 1 ? ' · ' + esc(t('fa.speed', { pct: Math.round((x.speedFactor - 1) * 100) })) : ''}</div>
          <div class="muted">${esc(t('fa.mapLine', { min: num(x.mapMin, 1), cost: num(x.costPerMap, 1), perMap: num(x.perMap, 1) }))}</div></div>
        <div class="fa-num"><b>${num(x.expected)}</b><small>${esc(t('fa.expected'))}</small>${x.gain != null ? `<span class="${x.gain >= 0 ? 'pos' : 'neg'}">${signed(x.gain)} ${esc(t('fa.vsYou'))}</span>` : ''}</div>
      </div>`).join('') + `<p class="muted fa-note">${esc(t('fa.forMeNote', { n: r.considered }))}</p>`;
    };
    $('faHero').onchange = run;
    $('faDepth').onchange = () => { tli.action('farmDepth', $('faDepth').value); run(); };
    run();
  }

  // ---------- Tier list ----------
  async function showTiers() {
    const root = $('stratTiersView');
    loading(root);
    let r;
    try { r = await get('/api/advice/tiers'); } catch { return failed(root); }
    if (!r.depths.length) { root.innerHTML = `<div class="card"><p class="muted">${esc(t('fa.noData'))}</p></div>`; return; }
    if (!tierDepth || !r.depths.includes(tierDepth)) tierDepth = r.depths.includes('profound') ? 'profound' : r.depths[0];
    const list = r.tiers[tierDepth] || [];
    const rows = (tier) => list.filter((s) => s.tier === tier).map((s) => `<div class="fa-trow"><b>${esc(place(s))}</b>${s.tag ? ` <span class="tag">${esc(tagName(s.tag))}</span>` : ''}
      <span class="fa-tnum">${num(s.median)} <small>FE/h</small></span><span class="muted">${esc(t('fa.range', { lo: num(s.p25), hi: num(s.p75) }))}</span><span class="muted">${esc(t('fa.players', { n: s.players }))}</span></div>`).join('');
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('fa.tiersTitle'))}</h2><p class="muted">${esc(t('fa.tiersHelp'))}</p>
      <div class="fchips">${r.depths.map((d) => `<button class="fchip ${d === tierDepth ? 'on' : ''}" data-d="${d}">${esc(t('st.depth_' + d))}</button>`).join('')}</div></div>
      ${['S', 'A', 'B', 'C'].map((tier) => { const h = rows(tier); return h ? `<div class="card fa-tier"><div class="fa-tbadge t${tier}">${tier}</div><div class="fa-tlist">${h}</div></div>` : ''; }).join('')}`;
    root.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { tierDepth = b.dataset.d; showTiers(); }));
  }

  // ---------- Filtres communs (Valeur, Simulateur) ----------
  function filtersHtml() {
    const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
    const sel = (k, first, list) => `<select data-vf="${k}">${opt('', first, vf[k])}${list}</select>`;
    return `<div class="tools">
      ${sel('region', t('st.allMaps'), (stats.regions || []).map((r) => opt(r.region, `${r.region} (${r.n})`, vf.region)).join(''))}
      ${sel('tier', t('st.allTiers'), (stats.tiers || []).map((r) => opt(r.timemark, `T${r.timemark}`, vf.tier)).join(''))}
      ${sel('depth', t('st.allDepths'), DEPTHS.map((d) => opt(d, t('st.depth_' + d), vf.depth)).join(''))}
      ${sel('tag', t('st.allTypes'), STRATEGY_TAGS.map((k) => opt(k, tagName(k), vf.tag)).join(''))}
    </div>`;
  }
  const vfQuery = () => { const p = new URLSearchParams(); for (const k of Object.keys(vf)) if (vf[k]) p.set(k, vf[k]); return p; };
  const bindVf = (root, again) => root.querySelectorAll('[data-vf]').forEach((s) => (s.onchange = () => { vf[s.dataset.vf] = s.value; simItems = []; again(); }));

  // ---------- Valeur des mécaniques et consommables ----------
  async function showValue() {
    const root = $('stratValueView');
    loading(root);
    if (!(await needStats())) return failed(root);
    let r;
    try { r = await get('/api/advice/value?' + vfQuery().toString()); } catch { return failed(root); }
    const head = `<div class="card fa-head"><h2>${esc(t('fa.valueTitle'))}</h2><p class="muted">${esc(t('fa.valueHelp'))}</p>${filtersHtml()}</div>`;
    if (!r.enough) { root.innerHTML = head + `<div class="card"><p class="muted">${esc(t('fa.notEnough', { n: r.players || 0, min: r.minPlayers }))}</p></div>`; bindVf(root, showValue); return; }
    const mech = r.mechanics.map((m) => `<tr><td>${esc(m.desc)}</td><td class="r">${num(m.withPerMap, 1)}</td><td class="r muted">${num(m.withoutPerMap, 1)}</td><td class="r ${m.uplift >= 0 ? 'pos' : 'neg'}"><b>${signed(m.uplift, 1)}</b></td><td class="r muted">${m.players}</td></tr>`).join('');
    const cons = r.consumables.map((c) => `<tr><td>${icon(c.img)}${esc(c.name || '#' + c.id)}</td><td class="r muted">${num(c.usedPerMap, 2)}</td><td class="r neg">${num(c.costPerMap, 1)}</td><td class="r ${c.uplift >= 0 ? 'pos' : 'neg'}">${signed(c.uplift, 1)}</td><td class="r ${c.net >= 0 ? 'pos' : 'neg'}"><b>${signed(c.net, 1)}</b></td><td class="r muted">${c.players}</td></tr>`).join('');
    root.innerHTML = head + `<div class="card"><p class="muted">${esc(t('fa.valueBase', { fe: num(r.base.median), perMap: num(r.base.perMap, 1), players: r.base.players, sessions: r.base.sessions }))}</p></div>
      <div class="card"><h2>${esc(t('fa.consTitle'))}</h2>${cons ? `<table><thead><tr><th>${esc(t('col.item'))}</th><th class="r">${esc(t('fa.usedPerMap'))}</th><th class="r">${esc(t('fa.costPerMap'))}</th><th class="r">${esc(t('fa.upliftPerMap'))}</th><th class="r">${esc(t('fa.net'))}</th><th class="r">${esc(t('fa.playersCol'))}</th></tr></thead><tbody>${cons}</tbody></table>` : `<p class="muted">${esc(t('fa.noCompare'))}</p>`}</div>
      <div class="card"><h2>${esc(t('fa.mechTitle'))}</h2>${mech ? `<table><thead><tr><th>${esc(t('col.effect'))}</th><th class="r">${esc(t('fa.withPerMap'))}</th><th class="r">${esc(t('fa.withoutPerMap'))}</th><th class="r">${esc(t('fa.upliftPerMap'))}</th><th class="r">${esc(t('fa.playersCol'))}</th></tr></thead><tbody>${mech}</tbody></table>` : `<p class="muted">${esc(t('fa.noCompare'))}</p>`}</div>
      <p class="muted fa-note">${esc(t('fa.correlation'))}</p>`;
    bindVf(root, showValue);
  }

  // ---------- Simulateur de route ----------
  async function showSim() {
    const root = $('stratSimView');
    loading(root);
    if (!(await needStats())) return failed(root);
    const p = vfQuery();
    if (simItems.length) p.set('items', simItems.join(','));
    let r;
    try { r = await get('/api/advice/simulate?' + p.toString()); } catch { return failed(root); }
    const res = (s, label) => (s ? `<div class="fa-sim"><small class="muted">${esc(label)}</small><b>${num(s.median)} <small>FE/h</small></b>
      <span class="muted">${esc(t('fa.range', { lo: num(s.p25), hi: num(s.p75) }))}</span>
      <span>${esc(t('fa.simLine', { perMap: num(s.perMap, 1), cost: num(s.costPerMap, 1), min: num(s.mapMin, 1) }))}</span>
      <span class="muted">${esc(t('fa.basis', { players: s.players, sessions: s.sessions }))}</span></div>` : `<div class="fa-sim"><small class="muted">${esc(label)}</small><span class="muted">${esc(t('fa.simNotEnough'))}</span></div>`);
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('fa.simTitle'))}</h2><p class="muted">${esc(t('fa.simHelp'))}</p>${filtersHtml()}
      <div class="fchips fa-items">${r.available.map((a) => `<button class="fchip ${simItems.includes(a.id) ? 'on' : ''}" data-it="${a.id}">${icon(a.img)}${esc(a.name || '#' + a.id)} <small class="muted">${a.sessions}</small></button>`).join('') || `<span class="muted">${esc(t('fa.noItems'))}</span>`}</div></div>
      <div class="card fa-sims">${res(r.sim, simItems.length ? t('fa.simWith', { n: r.matched }) : t('fa.simAll'))}${simItems.length ? res(r.all, t('fa.simAll')) : ''}</div>
      <p class="muted fa-note">${esc(t('fa.correlation'))}</p>`;
    bindVf(root, showSim);
    root.querySelectorAll('[data-it]').forEach((b) => (b.onclick = () => {
      const id = +b.dataset.it;
      simItems = simItems.includes(id) ? simItems.filter((x) => x !== id) : [...simItems, id].slice(0, 8);
      showSim();
    }));
  }

  // ---------- Objectifs de FE ----------
  // Progression = profit des sessions de farm enregistrées depuis la création de l'objectif + session en cours.
  async function showGoals() {
    const root = $('stratGoalsView');
    const goals = (last && last.settings.goals) || [];
    const reports = await tli.listReports();
    const live = last && last.recording ? (last.session.profit || 0) : 0;
    const recent = reports.filter((r) => r.totals && r.totals.runs >= 3).slice(0, 5).map((r) => r.totals.perHourReal).sort((a, b) => a - b);
    const rate = recent.length ? recent[recent.length >> 1] : null;
    const card = (g) => {
      const done = reports.filter((r) => r.startedAt >= g.createdAt).reduce((a, r) => a + (r.totals.profit || 0), 0) + live;
      const p = Math.max(0, Math.min(1, done / g.target));
      const left = Math.max(0, g.target - done);
      return `<div class="card fa-goal"><div class="fa-ghead"><b>${esc(g.title || t('fa.goalDefault'))}</b><button class="btn" data-del="${esc(g.id)}">${esc(t('btn.delete'))}</button></div>
        <div class="fa-bar"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
        <div class="muted">${esc(t('fa.goalLine', { done: num(done), target: num(g.target), pct: Math.round(p * 100) }))}</div>
        <div>${p >= 1 ? `<span class="pos"><b>${esc(t('fa.goalDone'))}</b></span>` : rate > 0 ? esc(t('fa.goalEta', { left: num(left), h: num(left / rate, 1), rate: num(rate) })) : esc(t('fa.goalNoRate'))}</div></div>`;
    };
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('fa.goalsTitle'))}</h2><p class="muted">${esc(t('fa.goalsHelp'))}</p>
      <div class="tools"><input id="gTitle" maxlength="80" placeholder="${esc(t('fa.goalTitlePh'))}"><input id="gAmount" type="number" min="1" placeholder="${esc(t('fa.goalAmountPh'))}">
      <input id="gItem" placeholder="${esc(t('fa.goalItemPh'))}" autocomplete="off"><button class="btn primary" id="gAdd">${esc(t('fa.goalAdd'))}</button></div>
      <div id="gItems" class="al-res"></div></div>
      ${goals.map(card).join('') || `<div class="card"><p class="muted">${esc(t('fa.goalsEmpty'))}</p></div>`}`;
    let pickedItem = null;
    let timer = null;
    $('gItem').oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const qv = $('gItem').value.trim();
        const res = qv.length < 2 ? [] : await tli.searchItems(qv);
        $('gItems').innerHTML = res.slice(0, 8).map((it) => `<button class="al-it" data-id="${it.id}" data-price="${it.price || ''}" data-name="${esc(it.name)}">${icon(it.img)}<span>${esc(it.name)}</span>${it.price ? `<em class="muted">${num(it.price)} FE</em>` : ''}</button>`).join('');
        $('gItems').querySelectorAll('.al-it').forEach((b) => (b.onclick = () => {
          pickedItem = +b.dataset.id;
          if (b.dataset.price) $('gAmount').value = Math.ceil(+b.dataset.price);
          if (!$('gTitle').value) $('gTitle').value = b.dataset.name;
          $('gItems').innerHTML = '';
        }));
      }, 200);
    };
    $('gAdd').onclick = () => {
      const target = +$('gAmount').value;
      if (!(target > 0)) { $('gAmount').focus(); return; }
      tli.action('goals', [...goals, { title: $('gTitle').value.trim(), target, itemId: pickedItem, createdAt: Date.now() }]).then(() => setTimeout(showGoals, 300));
    };
    root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => tli.action('goals', goals.filter((g) => g.id !== b.dataset.del)).then(() => setTimeout(showGoals, 300))));
  }

  // ---------- Coach de fin de session (fiche de session) ----------
  async function coach(id, box) {
    let c;
    try { c = await tli.coachStats(id); } catch { c = null; }
    if (!c || !c.coach || !c.coach.enough) { box.remove(); return; }
    const { all, top, topItems } = c.coach;
    const me = c.mine;
    const tips = [];
    if (me.efficiency != null && all.efficiency != null && me.efficiency < all.efficiency - 0.08) tips.push(t('fa.tipHub', { me: pct(me.efficiency), med: pct(all.efficiency) }));
    if (me.mapMin && top && top.mapMin && me.mapMin > top.mapMin * 1.15) tips.push(t('fa.tipSpeed', { me: num(me.mapMin, 1), top: num(top.mapMin, 1) }));
    if (me.perMap != null && all.perMap != null && me.perMap < all.perMap * 0.85) tips.push(t('fa.tipPerMap', { me: num(me.perMap, 1), med: num(all.perMap, 1) }));
    if (me.costPerMap > (all.costPerMap || 0) * 1.3 && me.costPerMap - (all.costPerMap || 0) > 2 && !(me.perMap > all.perMap)) tips.push(t('fa.tipCost', { me: num(me.costPerMap, 1), med: num(all.costPerMap, 1) }));
    if (me.afkShare > 0.15) tips.push(t('fa.tipAfk', { pct: pct(me.afkShare) }));
    for (const it of topItems || []) if (it.share >= 0.5 && !me.items.includes(it.id)) tips.push(t('fa.tipItem', { pct: Math.round(it.share * 100), name: it.name || '#' + it.id }));
    const good = me.perHour >= all.median;
    const row = (k, a, b, c2) => `<tr><td>${esc(t(k))}</td><td class="r"><b>${a}</b></td><td class="r muted">${b}</td><td class="r muted">${c2}</td></tr>`;
    box.innerHTML = `<h2>${esc(t('fa.coachTitle'))}</h2>
      <p class="muted">${esc(t('fa.coachHelp', { players: all.players, sessions: all.sessions }))}</p>
      <table><thead><tr><th></th><th class="r">${esc(t('fa.you'))}</th><th class="r">${esc(t('fa.median'))}</th><th class="r">${esc(t('fa.top25'))}</th></tr></thead><tbody>
        ${row('fa.cPerHour', num(me.perHour), num(all.median), top ? num(top.median) : '–')}
        ${row('fa.cPerMap', num(me.perMap, 1), num(all.perMap, 1), top ? num(top.perMap, 1) : '–')}
        ${row('fa.cMapMin', num(me.mapMin, 1), num(all.mapMin, 1), top ? num(top.mapMin, 1) : '–')}
        ${row('fa.cEff', pct(me.efficiency), pct(all.efficiency), top ? pct(top.efficiency) : '–')}
        ${row('fa.cCost', num(me.costPerMap, 1), num(all.costPerMap, 1), top ? num(top.costPerMap, 1) : '–')}
      </tbody></table>
      <ul class="fa-tips">${tips.length ? tips.map((x) => `<li>${esc(x)}</li>`).join('') : `<li class="pos">${esc(t(good ? 'fa.tipGood' : 'fa.tipNone'))}</li>`}</ul>`;
  }

  // ---------- Ligue saisonnière (routes publiées) ----------
  async function showLeague() {
    const root = $('stratLeagueView');
    loading(root);
    let lg, ch;
    try { [lg, ch] = await Promise.all([get('/api/league'), get('/api/league/challenge')]); } catch { return failed(root); }
    const c = ch.challenge;
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('lg.title'))}</h2><p class="muted">${esc(t('lg.help'))}</p></div>
      <div class="card"><h2>🏆 ${esc(t('lg.challenge'))}</h2>${c ? `<p>${esc(t('lg.challengeOn', { map: place({ region: c.region, timemark: c.timemark, depth: c.depth }) }))}</p>
        <ol class="fa-tips">${(ch.podium || []).map((x) => `<li><b>${esc(x.name)}</b> · ${esc(x.hero || '')} · <b>${num(x.perHour)} FE/h</b></li>`).join('')}</ol>` : `<p class="muted">${esc(t('lg.noChallenge'))}</p>`}</div>
      <div class="card">${lg.top.length ? `<table><thead><tr><th>#</th><th>${esc(t('lg.player'))}</th><th>${esc(t('col.class'))}</th><th>${esc(t('col.map'))}</th><th class="r">FE/h</th><th class="r">${esc(t('lg.maps'))}</th></tr></thead><tbody>
        ${lg.top.map((x) => `<tr><td>${x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : x.rank}</td><td><b>${esc(x.name)}</b></td><td class="muted">${esc(x.hero || '–')}</td><td>${esc(place(x))}</td><td class="r"><b>${num(x.perHour)}</b></td><td class="r">${x.runs}</td></tr>`).join('')}
      </tbody></table>` : `<p class="muted">${esc(t('lg.none'))}</p>`}</div>
      <p class="muted fa-note">${esc(t('lg.join'))}</p>`;
  }

  // ---------- Récap de saison ----------
  async function showRecap() {
    const root = $('recapView');
    const r = await tli.seasonRecap();
    if (!r) { root.innerHTML = `<div class="card"><p class="muted">${esc(t('rc.empty'))}</p></div>`; return; }
    const d = (ts) => new Date(ts).toLocaleDateString(LOCALE);
    const k = (label, v, sub = '') => `<div class="kpi"><div class="k">${esc(label)}</div><div class="v">${v}</div>${sub ? `<div class="s muted">${esc(sub)}</div>` : ''}</div>`;
    const text = t('rc.share', { maps: num(r.maps), h: num(r.mapHours), fe: num(r.profit), best: r.bestMap ? num(r.bestMap.profit) : '–', fav: r.favorite ? r.favorite.name : '–' });
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('rc.title'))}</h2><p class="muted">${esc(t('rc.since', { d: d(r.since) }))}</p></div>
      <div class="bag-kpis">${k(t('rc.maps'), num(r.maps))}${k(t('rc.hours'), num(r.mapHours, 1))}${k(t('rc.profit'), num(r.profit) + ' FE')}${k(t('rc.days'), num(r.days))}${k(t('rc.sessions'), num(r.sessions))}${k(t('rc.deaths'), num(r.deaths))}</div>
      <div class="cards">
        ${r.bestMap ? `<div class="card"><h2>${esc(t('rc.bestMap'))}</h2><p><b>${esc(r.bestMap.name)}</b> · <span class="pos">${num(r.bestMap.profit)} FE</span> · <span class="muted">${d(r.bestMap.at)}</span></p></div>` : ''}
        ${r.bestDrop ? `<div class="card"><h2>${esc(t('rc.bestDrop'))}</h2><p>${icon(r.bestDrop.img)}<b>${esc(r.bestDrop.name)}</b> · <span class="pos">${num(r.bestDrop.value)} FE</span> · <span class="muted">${esc(r.bestDrop.map)}</span></p></div>` : ''}
        ${r.favorite ? `<div class="card"><h2>${esc(t('rc.favorite'))}</h2><p><b>${esc(r.favorite.name)}</b> · ${esc(t('rc.nMaps', { n: num(r.favorite.maps) }))}</p></div>` : ''}
        ${r.bestSession ? `<div class="card"><h2>${esc(t('rc.bestSession'))}</h2><p><b>${esc(r.bestSession.title || '')}</b> · <span class="pos">${num(r.bestSession.perHour)} FE/h</span> · <span class="muted">${d(r.bestSession.at)}</span></p></div>` : ''}
      </div>
      <div class="card"><h2>${esc(t('rc.shareTitle'))}</h2><p class="muted">${esc(text)}</p><button class="btn primary" id="rcCopy">${esc(t('lpg.copy'))}</button></div>`;
    $('rcCopy').onclick = () => { navigator.clipboard.writeText(text + ' — tlicompanion.com'); $('rcCopy').textContent = '✓'; };
  }

  function show(name) {
    if (name === 'stratLeague') return showLeague();
    if (name === 'recap') return showRecap();
    if (name === 'stratForMe') return showForMe();
    if (name === 'stratTiers') return showTiers();
    if (name === 'stratValue') return showValue();
    if (name === 'stratSim') return showSim();
    if (name === 'stratGoals') return showGoals();
  }
  return { show, coach };
})();
