// Page Bêta (ouverte) : rejoindre en un clic (TOB, guides), choisir à part si l'app envoie ses mesures (facultatif,
// révocable), voir ce qui est envoyé, ses captures, ses retours (et les réponses), envoyer un retour, quitter la bêta
// (tout est effacé). Voir server/beta.js.
const B = {
  en: {
    title: 'Beta program', intro: 'The beta is open to everyone: join in one click to get the build planner (TOB) and the guides before everyone else.',
    signIn: 'Sign in (Google or Discord) to join the beta.', signInBtn: 'Sign in with Google', dSignIn: 'Sign in with Discord',
    join: 'Join the beta', joinHelp: 'Immediate access to TOB and the guides. Sending your measurements is optional: you choose right after.', joined: 'Welcome to the beta! TOB and the guides are open to you.',
    dTitle: 'Join the Discord for tests and feedback', dHelp: 'Optional: test protocols, news, and answers to your feedback are posted there.', dJoin: 'Join the Discord',
    dataTitle: 'Send my measurements (optional)', dataWhy: 'This is what helps us most: with real numbers from the game, we tune TOB so it matches what you see in game. Nothing to do: the app sends them by itself while you play.',
    consent: 'I agree that the app sends my measurements', consentHint: 'You can turn it off at any time, here or in the app.',
    dataOn: 'On: the app sends your measurements. Thank you!', dataOff: 'Off: nothing is sent. You keep access to TOB and the guides.',
    consentBtn: 'Turn on sending', needConsent: 'Tick the box to turn on sending.', consentDone: 'Thank you! The app will now send your measurements.',
    turnOff: 'Turn off sending', offDone: 'Sending is off: nothing is sent any more. What was already sent stays below, you can delete it.',
    status: 'You are a beta tester since {d}.', appHow: 'In the app: Settings › Beta, signed in to the same account. Also there, optional: "Beta updates" for test versions.',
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
    left: 'You left the beta. Your beta data has been deleted.', privacy: 'Privacy policy', counts: '{s} sheets · {d} dummy sessions · {r} tests',
  },
  fr: {
    title: 'Programme bêta', intro: 'La bêta est ouverte à tous : rejoins-la en un clic pour avoir le planificateur de builds (TOB) et les guides avant tout le monde.',
    signIn: 'Connecte-toi (Google ou Discord) pour rejoindre la bêta.', signInBtn: 'Se connecter avec Google', dSignIn: 'Se connecter avec Discord',
    join: 'Rejoindre la bêta', joinHelp: 'Accès immédiat au TOB et aux guides. Envoyer tes mesures est facultatif : tu choisis juste après.', joined: 'Bienvenue dans la bêta ! Le TOB et les guides te sont ouverts.',
    dTitle: 'Rejoins le Discord pour les tests et les retours', dHelp: 'Facultatif : on y poste les protocoles de test, les nouveautés et les réponses à tes retours.', dJoin: 'Rejoindre le Discord',
    dataTitle: 'Envoyer mes mesures (facultatif)', dataWhy: 'C\'est ce qui nous aide le plus : avec des chiffres réels du jeu, on cale le TOB pour qu\'il colle à ce que tu vois en jeu. Rien à faire : l\'app les envoie toute seule pendant que tu joues.',
    consent: 'J\'accepte que l\'app envoie mes mesures', consentHint: 'Tu peux le couper à tout moment, ici ou dans l\'app.',
    dataOn: 'Activé : l\'app envoie tes mesures. Merci !', dataOff: 'Désactivé : rien n\'est envoyé. Tu gardes l\'accès au TOB et aux guides.',
    consentBtn: 'Activer l\'envoi', needConsent: 'Coche la case pour activer l\'envoi.', consentDone: 'Merci ! L\'app va maintenant envoyer tes mesures.',
    turnOff: 'Couper l\'envoi', offDone: 'Envoi coupé : plus rien ne part. Ce qui a déjà été envoyé reste ci-dessous, tu peux le supprimer.',
    status: 'Tu es bêta-testeur depuis le {d}.', appHow: 'Dans l\'app : Réglages › Bêta, connecté au même compte. Aussi là-bas, en option : « Mises à jour bêta » pour les versions de test.',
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
    left: 'Tu as quitté la bêta. Tes données bêta ont été effacées.', privacy: 'Règles de confidentialité', counts: '{s} fiches · {d} séances au mannequin · {r} tests',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: 'Бета-программа', intro: 'Бета открыта для всех: вступи в один клик и получи планировщик билдов (TOB) и гайды раньше всех.',
    signIn: 'Войди (Google или Discord), чтобы вступить в бету.', signInBtn: 'Войти через Google', dSignIn: 'Войти через Discord',
    join: 'Вступить в бету', joinHelp: 'Сразу открывается доступ к TOB и гайдам. Отправка замеров необязательна: решишь сразу после.', joined: 'Добро пожаловать в бету! TOB и гайды тебе открыты.',
    dTitle: 'Вступи в Discord для тестов и отзывов', dHelp: 'Необязательно: там публикуются тестовые протоколы, новости и ответы на твои отзывы.', dJoin: 'Вступить в Discord',
    dataTitle: 'Отправлять мои замеры (необязательно)', dataWhy: 'Это помогает нам больше всего: по реальным числам из игры мы настраиваем TOB, чтобы он совпадал с игрой. Делать ничего не нужно: приложение отправляет их само, пока ты играешь.',
    consent: 'Я согласен, что приложение отправляет мои замеры', consentHint: 'Можно отключить в любой момент, здесь или в приложении.',
    dataOn: 'Включено: приложение отправляет твои замеры. Спасибо!', dataOff: 'Выключено: ничего не отправляется. Доступ к TOB и гайдам остаётся.',
    consentBtn: 'Включить отправку', needConsent: 'Отметь галочку, чтобы включить отправку.', consentDone: 'Спасибо! Теперь приложение будет отправлять замеры.',
    turnOff: 'Отключить отправку', offDone: 'Отправка отключена: больше ничего не уходит. Уже отправленное осталось ниже, его можно удалить.',
    status: 'Ты бета-тестер с {d}.', appHow: 'В приложении: Настройки › Бета, вход в тот же аккаунт. Там же по желанию: «Бета-обновления» для тестовых версий.',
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
    left: 'Ты вышел из беты. Твои бета-данные удалены.', privacy: 'Политика конфиденциальности', counts: '{s} листов · {d} сессий у манекена · {r} тестов',
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: '测试计划', intro: '测试对所有人开放：一键加入，抢先使用构筑规划器（TOB）和攻略。',
    signIn: '登录（Google 或 Discord）以加入测试。', signInBtn: '使用 Google 登录', dSignIn: '使用 Discord 登录',
    join: '加入测试', joinHelp: '立即获得 TOB 和攻略的访问权限。是否发送数据可自行选择，加入后即可设置。', joined: '欢迎加入测试！TOB 和攻略已向你开放。',
    dTitle: '加入 Discord 参与测试和反馈', dHelp: '可选：测试流程、更新消息和对你反馈的回复都会发布在那里。', dJoin: '加入 Discord',
    dataTitle: '发送我的数据（可选）', dataWhy: '这对我们帮助最大：有了游戏中的真实数值，我们才能校准 TOB，让它与游戏一致。无需任何操作：你玩游戏时应用会自动发送。',
    consent: '我同意应用发送我的数据', consentHint: '你可以随时在这里或应用中关闭。',
    dataOn: '已开启：应用会发送你的数据。谢谢！', dataOff: '已关闭：不会发送任何内容。你仍可使用 TOB 和攻略。',
    consentBtn: '开启发送', needConsent: '请勾选以开启发送。', consentDone: '谢谢！应用现在会发送你的数据。',
    turnOff: '关闭发送', offDone: '已关闭发送：不再发送任何内容。已发送的数据保留在下方，你可以删除。',
    status: '你自 {d} 起成为测试玩家。', appHow: '在应用中：设置 › 测试，登录同一账号。也可在那里开启“测试版更新”以获取测试版本。',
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

const discordCard = () => `<div class="card"><h2>${esc(bt('dTitle'))}</h2><p class="muted">${esc(bt('dHelp'))}</p>
  <a class="btn dbtn" href="${INVITE}" target="_blank" rel="noopener">${esc(bt('dJoin'))}</a></div>`;

function signedOut() {
  $('content').innerHTML = `${head()}<div class="card"><p>${esc(bt('intro'))}</p>
    <p>${esc(bt('signIn'))}</p><a class="btn primary big gbtn" href="/auth/google?next=/beta"><span class="g">G</span>${esc(bt('signInBtn'))}</a>
    <a class="btn big dbtn" href="/auth/discord?next=/beta" style="margin-top:8px">${esc(bt('dSignIn'))}</a></div>${discordCard()}
    <div class="card">${whatSent()}</div>`;
}

// Pas encore testeur : un bouton, accès immédiat. L'envoi des mesures se choisit après, à part.
function notBeta(state, msg) {
  $('content').innerHTML = `${head(msg)}<div class="card"><p>${esc(bt('intro'))}</p>
      <div class="acc-row"><button class="btn primary big" id="bJoin">${esc(bt('join'))}</button><span id="bMsg" class="muted"></span></div>
      <p class="muted">${esc(bt('joinHelp'))}</p></div>${discordCard()}`;
  $('bJoin').onclick = async () => {
    try { await bcall('POST', '/api/beta/join', {}); load(bt('joined')); } catch (e) { $('bMsg').textContent = e.message; }
  };
}

// Envoi des mesures : facultatif, se donne et se retire à tout moment (le texte encourage à l'activer).
function dataCard(state) {
  if (state.consentAt) {
    return `<div class="card bt-form" id="dataCard"><h2>${esc(bt('dataTitle'))}</h2><p>✓ ${esc(bt('dataOn'))}</p>
      <div class="acc-row"><button class="btn" id="cOff">${esc(bt('turnOff'))}</button></div></div>`;
  }
  return `<div class="card bt-form" id="dataCard"><h2>${esc(bt('dataTitle'))}</h2><p>${esc(bt('dataWhy'))}</p>${whatSent()}
    <p class="muted">${esc(bt('dataOff'))}</p>
    <label class="bt-consent"><input type="checkbox" id="cOk"><span><b>${esc(bt('consent'))}</b> · <span class="muted">${esc(bt('consentHint'))}</span></span></label>
    <div class="acc-row"><button class="btn primary" id="cGo">${esc(bt('consentBtn'))}</button><span id="cMsg" class="muted"></span></div></div>`;
}
function wireData() {
  if ($('cGo')) $('cGo').onclick = async () => {
    if (!$('cOk').checked) { $('cMsg').textContent = bt('needConsent'); return; }
    await bcall('POST', '/api/me/beta/consent', { consent: true });
    load(bt('consentDone'));
  };
  if ($('cOff')) $('cOff').onclick = async () => { await bcall('POST', '/api/me/beta/consent', { consent: false }); load(bt('offDone')); };
}

async function tester(state, msg) {
  const date = (ts) => new Date(ts).toLocaleString(LOCALE);
  const c = state.counts || {};
  const capLabel = (x) => `${bt('kind_' + x.kind)}${x.char ? ' · ' + x.char : ''}${x.protocolId ? ' · ' + x.protocolId : ''}`;
  $('content').innerHTML = `${head(msg)}
    <div class="card"><p>${esc(bt('status', { d: new Date(state.since).toLocaleDateString(LOCALE) }))}</p><p class="muted">${esc(bt('appHow'))}</p>
      <div class="acc-row"><a class="btn primary" href="/builds/">${esc(bt('tob'))}</a><a class="btn" href="/guides">${esc(bt('guides'))}</a></div></div>
    ${dataCard(state)}${discordCard()}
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
    <div class="card">${state.consentAt ? whatSent() : ''}<button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div>`;
  wireData();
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
