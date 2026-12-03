// Page /api : demande d'une clé d'outil (compte connecté) pour envoyer des prix, suivi des demandes, génération de
// la clé (affichée une seule fois). Côté serveur : priceTools.js.
const AK = {
  en: {
    title: 'Request a key to send prices', signin: 'Sign in to request a key', tool: 'Tool name', url: 'Link to the tool', contact: 'Discord contact',
    sends: 'What will your tool send? (which items, how often, where the prices come from)', send: 'Send the request', sent: 'Request sent: an admin will review it.',
    mine: 'Your requests', st: { pending: 'waiting for review', active: 'accepted', refused: 'refused', revoked: 'revoked' },
    gen: 'Generate my key', regen: 'Generate a new key', regenConfirm: 'Generate a new key? The current one will stop working at once.',
    once: 'Your key, shown only once: copy it now and keep it secret.', current: 'Current key', lastUsed: 'last used', never: 'never',
  },
  fr: {
    title: 'Demander une clé pour envoyer des prix', signin: 'Connecte-toi pour demander une clé', tool: "Nom de l'outil", url: "Lien vers l'outil", contact: 'Contact Discord',
    sends: "Qu'est-ce que ton outil enverra ? (quels objets, à quelle fréquence, d'où viennent les prix)", send: 'Envoyer la demande', sent: 'Demande envoyée : un admin va la regarder.',
    mine: 'Tes demandes', st: { pending: 'en attente', active: 'acceptée', refused: 'refusée', revoked: 'révoquée' },
    gen: 'Générer ma clé', regen: 'Générer une nouvelle clé', regenConfirm: "Générer une nouvelle clé ? L'actuelle ne marchera plus tout de suite.",
    once: 'Ta clé, affichée une seule fois : copie-la maintenant et garde-la secrète.', current: 'Clé actuelle', lastUsed: 'dernier envoi', never: 'jamais',
  },
};
const ak = (k) => (AK[LANG] || AK.en)[k] ?? AK.en[k];
async function akCall(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
}
function akRender(box, requests, flash) {
  const day = (ts) => (ts ? new Date(ts).toLocaleDateString(LOCALE) : ak('never'));
  box.innerHTML = `<h2>${esc(ak('title'))}</h2>
    ${requests.length ? `<h3 style="margin-top:10px">${esc(ak('mine'))}</h3><div class="tbl"><table>${requests.map((r) => `<tr>
      <td><b>${esc(r.tool)}</b><div class="muted">${esc(r.url)}</div></td>
      <td>${esc(ak('st')[r.status] || r.status)}${r.hasKey ? `<div class="muted">${esc(ak('current'))} : <code>${esc(r.keyHint)}…</code> · ${esc(ak('lastUsed'))} : ${esc(day(r.lastUsed))}</div>` : ''}</td>
      <td>${r.status === 'active' ? `<button class="btn" data-gen="${r.id}" data-has="${r.hasKey ? 1 : 0}">${esc(r.hasKey ? ak('regen') : ak('gen'))}</button>` : ''}</td></tr>`).join('')}</table></div>` : ''}
    <div id="akKey"></div>
    <form id="akForm" class="ak-form">
      <label>${esc(ak('tool'))}<input name="tool" maxlength="60" required></label>
      <label>${esc(ak('url'))}<input name="url" type="url" maxlength="200" required placeholder="https://"></label>
      <label>${esc(ak('contact'))}<input name="contact" maxlength="60" required></label>
      <label>${esc(ak('sends'))}<textarea name="sends" maxlength="1000" rows="3" required></textarea></label>
      <div><button class="btn" type="submit">${esc(ak('send'))}</button> <span id="akMsg" class="muted">${esc(flash || '')}</span></div>
    </form>`;
  box.querySelector('#akForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const d = await akCall('POST', '/api/apikeys', Object.fromEntries(f.entries()));
      akRender(box, d.requests, ak('sent'));
    } catch (err) { box.querySelector('#akMsg').textContent = err.message; }
  };
  for (const b of box.querySelectorAll('[data-gen]')) b.onclick = async () => {
    if (b.dataset.has === '1' && !confirm(ak('regenConfirm'))) return;
    try {
      const { key } = await akCall('POST', `/api/apikeys/${b.dataset.gen}/key`);
      const d = await akCall('GET', '/api/apikeys');
      akRender(box, d.requests);
      box.querySelector('#akKey').innerHTML = `<p class="credit">${esc(ak('once'))}<br><code style="user-select:all;word-break:break-all">${esc(key)}</code></p>`;
    } catch (err) { alert(err.message); }
  };
}
(async () => {
  const box = $('apiKeys');
  if (!box) return;
  try {
    const d = await akCall('GET', '/api/apikeys');
    akRender(box, d.requests);
  } catch (e) {
    box.innerHTML = `<h2>${esc(ak('title'))}</h2><p><a class="btn" href="/login?next=${encodeURIComponent('/api#keys')}">${esc(ak('signin'))}</a></p>`;
  }
})();
