// Page « Pourquoi TLI Companion » : ce qui nous distingue (fiabilité du log, vie privée, vraies données, communauté).
const WY = {
  en: {
    title: 'Why TLI Companion?',
    cards: [
      ["log","Reads the log","The numbers come from the log file the game writes. It works at any resolution, in any game language, fullscreen or windowed."],
      ["lock","What gets sent","Anonymous farm stats, the prices you see and the Hero Ranking pages you open. You can turn each one off in Settings. Reading Sandlord orders on screen is optional and off by default, and the image never leaves your PC."],
      ["chart","Where the advice comes from","Strategies, drop chances and compass values are calculated from maps shared by players, at today’s prices."],
      ["price","Prices","Prices come from players’ Auction House checks. Hardcore has its own, and your own checks come first."],
      ["bolt","Discord","Report a bug or an idea there. Players who helped are named in the patch notes."],
      ["free","Free","No ads, and you don’t need an account."],
    ],
    cta: 'Download for Windows', discord: 'Join the Discord',
  },
  fr: {
    title: 'Pourquoi TLI Companion ?',
    cards: [
      ["log","Lit le log","Les chiffres viennent du fichier log que le jeu écrit. Ça marche à toutes les résolutions, dans toutes les langues du jeu, en plein écran ou fenêtré."],
      ["lock","Ce qui est envoyé","Des stats de farm anonymes, les prix que tu vois et les pages du Hero Ranking que tu ouvres. Chacun se désactive dans les réglages. La lecture des commandes du Sandlord à l’écran est une option, désactivée par défaut, et l’image ne quitte jamais ton PC."],
      ["chart","D’où viennent les conseils","Les stratégies, les chances de drop et la valeur des compas sont calculées sur les cartes partagées par les joueurs, aux prix du jour."],
      ["price","Prix","Les prix viennent des recherches des joueurs à l’hôtel des ventes. Le Hardcore a les siens, et tes propres vérifications passent en premier."],
      ["bolt","Discord","Signale un bug ou une idée là-bas. Les joueurs qui ont aidé sont cités dans les notes de version."],
      ["free","Gratuit","Pas de pub, et pas besoin de compte."],
    ],
    cta: 'Télécharger pour Windows', discord: 'Rejoindre le Discord',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Почему TLI Companion?",
    cards: [
      ["log","Читает лог","Цифры берутся из лог-файла, который пишет игра. Работает в любом разрешении, на любом языке игры, в полноэкранном и оконном режиме."],
      ["lock","Что отправляется","Анонимная статистика фарма, цены, которые ты видишь, и страницы Hero Ranking, которые ты открываешь. Всё это отключается в настройках. Чтение заказов Sandlord с экрана выключено по умолчанию, изображение не покидает твой ПК."],
      ["chart","Откуда советы","Стратегии, шансы дропа и ценность компасов считаются по картам, которыми поделились игроки, по сегодняшним ценам."],
      ["price","Цены","Их видели игроки на аукционе, хардкор отдельно. Твои собственные проверки в приоритете."],
      ["bolt","Discord","Пиши туда о багах и идеях. Игроки, которые помогли, указаны в списке изменений."],
      ["free","Бесплатно","Без рекламы, аккаунт не нужен."],
    ],
    cta: "Скачать для Windows",
    discord: "Присоединиться к Discord",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "为什么选 TLI Companion？",
    cards: [
      ["log","读取日志","数据来自游戏写入的日志文件。任何分辨率、任何游戏语言、全屏或窗口模式都能使用。"],
      ["lock","会发送什么","匿名刷图数据、你看到的价格，以及你打开的英雄排行榜页面。每一项都可以在设置中关闭。从屏幕读取 Sandlord 订单是可选功能，默认关闭，图像不会离开你的电脑。"],
      ["chart","建议的来源","攻略、掉落概率和罗盘价值根据玩家分享的地图、按今日价格计算。"],
      ["price","价格","来自玩家在拍卖行所见，专家模式单独统计。你自己查到的价格优先。"],
      ["bolt","Discord","可以在那里反馈 Bug 和想法。提供帮助的玩家会在更新日志中署名。"],
      ["free","免费","没有广告，也不需要账号。"],
    ],
    cta: "下载 Windows 版",
    discord: "加入 Discord",
  },
};
const W = WY[LANG] || WY.en;
document.title = `TLI Companion — ${W.title}`;
// Icônes de l'interface (trait 1,8 px, voir docs/design/tokens.md).
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WICO = {
  log: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  chart: svg('<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>'),
  price: svg('<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6.5v1.5M12 16v1.5"/>'),
  bolt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  free: svg('<path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M2 8h20v4H2zM12 21V8"/><path d="M12 8H8a2.5 2.5 0 1 1 0-5c2.5 0 4 5 4 5zM12 8h4a2.5 2.5 0 1 0 0-5c-2.5 0-4 5-4 5z"/>'),
};
document.getElementById('content').innerHTML = `
  <section class="pagehead"><h1>${esc(W.title)}</h1></section>
  <ul class="why-list">${W.cards.map(([ico, h, p]) => `<li><span class="why-ico">${WICO[ico] || ''}</span><div><h2>${esc(h)}</h2><p>${esc(p)}</p></div></li>`).join('')}</ul>
  <p class="why-cta"><a class="btn primary big" href="/download">${esc(W.cta)}</a> <a class="btn big" href="https://discord.gg/QCX2XN6BCp" target="_blank" rel="noopener">${esc(W.discord)}</a></p>`;
