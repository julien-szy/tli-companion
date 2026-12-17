// Page Bêta (ouverte) : rejoindre = accepter que l'app envoie ses mesures (obligatoire) ; inscrit sans accord : accepter
// pour garder l'accès ou quitter ; encart « installe l'app » tant qu'aucune app n'est reliée ; voir ce qui est envoyé, ses captures, ses retours (et les réponses), envoyer un retour, quitter la bêta
// (tout est effacé). Voir server/beta.js.
const B = {
  en: {
    title: 'Beta program', intro: 'The beta is open to everyone: you get the build planner (TOB) and the guides before everyone else, and in return your app sends your measurements so we can tune TOB to the game.',
    joinText: 'The beta is there to tune TOB to the game: the app sends your stat sheet, your training dummy sessions and your character at login. Never your chats, your trades or the rest of the log. You can leave whenever you want, everything is deleted.',
    consent: 'I agree that the app sends my measurements', join: 'Join and help', joined: 'Welcome to the beta! TOB and the guides are open to you.', needConsent: 'Tick the box: the beta needs your measurements.',
    pendingTitle: 'The beta now needs your measurements', pendingText: 'To keep access to TOB and the guides, accept that the app sends your measurements. Otherwise you lose your beta access (nothing else is deleted).',
    decline: 'No thanks, leave the beta', declined: 'You left the beta.',
    appTitle: 'Install the TLI Companion app and sign in', appText: 'It is the app that sends the measurements: without it, nothing can be sent. Install it, sign in with the same account (Settings › Account), and play as usual.',
    appBtn: 'Download the app', appOk: 'App linked: your measurements arrive. Thank you!',
    status: 'You are a beta tester since {d}.', appHow: 'In the app: Settings › Beta for test protocols, feedback and, optional, "Beta updates" for test versions.',
    signIn: 'Sign in (Google, Discord or Steam) to join the beta.', signInBtn: 'Sign in with Google', dSignIn: 'Sign in with Discord', sSignIn: 'Sign in with Steam',
    dTitle: 'Join the Discord for tests and feedback', dHelp: 'Optional: test protocols, news, and answers to your feedback are posted there.', dJoin: 'Join the Discord',
    sends: 'What the app sends (only while you are in the beta)',
    s1: 'The stat sheet of the Attributes tab (C key): names and numbers, each time you open it.',
    s2: 'Training dummy sessions: start and end time, the defense value shown by the game, the dummy\'s messages.',
    s3: 'Your character at each login (gear, skills, talents, pacts, slates), as for "Import from the app" in TOB.',
    s4: 'What you type in a test protocol (dummy damage counter, settings, note) and your feedback. The app version goes with each send.',
    never: 'What is never sent',
    n1: 'The rest of the game log, your chats, your trades, your email or real name.',
    who: 'Only you and the TLI Companion team can see this data. It stays until you leave the beta or delete your account (at most 600 measurements, the oldest go first).',
    tob: 'Open the planner (TOB)', guides: 'Guides',
    captures: 'My measurements', capNone: 'Nothing yet: open the Attributes tab or the training dummy with the app running.',
    kind_sheet: 'Stat sheet', kind_dummy: 'Dummy session', kind_run: 'Test protocol', view: 'View', hide: 'Hide', del: 'Delete',
    feedback: 'Send feedback', fbKind: 'Type', fb_bug: 'Bug', fb_gap: 'TOB / game gap', fb_idea: 'Idea', fbMsg: 'Message', fbCap: 'Linked measurement', fbCapNone: 'None',
    fbBuild: 'TOB build link or id (optional)', fbSend: 'Send', fbSent: 'Thanks! We read every message.',
    myFb: 'My feedback', fbNone: 'No feedback yet.', st_new: 'New', st_seen: 'Read', st_fixed: 'Fixed', st_wontfix: 'Not planned', reply: 'Reply',
    leave: 'Leave the beta and delete my data', leaveConfirm: 'Leave the beta? Your measurements and feedback are deleted and you lose access to TOB. Type LEAVE to confirm.',
    left: 'You left the beta. Your beta data has been deleted.', privacy: 'Privacy policy', counts: '{s} sheets, {d} dummy sessions, {r} tests',
  },
  fr: {
    title: 'Programme bêta', intro: 'La bêta est ouverte à tous : tu as le planificateur de builds (TOB) et les guides avant tout le monde, et en échange ton app envoie tes mesures pour qu\'on cale le TOB sur le jeu.',
    joinText: 'La bêta sert à caler le TOB sur le jeu : l\'app envoie ta fiche de stats, tes séances au mannequin et ton perso à la connexion. Jamais tes discussions, tes échanges ni le reste du log. Tu peux quitter quand tu veux, tout est effacé.',
    consent: 'J\'accepte que l\'app envoie mes mesures', join: 'Rejoindre et aider', joined: 'Bienvenue dans la bêta ! Le TOB et les guides te sont ouverts.', needConsent: 'Coche la case : la bêta a besoin de tes mesures.',
    pendingTitle: 'La bêta a maintenant besoin de tes mesures', pendingText: 'Pour garder l\'accès au TOB et aux guides, accepte que l\'app envoie tes mesures. Sinon tu perds ton accès bêta (rien d\'autre n\'est effacé).',
    decline: 'Non merci, quitter la bêta', declined: 'Tu as quitté la bêta.',
    appTitle: 'Installe l\'app TLI Companion et connecte-toi', appText: 'C\'est elle qui envoie les mesures : sans elle, rien ne peut partir. Installe-la, connecte-toi avec le même compte (Réglages › Compte) et joue comme d\'habitude.',
    appBtn: 'Télécharger l\'app', appOk: 'App reliée : tes mesures arrivent. Merci !',
    status: 'Tu es bêta-testeur depuis le {d}.', appHow: 'Dans l\'app : Réglages › Bêta pour les protocoles de test, les retours et, en option, « Mises à jour bêta » pour les versions de test.',
    signIn: 'Connecte-toi (Google, Discord ou Steam) pour rejoindre la bêta.', signInBtn: 'Se connecter avec Google', dSignIn: 'Se connecter avec Discord', sSignIn: 'Se connecter avec Steam',
    dTitle: 'Rejoins le Discord pour les tests et les retours', dHelp: 'Facultatif : on y poste les protocoles de test, les nouveautés et les réponses à tes retours.', dJoin: 'Rejoindre le Discord',
    sends: 'Ce que l\'app envoie (seulement pendant que tu es dans la bêta)',
    s1: 'La fiche de stats de l\'onglet Attributs (touche C) : noms et valeurs, à chaque ouverture.',
    s2: 'Les séances au mannequin : heure de début et de fin, la défense affichée par le jeu, les messages du mannequin.',
    s3: 'Ton personnage à chaque connexion (équipement, sorts, talents, pactes, tablettes), comme pour « Importer depuis l\'app » dans le TOB.',
    s4: 'Ce que tu tapes dans un protocole de test (compteur de dégâts du mannequin, réglages, remarque) et tes retours. La version de l\'app accompagne chaque envoi.',
    never: 'Ce qui n\'est jamais envoyé',
    n1: 'Le reste du log du jeu, tes discussions, tes échanges, ton email ou ton vrai nom.',
    who: 'Seuls toi et l\'équipe TLI Companion voyez ces données. Elles restent jusqu\'à ce que tu quittes la bêta ou supprimes ton compte (600 mesures au plus, les plus anciennes partent d\'abord).',
    tob: 'Ouvrir le planificateur (TOB)', guides: 'Guides',
    captures: 'Mes mesures', capNone: 'Rien pour l\'instant : ouvre l\'onglet Attributs ou le mannequin avec l\'app lancée.',
    kind_sheet: 'Fiche de stats', kind_dummy: 'Séance au mannequin', kind_run: 'Protocole de test', view: 'Voir', hide: 'Masquer', del: 'Supprimer',
    feedback: 'Envoyer un retour', fbKind: 'Type', fb_bug: 'Bug', fb_gap: 'Écart TOB / jeu', fb_idea: 'Idée', fbMsg: 'Message', fbCap: 'Mesure liée', fbCapNone: 'Aucune',
    fbBuild: 'Lien ou id du build TOB (facultatif)', fbSend: 'Envoyer', fbSent: 'Merci ! On lit chaque message.',
    myFb: 'Mes retours', fbNone: 'Pas encore de retour.', st_new: 'Nouveau', st_seen: 'Lu', st_fixed: 'Corrigé', st_wontfix: 'Pas prévu', reply: 'Réponse',
    leave: 'Quitter la bêta et supprimer mes données', leaveConfirm: 'Quitter la bêta ? Tes mesures et tes retours sont effacés et tu perds l\'accès au TOB. Tape LEAVE pour confirmer.',
    left: 'Tu as quitté la bêta. Tes données bêta ont été effacées.', privacy: 'Règles de confidentialité', counts: '{s} fiches, {d} séances au mannequin, {r} tests',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: 'Бета-программа', intro: 'Бета открыта для всех: ты раньше всех получаешь планировщик билдов (TOB) и гайды, а взамен приложение отправляет твои замеры, чтобы мы настроили TOB под игру.',
    joinText: 'Бета нужна, чтобы настроить TOB под игру: приложение отправляет твои характеристики, сессии у манекена и персонажа при входе. Никогда — твои чаты, обмены или остальной лог. Можно выйти когда угодно, всё будет удалено.',
    consent: 'Я согласен, что приложение отправляет мои замеры', join: 'Вступить и помочь', joined: 'Добро пожаловать в бету! TOB и гайды тебе открыты.', needConsent: 'Отметь галочку: бете нужны твои замеры.',
    pendingTitle: 'Теперь бете нужны твои замеры', pendingText: 'Чтобы сохранить доступ к TOB и гайдам, согласись на отправку замеров. Иначе ты потеряешь доступ к бете (больше ничего не удаляется).',
    decline: 'Нет, выйти из беты', declined: 'Ты вышел из беты.',
    appTitle: 'Установи приложение TLI Companion и войди', appText: 'Замеры отправляет именно приложение: без него ничего не уйдёт. Установи его, войди в тот же аккаунт (Настройки › Аккаунт) и играй как обычно.',
    appBtn: 'Скачать приложение', appOk: 'Приложение подключено: замеры приходят. Спасибо!',
    status: 'Ты бета-тестер с {d}.', appHow: 'В приложении: Настройки › Бета — тестовые протоколы, отзывы и, по желанию, «Бета-обновления» для тестовых версий.',
    signIn: 'Войди (Google, Discord или Steam), чтобы вступить в бету.', signInBtn: 'Войти через Google', dSignIn: 'Войти через Discord', sSignIn: 'Войти через Steam',
    dTitle: 'Вступи в Discord для тестов и отзывов', dHelp: 'Необязательно: там публикуются тестовые протоколы, новости и ответы на твои отзывы.', dJoin: 'Вступить в Discord',
    sends: 'Что отправляет приложение (только пока ты в бете)',
    s1: 'Характеристики со вкладки «Атрибуты» (клавиша C): названия и значения, при каждом открытии.',
    s2: 'Сессии у манекена: время начала и конца, значение защиты из игры, сообщения манекена.',
    s3: 'Твой персонаж при каждом входе (экипировка, навыки, таланты, пакты, скрижали), как для «Импорта из приложения» в TOB.',
    s4: 'То, что ты вводишь в тестовом протоколе (счётчик урона манекена, настройки, заметка), и твои отзывы. С каждой отправкой передаётся версия приложения.',
    never: 'Что никогда не отправляется',
    n1: 'Остальной лог игры, твои чаты, обмены, email или настоящее имя.',
    who: 'Эти данные видишь только ты и команда TLI Companion. Они хранятся, пока ты не выйдешь из беты или не удалишь аккаунт (не более 600 замеров, старые удаляются первыми).',
    tob: 'Открыть планировщик (TOB)', guides: 'Гайды',
    captures: 'Мои замеры', capNone: 'Пока ничего: открой вкладку «Атрибуты» или манекен при запущенном приложении.',
    kind_sheet: 'Характеристики', kind_dummy: 'Сессия у манекена', kind_run: 'Тестовый протокол', view: 'Показать', hide: 'Скрыть', del: 'Удалить',
    feedback: 'Отправить отзыв', fbKind: 'Тип', fb_bug: 'Ошибка', fb_gap: 'Расхождение TOB / игра', fb_idea: 'Идея', fbMsg: 'Сообщение', fbCap: 'Связанный замер', fbCapNone: 'Нет',
    fbBuild: 'Ссылка или id билда TOB (необязательно)', fbSend: 'Отправить', fbSent: 'Спасибо! Мы читаем каждое сообщение.',
    myFb: 'Мои отзывы', fbNone: 'Пока нет отзывов.', st_new: 'Новый', st_seen: 'Прочитан', st_fixed: 'Исправлено', st_wontfix: 'Не планируется', reply: 'Ответ',
    leave: 'Выйти из беты и удалить мои данные', leaveConfirm: 'Выйти из беты? Твои замеры и отзывы будут удалены, доступ к TOB пропадёт. Введи LEAVE для подтверждения.',
    left: 'Ты вышел из беты. Твои бета-данные удалены.', privacy: 'Политика конфиденциальности', counts: '{s} листов, {d} сессий у манекена, {r} тестов',
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: '测试计划', intro: '测试对所有人开放：你可以抢先使用构筑规划器（TOB）和攻略，作为交换，应用会发送你的数据，帮助我们按游戏校准 TOB。',
    joinText: '测试用于按游戏校准 TOB：应用会发送你的属性面板、训练木桩记录和登录时的角色。绝不发送你的聊天、交易或日志的其他部分。你可以随时退出，所有数据都会被删除。',
    consent: '我同意应用发送我的数据', join: '加入并帮助', joined: '欢迎加入测试！TOB 和攻略已向你开放。', needConsent: '请勾选：测试需要你的数据。',
    pendingTitle: '测试现在需要你的数据', pendingText: '要保留 TOB 和攻略的访问权限，请同意应用发送你的数据。否则你将失去测试资格（不会删除其他内容）。',
    decline: '不用了，退出测试', declined: '你已退出测试。',
    appTitle: '安装 TLI Companion 应用并登录', appText: '数据由应用发送：没有应用就无法发送任何内容。安装后用同一账号登录（设置 › 账号），然后照常游戏。',
    appBtn: '下载应用', appOk: '应用已关联：你的数据正在上传。谢谢！',
    status: '你自 {d} 起成为测试玩家。', appHow: '在应用中：设置 › 测试，可进行测试流程、反馈，并可选开启“测试版更新”以获取测试版本。',
    signIn: '登录（Google、Discord 或 Steam）以加入测试。', signInBtn: '使用 Google 登录', dSignIn: '使用 Discord 登录', sSignIn: '使用 Steam 登录',
    dTitle: '加入 Discord 参与测试和反馈', dHelp: '可选：测试流程、更新消息和对你反馈的回复都会发布在那里。', dJoin: '加入 Discord',
    sends: '应用发送的内容（仅在你参加测试期间）',
    s1: '属性页（C 键）的属性面板：每次打开时的名称与数值。',
    s2: '训练木桩记录：开始与结束时间、游戏显示的防御值、木桩提示信息。',
    s3: '每次登录时的角色（装备、技能、天赋、契约、石板），与 TOB 的“从应用导入”相同。',
    s4: '你在测试流程中填写的内容（木桩伤害统计、设置、备注）以及你的反馈。每次发送都会附带应用版本。',
    never: '绝不会发送的内容',
    n1: '游戏日志的其他部分、聊天、交易、邮箱或真实姓名。',
    who: '只有你和 TLI Companion 团队能看到这些数据。数据会保留到你退出测试或删除账号为止（最多 600 条，最旧的先删除）。',
    tob: '打开规划器（TOB）', guides: '攻略',
    captures: '我的数据', capNone: '暂无：在应用运行时打开属性页或训练木桩。',
    kind_sheet: '属性面板', kind_dummy: '木桩记录', kind_run: '测试流程', view: '查看', hide: '隐藏', del: '删除',
    feedback: '发送反馈', fbKind: '类型', fb_bug: '错误', fb_gap: 'TOB 与游戏的差异', fb_idea: '建议', fbMsg: '内容', fbCap: '关联数据', fbCapNone: '无',
    fbBuild: 'TOB 构筑链接或 id（可选）', fbSend: '发送', fbSent: '谢谢！每条消息我们都会阅读。',
    myFb: '我的反馈', fbNone: '暂无反馈。', st_new: '新', st_seen: '已读', st_fixed: '已修复', st_wontfix: '暂不处理', reply: '回复',
    leave: '退出测试并删除我的数据', leaveConfirm: '退出测试？你的数据和反馈将被删除，并失去 TOB 访问权限。输入 LEAVE 确认。',
    left: '你已退出测试，测试数据已删除。', privacy: '隐私政策', counts: '{s} 份属性面板，{d} 次木桩记录，{r} 次测试',
  },
};
const INVITE = 'https://discord.gg/QCX2XN6BCp';
const bt = (k, v) => String((B[LANG] || B.en)[k] || B.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const bcall = async (method, url, body) => {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};
// Icônes de l'interface (trait 1,8 px, voir docs/design/tokens.md).
const BT_IC = {
  yes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  no: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
};
document.title = `TLI Companion — ${bt('title')}`;
const head = (msg) => `<div class="pagehead"><h1>${esc(bt('title'))} <span class="soon">BETA</span></h1></div>${msg ? `<div class="panel acc-msg" role="status">${esc(msg)}</div>` : ''}`;
const whatSent = () => `<h2>${esc(bt('sends'))}</h2><ul class="bt-list bt-send">${['s1', 's2', 's3', 's4'].map((k) => `<li>${BT_IC.yes}<span class="grow">${esc(bt(k))}</span></li>`).join('')}</ul>
  <h2>${esc(bt('never'))}</h2><ul class="bt-list bt-never"><li>${BT_IC.no}<span class="grow">${esc(bt('n1'))}</span></li></ul>
  <p class="muted">${esc(bt('who'))} <a href="/privacy">${esc(bt('privacy'))}</a></p>`;

const discordCard = () => `<div class="panel"><h2>${esc(bt('dTitle'))}</h2><p class="muted">${esc(bt('dHelp'))}</p>
  <a class="btn dbtn" href="${INVITE}" target="_blank" rel="noopener">${esc(bt('dJoin'))}</a></div>`;

function signedOut() {
  $('content').innerHTML = `${head()}<div class="panel"><p>${esc(bt('intro'))}</p>
    <p>${esc(bt('signIn'))}</p><div class="acc-signin"><a class="btn primary big gbtn" href="/auth/google?next=/beta"><span class="g">G</span>${esc(bt('signInBtn'))}</a>
    <a class="btn big dbtn" href="/auth/discord?next=/beta">${esc(bt('dSignIn'))}</a>
    <a class="btn big sbtn" href="/auth/steam?next=/beta">${esc(bt('sSignIn'))}</a></div></div>${discordCard()}
    <div class="panel">${whatSent()}</div>`;
}

// Pas encore testeur (ou inscrit sans accord) : une case obligatoire et « Rejoindre et aider ».
function notBeta(state, msg) {
  const pending = !!state.pending;
  $('content').innerHTML = `${head(msg)}${pending ? `<div class="panel acc-msg"><b>${esc(bt('pendingTitle'))}</b><p>${esc(bt('pendingText'))}</p></div>` : `<div class="panel"><p>${esc(bt('intro'))}</p></div>`}
    <div class="panel bt-form"><p>${esc(bt('joinText'))}</p>
      <label class="bt-consent"><input type="checkbox" id="cOk"><span><b>${esc(bt('consent'))}</b></span></label>
      <div class="acc-row"><button class="btn primary big" id="bJoin">${esc(bt('join'))}</button>${pending ? `<button class="btn" id="bDecline">${esc(bt('decline'))}</button>` : ''}<span id="bMsg" class="muted"></span></div>
      <details><summary class="muted">${esc(bt('sends'))}</summary>${whatSent()}</details></div>${discordCard()}`;
  $('bJoin').onclick = async () => {
    if (!$('cOk').checked) { $('bMsg').textContent = bt('needConsent'); return; }
    try { await bcall('POST', '/api/beta/join', { consent: true }); load(bt('joined')); } catch (e) { $('bMsg').textContent = e.message; }
  };
  if ($('bDecline')) $('bDecline').onclick = async () => { await bcall('POST', '/api/me/beta/consent', { consent: false }); load(bt('declined')); };
}

// Sans l'app, rien ne peut partir : encart bien visible tant qu'aucune app n'est reliée au compte.
const appCard = (state) => (state.appLinked ? `<div class="panel"><p class="bt-ok">${BT_IC.yes}${esc(bt('appOk'))}</p></div>`
  : `<div class="panel acc-msg"><h2>${esc(bt('appTitle'))}</h2><p>${esc(bt('appText'))}</p><a class="btn primary big" href="/download">${esc(bt('appBtn'))}</a></div>`);

async function tester(state, msg) {
  const date = (ts) => new Date(ts).toLocaleString(LOCALE);
  const c = state.counts || {};
  const capLabel = (x) => `${bt('kind_' + x.kind)}${x.char ? ', ' + x.char : ''}${x.protocolId ? ', ' + x.protocolId : ''}`;
  $('content').innerHTML = `${head(msg)}${state.appLinked ? '' : appCard(state)}
    <div class="panel"><p>${esc(bt('status', { d: new Date(state.since).toLocaleDateString(LOCALE) }))}</p><p class="muted">${esc(bt('appHow'))}</p>
      ${typeof PAGES_OFF !== 'undefined' && PAGES_OFF ? '' : `<div class="acc-row"><a class="btn" href="/builds/">${esc(bt('tob'))}</a><a class="btn" href="/guides">${esc(bt('guides'))}</a></div>`}</div>
    ${state.appLinked ? appCard(state) : ''}${discordCard()}
    <div class="panel bt-form"><h2>${esc(bt('feedback'))}</h2>
      <label>${esc(bt('fbKind'))}<select id="fKind">${['gap', 'bug', 'idea'].map((k) => `<option value="${k}">${esc(bt('fb_' + k))}</option>`).join('')}</select></label>
      <label>${esc(bt('fbCap'))}<select id="fCap"><option value="">${esc(bt('fbCapNone'))}</option>${state.captures.map((x) => `<option value="${x.id}">${esc(date(x.at))} — ${esc(capLabel(x))}</option>`).join('')}</select></label>
      <label>${esc(bt('fbBuild'))}<input type="text" id="fBuild" maxlength="200"></label>
      <label>${esc(bt('fbMsg'))}<textarea id="fMsg" maxlength="4000" rows="5"></textarea></label>
      <div class="acc-row"><button class="btn primary" id="fSend">${esc(bt('fbSend'))}</button><span id="fOut" class="muted"></span></div></div>
    <div class="panel"><h2>${esc(bt('myFb'))}</h2>${state.feedback.length ? `<ul class="bt-list">${state.feedback.map((f) => `<li><span class="bt-tag">${esc(bt('fb_' + f.kind))}</span>
      <span class="grow">${esc(f.message)}${f.reply ? `<div class="bt-reply"><b>${esc(bt('reply'))} :</b> ${esc(f.reply)}</div>` : ''}</span>
      <span class="bt-tag">${esc(bt('st_' + f.status))}</span><span class="muted">${esc(date(f.createdAt))}</span></li>`).join('')}</ul>` : `<p class="muted">${esc(bt('fbNone'))}</p>`}</div>
    <div class="panel"><h2>${esc(bt('captures'))}</h2><p class="muted">${esc(bt('counts', { s: c.sheet || 0, d: c.dummy || 0, r: c.run || 0 }))}</p>
      ${state.captures.length ? `<ul class="bt-list">${state.captures.map((x) => `<li data-id="${x.id}"><span class="grow">${esc(capLabel(x))}<div class="muted">${esc(date(x.at))}${x.appVersion ? ', v' + esc(x.appVersion) : ''}</div><pre class="bt-json" hidden></pre></span>
        <button class="btn" data-view="${x.id}">${esc(bt('view'))}</button><button class="btn danger" data-del="${x.id}">${esc(bt('del'))}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(bt('capNone'))}</p>`}</div>
    <div class="panel">${whatSent()}<button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div>`;
  $('fSend').onclick = async () => {
    const build = ($('fBuild').value.match(/[\w-]{6,64}$/) || [''])[0];
    try {
      await bcall('POST', '/api/beta/feedback', { kind: $('fKind').value, message: $('fMsg').value, captureId: $('fCap').value ? +$('fCap').value : null, buildId: build || null });
      load(bt('fbSent'));
    } catch (e) { $('fOut').textContent = e.message; }
  };
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = async () => {
    const pre = b.closest('li').querySelector('pre');
    if (!pre.hidden) { pre.hidden = true; b.textContent = bt('view'); return; }
    const x = await bcall('GET', `/api/me/beta/captures/${b.dataset.view}`);
    pre.textContent = JSON.stringify(x.data, null, 1); pre.hidden = false; b.textContent = bt('hide');
  };
  for (const b of document.querySelectorAll('[data-del]')) b.onclick = async () => { await bcall('DELETE', `/api/me/beta/captures/${b.dataset.del}`); b.closest('li').remove(); };
  $('bLeave').onclick = async () => {
    if (prompt(bt('leaveConfirm')) !== 'LEAVE') return;
    await bcall('DELETE', '/api/me/beta');
    load(bt('left'));
  };
}

async function load(msg) {
  try {
    await bcall('GET', '/api/me');
  } catch (e) { if (e.status === 401 || e.status === 403) return signedOut(); $('content').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const state = await bcall('GET', '/api/me/beta');
  if (!state.beta) notBeta(state, msg); else tester(state, msg);
}
load();
