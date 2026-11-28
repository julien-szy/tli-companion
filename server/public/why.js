// Page « Pourquoi TLI Companion » : ce qui nous distingue (fiabilité du log, vie privée, vraies données, communauté).
const WY = {
  en: {
    title: 'Why TLI Companion?', sub: 'A free Torchlight: Infinite companion, built with its players.',
    cards: [
      ['🎯', 'Reliable by design', 'TLI Companion reads the game’s own log file. No screen reading: it works at any resolution, in any game language, in fullscreen or windowed, and never misses a drop because a window was in the way.'],
      ['🔒', 'Private by default', 'Nothing about you or your runs leaves your PC unless you turn it on. No screenshots, ever. No memory reading, no injection, no automation: every move is still yours.'],
      ['📊', 'Advice from real games', 'Farm strategies, tier lists, drop chances and the value of every compass come from hundreds of thousands of maps shared by hundreds of players, at today’s prices.'],
      ['💰', 'Prices you can trust', 'Prices seen by players in the Auction House, separated for Hardcore, and your own checks always come first.'],
      ['⚡', 'Built with you', 'Ideas and bugs reported on Discord are often fixed the same day, and players who help are thanked in the release notes.'],
      ['🆓', 'Free', 'No account needed, no ads in the app. If you like it, you can support it.'],
    ],
    cta: 'Download for Windows', discord: 'Join the Discord',
  },
  fr: {
    title: 'Pourquoi TLI Companion ?', sub: 'Un compagnon gratuit pour Torchlight: Infinite, construit avec ses joueurs.',
    cards: [
      ['🎯', 'Fiable par conception', 'TLI Companion lit le fichier journal du jeu lui-même. Pas de lecture d’écran : il marche à toutes les résolutions, dans toutes les langues du jeu, en plein écran ou fenêtré, et ne rate jamais un drop parce qu’une fenêtre gênait.'],
      ['🔒', 'Privé par défaut', 'Rien sur toi ou tes parties ne quitte ton PC sans ton accord. Jamais de capture d’écran. Pas de lecture de la mémoire, pas d’injection, pas d’automatisation : chaque action reste la tienne.'],
      ['📊', 'Des conseils tirés de vraies parties', 'Stratégies de farm, tier lists, chances de drop et valeur de chaque compas viennent de centaines de milliers de cartes partagées par des centaines de joueurs, au prix du jour.'],
      ['💰', 'Des prix fiables', 'Les prix vus par les joueurs à l’hôtel des ventes, séparés pour le Hardcore, et tes propres vérifications passent toujours en premier.'],
      ['⚡', 'Construit avec toi', 'Les idées et bugs remontés sur Discord sont souvent corrigés le jour même, et les joueurs qui aident sont remerciés dans les notes de version.'],
      ['🆓', 'Gratuit', 'Pas de compte obligatoire, pas de pub dans l’app. Si tu aimes, tu peux le soutenir.'],
    ],
    cta: 'Télécharger pour Windows', discord: 'Rejoindre le Discord',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    title: "Почему TLI Companion?",
    sub: "Бесплатный помощник для Torchlight: Infinite, созданный вместе с игроками.",
    cards: [["🎯","Надёжно по своей сути","TLI Companion читает собственный лог-файл игры. Никакого распознавания экрана: работает в любом разрешении, на любом языке игры, в полноэкранном и оконном режиме и никогда не пропустит дроп из-за того, что что-то перекрыло окно."],["🔒","Приватно по умолчанию","Ничего о тебе и твоих забегах не покидает твой ПК, пока ты сам это не включишь. Никаких скриншотов — вообще. Никакого чтения памяти, инъекций и автоматизации: каждое действие по-прежнему твоё."],["📊","Советы на основе реальных игр","Стратегии фарма, тир-листы, шансы дропа и ценность каждого компаса — на основе сотен тысяч карт от сотен игроков, по сегодняшним ценам."],["💰","Цены, которым можно доверять","Цены, которые игроки видели на аукционе, отдельно для хардкора, а твои собственные проверки всегда в приоритете."],["⚡","Создаётся вместе с тобой","Идеи и баги из Discord часто исправляются в тот же день, а игроков, которые помогают, благодарят в списке изменений."],["🆓","Бесплатно","Аккаунт не нужен, в приложении нет рекламы. Если нравится — можешь поддержать."]],
    cta: "Скачать для Windows",
    discord: "Присоединиться к Discord",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    title: "为什么选 TLI Companion？",
    sub: "一款免费的火炬之光：无限助手，与玩家共同打造。",
    cards: [["🎯","可靠的设计","TLI Companion 读取游戏自身的日志文件。不识别屏幕：任何分辨率、任何游戏语言、全屏或窗口模式都能使用，也不会因为窗口遮挡而漏记掉落。"],["🔒","默认保护隐私","除非你主动开启，关于你和你刷图的任何数据都不会离开你的电脑。从不截图。不读内存、不注入、不做自动化：每一步操作仍由你亲手完成。"],["📊","建议来自真实对局","刷图攻略、梯队榜、掉落概率和每种罗盘的价值，均来自数百名玩家分享的数十万张地图，并按今日价格计算。"],["💰","值得信赖的价格","价格来自玩家在拍卖行所见，专家模式单独统计，且你自己查到的价格始终优先。"],["⚡","与你共同打造","在 Discord 上反馈的想法和 Bug 常常当天修复，提供帮助的玩家会在更新日志中被致谢。"],["🆓","免费","无需账号，应用内无广告。如果喜欢，欢迎支持。"]],
    cta: "下载 Windows 版",
    discord: "加入 Discord",
  },
};
const W = WY[LANG] || WY.en;
document.title = `TLI Companion — ${W.title}`;
document.getElementById('content').innerHTML = `
  <section class="pagehead"><h1>${esc(W.title)}</h1><p class="muted">${esc(W.sub)}</p></section>
  <div class="why-grid">${W.cards.map(([ico, h, p]) => `<div class="card"><div class="why-ico">${ico}</div><h2>${esc(h)}</h2><p>${esc(p)}</p></div>`).join('')}</div>
  <p class="why-cta"><a class="btn primary" href="/download">${esc(W.cta)}</a> <a class="btn" href="https://discord.gg/QCX2XN6BCp" target="_blank" rel="noopener">${esc(W.discord)}</a></p>`;
