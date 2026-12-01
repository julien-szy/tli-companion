// Réglages › Bêta : entrer dans le programme (code + accord), ce qui est envoyé, réglages (envoi des mesures,
// mises à jour bêta), protocoles de test avec minuteur, retours. Le travail est fait par main.js (ipc « beta »).
const Beta = (() => {
  const S = {
    en: {
      discordReq: 'Joining our Discord server is required: the application page asks you to connect Discord.', discordJoin: 'Join the Discord',
      applyBtn: 'Apply to the beta', applyHelp: 'The page opens in your browser (sign in with Google there). Accepted players see it here.',
      pending: 'Your application is pending. We will answer soon: this page updates by itself.', refused: 'Your application was not accepted this time. You can apply again in a few days.',
      accepted: 'You are accepted in the beta! One last step: choose whether the app may send your game data.', consentBtn: 'I agree, start sending',
      banner: 'You are accepted in the beta! One last step →', orCode: 'Got an invitation code?', noAccountApply: 'You can apply right away: the page asks you to sign in with Google.',
      title: 'Beta program', noAccount: 'Sign in with Google (Settings › Account) to join the beta.',
      intro: 'Beta testers see the build planner (TOB) and the guides on tlicompanion.com, and help make TOB match the game: the app sends the measurements by itself, with nothing to send by hand.',
      sends: 'What the app sends', s1: 'The stat sheet of the Attributes tab (C key): names and numbers, each time you open it.',
      s2: 'Training dummy sessions: start and end time, the defense value shown by the game, the dummy\'s messages.',
      s3: 'Your character at each login (gear, skills, talents, pacts, slates).', s4: 'What you type in a test (damage counter, settings, note) and your feedback.',
      never: 'Never sent: the rest of the game log, your chats, your trades. Nothing from before you joined.',
      code: 'Invitation code', consent: 'I agree that TLI Companion collects the data above while I am in the beta. I can leave at any time and everything is deleted.',
      join: 'Join the beta', needConsent: 'Tick the box to agree.', badCode: 'This code is not valid or was already used.',
      status: 'You are a beta tester', capture: 'Send my game data', captureHelp: 'Stat sheets, dummy sessions and tests. Off: nothing is sent.',
      updates: 'Beta updates', updatesHelp: 'Get test versions before everyone (they may have bugs). Off: you stay on public versions.',
      channelBeta: 'Following the beta versions.', channelLatest: 'Following the public versions.',
      sent: 'Sent this session: {s} sheets · {d} dummy sessions · {r} tests', last: 'Last sends', none: 'Nothing sent yet.',
      kind_sheet: 'Stat sheet', kind_dummy: 'Dummy session', kind_run: 'Test',
      char: 'Character: {c}', noChar: 'No character seen yet: log in to the game.', inDummy: 'Training dummy open',
      protocols: 'Tests to run', start: 'Start', stop: 'Finish now', cancel: 'Cancel', running: 'Test running: {s} s left', stopping: 'Sending…',
      finishTitle: 'Test finished', recount: 'Average DPS shown by the dummy\'s damage counter', recountPh: 'e.g. 68.6G or 68600000000',
      note: 'Note (optional)', submit: 'Send the test', submitted: 'Test sent, thank you!', captured: '{n} measurement(s) captured during the test.',
      captureOff: 'Turn on "Send my game data" to run a test.',
      feedback: 'Feedback', fb_gap: 'TOB / game gap', fb_bug: 'Bug', fb_idea: 'Idea', fbSend: 'Send', fbSent: 'Thanks! We read every message.', fbLink: 'Link to my last measurement',
      page: 'My beta page (measurements, feedback, leave)', admin: 'Beta admin', leave: 'Leave the beta and delete my data',
      leaveConfirm: 'Leave the beta? Your measurements and feedback are deleted and you lose access to TOB.', error: 'Last error: {e}',
      yes: 'Yes', no: 'No',
    },
    fr: {
      discordReq: 'Rejoindre notre serveur Discord est obligatoire : la page de candidature te demande de connecter Discord.', discordJoin: 'Rejoindre le Discord',
      applyBtn: 'Postuler à la bêta', applyHelp: 'La page s\'ouvre dans ton navigateur (connexion avec Google). Les joueurs acceptés le voient ici.',
      pending: 'Ta candidature est en attente. On te répond vite : cette page se met à jour toute seule.', refused: 'Ta candidature n\'a pas été retenue cette fois. Tu pourras repostuler dans quelques jours.',
      accepted: 'Tu es accepté dans la bêta ! Dernière étape : choisis si l\'app peut envoyer tes données de jeu.', consentBtn: 'J\'accepte, commencer l\'envoi',
      banner: 'Tu es accepté dans la bêta ! Dernière étape →', orCode: 'Tu as un code d\'invitation ?', noAccountApply: 'Tu peux postuler tout de suite : la page te demande de te connecter avec Google.',
      title: 'Programme bêta', noAccount: 'Connecte-toi avec Google (Réglages › Compte) pour rejoindre la bêta.',
      intro: 'Les bêta-testeurs voient le planificateur de builds (TOB) et les guides sur tlicompanion.com, et aident à caler le TOB sur le jeu : l\'app envoie les mesures toute seule, rien à envoyer à la main.',
      sends: 'Ce que l\'app envoie', s1: 'La fiche de stats de l\'onglet Attributs (touche C) : noms et valeurs, à chaque ouverture.',
      s2: 'Les séances au mannequin : heure de début et de fin, la défense affichée par le jeu, les messages du mannequin.',
      s3: 'Ton personnage à chaque connexion (équipement, sorts, talents, pactes, tablettes).', s4: 'Ce que tu tapes dans un test (compteur de dégâts, réglages, remarque) et tes retours.',
      never: 'Jamais envoyé : le reste du log du jeu, tes discussions, tes échanges. Rien d\'avant ton inscription.',
      code: 'Code d\'invitation', consent: 'J\'accepte que TLI Companion recueille les données ci-dessus pendant que je suis dans la bêta. Je peux partir à tout moment et tout est effacé.',
      join: 'Rejoindre la bêta', needConsent: 'Coche la case pour donner ton accord.', badCode: 'Ce code n\'est pas valable ou a déjà servi.',
      status: 'Tu es bêta-testeur', capture: 'Envoyer mes données de jeu', captureHelp: 'Fiches de stats, séances au mannequin et tests. Désactivé : rien n\'est envoyé.',
      updates: 'Mises à jour bêta', updatesHelp: 'Recevoir les versions de test avant tout le monde (elles peuvent avoir des bugs). Désactivé : tu restes sur les versions publiques.',
      channelBeta: 'Tu suis les versions bêta.', channelLatest: 'Tu suis les versions publiques.',
      sent: 'Envoyé pendant cette session : {s} fiches · {d} séances au mannequin · {r} tests', last: 'Derniers envois', none: 'Rien d\'envoyé pour l\'instant.',
      kind_sheet: 'Fiche de stats', kind_dummy: 'Séance au mannequin', kind_run: 'Test',
      char: 'Personnage : {c}', noChar: 'Aucun personnage vu : connecte-toi au jeu.', inDummy: 'Mannequin ouvert',
      protocols: 'Tests à faire', start: 'Démarrer', stop: 'Terminer maintenant', cancel: 'Annuler', running: 'Test en cours : encore {s} s', stopping: 'Envoi…',
      finishTitle: 'Test terminé', recount: 'DPS moyen affiché par le compteur de dégâts du mannequin', recountPh: 'ex. 68,6G ou 68600000000',
      note: 'Remarque (facultatif)', submit: 'Envoyer le test', submitted: 'Test envoyé, merci !', captured: '{n} mesure(s) captée(s) pendant le test.',
      captureOff: 'Active « Envoyer mes données de jeu » pour faire un test.',
      feedback: 'Retour', fb_gap: 'Écart TOB / jeu', fb_bug: 'Bug', fb_idea: 'Idée', fbSend: 'Envoyer', fbSent: 'Merci ! On lit chaque message.', fbLink: 'Lier à ma dernière mesure',
      page: 'Ma page bêta (mesures, retours, quitter)', admin: 'Admin bêta', leave: 'Quitter la bêta et supprimer mes données',
      leaveConfirm: 'Quitter la bêta ? Tes mesures et tes retours sont effacés et tu perds l\'accès au TOB.', error: 'Dernière erreur : {e}',
      yes: 'Oui', no: 'Non',
    },
    // Русский (à faire relire par des joueurs natifs)
    ru: {
      discordReq: 'Вступить в наш сервер Discord обязательно: на странице заявки нужно подключить Discord.', discordJoin: 'Вступить в Discord',
      applyBtn: 'Подать заявку в бету', applyHelp: 'Страница откроется в браузере (вход через Google). Принятые игроки увидят это здесь.',
      pending: 'Твоя заявка на рассмотрении. Скоро ответим: страница обновится сама.', refused: 'Твоя заявка в этот раз не принята. Можно подать снова через несколько дней.',
      accepted: 'Ты принят в бету! Последний шаг: реши, может ли приложение отправлять твои игровые данные.', consentBtn: 'Согласен, начать отправку',
      banner: 'Ты принят в бету! Последний шаг →', orCode: 'Есть код приглашения?', noAccountApply: 'Можно подать заявку сразу: страница попросит войти через Google.',
      title: 'Бета-программа', noAccount: 'Войди через Google (Настройки › Аккаунт), чтобы участвовать в бете.',
      intro: 'Бета-тестеры получают планировщик билдов (TOB) и гайды на tlicompanion.com и помогают сделать TOB точным: приложение само отправляет замеры, вручную ничего не нужно.',
      sends: 'Что отправляет приложение', s1: 'Характеристики со вкладки «Атрибуты» (клавиша C): названия и значения, при каждом открытии.',
      s2: 'Сессии у манекена: время начала и конца, значение защиты из игры, сообщения манекена.',
      s3: 'Твой персонаж при каждом входе (экипировка, навыки, таланты, пакты, скрижали).', s4: 'То, что ты вводишь в тесте (счётчик урона, настройки, заметка), и твои отзывы.',
      never: 'Никогда не отправляется: остальной лог игры, чаты, обмены. Ничего из того, что было до вступления.',
      code: 'Код приглашения', consent: 'Я согласен, что TLI Companion собирает перечисленные данные, пока я в бете. Я могу выйти в любой момент, и всё будет удалено.',
      join: 'Вступить в бету', needConsent: 'Отметь галочку, чтобы дать согласие.', badCode: 'Код недействителен или уже использован.',
      status: 'Ты бета-тестер', capture: 'Отправлять мои игровые данные', captureHelp: 'Характеристики, сессии у манекена и тесты. Выключено: ничего не отправляется.',
      updates: 'Бета-обновления', updatesHelp: 'Получать тестовые версии раньше всех (возможны ошибки). Выключено: остаёшься на публичных версиях.',
      channelBeta: 'Ты получаешь бета-версии.', channelLatest: 'Ты получаешь публичные версии.',
      sent: 'Отправлено за сессию: {s} листов · {d} сессий у манекена · {r} тестов', last: 'Последние отправки', none: 'Пока ничего не отправлено.',
      kind_sheet: 'Характеристики', kind_dummy: 'Сессия у манекена', kind_run: 'Тест',
      char: 'Персонаж: {c}', noChar: 'Персонаж не найден: зайди в игру.', inDummy: 'Манекен открыт',
      protocols: 'Тесты', start: 'Старт', stop: 'Завершить', cancel: 'Отмена', running: 'Тест идёт: осталось {s} с', stopping: 'Отправка…',
      finishTitle: 'Тест завершён', recount: 'Средний DPS со счётчика урона манекена', recountPh: 'напр. 68.6G или 68600000000',
      note: 'Заметка (необязательно)', submit: 'Отправить тест', submitted: 'Тест отправлен, спасибо!', captured: 'Замеров во время теста: {n}.',
      captureOff: 'Включи «Отправлять мои игровые данные», чтобы пройти тест.',
      feedback: 'Отзыв', fb_gap: 'Расхождение TOB / игра', fb_bug: 'Ошибка', fb_idea: 'Идея', fbSend: 'Отправить', fbSent: 'Спасибо! Мы читаем каждое сообщение.', fbLink: 'Привязать к последнему замеру',
      page: 'Моя бета-страница (замеры, отзывы, выход)', admin: 'Админка беты', leave: 'Выйти из беты и удалить мои данные',
      leaveConfirm: 'Выйти из беты? Твои замеры и отзывы будут удалены, доступ к TOB пропадёт.', error: 'Последняя ошибка: {e}',
      yes: 'Да', no: 'Нет',
    },
    // 简体中文 (à faire relire par des joueurs natifs)
    zh: {
      discordReq: '必须加入我们的 Discord 服务器：申请页面会要求你连接 Discord。', discordJoin: '加入 Discord',
      applyBtn: '申请加入测试', applyHelp: '页面会在浏览器中打开（使用 Google 登录）。被接受的玩家会在这里看到。',
      pending: '你的申请正在审核中，我们会尽快答复：此页面会自动更新。', refused: '你的申请这次未通过，几天后可以再次申请。',
      accepted: '你已被接受加入测试！最后一步：选择是否允许应用发送你的游戏数据。', consentBtn: '我同意，开始发送',
      banner: '你已被接受加入测试！最后一步 →', orCode: '有邀请码？', noAccountApply: '你可以立即申请：页面会要求你使用 Google 登录。',
      title: '测试计划', noAccount: '请先使用 Google 登录（设置 › 账号）再加入测试。',
      intro: '测试玩家可以在 tlicompanion.com 使用构筑规划器（TOB）和攻略，并帮助 TOB 与游戏数值一致：应用会自动发送数据，无需手动操作。',
      sends: '应用发送的内容', s1: '属性页（C 键）的属性面板：每次打开时的名称与数值。',
      s2: '训练木桩记录：开始与结束时间、游戏显示的防御值、木桩提示信息。',
      s3: '每次登录时的角色（装备、技能、天赋、契约、石板）。', s4: '你在测试中填写的内容（伤害统计、设置、备注）以及你的反馈。',
      never: '绝不发送：游戏日志的其他部分、聊天、交易。加入之前的任何内容都不会发送。',
      code: '邀请码', consent: '我同意在参加测试期间由 TLI Companion 收集上述数据。我可以随时退出，所有数据都会被删除。',
      join: '加入测试', needConsent: '请勾选以表示同意。', badCode: '邀请码无效或已被使用。',
      status: '你是测试玩家', capture: '发送我的游戏数据', captureHelp: '属性面板、木桩记录和测试。关闭后不发送任何内容。',
      updates: '测试版更新', updatesHelp: '抢先获取测试版本（可能有错误）。关闭后保持公开版本。',
      channelBeta: '正在使用测试版本通道。', channelLatest: '正在使用公开版本通道。',
      sent: '本次已发送：{s} 份属性面板 · {d} 次木桩记录 · {r} 次测试', last: '最近发送', none: '尚未发送任何内容。',
      kind_sheet: '属性面板', kind_dummy: '木桩记录', kind_run: '测试',
      char: '角色：{c}', noChar: '尚未检测到角色：请登录游戏。', inDummy: '训练木桩已打开',
      protocols: '待做测试', start: '开始', stop: '立即结束', cancel: '取消', running: '测试进行中：剩余 {s} 秒', stopping: '发送中…',
      finishTitle: '测试结束', recount: '木桩伤害统计显示的平均 DPS', recountPh: '例如 68.6G 或 68600000000',
      note: '备注（可选）', submit: '发送测试', submitted: '测试已发送，谢谢！', captured: '测试期间采集了 {n} 条数据。',
      captureOff: '请开启“发送我的游戏数据”后再进行测试。',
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
      action = `<div style="margin-top:8px">${fields}<button class="btn primary" data-pstart="${esc(p.id)}" ${busy || !st.capture ? 'disabled' : ''}>${esc(bt('start'))}</button>
        ${!st.capture ? `<span class="muted small"> ${esc(bt('captureOff'))}</span>` : ''}</div>`;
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
    const applyBtn = `<button class="btn primary" id="bApply">${esc(bt('applyBtn'))}</button> <button class="btn" id="bDiscord" style="background:#5865f2;color:#fff;border-color:#5865f2">${esc(bt('discordJoin'))}</button>
      <div class="muted small" style="margin-top:6px">${esc(bt('discordReq'))} ${esc(bt('applyHelp'))}</div>`;
    const wireApply = () => {
      if ($('bApply')) $('bApply').onclick = () => tli.beta('apply');
      if ($('bDiscord')) $('bDiscord').onclick = () => tli.openDiscord();
    };
    if (!st.account) { root.innerHTML = `${msgHtml}<p>${esc(bt('intro'))}</p>${whatSent()}<p class="muted">${esc(bt('noAccountApply'))}</p><p>${applyBtn}</p><p class="muted small">${esc(bt('noAccount'))}</p>`; wireApply(); return; }
    if (!st.beta) {
      const ap = st.apply;
      root.innerHTML = `${msgHtml}<p>${esc(bt('intro'))}</p>
        ${ap === 'pending' ? `<div class="card" style="margin:10px 0">⏳ ${esc(bt('pending'))}</div>` : `${ap === 'refused' ? `<div class="card" style="margin:10px 0">${esc(bt('refused'))}</div>` : ''}<p>${applyBtn}</p>`}
        ${whatSent()}
        <h3 style="margin-top:16px">${esc(bt('orCode'))}</h3>
        <div style="margin-top:6px"><label>${esc(bt('code'))} <input type="text" id="bCode" maxlength="12" placeholder="ABCD-1234" style="width:140px"></label></div>
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0;max-width:760px"><input type="checkbox" id="bConsent"><span>${esc(bt('consent'))}</span></label>
        <button class="btn primary" id="bJoin">${esc(bt('join'))}</button>`;
      wireApply();
      $('bJoin').onclick = async () => {
        if (!$('bConsent').checked) { msg = bt('needConsent'); render(true); return; }
        try { st = await call('join', { code: $('bCode').value, consent: true }); msg = ''; await loadProtocols(); render(true); } catch { msg = bt('badCode'); render(true); }
      };
      return;
    }
    if (!st.consent) {
      root.innerHTML = `${msgHtml}<div class="card" style="margin-bottom:10px">🎉 ${esc(bt('accepted'))}</div>${whatSent()}
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0;max-width:760px"><input type="checkbox" id="bConsent"><span>${esc(bt('consent'))}</span></label>
        <button class="btn primary" id="bOk">${esc(bt('consentBtn'))}</button> <button class="btn danger" id="bLeave">${esc(bt('leave'))}</button>`;
      $('bOk').onclick = async () => {
        if (!$('bConsent').checked) { msg = bt('needConsent'); render(true); return; }
        st = await call('consent', { consent: true }); msg = ''; await loadProtocols(); render(true);
      };
      $('bLeave').onclick = async () => { if (!confirm(bt('leaveConfirm'))) return; st = await call('leave'); msg = ''; protocols = null; render(true); };
      return;
    }
    const sent = st.sent || {};
    root.innerHTML = `${msgHtml}
      <p><b>✓ ${esc(bt('status'))}</b> · <span class="muted">${esc(st.char ? bt('char', { c: st.char }) : bt('noChar'))}${st.inDummy ? ' · ' + esc(bt('inDummy')) : ''}</span></p>
      <div class="settings">
        <div>${esc(bt('capture'))}</div><div><label><input type="checkbox" id="bCap" ${st.capture ? 'checked' : ''}> ${esc(st.capture ? bt('yes') : bt('no'))}</label></div>
        <div class="help">${esc(bt('captureHelp'))}</div>
        <div>${esc(bt('updates'))}</div><div><label><input type="checkbox" id="bUpd" ${st.updates ? 'checked' : ''}> ${esc(st.channel === 'beta' ? bt('channelBeta') : bt('channelLatest'))}</label></div>
        <div class="help">${esc(bt('updatesHelp'))}</div>
      </div>
      <p class="muted">${esc(bt('sent', { s: sent.sheet || 0, d: sent.dummy || 0, r: sent.run || 0 }))}${st.error ? ' · ' + esc(bt('error', { e: st.error })) : ''}</p>
      ${st.recent && st.recent.length ? `<div class="muted small">${esc(bt('last'))} : ${st.recent.slice(0, 5).map((x) => `${esc(bt('kind_' + x.kind))} #${x.id}`).join(' · ')}</div>` : ''}
      <h3 style="margin-top:16px">${esc(bt('protocols'))}</h3>
      ${protocols ? protocols.protocols.map(protoHtml).join('') : '<p class="muted">…</p>'}
      <h3 style="margin-top:16px">${esc(bt('feedback'))}</h3>
      <div><select id="bFbKind">${['gap', 'bug', 'idea'].map((k) => `<option value="${k}">${esc(bt('fb_' + k))}</option>`).join('')}</select>
        ${st.recent && st.recent.length ? `<label style="margin-left:10px"><input type="checkbox" id="bFbLink" checked> ${esc(bt('fbLink'))}</label>` : ''}</div>
      <textarea id="bFbMsg" rows="4" maxlength="4000" style="width:100%;max-width:760px;margin-top:6px"></textarea>
      <div><button class="btn primary" id="bFbSend">${esc(bt('fbSend'))}</button></div>
      <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="bPage">${esc(bt('page'))}</button>
        ${st.admin ? `<button class="btn" id="bAdmin">${esc(bt('admin'))}</button>` : ''}<button class="btn danger" id="bLeave">${esc(bt('leave'))}</button></div>
      <details style="margin-top:12px"><summary class="muted">${esc(bt('sends'))}</summary>${whatSent()}</details>`;

    $('bCap').onchange = async (e) => { st = await call('capture', { on: e.target.checked }); render(true); };
    $('bUpd').onchange = async (e) => { st = await call('updates', { on: e.target.checked }); render(true); };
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
    $('bFbSend').onclick = async () => {
      const m = $('bFbMsg').value.trim();
      if (m.length < 3) { $('bFbMsg').focus(); return; }
      const link = $('bFbLink') && $('bFbLink').checked && st.recent[0] ? st.recent[0].id : null;
      await call('feedback', { kind: $('bFbKind').value, message: m, captureId: link });
      msg = bt('fbSent'); render(true);
    };
    $('bPage').onclick = () => tli.beta('openPage', {});
    if ($('bAdmin')) $('bAdmin').onclick = () => tli.beta('openPage', { admin: true });
    $('bLeave').onclick = async () => {
      if (!confirm(bt('leaveConfirm'))) return;
      st = await call('leave'); msg = ''; protocols = null; render(true);
    };
  }

  async function loadProtocols() {
    if (!st || !st.beta || !st.consent) return;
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
      if (st && st.beta && !protocols) await loadProtocols();
      startTick();
      render(true);
    },
    // Bandeau en haut de l'app : accepté dans la bêta, accord pas encore donné.
    banner(s) {
      const b = $('betaBanner');
      if (!b) return;
      const on = !!(s && s.beta && !s.consent);
      b.hidden = !on;
      if (on) { b.textContent = '🎉 ' + bt('banner'); b.onclick = (e) => { e.preventDefault(); showTab('sbeta'); }; }
    },
    update(s) {
      if (!s) return;
      st = s;
      if (!$('sbeta') || !$('sbeta').classList.contains('on')) return;
      if (s.beta && s.consent && !protocols && !loadingP) { loadingP = true; loadProtocols().then(() => { loadingP = false; render(true); }); }
      render(false);
    },
  };
})();
