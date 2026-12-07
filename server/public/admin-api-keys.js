// Admin des clés d'outils (une clé pour les deux API : prix en écriture, données du jeu ; voir server/priceTools.js) : demandes à accepter ou refuser,
// clés à révoquer, droits de chaque clé à cocher (prix, données du jeu…), observations d'une clé à mettre de côté (ou à remettre). Réservé aux admins (tob-access.json).
const AK = {
  en: {
    title: 'API keys admin', denied: 'Admins only.', help: 'Tools that send prices to /api/public/v1/prices, or read game data (/api/data/v1) with a key (higher rate limit). A key counts as one player per item, or more if you give it a weight (trusted tool gathering many players); tools together stay capped by the app players. Setting a key aside removes all its prices from the shared prices at once (reversible).',
    pending: 'Requests to review', others: 'Keys', none: 'Nothing yet.', tool: 'Tool', by: 'Account', contact: 'Discord', sends: 'Will send', status: 'Status', key: 'Key', obs: 'Observations', lastUsed: 'Last sent',
    accept: 'Accept', refuse: 'Refuse', revoke: 'Revoke', ignore: 'Set its prices aside', unignore: 'Count its prices again', ignored: 'prices set aside',
    revokeConfirm: 'Revoke the key of {n}? It stops working at once.', ignoreConfirm: 'Remove every price sent by {n} from the shared prices?',
    counted: 'counted', stored: 'kept (affixes)', outlier: 'rejected (far off)',
    rights: 'Can send', rt: { prices: 'prices', data: 'game data' }, rightsHelp: 'saved at once; the tool keeps its key', weight: 'Weight', setWeight: 'Set', weightHelp: 'voices per price (1 to 10); tools together stay capped. 0 = unlimited: no cap, one voice per player of the tool (field player)', unlimited: 'unlimited', dataReq: 'Game data requests', dataUsed: 'last read',
  },
  fr: {
    title: 'Admin des clés API', denied: 'Réservé aux admins.', help: 'Outils qui envoient des prix à /api/public/v1/prices, ou lisent les données du jeu (/api/data/v1) avec une clé (limite plus haute). Une clé compte comme un joueur par objet, ou plus si tu lui donnes un poids (outil de confiance qui rassemble beaucoup de joueurs) ; les outils ensemble restent plafonnés par les joueurs de l\'app. Mettre une clé de côté retire d\'un coup tous ses prix des prix communs (réversible).',
    pending: 'Demandes à regarder', others: 'Clés', none: 'Rien pour l\'instant.', tool: 'Outil', by: 'Compte', contact: 'Discord', sends: 'Enverra', status: 'Statut', key: 'Clé', obs: 'Observations', lastUsed: 'Dernier envoi',
    accept: 'Accepter', refuse: 'Refuser', revoke: 'Révoquer', ignore: 'Mettre ses prix de côté', unignore: 'Recompter ses prix', ignored: 'prix mis de côté',
    revokeConfirm: 'Révoquer la clé de {n} ? Elle ne marche plus tout de suite.', ignoreConfirm: 'Retirer des prix communs tous les prix envoyés par {n} ?',
    counted: 'comptées', stored: 'gardées (affixes)', outlier: 'refusées (aberrantes)',
    rights: 'Peut envoyer', rt: { prices: 'prix', data: 'données du jeu' }, rightsHelp: 'enregistré tout de suite ; l\'outil garde sa clé', weight: 'Poids', setWeight: 'Régler', weightHelp: 'voix par prix (1 à 10) ; les outils ensemble restent plafonnés. 0 = illimité : pas de plafond, une voix par joueur de l\'outil (champ player)', unlimited: 'illimité', dataReq: 'Requêtes de données', dataUsed: 'dernière lecture',
  },
  ru: {
    title: 'Ключи API (админ)', denied: 'Только для админов.', help: 'Инструменты, которые отправляют цены в /api/public/v1/prices или читают игровые данные (/api/data/v1) с ключом. Ключ считается одним игроком на предмет, или больше, если задать ему вес (доверенный инструмент, собирающий цены многих игроков); инструменты вместе остаются ограничены игроками приложения. Отложить ключ — убрать сразу все его цены из общих цен (обратимо).',
    pending: 'Запросы на рассмотрение', others: 'Ключи', none: 'Пока ничего.', tool: 'Инструмент', by: 'Аккаунт', contact: 'Discord', sends: 'Описание', status: 'Статус', key: 'Ключ', obs: 'Наблюдения', lastUsed: 'Последняя отправка',
    accept: 'Принять', refuse: 'Отклонить', revoke: 'Отозвать', ignore: 'Отложить его цены', unignore: 'Снова учитывать цены', ignored: 'цены отложены',
    revokeConfirm: 'Отозвать ключ {n}? Он сразу перестанет работать.', ignoreConfirm: 'Убрать из общих цен все цены, отправленные {n}?',
    counted: 'учтено', stored: 'сохранено (аффиксы)', outlier: 'отклонено (далеко от медианы)',
    rights: 'Может отправлять', rt: { prices: 'цены', data: 'игровые данные' }, rightsHelp: 'сохраняется сразу; инструмент сохраняет свой ключ', weight: 'Вес', setWeight: 'Задать', weightHelp: 'голосов за цену (1–10); общий предел инструментов сохраняется. 0 = без предела: один голос на игрока инструмента (поле player)', unlimited: 'без предела', dataReq: 'Запросы данных', dataUsed: 'последнее чтение',
  },
  zh: {
    title: 'API 密钥（管理）', denied: '仅限管理员。', help: '向 /api/public/v1/prices 发送价格或用密钥读取游戏数据（/api/data/v1）的工具。每个密钥对每个物品算作一名玩家，设置权重后可算作多名（汇集许多玩家价格的可信工具）；所有工具合计仍受应用玩家数量限制。搁置一个密钥会立即把它的所有价格移出共享价格（可恢复）。',
    pending: '待审核的申请', others: '密钥', none: '暂无。', tool: '工具', by: '账号', contact: 'Discord', sends: '说明', status: '状态', key: '密钥', obs: '价格记录', lastUsed: '最近发送',
    accept: '通过', refuse: '拒绝', revoke: '撤销', ignore: '搁置其价格', unignore: '重新计入其价格', ignored: '价格已搁置',
    revokeConfirm: '撤销 {n} 的密钥？它会立即失效。', ignoreConfirm: '把 {n} 发送的所有价格移出共享价格？',
    counted: '已计入', stored: '已保存（词缀）', outlier: '已拒绝（偏离过大）',
    rights: '可以发送', rt: { prices: '价格', data: '游戏数据' }, rightsHelp: '立即保存；工具无需更换密钥', weight: '权重', setWeight: '设置', weightHelp: '每个价格的票数（1 到 10）；所有工具合计仍有上限。0 = 不限：不设上限，工具的每名玩家一票（player 字段）', unlimited: '不限', dataReq: '数据请求', dataUsed: '最近读取',
  },
};
// Nom d'un droit (liste RIGHTS du serveur) : un droit sans traduction s'affiche avec son identifiant.
const rtt = (r) => ((AK[LANG] || AK.en).rt || AK.en.rt)[r] || AK.en.rt[r] || r;
let RIGHTS = ['prices', 'data'];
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
      <td style="max-width:320px"><div class="ak-rights"><b>${esc(at('rights'))} :</b> ${RIGHTS.map((r) => `<label style="white-space:nowrap;margin-right:10px"><input type="checkbox" data-right="${esc(r)}" data-key="${k.id}"${k.rights.includes(r) ? ' checked' : ''}> ${esc(rtt(r))}</label>`).join('')}<div class="muted">${esc(at('rightsHelp'))}</div></div>${esc(k.sends)}</td>
      <td><b>${esc(k.status)}</b>${k.ignored ? `<div class="neg">${esc(at('ignored'))}</div>` : ''}${k.keyHint ? `<div class="muted">${esc(at('key'))} : <code>${esc(k.keyHint)}…</code></div>` : ''}<div class="muted">${esc(at('lastUsed'))} : ${esc(dt(k.lastUsed))}</div></td>
      <td>${k.rights.includes('prices') && k.status !== 'pending' && k.status !== 'refused' ? `<div class="ak-w"><b>${esc(at('weight'))} : ${k.weight === 0 ? esc(at('unlimited')) : k.weight}</b> <input type="number" min="0" max="10" step="1" value="${k.weight}" data-w="${k.id}" style="width:56px"> <button class="btn" data-id="${k.id}" data-act="weight">${esc(at('setWeight'))}</button><div class="muted">${esc(at('weightHelp'))}</div></div>` : ''}${['counted', 'stored', 'outlier'].map((s) => `${k.observations[s] || 0} ${esc(at(s))}`).join('<br>')}${k.dataRequests ? `<div class="muted">${esc(at('dataReq'))} : ${k.dataRequests} · ${esc(at('dataUsed'))} ${esc(dt(k.dataUsed))}</div>` : ''}</td>
      <td>${k.status === 'pending' ? btn(k, 'accept') + ' ' + btn(k, 'refuse', 'danger') : ''}${k.status === 'active' ? btn(k, 'revoke', 'danger') : ''}
        ${k.status !== 'pending' && k.status !== 'refused' && (k.rights.includes('prices') || k.ignored || Object.keys(k.observations).length) ? (k.ignored ? btn(k, 'unignore') : btn(k, 'ignore', 'danger')) : ''}</td></tr>`).join('')}</table></div>`;
}
async function load() {
  let d;
  try { d = await acall('GET', '/api/admin/apikeys'); } catch (e) { $('content').innerHTML = `<div class="empty">${esc(e.status === 403 || e.status === 401 ? at('denied') : e.message)}</div>`; return; }
  if (Array.isArray(d.rights)) RIGHTS = d.rights;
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
    const body = { action: act };
    if (act === 'weight') body.value = Number(document.querySelector(`[data-w="${b.dataset.id}"]`).value);
    try { await acall('POST', `/api/admin/apikeys/${b.dataset.id}`, body); } catch (e) { alert(e.message); }
    load();
  };
  // Une case par droit : enregistrée tout de suite (le poids s'affiche quand la clé a le droit prices).
  for (const c of document.querySelectorAll('[data-right]')) c.onchange = async () => {
    c.disabled = true;
    try { await acall('POST', `/api/admin/apikeys/${c.dataset.key}`, { action: 'right', value: { right: c.dataset.right, on: c.checked } }); } catch (e) { c.checked = !c.checked; c.disabled = false; alert(e.message); return; }
    load();
  };
}
load();
