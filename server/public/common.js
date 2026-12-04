const $ = (id) => document.getElementById(id);

// Images de tlidb : le site sert sa propre copie (/tlidb/…). Une image absente de la copie est redemandée une fois
// à cdn.tlidb.com.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.tlidbFallback) return;
  const src = img.getAttribute('src') || '';
  const i = src.indexOf('/tlidb/');
  if (i < 0 || (i > 0 && !src.startsWith(location.origin))) return;
  img.dataset.tlidbFallback = '1';
  img.src = 'https://cdn.tlidb.com/' + src.slice(i + 7);
}, true);

// ---------- Langue (anglais par défaut, français en option) ----------
const STR = {
  en: {
    tagline: 'Torchlight: Infinite farming strategies shared by players, measured for real.',
    allClasses: 'All classes', allMaps: 'All maps',
    stratTagline: 'Real farm sessions shared by TLI Companion players. Profit is recalculated with today’s market prices.',
    fClass: 'Class', fMap: 'Map', fTier: 'Timemark', fTag: 'Strategy type', fItem: 'Compass / consumable', fSort: 'Sort by', tagShort: 'Too short', tagShortTip: 'Under 10 maps or 30 min: too short to judge its FE/h. Ranked after the other routes when sorting by FE/h.', tagLucky: 'Lucky', tagLuckyTip: '{item} = {pct} of the profit: one big drop, not a regular farm. Ranked after the other routes when sorting by FE/h.', fPacts: 'Pactspirits', pvIcons: 'Icons', pvTiles: 'Icons and names', pvHide: 'Hidden',
    fDepth: 'Level', allDepths: 'All levels', 'depth_8-0': 'T8-0', 'depth_8-1': 'T8-1', 'depth_8-2': 'T8-2', depth_profound: 'Profound', depth_deep: 'Deep Space',
    allTiers: 'All Timemarks', allTags: 'All types', allItems: 'Any', allServers: 'All servers', resetFilters: 'Reset filters',
    timemarkN: 'Timemark {n}', bestTitle: 'Global strategy: most profitable right now',
    bestSub: 'Built from the anonymous farm stats of every TLI Companion player, grouped by map, Timemark and strategy type. FE/h at current prices: drops minus compasses and consumables, valued at today’s market. A strategy is only shown once at least 3 different players have farmed it.',
    dMapsH: 'Maps / hour', dMapTime: 'Average map time', dEff: 'Time in maps', dClasses: 'Classes',
    dMech: 'Farm mechanics (map modifiers)', dLoot: 'What earns the most', dItems: 'Compasses & consumables',
    dLootLine: '{perMap} per map · {share} of the loot · {feh} FE/h', dItemLine: '{perMap} per map · {cost} FE per map',
    dNone: 'Nothing recorded yet.', dNoMech: 'Not recorded yet: mechanics come with players on the latest app version.',
    dMechPartial: 'Known for {n} of {total} sessions (players on older app versions did not send them).', dRoutes: 'Show published routes for this strategy',
    bestEmpty: 'Not enough sessions for these filters yet.', bestPending: 'Not enough data yet: {n} anonymous sessions are waiting for more players (3 different players needed per strategy).', allTitle: 'Published routes',
    colItems: 'Compasses / consumables', colSessions: 'Sessions / players', colHours: 'Farmed', colPerHourNow: 'FE/h now', colPerHourThen: 'FE/h at the time',
    tag_mapping: 'Mapping (Timemark)', tag_boss: 'Boss rush', tag_netherrealm: 'Netherrealm', tag_dream: 'Dream Talking', tag_vorax: 'Vorax',
    tag_overrealm: 'Overrealm', tag_sandlord: 'Sandlord', tag_clockwork: 'Clockwork Ballet', tag_blacksail: 'Blacksail', tag_deepspace: 'Deep Space',
    tag_leveling: 'Leveling', tag_other: 'Other',
    sortPerHour: 'Best FE/h (real time)', sortPerHourMap: 'Best FE/h (in map)', sortProfit: 'Biggest profit',
    fBig: 'Big drops', bigAll: 'Keep all', bigHelp: 'Remove rare expensive drops (items worth at least this much each) for an FE/h closer to a normal session', bigRemoved: 'big drops', bigRemovedTip: 'Value of the big drops removed from this session',
    sortLikes: 'Most liked', sortRecent: 'Most recent', sortOldest: 'Oldest first', colPublished: 'Published',
    totals: '{reports} sessions shared by {players} player(s)',
    colStrategy: 'Strategy', colClass: 'Class', colPlayer: 'Player', colMaps: 'Maps', colDuration: 'Duration',
    colProfit: 'Profit', colPerHour: 'FE/h', farmSession: 'Farm session',
    empty: 'No strategy shared yet. Be the first: finish a session in the app and click "Share".',
    loading: 'Loading…', error: 'Error: {msg}', back: '← all strategies',
    by: 'By', perHourReal: 'FE / h (real)', perHourMap: 'FE / h (in map)', profit: 'Profit', maps: 'Maps',
    duration: 'Duration', avgMap: 'Avg / map', durMap: 'Time / map', totalCost: 'Total cost',
    gcTitle: 'Game code', gcHelp: 'Code shared by the player: copy it and paste it in the game.', gcCopy: 'Copy the code', gcCopied: 'Copied ✓',
    explained: 'The strategy explained', mapsPlayed: 'Maps played', map: 'Map', count: 'Runs',
    avgProfit: 'Avg profit', avgDuration: 'Avg time', zone: 'zone {id}',
    toBuy: 'What to buy (per map)', item: 'Item', perMap: '/ map', unit: 'Unit price', cost: 'Cost',
    nothingToBuy: 'Nothing to buy', modifiers: 'Active modifiers (Netherrealm talents, compasses, probes…)',
    mgNether: 'Netherrealm talents (Void Chart)', mgTrial: 'Trials', mgMap: 'Map, compass and probe affixes', mgNodes: '{n} modifiers', mgNode1: '1 modifier',
    mgPerMap: '{n}× per map', mgShare: 'in {p} of sessions',
    vcPath: 'Path node: needed to reach the talents above (not shown in the log)',
    vcExact: 'set by the player', vcHelpExact: 'Void Chart set by the player in TLI Companion. Tree layout: tlidb.com.',
    lootPacts: 'Loot pactspirits', lpLevel: 'level {n}', dPacts: 'Loot pactspirits used', dPactsN: 'In {n} shared routes of this strategy (% = share of these routes).',
    vcTitle: 'Void Chart', vcHelp: 'Bright nodes: talents read from the game log. Darker nodes: path nodes needed to reach them. When an effect exists on several nodes, the closest one is shown. Tree layout: tlidb.com.', vcNodes: '{n} nodes',
    none: 'None', bestDrops: 'Best drops', qty: 'Qty', value: 'Value', pageTitle: 'Farming strategies',
    navStrategies: 'Strategies', navLeague: 'League', navWhy: 'Why TLI Companion', navBuilds: 'TOB (alpha)', navGuides: 'Guides', buildsTitle: 'Builds',
    buildsTagline: 'Builds shared by players. Import one in the app to follow it with a purchase advisor.',
    colBuild: 'Build', colAuthor: 'Author', colSteps: 'Steps', colUpdated: 'Updated',
    buildsEmpty: 'No build shared yet. Create one in the app (Build tab) and click "Share".',
    step: 'Step {n}', needed: 'Qty', optional: 'optional', getApp: 'Follow this build with live price advice: import it in the TLI Companion app.',
    seeTlidb: 'Class on tlidb ↗', noClass: 'No class',
    navPrices: 'Prices', prTitle: 'Item prices', prSub: 'Auction House prices seen by TLI Companion players, without any change: median of the latest price each player saw over the last 7 days.',
    prSearch: 'Search an item…', prAll: 'All items', prItems: '{n} items', prName: 'Item', prCat: 'Category', prPrice: 'Price (FE)', prTrend: '7 days', prD1: '24h', prD7: '7d',
    prLow: 'Lowest ({n} days)', prHigh: 'Highest ({n} days)', prLastSeen: 'Last seen', prDays: '{n} days', prNoHist: 'No price history for this period yet.',
    prObs: '{n} checks by {players} players', prAgoMin: '{n} min ago', prAgoH: '{n} h ago', prAgoD: '{n} days ago',
    prChartHelp: 'Daily median of the prices seen by TLI Companion players. A point only appears on days when someone searched this item at the Auction House.',
    prBack: 'All prices', pr24h: '24h', pr7d: '7 days', pr30d: '30 days', prAll2: 'All', prMedian: 'Median', prBand: 'Lowest – highest seen', prRangeLH: 'lowest {lo} · highest {hi}',
    prH24High: '24h high', prH24Low: '24h low', prD7High: '7 days high', prD7Low: '7 days low', prAllHigh: 'All-time high', prAllLow: 'All-time low',
    prAvgPlayers: 'Players per day', prSpan24: 'Last 24h (low → high)', prSpan7: 'Last 7 days', prSpanAll: 'All time', prLastUpdate: 'Last update', prUnknown: 'Unknown item.',
    prPlayers: 'Players', prUpdated: 'Updated {t}', prLoading: 'Loading prices…', prNone: 'No item found.', prFew: 'Seen by one player only: less reliable.', prOld: 'old', prStale: 'Nobody has seen it for {n} days: last known price.',
    prHow: 'Prices are collected automatically when players search the Auction House in game (only prices the game writes in its log, never typed by hand). The more players, the more accurate.',
    'cat.materials': 'Materials', 'cat.embers': 'Embers', 'cat.compass': 'Compasses & probes', 'cat.beacon': 'Beacons', 'cat.invitation': 'Void Sea invitations', 'cat.gear': 'Legendary gear',
    'cat.skills': 'Skills', 'cat.fate': 'Fate cards', 'cat.organs': 'Vorax organs', 'cat.memory': 'Memories', 'cat.divinity': 'Divinity', 'cat.prism': 'Prisms', 'cat.spices': 'Spices', 'cat.other': 'Other', 'cat.fe': 'Flame Elementium',
    navMeta: 'Meta', metaTagline: 'What the top players of each class use, per server and worldwide.',
    metaEmpty: 'No meta yet. It fills itself when TLI Companion users browse the Hero Ranking in game.',
    global: 'Global ({n} servers)', globalShort: 'Global (all servers)', seasonN: 'Season {n}', boardN: 'Leaderboard {n}', modeSc: 'Seasonal (SC)', modeSsf: 'Solo (SSF)', modeHc: 'Hardcore (HC)', fServer: 'Region', fSeason: 'Season', fBoard: 'Ranking date', fMode: 'Mode', metaInfo2: '{total} ranked players · servers: {servers}', seasonMode: 'season {season} · leaderboard {mode}',
    metaInfo: '{total} ranked players · servers: {servers}', unknownClass: 'Unknown class #{id}',
    players: 'Players', share: 'Share', inTop100: 'In top 100', medianDps: 'Median DPS (top)',
    sample: 'Top {n} of this class analysed ({skills} with skills).', legendaries: 'Legendary gear',
    skillsTitle: 'Main skills', supportsTitle: 'Support skills',
    getAppMeta: 'In the TLI Companion app, one click turns this into a build, with the purchase advisor and current prices.',
    tier: 'Tier', tierHelp: 'Best classes first. Tier = presence in the leaderboard top 100 (60%) + median DPS (40%).',
    bestPlayers: 'Best players (by DPS)', player: 'Player', serverCol: 'Server', level: 'Level', hidden: 'Hidden profile',
    noBuildVisible: 'This player hides their build in game.',
    coreTalents: 'Core talents', talentTrees: 'Talent trees', pacts: 'Pactspirits',
    buildsSoonTitle: 'The build planner is under construction', buildsSoonText: 'We are rebuilding it to work like the game: in-game build codes, talent trees, skill energy and pactspirits, with a real visual planner. Coming in a future update.', soonBadge: 'Coming soon',
  },
  fr: {
    tagline: 'Stratégies de farm Torchlight: Infinite partagées par les joueurs, mesurées en vrai.',
    allClasses: 'Toutes les classes', allMaps: 'Toutes les cartes',
    stratTagline: 'De vraies sessions de farm partagées par les joueurs de TLI Companion. Le profit est recalculé avec les prix actuels du marché.',
    fClass: 'Classe', fMap: 'Carte', fTier: 'Timemark', fTag: 'Type de stratégie', fItem: 'Compas / consommable', fSort: 'Trier par', tagShort: 'Trop court', tagShortTip: "Moins de 10 cartes ou de 30 min : trop court pour juger son FE/h. Classée après les autres routes quand on trie par FE/h.", tagLucky: 'Chanceux', tagLuckyTip: "{item} = {pct} du profit : un gros drop, pas un farm régulier. Classée après les autres routes quand on trie par FE/h.", fPacts: 'Pactes', pvIcons: 'Icônes', pvTiles: 'Icônes et noms', pvHide: 'Masqués',
    fDepth: 'Niveau', allDepths: 'Tous les niveaux', 'depth_8-0': 'T8-0', 'depth_8-1': 'T8-1', 'depth_8-2': 'T8-2', depth_profound: 'Profound', depth_deep: 'Deep Space',
    allTiers: 'Tous les Timemarks', allTags: 'Tous les types', allItems: 'Tous', allServers: 'Tous les serveurs', resetFilters: 'Réinitialiser',
    timemarkN: 'Timemark {n}', bestTitle: 'Stratégie globale : les plus rentables en ce moment',
    bestSub: 'Construite à partir des stats de farm anonymes de tous les joueurs de TLI Companion, regroupées par carte, Timemark et type de stratégie. FE/h au cours actuel : drops moins compas et consommables, au prix du marché d’aujourd’hui. Une stratégie n’apparaît qu’à partir de 3 joueurs différents.',
    dMapsH: 'Cartes / heure', dMapTime: 'Durée moyenne d’une carte', dEff: 'Temps en carte', dClasses: 'Classes',
    dMech: 'Mécanique de farm (modificateurs de carte)', dLoot: 'Ce qui rapporte le plus', dItems: 'Compas et consommables',
    dLootLine: '{perMap} par carte · {share} du loot · {feh} FE/h', dItemLine: '{perMap} par carte · {cost} FE par carte',
    dNone: 'Rien d’enregistré pour l’instant.', dNoMech: 'Pas encore enregistrée : la mécanique arrive avec les joueurs sur la dernière version de l’app.',
    dMechPartial: 'Connue pour {n} sessions sur {total} (les joueurs sur une ancienne version de l’app ne l’envoyaient pas).', dRoutes: 'Voir les routes publiées de cette stratégie',
    bestEmpty: 'Pas encore assez de sessions pour ces filtres.', bestPending: 'Pas encore assez de données : {n} sessions anonymes attendent d’autres joueurs (3 joueurs différents par stratégie).', allTitle: 'Routes publiées',
    colItems: 'Compas / consommables', colSessions: 'Sessions / joueurs', colHours: 'Farmé', colPerHourNow: 'FE/h actuel', colPerHourThen: 'FE/h à l’époque',
    tag_mapping: 'Mapping (Timemark)', tag_boss: 'Boss rush', tag_netherrealm: 'Netherrealm', tag_dream: 'Dream Talking', tag_vorax: 'Vorax',
    tag_overrealm: 'Overrealm', tag_sandlord: 'Sandlord', tag_clockwork: 'Clockwork Ballet', tag_blacksail: 'Blacksail', tag_deepspace: 'Deep Space',
    tag_leveling: 'Leveling', tag_other: 'Autre',
    sortPerHour: 'Meilleur FE/h (temps réel)', sortPerHourMap: 'Meilleur FE/h (en carte)', sortProfit: 'Plus gros profit',
    fBig: 'Gros drops', bigAll: 'Tout garder', bigHelp: 'Retire les drops rares et chers (objets qui valent au moins ce montant chacun) pour un FE/h plus proche d\'une session normale', bigRemoved: 'gros drops', bigRemovedTip: 'Valeur des gros drops retirés de cette session',
    sortLikes: 'Plus aimées', sortRecent: 'Plus récentes', sortOldest: 'Plus anciennes', colPublished: 'Publiée le',
    totals: '{reports} sessions partagées par {players} joueur(s)',
    colStrategy: 'Stratégie', colClass: 'Classe', colPlayer: 'Joueur', colMaps: 'Cartes', colDuration: 'Durée',
    colProfit: 'Profit', colPerHour: 'FE/h', farmSession: 'Session de farm',
    empty: "Aucune stratégie partagée pour l'instant. Sois le premier : termine une session dans l'app et clique sur « Partager ».",
    loading: 'Chargement…', error: 'Erreur : {msg}', back: '← toutes les stratégies',
    by: 'Par', perHourReal: 'FE / h (réel)', perHourMap: 'FE / h (en carte)', profit: 'Profit', maps: 'Cartes',
    duration: 'Durée', avgMap: 'Moy. / carte', durMap: 'Durée / carte', totalCost: 'Coût total',
    gcTitle: 'Code du jeu', gcHelp: 'Code partagé par le joueur : copie-le puis colle-le dans le jeu.', gcCopy: 'Copier le code', gcCopied: 'Copié ✓',
    explained: 'La strat expliquée', mapsPlayed: 'Cartes jouées', map: 'Carte', count: 'Nb',
    avgProfit: 'Moy. profit', avgDuration: 'Moy. durée', zone: 'zone {id}',
    toBuy: "Ce qu'il faut acheter (par carte)", item: 'Objet', perMap: '/ carte', unit: 'Prix u.', cost: 'Coût',
    nothingToBuy: 'Rien à acheter', modifiers: 'Modificateurs actifs (talents Netherrealm, compas, sondes…)',
    mgNether: 'Talents Netherrealm (Void Chart)', mgTrial: 'Épreuves (Trials)', mgMap: 'Affixes de carte, compas et sondes', mgNodes: '{n} modificateurs', mgNode1: '1 modificateur',
    mgPerMap: '{n}× par carte', mgShare: 'dans {p} des sessions',
    vcPath: 'Nœud de passage : nécessaire pour atteindre les talents au-dessus (absent du log)',
    vcExact: 'coché par le joueur', vcHelpExact: 'Void Chart coché par le joueur dans TLI Companion. Forme de l’arbre : tlidb.com.',
    lootPacts: 'Pactspirits de loot', lpLevel: 'niveau {n}', dPacts: 'Pactes de loot utilisés', dPactsN: 'Dans {n} routes partagées de cette stratégie (% = part de ces routes).',
    vcTitle: 'Void Chart', vcHelp: 'Nœuds vifs : talents lus dans le log du jeu. Nœuds plus sombres : nœuds de passage nécessaires pour les atteindre. Quand un effet existe sur plusieurs nœuds, le plus proche est affiché. Forme de l’arbre : tlidb.com.', vcNodes: '{n} nœuds',
    none: 'Aucun', bestDrops: 'Meilleurs drops', qty: 'Qté', value: 'Valeur', pageTitle: 'Stratégies de farm',
    navStrategies: 'Stratégies', navLeague: 'Ligue', navWhy: 'Pourquoi TLI Companion', navBuilds: 'TOB (alpha)', navGuides: 'Guides', buildsTitle: 'Builds',
    buildsTagline: "Builds partagés par les joueurs. Importe-en un dans l'app pour le suivre avec un conseiller d'achat.",
    colBuild: 'Build', colAuthor: 'Auteur', colSteps: 'Étapes', colUpdated: 'Mis à jour',
    buildsEmpty: "Aucun build partagé pour l'instant. Crée-en un dans l'app (onglet Build) et clique sur « Partager ».",
    step: 'Étape {n}', needed: 'Qté', optional: 'optionnel', getApp: "Suis ce build avec des conseils d'achat en direct : importe-le dans l'app TLI Companion.",
    seeTlidb: 'Classe sur tlidb ↗', noClass: 'Aucune classe',
    navPrices: 'Prix', prTitle: 'Prix des objets', prSub: "Prix de l'hôtel des ventes vus par les joueurs de TLI Companion, sans aucune modification : médiane du dernier prix vu par chaque joueur sur les 7 derniers jours.",
    prSearch: 'Chercher un objet…', prAll: 'Tous les objets', prItems: '{n} objets', prName: 'Objet', prCat: 'Catégorie', prPrice: 'Prix (FE)', prTrend: '7 jours', prD1: '24 h', prD7: '7 j',
    prLow: 'Plus bas ({n} jours)', prHigh: 'Plus haut ({n} jours)', prLastSeen: 'Dernier relevé', prDays: '{n} jours', prNoHist: "Pas encore d'historique de prix sur cette période.",
    prObs: '{n} relevés par {players} joueurs', prAgoMin: 'il y a {n} min', prAgoH: 'il y a {n} h', prAgoD: 'il y a {n} jours',
    prChartHelp: "Médiane par jour des prix vus par les joueurs de TLI Companion. Un point n'apparaît que les jours où quelqu'un a cherché cet objet à l'hôtel des ventes.",
    prBack: 'Tous les prix', pr24h: '24 h', pr7d: '7 jours', pr30d: '30 jours', prAll2: 'Tout', prMedian: 'Médiane', prBand: 'Plus bas – plus haut vus', prRangeLH: 'plus bas {lo} · plus haut {hi}',
    prH24High: 'Plus haut 24 h', prH24Low: 'Plus bas 24 h', prD7High: 'Plus haut 7 jours', prD7Low: 'Plus bas 7 jours', prAllHigh: 'Plus haut (tout)', prAllLow: 'Plus bas (tout)',
    prAvgPlayers: 'Joueurs par jour', prSpan24: '24 dernières h (bas → haut)', prSpan7: '7 derniers jours', prSpanAll: 'Depuis le début', prLastUpdate: 'Dernière mise à jour', prUnknown: 'Objet inconnu.',
    prPlayers: 'Joueurs', prUpdated: 'Mis à jour {t}', prLoading: 'Chargement des prix…', prNone: 'Aucun objet trouvé.', prFew: "Vu par un seul joueur : moins fiable.", prOld: 'ancien', prStale: "Personne ne l'a vu depuis {n} jours : dernier prix connu.",
    prHow: "Les prix sont relevés automatiquement quand les joueurs cherchent à l'hôtel des ventes en jeu (seulement les prix que le jeu écrit dans son log, jamais saisis à la main). Plus il y a de joueurs, plus ils sont justes.",
    'cat.materials': 'Matériaux', 'cat.embers': 'Braises', 'cat.compass': 'Compas et sondes', 'cat.beacon': 'Balises', 'cat.invitation': 'Invitations du Vide', 'cat.gear': 'Équipement légendaire',
    'cat.skills': 'Compétences', 'cat.fate': 'Cartes du destin', 'cat.organs': 'Organes Vorax', 'cat.memory': 'Souvenirs', 'cat.divinity': 'Divinité', 'cat.prism': 'Prismes', 'cat.spices': 'Épices', 'cat.other': 'Autre', 'cat.fe': 'Flame Elementium',
    navMeta: 'Méta', metaTagline: 'Ce que jouent les meilleurs joueurs de chaque classe, par serveur et au global.',
    metaEmpty: "Pas encore de méta. Elle se remplit toute seule quand les utilisateurs de TLI Companion consultent le Hero Ranking en jeu.",
    global: 'Global ({n} serveurs)', globalShort: 'Global (tous les serveurs)', seasonN: 'Saison {n}', boardN: 'Classement {n}', modeSc: 'Saisonnier (SC)', modeSsf: 'Solo (SSF)', modeHc: 'Hardcore (HC)', fServer: 'Région', fSeason: 'Saison', fBoard: 'Date du classement', fMode: 'Mode', metaInfo2: '{total} joueurs classés · serveurs : {servers}', seasonMode: 'saison {season} · classement {mode}',
    metaInfo: '{total} joueurs classés · serveurs : {servers}', unknownClass: 'Classe inconnue n°{id}',
    players: 'Joueurs', share: 'Part', inTop100: 'Dans le top 100', medianDps: 'DPS médian (top)',
    sample: 'Top {n} de cette classe analysé ({skills} avec compétences).', legendaries: 'Équipement légendaire',
    skillsTitle: 'Compétences principales', supportsTitle: 'Compétences de soutien',
    getAppMeta: "Dans l'app TLI Companion, un clic transforme ça en build, avec le conseiller d'achat et les prix du moment.",
    tier: 'Tier', tierHelp: 'Meilleures classes en premier. Tier = présence dans le top 100 du classement (60 %) + DPS médian (40 %).',
    bestPlayers: 'Meilleurs joueurs (par DPS)', player: 'Joueur', serverCol: 'Serveur', level: 'Niveau', hidden: 'Profil masqué',
    noBuildVisible: 'Ce joueur masque son build en jeu.',
    coreTalents: 'Talents principaux', talentTrees: 'Arbres de talents', pacts: 'Pactes',
    buildsSoonTitle: 'Le planificateur de build est en travaux', buildsSoonText: "On le refait pour qu'il fonctionne comme dans le jeu : codes de build du jeu, arbres de talents, énergie des compétences et pactes, avec un vrai planificateur visuel. Il arrive dans une prochaine mise à jour.", soonBadge: 'Bientôt disponible',
  },
  // Русский (à faire relire par des joueurs natifs)
  ru: {
    tagline: "Стратегии фарма в Torchlight: Infinite от самих игроков — с реальными замерами.",
    allClasses: "Все герои",
    allMaps: "Все карты",
    stratTagline: "Реальные сессии фарма от игроков TLI Companion. Профит пересчитан по сегодняшним ценам рынка.",
    fClass: "Герой",
    fMap: "Карта",
    fTier: "Timemark",
    fTag: "Тип стратегии",
    fItem: "Компас / расходник",
    fSort: "Сортировка",
    tagShort: "Слишком коротко",
    tagShortTip: "Меньше 10 карт или 30 мин: слишком мало, чтобы судить о FE/h. При сортировке по FE/h идёт после остальных маршрутов.",
    tagLucky: "Повезло",
    tagLuckyTip: "{item} = {pct} профита: один крупный дроп, а не стабильный фарм. При сортировке по FE/h идёт после остальных маршрутов.",
    fPacts: "Pactspirits",
    pvIcons: "Иконки",
    pvTiles: "Иконки и названия",
    pvHide: "Скрыто",
    fDepth: "Уровень",
    allDepths: "Все уровни",
    "depth_8-0": "T8-0",
    "depth_8-1": "T8-1",
    "depth_8-2": "T8-2",
    depth_profound: "Profound",
    depth_deep: "Deep Space",
    allTiers: "Все Timemark",
    allTags: "Все типы",
    allItems: "Любой",
    allServers: "Все серверы",
    resetFilters: "Сбросить фильтры",
    timemarkN: "Timemark {n}",
    bestTitle: "Общая стратегия: самое выгодное прямо сейчас",
    bestSub: "Собрано из анонимной статистики фарма всех игроков TLI Companion, сгруппировано по карте, Timemark и типу стратегии. FE/h по текущим ценам: дроп минус компасы и расходники, по сегодняшнему рынку. Стратегия появляется, только когда её пофармили минимум 3 разных игрока.",
    dMapsH: "Карт / час",
    dMapTime: "Среднее время карты",
    dEff: "Время в картах",
    dClasses: "Герои",
    dMech: "Механики фарма (модификаторы карт)",
    dLoot: "Что приносит больше всего",
    dItems: "Компасы и расходники",
    dLootLine: "{perMap} за карту · {share} лута · {feh} FE/h",
    dItemLine: "{perMap} за карту · {cost} FE за карту",
    dNone: "Пока ничего не записано.",
    dNoMech: "Пока не записано: механики приходят от игроков на последней версии приложения.",
    dMechPartial: "Известно для {n} из {total} сессий (игроки на старых версиях приложения их не отправляли).",
    dRoutes: "Показать опубликованные маршруты этой стратегии",
    bestEmpty: "Для этих фильтров пока мало сессий.",
    bestPending: "Пока мало данных: {n} анонимных сессий ждут новых игроков (на стратегию нужно 3 разных игрока).",
    allTitle: "Опубликованные маршруты",
    colItems: "Компасы / расходники",
    colSessions: "Сессии / игроки",
    colHours: "Нафармлено",
    colPerHourNow: "FE/h сейчас",
    colPerHourThen: "FE/h тогда",
    tag_mapping: "Карты (Timemark)",
    tag_boss: "Боссы",
    tag_netherrealm: "Netherrealm",
    tag_dream: "Dream Talking",
    tag_vorax: "Vorax",
    tag_overrealm: "Overrealm",
    tag_sandlord: "Sandlord",
    tag_clockwork: "Clockwork Ballet",
    tag_blacksail: "Blacksail",
    tag_deepspace: "Deep Space",
    tag_leveling: "Прокачка",
    tag_other: "Другое",
    sortPerHour: "Лучший FE/h (реальное время)",
    sortPerHourMap: "Лучший FE/h (в карте)",
    sortProfit: "Самый большой профит",
    fBig: "Крупный дроп",
    bigAll: "Оставить всё",
    bigHelp: "Убрать редкий дорогой дроп (предметы не дешевле этой суммы за штуку), чтобы FE/h был ближе к обычной сессии",
    bigRemoved: "крупный дроп",
    bigRemovedTip: "Стоимость крупного дропа, убранного из этой сессии",
    sortLikes: "Больше лайков",
    sortRecent: "Сначала новые",
    sortOldest: "Сначала старые",
    colPublished: "Опубликовано",
    totals: "{reports} сессий от {players} игрок(ов)",
    colStrategy: "Стратегия",
    colClass: "Герой",
    colPlayer: "Игрок",
    colMaps: "Карты",
    colDuration: "Длительность",
    colProfit: "Профит",
    colPerHour: "FE/h",
    farmSession: "Сессия фарма",
    empty: "Пока никто не поделился стратегией. Будь первым: заверши сессию в приложении и нажми «Поделиться».",
    loading: "Загрузка…",
    error: "Ошибка: {msg}",
    back: "← все стратегии",
    by: "Автор",
    perHourReal: "FE / ч (реальное)",
    perHourMap: "FE / ч (в карте)",
    profit: "Профит",
    maps: "Карты",
    duration: "Длительность",
    avgMap: "Сред. / карта",
    durMap: "Время / карта",
    totalCost: "Общие затраты",
    gcTitle: "Игровой код",
    gcHelp: "Код от игрока: скопируй и вставь в игре.",
    gcCopy: "Скопировать код",
    gcCopied: "Скопировано ✓",
    explained: "Разбор стратегии",
    mapsPlayed: "Сыгранные карты",
    map: "Карта",
    count: "Забеги",
    avgProfit: "Сред. профит",
    avgDuration: "Сред. время",
    zone: "зона {id}",
    toBuy: "Что купить (на карту)",
    item: "Предмет",
    perMap: "/ карта",
    unit: "Цена за шт.",
    cost: "Стоимость",
    nothingToBuy: "Покупать ничего не нужно",
    modifiers: "Активные модификаторы (таланты Netherrealm, компасы, зонды…)",
    mgNether: "Таланты Netherrealm (Void Chart)",
    mgTrial: "Испытания",
    mgMap: "Аффиксы карты, компасов и зондов",
    mgNodes: "Модификаторов: {n}",
    mgNode1: "1 модификатор",
    mgPerMap: "{n}× за карту",
    mgShare: "в {p} сессий",
    vcPath: "Узел пути: нужен, чтобы дойти до талантов выше (в логе не виден)",
    vcExact: "задано игроком",
    vcHelpExact: "Void Chart, заданный игроком в TLI Companion. Схема дерева: tlidb.com.",
    lootPacts: "Pactspirits на лут",
    lpLevel: "уровень {n}",
    dPacts: "Pactspirits на лут в использовании",
    dPactsN: "В {n} опубликованных маршрутах этой стратегии (% = доля этих маршрутов).",
    vcTitle: "Void Chart",
    vcHelp: "Яркие узлы: таланты, прочитанные из лога игры. Тёмные узлы: узлы пути, нужные чтобы до них дойти. Если эффект есть на нескольких узлах, показан ближайший. Схема дерева: tlidb.com.",
    vcNodes: "Узлов: {n}",
    none: "Нет",
    bestDrops: "Лучший дроп",
    qty: "Кол-во",
    value: "Стоимость",
    pageTitle: "Стратегии фарма",
    navStrategies: "Стратегии",
    navLeague: "Лига",
    navWhy: "Почему TLI Companion",
    navBuilds: "TOB (альфа)",
    navGuides: "Гайды",
    buildsTitle: "Билды",
    buildsTagline: "Билды от игроков. Импортируй билд в приложение и следуй ему с советником по покупкам.",
    colBuild: "Билд",
    colAuthor: "Автор",
    colSteps: "Этапы",
    colUpdated: "Обновлено",
    buildsEmpty: "Пока никто не поделился билдом. Создай его в приложении (вкладка «Билд») и нажми «Поделиться».",
    step: "Этап {n}",
    needed: "Кол-во",
    optional: "необязательно",
    getApp: "Следуй этому билду с советами по актуальным ценам: импортируй его в приложение TLI Companion.",
    seeTlidb: "Герой на tlidb ↗",
    noClass: "Без героя",
    navPrices: "Цены",
    prTitle: "Цены предметов",
    prSub: "Цены аукциона, которые видели игроки TLI Companion, без изменений: медиана последней цены, увиденной каждым игроком за 7 дней.",
    prSearch: "Найти предмет…",
    prAll: "Все предметы",
    prItems: "Предметов: {n}",
    prName: "Предмет",
    prCat: "Категория",
    prPrice: "Цена (FE)",
    prTrend: "7 дней",
    prD1: "24ч",
    prD7: "7д",
    prLow: "Минимум ({n} дн.)",
    prHigh: "Максимум ({n} дн.)",
    prLastSeen: "Последний раз",
    prDays: "{n} дн.",
    prNoHist: "За этот период истории цен пока нет.",
    prObs: "{n} проверок от {players} игроков",
    prAgoMin: "{n} мин назад",
    prAgoH: "{n} ч назад",
    prAgoD: "{n} дн. назад",
    prChartHelp: "Дневная медиана цен, которые видели игроки TLI Companion. Точка появляется только в те дни, когда кто-то искал этот предмет на аукционе.",
    prBack: "Все цены",
    pr24h: "24ч",
    pr7d: "7 дней",
    pr30d: "30 дней",
    prAll2: "Всё",
    prMedian: "Медиана",
    prBand: "Мин. – макс. увиденная",
    prRangeLH: "мин. {lo} · макс. {hi}",
    prH24High: "Макс. за 24ч",
    prH24Low: "Мин. за 24ч",
    prD7High: "Макс. за 7 дней",
    prD7Low: "Мин. за 7 дней",
    prAllHigh: "Исторический максимум",
    prAllLow: "Исторический минимум",
    prAvgPlayers: "Игроков в день",
    prSpan24: "Последние 24ч (мин. → макс.)",
    prSpan7: "Последние 7 дней",
    prSpanAll: "За всё время",
    prLastUpdate: "Последнее обновление",
    prUnknown: "Неизвестный предмет.",
    prPlayers: "Игроки",
    prUpdated: "Обновлено {t}",
    prLoading: "Загружаем цены…",
    prNone: "Ничего не найдено.",
    prFew: "Видел только один игрок: менее надёжно.",
    prOld: "старая",
    prStale: "Никто не видел его {n} дн.: последняя известная цена.",
    prHow: "Цены собираются автоматически, когда игроки ищут что-то на аукционе в игре (только цены, которые игра пишет в лог, никакого ручного ввода). Чем больше игроков, тем точнее.",
    "cat.materials": "Материалы",
    "cat.embers": "Embers",
    "cat.compass": "Компасы и зонды",
    "cat.beacon": "Маяки", "cat.invitation": "Приглашения Пустотного моря",
    "cat.gear": "Легендарная экипировка",
    "cat.skills": "Умения",
    "cat.fate": "Карты судьбы",
    "cat.organs": "Органы Vorax",
    "cat.memory": "Воспоминания",
    "cat.divinity": "Divinity",
    "cat.prism": "Призмы",
    "cat.spices": "Специи",
    "cat.other": "Другое",
    "cat.fe": "Flame Elementium",
    navMeta: "Мета",
    metaTagline: "Что используют топ-игроки каждого героя — по серверам и по всему миру.",
    metaEmpty: "Меты пока нет. Она заполняется сама, когда пользователи TLI Companion открывают Hero Ranking в игре.",
    global: "Весь мир ({n} серверов)",
    globalShort: "Весь мир (все серверы)",
    seasonN: "Сезон {n}",
    boardN: "Рейтинг {n}",
    modeSc: "Сезонный (SC)",
    modeSsf: "Соло (SSF)",
    modeHc: "Хардкор (HC)",
    fServer: "Регион",
    fSeason: "Сезон",
    fBoard: "Дата рейтинга",
    fMode: "Режим",
    metaInfo2: "Игроков в рейтинге: {total} · серверы: {servers}",
    seasonMode: "сезон {season} · рейтинг {mode}",
    metaInfo: "Игроков в рейтинге: {total} · серверы: {servers}",
    unknownClass: "Неизвестный герой #{id}",
    players: "Игроки",
    share: "Доля",
    inTop100: "В топ-100",
    medianDps: "Медиана DPS (топ)",
    sample: "Проанализирован топ-{n} этого героя ({skills} с умениями).",
    legendaries: "Легендарная экипировка",
    skillsTitle: "Основные умения",
    supportsTitle: "Умения поддержки",
    getAppMeta: "В приложении TLI Companion это превращается в билд в один клик — с советником по покупкам и текущими ценами.",
    tier: "Тир",
    tierHelp: "Сначала лучшие герои. Тир = присутствие в топ-100 рейтинга (60%) + медиана DPS (40%).",
    bestPlayers: "Лучшие игроки (по DPS)",
    player: "Игрок",
    serverCol: "Сервер",
    level: "Уровень",
    hidden: "Скрытый профиль",
    noBuildVisible: "Этот игрок скрывает свой билд в игре.",
    coreTalents: "Ключевые таланты",
    talentTrees: "Деревья талантов",
    pacts: "Pactspirits",
    buildsSoonTitle: "Планировщик билдов в разработке",
    buildsSoonText: "Мы переделываем его, чтобы он работал как в игре: игровые коды билдов, деревья талантов, энергия умений и pactspirits, с настоящим визуальным планировщиком. Появится в одном из следующих обновлений.",
    soonBadge: "Скоро",
  },
  // 简体中文 (à faire relire par des joueurs natifs)
  zh: {
    tagline: "火炬之光：无限刷图攻略，由玩家分享，真实数据实测。",
    allClasses: "全部英雄",
    allMaps: "全部地图",
    stratTagline: "TLI Companion 玩家分享的真实刷图记录。收益按今日市场价格重新计算。",
    fClass: "英雄",
    fMap: "地图",
    fTier: "Timemark",
    fTag: "攻略类型",
    fItem: "罗盘 / 消耗品",
    fSort: "排序",
    tagShort: "过短",
    tagShortTip: "不足 10 张地图或 30 分钟：时长太短，无法判断 FE/h。按 FE/h 排序时排在其他路线之后。",
    tagLucky: "欧皇",
    tagLuckyTip: "{item} 占收益的 {pct}：属于一次大掉落，并非常规刷图。按 FE/h 排序时排在其他路线之后。",
    fPacts: "契灵",
    pvIcons: "图标",
    pvTiles: "图标和名称",
    pvHide: "隐藏",
    fDepth: "层级",
    allDepths: "全部层级",
    "depth_8-0": "T8-0",
    "depth_8-1": "T8-1",
    "depth_8-2": "T8-2",
    depth_profound: "Profound",
    depth_deep: "Deep Space",
    allTiers: "全部 Timemark",
    allTags: "全部类型",
    allItems: "不限",
    allServers: "全部服务器",
    resetFilters: "重置筛选",
    timemarkN: "Timemark {n}",
    bestTitle: "全局攻略：当前收益最高",
    bestSub: "基于所有 TLI Companion 玩家的匿名刷图数据，按地图、Timemark 和攻略类型分组。FE/h 按当前价格计算：掉落减去罗盘和消耗品，以今日市价估值。至少有 3 名不同玩家刷过的攻略才会显示。",
    dMapsH: "地图 / 小时",
    dMapTime: "平均单图用时",
    dEff: "地图内时间占比",
    dClasses: "英雄",
    dMech: "刷图机制（地图词缀）",
    dLoot: "收益来源",
    dItems: "罗盘和消耗品",
    dLootLine: "每图 {perMap} · 占掉落 {share} · {feh} FE/h",
    dItemLine: "每图 {perMap} · 每图 {cost} FE",
    dNone: "暂无记录。",
    dNoMech: "暂无记录：机制数据来自使用最新版应用的玩家。",
    dMechPartial: "{total} 次记录中已知 {n} 次（旧版应用的玩家未上传）。",
    dRoutes: "查看该攻略已发布的路线",
    bestEmpty: "当前筛选条件下记录不足。",
    bestPending: "数据不足：{n} 条匿名记录正在等待更多玩家（每个攻略需 3 名不同玩家）。",
    allTitle: "已发布路线",
    colItems: "罗盘 / 消耗品",
    colSessions: "记录 / 玩家",
    colHours: "刷图时长",
    colPerHourNow: "当前 FE/h",
    colPerHourThen: "当时 FE/h",
    tag_mapping: "刷图（Timemark）",
    tag_boss: "速刷 Boss",
    tag_netherrealm: "Netherrealm",
    tag_dream: "Dream Talking",
    tag_vorax: "Vorax",
    tag_overrealm: "Overrealm",
    tag_sandlord: "Sandlord",
    tag_clockwork: "Clockwork Ballet",
    tag_blacksail: "Blacksail",
    tag_deepspace: "Deep Space",
    tag_leveling: "练级",
    tag_other: "其他",
    sortPerHour: "最高 FE/h（实际时间）",
    sortPerHourMap: "最高 FE/h（地图内）",
    sortProfit: "最高收益",
    fBig: "大掉落",
    bigAll: "全部保留",
    bigHelp: "剔除稀有高价掉落（单价不低于此值的物品），使 FE/h 更接近普通刷图",
    bigRemoved: "大掉落",
    bigRemovedTip: "本次记录中被剔除的大掉落价值",
    sortLikes: "最多点赞",
    sortRecent: "最新",
    sortOldest: "最早",
    colPublished: "发布时间",
    totals: "{players} 名玩家分享了 {reports} 条记录",
    colStrategy: "攻略",
    colClass: "英雄",
    colPlayer: "玩家",
    colMaps: "地图",
    colDuration: "时长",
    colProfit: "收益",
    colPerHour: "FE/h",
    farmSession: "刷图记录",
    empty: "还没有人分享攻略。来做第一个吧：在应用中完成一次刷图，然后点击「分享」。",
    loading: "加载中…",
    error: "错误：{msg}",
    back: "← 全部攻略",
    by: "作者",
    perHourReal: "FE / h（实际）",
    perHourMap: "FE / h（地图内）",
    profit: "收益",
    maps: "地图",
    duration: "时长",
    avgMap: "平均 / 图",
    durMap: "用时 / 图",
    totalCost: "总成本",
    gcTitle: "游戏代码",
    gcHelp: "玩家分享的代码：复制后粘贴到游戏中。",
    gcCopy: "复制代码",
    gcCopied: "已复制 ✓",
    explained: "攻略详解",
    mapsPlayed: "已刷地图",
    map: "地图",
    count: "次数",
    avgProfit: "平均收益",
    avgDuration: "平均用时",
    zone: "区域 {id}",
    toBuy: "需购买（每图）",
    item: "物品",
    perMap: "/ 图",
    unit: "单价",
    cost: "成本",
    nothingToBuy: "无需购买",
    modifiers: "生效词缀（Netherrealm 天赋、罗盘、探针…）",
    mgNether: "Netherrealm 天赋（Void Chart）",
    mgTrial: "试炼",
    mgMap: "地图、罗盘和探针词缀",
    mgNodes: "{n} 个词缀",
    mgNode1: "1 个词缀",
    mgPerMap: "每图 {n}×",
    mgShare: "出现于 {p} 的记录",
    vcPath: "路径节点：到达上方天赋所需（日志中不显示）",
    vcExact: "玩家设置",
    vcHelpExact: "玩家在 TLI Companion 中设置的 Void Chart。天赋树布局：tlidb.com。",
    lootPacts: "掉落契灵",
    lpLevel: "{n} 级",
    dPacts: "使用的掉落契灵",
    dPactsN: "来自该攻略的 {n} 条分享路线（% = 在这些路线中的占比）。",
    vcTitle: "Void Chart",
    vcHelp: "亮色节点：从游戏日志读取的天赋。暗色节点：到达它们所需的路径节点。同一效果存在于多个节点时，显示最近的那个。天赋树布局：tlidb.com。",
    vcNodes: "{n} 个节点",
    none: "无",
    bestDrops: "最佳掉落",
    qty: "数量",
    value: "价值",
    pageTitle: "刷图攻略",
    navStrategies: "攻略",
    navLeague: "联赛",
    navWhy: "为什么选 TLI Companion",
    navBuilds: "TOB（alpha）",
    navGuides: "构筑指南",
    buildsTitle: "构筑",
    buildsTagline: "玩家分享的构筑。导入应用后，可配合购买顾问逐步完成。",
    colBuild: "构筑",
    colAuthor: "作者",
    colSteps: "步骤",
    colUpdated: "更新时间",
    buildsEmpty: "还没有人分享构筑。在应用中（构筑页）创建一个，然后点击「分享」。",
    step: "第 {n} 步",
    needed: "数量",
    optional: "可选",
    getApp: "配合实时价格建议跟进这个构筑：导入到 TLI Companion 应用中。",
    seeTlidb: "在 tlidb 查看英雄 ↗",
    noClass: "无英雄",
    navPrices: "价格",
    prTitle: "物品价格",
    prSub: "TLI Companion 玩家在拍卖行看到的原始价格：取每位玩家近 7 天最新所见价格的中位数。",
    prSearch: "搜索物品…",
    prAll: "全部物品",
    prItems: "{n} 件物品",
    prName: "物品",
    prCat: "类别",
    prPrice: "价格（FE）",
    prTrend: "7 天",
    prD1: "24 小时",
    prD7: "7 天",
    prLow: "最低（{n} 天）",
    prHigh: "最高（{n} 天）",
    prLastSeen: "最近一次",
    prDays: "{n} 天",
    prNoHist: "该时段暂无价格记录。",
    prObs: "{players} 名玩家查询 {n} 次",
    prAgoMin: "{n} 分钟前",
    prAgoH: "{n} 小时前",
    prAgoD: "{n} 天前",
    prChartHelp: "TLI Companion 玩家所见价格的每日中位数。只有当天有人在拍卖行搜索过该物品才会显示数据点。",
    prBack: "全部价格",
    pr24h: "24 小时",
    pr7d: "7 天",
    pr30d: "30 天",
    prAll2: "全部",
    prMedian: "中位数",
    prBand: "最低 – 最高",
    prRangeLH: "最低 {lo} · 最高 {hi}",
    prH24High: "24 小时最高",
    prH24Low: "24 小时最低",
    prD7High: "7 天最高",
    prD7Low: "7 天最低",
    prAllHigh: "历史最高",
    prAllLow: "历史最低",
    prAvgPlayers: "每日玩家数",
    prSpan24: "近 24 小时（低 → 高）",
    prSpan7: "近 7 天",
    prSpanAll: "全部时间",
    prLastUpdate: "最近更新",
    prUnknown: "未知物品。",
    prPlayers: "玩家",
    prUpdated: "更新于 {t}",
    prLoading: "正在加载价格…",
    prNone: "未找到物品。",
    prFew: "仅一名玩家见过：可靠性较低。",
    prOld: "旧",
    prStale: "已有 {n} 天无人见到：最后已知价格。",
    prHow: "玩家在游戏内搜索拍卖行时自动采集价格（仅限游戏写入日志的价格，绝不手动输入）。玩家越多，价格越准。",
    "cat.materials": "材料",
    "cat.embers": "余烬",
    "cat.compass": "罗盘和探针",
    "cat.beacon": "信标", "cat.invitation": "虚海请柬",
    "cat.gear": "传奇装备",
    "cat.skills": "技能",
    "cat.fate": "命运卡",
    "cat.organs": "Vorax 器官",
    "cat.memory": "记忆",
    "cat.divinity": "神格",
    "cat.prism": "棱镜",
    "cat.spices": "香料",
    "cat.other": "其他",
    "cat.fe": "初火源质",
    navMeta: "流派",
    metaTagline: "各英雄顶尖玩家都在用什么，分服务器和全球统计。",
    metaEmpty: "暂无流派数据。TLI Companion 用户在游戏中浏览英雄排行榜后会自动填充。",
    global: "全球（{n} 个服务器）",
    globalShort: "全球（全部服务器）",
    seasonN: "第 {n} 赛季",
    boardN: "排行榜 {n}",
    modeSc: "赛季（SC）",
    modeSsf: "单人（SSF）",
    modeHc: "专家模式（HC）",
    fServer: "地区",
    fSeason: "赛季",
    fBoard: "排行日期",
    fMode: "模式",
    metaInfo2: "{total} 名上榜玩家 · 服务器：{servers}",
    seasonMode: "赛季 {season} · 排行榜 {mode}",
    metaInfo: "{total} 名上榜玩家 · 服务器：{servers}",
    unknownClass: "未知英雄 #{id}",
    players: "玩家",
    share: "占比",
    inTop100: "前 100 名中",
    medianDps: "DPS 中位数（头部）",
    sample: "已分析该英雄前 {n} 名玩家（其中 {skills} 名有技能数据）。",
    legendaries: "传奇装备",
    skillsTitle: "主技能",
    supportsTitle: "辅助技能",
    getAppMeta: "在 TLI Companion 应用中，一键即可转为构筑，并附带购买顾问和当前价格。",
    tier: "梯队",
    tierHelp: "强势英雄在前。梯队 = 排行榜前 100 名占比（60%）+ DPS 中位数（40%）。",
    bestPlayers: "顶尖玩家（按 DPS）",
    player: "玩家",
    serverCol: "服务器",
    level: "等级",
    hidden: "隐藏资料",
    noBuildVisible: "该玩家在游戏中隐藏了构筑。",
    coreTalents: "核心天赋",
    talentTrees: "天赋树",
    pacts: "契灵",
    buildsSoonTitle: "构筑规划器正在建设中",
    buildsSoonText: "我们正在按游戏方式重做：游戏内构筑代码、天赋树、技能能量和契灵，并配有真正的可视化规划器。将在后续更新中推出。",
    soonBadge: "即将推出",
  },
};
// Textes des pages vitrine (layout.js), fusionnés dans le dictionnaire.
if (window.SITE_STR) for (const l of Object.keys(window.SITE_STR)) Object.assign(STR[l] || (STR[l] = {}), window.SITE_STR[l]);
// Langues proposées (nom affiché dans le sélecteur) et format des dates / nombres.
const LANG_NAMES = { en: 'English', fr: 'Français', ru: 'Русский', zh: '简体中文' };
const LOCALES = { en: 'en-US', fr: 'fr-FR', ru: 'ru-RU', zh: 'zh-CN' };
let LANG = 'en';
try {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (fromUrl) localStorage.setItem('lang', fromUrl);
  LANG = fromUrl || localStorage.getItem('lang') || 'en';
} catch { /* stockage bloqué */ }
if (!STR[LANG]) LANG = 'en';
const LOCALE = LOCALES[LANG] || 'en-US';
document.documentElement.lang = LANG;
function t(key, vars) {
  let s = STR[LANG][key] ?? STR.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, n) => (vars[n] != null ? vars[n] : m));
  return s;
}
function applyI18n() {
  if (typeof renderLayout === 'function') renderLayout();
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); }); // textes de confiance (dictionnaire)
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  fillLeagueSwitch();
  const sw = $('langSwitch');
  if (sw) {
    sw.innerHTML = Object.entries(LANG_NAMES).filter(([k]) => STR[k]).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    sw.value = LANG;
    sw.onchange = () => {
      try { localStorage.setItem('lang', sw.value); } catch { /* ignoré */ }
      const u = new URL(location.href); u.searchParams.delete('lang'); location.href = u;
    };
  }
}

