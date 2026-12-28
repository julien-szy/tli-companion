const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, dialog, screen, shell, safeStorage } = require('electron');
// Protocole interne pour les icônes intégrées à l'app (une adresse https ne peut pas être redirigée vers un fichier local).
require('electron').protocol.registerSchemesAsPrivileged([{ scheme: 'tliicon', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const fs = require('fs');
const path = require('path');
const { LogParser } = require('./parser');
const { Tracker, zoneLabel, shortName, modeOf, isHardcoreSeason, TARTARUS_ENTRY, TARTARUS_MAX, STAR_MAX } = require('./tracker');
const SandTimer = require('./sandtimer');
const SandOcrCore = require('./sandocr-core');
const Hud = require('./hud');
const { StatsBook } = require('./stats');
const { ItemDb, PriceBook } = require('./prices');
const { LogWatcher, findLogPath, findGameDir, expectedLogDir, resolveGameDir } = require('./logwatcher');
const { CharCapture, readBackups } = require('./charcapture');
const { JsonStore } = require('./store');
const { buildReport, setReportPrice, setReportCopyPrice, reportCopies, addReportLoot, removeReportLoot, editReportLoot, sharedView, publicView } = require('./report');
const { CommunityClient } = require('./community');
const Leagues = require('./leagues');
const { BuildStore, cleanBuild, publicBuild, advise } = require('./builds');
const OpenBuild = require('./openbuild');
const Meta = require('./meta');
const { buildAdvisorContext } = require('./advisor');
const AI = require('./ai');
const { autoUpdater } = require('electron-updater');
// Fonctions en travaux, masquées dans la version publiée (« Bientôt disponible »).
// accounts : comptes Google, votes et commentaires (bêta) ; TLI_ACCOUNTS=0 les cache.
const FEATURES = { builds: false, advisor: false, accounts: process.env.TLI_ACCOUNTS !== '0' };
const I18N = require('./i18n');

// TLI_USERDATA : dossier de données séparé (tests à côté de l'app installée).
// Sinon le dossier reste %APPDATA%\tli-profit-tracker quel que soit le nom affiché de l'app,
// pour garder les réglages, prix et sessions des versions précédentes.
app.setPath('userData', process.env.TLI_USERDATA || path.join(app.getPath('appData'), 'tli-profit-tracker'));
const userDir = app.getPath('userData');
const SETTINGS_FILE = path.join(userDir, 'settings.json');
const HISTORY_FILE = path.join(userDir, 'history.json');
const SESSIONS_DIR = path.join(userDir, 'sessions');
// Session de farm en cours, sauvegardée régulièrement pour survivre à un redémarrage (mise à jour, plantage).
const LIVE_FILE = path.join(userDir, 'live-session.json');
const LIVE_MAX_AGE = 12 * 3600000;
const HEROES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'heroes.json'), 'utf8')).heroes;
const FE_ID = 100300;
// Noms des arbres de talents, talents principaux, pactes et traits (ids du jeu), avec leurs icônes.
// Pactspirits de loot (Increases Drop Quantity), choisis par le joueur quand il partage une route.
const LOOT_PACTS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'loot_pacts.json'), 'utf8')).pacts; } catch { return []; } })();
const LOOT_PACT_NAMES = new Set(LOOT_PACTS.map((p) => p.name));
// Jusqu'à 3 pactes de loot, chacun avec son niveau (1 à 6) si le joueur l'a indiqué.
function cleanLootPacts(v) {
  const seen = new Set();
  return (Array.isArray(v) ? v : []).filter((p) => p && LOOT_PACT_NAMES.has(p.name) && !seen.has(p.name) && seen.add(p.name)).slice(0, 3)
    .map((p) => ({ name: p.name, level: Number.isInteger(p.level) && p.level >= 1 && p.level <= 6 ? p.level : null }));
}
const GAME_NAMES = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'game_names.json'), 'utf8')); } catch { return {}; } })();
const EXTRA_ICONS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'extra_icons.json'), 'utf8')).icons; } catch { return {}; } })();
function gameNamed(cat, id) {
  const name = (GAME_NAMES[cat] || {})[id];
  return { id, name: name || null, img: name ? EXTRA_ICONS[name] || null : null };
}

const DEFAULTS = {
  logPath: null,
  gameDir: null, // dossier du jeu choisi à la main (le log est cherché dedans à chaque lancement)
  lang: 'en',            // langue de l'interface : 'en' (défaut), 'fr', 'ru' ou 'zh'
  theme: 'registre',     // thème de la fenêtre principale : 'registre' (défaut depuis 2.5.0), 'graphite', 'atelier', 'reliquaire', 'dark' (classique) ou 'light'
  font: { text: '', title: '' }, // polices choisies par le joueur ('' = celles du thème) : app, widget et page OBS
  mode: 'farm',          // 'farm' = loot en carte - coût des cartes ; 'all' = tout ce qui entre/sort du sac
  timeMode: 'real',      // 'real' = temps réel de session ; 'map' = temps passé en carte
  shortcuts: Object.fromEntries(I18N.SC_KEYS.map((k) => [k, I18N.scDefault(k)])), // raccourcis globaux (modifiables)
  countModeTime: true,   // temps des modes à part (Tartarus, Vorax, Arcana, Aeterna…) compté dans le temps du FE/h
  hubPatterns: ['/XZ_'], // chemins de map considérés comme repaire / ville
  popup: { enabled: false, x: null, y: null, size: 1, color: '#ffd447', glow: 1, rainbow: true, hold: 5, fly: true }, // hold : secondes d'affichage ; fly : les gains volent jusqu'au total // taille (0.3 à 2 = 14 à 92 px), couleur, halo (0 à 1), arc-en-ciel au-dessus de 100 FE // popup des gains « +X FE » (fenêtre transparente, clics traversants)
  hud: { panes: {} }, // HUD modulable : blocs du widget détachés dans leur propre fenêtre ({ detached, x, y, w, h } par bloc)
  overlay: { x: null, y: null, collapsed: false, opacity: 0.92, scale: 1, solid: false, locked: false, dropsSort: 'recent', ultra: false, ultraLines: ['rec', 'map', 'ph', 'sess'], unitPrice: false, noFlash: false, compact: false, rateUnit: 'hour', bgOpacity: 1, skin: 'atelier', outline: false, hc: false },
  server: { url: 'https://tlicompanion.com', token: null, userId: null, name: null },
  activeBuild: null,     // id du build suivi par le conseiller d'achat
  shareMeta: true,       // partage auto du Hero Ranking consulté (pseudos sauf profils masqués)
  stockAlerts: true,     // alerte (avec son) quand il reste 10, 5 puis 1 balise / compas / sonde
  alertAt: { tartarusReady: 36, tartarusFull: 48, starFull: 80, stock: 10 }, // seuils d'alerte réglables (défauts : valeurs du jeu)
  tartarusAlerts: true,  // alerte (avec son) quand le compteur Tartarus atteint 36 (entrée possible) puis 48 (plein)
  // Son de chaque alerte : « builtin » (son intégré : bips pour le stock, sons créés pour Tartarus) ou « file:<chemin> » (fichier du joueur).
  starAlerts: true, // alerte quand les Star Shards d'une région arrivent à 80, et rappel si on lance une carte déjà à 80
  gliderAlerts: true, // Sandlord : alerte quand les gliders reviennent d'un raid
  sandlordTimer: SandTimer.DEFAULTS, // minuteur Sandlord du widget : durée réglée, démarrage auto en quittant le Sandlord
  sandOcr: SandOcrCore.DEFAULTS, // lecture de la commande Sandlord à l'écran (désactivée par défaut), zones en proportions
  idleAlert: false, idleAlertSec: 60, // alerte d'inactivité : rien dans le log du jeu depuis X s pendant une session de farm (désactivée par défaut)
  farmDepth: '8-1', // conseiller de farm : profondeur la plus haute que le joueur fait (choisie dans l'onglet Pour moi)
  goals: [], // objectifs de FE : [{ id, title, target, itemId, createdAt }]
  priceAlerts: [], // alertes de prix : [{ id, below, above, firedAt }]
  dealAlerts: true, // bonne affaire repérée pendant une vérification de prix à l'hôtel des ventes
  mapSummary: true, // résumé de chaque carte terminée dans le widget (profit, rang du jour)
  smartAlerts: true, // alertes intelligentes : FE/h sous ta moyenne, objet du sac qui flambe
  livePage: { enabled: false, lan: false, token: null }, // page live (téléphone, OBS), désactivée par défaut
  hcAlerts: true, // Hardcore : alerte en entrant dans une carte où ce perso est déjà mort
  league: '',     // ligue des données communautaires affichées ('' = automatique : celle du perso joué)
  leagueInfo: null, // dernière liste des ligues reçue du serveur (hors ligne : celle de src/leagues.js)
  sounds: { tartarusReady: 'builtin', tartarusFull: 'builtin', stock: 'builtin', beacon: 'builtin', beaconEmpty: 'builtin', starFull: 'builtin', gliders: 'builtin', idle: 'builtin', sandlord: 'builtin' },
  volumes: { tartarusReady: 100, tartarusFull: 100, stock: 100, beacon: 100, beaconEmpty: 100, starFull: 100, gliders: 50, idle: 70, sandlord: 70 }, // volume de chaque son d'alerte, en %
  minLootValue: 0,       // loot qui vaut moins de X FE pièce : ignoré dans le profit (0 = tout compter)
  maxLootValue: 0,       // loot qui vaut X FE pièce ou plus (gros drop rare) : ignoré dans le profit (0 = tout compter)
  afterTax: true,        // valeurs de vente après la taxe de l'hôtel des ventes (1 FE sur 8 en jeu), décochable
  taxRate: 12.5,         // taxe en % (les 200 premiers FE de la saison, sans taxe, ne sont pas comptés)
  shareFarmStats: true,  // stats de farm ANONYMES envoyées à chaque session (désactivable)
  farmStatsNotice: false,
  keepItems: [],         // objets du sac marqués « à garder » : jamais suggérés à la vente
  shareChars: true, // personnages du jeu envoyés au compte (privé) : « Importer depuis l'app » dans le TOB et les guides
  beta: { updates: false }, // programme bêta : versions bêta (l'envoi des mesures, lui, est la condition de la bêta : accord sur le compte)
  autoPause: true, // pause automatique de la session de farm après 3 min sans activité au repaire // information « stats anonymes » déjà montrée
  onboarded: false,      // guide du premier lancement terminé
  tipsSeen: 0,           // version du tutoriel « astuces » déjà vue (montré une fois à tout le monde)
};
const COLLAPSED = { w: 420, h: 48 };
const ULTRA = { w: 210, h: 96 }; // mode ultra minimal : quelques chiffres, sans fond
const ULTRA_LINES = ['rec', 'map', 'ph', 'sess']; // enregistrement, carte, FE/h, session : chaque ligne s'affiche ou non
const EXPANDED = { w: 340, h: 520 };
// Taille du widget choisie en tirant son coin (avant le zoom de « Taille du widget ») :
// largeur et hauteur libres, le contenu ne change pas d'échelle, on voit juste plus ou moins de choses.
const WIDGET_MIN = { w: 260, h: 110 }, WIDGET_MAX = { w: 900, h: 1400 }, COLLAPSED_MIN_W = 300;
// Bloc « Oasis stock » montré en mode réduit ou ultra : hauteur en plus (envoyée par le widget, 0 sinon).
let sandSpace = 0;
const SAND_ULTRA_W = 300; // ultra : assez large pour les 4 colonnes du bloc
function widgetSize() {
  const o = settings.overlay;
  // Mode ultra : hauteur selon le nombre de lignes choisies (24 px par ligne + marges).
  if (o.ultra) {
    const n = ULTRA_LINES.filter((k) => (o.ultraLines || ULTRA_LINES).includes(k)).length || 1;
    return sandSpace ? { w: Math.max(ULTRA.w, SAND_ULTRA_W), h: 12 + n * 24 + sandSpace } : { w: ULTRA.w, h: 12 + n * 24 };
  }
  return o.collapsed ? { w: o.cw || COLLAPSED.w, h: COLLAPSED.h + sandSpace } : { w: o.w || EXPANDED.w, h: o.h || EXPANDED.h };
}

let settings = loadJson(SETTINGS_FILE, {});
settings = {
  ...DEFAULTS, ...settings,
  overlay: { ...DEFAULTS.overlay, ...(settings.overlay || {}) },
  hud: Hud.normalize(settings.hud, settings.sandWin), // sandWin : bloc « Oasis stock » détaché (2.4.5), repris
  popup: { ...DEFAULTS.popup, ...(settings.popup || {}) },
  server: { ...DEFAULTS.server, ...(settings.server || {}) },
  volumes: { ...DEFAULTS.volumes, ...(settings.volumes || {}) },
  shortcuts: { ...DEFAULTS.shortcuts, ...(settings.shortcuts || {}) },
  sandlordTimer: SandTimer.normalize(settings.sandlordTimer),
  sandOcr: SandOcrCore.normalize(settings.sandOcr),
  sounds: Object.fromEntries(Object.entries({ ...DEFAULTS.sounds, ...(settings.sounds || {}) }).map(([k, v]) => [k, String(v).startsWith('file:') ? v : 'builtin'])),
};
delete settings.overlay.clickThrough; // option retirée (0.3.0)
delete settings.sandWin; // remplacé par settings.hud (2.4.6)
const tr = () => I18N.make(settings.lang, settings.shortcuts);

const items = new ItemDb(path.join(__dirname, '..', 'data', 'items_seed_en.json'));
const prices = new PriceBook(path.join(userDir, 'prices.json'));
prices.isKnown = (id) => items.known(id);
const meta = new JsonStore(path.join(userDir, 'meta.json'), { affixDesc: {}, heroNames: {} });
items.custom = meta.data.itemNames || {};
const tracker = new Tracker({ prices, items, settings, meta });
// Nom de classe automatique quand le numéro de héros est connu.
tracker.heroLookup = (id) => { const h = HEROES.find((x) => x.gameId === +id); return h ? { key: h.key, name: `${h.hero} — ${h.trait}` } : null; };
// Onglet Stats : morts, XP gagnée, DPS / défense (lit les mêmes événements que le suivi du farm).
const stats = new StatsBook(userDir, tracker);
stats.prune();
const parser = new LogParser((ev) => { tracker.handle(ev); stats.handle(ev); });
const community = new CommunityClient(settings, () => saveSettings());
const builds = new BuildStore(path.join(userDir, 'builds'));
// ---------------- Ligues (saison + mode) ----------------
// Données communautaires séparées par ligue (SS14 Tartarus, SS14 Tartarus HC…). Ce qu'on envoie (sessions, prix)
// part avec la saison du perso qui l'a joué ; le serveur le range dans sa ligue. Ce qu'on affiche (stratégies,
// conseiller, marché) vient de la ligue choisie dans les réglages, par défaut celle du perso joué.
let leagueInfo = Leagues.cleanInfo(settings.leagueInfo) || Leagues.FALLBACK;
let leaguesFromServer = false; // le serveur connaît les ligues (sinon : pas de stats Hardcore, il les mélangerait)
const playLeague = () => Leagues.leagueOfSeason(tracker.seasonId, leagueInfo);
const viewLeague = () => Leagues.viewLeague(settings.league, playLeague(), leagueInfo);
const reportLeague = (r) => Leagues.leagueOfSeason(r && r.seasonId, leagueInfo, r ? r.hardcore === true : null);
const withLeague = (p, lg = viewLeague()) => (/[?&]league=/.test(p) ? p : p + (p.includes('?') ? '&' : '?') + 'league=' + encodeURIComponent(lg));
function leaguesView() {
  return { list: leagueInfo.leagues, auto: Leagues.viewLeague('', playLeague(), leagueInfo), current: viewLeague(), playing: playLeague(), setting: settings.league || '' };
}
async function syncLeagues() {
  try {
    const info = Leagues.cleanInfo(await community.leagues());
    if (!info) return;
    leagueInfo = info; leaguesFromServer = true;
    if (JSON.stringify(settings.leagueInfo) !== JSON.stringify(info)) { settings.leagueInfo = info; saveSettings(); }
    applyPlayLeague();
  } catch { /* hors ligne : dernière liste connue */ }
}
// Prix : économie de la ligue affichée (Réglages › Général › Ligue ; automatique = celle du perso connecté).
// Les prix vus à l'HdV vont toujours dans la ligue du perso réellement joué (prices.setPlayLeague).
const leagueIsHc = (id) => !!([...(leagueInfo.leagues || []), ...(leagueInfo.known || [])].find((l) => l.id === id) || {}).hc;
function applyPlayLeague() {
  prices.setPlayLeague(playLeague());
  const view = viewLeague();
  if (prices.setLeague(view, leagueIsHc(view))) syncServerPrices().then(broadcast);
}
prices.setPlayLeague(playLeague());
prices.setLeague(viewLeague(), leagueIsHc(viewLeague()));

// Chaque prix vu à l'hôtel des ventes est partagé (anonymement) avec le serveur, avec la saison du perso.
tracker.on('price', (id) => { const e = prices.playBook.exchange[id]; if (e) community.queuePrice(id, e.price, e.ts, isHardcoreSeason(tracker.seasonId), tracker.seasonId); });
// Changement de perso (autre saison ou Hardcore) : on bascule sur les prix de sa ligue et on recharge ceux du serveur.
tracker.on('season', () => applyPlayLeague());

async function syncServerPrices() {
  try { await community.flushPrices(); } catch { /* serveur injoignable : on réessaiera */ }
  try { prices.setServerPrices(await community.fetchPrices(prices.league, prices.hardcore)); } catch { /* idem */ }
}
let watcher = null;
// Santé du log lu (pour expliquer un « sac inconnu ») : lignes lues, lignes du jeu, lignes du sac.
let logHealth = { lines: 0, game: 0, bag: 0, lua: 0, minimal: 0 };
// Logs détaillés du jeu (« Enable Log ») : le jeu les coupe à chaque lancement (« Log@ LogState Off » dès le démarrage),
// le joueur doit les réactiver dans les réglages (« Log Enabled »). Sans eux, le jeu n'écrit qu'un log minimal (TLShipping : « LevelMgr@ EnterLevel »,
// « Page@ OpenView … ») et rien de ce que l'app lit (sac, personnage, prix). On retient la dernière ligne de chaque sorte :
// un log minimal plus récent que la dernière ligne détaillée = les logs ont été coupés dans le jeu.
const MINIMAL_LOG = /TLShipping: Display: \[Game\] (Log@ LogState Off|LevelMgr@ EnterLevel|Page@ OpenView|DropMgr@ push drops)/;
// Ce que l'app voit du jeu, pour la liste « tout est visible ? » de l'accueil.
function logView() {
  const live = status.state === 'live';
  const logsOn = !live ? null : logHealth.minimal > logHealth.lua ? false : logHealth.lua > 0 ? true : null;
  const cur = charCap.current && charCap.chars.get(charCap.current);
  // gaps : objets portés sans détail et talents absents (le jeu coupe parfois le bloc de connexion, voir charcapture.js).
  return { logsOn, bag: !!tracker.snapshotReady, character: cur ? { name: cur.name.replace(/#\d+$/, ''), at: cur.at, gaps: charCap.gaps(cur.name) } : null };
}
let status = { logPath: null, state: 'init', progress: 0, error: '', msgKey: null, msgVars: null };

let overlay = null;
let dashboard = null;
let lastFocusSync = 0;
let tray = null;

function loadJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
// Réglages envoyés aux fenêtres : sans le jeton secret du serveur.
function publicSettings() {
  const { token, ...server } = settings.server;
  return { ...settings, server: { ...server, registered: !!token } };
}
function saveSettings() {
  fs.mkdirSync(userDir, { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}
// Renomme les zones déjà enregistrées (historique, sessions) avec la table data/zone_names.json.
function renameStoredZones() {
  const fix = (n) => zoneLabel(n);
  try {
    const hist = loadJson(HISTORY_FILE, null);
    if (Array.isArray(hist)) {
      let changed = false;
      for (const r of hist) {
        if (fix(r.name) !== r.name) { r.name = fix(r.name); changed = true; }
        if (Array.isArray(r.zones)) r.zones = r.zones.map((z) => { const f = fix(z); if (f !== z) changed = true; return f; });
      }
      if (changed) fs.writeFileSync(HISTORY_FILE, JSON.stringify(hist));
    }
    for (const f of fs.existsSync(SESSIONS_DIR) ? fs.readdirSync(SESSIONS_DIR) : []) {
      if (!f.endsWith('.json')) continue;
      const file = path.join(SESSIONS_DIR, f);
      const r = loadJson(file, null);
      if (!r || !r.strategy) continue;
      let changed = false;
      for (const m of [...(r.strategy.maps || []), ...(r.runs || [])]) if (fix(m.name) !== m.name) { m.name = fix(m.name); changed = true; }
      if (changed) fs.writeFileSync(file, JSON.stringify(r));
    }
  } catch (e) { console.error('Noms de zones :', e.message); }
}

function appendHistory(run) {
  const hist = loadJson(HISTORY_FILE, []);
  hist.push({ ...tracker.runSummary(run), items: tracker.runSummary(run).items.slice(0, 20) });
  if (hist.length > 5000) hist.splice(0, hist.length - 5000);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(hist));
}

// ---------------- Sessions de farm ----------------

function saveReport(report) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
  fs.writeFileSync(path.join(SESSIONS_DIR, `${report.id}.json`), JSON.stringify(report));
}
// Catégorie de chaque objet (braises, compas, souvenirs…) : loot par catégorie dans l'onglet Sessions de farm.
const ITEM_CATS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'item_cats.json'), 'utf8')); } catch { return {}; } })();
function lootByCat(loot) {
  const out = {};
  for (const i of loot || []) {
    if (!(i.qty > 0) || !(i.value > 0)) continue;
    const c = ITEM_CATS[i.id] || 'other';
    const o = (out[c] = out[c] || { value: 0, items: {} });
    o.value += i.value;
    o.items[i.name] = (o.items[i.name] || 0) + i.value;
  }
  return out;
}
function listReports() {
  let files = [];
  try { files = fs.readdirSync(SESSIONS_DIR).filter((f) => f.endsWith('.json')); } catch { return []; }
  return files.map((f) => {
    const r = loadJson(path.join(SESSIONS_DIR, f), null);
    if (!r) return null;
    return {
      id: r.id, title: r.title, startedAt: r.startedAt, endedAt: r.endedAt, hero: r.hero,
      totals: r.totals, maps: r.strategy.maps.slice(0, 3).map((m) => m.name), shared: r.shared || null, strategyTag: r.strategyTag || null,
      hardcore: r.hardcore ?? null,
      league: reportLeague(r),
      cats: lootByCat(r.loot),
    };
  }).filter(Boolean).sort((a, b) => b.startedAt - a.startedAt);
}
function reportPath(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('invalid id');
  return path.join(SESSIONS_DIR, `${id}.json`);
}

function beginFarm() {
  autoStatsFlush();
  tracker.startFarm();
  saveLiveSession();
}

// Identifiant aléatoire de l'installation, seulement pour compter les joueurs distincts dans les stats anonymes
// (jamais relié au pseudo ; le serveur n'en garde qu'une empreinte).
if (!settings.anonId) { settings.anonId = require('crypto').randomUUID(); saveSettings(); }

// Stats anonymes d'une session : seulement des chiffres et des numéros d'objets, ni pseudo, ni titre, ni notes.
async function sendFarmStats(report) {
  if (!settings.shareFarmStats || !report || report.statsSent) return false;
  // Hardcore : seulement vers un serveur qui sépare les ligues (sinon ses FE/h se mêleraient aux autres).
  if (report.hardcore && !leaguesFromServer) return false;
  const t = report.totals;
  if (t.runs < 3 || t.realMs < 5 * 60000) return false;
  // Prix du marché seulement : les prix tapés par le joueur et le loot ajouté à la main restent sur son PC.
  const sv = sharedView(report);
  const body = {
    id: report.id, anonId: settings.anonId,
    heroId: report.hero ? report.hero.id : null,
    mainMap: report.strategy.maps[0] ? report.strategy.maps[0].name : null,
    strategyTag: report.strategyTag || null,
    server: report.context ? report.context.server : null, season: report.context ? report.context.season : null,
    seasonId: report.seasonId ?? null, hardcore: report.hardcore ?? null, league: reportLeague(report),
    runs: t.runs, realMs: t.realMs, mapMs: t.mapMs, afkMs: t.afkMs || 0, profit: sv.profit, perHour: sv.perHour,
    loot: sv.loot.map((i, k) => ({ id: i.id, qty: i.qty, unit: i.unit, ...(k < 40 ? { name: i.name, img: i.img } : {}) })),
    // Mécanique de farm : modificateurs de carte (talents Netherrealm, compas, sondes…) et leur fréquence par carte.
    modifiers: (report.strategy.modifiers || []).filter((m) => m.desc).slice(0, 25).map((m) => ({ id: m.id, desc: m.desc, perMap: m.perMap })),
    consumables: report.strategy.consumables.map((c) => ({ id: c.id, name: c.name, img: c.img, qty: c.qty, unit: c.unit })),
    // Zones de la carte principale : le serveur en déduit le niveau (T8-1, Profound…).
    areaIds: report.strategy.maps[0] ? report.strategy.maps[0].areaIds || {} : {},
  };
  try {
    await community.sendFarmStats(body);
    report.statsSent = true;
    saveReport(report);
    return true;
  } catch (e) { console.error('Stats anonymes :', e.message); return false; }
}
const STRATEGY_TAGS = ['mapping', 'boss', 'netherrealm', 'dream', 'vorax', 'overrealm', 'sandlord', 'clockwork', 'blacksail', 'deepspace', 'leveling', 'other'];

// Contexte de la session (sans identifiant) : région du serveur et saison en cours.
function farmContext() {
  const cs = Meta.currentServer(status.logPath);
  let season = null;
  try { season = Math.max(...Meta.listRankingFiles(status.logPath, { includeStale: true }).map((f) => Math.floor(f.season / 100))) || null; } catch { /* aucun classement */ }
  return { server: cs ? cs.server : null, season: Number.isFinite(season) ? season : null };
}

// open = false : la session est enregistrée sans ouvrir la fenêtre principale (bouton « Arrêter et relancer » du widget).
function stopFarm(title, open = true) {
  const ended = tracker.stopFarm();
  saveLiveSession();
  if (!ended.runs.length) return null;
  const report = buildReport(ended, tracker, { appVersion: app.getVersion(), title });
  report.context = farmContext();
  saveReport(report);
  sendFarmStats(report);
  refreshFarmRate();
  // La fenêtre principale demande alors : enregistrer ? publier ?
  if (open) openDashboard(`endsession:${report.id}`);
  return report.id;
}

// ---------------- Log ----------------

