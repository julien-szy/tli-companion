// Reconstruit l'état du sac à partir des événements et attribue chaque variation :
//  - loot  : ramassé en carte (PickItems, PickItem, Push2, OpenRewardBox)
//  - cost  : consommé à l'ouverture d'une carte (Spv3Open : balises, compas, sondes...)
//  - other : tout le reste (hôtel des ventes, marchand, craft, loot au repaire...)
// Le mode « farm » ne compte que loot + cost ; le mode « tout » compte aussi other.
const { EventEmitter } = require('events');
// Marchandises de l'oasis (Sandlord) : compteur du jeu -> nom et image.
const SAND_GOODS = require('../data/sandlord_goods.json').goods;
const SAND_KEYS = new Set(SAND_GOODS.map((g) => g.key));

const LOOT_PROTOS = new Set(['PickItems', 'PickItem', 'Push2', 'OpenRewardBox']);
const COST_PROTOS = new Set(['Spv3Open']);
const IGNORED_PROTOS = new Set(['ResetItemsLayout']); // tri du sac : déplacements seulement
// Ramassage au sol : le jeu ne fait qu'ajouter. Si un emplacement y baisse ou change d'objet, c'est que notre
// image du sac était périmée (objet déplacé sans trace dans le log) : on ne compte pas de perte fantôme.
const PICK_PROTOS = new Set(['PickItems', 'PickItem']);
// Objets consommés au lancement d'une carte sans passer par l'ouverture de balise (Spv3Open) :
// Shackles de Tartarus (Darkiron, Mercury, Redgold). Toute sortie du sac compte comme un coût de carte,
// sauf une vente à l'hôtel des ventes (protocoles Xchg…).
const MAP_COST_IDS = new Set([10330, 10331, 10332]);

const BEACON_TYPE = '信标';
// Star Shards : un compteur par région (max 80). Régions connues d'avance, les autres sont apprises en jouant.
const STAR_PREFIX = 'SpAreaBossPoint_';
const STAR_MAX = 80;
const STAR_KNOWN = { SpAreaBossPoint_430127: 'Thunder Wastes' };
const NO_PROFIT_TYPES = new Set(['英雄追忆']); // souvenirs de héros : affixes aléatoires
const LEGEND_TYPE = '传奇装备';
// Prismes : un même objet existe en violet et en doré (prix ×50). Le log ne donne pas la rareté : le joueur la choisit
// dans le widget. Sans réponse, un prisme compte au prix des violets (prix « bas » envoyé par le serveur).
const PRISM_TYPE = '异度棱镜';
// Saison du perso (GetPlayerData) : 16 01 = saison 16 normale, 16 31 = saison 16 Hardcore.
const isHardcoreSeason = (id) => id != null && id % 100 === 31;
// Équipement ramassé : le log ne donne que sa base, la même pour la pièce rare et sa version légendaire.
// Quand le joueur regarde la pièce, le jeu calcule la comparaison et écrit « SetPlayerEquipment(BaseId, GoldId) » :
// GoldId = le légendaire (0 pour une pièce rare). On relie les deux s'ils arrivent moins de 30 min après.
const GEAR_HINT_MS = 30 * 60 * 1000;
// Pièce rare regardée deux fois de suite : le jeu répète la même annonce, sans dire de quelle pièce il s'agit.
const GEAR_REPEAT_MS = 10 * 1000;
const GEAR_PICKS_MAX = 200;
// Ardoises de divinité légendaires : base 26xxxx = 260000 + numéro du légendaire (261005 -> 1005).
const SLATE_BASE = 260000;
const { FE_ID: FE } = require('./parser'); // Flame Elementium : toujours compté, même sous le seuil
// Hors carte sans aucune activité dans le log pendant plus de 3 min = AFK.
const AFK_GAP_MS = 3 * 60 * 1000;
// Compteur de la saison Tartarus affiché en jeu (« 8/48 In Tartarus ») : 36 pour entrer, 48 au maximum.
const TARTARUS_KEY = 'Coin_828';
const TARTARUS_ENTRY = 36, TARTARUS_MAX = 48;
// Modes à part (mini-jeux, contenus de saison) : chacun a son chrono dans la session. Reconnus par le nom de
// zone ; toute autre sous-carte ouverte depuis une carte (Arcana…) compte aussi, sous son propre nom.
const MODES = [
  [/^Tartarus/, 'Tartarus'], [/^Vorax/, 'Vorax'], [/Aeterna/, 'Aeterna'], [/^Void Sea Terminal/, 'Void Sea Terminal'],
  [/Arcana/i, 'Arcana'], [/^Secret Realm/, 'Secret Realm'], [/Sandlord|Quicksand/, 'Sandlord'],
  [/^Rift of Dimensions/, 'Rift of Dimensions'], [/^Supreme Showdown/, 'Supreme Showdown'], [/^Fateful Contest/, 'Fateful Contest'],
];
function modeOf(zone, sub = false) {
  for (const [re, name] of MODES) if (re.test(zone || '')) return name;
  return sub && zone ? zone : null;
}

function addQty(obj, id, delta) {
  obj[id] = (obj[id] || 0) + delta;
  if (Math.abs(obj[id]) < 1e-9) delete obj[id];
}

// Clé d'une pièce ou d'une ligne ajoutée : l'heure d'abord, pour que l'ordre des clés soit celui des actions.
let keySeq = 0;
const newKey = () => Date.now().toString(36).padStart(9, '0') + (keySeq = (keySeq + 1) % 46656).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 6);
// Quantité et prix tapés par le joueur (null = pas une valeur utilisable).
function cleanLine(qty, price) {
  const q = Math.round(+qty), p = price == null || price === '' ? NaN : +price;
  return { qty: q >= 1 && q <= 1e9 ? q : null, price: Number.isFinite(p) && p >= 0 ? p : null };
}

class Tracker extends EventEmitter {
  constructor({ prices, items, settings, meta }) {
    super();
    this.prices = prices;
    this.items = items;
    this.settings = settings;
    // meta.data.affixDesc : id -> description ; meta.data.heroNames : heroId -> nom choisi
    this.meta = meta || { data: { affixDesc: {}, heroNames: {} }, save() {} };
    this.replay = false;
    this.resetBag();
    this.zone = { path: null, hub: true, since: Date.now() };
    this.pendingLevelPath = null;
    this.heroId = null;
    this.pendingNode = null; // nœud du Void Chart choisi avant d'ouvrir la carte
    this.newSession();
  }

  resetBag() {
    this.equipped = new Map(); // emplacement -> { base, gold }
    this.equipHints = new Map(); // base -> { gold, ts }
    this.slots = new Map();
    this.uidAt = new Map();      // emplacement -> { base, uid } des ardoises (écrit avant la ligne du sac)
    this.slatesOut = new Set();  // ardoises sorties du sac : leur retour n'est pas un nouveau drop
    this.snapshotReady = false;
    this.lastInitTs = 0;
    this.initPages = new Set();
    this.proto = null;
    this.starShards = {};         // Star Shards par région (clé du jeu -> valeur)
    this.sandGoods = {};          // stock de l'oasis (clé du jeu -> quantité)
    this.sandUi = { port: false, order: false, seq: this.sandUi ? this.sandUi.seq + 1 : 0 };
    // besoin d'une commande : tapé dans le widget (ou sa fenêtre détachée), src 'manual', ou lu à l'écran, src 'ocr'
    this.sandNeed = { key: null, qty: 0, src: null };
    this.sandRefresh = null; // « Refresh Orders » cliqué, reroll pas encore validé ({ dialog: fenêtre de confirmation vue })
    this.lastBeaconRegion = null; // région de la dernière balise utilisée (même hors session)
  }

  starRegion(key) { return ((this.meta.data.starRegions || {})[key]) || STAR_KNOWN[key] || null; }

  newSession({ recording = false } = {}) {
    if (this.session && this.session.currentRun) this._endRun(Date.now());
    this.session = {
      startedAt: Date.now(),
      recording,          // true = session de farm lancée avec le bouton Démarrer
      netWorthStart: this.snapshotReady ? this.netWorth() : null,
      runs: [],
      currentRun: null,
      pendingCost: {},
      loot: {}, cost: {}, other: {},
      feed: [],
      afkMs: 0,           // temps hors carte sans activité (pauses > 3 min)
      lastActivity: Date.now(),
      pausedMs: 0,        // temps de pause terminé (non compté dans le temps de session ni le FE/h)
      pausedAt: null,     // début de la pause en cours
      pauseAuto: false,   // pause mise automatiquement (AFK) : reprend dès la prochaine activité
      priceEdits: {},     // id -> prix choisi par le joueur pour les drops de cette session seulement
      gearPicks: [],      // équipement ramassé en carte, en attente de savoir si c'est un légendaire
      added: [],          // lignes ajoutées à la main hors carte (celles d'une carte sont dans run.added), voir _addLine
      prismPicks: [],     // prismes ramassés : { id, ts, gold: null | true | false } (rareté choisie par le joueur)
    };
    if (recording && this.zone && !this.zone.hub) this._startRun(this.zone.path, Date.now());
    this.emit('changed');
  }

  startFarm() { this.newSession({ recording: true }); }