// ---------- Formatage ----------
const nf0 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf3 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 3 });
function fe(v, signed = false) {
  if (v == null || isNaN(v)) return '–';
  const s = Math.abs(v) >= 100 ? nf0.format(v) : nf1.format(v);
  return signed && v > 0 ? '+' + s : s;
}
function unit(v) { return v ? nf3.format(v) : '–'; }
function qty(q) { return (q > 0 ? '+' : '') + nf0.format(q); }
function dur(ms) {
  if (!ms || ms < 0) ms = 0;
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
function cls(v) { return v > 0.05 ? 'pos' : v < -0.05 ? 'neg' : 'zero'; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function icon(img) { return img ? `<img class="ico" src="${esc(img)}" loading="lazy" alt="">` : '<span class="ico"></span>'; }
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
// ---------- Ligue (saison + mode) ----------
// Les données communautaires sont séparées par ligue. Choix gardé dans ce navigateur ('' = ligue par défaut du
// serveur) et ajouté à chaque appel /api/ (api()). La liste vient du serveur (/api/leagues, sans les ligues masquées) ;
// celle-ci ne sert qu'en attendant sa réponse.
let LEAGUES = [{ id: 'ss14', name: 'SS14 Tartarus', hc: false, gameSeason: 16 }, { id: 'ss14-hc', name: 'SS14 Tartarus HC', hc: true, gameSeason: 16 }];
let LEAGUE_DEFAULT = 'ss14';
let LEAGUE = (() => { try { return localStorage.getItem('tlicLeague') || ''; } catch { return ''; } })();
const curLeague = () => LEAGUES.find((l) => l.id === (LEAGUE || LEAGUE_DEFAULT)) || LEAGUES[0];
function setLeague(id) {
  try { if (id && id !== LEAGUE_DEFAULT) localStorage.setItem('tlicLeague', id); else localStorage.removeItem('tlicLeague'); } catch { /* stockage bloqué */ }
  location.reload();
}
function fillLeagueSwitch() {
  const sw = $('leagueSwitch');
  if (!sw) return;
  sw.innerHTML = LEAGUES.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('');
  sw.value = curLeague().id;
  sw.title = t('leagueTip');
  sw.onchange = () => setLeague(sw.value);
}
const leagueReady = fetch('/api/leagues').then((r) => r.json()).then((d) => {
  if (!d || !Array.isArray(d.leagues) || !d.leagues.length) return;
  LEAGUES = d.leagues; LEAGUE_DEFAULT = d.default || LEAGUES[0].id;
  // Ligue gardée qui n'est plus proposée (fin de saison…) : retour à la ligue par défaut.
  if (LEAGUE && !LEAGUES.some((l) => l.id === LEAGUE)) { setLeague(''); return; }
  fillLeagueSwitch();
  document.dispatchEvent(new Event('leagues'));
}).catch(() => {});
function withLeague(path) {
  if (!LEAGUE || !/^\/api\//.test(path) || /[?&]league=/.test(path)) return path;
  return path + (path.includes('?') ? '&' : '?') + 'league=' + encodeURIComponent(LEAGUE);
}
// Images de tlidb citées par l'API (icônes d'objets, de compétences…) -> notre copie /tlidb/ (repli plus haut).
const tlidbDeep = (o) =>
  typeof o === 'string' ? (o.startsWith('https://cdn.tlidb.com/') ? '/tlidb/' + o.slice(22) : o)
  : Array.isArray(o) ? o.map(tlidbDeep)
  : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tlidbDeep(v)]))
  : o;
