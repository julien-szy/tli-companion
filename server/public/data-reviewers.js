// « Devenir validateur » (/data) et demandes de validateur (/data/review › Admin). Chargé après data.js, dont il
// utilise les globales (ME, LANG, esc, call, msg, when, loginHref, $). Serveur : server/datahub-reviewers.js.
const RV = {
  en: {
    title: 'Reviewers', sub: 'Reviewers check the corrections sent by players before they change the data. Developers of Torchlight: Infinite tools and experienced players are welcome.',
    none: 'No reviewer listed yet.', become: 'Become a reviewer', loginTo: 'Log in to apply', youAre: 'You are a reviewer.', goReview: 'Check corrections', api: 'API for developers',
    formTitle: 'Apply to become a reviewer', discord: 'Discord name', discordPh: '', tool: 'Your tool or project (optional)', toolPh: 'TLI DPS calculator',
    toolUrl: 'Link to it (optional)', toolUrlPh: 'https://…', themes: 'What do you want to check?', why: 'Why you? Your experience with the game data',
    whyPh: '“I measured skill damage in game for my calculator”, “I play since season 1 and test every patch”…', dev: 'I develop a Torchlight: Infinite tool',
    send: 'Send my request', save: 'Save', cancel: 'Cancel my request', close: 'Close', edit: 'Edit', sure: 'Cancel your request?',
    mine: 'Your request', sentOn: 'sent {d}', st: { pending: 'waiting for an admin', accepted: 'accepted', refused: 'refused', cancelled: 'cancelled' },
    again: 'Apply again', publicNote: 'If accepted, your account name and your tool (with its link) are shown in the public list of reviewers.',
    th: { skills: 'Skills', gear: 'Gear', heroes: 'Heroes', talents: 'Talents', enemies: 'Enemies', all: 'Everything' },
    admTitle: 'Reviewer requests', admNone: 'No request waiting.', admDone: 'Decided', admPending: 'Waiting', reqN: '{n} reviewer request(s) waiting',
    accept: 'Accept', refuse: 'Refuse', comment: 'Comment (required to refuse, shown to the requester)', devYes: 'develops a TLI tool',
    already: 'already a reviewer', decidedBy: '{st} by {by} · {d}', grants: 'Accepting makes the account a reviewer of all tables (rights are not split by theme yet).',
  },
  fr: {
    title: 'Validateurs', sub: 'Les validateurs vérifient les corrections envoyées par les joueurs avant qu’elles changent les données. Les développeurs d’outils Torchlight: Infinite et les joueurs expérimentés sont les bienvenus.',
    none: 'Aucun validateur listé pour l’instant.', become: 'Devenir validateur', loginTo: 'Connecte-toi pour postuler', youAre: 'Tu es validateur.', goReview: 'Vérifier les corrections', api: 'API pour les développeurs',
    formTitle: 'Postuler pour devenir validateur', discord: 'Nom Discord', discordPh: '', tool: 'Ton outil ou projet (facultatif)', toolPh: 'Calculateur DPS TLI',
    toolUrl: 'Son lien (facultatif)', toolUrlPh: 'https://…', themes: 'Que veux-tu vérifier ?', why: 'Pourquoi toi ? Ton expérience des données du jeu',
    whyPh: '« J’ai mesuré les dégâts des compétences en jeu pour mon calculateur », « Je joue depuis la saison 1 et je teste chaque patch »…', dev: 'Je développe un outil pour Torchlight: Infinite',
    send: 'Envoyer ma demande', save: 'Enregistrer', cancel: 'Annuler ma demande', close: 'Fermer', edit: 'Modifier', sure: 'Annuler ta demande ?',
    mine: 'Ta demande', sentOn: 'envoyée le {d}', st: { pending: 'en attente d’un admin', accepted: 'acceptée', refused: 'refusée', cancelled: 'annulée' },
    again: 'Postuler à nouveau', publicNote: 'Si tu es accepté, le nom de ton compte et ton outil (avec son lien) apparaissent dans la liste publique des validateurs.',
    th: { skills: 'Compétences', gear: 'Équipement', heroes: 'Héros', talents: 'Talents', enemies: 'Ennemis', all: 'Tout' },
    admTitle: 'Demandes de validateur', admNone: 'Aucune demande en attente.', admDone: 'Décidées', admPending: 'En attente', reqN: '{n} demande(s) de validateur en attente',
    accept: 'Accepter', refuse: 'Refuser', comment: 'Commentaire (obligatoire pour refuser, montré au demandeur)', devYes: 'développe un outil TLI',
    already: 'déjà validateur', decidedBy: '{st} par {by} · {d}', grants: 'Accepter rend le compte validateur de toutes les tables (les droits ne sont pas encore séparés par thème).',
  },
};
const RVL = RV[LANG] || RV.en;
const rt = (k, v) => String(RVL[k] ?? RV.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const rvSt = (s) => (RVL.st || RV.en.st)[s] || s;
const rvTh = (t) => (RVL.th || RV.en.th)[t] || t;
const RV_THEMES = ['skills', 'gear', 'heroes', 'talents', 'enemies', 'all'];
const rvTool = (r) => (r.tool || r.toolUrl ? (/^https?:\/\//.test(r.toolUrl || '') ? `<a href="${esc(r.toolUrl)}" target="_blank" rel="noopener nofollow ugc">${esc(r.tool || r.toolUrl)}</a>` : esc(r.tool)) : '');

// ---------- /data : bouton, formulaire, statut, liste publique ----------
async function dhReviewersHome() {
  const head = document.querySelector('.pagehead');
  if (head && !$('rvJump')) head.insertAdjacentHTML('beforeend', `<p id="rvJump"><a class="btn small" href="#reviewers">🛡️ ${esc(ME.validator ? rt('title') : rt('become'))}</a>${ME.validator ? ` <a class="btn small" href="/api#data">🔧 ${esc(rt('api'))}</a>` : ''}</p>`);
  const card = document.createElement('section');
  card.className = 'card dh-rv';
  card.id = 'reviewers';
  const contrib = $('contrib');
  if (contrib) contrib.before(card); else root.appendChild(card);
  card.innerHTML = `<h2>🛡️ ${esc(rt('title'))}</h2><p class="muted">${esc(rt('sub'))}</p><div id="rvPublic"></div><div id="rvMine"></div>`;
  try {
    const { reviewers } = await call('GET', '/api/datahub/reviewers');
    $('rvPublic').innerHTML = reviewers.length ? `<ul class="dh-rvlist">${reviewers.map((r) => `<li><b>${esc(r.name)}</b>${r.tool || r.toolUrl ? ` — ${rvTool(r)}` : ''}</li>`).join('')}</ul>` : `<p class="muted small">${esc(rt('none'))}</p>`;
  } catch (e) { msg($('rvPublic'), false, e.message); }
  rvRenderMine();
}
async function rvRenderMine(openForm) {
  const box = $('rvMine');
  if (!box) return;
  if (!ME.user) { box.innerHTML = `<a class="btn primary" href="${loginHref()}">${esc(rt('loginTo'))}</a>`; return; }
  let me;
  try { me = await call('GET', '/api/datahub/reviewer-requests/mine'); } catch (e) { msg(box, false, e.message); return; }
  const r = me.request;
  const adm = me.pendingCount ? `<p><a class="btn small" href="/data/review#rvReq">${esc(rt('reqN', { n: me.pendingCount }))}</a></p>` : '';
  if (me.reviewer) { box.innerHTML = `<p>✅ ${esc(rt('youAre'))} <a href="/data/review">${esc(rt('goReview'))}</a> · <a href="/api#data">${esc(rt('api'))}</a></p>${adm}`; return; }
  const status = r ? `<div class="dh-rvme"><div><b>${esc(rt('mine'))}</b> <span class="dh-st ${r.status === 'refused' ? 'rejected' : esc(r.status)}">${esc(rvSt(r.status))}</span>
      <span class="muted small">${esc(rt('sentOn', { d: when(r.createdAt) }))}</span></div>
      <div class="small">${r.themes.map((t) => esc(rvTh(t))).join(', ')}${r.tool || r.toolUrl ? ` · ${rvTool(r)}` : ''}</div>
      ${r.comment ? `<div class="small">💬 ${esc(r.comment)}</div>` : ''}
      ${r.status === 'pending' && !openForm ? `<div class="dh-actions"><button class="btn small" id="rvEdit">${esc(rt('edit'))}</button><button class="btn small danger" id="rvCancel">${esc(rt('cancel'))}</button></div>` : ''}</div>` : '';
  const pending = r && r.status === 'pending';
  box.innerHTML = `${adm}${status}${openForm ? rvForm(pending ? r : null) : pending ? '' : `<button class="btn primary" id="rvOpen">${esc(r ? rt('again') : rt('become'))}</button>`}<div id="rvOut"></div>`;
  if ($('rvOpen')) $('rvOpen').onclick = () => rvRenderMine(true);
  if ($('rvEdit')) $('rvEdit').onclick = () => rvRenderMine(true);
  if ($('rvCancel')) $('rvCancel').onclick = async () => { if (!confirm(rt('sure'))) return; try { await call('POST', '/api/datahub/reviewer-requests/mine/cancel'); rvRenderMine(); } catch (e) { msg($('rvOut'), false, e.message); } };
  const f = $('rvForm');
  if (!f) return;
  const all = f.querySelector('input[value=all]');
  const sync = () => f.querySelectorAll('input[name=th]:not([value=all])').forEach((c) => { c.disabled = all.checked; });
  all.onchange = sync;
  sync();
  $('rvClose').onclick = () => rvRenderMine();
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const body = { discord: f.discord.value, tool: f.tool.value, toolUrl: f.toolUrl.value, why: f.why.value, dev: f.dev.checked,
      themes: all.checked ? ['all'] : [...f.querySelectorAll('input[name=th]:checked')].map((c) => c.value) };
    try { await call(pending ? 'PUT' : 'POST', pending ? '/api/datahub/reviewer-requests/mine' : '/api/datahub/reviewer-requests', body); rvRenderMine(); } catch (e) { msg($('rvOut'), false, e.message); }
  };
}
function rvForm(r) {
  const v = r || { discord: '', tool: '', toolUrl: '', why: '', themes: [], dev: false };
  return `<form id="rvForm" class="dh-form"><h3>${esc(rt('formTitle'))}</h3>
    <label>${esc(rt('discord'))}<input type="text" name="discord" required maxlength="60" value="${esc(v.discord)}" placeholder="${esc(rt('discordPh'))}"></label>
    <div class="dh-rvrow"><label>${esc(rt('tool'))}<input type="text" name="tool" maxlength="80" value="${esc(v.tool || '')}" placeholder="${esc(rt('toolPh'))}"></label>
      <label>${esc(rt('toolUrl'))}<input type="url" name="toolUrl" maxlength="300" value="${esc(v.toolUrl || '')}" placeholder="${esc(rt('toolUrlPh'))}"></label></div>
    <fieldset class="dh-kinds"><legend>${esc(rt('themes'))}</legend><div class="dh-rvthemes">${RV_THEMES.map((t) => `<label><input type="checkbox" name="th" value="${t}"${v.themes.includes(t) ? ' checked' : ''}> ${esc(rvTh(t))}</label>`).join('')}</div></fieldset>
    <label>${esc(rt('why'))}<textarea name="why" required maxlength="1500" placeholder="${esc(rt('whyPh'))}">${esc(v.why)}</textarea></label>
    <label class="dh-rvcheck"><input type="checkbox" name="dev"${v.dev ? ' checked' : ''}> ${esc(rt('dev'))}</label>
    <p class="small muted">${esc(rt('publicNote'))}</p>
    <div class="dh-actions"><button class="btn primary" type="submit">${esc(r ? rt('save') : rt('send'))}</button><button class="btn" type="button" id="rvClose">${esc(rt('close'))}</button></div></form>`;
}

// ---------- /data/review › Admin : demandes en attente, accepter / refuser ----------
let rvAdmTab = 'pending';
let rvScrolled = false;
async function dhReviewersAdmin(adminBox) {
  let card = $('rvReq');
  if (!card) {
    card = document.createElement('div');
    card.className = 'card';
    card.id = 'rvReq';
    const h2 = adminBox.querySelector('h2');
    if (h2) h2.after(card); else adminBox.prepend(card);
  }
  let data;
  try { data = await call('GET', `/api/datahub/reviewer-requests${rvAdmTab === 'done' ? '?status=done' : ''}`); } catch (e) { msg(card, false, e.message); return; }
  // Compteur visible en haut de /data/review.
  const head = document.querySelector('.pagehead');
  if (head) {
    let b = $('rvReqBadge');
    if (!b) { b = document.createElement('p'); b.id = 'rvReqBadge'; head.appendChild(b); }
    b.innerHTML = data.pendingCount ? `<a class="btn small primary" href="#rvReq">🛡️ ${esc(rt('reqN', { n: data.pendingCount }))}</a>` : '';
  }
  const item = (r) => `<div class="dh-rvreq" data-rq="${r.id}"><div><b>${esc(r.name || '?')}</b> <span class="muted small dh-mono">${esc(r.userId)}</span>
      ${r.status === 'pending' ? '' : `<span class="dh-st ${r.status === 'refused' ? 'rejected' : esc(r.status)}">${esc(rvSt(r.status))}</span>`}${r.reviewer && r.status === 'pending' ? ` <span class="dh-st accepted">${esc(rt('already'))}</span>` : ''}</div>
    <dl class="dh-dl small"><dt>${esc(rt('discord'))}</dt><dd>${esc(r.discord)}</dd>
      ${r.tool || r.toolUrl ? `<dt>${esc(rt('tool'))}</dt><dd>${rvTool(r)}${r.toolUrl ? ` <span class="muted">${esc(r.toolUrl)}</span>` : ''}</dd>` : ''}
      <dt>${esc(rt('themes'))}</dt><dd>${r.themes.map((t) => esc(rvTh(t))).join(', ')}${r.dev ? ` · 🛠️ ${esc(rt('devYes'))}` : ''}</dd>
      <dt>${esc(rt('why'))}</dt><dd class="dh-rvwhy">${esc(r.why)}</dd></dl>
    <div class="muted small">${esc(rt('sentOn', { d: when(r.createdAt) }))}${r.decidedAt ? ` · ${esc(rt('decidedBy', { st: rvSt(r.status), by: r.decidedBy || '?', d: when(r.decidedAt) }))}` : ''}${r.comment ? ` · 💬 ${esc(r.comment)}` : ''}</div>
    ${r.status === 'pending' ? `<div class="dh-actions"><input type="text" data-rcm maxlength="500" placeholder="${esc(rt('comment'))}">
      <button class="btn small primary" data-rd="accept">${esc(rt('accept'))}</button><button class="btn small danger" data-rd="refuse">${esc(rt('refuse'))}</button></div><div data-rout></div>` : ''}</div>`;
  card.innerHTML = `<h3>🛡️ ${esc(rt('admTitle'))}${data.pendingCount ? ` <span class="dh-st pending">${esc(data.pendingCount)}</span>` : ''}</h3>
    <div class="seg"><button data-rtab="pending" class="${rvAdmTab === 'pending' ? 'on' : ''}">${esc(rt('admPending'))}</button><button data-rtab="done" class="${rvAdmTab === 'done' ? 'on' : ''}">${esc(rt('admDone'))}</button></div>
    ${rvAdmTab === 'pending' ? `<p class="small muted">${esc(rt('grants'))}</p>` : ''}
    ${data.requests.length ? data.requests.map(item).join('') : `<p class="muted">${esc(rt('admNone'))}</p>`}`;
  card.querySelectorAll('[data-rtab]').forEach((b) => (b.onclick = () => { rvAdmTab = b.dataset.rtab; dhReviewersAdmin(adminBox); }));
  card.querySelectorAll('[data-rq]').forEach((el) => el.querySelectorAll('[data-rd]').forEach((b) => (b.onclick = async () => {
    try {
      await call('POST', `/api/datahub/reviewer-requests/${el.dataset.rq}/decide`, { decision: b.dataset.rd, comment: el.querySelector('[data-rcm]').value });
      if (b.dataset.rd === 'accept' && typeof renderAdmin === 'function') renderAdmin(); // la liste des validateurs change
      else dhReviewersAdmin(adminBox);
    } catch (e) { msg(el.querySelector('[data-rout]'), false, e.message); }
  })));
  if (location.hash === '#rvReq' && !rvScrolled) { rvScrolled = true; card.scrollIntoView(); }
}