// Personnages du jeu -> compte TLI Companion (privé) : le TOB du site recrée le build sans choisir UE_game.log.
// Envoyé un peu après chaque connexion ou changement d'équipement / de sorts, seulement si quelque chose a changé.
let charCap = new CharCapture();
// Détail des objets vus dans une rubrique « bag », et derniers talents / tablettes / traits de chaque personnage : le
// jeu ne les écrit plus à chaque connexion (voir charcapture.js), gardés entre deux lancements de l'app.
const charItems = new JsonStore(path.join(userDir, 'char-items.json'), { items: {}, anchors: {} });
const charSent = new Map(); // nom -> rev envoyée
let charTimer = null;
function scheduleCharUpload(delay = 30000) {
  clearTimeout(charTimer);
  charTimer = setTimeout(() => { uploadChars().catch((e) => console.error('chars upload:', e.message)); }, delay);
  if (charTimer.unref) charTimer.unref();
}
// Bêta : le perso fait partie des mesures promises (« ton perso à la connexion ») ; un testeur l'envoie donc même
// s'il a décoché le partage des persos, et un contributeur anonyme l'envoie sous son identifiant anonyme.
async function uploadChars() {
  if (tracker.replay) return;
  const anon = anonOn();
  if (!anon && !(accountOn() && (settings.shareChars !== false || accountBeta()))) return;
  for (const c of charCap.list()) {
    if (charSent.get(c.name) === c.rev) continue;
    const body = { name: c.name, seasonId: c.seasonId, at: c.at, excerpt: charCap.excerpt(c.name) };
    await (anon ? community.betaAnonChar(anonId(), body) : community.putChar(body));
    charSent.set(c.name, c.rev);
    if (anon || accountBeta()) { betaStats.sent.char = (betaStats.sent.char || 0) + 1; broadcastThrottled(); }
  }
}

// ---------------- Programme bêta (server/beta.js, src/betacapture.js) ----------------
// Comptes invités seulement, et seulement si le joueur a coché « Envoyer mes données de jeu » : fiches de stats
// (onglet Attributs), séances au mannequin, protocoles de test. Jamais le log brut, jamais pendant la relecture
// du log au démarrage (rien d'avant l'accord n'est envoyé).
const { BetaCapture } = require('./betacapture');
// Bêta coupée (le TOB n'est plus sur le site) : rien n'est envoyé, canal de mise à jour public, onglet masqué.
const BETA_OFF = true;
let betaInfo = { beta: false, admin: false, consent: false, apply: null, checkedAt: 0 }; // apply : candidature 'pending' | 'accepted' | 'refused' | null
let updaterReady = false;   // autoUpdater configuré (setupUpdates)
let updateChannel = 'latest'; // canal suivi : 'latest' ou 'beta' (applyUpdateChannel)
let betaRun = null; // protocole en cours : { protocolId, runId, startedAt, startLogTs, endsAt, captures, pending, finished, settings }
const betaStats = { sent: { sheet: 0, dummy: 0, run: 0, char: 0 }, recent: [], error: '' };
if (!settings.beta || typeof settings.beta !== 'object') settings.beta = { updates: false };
// Bêta = accord d'envoi donné sur le compte (obligatoire) : testeur → l'app envoie ; sinon rien ne part.
// Sans compte, « Aider le TOB » : accord donné dans l'app, envoi sous un identifiant anonyme d'installation
// (settings.beta.anon.id : aléatoire, créé ici, jamais lié au matériel ni au nom). À la connexion, rattaché au compte.
if (BETA_OFF && settings.beta.anon) { delete settings.beta.anon; saveSettings(); }
const anonId = () => (BETA_OFF ? null : settings.beta.anon && typeof settings.beta.anon.id === 'string' ? settings.beta.anon.id : null);
const accountBeta = () => !BETA_OFF && accountOn() && betaInfo.beta && betaInfo.consent;
const anonOn = () => !accountOn() && !!anonId();
const betaOn = () => (accountBeta() || anonOn()) && !tracker.replay;
function newBetaCapture() {
  const b = new BetaCapture();
  b.charName = () => charCap.current || null;
  b.onSheet = (x) => betaSend('sheet', x.at, x.char, { values: x.values, inDummy: x.inDummy });
  b.onDummy = (x) => betaSend('dummy', x.at, x.char, x.data);
  return b;
}
let betaCap = newBetaCapture();
function betaSend(kind, at, char, data, run = betaRun && !betaRun.finished ? betaRun : null) {
  if (!betaOn()) return Promise.resolve(null);
  const body = { kind, at, char, data, protocolId: run ? run.protocolId : null, runId: run ? run.runId : null };
  const p = (accountBeta() ? community.betaCapture(body) : community.betaAnonCapture(anonId(), body))
    .then((r) => {
      if (run && r && r.id && !run.captures.includes(r.id)) run.captures.push(r.id);
      if (r && !r.duplicate) {
        betaStats.sent[kind]++;
        betaStats.recent.unshift({ id: r.id, kind, at, char });
        betaStats.recent.length = Math.min(betaStats.recent.length, 8);
      }
      betaStats.error = '';
      broadcastThrottled();
      return r;
    })
    .catch((e) => { betaStats.error = String(e.message || e).slice(0, 200); console.error('bêta :', betaStats.error); broadcastThrottled(); return null; });
  if (run) run.pending.push(p);
  return p;
}
setInterval(() => { if (!tracker.replay) betaCap.flush(); }, 5000).unref();
async function refreshBeta() {
  const was = betaInfo.beta;
  // Connecté avec un identifiant anonyme actif : ses mesures passent sur le compte (bêta-testeur, accord déjà donné).
  if (accountOn() && anonId()) {
    try { await community.betaAnonClaim(anonId()); delete settings.beta.anon; saveSettings(); } catch (e) { console.error('bêta anonyme → compte :', e.message); }
  }
  if (!accountOn()) betaInfo = { beta: false, admin: false, consent: false, apply: null, checkedAt: Date.now() };
  else {
    try { const me = await community.me(); betaInfo = BETA_OFF ? { beta: false, admin: !!me.admin, consent: false, pending: false, apply: null, checkedAt: Date.now() } : { beta: !!me.beta, admin: !!me.admin, consent: !!me.betaConsent, pending: !!me.betaPending, apply: me.betaApply || null, checkedAt: Date.now() }; } catch { /* hors ligne : on garde l'état connu */ }
  }
  if (was !== betaInfo.beta) applyUpdateChannel();
  broadcast();
}
setInterval(() => refreshBeta(), 30 * 60000).unref();
setInterval(() => { if (betaInfo.pending) refreshBeta(); }, 5 * 60000).unref(); // accord donné sur /beta
function betaView() {
  const r = betaRun;
  return {
    account: accountOn(), anon: anonOn(), anonSince: anonOn() ? settings.beta.anon.at || null : null, beta: betaInfo.beta, admin: betaInfo.admin, consent: betaInfo.consent, pending: !!betaInfo.pending, apply: betaInfo.apply, updates: settings.beta.updates === true,
    channel: updateChannel, char: charCap.current || null, inDummy: betaCap.inDummy, sent: betaStats.sent, recent: betaStats.recent, error: betaStats.error,
    needSheet: !!(betaOn() && charCap.current && !betaStats.sent.sheet),
    run: r ? { protocolId: r.protocolId, runId: r.runId, startedAt: r.startedAt, endsAt: r.endsAt, finished: r.finished, stopping: !!r.stopping, captures: r.captures.length, settings: r.settings } : null,
  };
}
// Fin d'un protocole : la fiche ouverte et le morceau de séance au mannequin partent, puis le joueur complète.
async function betaStopRun() {
  const r = betaRun;
  if (!r || r.finished || r.stopping) return;
  r.stopping = true;
  clearTimeout(r.timer);
  broadcast();
  betaCap.flush(Date.now(), true);
  if (r.startLogTs != null) betaCap.segment(r.startLogTs);
  await Promise.all(r.pending);
  r.finished = true;
  broadcast();
}
ipcMain.handle('beta', async (_e, name, arg) => {
  arg = arg && typeof arg === 'object' ? arg : {};
  if (BETA_OFF && name !== 'refresh') throw new Error('beta is closed');
  switch (name) {
    case 'refresh': await refreshBeta(); return betaView();
    // Rejoindre = accepter l'envoi des mesures (obligatoire). Aussi pour un inscrit en attente qui accepte.
    case 'join': {
      if (!accountOn()) throw new Error('sign in first');
      if (arg.consent !== true) throw new Error('consent required');
      await community.betaJoin(true);
      await refreshBeta();
      return betaView();
    }
    case 'leave': {
      await community.betaLeave();
      settings.beta = { updates: false, ...(settings.beta.anon ? { anon: settings.beta.anon } : {}) }; saveSettings();
      if (betaRun) clearTimeout(betaRun.timer);
      betaRun = null;
      await refreshBeta();
      applyUpdateChannel();
      return betaView();
    }
    // « Aider le TOB » sans compte : accord obligatoire, identifiant anonyme créé ici (aléatoire).
    case 'anonJoin': {
      if (accountOn()) throw new Error('signed in: use join');
      if (arg.consent !== true) throw new Error('consent required');
      const id = anonId() || require('crypto').randomBytes(32).toString('base64url');
      await community.betaAnonJoin(id);
      settings.beta.anon = { id, at: (settings.beta.anon && settings.beta.anon.at) || Date.now() }; saveSettings();
      charSent.clear(); scheduleCharUpload(3000); // le perso déjà vu part tout de suite
      broadcast();
      return betaView();
    }
    // « Arrêter et effacer » : tout ce qui est lié à l'identifiant anonyme est effacé sur le serveur, puis ici.
    case 'anonStop': {
      if (anonId()) await community.betaAnonDelete(anonId());
      delete settings.beta.anon; saveSettings();
      if (betaRun) clearTimeout(betaRun.timer);
      betaRun = null;
      broadcast();
      return betaView();
    }
    case 'anonState': return anonId() ? community.betaAnonState(anonId()) : { on: false };
    // Inscrit en attente qui refuse l'envoi : il perd son statut bêta (rien d'autre n'est effacé).
    case 'decline': {
      await community.betaConsent(false);
      await refreshBeta();
      applyUpdateChannel();
      return betaView();
    }
    case 'apply': shell.openExternal(community.siteUrl('/beta')); return true;
    case 'updates': settings.beta.updates = !!arg.on; saveSettings(); await applyUpdateChannel(); broadcast(); return betaView();
    case 'state': return community.betaState();
    case 'protocols': return community.betaProtocols(accountBeta() ? null : anonId());
    case 'runStart': {
      if (!betaOn()) throw new Error('beta capture is off');
      if (betaRun && !betaRun.finished) throw new Error('a test is already running');
      const timerS = Math.max(10, Math.min(600, Math.round(+arg.timerS) || 30));
      const conf = {};
      for (const [k, v] of Object.entries(arg.settings && typeof arg.settings === 'object' ? arg.settings : {}).slice(0, 20)) {
        conf[String(k).slice(0, 40)] = typeof v === 'string' ? v.slice(0, 80) : typeof v === 'number' || typeof v === 'boolean' ? v : null;
      }
      betaRun = {
        protocolId: String(arg.protocolId || '').slice(0, 40), runId: require('crypto').randomBytes(6).toString('hex'), startedAt: Date.now(),
        startLogTs: betaCap.lastTs, endsAt: Date.now() + timerS * 1000, timerS, captures: [], pending: [], finished: false, settings: conf,
      };
      betaRun.timer = setTimeout(() => betaStopRun(), timerS * 1000 + 3000); // 3 s de plus : le log arrive avec un peu de retard
      broadcast();
      return betaView();
    }
    case 'runStop': await betaStopRun(); return betaView();
    case 'runCancel': if (betaRun) clearTimeout(betaRun.timer); betaRun = null; broadcast(); return betaView();
    case 'runSubmit': {
      const r = betaRun;
      if (!r || !r.finished) throw new Error('no finished test');
      const dps = arg.recountDps == null || arg.recountDps === '' ? null : +String(arg.recountDps).replace(/[\s,]/g, '');
      const res = await betaSend('run', r.startedAt, charCap.current || null, {
        recountDps: Number.isFinite(dps) && dps >= 0 ? dps : null, durationS: r.timerS, settings: r.settings,
        note: String(arg.note || '').slice(0, 1000), captures: r.captures,
      }, r);
      if (!res) throw new Error(betaStats.error || 'send failed');
      betaRun = null;
      broadcast();
      return betaView();
    }
    case 'feedback': {
      const kind = ['bug', 'gap', 'idea'].includes(arg.kind) ? arg.kind : 'bug';
      return community.betaFeedback({ kind, message: String(arg.message || '').slice(0, 4000), captureId: Number.isInteger(arg.captureId) ? arg.captureId : null, char: charCap.current || null });
    }
    case 'openPage': shell.openExternal(community.siteUrl(arg.admin ? '/admin/beta' : '/beta')); return true;
    default: throw new Error('unknown beta action');
  }
});

async function startWatching() {
  if (watcher) watcher.stop();
  const file = process.env.TLI_NOLOG ? null : findLogPath(settings.logPath, settings.gameDir); // TLI_NOLOG : test de l'aide
  // Pas de log : jeu trouvé (= « Enable Log » pas activé) ou jeu introuvable (= choisir le fichier à la main).
  const gameDir = file ? null : findGameDir(settings.gameDir);
  status = { ...status, logPath: file, gameDir, expectedLog: gameDir ? path.join(expectedLogDir(gameDir), 'UE_game.log') : null,
    state: file ? 'loading' : 'nolog', progress: 0, error: '' };
  broadcast();
  if (!file) return;

  tracker.resetBag();
  tracker.replay = true;
  logHealth = { lines: 0, game: 0, bag: 0, lua: 0, minimal: 0 };
  charCap = new CharCapture();
  charCap.loadData(charItems.data);
  charCap.onSave = () => { Object.assign(charItems.data, charCap.saveData()); charItems.save(5000); };
  charCap.onChange = () => { if (!tracker.replay) scheduleCharUpload(); };
  betaCap = newBetaCapture();
  watcher = new LogWatcher(file, (l) => {
    charCap.feed(l);
    betaCap.feed(l);
    logHealth.lines++;
    if (l.includes('[Game]')) logHealth.game++;
    if (l.includes('BagMgr@')) logHealth.bag++;
    if (l.includes('TLLua: ')) logHealth.lua = logHealth.lines;
    else if (MINIMAL_LOG.test(l)) logHealth.minimal = logHealth.lines;
    parser.feed(l);
  });
  watcher.onRotate = () => { tracker.resetBag(); charCap.endFile(); broadcast(); };
  try {
    // Connexions des lancements précédents du jeu (UE_game.log est recréé à chaque lancement) : seulement pour les
    // personnages (équipement / talents que le jeu a coupés de toutes les connexions du log actuel).
    if (!process.env.TLI_SIMULATE_MB) await readBackups(charCap, file);
    const simulateMb = +(process.env.TLI_SIMULATE_MB || 0);
    await watcher.bootstrap((p) => { status.progress = p; broadcastThrottled(); }, simulateMb * 1024 * 1024);
  } catch (e) {
    status.state = 'error';
    status.error = e.message;
  }
  tracker.endReplay(parser.lastTs);
  scheduleCharUpload(5000);
  if (!restoreLiveSession()) tracker.session.startedAt = Date.now();
  if (status.state !== 'error') status.state = 'live';
  if (process.env.TLI_SIMULATE_MB && process.env.TLI_SHOT) tracker.startFarm();
  watcher.start();
  broadcast();
}

// ---------------- Diffusion de l'état vers les fenêtres ----------------

let lastBroadcast = 0;
let pendingBroadcast = null;
// ---------------- Conseiller d'achat ----------------

// FE/h de référence : la session en cours si elle dure assez, sinon la moyenne des 5 dernières sessions de farm.
let pastFarmRate = null;
function refreshFarmRate() {
  const recent = listReports().filter((r) => r.totals.realMs > 10 * 60000).slice(0, 5);
  pastFarmRate = recent.length ? recent.reduce((a, r) => a + r.totals.perHourReal, 0) / recent.length : null;
}
function farmRate(snap) {
  if (snap && snap.session.realTimeMs > 10 * 60000 && snap.session.perHour > 0) return snap.session.perHour;
  return pastFarmRate;
}
// Compétences possédées : le jeu les liste dans AccountCache\<compte>\<perso>\SkillStateData.
// On prend le fichier le plus récent (dernier personnage joué). Relu au plus toutes les 30 s.
let ownedSkills = { at: 0, ids: new Set() };
function readOwnedSkills() {
  if (Date.now() - ownedSkills.at < 30000) return ownedSkills.ids;
  ownedSkills.at = Date.now();
  try {
    if (!status.logPath) return ownedSkills.ids;
    const cache = path.join(status.logPath, '..', '..', '..', '..', 'Local', 'AccountCache');
    let best = null;
    for (const acc of fs.readdirSync(cache)) {
      let chars = [];
      try { chars = fs.readdirSync(path.join(cache, acc)); } catch { continue; }
      for (const ch of chars) {
        const f = path.join(cache, acc, ch, 'SkillStateData');
        try { const st = fs.statSync(f); if (!best || st.mtimeMs > best.t) best = { f, t: st.mtimeMs }; } catch { /* pas un perso */ }
      }
    }
    if (best) {
      const d = JSON.parse(fs.readFileSync(best.f, 'utf8'));
      ownedSkills.ids = new Set(Object.keys(d.SkillCacheList || {}).map((k) => +k.split('_')[0]).filter((n) => n > 0));
    }
  } catch { /* cache absent ou format changé : on garde la dernière lecture */ }
  return ownedSkills.ids;
}

function adviceFor(build, snap) {
  const skills = readOwnedSkills();
  return advise(build, {
    items, prices,
    bagQty: (id) => tracker.bagQty(id) + (skills.has(id) ? 1 : 0),
    equipped: tracker.equippedIds(),
    perHour: farmRate(snap),
    feInBag: tracker.bagQty(FE_ID),
  });
}
// Résumé pour le widget : le prochain achat conseillé du build suivi.
function adviceSummary(snap) {
  if (!FEATURES.builds || !settings.activeBuild) return null;
  const b = builds.get(settings.activeBuild);
  if (!b) return null;
  const a = adviceFor(b, snap);
  const n = a.next[0];
  return {
    buildTitle: b.title, stepIndex: a.currentIndex, stepCount: b.steps.length,
    next: n ? { name: n.name, img: n.img, cost: n.cost, missing: n.missing, affordable: n.affordable, hours: n.hours } : null,
    stepMissing: a.currentMissing, stepHours: a.currentHours,
  };
}

// Récap du build suivi pour l'accueil : étape visée, progression, FE du sac (FE seulement) et prochains achats.
let recapCache = { at: 0, key: '', value: null };
function buildRecap(snap) {
  if (!settings.activeBuild) return null;
  const b = builds.get(settings.activeBuild);
  if (!b) return null;
  const key = b.id + ':' + b.updatedAt;
  if (recapCache.key === key && Date.now() - recapCache.at < 5000) return recapCache.value;
  const a = adviceFor(b, snap);
  const st = a.currentIndex != null ? a.steps[a.currentIndex] : null;
  const total = a.steps.reduce((n, s) => n + s.total, 0);
  const value = {
    id: b.id, title: b.title, heroKey: b.heroKey, stepCount: b.steps.length,
    stepIndex: a.currentIndex, stepTitle: st ? st.title : '', stepPct: st ? st.pct : 100, chosen: a.chosenIndex,
    overallPct: total > 0 ? Math.round(((total - a.remainingAll) / total) * 100) : 0,
    missing: a.currentMissing, hours: a.currentHours, feInBag: a.feInBag,
    next: a.next.slice(0, 4).map((i) => ({ name: i.name, img: i.img, cost: i.cost, affordable: i.affordable })),
  };
  recapCache = { at: Date.now(), key, value };
  return value;
}

function broadcast() {
  lastBroadcast = Date.now();
  const snap = { ...tracker.snapshot(), status, settings: publicSettings() };
  snap.overlayVisible = !!(overlay && !overlay.isDestroyed() && overlay.isVisible());
  snap.popupPlacing = popupPlacing;
  snap.update = updateState;
  snap.updateRequired = updateRequired;
  snap.appVersion = app.getVersion();
  snap.advice = adviceSummary(snap);
  snap.features = { accounts: FEATURES.accounts };
  snap.beta = betaView();
  snap.logView = logView();
  snap.leagues = leaguesView();
  snap.viewHc = leagueIsHc(snap.leagues.current); // bandeau « prix Hardcore » : ligue affichée, pas seulement le perso
  snap.buildRecap = BETA_OFF ? null : buildRecap(snap);
  snap.sandlord = SandTimer.view(settings.sandlordTimer, inSandlord());
  snap.sandOcr = sandOcrView();
  snap.hud = { edit: hudEdit, detached: Hud.detachedIds(settings.hud) };
  if (snap.sandPort) snap.sandPort.ocr = snap.sandOcr;
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('state', snap);
  if (dashboard && !dashboard.isDestroyed()) dashboard.webContents.send('state', snap);
  if (popupWin && !popupWin.isDestroyed()) popupWin.webContents.send('state', { settings: { lang: settings.lang, popup: settings.popup }, popupPlacing });
  syncPanes(snap);
}
function broadcastThrottled() {
  if (pendingBroadcast) return;
  const wait = Math.max(0, 250 - (Date.now() - lastBroadcast));
  pendingBroadcast = setTimeout(() => { pendingBroadcast = null; broadcast(); }, wait);
}
tracker.on('changed', () => { if (!tracker.replay) broadcastThrottled(); });
tracker.on('delta', (e) => {
  if (dashboard && !dashboard.isDestroyed() && tracker.visible(e.id)) dashboard.webContents.send('delta', tracker._feedEntry(e));
  // Popup des gains : objets ramassés en carte (pas au repaire, pas les coûts), valeur au prix actuel.
  if (popupWin && !popupWin.isDestroyed() && e.delta > 0 && e.cat !== 'cost' && tracker.zone && !tracker.zone.hub && tracker.visible(e.id)) {
    const f = tracker._feedEntry(e);
    // Tous les gains, même minuscules : le popup regroupe les petits pour que son total suive le widget.
    if (f.value > 0) popupWin.webContents.send('gain', { value: f.value, name: f.name });
  }
  if (e.cat === 'cost' && e.delta < 0) setImmediate(() => checkStock(e.id));
});

