// En-tête et pied de page communs à toutes les pages du site, + textes des pages vitrine.
// Chargé AVANT common.js : il complète le dictionnaire STR défini dans common.js via SITE_STR.
window.SITE_STR = {
  en: {
    themeDark: 'Dark theme', themeLight: 'Light theme',
    leagueTip: 'League (season + mode): every price, strategy and ranking shown comes from this league only',
    navHome: 'Home', navPublicBuilds: 'Builds', navRank: 'Rankings', navRankLeague: 'League ranking', navPacts: 'Pactspirits', navGuide: 'Guide', navDownload: 'Download', navApi: 'API', navDev: 'Dev', navDevData: 'Game data', navDevReview: 'Review corrections', navAdmin: 'Admin', navAdminKeys: 'API keys', navAdminData: 'Game data: validators & history', navAdminBeta: 'Beta', navAccount: 'Account',
    supButton: 'Support', supTitle: 'Support TLI Companion', supCta: 'Buy me a coffee', supFooter: 'Like the tool? Support it on Buy Me a Coffee',
    supText: 'TLI Companion is free, without ads, and made by one player in their spare time. If it helps you farm, a coffee helps pay for the server and keeps new features coming (build planner, AI advisor…).',
    freePledge: "TLI Companion is free and will stay free forever: I commit to never making it paid.",
    footerLine: 'TLI Companion is a fan-made tool, not affiliated with XD Inc. Torchlight: Infinite and its assets belong to XD Inc.',
    footerCredits: 'Item data and icons: tlidb.com · Shared prices: TITrack community · Class IDs cross-checked with tliherorank.com',
    // Accueil
    homeTitle: 'TLI Companion — your Torchlight: Infinite companion',
    heroTitle: 'Farm smarter in <em>Torchlight: Infinite</em>',
    heroLead: 'Live profit widget, every map, boss and oasis tracked, bag scan, voice alerts and the meta of every class — in one free app that simply reads the game log.',
    downloadWin: 'Download for Windows', seeMeta: 'See the meta', versionInfo: 'Version {v} · {size} · Windows 10/11 · free',
    versionSoon: 'Windows 10/11 · free',
    nSessions: 'farm sessions shared', nBuilds: 'builds shared', nMaps: 'maps analysed (anonymous farm stats)', nPrices: 'item prices checked by players', nPlayers: 'ranked players analysed', nClasses: 'classes in the meta',
    featuresTitle: 'Everything in one place', featuresSub: 'Small tools you used to juggle between sites and spreadsheets, finally together.',
    f1t: 'Live profit overlay', f1p: 'A small widget stays on top of the game: FE per hour, profit of the current map, every drop with its value. Collapse it to a thin bar.',
    f2t: 'Farm sessions', f2p: 'Start / stop a session and get a full strategy sheet: maps, Void Chart zones, Netherrealm talents, consumables, best drops, FE/h.',
    f3t: 'Builds & purchase advisor', f3p: 'Follow a build: the advisor knows your bag, your skills and the market, and tells you what to buy next and how long to farm for it.',
    f4t: 'Class meta & leaderboards', f4p: 'Tier list of the classes, what the best players of each class use, per server or worldwide, with the full profile of every top player.',
    f5t: 'Real market prices', f5p: 'Prices from your own auction house searches, shared anonymously between players, plus a community price base for everything else.',
    f6t: 'Safe by design', f6p: 'No injection, no memory reading: the app only reads files the game writes on your PC. Nothing that could get you banned.',
    howTitle: 'Up and running in 2 minutes', howSub: 'No account needed.', strTitle: 'Streamer mode', strSub: 'Show your live session on stream: profit, FE/h, maps, current map and latest drops, on a transparent background over the game. Viewers see the numbers, you keep farming.', str1t: 'Turn on the live page', str1p: 'In the app: Settings › Sharing › Live page. You get an OBS address to copy (nothing is sent anywhere, it runs on your PC).', str2t: 'Add it to OBS', str2p: 'Add a Browser source, paste the address, set about 400 × 500. The background is transparent: only the numbers show.', str3t: 'Pick your style', str3p: '6 styles (Reliquary, Atelier, HUD, Minimal…) with a black outline and high contrast options, so it stays readable on any scene. Change it live, no need to touch OBS.',
    s1t: 'Install', s1p: 'Download the installer and launch it. Windows may show a SmartScreen warning: More info → Run anyway.',
    s2t: 'Enable the game log', s2p: 'In game: Settings → Other → Enable Log, then pick your character. The game forgets this option when it closes: turn it on again each time you launch TLI.',
    faqTitle: 'FAQ', faq1q: 'Do I have to enable the log every time?', faq1a: 'Yes. Torchlight: Infinite does not remember the "Enable Log" option: every time you launch the game, go to Settings → Other → Enable Log before picking your character. Every log-based tracker has the same limitation.',
    faq2q: 'The app says "Bag unknown"', faq2a: 'The game only writes your full bag to the log when your character loads, or when you sort the bag. Enable the log, then open your bag in game and click Sort once (or relog your character): it switches to "Bag synced" within a second. If the bag is still wrong or empty, go back to character selection and enter the game again.',
    faq3q: 'The right order when you start playing', faq3a: '1. Launch the game. 2. Settings → Other → Enable Log. 3. Pick your character and enter the game. 4. TLI Companion connects by itself (keep it open).',
    faq4q: 'Is it safe? Can I get banned?', faq4a: 'TLI Companion only reads the log file the game writes itself. No injection, no memory reading, nothing touches the game.',
    s3t: 'Play', s3p: 'Press ▶ to start a farm session: the widget tracks everything live. Open the Hero Ranking in game to feed the meta.',
    showcase1t: 'Know exactly what each map is worth', showcase1p: 'The in-game widget counts every item you pick up and values it at market price, minus the beacons and compasses you used.',
    showcase1l: ['FE per hour, per map and for the session', 'Every zone tracked: maps, bosses, oases, Tartarus', 'Resizable widget: you choose what it shows', 'Pause and auto-pause when you are AFK'],
    showcase3t: 'Scan your bag', showcase3p: 'Everything in your bag with its price: see at a glance what is worth selling and what is not.',
    showcase3l: ['Bag value and what is worth selling', 'Price source and age for every item', 'Voice alerts: Tartarus, Star Shards 80/80, last beacon'],
    buildsDev: 'Build planner: in development.',
    showcase2t: 'Copy what the best players do', showcase2p: 'The meta is built from the in-game Hero Ranking, browsed by app users on every server.',
    showcase2l: ['Tier list of all 28 classes, per server or worldwide', 'Skills with their supports, legendaries and core talents', 'The top 10 of your class right on the app home page'],
    faqTitle: 'Questions',
    q1: 'Is it allowed? Can I get banned?', a1: 'The app never touches the game: no injection, no memory reading, no automation. It reads the log file the game itself writes when you enable "Enable Log", plus a few cache files. It works like other popular community trackers.',
    q2: 'What data is shared?', a2: 'Only if you choose to: farm sessions you click "Share" on, builds you publish, prices you see at the auction house (anonymously), and the Hero Ranking you browse (public in game; profiles hidden in game are never shown). Your game account and passwords are never read or sent.',
    q3: 'Does it cost anything?', a3: "No, it is free, and it will stay free forever: I commit to never making TLI Companion paid. No subscription, no premium version, no ads. Coffees are optional and unlock nothing.",
    q4: 'Which platforms?', a4: 'Windows 10 and 11, Steam or standalone version of the game.',
    ctaTitle: 'Ready to farm smarter?', ctaText: 'Free, safe, and it takes two minutes to set up.',
    // Téléchargement
    dlTitle: 'Download TLI Companion', dlSub: 'The latest version for Windows.',
    dlButton: 'Download the installer', dlPortable: 'No release published yet — check back soon.',
    reqTitle: 'Requirements', req1t: 'Windows 10 / 11', req1p: '64-bit', req2t: 'Torchlight: Infinite', req2p: 'Steam or standalone, "Enable Log" turned on',
    req3t: 'About 300 MB', req3p: 'disk space once installed',
    pnTitle: 'Patch notes',
    fbLink: 'Give feedback', fbTitle: 'Give feedback', fbIntro: 'A bug, an idea, a question? Tell me here: every message is read.',
    fbType: 'Type', fbBug: 'Bug', fbIdea: 'Idea / improvement', fbQuestion: 'Question', fbOther: 'Other',
    fbMessage: 'Message', fbMessagePh: 'Describe the bug or your idea (at least 10 characters)…',
    fbContact: 'Your Discord name or email (required)', fbContactPh: 'So I can answer you or ask for details, e.g. yourname or you@mail.com', fbNeedContact: "Add your Discord name or email: without it I can't answer you or ask for details.",
    fbPrivacy: 'Only this text is sent, nothing else. No attachments.', fbSend: 'Send', fbCancel: 'Cancel',
    fbThanks: 'Thanks! Your message has been sent.', fbTooShort: 'Please write at least 10 characters.', fbError: 'Could not send: {msg}',
    openSource: 'Source code on GitHub',
    logHelpTitle: 'The app says "Game log not found"?',
    logHelp1: 'Launch Torchlight: Infinite and open Settings → Other → click "Enable Log".',
    logHelp2: 'Relog your character (or switch character): the game only creates the log file after that.',
    logHelp3: 'Keep TLI Companion open: it checks again every 10 seconds and connects by itself.',
    logHelp4: 'Still not found? On the Home screen click "Choose UE_game.log" and pick the file by hand.',
    logHelpPath: 'With Steam, UE_game.log is in this folder (change the drive or folder if your game is installed elsewhere). Copy it, paste it in the address bar of the file window, then pick UE_game.log:',
    copyBtn: 'Copy',
    logHelpOther: 'Official launcher or Epic: open your game folder, then UE_game → TorchLight → Saved → Logs → UE_game.log.',
    smartTitle: 'Windows SmartScreen', smartText: 'The app is not signed with a paid certificate yet, so Windows may warn you on first launch. Click "More info" then "Run anyway". The installer is published only on tlicompanion.com.',
    sha: 'SHA-256 checksum',
    // Compte
    accTitle: 'Your account', accSub: 'Coming soon.',
    accText: 'Today, you share sessions and builds with a username created in the app — no email, no password. Soon an account will let you:',
    acc1: 'Sign in with Discord and find your sessions and builds on any PC',
    acc2: 'Follow other players and get notified of their new strategies',
    acc3: 'Like and comment on builds and farm sessions',
    acc4: 'Sync your settings and followed build between devices',
    accCta: 'In the meantime, everything works without an account.',
  },
  fr: {
    themeDark: 'Thème sombre', themeLight: 'Thème clair',
    leagueTip: 'Ligue (saison + mode) : prix, stratégies et classements affichés viennent de cette ligue seulement',
    navHome: 'Accueil', navPublicBuilds: 'Builds', navRank: 'Classement', navRankLeague: 'Classement de la ligue', navPacts: 'Pactes', navGuide: 'Débuter', navDownload: 'Télécharger', navApi: 'API', navDev: 'Dév', navDevData: 'Données du jeu', navDevReview: 'Revue des corrections', navAdmin: 'Admin', navAdminKeys: 'Clés d\'API', navAdminData: 'Données : validateurs et historique', navAdminBeta: 'Bêta', navAccount: 'Compte',
    supButton: 'Soutenir', supTitle: 'Soutenir TLI Companion', supCta: 'Offrir un café', supFooter: "L'outil te plaît ? Soutiens-le sur Buy Me a Coffee",
    supText: "TLI Companion est gratuit, sans pub, et fait par un joueur sur son temps libre. S'il t'aide à farmer, un café aide à payer le serveur et à sortir les prochaines fonctionnalités (planificateur de build, conseiller IA…).",
    freePledge: "TLI Companion est gratuit et le restera pour toujours : je m'engage à ne jamais le rendre payant.",
    footerLine: "TLI Companion est un outil de fan, non affilié à XD Inc. Torchlight: Infinite et ses ressources appartiennent à XD Inc.",
    footerCredits: 'Données et icônes des objets : tlidb.com · Prix partagés : communauté TITrack · Numéros de classes recoupés avec tliherorank.com',
    homeTitle: 'TLI Companion — ton compagnon Torchlight: Infinite',
    heroTitle: 'Farme plus malin sur <em>Torchlight: Infinite</em>',
    heroLead: "Profit en direct dans un widget, chaque carte, boss et oasis suivis, analyse du sac, alertes vocales et méta de chaque classe — dans une seule app gratuite qui lit simplement le log du jeu.",
    downloadWin: 'Télécharger pour Windows', seeMeta: 'Voir la méta', versionInfo: 'Version {v} · {size} · Windows 10/11 · gratuit',
    versionSoon: 'Windows 10/11 · gratuit',
    nSessions: 'sessions de farm partagées', nBuilds: 'builds partagés', nMaps: 'cartes analysées (stats de farm anonymes)', nPrices: 'prix d’objets vérifiés par les joueurs', nPlayers: 'joueurs classés analysés', nClasses: 'classes dans la méta',
    featuresTitle: 'Tout au même endroit', featuresSub: 'Les petits outils que tu jonglais entre sites et tableurs, enfin réunis.',
    f1t: 'Profit en direct', f1p: 'Un petit widget reste au-dessus du jeu : FE par heure, profit de la carte en cours, chaque drop avec sa valeur. Réductible en une fine barre.',
    f2t: 'Sessions de farm', f2p: 'Démarre / termine une session et obtiens la fiche complète de ta strat : cartes, zones du Void Chart, talents Netherrealm, consommables, meilleurs drops, FE/h.',
    f3t: "Builds & conseiller d'achat", f3p: 'Suis un build : le conseiller connaît ton sac, tes compétences et le marché, et te dit quoi acheter ensuite et combien de temps farmer pour ça.',
    f4t: 'Méta & classements', f4p: 'Tier list des classes, ce que jouent les meilleurs de chaque classe, par serveur ou au global, avec la fiche complète de chaque top joueur.',
    f5t: 'Vrais prix du marché', f5p: "Les prix de tes propres recherches à l'hôtel des ventes, partagés anonymement entre joueurs, plus une base de prix communautaire pour le reste.",
    f6t: 'Sûr par conception', f6p: "Aucune injection, aucune lecture de mémoire : l'app lit seulement les fichiers que le jeu écrit sur ton PC. Rien qui puisse te faire bannir.",
    howTitle: 'Prêt en 2 minutes', howSub: 'Aucun compte nécessaire.', strTitle: 'Mode streamer', strSub: 'Affiche ta session en direct sur ton stream : profit, FE/h, cartes, carte en cours et derniers drops, sur fond transparent par-dessus le jeu. Tes viewers voient les chiffres, toi tu farmes.', str1t: 'Active la page live', str1p: 'Dans l’app : Réglages › Partage › Page live. Tu obtiens une adresse OBS à copier (rien n’est envoyé nulle part, tout tourne sur ton PC).', str2t: 'Ajoute-la dans OBS', str2p: 'Ajoute une source Navigateur, colle l’adresse, mets environ 400 × 500. Le fond est transparent : seuls les chiffres apparaissent.', str3t: 'Choisis ton style', str3p: '6 styles (Reliquaire, Atelier, HUD, Minimal…) avec contour noir et contraste renforcé, pour rester lisible sur n’importe quelle scène. Change-le en direct, sans toucher à OBS.',
    s1t: 'Installe', s1p: "Télécharge l'installateur et lance-le. Windows peut afficher un avertissement SmartScreen : Informations complémentaires → Exécuter quand même.",
    s2t: 'Active le log du jeu', s2p: "En jeu : Paramètres → Autres → Enable Log, puis choisis ton perso. Le jeu oublie cette option à la fermeture : réactive-la à chaque lancement de TLI.",
    faqTitle: 'Questions fréquentes', faq1q: 'Faut-il activer le log à chaque fois ?', faq1a: "Oui. Torchlight: Infinite ne retient pas l'option « Enable Log » : à chaque lancement du jeu, va dans Paramètres → Autres → Enable Log avant de choisir ton perso. Tous les trackers basés sur le log ont la même limite.",
    faq2q: "L'app affiche « Sac inconnu »", faq2a: "Le jeu n'écrit ton sac complet dans le log qu'au chargement de ton perso, ou quand tu tries ton sac. Active le log, puis ouvre ton sac en jeu et clique une fois sur Trier (ou reconnecte ton perso) : ça passe à « Sac synchronisé » en une seconde. Si le sac est toujours faux ou vide, retourne à la sélection des personnages et reviens en jeu.",
    faq3q: 'Le bon ordre quand tu commences à jouer', faq3a: "1. Lance le jeu. 2. Paramètres → Autres → Enable Log. 3. Choisis ton perso et entre en jeu. 4. TLI Companion se connecte tout seul (laisse-le ouvert).",
    faq4q: 'Est-ce sans risque ? Je peux être banni ?', faq4a: "TLI Companion lit uniquement le fichier log que le jeu écrit lui-même. Aucune injection, aucune lecture mémoire, rien ne touche au jeu.",
    s3t: 'Joue', s3p: 'Appuie sur ▶ pour lancer une session de farm : le widget suit tout en direct. Ouvre le Hero Ranking en jeu pour alimenter la méta.',
    showcase1t: 'Sache exactement ce que rapporte chaque carte', showcase1p: "Le widget en jeu compte chaque objet ramassé et le valorise au prix du marché, moins les balises et compas utilisés.",
    showcase1l: ['FE par heure, par carte et pour la session', 'Toutes les zones suivies : cartes, boss, oasis, Tartarus', 'Widget redimensionnable : tu choisis ce qu’il affiche', 'Pause et pause auto quand tu es AFK'],
    showcase3t: 'Analyse ton sac', showcase3p: 'Tout ton sac avec son prix : vois d’un coup d’œil ce qui vaut le coup d’être vendu et ce qui ne vaut rien.',
    showcase3l: ['Valeur du sac et ce qui vaut le coup d’être vendu', 'Source et âge du prix de chaque objet', 'Alertes vocales : Tartarus, Star Shards 80/80, dernière balise'],
    buildsDev: 'Planificateur de build : en développement.',
    showcase2t: 'Copie ce que font les meilleurs', showcase2p: "La méta est construite à partir du Hero Ranking du jeu, consulté par les utilisateurs de l'app sur tous les serveurs.",
    showcase2l: ['Tier list des 28 classes, par serveur ou au global', 'Compétences avec leurs soutiens, légendaires et talents principaux', "Le top 10 de ta classe directement sur l'accueil de l'app"],
    faqTitle: 'Questions',
    q1: 'Est-ce autorisé ? Je risque un ban ?', a1: "L'app ne touche jamais au jeu : aucune injection, aucune lecture de mémoire, aucune automatisation. Elle lit le fichier log que le jeu écrit lui-même quand tu actives « Enable Log », plus quelques fichiers de cache. Elle fonctionne comme les autres trackers communautaires populaires.",
    q2: 'Quelles données sont partagées ?', a2: "Seulement si tu le choisis : les sessions de farm sur lesquelles tu cliques « Partager », les builds que tu publies, les prix vus à l'hôtel des ventes (anonymement) et le Hero Ranking que tu consultes (public en jeu ; les profils masqués en jeu ne sont jamais affichés). Ton compte de jeu et tes mots de passe ne sont jamais lus ni envoyés.",
    q3: 'Est-ce payant ?', a3: "Non, c'est gratuit, et ça le restera pour toujours : je m'engage à ne jamais rendre TLI Companion payant. Pas d'abonnement, pas de version premium, pas de pub. Les cafés sont facultatifs et ne débloquent rien.",
    q4: 'Sur quelles plateformes ?', a4: 'Windows 10 et 11, version Steam ou autonome du jeu.',
    ctaTitle: 'Prêt à farmer plus malin ?', ctaText: 'Gratuit, sûr, et deux minutes pour démarrer.',
    dlTitle: 'Télécharger TLI Companion', dlSub: 'La dernière version pour Windows.',
    dlButton: "Télécharger l'installateur", dlPortable: "Aucune version publiée pour l'instant — reviens bientôt.",
    reqTitle: 'Configuration', req1t: 'Windows 10 / 11', req1p: '64 bits', req2t: 'Torchlight: Infinite', req2p: 'Steam ou autonome, « Enable Log » activé',
    req3t: 'Environ 300 Mo', req3p: "d'espace disque une fois installé",
    pnTitle: 'Notes de version',
    fbLink: 'Donner mon avis', fbTitle: 'Donner mon avis', fbIntro: 'Un bug, une idée, une question ? Dis-le ici : chaque message est lu.',
    fbType: 'Type', fbBug: 'Bug', fbIdea: 'Idée / amélioration', fbQuestion: 'Question', fbOther: 'Autre',
    fbMessage: 'Message', fbMessagePh: 'Décris le bug ou ton idée (10 caractères minimum)…',
    fbContact: 'Ton pseudo Discord ou ton email (obligatoire)', fbContactPh: 'Pour que je puisse te répondre ou te demander des détails, ex. tonpseudo ou toi@mail.com', fbNeedContact: 'Indique ton pseudo Discord ou ton email : sans ça, je ne peux pas te répondre ni te demander de détails.',
    fbPrivacy: 'Seul ce texte est envoyé, rien d’autre. Pas de pièce jointe.', fbSend: 'Envoyer', fbCancel: 'Annuler',
    fbThanks: 'Merci ! Ton message a bien été envoyé.', fbTooShort: 'Écris au moins 10 caractères.', fbError: 'Envoi impossible : {msg}',
    openSource: 'Code source sur GitHub',
    logHelpTitle: "L'app affiche « Log du jeu introuvable » ?",
    logHelp1: 'Lance Torchlight: Infinite et ouvre Paramètres → Autres → clique sur « Enable Log ».',
    logHelp2: 'Reconnecte ton personnage (ou change de perso) : le jeu ne crée le fichier log qu’après.',
    logHelp3: 'Laisse TLI Companion ouvert : il revérifie toutes les 10 secondes et se connecte tout seul.',
    logHelp4: 'Toujours rien ? Sur l’accueil de l’app, clique sur « Choisir UE_game.log » et choisis le fichier à la main.',
    logHelpPath: 'Avec Steam, UE_game.log est dans ce dossier (change le disque ou le dossier si ton jeu est installé ailleurs). Copie-le, colle-le dans la barre d’adresse de la fenêtre de fichiers, puis choisis UE_game.log :',
    copyBtn: 'Copier',
    logHelpOther: 'Launcher officiel ou Epic : ouvre le dossier du jeu, puis UE_game → TorchLight → Saved → Logs → UE_game.log.',
    smartTitle: 'Windows SmartScreen', smartText: "L'app n'est pas encore signée avec un certificat payant : Windows peut afficher un avertissement au premier lancement. Clique sur « Informations complémentaires » puis « Exécuter quand même ». L'installateur n'est publié que sur tlicompanion.com.",
    sha: 'Empreinte SHA-256',
    accTitle: 'Ton compte', accSub: 'Bientôt disponible.',
    accText: "Aujourd'hui, tu partages sessions et builds avec un pseudo créé dans l'app — sans e-mail ni mot de passe. Bientôt, un compte te permettra de :",
    acc1: 'Te connecter avec Discord et retrouver tes sessions et builds sur n\'importe quel PC',
    acc2: "Suivre d'autres joueurs et être prévenu de leurs nouvelles strats",
    acc3: 'Aimer et commenter les builds et sessions de farm',
    acc4: 'Synchroniser tes réglages et ton build suivi entre appareils',
    accCta: 'En attendant, tout fonctionne sans compte.',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    themeDark: "Тёмная тема",
    leagueTip: "Лига (сезон + режим): все цены, стратегии и рейтинги показаны только для этой лиги",
    themeLight: "Светлая тема",
    navHome: "Главная", navPublicBuilds: "Билды", navRank: "Рейтинг", navRankLeague: "Рейтинг лиги",
    navPacts: "Pactspirits",
    navGuide: "Гайд",
    navDownload: "Скачать",
    navApi: "API", navDev: "Dev", navDevData: "Игровые данные", navDevReview: "Проверка правок", navAdmin: "Админ", navAdminKeys: "Ключи API", navAdminData: "Данные: проверяющие и история", navAdminBeta: "Бета",
    navAccount: "Аккаунт",
    supButton: "Поддержать",
    supTitle: "Поддержи TLI Companion",
    supCta: "Угостить кофе",
    supFooter: "Нравится инструмент? Поддержи его на Buy Me a Coffee",
    supText: "TLI Companion бесплатный, без рекламы, и его делает один игрок в свободное время. Если он помогает тебе фармить, кофе поможет оплатить сервер и выпускать новые функции (планировщик билдов, ИИ-советник…).",
    freePledge: "TLI Companion бесплатный и останется бесплатным навсегда: я обещаю никогда не делать его платным.",
    footerLine: "TLI Companion — фанатский инструмент, не связанный с XD Inc. Torchlight: Infinite и все её материалы принадлежат XD Inc.",
    footerCredits: "Данные и иконки предметов: tlidb.com · Общие цены: сообщество TITrack · ID героев сверены с tliherorank.com",
    homeTitle: "TLI Companion — твой помощник в Torchlight: Infinite",
    heroTitle: "Фарми с умом в <em>Torchlight: Infinite</em>",
    heroLead: "Виджет профита в реальном времени, учёт каждой карты, босса и оазиса, скан сумки, голосовые оповещения и мета каждого героя — в одном бесплатном приложении, которое просто читает лог игры.",
    downloadWin: "Скачать для Windows",
    seeMeta: "Смотреть мету",
    versionInfo: "Версия {v} · {size} · Windows 10/11 · бесплатно",
    versionSoon: "Windows 10/11 · бесплатно",
    nSessions: "сессий фарма опубликовано",
    nBuilds: "билдов опубликовано",
    nMaps: "карт проанализировано (анонимная статистика фарма)",
    nPrices: "цен предметов проверено игроками",
    nPlayers: "игроков из рейтинга проанализировано",
    nClasses: "героев в мете",
    featuresTitle: "Всё в одном месте",
    featuresSub: "Мелкие инструменты, которые раньше были разбросаны по сайтам и таблицам, наконец вместе.",
    f1t: "Оверлей профита в реальном времени",
    f1p: "Небольшой виджет поверх игры: FE в час, профит текущей карты, каждый дроп с его стоимостью. Можно свернуть в тонкую полоску.",
    f2t: "Сессии фарма",
    f2p: "Запусти / останови сессию и получи полный разбор стратегии: карты, зоны Void Chart, таланты Netherrealm, расходники, лучший дроп, FE/h.",
    f3t: "Билды и советник по покупкам",
    f3p: "Следуй билду: советник знает твою сумку, умения и рынок и подскажет, что купить дальше и сколько для этого фармить.",
    f4t: "Мета героев и рейтинги",
    f4p: "Тир-лист героев, что используют лучшие игроки каждого героя — по серверу или по миру, с полным профилем каждого топ-игрока.",
    f5t: "Реальные рыночные цены",
    f5p: "Цены из твоих собственных поисков на аукционе, анонимно общие для всех игроков, плюс общая база цен сообщества для всего остального.",
    f6t: "Безопасно изначально",
    f6p: "Никаких инъекций и чтения памяти: приложение читает только файлы, которые игра пишет на твоём ПК. Ничего, за что можно получить бан.",
    howTitle: "Готово за 2 минуты",
    howSub: "Аккаунт не нужен.", strTitle: "Режим стримера", strSub: "Показывайте сессию на стриме в реальном времени: профит, FE/ч, карты, текущая карта и последний дроп, на прозрачном фоне поверх игры. Зрители видят цифры, а вы фармите.", str1t: "Включите страницу", str1p: "В приложении: Настройки › Обмен › Страница live. Вы получите адрес для OBS (ничего никуда не отправляется, всё работает на вашем ПК).", str2t: "Добавьте в OBS", str2p: "Добавьте источник «Браузер», вставьте адрес, размер около 400 × 500. Фон прозрачный: видны только цифры.", str3t: "Выберите стиль", str3p: "6 стилей (Реликварий, Мастерская, HUD, Минимал…) с чёрной обводкой и высоким контрастом, чтобы всё читалось на любой сцене. Меняется на лету, OBS трогать не нужно.",
    s1t: "Установи",
    s1p: "Скачай установщик и запусти его. Windows может показать предупреждение SmartScreen: Подробнее → Выполнить в любом случае.",
    s2t: "Включи лог игры",
    s2p: "В игре: Settings → Other → Enable Log, затем выбери персонажа. Игра забывает эту настройку при закрытии: включай её заново при каждом запуске TLI.",
    faqTitle: "Вопросы",
    faq1q: "Нужно включать лог каждый раз?",
    faq1a: "Да. Torchlight: Infinite не запоминает опцию «Enable Log»: при каждом запуске игры заходи в Settings → Other → Enable Log перед выбором персонажа. У всех трекеров на основе лога то же ограничение.",
    faq2q: "Приложение пишет «Сумка неизвестна»",
    faq2a: "Игра записывает полное содержимое сумки в лог только при загрузке персонажа или при сортировке сумки. Включи лог, открой сумку в игре и один раз нажми Sort (или перезайди персонажем): статус сменится на «Сумка синхронизирована» за секунду. Если сумка всё ещё неверная или пустая, вернись к выбору персонажа и зайди в игру снова.",
    faq3q: "Правильный порядок при запуске",
    faq3a: "1. Запусти игру. 2. Settings → Other → Enable Log. 3. Выбери персонажа и зайди в игру. 4. TLI Companion подключится сам (держи его открытым).",
    faq4q: "Это безопасно? Меня не забанят?",
    faq4a: "TLI Companion читает только лог-файл, который пишет сама игра. Никаких инъекций, никакого чтения памяти, игру ничто не трогает.",
    s3t: "Играй",
    s3p: "Нажми ▶, чтобы начать сессию фарма: виджет отслеживает всё в реальном времени. Открой Hero Ranking в игре, чтобы пополнить мету.",
    showcase1t: "Знай точно, сколько стоит каждая карта",
    showcase1p: "Виджет в игре считает каждый подобранный предмет и оценивает его по рыночной цене, за вычетом потраченных маяков и компасов.",
    showcase1l: ["FE в час — за карту и за сессию","Учёт всех зон: карты, боссы, оазисы, Tartarus","Виджет меняет размер: ты сам выбираешь, что он показывает","Пауза и автопауза, когда ты AFK"],
    showcase3t: "Сканируй сумку",
    showcase3p: "Всё содержимое сумки с ценами: сразу видно, что стоит продать, а что нет.",
    showcase3l: ["Стоимость сумки и что стоит продать","Источник и свежесть цены для каждого предмета","Голосовые оповещения: Tartarus, Star Shards 80/80, последний маяк"],
    buildsDev: "Планировщик билдов: в разработке.",
    showcase2t: "Повторяй за лучшими игроками",
    showcase2p: "Мета собирается из Hero Ranking в игре, который просматривают пользователи приложения на всех серверах.",
    showcase2l: ["Тир-лист всех 28 героев — по серверу или по миру","Умения с поддержками, легендарки и ключевые таланты","Топ-10 твоего героя прямо на главной странице приложения"],
    q1: "Это разрешено? Меня не забанят?",
    a1: "Приложение никак не трогает игру: никаких инъекций, чтения памяти и автоматизации. Оно читает лог-файл, который игра пишет сама, когда включено «Enable Log», плюс несколько файлов кэша. Работает так же, как другие популярные трекеры сообщества.",
    q2: "Какие данные передаются?",
    a2: "Только если ты сам этого хочешь: сессии фарма, где ты нажал «Поделиться», билды, которые ты публикуешь, цены, которые ты видишь на аукционе (анонимно), и Hero Ranking, который ты просматриваешь (он публичный в игре; профили, скрытые в игре, никогда не показываются). Твой игровой аккаунт и пароли никогда не читаются и не отправляются.",
    q3: "Это платно?",
    a3: "Нет, это бесплатно и останется бесплатным навсегда: я обещаю никогда не делать TLI Companion платным. Никаких подписок, премиум-версий и рекламы. Кофе — по желанию и ничего не открывает.",
    q4: "Какие платформы?",
    a4: "Windows 10 и 11, Steam-версия или отдельный клиент игры.",
    ctaTitle: "Готов фармить с умом?",
    ctaText: "Бесплатно, безопасно и настраивается за две минуты.",
    dlTitle: "Скачать TLI Companion",
    dlSub: "Последняя версия для Windows.",
    dlButton: "Скачать установщик",
    dlPortable: "Релиза пока нет — загляни чуть позже.",
    reqTitle: "Требования",
    req1t: "Windows 10 / 11",
    req1p: "64-бит",
    req2t: "Torchlight: Infinite",
    req2p: "Steam или отдельный клиент, включён «Enable Log»",
    req3t: "Около 300 МБ",
    req3p: "места на диске после установки",
    pnTitle: "Список изменений",
    fbLink: "Оставить отзыв",
    fbTitle: "Оставить отзыв",
    fbIntro: "Баг, идея, вопрос? Пиши сюда: я читаю каждое сообщение.",
    fbType: "Тип",
    fbBug: "Баг",
    fbIdea: "Идея / улучшение",
    fbQuestion: "Вопрос",
    fbOther: "Другое",
    fbMessage: "Сообщение",
    fbMessagePh: "Опиши баг или свою идею (минимум 10 символов)…",
    fbContact: "Твой ник в Discord или email (обязательно)",
    fbContactPh: "Чтобы я мог ответить или уточнить детали, например yourname или you@mail.com",
    fbNeedContact: "Укажи ник в Discord или email: без этого я не смогу ответить или уточнить детали.",
    fbPrivacy: "Отправляется только этот текст, больше ничего. Без вложений.",
    fbSend: "Отправить",
    fbCancel: "Отмена",
    fbThanks: "Спасибо! Сообщение отправлено.",
    fbTooShort: "Напиши хотя бы 10 символов.",
    fbError: "Не удалось отправить: {msg}",
    openSource: "Исходный код на GitHub",
    logHelpTitle: "Приложение пишет «Лог игры не найден»?",
    logHelp1: "Запусти Torchlight: Infinite и открой Settings → Other → нажми «Enable Log».",
    logHelp2: "Перезайди персонажем (или смени персонажа): только после этого игра создаёт лог-файл.",
    logHelp3: "Держи TLI Companion открытым: он проверяет каждые 10 секунд и подключается сам.",
    logHelp4: "Всё ещё не находит? На главном экране нажми «Выбрать UE_game.log» и укажи файл вручную.",
    logHelpPath: "В Steam файл UE_game.log лежит в этой папке (поменяй диск или папку, если игра установлена в другом месте). Скопируй путь, вставь его в адресную строку окна выбора файла и выбери UE_game.log:",
    copyBtn: "Копировать",
    logHelpOther: "Официальный лаунчер или Epic: открой папку игры, затем UE_game → TorchLight → Saved → Logs → UE_game.log.",
    smartTitle: "Windows SmartScreen",
    smartText: "Приложение пока не подписано платным сертификатом, поэтому при первом запуске Windows может показать предупреждение. Нажми «Подробнее», затем «Выполнить в любом случае». Установщик публикуется только на tlicompanion.com.",
    sha: "Контрольная сумма SHA-256",
    accTitle: "Твой аккаунт",
    accSub: "Скоро.",
    accText: "Сейчас ты делишься сессиями и билдами под ником, созданным в приложении — без email и пароля. Скоро аккаунт позволит:",
    acc1: "Входить через Discord и находить свои сессии и билды на любом ПК",
    acc2: "Подписываться на других игроков и получать уведомления об их новых стратегиях",
    acc3: "Ставить лайки и комментировать билды и сессии фарма",
    acc4: "Синхронизировать настройки и отслеживаемый билд между устройствами",
    accCta: "А пока всё работает и без аккаунта.",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    themeDark: "深色主题",
    leagueTip: "赛季联赛（赛季 + 模式）：显示的价格、攻略和排行均只来自该联赛",
    themeLight: "浅色主题",
    navHome: "首页", navPublicBuilds: "构筑", navRank: "排行榜", navRankLeague: "联赛排行榜",
    navPacts: "契灵",
    navGuide: "指南",
    navDownload: "下载",
    navApi: "API", navDev: "开发", navDevData: "游戏数据", navDevReview: "审核修改", navAdmin: "管理", navAdminKeys: "API 密钥", navAdminData: "数据：审核者与历史", navAdminBeta: "测试版",
    navAccount: "账号",
    supButton: "支持",
    supTitle: "支持 TLI Companion",
    supCta: "请我喝杯咖啡",
    supFooter: "喜欢这个工具？在 Buy Me a Coffee 上支持它",
    supText: "TLI Companion 免费、无广告，由一名玩家利用业余时间制作。如果它帮你刷图，一杯咖啡能帮忙支付服务器费用，让新功能持续上线（构筑规划器、AI 顾问…）。",
    freePledge: "TLI Companion 免费，并将永远免费：我承诺永远不会让它收费。",
    footerLine: "TLI Companion 是粉丝自制工具，与心动网络无关。火炬之光：无限及其素材归心动网络所有。",
    footerCredits: "物品数据和图标：tlidb.com · 共享价格：TITrack 社区 · 英雄 ID 与 tliherorank.com 交叉核对",
    homeTitle: "TLI Companion — 你的火炬之光：无限助手",
    heroTitle: "在<em>火炬之光：无限</em>中更聪明地刷图",
    heroLead: "实时收益小窗，追踪每张地图、Boss 和绿洲，背包扫描，语音提醒，以及每个英雄的流派——全部集成在一款只读取游戏日志的免费应用中。",
    downloadWin: "下载 Windows 版",
    seeMeta: "查看流派",
    versionInfo: "版本 {v} · {size} · Windows 10/11 · 免费",
    versionSoon: "Windows 10/11 · 免费",
    nSessions: "条刷图记录已分享",
    nBuilds: "个构筑已分享",
    nMaps: "张地图已分析（匿名刷图数据）",
    nPrices: "次物品价格由玩家查询",
    nPlayers: "名上榜玩家已分析",
    nClasses: "个英雄纳入流派统计",
    featuresTitle: "一站搞定",
    featuresSub: "以前要在各种网站和表格之间来回切换的小工具，终于集中到一起。",
    f1t: "实时收益悬浮窗",
    f1p: "小窗口置顶于游戏之上：每小时 FE、当前地图收益、每件掉落及其价值。可收起为一条细栏。",
    f2t: "刷图记录",
    f2p: "开始 / 结束一次刷图，即可获得完整攻略表：地图、Void Chart 区域、Netherrealm 天赋、消耗品、最佳掉落、FE/h。",
    f3t: "构筑与购买顾问",
    f3p: "跟进一个构筑：顾问了解你的背包、技能和市场，告诉你下一步买什么、需要刷多久。",
    f4t: "英雄流派与排行榜",
    f4p: "英雄梯队榜，各英雄顶尖玩家的配置，分服务器或全球统计，并可查看每位头部玩家的完整资料。",
    f5t: "真实市场价格",
    f5p: "价格来自你自己的拍卖行搜索，在玩家间匿名共享，其余物品使用社区价格库。",
    f6t: "从设计上保证安全",
    f6p: "不注入、不读内存：应用只读取游戏写在你电脑上的文件。不会有任何导致封号的操作。",
    howTitle: "2 分钟即可上手",
    howSub: "无需账号。", strTitle: "主播模式", strSub: "在直播中实时展示你的本次收益：利润、每小时 FE、地图数、当前地图和最新掉落，透明背景叠加在游戏画面上。观众看数字，你专心刷图。", str1t: "开启实时页面", str1p: "在应用中：设置 › 分享 › 实时页面。你会得到一个可复制的 OBS 地址（不会上传任何数据，全部在你的电脑上运行）。", str2t: "添加到 OBS", str2p: "添加一个“浏览器”来源，粘贴地址，尺寸约 400 × 500。背景透明：只显示数字。", str3t: "选择样式", str3p: "6 种样式（圣物匣、工坊、HUD、极简……），支持黑色描边和高对比度，在任何画面上都清晰可读。实时切换，无需改动 OBS。",
    s1t: "安装",
    s1p: "下载安装程序并运行。Windows 可能弹出 SmartScreen 警告：更多信息 → 仍要运行。",
    s2t: "开启游戏日志",
    s2p: "在游戏中：设置 → 其他 → Enable Log，然后选择角色。游戏关闭后会忘记此选项：每次启动 TLI 都需重新开启。",
    faqTitle: "常见问题",
    faq1q: "每次都要开启日志吗？",
    faq1a: "是的。火炬之光：无限不会记住「Enable Log」选项：每次启动游戏，请在选择角色前进入 设置 → 其他 → Enable Log。所有基于日志的追踪工具都有这个限制。",
    faq2q: "应用显示「背包未知」",
    faq2a: "游戏只在角色加载或整理背包时，才会把完整背包写入日志。开启日志后，在游戏中打开背包并点击一次整理（或重新登录角色）：一秒内就会变为「背包已同步」。如果背包仍不正确或为空，请返回角色选择界面再重新进入游戏。",
    faq3q: "开始游戏的正确顺序",
    faq3a: "1. 启动游戏。2. 设置 → 其他 → Enable Log。3. 选择角色并进入游戏。4. TLI Companion 会自动连接（保持其开启）。",
    faq4q: "安全吗？会被封号吗？",
    faq4a: "TLI Companion 只读取游戏自己写入的日志文件。不注入、不读内存，不触碰游戏。",
    s3t: "开刷",
    s3p: "按 ▶ 开始刷图：小窗实时追踪一切。在游戏中打开英雄排行榜即可为流派统计提供数据。",
    showcase1t: "清楚知道每张地图值多少",
    showcase1p: "游戏内小窗统计你拾取的每件物品，按市价估值，并扣除所用的信标和罗盘。",
    showcase1l: ["每小时、每张地图和整次刷图的 FE","追踪所有区域：地图、Boss、绿洲、Tartarus","可调整大小的小窗：显示内容由你决定","暂停，以及挂机时自动暂停"],
    showcase3t: "扫描背包",
    showcase3p: "背包里每件物品及其价格：一眼看出哪些值得卖、哪些不值。",
    showcase3l: ["背包总价值及值得出售的物品","每件物品的价格来源和时效","语音提醒：Tartarus、Star Shards 80/80、最后一个信标"],
    buildsDev: "构筑规划器：开发中。",
    showcase2t: "照抄顶尖玩家的玩法",
    showcase2p: "流派数据来自游戏内英雄排行榜，由各服务器的应用用户浏览采集。",
    showcase2l: ["全部 28 个英雄的梯队榜，分服务器或全球","技能及其辅助、传奇装备和核心天赋","你所玩英雄的前 10 名直接显示在应用首页"],
    q1: "这被允许吗？会被封号吗？",
    a1: "应用从不触碰游戏：不注入、不读内存、不做自动化。它读取你开启「Enable Log」后游戏自己写入的日志文件，以及少量缓存文件。原理与其他热门社区追踪工具相同。",
    q2: "会分享哪些数据？",
    a2: "仅在你选择时分享：你点击「分享」的刷图记录、你发布的构筑、你在拍卖行看到的价格（匿名），以及你浏览的英雄排行榜（游戏内公开；游戏中隐藏的资料绝不显示）。你的游戏账号和密码绝不会被读取或发送。",
    q3: "收费吗？",
    a3: "不收费，而且永远免费：我承诺永远不会让 TLI Companion 收费。没有订阅、没有高级版、没有广告。请喝咖啡完全自愿，不会解锁任何内容。",
    q4: "支持哪些平台？",
    a4: "Windows 10 和 11，游戏的 Steam 版或独立客户端。",
    ctaTitle: "准备好更聪明地刷图了吗？",
    ctaText: "免费、安全，两分钟即可完成设置。",
    dlTitle: "下载 TLI Companion",
    dlSub: "Windows 最新版本。",
    dlButton: "下载安装程序",
    dlPortable: "尚未发布版本——请稍后再来。",
    reqTitle: "系统要求",
    req1t: "Windows 10 / 11",
    req1p: "64 位",
    req2t: "火炬之光：无限",
    req2p: "Steam 或独立客户端，已开启「Enable Log」",
    req3t: "约 300 MB",
    req3p: "安装后占用的磁盘空间",
    pnTitle: "更新日志",
    fbLink: "反馈意见",
    fbTitle: "反馈意见",
    fbIntro: "有 Bug、想法或问题？在这里告诉我：每条消息都会被阅读。",
    fbType: "类型",
    fbBug: "Bug",
    fbIdea: "想法 / 改进",
    fbQuestion: "问题",
    fbOther: "其他",
    fbMessage: "内容",
    fbMessagePh: "描述 Bug 或你的想法（至少 10 个字符）…",
    fbContact: "你的 Discord 名称或邮箱（必填）",
    fbContactPh: "方便我回复或询问细节，例如 yourname 或 you@mail.com",
    fbNeedContact: "请填写 Discord 名称或邮箱：否则我无法回复你或询问细节。",
    fbPrivacy: "只发送这段文字，不含其他内容，也不含附件。",
    fbSend: "发送",
    fbCancel: "取消",
    fbThanks: "谢谢！你的消息已发送。",
    fbTooShort: "请至少输入 10 个字符。",
    fbError: "发送失败：{msg}",
    openSource: "GitHub 源代码",
    logHelpTitle: "应用提示「找不到游戏日志」？",
    logHelp1: "启动火炬之光：无限，打开 设置 → 其他 → 点击「Enable Log」。",
    logHelp2: "重新登录角色（或切换角色）：游戏在此之后才会创建日志文件。",
    logHelp3: "保持 TLI Companion 开启：它每 10 秒检查一次，并会自动连接。",
    logHelp4: "还是找不到？在首页点击「Choose UE_game.log」，手动选择该文件。",
    logHelpPath: "Steam 版的 UE_game.log 位于此文件夹（如游戏安装在别处，请修改盘符或路径）。复制后粘贴到文件窗口的地址栏，再选择 UE_game.log：",
    copyBtn: "复制",
    logHelpOther: "官方启动器或 Epic：打开游戏文件夹，然后依次进入 UE_game → TorchLight → Saved → Logs → UE_game.log。",
    smartTitle: "Windows SmartScreen",
    smartText: "应用尚未使用付费证书签名，因此 Windows 首次启动时可能发出警告。点击「更多信息」，再点击「仍要运行」。安装程序仅在 tlicompanion.com 发布。",
    sha: "SHA-256 校验值",
    accTitle: "你的账号",
    accSub: "即将推出。",
    accText: "目前，你使用应用内创建的用户名分享记录和构筑——无需邮箱和密码。账号上线后你将可以：",
    acc1: "使用 Discord 登录，在任意电脑上找到你的记录和构筑",
    acc2: "关注其他玩家，接收他们新攻略的通知",
    acc3: "为构筑和刷图记录点赞、评论",
    acc4: "在设备间同步设置和关注的构筑",
    accCta: "在此之前，所有功能无需账号即可使用。",
  },
};