  // Reprise d'une session de farm sauvegardée (app redémarrée : mise à jour, fermeture, plantage).
  // Le temps où l'app était fermée compte comme une pause. Si on n'est plus dans la carte en cours,
  // elle se termine à l'heure de la sauvegarde.
  restoreSession(saved, savedAt, now = Date.now()) {
    if (!saved || !saved.recording) return false;
    const s = { ...saved, feed: saved.feed || [], pendingCost: saved.pendingCost || {}, priceEdits: saved.priceEdits || {}, gearPicks: saved.gearPicks || [], added: saved.added || [], prismPicks: saved.prismPicks || [] };
    if (!s.pausedAt) s.pausedMs = (s.pausedMs || 0) + Math.max(0, now - savedAt);
    else if (s.pauseAuto) { s.pausedMs = (s.pausedMs || 0) + Math.max(0, now - s.pausedAt); s.pausedAt = null; s.pauseAuto = false; }
    s.lastActivity = now;
    this.session = s;
    this._fillCopies();
    const run = s.currentRun;
    // Chrono de la zone en cours : le temps app fermée n'y compte pas.
    if (run && run.segs && run.segSince != null) { this._segClock(run, Math.max(run.segSince, savedAt)); run.segSince = now; }
    if (run && (!this.zone || this.zone.hub || this.zone.path !== run.path)) {
      this._endRun(Math.max(run.startedAt, savedAt));
      // Dans une autre carte maintenant : elle compte comme une nouvelle carte.
      if (this.zone && !this.zone.hub) this._startRun(this.zone.path, now);
    }
    this.emit('changed');
    return true;
  }

  // ---------- Pause de la session de farm ----------
  // Pause manuelle (bouton, Ctrl+Maj+P) : reprend au bouton ou à l'entrée dans une carte.
  // Pause auto (3 min sans activité au repaire) : commence au dernier signe d'activité et reprend dès la suivante.
  pause(auto = false, at = Date.now()) {
    const s = this.session;
    if (!s || !s.recording || s.pausedAt) return;
    s.pausedAt = at; s.pauseAuto = auto;
    this.emit('changed');
  }
  resume(at = Date.now()) {
    const s = this.session;
    if (!s || !s.pausedAt) return;
    s.pausedMs += Math.max(0, at - s.pausedAt);
    // La pause compte aussi hors du temps de la carte en cours (et de sa zone en cours).
    const run = s.currentRun;
    if (run) {
      const from = Math.max(s.pausedAt, run.startedAt);
      run.pausedMs = (run.pausedMs || 0) + Math.max(0, at - from);
      if (run.segSince != null) run.segSince += Math.max(0, at - Math.max(s.pausedAt, run.segSince));
    }
    s.pausedAt = null; s.pauseAuto = false;
    this.emit('changed');
  }
  // Reprise au bouton = activité : sinon, au repaire après plus de 3 min de pause, la pause auto se remettait
  // aussitôt (calculée depuis la dernière activité d'avant la pause).
  togglePause() {
    const s = this.session;
    if (!s.pausedAt) return this.pause(false);
    const now = Date.now();
    this.resume(now);
    if (now > s.lastActivity) s.lastActivity = now;
  }
  pausedTotal(now = Date.now()) { const s = this.session; return s.pausedMs + (s.pausedAt ? Math.max(0, now - s.pausedAt) : 0); }
  autoPauseCheck(now = Date.now()) {
    const s = this.session;
    if (this.replay || this.settings.autoPause === false || !s.recording || s.pausedAt || s.currentRun || (this.zone && !this.zone.hub)) return;
    const since = Math.max(s.lastActivity, s.startedAt);
    if (now - since > AFK_GAP_MS) this.pause(true, since);
  }

  // Termine la session de farm et renvoie ses données brutes (voir report.js).
  stopFarm() {
    const s = this.session;
    const now = Date.now();
    if (s.currentRun) this._endRun(now);
    if (s.pausedAt) this.resume(now);
    const ended = { ...s, endedAt: now, netWorthEnd: this.snapshotReady ? this.netWorth() : null };
    this.newSession();
    return ended;
  }

  heroName(id = this.heroId) {
    if (id == null) return null;
    const auto = this.heroLookup ? this.heroLookup(id) : null;
    return this.meta.data.heroNames[id] || (auto && auto.name) || `Hero ${id}`;
  }

  // Légendaires portés repérés dans le log (ids d'objets).
  equippedIds() { return new Set([...this.equipped.values()].map((e) => e.gold).filter(Boolean)); }

  // Quantité d'un objet dans le sac (tous emplacements confondus).
  bagQty(id) {
    let n = 0;
    for (const s of this.slots.values()) if (s.id === id) n += s.num;
    return n;
  }

  // Valeur totale du sac au prix actuel.
  netWorth() {
    let v = 0;
    const own = new Map(); // ardoises avec leur propre prix
    for (const c of this.copies()) if (c.price != null && c.uid) own.set(c.uid, c);
    for (const { id, num, uid } of this.slots.values()) if (this.visible(id)) v += uid && own.has(uid) ? this.copyItem(own.get(uid)).unit : num * this.sellPrice(id);
    return v;
  }

  // Port et écran de commande. La demande d'une commande n'est pas écrite dans le log : le joueur la tape dans le
  // widget, à tout moment (la saisie ne dépend pas de la détection). Elle est gardée ici, partagée par le widget
  // et la fenêtre détachée, et effacée au reroll et à la fermeture de la commande (« seq » change alors), pour ne
  // jamais laisser un « assez » périmé.
  _sandClear() {
    this.sandUi.seq++;
    this.sandNeed = { key: null, qty: 0, src: null };
  }

  // Saisie du joueur : marchandise choisie (clé du jeu, ou null) et quantité demandée.
  setSandNeed(n) {
    const key = n && SAND_KEYS.has(n.key) ? n.key : null;
    const qty = key ? Math.max(0, Math.min(99999999999, Math.floor(+n.qty) || 0)) : 0;
    if (key === this.sandNeed.key && qty === this.sandNeed.qty && this.sandNeed.src === 'manual') return false;
    this.sandNeed = { key, qty, src: 'manual' };
    if (!this.replay) this.emit('changed');
    return true;
  }

  // Besoin lu à l'écran (option « Lire la commande à l'écran ») : la saisie du joueur prime. Une quantité tapée
  // n'est jamais remplacée ; une marchandise choisie à la main est gardée (la lecture ne donne que la quantité).
  // seq : commande pour laquelle la lecture a été lancée (ignorée si une autre commande s'est ouverte depuis).
  setSandNeedOcr(n, seq) {
    if (seq != null && seq !== this.sandUi.seq) return false;
    const cur = this.sandNeed;
    if (cur.src === 'manual' && cur.qty > 0) return false;
    const key = cur.src === 'manual' && cur.key ? cur.key : n && SAND_KEYS.has(n.key) ? n.key : null;
    const qty = Math.max(0, Math.min(99999999999, Math.floor(+(n && n.qty)) || 0));
    if (!key || !qty) return false;
    if (key === cur.key && qty === cur.qty && cur.src === 'ocr') return false;
    this.sandNeed = { key, qty, src: 'ocr' };
    if (!this.replay) this.emit('changed');
    return true;
  }

  _onSandUi(ev) {
    const ui = this.sandUi;
    // Lecture à l'écran (main.js) : « sandOrderShown » quand une commande vient de s'afficher (ouverte, ou reroll
    // validé), « sandRefresh » au clic sur « Refresh Orders ». Jamais sur du vieux log relu.
    const shown = (reason) => { if (!this.replay) this.emit('sandOrderShown', { reason, seq: ui.seq }); };
    if (ev.type === 'sandConfirm') {
      const r = this.sandRefresh;
      if (!r) return;
      if (ev.open) r.dialog = true;
      else if (r.dialog) { this.sandRefresh = null; shown('reroll'); }
      return;
    }
    if (ev.type === 'orderRefresh') {
      // « UIButton_Refresh » est un nom de bouton générique : on ne le compte qu'au Port.
      if (!(ui.port || ui.order)) return;
      this._sandClear();
      this.sandRefresh = { dialog: false, ts: ev.ts };
      if (!this.replay) this.emit('sandRefresh', { seq: ui.seq });
    } else {
      if (ui[ev.page] === ev.open) return;
      ui[ev.page] = ev.open;
      if (ev.page === 'order' && !ev.open) this._sandClear();
      else if (ev.page === 'port' && !ev.open) { if (ui.order) this._sandClear(); ui.order = false; this.sandRefresh = null; }
      if (ev.page === 'order' && ev.open) shown('open');
    }
    if (!this.replay) this.emit('changed');
  }

  inSandlord() {
    return !!(this.zone && this.zone.path) && modeOf(shortName(this.zone.path, this.zone.levelId)) === 'Sandlord';
  }

  // Bloc du widget : affiché dans toutes les zones Sandlord (oasis et trésors), null ailleurs.
  sandPortView() {
    if (!this.inSandlord()) return null;
    const ui = this.sandUi;
    return {
      // need.src n'apparaît que pour un besoin lu à l'écran (« ocr ») : le widget le signale d'un œil.
      port: ui.port, order: ui.order, seq: ui.seq, need: { key: this.sandNeed.key, qty: this.sandNeed.qty, ...(this.sandNeed.src === 'ocr' ? { src: 'ocr' } : {}) },
      goods: SAND_GOODS.map((g) => ({ ...g, qty: this.sandGoods[g.key] ?? null })),
    };
  }

  isHub(path) {
    if (!path) return true;
    const pats = this.settings.hubPatterns || [];
    // Repaires connus (Ember's Rest, Sacred Court Manor…) + morceaux de chemin choisis par le joueur.
    return /^Hideout\b/.test(shortName(path)) || pats.some((p) => p && path.includes(p));
  }

