// Admin des clés d'outils (API des prix en écriture, voir server/priceTools.js) : demandes à accepter ou refuser,
// clés à révoquer, observations d'une clé à mettre de côté (ou à remettre). Réservé aux admins (tob-access.json).
const AK = {
  en: {
    title: 'API keys admin', denied: 'Admins only.', help: 'Tools that send prices to /api/public/v1/prices. A key counts as one player per item; tools together weigh at most half the app players. Setting a key aside removes all its prices from the shared prices at once (reversible).',
    pending: 'Requests to review', others: 'Keys', none: 'Nothing yet.', tool: 'Tool', by: 'Account', contact: 'Discord', sends: 'Will send', status: 'Status', key: 'Key', obs: 'Observations', lastUsed: 'Last sent',
    accept: 'Accept', refuse: 'Refuse', revoke: 'Revoke', ignore: 'Set its prices aside', unignore: 'Count its prices again', ignored: 'prices set aside',
    revokeConfirm: 'Revoke the key of {n}? It stops working at once.', ignoreConfirm: 'Remove every price sent by {n} from the shared prices?',
    counted: 'counted', stored: 'kept (affixes)', outlier: 'rejected (far off)',
  },
  fr: {
    title: 'Admin des clés API', denied: 'Réservé aux admins.', help: 'Outils qui envoient des prix à /api/public/v1/prices. Une clé compte comme un joueur par objet ; les outils ensemble pèsent au plus la moitié des joueurs de l\'app. Mettre une clé de côté retire d\'un coup tous ses prix des prix communs (réversible).',
    pending: 'Demandes à regarder', others: 'Clés', none: 'Rien pour l\'instant.', tool: 'Outil', by: 'Compte', contact: 'Discord', sends: 'Enverra', status: 'Statut', key: 'Clé', obs: 'Observations', lastUsed: 'Dernier envoi',
    accept: 'Accepter', refuse: 'Refuser', revoke: 'Révoquer', ignore: 'Mettre ses prix de côté', unignore: 'Recompter ses prix', ignored: 'prix mis de côté',
    revokeConfirm: 'Révoquer la clé de {n} ? Elle ne marche plus tout de suite.', ignoreConfirm: 'Retirer des prix communs tous les prix envoyés par {n} ?',
    counted: 'comptées', stored: 'gardées (affixes)', outlier: 'refusées (aberrantes)',
  },
};
const at = (k, v) => String((AK[LANG] || AK.en)[k] || AK.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const acall = async (method, url, body) => {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};
document.title = `TLI Companion — ${at('title')}`;
const dt = (ts) => (ts ? new Date(ts).toLocaleString(LOCALE) : '–');

function table(keys) {
  if (!keys.length) return `<p class="muted">${esc(at('none'))}</p>`;
  const btn = (k, action, cls = '') => `<button class="btn ${cls}" data-id="${k.id}" data-act="${action}" data-n="${esc(k.tool)}">${esc(at(action))}</button>`;
  return `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('tool'))}</th><th>${esc(at('by'))}</th><th>${esc(at('sends'))}</th><th>${esc(at('status'))}</th><th>${esc(at('obs'))}</th><th></th></tr>
    ${keys.map((k) => `<tr>
      <td><b>${esc(k.tool)}</b><div><a href="${esc(k.url)}" target="_blank" rel="noopener noreferrer">${esc(k.url)}</a></div><div class="muted">${esc(at('contact'))} : ${esc(k.contact)}</div></td>
      <td>${esc(k.user || '–')}<div class="muted">${esc(dt(k.createdAt))}</div></td>
      <td style="max-width:320px">${esc(k.sends)}</td>
      <td><b>${esc(k.status)}</b>${k.ignored ? `<div class="neg">${esc(at('ignored'))}</div>` : ''}${k.keyHint ? `<div class="muted">${esc(at('key'))} : <code>${esc(k.keyHint)}…</code></div>` : ''}<div class="muted">${esc(at('lastUsed'))} : ${esc(dt(k.lastUsed))}</div></td>
      <td>${['counted', 'stored', 'outlier'].map((s) => `${k.observations[s] || 0} ${esc(at(s))}`).join('<br>')}</td>
      <td>${k.status === 'pending' ? btn(k, 'accept') + ' ' + btn(k, 'refuse', 'danger') : ''}${k.status === 'active' ? btn(k, 'revoke', 'danger') : ''}
        ${k.status !== 'pending' && k.status !== 'refused' ? (k.ignored ? btn(k, 'unignore') : btn(k, 'ignore', 'danger')) : ''}</td></tr>`).join('')}</table></div>`;
}
async function load() {
  let d;
  try { d = await acall('GET', '/api/admin/apikeys'); } catch (e) { $('content').innerHTML = `<div class="empty">${esc(e.status === 403 || e.status === 401 ? at('denied') : e.message)}</div>`; return; }
  const pending = d.keys.filter((k) => k.status === 'pending');
  const others = d.keys.filter((k) => k.status !== 'pending');
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(at('title'))}</h1></div>
    <div class="card"><p class="muted">${esc(at('help'))}</p></div>
    <div class="card"><h2>${esc(at('pending'))} (${pending.length})</h2>${table(pending)}</div>
    <div class="card"><h2>${esc(at('others'))} (${others.length})</h2>${table(others)}</div>`;
  for (const b of document.querySelectorAll('[data-act]')) b.onclick = async () => {
    const act = b.dataset.act;
    if (act === 'revoke' && !confirm(at('revokeConfirm', { n: b.dataset.n }))) return;
    if (act === 'ignore' && !confirm(at('ignoreConfirm', { n: b.dataset.n }))) return;
    try { await acall('POST', `/api/admin/apikeys/${b.dataset.id}`, { action: act }); } catch (e) { alert(e.message); }
    load();
  };
}
load();
