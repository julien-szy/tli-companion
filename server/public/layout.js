// En-tête et pied de page communs à toutes les pages du site, + textes des pages vitrine.
// Chargé AVANT common.js : il complète le dictionnaire STR défini dans common.js via SITE_STR.
window.SITE_STR = {
  en: {
    themeDark: 'Dark theme', themeLight: 'Light theme',
    // Recherche globale (en-tête)
    srchBtn: 'Search', srchPh: 'Search items, skills, heroes, builds…', srchLabel: 'Search the site', srchHint: 'Type at least 2 characters', srchEmpty: 'Nothing found for “{q}”', srchErr: 'Search unavailable, try again', srchKeys: '↑ ↓ to move · Enter to open · Esc to close',
    srchG_hero: 'Heroes', srchG_build: 'Public builds', srchG_skill: 'Skills', srchG_legendary: 'Legendaries', srchG_item: 'Items', srchG_data: 'Game data', srchG_page: 'Pages', srchPrice: 'Price', srchBuildsN: '{n} public builds', srchSeeBuilds: 'See public builds',
    leagueTip: 'League (season + mode): every price, strategy and ranking shown comes from this league only',
    navHome: 'Home', navPublicBuilds: 'Builds', navRank: 'Rankings', navRankLeague: 'League ranking', navPacts: 'Pactspirits', navGuide: 'Guide', navDownload: 'Download', navApi: 'API', navDev: 'Dev', navDevData: 'Game data', navDevReview: 'Review corrections', navAdmin: 'Admin', navAdminKeys: 'API keys', navAdminData: 'Game data: validators & history', navAdminStats: 'Stats', navAccount: 'Account',
    supButton: 'Support', supTitle: 'Support TLI Companion', supCta: 'Buy me a coffee', supFooter: 'Like the tool? Support it on Buy Me a Coffee',
    supText: "TLI Companion is free, has no ads, and is made by one player in their spare time. If it saves you time, a coffee helps pay for the server.",
    freePledge: "TLI Companion is free and will stay free forever: I commit to never making it paid.",
    footerLine: 'TLI Companion is a fan-made tool, not affiliated with XD Inc. Torchlight: Infinite and its assets belong to XD Inc.',
    footerCredits: 'Class IDs cross-checked with tliherorank.com',
    footerPartners: 'In collaboration with',
    // Accueil
    homeTitle: "TLI Companion · profit tracker for Torchlight: Infinite",
    heroTitle: "How much did that map <em>really</em> make?",
    heroLead: "A small widget on top of the game counts every drop at market price, minus what you spent on beacons and compasses. It only reads the game log. Free, for Windows.",
    downloadWin: 'Download for Windows', seeMeta: 'See the meta', versionInfo: 'Version {v} · {size} · Windows 10/11 · free',
    versionSoon: 'Windows 10/11 · free',
    nSessions: 'farm sessions shared', nBuilds: 'builds shared', nMaps: 'maps analysed (anonymous farm stats)', nPrices: 'item prices checked by players', nPlayers: 'ranked players analysed', nClasses: 'classes in the meta',
    featuresTitle: "What it does", featuresSub: "I made it because I was tired of tracking my farm in a spreadsheet.",
    f1t: "Profit widget", f1p: "Stays on top of the game: FE per hour, what the current map made, every drop with its price. Fold it into a thin bar when it's in the way.",
    f2t: "Farm sessions", f2p: "Start a session, play, stop it. You get the full sheet: maps, Void Chart zones, Netherrealm talents, what you spent, best drops, FE/h.",
    f3t: "Bag with prices", f3p: "Your whole bag priced at once, so you know what's worth listing and what's junk.",
    f4t: "Class meta", f4p: "Which classes are on top and what their best players run, per server or worldwide. Built from the Hero Ranking that app users open in game.",
    f5t: "Prices from players", f5p: "When an app user price-checks an item at the auction house, the price is shared anonymously with everyone. No guesses, real listings.",
    f6t: "Won't get you banned", f6p: "No injection, no memory reading. The app only reads files the game already writes on your PC.",
    howTitle: "Set up in 2 minutes", howSub: "No account.", strTitle: 'Streamer mode', strSub: "Put your live numbers on stream: profit, FE/h, current map and last drops, on a transparent background over the game.", str1t: 'Turn on the live page', str1p: "In the app: Settings › Sharing › Live page. Copy the OBS address. It runs on your PC, nothing is sent anywhere.", str2t: 'Add it to OBS', str2p: "In OBS, add a Browser source, paste the address and size it around 400 × 500. Only the numbers show.", str3t: "Pick a style", str3p: "7 styles (Graphite, HUD, Minimal…), with outline and high contrast options so it stays readable on any scene. Switch it live, OBS follows.",
    s1t: 'Install', s1p: "Run the installer. If Windows SmartScreen complains: More info → Run anyway.",
    s2t: 'Enable the game log', s2p: "In game: Settings → Other → Enable Log, then pick your character. The game turns it off when it closes, so turn it on each time.",
    faqTitle: 'FAQ', faq1q: 'Do I have to enable the log every time?', faq1a: 'Yes. Torchlight: Infinite does not remember the "Enable Log" option: every time you launch the game, go to Settings → Other → Enable Log before picking your character. Every log-based tracker has the same limitation.',
    faq2q: 'The app says "Bag unknown"', faq2a: 'The game only writes your full bag to the log when your character loads, or when you sort the bag. Enable the log, then open your bag in game and click Sort once (or relog your character): it switches to "Bag synced" within a second. If the bag is still wrong or empty, go back to character selection and enter the game again.',
    faq3q: 'The right order when you start playing', faq3a: '1. Launch the game. 2. Settings → Other → Enable Log. 3. Pick your character and enter the game. 4. TLI Companion connects by itself (keep it open).',
    faq4q: 'Is it safe? Can I get banned?', faq4a: 'TLI Companion only reads the log file the game writes itself. No injection, no memory reading, nothing touches the game.',
    s3t: 'Play', s3p: "Hit ▶ to start a session and play. Open the Hero Ranking in game now and then: that's what feeds the meta.",
    showcase1t: "Know what each map is worth", showcase1p: "Every item you pick up is valued at market price, minus the beacons and compasses you used.",
    showcase1l: ["FE per hour, per map and per session", "Maps, bosses, oases and Tartarus", "You choose what the widget shows", "Auto-pause when you go AFK"],
    showcase3t: "Your bag, priced", showcase3p: "See at a glance what's worth selling.",
    showcase3l: ['Bag value and what is worth selling', 'Price source and age for every item', 'Voice alerts: Tartarus, Star Shards 80/80, last beacon'],
    buildsDev: 'Build planner: in development.',
    showcase2t: "See what top players run", showcase2p: "Built from the in-game Hero Ranking, opened by app users on every server.",
    showcase2l: ['Tier list of all 28 classes, per server or worldwide', 'Skills with their supports, legendaries and core talents', 'The top 10 of your class right on the app home page'],
    faqTitle: 'Questions',
    q1: "Can I get banned?", a1: "The app never touches the game: no injection, no memory reading, no automation. It reads the log file the game writes when \"Enable Log\" is on, plus a few cache files. Same as the other community trackers.",
    q2: "What gets shared?", a2: "Only what you choose: sessions you click \"Share\" on, builds you make public, auction house prices you see (anonymous), and the Hero Ranking pages you open (public in game; hidden profiles are never shown). Your game account and passwords are never read.",
    q3: "Is it free?", a3: "Yes, and it stays free. No subscription, no premium, no ads. Coffees are optional and unlock nothing.",
    q4: 'Which platforms?', a4: 'Windows 10 and 11, Steam or standalone version of the game.',
    ctaTitle: "Try it on your next map", ctaText: "Free, two minutes to set up.",
    // Téléchargement
    dlTitle: 'Download TLI Companion', dlSub: 'The latest version for Windows.',
    dlButton: 'Download the installer', dlPortable: "No version published yet. Check back soon.",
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
    // Recherche globale (en-tête)
    srchBtn: 'Rechercher', srchPh: 'Objets, compétences, héros, builds…', srchLabel: 'Rechercher sur le site', srchHint: 'Tape au moins 2 caractères', srchEmpty: 'Rien trouvé pour « {q} »', srchErr: 'Recherche indisponible, réessaie', srchKeys: '↑ ↓ pour se déplacer · Entrée pour ouvrir · Échap pour fermer',
    srchG_hero: 'Héros', srchG_build: 'Builds publics', srchG_skill: 'Compétences', srchG_legendary: 'Légendaires', srchG_item: 'Objets', srchG_data: 'Données du jeu', srchG_page: 'Pages', srchPrice: 'Prix', srchBuildsN: '{n} builds publics', srchSeeBuilds: 'Voir les builds publics',
    leagueTip: 'Ligue (saison + mode) : prix, stratégies et classements affichés viennent de cette ligue seulement',
    navHome: 'Accueil', navPublicBuilds: 'Builds', navRank: 'Classement', navRankLeague: 'Classement de la ligue', navPacts: 'Pactes', navGuide: 'Débuter', navDownload: 'Télécharger', navApi: 'API', navDev: 'Dév', navDevData: 'Données du jeu', navDevReview: 'Revue des corrections', navAdmin: 'Admin', navAdminKeys: 'Clés d\'API', navAdminData: 'Données : validateurs et historique', navAdminStats: 'Stats', navAccount: 'Compte',
    supButton: 'Soutenir', supTitle: 'Soutenir TLI Companion', supCta: 'Offrir un café', supFooter: "L'outil te plaît ? Soutiens-le sur Buy Me a Coffee",
    supText: "TLI Companion est gratuit, sans pub, et fait par un joueur sur son temps libre. S'il te fait gagner du temps, un café aide à payer le serveur.",
    freePledge: "TLI Companion est gratuit et le restera pour toujours : je m'engage à ne jamais le rendre payant.",
    footerLine: "TLI Companion est un outil de fan, non affilié à XD Inc. Torchlight: Infinite et ses ressources appartiennent à XD Inc.",
    footerCredits: 'Numéros de classes recoupés avec tliherorank.com',
    footerPartners: 'En collaboration avec',
    homeTitle: "TLI Companion · suivi de profit pour Torchlight: Infinite",
    heroTitle: "Cette carte t'a <em>vraiment</em> rapporté combien ?",
    heroLead: "Un petit widget par-dessus le jeu compte chaque drop au prix du marché, moins ce que tu as dépensé en balises et compas. Il lit seulement le log du jeu. Gratuit, sur Windows.",
    downloadWin: 'Télécharger pour Windows', seeMeta: 'Voir la méta', versionInfo: 'Version {v} · {size} · Windows 10/11 · gratuit',
    versionSoon: 'Windows 10/11 · gratuit',
    nSessions: 'sessions de farm partagées', nBuilds: 'builds partagés', nMaps: 'cartes analysées (stats de farm anonymes)', nPrices: 'prix d’objets vérifiés par les joueurs', nPlayers: 'joueurs classés analysés', nClasses: 'classes dans la méta',
    featuresTitle: "Ce que ça fait", featuresSub: "Je l'ai fait parce que j'en avais marre de suivre mon farm dans un tableur.",
    f1t: "Widget de profit", f1p: "Reste par-dessus le jeu : FE par heure, ce que la carte en cours a rapporté, chaque drop avec son prix. Replie-le en fine barre quand il gêne.",
    f2t: "Sessions de farm", f2p: "Lance une session, joue, arrête-la. Tu as la fiche complète : cartes, zones du Void Chart, talents Netherrealm, ce que tu as dépensé, meilleurs drops, FE/h.",
    f3t: "Ton sac avec les prix", f3p: "Tout ton sac chiffré d'un coup : tu sais ce qui vaut la peine d'être vendu et ce qui ne vaut rien.",
    f4t: "Méta des classes", f4p: "Quelles classes sont en tête et ce que jouent leurs meilleurs joueurs, par serveur ou au global. Construit à partir du Hero Ranking que les joueurs de l'app ouvrent en jeu.",
    f5t: "Prix des joueurs", f5p: "Quand un joueur de l'app vérifie un prix à l'hôtel des ventes, le prix est partagé anonymement avec tout le monde. Pas d'estimation, des vraies annonces.",
    f6t: "Pas de risque de ban", f6p: "Aucune injection, aucune lecture de mémoire. L'app lit seulement les fichiers que le jeu écrit déjà sur ton PC.",
    howTitle: "Prêt en 2 minutes", howSub: "Pas de compte.", strTitle: 'Mode streamer', strSub: "Mets tes chiffres en direct sur ton stream : profit, FE/h, carte en cours et derniers drops, sur fond transparent par-dessus le jeu.", str1t: 'Active la page live', str1p: "Dans l'app : Réglages › Partage › Page live. Copie l'adresse OBS. Tout tourne sur ton PC, rien n'est envoyé.", str2t: 'Ajoute-la dans OBS', str2p: "Dans OBS, ajoute une source Navigateur, colle l'adresse et mets environ 400 × 500. Seuls les chiffres apparaissent.", str3t: "Choisis un style", str3p: "7 styles (Graphite, HUD, Minimal…), avec contour et contraste renforcé pour rester lisible sur n'importe quelle scène. Change-le en direct, OBS suit.",
    s1t: 'Installe', s1p: "Lance l'installateur. Si Windows SmartScreen râle : Informations complémentaires → Exécuter quand même.",
    s2t: 'Active le log du jeu', s2p: "En jeu : Paramètres → Autres → Enable Log, puis choisis ton perso. Le jeu le désactive en se fermant : réactive-le à chaque fois.",
    faqTitle: 'Questions fréquentes', faq1q: 'Faut-il activer le log à chaque fois ?', faq1a: "Oui. Torchlight: Infinite ne retient pas l'option « Enable Log » : à chaque lancement du jeu, va dans Paramètres → Autres → Enable Log avant de choisir ton perso. Tous les trackers basés sur le log ont la même limite.",
    faq2q: "L'app affiche « Sac inconnu »", faq2a: "Le jeu n'écrit ton sac complet dans le log qu'au chargement de ton perso, ou quand tu tries ton sac. Active le log, puis ouvre ton sac en jeu et clique une fois sur Trier (ou reconnecte ton perso) : ça passe à « Sac synchronisé » en une seconde. Si le sac est toujours faux ou vide, retourne à la sélection des personnages et reviens en jeu.",
    faq3q: 'Le bon ordre quand tu commences à jouer', faq3a: "1. Lance le jeu. 2. Paramètres → Autres → Enable Log. 3. Choisis ton perso et entre en jeu. 4. TLI Companion se connecte tout seul (laisse-le ouvert).",
    faq4q: 'Est-ce sans risque ? Je peux être banni ?', faq4a: "TLI Companion lit uniquement le fichier log que le jeu écrit lui-même. Aucune injection, aucune lecture mémoire, rien ne touche au jeu.",
    s3t: 'Joue', s3p: "Appuie sur ▶ pour lancer une session et joue. Ouvre le Hero Ranking en jeu de temps en temps : c'est ce qui alimente la méta.",
    showcase1t: "Sache ce que vaut chaque carte", showcase1p: "Chaque objet ramassé est compté au prix du marché, moins les balises et compas utilisés.",
    showcase1l: ["FE par heure, par carte et par session", "Cartes, boss, oasis et Tartarus", "Tu choisis ce que le widget affiche", "Pause auto quand tu es AFK"],
    showcase3t: "Ton sac, chiffré", showcase3p: "Vois d'un coup d'œil ce qui vaut la peine d'être vendu.",
    showcase3l: ['Valeur du sac et ce qui vaut le coup d’être vendu', 'Source et âge du prix de chaque objet', 'Alertes vocales : Tartarus, Star Shards 80/80, dernière balise'],
    buildsDev: 'Planificateur de build : en développement.',
    showcase2t: "Vois ce que jouent les meilleurs", showcase2p: "Construit à partir du Hero Ranking du jeu, ouvert par les joueurs de l'app sur tous les serveurs.",
    showcase2l: ['Tier list des 28 classes, par serveur ou au global', 'Compétences avec leurs soutiens, légendaires et talents principaux', "Le top 10 de ta classe directement sur l'accueil de l'app"],
    faqTitle: 'Questions',
    q1: "Je risque un ban ?", a1: "L'app ne touche jamais au jeu : aucune injection, aucune lecture de mémoire, aucune automatisation. Elle lit le fichier log que le jeu écrit quand « Enable Log » est activé, plus quelques fichiers de cache. Comme les autres trackers de la communauté.",
    q2: "Qu'est-ce qui est partagé ?", a2: "Seulement ce que tu choisis : les sessions sur lesquelles tu cliques « Partager », les builds que tu rends publics, les prix vus à l'hôtel des ventes (anonymes) et les pages du Hero Ranking que tu ouvres (publiques en jeu ; les profils masqués ne sont jamais affichés). Ton compte de jeu et tes mots de passe ne sont jamais lus.",
    q3: "C'est gratuit ?", a3: "Oui, et ça le restera. Pas d'abonnement, pas de version premium, pas de pub. Les cafés sont facultatifs et ne débloquent rien.",
    q4: 'Sur quelles plateformes ?', a4: 'Windows 10 et 11, version Steam ou autonome du jeu.',
    ctaTitle: "Essaie-le sur ta prochaine carte", ctaText: "Gratuit, deux minutes pour démarrer.",
    dlTitle: 'Télécharger TLI Companion', dlSub: 'La dernière version pour Windows.',
    dlButton: "Télécharger l'installateur", dlPortable: "Aucune version publiée pour l'instant. Reviens bientôt.",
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
    // Recherche globale (en-tête)
    srchBtn: "Поиск", srchPh: "Предметы, умения, герои, билды…", srchLabel: "Поиск по сайту", srchHint: "Введите хотя бы 2 символа", srchEmpty: "Ничего не найдено по запросу «{q}»", srchErr: "Поиск недоступен, попробуйте ещё раз", srchKeys: "↑ ↓ — выбор · Enter — открыть · Esc — закрыть",
    srchG_hero: "Герои", srchG_build: "Публичные билды", srchG_skill: "Умения", srchG_legendary: "Легендарные", srchG_item: "Предметы", srchG_data: "Данные игры", srchG_page: "Страницы", srchPrice: "Цена", srchBuildsN: "Публичных билдов: {n}", srchSeeBuilds: "Смотреть публичные билды",
    leagueTip: "Лига (сезон + режим): все цены, стратегии и рейтинги показаны только для этой лиги",
    themeLight: "Светлая тема",
    navHome: "Главная", navPublicBuilds: "Билды", navRank: "Рейтинг", navRankLeague: "Рейтинг лиги",
    navPacts: "Pactspirits",
    navGuide: "Гайд",
    navDownload: "Скачать",
    navApi: "API", navDev: "Dev", navDevData: "Игровые данные", navDevReview: "Проверка правок", navAdmin: "Админ", navAdminKeys: "Ключи API", navAdminData: "Данные: проверяющие и история", navAdminStats: "Статистика",
    navAccount: "Аккаунт",
    supButton: "Поддержать",
    supTitle: "Поддержи TLI Companion",
    supCta: "Угостить кофе",
    supFooter: "Нравится инструмент? Поддержи его на Buy Me a Coffee",
    supText: "TLI Companion бесплатный, без рекламы, и его делает один игрок в свободное время. Если он экономит тебе время, кофе помогает оплатить сервер.",
    freePledge: "TLI Companion бесплатный и останется бесплатным навсегда: я обещаю никогда не делать его платным.",
    footerLine: "TLI Companion — фанатский инструмент, не связанный с XD Inc. Torchlight: Infinite и все её материалы принадлежат XD Inc.",
    footerCredits: "ID героев сверены с tliherorank.com",
    footerPartners: "В сотрудничестве с",
    homeTitle: "TLI Companion · учёт профита в Torchlight: Infinite",
    heroTitle: "Сколько <em>на самом деле</em> принесла эта карта?",
    heroLead: "Небольшой виджет поверх игры считает каждый дроп по рыночной цене, минус потраченное на маяки и компасы. Читает только лог игры. Бесплатно, для Windows.",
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
    featuresSub: "Я сделал его, потому что устал вести фарм в таблице.",
    f1t: "Оверлей профита в реальном времени",
    f1p: "Небольшой виджет поверх игры: FE в час, профит текущей карты, каждый дроп с его стоимостью. Можно свернуть в тонкую полоску.",
    f2t: "Сессии фарма",
    f2p: "Запусти / останови сессию и получи полный разбор стратегии: карты, зоны Void Chart, таланты Netherrealm, расходники, лучший дроп, FE/h.",
    f3t: "Сумка с ценами",
    f3p: "Вся сумка с ценами сразу: видно, что стоит продать, а что мусор.",
    f4t: "Мета героев и рейтинги",
    f4p: "Тир-лист героев, что используют лучшие игроки каждого героя — по серверу или по миру, с полным профилем каждого топ-игрока.",
    f5t: "Цены от игроков",
    f5p: "Когда игрок приложения проверяет цену на аукционе, она анонимно становится доступна всем. Не оценки, а реальные лоты.",
    f6t: "Безопасно изначально",
    f6p: "Никаких инъекций и чтения памяти: приложение читает только файлы, которые игра пишет на твоём ПК. Ничего, за что можно получить бан.",
    howTitle: "Готово за 2 минуты",
    howSub: "Аккаунт не нужен.", strTitle: "Режим стримера", strSub: "Показывайте сессию на стриме в реальном времени: профит, FE/ч, карты, текущая карта и последний дроп, на прозрачном фоне поверх игры. Зрители видят цифры, а вы фармите.", str1t: "Включите страницу", str1p: "В приложении: Настройки › Обмен › Страница live. Вы получите адрес для OBS (ничего никуда не отправляется, всё работает на вашем ПК).", str2t: "Добавьте в OBS", str2p: "Добавьте источник «Браузер», вставьте адрес, размер около 400 × 500. Фон прозрачный: видны только цифры.", str3t: "Выберите стиль", str3p: "7 стилей (Графит, HUD, Минимал…), с обводкой и высоким контрастом, чтобы читалось на любой сцене. Меняй на лету, OBS подхватит.",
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
    ctaTitle: "Попробуй на следующей карте",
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
    // Recherche globale (en-tête)
    srchBtn: "搜索", srchPh: "搜索道具、技能、英雄、构筑…", srchLabel: "站内搜索", srchHint: "请至少输入 2 个字符", srchEmpty: "未找到“{q}”的结果", srchErr: "搜索暂不可用，请重试", srchKeys: "↑ ↓ 选择 · Enter 打开 · Esc 关闭",
    srchG_hero: "英雄", srchG_build: "公开构筑", srchG_skill: "技能", srchG_legendary: "传奇装备", srchG_item: "道具", srchG_data: "游戏数据", srchG_page: "页面", srchPrice: "价格", srchBuildsN: "{n} 个公开构筑", srchSeeBuilds: "查看公开构筑",
    leagueTip: "赛季联赛（赛季 + 模式）：显示的价格、攻略和排行均只来自该联赛",
    themeLight: "浅色主题",
    navHome: "首页", navPublicBuilds: "构筑", navRank: "排行榜", navRankLeague: "联赛排行榜",
    navPacts: "契灵",
    navGuide: "指南",
    navDownload: "下载",
    navApi: "API", navDev: "开发", navDevData: "游戏数据", navDevReview: "审核修改", navAdmin: "管理", navAdminKeys: "API 密钥", navAdminData: "数据：审核者与历史", navAdminStats: "统计",
    navAccount: "账号",
    supButton: "支持",
    supTitle: "支持 TLI Companion",
    supCta: "请我喝杯咖啡",
    supFooter: "喜欢这个工具？在 Buy Me a Coffee 上支持它",
    supText: "TLI Companion 免费、无广告，由一名玩家利用业余时间制作。如果它帮你省了时间，一杯咖啡能帮忙支付服务器费用。",
    freePledge: "TLI Companion 免费，并将永远免费：我承诺永远不会让它收费。",
    footerLine: "TLI Companion 是粉丝自制工具，与心动网络无关。火炬之光：无限及其素材归心动网络所有。",
    footerCredits: "英雄 ID 与 tliherorank.com 交叉核对",
    footerPartners: "合作伙伴：",
    homeTitle: "TLI Companion · 火炬之光：无限 收益统计",
    heroTitle: "这张图<em>到底</em>赚了多少？",
    heroLead: "游戏上方的小窗口按市场价计算每一个掉落，并扣除信标和罗盘的花费。只读取游戏日志。免费，Windows 版。",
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
    featuresSub: "我做它，是因为受够了用表格记录刷图。",
    f1t: "实时收益悬浮窗",
    f1p: "小窗口置顶于游戏之上：每小时 FE、当前地图收益、每件掉落及其价值。可收起为一条细栏。",
    f2t: "刷图记录",
    f2p: "开始 / 结束一次刷图，即可获得完整攻略表：地图、Void Chart 区域、Netherrealm 天赋、消耗品、最佳掉落、FE/h。",
    f3t: "背包估价",
    f3p: "整个背包一次估价：一眼看出什么值得卖，什么是垃圾。",
    f4t: "英雄流派与排行榜",
    f4p: "英雄梯队榜，各英雄顶尖玩家的配置，分服务器或全球统计，并可查看每位头部玩家的完整资料。",
    f5t: "来自玩家的价格",
    f5p: "应用用户在拍卖行查价时，价格会匿名共享给所有人。不是估算，是真实挂单。",
    f6t: "从设计上保证安全",
    f6p: "不注入、不读内存：应用只读取游戏写在你电脑上的文件。不会有任何导致封号的操作。",
    howTitle: "2 分钟即可上手",
    howSub: "无需账号。", strTitle: "主播模式", strSub: "在直播中实时展示你的本次收益：利润、每小时 FE、地图数、当前地图和最新掉落，透明背景叠加在游戏画面上。观众看数字，你专心刷图。", str1t: "开启实时页面", str1p: "在应用中：设置 › 分享 › 实时页面。你会得到一个可复制的 OBS 地址（不会上传任何数据，全部在你的电脑上运行）。", str2t: "添加到 OBS", str2p: "添加一个“浏览器”来源，粘贴地址，尺寸约 400 × 500。背景透明：只显示数字。", str3t: "选择样式", str3p: "7 种样式（石墨、HUD、极简…），可加描边和高对比度，在任何场景都清晰可读。实时切换，OBS 自动跟随。",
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
    ctaTitle: "下一张图就试试",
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
      <nav><a href="#" id="gsNav" class="gs-navlink" aria-haspopup="dialog">${SEARCH_SVG}${esc(t('srchBtn'))}</a>${link('/', 'navHome', 'home')}${link('/meta', 'navMeta', 'meta')}${link('/b', 'navPublicBuilds', 'pbuilds')}<span id="tobNav" hidden>${link('/builds/', 'navBuilds', 'builds')}${link('/guides', 'navGuides', 'guides')}</span><details id="rankNav" class="devnav"><summary class="${['strategies', 'strategy', 'league'].includes(page) || /^\/(strategies|league|s\/)/.test(location.pathname) ? 'on' : ''}">${esc(t('navRank'))} ▾</summary><div class="devmenu">${link('/league', 'navRankLeague', 'league')}${link('/strategies', 'navStrategies', 'strategies')}</div></details>${link('/prices', 'navPrices', 'prices')}${link('/pacts', 'navPacts', 'pacts')}<span id="guideNav"${PAGES_OFF ? ' hidden' : ''}>${link('/guide', 'navGuide', 'guide')}</span>${link('/download', 'navDownload', 'download')}<details id="devNav" class="devnav"><summary class="${/^\/(api|data)(\/|$)/.test(location.pathname) ? 'on' : ''}">${esc(t('navDev'))} ▾</summary><div class="devmenu"><a href="/data">${esc(t('navDevData'))}</a><a href="/data/review" id="devNavReview" hidden>${esc(t('navDevReview'))}</a><a href="/api">${esc(t('navApi'))}</a></div></details><details id="adminNav" class="devnav" hidden><summary class="${/^\/admin(\/|$)/.test(location.pathname) ? 'on' : ''}">${esc(t('navAdmin'))} ▾</summary><div class="devmenu"><a href="/admin/api-keys">${esc(t('navAdminKeys'))}</a><a href="/data/review#rvAdmin">${esc(t('navAdminData'))}</a><a href="/admin/stats">${esc(t('navAdminStats'))}</a></div></details></nav>
      <div class="right"><button type="button" class="gs-btn" id="gsBtn" aria-haspopup="dialog" aria-label="${esc(t('srchLabel'))}" title="${esc(t('srchLabel'))} (/ · Ctrl+K)">${SEARCH_SVG}<span class="gs-ph">${esc(t('srchBtn'))}…</span><kbd>/</kbd></button><a class="btn discord" href="${DISCORD_URL}" target="_blank" rel="noopener" title="Discord"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7zM8.3 15.4c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg><span>Discord</span></a><a class="btn coffee" href="${SUPPORT_URL}" target="_blank" rel="noopener">☕ ${esc(t('supButton'))}</a><button class="lang" id="themeSwitch"></button><select class="lang" id="leagueSwitch" aria-label="League"></select><select class="lang" id="langSwitch" aria-label="Language"></select><a class="btn" id="accBtn" href="/account">${esc(t('navAccount'))}</a></div>`;
    // Recherche globale : bouton de l'en-tête (ordinateur) ou lien du menu (mobile).
    for (const id of ['gsBtn', 'gsNav']) document.getElementById(id).onclick = (e) => { e.preventDefault(); openSearch(); };
    // Menu Classement (ligue, stratégies) : se ferme en cliquant ailleurs.
    const rk = document.getElementById('rankNav');
    if (rk) document.addEventListener('click', (e) => { if (rk.open && !rk.contains(e.target)) rk.open = false; });
    document.getElementById('themeSwitch').onclick = () => setTheme(!isLight());
    setTheme(isLight());
    // Connecté (bêta) : le bouton Compte affiche le pseudo.
    fetch('/api/me/session', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      const me = j && j.me;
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
    }).catch(() => {});
  }
  const footer = document.querySelector('footer.site');
  if (footer) footer.innerHTML = `<div class="free-pledge">💚 ${esc(t('freePledge'))}</div><div style="margin-bottom:8px"><a href="${SUPPORT_URL}" target="_blank" rel="noopener" style="color:#ffdd00">☕ ${esc(t('supFooter'))}</a></div><div>${esc(t('footerLine'))} · <a href="https://github.com/julien-szy/tli-companion" target="_blank" rel="noopener">${esc(t('openSource'))}</a></div><div>${esc(t('footerCredits'))}</div><div class="partners">🤝 ${esc(t('footerPartners'))} <a href="https://tlitoolkit.com" target="_blank" rel="noopener">TLI Toolkit</a> · <a href="https://github.com/tlidpscalc/TorchOfBuilding" target="_blank" rel="noopener">TorchOfBuilding</a></div><div style="margin-top:6px"><a href="/privacy">${LANG === 'fr' ? 'Confidentialité' : 'Privacy'}</a> · <a href="/terms">${LANG === 'fr' ? "Conditions d'utilisation" : 'Terms of use'}</a> · <a href="/why">${esc(t('navWhy'))}</a> · <a href="/data">${LANG === 'fr' ? 'Données du jeu' : 'Game data'}</a> · <a href="/api">${esc(t('navApi'))}</a> · <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></div><div id="appVer" style="margin-top:8px"></div>`;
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

// ---------- Recherche globale (en-tête) ----------
// Fenêtre ouverte par le bouton de l'en-tête, « / » ou Ctrl+K. Rien n'est chargé avant la première frappe : chaque
// recherche est un seul GET /api/search (héros, builds publics, fiches de /data, objets avec un prix), retardé pendant
// la frappe et gardé en mémoire. Les pages du site sont cherchées ici, sans requête.
const SEARCH_SVG = '<svg class="gs-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const SEARCH_EMOJI = { hero: '🦸', build: '📋', skill: '✨', legendary: '👑', item: '💎', data: '📚', page: '🧭' };
const SEARCH_PAGES = [['/meta', 'navMeta'], ['/b', 'navPublicBuilds'], ['/league', 'navRankLeague'], ['/strategies', 'navStrategies'], ['/prices', 'navPrices'], ['/pacts', 'navPacts'], ['/data', 'navDevData'], ['/download', 'navDownload'], ['/api', 'navApi']];
const searchNorm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const searchCache = new Map();
let searchTimer = 0, searchCtl = null, searchSel = -1, searchReturn = null;
// Met en évidence le texte cherché dans un nom (texte échappé).
function searchMark(name, q) {
  const s = String(name || ''), i = q ? searchNorm(s).indexOf(searchNorm(q)) : -1;
  if (i < 0 || searchNorm(s).length !== s.length) return esc(s);
  return `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + q.length))}</mark>${esc(s.slice(i + q.length))}`;
}
function openSearch() {
  let box = document.getElementById('gsBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'gsBox';
    box.className = 'gs-bg';
    box.hidden = true;
    box.innerHTML = `<div class="gs-modal" role="dialog" aria-modal="true" aria-label="${esc(t('srchLabel'))}">
      <div class="gs-in">${SEARCH_SVG}<input id="gsQ" type="search" role="combobox" aria-expanded="true" aria-controls="gsList" aria-autocomplete="list" autocomplete="off" spellcheck="false" maxlength="60" placeholder="${esc(t('srchPh'))}"><kbd class="gs-esc">Esc</kbd></div>
      <div id="gsList" class="gs-list" role="listbox" aria-label="${esc(t('srchLabel'))}"></div>
      <div class="gs-foot">${esc(t('srchKeys'))}</div></div>`;
    document.body.appendChild(box);
    const q = document.getElementById('gsQ');
    box.addEventListener('mousedown', (e) => { if (e.target === box) closeSearch(); });
    box.querySelector('.gs-esc').onclick = closeSearch;
    q.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => runSearch(q.value), 180); });
    q.addEventListener('keydown', (e) => {
      const opts = [...box.querySelectorAll('.gs-opt')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (opts.length) searchActive((searchSel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length); }
      else if (e.key === 'Enter') { const o = opts[searchSel] || opts[0]; if (o) { e.preventDefault(); location.href = o.href; } }
    });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeSearch(); } });
    // Image introuvable : l'emoji du groupe à sa place (pas d'onerror en ligne, la CSP l'interdit).
    box.addEventListener('error', (e) => {
      const img = e.target;
      if (img.tagName !== 'IMG' || !img.classList.contains('gs-pic')) return;
      const g = img.closest('.gs-group');
      img.outerHTML = `<span class="gs-pic gs-emo" aria-hidden="true">${SEARCH_EMOJI[g && g.dataset.g] || '•'}</span>`;
    }, true);
    box.addEventListener('mousemove', (e) => { const o = e.target.closest('.gs-opt'); if (o) searchActive(+o.dataset.i, true); });
  }
  if (!box.hidden) return;
  searchReturn = document.activeElement;
  box.hidden = false;
  document.documentElement.classList.add('gs-open');
  const q = document.getElementById('gsQ');
  q.focus();
  q.select();
  runSearch(q.value);
}
function closeSearch() {
  const box = document.getElementById('gsBox');
  if (!box || box.hidden) return;
  box.hidden = true;
  document.documentElement.classList.remove('gs-open');
  if (searchCtl) searchCtl.abort();
  if (searchReturn && searchReturn.focus) searchReturn.focus();
}
function searchActive(i, noScroll) {
  const opts = [...document.querySelectorAll('#gsList .gs-opt')];
  searchSel = i;
  opts.forEach((o, k) => o.setAttribute('aria-selected', k === i ? 'true' : 'false'));
  const q = document.getElementById('gsQ');
  if (opts[i]) { q.setAttribute('aria-activedescendant', opts[i].id); if (!noScroll) opts[i].scrollIntoView({ block: 'nearest' }); } else q.removeAttribute('aria-activedescendant');
}
async function runSearch(raw) {
  const q = String(raw || '').trim().slice(0, 60);
  const low = searchNorm(q);
  const pages = SEARCH_PAGES.filter(([href, key]) => !low || searchNorm(`${t(key)}\n${STR.en[key] || ''}\n${href}`).includes(low))
    .map(([href, key]) => ({ name: t(key), url: href, emoji: SEARCH_EMOJI.page }));
  if (q.length < 2) return showSearch(q, [{ id: 'page', items: pages }], q ? t('srchHint') : '');
  if (searchCtl) searchCtl.abort();
  let data = searchCache.get(LANG + '\n' + low);
  if (!data) {
    searchCtl = new AbortController();
    document.getElementById('gsList').classList.add('busy');
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(LANG)}`, { signal: searchCtl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      data = await r.json();
      if (searchCache.size > 100) searchCache.clear();
      searchCache.set(LANG + '\n' + low, data);
    } catch (e) {
      if (e.name === 'AbortError') return;
      document.getElementById('gsList').classList.remove('busy');
      return showSearch(q, pages.length ? [{ id: 'page', items: pages }] : [], t('srchErr'));
    }
    document.getElementById('gsList').classList.remove('busy');
  }
  if (searchNorm(document.getElementById('gsQ').value.trim()) !== low) return; // une frappe plus récente attend
  const groups = data.groups.concat(pages.length ? [{ id: 'page', items: pages }] : []);
  showSearch(q, groups, groups.length ? '' : t('srchEmpty', { q }));
}
function showSearch(q, groups, note) {
  const list = document.getElementById('gsList');
  let i = 0;
  const pic = (x, g) => (x.icon ? `<img class="gs-pic${g === 'hero' ? ' round' : ''}" src="${esc(x.icon)}" alt="" loading="lazy">` : `<span class="gs-pic gs-emo" aria-hidden="true">${x.emoji || SEARCH_EMOJI[g] || '•'}</span>`);
  const sub = (x, g) => (g === 'hero' ? [x.sub, x.count ? t('srchBuildsN', { n: x.count }) : t('srchSeeBuilds')] : [x.sub]).filter(Boolean).join(' · ');
  list.innerHTML = (note ? `<div class="gs-note">${esc(note)}</div>` : '') + groups.filter((g) => g.items.length).map((g) => `<div class="gs-group" data-g="${esc(g.id)}" role="group" aria-label="${esc(t('srchG_' + g.id))}"><div class="gs-gh" aria-hidden="true">${SEARCH_EMOJI[g.id] || ''} ${esc(t('srchG_' + g.id))}</div>
    ${g.items.map((x) => `<div class="gs-row"><a class="gs-opt" role="option" id="gsO${i}" data-i="${i++}" href="${esc(x.url)}" aria-selected="false">${pic(x, g.id)}<span class="gs-txt"><b>${searchMark(x.name, q)}</b>${sub(x, g.id) ? `<small>${esc(sub(x, g.id))}</small>` : ''}</span></a>${x.price && x.price !== x.url ? `<a class="gs-price" href="${esc(x.price)}">💰 ${esc(t('srchPrice'))}</a>` : x.price ? `<span class="gs-price on">💰 ${esc(t('srchPrice'))}</span>` : ''}</div>`).join('')}</div>`).join('');
  searchActive(q.length >= 2 && i ? 0 : -1);
}
// Raccourcis : « / » (hors champ de saisie) et Ctrl+K / ⌘K, sur toutes les pages qui ont l'en-tête.
if (!window.__gsKeys) {
  window.__gsKeys = true;
  document.addEventListener('keydown', (e) => {
    if (!document.querySelector('header.site')) return;
    const typing = e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
    if (((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault();
      openSearch();
    }
  });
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
