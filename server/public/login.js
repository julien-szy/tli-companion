// Page /login?next=… : se connecter avec Google, Discord ou Steam (même compte TLI Companion ; les deux peuvent être
// liés ensuite depuis /account). Les liens « Se connecter » simples du site mènent ici.
const LG = {
  en: { title: 'Sign in', intro: 'One TLI Companion account for the website and the app. Choose how to sign in:', google: 'Sign in with Google', discord: 'Sign in with Discord', steam: 'Sign in with Steam',
    note: 'We only keep your Google, Discord or Steam identifier (and your Discord name), never your email.', privacy: 'Privacy policy' },
  fr: { title: 'Connexion', intro: 'Un seul compte TLI Companion pour le site et l\'app. Choisis comment te connecter :', google: 'Se connecter avec Google', discord: 'Se connecter avec Discord', steam: 'Se connecter avec Steam',
    note: 'On ne garde que ton identifiant Google, Discord ou Steam (et ton pseudo Discord), jamais ton email.', privacy: 'Règles de confidentialité' },
  ru: { title: 'Вход', intro: 'Один аккаунт TLI Companion для сайта и приложения. Выбери способ входа:', google: 'Войти через Google', discord: 'Войти через Discord', steam: 'Войти через Steam',
    note: 'Мы храним только идентификатор Google, Discord или Steam (и ник в Discord), никогда email.', privacy: 'Политика конфиденциальности' },
  zh: { title: '登录', intro: '网站和应用使用同一个 TLI Companion 账号。请选择登录方式：', google: '使用 Google 登录', discord: '使用 Discord 登录', steam: '使用 Steam 登录',
    note: '我们只保存你的 Google、Discord 或 Steam 标识符（以及 Discord 昵称），绝不保存邮箱。', privacy: '隐私政策' },
};
const lt = (k) => (LG[LANG] || LG.en)[k] || LG.en[k];
document.title = `TLI Companion — ${lt('title')}`;
const next = (() => { const n = new URLSearchParams(location.search).get('next') || '/account'; return /^\/[\w\-/?=&.%]*$/.test(n) && !n.startsWith('//') ? n : '/account'; })();
$('content').innerHTML = `<div class="pagehead"><h1>${esc(lt('title'))}</h1></div>
  <div class="card acc-in"><p>${esc(lt('intro'))}</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin:14px 0">
      <a class="btn primary big gbtn" href="/auth/google?next=${encodeURIComponent(next)}"><span class="g">G</span>${esc(lt('google'))}</a>
      <a class="btn big dbtn" href="/auth/discord?next=${encodeURIComponent(next)}">${esc(lt('discord'))}</a>
      <a class="btn big sbtn" href="/auth/steam?next=${encodeURIComponent(next)}">${esc(lt('steam'))}</a>
    </div>
    <p class="muted small">${esc(lt('note'))} <a href="/privacy">${esc(lt('privacy'))}</a></p></div>`;
