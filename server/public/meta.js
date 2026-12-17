document.title = `TLI Companion — ${t('navMeta')}`;
let snap = null;
let heroMap = {};
let list = [];
const pct = (p) => `${Math.round(p * 100)}%`;
const bigNum = (n) => (n >= 1e6 ? nf1.format(n / 1e6) + ' M' : n >= 1e3 ? nf1.format(n / 1e3) + ' k' : nf0.format(n));
const heroFor = (id) => list.find((h) => h.gameId === +id) || (heroMap[id] ? list.find((h) => h.key === heroMap[id].key) : null);
const className = (id) => { const h = heroFor(id); return h ? heroLabel(h) : t('unknownClass', { id }); };

// Builds publics de chaque héros (/b?tree=<arbre>) : nombre par arbre, lu une fois dans les facettes de la liste /b.
// L'arbre s'écrit comme dans les builds (« Vendettas_Sting ») ; heroes.json a une clé en minuscules (« vendettas_sting »).
let PUB_TREES = {};
const treeKey = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '_');
const pubTreesReady = fetch('/api/v/builds?limit=1').then((r) => (r.ok ? r.json() : null)).then((d) => {
  for (const [tree, n] of Object.entries((d && d.facets && d.facets.tree) || {})) PUB_TREES[treeKey(tree)] = { tree, n };
}).catch(() => {});
function pubBuildsLink(h, big) {
  if (!h) return '';
  const p = PUB_TREES[treeKey(h.key)] || PUB_TREES[treeKey(h.trait)];
  const tree = p ? p.tree : String(h.trait).replace(/['’]/g, '').replace(/\s+/g, '_');
  const label = p && p.n ? t('srchBuildsN', { n: p.n }) : t('srchSeeBuilds');
  return `<a class="${big ? 'btn sm' : 'meta-pb'}${p && p.n ? '' : ' none'}" href="/b?tree=${encodeURIComponent(tree)}">${esc(label)}${big ? ' →' : ''}</a>`;
}

// Noms des talents / arbres / pactes (ids du jeu) et icônes hébergées.
let GN = {}, ICONS = {};
async function init() {
  [GN, ICONS] = await Promise.all([api('/game_names.json'), api('/extra_icons.json').then((x) => x.icons)]);
  list = await heroes();
  heroMap = (await api('/api/heromap')).map;
  const { snapshots } = await api('/api/meta/index');
  if (!snapshots.length) { $('content').innerHTML = `<div class="empty">${esc(t('metaEmpty'))}</div>`; return; }
  SNAPS = snapshots;
  const q = new URLSearchParams(location.search);
  const legacy = (q.get('src') || '').split('|');
  // La date de classement n'est jamais reprise de l'adresse : on arrive toujours sur la plus récente.
  const want = { server: q.get('server') || legacy[0], season: q.get('season') || (legacy[1] && String(Math.floor(legacy[1] / 100))), ssf: q.get('mode') || (legacy[1] && ((s) => (s % 100 === 21 ? 'ssf' : s % 100 === 31 ? 'hc' : 'sc'))(+legacy[1])) };
  // Même ligue que le reste du site (sélecteur de l'en-tête) quand l'adresse ne choisit rien.
  await leagueReady;
  const lg = curLeague();
  if (!want.season && lg && lg.gameSeason) want.season = String(lg.gameSeason);
  if (!want.ssf && lg) want.ssf = lg.hc ? 'hc' : 'sc';
  for (const k of FILTERS) {
    // Changer un autre filtre revient à la date la plus récente ; choisir une date la garde.
    $('f_' + k).onchange = () => { fillFilters(k === 'board' ? { board: $('f_board').value } : {}); load(); };
  }
  fillFilters(want);
  load();
}

// Filtres séparés : région → saison → classement → mode (chaque liste ne garde que les combinaisons existantes).
let SNAPS = [];
const fmtDate = (ms) => new Date(ms).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
const FILTERS = ['server', 'season', 'ssf', 'board'];
const keyOf = {
  server: (s) => s.server,
  season: (s) => String(Math.floor(s.season / 100)),
  board: (s) => String(s.mode),
  ssf: (x) => ((s) => (s % 100 === 21 ? 'ssf' : s % 100 === 31 ? 'hc' : 'sc'))(x.season), // 01 = SC, 21 = SSF, 31 = Hardcore
};
const labelOf = {
  server: (v) => (v === 'global' ? t('globalShort') : v),
  season: (v) => t('seasonN', { n: v }),
  // Le n° de classement ne parle à personne : on affiche la date de capture.
  board: (v, pool) => fmtDate(Math.max(...pool.filter((s) => String(s.mode) === v).map((s) => s.capturedAt))),
  ssf: (v) => (v === 'ssf' ? t('modeSsf') : v === 'hc' ? t('modeHc') : t('modeSc')),
};
function fillFilters(want) {
  let pool = SNAPS;
  for (const k of FILTERS) {
    const sel = $('f_' + k);
    const vals = [...new Set(pool.map(keyOf[k]))];
    if (k === 'server') vals.sort((a, b) => (a === 'global' ? -1 : b === 'global' ? 1 : a.localeCompare(b)));
    else if (k === 'season') vals.sort((a, b) => b - a);
    else if (k === 'board') { const at = (v) => Math.max(...pool.filter((s) => String(s.mode) === v).map((s) => s.capturedAt)); vals.sort((a, b) => at(b) - at(a)); }
    else vals.sort();
    const prev = k === 'board' ? want.board : want[k] ?? sel.value;
    sel.innerHTML = vals.map((v) => `<option value="${esc(v)}">${esc(labelOf[k](v, pool))}</option>`).join('');
    sel.value = vals.includes(prev) ? prev : vals[0];
    sel.disabled = vals.length < 2;
    pool = pool.filter((s) => keyOf[k](s) === sel.value);
  }
  cur = pool[0];
}
let cur = null;
const curParams = () => `server=${encodeURIComponent(cur.server)}&season=${cur.season}&mode=${cur.mode}`;

async function load() {
  history.replaceState(null, '', '?' + FILTERS.filter((k) => k !== 'board').map((k) => `${k === 'ssf' ? 'mode' : k}=${encodeURIComponent($('f_' + k).value)}`).join('&'));
  $('content').innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;
  [snap] = await Promise.all([api(`/api/meta?${curParams()}&names=1`), pubTreesReady]);
  $('srcInfo').textContent = t('metaInfo2', { total: nf0.format(snap.total), servers: snap.servers.join(', '), date: new Date(cur.capturedAt).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }) });
  // Tier : présence dans le top 100 (60 %) + DPS médian (40 %), comme dans l'app.
  const maxTop = Math.max(1, ...snap.classes.map((c) => c.inTop100));
  const dpsSorted = snap.classes.map((c) => c.medianDps).sort((a, b) => a - b);
  const dpsPct = (v) => (dpsSorted.length > 1 ? dpsSorted.findIndex((x) => x >= v) / (dpsSorted.length - 1) : 1);
  const classes = snap.classes.map((c) => {
    const score = Math.round(100 * (0.6 * (c.inTop100 / maxTop) + 0.4 * dpsPct(c.medianDps)));
    return { ...c, score, tier: score >= 70 ? 'S' : score >= 50 ? 'A' : score >= 30 ? 'B' : score >= 15 ? 'C' : 'D' };
  }).sort((a, b) => b.score - a.score);
  $('content').innerHTML = `<p class="muted small meta-help">${esc(t('tierHelp'))}</p><table class="meta-table"><thead><tr><th>${esc(t('tier'))}</th><th>${esc(t('colClass'))}</th><th class="n">${esc(t('players'))}</th><th class="meta-share">${esc(t('share'))}</th>
      <th class="n hide-sm">${esc(t('inTop100'))}</th><th class="n">${esc(t('medianDps'))}</th></tr></thead><tbody>
    ${classes.map((c) => `<tr class="click" data-hero="${c.heroId}">
      <td><span class="tier t${c.tier}" title="${c.score}/100">${c.tier}</span></td>
      <td><span class="meta-cls">${portrait(heroFor(c.heroId))}<b>${esc(className(c.heroId))}</b> ${pubBuildsLink(heroFor(c.heroId))}</span></td><td class="n">${nf0.format(c.players)}</td>
      <td class="meta-share"><span class="meta-bar"><i style="width:${Math.min(100, (c.players / snap.total) * 250)}%"></i></span><span class="num">${pct(c.players / snap.total)}</span></td>
      <td class="n hide-sm">${c.inTop100}</td><td class="n">${bigNum(c.medianDps)}</td></tr>
      <tr class="meta-detail" data-detail="${c.heroId}" hidden><td colspan="6"></td></tr>`).join('')}
    </tbody></table>`;
  document.querySelectorAll('tr[data-hero]').forEach((tr) => {
    tr.tabIndex = 0;
    tr.setAttribute('aria-expanded', 'false');
    tr.onclick = (e) => { if (!e.target.closest('a')) toggle(+tr.dataset.hero); };
    tr.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); toggle(+tr.dataset.hero); } };
  });
}

