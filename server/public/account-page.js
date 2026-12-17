// Page Compte (bêta) : connexion avec Google, profil (pseudo, avatar de héros, bio), raccourcis vers son
// contenu (builds, routes, ce qu'on a aimé), déconnexion et suppression du compte.
const A = {
  en: {
    title: 'My account', intro: 'An account lets you find your builds and farm routes on any computer, on this website and in the app, and like the builds and routes of other players.',
    li1: 'Sign in with Google: we only keep your Google identifier, never your email or your real name.',
    li2: 'Same account on the website and in TLI Companion (Settings › Account).',
    li3: 'Already shared from the app? Sign in from the app first: your pseudo and everything you shared move to your account.',
    signIn: 'Sign in with Google', unavailable: 'Google sign-in is not available yet.', expired: 'The sign-in took too long, please try again.',
    cancelled: 'Sign-in cancelled.', google: 'Google sign-in failed, please try again.', linkedApp: 'TLI Companion is now connected to your account: you can go back to the app.',
    welcome: 'Welcome! Choose the pseudo other players will see.', profile: 'Profile', pseudo: 'Pseudo', bio: 'About me', bioPh: 'Main class, favourite farm, server…',
    avatar: 'Avatar', avatarNone: 'No avatar', save: 'Save', saved: 'Saved.', myBuilds: 'My builds', myRoutes: 'My farm routes',
    likedBuilds: 'Builds I liked', likedRoutes: 'Routes I liked', none: 'Nothing yet.', create: 'Create a build', logout: 'Sign out',
    del: 'Delete my account', delConfirm: 'This deletes your account and everything you shared (builds, routes, likes). Type DELETE to confirm.',
    deleted: 'Your account has been deleted.', since: 'Member since {d}', google2: 'Signed in with Google', privacy: 'Privacy policy',
  },
  fr: {
    title: 'Mon compte', intro: 'Un compte te permet de retrouver tes builds et tes routes de farm sur n\'importe quel ordinateur, sur ce site et dans l\'app, et d\'aimer les builds et routes des autres joueurs.',
    li1: 'Connexion avec Google : on ne garde que ton identifiant Google, jamais ton email ni ton vrai nom.',
    li2: 'Le même compte sur le site et dans TLI Companion (Réglages › Compte).',
    li3: 'Tu as déjà partagé depuis l\'app ? Connecte-toi d\'abord depuis l\'app : ton pseudo et tout ce que tu as partagé passent sur ton compte.',
    signIn: 'Se connecter avec Google', unavailable: 'La connexion Google n\'est pas encore disponible.', expired: 'La connexion a pris trop de temps, réessaie.',
    cancelled: 'Connexion annulée.', google: 'La connexion Google a échoué, réessaie.', linkedApp: 'TLI Companion est maintenant connecté à ton compte : tu peux retourner dans l\'app.',
    welcome: 'Bienvenue ! Choisis le pseudo que verront les autres joueurs.', profile: 'Profil', pseudo: 'Pseudo', bio: 'À propos de moi', bioPh: 'Classe principale, farm préféré, serveur…',
    avatar: 'Avatar', avatarNone: 'Pas d\'avatar', save: 'Enregistrer', saved: 'Enregistré.', myBuilds: 'Mes builds', myRoutes: 'Mes routes de farm',
    likedBuilds: 'Builds aimés', likedRoutes: 'Routes aimées', none: 'Rien pour l\'instant.', create: 'Créer un build', logout: 'Se déconnecter',
    del: 'Supprimer mon compte', delConfirm: 'Cela supprime ton compte et tout ce que tu as partagé (builds, routes, likes). Tape DELETE pour confirmer.',
    deleted: 'Ton compte a été supprimé.', since: 'Membre depuis le {d}', google2: 'Connecté avec Google', privacy: 'Règles de confidentialité',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Мой аккаунт",
    intro: "С аккаунтом твои билды и маршруты фарма доступны на любом компьютере — на сайте и в приложении, а ещё можно лайкать билды и маршруты других игроков.",
    li1: "Вход через Google: мы храним только твой идентификатор Google, никогда email или настоящее имя.",
    li2: "Один аккаунт на сайте и в TLI Companion (Настройки › Аккаунт).",
    li3: "Уже делился чем-то из приложения? Сначала войди в приложении: твой ник и всё, чем ты поделился, перейдут в аккаунт.",
    signIn: "Войти через Google",
    unavailable: "Вход через Google пока недоступен.",
    expired: "Вход занял слишком много времени, попробуй ещё раз.",
    cancelled: "Вход отменён.",
    google: "Не удалось войти через Google, попробуй ещё раз.",
    linkedApp: "TLI Companion подключён к твоему аккаунту: можешь вернуться в приложение.",
    welcome: "Добро пожаловать! Выбери ник, который увидят другие игроки.",
    profile: "Профиль",
    pseudo: "Ник",
    bio: "О себе",
    bioPh: "Основной герой, любимый фарм, сервер…",
    avatar: "Аватар",
    avatarNone: "Без аватара",
    save: "Сохранить",
    saved: "Сохранено.",
    myBuilds: "Мои билды",
    myRoutes: "Мои маршруты фарма",
    likedBuilds: "Понравившиеся билды",
    likedRoutes: "Понравившиеся маршруты",
    none: "Пока ничего.",
    create: "Создать билд",
    logout: "Выйти",
    del: "Удалить аккаунт",
    delConfirm: "Это удалит твой аккаунт и всё, чем ты поделился (билды, маршруты, лайки). Введи DELETE для подтверждения.",
    deleted: "Твой аккаунт удалён.",
    since: "С нами с {d}",
    google2: "Вход выполнен через Google",
    privacy: "Политика конфиденциальности",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "我的账号",
    intro: "有了账号，你可以在任意电脑、本网站和应用中找到自己的构筑和刷图路线，并为其他玩家的构筑和路线点赞。",
    li1: "使用 Google 登录：我们只保存你的 Google 标识符，绝不保存邮箱或真实姓名。",
    li2: "网站与 TLI Companion 使用同一账号（设置 › 账号）。",
    li3: "已在应用中分享过？请先在应用中登录：你的昵称和所有分享内容都会转入账号。",
    signIn: "使用 Google 登录",
    unavailable: "Google 登录暂不可用。",
    expired: "登录超时，请重试。",
    cancelled: "已取消登录。",
    google: "Google 登录失败，请重试。",
    linkedApp: "TLI Companion 已连接到你的账号：可以返回应用了。",
    welcome: "欢迎！请选择其他玩家看到的昵称。",
    profile: "资料",
    pseudo: "昵称",
    bio: "关于我",
    bioPh: "主玩英雄、喜欢的刷图方式、服务器…",
    avatar: "头像",
    avatarNone: "无头像",
    save: "保存",
    saved: "已保存。",
    myBuilds: "我的构筑",
    myRoutes: "我的刷图路线",
    likedBuilds: "我赞过的构筑",
    likedRoutes: "我赞过的路线",
    none: "暂无内容。",
    create: "创建构筑",
    logout: "退出登录",
    del: "删除我的账号",
    delConfirm: "这将删除你的账号及所有分享内容（构筑、路线、点赞）。输入 DELETE 确认。",
    deleted: "你的账号已删除。",
    since: "{d} 加入",
    google2: "已通过 Google 登录",
    privacy: "隐私政策",
  },
};
const tt = (k, v) => String((A[LANG] || A.en)[k] || A.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const call = async (method, url, body) => {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};
document.title = `TLI Companion — ${tt('title')}`;
// Connexion Discord et Steam (en plus de Google) et liaison sur le même compte.
const DC = {
  en: { signIn: 'Sign in with Discord', logins: 'Sign-in methods', linked: 'linked', link: 'Link my {p}', linkedDiscord: 'Your Discord is now linked to your account.',
    discord: 'Discord sign-in failed, please try again.', linkHelp: 'Link several to sign in either way. If another one already had an account, the accounts are merged.',
    steamIn: 'Sign in with Steam', linkedSteam: 'Your Steam is now linked to your account.', steam: 'Steam sign-in failed, please try again.' },
  fr: { signIn: 'Se connecter avec Discord', logins: 'Moyens de connexion', linked: 'lié', link: 'Lier mon {p}', linkedDiscord: 'Ton Discord est maintenant lié à ton compte.',
    discord: 'La connexion Discord a échoué, réessaie.', linkHelp: 'Lie-en plusieurs pour te connecter avec l\'un ou l\'autre. Si un autre avait déjà un compte, les comptes sont fusionnés.',
    steamIn: 'Se connecter avec Steam', linkedSteam: 'Ton Steam est maintenant lié à ton compte.', steam: 'La connexion Steam a échoué, réessaie.' },
  ru: { signIn: 'Войти через Discord', logins: 'Способы входа', linked: 'привязан', link: 'Привязать {p}', linkedDiscord: 'Твой Discord привязан к аккаунту.',
    discord: 'Не удалось войти через Discord, попробуй ещё раз.', linkHelp: 'Привяжи несколько способов, чтобы входить любым из них. Если у другого уже был аккаунт, аккаунты объединятся.',
    steamIn: 'Войти через Steam', linkedSteam: 'Твой Steam привязан к аккаунту.', steam: 'Не удалось войти через Steam, попробуй ещё раз.' },
  zh: { signIn: '使用 Discord 登录', logins: '登录方式', linked: '已关联', link: '关联我的 {p}', linkedDiscord: '你的 Discord 已关联到账号。',
    discord: 'Discord 登录失败，请重试。', linkHelp: '关联多个后可任选其一登录。如果另一方已有账号，账号会合并。',
    steamIn: '使用 Steam 登录', linkedSteam: '你的 Steam 已关联到账号。', steam: 'Steam 登录失败，请重试。' },
};
const dt2 = (k, v) => String((DC[LANG] || DC.en)[k] || DC.en[k]).replace('{p}', v || '');

// Icônes de l'interface (trait 1,8 px, voir docs/design/tokens.md).
const ACC_IC = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>',
};