// ---------------- Sons des alertes ----------------
// stock = compas, sondes et autres consommables ; beacon = balises (10, 5, dernière) ; beaconEmpty = plus aucune balise.
const SOUND_KEYS = ['tartarusReady', 'tartarusFull', 'stock', 'beacon', 'beaconEmpty', 'starFull', 'gliders', 'idle', 'sandlord'];
// gliders : « Avertisseur sonore de train #3 », Joseph SARDIN, LaSonotheque.org (n° 2847, CC0, libre de droits).
const BUILTIN_SOUNDS = { tartarusReady: 'tartarus-ready-voice.mp3', tartarusFull: 'tartarus-full.wav', beaconEmpty: 'beacon-empty-voice.mp3', starFull: 'star-full-voice.mp3', gliders: 'glider-horn.wav' }; // 36 : voix « It's time to Tartarus » (ElevenLabs)
// Son à jouer : fichier du joueur, son intégré créé pour l'app (Tartarus) ou bips (stock).
function soundSpecFor(key) {
  const v = settings.sounds[key] || 'builtin';
  if (v.startsWith('file:')) return v;
  return BUILTIN_SOUNDS[key] ? 'builtin:' + key : 'synth';
}
// Contenu d'un son en data URL (son intégré, ou fichier choisi par le joueur dans les réglages).
const soundCache = new Map();
ipcMain.handle('soundData', (_e, spec) => {
  if (typeof spec !== 'string') return null;
  let file = null;
  if (spec.startsWith('builtin:') && BUILTIN_SOUNDS[spec.slice(8)]) file = path.join(__dirname, '..', 'data', 'sounds', BUILTIN_SOUNDS[spec.slice(8)]);
  else if (spec.startsWith('file:') && Object.values(settings.sounds).includes(spec)) file = spec.slice(5);
  if (!file) return null;
  if (soundCache.has(file)) return soundCache.get(file);
  try {
    if (fs.statSync(file).size > 8 * 1024 * 1024) return null;
    const ext = path.extname(file).slice(1).toLowerCase();
    const mime = { wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4' }[ext] || 'audio/wav';
    const url = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
    soundCache.set(file, url);
    return url;
  } catch { return null; }
});
ipcMain.handle('soundSpec', (_e, key) => (SOUND_KEYS.includes(key) ? soundSpecFor(key) : null));

// ---------------- Alerte Tartarus ----------------
// 36 = assez pour entrer dans Tartarus ; 48 = plein (les suivants sont perdus).
// Seuils réglables (Réglages › Alertes et sons) ; un seuil « plein » plus bas que le max prévient avant (texte « presque plein »).
const ALERT_AT_LIMITS = { tartarusReady: [1, TARTARUS_MAX, TARTARUS_ENTRY], tartarusFull: [1, TARTARUS_MAX, TARTARUS_MAX], starFull: [1, STAR_MAX, STAR_MAX], stock: [1, 99, 10] };
const alertAt = (k) => { const [lo, hi, def] = ALERT_AT_LIMITS[k]; const v = Math.round(+((settings.alertAt || {})[k])); return Number.isFinite(v) && v >= lo && v <= hi ? v : def; };
tracker.on('tartarus', ({ prev, value }) => {
  if (!settings.tartarusAlerts || prev == null) return;
  const full = alertAt('tartarusFull'), ready = alertAt('tartarusReady');
  let kind = null;
  if (prev < full && value >= full) kind = 'full';
  else if (prev < ready && value >= ready) kind = 'ready';
  if (!kind) return;
  const key = kind === 'full' ? (value >= TARTARUS_MAX ? 'tart.full' : 'tart.near') : 'tart.ready';
  sendAlert({ kind: 'tartarus-' + kind, text: tr()(key, { n: value, max: TARTARUS_MAX }), level: kind === 'full' ? 1 : 5, qty: kind === 'full' ? 1 : 5 });
});

// ---------------- Star Shards (x/80 par région) ----------------
// Alerte quand une région arrive à 80, et rappel quand on utilise une balise d'une région déjà à 80
// (au plus une fois toutes les 30 min par région, pour ne pas répéter à chaque carte).
const starReminded = {};
function starAlert(region, value, kind) {
  const name = region || tr()('star.unknownRegion');
  const key = kind === 'already' ? 'star.already' : value >= STAR_MAX ? 'star.reached' : 'star.near';
  sendAlert({ kind: 'star-full', text: tr()(key, { region: name, n: value, max: STAR_MAX }), level: 1, qty: 1 });
}
tracker.on('starShard', ({ prev, value, region }) => {
  if (!settings.starAlerts || prev == null) return;
  const at = alertAt('starFull');
  if (prev < at && value >= at) { starAlert(region, value, 'reached'); if (region) starReminded[region] = Date.now(); }
});
tracker.on('beaconUsed', ({ region }) => {
  if (!settings.starAlerts || !region) return;
  const key = Object.keys(tracker.starShards).find((k) => tracker.starRegion(k) === region);
  if (!key || tracker.starShards[key] < alertAt('starFull')) return;
  if (Date.now() - (starReminded[region] || 0) < 30 * 60000) return;
  starReminded[region] = Date.now();
  starAlert(region, tracker.starShards[key], 'already');
});

// ---------------- Sandlord : retour des gliders ----------------
// Le jeu joue son alerte une fois par glider, en paquet : une seule alerte par paquet (2 min de calme entre deux).
let lastGliderAlert = 0;
tracker.on('gliderAlert', () => {
  if (!settings.gliderAlerts) return;
  const now = Date.now();
  if (now - lastGliderAlert < 2 * 60000) { lastGliderAlert = now; return; }
  lastGliderAlert = now;
  sendAlert({ kind: 'gliders', text: tr()('glider.back'), level: 5, qty: 5 });
});

// ---------------- Sandlord : minuteur du widget ----------------
// Part tout seul en quittant le Sandlord (option), ou avec le bouton du widget. À 0 : une alerte discrète.
function inSandlord() { return !!(tracker.zone && tracker.zone.path) && modeOf(shortName(tracker.zone.path, tracker.zone.levelId)) === 'Sandlord'; }
const setSandTimer = (st) => { settings.sandlordTimer = SandTimer.normalize(st); saveSettings(); broadcast(); };
tracker.on('sandlord', ({ inside }) => setSandTimer(SandTimer.onSandlord(settings.sandlordTimer, inside)));
tracker.on('sandDeploy', () => setSandTimer(SandTimer.onDeploy(settings.sandlordTimer, Date.now(), sandOcrDeployMs())));

// ---------------- Lecture de la commande Sandlord à l'écran (src/sandocr.js) ----------------
// Option désactivée par défaut. À l'entrée d'une commande et au reroll validé, les zones choisies de la fenêtre du
// jeu sont lues (deux fois, l'écran du jeu s'anime) : le besoin remplit tracker.sandNeed (la saisie du joueur prime),
// la durée lue (« Time Taken »), si elle est fiable, sert au minuteur lancé par Deploy. Rien n'est gardé de l'image.
// var : lues par broadcast(), qui peut tourner avant cette ligne au démarrage.
var sandOcr = null, sandOcrTimers = [], sandOcrTime = null; // eslint-disable-line no-var
var sandOcrLast = null; // eslint-disable-line no-var -- dernière lecture : { at, status, need, key, timeMs } (des nombres, jamais d'image)
function getSandOcr() {
  if (!sandOcr) {
    const { SandOcr } = require('./sandocr');
    sandOcr = new SandOcr({ goods: require('../data/sandlord_goods.json').goods, iconDir: path.join(__dirname, 'ui', 'icons', 'cache'), lang: () => settings.lang });
  }
  return sandOcr;
}
const sandOcrReady = () => settings.sandOcr.on && !!(settings.sandOcr.zones.need || settings.sandOcr.zones.time);
function scheduleSandOcr(seq, delays = [700, 2000]) {
  if (!sandOcrReady()) return;
  sandOcrTimers.forEach(clearTimeout);
  sandOcrTime = null; // nouvelle commande : la durée lue avant ne vaut plus
  sandOcrTimers = delays.map((d) => setTimeout(() => runSandOcr(seq), d));
}
async function runSandOcr(seq, force) {
  if (!force && (!sandOcrReady() || !inSandlord() || seq !== tracker.sandUi.seq)) return null;
  const r = await getSandOcr().read(settings.sandOcr.zones);
  if (!force && seq !== tracker.sandUi.seq) return null; // une autre commande s'est ouverte pendant la lecture
  if (r.need) tracker.setSandNeedOcr({ key: r.key, qty: r.need }, force ? null : seq);
  if (r.timeMs) sandOcrTime = { ms: r.timeMs, at: Date.now() };
  const good = r.key ? require('../data/sandlord_goods.json').goods.find((g) => g.key === r.key) : null;
  sandOcrLast = { at: Date.now(), status: r.status, need: r.need || null, key: r.key || null, good: good ? good.name : null, timeMs: r.timeMs || null };
  broadcastThrottled();
  return r;
}
// Durée du voyage lue sur la commande envoyée (utilisée une fois), sinon null : durée des Réglages.
function sandOcrDeployMs() {
  const t = sandOcrTime;
  sandOcrTime = null;
  return settings.sandOcr.on && t && Date.now() - t.at < 30 * 60000 ? t.ms : null;
}
tracker.on('sandOrderShown', ({ seq }) => scheduleSandOcr(seq));
// « Refresh Orders » sans fenêtre de confirmation (reroll direct) : lecture quand même.
tracker.on('sandRefresh', ({ seq }) => {
  setTimeout(() => {
    const r = tracker.sandRefresh;
    if (r && !r.dialog && tracker.sandUi.seq === seq) { tracker.sandRefresh = null; scheduleSandOcr(seq, [0, 1300]); }
  }, 1500);
});
function setSandOcr(patch) {
  settings.sandOcr = SandOcrCore.normalize({ ...settings.sandOcr, ...patch });
  if (!settings.sandOcr.on) { sandOcrTimers.forEach(clearTimeout); sandOcrTimers = []; sandOcrTime = null; if (sandOcr) sandOcr.release(); }
  saveSettings(); broadcast();
}
// Choix des zones : fenêtre ouverte à la demande du joueur, sur une image figée du jeu (en mémoire seulement).
function pickSandZones() {
  getSandOcr().pick(settings.sandOcr.zones, (zones) => setSandOcr({ on: true, zones }));
}
function sandOcrView() {
  const o = settings.sandOcr;
  return { on: o.on, dismissed: o.dismissed, need: !!o.zones.need, time: !!o.zones.time, last: sandOcrLast };
}
setInterval(() => {
  if (!SandTimer.due(settings.sandlordTimer)) return;
  setSandTimer({ ...settings.sandlordTimer, rang: true });
  sendAlert({ kind: 'sandlord', text: tr()('sl.ready'), level: 5, qty: 5 });
}, 1000).unref();

// ---------------- Alerte d'inactivité ----------------
// Pour ne pas rester planté : rien dans le log du jeu (loot, changement de zone…) depuis X s pendant une session
// de farm en cours (pas en pause). Une alerte par période d'inactivité, la suivante après une nouvelle activité.
const IDLE_SEC = [20, 1800];
const idleSec = () => { const v = Math.round(+settings.idleAlertSec); return Number.isFinite(v) ? Math.min(IDLE_SEC[1], Math.max(IDLE_SEC[0], v)) : 60; };
let idleAlertedFor = 0;
setInterval(() => {
  const s = tracker.session;
  if (!settings.idleAlert || tracker.replay || !s || !s.recording || s.pausedAt) return;
  const since = Math.max(s.lastActivity || 0, s.startedAt || 0);
  if (since === idleAlertedFor || Date.now() - since < idleSec() * 1000) return;
  idleAlertedFor = since;
  sendAlert({ kind: 'idle', text: tr()('idle.alert', { n: Math.round((Date.now() - since) / 1000) }), level: 5, qty: 5 });
}, 5000).unref();

// ---------------- Alertes de prix et bonnes affaires ----------------
// Alerte quand un objet suivi passe sous (ou au-dessus d') un prix : au plus une fois toutes les 6 h par objet.
function checkPriceAlerts() {
  let changed = false;
  for (const a of settings.priceAlerts || []) {
    const p = prices.value(a.id);
    if (!(p > 0) || Date.now() - (a.firedAt || 0) < 6 * 3600000) continue;
    const kind = a.below && p <= a.below ? 'below' : a.above && p >= a.above ? 'above' : null;
    if (!kind) continue;
    a.firedAt = Date.now(); changed = true;
    const it = items.get(a.id);
    sendAlert({ kind: 'price', id: a.id, name: it.name, img: it.img, text: tr()('pa.msg_' + kind, { name: it.name, fe: fmtFe(p), limit: fmtFe(kind === 'below' ? a.below : a.above) }), level: 5, qty: 5 });
  }
  if (changed) saveSettings();
}
const fmtFe = (v) => (v >= 100 ? Math.round(v).toLocaleString('fr-FR') : (Math.round(v * 100) / 100).toString());
setInterval(() => { try { checkPriceAlerts(); } catch { /* jamais bloquant */ } }, 5 * 60000).unref();
tracker.on('price', () => { try { checkPriceAlerts(); } catch { /* idem */ } });
// Liste des alertes de prix avec nom, icône et prix actuel (onglet Alertes).
ipcMain.handle('priceAlertsView', () => (settings.priceAlerts || []).map((a) => ({ ...a, ...items.get(a.id), price: prices.value(a.id) })));
// Bonne affaire : pendant une vérification à l'hôtel des ventes, l'annonce la moins chère est à 60 % ou moins du
// prix de référence des joueurs (au moins 5 FE, prix confirmé par 2 joueurs ou plus).
const dealSeen = new Map();
tracker.on('priceCheck', ({ id, prices: list }) => {
  if (!settings.dealAlerts || !Array.isArray(list) || !list.length || !tracker.visible(id)) return;
  const ref = prices.server && prices.server[id];
  if (!ref || !(ref.price >= 5) || (ref.n || 0) < 2) return;
  const min = Math.min(...list);
  if (!(min > 0) || min > ref.price * 0.6) return;
  if (Date.now() - (dealSeen.get(id) || 0) < 10 * 60000) return;
  dealSeen.set(id, Date.now());
  const it = items.get(id);
  sendAlert({ kind: 'deal', id, name: it.name, img: it.img, text: tr()('pa.deal', { name: it.name, fe: fmtFe(min), ref: fmtFe(ref.price), pct: Math.round((1 - min / ref.price) * 100) }), level: 5, qty: 5 });
});

// ---------------- Survie Hardcore ----------------
// Perso Hardcore : en entrant dans une carte (même nom) où il est déjà mort, une alerte rappelle combien de fois.
tracker.on('runStarted', (run) => {
  if (!settings.hcAlerts || !isHardcoreSeason(tracker.seasonId)) return;
  const deaths = (stats.d.deaths || []).filter((d) => d.map === run.name || d.zone === run.name);
  if (!deaths.length) return;
  sendAlert({ kind: 'hc', text: tr()('hc.danger', { map: run.name, n: deaths.length }), level: 1, qty: 1 });
});

// ---------------- Récap de saison ----------------
// Tes cartes (historique, 5 000 dernières) et tes sessions enregistrées : de quoi faire un bilan à partager.
ipcMain.handle('seasonRecap', () => {
  const hist = loadJson(HISTORY_FILE, []);
  const reports = listReports();
  if (!hist.length && !reports.length) return null;
  const first = Math.min(...hist.map((r) => r.startedAt), ...reports.map((r) => r.startedAt));
  const profit = hist.reduce((a, r) => a + (r.profit || 0), 0);
  const mapMs = hist.reduce((a, r) => a + (r.durationMs || 0), 0);
  const days = new Set(hist.map((r) => new Date(r.startedAt).toDateString())).size;
  const bestMap = hist.slice().sort((a, b) => b.profit - a.profit)[0] || null;
  const byName = {};
  for (const r of hist) byName[r.name] = (byName[r.name] || 0) + 1;
  const fav = Object.entries(byName).sort((a, b) => b[1] - a[1])[0] || null;
  let bestDrop = null;
  for (const r of hist) for (const i of r.items || []) if (i.qty > 0 && (!bestDrop || i.value > bestDrop.value)) bestDrop = { name: i.name, img: i.img, value: i.value, map: r.name, at: r.startedAt };
  const bestSession = reports.filter((r) => r.totals && r.totals.runs >= 5).sort((a, b) => b.totals.perHourReal - a.totals.perHourReal)[0] || null;
  return {
    since: first, maps: hist.length, mapHours: mapMs / 3600000, profit, days, sessions: reports.length,
    bestMap: bestMap && { name: bestMap.name, profit: bestMap.profit, at: bestMap.startedAt },
    favorite: fav && { name: fav[0], maps: fav[1] }, bestDrop,
    bestSession: bestSession && { title: bestSession.title || bestSession.maps[0], perHour: bestSession.totals.perHourReal, at: bestSession.startedAt },
    deaths: (stats.d.deaths || []).length,
  };
});

// ---------------- Thèmes 2.0 ----------------
// Passage en 2.0 : l'ancien thème sombre par défaut devient le Reliquaire (une seule fois ; « Classique » le remet).
const THEMES = ['registre', 'graphite', 'atelier', 'reliquaire', 'dark', 'light'];
const SKINS = ['registre', 'graphite', 'atelier', 'reliquaire', 'classic', 'hud', 'terminal', 'minimal']; // styles du widget et de la page OBS
if (!settings.themeV2) {
  if (settings.theme !== 'light') settings.theme = 'reliquaire';
  if (!SKINS.includes(settings.overlay.skin)) settings.overlay.skin = 'reliquaire';
  settings.themeV2 = true; saveSettings();
}
// 2.0.4 : le thème sobre Atelier devient le défaut. Une seule fois, ceux qui étaient sur Reliquaire (le défaut de la 2.0)
// passent sur Atelier ; Classique et Clair ne bougent pas, et Reliquaire reste au choix dans Réglages › Thème.
if (!settings.themeV3) {
  if (settings.theme === 'reliquaire') settings.theme = 'atelier';
  if (settings.overlay.skin === 'reliquaire') settings.overlay.skin = 'atelier';
  settings.themeV3 = true; saveSettings();
}
// 2.4.0 : Graphite (gris neutres, accent cyan) devient le défaut. Une seule fois, ceux qui étaient sur Atelier
// (le défaut d'avant) passent sur Graphite ; les autres choix ne bougent pas, et Atelier reste au choix.
if (!settings.themeV4) {
  if (settings.theme === 'atelier') settings.theme = 'graphite';
  if (settings.overlay.skin === 'atelier') settings.overlay.skin = 'graphite';
  settings.themeV4 = true; saveSettings();
}
// 2.5.0 : Registre (outil de données dense, or du Flame Elementium) devient le défaut, pour l'app et le widget.
// Une seule fois, ceux qui étaient sur Graphite (le défaut d'avant) passent sur Registre ; les autres choix ne bougent pas.
if (!settings.themeV5) {
  if (settings.theme === 'graphite') settings.theme = 'registre';
  if (settings.overlay.skin === 'graphite') settings.overlay.skin = 'registre';
  settings.themeV5 = true; saveSettings();
}
if (!THEMES.includes(settings.theme)) settings.theme = 'registre';
if (!SKINS.includes(settings.overlay.skin)) settings.overlay.skin = 'registre';
const lookOf = () => ({ skin: settings.overlay.skin, outline: !!settings.overlay.outline, hc: !!settings.overlay.hc, font: settings.font });
// Nom de police tapé ou choisi : lettres, chiffres, espaces, points, tirets, apostrophes (pas de CSS injecté).
const cleanFont = (v) => (typeof v === 'string' && /^[\p{L}\p{N} .'-]{0,48}$/u.test(v.trim()) ? v.trim() : '');
if (!settings.font || typeof settings.font !== 'object') settings.font = { text: '', title: '' };
settings.font = { text: cleanFont(settings.font.text), title: cleanFont(settings.font.title) };

// ---------------- Page live (téléphone, OBS) ----------------
if (!settings.livePage || typeof settings.livePage !== 'object') settings.livePage = { enabled: false, lan: false, token: null };
if (!settings.livePage.token) { settings.livePage.token = require('./livepage').newKey(); saveSettings(); }
const livePage = require('./livepage').createLivePage({
  getConfig: () => settings.livePage,
  getLang: () => settings.lang || 'en',
  getState: () => {
    const s = tracker.snapshot();
    return {
      recording: s.recording, profit: s.recording ? s.session.profit : null, perHour: s.recording ? s.session.perHour : null,
      runs: s.session.runs, timeMs: s.session.realTimeMs,
      current: s.current ? { name: s.current.name, profit: s.current.profit } : null,
      drops: (s.recent || []).slice(0, 8).map((e) => ({ name: e.name, qty: e.delta, value: e.value })),
      alerts: recentAlerts.filter((a) => Date.now() - a.ts < 30 * 60000).slice(0, 5),
      look: lookOf(),
    };
  },
});
livePage.apply();
// Adresses de la page live, et QR code de l'adresse du téléphone (à scanner avec l'appareil photo).
ipcMain.handle('livePageUrls', () => {
  const u = livePage.urls();
  if (u && u.phone) {
    try {
      const qr = require('qrcode-generator')(0, 'M');
      qr.addData(u.phone); qr.make();
      u.phoneQr = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { console.error('QR code :', e.message); }
  }
  return u;
});

// ---------------- Résumé de carte et alertes intelligentes (widget) ----------------
// En sortant d'une carte : son profit, son rang parmi les cartes du jour, et l'écart avec la moyenne de la session.
function mapSummary(run) {
  if (!settings.mapSummary || tracker.replay || !overlay || overlay.isDestroyed()) return;
  const s = tracker.runSummary(run);
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const today = loadJson(HISTORY_FILE, []).filter((r) => r.startedAt >= day.getTime()).map((r) => r.profit).sort((a, b) => b - a);
  const rank = today.indexOf(s.profit) + 1;
  const runs = tracker.session.runs.map((r) => tracker.runSummary(r).profit);
  const avg = runs.length > 1 ? runs.reduce((a, b) => a + b, 0) / runs.length : null;
  overlay.webContents.send('mapSummary', { name: s.name, profit: s.profit, durationMs: s.durationMs, rank, of: today.length, avg });
}
// Toutes les 5 min pendant une session : FE/h des 30 dernières minutes sous 70 % de ton FE/h habituel (une fois par
// heure), et objet du sac qui vaut au moins 50 FE et a pris +50 % en 3 jours (une fois par jour et par objet).
const smartSeen = { slow: 0, items: {} };
async function smartAlerts() {
  if (!settings.smartAlerts || tracker.replay || !tracker.session.recording) return;
  const now = Date.now();
  // 1) Rythme : cartes terminées depuis 30 min contre la médiane de tes sessions enregistrées.
  const recent = tracker.session.runs.filter((r) => r.endedAt && now - r.endedAt < 30 * 60000);
  const mine = listReports().filter((r) => r.league === playLeague() && r.totals && r.totals.runs >= 3).slice(0, 10).map((r) => r.totals.perHourReal).sort((a, b) => a - b);
  if (recent.length >= 3 && mine.length >= 3 && now - smartSeen.slow > 3600000) {
    const ref = mine[mine.length >> 1];
    const fe = recent.reduce((a, r) => a + tracker.runSummary(r).profit, 0) / 0.5;
    if (ref > 0 && fe < ref * 0.7) {
      smartSeen.slow = now;
      sendAlert({ kind: 'smart', text: tr()('sa.slow', { fe: Math.round(fe), ref: Math.round(ref) }), level: 5, qty: 5 });
    }
  }
  // 2) Objet du sac qui flambe : tendance sur 3 jours (serveur), seulement les tas qui valent au moins 50 FE.
  let movers = null;
  try { movers = await community._req('GET', withLeague('/api/prices/movers', playLeague()), null, false); } catch { return; }
  const ch = new Map((movers.items || []).map((i) => [i.id, i.ch3]));
  const day = Math.floor(now / 86400000);
  const seen = new Set();
  for (const { id } of tracker.slots.values()) {
    if (seen.has(id)) continue;
    seen.add(id);
    const c = ch.get(id);
    if (!(c >= 0.5) || smartSeen.items[id] === day || !tracker.visible(id)) continue;
    const value = tracker.bagQty(id) * prices.value(id);
    if (value < 50) continue;
    smartSeen.items[id] = day;
    const it = items.get(id);
    sendAlert({ kind: 'smart', id, name: it.name, img: it.img, text: tr()('sa.rising', { name: it.name, pct: Math.round(c * 100), fe: Math.round(value) }), level: 5, qty: 5 });
  }
}
setInterval(() => { smartAlerts().catch(() => {}); }, 5 * 60000).unref();

// ---------------- Alertes de stock ----------------
// Objets consommés à l'ouverture des cartes (balises, compas, sondes…) : alerte à 10, 5 puis au dernier.
// Première alerte réglable (défaut 10), puis 5 et la dernière ; balises : aussi quand on utilise la dernière.
const stockLevels = (beacon) => {
  const w = alertAt('stock');
  const l = [...new Set([w, 5, 1])].filter((x) => x <= w).sort((a, b) => b - a);
  return beacon ? [...l, 0] : l;
};
function checkStock(id) {
  if (!tracker.visible(id)) return; // objet sans nom : pas d'alerte « Item #1234 »
  meta.data.mapConsumables = meta.data.mapConsumables || {};
  const known = meta.data.mapConsumables;
  const qty = tracker.bagQty(id);
  const beacon = items.get(id).type === '信标';
  const levels = stockLevels(beacon);
  const level = levels.slice().reverse().find((l) => qty <= l) ?? null; // 0, 1, 5 ou 10
  const prev = known[id] ? known[id].level : null;
  known[id] = { level: qty > levels[0] ? null : (prev != null && level != null ? Math.min(prev, level) : level) };
  meta.save();
  if (!settings.stockAlerts || level == null || (prev != null && level >= prev)) return;
  const it = items.get(id);
  sendAlert({ id, name: it.name, img: it.img, qty, level, beacon });
}
// Son joué par une seule fenêtre : le widget s'il est affiché (en jeu), sinon la fenêtre principale.
const soundVolume = (key) => Math.min(100, Math.max(0, +((settings.volumes || {})[key] ?? 100))) / 100;
// Dernières alertes (page live sur le téléphone).
const recentAlerts = [];
function sendAlert(alert) {
  recentAlerts.unshift({ ts: Date.now(), text: alert.text || `${alert.name || ''} : ${alert.qty ?? ''}`.trim() });
  if (recentAlerts.length > 10) recentAlerts.length = 10;
  const key = alert.kind === 'gliders' ? 'gliders' : alert.kind === 'sandlord' ? 'sandlord' : alert.kind === 'idle' ? 'idle' : alert.kind === 'star-full' ? 'starFull' : alert.kind === 'tartarus-full' ? 'tartarusFull' : alert.kind === 'tartarus-ready' ? 'tartarusReady'
    : alert.beacon ? (alert.level === 0 ? 'beaconEmpty' : 'beacon') : 'stock';
  alert = { ...alert, soundSpec: soundSpecFor(key), volume: soundVolume(key) };
  const ovShown = overlay && !overlay.isDestroyed() && overlay.isVisible();
  if (ovShown) overlay.webContents.send('stockAlert', { ...alert, sound: true });
  if (dashboard && !dashboard.isDestroyed()) dashboard.webContents.send('stockAlert', { ...alert, sound: !ovShown });
}
tracker.on('runEnded', (run) => {
  try { appendHistory(run); } catch (e) { console.error(e); }
  try { mapSummary(run); } catch (e) { console.error(e); }
  // Les cartes ne sont comptées que pendant une session de farm : les stats anonymes partent à la fin de la session.
});

// ---------------- Stats anonymes automatiques (toutes les cartes, sans « Démarrer ») ----------------
// Les cartes enchaînées sur le même type de balise (région + Timemark) forment un lot, envoyé
// quand il atteint 10 cartes, quand le joueur change de carte, après 20 min sans carte ou à la fermeture.
const AUTO_MAX_RUNS = 10, AUTO_IDLE_MS = 20 * 60000;
let autoRuns = [];
let autoIdleTimer = null;
const mapKey = (name) => { const m = /^(.*?)\s*Beacon\s*\(Timemark\s*(\d+)\)/i.exec(name || ''); return m ? `${m[1].trim()}|${m[2]}` : name || '?'; };
function autoStatsAdd(run) {
  if (!settings.shareFarmStats) return;
  if (autoRuns.length && mapKey(autoRuns[0].name) !== mapKey(run.name)) autoStatsFlush();
  autoRuns.push(run);
  if (autoRuns.length >= AUTO_MAX_RUNS) autoStatsFlush();
  clearTimeout(autoIdleTimer);
  autoIdleTimer = setTimeout(autoStatsFlush, AUTO_IDLE_MS);
}
// Modificateurs des cartes du lot (même calcul que la fiche de session) : fréquence moyenne par carte.
function autoModifiers(runs) {
  const totals = {};
  let n = 0;
  for (const r of runs) {
    if (!r.modifiers || !Object.keys(r.modifiers).length) continue;
    n++;
    for (const id in r.modifiers) totals[id] = (totals[id] || 0) + r.modifiers[id];
  }
  const descs = tracker.meta.data.affixDesc || {};
  return Object.keys(totals).filter((id) => descs[id]).map((id) => ({ id: +id, desc: descs[id], perMap: n ? totals[id] / n : 0 }))
    .sort((a, b) => b.perMap - a.perMap).slice(0, 25);
}
function autoStatsFlush() {
  clearTimeout(autoIdleTimer);
  const runs = autoRuns;
  autoRuns = [];
  if (runs.length < 3 || !settings.shareFarmStats) return null;
  // Un lot = une seule ligue (changement de perso au milieu : on n'envoie rien). Hardcore : seulement vers un
  // serveur qui sépare les ligues.
  const seasonIds = new Set(runs.map((r) => r.seasonId ?? null));
  if (seasonIds.size > 1) return null;
  if (runs.some((r) => isHardcoreSeason(r.seasonId)) && !leaguesFromServer) return null;
  const first = runs[0], last = runs[runs.length - 1];
  const realMs = Math.max(0, last.endedAt - first.startedAt);
  if (realMs < 5 * 60000) return null;
  const loot = {}, cost = {};
  let mapMs = 0;
  for (const r of runs) {
    mapMs += tracker.runMs(r);
    for (const id in r.loot) loot[id] = (loot[id] || 0) + r.loot[id];
    for (const id in r.cost) cost[id] = (cost[id] || 0) + r.cost[id];
  }
  // Stats partagées : prix du marché seulement (sans prix manuels ni prix de session).
  return tracker.withMarket(() => autoStatsSend(runs, first, realMs, mapMs, loot, cost));
}
function autoStatsSend(runs, first, realMs, mapMs, loot, cost) {
  const profit = tracker.lootValueOf(loot) + tracker.valueOf(cost);
  const heroes = {};
  for (const r of runs) if (r.heroId != null) heroes[r.heroId] = (heroes[r.heroId] || 0) + 1;
  const heroId = Object.keys(heroes).sort((a, b) => heroes[b] - heroes[a])[0];
  const ctx = farmContext();
  const body = {
    id: require('crypto').randomUUID(), anonId: settings.anonId,
    heroId: heroId != null ? +heroId : null, mainMap: first.name, strategyTag: null,
    server: ctx.server, season: ctx.season,
    seasonId: first.seasonId ?? null, hardcore: first.seasonId != null ? isHardcoreSeason(first.seasonId) : null,
    league: Leagues.leagueOfSeason(first.seasonId, leagueInfo),
    runs: runs.length, realMs, mapMs, afkMs: 0, profit, perHour: profit / (realMs / 3600000),
    loot: tracker.itemList(loot).filter((i) => i.qty > 0).slice(0, 150).map((i, k) => ({ id: i.id, qty: i.qty, unit: i.unit, ...(k < 40 ? { name: i.name, img: i.img } : {}) })),
    modifiers: autoModifiers(runs),
    consumables: tracker.itemList(cost).filter((i) => i.qty < 0).slice(0, 40).map((i) => ({ id: i.id, name: i.name, img: i.img, qty: i.qty, unit: i.unit })),
    areaIds: runs.filter((r) => r.name === first.name && r.node).reduce((a, r) => { a[r.node.areaId] = (a[r.node.areaId] || 0) + 1; return a; }, {}),
  };
  return community.sendFarmStats(body).catch((e) => console.error('Stats anonymes (auto) :', e.message));
}
// Fermeture de l'app : on envoie le dernier lot (3 s maximum) avant de quitter.
let quittingAfterFlush = false;
// ---------------- Session en cours sauvegardée ----------------
// Écrite toutes les 30 s pendant une session, à la fermeture et avant une mise à jour ; effacée à la fin
// de la session. Reprise une seule fois, au premier chargement du log.
let liveRestoreTried = false;
function saveLiveSession() {
  if (!liveRestoreTried) return; // pas avant d'avoir essayé de reprendre l'ancienne
  const s = tracker.session;
  try {
    if (!s || !s.recording) { if (fs.existsSync(LIVE_FILE)) fs.unlinkSync(LIVE_FILE); return; }
    const data = { savedAt: Date.now(), appVersion: app.getVersion(), session: { ...s, feed: s.feed.slice(-300) } };
    const tmp = LIVE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, LIVE_FILE);
  } catch (e) { console.error('Sauvegarde de la session en cours :', e.message); }
}
function restoreLiveSession() {
  if (liveRestoreTried) return false;
  liveRestoreTried = true;
  const d = loadJson(LIVE_FILE, null);
  if (!d || !d.session || !d.session.recording || !(Date.now() - d.savedAt < LIVE_MAX_AGE)) return false;
  try {
    const ok = tracker.restoreSession(d.session, d.savedAt);
    if (ok) console.log(`Session de farm reprise (${d.session.runs.length} cartes, sauvegardée il y a ${Math.round((Date.now() - d.savedAt) / 1000)} s)`);
    return ok;
  } catch (e) { console.error('Reprise de la session :', e.message); return false; }
}
setInterval(saveLiveSession, 30000).unref();
app.on('before-quit', () => saveLiveSession());

app.on('before-quit', (e) => {
  if (quittingAfterFlush || autoRuns.length < 3) return;
  const p = autoStatsFlush();
  if (!p) return;
  e.preventDefault();
  quittingAfterFlush = true;
  Promise.race([p, new Promise((r) => setTimeout(r, 3000))]).then(() => app.quit());
});
setInterval(broadcast, 1000); // chronos

// ---------------- Fenêtres ----------------

// Popup des gains : fenêtre sans fond, toujours au-dessus, qui laisse passer les clics. « Placer » la rend
// déplaçable (cadre + bouton OK) le temps de choisir sa position.
let popupWin = null;
let popupPlacing = false;
const POPUP_SIZE = { w: 460, h: 230 }; // assez haut pour que les petits gains arrivent de partout
const popupDims = () => { const k = Math.min(2, Math.max(0.3, +settings.popup.size || 1)); return { w: Math.round(POPUP_SIZE.w * Math.max(0.5, k)), h: Math.round(POPUP_SIZE.h * Math.max(0.5, k)) }; };
function createPopup() {
  if (popupWin && !popupWin.isDestroyed()) return;
  const wa = screen.getPrimaryDisplay().workArea;
  const p = settings.popup;
  const d = popupDims();
  popupWin = new BrowserWindow({
    width: d.w, height: d.h,
    x: p.x ?? Math.round(wa.x + (wa.width - d.w) / 2), y: p.y ?? Math.round(wa.y + wa.height * 0.32),
    frame: false, transparent: true, resizable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
    focusable: false, show: false, webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  popupWin.setAlwaysOnTop(true, 'screen-saver');
  popupWin.setVisibleOnAllWorkspaces(true);
  popupWin.setIgnoreMouseEvents(true, { forward: true });
  popupWin.loadFile(path.join(__dirname, 'ui', 'popup.html'));
  popupWin.once('ready-to-show', () => { popupWin.showInactive(); broadcast(); });
  popupWin.on('moved', () => { const [x, y] = popupWin.getPosition(); settings.popup.x = x; settings.popup.y = y; saveSettings(); });
  popupWin.on('closed', () => { popupWin = null; popupPlacing = false; });
}
function setPopup(on) {
  settings.popup.enabled = !!on; saveSettings();
  if (on) createPopup(); else if (popupWin && !popupWin.isDestroyed()) popupWin.close();
  buildTrayMenu();
  broadcast();
}
function placePopup(on) {
  if (on && !popupWin) { settings.popup.enabled = true; saveSettings(); createPopup(); }
  if (!popupWin || popupWin.isDestroyed()) return;
  popupPlacing = !!on;
  popupWin.setIgnoreMouseEvents(!on, { forward: true });
  popupWin.setFocusable(!!on);
  if (on) popupWin.focus();
  broadcast();
}

function createOverlay() {
  const o = settings.overlay;
  const size = widgetSize();
  const wa = screen.getPrimaryDisplay().workArea;
  overlay = new BrowserWindow({
    width: Math.round(size.w * o.scale), height: Math.round(size.h * o.scale),
    x: o.x ?? wa.x + wa.width - size.w - 20, y: o.y ?? wa.y + 80,
    frame: false, transparent: true, resizable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, focusable: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true);
  overlay.loadFile(path.join(__dirname, 'ui', 'overlay.html'));
  overlay.once('ready-to-show', () => { overlay.webContents.setZoomFactor(o.scale); overlay.showInactive(); applyOpacity(); applyLock(); broadcast(); });
  overlay.on('moved', () => {
    const [x, y] = overlay.getPosition();
    settings.overlay.x = x; settings.overlay.y = y; saveSettings();
  });
  overlay.on('closed', () => { overlay = null; });
}

function setCollapsed(c) {
  settings.overlay.collapsed = c;
  saveSettings();
  if (!overlay) return;
  const size = widgetSize();
  const s = settings.overlay.scale;
  overlay.setResizable(true);
  overlay.setSize(Math.round(size.w * s), Math.round(size.h * s));
  overlay.setResizable(false);
  overlay.webContents.setZoomFactor(s);
  broadcast();
}

// Redimensionne le widget à sa taille actuelle (sans rien enregistrer).
function resizeOverlay() {
  if (!overlay || overlay.isDestroyed()) return;
  const size = widgetSize(), s = settings.overlay.scale;
  overlay.setResizable(true);
  overlay.setSize(Math.round(size.w * s), Math.round(size.h * s));
  overlay.setResizable(false);
}

// HUD modulable : chaque bloc du widget (Hud.PANES) peut sortir dans sa petite fenêtre, toujours au-dessus du jeu.
// La fenêtre charge la page du widget avec ?pane=<id> (même rendu, un seul bloc) et reçoit une partie de l'état
// du widget (une seule source). Déplacée par son titre, verrouillée avec le widget (Ctrl+Maj+L), largeur au choix
// (bord de la fenêtre), hauteur suivant le contenu (libre pour les drops) ; position et taille mémorisées ; même
// opacité, skin et taille que le widget. Montrée comme le bloc (ses règles d'affichage, envoyées par la page :
// « paneVis ») et seulement avec le widget, sauf en mode « Disposer le HUD » où toutes se montrent, même vides.
const panes = {}; // id -> { win, h (hauteur du contenu, px CSS), vis (le bloc a quelque chose à montrer), sc }
let hudEdit = false;
let appQuitting = false;
app.on('before-quit', () => { appQuitting = true; });
const workAreas = () => screen.getAllDisplays().map((d) => ({ x: d.workArea.x, y: d.workArea.y, w: d.workArea.width, h: d.workArea.height }));
const rectOf = (win) => { const b = win.getBounds(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
function paneCfg(id) {
  const p = Hud.PANE[id];
  return settings.hud.panes[id] || (settings.hud.panes[id] = { detached: false, x: null, y: null, w: p.w, h: p.free ? p.h : null });
}
function createPane(id) {
  const p = Hud.PANE[id], o = paneCfg(id), sc = settings.overlay.scale;
  const wa = screen.getPrimaryDisplay().workArea, i = Hud.PANES.indexOf(p);
  const w = Math.round((o.w || p.w) * sc), h = Math.round((p.free ? o.h || p.h : 120) * sc);
  // Première fois : en cascade à gauche du widget ; ensuite, là où le joueur l'a laissée (ramenée dans l'écran).
  const pos = Hud.clampToAreas({ x: o.x ?? wa.x + wa.width - w - 380, y: o.y ?? wa.y + 80 + i * 36, w, h }, workAreas());
  const win = new BrowserWindow({
    width: w, height: h, x: pos.x, y: pos.y,
    frame: false, resizable: true, skipTaskbar: true, alwaysOnTop: true, show: false, backgroundColor: '#0e1015',
    minWidth: Math.round(Hud.MIN_W * sc), maxWidth: Math.round(Hud.MAX_W * sc),
    minHeight: p.free ? Math.round(Hud.MIN_H * sc) : undefined, maxHeight: p.free ? Math.round(Hud.MAX_H * sc) : undefined,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  const st = panes[id] = { win, h: 0, vis: false, sc };
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  win.loadFile(path.join(__dirname, 'ui', 'overlay.html'), { query: { pane: id } });
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.webContents.setZoomFactor(sc); applyLock(); applyOpacity(); broadcast(); });
  const save = () => {
    if (win.isDestroyed()) return;
    const b = win.getBounds(), k = settings.overlay.scale, c = paneCfg(id);
    c.x = b.x; c.y = b.y; c.w = Math.round(b.width / k);
    if (p.free) c.h = Math.round(b.height / k);
    saveSettings();
  };
  // Aimant léger à la fin d'un déplacement : bords des écrans, des autres fenêtres du HUD et du widget.
  win.on('moved', () => {
    if (win.isDestroyed()) return;
    const r = rectOf(win), others = [];
    for (const [k, o2] of Object.entries(panes)) if (k !== id && !o2.win.isDestroyed() && o2.win.isVisible()) others.push(rectOf(o2.win));
    if (overlay && !overlay.isDestroyed() && overlay.isVisible()) others.push(rectOf(overlay));
    const to = Hud.snapRect(r, others, workAreas());
    if (to.x !== r.x || to.y !== r.y) win.setPosition(to.x, to.y);
    save();
  });
  win.on('resized', save);
  win.on('closed', () => { if (panes[id] === st) delete panes[id]; });
}
// Fenêtres ouvertes / fermées, montrées / cachées selon l'état ; envoie à chacune son état.
function syncPanes(snap) {
  if (appQuitting) return;
  const sc = settings.overlay.scale;
  for (const p of Hud.PANES) {
    const det = !!(settings.hud.panes[p.id] && settings.hud.panes[p.id].detached);
    const st = panes[p.id];
    if (!det) { if (st && !st.win.isDestroyed()) st.win.close(); continue; }
    if (!st || st.win.isDestroyed()) { createPane(p.id); continue; }
    if (st.win.webContents.isLoading()) continue;
    // Taille du widget changée : la fenêtre suit (zoom, largeur ; la hauteur suit le contenu).
    if (st.sc !== sc) {
      st.sc = sc; st.h = 0;
      st.win.webContents.setZoomFactor(sc);
      const c = paneCfg(p.id);
      st.win.setMinimumSize(Math.round(Hud.MIN_W * sc), p.free ? Math.round(Hud.MIN_H * sc) : 0);
      st.win.setMaximumSize(Math.round(Hud.MAX_W * sc), p.free ? Math.round(Hud.MAX_H * sc) : 0);
      st.win.setSize(Math.round(c.w * sc), p.free ? Math.round(c.h * sc) : st.win.getSize()[1]);
    }
    showPane(p.id, snap.overlayVisible);
    st.win.webContents.send('state', { ...Hud.paneSnap(snap, p.id), pane: { id: p.id, edit: hudEdit } });
  }
}
function showPane(id, overlayVisible) {
  const st = panes[id];
  if (!st || st.win.isDestroyed() || st.win.webContents.isLoading()) return;
  const show = Hud.paneShown({ detached: true, edit: hudEdit, overlayVisible, blockVisible: st.vis });
  if (show && !st.win.isVisible()) st.win.showInactive();
  else if (!show && st.win.isVisible()) st.win.hide();
}
// La page dit si le bloc a quelque chose à montrer (mêmes règles que dans le widget).
function setPaneVis(id, on) {
  const st = panes[id];
  if (!st || st.vis === on) return;
  st.vis = on;
  showPane(id, !!(overlay && !overlay.isDestroyed() && overlay.isVisible()));
}
// Hauteur du contenu (px CSS, envoyée par la page) : la fenêtre la suit ; seule la largeur se règle au bord.
function fitPane(id, h) {
  const st = panes[id], p = Hud.PANE[id];
  if (!st || st.win.isDestroyed() || p.free || !(h > 0) || h === st.h) return;
  st.h = h;
  const sc = settings.overlay.scale, px = Math.round(Math.min(800, h) * sc), [w] = st.win.getSize();
  st.win.setMinimumSize(Math.round(Hud.MIN_W * sc), px);
  st.win.setMaximumSize(Math.round(Hud.MAX_W * sc), px);
  st.win.setSize(w, px);
}
function setPaneDetached(id, on) {
  paneCfg(id).detached = !!on; saveSettings();
  // Le widget n'a plus le bloc (Oasis stock, rappel du minuteur en mode réduit) : il reprend sa taille.
  if (on && sandSpace && (id === 'sandgoods' || id === 'sandlord')) { sandSpace = 0; resizeOverlay(); }
  broadcast();
}
function attachAllPanes() {
  for (const id of Object.keys(settings.hud.panes)) settings.hud.panes[id].detached = false;
  saveSettings();
  if (hudEdit) setHudEdit(false); else broadcast();
}
// Mode « Disposer le HUD » : toutes les fenêtres détachées montrées (même vides), cadre et nom, déverrouillées.
function setHudEdit(on) {
  hudEdit = !!on;
  applyLock();
  buildTrayMenu();
  broadcast();
}
// Écran débranché ou résolution changée : fenêtres du HUD (et widget) ramenées dans l'écran.
function rescueWindows() {
  const areas = workAreas();
  const fix = (win) => {
    if (!win || win.isDestroyed()) return;
    const r = rectOf(win), to = Hud.clampToAreas(r, areas);
    if (to.x !== r.x || to.y !== r.y) { win.setPosition(to.x, to.y); win.emit('moved'); }
  };
  for (const st of Object.values(panes)) fix(st.win);
  fix(overlay);
}
app.whenReady().then(() => {
  for (const ev of ['display-removed', 'display-metrics-changed', 'display-added']) screen.on(ev, () => setTimeout(rescueWindows, 500));
});

// Widget verrouillé : il ne bouge plus et les clics passent au jeu à travers lui.
// Déverrouillage : Ctrl+Maj+L, menu de l'icône près de l'horloge, ou case des Réglages.
function applyLock() {
  const locked = !!settings.overlay.locked;
  // Blocs détachés : verrouillés avec le widget, sauf pendant « Disposer le HUD ».
  for (const st of Object.values(panes)) {
    if (st.win.isDestroyed()) continue;
    st.win.setIgnoreMouseEvents(locked && !hudEdit, { forward: true }); st.win.setMovable(!locked || hudEdit);
  }
  if (!overlay || overlay.isDestroyed()) return;
  // « Disposer le HUD » : le widget aussi est déverrouillé (ses blocs se réordonnent).
  overlay.setIgnoreMouseEvents(locked && !hudEdit, { forward: true });
  overlay.setMovable(!locked || hudEdit);
}
function setLocked(v) {
  settings.overlay.locked = !!v;
  saveSettings();
  applyLock();
  buildTrayMenu();
  broadcast();
}

function applyOpacity() {
  // Mode opaque : aucune transparence (fenêtre et fond du widget, et blocs détachés).
  const op = settings.overlay.solid ? 1 : settings.overlay.opacity;
  for (const st of Object.values(panes)) if (!st.win.isDestroyed()) st.win.setOpacity(op);
  if (!overlay) return;
  overlay.setOpacity(op);
}

// Redimensionner le widget en tirant son coin : on suit la souris depuis le processus principal
// (indépendant du zoom de la page) et on change sa largeur et sa hauteur, sans toucher au zoom.
const SCALE_MIN = 0.6, SCALE_MAX = 2;
let resizeTimer = null;
function applyScale(s) {
  const size = widgetSize();
  overlay.setResizable(true);
  overlay.setSize(Math.round(size.w * s), Math.round(size.h * s));
  overlay.setResizable(false);
  overlay.webContents.setZoomFactor(s);
}
function startResize() {
  if (!overlay || resizeTimer) return;
  const o = settings.overlay;
  const size = widgetSize();
  const start = screen.getCursorScreenPoint();
  const s = o.scale || 1;
  const t0 = Date.now();
  const clamp = (v, a, b) => Math.round(Math.min(b, Math.max(a, v)));
  resizeTimer = setInterval(() => {
    if (!overlay || overlay.isDestroyed() || Date.now() - t0 > 30000) return endResize();
    const p = screen.getCursorScreenPoint();
    const w = clamp(size.w + (p.x - start.x) / s, o.collapsed ? COLLAPSED_MIN_W : WIDGET_MIN.w, WIDGET_MAX.w);
    // Widget réduit : seule la largeur change.
    const h = o.collapsed ? size.h : clamp(size.h + (p.y - start.y) / s, WIDGET_MIN.h, WIDGET_MAX.h);
    const cur = widgetSize();
    if (w === cur.w && h === cur.h) return;
    if (o.collapsed) o.cw = w; else { o.w = w; o.h = h; }
    overlay.setResizable(true);
    overlay.setSize(Math.round(w * s), Math.round(h * s));
    overlay.setResizable(false);
  }, 16);
}
function endResize() {
  if (!resizeTimer) return;
  clearInterval(resizeTimer); resizeTimer = null;
  saveSettings(); broadcast();
}

// nav (facultatif) : onglet ou « session:<id> » à afficher à l'ouverture.
// Ouvre la fenêtre principale, ou la cache si elle est déjà affichée (bouton du widget, Ctrl+Maj+D).
function toggleDashboard() {
  if (dashboard && !dashboard.isDestroyed() && dashboard.isVisible() && !dashboard.isMinimized()) dashboard.hide();
  else openDashboard();
  if (process.env.TLI_SHOT) console.log('DASH visible =', dashboard.isVisible());
}
function openDashboard(nav) {
  nav = typeof nav === 'string' ? nav : null;
  if (dashboard && !dashboard.isDestroyed()) {
    dashboard.show(); dashboard.focus();
    if (nav) dashboard.webContents.send('navigate', nav);
    return;
  }
  dashboard = new BrowserWindow({
    width: 1180, height: 760, minWidth: 820, minHeight: 520,
    backgroundColor: '#0f1115', title: tr()('dash.windowTitle'), autoHideMenuBar: true, icon: APP_ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  dashboard.loadFile(path.join(__dirname, 'ui', 'dashboard.html'));
  dashboard.on('page-title-updated', (e) => e.preventDefault());
  // Retour sur l'app (après « Suivre dans l'app » sur un guide du site, par exemple) : builds du compte relus, 1 fois par minute au plus.
  dashboard.on('focus', () => { if (Date.now() - lastFocusSync > 60000) { lastFocusSync = Date.now(); syncAccountBuilds(); } });
  dashboard.webContents.once('did-finish-load', () => {
    broadcast();
    if (nav) dashboard.webContents.send('navigate', nav);
  });
  dashboard.on('closed', () => {
    dashboard = null;
    // Fermer la fenêtre principale quitte l'app, sauf si le widget est affiché par-dessus le jeu.
    if (!(overlay && !overlay.isDestroyed() && overlay.isVisible()) && !process.env.TLI_SHOT) app.quit();
  });
}

// Icône de l'app (flamme) : zone de notification et fenêtres.
const APP_ICON = path.join(__dirname, 'ui', 'icon.png');
function trayIcon() {
  return nativeImage.createFromPath(APP_ICON).resize({ width: 16, height: 16, quality: 'best' });
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip('TLI Companion');
  buildTrayMenu();
  tray.on('click', openDashboard);
}

// Menu de la zone de notification, dans la langue choisie.
function buildTrayMenu() {
  if (!tray) return;
  const t = tr();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t('tray.dashboard'), click: openDashboard },
    { label: t('tray.toggleOverlay'), click: toggleOverlay },
    { label: t('tray.collapse'), click: () => setCollapsed(!settings.overlay.collapsed) },
    { label: t('tray.lock'), type: 'checkbox', checked: !!settings.overlay.locked, click: (item) => setLocked(item.checked) },
    { label: t('tray.ultra'), type: 'checkbox', checked: !!settings.overlay.ultra, click: (item) => setUltra(item.checked) },
    { label: t('tray.popup'), type: 'checkbox', checked: !!settings.popup.enabled, click: (item) => setPopup(item.checked) },
    { label: t('hud.edit'), type: 'checkbox', checked: hudEdit, click: (item) => setHudEdit(item.checked) },
    { type: 'separator' },
    { label: t('tray.farm'), click: () => (tracker.session.recording ? stopFarm('') : beginFarm()) },
    { label: t('tray.reset'), click: () => tracker.newSession() },
    { type: 'separator' },
    { label: t('tray.quit'), click: () => app.quit() },
  ]));
}

// Mode ultra minimal du widget (Réglages, menu de l'icône, Ctrl+Maj+U).
function setUltra(on) {
  settings.overlay.ultra = !!on;
  setCollapsed(settings.overlay.collapsed); // enregistre et redimensionne le widget
  buildTrayMenu();
}

function toggleOverlay() {
  if (!overlay) { createOverlay(); return broadcast(); }
  if (overlay.isVisible()) overlay.hide(); else overlay.showInactive();
  broadcast();
}

// ---------------- IPC ----------------

ipcMain.handle('getFull', () => ({ ...tracker.fullData(), status, settings: publicSettings() }));
ipcMain.handle('getHistory', () => loadJson(HISTORY_FILE, []));
// Onglet Prix : tous les objets qui ont un prix, filtrés / triés / paginés.
// Les objets non identifiés (prix communautaire sans nom public) sont masqués sauf demande.
ipcMain.handle('searchPrices', (_e, opts) => {
  const o = typeof opts === 'string' ? { q: opts } : (opts || {});
  const q = (o.q || '').trim();
  let ids = q ? items.search(q, 2000) : prices.list();
  const unknownCount = ids.filter((id) => !items.known(id)).length;
  if (!o.showUnknown) ids = ids.filter((id) => items.known(id));
  let rows = ids.map((id) => ({ id, ...items.get(id), ...prices.get(id), manual: prices.manual[id] ?? null }));
  if (o.source === 'hdv') rows = rows.filter((r) => r.source === 'hdv');
  else if (o.source === 'manual') rows = rows.filter((r) => r.manual != null);
  else if (o.source === 'community') rows = rows.filter((r) => r.source === 'communauté' || r.source === 'serveur');
  const sorts = {
    name: (a, b) => a.name.localeCompare(b.name),
    priceDesc: (a, b) => b.price - a.price,
    priceAsc: (a, b) => a.price - b.price,
    recent: (a, b) => (b.ts || 0) - (a.ts || 0),
  };
  rows.sort(sorts[o.sort] || sorts.name);
  const limit = Math.min(2000, +o.limit || 200);
  return { total: rows.length, unknownCount, rows: rows.slice(0, limit) };
});
// « Analyser mon sac » (bêta) : chaque objet du sac avec son prix, la valeur du tas et un verdict.
// Verdicts : sell (le tas vaut au moins le seuil), low (moins), noprice (prix inconnu ou non confirmé), bound (lié, invendable).
// Compétences : leur prix dépend du niveau, que le log ne donne pas (le prix communautaire est souvent celui d'une version haut niveau).
// Les légendaires et les organes ont un prix assez fixe : ils restent comptés.
const VARIABLE_TYPES = new Set(['主动技能', '辅助技能', '崇高辅助技能', '华贵辅助技能', '被动技能', '塔罗斯技能', '始源塔罗斯技能', '英雄追忆']);
const isVariablePrice = (it) => VARIABLE_TYPES.has(it.type);
// Courbe de prix d'un objet : prix vus par les joueurs TLI Companion (serveur) + tes propres vérifications.
ipcMain.handle('priceHistory', async (_e, id, days) => {
  id = +id; days = Math.min(120, Math.max(1, +days || 30));
  const since = Date.now() - days * 86400000;
  const own = (prices.exHistory[id] || []).filter(([ts]) => ts > since).map(([ts, price]) => ({ ts, price }));
  let server = [];
  try { server = (await community.priceHistory(id, days)).points || []; } catch { /* hors ligne */ }
  const it = items.get(id);
  return { id, name: it.name, img: it.img, days, now: prices.get(id), own, server };
});
// Pourquoi le sac est inconnu : fichier lu, dernière écriture du jeu, lignes du jeu et du sac vues.
function logDiag() {
  let writtenAt = null;
  try { writtenAt = status.logPath ? fs.statSync(status.logPath).mtimeMs : null; } catch { /* absent */ }
  return { path: status.logPath, writtenAt, ...logHealth };
}
ipcMain.handle('bagScan', (_e, opts) => {
  const min = Math.max(0, +((opts && opts.min) ?? 1) || 0);
  const STALE = 24 * 3600 * 1000; // prix non revu depuis plus d'un jour : à vérifier en jeu
  const qty = new Map();
  for (const { id, num } of tracker.slots.values()) if (id !== FE_ID) qty.set(id, (qty.get(id) || 0) + num);
  let hidden = 0;
  const rows = [];
  const keep = new Set(settings.keepItems || []);
  // Position dans le sac (mode vente) : onglet (page 101 à 103 = onglets 2 à 4) et cases, 9 par ligne.
  const where = new Map();
  const pages = {};
  for (const [key, { id, num }] of tracker.slots) {
    const [page, slot] = key.split(':').map(Number);
    if (page < 101 || page > 103 || !(num > 0)) continue;
    if (!where.has(id)) where.set(id, []);
    where.get(id).push({ page, slot, n: num });
    const it = items.get(id);
    (pages[page] = pages[page] || []).push({ slot, id, n: num, img: it.img || null, name: it.name });
  }
  for (const [id, n] of qty) {
    if (n <= 0) continue;
    if (!tracker.visible(id)) { hidden++; continue; }
    const it = items.get(id);
    const p = prices.get(id);
    const bound = /^Bound /i.test(it.name);
    const unit = (p.price || 0) * (1 - tracker.taxRate());
    const value = unit * n;
    const verdict = keep.has(id) ? 'keep' : bound ? 'bound' : isVariablePrice(it) ? 'variable' : (!unit || p.source === 'inconnu' || p.source === 'nonconfirme') ? 'noprice' : value >= min ? 'sell' : 'low';
    rows.push({ id, name: it.name, img: it.img, qty: n, unit, value: verdict === 'variable' ? 0 : value, source: p.source, ts: p.ts || null, players: p.players || null,
      stale: !!(p.ts && Date.now() - p.ts > STALE), verdict, kept: keep.has(id),
      where: (where.get(id) || []).sort((a, b) => a.page - b.page || a.slot - b.slot) });
  }
  rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const sum = (v) => rows.filter((r) => r.verdict === v);
  const total = (l) => l.reduce((x, r) => x + r.value, 0);
  return {
    ready: tracker.snapshotReady, fe: tracker.bagQty(FE_ID), hidden, min, rows, taxRate: tracker.taxRate(), pages,
    log: tracker.snapshotReady ? null : logDiag(),
    totals: { all: total(rows), sell: total(sum('sell')), low: total(sum('low')) },
    staleSell: rows.filter((r) => r.verdict === 'sell' && (r.stale || !r.ts)).length,
    counts: { all: rows.length, sell: sum('sell').length, low: sum('low').length, noprice: sum('noprice').length, variable: sum('variable').length, bound: sum('bound').length, keep: sum('keep').length },
  };
});

// « Prix à vérifier » : objets du sac et des drops de la session sans prix, ou avec un prix de plus de 3 jours.
// Les chercher à l'HdV en jeu remplit notre base de prix pour tout le monde.
ipcMain.handle('priceTodo', () => {
  const STALE = 3 * 24 * 3600 * 1000;
  const qty = new Map();
  for (const { id, num } of tracker.slots.values()) qty.set(id, (qty.get(id) || 0) + num);
  for (const m of [tracker.session.loot, tracker.session.cost]) for (const id in m) if (!qty.has(+id)) qty.set(+id, Math.abs(m[id]));
  const out = [];
  for (const [id, n] of qty) {
    if (id === FE_ID || !tracker.visible(id)) continue;
    const p = prices.get(id);
    if (p.source === 'manuel' || p.source === 'fe') continue;
    const missing = p.source === 'inconnu' || !p.price;
    const stale = !missing && p.ts && Date.now() - p.ts > STALE;
    if (!missing && !stale) continue;
    const it = items.get(id);
    if (/^Bound /i.test(it.name)) continue; // objets liés : impossibles à échanger, donc pas de prix
    out.push({ id, name: it.name, img: it.img, qty: n, price: p.price, ts: p.ts || null, missing, weight: missing ? 1e12 + n : n * p.price });
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, 15);
});

// Nom donné par le joueur à un objet non identifié (gardé sur ce PC).
ipcMain.handle('setItemName', (_e, id, name) => {
  meta.data.itemNames = meta.data.itemNames || {};
  name = typeof name === 'string' ? name.trim().slice(0, 80) : '';
  if (name) meta.data.itemNames[+id] = name; else delete meta.data.itemNames[+id];
  meta.save();
  items.custom = meta.data.itemNames;
  broadcast();
});
ipcMain.handle('setManualPrice', (_e, id, price) => { prices.setManual(id, price); broadcast(); });
ipcMain.handle('listReports', () => listReports());
ipcMain.handle('getHeroes', () => HEROES);
// Équipement pour l'onglet Stats : chaque emplacement avec sa pièce (nom du légendaire si c'en est un) et ses
// affixes écrits en clair grâce à la table tirée de tlidb (les fourchettes remplacées par les valeurs de la pièce).
let GEAR_AFFIXES = null;
function gearAffixText(id, args) {
  if (!GEAR_AFFIXES) { try { GEAR_AFFIXES = require('../data/gear_affixes.json').affixes; } catch { GEAR_AFFIXES = {}; } }
  const a = GEAR_AFFIXES[id];
  if (!a) return { text: null, id };
  const fmt = (v) => String(Math.round(v * 100) / 100);
  const RANGE = /\((-?[\d.]+)\s*[–-]\s*(-?[\d.]+)\)/g;
  const ranges = (a.t.match(RANGE) || []).length;
  let k = 0, text;
  if (!ranges) {
    text = a.t; // valeurs fixes, déjà dans le texte
  } else if (args.length > ranges) {
    // Le jeu donne aussi une valeur pour les nombres fixes du texte, dans un ordre qui n'est pas celui de la
    // phrase (« +(7–8)% … per 10 Dexterity » -> [10, 7]). Les valeurs égales à un nombre fixe du texte lui
    // reviennent ; les autres remplissent les fourchettes. S'il n'en reste pas, la fourchette reste affichée.
    const fixed = (a.t.replace(RANGE, ' ').match(/\d+(?:\.\d+)?/g) || []).map(Number);
    const rest = args.slice();
    for (const f of fixed) { const i = rest.findIndex((v) => Math.abs(v - f) < 1e-9); if (i >= 0) rest.splice(i, 1); }
    text = a.t.replace(RANGE, (all) => (k < rest.length ? fmt(rest[k++]) : all));
  } else {
    // Une valeur par fourchette ; deux fourchettes identiques (« +(13–17)% … / +(13–17)% Minion … ») ont la même valeur.
    const seen = {};
    text = a.t.replace(RANGE, (all) => {
      if (k < args.length) return (seen[all] = fmt(args[k++]));
      return seen[all] != null ? seen[all] : all;
    });
  }
  return { text, tier: a.tier != null ? a.tier : null };
}
const GEAR_ORDER = [1, 4, 9, 10, 8, 5, 6, 7, 2, 3]; // casque, torse, gants, bottes, ceinture, collier, bagues, armes
function statsGearView(g) {
  if (!g) return null;
  const SEC = { BaseAttrAffix: 'base', FixedBaseAffix: 'base', BaseAffix: 'base', Prefix: 'prefix', Suffix: 'suffix' };
  return GEAR_ORDER.filter((s) => g.slots[s]).map((slot) => {
    const uid = g.slots[slot], it = g.items[uid];
    const baseId = +String(uid).split('_')[0];
    if (!it) return { slot, base: baseId, known: false };
    const uniq = it.unique ? items.get(it.unique) : null;
    const affixes = it.affixes.map((a) => ({ sec: SEC[a.sec] || 'other', ...gearAffixText(a.id, a.args || []) }));
    return { slot, base: it.base, unique: it.unique || null, known: true, level: it.level, corroded: it.corroded, name: uniq && uniq.name && !/^#/.test(uniq.name) ? uniq.name : null, img: uniq ? uniq.img || null : null, affixes };
  });
}
ipcMain.handle('getStats', () => {
  // XP/h « session » : temps de la session de farm, ou, sans session, temps depuis l'ouverture de l'app.
  const now = Date.now();
  const sessMs = tracker.session.recording ? tracker.snapshot().session.realTimeMs : Math.max(0, now - tracker.session.startedAt);
  const sum = stats.summary(now, sessMs);
  // Compétences équipées, chaque sort avec ses soutiens : actifs 1 à 5 (soutiens N01 à N05), passifs
  // 1001 / 1007 / 1013 / 1019 (soutiens dans les 5 emplacements suivants).
  const KIND = { '辅助技能': 'support', '崇高辅助技能': 'noble', '华贵辅助技能': 'magnificent', '触媒技能': 'catalyst' };
  const sk = (id) => { const it = items.get(id); return { id, name: it.name, img: it.img || null, kind: KIND[it.type] || 'support' }; };
  const skills = [];
  const slots = (sum.loadout && sum.loadout.slots) || {};
  const groups = [...[1, 2, 3, 4, 5].map((n) => ({ kind: 'active', main: n, sup: [1, 2, 3, 4, 5].map((i) => n * 100 + i) })),
    ...[1001, 1007, 1013, 1019].map((n) => ({ kind: 'passive', main: n, sup: [1, 2, 3, 4, 5].map((i) => n + i) }))];
  for (const g of groups) {
    if (!slots[g.main]) continue;
    skills.push({ kind: g.kind, skill: sk(slots[g.main]), supports: g.sup.filter((s) => slots[s]).map((s) => sk(slots[s])) });
  }
  return { ...sum, skills, gear: statsGearView(sum.gear), heroName: sum.hero ? tracker.heroName(sum.hero) : null };
});
// ---------------- Mon perso → build, et comparaison avec la méta ----------------
// Emplacements du jeu (page -1) → emplacements d'un build.
const GAME_SLOT_TO_BUILD = { 1: 'helmet', 4: 'chest', 9: 'gloves', 10: 'boots', 8: 'belt', 5: 'necklace', 6: 'ring1', 7: 'ring2', 2: 'weapon1', 3: 'weapon2' };
// Ce que le log sait du perso connecté : classe, compétences (avec soutiens), équipement porté (avec affixes).
function currentCharacter() {
  const sum = stats.summary(Date.now(), 0);
  const slots = (sum.loadout && sum.loadout.slots) || {};
  const skill = (id) => { const s = buildData().skills.find((x) => x.itemId === id); return { id, skill: s ? s.slug : null }; };
  const groups = [...[1, 2, 3, 4, 5].map((n) => ({ kind: 'active', main: n, sup: [1, 2, 3, 4, 5].map((i) => n * 100 + i) })),
    ...[1001, 1007, 1013, 1019].map((n) => ({ kind: 'passive', main: n, sup: [1, 2, 3, 4, 5].map((i) => n + i) }))];
  const loadout = { active: [], passive: [] };
  for (const g of groups) {
    if (!slots[g.main]) continue;
    loadout[g.kind].push({ ...skill(slots[g.main]), supports: g.sup.filter((s) => slots[s]).map((s) => skill(slots[s])) });
  }
  const gear = {};
  for (const p of statsGearView(sum.gear) || []) {
    const key = GAME_SLOT_TO_BUILD[p.slot];
    if (!key || !p.known) continue;
    const txt = (sec) => p.affixes.filter((a) => a.sec === sec).map((a) => a.text);
    gear[key] = p.unique
      ? { rarity: 'legendary', id: p.unique, name: p.name || '', img: p.img, stats: p.affixes.map((a) => a.text) }
      : { rarity: 'rare', name: tr()('bf.rare'), base: '', implicit: txt('base'), prefixes: txt('prefix'), suffixes: txt('suffix') };
  }
  const heroId = sum.hero || tracker.heroId;
  const key = heroId != null ? ((meta.data.heroKeys || {})[heroId] || ((tracker.heroLookup && tracker.heroLookup(heroId)) || {}).key || '') : '';
  return { heroId, heroKey: key, heroName: heroId != null ? tracker.heroName(heroId) : null, loadout, gear,
    uniques: Object.values(gear).filter((g) => g.rarity === 'legendary').map((g) => g.id),
    skillIds: [...loadout.active, ...loadout.passive].flatMap((s) => [s.id, ...s.supports.map((x) => x.id)]).filter(Boolean) };
}
// « Créer un build depuis mon perso » : un build complet (classe, compétences, équipement) en un clic.
ipcMain.handle('buildFromChar', () => {
  const c = currentCharacter();
  if (!c.loadout.active.length && !Object.keys(c.gear).length) return { error: 'empty' };
  const legendary = Object.values(c.gear).filter((g) => g.rarity === 'legendary');
  const b = builds.save({
    title: `${tr()('bf.title')} — ${c.heroName || '?'} — ${new Date().toLocaleDateString(I18N.LOCALES[settings.lang] || 'en-US')}`,
    heroKey: c.heroKey, description: tr()('bf.desc'),
    steps: [{ title: tr()('bf.step'), notes: '', items: [
      ...legendary.map((g) => ({ id: g.id, qty: 1, priority: 'core', note: '' })),
      ...c.skillIds.map((id) => ({ id, qty: 1, priority: 'core', note: '' })),
    ].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i) }],
    loadout: c.loadout, gear: c.gear,
    progress: { owned: Object.fromEntries([...legendary.map((g) => g.id), ...c.skillIds].map((id) => [id, true])) },
  });
  return { id: b.id };
});
// Méta la plus utile pour comparer : classement global de la saison en cours, même mode (normal / Hardcore).
async function bestMetaKey() {
  let remote = [];
  try { remote = (await community.metaIndex()).snapshots || []; } catch { /* hors ligne */ }
  const hc = isHardcoreSeason(tracker.seasonId);
  const sameMode = remote.filter((r) => (r.season % 100 === 31) === hc);
  const pool = sameMode.length ? sameMode : remote;
  if (pool.length) {
    const top = Math.max(...pool.map((r) => Math.floor(r.season / 100)));
    const cur = pool.filter((r) => Math.floor(r.season / 100) === top);
    const pick = cur.find((r) => r.server === 'global') || cur.sort((a, b) => (b.capturedAt || 0) - (a.capturedAt || 0))[0];
    return `r:${pick.server}|${pick.season}|${pick.mode}`;
  }
  return null; // classements de ce PC (metaSource prend le plus complet)
}
// « Mon perso face à la méta » : légendaires et compétences des meilleurs joueurs de ta classe, ce que tu as déjà,
// ce qui te manque avec son prix, et un ordre d'achat (le plus joué par FE dépensé d'abord).
ipcMain.handle('metaCompare', async () => {
  const c = currentCharacter();
  if (c.heroId == null) return { error: 'nohero' };
  const src = await metaSource(await bestMetaKey());
  const d = src && src.detail(c.heroId, 100);
  if (!d || !d.sample) return { error: 'nometa', heroName: c.heroName };
  const mine = new Set([...c.uniques, ...c.skillIds]);
  const ownedSkills = readOwnedSkills();
  const view = (kind) => (r) => {
    const it = items.get(r.id);
    const have = mine.has(r.id);
    const owned = have || tracker.bagQty(r.id) > 0 || (kind !== 'unique' && ownedSkills.has(r.id));
    return { id: r.id, kind, name: it.name, img: it.img, pct: r.pct, price: prices.value(r.id), equipped: have, owned };
  };
  const uniques = d.uniques.slice(0, 25).map(view('unique'));
  const skills = d.skills.slice(0, 15).map(view('skill'));
  const supports = d.supports.slice(0, 25).map(view('support'));
  // Ordre d'achat : objets portés par au moins 25 % des meilleurs, pas encore à toi, du plus rentable au moins rentable.
  const missing = [...uniques, ...skills, ...supports].filter((x) => !x.owned && x.pct >= 0.25);
  const score = (x) => x.pct / Math.max(1, x.price || 1);
  let total = 0;
  const path_ = missing.sort((a, b) => score(b) - score(a)).map((x) => { total += x.price || 0; return { ...x, cumul: total }; });
  return {
    heroName: c.heroName, heroKey: c.heroKey, sample: d.sample, file: src.info,
    uniques, skills, supports, path: path_, myUniques: c.uniques.length, matchUniques: uniques.filter((x) => x.equipped).length,
  };
});
// Liens externes autorisés : uniquement les pages de classe tlidb.
const SUPPORT_URL = 'https://buymeacoffee.com/snoopiisz';
const DISCORD_URL = 'https://discord.gg/QCX2XN6BCp'; // serveur Discord TLI Companion (invitation permanente)
ipcMain.handle('openExternal', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\/tlidb\.com\/en\/[\w-]+$/.test(url)) shell.openExternal(url);
});
// Page de soutien du projet (lien fixe, jamais fourni par la page).
ipcMain.handle('openSupport', () => shell.openExternal(SUPPORT_URL));
ipcMain.handle('openDiscord', () => shell.openExternal(DISCORD_URL));
ipcMain.handle('searchItems', (_e, q) => (q ? items.search(q, 40) : []).map((id) => ({ id, ...items.get(id), price: prices.value(id) })));
ipcMain.handle('listBuilds', () => builds.list().map((b) => ({
  id: b.id, title: b.title, heroKey: b.heroKey, steps: b.steps.length, updatedAt: b.updatedAt,
  trees: ((b.talents && b.talents.trees) || []).filter(Boolean),
  points: Object.values((b.talents && b.talents.nodes) || {}).reduce((n, o) => n + Object.values(o).reduce((a, v) => a + v, 0), 0),
  shared: b.shared, source: b.source, account: b.account || null, guide: b.guide || null, active: b.id === settings.activeBuild,
})));
ipcMain.handle('getBuild', (_e, id) => {
  const b = builds.get(id);
  if (!b) return null;
  // Emplacements de compétences avec noms, icônes et « possédée » (cache de compétences du jeu).
  const owned = readOwnedSkills();
  const view = (sl) => ({ ...skillView(sl), owned: !!sl.id && (owned.has(sl.id) || tracker.bagQty(sl.id) > 0) });
  const lo = b.loadout || { active: [], passive: [] };
  const loadout = {
    active: lo.active.map((sl) => ({ ...view(sl), supports: sl.supports.map(view) })),
    passive: lo.passive.map((sl) => ({ ...view(sl), supports: sl.supports.map(view) })),
  };
  // Budget du build au prix du jour : l'essentiel (objets « core ») et le build complet (options comprises).
  const budget = { core: 0, full: 0, unknown: 0 };
  const seen = new Set();
  for (const st of b.steps) for (const it of st.items) {
    if (seen.has(it.id)) continue;
    seen.add(it.id);
    const v = prices.value(it.id) * (it.qty || 1);
    if (!(v > 0)) budget.unknown++;
    budget.full += v;
    if (it.priority !== 'optional') budget.core += v;
  }
  return { build: b, advice: adviceFor(b, { ...tracker.snapshot() }), loadout, gear: gearView(b.gear), budget };
});
ipcMain.handle('saveBuild', (_e, b) => {
  const saved = builds.save(b);
  // Build envoyé sur le compte depuis l'app : la version du compte suit les modifications faites ici.
  if (saved.account && saved.account.origin === 'app' && accountOn()) pushAccountBuild(saved.id).then(broadcast, (e) => console.error('account build push:', e.message));
  broadcast();
  return saved;
});
ipcMain.handle('deleteBuild', (_e, id) => {
  builds.remove(id);
  if (settings.activeBuild === id) { settings.activeBuild = null; saveSettings(); }
  broadcast();
});
ipcMain.handle('setActiveBuild', (_e, id) => { settings.activeBuild = id || null; saveSettings(); broadcast(); });
// Étape où en est le joueur pour ce build (null : automatique).
ipcMain.handle('setBuildStage', (_e, id, stage) => {
  const b = builds.get(id);
  if (!b) return null;
  b.progress = b.progress || { owned: {} };
  b.progress.stage = Number.isInteger(stage) ? stage : null;
  builds.save(b);
  broadcast();
  return true;
});
ipcMain.handle('setOwned', (_e, id, itemId, owned) => {
  const b = builds.get(id);
  if (!b) return null;
  b.progress = b.progress || { owned: {} };
  if (owned) b.progress.owned[itemId] = true; else delete b.progress.owned[itemId];
  builds.save(b);
  broadcast();
  return true;
});
ipcMain.handle('shareBuild', async (_e, id) => {
  const b = builds.get(id);
  if (!b) throw new Error('build not found');
  const pub = publicBuild(b);
  for (const s of pub.steps) for (const it of s.items) { const info = items.get(it.id); it.name = info.name; it.img = info.img; }
  pub.loadout = {
    active: pub.loadout.active.map((sl) => ({ ...skillView(sl), supports: sl.supports.map(skillView) })),
    passive: pub.loadout.passive.map((sl) => ({ ...skillView(sl), supports: sl.supports.map(skillView) })),
  };
  pub.gear = gearView(pub.gear);
  const res = await community.shareBuild(pub);
  b.shared = { url: community.siteUrl(res.url), at: Date.now() };
  builds.save(b);
  return b.shared;
});
ipcMain.handle('unshareBuild', async (_e, id) => {
  await community.unshareBuild(id);
  const b = builds.get(id);
  if (b) { b.shared = null; builds.save(b); }
});
// Stratégies de farm (onglets Meilleur FE/h et Routes partagées) : lecture seule, chemins autorisés uniquement.
const SITE_GET = /^\/api\/(stats|strategies\/best|reports|reports\/[0-9a-f-]{36}|advice\/(tiers|forme|value|simulate|coach|drops)|prices\/movers|league|league\/challenge)(\?[\w=&%.\-|+,]*)?$/;
ipcMain.handle('siteGet', (_e, p) => {
  if (typeof p !== 'string' || !SITE_GET.test(p)) throw new Error('invalid path');
  return community._req('GET', withLeague(p), null, 'optional');
});
ipcMain.handle('leagueInfo', () => leaguesView());
ipcMain.handle('browseBuilds', (_e, f) => community.listBuilds(f && typeof f === 'object' ? f : { hero: f }));
ipcMain.handle('likeBuild', (_e, id) => community.likeBuild(id));
// Aperçu d'un build publié, sans l'importer.
ipcMain.handle('remoteBuild', (_e, id) => community.getBuild(id));
// Héros (traits), arbres de talents et compétences de la saison (tlidb.com, via scripts/buildsdata.js).
let buildDataCache = null;
const buildData = () => (buildDataCache = buildDataCache || loadJson(path.join(__dirname, '..', 'data', 'builddata.json'), { heroes: [], trees: [], skills: [] }));
// Nom et icône d'une compétence de build : la compétence tlidb si elle est connue, sinon l'objet de la base.
function skillView(sl) {
  const s = sl.skill && buildData().skills.find((x) => x.slug === sl.skill);
  const it = sl.id ? items.get(sl.id) : null;
  return { id: sl.id || null, skill: sl.skill || null, name: (s && s.name) || (it && it.name) || '?', img: (s && s.icon) || (it && it.img) || null };
}
// Équipement d'un build : les objets portent déjà nom, icône et stats ; un ancien emplacement (id seul) reprend ceux de la base.
function gearView(g) {
  const out = {};
  for (const [k, it] of Object.entries(g || {})) {
    if (!it.name && it.id) { const info = items.get(it.id); out[k] = { ...it, name: info.name, img: it.img || info.img }; } else out[k] = it;
    if (out[k].id) out[k].price = prices.value(out[k].id) || null;
  }
  return out;
}
// Équipement de la saison (tlidb.com, via scripts/geardata.js) : chargé à la demande (environ 1 Mo).
let gearDataCache = null;
ipcMain.handle('gearData', () => (gearDataCache = gearDataCache || loadJson(path.join(__dirname, '..', 'data', 'geardata.json'), { slots: {}, types: {} })));
ipcMain.handle('itemPrice', (_e, id) => (Number.isInteger(id) ? prices.value(id) || null : null));
ipcMain.handle('buildData', () => buildData());
// Copie un build du site dans « mes builds » (nouvel id, progression vide).
ipcMain.handle('importBuild', async (_e, remoteId) => {
  const { build, author, userId } = await community.getBuild(remoteId);
  if (userId && userId === settings.server.userId) {
    return builds.save(cleanBuild({ ...build, progress: { owned: {} }, shared: { url: community.siteUrl(`/b/${remoteId}`), at: Date.now() } }));
  }
  const copy = cleanBuild({ ...build, id: undefined, createdAt: Date.now(), progress: { owned: {} },
    source: { url: community.siteUrl(`/b/${remoteId}`), author } });
  return builds.save(copy);
});
// ---------- Builds du compte (enregistrés dans le TOB sur tlicompanion.com, ou envoyés d'ici) ----------
// Une copie locale garde le lien { id, updatedAt, origin } (builds.js) ; sa progression (objets cochés, étape) reste
// locale et survit aux mises à jour. Conversion des formats : openbuild.js.
const accountOn = () => !!(FEATURES.accounts && community.registered && settings.server.google);
const linkedBuild = (accountId) => builds.list().find((b) => (b.account && b.account.id === accountId) || b.id === accountId) || null;
// Build du serveur -> build de l'app, rangé dans la copie locale (même id) avec sa progression.
function storeAccountBuild(remote) {
  const local = linkedBuild(remote.id);
  const conv = OpenBuild.fromAccount(remote, { itemDb: items, stepTitle: tr()('ab.step') });
  const saved = builds.save({
    ...conv,
    id: local ? local.id : remote.id,
    title: remote.name || conv.title,
    createdAt: local ? local.createdAt : Date.now(),
    progress: local ? local.progress : { owned: {} },
    source: null,
    shared: local ? local.shared : null,
    account: { id: remote.id, updatedAt: remote.updatedAt, origin: remote.origin },
    // Build suivi depuis un guide du site : titre, auteur et lien vers le guide. followAt : dernier « Suivre dans
    // l'app » déjà pris en compte ici (voir syncAccountBuilds).
    guide: remote.guide ? { ...remote.guide, url: community.siteUrl(`/guides/${remote.guide.slug}`), followAt: local && local.guide ? local.guide.followAt : 0 } : null,
  });
  if (settings.activeBuild === saved.id) recapCache = { at: 0, key: '', value: null };
  return saved;
}
ipcMain.handle('accountBuilds', async () => {
  if (!accountOn()) return { signedIn: false, builds: [] };
  const r = await community.accountBuilds();
  const locals = builds.list();
  return {
    signedIn: true, max: r.max,
    builds: r.builds.map((b) => {
      const local = locals.find((l) => (l.account && l.account.id === b.id) || l.id === b.id) || null;
      return { ...b, heroKey: OpenBuild.heroKeyFromOpen({ name: b.hero }),
        local: local ? { id: local.id, active: local.id === settings.activeBuild, newer: !local.account || b.updatedAt > local.account.updatedAt } : null };
    }),
  };
});
ipcMain.handle('accountBuildPull', async (_e, id, follow) => {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw new Error('invalid id');
  const saved = storeAccountBuild(await community.accountBuild(id));
  if (follow) { settings.activeBuild = saved.id; saveSettings(); }
  broadcast();
  return { id: saved.id };
});
// Envoie un build de l'app sur le compte (le TOB pourra l'ouvrir). Un build venu du TOB ne repart pas d'ici :
// l'app n'en garde qu'une partie (voir openbuild.js), on écraserait le build complet.
async function pushAccountBuild(localId) {
  const b = builds.get(localId);
  if (!b) throw new Error('build not found');
  if (b.account && b.account.origin === 'tob') throw new Error('edit this build in TOB');
  const id = b.account ? b.account.id : b.id;
  const app = { ...publicBuild(b), id };
  const r = await community.putAccountBuild(id, { origin: 'app', name: b.title, app, build: OpenBuild.toOpen(b) });
  const cur = builds.get(localId) || b;
  builds.save({ ...cur, account: { id, updatedAt: r.updatedAt, origin: 'app' } });
  return { id, updatedAt: r.updatedAt };
}
ipcMain.handle('accountBuildPush', async (_e, localId) => { if (!accountOn()) throw new Error('sign in first'); const r = await pushAccountBuild(localId); broadcast(); return r; });
ipcMain.handle('accountBuildDelete', async (_e, id) => {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw new Error('invalid id');
  await community.deleteAccountBuild(id);
  const local = linkedBuild(id);
  if (local && local.account) builds.save({ ...local, account: null });
  broadcast();
});
// Ouvrir dans le TOB : le site charge le build du compte (le navigateur doit être connecté au même compte).
// Un build de l'app est d'abord envoyé (ou mis à jour) sur le compte.
ipcMain.handle('openInTob', async (_e, localId) => {
  const b = builds.get(localId);
  if (!b) throw new Error('build not found');
  let id = b.account ? b.account.id : null;
  if (!id || b.account.origin === 'app') { if (!accountOn()) throw new Error('sign in first'); id = (await pushAccountBuild(localId)).id; }
  shell.openExternal(community.siteUrl(`/builds/?account=${id}`));
  return { id };
});
// Mises à jour faites dans le TOB : les copies liées se mettent à jour d'elles-mêmes (20 s après le démarrage,
// toutes les 10 min et à l'ouverture de « Mes builds »).
let accountSyncing = null;
function syncAccountBuilds() {
  if (!accountOn()) return Promise.resolve(0);
  if (accountSyncing) return accountSyncing;
  accountSyncing = (async () => {
    let n = 0;
    try {
      const { builds: remote } = await community.accountBuilds();
      for (const r of remote) {
        const local = builds.list().find((l) => l.account && l.account.id === r.id);
        // « Suivre dans l'app » cliqué sur un guide du site depuis la dernière fois : le build arrive (ou se met à
        // jour) et devient le build suivi.
        const follow = !!(r.guide && r.guide.followAt > ((local && local.guide && local.guide.followAt) || 0));
        if (!follow && (!local || r.updatedAt <= local.account.updatedAt)) continue;
        const saved = storeAccountBuild(await community.accountBuild(r.id));
        if (follow) {
          builds.save({ ...saved, guide: { ...saved.guide, followAt: r.guide.followAt } });
          settings.activeBuild = saved.id; saveSettings();
          recapCache = { at: 0, key: '', value: null };
        }
        n++;
      }
    } catch (e) { console.error('account builds sync:', e.message); }
    if (n) broadcast();
    return n;
  })().finally(() => { accountSyncing = null; });
  return accountSyncing;
}
ipcMain.handle('syncAccountBuilds', () => syncAccountBuilds());
// Connexion avec Google (bêta) : le navigateur s'ouvre sur tlicompanion.com, l'app attend son jeton (10 min max).
// Un ancien pseudo de l'app est rattaché au compte Google, avec tout ce qu'il a partagé.
let googleLogin = null;
// Connexion avec Google ou avec Discord (provider 'discord') : même parcours, même compte.
ipcMain.handle('googleLogin', async (_e, provider) => {
  if (googleLogin) return googleLogin;
  googleLogin = (async () => {
    const { code, url } = await community.appLoginStart(provider === 'discord' ? 'discord' : 'google');
    shell.openExternal(community.siteUrl(url));
    for (let i = 0; i < 300; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      let r;
      try { r = await community.appLoginPoll(code); } catch (e) { if (/expired|410/.test(e.message)) throw new Error('expired'); continue; }
      if (r.pending) continue;
      Object.assign(settings.server, { token: r.token, userId: r.userId, name: r.name, google: true, named: r.named });
      saveSettings(); broadcast();
      charSent.clear(); scheduleCharUpload(3000); // persos du jeu sur ce compte (TOB : « Depuis l'app »)
      refreshBeta();
      return { name: r.name, named: r.named };
    }
    throw new Error('expired');
  })().finally(() => { googleLogin = null; });
  return googleLogin;
});
ipcMain.handle('accountLogout', async () => {
  if (settings.server.google) await community.logout().catch(() => {});
  Object.assign(settings.server, { token: null, userId: null, name: null, google: false, named: true });
  saveSettings(); broadcast();
  refreshBeta();
});
// Votes et commentaires (bêta).
const isKind = (k) => k === 'build' || k === 'report';
const isId = (v) => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v);
ipcMain.handle('vote', (_e, kind, id, value) => { if (!isKind(kind) || !isId(id)) throw new Error('invalid'); return community.vote(kind, id, value === 1 || value === -1 ? value : 0); });
ipcMain.handle('comments', (_e, kind, id) => { if (!isKind(kind) || !isId(id)) throw new Error('invalid'); return community.comments(kind, id); });
ipcMain.handle('commentPost', (_e, kind, id, body, parentId) => { if (!isKind(kind) || !isId(id)) throw new Error('invalid'); return community.commentPost(kind, id, String(body || '').slice(0, 1000), isId(parentId) ? parentId : null); });
ipcMain.handle('commentEdit', (_e, cid, body) => { if (!isId(cid)) throw new Error('invalid'); return community.commentEdit(cid, String(body || '').slice(0, 1000)); });
ipcMain.handle('commentDelete', (_e, cid) => { if (!isId(cid)) throw new Error('invalid'); return community.commentDelete(cid); });
ipcMain.handle('myOnlineBuilds', async () => (FEATURES.accounts && community.registered ? (await community.myContent()).builds : []));
ipcMain.handle('register', async (_e, name) => { const r = await community.register(name); broadcast(); return r; });
ipcMain.handle('shareReport', async (_e, id) => {
  const r = loadJson(reportPath(id), null);
  if (!r) throw new Error('session not found');
  if (r.hero) r.hero.name = tracker.heroName(r.hero.id); // nom donné à la classe depuis
  // Prix tapés à la main et loot ajouté à la main : jamais publiés (prix du marché seulement).
  const { prices: _p, shared: _s, ...payload } = publicView(r);
  const res = await community.share({ ...payload, prices: _p, league: reportLeague(r) }); // le serveur se fie d'abord à seasonId
  r.shared = { url: community.siteUrl(res.url), at: Date.now() };
  saveReport(r);
  return r.shared;
});
ipcMain.handle('unshareReport', async (_e, id) => {
  await community.unshare(id);
  const r = loadJson(reportPath(id), null);
  if (r) { delete r.shared; saveReport(r); }
});
ipcMain.handle('openSite', (_e, sitePath) => {
  // Uniquement des pages de notre serveur.
  const p = typeof sitePath === 'string' && /^\/[\w/?=&.%+-]*$/.test(sitePath) ? sitePath : '/';
  shell.openExternal(community.siteUrl(p));
});
// Nouveautés : notes des versions installées depuis la dernière ouverture (rien à la première installation).
ipcMain.handle('whatsNew', () => {
  const cur = app.getVersion();
  if (settings.lastSeenVersion === cur) return null;
  const log = loadJson(path.join(__dirname, '..', 'data', 'changelog.json'), { releases: [] });
  // Joueur déjà installé mais venant d'une version sans cette fenêtre : on montre au moins les notes de cette version.
  const from = settings.lastSeenVersion || null;
  // Sans version vue (mise à jour depuis 0.9.9 ou avant) : les deux dernières versions, pour ne rien rater.
  const upToCur = log.releases.filter((r) => verNum(r.version) <= verNum(cur));
  const releases = from ? upToCur.filter((r) => verNum(r.version) > verNum(from)) : upToCur.slice(0, 2);
  if (!releases.length) { settings.lastSeenVersion = cur; saveSettings(); return null; }
  return { version: cur, releases };
});
ipcMain.handle('getReport', (_e, id) => loadJson(reportPath(id), null));
// Void Charts déjà corrigés dans les sessions du joueur (le plus récent d'abord), pour préremplir une nouvelle route.
ipcMain.handle('voidChartHistory', () => {
  let files = [];
  try { files = fs.readdirSync(SESSIONS_DIR).filter((f) => f.endsWith('.json')); } catch { return []; }
  return files.map((f) => loadJson(path.join(SESSIONS_DIR, f), null))
    .filter((r) => r && r.voidChart && Object.keys(r.voidChart).length)
    .map((r) => ({ id: r.id, title: r.title || '', map: (r.strategy.maps[0] || {}).name || '', startedAt: r.startedAt,
      at: r.voidChartAt || r.voidChartChecked || r.endedAt || r.startedAt, voidChart: r.voidChart }))
    .sort((a, b) => b.at - a.at).slice(0, 40);
});
// Avis du joueur : on ne transmet que ces champs texte, bornés (la version part dans l'en-tête habituel).
ipcMain.handle('sendFeedback', async (_e, f) => {
  if (!f || typeof f !== 'object') return { ok: false, error: 'invalid' };
  const body = {
    type: ['bug', 'idea', 'question', 'other'].includes(f.type) ? f.type : 'other',
    message: String(f.message || '').slice(0, 2000),
    contact: String(f.contact || '').slice(0, 100),
    source: 'app', lang: I18N.LANGS[settings.lang] ? settings.lang : 'en',
  };
  try { await community.sendFeedback(body); return { ok: true }; }
  catch (e) { return { ok: false, error: String(e.message || e).slice(0, 200) }; }
});
// « Ton FE/h face à la communauté » sur la carte principale de la session (même région de balise et Timemark).
ipcMain.handle('compareStats', async (_e, id) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !r.strategy.maps[0]) return null;
  const m = /^(.*?)\s*Beacon\s*\(Timemark\s*(\d+)\)/i.exec(r.strategy.maps[0].name || '');
  const region = m ? m[1].trim() : r.strategy.maps[0].name;
  try {
    const c = await community.compareStats({ region, tier: m ? m[2] : '', league: reportLeague(r) });
    return { ...c, region, tier: m ? +m[2] : null, mine: r.totals.perHourReal };
  } catch { return null; }
});
// Coach de fin de session : repères de la communauté pour la stratégie de la session (même carte, Timemark, type),
// face aux chiffres de la session.
ipcMain.handle('coachStats', async (_e, id) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !r.strategy.maps[0] || !r.totals.runs) return null;
  const m = /^(.*?)\s*Beacon\s*\(Timemark\s*(\d+)\)/i.exec(r.strategy.maps[0].name || '');
  const region = m ? m[1].trim() : r.strategy.maps[0].name;
  const p = new URLSearchParams({ region: region || '', league: reportLeague(r) });
  if (m) p.set('tier', m[2]);
  if (r.strategyTag) p.set('tag', r.strategyTag);
  try {
    const coach = await community._req('GET', '/api/advice/coach?' + p.toString(), null, false);
    const t = r.totals;
    return {
      coach, region, tier: m ? +m[2] : null, tag: r.strategyTag || null,
      mine: {
        perHour: t.perHourReal, perMap: t.avgPerMap, mapMin: t.avgMapMs / 60000,
        efficiency: t.realMs ? t.mapMs / t.realMs : null, afkShare: t.realMs ? (t.afkMs || 0) / t.realMs : 0,
        costPerMap: t.runs ? -t.cost / t.runs : 0, items: (r.strategy.consumables || []).map((c) => c.id),
      },
    };
  } catch { return null; }
});
// Arbre du Void Chart de la saison (forme : tlidb.com), pour l'éditeur de la fiche de session.
let voidChartCache = null;
ipcMain.handle('voidChartData', () => (voidChartCache = voidChartCache || loadJson(path.join(__dirname, '..', 'data', 'voidchart.json'), { constellations: [] })));
// Nœuds du Void Chart cochés par le joueur : { constellation: [ids] }, bornés.
function cleanVoidChart(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [slug, ids] of Object.entries(v).slice(0, 40)) {
    if (!/^[A-Za-z_]{3,60}$/.test(slug) || !Array.isArray(ids)) continue;
    const list = [...new Set(ids.map((x) => Math.trunc(+x)).filter((x) => x > 0 && x < 1e7))].slice(0, 250);
    if (list.length) out[slug] = list;
  }
  return out;
}
// Export CSV (liste du loot d'une session) : le joueur choisit où l'enregistrer.
ipcMain.handle('saveCsv', async (e, name, content) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const safe = String(name || 'session').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
  const res = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), safe + '.csv'), filters: [{ name: 'CSV', extensions: ['csv'] }] });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, '\ufeff' + String(content)); // BOM : Excel lit bien les accents
  return res.filePath;
});
// Pactes de loot pour le partage d'une route. Connecté avec Google : la collection du compte (page Pactes du
// site) sert à pré-remplir la fenêtre, et les pactes choisis y sont ajoutés.
const signedInGoogle = () => FEATURES.accounts && community.registered && !!settings.server.google;
ipcMain.handle('lootPacts', async () => {
  let owned = [];
  if (signedInGoogle()) { try { owned = (await community.myPacts()).pacts || []; } catch { /* hors ligne */ } }
  return { list: LOOT_PACTS, last: settings.lastLootPacts || [], owned, signedIn: signedInGoogle(), accounts: FEATURES.accounts };
});
ipcMain.handle('addMyPacts', async (_e, picked) => {
  if (!signedInGoogle()) return false;
  const add = cleanLootPacts(picked);
  if (!add.length) return true;
  const cur = (await community.myPacts()).pacts || [];
  const byName = new Map(cur.map((p) => [p.name, p]));
  for (const p of add) byName.set(p.name, { name: p.name, level: p.level ?? (byName.get(p.name) || {}).level ?? null });
  await community.saveMyPacts([...byName.values()]);
  return true;
});
ipcMain.handle('updateReport', (_e, id, patch) => {
  const r = loadJson(reportPath(id), null);
  if (!r) return null;
  if (typeof patch.title === 'string') r.title = patch.title.slice(0, 120);
  if (typeof patch.notes === 'string') r.notes = patch.notes.slice(0, 4000);
  // Code du jeu (facultatif) que les autres joueurs pourront copier : texte sur une ligne.
  if (typeof patch.gameCode === 'string') r.gameCode = ((v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 4000))(patch.gameCode);
  if (patch.voidChart !== undefined) { r.voidChart = cleanVoidChart(patch.voidChart); r.voidChartAt = Date.now(); }
  if (patch.voidChartChecked === true) r.voidChartChecked = Date.now();
  // Pactes de loot : gardés aussi comme choix par défaut de la prochaine route.
  if (patch.lootPacts !== undefined) { r.lootPacts = cleanLootPacts(patch.lootPacts); r.lootPactsChecked = Date.now(); settings.lastLootPacts = r.lootPacts; saveSettings(); }
  if (typeof patch.strategyTag === 'string' && STRATEGY_TAGS.includes(patch.strategyTag)) r.strategyTag = patch.strategyTag;
  if (typeof patch.strategyTag === 'string' && r.statsSent) { r.statsSent = false; setImmediate(() => sendFarmStats(r)); }
  saveReport(r);
  return r;
});
// Prix d'un drop (cette session seulement) et loot ajouté à la main, dans une session enregistrée.
ipcMain.handle('reportPrice', (_e, id, itemId, price) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !setReportPrice(r, itemId, price)) return null;
  saveReport(r);
  return r;
});
ipcMain.handle('reportAddLoot', (_e, id, it) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !it || !items.known(+it.id)) return null;
  const known = items.get(+it.id);
  addReportLoot(r, { id: +it.id, name: known.name, img: known.img, qty: it.qty, price: it.price });
  saveReport(r);
  return r;
});
ipcMain.handle('reportRemoveLoot', (_e, id, key) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !removeReportLoot(r, key)) return null;
  saveReport(r);
  return r;
});
// Prix d'un objet pour la session de farm en cours seulement.
ipcMain.handle('sessionPrice', (_e, itemId, price) => { tracker.setSessionPrice(itemId, price); saveLiveSession(); broadcast(); });
ipcMain.handle('unpricedLoot', () => tracker.unpricedList());
ipcMain.handle('reportEditLoot', (_e, id, key, patch) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !editReportLoot(r, key, patch || {})) return null;
  saveReport(r);
  return r;
});
// Session en cours : objet ajouté à la main, et légendaire choisi parmi ceux de la base ramassée.
const LIVE_LOOT = {
  copy: (a) => tracker.setCopyPrice(a.key, a.price),
  add: (a) => tracker.addLoot(a), edit: (a) => tracker.editLoot(a.key, a), remove: (a) => tracker.removeLoot(a.key),
  choose: (a) => tracker.chooseLegend(a.key, a.id), dismiss: (a) => tracker.dismissGear(a.key), undo: (a) => tracker.undoGear(a.key),
};
ipcMain.handle('liveLoot', (_e, op, arg) => {
  if (!Object.hasOwn(LIVE_LOOT, op)) return false;
  const ok = LIVE_LOOT[op](arg || {});
  if (ok) { saveLiveSession(); broadcast(); }
  return ok;
});
// Ardoises de divinité (lignes aléatoires) : un prix par exemplaire, session en cours ou fiche enregistrée.
ipcMain.handle('slateCopies', (_e, itemId, reportId) => {
  if (!reportId) return tracker.copyList().filter((c) => c.id === +itemId).map((c) => ({ key: c.key, ts: c.ts, zone: c.zone, price: c.own ? c.price : null, sp: c.sp }));
  const r = loadJson(reportPath(reportId), null);
  const row = r && (r.loot || []).find((i) => i.id === +itemId && !i.added && !i.copy);
  return r ? reportCopies(r, itemId).map((c) => ({ key: c.key, ts: c.ts, zone: c.zone, price: c.price, sp: row && row.edited ? row.price : undefined })) : [];
});
ipcMain.handle('reportCopyPrice', (_e, id, key, price) => {
  const r = loadJson(reportPath(id), null);
  if (!r || !setReportCopyPrice(r, key, price)) return null;
  saveReport(r);
  return r;
});
ipcMain.handle('deleteReport', (_e, id) => { try { fs.unlinkSync(reportPath(id)); } catch { /* déjà supprimé */ } });
// Associe le numéro de héros du jeu à une classe/trait de la liste (ou à un nom libre).
ipcMain.handle('setHeroName', (_e, heroId, value) => {
  meta.data.heroKeys = meta.data.heroKeys || {};
  const h = HEROES.find((x) => x.key === value);
  const name = h ? `${h.hero} — ${h.trait}` : String(value || '').trim().slice(0, 60);
  if (name) meta.data.heroNames[heroId] = name; else delete meta.data.heroNames[heroId];
  if (h) meta.data.heroKeys[heroId] = h.key; else delete meta.data.heroKeys[heroId];
  meta.save(0);
  if (h) community.voteHero(heroId, h.key).catch(() => {}); // aide les autres joueurs à reconnaître ce numéro
  broadcast();
});