async function api(path) {
  const r = await fetch(withLeague(path));
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.status);
  return tlidbDeep(j);
}
applyI18n();

// Classes (liste tlidb) pour les builds.
let HEROES = null;
async function heroes() {
  if (!HEROES) HEROES = (await api('/heroes.json')).heroes;
  return HEROES;
}
function heroLabel(h) { return h ? `${h.hero} — ${h.trait}` : t('noClass'); }
function portrait(h, size = 28) {
  return h ? `<img class="portrait" style="width:${size}px;height:${size}px" src="${esc(h.portrait)}" alt="">` : '';
}

// ---------- Modificateurs actifs, regroupés par source (talents Netherrealm, épreuves, affixes de carte) ----------
// Chaque modificateur : { desc, perMap, share? }. Le groupe et l'icône sont devinés à partir du texte.
const MOD_ICONS = {
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  chest: '<path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 10a8 5 0 0 1 16 0M12 13v3"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  beacon: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  wave: '<path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/>',
  up: '<path d="M4 17l6-6 4 4 6-7"/><path d="M14 8h6v6"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.2 3 5.2V19h8v-3.8c1.7-1 3-2.7 3-5.2a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>',
  swords: '<path d="M4 4l9 9M20 4l-9 9M7 17l-3 3M17 17l3 3M6 14l4 4M18 14l-4 4"/>',
  dot: '<circle cx="12" cy="12" r="4"/>',
};
function modIcon(desc) {
  const d = desc.toLowerCase();
  const k = /replicat/.test(d) ? 'copy' : /chest/.test(d) ? 'chest' : /ember/.test(d) ? 'spark' : /beacon/.test(d) ? 'beacon'
    : /resonance/.test(d) ? 'wave' : /drop quantity|drop rarity|additional drop/.test(d) ? 'up' : /monster|boss/.test(d) ? 'skull' : /trial/.test(d) ? 'swords' : 'dot';
  return `<svg viewBox="0 0 24 24">${MOD_ICONS[k]}</svg>`;
}
function modGroup(desc) { return /netherrealm/i.test(desc) ? 'nether' : /trial/i.test(desc) ? 'trial' : 'map'; }
function modGroupsHtml(mods, empty) {
  if (!mods.length) return `<p class="muted">${esc(empty)}</p>`;
  const max = Math.max(1e-9, ...mods.map((m) => m.perMap || 0));
  const groups = { nether: [], trial: [], map: [] };
  for (const m of mods) groups[modGroup(m.desc)].push(m);
  const title = { nether: 'mgNether', trial: 'mgTrial', map: 'mgMap' };
  return `<div class="mgroups">${Object.entries(groups).filter(([, l]) => l.length).map(([g, l]) => `
    <div class="mgroup mg-${g}">
      <div class="mg-head"><span class="mg-ico">${modIcon(g === 'nether' ? 'ember' : g === 'trial' ? 'trial' : 'drop quantity')}</span>${esc(t(title[g]))}<span class="muted">${esc(l.length === 1 ? t('mgNode1') : t('mgNodes', { n: l.length }))}</span></div>
      <div class="mg-nodes">${l.map((m) => `<div class="mg-node"><span class="mg-ico">${modIcon(m.desc)}</span><div>
        <p>${esc(m.desc)}</p><div class="mg-bar"><i style="width:${Math.max(4, Math.round(((m.perMap || 0) / max) * 100))}%"></i></div>
        <span class="muted">${esc(t('mgPerMap', { n: nf1.format(m.perMap || 0) }))}${m.share != null ? ' · ' + esc(t('mgShare', { p: Math.round(m.share * 100) + ' %' })) : ''}</span></div></div>`).join('')}</div>
    </div>`).join('')}</div>`;
}