function signedOut(msg) {
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(tt('title'))}</h1></div>
    ${msg ? `<div class="panel acc-msg">${esc(msg)}</div>` : ''}
    <div class="panel acc-in"><p>${esc(tt('intro'))}</p>
      <ul><li>${esc(tt('li1'))}</li><li>${esc(tt('li2'))}</li><li>${esc(tt('li3'))}</li></ul>
      <div class="acc-signin">
        <a class="btn primary big gbtn" href="/auth/google?next=/account"><span class="g">G</span>${esc(tt('signIn'))}</a>
        <a class="btn big dbtn" href="/auth/discord?next=/account">${esc(dt2('signIn'))}</a>
        <a class="btn big sbtn" href="/auth/steam?next=/account">${esc(dt2('steamIn'))}</a>
      </div>
      <p class="muted small"><a href="/privacy">${esc(tt('privacy'))}</a></p></div>`;
}

function list(rows, href, sub) {
  return rows.length ? `<div class="acc-list">${rows.map((r) => `<a href="${href(r)}"><b>${esc(r.title || '—')}</b><span class="muted">${esc(sub(r))}</span><span class="muted acc-likes">${ACC_IC.heart}${r.likes || 0}</span></a>`).join('')}</div>`
    : `<p class="muted">${esc(tt('none'))}</p>`;
}

async function signedIn(me, msg) {
  const [content, hs] = await Promise.all([call('GET', '/api/me/content'), heroes()]);
  const hero = hs.find((h) => h.key === me.avatar);
  const date = (ts) => new Date(ts).toLocaleDateString(LOCALE);
  const login = (on, label, btn) => (on ? `<li>${ACC_IC.check}<span>${label}</span></li>` : `<li>${btn}</li>`);
  const box = (title, body, extra = '') => `<section class="panel"><div class="acc-h"><h2>${esc(title)}</h2>${extra}</div>${body}</section>`;
  $('content').innerHTML = `<div class="pagehead"><h1>${esc(tt('title'))}</h1></div>
    ${msg ? `<div class="panel acc-msg">${esc(msg)}</div>` : ''}
    ${!me.named ? `<div class="panel acc-msg">${esc(tt('welcome'))}</div>` : ''}
    <section class="panel acc-prof">
      <div class="acc-top">${hero ? portrait(hero, 64) : '<span class="acc-noav" aria-hidden="true">?</span>'}<div><div class="title">${esc(me.name)}</div>
        <div class="muted">${esc(tt('since', { d: date(me.createdAt) }))}</div></div></div>
      <h2>${esc(dt2('logins'))}</h2>
      <ul class="acc-logins">
        ${login(me.google, `Google <span class="muted">${esc(dt2('linked'))}</span>`, `<a class="btn gbtn" href="/auth/google?next=/account"><span class="g">G</span>${esc(dt2('link', 'Google'))}</a>`)}
        ${login(me.discord, `Discord <span class="muted">${esc(me.discordName || dt2('linked'))}</span>`, `<a class="btn dbtn" href="/auth/discord?next=/account">${esc(dt2('link', 'Discord'))}</a>`)}
        ${login(me.steam, `Steam <span class="muted">${esc(dt2('linked'))}</span>`, `<a class="btn sbtn" href="/auth/steam?next=/account">${esc(dt2('link', 'Steam'))}</a>`)}
      </ul>
      ${me.google && me.discord && me.steam ? '' : `<p class="muted small">${esc(dt2('linkHelp'))}</p>`}
      <h2>${esc(tt('profile'))}</h2>
      <label>${esc(tt('pseudo'))}<input id="aName" maxlength="24" value="${esc(me.name)}"></label>
      <label>${esc(tt('avatar'))}<select id="aAvatar"><option value="">${esc(tt('avatarNone'))}</option>${hs.map((h) => `<option value="${esc(h.key)}" ${h.key === me.avatar ? 'selected' : ''}>${esc(heroLabel(h))}</option>`).join('')}</select></label>
      <label>${esc(tt('bio'))}<textarea id="aBio" maxlength="300" placeholder="${esc(tt('bioPh'))}">${esc(me.bio)}</textarea></label>
      <div class="acc-row"><button class="btn primary" id="aSave">${esc(tt('save'))}</button><span id="aMsg" class="muted" role="status"></span></div>
    </section>
    <div class="acc-lists">
      ${box(tt('myBuilds'), list(content.builds, (r) => '/b/' + r.id, (r) => date(r.updated_at)), `<a class="btn sm" href="/planner">${esc(tt('create'))}</a>`)}
      ${box(tt('myRoutes'), list(content.reports, (r) => '/s/' + r.id, (r) => r.main_map || ''))}
      ${box(tt('likedBuilds'), list(content.likedBuilds, (r) => '/b/' + r.id, (r) => r.author))}
      ${box(tt('likedRoutes'), list(content.likedReports, (r) => '/s/' + r.id, (r) => r.author))}
    </div>
    ${me.admin ? '<div class="acc-row acc-end"><a class="btn quiet" href="/admin/stats">Admin stats</a><a class="btn quiet" href="/admin/api-keys">Admin API</a></div>' : ''}
    <div class="acc-row acc-end"><button class="btn" id="aOut">${esc(tt('logout'))}</button><button class="btn danger" id="aDel">${esc(tt('del'))}</button></div>`;
  $('aSave').onclick = async () => {
    try { await call('PATCH', '/api/me', { name: $('aName').value, bio: $('aBio').value, avatar: $('aAvatar').value }); $('aMsg').textContent = tt('saved'); setTimeout(load, 600); }
    catch (e) { $('aMsg').textContent = e.message; }
  };
  $('aOut').onclick = async () => { await call('POST', '/api/auth/logout').catch(() => {}); location.href = '/account'; };
  $('aDel').onclick = async () => {
    if (prompt(tt('delConfirm')) !== 'DELETE') return;
    await call('DELETE', '/api/me', { confirm: 'DELETE' });
    signedOut(tt('deleted'));
  };
}

async function load() {
  const qs = new URLSearchParams(location.search);
  const err = qs.get('error');
  const msg = err === 'discord' || err === 'steam' ? dt2(err) : err ? tt(['unavailable', 'expired', 'cancelled', 'google'].includes(err) ? err : 'google')
    : qs.get('linked') === 'app' ? tt('linkedApp') : qs.get('linked') === 'discord' ? dt2('linkedDiscord') : qs.get('linked') === 'steam' ? dt2('linkedSteam') : '';
  try { await signedIn(await call('GET', '/api/me'), msg); } catch (e) { if (e.status === 401 || e.status === 403) signedOut(msg); else $('content').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
load();