// ---------------- Méta (cache Hero Ranking du jeu) ----------------

let serverHeroMap = {};
async function syncHeroMap() {
  try { serverHeroMap = (await community.heroMap()).map || {}; } catch { /* hors ligne */ }
}
// Classe connue pour un numéro de héros : d'abord ce que j'ai choisi, sinon le vote de la communauté.
function heroKeyFor(heroId) {
  const local = (meta.data.heroKeys || {})[heroId];
  if (local) return { key: local, source: 'me' };
  const known = HEROES.find((h) => h.gameId === +heroId); // ids connus (déduits du Hero Ranking)
  if (known) return { key: known.key, source: 'known' };
  const s = serverHeroMap[heroId];
  return s ? { key: s.key, source: 'community', votes: s.total } : { key: null, source: null };
}
// ---- Sources de méta : 'l:<fichier local>' ou 'r:<serveur>|<saison>|<mode>' (serveur = 'global' pour tous) ----

// Serveur de jeu de chaque compte (un compte = une région), appris depuis UserData.
function rememberServer() {
  const cs = Meta.currentServer(status.logPath);
  if (!cs) return;
  const f = Meta.listRankingFiles(status.logPath).find((x) => x.charId === cs.charId);
  let account = f ? f.account : null;
  if (!account) {
    // Pas encore de classement pour ce perso : on cherche son dossier de compte.
    try {
      const root = path.join(status.logPath, '..', '..', '..', '..', 'Local', 'AccountCache');
      account = fs.readdirSync(root).find((a) => fs.existsSync(path.join(root, a, cs.charId))) || null;
    } catch { /* ignoré */ }
  }
  meta.data.accountServers = meta.data.accountServers || {};
  if (account && meta.data.accountServers[account] !== cs.server) { meta.data.accountServers[account] = cs.server; meta.save(0); }
}
const serverOf = (f) => (meta.data.accountServers || {})[f.account] || null;
const localFiles = () => Meta.listRankingFiles(status.logPath).map((f) => ({ ...f, server: serverOf(f) }));