function toggle(heroId) {
  const row = document.querySelector(`tr[data-detail="${heroId}"]`);
  const head = document.querySelector(`tr[data-hero="${heroId}"]`);
  if (!row.hidden) { row.hidden = true; head.classList.remove('open'); head.setAttribute('aria-expanded', 'false'); return; }
  head.classList.add('open'); head.setAttribute('aria-expanded', 'true');
  const c = snap.classes.find((x) => x.heroId === heroId);
  const item = ([id, n], denom) => {
    const [name, img] = (snap.names && snap.names[id]) || [`#${id}`, null];
    return `<tr><td>${icon(img)}${esc(name)}</td><td class="meta-share"><span class="meta-bar"><i style="width:${(n / (denom || 1)) * 100}%"></i></span><span class="num">${pct(n / (denom || 1))}</span></td></tr>`;
  };
  row.querySelector('td').innerHTML = `
    <p class="muted small">${esc(t('sample', { n: c.sample, skills: c.sampleWithSkills }))}</p>
    <div class="meta-cols">
      <div class="panel"><h2>${esc(t('legendaries'))}</h2><table class="meta-sub"><tbody>${c.uniques.slice(0, 15).map((p) => item(p, c.sample)).join('') || `<tr><td class="muted">${esc(t('none'))}</td></tr>`}</tbody></table></div>
      <div class="panel"><h2>${esc(t('skillsTitle'))}</h2><table class="meta-sub"><tbody>${c.skills.slice(0, 8).map((p) => item(p, c.sampleWithSkills)).join('') || `<tr><td class="muted">${esc(t('none'))}</td></tr>`}</tbody></table>
        <h2 class="meta-h2b">${esc(t('supportsTitle'))}</h2><table class="meta-sub"><tbody>${c.supports.slice(0, 12).map((p) => item(p, c.sampleWithSkills)).join('')}</tbody></table></div>
    </div>
    <p class="meta-pbrow">${pubBuildsLink(heroFor(heroId), true)}</p>
    <h2 class="meta-h2">${esc(t('bestPlayers'))}</h2><div data-players="${heroId}" class="muted">${esc(t('loading'))}</div>
    <p class="muted small">${esc(t('getAppMeta'))}</p>`;
  row.hidden = false;
  loadPlayers(heroId);
}

