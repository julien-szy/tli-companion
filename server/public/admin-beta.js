// Admin du programme bêta (comptes listés dans tob-access.json, voir server/accounts.js) : bêta ouverte (lien /beta),
// testeurs (app reliée, dernière mesure), inscrits sans accord, retours (statut + réponse visible par le testeur), mesures reçues.
// Page interne : en / fr / ru / zh.
const AB = {
  en: {
    title: 'Beta admin', denied: 'Admins only.',
    open: 'Open beta', openHelp: 'Anyone signed in joins by accepting that the app sends their measurements (required). Signed up without that consent: no access until they accept.',
    hookOn: 'Discord notifications: on (one message per minute at most, grouped)', hookOff: 'Discord notifications: off (no webhook configured on the server)', applyLink: 'Link to post on Discord',
    testers: 'Testers', pending: 'Signed up without consent', pendingHelp: 'They joined before sending measurements was required: no access until they accept on /beta or in the app.',
    name: 'Pseudo', discord: 'Discord', since: 'Since', signedUp: 'Signed up', app: 'App linked', lastCap: 'Last measurement', yes: 'yes', no: 'no', linked: 'linked', notLinked: 'not linked',
    chars: 'Characters', charsHelp: 'Builds received from the app at login (last one)', caps: 'Measurements', fb: 'Feedback', remove: 'Remove', removeConfirm: 'Remove {n} from the beta and delete their beta data?',
    feedback: 'Feedback', status: 'Status', reply: 'Reply', save: 'Save', saved: 'Saved', captures: 'Latest measurements', view: 'View',
    export: 'Export JSON', none: 'Nothing yet.',
    keyTitle: 'Export key (automatic analysis)', keyHelp: 'Read-only key for scripts/beta-pull.js: it can only read the export. Shown once; creating a new one replaces the old one.',
    keyNew: 'Create a new export key', keyConfirm: 'Create a new export key? The current one will stop working.',
    anon: 'Anonymous contributors', anonHelp: '« Help TOB » in the app, without an account: an anonymous id per installation. Signing in later moves their measurements to the account.', anonId: 'Id',
  },
  fr: {
    title: 'Admin bêta', denied: 'Réservé aux admins.',
    open: 'Bêta ouverte', openHelp: 'Tout compte connecté rejoint en acceptant que l\'app envoie ses mesures (obligatoire). Inscrit sans cet accord : pas d\'accès tant qu\'il n\'a pas accepté.',
    hookOn: 'Notifications Discord : actives (au plus un message par minute, groupé)', hookOff: 'Notifications Discord : inactives (aucun webhook configuré sur le serveur)', applyLink: 'Lien à poster sur Discord',
    testers: 'Testeurs', pending: 'Inscrits sans accord', pendingHelp: 'Inscrits avant que l\'envoi des mesures soit obligatoire : pas d\'accès tant qu\'ils n\'ont pas accepté sur /beta ou dans l\'app.',
    name: 'Pseudo', discord: 'Discord', since: 'Depuis', signedUp: 'Inscrit le', app: 'App reliée', lastCap: 'Dernière mesure', yes: 'oui', no: 'non', linked: 'lié', notLinked: 'non lié',
    chars: 'Persos', charsHelp: 'Builds reçus de l\'app à la connexion (dernier)', caps: 'Mesures', fb: 'Retours', remove: 'Retirer', removeConfirm: 'Retirer {n} de la bêta et effacer ses données bêta ?',
    feedback: 'Retours', status: 'Statut', reply: 'Réponse', save: 'Enregistrer', saved: 'Enregistré', captures: 'Dernières mesures', view: 'Voir',
    export: 'Exporter en JSON', none: 'Rien pour l\'instant.',
    keyTitle: 'Clé d\'export (analyse automatique)', keyHelp: 'Clé en lecture seule pour scripts/beta-pull.js : elle ne sert qu\'à lire l\'export. Affichée une seule fois ; en créer une nouvelle remplace l\'ancienne.',
    keyNew: 'Créer une nouvelle clé d\'export', keyConfirm: 'Créer une nouvelle clé d\'export ? L\'actuelle ne marchera plus.',
    anon: 'Contributeurs anonymes', anonHelp: '« Aider le TOB » dans l\'app, sans compte : un identifiant anonyme par installation. Se connecter ensuite rattache leurs mesures au compte.', anonId: 'Id',
  },
  ru: {
    title: 'Админка беты', denied: 'Только для админов.',
    open: 'Открытая бета', openHelp: 'Любой вошедший аккаунт вступает, согласившись на отправку замеров приложением (обязательно). Без этого согласия доступа нет, пока не согласится.',
    hookOn: 'Уведомления в Discord: включены (не чаще одного сообщения в минуту, группами)', hookOff: 'Уведомления в Discord: выключены (на сервере нет webhook)', applyLink: 'Ссылка для Discord',
    testers: 'Тестеры', pending: 'Записались без согласия', pendingHelp: 'Записались до того, как отправка замеров стала обязательной: доступа нет, пока не согласятся на /beta или в приложении.',
    name: 'Ник', discord: 'Discord', since: 'С', signedUp: 'Записался', app: 'Приложение подключено', lastCap: 'Последний замер', yes: 'да', no: 'нет', linked: 'привязан', notLinked: 'не привязан',
    chars: 'Персонажи', charsHelp: 'Билды, полученные от приложения при входе (последний)', caps: 'Замеры', fb: 'Отзывы', remove: 'Убрать', removeConfirm: 'Убрать {n} из беты и удалить его бета-данные?',
    feedback: 'Отзывы', status: 'Статус', reply: 'Ответ', save: 'Сохранить', saved: 'Сохранено', captures: 'Последние замеры', view: 'Показать',
    export: 'Экспорт JSON', none: 'Пока ничего.',
    keyTitle: 'Ключ экспорта (автоанализ)', keyHelp: 'Ключ только для чтения для scripts/beta-pull.js: им можно только читать экспорт. Показывается один раз; новый ключ заменяет старый.',
    keyNew: 'Создать новый ключ экспорта', keyConfirm: 'Создать новый ключ экспорта? Текущий перестанет работать.',
    anon: 'Анонимные участники', anonHelp: '«Помочь TOB» в приложении, без аккаунта: анонимный id на установку. Вход позже переносит их замеры в аккаунт.', anonId: 'Id',
  },
  zh: {
    title: '测试管理', denied: '仅限管理员。',
    open: '公开测试', openHelp: '任何已登录账号同意应用发送数据（必需）即可加入。未同意的注册者在同意前没有访问权限。',
    hookOn: 'Discord 通知：已开启（每分钟最多一条，合并发送）', hookOff: 'Discord 通知：未开启（服务器未配置 webhook）', applyLink: '发到 Discord 的链接',
    testers: '测试玩家', pending: '未同意的注册者', pendingHelp: '在发送数据成为必需之前注册：在 /beta 或应用中同意之前没有访问权限。',
    name: '昵称', discord: 'Discord', since: '加入于', signedUp: '注册于', app: '应用已关联', lastCap: '最近数据', yes: '是', no: '否', linked: '已关联', notLinked: '未关联',
    chars: '角色', charsHelp: '登录时应用发送的构筑（最近一次）', caps: '数据', fb: '反馈', remove: '移除', removeConfirm: '将 {n} 移出测试并删除其测试数据？',
    feedback: '反馈', status: '状态', reply: '回复', save: '保存', saved: '已保存', captures: '最近数据', view: '查看',
    export: '导出 JSON', none: '暂无。',
    keyTitle: '导出密钥（自动分析）', keyHelp: '供 scripts/beta-pull.js 使用的只读密钥：只能读取导出。只显示一次；新建会替换旧密钥。',
    keyNew: '新建导出密钥', keyConfirm: '新建导出密钥？当前密钥将失效。',
    anon: '匿名贡献者', anonHelp: '应用中的“帮助 TOB”，无需账号：每次安装一个匿名 id。之后登录会把数据转到账号。', anonId: 'Id',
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
    <div class="card"><h2>${esc(at('testers'))} (${d.testers.length})</h2>${d.testers.length ? `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('name'))}</th><th>${esc(at('discord'))}</th><th>${esc(at('since'))}</th><th>${esc(at('app'))}</th><th>${esc(at('chars'))}</th><th>${esc(at('lastCap'))}</th><th>${esc(at('caps'))}</th><th>${esc(at('fb'))}</th><th></th></tr>
      ${d.testers.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.discord || '–')}</td><td>${esc(dt(x.since))}</td><td><b>${esc(x.appLinked ? at('yes') : at('no'))}</b></td><td title="${esc(at('charsHelp'))}">${x.chars || 0}${x.lastChar ? ` <span class="muted">(${esc(dt(x.lastChar))})</span>` : ''}</td><td>${esc(dt(x.lastCapture))}</td><td>${x.captures}</td><td>${x.feedback}</td>
        <td><button class="btn danger" data-rm="${esc(x.id)}" data-n="${esc(x.name)}">${esc(at('remove'))}</button></td></tr>`).join('')}</table></div>` : `<p class="muted">${esc(at('none'))}</p>`}</div>
    <div class="card"><h2>${esc(at('pending'))} (${(d.pending || []).length})</h2><p class="muted">${esc(at('pendingHelp'))}</p>${(d.pending || []).length ? `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('name'))}</th><th>${esc(at('signedUp'))}</th><th>${esc(at('discord'))}</th><th>${esc(at('app'))}</th><th></th></tr>
      ${d.pending.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(dt(x.since))}</td><td>${esc(x.discordLinked ? `${at('linked')} (${x.discord || '?'})` : at('notLinked'))}</td><td><b>${esc(x.appLinked ? at('yes') : at('no'))}</b></td>
        <td><button class="btn danger" data-rm="${esc(x.id)}" data-n="${esc(x.name)}">${esc(at('remove'))}</button></td></tr>`).join('')}</table></div>` : `<p class="muted">${esc(at('none'))}</p>`}</div>
    <div class="card"><h2>${esc(at('anon'))} (${d.anon.count})</h2><p class="muted">${esc(at('anonHelp'))}</p>
      <p>${esc(at('caps'))} : <b>${d.anon.captures}</b> · ${esc(at('lastCap'))} : <b>${esc(dt(d.anon.lastCapture))}</b></p>
      ${d.anon.list.length ? `<div class="ab-wrap"><table class="ab-t"><tr><th>${esc(at('anonId'))}</th><th>${esc(at('since'))}</th><th>${esc(at('chars'))}</th><th>${esc(at('lastCap'))}</th><th>${esc(at('caps'))}</th><th>App</th></tr>
      ${d.anon.list.map((x) => `<tr><td><code>${esc(x.id)}</code></td><td>${esc(dt(x.since))}</td><td title="${esc(at('charsHelp'))}">${x.chars || 0}${x.lastChar ? ` <span class="muted">(${esc(dt(x.lastChar))})</span>` : ''}</td><td>${esc(dt(x.lastCapture))}</td><td>${x.captures}</td><td>${esc(x.appVersion ? 'v' + x.appVersion : '')}</td></tr>`).join('')}</table></div>` : ''}</div>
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