const remoteCache = new Map(); // clé -> { at, snap }
async function remoteSnapshot(server, season, mode) {
  const k = `${server}|${season}|${mode}`;
  const hit = remoteCache.get(k);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.snap;
  const snap = await community.metaSnapshot(server, season, mode);
  remoteCache.set(k, { at: Date.now(), snap });
  return snap;
}
// Renvoie { info, overview(), detail(heroId, topN) } pour une source.
async function metaSource(key) {
  if (typeof key === 'string' && key.startsWith('r:')) {
    const [server, season, mode] = key.slice(2).split('|');
    const snap = await remoteSnapshot(server, +season, +mode);
    return {
      info: { key, remote: true, server, season: +season, mode: +mode, mtime: snap.capturedAt, uploads: snap.sources || 1 },
      overview: () => Meta.overviewFromSnapshot(snap),
      detail: (heroId) => Meta.detailFromSnapshot(snap, heroId),
      players: (heroId, opts) => community.metaPlayers(server, +season, +mode, heroId, opts),
    };
  }
  const files = localFiles();
  const f = files.find((x) => 'l:' + x.key === key) || files.slice().sort((a, b) => b.size - a.size)[0];
  if (!f) return null;
  return {
    info: { key: 'l:' + f.key, remote: false, server: f.server, season: f.season, mode: f.mode, mtime: f.mtime },
    overview: () => Meta.overview(f),
    detail: (heroId, topN) => Meta.classDetail(f, heroId, topN),
    players: async (heroId, opts) => Meta.classPlayers(f, heroId, opts),
  };
}
const named = (id) => { const it = items.get(id); return { id, name: it.name, img: it.img }; };

