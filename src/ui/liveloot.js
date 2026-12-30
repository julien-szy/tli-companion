// Onglet Live, pendant une session : pièces à identifier (le log ne dit pas si une pièce ramassée est légendaire)
// et objets ajoutés à la main. Données : d.gear (tracker.gearView) et les lignes « added » du loot.
const LiveLoot = (() => {
  const ROWS = 8;
  const lines = new Map(); // clé -> ligne ajoutée (nom, quantité, prix), pour la fenêtre de modification
  let showAll = false, view = null;
  const price = (p) => (p > 0 ? `${unit(p)} FE` : t('gear.noPrice'));

  // Étiquette et boutons d'une ligne ajoutée (flux Live et onglet Objets).
  function tools(i) {
    // Ardoise : son prix à elle, dans la fenêtre de prix de l'objet.
    if (i.copy) return `${i.own ? ` <span class="tag">${esc(t('loot.edited'))}</span>` : ''} <button class="btn mini" data-ll="copy" data-key="${esc(i.key)}" data-id="${i.id}">${esc(t('pe.copy'))}</button>`;
    if (!i.added || !i.key) return '';
    lines.set(i.key, i);
    return ` <span class="tag">${esc(t('loot.added'))}</span>`
      + (i.pick ? '' : ` <button class="btn mini" data-ll="edit" data-key="${esc(i.key)}">${esc(t('loot.edit'))}</button>`)
      + ` <button class="btn mini" data-ll="remove" data-key="${esc(i.key)}">${esc(t(i.pick ? 'gear.undo' : 'loot.remove'))}</button>`;
  }

  function waitRow(r) {
    return `<div class="gear-row"><div class="gear-meta"><span>${esc(clock(r.ts))}</span> <span>${esc(r.zone ? zoneLabel(r.zone) : '')}</span>${r.n > 1 ? ` <b>×${r.n}</b>` : ''}</div>
      <div class="gear-opts">${r.options.map((o) => `<button class="gear-o" data-ll="choose" data-key="${esc(r.key)}" data-id="${o.id}">${icon(o.img)}<span>${esc(o.name)}</span><em class="muted">${esc(price(o.price))}</em>${oldTag(o)}</button>`).join('')}
      <button class="gear-o gear-no" data-ll="dismiss" data-key="${esc(r.key)}">${esc(t(r.n > 1 ? 'gear.noneAll' : 'gear.none'))}</button></div></div>`;
  }
  function chosenRow(i) {
    return `<div class="gear-row"><div class="gear-meta"><span>${esc(clock(i.ts))}</span> <span>${esc(i.zone ? zoneLabel(i.zone) : '')}</span></div>
      <div class="gear-done">${icon(i.img)}<span>${esc(i.name)}</span>
      <input type="number" min="0" step="any" data-gp="${i.id}" value="${i.source === 'session' ? esc(i.price) : ''}" placeholder="${esc(i.price > 0 ? unit(i.price) : t('pe.ph'))}" aria-label="${esc(t('loot.price'))}">${oldTag(i)}
      <button class="btn mini" data-ll="undo" data-key="${esc(i.key)}">${esc(t('gear.undo'))}</button></div></div>`;
  }

  function render(d) {
    view = d;
    const g = d.gear || { wait: [], chosen: [], dismissed: 0 };
    $('liveAdd').hidden = !d.recording;
    const box = $('gearBox');
    box.hidden = !d.recording || !(g.wait.length || g.chosen.length || g.dismissed);
    if (box.hidden) return;
    const n = g.wait.reduce((a, r) => a + r.n, 0);
    const title = n ? t('gear.title', { n }) : t('gear.titleDone');
    if ($('gearTitle').textContent !== title) $('gearTitle').textContent = title;
    if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // prix en cours de saisie
    const rows = showAll ? g.wait : g.wait.slice(0, ROWS), more = g.wait.length - rows.length;
    const html = rows.map(waitRow).join('')
      + (more || n > 1 || g.dismissed ? `<div class="gear-foot">${more ? `<button class="btn sm" data-ll="more">${esc(t('gear.more', { n: more }))}</button>` : ''}
        ${n > 1 ? `<button class="btn sm" data-ll="dismiss">${esc(t('gear.clear'))}</button>` : ''}
        ${g.dismissed ? `<span class="muted">${esc(t('gear.dismissed', { n: g.dismissed }))}</span> <button class="btn sm" data-ll="undo">${esc(t('gear.undo'))}</button>` : ''}</div>` : '')
      + (g.chosen.length ? `<div class="gear-sub">${esc(t('gear.chosen'))}</div>${g.chosen.map(chosenRow).join('')}` : '');
    if ($('gearList').dataset.h !== html) { $('gearList').innerHTML = html; $('gearList').dataset.h = html; }
  }

  // Quantité et prix d'une ligne ajoutée. save({ qty, price }) enregistre (session en cours ou fiche).
  function editModal(line, save) {
    modal(`<h1>${esc(line.name)}</h1>
      <div class="body end-form" style="min-height:0"><div class="al-row">
        <label>${esc(t('loot.qty'))}<input id="leQty" type="number" min="1" step="1" value="${esc(line.qty)}"></label>
        <label>${esc(t('loot.price'))}<input id="lePrice" type="number" min="0" step="any" value="${esc(line.price ?? '')}"></label></div>
        <p class="muted" id="leMsg"></p></div>
      <div class="foot"><button class="btn" id="leCancel">${esc(t('pc.close'))}</button><button class="btn primary" id="leOk">${esc(t('gear.save'))}</button></div>`);
    $('lePrice').focus();
    $('leCancel').onclick = () => modal('');
    $('leOk').onclick = async () => {
      const p = $('lePrice').value.trim(), q = Math.round(+$('leQty').value);
      if (p === '' || !(+p >= 0)) { $('leMsg').textContent = t('pe.bad'); return; }
      if (!(q >= 1)) { $('leMsg').textContent = t('loot.badQty'); return; }
      await save({ qty: q, price: +p });
      modal('');
    };
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ll]');
    if (!b) return;
    const op = b.dataset.ll, key = b.dataset.key;
    if (op === 'more') { showAll = true; render(view); return; }
    if (op === 'copy') { openPriceChart(+b.dataset.id, { kind: 'live', sp: null, key }); return; }
    if (op === 'edit') { const l = lines.get(key); if (l) editModal(l, async (v) => { await tli.liveLoot('edit', { key, ...v }); refresh(true); }); return; }
    b.disabled = true;
    await tli.liveLoot(op, { key, id: +b.dataset.id || undefined });
    b.disabled = false;
    refresh(true);
  });
  $('gearList').addEventListener('change', async (e) => {
    const id = +e.target.dataset.gp;
    if (!id) return;
    const v = e.target.value.trim();
    if (v !== '' && !(+v >= 0)) return;
    e.target.blur();
    await tli.sessionPrice(id, v === '' ? null : +v);
    refresh(true);
  });
  $('gearList').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.gp) e.target.blur(); });
  $('liveAdd').onclick = () => addLootModal(null);

  return { render, tools, editModal, open: () => { $('gearBox').open = true; } };
})();
