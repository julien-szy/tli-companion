// Page « Pourquoi TLI Companion » : ce qui nous distingue (fiabilité du log, vie privée, vraies données, communauté).
const WY = {
  en: {
    title: 'Why TLI Companion?', sub: 'A free Torchlight: Infinite companion, built with its players.',
    cards: [
      ['log', 'Reliable by design', 'TLI Companion reads the game’s own log file. No screen reading: it works at any resolution, in any game language, in fullscreen or windowed, and never misses a drop because a window was in the way.'],
      ['lock', 'Private by default', 'Nothing about you or your runs leaves your PC unless you turn it on. No screenshots, ever. No memory reading, no injection, no automation: every move is still yours.'],
      ['chart', 'Advice from real games', 'Farm strategies, tier lists, drop chances and the value of every compass come from hundreds of thousands of maps shared by hundreds of players, at today’s prices.'],
      ['price', 'Prices you can trust', 'Prices seen by players in the Auction House, separated for Hardcore, and your own checks always come first.'],
      ['bolt', 'Built with you', 'Ideas and bugs reported on Discord are often fixed the same day, and players who help are thanked in the release notes.'],
      ['free', 'Free', 'No account needed, no ads in the app. If you like it, you can support it.'],
    ],
    cta: 'Download for Windows', discord: 'Join the Discord',
  },
  fr: {
    title: 'Pourquoi TLI Companion ?', sub: 'Un compagnon gratuit pour Torchlight: Infinite, construit avec ses joueurs.',
    cards: [
      ['log', 'Fiable par conception', 'TLI Companion lit le fichier journal du jeu lui-même. Pas de lecture d’écran : il marche à toutes les résolutions, dans toutes les langues du jeu, en plein écran ou fenêtré, et ne rate jamais un drop parce qu’une fenêtre gênait.'],
      ['lock', 'Privé par défaut', 'Rien sur toi ou tes parties ne quitte ton PC sans ton accord. Jamais de capture d’écran. Pas de lecture de la mémoire, pas d’injection, pas d’automatisation : chaque action reste la tienne.'],
      ['chart', 'Des conseils tirés de vraies parties', 'Stratégies de farm, tier lists, chances de drop et valeur de chaque compas viennent de centaines de milliers de cartes partagées par des centaines de joueurs, au prix du jour.'],
      ['price', 'Des prix fiables', 'Les prix vus par les joueurs à l’hôtel des ventes, séparés pour le Hardcore, et tes propres vérifications passent toujours en premier.'],
      ['bolt', 'Construit avec toi', 'Les idées et bugs remontés sur Discord sont souvent corrigés le jour même, et les joueurs qui aident sont remerciés dans les notes de version.'],
      ['free', 'Gratuit', 'Pas de compte obligatoire, pas de pub dans l’app. Si tu aimes, tu peux le soutenir.'],
    ],
    cta: 'Télécharger pour Windows', discord: 'Rejoindre le Discord',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Почему TLI Companion?",
    sub: "Бесплатный помощник для Torchlight: Infinite, созданный вместе с игроками.",
    cards: [["log","Надёжно по своей сути","TLI Companion читает собственный лог-файл игры. Никакого распознавания экрана: работает в любом разрешении, на любом языке игры, в полноэкранном и оконном режиме и никогда не пропустит дроп из-за того, что что-то перекрыло окно."],["lock","Приватно по умолчанию","Ничего о тебе и твоих забегах не покидает твой ПК, пока ты сам это не включишь. Никаких скриншотов — вообще. Никакого чтения памяти, инъекций и автоматизации: каждое действие по-прежнему твоё."],["chart","Советы на основе реальных игр","Стратегии фарма, тир-листы, шансы дропа и ценность каждого компаса — на основе сотен тысяч карт от сотен игроков, по сегодняшним ценам."],["price","Цены, которым можно доверять","Цены, которые игроки видели на аукционе, отдельно для хардкора, а твои собственные проверки всегда в приоритете."],["bolt","Создаётся вместе с тобой","Идеи и баги из Discord часто исправляются в тот же день, а игроков, которые помогают, благодарят в списке изменений."],["free","Бесплатно","Аккаунт не нужен, в приложении нет рекламы. Если нравится — можешь поддержать."]],
    cta: "Скачать для Windows",
    discord: "Присоединиться к Discord",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "为什么选 TLI Companion？",
    sub: "一款免费的火炬之光：无限助手，与玩家共同打造。",
    cards: [["log","可靠的设计","TLI Companion 读取游戏自身的日志文件。不识别屏幕：任何分辨率、任何游戏语言、全屏或窗口模式都能使用，也不会因为窗口遮挡而漏记掉落。"],["lock","默认保护隐私","除非你主动开启，关于你和你刷图的任何数据都不会离开你的电脑。从不截图。不读内存、不注入、不做自动化：每一步操作仍由你亲手完成。"],["chart","建议来自真实对局","刷图攻略、梯队榜、掉落概率和每种罗盘的价值，均来自数百名玩家分享的数十万张地图，并按今日价格计算。"],["price","值得信赖的价格","价格来自玩家在拍卖行所见，专家模式单独统计，且你自己查到的价格始终优先。"],["bolt","与你共同打造","在 Discord 上反馈的想法和 Bug 常常当天修复，提供帮助的玩家会在更新日志中被致谢。"],["free","免费","无需账号，应用内无广告。如果喜欢，欢迎支持。"]],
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
  <section class="pagehead"><h1>${esc(W.title)}</h1><p>${esc(W.sub)}</p></section>
  <ul class="why-list">${W.cards.map(([ico, h, p]) => `<li><span class="why-ico">${WICO[ico] || ''}</span><div><h2>${esc(h)}</h2><p>${esc(p)}</p></div></li>`).join('')}</ul>
  <p class="why-cta"><a class="btn primary big" href="/download">${esc(W.cta)}</a> <a class="btn big" href="https://discord.gg/QCX2XN6BCp" target="_blank" rel="noopener">${esc(W.discord)}</a></p>`;