  handle(ev) {
    // Écrans du Port : affichage seulement, ne comptent pas comme une activité de farm.
    if (ev.type === 'sandPage' || ev.type === 'orderRefresh' || ev.type === 'sandConfirm') return this._onSandUi(ev);
    // Dirigeable envoyé depuis le Port : démarre le minuteur Sandlord (main.js). Jamais sur du vieux log relu.
    if (ev.type === 'sandDeploy') { if (!this.replay) this.emit('sandDeploy', { ts: ev.ts }); return; }
    // Activité dans le log : sert à mesurer le temps AFK hors carte.
    if (!this.replay && this.session && ev.ts) {
      const s = this.session;
      const gap = ev.ts - Math.max(s.lastActivity, s.startedAt);
      // Pause auto : la moindre activité la termine. Le temps en pause n'est pas compté comme AFK.
      const wasPaused = !!s.pausedAt;
      if (s.pausedAt && s.pauseAuto && ev.ts > s.pausedAt) this.resume(ev.ts);
      if (!wasPaused && gap > AFK_GAP_MS && (!this.zone || this.zone.hub)) s.afkMs += gap;
      if (ev.ts > s.lastActivity) s.lastActivity = ev.ts;
    }
    switch (ev.type) {
      case 'slateUid': if (ev.op === 'set') this.uidAt.set(`${ev.page}:${ev.slot}`, { base: ev.base, uid: ev.uid }); return;
      case 'bagInit': return this._onInit(ev);
      case 'bagModify': return this._onModify(ev);
      case 'bagRemove': return this._onRemove(ev);
      case 'protoStart': this.proto = ev.proto; return;
      case 'protoEnd': if (this.proto === ev.proto) this.proto = null; return;
      case 'levelPath': this.pendingLevelPath = ev.path; return;
      case 'enterLevel': return this._onEnterLevel(ev);
      case 'hero': this.heroId = ev.heroId; return;
      case 'consum': {
        if (SAND_KEYS.has(ev.key)) {
          this.sandGoods[ev.key] = ev.value;
          if (!this.replay && this.inSandlord()) this.emit('changed');
          return;
        }
        // Star Shards d'une région (« SpAreaBossPoint_430127 » = Thunder Wastes, x/80).
        if (ev.key.startsWith(STAR_PREFIX)) {
          const prev = this.starShards[ev.key];
          this.starShards[ev.key] = ev.value;
          if (this.replay) return;
          // Le compteur monte en jouant une carte de la région : on retient quelle région il suit.
          // Région : celle de la zone où l'on est (« Thunder Wastes - … »), sinon celle de la dernière balise.
          const region = this.zone && !this.zone.hub ? (zoneRegion(shortName(this.zone.path, this.zone.levelId)) || this.lastBeaconRegion) : null;
          if (prev != null && ev.value > prev && region) {
            const known = this.meta.data.starRegions = this.meta.data.starRegions || {};
            if (known[ev.key] !== region) { known[ev.key] = region; this.meta.save(); }
          }
          this.emit('starShard', { key: ev.key, prev, value: ev.value, region: this.starRegion(ev.key) });
          this.emit('changed');
          return;
        }
        // Compteur Tartarus (x/48) : gardé même pendant la relecture (état de départ), alerte seulement en direct.
        if (ev.key !== TARTARUS_KEY) return;
        const prev = this.tartarus;
        this.tartarus = ev.value;
        if (!this.replay) { this.emit('tartarus', { prev, value: ev.value }); this.emit('changed'); }
        return;
      }
      case 'voidNode': this.pendingNode = { areaId: ev.areaId, mapOrder: ev.mapOrder }; return;
      case 'gliderAlert': if (!this.replay) this.emit('gliderAlert', ev); return;
      case 'season':
        if (this.seasonId !== ev.id) { this.seasonId = ev.id; this.emit('season', ev.id); if (!this.replay) this.emit('changed'); }
        return;
      // Nouveau personnage : on oublie le sac (et les Star Shards) de l'ancien. Le jeu renvoie ensuite le sac
      // complet du nouveau perso ; ses pages vides n'envoient rien, d'où la remise à zéro.
      // Équipement porté : le légendaire est celui que le jeu a annoncé pour cette base juste avant.
      case 'equipHint':
        if (ev.gold > 0) this.equipHints.set(ev.base, { gold: ev.gold, ts: ev.ts });
        if (!this.replay) this._gearHint(ev);
        return;
      case 'equip': {
        const h = this.equipHints.get(ev.base);
        this.equipped.set(ev.slot, { base: ev.base, gold: h && ev.ts - h.ts < 30 * 60000 ? h.gold : 0 });
        if (!this.replay) this.emit('changed');
        return;
      }
      case 'unequip': {
        const cur = this.equipped.get(ev.slot);
        if (cur && cur.base === ev.base) this.equipped.delete(ev.slot);
        return;
      }
      case 'roleLogin': {
        this.equipped = new Map();
        this.equipHints = new Map();
        this.slots = new Map();
        this.initPages = new Set();
        this.lastInitTs = 0;
        this.snapshotReady = true; // sac connu dès la connexion, même vide
        this.starShards = {};
        if (!this.replay) this.emit('changed');
        return;
      }
      case 'mapModifier': {
        const run = this.session.currentRun;
        // On ne garde que les modificateurs de la première zone (la carte elle-même).
        if (run && !this.zone.hub && run.zones.length === 1) addQty(run.modifiers, ev.id, 1);
        return;
      }
      case 'affixDesc':
        if (this.meta.data.affixDesc[ev.id] !== ev.desc) {
          this.meta.data.affixDesc[ev.id] = ev.desc;
          this.meta.save();
        }
        return;
      // Prix vu avec des affixes cochés : prix de ce drop pour la session (si l'objet est dans le loot).
      case 'priceFiltered': {
        if (this.replay || !this.session.recording) return;
        if (this.isSlate(ev.id)) return this._slateFiltered(ev);
        if (!(this.session.loot[ev.id] > 0 || this.addedLines().some((e) => e.id === ev.id && e.price == null)) || !this.visible(ev.id)) return;
        const sorted = [...ev.prices].sort((a, b) => a - b);
        const p = sorted[Math.floor(0.1 * (sorted.length - 1))];
        if (p > 0) { this.setSessionPrice(ev.id, p); this.emit('filteredPrice', { id: ev.id, price: p }); }
        return;
      }
      case 'price':
        if (!this.replay) this.emit('priceCheck', { id: ev.id, prices: ev.prices });
        if (this.prices.setFromExchange(ev.id, ev.prices, ev.ts) && !this.replay) {
          this.emit('price', ev.id);
          this.emit('changed');
        }
        return;
    }
  }

  _onInit(ev) {
    // Nouveau bloc d'instantané : on vide les pages qu'il recouvre.
    if (ev.ts - this.lastInitTs > 2000) this.initPages = new Set();
    this.lastInitTs = ev.ts;
    if (!this.initPages.has(ev.page)) {
      this.initPages.add(ev.page);
      for (const key of [...this.slots.keys()]) {
        if (key.startsWith(ev.page + ':')) this.slots.delete(key);
      }
    }
    this.slots.set(`${ev.page}:${ev.slot}`, this._slot(ev));
    if (!this.snapshotReady) {
      this.snapshotReady = true;
      this.emit('changed');
    }
  }

  _onModify(ev) {
    const key = `${ev.page}:${ev.slot}`;
    const old = this.slots.get(key);
    const cur = this._slot(ev);
    this.slots.set(key, cur);
    // Sans instantané, on ne connaît pas l'ancienne valeur d'un emplacement inconnu.
    if (!old && !this.snapshotReady) return;
    if (this.proto && PICK_PROTOS.has(this.proto)) {
      if (old && old.id === ev.id) { if (ev.num > old.num) this._delta(ev.id, ev.num - old.num, ev.ts); }
      else this._delta(ev.id, ev.num, ev.ts, cur.uid);
      return;
    }
    if (old && old.id === ev.id && (!old.uid || !cur.uid || old.uid === cur.uid)) {
      this._delta(ev.id, ev.num - old.num, ev.ts);
    } else {
      if (old) this._delta(old.id, -old.num, ev.ts, old.uid);
      this._delta(ev.id, ev.num, ev.ts, cur.uid);
    }
  }

  _onRemove(ev) {
    const key = `${ev.page}:${ev.slot}`;
    const old = this.slots.get(key);
    this.slots.delete(key);
    if (old) this._delta(old.id, -old.num, ev.ts, old.uid);
  }
  _slot(ev) {
    const u = this.uidAt.get(`${ev.page}:${ev.slot}`);
    return { id: ev.id, num: ev.num, ...(u && u.base === ev.id ? { uid: u.uid } : {}) };
  }