// Meilleurs joueurs de la classe (pseudo sauf profil masqué) et leur build.
async function loadPlayers(heroId) {
  const box = document.querySelector(`[data-players="${heroId}"]`);
  const server = cur.server;
  try {
    const r = await api(`/api/meta/players?${curParams()}&hero=${heroId}&sort=dps&limit=50`);
    const nm = (id) => (r.names[id] || [`#${id}`, null]);
    const ic = (id) => { const [name, img] = nm(id); return `<span title="${esc(name)}">${icon(img)}</span>`; };
    box.classList.remove('muted');
    box.innerHTML = `<table class="meta-players"><thead><tr><th class="n">#</th><th>${esc(t('player'))}</th>${server === 'global' ? `<th>${esc(t('serverCol'))}</th>` : ''}<th class="n">${esc(t('level'))}</th><th class="n">DPS</th><th>${esc(t('skillsTitle'))}</th><th>${esc(t('legendaries'))}</th></tr></thead><tbody>
      ${r.players.map((p, i) => `<tr class="click" data-p="${i}" tabindex="0" aria-expanded="false"><td class="n muted">${p.pos}</td><td>${p.name ? `<b>${esc(p.name)}</b>` : `<span class="muted">${esc(t('hidden'))}</span>`}</td>
        ${server === 'global' ? `<td class="muted">${esc(p.server)}</td>` : ''}<td class="n">${p.level}</td><td class="n">${bigNum(p.dps)}</td>
        <td>${p.active.map(([m]) => ic(m)).join('')}</td><td>${p.uniques.map(ic).join('')}</td></tr>
        <tr class="meta-pd" data-pd="${i}" hidden><td colspan="7"></td></tr>`).join('') || `<tr><td class="muted">${esc(t('none'))}</td></tr>`}
      </tbody></table>`;
    box.querySelectorAll('tr[data-p]').forEach((tr) => (tr.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); tr.click(); } }));
    box.querySelectorAll('tr[data-p]').forEach((tr) => (tr.onclick = (e) => {
      e.stopPropagation();
      const i = +tr.dataset.p, p = r.players[i], row = box.querySelector(`tr[data-pd="${i}"]`);
      if (!row.hidden) { row.hidden = true; tr.classList.remove('open'); tr.setAttribute('aria-expanded', 'false'); return; }
      tr.classList.add('open'); tr.setAttribute('aria-expanded', 'true');
      // Fiche joueur façon tliherorank : compétences + soutiens, talents, arbres, légendaires, pactes.
      const chip = ([name, img]) => `<span class="pchip">${img ? `<img src="${esc(img)}" alt="">` : ''}${esc(name)}</span>`;
      const gname = (cat, id) => { const n = (GN[cat] || {})[id]; return n ? [n, ICONS[n] || null] : null; };
      const prow = (label, list) => (list.length ? `<div class="prow"><div class="plabel">${esc(label)}</div><div class="pitems">${list.map(chip).join('')}</div></div>` : '');
      const skills = [...p.active, ...p.passive];
      row.querySelector('td').innerHTML = skills.length || p.uniques.length ? `<div class="profile">
          <div class="pcard"><h3>${esc(t('skillsTitle'))}</h3>${skills.map(([m, sup]) => `<div class="pskill"><div class="pskmain">${icon(nm(m)[1])}<b>${esc(nm(m)[0])}</b></div><div class="pitems">${sup.map((x) => chip(nm(x))).join('')}</div></div>`).join('')}</div>
          <div class="pcard">
            ${prow(t('coreTalents'), (p.talents || []).map((id) => gname('talents', id)).filter(Boolean))}
            ${prow(t('talentTrees'), (p.boards || []).map((id) => gname('boards', id)).filter(Boolean))}
            ${prow(t('legendaries'), p.uniques.map(nm))}
            ${prow(t('pacts'), (p.servants || []).map((id) => gname('servants', id)).filter(Boolean))}
          </div></div>`
        : `<span class="muted">${esc(t('noBuildVisible'))}</span>`;
      row.hidden = false;
    }));
  } catch (e) { box.textContent = t('error', { msg: e.message }); }
}

init().catch((e) => { $('content').innerHTML = `<div class="empty">${esc(t('error', { msg: e.message }))}</div>`; });