ipcMain.handle('metaFiles', async () => {
  rememberServer();
  const local = localFiles().map((f) => ({ key: 'l:' + f.key, remote: false, server: f.server, mode: f.mode, season: f.season, mtime: f.mtime, size: f.size }));
  let remote = [];
  try { remote = (await community.metaIndex()).snapshots.map((r) => ({ key: `r:${r.server}|${r.season}|${r.mode}`, remote: true, ...r, mtime: r.capturedAt })); }
  catch { /* hors ligne : seulement les données locales */ }
  return { local, remote };
});
ipcMain.handle('metaOverview', async (_e, key) => {
  const src = await metaSource(key);
  if (!src) return null;
  const o = src.overview();
  return { file: src.info, myHeroId: tracker.heroId, ...o, classes: Meta.withTiers(o.classes).map((c) => ({ ...c, ...heroKeyFor(c.heroId) })) };
});
ipcMain.handle('metaClass', async (_e, key, heroId, topN) => {
  const src = await metaSource(key);
  const d = src && src.detail(heroId, topN);
  if (!d) return null;
  const skills = readOwnedSkills();
  const enrich = (r) => ({ ...r, ...named(r.id), price: prices.value(r.id), owned: tracker.bagQty(r.id) > 0 || skills.has(r.id) });
  const gn = (cat) => (r) => ({ ...r, ...gameNamed(cat, r.id) });
  return { ...d, ...heroKeyFor(heroId), file: src.info,
    uniques: d.uniques.map(enrich), skills: d.skills.map(enrich), supports: d.supports.map(enrich),
    boards: d.boards.map(gn('boards')), talents: d.talents.map(gn('talents')), servants: (d.servants || []).map(gn('servants')) };
});

// Joueurs d'une classe, avec noms et icônes des compétences / légendaires.
ipcMain.handle('metaPlayers', async (_e, key, heroId, opts) => {
  const src = await metaSource(key);
  if (!src) return null;
  const r = await src.players(heroId, opts || {});
  const nm = (id) => { const it = items.get(id); return { id, name: it.name, img: it.img }; };
  return {
    total: r.total, sort: r.sort || (opts && opts.sort) || 'rank',
    players: r.players.map((p) => ({
      ...p,
      uniques: p.uniques.map(nm),
      active: p.active.map(([m, sup]) => ({ ...nm(m), supports: sup.map(nm) })),
      passive: p.passive.map(([m, sup]) => ({ ...nm(m), supports: sup.map(nm) })),
      boards: (p.boards || []).map((id) => gameNamed('boards', id)),
      talents: (p.talents || []).map((id) => gameNamed('talents', id)),
      servants: (p.servants || []).map((id) => gameNamed('servants', id)),
    })),
  };
});
// Copie le build d'un joueur du classement dans « mes builds ».
ipcMain.handle('metaPlayerBuild', (_e, player, heroId) => {
  const t = tr();
  const k = heroKeyFor(heroId).key;
  const skillItems = (list) => list.flatMap((sk) => [{ id: sk.id, qty: 1, priority: 'core', note: '' },
    ...sk.supports.map((x) => ({ id: x.id, qty: 1, priority: 'core', note: t('m.supportOf', { name: sk.name }) }))]);
  const steps = [
    { title: t('m.stepSkills'), notes: '', items: skillItems([...player.active, ...player.passive]) },
    { title: t('m.stepLegendaries'), notes: '', items: player.uniques.map((u) => ({ id: u.id, qty: 1, priority: 'core', note: '' })) },
  ].filter((st) => st.items.length);
  if (!steps.length) throw new Error('this player has no visible build');
  const slot = (sk) => ({ id: sk.id, supports: sk.supports.map((x) => x.id) });
  return builds.save({
    loadout: { active: player.active.map(slot), passive: player.passive.map(slot) },
    title: t('m.playerBuildTitle', { name: player.name || t('m.hiddenPlayer'), pos: player.pos }),
    heroKey: k || '',
    description: t('m.playerBuildDesc', { name: player.name || t('m.hiddenPlayer'), level: player.level, dps: Math.round(player.dps).toLocaleString('en-US') }),
    steps,
  });
});

// ---------------- Mises à jour automatiques ----------------
// L'installateur publié sur tlicompanion.com/download contient latest.yml : l'app vérifie au démarrage
// puis toutes les 4 h, télécharge en arrière-plan et propose de redémarrer pour installer.
let updateState = { state: 'idle' }; // idle | checking | downloading | ready | error
// Mise à jour obligatoire : le serveur annonce une version minimale (ou refuse cette version, HTTP 426).
let updateRequired = null;
const verNum = (v) => String(v || '0').split('.').map((x) => parseInt(x, 10) || 0).reduce((a, x) => a * 1000 + x, 0);
// Vérification manuelle (bouton des réglages) ou demandée par le serveur (réponse 426).
let lastForcedCheck = 0;
function checkUpdatesNow() {
  if (Date.now() - lastForcedCheck < 60000) return;
  lastForcedCheck = Date.now();
  checkMinVersion();
  if (app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR && updateState.state !== 'downloading' && updateState.state !== 'ready') {
    updateState = { state: 'checking' }; broadcast();
    autoUpdater.checkForUpdates().catch(() => { updateState = { state: 'idle' }; broadcast(); });
  }
}
community.onOutdated = checkUpdatesNow;

async function checkMinVersion() {
  try {
    const v = await community.version();
    updateRequired = v.minVersion && verNum(app.getVersion()) < verNum(v.minVersion) ? { min: v.minVersion, latest: v.version } : null;
    broadcast();
    // Version trop ancienne : on vérifie la mise à jour tout de suite plutôt qu'au prochain passage.
    if (updateRequired && updateState.state === 'ready') startSafeInstall();
    if (updateRequired && (updateState.state === 'idle' || updateState.state === 'uptodate') && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR) autoUpdater.checkForUpdates().catch(() => {});
  } catch { /* hors ligne */ }
}
// ---------------- Installation automatique des mises à jour ----------------
// Une mise à jour téléchargée s'installe toute seule quand c'est sans gêne : pas de session de farm,
// pas dans une carte, et aucune activité dans le log depuis 2 min (ou tout de suite si elle est obligatoire).
// L'app redémarre en arrière-plan et revient dans le même état (fenêtres ouvertes ou non).
let safeInstallTimer = null;
function installUpdateNow() {
  settings.restoreAfterUpdate = {
    dashboard: !!(dashboard && !dashboard.isDestroyed() && dashboard.isVisible()),
    overlay: !!(overlay && !overlay.isDestroyed() && overlay.isVisible()),
  };
  saveSettings();
  saveLiveSession(); // la session de farm en cours reprend après la mise à jour
  autoUpdater.quitAndInstall(true, true);
}
function safeToInstall() {
  if (tracker.session.recording || tracker.session.currentRun) return false;
  if (updateRequired) return true;
  return Date.now() - (tracker.session.lastActivity || 0) > 2 * 60000;
}
function startSafeInstall() {
  clearInterval(safeInstallTimer);
  safeInstallTimer = setInterval(() => {
    if (updateState.state === 'ready' && safeToInstall()) { clearInterval(safeInstallTimer); installUpdateNow(); }
  }, 30000);
}