  _delta(id, delta, ts, uid) {
    if (this.replay || !delta) return;
    if (this.proto && IGNORED_PROTOS.has(this.proto)) return;
    // Équipement : seul un vrai ramassage au sol peut être un drop de légendaire. Un équipement retiré (changement
    // de stuff en carte) revient au sac par Push2 : ce n'est pas un drop.
    const picked = !!(this.proto && PICK_PROTOS.has(this.proto));
    // Ardoise qui sort du sac (vendue, posée, rangée) : pas une perte de loot. Si elle revient, pas un nouveau drop.
    const back = delta > 0 && !!uid && (this.slatesOut.has(uid) || this.copies().some((c) => c.uid === uid));
    if (picked || back || (delta < 0 && uid)) id = this._legendSlate(id);
    const moved = this.isSlate(id) && (delta < 0 || back);
    if (uid) { if (delta < 0) this.slatesOut.add(uid); else this.slatesOut.delete(uid); }
    // Balise utilisée (même hors session) : sert à relier les Star Shards à une région et au rappel « déjà à 80 ».
    if (delta < 0) {
      const it = this.items.get(+id);
      if (it && it.type === BEACON_TYPE) {
        const m = /^(.*?)\s*Beacon\s*\(Timemark/i.exec(it.name || '');
        if (m) { this.lastBeaconRegion = m[1].trim(); this.emit('beaconUsed', { region: this.lastBeaconRegion }); }
      }
    }
    // Hors session de farm : le sac est suivi, mais rien n'est compté (ni drops, ni coûts, ni profit).
    if (!this.session.recording) return;
    // Souvenirs de héros : pas comptés du tout (ni drop, ni profit), comme dans Analyser mon sac.
    if (NO_PROFIT_TYPES.has((this.items.get(+id) || {}).type)) return;
    const s = this.session;
    const run = s.currentRun;
    let cat;
    const mapCostItem = delta < 0 && MAP_COST_IDS.has(+id) && !/^Xchg/.test(this.proto || '');
    if ((this.proto && COST_PROTOS.has(this.proto)) || mapCostItem) {
      cat = 'cost';
      addQty(s.cost, id, delta);
      if (run) addQty(run.cost, id, delta);
      else addQty(s.pendingCost, id, delta);
    } else if (this.proto && LOOT_PROTOS.has(this.proto) && !this.zone.hub && run && !moved) {
      cat = 'loot';
      const seg = this._seg(run);
      addQty(s.loot, id, delta);
      addQty(run.loot, id, delta);
      addQty(seg.loot, id, delta);
    } else {
      cat = 'other';
      addQty(s.other, id, delta);
    }
    // Ardoise : un exemplaire par drop, avec son propre prix si le joueur en donne un.
    let key = null, out = null;
    if (cat === 'loot' && this.isSlate(id)) key = this._addCopies(run, run.seg || 0, +id, delta, ts, uid);
    else if (moved && uid) for (const c of this.copies()) if (c.uid === uid) { c.out = delta < 0; out = c.key; }
    // Prisme ramassé en carte : le widget demande s'il est violet ou doré (seulement si les deux prix diffèrent).
    if (cat === 'loot' && delta > 0 && run && (this.items.get(+id) || {}).type === PRISM_TYPE && this.prismPrices(id)) {
      s.prismPicks = s.prismPicks || [];
      for (let k = 0; k < Math.min(delta, 10); k++) s.prismPicks.push({ id: +id, ts, gold: null });
      if (s.prismPicks.length > 100) s.prismPicks.splice(0, s.prismPicks.length - 100);
    }
    // Pièce d'équipement (base inconnue de la base d'objets) ramassée en carte : peut-être un légendaire.
    if (cat === 'loot' && picked && delta > 0 && run && this._isGearBase(id)) {
      s.gearPicks = s.gearPicks || [];
      for (let k = 0; k < Math.min(delta, 10); k++) s.gearPicks.push({ base: +id, ts, run: run.startedAt, seg: run.seg || 0, key: newKey() });
      // Trop de pièces : on oublie d'abord les rares, jamais un légendaire choisi par le joueur (il doit pouvoir l'annuler).
      while (s.gearPicks.length > GEAR_PICKS_MAX) {
        let i = s.gearPicks.findIndex((p) => p.gold === 0);
        if (i < 0) i = s.gearPicks.findIndex((p) => !(p.gold > 0 && p.by === 'player'));
        if (i < 0) break;
        s.gearPicks.splice(i, 1);
      }
    }
    const entry = { ts, id, delta, cat, proto: this.proto || '-', zone: run ? run.name : 'hideout', ...(key ? { key } : {}), ...(out ? { out } : {}) };
    s.feed.push(entry);
    if (s.feed.length > 5000) s.feed.splice(0, s.feed.length - 5000);
    this.emit('delta', entry);
    this.emit('changed');
  }

  // Base d'équipement : objet absent de la base d'objets, mais base d'au moins un légendaire.
  _isGearBase(id) {
    if (this.items.known && this.items.known(+id)) return false;
    if (!this._legendBases) {
      this._legendBases = new Set();
      for (const [, it] of this.items.items || []) if (it.base) this._legendBases.add(it.base);
    }
    return this._legendBases.has(+id);
  }
  // Toutes les ardoises (légendaires 1xxx, celles des dieux 26xxxx) : lignes aléatoires, donc un prix par exemplaire.
  // Les bases d'équipement ont aussi des numéros en 1xxx : seul un légendaire connu compte.
  isSlate(id) {
    if (+id >= SLATE_BASE && +id < SLATE_BASE + 10000) return true;
    return +id >= 1000 && +id < 10000 && (!this.items.known || this.items.known(+id)) && (this.items.get(+id) || {}).type === LEGEND_TYPE;
  }
  _legendSlate(id) {
    const n = +id - SLATE_BASE;
    if (n < 1000 || n > 9999) return id;
    const it = this.items.get(n);
    return it && it.type === LEGEND_TYPE && !(this.items.known && this.items.known(+id)) ? n : id;
  }
  // Le jeu dit quelle pièce le joueur regarde : si c'est une pièce ramassée il y a peu, on sait enfin si c'est
  // un légendaire. Le légendaire entre alors dans le loot (sans prix si personne ne l'a vu à l'hôtel des ventes).
  // Le jeu ne donne que la base et le légendaire, pas l'identifiant de la pièce : on garde l'explication la plus
  // simple (la pièce déjà connue, regardée à nouveau) avant d'ajouter ou de corriger quoi que ce soit.
  _gearHint(ev) {
    const s = this.session;
    if (!s || !s.recording || !s.gearPicks) return;
    const gold = ev.gold > 0 ? ev.gold : 0;
    if (gold) {
      const it = this.items.get(gold);
      if (it.type !== LEGEND_TYPE || (it.base && it.base !== ev.base)) return;
    }
    const picks = s.gearPicks.filter((p) => p.base === ev.base && ev.ts >= p.ts).reverse(); // la plus récente d'abord
    const recent = picks.filter((p) => ev.ts - p.ts < GEAR_HINT_MS);
    const same = picks.filter((p) => p.gold === gold);
    // Dernière fois que le jeu a annoncé la même chose : seule une pièce ramassée depuis peut être une autre pièce.
    const seenAt = Math.max(0, ...same.filter((p) => p.by !== 'player').map((p) => p.at || p.ts));
    if (gold) {
      const mine = same.find((p) => p.by === 'player' && p.ts > seenAt); // le choix du joueur est confirmé
      if (mine) return this._gearConfirm(mine, gold, ev.ts);
      const next = recent.find((p) => p.gold == null && p.ts > seenAt);
      if (next) return this._gearConfirm(next, gold, ev.ts);
      if (same.length || this.equippedIds().has(gold)) return;
      const wrong = recent.find((p) => p.by === 'player'); // le joueur avait choisi autre chose : le jeu gagne
      if (wrong) this._gearConfirm(wrong, gold, ev.ts);
      return;
    }
    // Pièce rare.
    const next = recent.find((p) => p.gold == null && (p.ts > seenAt || ev.ts - seenAt > GEAR_REPEAT_MS));
    if (next) return this._gearConfirm(next, 0, ev.ts);
    if (same.length || [...this.equipped.values()].some((e) => e.base === ev.base && !e.gold)) return;
    const wrong = recent.find((p) => p.by === 'player');
    if (wrong) this._gearConfirm(wrong, 0, ev.ts);
  }
  // Réponse du jeu pour une pièce : elle remplace le choix du joueur s'il y en avait un. Le légendaire est alors lu
  // dans le log et compte comme un drop normal.
  _gearConfirm(pick, gold, ts) {
    const s = this.session;
    const chosen = pick.gold > 0 && pick.by === 'player' ? this._dropLine(pick.key) : null;
    pick.gold = gold; pick.by = 'game'; pick.at = ts;
    delete pick.batch;
    this._curve = null;
    if (!gold) return this.emit('changed');
    addQty(s.loot, gold, 1);
    const run = this._runAt(pick.run);
    if (run) {
      addQty(run.loot, gold, 1);
      const seg = run.segs && run.segs[pick.seg];
      if (seg) addQty(seg.loot, gold, 1);
    }
    const entry = { ts, id: gold, delta: 1, cat: 'loot', proto: 'Legendary', zone: run ? run.name : 'hideout' };
    s.feed.push(entry);
    // Déjà compté par le joueur : pas annoncé une seconde fois.
    if (!chosen || chosen.id !== gold) this.emit('delta', entry);
    this.emit('changed');
  }

  // ---------- Pièces à identifier (le log ne dit pas si une pièce ramassée est légendaire) ----------
  // Légendaires possibles d'une base, par nom (ordre fixe : un prix qui bouge ne déplace pas les boutons).
  legendsOf(base) {
    if (!this._legendsByBase) {
      this._legendsByBase = new Map();
      for (const [id, it] of this.items.items || []) {
        if (!it.base || it.type !== LEGEND_TYPE) continue;
        if (!this._legendsByBase.has(it.base)) this._legendsByBase.set(it.base, []);
        this._legendsByBase.get(it.base).push(id);
      }
      for (const l of this._legendsByBase.values()) l.sort((a, b) => this.items.get(a).name.localeCompare(this.items.get(b).name));
    }
    return this._legendsByBase.get(+base) || [];
  }
  _pick(key) { return key ? (this.session.gearPicks || []).find((p) => p.key === key) : null; }
  // Le joueur dit quel légendaire est tombé : compté dans la carte et la sous-zone du ramassage, à part du loot lu
  // dans le log (hors stats partagées) tant que le jeu ne l'a pas confirmé.
  chooseLegend(key, id) {
    const pick = this._pick(key);
    if (!this.session.recording || !pick || pick.by === 'game' || !this.legendsOf(pick.base).includes(+id)) return false;
    this._dropLine(key);
    pick.gold = +id; pick.by = 'player';
    delete pick.batch;
    this._addLine({ key, id: +id, qty: 1, price: null, ts: pick.ts, seg: pick.seg, pick: true }, this._runAt(pick.run));
    return true;
  }
  // « Pas un légendaire » : une ligne de la liste (key), ou toutes les pièces en attente (sans key).
  dismissGear(key) {
    const one = key ? this._pick(key) : null;
    const wait = (this.session.gearPicks || []).filter((p) => p.gold == null && p.key
      && (!key || (one && p.base === one.base && p.run === one.run && p.seg === one.seg)));
    if (!wait.length) return false;
    const batch = newKey();
    for (const p of wait) { p.gold = 0; p.by = 'player'; p.batch = batch; }
    this.emit('changed');
    return true;
  }
  // Annule un choix (key), ou le dernier « Pas un légendaire » : la pièce revient dans la liste.
  undoGear(key) {
    const s = this.session;
    let list;
    if (key) list = [this._pick(key)].filter((p) => p && p.by === 'player');
    else {
      const last = this._lastBatch();
      list = last ? s.gearPicks.filter((p) => p.batch === last) : [];
    }
    if (!list.length) return false;
    for (const p of list) { this._dropLine(p.key); delete p.gold; delete p.by; delete p.batch; }
    this._curve = null;
    this.emit('changed');
    return true;
  }
  _lastBatch() { const l = (this.session.gearPicks || []).filter((p) => p.batch).map((p) => p.batch); return l.length ? l.reduce((a, b) => (b > a ? b : a)) : null; }
  // Pièces en attente dans la carte en cours (ou la dernière, au repaire) : seul nombre montré par le widget, pour
  // qu'il ne grossisse pas toute la session avec les pièces rares.
  gearWaiting() {
    const s = this.session, run = s.currentRun || s.runs[0];
    if (!s.recording || !run) return 0;
    return (s.gearPicks || []).filter((p) => p.gold == null && p.key && p.run === run.startedAt).length;
  }
  // Liste de l'onglet Live : une ligne par base, carte et sous-zone (les plus récentes d'abord) et les choix faits.
  gearView() {
    const s = this.session;
    if (!s.recording) return { wait: [], chosen: [], dismissed: 0 };
    const rows = new Map();
    const place = (p) => this._place(this._runAt(p.run), p.seg);
    for (const p of (s.gearPicks || []).slice().reverse()) {
      if (p.gold != null || !p.key) continue;
      const k = `${p.base}|${p.run}|${p.seg}`;
      if (rows.has(k)) { rows.get(k).n++; continue; }
      rows.set(k, { key: p.key, ts: p.ts, n: 1, zone: place(p),
        options: this.legendsOf(p.base).map((id) => { const it = this.items.get(id); return { id, name: it.name, img: it.img, price: this.unitPrice(id), ...this.oldPrice(id) }; }) });
    }
    const last = this._lastBatch();
    const chosen = [];
    for (const p of (s.gearPicks || []).slice().reverse()) {
      if (!(p.gold > 0) || p.by !== 'player') continue;
      const line = this.addedLines().find((e) => e.key === p.key);
      if (line) chosen.push({ ...this.addedItem(line), zone: place(p) });
    }
    return { wait: [...rows.values()], chosen, dismissed: last ? s.gearPicks.filter((p) => p.batch === last).length : 0 };
  }

  // ---------- Loot qui ne vient pas du log ----------
  // Une ligne = { key, id, qty, price, ts, seg, pick }, rangée dans sa carte (run.added) ou dans la session (s.added).
  // price : prix tapé pour cette ligne ; null = prix de l'objet (session, manuel, marché). pick : légendaire choisi
  // dans la liste des pièces à identifier. Ces lignes ne sont jamais mêlées à loot (id -> quantité, lu dans le log) :
  // c'est ce qui les garde hors des stats partagées.
  _place(run, seg) { const sg = run && run.segs && run.segs[seg]; return seg > 0 && sg ? sg.zone : run ? run.name : null; }
  _runAt(startedAt) {
    const s = this.session;
    return s.currentRun && s.currentRun.startedAt === startedAt ? s.currentRun : s.runs.find((r) => r.startedAt === startedAt) || null;
  }
  addedLines(s = this.session) {
    return (s.added || []).concat(...(s.runs || []).map((r) => r.added || []), (s.currentRun && s.currentRun.added) || []);
  }
  _addLine(line, run) {
    const s = this.session, box = run || s;
    (box.added = box.added || []).push(line);
    s.feed.push({ ts: Date.now(), id: line.id, delta: line.qty, cat: 'loot', proto: 'Manual', zone: run ? run.name : 'hideout', key: line.key });
    this._curve = null;
    this.emit('changed');
  }
  _dropLine(key) {
    const s = this.session;
    for (const box of [s, s.currentRun, ...s.runs]) {
      const i = box && box.added ? box.added.findIndex((e) => e.key === key) : -1;
      if (i < 0) continue;
      const [line] = box.added.splice(i, 1);
      s.feed = s.feed.filter((e) => e.key !== key);
      this._curve = null;
      return line;
    }
    return null;
  }
  // « Ajouter un objet » pendant la session : compté tout de suite, dans la carte en cours s'il y en a une.
  addLoot({ id, qty, price } = {}) {
    const s = this.session;
    const v = cleanLine(qty, price);
    if (!s.recording || !this.items.get(+id) || !this.visible(+id) || v.qty == null || v.price == null) return null;
    const run = s.currentRun, key = newKey();
    this._addLine({ key, id: +id, qty: v.qty, price: v.price, ts: Date.now(), seg: run ? run.seg || 0 : 0 }, run);
    return key;
  }
  editLoot(key, patch = {}) {
    const line = this.addedLines().find((e) => e.key === key && !e.pick);
    const v = cleanLine(patch.qty, patch.price);
    if (!line) return false;
    if (v.qty != null) line.qty = v.qty;
    if (v.price != null) line.price = v.price;
    for (const e of this.session.feed) if (e.key === key) e.delta = line.qty;
    this._curve = null;
    this.emit('changed');
    return true;
  }
  removeLoot(key) {
    const pick = this._pick(key);
    if (pick) return pick.gold > 0 && this.undoGear(key);
    if (!this._dropLine(key)) return false;
    this.emit('changed');
    return true;
  }
  // Ligne prête à afficher. Un prix tapé est un prix de vente (taxe déduite) et compte toujours ; un légendaire
  // choisi suit les mêmes règles que le loot du log (seuils de valeur compris).
  addedItem(e) {
    const it = this.items.get(e.id), typed = e.price != null;
    const unit = typed ? (e.id === FE ? e.price : e.price * (1 - this.taxRate())) : this.sellPrice(e.id);
    const ignored = !typed && this.ignored(e.id);
    return { id: e.id, name: it.name, img: it.img, qty: e.qty, unit, price: typed ? e.price : this.unitPrice(e.id),
      source: typed ? 'session' : this.priceSource(e.id), value: ignored ? 0 : e.qty * unit, ...(ignored ? { ignored: true } : {}),
      ...(typed ? {} : this.oldPrice(e.id)), added: true, key: e.key, ts: e.ts, ...(e.pick ? { pick: true } : {}) };
  }
  // ---------- Exemplaires d'ardoise ----------
  // run.copies = [{ key, id, ts, seg, uid, price, out }] : un par ardoise comptée dans run.loot (qui garde la quantité
  // lue dans le log). price : prix de cet exemplaire seulement ; absent = prix normal de l'objet. out : sortie du sac.
  copies(s = this.session) { return [].concat(...(s.runs || []).map((r) => r.copies || []), (s.currentRun && s.currentRun.copies) || []); }
  _addCopies(run, seg, id, n, ts, uid) {
    let key = null;
    run.copies = run.copies || [];
    for (let k = 0; k < Math.min(n, 100); k++) run.copies.push({ key: key = newKey(), id, ts, seg, ...(uid ? { uid } : {}) });
    return key;
  }
  // Session d'une version d'avant : exemplaires recréés d'après le loot.
  _fillCopies() {
    const s = this.session;
    for (const run of s.runs.concat(s.currentRun || [])) {
      (run.segs || [{ loot: run.loot }]).forEach((sg, seg) => {
        for (const id of Object.keys(sg.loot || {}).filter((k) => this.isSlate(k))) {
          const n = sg.loot[id] - (run.copies || []).filter((c) => c.id === +id && c.seg === seg).length;
          if (n > 0) this._addCopies(run, seg, +id, n, run.startedAt);
        }
      });
    }
  }
  // Prix d'un seul exemplaire (null = retour au prix normal).
  setCopyPrice(key, price) {
    const c = this.copies().find((x) => x.key === key);
    if (!c || !this.session.recording) return false;
    const v = cleanLine(1, price).price;
    if (v == null && price != null && price !== '') return false;
    if (v == null) delete c.price; else c.price = v;
    this._curve = null;
    this.emit('changed');
    return true;
  }
  // Prix cherché avec des affixes cochés : celui d'une ardoise précise. Retenu seulement s'il n'y a pas de doute.
  _slateFiltered(ev) {
    const id = this._legendSlate(ev.id), l = this.copies().filter((c) => c.id === +id && !c.out);
    if (l.length !== 1) return;
    const sorted = [...ev.prices].sort((a, b) => a - b), p = sorted[Math.floor(0.1 * (sorted.length - 1))];
    if (p > 0 && this.setCopyPrice(l[0].key, p)) this.emit('filteredPrice', { id: +id, price: p });
  }
  copyItem(c) {
    const it = this.items.get(c.id), own = c.price != null && !this.marketOnly;
    const price = own ? c.price : this.unitPrice(c.id), unit = price * (1 - this.taxRate()), ignored = this.ignored(c.id, price);
    return { id: c.id, name: it.name, img: it.img, qty: 1, unit, price, source: own ? 'session' : this.priceSource(c.id),
      value: ignored ? 0 : unit, ...(ignored ? { ignored: true } : {}), copy: true, own, key: c.key, ts: c.ts, ...(own ? {} : this.oldPrice(c.id)),
      ...((this.session.priceEdits || {})[c.id] != null ? { sp: this.session.priceEdits[c.id] } : {}) };
  }
  copyList() {
    const s = this.session;
    return [].concat(...[s.currentRun, ...s.runs].filter(Boolean).map((run) => (run.copies || []).filter((c) => this.visible(c.id)).map((c) => ({ ...this.copyItem(c), run: run.startedAt, zone: this._place(run, c.seg) }))))
      .sort((a, b) => b.ts - a.ts);
  }
  // Ce que les prix à l'unité changent par rapport au prix normal.
  copiesGap(copies) {
    let v = 0;
    if (this.marketOnly) return v;
    for (const c of copies || []) if (c.price != null) v += this.copyItem(c).value - this.copyItem({ ...c, price: null }).value;
    return v;
  }
  addedValue(lines) { let v = 0; for (const e of lines || []) v += this.addedItem(e).value; return v; }

  _onEnterLevel(ev) {
    const path = this.pendingLevelPath || `level-${ev.levelId}`;
    this.pendingLevelPath = null;
    const hub = this.isHub(path);
    // Entrer dans une carte termine la pause (on ne perd rien si on a oublié de la retirer).
    if (!hub && this.session.pausedAt && !this.replay) this.resume(ev.ts);
    if (hub) {
      if (this.session.currentRun) this._endRun(ev.ts);
    } else if (!this.session.currentRun) {
      // Une carte n'est comptée que pendant une session de farm (bouton Démarrer).
      if (!this.replay && this.session.recording) this._startRun(path, ev.ts, ev.levelId);
    } else {
      const run = this.session.currentRun;
      const name = shortName(path, ev.levelId);
      run.zones.push(name);
      // Sous-carte (Arcana, Vorax, Void Sea Terminal…) : son loot est noté à part, en plus du total de la carte.
      this._seg(run);
      this._segClock(run, ev.ts);
      let i = run.segs.findIndex((sg) => sg.path === path);
      if (i < 0) { run.segs.push({ zone: name, path, loot: {}, ms: 0 }); i = run.segs.length - 1; }
      run.seg = i;
    }
    // Sandlord (Cloud Oasis, Quicksand Treasure Stash) : entrée et sortie, pour le minuteur du widget.
    // Passer d'une zone Sandlord à une autre (oasis -> trésor) n'est ni une entrée ni une sortie.
    const wasSand = !!(this.zone && this.zone.path) && modeOf(shortName(this.zone.path, this.zone.levelId)) === 'Sandlord';
    const isSand = modeOf(shortName(path, ev.levelId)) === 'Sandlord';
    this.zone = { path, hub, since: ev.ts, levelId: ev.levelId };
    // Les écrans du Port se ferment au changement de zone ; la saisie du widget, elle, reste.
    this.sandUi.port = false; this.sandUi.order = false;
    if (!this.replay && wasSand !== isSand) this.emit('sandlord', { inside: isSand, ts: ev.ts });
    if (!this.replay) this.emit('changed');
  }

  _startRun(path, ts, levelId = this.zone && this.zone.levelId) {
    const s = this.session;
    const run = {
      name: shortName(path, levelId), path, startedAt: ts, endedAt: null,
      zones: [shortName(path, levelId)], loot: {}, cost: s.pendingCost,
      heroId: this.heroId, node: this.pendingNode, modifiers: {}, seasonId: this.seasonId ?? null,
      segs: [{ zone: shortName(path, levelId), path, loot: {}, ms: 0 }], seg: 0, segSince: ts,
    };
    s.pendingCost = {};
    this.pendingNode = null;
    // Nom lisible : la balise consommée à l'ouverture (ex. « Thunder Wastes Beacon (Timemark 7) »).
    for (const id of Object.keys(run.cost)) {
      const it = this.items.get(+id);
      if (it.type === BEACON_TYPE && run.cost[id] < 0) { run.name = it.name; run.beacon = true; break; }
    }
    // Toute zone hors repaire compte pendant une session de farm (balise, boss, oasis, carte d'un ami…).
    // Les stats de stratégie, elles, ne gardent que les cartes ouvertes avec une balise (filtre côté serveur).
    s.currentRun = run;
    if (!this.replay) this.emit('runStarted', run);
  }

  _endRun(ts) {
    const s = this.session;
    const run = s.currentRun;
    if (!run) return;
    // Carte terminée pendant une pause : la partie en pause ne compte pas dans sa durée.
    if (s.pausedAt) run.pausedMs = (run.pausedMs || 0) + Math.max(0, ts - Math.max(s.pausedAt, run.startedAt));
    if (run.segs) this._segClock(run, s.pausedAt ? Math.max(run.segSince || 0, s.pausedAt) : ts);
    run.endedAt = ts;
    s.runs.unshift(run);
    s.currentRun = null;
    this.emit('runEnded', run);
  }

  // Appelé quand le bootstrap (relecture de l'historique) est terminé.
  endReplay(ts = Date.now()) {
    this.replay = false;
    this.proto = null;
    if (this.session.recording && !this.zone.hub && !this.session.currentRun) this._startRun(this.zone.path, ts);
    this.emit('changed');
  }

  // ---------- Calculs pour l'affichage ----------

  // Prix utilisé dans le profit. Les souvenirs de héros (Memory of Origin, Discipline, Progress) ont des affixes
  // aléatoires : leur prix communautaire ne veut rien dire, ils comptent 0 sauf prix manuel.
  // Prix choisi pour cette session (clic sur un drop) > prix manuel > marché. En « mode marché » (stats
  // partagées), seuls les prix du marché comptent.
  unitPrice(id) {
    const e = !this.marketOnly && this.session && this.session.priceEdits;
    if (e && e[+id] != null) return e[+id];
    const p = this.prices.get(+id, !!this.marketOnly);
    const type = (this.items.get(+id) || {}).type;
    if (p.source !== 'manuel' && NO_PROFIT_TYPES.has(type)) return 0;
    // Prisme sans prix à toi (manuel, HdV < 24 h) : prix des violets si les prix forment deux groupes.
    if (type === PRISM_TYPE && p.source !== 'manuel' && p.source !== 'hdv') {
      const sv = this.prices.server && this.prices.server[+id];
      if (sv && sv.lo > 0) return sv.lo;
    }
    return p.price;
  }
  // Prix violet / doré d'un prisme (null si les prix ne forment qu'un groupe).
  prismPrices(id) {
    const sv = this.prices.server && this.prices.server[+id];
    return sv && sv.lo > 0 && sv.hi > sv.lo ? { lo: sv.lo, hi: sv.hi } : null;
  }
  // Rareté choisie pour le plus ancien prisme de cet objet sans réponse : le prix de session de l'objet devient
  // la moyenne de ses drops (dorés au prix doré, les autres au prix violet).
  setPrismRarity(id, gold) {
    const s = this.session;
    const pick = (s.prismPicks || []).find((p) => p.id === +id && p.gold == null);
    if (!pick) return;
    pick.gold = !!gold;
    const pp = this.prismPrices(id);
    const all = s.prismPicks.filter((p) => p.id === +id);
    const g = all.filter((p) => p.gold).length;
    if (pp && g) this.setSessionPrice(id, (g * pp.hi + (all.length - g) * pp.lo) / all.length);
    else this.emit('changed');
  }
  priceSource(id) {
    const e = !this.marketOnly && this.session && this.session.priceEdits;
    if (e && e[+id] != null) return 'session';
    return this.prices.get(+id, !!this.marketOnly).source;
  }
  // Prix compté mais ancien (personne ne l'a relevé depuis 7 jours) : son âge en jours, pour l'afficher à côté.
  oldPrice(id) {
    if (this.priceSource(id) !== 'ancien' || !(this.unitPrice(id) > 0)) return {};
    return { oldDays: Math.max(1, Math.floor((Date.now() - this.prices.get(+id).ts) / 86400000)) };
  }
  // Calculs faits avec les prix du marché seulement (sans prix manuels ni prix de session).
  withMarket(fn) {
    const prev = this.marketOnly;
    this.marketOnly = true;
    try { return fn(); } finally { this.marketOnly = prev; }
  }
  // Prix d'un objet pour la session en cours seulement (null = retour au prix normal).
  setSessionPrice(id, price) {
    const e = (this.session.priceEdits = this.session.priceEdits || {});
    if (price == null || price === '' || !Number.isFinite(+price) || +price < 0) delete e[+id];
    else e[+id] = +price;
    // Ardoises : « Appliquer à toutes » remplace aussi les prix donnés un par un.
    if (e[+id] != null) for (const c of this.copies()) if (c.id === +id) delete c.price;
    this._curve = null;
    this.emit('changed');
  }
  // Loot de la session sans prix connu (objets identifiés seulement) : le joueur peut leur en donner un.
  unpriced() {
    const s = this.session;
    if (!s.recording) return [];
    const ids = new Set(Object.keys(s.loot).filter((k) => s.loot[k] > 0).map(Number));
    for (const e of this.addedLines()) if (e.price == null) ids.add(e.id);
    const copies = this.copies();
    for (const id of [...ids]) if (this.isSlate(id) && copies.some((c) => c.id === id) && copies.every((c) => c.id !== id || c.price != null)) ids.delete(id);
    return [...ids].filter((k) => this.visible(k) && k !== FE
      && !NO_PROFIT_TYPES.has((this.items.get(k) || {}).type) && !/^Bound /i.test(this.items.get(k).name || '') // objets liés : invendables
      && !(this.unitPrice(k) > 0));
  }
  unpricedList() {
    const qty = Object.fromEntries(this.unpriced().map((id) => [id, this.session.loot[id] || 0]));
    for (const e of this.addedLines()) if (e.price == null && e.id in qty) qty[e.id] += e.qty;
    // Ardoises : une ligne par exemplaire.
    return this.itemList(qty).filter((i) => !this.isSlate(i.id)).concat(this.copyList().filter((c) => c.id in qty && !c.own));
  }

  // Taxe de l'hôtel des ventes (réglage « valeurs après taxe ») : ce qu'on vend rapporte le prix moins la
  // taxe ; ce qu'on achète (coûts) et le FE lui-même restent au prix plein.
  taxRate() {
    if (!this.settings.afterTax) return 0;
    const r = +this.settings.taxRate;
    return Math.min(50, Math.max(0, Number.isFinite(r) ? r : 12.5)) / 100;
  }
  sellPrice(id) {
    const u = this.unitPrice(id);
    return +id === FE ? u : u * (1 - this.taxRate());
  }
  // Prix d'une quantité : un gain se vend (après taxe), une perte se rachète (prix plein).
  priceFor(id, qty) { return qty > 0 ? this.sellPrice(id) : this.unitPrice(id); }

  valueOf(qtyMap) {
    let v = 0;
    for (const id in qtyMap) if (this.visible(id)) v += qtyMap[id] * this.unitPrice(+id);
    return v;
  }
  gainValueOf(qtyMap) {
    let v = 0;
    for (const id in qtyMap) if (this.visible(id)) v += qtyMap[id] * this.priceFor(+id, qtyMap[id]);
    return v;
  }

  // Objet de loot hors des seuils choisis : « ignorer ce qui vaut moins de X FE » (petit loot) ou « plus de Y FE »
  // (gros loot rare, pour ne pas fausser le FE/h d'une stratégie avec un drop exceptionnel). Pas compté dans le profit.
  ignored(id, unit = this.unitPrice(+id)) {
    if (+id === FE) return false;
    const min = +this.settings.minLootValue || 0, max = +this.settings.maxLootValue || 0;
    if (!(min > 0) && !(max > 0)) return false;
    return (min > 0 && unit < min) || (max > 0 && unit >= max);
  }
  lootValueOf(qtyMap) {
    let v = 0;
    // Objets masqués (« Item #1234 », base d'équipement) : jamais comptés, comme dans les listes.
    for (const id in qtyMap) if (this.visible(id) && !(qtyMap[id] > 0 && this.ignored(id))) v += qtyMap[id] * this.priceFor(+id, qtyMap[id]);
    return v;
  }

  // Mini-graphique de la session : profit cumulé après chaque carte (et la carte en cours).
  // Les cartes terminées sont mises en cache (recalculées seulement quand une carte se termine).
  sessionCurve(now = Date.now()) {
    const s = this.session;
    if (!s.recording) return null;
    if (!this._curve || this._curve.session !== s || this._curve.n !== s.runs.length) {
      let cum = 0;
      const pts = [{ t: s.startedAt, v: 0 }];
      for (const r of s.runs.slice().reverse()) {
        const p = this.runSummary(r).profit;
        cum += p;
        pts.push({ t: r.endedAt || r.startedAt, v: cum, p, name: r.name });
      }
      this._curve = { session: s, n: s.runs.length, pts, cum };
    }
    const pts = this._curve.pts.slice();
    if (s.currentRun) { const p = this.runSummary(s.currentRun, now).profit; pts.push({ t: now, v: this._curve.cum + p, p, name: s.currentRun.name, live: true }); }
    return pts;
  }

  // Zone de la carte où l'on est (0 = la carte elle-même, ensuite les sous-cartes).
  _seg(run) {
    if (!run.segs) { run.segs = [{ zone: run.zones[0], path: run.path, loot: { ...run.loot } }]; run.seg = 0; }
    return run.segs[run.seg || 0];
  }

  // Temps passé dans la zone en cours de la carte (ajouté à son chrono quand on en sort).
  _segClock(run, ts) {
    const seg = this._seg(run);
    if (run.segSince != null) seg.ms = (seg.ms || 0) + Math.max(0, ts - run.segSince);
    run.segSince = ts;
  }

  // Temps par mode (Tartarus, Vorax, Arcana…) d'une carte. Ancienne carte sans chrono par zone : toute la
  // carte compte pour son mode si c'en est un.
  runModes(run, now = Date.now(), out = {}) {
    const end = run.endedAt || now;
    const segs = run.segs || [];
    if (!segs.some((sg) => sg.ms != null)) {
      const m = modeOf(run.zones && run.zones[0]);
      if (m) out[m] = (out[m] || 0) + this.runMs(run, now);
      return out;
    }
    segs.forEach((sg, i) => {
      let ms = sg.ms || 0;
      if (!run.endedAt && i === (run.seg || 0) && run.segSince != null) ms += Math.max(0, this._segNow(now) - run.segSince);
      const m = modeOf(sg.zone, i > 0);
      if (m && ms > 0) out[m] = (out[m] || 0) + ms;
    });
    return out;
  }

  // Heure où s'arrête le chrono de la zone en cours : le début de la pause en cours, sinon maintenant.
  _segNow(now) { const s = this.session; return s && s.pausedAt ? Math.min(now, s.pausedAt) : now; }

  // Durée d'une carte, sans ses pauses (y compris la pause en cours).
  runMs(run, now = Date.now()) {
    const end = run.endedAt || now;
    let paused = run.pausedMs || 0;
    const s = this.session;
    if (!run.endedAt && s && s.currentRun === run && s.pausedAt) paused += Math.max(0, end - Math.max(s.pausedAt, run.startedAt));
    return Math.max(0, end - run.startedAt - paused);
  }

  runSummary(run, now = Date.now()) {
    const added = run.added || [], copies = run.copies || [];
    const inSeg = (i) => added.filter((e) => (e.seg || 0) === i), copiesIn = (i) => copies.filter((c) => c.seg === i);
    const lootV = this.lootValueOf(run.loot) + this.addedValue(added) + this.copiesGap(copies);
    const costV = this.valueOf(run.cost);
    const end = run.endedAt || now;
    const segs = run.segs || [];
    const cur = segs[run.seg || 0];
    return {
      // Sous-carte en cours (pendant la carte) et loot par zone (cartes avec au moins une sous-carte).
      sub: !run.endedAt && run.seg > 0 && cur ? { zone: cur.zone, loot: this.lootValueOf(cur.loot) + this.addedValue(inSeg(run.seg)) + this.copiesGap(copiesIn(run.seg)) } : null,
      parts: segs.length > 1 ? segs.map((sg, i) => ({ zone: sg.zone, loot: this.lootValueOf(sg.loot) + this.addedValue(inSeg(i)) + this.copiesGap(copiesIn(i)),
        items: this._withAdded(this.itemList(sg.loot), inSeg(i), copiesIn(i)).filter((i) => i.qty > 0 && i.value > 0).slice(0, 12) })) : null,
      name: run.name, zones: run.zones, startedAt: run.startedAt, endedAt: run.endedAt,
      node: run.node || null, heroId: run.heroId ?? null,
      modifierCount: Object.values(run.modifiers || {}).reduce((a, b) => a + b, 0),
      durationMs: this.runMs(run, now),
      loot: lootV, cost: costV, profit: lootV + costV,
      items: this._withAdded(this.itemList(run.loot), added, copies).concat(this.itemList(run.cost)),
    };
  }

  // Objets sans nom (« Item #1234 ») : masqués partout tant que le joueur ne leur a pas donné de nom.
  visible(id) { return !this.items.known || this.items.known(+id); }

  // Liste d'objets avec les lignes ajoutées à la main, et les ardoises qui ont leur propre prix sorties du lot commun,
  // triée par valeur.
  _withAdded(list, lines, copies) {
    const own = this.marketOnly ? [] : (copies || []).filter((c) => c.price != null);
    if (!own.length && !(lines && lines.length)) return list;
    for (const c of own) {
      const row = list.find((i) => i.id === c.id && !i.added && !i.copy && i.qty > 0);
      if (row) { row.qty--; row.value = row.ignored ? 0 : row.qty * row.unit; }
    }
    return list.filter((i) => i.qty).concat((lines || []).map((e) => this.addedItem(e)), own.map((c) => this.copyItem(c))).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }

  itemList(qtyMap) {
    return Object.keys(qtyMap).filter((k) => this.visible(k)).map((k) => {
      const id = +k;
      const it = this.items.get(id);
      const unit = this.priceFor(id, qtyMap[k]);
      const ignored = qtyMap[k] > 0 && this.ignored(id);
      const source = this.priceSource(id);
      return { id, name: it.name, img: it.img, qty: qtyMap[k], unit, source, value: ignored ? 0 : qtyMap[k] * unit, ...(ignored ? { ignored: true } : {}), ...this.oldPrice(id),
        ...(source === 'session' ? { sp: this.session.priceEdits[id] } : {}) };
    }).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }

  snapshot() {
    const now = Date.now();
    const s = this.session;
    const mode = this.settings.mode;
    const added = this.addedLines(), copies = this.copies();
    const lootV = this.lootValueOf(s.loot) + this.addedValue(added) + this.copiesGap(copies);
    const costV = this.valueOf(s.cost);
    // Ardoise sortie du sac : elle part au prix qui lui a été donné, pas au prix normal.
    const otherV = this.gainValueOf(s.other) - copies.reduce((v, c) => v + (c.out && c.price != null ? c.price - this.unitPrice(c.id) : 0), 0);
    const farmProfit = lootV + costV;
    const profit = mode === 'all' ? farmProfit + otherV : farmProfit;

    let mapTime = 0;
    for (const r of s.runs) mapTime += this.runMs(r, now);
    if (s.currentRun) mapTime += this.runMs(s.currentRun, now);
    if (!this.replay) this.autoPauseCheck(now);
    const pausedMs = this.pausedTotal(now);
    // Chronos des modes à part. Réglage « compter les modes dans le temps » décoché : leur temps est retiré
    // du temps de session et du temps en carte (le FE/h ne compte alors que le farm « normal »).
    const modeTimes = {};
    for (const r of s.runs) this.runModes(r, now, modeTimes);
    if (s.currentRun) this.runModes(s.currentRun, now, modeTimes);
    const modeMs = Object.values(modeTimes).reduce((a, b) => a + b, 0);
    const countModes = this.settings.countModeTime !== false;
    const cut = countModes ? 0 : modeMs;
    mapTime = Math.max(0, mapTime - cut);
    // Hors session de farm, rien n'est compté : pas de chrono non plus (il tournait depuis l'ouverture de l'app).
    const realTime = s.recording ? Math.max(mapTime, now - s.startedAt - pausedMs - cut) : 0;
    const timeBase = this.settings.timeMode === 'map' ? mapTime : realTime;
    // Hors carte : actif (tri du sac, achats…) ou AFK (aucune activité > 3 min, y compris la pause en cours).
    const idleNow = !s.pausedAt && !s.currentRun && now - s.lastActivity > AFK_GAP_MS ? now - Math.max(s.lastActivity, s.startedAt) : 0;
    const afkTime = Math.min(Math.max(0, realTime - mapTime), s.afkMs + idleNow);
    const hubTime = Math.max(0, realTime - mapTime - afkTime);
    const perHour = timeBase > 60000 ? profit / (timeBase / 3600000) : 0;
    const runsDone = s.runs.length;

    const feedFilter = (e) => mode === 'all' || e.cat !== 'other';
    const recent = [];
    for (let i = s.feed.length - 1; i >= 0 && recent.length < 15; i--) {
      if (feedFilter(s.feed[i]) && this.visible(s.feed[i].id)) recent.push(this._feedEntry(s.feed[i]));
    }
    // Drops les plus rentables de la session : quantités cumulées par objet, triées par valeur totale.
    const gains = {};
    for (const m of [s.loot].concat(mode === 'all' ? [s.other] : [])) {
      for (const id in m) if (m[id] > 0) addQty(gains, id, m[id]);
    }
    const topDrops = this._withAdded(this.itemList(gains), added, copies).filter((i) => i.value > 0).slice(0, 15);
    // Même chose pour la carte en cours (ou la dernière carte au repaire).
    const mapRun = s.currentRun || s.runs[0];
    // Dans une sous-carte : seulement son loot (le total de la carte revient à la sortie).
    const inSub = s.currentRun && s.currentRun.seg > 0 && s.currentRun.segs;
    const mapAdded = mapRun ? (mapRun.added || []).filter((e) => !inSub || (e.seg || 0) === s.currentRun.seg) : [];
    const mapDrops = mapRun ? this._withAdded(this.itemList(inSub ? s.currentRun.segs[s.currentRun.seg].loot : mapRun.loot), mapAdded, mapRun ? (mapRun.copies || []).filter((c) => !inSub || c.seg === s.currentRun.seg) : [])
      .filter((i) => i.qty > 0 && i.value > 0).slice(0, 15) : [];

    return {
      mode, timeMode: this.settings.timeMode,
      zone: { hub: this.zone.hub, name: this.zone.path ? shortName(this.zone.path, this.zone.levelId) : '?' },
      snapshotReady: this.snapshotReady,
      hero: this.heroId != null ? {
        id: this.heroId, name: this.heroName(), named: !!this.meta.data.heroNames[this.heroId],
        key: (this.meta.data.heroKeys || {})[this.heroId] || ((this.heroLookup && this.heroLookup(this.heroId)) || {}).key || null,
      } : null,
      recording: s.recording,
      hardcore: isHardcoreSeason(this.seasonId), // perso Hardcore : prix de l'économie Hardcore
      sandPort: this.sandPortView(),
      tartarus: this.tartarus != null ? { value: this.tartarus, entry: TARTARUS_ENTRY, max: TARTARUS_MAX } : null,
      netWorth: this.snapshotReady ? this.netWorth() : null,
      session: {
        startedAt: s.startedAt, realTimeMs: realTime, mapTimeMs: mapTime, hubTimeMs: hubTime, afkTimeMs: afkTime,
        paused: !!s.pausedAt, pauseAuto: !!s.pauseAuto, pausedMs, pauseNowMs: s.pausedAt ? Math.max(0, now - s.pausedAt) : 0,
        efficiency: realTime > 60000 ? mapTime / realTime : null,
        modes: Object.entries(modeTimes).map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms),
        modeMs, countModes,
        modeNow: (() => {
          const r = s.currentRun;
          if (!r || !r.segs) return null;
          const i = r.seg || 0, sg = r.segs[i];
          const name = sg && modeOf(sg.zone, i > 0);
          return name ? { name, ms: (sg.ms || 0) + (r.segSince != null ? Math.max(0, this._segNow(now) - r.segSince) : 0) } : null;
        })(),
        // Détail du coût des cartes (balises, compas, sondes…) pour l'infobulle.
        costBreakdown: this.itemList(s.cost).filter((i) => i.qty < 0).slice(0, 10).map((i) => ({ name: i.name, qty: -i.qty, value: -i.value })),
        profit, perHour, loot: lootV, cost: costV, other: otherV,
        runs: runsDone,
        avgPerRun: runsDone ? s.runs.reduce((a, r) => a + this.runSummary(r).profit, 0) / runsDone : 0,
        avgRunMs: runsDone ? s.runs.reduce((a, r) => a + this.runMs(r), 0) / runsDone : 0,
      },
      current: s.currentRun ? this.runSummary(s.currentRun, now) : null,
      lastRun: s.runs[0] ? this.runSummary(s.runs[0]) : null,
      recent,
      topDrops,
      mapDrops,
      unpriced: this.unpriced().length,
      gearWaiting: this.gearWaiting(),
      // Premier prisme ramassé dont la rareté n'est pas encore choisie (question du widget).
      prismAsk: (() => {
        const p = s.recording && (s.prismPicks || []).find((x) => x.gold == null);
        if (!p) return null;
        const it = this.items.get(p.id), pp = this.prismPrices(p.id);
        return pp ? { id: p.id, name: it.name, img: it.img, lo: pp.lo, hi: pp.hi, left: s.prismPicks.filter((x) => x.gold == null).length } : null;
      })(),
      curve: this.sessionCurve(now),
    };
  }

