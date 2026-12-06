// Bloc « Oasis stock » (Sandlord), partagé par le widget et sa fenêtre détachée : stock des 16 marchandises lu
// dans le log, et besoin d'une commande tapé par le joueur (absent du log). La saisie est gardée par l'app
// (tracker.sandNeed) : les deux fenêtres montrent la même, et elle s'efface au reroll ou à la fermeture de la
// commande. Ici : affichage, et envoi de la saisie (action « sandNeed »).
// opts.detached : dans la fenêtre détachée (le bouton du titre rattache le bloc au lieu de le détacher).
function SandGoods(root, opts = {}) {
  const IC_OUT = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  const IC_IN = '<svg viewBox="0 0 24 24"><path d="M10 14l-6 6M4 14v6h6M14 4h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5M14 10l-4 4"/></svg>';
  // Lecture de la commande à l'écran (option, désactivée par défaut) : proposée ici une fois, « Non merci » la cache.
  const IC_EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  root.innerHTML = `<div class="sg-head"><span class="k sg-title"></span><button class="sg-det">${opts.detached ? IC_IN : IC_OUT}</button></div>
    <div class="sg-grid"></div>
    <div class="sg-need" hidden><img alt=""><span class="sg-nl"></span><input inputmode="numeric" autocomplete="off" maxlength="14"><span class="sg-auto" hidden>${IC_EYE}</span><span class="sg-res"></span><button class="sg-x">×</button></div>
    <div class="sg-hint"></div>
    <div class="sg-ocr" hidden><span class="sg-ocrq"></span><button class="sg-ocr-yes"></button><button class="sg-ocr-no"></button></div>`;
  const q = (c) => root.querySelector(c);
  const grid = q('.sg-grid'), needEl = q('.sg-need'), img = q('.sg-need img'), input = q('.sg-need input'), res = q('.sg-res'), hint = q('.sg-hint');
  const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  let view = null, key = null, localAt = 0;
  // Saisie locale (réponse immédiate) puis envoyée à l'app, qui la renvoie à toutes les fenêtres.
  const send = () => { localAt = Date.now(); tli.action('sandNeed', { key, qty: parseInt(input.value.replace(/\D/g, ''), 10) || 0 }); };

  function render(v) {
    view = v;
    if (!v) return;
    // État de l'app, sauf juste après une saisie locale (un état envoyé avant elle peut encore arriver).
    const n = v.need || { key: null, qty: 0 };
    if (Date.now() - localAt > 600) {
      if (n.key !== key) { key = n.key; input.value = n.qty ? String(n.qty) : ''; }
      else if (document.activeElement !== input) input.value = n.qty ? String(n.qty) : '';
    }
    q('.sg-title').textContent = t('sg.title');
    q('.sg-nl').textContent = t('sg.need');
    q('.sg-det').title = t(opts.detached ? 'sg.attach' : 'sg.detach');
    q('.sg-x').title = t('sg.clear');
    if (grid.childElementCount !== v.goods.length) {
      grid.innerHTML = v.goods.map((g) => `<button class="sg" data-g="${esc(g.key)}">${icon(g.img)}<span></span></button>`).join('');
    }
    const need = parseInt(input.value.replace(/\D/g, ''), 10);
    let sel = null;
    v.goods.forEach((g, i) => {
      const el = grid.children[i], on = g.key === key;
      el.lastElementChild.textContent = g.qty == null ? '–' : num(g.qty);
      el.title = g.name;
      el.classList.toggle('zero', g.qty === 0);
      el.classList.toggle('sel', on);
      el.classList.toggle('ok', on && need > 0 && g.qty != null && g.qty >= need);
      el.classList.toggle('ko', on && need > 0 && g.qty != null && g.qty < need);
      if (on) sel = g;
    });
    needEl.hidden = !sel;
    res.textContent = ''; res.className = 'sg-res';
    if (sel) {
      if (img.getAttribute('src') !== sel.img) img.src = sel.img;
      img.title = sel.name;
      if (need > 0 && sel.qty != null) {
        const ok = sel.qty >= need;
        res.textContent = ok ? '✔ ' + t('sg.enough') : '✖ ' + t('sg.missing', { n: num(need - sel.qty) });
        res.classList.add(ok ? 'ok' : 'ko');
      }
    }
    const auto = q('.sg-auto');
    auto.hidden = !(sel && n.src === 'ocr' && n.key === key);
    auto.title = t('sg.ocrAuto');
    // Proposition de la lecture à l'écran : option éteinte (et pas refusée), ou allumée sans zones choisies.
    const o = v.ocr || {}, ocrEl = q('.sg-ocr');
    const ask = o.on === false && !o.dismissed, zones = o.on && !o.need;
    ocrEl.hidden = !(ask || zones);
    if (!ocrEl.hidden) {
      q('.sg-ocrq').textContent = t(ask ? 'sg.ocrAsk' : 'sg.ocrZonesAsk');
      q('.sg-ocr-yes').textContent = t(ask ? 'sg.ocrOn' : 'sg.ocrPick');
      q('.sg-ocr-no').textContent = t('sg.ocrNo');
      q('.sg-ocr-no').hidden = !ask;
    }
    const noStock = v.goods.every((g) => g.qty == null);
    hint.textContent = noStock ? t('sg.noStock') : !sel ? t('sg.pick') : '';
    hint.hidden = !hint.textContent;
  }

  grid.onclick = (e) => {
    const b = e.target.closest('[data-g]');
    if (!b || !view) return;
    if (key !== b.dataset.g) { key = b.dataset.g; input.value = ''; }
    send(); render(view); input.focus();
  };
  input.oninput = () => { send(); if (view) render(view); };
  q('.sg-x').onclick = () => { key = null; input.value = ''; send(); if (view) render(view); };
  q('.sg-det').onclick = () => tli.action('sandDetach', !opts.detached);
  q('.sg-ocr-yes').onclick = () => tli.action(view && view.ocr && view.ocr.on ? 'sandOcrPick' : 'sandOcrOn', true);
  q('.sg-ocr-no').onclick = () => tli.action('sandOcrDismiss');
  return { render };
}
