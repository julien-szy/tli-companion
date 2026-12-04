// Admin › Stats : joueurs actifs, trafic du site, usage de l'API publique, bande passante, avis des joueurs.
// Données : /api/admin/stats (réservé aux admins, calculé par server/local). Se met à jour toute seule chaque minute.
(() => {
  const root = document.getElementById('content');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = new Intl.NumberFormat('fr-FR');
  const n = (v) => (v == null || Number.isNaN(+v) ? '–' : nf.format(Math.round(+v)));
  const TB = 1e12, GB = 1e9;
  const bytes = (b) => (b == null ? '–' : b >= TB ? (b / TB).toFixed(2) + ' To' : b >= GB ? (b / GB).toFixed(1) + ' Go' : (b / 1e6).toFixed(0) + ' Mo');
  const LIMIT = 8 * TB; // forfait mensuel du serveur
  const FAM = { data: 'Données du jeu (/api/data)', builds: 'Liens de builds (API)', tob1: 'Codes TOB1 (/b/…tob1)', prices: 'Prix (/api/public)', viewer: 'Visionneuse (/api/v)' };

  const kpi = (k, v, s = '', extra = '', cls = '') => `<div class="as-kpi ${cls}"><div class="k">${esc(k)}</div><div class="v">${v}</div><div class="s">${s}</div>${extra}</div>`;
  function bars(rows, fmt = n) { // rows : [{ day, v }] du plus ancien au plus récent
    if (!rows.length) return '<p class="muted">Pas encore de données.</p>';
    const max = Math.max(...rows.map((r) => r.v || 0), 1);
    const every = Math.ceil(rows.length / 10);
    return `<div class="as-bars">${rows.map((r, i) => `<div><em class="as-tip">${esc(r.day)} · ${esc(fmt(r.v))}</em><i style="height:${Math.max(1, ((r.v || 0) / max) * 100)}%"></i>${i % every === 0 || i === rows.length - 1 ? `<span>${esc(r.day.slice(5))}</span>` : ''}</div>`).join('')}</div>`;
  }
  function table(head, rows, empty = 'Rien pour l\'instant.') {
    if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
    return `<div class="as-wrap"><table class="as-t"><tr>${head.map((h) => `<th class="${h.r ? 'r' : ''}">${esc(h.t)}</th>`).join('')}</tr>${rows.join('')}</table></div>`;
  }
  const lastDays = (days, k = 30) => {
    const out = [];
    for (let i = k - 1; i >= 0; i--) out.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    return out;
  };
  const sortDesc = (o) => Object.entries(o || {}).sort((a, b) => (b[1].n ?? b[1]) - (a[1].n ?? a[1]));

  function render(d) {
    const T = d.traffic || {};
    const days = lastDays(T, 30);
    const today = days[days.length - 1];
    const t0 = T[today] || {};
    const byDay = (arr) => Object.fromEntries((arr || []).map((r) => [r.day, r.n]));
    const active = byDay(d.active), site = byDay(d.site), dl = byDay(d.downloads);
    const apiCalls = (x) => Object.values((x && x.api) || {}).reduce((a, f) => a + f.n, 0);
    // Bande passante du mois en cours et projection sur le mois entier.
    const month = today.slice(0, 7);
    const mDays = Object.entries(T).filter(([k]) => k.startsWith(month));
    const mTx = mDays.reduce((a, [, x]) => a + (x.tx || 0), 0);
    const dayOfMonth = +today.slice(8, 10), daysInMonth = new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate();
    const proj = dayOfMonth > 0 ? (mTx / (dayOfMonth - 1 + (new Date().getUTCHours() + 1) / 24)) * daysInMonth : 0;
    const u = (d.users || [])[0] || {}, pr = (d.prices || [])[0] || {}, fm = (d.farm || [])[0] || {}, pb = (d.publicBuilds || [])[0] || {};

    root.innerHTML = `
      <div class="as-head"><h1>Stats</h1><span class="muted">Mis à jour à ${esc(new Date(d.at).toLocaleTimeString('fr-FR'))} · se rafraîchit toute seule chaque minute</span></div>
      <div class="as-kpis">
        ${kpi("Joueurs actifs aujourd'hui", n(active[today]), `pic 30 j : ${n(Math.max(0, ...days.map((x) => active[x] || 0)))}`)}
        ${kpi("Visiteurs du site aujourd'hui", n(t0.visitors ?? site[today]), `${n(t0.views)} pages vues · ${n(t0.bots)} robots`)}
        ${kpi("Appels API publique aujourd'hui", n(apiCalls(t0)), `${n(t0.apiCallers)} appelants distincts`)}
        ${kpi('Bande passante ce mois', bytes(mTx), `projection fin de mois : ${bytes(proj)} / 8 To`, `<div class="as-gauge"><i style="width:${Math.min(100, (proj / LIMIT) * 100)}%"></i></div>`, proj > LIMIT * 0.8 ? 'warn' : '')}
        ${kpi("Téléchargements aujourd'hui", n(dl[today]), `${n(days.reduce((a, x) => a + (dl[x] || 0), 0))} sur 30 jours`)}
        ${kpi('Comptes', n(u.n), `${n(u.week)} cette semaine`)}
        ${kpi('Builds partagés', n(pb.n), `${n(pb.pub)} publics · ${n(pb.today)} ces 24 h`)}
        ${kpi('Prix HdV partagés', n(pr.obs), `${n(pr.players)} joueurs · ${n(pr.today)} ces 24 h`)}
        ${kpi('Stats de farm', n(fm.sessions), `${n(fm.players)} joueurs · ${n(fm.maps)} cartes`)}
      </div>

      <div class="as-grid">
        <section class="as-card"><h2>Joueurs actifs <small>installations distinctes par jour</small></h2>${bars(days.map((x) => ({ day: x, v: active[x] || 0 })))}</section>
        <section class="as-card"><h2>Visiteurs du site <small>personnes distinctes par jour</small></h2>${bars(days.map((x) => ({ day: x, v: (T[x] && T[x].visitors) ?? site[x] ?? 0 })))}</section>
        <section class="as-card"><h2>Appels à l'API publique <small>par jour</small></h2>${bars(days.map((x) => ({ day: x, v: apiCalls(T[x]) })))}</section>
        <section class="as-card"><h2>Bande passante sortante <small>par jour</small></h2>${bars(days.map((x) => ({ day: x, v: (T[x] && T[x].tx) || 0 })), bytes)}</section>
      </div>

      <div class="as-grid">
        <section class="as-card"><h2>API publique aujourd'hui <small>par famille</small></h2>
          ${table([{ t: 'API' }, { t: 'Appels', r: 1 }, { t: 'Appelants', r: 1 }, { t: 'Avec clé', r: 1 }], sortDesc(t0.api).map(([k, a]) => `<tr><td>${esc(FAM[k] || k)}</td><td class="r">${n(a.n)}</td><td class="r">${n(a.callers)}</td><td class="r">${n(a.keys)}</td></tr>`), 'Aucun appel aujourd\'hui.')}</section>
        <section class="as-card"><h2>Qui appelle l'API <small>origine des appels, aujourd'hui</small></h2>
          ${table([{ t: 'Origine' }, { t: 'Appels', r: 1 }], sortDesc(t0.origins).slice(0, 15).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${n(v)}</td></tr>`), 'Aucun appel aujourd\'hui.')}
          <h2 style="margin-top:14px">Avec quoi <small>type de client</small></h2>
          ${table([{ t: 'Client' }, { t: 'Appels', r: 1 }], sortDesc(t0.agents).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${n(v)}</td></tr>`), '–')}</section>
        <section class="as-card"><h2>Pages les plus vues <small>aujourd'hui</small></h2>
          ${(() => { const rows = Object.entries(t0.pages || {}).sort((a, b) => b[1].n - a[1].n).slice(0, 20); const max = Math.max(1, ...rows.map(([, p]) => p.n));
            return table([{ t: 'Page' }, { t: 'Vues', r: 1 }, { t: 'Visiteurs', r: 1 }], rows.map(([k, p]) => `<tr><td class="bar"><b style="width:${(p.n / max) * 100}%"></b><span>${esc(k)}</span></td><td class="r">${n(p.n)}</td><td class="r">${n(p.v)}</td></tr>`), 'Pas encore de visite aujourd\'hui.'); })()}</section>
        <section class="as-card"><h2>Versions de l'app <small>installations, dernier jour</small></h2>
          ${table([{ t: 'Version' }, { t: 'Installations', r: 1 }], (d.versions || []).map((r) => `<tr><td>${esc(r.version)}</td><td class="r">${n(r.n)}</td></tr>`))}</section>
      </div>

      <section class="as-card" style="margin-top:14px"><h2>Avis des joueurs <small>${n((d.feedback || []).length)} derniers</small></h2>
        ${table([{ t: 'Reçu (UTC)' }, { t: 'Type' }, { t: 'Message' }, { t: 'Contact' }, { t: 'Version' }, { t: 'Source' }], (d.feedback || []).map((f) => `<tr class="as-fb"><td>${esc(f.at)}</td><td>${esc(f.type)}</td><td class="msg">${esc(f.message)}</td><td>${esc(f.contact || '')}</td><td>${esc(f.version || '')}</td><td>${esc(f.source || '')}</td></tr>`))}</section>
      ${d.errors ? `<p class="neg">Requêtes en échec : ${esc(Object.entries(d.errors).map(([k, v]) => k + ' (' + v + ')').join(', '))}</p>` : ''}
      <p class="as-note">Joueurs actifs = installations distinctes qui ont contacté le serveur ce jour-là. Visiteurs et appelants = empreintes salées chaque jour (aucune IP gardée) : plusieurs PC derrière la même box comptent pour un. Les robots sont comptés à part. Trafic, API et bande passante sont comptés depuis la mise en ligne de cette page ; les jours d'avant restent vides.</p>`;
  }

  async function load() {
    try {
      const r = await fetch('/api/admin/stats', { credentials: 'same-origin' });
      if (r.status === 401 || r.status === 403) { root.innerHTML = '<p class="muted" style="margin:40px 0">Réservé aux admins : connecte-toi avec ton compte admin.</p>'; return false; }
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      render(j);
    } catch (e) {
      if (!root.querySelector('.as-kpis')) root.innerHTML = `<p class="neg" style="margin:40px 0">Impossible de charger les stats : ${esc(e.message)}</p>`;
    }
    return true;
  }
  load().then((ok) => { if (ok) setInterval(() => { if (!document.hidden) load(); }, 60000); });
})();