  _feedEntry(e) {
    const it = this.items.get(e.id);
    const line = e.key ? this.addedLines().find((x) => x.key === e.key) : null;
    if (line) { const a = this.addedItem(line); return { ...e, name: it.name, img: it.img, unit: a.unit, source: a.source, value: a.value, oldDays: a.oldDays, added: true, qty: a.qty, price: a.price, pick: !!a.pick }; }
    const copy = e.key ? this.copies().find((x) => x.key === e.key) : null;
    if (copy) { const c = this.copyItem(copy); return { ...e, name: it.name, img: it.img, unit: c.unit, source: c.source, value: c.value, oldDays: c.oldDays, copy: true, own: c.own, price: c.price }; }
    // Ardoise vendue ou rangée : elle part au prix qui lui a été donné.
    const gone = e.out ? this.copies().find((x) => x.key === e.out && x.price != null) : null;
    const unit = gone ? gone.price : this.priceFor(e.id, e.delta);
    return { ...e, name: it.name, img: it.img, unit, source: this.priceSource(e.id), value: e.delta * unit, ...(gone ? {} : this.oldPrice(e.id)) };
  }

  fullData() {
    const s = this.session;
    const merged = {};
    for (const m of [s.loot, s.cost].concat(this.settings.mode === 'all' ? [s.other] : [])) {
      for (const id in m) addQty(merged, id, m[id]);
    }
    return {
      ...this.snapshot(),
      runs: s.runs.map((r) => this.runSummary(r)),
      items: this._withAdded(this.itemList(merged), this.addedLines(), this.copies().filter((c) => this.settings.mode !== 'all' || !c.out)),
      copies: this.copyList(),
      gear: this.gearView(),
      feed: s.feed.filter((e) => this.visible(e.id)).slice(-1000).reverse().map((e) => this._feedEntry(e)),
    };
  }

