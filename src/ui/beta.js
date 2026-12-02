// Réglages › Bêta (bêta ouverte) : rejoindre = accepter l'envoi des mesures (obligatoire), inscrit en attente d'accord,
// ce qui est envoyé, mises à jour bêta, protocoles de test avec minuteur, retours. Le travail est fait par main.js (ipc « beta »).
const Beta = (() => {
  const S = {
    en: {
      anonTitle: 'Help TOB without an account', anonText: 'No account needed: once you agree, the app sends your stat sheet, your training dummy sessions and your character at login, under an anonymous id created by the app (never linked to your PC or your name). Never your chats, your trades or the rest of the log.',
      anonBtn: 'Help TOB', anonOr: 'Or sign in (Settings › Account) to also get TOB and the guides on the website.',
      anonStatus: 'You are helping TOB anonymously: the app sends your measurements while you play', anonSignIn: 'Sign in (Settings › Account, Google or Discord) to open TOB on the website: your measurements move to your account, without asking again.',
      anonStop: 'Stop and delete', anonStopConfirm: 'Stop helping TOB? Everything sent under this anonymous id is deleted.', anonStopped: 'Stopped: everything sent under this anonymous id is deleted.',
      intro: 'The beta is open to everyone: you get the build planner (TOB) and the guides on tlicompanion.com before everyone else, and in return your app sends your measurements so we can tune TOB to the game.',
      joinText: 'The beta is there to tune TOB to the game: the app sends your stat sheet, your training dummy sessions and your character at login. Never your chats, your trades or the rest of the log. You can leave whenever you want, everything is deleted.',
      consent: 'I agree that the app sends my measurements', join: 'Join and help', needConsent: 'Tick the box: the beta needs your measurements.',
      pendingTitle: 'The beta now needs your measurements', pendingText: 'To keep access to TOB and the guides, accept that the app sends your measurements. Otherwise you lose your beta access (nothing else is deleted).',
      decline: 'No thanks, leave the beta', declineConfirm: 'Leave the beta? You lose access to TOB and the guides.',
      banner: 'Beta: accept sending your measurements to keep your access →',
      status: 'You are a beta tester: the app sends your measurements while you play',
      title: 'Beta program', noAccount: 'Sign in (Settings › Account, with Google or Discord) to join the beta.',
      dTitle: 'Join the Discord for tests and feedback', dHelp: 'Optional: test protocols, news and answers to your feedback are posted there.', discordJoin: 'Join the Discord',
      sends: 'What the app sends', s1: 'The stat sheet of the Attributes tab (C key): names and numbers, each time you open it.',
      s2: 'Training dummy sessions: start and end time, the defense value shown by the game, the dummy\'s messages.',
      s3: 'Your character at each login (gear, skills, talents, pacts, slates).', s4: 'What you type in a test (damage counter, settings, note) and your feedback.',
      never: 'Never sent: the rest of the game log, your chats, your trades. Nothing from before you joined.',
      updates: 'Beta updates', updatesHelp: 'Get test versions before everyone (they may have bugs). Off: you stay on public versions.',
      channelBeta: 'Following the beta versions.', channelLatest: 'Following the public versions.',
      sent: 'Sent this session: {c} characters · {s} sheets · {d} dummy sessions · {r} tests',
      sheetTip: 'Open your attribute sheet in game (C) once per session: TOB needs it to compare its stats with the game.', last: 'Last sends', none: 'Nothing sent yet.',
      kind_sheet: 'Stat sheet', kind_dummy: 'Dummy session', kind_run: 'Test',
      char: 'Character: {c}', noChar: 'No character seen yet: log in to the game.', inDummy: 'Training dummy open',
      protocols: 'Tests to run', start: 'Start', stop: 'Finish now', cancel: 'Cancel', running: 'Test running: {s} s left', stopping: 'Sending…',
      finishTitle: 'Test finished', recount: 'Average DPS shown by the dummy\'s damage counter', recountPh: 'e.g. 68.6G or 68600000000',
      note: 'Note (optional)', submit: 'Send the test', submitted: 'Test sent, thank you!', captured: '{n} measurement(s) captured during the test.',
      feedback: 'Feedback', fb_gap: 'TOB / game gap', fb_bug: 'Bug', fb_idea: 'Idea', fbSend: 'Send', fbSent: 'Thanks! We read every message.', fbLink: 'Link to my last measurement',
      page: 'My beta page (measurements, feedback, leave)', admin: 'Beta admin', leave: 'Leave the beta and delete my data',
      leaveConfirm: 'Leave the beta? Your measurements and feedback are deleted and you lose access to TOB.', error: 'Last error: {e}',
      yes: 'Yes', no: 'No',
    },
    fr: {
      anonTitle: 'Aider le TOB sans compte', anonText: 'Pas besoin de compte : une fois ton accord donné, l\'app envoie ta fiche de stats, tes séances au mannequin et ton perso à la connexion, sous un identifiant anonyme créé par l\'app (jamais lié à ton PC ni à ton nom). Jamais tes discussions, tes échanges ni le reste du log.',
      anonBtn: 'Aider le TOB', anonOr: 'Ou connecte-toi (Réglages › Compte) pour avoir aussi le TOB et les guides sur le site.',
      anonStatus: 'Tu aides le TOB anonymement : l\'app envoie tes mesures pendant que tu joues', anonSignIn: 'Connecte-toi (Réglages › Compte, Google ou Discord) pour ouvrir le TOB sur le site : tes mesures passent sur ton compte, sans redemander ton accord.',
      anonStop: 'Arrêter et effacer', anonStopConfirm: 'Arrêter d\'aider le TOB ? Tout ce qui a été envoyé sous cet identifiant anonyme est effacé.', anonStopped: 'Arrêté : tout ce qui a été envoyé sous cet identifiant anonyme est effacé.',
      intro: 'La bêta est ouverte à tous : tu as le planificateur de builds (TOB) et les guides sur tlicompanion.com avant tout le monde, et en échange ton app envoie tes mesures pour qu\'on cale le TOB sur le jeu.',
      joinText: 'La bêta sert à caler le TOB sur le jeu : l\'app envoie ta fiche de stats, tes séances au mannequin et ton perso à la connexion. Jamais tes discussions, tes échanges ni le reste du log. Tu peux quitter quand tu veux, tout est effacé.',
      consent: 'J\'accepte que l\'app envoie mes mesures', join: 'Rejoindre et aider', needConsent: 'Coche la case : la bêta a besoin de tes mesures.',
      pendingTitle: 'La bêta a maintenant besoin de tes mesures', pendingText: 'Pour garder l\'accès au TOB et aux guides, accepte que l\'app envoie tes mesures. Sinon tu perds ton accès bêta (rien d\'autre n\'est effacé).',
      decline: 'Non merci, quitter la bêta', declineConfirm: 'Quitter la bêta ? Tu perds l\'accès au TOB et aux guides.',
      banner: 'Bêta : accepte l\'envoi de tes mesures pour garder ton accès →',
      status: 'Tu es bêta-testeur : l\'app envoie tes mesures pendant que tu joues',
      title: 'Programme bêta', noAccount: 'Connecte-toi (Réglages › Compte, avec Google ou Discord) pour rejoindre la bêta.',
      dTitle: 'Rejoins le Discord pour les tests et les retours', dHelp: 'Facultatif : on y poste les protocoles de test, les nouveautés et les réponses à tes retours.', discordJoin: 'Rejoindre le Discord',
      sends: 'Ce que l\'app envoie', s1: 'La fiche de stats de l\'onglet Attributs (touche C) : noms et valeurs, à chaque ouverture.',
      s2: 'Les séances au mannequin : heure de début et de fin, la défense affichée par le jeu, les messages du mannequin.',
      s3: 'Ton personnage à chaque connexion (équipement, sorts, talents, pactes, tablettes).', s4: 'Ce que tu tapes dans un test (compteur de dégâts, réglages, remarque) et tes retours.',
      never: 'Jamais envoyé : le reste du log du jeu, tes discussions, tes échanges. Rien d\'avant ton inscription.',
      updates: 'Mises à jour bêta', updatesHelp: 'Recevoir les versions de test avant tout le monde (elles peuvent avoir des bugs). Désactivé : tu restes sur les versions publiques.',
      channelBeta: 'Tu suis les versions bêta.', channelLatest: 'Tu suis les versions publiques.',
      sent: 'Envoyé pendant cette session : {c} persos · {s} fiches · {d} séances au mannequin · {r} tests',
      sheetTip: 'Ouvre ta fiche d\'attributs en jeu (C) une fois par session : le TOB en a besoin pour comparer ses stats à celles du jeu.', last: 'Derniers envois', none: 'Rien d\'envoyé pour l\'instant.',
      kind_sheet: 'Fiche de stats', kind_dummy: 'Séance au mannequin', kind_run: 'Test',
      char: 'Personnage : {c}', noChar: 'Aucun personnage vu : connecte-toi au jeu.', inDummy: 'Mannequin ouvert',
      protocols: 'Tests à faire', start: 'Démarrer', stop: 'Terminer maintenant', cancel: 'Annuler', running: 'Test en cours : encore {s} s', stopping: 'Envoi…',
      finishTitle: 'Test terminé', recount: 'DPS moyen affiché par le compteur de dégâts du mannequin', recountPh: 'ex. 68,6G ou 68600000000',
      note: 'Remarque (facultatif)', submit: 'Envoyer le test', submitted: 'Test envoyé, merci !', captured: '{n} mesure(s) captée(s) pendant le test.',
      feedback: 'Retour', fb_gap: 'Écart TOB / jeu', fb_bug: 'Bug', fb_idea: 'Idée', fbSend: 'Envoyer', fbSent: 'Merci ! On lit chaque message.', fbLink: 'Lier à ma dernière mesure',
      page: 'Ma page bêta (mesures, retours, quitter)', admin: 'Admin bêta', leave: 'Quitter la bêta et supprimer mes données',
      leaveConfirm: 'Quitter la bêta ? Tes mesures et tes retours sont effacés et tu perds l\'accès au TOB.', error: 'Dernière erreur : {e}',
      yes: 'Oui', no: 'Non',
    },
    // Русский (à faire relire par des joueurs natifs)
    ru: {
      anonTitle: 'Помочь TOB без аккаунта', anonText: 'Аккаунт не нужен: после согласия приложение отправляет характеристики, сессии у манекена и персонажа при входе под анонимным id, созданным приложением (никогда не связан с ПК или именем). Никогда — чаты, обмены или остальной лог.',
      anonBtn: 'Помочь TOB', anonOr: 'Или войди (Настройки › Аккаунт), чтобы получить TOB и гайды на сайте.',
      anonStatus: 'Ты анонимно помогаешь TOB: приложение отправляет замеры, пока ты играешь', anonSignIn: 'Войди (Настройки › Аккаунт, Google или Discord), чтобы открыть TOB на сайте: замеры перейдут в аккаунт без повторного согласия.',
      anonStop: 'Остановить и удалить', anonStopConfirm: 'Перестать помогать TOB? Всё, что отправлено под этим анонимным id, будет удалено.', anonStopped: 'Остановлено: всё, что отправлено под этим анонимным id, удалено.',
      intro: 'Бета открыта для всех: ты раньше всех получаешь планировщик билдов (TOB) и гайды на tlicompanion.com, а взамен приложение отправляет твои замеры, чтобы мы настроили TOB под игру.',
      joinText: 'Бета нужна, чтобы настроить TOB под игру: приложение отправляет твои характеристики, сессии у манекена и персонажа при входе. Никогда — твои чаты, обмены или остальной лог. Можно выйти когда угодно, всё будет удалено.',
      consent: 'Я согласен, что приложение отправляет мои замеры', join: 'Вступить и помочь', needConsent: 'Отметь галочку: бете нужны твои замеры.',
      pendingTitle: 'Теперь бете нужны твои замеры', pendingText: 'Чтобы сохранить доступ к TOB и гайдам, согласись на отправку замеров. Иначе ты потеряешь доступ к бете (больше ничего не удаляется).',
      decline: 'Нет, выйти из беты', declineConfirm: 'Выйти из беты? Ты потеряешь доступ к TOB и гайдам.',
      banner: 'Бета: согласись на отправку замеров, чтобы сохранить доступ →',
      status: 'Ты бета-тестер: приложение отправляет твои замеры, пока ты играешь',
      title: 'Бета-программа', noAccount: 'Войди (Настройки › Аккаунт, через Google или Discord), чтобы вступить в бету.',
      dTitle: 'Вступи в Discord для тестов и отзывов', dHelp: 'Необязательно: там публикуются тестовые протоколы, новости и ответы на твои отзывы.', discordJoin: 'Вступить в Discord',
      sends: 'Что отправляет приложение', s1: 'Характеристики со вкладки «Атрибуты» (клавиша C): названия и значения, при каждом открытии.',
      s2: 'Сессии у манекена: время начала и конца, значение защиты из игры, сообщения манекена.',
      s3: 'Твой персонаж при каждом входе (экипировка, навыки, таланты, пакты, скрижали).', s4: 'То, что ты вводишь в тесте (счётчик урона, настройки, заметка), и твои отзывы.',
      never: 'Никогда не отправляется: остальной лог игры, чаты, обмены. Ничего из того, что было до вступления.',
      updates: 'Бета-обновления', updatesHelp: 'Получать тестовые версии раньше всех (возможны ошибки). Выключено: остаёшься на публичных версиях.',
      channelBeta: 'Ты получаешь бета-версии.', channelLatest: 'Ты получаешь публичные версии.',
      sent: 'Отправлено за сессию: {c} персонажей · {s} листов · {d} сессий у манекена · {r} тестов',
      sheetTip: 'Открой лист характеристик в игре (C) раз за сессию: TOB сравнивает с ним свои значения.', last: 'Последние отправки', none: 'Пока ничего не отправлено.',
      kind_sheet: 'Характеристики', kind_dummy: 'Сессия у манекена', kind_run: 'Тест',
      char: 'Персонаж: {c}', noChar: 'Персонаж не найден: зайди в игру.', inDummy: 'Манекен открыт',
      protocols: 'Тесты', start: 'Старт', stop: 'Завершить', cancel: 'Отмена', running: 'Тест идёт: осталось {s} с', stopping: 'Отправка…',
      finishTitle: 'Тест завершён', recount: 'Средний DPS со счётчика урона манекена', recountPh: 'напр. 68.6G или 68600000000',
      note: 'Заметка (необязательно)', submit: 'Отправить тест', submitted: 'Тест отправлен, спасибо!', captured: 'Замеров во время теста: {n}.',
      feedback: 'Отзыв', fb_gap: 'Расхождение TOB / игра', fb_bug: 'Ошибка', fb_idea: 'Идея', fbSend: 'Отправить', fbSent: 'Спасибо! Мы читаем каждое сообщение.', fbLink: 'Привязать к последнему замеру',
      page: 'Моя бета-страница (замеры, отзывы, выход)', admin: 'Админка беты', leave: 'Выйти из беты и удалить мои данные',
      leaveConfirm: 'Выйти из беты? Твои замеры и отзывы будут удалены, доступ к TOB пропадёт.', error: 'Последняя ошибка: {e}',
      yes: 'Да', no: 'Нет',
    },
    // 简体中文 (à faire relire par des joueurs natifs)
    zh: {
      anonTitle: '无需账号帮助 TOB', anonText: '无需账号：同意后，应用会以应用生成的匿名 id（绝不关联你的电脑或名字）发送你的属性面板、训练木桩记录和登录时的角色。绝不发送你的聊天、交易或日志的其他部分。',
      anonBtn: '帮助 TOB', anonOr: '或登录（设置 › 账号），在网站上也能使用 TOB 和攻略。',
      anonStatus: '你正在匿名帮助 TOB：玩游戏时应用会发送你的数据', anonSignIn: '登录（设置 › 账号，Google 或 Discord）即可在网站上打开 TOB：你的数据会转到账号，无需再次同意。',
      anonStop: '停止并删除', anonStopConfirm: '停止帮助 TOB？以此匿名 id 发送的所有数据都会被删除。', anonStopped: '已停止：以此匿名 id 发送的所有数据已删除。',
      intro: '测试对所有人开放：你可以抢先在 tlicompanion.com 使用构筑规划器（TOB）和攻略，作为交换，应用会发送你的数据，帮助我们按游戏校准 TOB。',
      joinText: '测试用于按游戏校准 TOB：应用会发送你的属性面板、训练木桩记录和登录时的角色。绝不发送你的聊天、交易或日志的其他部分。你可以随时退出，所有数据都会被删除。',
      consent: '我同意应用发送我的数据', join: '加入并帮助', needConsent: '请勾选：测试需要你的数据。',
      pendingTitle: '测试现在需要你的数据', pendingText: '要保留 TOB 和攻略的访问权限，请同意应用发送你的数据。否则你将失去测试资格（不会删除其他内容）。',
      decline: '不用了，退出测试', declineConfirm: '退出测试？你将失去 TOB 和攻略的访问权限。',
      banner: '测试：同意发送数据以保留访问权限 →',
      status: '你是测试玩家：玩游戏时应用会发送你的数据',
      title: '测试计划', noAccount: '请登录（设置 › 账号，使用 Google 或 Discord）以加入测试。',
      dTitle: '加入 Discord 参与测试和反馈', dHelp: '可选：测试流程、更新消息和对你反馈的回复都会发布在那里。', discordJoin: '加入 Discord',
      sends: '应用发送的内容', s1: '属性页（C 键）的属性面板：每次打开时的名称与数值。',
      s2: '训练木桩记录：开始与结束时间、游戏显示的防御值、木桩提示信息。',
      s3: '每次登录时的角色（装备、技能、天赋、契约、石板）。', s4: '你在测试中填写的内容（伤害统计、设置、备注）以及你的反馈。',
      never: '绝不发送：游戏日志的其他部分、聊天、交易。加入之前的任何内容都不会发送。',
      updates: '测试版更新', updatesHelp: '抢先获取测试版本（可能有错误）。关闭后保持公开版本。',
      channelBeta: '正在使用测试版本通道。', channelLatest: '正在使用公开版本通道。',
      sent: '本次已发送：{c} 个角色 · {s} 份属性面板 · {d} 次木桩记录 · {r} 次测试',
      sheetTip: '每次游戏请在游戏中打开一次属性面板（C）：TOB 需要用它来对比游戏数值。', last: '最近发送', none: '尚未发送任何内容。',
      kind_sheet: '属性面板', kind_dummy: '木桩记录', kind_run: '测试',
      char: '角色：{c}', noChar: '尚未检测到角色：请登录游戏。', inDummy: '训练木桩已打开',
      protocols: '待做测试', start: '开始', stop: '立即结束', cancel: '取消', running: '测试进行中：剩余 {s} 秒', stopping: '发送中…',
      finishTitle: '测试结束', recount: '木桩伤害统计显示的平均 DPS', recountPh: '例如 68.6G 或 68600000000',
      note: '备注（可选）', submit: '发送测试', submitted: '测试已发送，谢谢！', captured: '测试期间采集了 {n} 条数据。',
      feedback: '反馈', fb_gap: 'TOB 与游戏的差异', fb_bug: '错误', fb_idea: '建议', fbSend: '发送', fbSent: '谢谢！每条消息我们都会阅读。', fbLink: '关联到我最近的数据',
      page: '我的测试页面（数据、反馈、退出）', admin: '测试管理', leave: '退出测试并删除我的数据',
      leaveConfirm: '退出测试？你的数据和反馈将被删除，并失去 TOB 访问权限。', error: '最近的错误：{e}',
      yes: '是', no: '否',
    },
  };
  const bt = (k, v) => String((S[LANG] || S.en)[k] || S.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
  const loc = (o) => (o && (o[LANG] || o.en)) || '';
  let st = null;          // dernier état bêta reçu (snapshot.beta)
  let protocols = null;   // protocoles du serveur
  let sig = '';
  let msg = '';
  let tick = null;
  let loadingP = false;
  const parseDps = (v) => {
    const m = /^\s*([\d\s.,]+)\s*([kmgtb]?)\s*$/i.exec(String(v || ''));
    if (!m) return v === '' ? '' : NaN;
    const n = parseFloat(m[1].replace(/\s/g, '').replace(',', '.'));
    return Math.round(n * ({ '': 1, k: 1e3, m: 1e6, g: 1e9, b: 1e9, t: 1e12 }[m[2].toLowerCase()]));
  };
  const call = async (name, arg) => { try { return await tli.beta(name, arg); } catch (e) { msg = String(e.message || e).replace(/^Error invoking remote method 'beta': (Error: )?/, ''); render(true); throw e; } };

  function whatSent() {
    return `<div class="set-l"><b>${esc(bt('sends'))}</b><ul style="margin:6px 0">${['s1', 's2', 's3', 's4'].map((k) => `<li>${esc(bt(k))}</li>`).join('')}</ul>
      <div class="help">${esc(bt('never'))}</div></div>`;
  }

  function protoHtml(p) {
    const run = st.run;
    const mine = run && run.protocolId === p.id;
    const busy = run && !mine;
    const fields = (p.settings || []).map((f) => `<label style="display:block;margin:4px 0">${esc(loc(f.label))}
      ${f.type === 'bool' ? `<input type="checkbox" data-pset="${esc(f.key)}">` : `<input type="${f.type === 'number' ? 'number' : 'text'}" data-pset="${esc(f.key)}" maxlength="80" style="width:220px">`}</label>`).join('');
    let action = '';
    if (mine && run.finished) {
      action = `<div class="card" style="margin-top:8px"><b>${esc(bt('finishTitle'))}</b><div class="help">${esc(bt('captured', { n: run.captures }))}</div>
        ${p.askRecount ? `<label style="display:block;margin:6px 0">${esc(bt('recount'))}<br><input type="text" id="bRecount" placeholder="${esc(bt('recountPh'))}" style="width:240px"></label>` : ''}
        <label style="display:block;margin:6px 0">${esc(bt('note'))}<br><textarea id="bNote" rows="2" maxlength="1000" style="width:100%"></textarea></label>
        <button class="btn primary" id="bSubmit">${esc(bt('submit'))}</button> <button class="btn" id="bCancel">${esc(bt('cancel'))}</button></div>`;
    } else if (mine) {
      action = `<div style="margin-top:8px"><b id="bLeft">${esc(run.stopping ? bt('stopping') : bt('running', { s: Math.max(0, Math.ceil((run.endsAt - Date.now()) / 1000)) }))}</b>
        <button class="btn" id="bStop">${esc(bt('stop'))}</button> <button class="btn" id="bCancel">${esc(bt('cancel'))}</button></div>`;
    } else {
      action = `<div style="margin-top:8px">${fields}<button class="btn primary" data-pstart="${esc(p.id)}" ${busy ? 'disabled' : ''}>${esc(bt('start'))}</button></div>`;
    }
    return `<details class="card" style="margin:8px 0" ${mine ? 'open' : ''} data-proto="${esc(p.id)}"><summary><b>${esc(loc(p.title))}</b> <span class="muted">· ${p.timerS} s</span></summary>
      <p class="muted">${esc(loc(p.goal))}</p><ol>${(p.steps || []).map((x) => `<li>${esc(loc(x))}</li>`).join('')}</ol>${action}</details>`;
  }

  function render(force) {
    const root = $('betaBox');
    if (!root || !st) return;
    const key = JSON.stringify([LANG, st, !!protocols, msg]);
    if (!force && key === sig) return;
    // Ne pas effacer ce que le joueur est en train de taper.
    const active = document.activeElement;
    if (!force && active && root.contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName)) return;
    sig = key;
    const msgHtml = msg ? `<div class="card" style="margin-bottom:10px">${esc(msg)}</div>` : '';
    const discordCard = `<div class="card" style="margin:12px 0;max-width:760px"><b>${esc(bt('dTitle'))}</b><div class="help">${esc(bt('dHelp'))}</div>
      <button class="btn" id="bDiscord" style="margin-top:6px;background:#5865f2;color:#fff;border-color:#5865f2">${esc(bt('discordJoin'))}</button></div>`;
    const wireDiscord = () => { if ($('bDiscord')) $('bDiscord').onclick = () => tli.openDiscord(); };
    if (!st.account && !st.anon) {
      root.innerHTML = `${msgHtml}<div class="card" style="margin:10px 0;max-width:760px"><b>${esc(bt('anonTitle'))}</b><p>${esc(bt('anonText'))}</p>
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" id="bConsent"><b>${esc(bt('consent'))}</b></label>
        <button class="btn primary" id="bAnon">${esc(bt('anonBtn'))}</button>
        <details style="margin-top:10px"><summary class="muted">${esc(bt('sends'))}</summary>${whatSent()}</details></div>
        <p class="muted">${esc(bt('anonOr'))}</p>${discordCard}`;
      wireDiscord();
      $('bAnon').onclick = async () => {
        if (!$('bConsent').checked) { msg = bt('needConsent'); render(true); return; }
        st = await call('anonJoin', { consent: true }); msg = ''; await loadProtocols(); render(true);
      };
      return;
    }
    // Pas testeur (ou inscrit sans accord) : une case obligatoire, « Rejoindre et aider ».
    if (st.account && !st.beta) {
      const pending = !!st.pending;
      root.innerHTML = `${msgHtml}${pending ? `<div class="card" style="margin-bottom:10px;max-width:760px"><b>${esc(bt('pendingTitle'))}</b><p>${esc(bt('pendingText'))}</p></div>` : `<p>${esc(bt('intro'))}</p>`}
        <div class="card" style="margin:10px 0;max-width:760px"><p>${esc(bt('joinText'))}</p>
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" id="bConsent"><b>${esc(bt('consent'))}</b></label>
        <button class="btn primary" id="bJoin">${esc(bt('join'))}</button>${pending ? ` <button class="btn" id="bDecline">${esc(bt('decline'))}</button>` : ''}
        <details style="margin-top:10px"><summary class="muted">${esc(bt('sends'))}</summary>${whatSent()}</details></div>${discordCard}`;
      wireDiscord();
      $('bJoin').onclick = async () => {
        if (!$('bConsent').checked) { msg = bt('needConsent'); render(true); return; }
        st = await call('join', { consent: true }); msg = ''; await loadProtocols(); render(true);
      };
      if ($('bDecline')) $('bDecline').onclick = async () => { if (!confirm(bt('declineConfirm'))) return; st = await call('decline'); msg = ''; render(true); };
      return;
    }
    const sent = st.sent || {};
    root.innerHTML = `${msgHtml}
      <p><b>✓ ${esc(bt(st.anon ? 'anonStatus' : 'status'))}</b> · <span class="muted">${esc(st.char ? bt('char', { c: st.char }) : bt('noChar'))}${st.inDummy ? ' · ' + esc(bt('inDummy')) : ''}</span></p>
      ${st.anon ? `<p class="muted">${esc(bt('anonSignIn'))}</p>` : ''}
      ${st.anon ? '' : `<div class="settings">
        <div>${esc(bt('updates'))}</div><div><label><input type="checkbox" id="bUpd" ${st.updates ? 'checked' : ''}> ${esc(st.channel === 'beta' ? bt('channelBeta') : bt('channelLatest'))}</label></div>
        <div class="help">${esc(bt('updatesHelp'))}</div>
      </div>`}
      ${st.needSheet ? `<p><b>💡 ${esc(bt('sheetTip'))}</b></p>` : ''}
      <p class="muted">${esc(bt('sent', { c: sent.char || 0, s: sent.sheet || 0, d: sent.dummy || 0, r: sent.run || 0 }))}${st.error ? ' · ' + esc(bt('error', { e: st.error })) : ''}</p>
      ${st.recent && st.recent.length ? `<div class="muted small">${esc(bt('last'))} : ${st.recent.slice(0, 5).map((x) => `${esc(bt('kind_' + x.kind))} #${x.id}`).join(' · ')}</div>` : ''}
      <h3 style="margin-top:16px">${esc(bt('protocols'))}</h3>
      ${protocols ? protocols.protocols.map(protoHtml).join('') : '<p class="muted">…</p>'}
      ${st.anon ? `<div style="margin-top:16px"><button class="btn danger" id="bAnonStop">${esc(bt('anonStop'))}</button></div>` : `<h3 style="margin-top:16px">${esc(bt('feedback'))}</h3>
      <div><select id="bFbKind">${['gap', 'bug', 'idea'].map((k) => `<option value="${k}">${esc(bt('fb_' + k))}</option>`).join('')}</select>
        ${st.recent && st.recent.length ? `<label style="margin-left:10px"><input type="checkbox" id="bFbLink" checked> ${esc(bt('fbLink'))}</label>` : ''}</div>
      <textarea id="bFbMsg" rows="4" maxlength="4000" style="width:100%;max-width:760px;margin-top:6px"></textarea>
      <div><button class="btn primary" id="bFbSend">${esc(bt('fbSend'))}</button></div>
      <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="bPage">${esc(bt('page'))}</button>
        ${st.admin ? `<button class="btn" id="bAdmin">${esc(bt('admin'))}</button>` : ''}<button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div>`}
      <details style="margin-top:12px"><summary class="muted">${esc(bt('sends'))}</summary>${whatSent()}</details>${discordCard}`;
    wireDiscord();

    if ($('bAnonStop')) $('bAnonStop').onclick = async () => {
      if (!confirm(bt('anonStopConfirm'))) return;
      st = await call('anonStop'); msg = bt('anonStopped'); protocols = null; render(true);
    };
    if ($('bUpd')) $('bUpd').onchange = async (e) => { st = await call('updates', { on: e.target.checked }); render(true); };
    for (const b of root.querySelectorAll('[data-pstart]')) b.onclick = async () => {
      const p = protocols.protocols.find((x) => x.id === b.dataset.pstart);
      const box = b.closest('[data-proto]');
      const conf = {};
      for (const i of box.querySelectorAll('[data-pset]')) conf[i.dataset.pset] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value;
      msg = '';
      st = await call('runStart', { protocolId: p.id, timerS: p.timerS, settings: conf });
      render(true);
    };
    if ($('bStop')) $('bStop').onclick = async () => { st = await call('runStop'); render(true); };
    if ($('bCancel')) $('bCancel').onclick = async () => { st = await call('runCancel'); render(true); };
    if ($('bSubmit')) $('bSubmit').onclick = async () => {
      const v = $('bRecount') ? parseDps($('bRecount').value) : '';
      if (Number.isNaN(v)) { $('bRecount').focus(); return; }
      st = await call('runSubmit', { recountDps: v === '' ? null : v, note: $('bNote').value });
      msg = bt('submitted'); render(true);
    };
    if ($('bFbSend')) $('bFbSend').onclick = async () => {
      const m = $('bFbMsg').value.trim();
      if (m.length < 3) { $('bFbMsg').focus(); return; }
      const link = $('bFbLink') && $('bFbLink').checked && st.recent[0] ? st.recent[0].id : null;
      await call('feedback', { kind: $('bFbKind').value, message: m, captureId: link });
      msg = bt('fbSent'); render(true);
    };
    if ($('bPage')) $('bPage').onclick = () => tli.beta('openPage', {});
    if ($('bAdmin')) $('bAdmin').onclick = () => tli.beta('openPage', { admin: true });
    if ($('bLeave')) $('bLeave').onclick = async () => {
      if (!confirm(bt('leaveConfirm'))) return;
      st = await call('leave'); msg = ''; protocols = null; render(true);
    };
  }

  async function loadProtocols() {
    if (!st || !(st.beta || st.anon)) return;
    try { protocols = await tli.beta('protocols'); } catch { protocols = { protocols: [] }; }
  }

  // Minuteur du test en cours : seul le texte change (pas tout le panneau).
  function startTick() {
    clearInterval(tick);
    tick = setInterval(() => {
      const el = $('bLeft');
      if (!el || !st || !st.run || st.run.finished || st.run.stopping) return;
      el.textContent = bt('running', { s: Math.max(0, Math.ceil((st.run.endsAt - Date.now()) / 1000)) });
    }, 500);
  }

  return {
    async show() {
      $('betaTitle').textContent = bt('title');
      try { st = await tli.beta('refresh'); } catch { /* hors ligne */ }
      if (st && (st.beta || st.anon) && !protocols) await loadProtocols();
      startTick();
      render(true);
    },
    // Bandeau en haut de l'app : inscrit qui doit accepter l'envoi des mesures pour garder son accès bêta.
    banner(s) {
      const b = $('betaBanner');
      if (!b) return;
      const on = !!(s && !s.beta && s.pending);
      b.hidden = !on;
      if (on) { b.textContent = '🔔 ' + bt('banner'); b.onclick = (e) => { e.preventDefault(); showTab('sbeta'); }; }
    },
    update(s) {
      if (!s) return;
      st = s;
      if (!$('sbeta') || !$('sbeta').classList.contains('on')) return;
      if ((s.beta || s.anon) && !protocols && !loadingP) { loadingP = true; loadProtocols().then(() => { loadingP = false; render(true); }); }
      render(false);
    },
  };
})();