// Canal de mise à jour : « beta » si le compte est bêta, que le joueur l'a demandé, et que beta.yml annonce une
// version plus récente que latest.yml ; sinon « latest » (une bêta x.y.z-beta.n passe ensuite à la publique x.y.z).
const semverCmp = (a, b) => {
  const [ma, pa] = String(a).split('-');
  const [mb, pb] = String(b).split('-');
  const d = verNum(ma) - verNum(mb);
  if (d) return d;
  if (!pa !== !pb) return pa ? -1 : 1; // 2.1.0-beta.1 < 2.1.0
  const n = (x) => +((/(\d+)$/.exec(x || '') || [0, 0])[1]);
  return n(pa) - n(pb);
};
async function applyUpdateChannel() {
  let want = 'latest';
  if (betaInfo.beta && settings.beta.updates === true) {
    try {
      const base = (process.env.TLI_UPDATE_URL || 'https://tlicompanion.com/download/').replace(/\/?$/, '/');
      const ver = async (f) => {
        const r = await fetch(base + f, { signal: AbortSignal.timeout(15000) });
        return r.ok ? (/^version:\s*['"]?([^\s'"]+)/m.exec(await r.text()) || [])[1] || null : null;
      };
      const [beta, latest] = await Promise.all([ver('beta.yml'), ver('latest.yml')]);
      if (beta && (!latest || semverCmp(beta, latest) > 0)) want = 'beta';
    } catch { /* hors ligne */ }
  }
  updateChannel = want;
  if (!updaterReady) return;
  autoUpdater.channel = want;
  autoUpdater.allowPrerelease = want === 'beta';
  autoUpdater.checkForUpdates().catch(() => {});
}

function setupUpdates() {
  // Version minimale : vérifiée aussi pour la version portable.
  checkMinVersion();
  setInterval(checkMinVersion, 15 * 60 * 1000);
  // Pas de mise à jour automatique pour la version portable ni en développement.
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableWebInstaller = true;
  // Canal « latest » pour tous ; les bêta-testeurs qui ont choisi « Mises à jour bêta » suivent beta.yml tant
  // qu'elle est plus récente que la version publique (voir applyUpdateChannel). Jamais de retour en arrière.
  autoUpdater.channel = 'latest';
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  updaterReady = true;
  // Tests : TLI_UPDATE_URL pointe vers un serveur local au lieu de tlicompanion.com.
  if (process.env.TLI_UPDATE_URL) autoUpdater.setFeedURL({ provider: 'generic', url: process.env.TLI_UPDATE_URL });
  autoUpdater.logger = { info: (m) => console.log('[maj]', m), warn: (m) => console.log('[maj]', m), error: (m) => console.log('[maj] erreur', m), debug: () => {} };
  autoUpdater.on('checking-for-update', () => { updateState = { state: 'checking' }; });
  autoUpdater.on('update-available', (i) => { updateState = { state: 'downloading', version: i.version, percent: 0 }; broadcast(); });
  autoUpdater.on('update-not-available', () => { updateState = { state: 'uptodate', at: Date.now() }; broadcast(); });
  autoUpdater.on('download-progress', (p) => { updateState = { ...updateState, state: 'downloading', percent: Math.round(p.percent) }; broadcastThrottled(); });
  autoUpdater.on('update-downloaded', (i) => {
    updateState = { state: 'ready', version: i.version }; broadcast();
    // Installée toute seule au bon moment (voir installWhenSafe), plus vite si elle est obligatoire.
    startSafeInstall();
  });
  autoUpdater.on('error', (e) => { updateState = { state: 'error', message: String(e && e.message || e).slice(0, 200) }; console.error('Mise à jour :', updateState.message); });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 15 * 60 * 1000); // toutes les 15 min : les mises à jour arrivent vite
}

// ---------------- Conseiller (IA, bientôt) ----------------
// Assemble le contexte qui sera envoyé à l'IA : classe, économie, méta de la classe, top joueurs.
async function advisorContextData() {
  const snap = tracker.snapshot();
  let meta = null, topPlayers = [];
  try {
    const { local } = { local: localFiles() };
    const myServer = (local.find((f) => f.server) || {}).server;
    let key = null;
    try {
      const idx = (await community.metaIndex()).snapshots;
      const r = idx.find((x) => x.server === myServer) || idx.find((x) => x.server === 'global');
      if (r) key = `r:${r.server}|${r.season}|${r.mode}`;
    } catch { /* hors ligne */ }
    if (!key && local.length) key = 'l:' + local.slice().sort((a, b) => b.size - a.size)[0].key;
    if (key && tracker.heroId) {
      const src = await metaSource(key);
      const ov = Meta.withTiers(src.overview().classes);
      const mine = ov.find((c) => c.heroId === tracker.heroId);
      const d = src.detail(tracker.heroId, 100);
      const nm = (r) => ({ ...r, name: items.get(r.id).name, price: prices.value(r.id) });
      if (mine && d) meta = { tier: mine.tier, rank: ov.slice().sort((a, b) => b.score - a.score).indexOf(mine) + 1, players: mine.players,
        uniques: d.uniques.map(nm), skills: d.skills.map(nm), supports: d.supports.map(nm) };
      const pl = await src.players(tracker.heroId, { sort: 'dps', limit: 10 });
      const named = (id) => ({ id, name: items.get(id).name });
      topPlayers = pl.players.map((p) => ({ ...p, uniques: p.uniques.map(named),
        active: p.active.map(([m, s]) => ({ name: items.get(m).name, supports: s.map(named) })),
        passive: p.passive.map(([m, s]) => ({ name: items.get(m).name, supports: s.map(named) })),
        talents: (p.talents || []).map((id) => gameNamed('talents', id)), servants: (p.servants || []).map((id) => gameNamed('servants', id)) }));
    }
  } catch (e) { console.error('Contexte conseiller :', e.message); }
  return buildAdvisorContext({
    lang: settings.lang,
    hero: snap.hero ? { id: snap.hero.id, key: snap.hero.key, name: snap.hero.name } : null,
    skillsOwned: [...readOwnedSkills()].map((id) => items.get(id).name),
    feInBag: tracker.bagQty(FE_ID), bagValue: snap.netWorth, farmRate: farmRate(snap),
    sessions: listReports(), meta, topPlayers, priceOf: (id) => prices.value(id),
  });
}
ipcMain.handle('advisorContext', () => advisorContextData());

// Bêta privée de l'agent IA : débloquée en cliquant 7 fois sur le numéro de version.
// Clé API du joueur stockée à part (jamais dans settings.json ni envoyée à notre serveur).
const aiKey = AI.keyStore(path.join(userDir, 'ai-key.json'), safeStorage);
// Build bêta (version « x.y.z-beta.n ») : l'agent IA est activé d'office.
const IS_BETA_BUILD = /-beta/i.test(app.getVersion());
// Version publique : l'IA reste « bientôt disponible » (pas de déblocage caché).
const aiEnabled = () => IS_BETA_BUILD;
ipcMain.handle('aiStatus', async () => {
  const local = await AI.ollamaModels();
  let server = { enabled: false };
  try { server = await community.aiStatus(); } catch { /* hors ligne */ }
  return { beta: aiEnabled(), provider: settings.aiProvider || 'server', server, hasKey: aiKey.has(), model: settings.aiModel || AI.MODELS[0], models: AI.MODELS,
    ollama: { ...local, model: local.models.includes(settings.aiLocalModel) ? settings.aiLocalModel : (local.models.find((m) => m.startsWith('qwen2.5')) || local.models[0] || null), recommended: AI.OLLAMA_RECOMMENDED } };
});
ipcMain.handle('aiSetProvider', (_e, p) => { if (p === 'server' || p === 'ollama' || p === 'anthropic') { settings.aiProvider = p; saveSettings(); } });
ipcMain.handle('aiSetLocalModel', (_e, m) => { if (typeof m === 'string' && /^[\w.:/-]{1,80}$/.test(m)) { settings.aiLocalModel = m; saveSettings(); } });
ipcMain.handle('aiSetKey', (_e, key) => {
  key = typeof key === 'string' ? key.trim() : '';
  if (key && !/^sk-ant-[\w-]{20,}$/.test(key)) return { ok: false };
  aiKey.set(key);
  return { ok: true };
});
ipcMain.handle('aiSetModel', (_e, m) => { if (AI.MODELS.includes(m)) { settings.aiModel = m; saveSettings(); } });
ipcMain.handle('aiChat', async (_e, messages) => {
  if (!aiEnabled()) return { error: 'disabled' };
  const provider = settings.aiProvider || 'server';
  const local = provider === 'ollama';
  const key = provider === 'anthropic' ? aiKey.get() : null;
  if (provider === 'anthropic' && !key) return { error: 'nokey' };
  const clean = (Array.isArray(messages) ? messages : []).slice(-20)
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!clean.length || clean[clean.length - 1].role !== 'user') return { error: 'empty' };
  try {
    const context = await advisorContextData();
    const searchPrices = (q) => items.search(q, 10).map((id) => { const it = items.get(id); return { name: it.name, category: it.type || it.category || null, priceFE: prices.value(id) || null }; });
    if (provider === 'server') {
      try { return await community.aiChat({ lang: settings.lang, context, messages: clean }); }
      catch (e) { return { error: 'api', message: String(e.message || e).slice(0, 300) }; }
    }
    if (local) {
      const { up, models } = await AI.ollamaModels();
      if (!up) return { error: 'noollama' };
      const model = models.includes(settings.aiLocalModel) ? settings.aiLocalModel : (models.find((m) => m.startsWith('qwen2.5')) || models[0]);
      if (!model) return { error: 'nomodel' };
      return await AI.chatOllama({ model, lang: settings.lang, context, messages: clean, searchPrices });
    }
    return await AI.chat({ key, model: settings.aiModel, lang: settings.lang, context, messages: clean, searchPrices });
  } catch (e) { return { error: 'api', status: e.status || 0, message: String(e.message || e).slice(0, 300) }; }
});

// Envoi automatique : chaque classement nouveau ou mis à jour (avec serveur connu) est résumé et partagé.
let uploading = false;
async function uploadRankings() {
  if (uploading || !settings.shareMeta) return;
  uploading = true;
  try {
    rememberServer();
    meta.data.uploadedRankings = meta.data.uploadedRankings || {};
    for (const f of localFiles()) {
      if (!f.server || meta.data.uploadedRankings['v2:' + f.key] === f.mtime) continue;
      const snap = Meta.snapshot(f);
      const ids = new Set();
      for (const c of snap.classes) for (const k of ['uniques', 'skills', 'supports']) for (const [id] of c[k]) ids.add(id);
      const names = {};
      for (const id of ids) { const it = items.get(id); if (it.img || !it.name.startsWith('Item #')) names[id] = [it.name, it.img]; }
      await community.uploadMeta({ server: f.server, snapshot: snap, names });
      meta.data.uploadedRankings['v2:' + f.key] = f.mtime;
      meta.save();
      status.msgKey = 'msg.metaShared'; status.msgVars = { server: f.server };
    }
  } catch (e) { console.error('Envoi méta :', e.message); }
  uploading = false;
}

// Associe un numéro de classe à une classe de la liste (depuis l'onglet Méta).
ipcMain.handle('metaAssign', (_e, heroId, key) => {
  const h = HEROES.find((x) => x.key === key);
  meta.data.heroKeys = meta.data.heroKeys || {};
  if (h) { meta.data.heroKeys[heroId] = key; community.voteHero(heroId, key).catch(() => {}); }
  else delete meta.data.heroKeys[heroId];
  if (h && heroId === tracker.heroId) meta.data.heroNames[heroId] = `${h.hero} — ${h.trait}`;
  meta.save(0);
  broadcast();
});
// Crée un build à partir de ce que joue le top de la classe.
ipcMain.handle('metaBuild', async (_e, key, heroId, topN, threshold) => {
  const src = await metaSource(key);
  const d = src && src.detail(heroId, topN);
  if (!d) throw new Error('no ranking data');
  const f = src.info;
  const thr = Math.min(0.9, Math.max(0.05, +threshold || 0.3));
  const pick = (rows, max, minPct) => rows.filter((r) => r.pct >= minPct).slice(0, max);
  const t = tr();
  const item = (r, priority) => ({ id: r.id, qty: 1, priority, note: t('m.itemNote', { pct: Math.round(r.pct * 100), n: d.sample }) });
  const k = heroKeyFor(heroId).key;
  const h = HEROES.find((x) => x.key === k);
  const label = h ? h.trait : `#${heroId}`;
  const steps = [
    { title: t('m.stepSkills'), notes: '', items: [
      ...pick(d.skills, 3, thr).map((r) => item(r, 'core')),
      ...pick(d.supports, 12, thr).map((r) => item(r, 'core')),
    ] },
    { title: t('m.stepLegendaries'), notes: '', items: [
      ...pick(d.uniques, 10, thr).map((r) => item(r, 'core')),
      ...d.uniques.filter((r) => r.pct < thr && r.pct >= thr / 2).slice(0, 8).map((r) => item(r, 'optional')),
    ] },
  ].filter((s) => s.items.length);
  if (!steps.length) throw new Error('not enough data for this class');
  // Emplacements : les compétences principales les plus jouées, chacune avec les soutiens les plus fréquents.
  const mainSkills = pick(d.skills, 3, thr);
  const sups = pick(d.supports, 15, thr).map((r) => r.id);
  const loadout = { active: mainSkills.map((r, i) => ({ id: r.id, supports: i === 0 ? sups.slice(0, 5) : sups.slice(5 * i, 5 * i + 5) })), passive: [] };
  return builds.save({
    loadout,
    title: t('m.buildTitle', { name: label, n: d.sample }),
    heroKey: k || '',
    description: t('m.buildDesc', { n: d.sample, season: String(f.season).slice(0, 2), mode: f.mode,
      thr: Math.round(thr * 100), half: Math.round(thr * 50) }),
    steps,
  });
});
// Raccourcis globaux, modifiables dans Réglages. Clé = lettre du raccourci d'origine.
// Ctrl+Maj+U (« ultra ») par défaut : pas Ctrl+Maj+M, déjà pris par Discord pour couper le micro.
const SC_ACTIONS = {
  F: () => { if (overlay) setCollapsed(!settings.overlay.collapsed); },
  D: () => toggleDashboard(),
  P: () => { if (tracker.session.recording) { tracker.togglePause(); broadcast(); } },
  H: () => toggleOverlay(),
  L: () => setLocked(!settings.overlay.locked),
  G: () => setPopup(!settings.popup.enabled),
  U: () => { if (!overlay) createOverlay(); setUltra(!settings.overlay.ultra); },
  E: () => setHudEdit(!hudEdit), // Disposer le HUD
};
// Enregistre les raccourcis ; renvoie ceux refusés (déjà pris par un autre programme ou invalides).
function registerShortcuts() {
  globalShortcut.unregisterAll();
  const failed = [];
  for (const k of Object.keys(SC_ACTIONS)) {
    const acc = settings.shortcuts[k];
    if (!acc) continue;
    try { if (!globalShortcut.register(acc, SC_ACTIONS[k])) failed.push(k); } catch { failed.push(k); }
  }
  return failed;
}
function setShortcut({ key, acc } = {}) {
  if (!SC_ACTIONS[key]) return { error: 'bad' };
  acc = typeof acc === 'string' ? acc.trim() : '';
  if (acc && !/^((CommandOrControl|Alt|Shift)\+)*[A-Z0-9]$|^((CommandOrControl|Alt|Shift)\+)*F([1-9]|1[0-9]|2[0-4])$/.test(acc)) return { error: 'bad' };
  const dup = acc && Object.keys(SC_ACTIONS).find((k) => k !== key && settings.shortcuts[k] === acc);
  if (dup) return { error: 'dup', key: dup };
  const prev = settings.shortcuts[key];
  settings.shortcuts[key] = acc;
  if (registerShortcuts().includes(key)) { settings.shortcuts[key] = prev; registerShortcuts(); return { error: 'busy' }; }
  saveSettings(); buildTrayMenu(); broadcast();
  return { ok: true };
}

ipcMain.handle('action', async (_e, name, arg) => {
  switch (name) {
    case 'shortcut': return setShortcut(arg);
    case 'resetShortcuts': settings.shortcuts = { ...DEFAULTS.shortcuts }; registerShortcuts(); saveSettings(); buildTrayMenu(); broadcast(); break;
    case 'collapse': setCollapsed(arg ?? !settings.overlay.collapsed); break;
    // Menu ⋯ du widget réduit : la fenêtre grandit le temps qu'il est ouvert (0 = taille normale).
    // Bloc « Oasis stock » : saisie du besoin d'une commande (partagée widget / fenêtre détachée), hauteur du bloc
    // en mode réduit ou ultra, hauteur du contenu de la fenêtre détachée, détacher / rattacher.
    case 'sandNeed': tracker.setSandNeed(arg); break;
    case 'sandOcrOn': setSandOcr({ on: !!arg }); if (arg && !settings.sandOcr.zones.need) pickSandZones(); break;
    case 'sandOcrDismiss': setSandOcr({ dismissed: true }); break;
    case 'sandOcrPick': pickSandZones(); break;
    case 'sandOcrTest': return sandOcrReady() ? runSandOcr(null, true).then((r) => r && r.status) : null;
    case 'sandSpace': {
      const h = Math.max(0, Math.min(500, Math.round(+arg) || 0));
      if (h === sandSpace) break;
      sandSpace = h;
      resizeOverlay();
      break;
    }
    case 'sandDetach': setPaneDetached('sandgoods', arg === undefined ? !Hud.detachedIds(settings.hud).includes('sandgoods') : arg); break;
    // HUD modulable : détacher / rattacher un bloc ({ id, on }), hauteur du contenu d'une fenêtre ({ id, h }),
    // bloc qui a quelque chose à montrer ({ id, on }), mode « Disposer le HUD », tout remettre dans le widget.
    case 'paneDetach': if (arg && Hud.PANE[arg.id]) setPaneDetached(arg.id, !!arg.on); break;
    case 'paneFit': if (arg && Hud.PANE[arg.id]) fitPane(arg.id, Math.round(+arg.h) || 0); break;
    case 'paneVis': if (arg && Hud.PANE[arg.id]) setPaneVis(arg.id, !!arg.on); break;
    case 'hudEdit': setHudEdit(arg === undefined ? !hudEdit : !!arg); break;
    case 'hudAttachAll': attachAllPanes(); break; // garde l'ordre choisi
    // Ordre des blocs du widget (liste complète d'ids), ou ordre d'origine.
    case 'hudOrder': settings.hud.order = Hud.normalizeOrder(arg); saveSettings(); broadcast(); break;
    case 'hudOrderReset': delete settings.hud.order; saveSettings(); broadcast(); break;
    case 'menuSpace': {
      if (!overlay || overlay.isDestroyed() || !settings.overlay.collapsed) break;
      const size = widgetSize();
      const s = settings.overlay.scale;
      const h = Math.max(size.h, Math.min(400, +arg || 0));
      overlay.setResizable(true);
      overlay.setSize(Math.round(size.w * s), Math.round(h * s));
      overlay.setResizable(false);
      break;
    }
    case 'dashboard': openDashboard(typeof arg === 'string' ? arg : null); break;
    // Bouton du widget : ouvre la fenêtre principale, ou la cache si elle est déjà affichée.
    case 'dashboardToggle': toggleDashboard(); break;
    // Masquer le widget alors que la fenêtre principale est fermée : on la rouvre (sinon plus rien de visible).
    case 'hideOverlay': if (overlay) overlay.hide(); if (!dashboard) openDashboard('home'); broadcast(); break;
    case 'toggleOverlay': toggleOverlay(); break;

    case 'openOllama': shell.openExternal('https://ollama.com/download/windows'); break;
    case 'downloadUpdate': shell.openExternal(community.siteUrl('/download')); break;
    case 'checkUpdates': lastForcedCheck = 0; checkUpdatesNow(); break;
    case 'installUpdate': if (updateState.state === 'ready') setImmediate(installUpdateNow); break;
    case 'onboarded': settings.onboarded = true; saveSettings(); break;
    case 'seenVersion': settings.lastSeenVersion = app.getVersion(); saveSettings(); break;
    case 'shareFarmStats': settings.shareFarmStats = !!arg; saveSettings(); break;
    case 'farmStatsNotice': settings.farmStatsNotice = true; saveSettings(); break;
    case 'tipsSeen': settings.tipsSeen = Math.max(settings.tipsSeen || 0, +arg || 1); saveSettings(); break;
    case 'newSession': tracker.newSession(); break;
    case 'startFarm': beginFarm(); break;
    case 'stopFarm': { const id = stopFarm(arg || ''); broadcast(); return id; }
    // Widget : enregistrer la session et en relancer une tout de suite, ou l'effacer et repartir de zéro.
    case 'restartFarm': if (tracker.session.recording) { stopFarm('', false); beginFarm(); broadcast(); } break;
    case 'resetFarm': if (tracker.session.recording) { tracker.stopFarm(); saveLiveSession(); beginFarm(); broadcast(); } break;
    case 'mode': settings.mode = arg; saveSettings(); break;
    case 'timeMode': settings.timeMode = arg; saveSettings(); break;
    case 'countModeTime': settings.countModeTime = !!arg; saveSettings(); break;
    case 'shareMeta': settings.shareMeta = !!arg; saveSettings(); if (arg) uploadRankings(); break;
    case 'stockAlerts': settings.stockAlerts = !!arg; saveSettings(); break;
    case 'alertAt': if (arg && ALERT_AT_LIMITS[arg.key]) { const [lo, hi, def] = ALERT_AT_LIMITS[arg.key]; const v = Math.round(+arg.value); settings.alertAt = { ...(settings.alertAt || {}), [arg.key]: Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def }; saveSettings(); broadcast(); } break;
    case 'starAlerts': settings.starAlerts = !!arg; saveSettings(); break;
    case 'gliderAlerts': settings.gliderAlerts = !!arg; saveSettings(); break;
    // Minuteur Sandlord : démarrer / relancer, arrêter, durée (min), démarrage auto en quittant le Sandlord.
    case 'sandlordStart': if (!settings.sandlordTimer.off) setSandTimer(SandTimer.start(settings.sandlordTimer)); break;
    case 'sandlordStop': setSandTimer(SandTimer.stop(settings.sandlordTimer)); break;
    case 'sandlordMin': setSandTimer({ ...settings.sandlordTimer, min: SandTimer.clampMin(arg) }); break;
    case 'sandlordAuto': setSandTimer({ ...settings.sandlordTimer, auto: !!arg }); break;
    case 'sandlordDeploy': setSandTimer({ ...settings.sandlordTimer, deploy: !!arg }); break;
    // Pause / reprise (bouton du widget), fonction désactivée, mode « son seulement », rappel à 1 minute.
    case 'sandlordPause': setSandTimer(SandTimer.togglePause(settings.sandlordTimer)); break;
    case 'sandlordOff': setSandTimer(SandTimer.setOff(settings.sandlordTimer, !!arg)); break;
    case 'sandlordSoundOnly': setSandTimer({ ...settings.sandlordTimer, soundOnly: !!arg }); break;
    case 'sandlordRemind': setSandTimer({ ...settings.sandlordTimer, remind: !!arg }); break;
    case 'idleAlert': settings.idleAlert = !!arg; saveSettings(); break;
    case 'idleAlertSec': settings.idleAlertSec = Math.min(IDLE_SEC[1], Math.max(IDLE_SEC[0], Math.round(+arg) || 60)); saveSettings(); break;
    // Alerte de prix d'un objet : sous / au-dessus d'un prix (null = retirer l'alerte).
    case 'priceAlert': {
      const id = Math.trunc(+(arg && arg.id));
      if (!(id > 0)) break;
      const below = +arg.below > 0 ? +arg.below : null, above = +arg.above > 0 ? +arg.above : null;
      settings.priceAlerts = (settings.priceAlerts || []).filter((a) => a.id !== id);
      if (below || above) settings.priceAlerts.push({ id, below, above, firedAt: 0 });
      settings.priceAlerts = settings.priceAlerts.slice(-50);
      saveSettings(); broadcast(); checkPriceAlerts(); break;
    }
    case 'dealAlerts': settings.dealAlerts = !!arg; saveSettings(); break;
    case 'mapSummary': settings.mapSummary = !!arg; saveSettings(); break;
    // Page live : activer, et l'ouvrir au réseau local (téléphone). Nouvelle clé = les anciennes adresses ne marchent plus.
    case 'livePage': {
      const lp = settings.livePage;
      if (arg && 'enabled' in arg) lp.enabled = !!arg.enabled;
      if (arg && 'lan' in arg) lp.lan = !!arg.lan;
      if (arg && arg.newKey) lp.token = require('./livepage').newKey(); // clé courte (adresse et QR code du téléphone)
      saveSettings(); livePage.apply(); broadcast(); break;
    }
    case 'smartAlerts': settings.smartAlerts = !!arg; saveSettings(); break;
    case 'hcAlerts': settings.hcAlerts = !!arg; saveSettings(); break;
    // Ligue des données communautaires affichées ('' = automatique : celle du perso joué).
    case 'league': settings.league = typeof arg === 'string' && leagueInfo.leagues.some((l) => l.id === arg) ? arg : ''; saveSettings(); applyPlayLeague(); broadcast(); break;
    case 'farmDepth': if (['8-0', '8-1', '8-2', 'profound', 'deep'].includes(arg)) { settings.farmDepth = arg; saveSettings(); } break;
    // Objectifs de FE (onglet Objectifs) : liste bornée, texte court.
    case 'goals': settings.goals = (Array.isArray(arg) ? arg : []).slice(0, 20).map((g) => ({
      id: /^[\w-]{4,40}$/.test(g && g.id) ? g.id : require('crypto').randomUUID(),
      title: String((g && g.title) || '').slice(0, 80), target: Math.max(1, Math.min(1e9, +(g && g.target) || 0)),
      itemId: Number.isInteger(+(g && g.itemId)) && +g.itemId > 0 ? +g.itemId : null,
      createdAt: Number.isFinite(+(g && g.createdAt)) ? +g.createdAt : Date.now(),
    })).filter((g) => g.target > 0); saveSettings(); broadcast(); break;
    // Rareté d'un prisme ramassé, choisie dans le widget.
    case 'prismRarity': if (arg && arg.id) { tracker.setPrismRarity(+arg.id, !!arg.gold); saveLiveSession(); } break;
    case 'tartarusAlerts': settings.tartarusAlerts = !!arg; saveSettings(); break;
    case 'soundVolume': if (arg && SOUND_KEYS.includes(arg.key)) { settings.volumes[arg.key] = Math.min(100, Math.max(0, Math.round(+arg.v || 0))); saveSettings(); } break;
    case 'resetSound': if (SOUND_KEYS.includes(arg)) { settings.sounds[arg] = 'builtin'; saveSettings(); } break;
    case 'pickSound': {
      if (!SOUND_KEYS.includes(arg)) break;
      const r = await dialog.showOpenDialog(dashboard || overlay, { title: tr()('snd.pick'), properties: ['openFile'], filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'ogg', 'm4a'] }] });
      if (!r.canceled && r.filePaths[0]) { settings.sounds[arg] = 'file:' + r.filePaths[0]; saveSettings(); }
      break;
    }
    case 'testTartarus': { const kind = arg === 'full' ? 'full' : 'ready'; const n = kind === 'full' ? TARTARUS_MAX : TARTARUS_ENTRY;
      sendAlert({ kind: 'tartarus-' + kind, text: tr()('tart.' + kind, { n, max: TARTARUS_MAX }), level: kind === 'full' ? 1 : 5, qty: kind === 'full' ? 1 : 5 }); break; }
    case 'afterTax': settings.afterTax = !!arg; saveSettings(); broadcast(); break;
    case 'taxRate': settings.taxRate = Math.max(0, Math.min(50, +String(arg).replace(',', '.') || 0)); saveSettings(); broadcast(); break;
    case 'minLootValue': settings.minLootValue = Math.max(0, Math.min(1000, +String(arg).replace(',', '.') || 0)); saveSettings(); break;
    case 'maxLootValue': settings.maxLootValue = Math.max(0, Math.min(1e7, +String(arg).replace(',', '.') || 0)); saveSettings(); break;
    case 'testStockAlert': { const ids = Object.keys((meta.data.mapConsumables) || {}); const id = +(ids[0] || 0);
      const it = items.get(id); const a = { id, name: id ? it.name : 'Beacon', img: id ? it.img : null, qty: 5, level: 5 };
      const ovShown = overlay && !overlay.isDestroyed() && overlay.isVisible();
      if (ovShown) overlay.webContents.send('stockAlert', { ...a, sound: true });
      if (dashboard && !dashboard.isDestroyed()) dashboard.webContents.send('stockAlert', { ...a, sound: !ovShown }); break; }
    case 'opacity': settings.overlay.opacity = arg; saveSettings(); applyOpacity(); break;
    // Opacité du fond seulement : le texte reste net (0 = fond invisible).
    case 'bgOpacity': settings.overlay.bgOpacity = Math.min(1, Math.max(0, +arg || 0)); saveSettings(); broadcast(); break;
    case 'theme': settings.theme = THEMES.includes(arg) ? arg : 'registre'; saveSettings(); broadcast(); break;
    case 'skin': settings.overlay.skin = SKINS.includes(arg) ? arg : 'registre'; saveSettings(); broadcast(); break;
    case 'font': if (arg && typeof arg === 'object') { for (const k of ['text', 'title']) if (k in arg) settings.font[k] = cleanFont(arg[k]); saveSettings(); broadcast(); } break;
    case 'lang':
      settings.lang = I18N.LANGS[arg] ? arg : 'en'; saveSettings(); buildTrayMenu();
      if (dashboard && !dashboard.isDestroyed()) dashboard.setTitle(tr()('dash.windowTitle'));
      break;
    case 'scale': settings.overlay.scale = Math.min(SCALE_MAX, Math.max(SCALE_MIN, +arg || 1)); saveSettings(); setCollapsed(settings.overlay.collapsed); break;
    case 'resizeStart': startResize(); break;
    case 'resizeEnd': endResize(); break;
    case 'solid': settings.overlay.solid = !!arg; saveSettings(); applyOpacity(); break;
    case 'popup': setPopup(arg); break;
    case 'popupPlace': placePopup(true); break;
    case 'popupSize': {
      settings.popup.size = Math.min(2, Math.max(0.3, +arg || 1)); saveSettings();
      if (popupWin && !popupWin.isDestroyed()) {
        // Agrandi / réduit autour de son centre, pour qu'il reste au même endroit à l'écran.
        const [x, y] = popupWin.getPosition(), [w, h] = popupWin.getSize(), d = popupDims();
        popupWin.setBounds({ x: Math.round(x + (w - d.w) / 2), y: Math.round(y + (h - d.h) / 2), width: d.w, height: d.h });
      }
      broadcast(); break;
    }
    case 'popupGlow': settings.popup.glow = Math.min(1, Math.max(0, +arg)); saveSettings(); broadcast(); break;
    case 'popupRainbow': settings.popup.rainbow = !!arg; saveSettings(); broadcast(); break;
    case 'popupHold': settings.popup.hold = Math.min(15, Math.max(1, Math.round(+arg) || 5)); saveSettings(); broadcast(); break;
    case 'popupFly': settings.popup.fly = !!arg; saveSettings(); broadcast(); break;
    case 'popupColor': if (/^#[0-9a-f]{6}$/i.test(String(arg))) { settings.popup.color = String(arg).toLowerCase(); saveSettings(); broadcast(); } break;
    case 'popupPlaced': placePopup(false); break;
    case 'popupTest': {
      if (!popupWin) { setPopup(true); await new Promise((r) => setTimeout(r, 800)); }
      for (const [ms, v] of [[0, 0.2], [80, 0.15], [160, 0.3], [400, 2.4], [550, 0.1], [700, 1], [900, 6.1], [1100, 0.05], [1300, 3.2], [1800, 64], [2600, 48]]) setTimeout(() => popupWin && !popupWin.isDestroyed() && popupWin.webContents.send('gain', { value: v }), ms);
      break;
    }
    case 'keepItem': {
      const id = Math.trunc(+(arg && arg.id));
      if (!(id > 0)) break;
      const set = new Set(settings.keepItems || []);
      if (arg.keep) set.add(id); else set.delete(id);
      settings.keepItems = [...set].slice(0, 2000);
      saveSettings();
      break;
    }
    case 'unitPrice': case 'noFlash': case 'compact': case 'outline': case 'hc': settings.overlay[name] = !!arg; saveSettings(); broadcast(); break;
    case 'rateUnit': if (['min', 'hour', 'day'].includes(arg)) { settings.overlay.rateUnit = arg; saveSettings(); broadcast(); } break;
    case 'ultra': setUltra(arg); break;
    case 'ultraLines': {
      const keep = ULTRA_LINES.filter((k) => Array.isArray(arg) && arg.includes(k));
      settings.overlay.ultraLines = keep.length ? keep : ['map']; // au moins une ligne
      setCollapsed(settings.overlay.collapsed); // enregistre et ajuste la hauteur
      break;
    }
    case 'pause': tracker.togglePause(); broadcast(); break;
    case 'autoPause': settings.autoPause = !!arg; saveSettings(); break;
    case 'shareChars': settings.shareChars = !!arg; saveSettings(); if (settings.shareChars) scheduleCharUpload(2000); break;
    // Contenu du widget : arg = { key, show }.
    case 'widgetShow': {
      const KEYS = ['barPerHour', 'now', 'session', 'perHour', 'maps', 'avg', 'avgTime', 'cost', 'total', 'tartarus', 'sandlord', 'sandgoods', 'drops', 'identify'];
      if (!arg || !KEYS.includes(arg.key)) break;
      const hide = new Set(settings.overlay.hide || []);
      if (arg.show) hide.delete(arg.key); else hide.add(arg.key);
      settings.overlay.hide = [...hide]; saveSettings(); broadcast();
      break;
    }
    case 'widgetShowAll': settings.overlay.hide = []; saveSettings(); broadcast(); break;
    // Liste de drops du widget : 'recent' (derniers) ou 'value' (plus rentables de la session).
    case 'dropsSort': settings.overlay.dropsSort = ['value', 'map'].includes(arg) ? arg : 'recent'; saveSettings(); broadcast(); break;
    case 'lock': setLocked(arg === undefined ? !settings.overlay.locked : arg); break;
    case 'hubPatterns':
      settings.hubPatterns = String(arg).split(',').map((s) => s.trim()).filter(Boolean); saveSettings();
      break;
    case 'openLogDir': {
      // Ouvre le dossier où le jeu écrit (ou écrira) son log, pour aider le joueur.
      const dir = status.logPath ? path.dirname(status.logPath) : status.gameDir ? expectedLogDir(status.gameDir) : null;
      if (dir) shell.openPath(fs.existsSync(dir) ? dir : status.gameDir);
      break;
    }
    case 'pickLog': {
      const r = await dialog.showOpenDialog(dashboard || overlay, {
        title: tr()('dlg.pickLog'),
        properties: ['openFile'], filters: [{ name: 'Log', extensions: ['log'] }],
      });
      if (!r.canceled && r.filePaths[0]) { settings.logPath = r.filePaths[0]; saveSettings(); await startWatching(); }
      break;
    }
    case 'pickGame': {
      const r = await dialog.showOpenDialog(dashboard || overlay, { title: tr()('dlg.pickGame'), properties: ['openDirectory'] });
      if (r.canceled || !r.filePaths[0]) break;
      const dir = resolveGameDir(r.filePaths[0]);
      if (!dir) {
        await dialog.showMessageBox(dashboard || overlay, { type: 'warning', message: tr()('dlg.noGame'), detail: r.filePaths[0] });
        break;
      }
      // Le dossier du jeu remplace un fichier choisi avant : le log est retrouvé dedans à chaque lancement.
      settings.gameDir = dir; settings.logPath = null; saveSettings(); await startWatching();
      break;
    }
  }
  broadcast();
});