const SUPPORT_URL = 'https://buymeacoffee.com/snoopiisz';
const DISCORD_URL = 'https://discord.gg/QCX2XN6BCp';
// Interrupteur (comme PAGES_OFF dans server.js) : TOB, guides de build et guide de l'app retirés du menu, pour tout le monde.
const PAGES_OFF = true;

// Thème clair (bouton ☀/🌙 de l'en-tête, gardé dans ce navigateur) : feuilles de style claires générées
// par scripts/lighttheme.js, ajoutées après les sombres.
function setTheme(light) {
  document.querySelectorAll('link[data-light]').forEach((l) => l.remove());
  document.querySelectorAll('link[data-dark-only]').forEach((l) => (l.disabled = !!light)); // habillage Reliquaire de l'accueil : sombre seulement
  if (light) {
    const add = (href) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.light = '1'; document.head.appendChild(l); };
    add('/style.light.css');
    if (document.querySelector('link[href="/p/planner.css"]')) add('/p/planner.light.css');
  }
  try { localStorage.setItem('tlicTheme', light ? 'light' : 'dark'); } catch { /* navigation privée */ }
  const b = document.getElementById('themeSwitch');
  if (b) { b.textContent = light ? '🌙' : '☀️'; b.title = light ? t('themeDark') : t('themeLight'); }
}
const isLight = () => { try { return localStorage.getItem('tlicTheme') === 'light'; } catch { return false; } };
if (isLight()) setTheme(true);

