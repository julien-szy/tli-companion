// Page Bêta : entrer dans le programme (code d'invitation + accord), voir ce que l'app envoie, ses captures,
// ses retours (et les réponses), envoyer un retour, quitter la bêta (tout est effacé). Voir server/beta.js.
const B = {
  en: {
    dRequired: 'Joining our Discord is required', dStep: 'Step 1: connect your Discord account (we check that you are on the TLI Companion server).',
    dConnect: 'Connect Discord', dOk: 'Discord connected: {n} · member of the server ✓', dNotMember: 'You are not on the TLI Companion Discord server yet. Join it, then check again.',
    dJoin: 'Join the Discord', dRecheck: 'I joined, check again', dReauth: 'Please connect Discord again to check.', dSignIn: 'Sign in with Discord', dNeed: 'Connect your Discord first.',
    apply: 'Apply to the beta', applyIntro: 'Tell us a bit about you. We read every application; you will see the answer here and in the app.',
    aDiscord: 'Discord name', aClass: 'Main class / character', aTime: 'Play time (e.g. 15 h a week)', aPlan: 'What would you like to test?',
    aAgree: 'I agree that TLI Companion keeps this application (Discord name and answers) to review it. If I am accepted, I will still choose whether the app sends my game data.',
    aSend: 'Send my application', aNeedAgree: 'Tick the box to apply.', aNeedDiscord: 'Give your Discord name so we can reach you.',
    pending: 'Your application is pending: we will answer soon. You will see the answer here and in the app.', refused: 'Your application was not accepted this time. You can apply again in a few days.',
    accepted: 'You are accepted in the beta! One last step: choose whether the app may send your game data.', consentBtn: 'I agree, start sending', consentDone: 'Thanks! The app will now send your measurements.',
    orCode: 'Got an invitation code?', signInApply: 'Sign in with Google to apply.', tooSoon: 'You can apply again a few days after a refusal.', autoAccepted: 'You are in! Welcome to the beta.',
    title: 'Beta program', signIn: 'Sign in with Google to join the beta.', signInBtn: 'Sign in with Google',
    intro: 'Beta testers see the build planner (TOB) and the guides before everyone else. With your consent, the app sends the measurements we need to make TOB match the game, with nothing to send by hand.',
    sends: 'What the app sends (only while you are in the beta)',
    s1: 'The stat sheet of the Attributes tab (C key): names and numbers, each time you open it.',
    s2: 'Training dummy sessions: start and end time, the defense value shown by the game, the dummy\'s messages.',
    s3: 'Your character at each login (gear, skills, talents, pacts, slates), as for "Import from the app" in TOB.',
    s4: 'What you type in a test protocol (dummy damage counter, settings, note) and your feedback. The app version goes with each send.',
    never: 'What is never sent',
    n1: 'The rest of the game log, your chats, your trades, your email or real name.',
    who: 'Only you and the TLI Companion team can see this data. It stays until you leave the beta or delete your account (at most 600 measurements, the oldest go first).',
    code: 'Invitation code', codePh: 'ABCD-1234',
    consent: 'I agree that TLI Companion collects the data listed above while I am in the beta. I can leave at any time and everything is deleted.',
    join: 'Join the beta', joined: 'Welcome to the beta!', badCode: 'This code is not valid or was already used.', needConsent: 'Please tick the box to agree.',
    status: 'You are a beta tester since {d}.', appHow: 'In the app: Settings › Beta, turn on "Send my game data" and, if you want test versions, "Beta updates".',
    tob: 'Open the planner (TOB)', guides: 'Guides',
    captures: 'My measurements', capNone: 'Nothing yet: open the Attributes tab or the training dummy with the app running.',
    kind_sheet: 'Stat sheet', kind_dummy: 'Dummy session', kind_run: 'Test protocol', view: 'View', hide: 'Hide', del: 'Delete',
    feedback: 'Send feedback', fbKind: 'Type', fb_bug: 'Bug', fb_gap: 'TOB / game gap', fb_idea: 'Idea', fbMsg: 'Message', fbCap: 'Linked measurement', fbCapNone: 'None',
    fbBuild: 'TOB build link or id (optional)', fbSend: 'Send', fbSent: 'Thanks! We read every message.',
    myFb: 'My feedback', fbNone: 'No feedback yet.', st_new: 'New', st_seen: 'Read', st_fixed: 'Fixed', st_wontfix: 'Not planned', reply: 'Reply',
    leave: 'Leave the beta and delete my data', leaveConfirm: 'Leave the beta? Your measurements and feedback are deleted and you lose access to TOB. Type LEAVE to confirm.',
    left: 'You left the beta. Your beta data has been deleted.', privacy: 'Privacy policy', counts: '{s} sheets · {d} dummy sessions · {r} tests',
  },
  fr: {
    dRequired: 'Rejoindre notre Discord est obligatoire', dStep: 'Étape 1 : connecte ton compte Discord (on vérifie que tu es sur le serveur TLI Companion).',
    dConnect: 'Connecter Discord', dOk: 'Discord connecté : {n} · membre du serveur ✓', dNotMember: 'Tu n\'es pas encore sur le serveur Discord TLI Companion. Rejoins-le, puis vérifie à nouveau.',
    dJoin: 'Rejoindre le Discord', dRecheck: 'J\'ai rejoint, vérifier à nouveau', dReauth: 'Reconnecte Discord pour qu\'on puisse vérifier.', dSignIn: 'Se connecter avec Discord', dNeed: 'Connecte d\'abord ton Discord.',
    apply: 'Postuler à la bêta', applyIntro: 'Dis-nous en un peu sur toi. On lit chaque candidature ; tu verras la réponse ici et dans l\'app.',
    aDiscord: 'Pseudo Discord', aClass: 'Classe / personnage principal', aTime: 'Temps de jeu (ex. 15 h par semaine)', aPlan: 'Qu\'aimerais-tu tester ?',
    aAgree: 'J\'accepte que TLI Companion garde cette candidature (pseudo Discord et réponses) pour l\'étudier. Si je suis accepté, je choisirai encore si l\'app envoie mes données de jeu.',
    aSend: 'Envoyer ma candidature', aNeedAgree: 'Coche la case pour postuler.', aNeedDiscord: 'Indique ton pseudo Discord pour qu\'on puisse te joindre.',
    pending: 'Ta candidature est en attente : on te répond vite. Tu verras la réponse ici et dans l\'app.', refused: 'Ta candidature n\'a pas été retenue cette fois. Tu pourras repostuler dans quelques jours.',
    accepted: 'Tu es accepté dans la bêta ! Dernière étape : choisis si l\'app peut envoyer tes données de jeu.', consentBtn: 'J\'accepte, commencer l\'envoi', consentDone: 'Merci ! L\'app va maintenant envoyer tes mesures.',
    orCode: 'Tu as un code d\'invitation ?', signInApply: 'Connecte-toi avec Google pour postuler.', tooSoon: 'Tu pourras repostuler quelques jours après un refus.', autoAccepted: 'C\'est bon ! Bienvenue dans la bêta.',
    title: 'Programme bêta', signIn: 'Connecte-toi avec Google pour rejoindre la bêta.', signInBtn: 'Se connecter avec Google',
    intro: 'Les bêta-testeurs voient le planificateur de builds (TOB) et les guides avant tout le monde. Avec ton accord, l\'app envoie les mesures qui servent à caler le TOB sur le jeu, sans rien à envoyer à la main.',
    sends: 'Ce que l\'app envoie (seulement pendant que tu es dans la bêta)',
    s1: 'La fiche de stats de l\'onglet Attributs (touche C) : noms et valeurs, à chaque ouverture.',
    s2: 'Les séances au mannequin : heure de début et de fin, la défense affichée par le jeu, les messages du mannequin.',
    s3: 'Ton personnage à chaque connexion (équipement, sorts, talents, pactes, tablettes), comme pour « Importer depuis l\'app » dans le TOB.',
    s4: 'Ce que tu tapes dans un protocole de test (compteur de dégâts du mannequin, réglages, remarque) et tes retours. La version de l\'app accompagne chaque envoi.',
    never: 'Ce qui n\'est jamais envoyé',
    n1: 'Le reste du log du jeu, tes discussions, tes échanges, ton email ou ton vrai nom.',
    who: 'Seuls toi et l\'équipe TLI Companion voyez ces données. Elles restent jusqu\'à ce que tu quittes la bêta ou supprimes ton compte (600 mesures au plus, les plus anciennes partent d\'abord).',
    code: 'Code d\'invitation', codePh: 'ABCD-1234',
    consent: 'J\'accepte que TLI Companion recueille les données listées ci-dessus pendant que je suis dans la bêta. Je peux partir à tout moment et tout est effacé.',
    join: 'Rejoindre la bêta', joined: 'Bienvenue dans la bêta !', badCode: 'Ce code n\'est pas valable ou a déjà servi.', needConsent: 'Coche la case pour donner ton accord.',
    status: 'Tu es bêta-testeur depuis le {d}.', appHow: 'Dans l\'app : Réglages › Bêta, active « Envoyer mes données de jeu » et, si tu veux les versions de test, « Mises à jour bêta ».',
    tob: 'Ouvrir le planificateur (TOB)', guides: 'Guides',
    captures: 'Mes mesures', capNone: 'Rien pour l\'instant : ouvre l\'onglet Attributs ou le mannequin avec l\'app lancée.',
    kind_sheet: 'Fiche de stats', kind_dummy: 'Séance au mannequin', kind_run: 'Protocole de test', view: 'Voir', hide: 'Masquer', del: 'Supprimer',
    feedback: 'Envoyer un retour', fbKind: 'Type', fb_bug: 'Bug', fb_gap: 'Écart TOB / jeu', fb_idea: 'Idée', fbMsg: 'Message', fbCap: 'Mesure liée', fbCapNone: 'Aucune',
    fbBuild: 'Lien ou id du build TOB (facultatif)', fbSend: 'Envoyer', fbSent: 'Merci ! On lit chaque message.',
    myFb: 'Mes retours', fbNone: 'Pas encore de retour.', st_new: 'Nouveau', st_seen: 'Lu', st_fixed: 'Corrigé', st_wontfix: 'Pas prévu', reply: 'Réponse',
    leave: 'Quitter la bêta et supprimer mes données', leaveConfirm: 'Quitter la bêta ? Tes mesures et tes retours sont effacés et tu perds l\'accès au TOB. Tape LEAVE pour confirmer.',
    left: 'Tu as quitté la bêta. Tes données bêta ont été effacées.', privacy: 'Règles de confidentialité', counts: '{s} fiches · {d} séances au mannequin · {r} tests',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    dRequired: 'Вступить в наш Discord обязательно', dStep: 'Шаг 1: подключи аккаунт Discord (мы проверим, что ты на сервере TLI Companion).',
    dConnect: 'Подключить Discord', dOk: 'Discord подключён: {n} · участник сервера ✓', dNotMember: 'Тебя ещё нет на сервере Discord TLI Companion. Вступи и проверь снова.',
    dJoin: 'Вступить в Discord', dRecheck: 'Я вступил, проверить снова', dReauth: 'Подключи Discord снова, чтобы мы могли проверить.', dSignIn: 'Войти через Discord', dNeed: 'Сначала подключи Discord.',
    apply: 'Подать заявку в бету', applyIntro: 'Расскажи немного о себе. Мы читаем каждую заявку; ответ появится здесь и в приложении.',
    aDiscord: 'Ник в Discord', aClass: 'Основной класс / персонаж', aTime: 'Время в игре (напр. 15 ч в неделю)', aPlan: 'Что хочешь протестировать?',
    aAgree: 'Я согласен, что TLI Companion хранит эту заявку (ник в Discord и ответы) для рассмотрения. Если меня примут, я ещё сам решу, отправлять ли игровые данные.',
    aSend: 'Отправить заявку', aNeedAgree: 'Отметь галочку, чтобы подать заявку.', aNeedDiscord: 'Укажи ник в Discord, чтобы мы могли связаться.',
    pending: 'Твоя заявка на рассмотрении: скоро ответим. Ответ появится здесь и в приложении.', refused: 'Твоя заявка в этот раз не принята. Можно подать снова через несколько дней.',
    accepted: 'Ты принят в бету! Последний шаг: реши, может ли приложение отправлять твои игровые данные.', consentBtn: 'Согласен, начать отправку', consentDone: 'Спасибо! Теперь приложение будет отправлять замеры.',
    orCode: 'Есть код приглашения?', signInApply: 'Войди через Google, чтобы подать заявку.', tooSoon: 'После отказа можно подать снова через несколько дней.', autoAccepted: 'Готово! Добро пожаловать в бету.',
    title: 'Бета-программа', signIn: 'Войди через Google, чтобы участвовать в бете.', signInBtn: 'Войти через Google',
    intro: 'Бета-тестеры раньше всех получают планировщик билдов (TOB) и гайды. С твоего согласия приложение само отправляет замеры, нужные, чтобы TOB совпадал с игрой — вручную ничего отправлять не надо.',
    sends: 'Что отправляет приложение (только пока ты в бете)',
    s1: 'Характеристики со вкладки «Атрибуты» (клавиша C): названия и значения, при каждом открытии.',
    s2: 'Сессии у манекена: время начала и конца, значение защиты из игры, сообщения манекена.',
    s3: 'Твой персонаж при каждом входе (экипировка, навыки, таланты, пакты, скрижали), как для «Импорта из приложения» в TOB.',
    s4: 'То, что ты вводишь в тестовом протоколе (счётчик урона манекена, настройки, заметка), и твои отзывы. С каждой отправкой передаётся версия приложения.',
    never: 'Что никогда не отправляется',
    n1: 'Остальной лог игры, твои чаты, обмены, email или настоящее имя.',
    who: 'Эти данные видишь только ты и команда TLI Companion. Они хранятся, пока ты не выйдешь из беты или не удалишь аккаунт (не более 600 замеров, старые удаляются первыми).',
    code: 'Код приглашения', codePh: 'ABCD-1234',
    consent: 'Я согласен, что TLI Companion собирает перечисленные данные, пока я в бете. Я могу выйти в любой момент, и всё будет удалено.',
    join: 'Вступить в бету', joined: 'Добро пожаловать в бету!', badCode: 'Код недействителен или уже использован.', needConsent: 'Отметь галочку, чтобы дать согласие.',
    status: 'Ты бета-тестер с {d}.', appHow: 'В приложении: Настройки › Бета, включи «Отправлять мои игровые данные» и, если хочешь тестовые версии, «Бета-обновления».',
    tob: 'Открыть планировщик (TOB)', guides: 'Гайды',
    captures: 'Мои замеры', capNone: 'Пока ничего: открой вкладку «Атрибуты» или манекен при запущенном приложении.',
    kind_sheet: 'Характеристики', kind_dummy: 'Сессия у манекена', kind_run: 'Тестовый протокол', view: 'Показать', hide: 'Скрыть', del: 'Удалить',
    feedback: 'Отправить отзыв', fbKind: 'Тип', fb_bug: 'Ошибка', fb_gap: 'Расхождение TOB / игра', fb_idea: 'Идея', fbMsg: 'Сообщение', fbCap: 'Связанный замер', fbCapNone: 'Нет',
    fbBuild: 'Ссылка или id билда TOB (необязательно)', fbSend: 'Отправить', fbSent: 'Спасибо! Мы читаем каждое сообщение.',
    myFb: 'Мои отзывы', fbNone: 'Пока нет отзывов.', st_new: 'Новый', st_seen: 'Прочитан', st_fixed: 'Исправлено', st_wontfix: 'Не планируется', reply: 'Ответ',
    leave: 'Выйти из беты и удалить мои данные', leaveConfirm: 'Выйти из беты? Твои замеры и отзывы будут удалены, доступ к TOB пропадёт. Введи LEAVE для подтверждения.',
    left: 'Ты вышел из беты. Твои бета-данные удалены.', privacy: 'Политика конфиденциальности', counts: '{s} листов · {d} сессий у манекена · {r} тестов',
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    dRequired: '必须加入我们的 Discord', dStep: '第 1 步：连接你的 Discord 账号（我们会确认你在 TLI Companion 服务器中）。',
    dConnect: '连接 Discord', dOk: 'Discord 已连接：{n} · 服务器成员 ✓', dNotMember: '你还没有加入 TLI Companion 的 Discord 服务器。加入后请再次验证。',
    dJoin: '加入 Discord', dRecheck: '我已加入，再次验证', dReauth: '请重新连接 Discord 以便验证。', dSignIn: '使用 Discord 登录', dNeed: '请先连接 Discord。',
    apply: '申请加入测试', applyIntro: '简单介绍一下你自己。我们会阅读每一份申请；结果会显示在这里和应用中。',
    aDiscord: 'Discord 昵称', aClass: '主要职业 / 角色', aTime: '游戏时间（例如每周 15 小时）', aPlan: '你想测试什么？',
    aAgree: '我同意 TLI Companion 保存这份申请（Discord 昵称和回答）以便审核。如果被接受，我仍可自行选择是否让应用发送游戏数据。',
    aSend: '提交申请', aNeedAgree: '请勾选后再申请。', aNeedDiscord: '请填写 Discord 昵称，方便我们联系你。',
    pending: '你的申请正在审核中，我们会尽快答复。结果会显示在这里和应用中。', refused: '你的申请这次未通过，几天后可以再次申请。',
    accepted: '你已被接受加入测试！最后一步：选择是否允许应用发送你的游戏数据。', consentBtn: '我同意，开始发送', consentDone: '谢谢！应用现在会发送你的数据。',
    orCode: '有邀请码？', signInApply: '使用 Google 登录以申请。', tooSoon: '被拒绝几天后才能再次申请。', autoAccepted: '成功！欢迎加入测试。',
    title: '测试计划', signIn: '使用 Google 登录以加入测试。', signInBtn: '使用 Google 登录',
    intro: '测试玩家可以抢先使用构筑规划器（TOB）和攻略。经你同意后，应用会自动发送用于校准 TOB 与游戏数值的数据，无需手动发送。',
    sends: '应用发送的内容（仅在你参加测试期间）',
    s1: '属性页（C 键）的属性面板：每次打开时的名称与数值。',
    s2: '训练木桩记录：开始与结束时间、游戏显示的防御值、木桩提示信息。',
    s3: '每次登录时的角色（装备、技能、天赋、契约、石板），与 TOB 的“从应用导入”相同。',
    s4: '你在测试流程中填写的内容（木桩伤害统计、设置、备注）以及你的反馈。每次发送都会附带应用版本。',
    never: '绝不会发送的内容',
    n1: '游戏日志的其他部分、聊天、交易、邮箱或真实姓名。',
    who: '只有你和 TLI Companion 团队能看到这些数据。数据会保留到你退出测试或删除账号为止（最多 600 条，最旧的先删除）。',
    code: '邀请码', codePh: 'ABCD-1234',
    consent: '我同意在参加测试期间由 TLI Companion 收集上述数据。我可以随时退出，所有数据都会被删除。',
    join: '加入测试', joined: '欢迎加入测试！', badCode: '邀请码无效或已被使用。', needConsent: '请勾选以表示同意。',
    status: '你自 {d} 起成为测试玩家。', appHow: '在应用中：设置 › 测试，开启“发送我的游戏数据”；如需测试版，再开启“测试版更新”。',
    tob: '打开规划器（TOB）', guides: '攻略',
    captures: '我的数据', capNone: '暂无：在应用运行时打开属性页或训练木桩。',
    kind_sheet: '属性面板', kind_dummy: '木桩记录', kind_run: '测试流程', view: '查看', hide: '隐藏', del: '删除',
    feedback: '发送反馈', fbKind: '类型', fb_bug: '错误', fb_gap: 'TOB 与游戏的差异', fb_idea: '建议', fbMsg: '内容', fbCap: '关联数据', fbCapNone: '无',
    fbBuild: 'TOB 构筑链接或 id（可选）', fbSend: '发送', fbSent: '谢谢！每条消息我们都会阅读。',
    myFb: '我的反馈', fbNone: '暂无反馈。', st_new: '新', st_seen: '已读', st_fixed: '已修复', st_wontfix: '暂不处理', reply: '回复',
    leave: '退出测试并删除我的数据', leaveConfirm: '退出测试？你的数据和反馈将被删除，并失去 TOB 访问权限。输入 LEAVE 确认。',
    left: '你已退出测试，测试数据已删除。', privacy: '隐私政策', counts: '{s} 份属性面板 · {d} 次木桩记录 · {r} 次测试',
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
document.title = `TLI Companion — ${bt('title')}`;
const head = (msg) => `<div class="pagehead"><h1>${esc(bt('title'))} <span class="soon">BETA</span></h1></div>${msg ? `<div class="card acc-msg">${esc(msg)}</div>` : ''}`;
const whatSent = () => `<h2>${esc(bt('sends'))}</h2><ul class="bt-list bt-send">${['s1', 's2', 's3', 's4'].map((k) => `<li><span class="grow">${esc(bt(k))}</span></li>`).join('')}</ul>
  <h2>${esc(bt('never'))}</h2><ul class="bt-list bt-never"><li><span class="grow">${esc(bt('n1'))}</span></li></ul>
  <p class="muted">${esc(bt('who'))} <a href="/privacy">${esc(bt('privacy'))}</a></p>`;

const onApply = /^\/beta\/apply/.test(location.pathname);
function signedOut() {
  const next = onApply ? '/beta/apply' : '/beta';
  $('content').innerHTML = `${head()}<div class="card"><p>${esc(bt('intro'))}</p>${whatSent()}
    <p>${esc(onApply ? bt('signInApply') : bt('signIn'))}</p><a class="btn primary big gbtn" href="/auth/google?next=${next}"><span class="g">G</span>${esc(bt('signInBtn'))}</a>
    <a class="btn big dbtn" href="/auth/discord?next=${next}" style="margin-top:8px">${esc(bt('dSignIn'))}</a></div>`;
}

// Pas (encore) testeur : candidature (en attente, refusée ou à faire) et, à part, l'entrée avec un code d'invitation.
function notBeta(state, msg) {
  const code = new URLSearchParams(location.search).get('code') || '';
  const a = state.application;
  const applyForm = `<div class="card bt-form" id="applyCard"><h2>${esc(bt('apply'))}</h2><p class="muted">${esc(bt('applyIntro'))}</p>
      <p><b>${esc(bt('dRequired'))}</b></p><div id="dBox" class="muted">…</div>
      <label>${esc(bt('aClass'))}<input type="text" id="aClass" maxlength="60" value="${esc(a ? a.mainClass || '' : '')}"></label>
      <label>${esc(bt('aTime'))}<input type="text" id="aTime" maxlength="60" value="${esc(a ? a.playtime || '' : '')}"></label>
      <label>${esc(bt('aPlan'))}<textarea id="aPlan" maxlength="1000" rows="3">${esc(a ? a.plan || '' : '')}</textarea></label>
      <label class="bt-consent"><input type="checkbox" id="aAgree"><span>${esc(bt('aAgree'))}</span></label>
      <div class="acc-row"><button class="btn primary" id="aSend">${esc(bt('aSend'))}</button><span id="aMsg" class="muted"></span></div></div>`;
  const status = a && a.status === 'pending' ? `<div class="card acc-msg">⏳ ${esc(bt('pending'))}</div>`
    : a && a.status === 'refused' ? `<div class="card acc-msg">${esc(bt('refused'))}</div>` : '';
  $('content').innerHTML = `${head(msg)}${status}<div class="card"><p>${esc(bt('intro'))}</p>${whatSent()}</div>
    ${a && a.status === 'pending' ? '' : applyForm}
    <div class="card bt-form"><h2>${esc(bt('orCode'))}</h2>
      <label>${esc(bt('code'))}<input type="text" id="bCode" maxlength="12" placeholder="${esc(bt('codePh'))}" value="${esc(code)}" autocomplete="off"></label>
      <label class="bt-consent"><input type="checkbox" id="bConsent"><span>${esc(bt('consent'))}</span></label>
      <div class="acc-row"><button class="btn" id="bJoin">${esc(bt('join'))}</button><span id="bMsg" class="muted"></span></div></div>`;
  if ($('aSend')) {
    $('aSend').onclick = async () => {
      if (!$('aAgree').checked) { $('aMsg').textContent = bt('aNeedAgree'); return; }
      try {
        const r = await bcall('POST', '/api/beta/apply', { mainClass: $('aClass').value, playtime: $('aTime').value, plan: $('aPlan').value, agree: true, lang: LANG });
        load(r.beta ? bt('autoAccepted') : '');
      } catch (e) {
        if ([428, 409, 403].includes(e.status)) { discordStep(); $('aMsg').textContent = bt(e.status === 403 ? 'dNotMember' : e.status === 409 ? 'dReauth' : 'dNeed'); return; }
        $('aMsg').textContent = e.status === 429 ? bt('tooSoon') : e.message;
      }
    };
    discordStep();
    if (onApply && !code) $('applyCard').scrollIntoView();
  }
  $('bJoin').onclick = async () => {
    if (!$('bConsent').checked) { $('bMsg').textContent = bt('needConsent'); return; }
    try { await bcall('POST', '/api/beta/join', { code: $('bCode').value, consent: true }); load(bt('joined')); }
    catch (e) { $('bMsg').textContent = e.status === 400 ? bt('badCode') : e.message; }
  };
}

// Étape Discord de la candidature : compte lié ? membre du serveur ? (vérifié par le serveur auprès de Discord)
async function discordStep() {
  const box = $('dBox');
  if (!box) return;
  const connect = `<a class="btn dbtn" href="/auth/discord?next=/beta/apply">${esc(bt('dConnect'))}</a>`;
  let d;
  try { d = await bcall('POST', '/api/beta/discord-check', {}); } catch (e) { box.textContent = e.message; return; }
  if (!d.linked) box.innerHTML = `<p>${esc(bt('dStep'))}</p>${connect}`;
  else if (d.reauth) box.innerHTML = `<p>${esc(bt('dReauth'))}</p>${connect}`;
  else if (!d.member) {
    box.innerHTML = `<p>${esc(bt('dNotMember'))}</p><div class="acc-row"><a class="btn dbtn" href="${INVITE}" target="_blank" rel="noopener">${esc(bt('dJoin'))}</a><button class="btn" id="dRe">${esc(bt('dRecheck'))}</button></div>`;
    $('dRe').onclick = () => { box.textContent = '…'; discordStep(); };
  } else box.innerHTML = `<p style="color:var(--text)">✓ ${esc(bt('dOk', { n: d.name || 'Discord' }))}</p>`;
}

// Accepté (candidature) mais l'accord de collecte n'est pas encore donné : rien n'est envoyé tant qu'il manque.
function needConsent(state, msg) {
  $('content').innerHTML = `${head(msg)}<div class="card acc-msg">🎉 ${esc(bt('accepted'))}</div>
    <div class="card bt-form">${whatSent()}
      <label class="bt-consent"><input type="checkbox" id="cOk"><span>${esc(bt('consent'))}</span></label>
      <div class="acc-row"><button class="btn primary" id="cGo">${esc(bt('consentBtn'))}</button><span id="cMsg" class="muted"></span></div></div>
    <div class="card"><div class="acc-row"><a class="btn" href="/builds/">${esc(bt('tob'))}</a><a class="btn" href="/guides">${esc(bt('guides'))}</a>
      <button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div></div>`;
  $('cGo').onclick = async () => {
    if (!$('cOk').checked) { $('cMsg').textContent = bt('needConsent'); return; }
    await bcall('POST', '/api/me/beta/consent', { consent: true });
    load(bt('consentDone'));
  };
  $('bLeave').onclick = async () => { if (prompt(bt('leaveConfirm')) !== 'LEAVE') return; await bcall('DELETE', '/api/me/beta'); load(bt('left')); };
}

async function tester(state, msg) {
  const date = (ts) => new Date(ts).toLocaleString(LOCALE);
  const c = state.counts || {};
  const capLabel = (x) => `${bt('kind_' + x.kind)}${x.char ? ' · ' + x.char : ''}${x.protocolId ? ' · ' + x.protocolId : ''}`;
  $('content').innerHTML = `${head(msg)}
    <div class="card"><p>${esc(bt('status', { d: new Date(state.since).toLocaleDateString(LOCALE) }))}</p><p class="muted">${esc(bt('appHow'))}</p>
      <div class="acc-row"><a class="btn primary" href="/builds/">${esc(bt('tob'))}</a><a class="btn" href="/guides">${esc(bt('guides'))}</a></div></div>
    <div class="card bt-form"><h2>${esc(bt('feedback'))}</h2>
      <label>${esc(bt('fbKind'))}<select id="fKind">${['gap', 'bug', 'idea'].map((k) => `<option value="${k}">${esc(bt('fb_' + k))}</option>`).join('')}</select></label>
      <label>${esc(bt('fbCap'))}<select id="fCap"><option value="">${esc(bt('fbCapNone'))}</option>${state.captures.map((x) => `<option value="${x.id}">${esc(date(x.at))} — ${esc(capLabel(x))}</option>`).join('')}</select></label>
      <label>${esc(bt('fbBuild'))}<input type="text" id="fBuild" maxlength="200"></label>
      <label>${esc(bt('fbMsg'))}<textarea id="fMsg" maxlength="4000" rows="5"></textarea></label>
      <div class="acc-row"><button class="btn primary" id="fSend">${esc(bt('fbSend'))}</button><span id="fOut" class="muted"></span></div></div>
    <div class="card"><h2>${esc(bt('myFb'))}</h2>${state.feedback.length ? `<ul class="bt-list">${state.feedback.map((f) => `<li><span class="bt-tag">${esc(bt('fb_' + f.kind))}</span>
      <span class="grow">${esc(f.message)}${f.reply ? `<div class="bt-reply"><b>${esc(bt('reply'))} :</b> ${esc(f.reply)}</div>` : ''}</span>
      <span class="bt-tag">${esc(bt('st_' + f.status))}</span><span class="muted">${esc(date(f.createdAt))}</span></li>`).join('')}</ul>` : `<p class="muted">${esc(bt('fbNone'))}</p>`}</div>
    <div class="card"><h2>${esc(bt('captures'))}</h2><p class="muted">${esc(bt('counts', { s: c.sheet || 0, d: c.dummy || 0, r: c.run || 0 }))}</p>
      ${state.captures.length ? `<ul class="bt-list">${state.captures.map((x) => `<li data-id="${x.id}"><span class="grow">${esc(capLabel(x))}<div class="muted">${esc(date(x.at))}${x.appVersion ? ' · v' + esc(x.appVersion) : ''}</div><pre class="bt-json" hidden></pre></span>
        <button class="btn" data-view="${x.id}">${esc(bt('view'))}</button><button class="btn danger" data-del="${x.id}">${esc(bt('del'))}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(bt('capNone'))}</p>`}</div>
    <div class="card">${whatSent()}<button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div>`;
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
  if (!state.beta) notBeta(state, msg); else if (!state.consentAt) needConsent(state, msg); else tester(state, msg);
}
load();