// Captures d'écran de contrôle (développement) : TLI_SHOT=<dossier> npm start
async function debugScreenshots(dir) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync(dir, { recursive: true });
  await wait(1500);
  // TLI_OVERLAY_EVAL : expression évaluée dans le widget avant sa capture (test d'un menu ouvert…).
  if (process.env.TLI_OVERLAY_EVAL) { console.log('OVERLAY_EVAL', JSON.stringify(await overlay.webContents.executeJavaScript(process.env.TLI_OVERLAY_EVAL))); await wait(400); }
  fs.writeFileSync(path.join(dir, 'overlay-expanded.png'), (await overlay.webContents.capturePage()).toPNG());
  setCollapsed(true); await wait(800);
  fs.writeFileSync(path.join(dir, 'overlay-collapsed.png'), (await overlay.webContents.capturePage()).toPNG());
  setCollapsed(false);
  openDashboard(); await wait(2500);
  fs.writeFileSync(path.join(dir, 'dashboard-live.png'), (await dashboard.webContents.capturePage()).toPNG());
  // TLI_DASH_EVAL : expression évaluée dans la fenêtre principale, puis captures (haut et bas de la page).
  if (process.env.TLI_DASH_EVAL) {
    console.log('DASH_EVAL', JSON.stringify(await dashboard.webContents.executeJavaScript(process.env.TLI_DASH_EVAL))); await wait(2000);
    for (const y of (process.env.TLI_SHOT_YS || '0,700,1400').split(',').map(Number)) {
      await dashboard.webContents.executeJavaScript(`document.querySelector('main').scrollTop = ${y}`); await wait(400);
      fs.writeFileSync(path.join(dir, `eval-${y}.png`), (await dashboard.webContents.capturePage()).toPNG());
    }
  }
  // TLI_TABS : liste d'onglets séparés par des virgules, une capture (haut de page) par onglet.
  if (process.env.TLI_TABS) {
    for (const name of process.env.TLI_TABS.split(',')) {
      await dashboard.webContents.executeJavaScript(`showTab(${JSON.stringify(name)}); document.querySelector('main').scrollTop = 0`); await wait(3000);
      fs.writeFileSync(path.join(dir, `tabs-${name}.png`), (await dashboard.webContents.capturePage()).toPNG());
    }
  }
  // TLI_TAB : capture d'un onglet précis (haut puis bas de la page).
  if (process.env.TLI_TAB) {
    await dashboard.webContents.executeJavaScript(`showTab(${JSON.stringify(process.env.TLI_TAB)})`); await wait(2000);
    fs.writeFileSync(path.join(dir, 'tab-top.png'), (await dashboard.webContents.capturePage()).toPNG());
    for (const y of [700, 1300, 1900]) {
      await dashboard.webContents.executeJavaScript(`document.querySelector('main').scrollTop = ${y}`); await wait(400);
      fs.writeFileSync(path.join(dir, `tab-${y}.png`), (await dashboard.webContents.capturePage()).toPNG());
    }
    await dashboard.webContents.executeJavaScript("document.querySelector('main').scrollTop = 99999"); await wait(500);
    fs.writeFileSync(path.join(dir, 'tab-bottom.png'), (await dashboard.webContents.capturePage()).toPNG());
  }
  await dashboard.webContents.executeJavaScript("showTab('runs')"); await wait(1200);
  fs.writeFileSync(path.join(dir, 'dashboard-runs.png'), (await dashboard.webContents.capturePage()).toPNG());
  if (tracker.session.recording) {
    stopFarm('Test simulation'); await wait(2000);
    fs.writeFileSync(path.join(dir, 'session-detail.png'), (await dashboard.webContents.capturePage()).toPNG());
    await dashboard.webContents.executeJavaScript("window.scrollTo(0,0); document.querySelector('main').scrollTop = 700");
    await wait(500);
    fs.writeFileSync(path.join(dir, 'session-detail-2.png'), (await dashboard.webContents.capturePage()).toPNG());
    if (process.env.TLI_SHARE_TEST) {
      await dashboard.webContents.executeJavaScript(`document.querySelector('main').scrollTop = 0;
        const n = document.getElementById('shName'); if (n) n.value = 'Testeur'; document.getElementById('shGo').click();`);
      await wait(3000);
      fs.writeFileSync(path.join(dir, 'session-shared.png'), (await dashboard.webContents.capturePage()).toPNG());
    }
    await dashboard.webContents.executeJavaScript("document.getElementById('dBack').click()"); await wait(800);
    fs.writeFileSync(path.join(dir, 'session-list.png'), (await dashboard.webContents.capturePage()).toPNG());
  }
  if (process.env.TLI_BUILD_TEST) {
    const shot = async (name) => fs.writeFileSync(path.join(dir, name), (await dashboard.webContents.capturePage()).toPNG());
    const b = builds.save({
      title: 'Frostbitten Heart — Forking Thunder', heroKey: 'frostbitten_heart',
      description: 'Demo build: lightning projectiles, cheap start then T7 farming.',
      steps: [
        { title: 'Starter', notes: 'Get the core skills first.', items: [
          { id: 7350, qty: 1 }, { id: 7136, qty: 1 }, { id: 5210, qty: 300, note: 'for crafting' }] },
        { title: 'T7 farming', notes: '', items: [
          { id: 210000, qty: 60 }, { id: 7136, qty: 3 }, { id: 5230, qty: 200, priority: 'optional' }] },
      ],
    });
    settings.activeBuild = b.id;
    broadcast();
    await dashboard.webContents.executeJavaScript("showTab('build')"); await wait(1200);
    await shot('build-list.png');
    await dashboard.webContents.executeJavaScript(`document.querySelector('#buildView tr.click').click()`); await wait(1500);
    await shot('build-detail.png');
    fs.writeFileSync(path.join(dir, 'overlay-advice.png'), (await overlay.webContents.capturePage()).toPNG());
    await dashboard.webContents.executeJavaScript("document.getElementById('bShare').click()"); await wait(800);
    await dashboard.webContents.executeJavaScript(`const n = document.getElementById('bName'); if (n) { n.value = 'Testeur'; document.getElementById('bNameGo').click(); }`); await wait(2500);
    await shot('build-shared.png');
    await dashboard.webContents.executeJavaScript("document.getElementById('bEdit').click()"); await wait(1000);
    await dashboard.webContents.executeJavaScript(`const i = document.querySelector('[data-search]'); i.value = 'thunder'; i.dispatchEvent(new Event('input'));`); await wait(1200);
    await shot('build-edit.png');
  }
  if (process.env.TLI_UPD_TEST) {
    // Simulation : mise à jour prête, installation remplacée par un message.
    autoUpdater.quitAndInstall = () => console.log('UPD installation lancée, état sauvé =', JSON.stringify(settings.restoreAfterUpdate));
    updateState = { state: 'ready', version: '9.9.9' }; broadcast(); await wait(1000);
    fs.writeFileSync(path.join(dir, 'overlay-update.png'), (await overlay.webContents.capturePage()).toPNG());
    tracker.session.lastActivity = Date.now();
    console.log('UPD actif il y a 0 s -> sûr ?', safeToInstall());
    tracker.session.lastActivity = Date.now() - 3 * 60000;
    console.log('UPD inactif 3 min au repaire -> sûr ?', safeToInstall());
    tracker.session.recording = true;
    console.log('UPD pendant une session de farm -> sûr ?', safeToInstall());
    tracker.session.recording = false;
    if (safeToInstall()) installUpdateNow();
  }
  if (process.env.TLI_AUTO_TEST) {
    // 4 cartes simulées sans « Démarrer » (2 min chacune) : le lot doit partir vers le serveur.
    const t0 = Date.now() - 12 * 60000;
    for (let i = 0; i < 4; i++) autoStatsAdd({ name: 'Thunder Wastes Beacon (Timemark 7)', startedAt: t0 + i * 180000, endedAt: t0 + i * 180000 + 120000, loot: { 100300: 40 }, cost: { 5001: -1 }, heroId: 8003 });
    const r = await autoStatsFlush();
    console.log('AUTO', JSON.stringify(r));
  }
  if (process.env.TLI_LOCK_TEST) {
    setLocked(true); await wait(900);
    fs.writeFileSync(path.join(dir, 'overlay-locked.png'), (await overlay.webContents.capturePage()).toPNG());
    console.log('LOCK verrouillé, déplaçable =', overlay.isMovable(), '| menu =', tray ? 'ok' : 'absent');
    setLocked(false); await wait(300);
    console.log('LOCK déverrouillé, déplaçable =', overlay.isMovable());
  }
  if (process.env.TLI_WIDGET_TEST) {
    // Simule des glisser du coin : plus large et plus haut, puis plus petit (le contenu ne doit pas changer d'échelle).
    const real = screen.getCursorScreenPoint.bind(screen);
    const drag = async (tx, ty, name) => {
      const start = real(); let dx = 0, dy = 0;
      screen.getCursorScreenPoint = () => ({ x: start.x + dx, y: start.y + dy });
      startResize();
      for (let i = 1; i <= 10; i++) { dx = (tx * i) / 10; dy = (ty * i) / 10; await wait(40); }
      endResize(); screen.getCursorScreenPoint = real; await wait(600);
      console.log('WIDGET', name, widgetSize(), overlay.getSize(), 'scale', settings.overlay.scale);
      fs.writeFileSync(path.join(dir, `widget-${name}.png`), (await overlay.webContents.capturePage()).toPNG());
    };
    await drag(120, 260, 'bigger');
    await drag(-200, -560, 'smaller');
    setCollapsed(true); await wait(500);
    fs.writeFileSync(path.join(dir, 'widget-collapsed.png'), (await overlay.webContents.capturePage()).toPNG());
    console.log('WIDGET collapsed', widgetSize(), overlay.getSize());
    setCollapsed(false);
    delete settings.overlay.w; delete settings.overlay.h; delete settings.overlay.cw; applyScale(settings.overlay.scale); saveSettings();
  }
  if (process.env.TLI_STOCK_TEST) {
    // Simule 3 ouvertures de carte : 10, 5 puis 1 balise restante.
    const id = 210000;
    for (const q of [10, 5, 1]) {
      tracker.bagQty = () => q;
      checkStock(id); await wait(900);
      fs.writeFileSync(path.join(dir, `stock-${q}.png`), (await overlay.webContents.capturePage()).toPNG());
    }
    fs.writeFileSync(path.join(dir, 'stock-dash.png'), (await dashboard.webContents.capturePage()).toPNG());
  }
  if (process.env.TLI_NOLOG) {
    settings.onboarded = true; broadcast();
    await dashboard.webContents.executeJavaScript("showTab('home')"); await wait(1500);
    fs.writeFileSync(path.join(dir, 'home-nolog.png'), (await dashboard.webContents.capturePage()).toPNG());
  }
  // Captures de contrôle : un onglet précis (TLI_TAB) et une expression à évaluer (TLI_EVAL), avec ou sans log.
  if (process.env.TLI_TAB || process.env.TLI_EVAL) {
    settings.onboarded = true; broadcast();
    if (process.env.TLI_TAB) {
      await dashboard.webContents.executeJavaScript(`showTab('${process.env.TLI_TAB}')`); await wait(1200);
      fs.writeFileSync(path.join(dir, `tab-${process.env.TLI_TAB}.png`), (await dashboard.webContents.capturePage()).toPNG());
    }
    if (process.env.TLI_EVAL) console.log('EVAL', JSON.stringify(await dashboard.webContents.executeJavaScript(process.env.TLI_EVAL)));
    if (process.env.TLI_EVAL) fs.writeFileSync(path.join(dir, 'after-eval.png'), (await dashboard.webContents.capturePage()).toPNG());
    // Popup des gains (test) : capture de sa fenêtre après l'expression évaluée.
    if (popupWin && !popupWin.isDestroyed()) {
      if (process.env.TLI_POPUP_EVAL) console.log('POPUP_EVAL', JSON.stringify(await popupWin.webContents.executeJavaScript(process.env.TLI_POPUP_EVAL)));
      fs.writeFileSync(path.join(dir, 'popup.png'), (await popupWin.webContents.capturePage()).toPNG());
    }
  }
  if (process.env.TLI_FARM_TEST) {
    const shot = async (name) => fs.writeFileSync(path.join(dir, name), (await dashboard.webContents.capturePage()).toPNG());
    settings.onboarded = true; beginFarm(); broadcast(); await wait(1200);
    await shot('farm-consent.png');
    fs.writeFileSync(path.join(dir, 'farm-consent-overlay.png'), (await overlay.webContents.capturePage()).toPNG());
    tracker.stopFarm(); broadcast();
    const id = require('crypto').randomUUID();
    saveReport({ version: 1, id, appVersion: app.getVersion(), title: '', startedAt: Date.now() - 3600000, endedAt: Date.now(), hero: null,
      totals: { profit: 1234, loot: 1500, cost: -266, other: 0, realMs: 3600000, mapMs: 3000000, runs: 18, perHourReal: 1234, perHourMap: 1480, avgPerMap: 68, avgMapMs: 160000 },
      strategy: { maps: [{ name: 'Thunder Wastes Beacon (Timemark 7)', runs: 18, profit: 1234, durationMs: 3000000, areaIds: {} }], consumables: [], modifiers: [] },
      loot: [], runs: [], prices: {}, context: farmContext() });
    openDashboard(`endsession:${id}`); await wait(1800);
    await shot('farm-end.png');
    await dashboard.webContents.executeJavaScript(`modal(''); openSession('${id}')`); await wait(2000);
    await shot('farm-compare.png');
    fs.unlinkSync(reportPath(id));
  }
  if (process.env.TLI_AI_TEST) {
    const shot = async (name) => fs.writeFileSync(path.join(dir, name), (await dashboard.webContents.capturePage()).toPNG());
    settings.betaAi = true; aiKey.set('');
    settings.onboarded = true; broadcast();
    await dashboard.webContents.executeJavaScript("showTab('advisor')"); await wait(1200);
    await shot('ai-key.png');
    aiKey.set('sk-ant-api03-fausse-cle-de-test-0000000000');
    await dashboard.webContents.executeJavaScript('showAdvisor()'); await wait(1000);
    const demo = '## Priorité\n- **Sceptre X** : 1 200 FE, utilisé par 64 % du top 100\n- Puis le *pacte* Y\n\n1. Farm 2 h\n2. Achète';
    await dashboard.webContents.executeJavaScript(`AIChat.messages = [{ role: 'user', content: 'What should I upgrade first?' }, { role: 'assistant', content: ${JSON.stringify(demo)}, meta: '512 tokens in / 120 out' }]; renderAiLog();`);
    await wait(400); await shot('ai-chat.png');
    await dashboard.webContents.executeJavaScript("aiSend('test')"); await wait(5000);
    await shot('ai-error.png');
    aiKey.set(''); settings.betaAi = false;
  }
  if (process.env.TLI_META_TEST) {
    const shot = async (name) => fs.writeFileSync(path.join(dir, name), (await dashboard.webContents.capturePage()).toPNG());
    await dashboard.webContents.executeJavaScript("showTab('meta')"); await wait(1500);
    await shot('meta-overview.png');
    // Vote de test : le numéro de la première classe -> une classe de la liste.
    await dashboard.webContents.executeJavaScript(`(document.querySelector('#metaView tr[data-hero="1001"]') || document.querySelector('#metaView tr[data-hero]')).click()`); await wait(1500);
    await shot('meta-class.png');
    await dashboard.webContents.executeJavaScript("document.querySelector('[data-view=players]').click()"); await wait(2500);
    await shot('meta-players.png');
    await dashboard.webContents.executeJavaScript("document.querySelector('#mPlayers tr[data-pl]').click()"); await wait(800);
    await shot('meta-player-open.png');
    await dashboard.webContents.executeJavaScript("showTab('home')"); await wait(2500);
    await shot('home-carousel.png');
    await dashboard.webContents.executeJavaScript("const b = document.getElementById('cDetails'); if (b) b.click()"); await wait(800);
    await shot('home-profile.png');
    await dashboard.webContents.executeJavaScript("const c = document.getElementById('pmClose'); if (c) c.click(); showTab('advisor')"); await wait(600);
    await shot('advisor.png');
    await dashboard.webContents.executeJavaScript("showTab('build')"); await wait(600);
    await shot('build-soon.png');
  }
  app.quit();
}

// ---------------- Démarrage ----------------

// Même identifiant que les raccourcis de l'installateur : icône correcte dans la barre des tâches et les notifications.
if (process.platform === 'win32') app.setAppUserModelId('local.tli.profit');

// Répare les raccourcis Bureau / menu Démarrer des anciennes versions : leur description mal encodée
// débordait sur l'emplacement de l'icône (raccourci blanc).
function repairShortcuts() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const exe = process.execPath;
  const links = [
    path.join(app.getPath('desktop'), 'TLI Companion.lnk'),
    path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'TLI Companion.lnk'),
  ];
  for (const lnk of links) {
    try {
      if (!fs.existsSync(lnk)) continue;
      const cur = shell.readShortcutLink(lnk);
      if (path.resolve(cur.target).toLowerCase() !== path.resolve(exe).toLowerCase()) continue;
      if (cur.icon && path.resolve(cur.icon).toLowerCase() === exe.toLowerCase() && (cur.description || '').length < 200) continue;
      shell.writeShortcutLink(lnk, 'update', { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0,
        description: 'TLI Companion', appUserModelId: 'local.tli.profit' });
    } catch (e) { console.error('Raccourci :', e.message); }
  }
}
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', openDashboard);
  app.whenReady().then(async () => {
    // Images intégrées à l'app (src/ui/icons/cache, voir scripts/bundleicons.js) : servies en local, sans téléchargement.
    // Les données gardent les adresses d'origine (routes partagées, stats) pour que le site les affiche aussi.
    const ICON_DIR = path.join(__dirname, 'ui', 'icons', 'cache');
    const { session, protocol, net } = require('electron');
    const crypto = require('crypto');
    protocol.handle('tliicon', (req) => {
      const name = path.basename(new URL(req.url).pathname);
      if (!/^[0-9a-f]{40}\.webp$/.test(name)) return new Response('', { status: 404 });
      return net.fetch(require('url').pathToFileURL(path.join(ICON_DIR, name)).href);
    });
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['https://cdn.tlidb.com/*', 'https://tlicompanion.com/icons/*'] }, (details, cb) => {
      const name = crypto.createHash('sha1').update(details.url).digest('hex') + '.webp';
      if (fs.existsSync(path.join(ICON_DIR, name))) cb({ redirectURL: `tliicon://cache/${name}` });
      else cb({});
    });
    repairShortcuts();
    renameStoredZones();
    // Nouvelle installation : pas de fenêtre « Nouveautés » (le guide de démarrage s'affiche à la place).
    if (!settings.lastSeenVersion && !settings.onboarded) { settings.lastSeenVersion = app.getVersion(); saveSettings(); }
    // La grande fenêtre s'ouvre au démarrage ; le widget (overlay) seulement à la demande.
    if (process.env.TLI_SHOT) createOverlay(); // captures de test
    createTray();
    // Redémarrage après une mise à jour automatique : on revient dans le même état, sans ouvrir de fenêtre en plus.
    const restore = settings.restoreAfterUpdate;
    if (restore) {
      delete settings.restoreAfterUpdate; saveSettings();
      if (restore.overlay) createOverlay();
      if (restore.dashboard || !restore.overlay) openDashboard('home');
    } else openDashboard('home');
    setupUpdates();
    refreshBeta(); // compte bêta ? (accès, captures, canal de mise à jour)
    registerShortcuts();
    if (settings.popup.enabled) createPopup();
    syncLeagues().then(syncServerPrices);
    setInterval(syncLeagues, 60 * 60000);
    syncHeroMap();
    setInterval(syncHeroMap, 30 * 60000);
    setTimeout(syncAccountBuilds, 20000);
    setInterval(syncAccountBuilds, 10 * 60000);
    setInterval(syncServerPrices, 5 * 60000);
    refreshFarmRate();
    await startWatching();
    uploadRankings();
    setInterval(uploadRankings, 60000);
    // Log pas encore trouvé (jeu pas lancé, « Enable Log » activé après coup…) : on réessaie toutes les 10 s.
    setInterval(() => { if (status.state === 'nolog') startWatching(); }, 10000);
    if (process.env.TLI_SHOT) debugScreenshots(process.env.TLI_SHOT);
  });
  app.on('window-all-closed', (e) => e.preventDefault()); // reste dans la barre des tâches
  app.on('will-quit', () => { if (sandOcr) sandOcr.dispose(); globalShortcut.unregisterAll(); prices.save(); meta.flush(); stats.store.flush(); charItems.flush(); });
}