// Construit l'en-tête (menu commun) et le pied de page. data-page sur <header class="site"> = page active.
function renderLayout() {
  const header = document.querySelector('header.site');
  if (header) {
    // Guides de build : pages du TOB (même index.html que /builds/).
    const page = /^\/guides(\/|$)/.test(location.pathname) ? 'guides' : header.dataset.page || '';
    const link = (href, key, id) => `<a href="${href}" class="${page === id ? 'on' : ''}">${esc(t(key))}</a>`;
    header.innerHTML = `
      <a class="brand" href="/"><img class="logo" src="/logo.svg" alt="">TLI Companion</a>
      <nav>${link('/', 'navHome', 'home')}${link('/meta', 'navMeta', 'meta')}${link('/b', 'navPublicBuilds', 'pbuilds')}<span id="tobNav" hidden>${link('/builds/', 'navBuilds', 'builds')}${link('/guides', 'navGuides', 'guides')}</span><details id="rankNav" class="devnav"><summary class="${['strategies', 'strategy', 'league'].includes(page) || /^\/(strategies|league|s\/)/.test(location.pathname) ? 'on' : ''}">${esc(t('navRank'))} ▾</summary><div class="devmenu">${link('/league', 'navRankLeague', 'league')}${link('/strategies', 'navStrategies', 'strategies')}</div></details>${link('/prices', 'navPrices', 'prices')}${link('/pacts', 'navPacts', 'pacts')}<span id="guideNav"${PAGES_OFF ? ' hidden' : ''}>${link('/guide', 'navGuide', 'guide')}</span>${link('/download', 'navDownload', 'download')}<details id="devNav" class="devnav"><summary class="${/^\/(api|data)(\/|$)/.test(location.pathname) ? 'on' : ''}">${esc(t('navDev'))} ▾</summary><div class="devmenu"><a href="/data">${esc(t('navDevData'))}</a><a href="/data/review" id="devNavReview" hidden>${esc(t('navDevReview'))}</a><a href="/api">${esc(t('navApi'))}</a></div></details><details id="adminNav" class="devnav" hidden><summary class="${/^\/admin(\/|$)/.test(location.pathname) ? 'on' : ''}">${esc(t('navAdmin'))} ▾</summary><div class="devmenu"><a href="/admin/api-keys">${esc(t('navAdminKeys'))}</a><a href="/data/review#rvAdmin">${esc(t('navAdminData'))}</a><a href="/admin/beta">${esc(t('navAdminBeta'))}</a></div></details></nav>
      <div class="right"><a class="btn discord" href="${DISCORD_URL}" target="_blank" rel="noopener" title="Discord"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7zM8.3 15.4c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg><span>Discord</span></a><a class="btn coffee" href="${SUPPORT_URL}" target="_blank" rel="noopener">☕ ${esc(t('supButton'))}</a><button class="lang" id="themeSwitch"></button><select class="lang" id="leagueSwitch" aria-label="League"></select><select class="lang" id="langSwitch" aria-label="Language"></select><a class="btn" id="accBtn" href="/account">${esc(t('navAccount'))}</a></div>`;
    // Menu Classement (ligue, stratégies) : se ferme en cliquant ailleurs.
    const rk = document.getElementById('rankNav');
    if (rk) document.addEventListener('click', (e) => { if (rk.open && !rk.contains(e.target)) rk.open = false; });
    document.getElementById('themeSwitch').onclick = () => setTheme(!isLight());
    setTheme(isLight());
    // Connecté (bêta) : le bouton Compte affiche le pseudo.
    fetch('/api/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((me) => {
      const b = document.getElementById('accBtn');
      if (me && me.name && b) { b.textContent = me.name; window.ME = me; document.dispatchEvent(new Event('me')); }
      // TOB et guides : seulement pour les comptes qui y ont accès (fermés au public pour l'instant).
      const tn = document.getElementById('tobNav');
      if (tn && me && me.tob && !PAGES_OFF) tn.hidden = false;
      const gn = document.getElementById('guideNav');
      if (gn && !PAGES_OFF) gn.hidden = false;
      // Menu Dév (données du jeu, API) : public ; « Revue » seulement pour les validateurs des données et les admins.
      const dn = document.getElementById('devNav');
      const rv = document.getElementById('devNavReview');
      if (rv && me && me.admin) rv.hidden = false;
      else if (rv && me && me.name) fetch('/api/datahub/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.validator) rv.hidden = false; }).catch(() => {});
      if (dn) document.addEventListener('click', (e) => { if (dn.open && !dn.contains(e.target)) dn.open = false; });
      // Menu Admin (clés d'API, validateurs des données, bêta) : réservé aux admins.
      const an = document.getElementById('adminNav');
      if (an && me && me.admin) an.hidden = false;
      if (an) document.addEventListener('click', (e) => { if (an.open && !an.contains(e.target)) an.open = false; });
      // Bêta : inscrit sans accord d'envoi des mesures (désormais obligatoire) → bandeau vers /beta pour garder l'accès.
      if (me && me.betaPending && !/^\/beta/.test(location.pathname) && header.parentNode) {
        const msg = { en: 'Beta: accept sending your measurements to keep your access', fr: 'Bêta : accepte l\'envoi de tes mesures pour garder ton accès', ru: 'Бета: согласись на отправку замеров, чтобы сохранить доступ', zh: '测试：同意发送数据以保留访问权限' };
        const bar = document.createElement('a');
        bar.href = '/beta';
        bar.style.cssText = 'display:block;text-align:center;padding:8px 12px;background:#2e7d32;color:#fff;font-weight:600;text-decoration:none';
        bar.textContent = `🔔 ${msg[LANG] || msg.en} →`;
        header.parentNode.insertBefore(bar, header.nextSibling);
      }
    }).catch(() => {});
  }
  const footer = document.querySelector('footer.site');
  if (footer) footer.innerHTML = `<div class="free-pledge">💚 ${esc(t('freePledge'))}</div><div style="margin-bottom:8px"><a href="${SUPPORT_URL}" target="_blank" rel="noopener" style="color:#ffdd00">☕ ${esc(t('supFooter'))}</a></div><div>${esc(t('footerLine'))} · <a href="https://github.com/julien-szy/tli-companion" target="_blank" rel="noopener">${esc(t('openSource'))}</a></div><div>${esc(t('footerCredits'))}</div><div style="margin-top:6px"><a href="/privacy">${LANG === 'fr' ? 'Confidentialité' : 'Privacy'}</a> · <a href="/terms">${LANG === 'fr' ? "Conditions d'utilisation" : 'Terms of use'}</a> · <a href="/why">${esc(t('navWhy'))}</a> · <a href="/data">${LANG === 'fr' ? 'Données du jeu' : 'Game data'}</a> · <a href="/api">${esc(t('navApi'))}</a> · <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></div><div id="appVer" style="margin-top:8px"></div>`;
  // Lien « Donner mon avis » (formulaire texte seul, voir openFeedback).
  const fbl = document.createElement('div');
  fbl.style.marginTop = '6px';
  fbl.innerHTML = `<a href="#" id="fbOpen">💬 ${esc(t('fbLink'))}</a>`;
  if (footer) { footer.prepend(fbl); document.getElementById('fbOpen').onclick = (e) => { e.preventDefault(); openFeedback(); }; }
  // Version actuelle de l'app (pied de page + bouton Télécharger).
  fetch('/api/version').then((r) => r.json()).then((v) => {
    if (!v || !v.version) return;
    const f = document.getElementById('appVer');
    if (f) f.innerHTML = `<a href="/download">TLI Companion v${v.version.replace(/[^\d.]/g, '')}</a>`;
    const dl = document.querySelector('header.site nav a[href="/download"]');
    if (dl && !dl.querySelector('.ver')) dl.insertAdjacentHTML('beforeend', ` <span class="ver">v${v.version.replace(/[^\d.]/g, '')}</span>`);
  }).catch(() => {});
}

