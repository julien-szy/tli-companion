const id = location.pathname.split('/').pop();
$('content').innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;

function stat(k, v, c = '') { return `<div><div class="k">${esc(t(k))}</div><div class="v ${c}">${v}</div></div>`; }

Promise.all([api('/api/reports/' + encodeURIComponent(id)), liveTop()]).then(([{ report: r, author, userId, likes, dislikes, myVote }, live]) => {
  const tot = r.totals;
  const heroName = r.hero ? (r.hero.display || r.hero.name) : '–';
  const title = r.title || (r.strategy.maps[0] && r.strategy.maps[0].name) || t('farmSession');
  document.title = `${title} — TLI Companion`;
  const mods = r.strategy.modifiers.filter((m) => m.desc);
  $('content').innerHTML = `
    <div class="panel st-head">
      <div class="title">${esc(title)}${(() => { const f = routeFlags(tot.runs, tot.realMs, tot.profit, r.loot); return routeBadges(f.short, f.lucky, true); })()}</div>
      <div class="muted st-by">${esc(t('by'))} <b>${esc(author)}</b>${liveBadge(live, userId)}, ${esc(heroName)}, ${new Date(r.startedAt).toLocaleDateString(LOCALE)}</div>
      <div class="stats">
        ${stat('perHourReal', fe(tot.perHourReal))}
        ${stat('perHourMap', fe(tot.perHourMap))}
        ${stat('profit', fe(tot.profit, true), cls(tot.profit))}
        ${stat('maps', tot.runs)}
        ${stat('duration', dur(tot.realMs))}
        ${stat('avgMap', fe(tot.avgPerMap, true), cls(tot.avgPerMap))}
        ${stat('durMap', dur(tot.avgMapMs))}
        ${stat('totalCost', fe(tot.cost), 'neg')}
      </div>
    </div>
    ${(r.lootPacts || []).length ? `<div class="panel"><h2>${esc(t('lootPacts'))}</h2><div class="lp-tiles lg" id="lpChips">${r.lootPacts.map((p) => pactTile(null, p)).join('')}</div></div>` : ''}
    ${r.notes ? `<div class="panel"><h2>${esc(t('explained'))}</h2><div class="notes">${esc(r.notes)}</div></div>` : ''}
    ${r.gameCode ? `<div class="panel gcode"><h2>${esc(t('gcTitle'))}</h2><p class="muted">${esc(t('gcHelp'))}</p>
      <div class="gcode-row"><input id="gCode" readonly value="${esc(r.gameCode)}"><button class="btn primary" id="gCopy">${esc(t('gcCopy'))}</button></div></div>` : ''}
    <div class="cards">
      <div class="panel"><h2>${esc(t('mapsPlayed'))}</h2><table><thead><tr><th>${esc(t('map'))}</th><th class="n">${esc(t('count'))}</th><th class="n">${esc(t('avgProfit'))}</th><th class="n">${esc(t('avgDuration'))}</th></tr></thead><tbody>
        ${r.strategy.maps.map((m) => `<tr><td>${esc(m.name)}${m.zones && Object.keys(m.zones).length ? `<br><span class="muted">${Object.entries(m.zones).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([z, n]) => esc(z) + (n > 1 ? ' ×' + n : '')).join(', ')}</span>` : ''}</td><td class="n">${m.runs}</td><td class="n ${cls(m.profit)}">${fe(m.profit / m.runs, true)}</td><td class="n">${dur(m.durationMs / m.runs)}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="panel"><h2>${esc(t('toBuy'))}</h2><table><thead><tr><th>${esc(t('item'))}</th><th class="n">${esc(t('perMap'))}</th><th class="n">${esc(t('unit'))}</th><th class="n">${esc(t('cost'))}</th></tr></thead><tbody>
        ${r.strategy.consumables.map((c) => `<tr><td>${icon(c.img)}${esc(c.name)}</td><td class="n">${nf3.format(c.perMap)}</td><td class="n muted">${unit(c.unit)}</td><td class="n neg">${fe(-c.perMap * c.unit)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">${esc(t('nothingToBuy'))}</td></tr>`}
      </tbody></table></div>
    </div>
    <div class="cards">
      <div class="panel"><h2>${esc(t('modifiers'))}</h2>
        ${voidChartBlock(mods, r.voidChart)}${modGroupsHtml(mods.slice(0, 40), t('none'))}
      </div>
      <div class="panel"><h2>${esc(t('bestDrops'))}</h2><table><thead><tr><th>${esc(t('item'))}</th><th class="n">${esc(t('qty'))}</th><th class="n">${esc(t('value'))}</th></tr></thead><tbody>
        ${r.loot.slice(0, 30).map((i) => `<tr><td>${icon(i.img)}${esc(i.name)}</td><td class="n">${qty(i.qty)}</td><td class="n ${cls(i.value)}">${fe(i.value, true)}</td></tr>`).join('')}
      </tbody></table></div>
    </div>`;
  hydrateVoidCharts($('content'));
  if ($('gCopy')) $('gCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(r.gameCode); } catch { $('gCode').select(); document.execCommand('copy'); }
    $('gCopy').textContent = t('gcCopied');
  };
  // Votes et commentaires (bêta).
  const signIn = () => { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; };
  $('content').querySelector('.st-head').insertAdjacentHTML('afterbegin', '<div id="sVotes" class="st-votes"></div>');
  Social.mountVotes($('sVotes'), 'report', id, { likes, dislikes, myVote }, { signIn });
  $('content').insertAdjacentHTML('beforeend', '<div class="panel soc-card" id="sComments"></div>');
  Social.mountComments($('sComments'), 'report', id, { signIn });
}).catch((e) => { $('content').innerHTML = `<div class="empty">${esc(t('error', { msg: e.message }))}</div>`; });

// Icônes et raretés des pactes de loot (ajoutées après coup, la page s'affiche sans attendre).
(function pactIconsOnRoute() {
  const tryAdd = () => {
    const box = document.getElementById('lpChips');
    if (!box) return false;
    pactMeta().then((meta) => {
      box.innerHTML = [...box.querySelectorAll('[data-pact]')].map((el) => pactTile(meta, { name: el.dataset.pact, level: +el.dataset.level || null })).join('');
    });
    return true;
  };
  if (!tryAdd()) { const mo = new MutationObserver(() => { if (tryAdd()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); }
})();