// ---------- Void Chart : l'arbre de talents Netherrealm, avec les nœuds utilisés allumés ----------
// Arbre (positions, liens, icônes) : tlidb.com, via scripts/voidchart.js. Les modificateurs lus dans le log
// sont reliés aux nœuds par leur texte ; « 5× par carte » allume les 5 nœuds de cet effet les plus proches du départ.
let VC = null;
const vcNorm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
// Texte sans les nombres (« … 2% chance … » et « … 10% chance … » ont le même gabarit) et 1re valeur.
const vcTpl = (s) => String(s || '').toLowerCase().replace(/\d+(\.\d+)?/g, '#').replace(/[^a-z#]+/g, '');
const vcNum = (s) => { const m = /(\d+(?:\.\d+)?)/.exec(String(s || '')); return m ? +m[1] : null; };
function voidChartBlock(mods, picked) {
  const list = (mods || []).filter((m) => m && m.desc).map((m) => ({ desc: m.desc, perMap: m.perMap || 0, share: m.share }));
  // Arbre coché par le joueur dans l'app : affiché tel quel, sans rien deviner.
  if (picked && typeof picked === 'object' && Object.keys(picked).length) return `<div class="vc" data-vc="${esc(JSON.stringify(list))}" data-picked="${esc(JSON.stringify(picked))}"></div>`;
  return list.length ? `<div class="vc" data-vc="${esc(JSON.stringify(list))}"></div>` : '';
}
async function hydrateVoidCharts(root) {
  const boxes = [...(root || document).querySelectorAll('.vc[data-vc]:not([data-done])')];
  if (!boxes.length) return;
  if (!VC) {
    try { VC = await fetch('/voidchart.json').then((r) => r.json()); } catch { return; }
    // Distance au nœud de départ (le plus gros nœud) pour chaque constellation.
    for (const c of VC.constellations) {
      const adj = new Map(c.nodes.map((n) => [n.id, []]));
      for (const [a, b] of c.links) { if (adj.has(a) && adj.has(b)) { adj.get(a).push(b); adj.get(b).push(a); } }
      const start = c.nodes.find((n) => /initial node/i.test(n.name)) || c.nodes.reduce((a, n) => (n.r > a.r ? n : a), c.nodes[0]);
      const dist = new Map([[start.id, 0]]);
      const q = [start.id];
      while (q.length) { const id = q.shift(); for (const nb of adj.get(id)) if (!dist.has(nb)) { dist.set(nb, dist.get(id) + 1); q.push(nb); } }
      c.dist = dist; c.adj = adj; c.start = start.id; c.byId = new Map(c.nodes.map((n) => [n.id, n]));
    }
  }
  for (const box of boxes) {
    box.dataset.done = '1';
    let mods = [];
    try { mods = JSON.parse(box.dataset.vc); } catch { continue; }
    // Nœuds pris, par constellation. Comme dans le jeu, un nœud n'est accessible que relié au départ :
    // on prend chaque talent lu dans le log au plus près de ce qui est déjà pris, et on allume aussi les
    // nœuds de passage (valeur 'path'), que le log ne montre pas toujours.
    const lit = new Map(); // constellation -> Map(nodeId -> mod | 'path')
    const jobs = [];
    // Le jeu additionne les nœuds identiques : « Embers … 10% » = cinq nœuds « Embers … 2% ». On compare donc
    // le texte sans les nombres, et la valeur du log (× nombre d'apparitions par carte) donne combien de nœuds
    // prendre, en déduisant la valeur de chaque nœud pris (un nœud à 8 % compte pour quatre à 2 %).
    for (const m of mods) {
      const key = vcTpl(m.desc), exact = vcNorm(m.desc), want = vcNum(m.desc), times = Math.max(1, Math.round(m.perMap || 1));
      // Sans nombre identique, seulement pour les effets propres au Void Chart (pas les affixes de compas ou de carte).
      // 1er passage : texte identique, dans toutes les constellations ; 2e passage seulement sinon : même texte, autres nombres.
      const anyExact = VC.constellations.some((c) => c.nodes.some((n) => n.effects.some((x) => vcNorm(x) === exact)));
      const loose = !anyExact && /netherrealm|trial|malice/i.test(m.desc);
      for (const c of VC.constellations) {
        const vals = new Map();
        for (const n of c.nodes) {
          const e = n.effects.find((x) => vcNorm(x) === exact) || (loose ? n.effects.find((x) => vcTpl(x) === key) : null);
          if (!e) continue;
          const v = vcNum(e);
          if (want != null && v != null && v > want + 1e-9) continue; // un nœud plus fort que le total ne peut pas en faire partie
          vals.set(n.id, v);
        }
        if (!vals.size) continue;
        const target = want != null ? want * times : times; // sans nombre : un nœud par apparition
        jobs.push({ c, m, cands: new Set(vals.keys()), vals, target, numeric: want != null });
        break;
      }
    }
    let picked = null;
    try { picked = box.dataset.picked ? JSON.parse(box.dataset.picked) : null; } catch { picked = null; }
    if (picked) {
      // Le texte de chaque nœud coché retrouve la fréquence lue dans le log, quand elle existe.
      const byText = new Map(mods.map((m) => [vcNorm(m.desc), m]));
      for (const c of VC.constellations) {
        const ids = picked[c.slug];
        if (!Array.isArray(ids) || !ids.length) continue;
        const taken = new Map([[c.start, 'path']]);
        for (const id of ids) { const n = c.byId.get(+id); if (!n) continue; const m = n.effects.map((e) => byText.get(vcNorm(e))).find(Boolean);
          taken.set(n.id, m || { desc: n.effects.join(' '), perMap: null }); }
        lit.set(c, taken);
      }
      jobs.length = 0;
      box.dataset.exact = '1';
    }
    jobs.sort((a, b) => a.cands.size - b.cands.size); // les talents les moins ambigus d'abord
    for (const { c, m, cands, vals, target, numeric } of jobs) {
      if (!lit.has(c)) lit.set(c, new Map([[c.start, 'path']]));
      const taken = lit.get(c);
      let left = target;
      for (let guard = 0; left > 1e-6 && guard < 60; guard++) {
        // Recherche en largeur depuis tout ce qui est pris : le candidat libre le plus proche, et le chemin pour l'atteindre.
        const prev = new Map([...taken.keys()].map((id) => [id, null]));
        const q = [...taken.keys()];
        let found = null;
        while (q.length && !found) {
          const id = q.shift();
          for (const nb of c.adj.get(id) || []) {
            if (prev.has(nb)) continue;
            prev.set(nb, id); q.push(nb);
            if (cands.has(nb)) { found = nb; break; }
          }
        }
        if (!found) break;
        taken.set(found, m);
        cands.delete(found);
        left -= numeric ? (vals.get(found) || left) : 1;
        for (let id = prev.get(found); id != null && !taken.has(id); id = prev.get(id)) taken.set(id, 'path');
      }
    }
    for (const [c, taken] of [...lit]) if (![...taken.values()].some((v) => v !== 'path')) lit.delete(c);
    if (!lit.size) { box.remove(); continue; }
    const order = [...lit.entries()].sort((a, b) => b[1].size - a[1].size);
    const count = (on) => on.size - 1; // sans le nœud de départ
    const draw = (c) => {
      const on = lit.get(c);
      const xs = c.nodes.map((n) => n.x), ys = c.nodes.map((n) => n.y), pad = 80;
      const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
      const lines = c.links.map(([a, b]) => { const A = c.byId.get(a), B = c.byId.get(b); if (!A || !B) return ''; const hot = on.has(a) && on.has(b);
        return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="${hot ? 'vc-hot' : ''}"/>`; }).join('');
      const nodes = c.nodes.map((n) => { const v = on.get(n.id); const m = v && v !== 'path' ? v : null; const path = v === 'path';
        const tip = [n.name, ...n.effects].concat(path ? [t('vcPath')] : []).concat(m && m.perMap != null ? [t('mgPerMap', { n: nf1.format(m.perMap || 0) }) + (m.share != null ? ' · ' + t('mgShare', { p: Math.round(m.share * 100) + ' %' }) : '')] : []).join('\n');
        // Les icônes de talents de tlidb ne sont plus servies : on dessine des ronds (taille = type de nœud).
        const big = n.r >= 45, mid = n.r >= 38;
        return `<g class="vc-n${m ? ' on' : path ? ' path' : ''}${big ? ' big' : mid ? ' mid' : ''}"><title>${esc(tip)}</title>${m ? `<circle class="vc-glow" cx="${n.x}" cy="${n.y}" r="${n.r + 14}"/>` : ''}<circle class="vc-dot" cx="${n.x}" cy="${n.y}" r="${Math.max(16, n.r * 0.7)}"/></g>`; }).join('');
      return `<svg class="vc-svg" viewBox="${vb.join(' ')}"><g class="vc-links">${lines}</g>${nodes}</svg>`;
    };
    box.innerHTML = `<div class="vc-head"><h4>${esc(t('vcTitle'))}</h4>${box.dataset.exact ? `<span class="tag">${esc(t('vcExact'))}</span>` : ''}<div class="vc-tabs">${order.map(([c, on], i) => `<button class="vc-tab${i ? '' : ' on'}" data-i="${i}">${esc(c.name)} <b>${count(on)}</b></button>`).join('')}</div></div>
      <div class="vc-view">${draw(order[0][0])}</div><p class="muted small">${esc(t(box.dataset.exact ? 'vcHelpExact' : 'vcHelp'))}</p>`;
    box.querySelectorAll('.vc-tab').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      box.querySelectorAll('.vc-tab').forEach((x) => x.classList.toggle('on', x === b));
      box.querySelector('.vc-view').innerHTML = draw(order[+b.dataset.i][0]);
    }));
  }
}

// Pactes de loot (Stratégies, page d'une route) : vignette avec icône, cadre à la couleur de la rareté, badge
// de niveau et, si donnée, la part des routes qui l'utilisent. Icônes et raretés chargées une fois.
let PACT_META = null;
function pactMeta() {
  return (PACT_META ||= Promise.all([
    api('/extra_icons.json').then((j) => j.icons || j).catch(() => ({})),
    api('/api/pacts/usage').then((u) => Object.fromEntries((u.drop || []).map((d) => [d.name, d.rarity]))).catch(() => ({})),
  ]).then(([icons, rarity]) => ({ icons, rarity })));
}
function pactTile(meta, p, share) {
  const m = meta || { icons: {}, rarity: {} };
  const img = m.icons[p.name] ? m.icons[p.name].replace(/^https:\/\/tlicompanion\.com/, '') : null;
  const rar = String(m.rarity[p.name] || '').toLowerCase();
  const lv = p.level ? t('lpLevel', { n: p.level }) : '';
  const tip = [p.name, lv, share != null ? `${Math.round(share * 100)} %` : ''].filter(Boolean).join(' · ');
  return `<span class="lp-tile ${esc(rar)}" title="${esc(tip)}" data-pact="${esc(p.name)}" data-level="${p.level || ''}">
    <span class="lp-ic">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="lp-ph">${esc(p.name.slice(0, 1))}</span>`}${p.level ? `<b class="lp-lv">${p.level}</b>` : ''}</span>
    <span class="lp-tx"><span class="lp-nm">${esc(p.name)}</span>${share != null
      ? `<span class="lp-sub">${Math.round(share * 100)} %</span><span class="lp-bar"><i style="width:${Math.round(Math.min(1, share) * 100)}%"></i></span>`
      : lv ? `<span class="lp-sub">${esc(lv)}</span>` : ''}</span></span>`;
}

// Étiquettes d'une route : « Trop court » (moins de 10 cartes ou 30 min) et « Chanceux » (un gros drop, objet à
// 100 FE ou plus l'unité, fait au moins la moitié du profit). Mêmes règles que le serveur (server.js, MIN_RUNS / MIN_MS / LUCKY_SHARE).
const ROUTE_MIN_RUNS = 10, ROUTE_MIN_MS = 30 * 60000;
function routeFlags(runs, realMs, profit, loot) {
  const short = !(runs >= ROUTE_MIN_RUNS && realMs >= ROUTE_MIN_MS);
  let lucky = null;
  if (profit > 0) for (const i of loot || []) {
    const v = i.value || (i.qty || 0) * (i.unit || 0);
    if ((i.unit || 0) >= 100 && v >= 0.5 * profit && (!lucky || v > lucky.value)) lucky = { name: i.name, value: v, share: v / profit };
  }
  return { short, lucky };
}
function routeBadges(short, lucky, withText = false) {
  const out = [];
  const luckTip = lucky ? t('tagLuckyTip', { item: lucky.name || '?', pct: `${Math.round(lucky.share * 100)} %` }) : '';
  if (lucky) out.push(`<span class="rt-flag lucky" title="${esc(luckTip)}">🍀 ${esc(t('tagLucky'))}</span>`);
  if (short) out.push(`<span class="rt-flag short" title="${esc(t('tagShortTip'))}">⏱ ${esc(t('tagShort'))}</span>`);
  if (!out.length) return '';
  const text = withText ? [lucky ? luckTip : '', short ? t('tagShortTip') : ''].filter(Boolean).map((x) => `<div>${esc(x)}</div>`).join('') : '';
  return `<span class="rt-flags">${out.join('')}</span>${text ? `<div class="rt-why muted small">${text}</div>` : ''}`;
}

// Badges de fin de saison (top 3 de chaque ligue terminée, voir server/league.js) : « 🏆 SS14 #1 ».
const AWARD_TIP = {
  en: 'Top {rank} of the {league} league (FE/h without big drops): a proven farmer',
  fr: 'Top {rank} de la ligue {league} (FE/h sans les gros drops) : un farmeur qui a fait ses preuves',
  ru: 'Топ-{rank} лиги {league} (FE/h без крупного дропа): проверенный фармер',
  zh: '{league} 联赛第 {rank} 名（不含大额掉落的 FE/h）：公认的刷图高手',
};
function awardBadges(awards) {
  return (awards || []).map((a) => `<span class="aw-badge aw-r${a.rank}" title="${esc((AWARD_TIP[LANG] || AWARD_TIP.en).replace('{rank}', a.rank).replace('{league}', a.name))}">🏆 SS${a.season}${a.hc ? ' HC' : ''} #${a.rank}</span>`).join('');
}

// Top 3 en direct de la saison (badge 🥇🥈🥉 sur les pseudos des autres pages) : { userId -> rank }, chargé une fois.
let liveTopP = null;
function liveTop() {
  return (liveTopP ??= api('/api/league/live').then((d) => ({ ...d, byUser: Object.fromEntries((d.top || []).map((x) => [x.userId, x.rank])) })).catch(() => ({ byUser: {} })));
}
const LIVE_TIP = {
  en: 'Currently #{rank} in the {league} league (live ranking, FE/h without big drops)',
  fr: 'Actuellement n°{rank} de la ligue {league} (classement en direct, FE/h sans les gros drops)',
  ru: 'Сейчас №{rank} в лиге {league} (рейтинг в реальном времени, FE/h без крупного дропа)',
  zh: '目前在 {league} 联赛排名第 {rank}（实时排名，不含大额掉落的 FE/h）',
};
function liveBadge(live, userId) {
  const rank = live && live.byUser && live.byUser[userId];
  if (!rank) return '';
  return `<a class="aw-badge aw-live aw-r${rank}" href="/league" title="${esc((LIVE_TIP[LANG] || LIVE_TIP.en).replace('{rank}', rank).replace('{league}', live.name || ''))}">${['🥇', '🥈', '🥉'][rank - 1]} #${rank}</a>`;
}