// Formulaire d'avis : texte brut seulement, envoyé à /api/feedback. Le champ « website » est un piège à robots (invisible).
function openFeedback() {
  let box = document.getElementById('fbModal');
  if (box) box.remove();
  box = document.createElement('div');
  box.id = 'fbModal';
  box.className = 'fb-bg';
  box.innerHTML = `<div class="fb-modal" role="dialog" aria-modal="true">
    <h2>${esc(t('fbTitle'))}</h2><p class="muted">${esc(t('fbIntro'))}</p>
    <label>${esc(t('fbType'))}<select id="fbType"><option value="bug">${esc(t('fbBug'))}</option><option value="idea">${esc(t('fbIdea'))}</option><option value="question">${esc(t('fbQuestion'))}</option><option value="other">${esc(t('fbOther'))}</option></select></label>
    <label>${esc(t('fbMessage'))}<textarea id="fbMsg" rows="6" maxlength="2000" placeholder="${esc(t('fbMessagePh'))}"></textarea></label>
    <label>${esc(t('fbContact'))}<input id="fbContact" maxlength="100" required placeholder="${esc(t('fbContactPh'))}"></label>
    <input id="fbWebsite" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;width:1px;height:1px" aria-hidden="true">
    <p class="muted" style="font-size:12px">${esc(t('fbPrivacy'))}</p>
    <p id="fbOut" hidden></p>
    <div class="fb-foot"><button class="btn" id="fbCancel">${esc(t('fbCancel'))}</button><button class="btn primary" id="fbSend">${esc(t('fbSend'))}</button></div>
  </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.onclick = (e) => { if (e.target === box) close(); };
  document.getElementById('fbCancel').onclick = close;
  document.getElementById('fbSend').onclick = async () => {
    const out = document.getElementById('fbOut');
    const message = document.getElementById('fbMsg').value.trim();
    if (message.length < 10) { out.hidden = false; out.className = 'neg'; out.textContent = t('fbTooShort'); return; }
    if (document.getElementById('fbContact').value.trim().length < 3) { out.hidden = false; out.className = 'neg'; out.textContent = t('fbNeedContact'); document.getElementById('fbContact').focus(); return; }
    document.getElementById('fbSend').disabled = true;
    try {
      const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: document.getElementById('fbType').value, message, contact: document.getElementById('fbContact').value.trim(),
          website: document.getElementById('fbWebsite').value, source: 'site', lang: LANG }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'HTTP ' + res.status);
      out.hidden = false; out.className = 'pos'; out.textContent = t('fbThanks');
      setTimeout(close, 1800);
    } catch (e) {
      document.getElementById('fbSend').disabled = false;
      out.hidden = false; out.className = 'neg'; out.textContent = t('fbError', { msg: e.message });
    }
  };
}
