// Admin du programme bêta (comptes listés dans tob-access.json, voir server/accounts.js) : bêta ouverte (lien /beta),
// testeurs (accord de collecte ou non), retours (statut + réponse visible par le testeur), mesures reçues. Page interne : français / anglais.
const AB = {
  en: {
    title: 'Beta admin', denied: 'Admins only.',
    open: 'Open beta', openHelp: 'Anyone signed in joins by accepting that the app sends their measurements (required). Signed up without that consent: no access until they accept.', consent: 'Status', consentYes: 'tester', consentNo: 'waiting for consent', app: 'App linked', appYes: 'yes', appNo: 'no',
    hookOn: 'Discord notifications: on (one message per minute at most, grouped)', hookOff: 'Discord notifications: off (no webhook configured on the server)', applyLink: 'Link to post on Discord', discord: 'Discord', testers: 'Testers', name: 'Pseudo', since: 'Since',
    caps: 'Measurements', last: 'Last', fb: 'Feedback', remove: 'Remove', removeConfirm: 'Remove {n} from the beta and delete their beta data?',
    feedback: 'Feedback', status: 'Status', reply: 'Reply', save: 'Save', saved: 'Saved', captures: 'Latest measurements', view: 'View',
    export: 'Export JSON', none: 'Nothing yet.',
  },
  fr: {
    title: 'Admin bêta', denied: 'Réservé aux admins.',
    open: 'Bêta ouverte', openHelp: 'Tout compte connecté rejoint en acceptant que l\'app envoie ses mesures (obligatoire). Inscrit sans cet accord : pas d\'accès tant qu\'il n\'a pas accepté.', consent: 'Statut', consentYes: 'testeur', consentNo: 'attend l\'accord', app: 'App reliée', appYes: 'oui', appNo: 'non',
    hookOn: 'Notifications Discord : actives (au plus un message par minute, groupé)', hookOff: 'Notifications Discord : inactives (aucun webhook configuré sur le serveur)', applyLink: 'Lien à poster sur Discord', discord: 'Discord', testers: 'Testeurs', name: 'Pseudo', since: 'Depuis',
    caps: 'Mesures', last: 'Dernière', fb: 'Retours', remove: 'Retirer', removeConfirm: 'Retirer {n} de la bêta et effacer ses données bêta ?',
    feedback: 'Retours', status: 'Statut', reply: 'Réponse', save: 'Enregistrer', saved: 'Enregistré', captures: 'Dernières mesures', view: 'Voir',
    export: 'Exporter en JSON', none: 'Rien pour l\'instant.',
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

async function load() {
  let d;
  try { d = await acall('GET', '/api/admin/beta'); } catch (e) { $('content').innerHTML = `<div class="empty">${esc(e.status === 403 || e.status === 401 ? at('denied') : e.message)}</div>`; return; }
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(at('title'))}</h1></div>
    <div class="card"><h2>${esc(at('open'))}</h2><p class="muted">${esc(at('openHelp'))}</p>
      <p class="muted">${esc(at('applyLink'))} : <b class="ab-codes">${esc(location.origin)}/beta</b> · ${esc(d.settings.webhook ? at('hookOn') : at('hookOff'))}</p></div>
    <div class="card"><h2>${esc(at('testers'))} (${d.testers.length})</h2>${d.testers.length ? `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('name'))}</th><th>${esc(at('discord'))}</th><th>${esc(at('since'))}</th><th>${esc(at('consent'))}</th><th>${esc(at('app'))}</th><th>${esc(at('caps'))}</th><th>${esc(at('last'))}</th><th>${esc(at('fb'))}</th><th></th></tr>
      ${d.testers.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.discord || '')}</td><td>${esc(dt(x.since))}</td><td>${esc(x.consentAt ? at('consentYes') : at('consentNo'))}</td><td>${esc(x.appLinked ? at('appYes') : at('appNo'))}</td><td>${x.captures}</td><td>${esc(dt(x.lastCapture))}</td><td>${x.feedback}</td>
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
