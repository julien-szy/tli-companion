// Admin du programme bêta (comptes listés dans tob-access.json, voir server/accounts.js) : codes d'invitation,
// testeurs, retours (statut + réponse visible par le testeur), mesures reçues. Page interne : français / anglais.
const AB = {
  en: {
    title: 'Beta admin', denied: 'Admins only.',
    apps: 'Applications', appsNone: 'No applications.', accept: 'Accept', refuse: 'Refuse', acceptSel: 'Accept selected', refuseSel: 'Refuse selected',
    st_pending: 'pending', st_accepted: 'accepted', st_refused: 'refused', auto: 'auto', autoSlots: 'Auto-accept up to N testers (0 = off)', saveSlots: 'Save',
    hookOn: 'Discord notifications: on', hookOff: 'Discord notifications: off (no webhook configured on the server)', applyLink: 'Link to post on Discord', discord: 'Discord', klass: 'Class', time: 'Play time', plan: 'Wants to test', invites: 'Invitation codes', count: 'How many', days: 'Valid (days)', note: 'Note (Discord name…)',
    create: 'Create', newCodes: 'New codes (shown once only): give each player one code, or the link.', testers: 'Testers', name: 'Pseudo', since: 'Since',
    caps: 'Measurements', last: 'Last', fb: 'Feedback', remove: 'Remove', removeConfirm: 'Remove {n} from the beta and delete their beta data?',
    feedback: 'Feedback', status: 'Status', reply: 'Reply', save: 'Save', saved: 'Saved', captures: 'Latest measurements', view: 'View',
    allCodes: 'Codes created', used: 'used by {u}', unused: 'unused', expires: 'expires {d}', export: 'Export JSON', none: 'Nothing yet.',
  },
  fr: {
    title: 'Admin bêta', denied: 'Réservé aux admins.',
    apps: 'Candidatures', appsNone: 'Aucune candidature.', accept: 'Accepter', refuse: 'Refuser', acceptSel: 'Accepter la sélection', refuseSel: 'Refuser la sélection',
    st_pending: 'en attente', st_accepted: 'acceptée', st_refused: 'refusée', auto: 'auto', autoSlots: 'Accepter automatiquement jusqu\'à N testeurs (0 = non)', saveSlots: 'Enregistrer',
    hookOn: 'Notifications Discord : actives', hookOff: 'Notifications Discord : inactives (aucun webhook configuré sur le serveur)', applyLink: 'Lien à poster sur Discord', discord: 'Discord', klass: 'Classe', time: 'Temps de jeu', plan: 'Veut tester', invites: 'Codes d\'invitation', count: 'Combien', days: 'Valable (jours)', note: 'Note (pseudo Discord…)',
    create: 'Créer', newCodes: 'Nouveaux codes (affichés une seule fois) : un code par joueur, ou le lien.', testers: 'Testeurs', name: 'Pseudo', since: 'Depuis',
    caps: 'Mesures', last: 'Dernière', fb: 'Retours', remove: 'Retirer', removeConfirm: 'Retirer {n} de la bêta et effacer ses données bêta ?',
    feedback: 'Retours', status: 'Statut', reply: 'Réponse', save: 'Enregistrer', saved: 'Enregistré', captures: 'Dernières mesures', view: 'Voir',
    allCodes: 'Codes créés', used: 'utilisé par {u}', unused: 'libre', expires: 'expire le {d}', export: 'Exporter en JSON', none: 'Rien pour l\'instant.',
  },
};
const at = (k, v) => String((AB[LANG] || AB.en)[k] || AB.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const acall = async (method, url, body) => {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};
document.title = `TLI Companion — ${at('title')}`;
const STATUSES = ['new', 'seen', 'fixed', 'wontfix'];
const dt = (ts) => (ts ? new Date(ts).toLocaleString(LOCALE) : '–');

async function load(codesHtml = '') {
  let d;
  try { d = await acall('GET', '/api/admin/beta'); } catch (e) { $('content').innerHTML = `<div class="empty">${esc(e.status === 403 || e.status === 401 ? at('denied') : e.message)}</div>`; return; }
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(at('title'))}</h1></div>
    <div class="card"><h2>${esc(at('apps'))} (${d.applications.filter((a) => a.status === 'pending').length})</h2>
      <p class="muted">${esc(at('applyLink'))} : <b class="ab-codes">${esc(location.origin)}/beta/apply</b> · ${esc(d.settings.webhook ? at('hookOn') : at('hookOff'))}</p>
      <div class="ab-row"><label>${esc(at('autoSlots'))}<input type="number" id="slots" min="0" max="10000" value="${d.settings.autoAccept}" style="width:90px"></label><button class="btn" id="slotsGo">${esc(at('saveSlots'))}</button></div>
      ${d.applications.length ? `<div class="ab-wrap"><table class="ab-t"><tr><th><input type="checkbox" id="appAll"></th><th>${esc(at('name'))}</th><th>${esc(at('discord'))}</th><th>${esc(at('klass'))}</th><th>${esc(at('time'))}</th><th>${esc(at('plan'))}</th><th>${esc(at('since'))}</th><th>${esc(at('status'))}</th><th></th></tr>
      ${d.applications.map((a) => `<tr><td>${a.status === 'pending' ? `<input type="checkbox" data-app="${esc(a.userId)}">` : ''}</td><td>${esc(a.user)}</td><td>${esc(a.discord)}</td><td>${esc(a.mainClass || '')}</td><td>${esc(a.playtime || '')}</td>
        <td>${esc(a.plan || '')}</td><td>${esc(dt(a.createdAt))}</td><td>${esc(at('st_' + a.status))}${a.auto ? ' (' + esc(at('auto')) + ')' : ''}</td>
        <td>${a.status === 'pending' ? `<button class="btn primary" data-acc="${esc(a.userId)}">${esc(at('accept'))}</button> <button class="btn" data-ref="${esc(a.userId)}">${esc(at('refuse'))}</button>` : ''}</td></tr>`).join('')}</table></div>
      <div class="ab-row" style="margin-top:8px"><button class="btn primary" id="accSel">${esc(at('acceptSel'))}</button><button class="btn" id="refSel">${esc(at('refuseSel'))}</button></div>` : `<p class="muted">${esc(at('appsNone'))}</p>`}</div>
    <div class="card"><h2>${esc(at('invites'))}</h2>
      <div class="ab-row"><label>${esc(at('count'))}<input type="number" id="iN" value="1" min="1" max="50" style="width:80px"></label>
        <label>${esc(at('days'))}<input type="number" id="iD" value="14" min="1" max="90" style="width:80px"></label>
        <label style="flex:1">${esc(at('note'))}<input type="text" id="iNote" maxlength="120"></label><button class="btn primary" id="iGo">${esc(at('create'))}</button></div>
      <div id="iOut">${codesHtml}</div>
      <details style="margin-top:8px"><summary class="muted">${esc(at('allCodes'))} (${d.invites.length})</summary><ul class="muted">${d.invites.map((i) => `<li>${esc(dt(i.createdAt))} · ${esc(i.note || '')} · ${esc(i.usedAt ? at('used', { u: i.usedBy || '?' }) : at('unused') + ', ' + at('expires', { d: dt(i.expiresAt) }))}</li>`).join('')}</ul></details></div>
    <div class="card"><h2>${esc(at('testers'))} (${d.testers.length})</h2>${d.testers.length ? `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('name'))}</th><th>${esc(at('note'))}</th><th>${esc(at('since'))}</th><th>${esc(at('caps'))}</th><th>${esc(at('last'))}</th><th>${esc(at('fb'))}</th><th></th></tr>
      ${d.testers.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.note || '')}</td><td>${esc(dt(x.since))}</td><td>${x.captures}</td><td>${esc(dt(x.lastCapture))}</td><td>${x.feedback}</td>
        <td><button class="btn danger" data-rm="${esc(x.id)}" data-n="${esc(x.name)}">${esc(at('remove'))}</button></td></tr>`).join('')}</table></div>` : `<p class="muted">${esc(at('none'))}</p>`}</div>
    <div class="card ab-fb"><h2>${esc(at('feedback'))} (${d.feedback.length})</h2>${d.feedback.length ? `<div class="ab-wrap"><table class="ab-t">${d.feedback.map((f) => `<tr data-fb="${f.id}">
      <td>${esc(dt(f.createdAt))}<div class="muted">${esc(f.user)}${f.char ? ' · ' + esc(f.char) : ''}${f.appVersion ? ' · v' + esc(f.appVersion) : ''}</div></td>
      <td><b>${esc(f.kind)}</b>${f.captureId ? ` · <a href="#" data-cap="${f.captureId}">#${f.captureId}</a>` : ''}${f.buildId ? ` · <a href="/builds/?share=${esc(f.buildId)}">${esc(f.buildId)}</a>` : ''}<div>${esc(f.message)}</div><pre class="ab-json" hidden></pre></td>
      <td><select data-st>${STATUSES.map((s) => `<option ${s === f.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <textarea data-reply rows="2" placeholder="${esc(at('reply'))}">${esc(f.reply || '')}</textarea><button class="btn" data-save>${esc(at('save'))}</button></td></tr>`).join('')}</table></div>` : `<p class="muted">${esc(at('none'))}</p>`}</div>
    <div class="card"><h2>${esc(at('keyTitle'))}</h2><p class="muted">${esc(at('keyHelp'))}</p><button class="btn" id="kGo">${esc(at('keyNew'))}</button><div id="kOut" class="ab-codes" style="margin-top:8px"></div></div>
    <div class="card"><h2>${esc(at('captures'))} <a class="btn" style="float:right" href="/api/admin/beta/export?since=0&chars=0" target="_blank">${esc(at('export'))}</a></h2>${d.captures.length ? `<div class="ab-wrap"><table class="ab-t">${d.captures.map((c) => `<tr>
      <td>#${c.id}</td><td>${esc(dt(c.at))}</td><td>${esc(c.user)}</td><td>${esc(c.kind)}</td><td>${esc(c.char || '')}</td><td>${esc(c.protocolId || '')}</td>
      <td><a href="#" data-cap="${c.id}">${esc(at('view'))}</a><pre class="ab-json" hidden></pre></td></tr>`).join('')}</table></div>` : `<p class="muted">${esc(at('none'))}</p>`}</div>`;

  $('iGo').onclick = async () => {
    const r = await acall('POST', '/api/admin/beta/invites', { count: +$('iN').value, days: +$('iD').value, note: $('iNote').value });
    const lines = r.codes.map((c) => `${c}   ${location.origin}/beta?code=${c}`).join('\n');
    load(`<p class="muted">${esc(at('newCodes'))}</p><div class="ab-codes">${esc(lines)}</div>`);
  };
  const decide = async (action, ids) => { if (ids.length) { await acall('POST', '/api/admin/beta/applications', { action, userIds: ids }); load(); } };
  const picked = () => [...document.querySelectorAll('[data-app]:checked')].map((x) => x.dataset.app);
  for (const b of document.querySelectorAll('[data-acc]')) b.onclick = () => decide('accept', [b.dataset.acc]);
  for (const b of document.querySelectorAll('[data-ref]')) b.onclick = () => decide('refuse', [b.dataset.ref]);
  if ($('accSel')) { $('accSel').onclick = () => decide('accept', picked()); $('refSel').onclick = () => decide('refuse', picked()); }
  if ($('appAll')) $('appAll').onchange = (e) => document.querySelectorAll('[data-app]').forEach((x) => (x.checked = e.target.checked));
  $('slotsGo').onclick = async () => { await acall('PUT', '/api/admin/beta/settings', { autoAccept: +$('slots').value }); load(); };
  $('kGo').onclick = async () => {
    if (!confirm(at('keyConfirm'))) return;
    const r = await acall('POST', '/api/admin/beta/export-key');
    $('kOut').textContent = JSON.stringify({ url: location.origin, key: r.key });
  };
  for (const b of document.querySelectorAll('[data-rm]')) b.onclick = async () => {
    if (!confirm(at('removeConfirm', { n: b.dataset.n }))) return;
    await acall('DELETE', `/api/admin/beta/testers/${b.dataset.rm}`);
    load();
  };
  for (const tr of document.querySelectorAll('[data-fb]')) tr.querySelector('[data-save]').onclick = async (e) => {
    await acall('PATCH', `/api/admin/beta/feedback/${tr.dataset.fb}`, { status: tr.querySelector('[data-st]').value, reply: tr.querySelector('[data-reply]').value });
    e.target.textContent = at('saved');
  };
  for (const a of document.querySelectorAll('[data-cap]')) a.onclick = async (e) => {
    e.preventDefault();
    const pre = a.closest('td').querySelector('pre');
    if (!pre.hidden) { pre.hidden = true; return; }
    const c = await acall('GET', `/api/admin/beta/captures/${a.dataset.cap}`);
    pre.textContent = JSON.stringify(c, null, 1); pre.hidden = false;
  };
}
load();