  toJSON() {
    const s = this.session;
    return { startedAt: s.startedAt, runs: s.runs, loot: s.loot, cost: s.cost, other: s.other };
  }
}

// Noms lisibles pour les zones sans balise (ex. « ZhongZuiDiYu » -> « Tartarus »).
// Noms lisibles des zones (data/zone_names.json) : nom exact, puis LevelId (boss, Secret Realm…),
// zones ambiguës départagées par le LevelId, et enfin premier morceau de chemin reconnu.
let ZONES = { exact: {}, patterns: [], levelIds: {}, ambiguous: {} };
try { ZONES = { ...ZONES, ...require('../data/zone_names.json') }; } catch { /* facultatif */ }
function zoneLabel(name, levelId) {
  if (!name) return name;
  const last = String(name).split('/').pop();
  if (ZONES.exact[last]) return ZONES.exact[last];
  if (levelId != null && ZONES.levelIds[levelId]) return ZONES.levelIds[levelId];
  if (levelId != null) {
    for (const [pat, bySuffix] of Object.entries(ZONES.ambiguous)) {
      if (String(name).includes(pat) && bySuffix[levelId % 100]) return bySuffix[levelId % 100];
    }
  }
  for (const [pat, label] of ZONES.patterns) if (String(name).includes(pat)) return label;
  return name;
}
// Région d'une zone nommée « Région - Zone » (ex. « Thunder Wastes - Rainmist Jungle » -> « Thunder Wastes »).
function zoneRegion(label) { const m = /^(.+?) - /.exec(label || ''); return m && !/^Hideout$/i.test(m[1]) ? m[1] : null; }
function shortName(path, levelId) {
  const parts = String(path).split('/');
  return zoneLabel(parts[parts.length - 1] || path, levelId);
}

module.exports = { Tracker, cleanLine, zoneLabel, shortName, modeOf, isHardcoreSeason, TARTARUS_ENTRY, TARTARUS_MAX, STAR_MAX };
