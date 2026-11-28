// « Mon perso face à la méta » (onglet Personnage) : ce que portent les 100 meilleurs joueurs de ta classe
// (légendaires, compétences, soutiens), ce que tu as déjà, et un ordre d'achat chiffré au prix du jour.
const MetaMe = (() => {
  const pct = (v) => `${Math.round(v * 100)} %`;
  const row = (x) => `<div class="mm-row ${x.equipped ? 'have' : ''}">${icon(x.img)}<span class="n">${esc(x.name)}${x.equipped ? ` <span class="tag loot">${esc(t('mm.equipped'))}</span>` : x.owned ? ` <span class="tag">${esc(t('mm.owned'))}</span>` : ''}</span>
    <span class="mm-pct" title="${esc(pct(x.pct))}"><i style="width:${Math.round(x.pct * 100)}%"></i></span><span class="muted" style="width:44px;text-align:right">${pct(x.pct)}</span>
    <span class="muted" style="width:80px;text-align:right">${x.price ? fe(x.price) + ' FE' : '–'}</span></div>`;

  async function show() {
    const root = $('metaMeView');
    root.innerHTML = `<p class="muted">${esc(t('fa.loading'))}</p>`;
    let r;
    try { r = await tli.metaCompare(); } catch { r = { error: 'offline' }; }
    if (!r || r.error) {
      root.innerHTML = `<div class="card"><h2>${esc(t('mm.title'))}</h2><p class="muted">${esc(t(r && r.error === 'nohero' ? 'mm.noHero' : r && r.error === 'nometa' ? 'mm.noMeta' : 'fa.offline'))}</p></div>`;
      return;
    }
    const steps = r.path.slice(0, 12);
    root.innerHTML = `<div class="card fa-head"><h2>${esc(t('mm.title'))}</h2>
      <p class="muted">${esc(t('mm.help', { n: r.sample, hero: r.heroName || '?' }))}</p>
      <div class="mm-score">
        <div><span class="muted">${esc(t('mm.match'))}</span><b>${r.matchUniques} / ${Math.min(r.uniques.length, 25)}</b></div>
        <div><span class="muted">${esc(t('mm.toBuy'))}</span><b>${r.path.length}</b></div>
        <div><span class="muted">${esc(t('mm.cost'))}</span><b>${fe(r.path.length ? r.path[r.path.length - 1].cumul : 0)} FE</b></div>
      </div></div>
      <div class="card"><h2>${esc(t('mm.pathTitle'))}</h2><p class="muted small">${esc(t('mm.pathHelp'))}</p>
        ${steps.length ? `<table><thead><tr><th>#</th><th>${esc(t('col.item'))}</th><th class="r">${esc(t('mm.played'))}</th><th class="r">${esc(t('col.unit'))}</th><th class="r">${esc(t('mm.cumul'))}</th></tr></thead><tbody>
          ${steps.map((x, i) => `<tr><td class="muted">${i + 1}</td><td>${icon(x.img)}${esc(x.name)} <span class="muted small">${esc(t('mm.kind_' + x.kind))}</span></td><td class="r">${pct(x.pct)}</td><td class="r">${x.price ? fe(x.price) : '–'}</td><td class="r muted">${fe(x.cumul)}</td></tr>`).join('')}
        </tbody></table>` : `<p class="pos">${esc(t('mm.allSet'))}</p>`}</div>
      <div class="mm-cols">
        <div class="card"><h2>${esc(t('mm.uniques'))}</h2>${r.uniques.map(row).join('')}</div>
        <div class="card"><h2>${esc(t('mm.skills'))}</h2>${r.skills.map(row).join('')}<h2 style="margin-top:14px">${esc(t('mm.supports'))}</h2>${r.supports.map(row).join('')}</div>
      </div>
      <p class="muted fa-note">${esc(t('mm.note'))}</p>`;
  }
  return { show };
})();
