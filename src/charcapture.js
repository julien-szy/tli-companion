// Personnages du jeu pour le TOB (planificateur du site) : à chaque connexion, le jeu écrit le personnage complet
// dans le log (bloc « GetPlayerData » : héros, équipement, sorts, talents, pactes, tablettes). L'app garde, pour
// chaque personnage, l'extrait du log dont le TOB a besoin pour recréer le build (le même que s'il lisait
// UE_game.log lui-même) : ses 2 dernières sessions, chacune = son bloc de connexion + les changements
// d'équipement / de sorts et les étoiles des pactspirits qui suivent. Rien d'autre du log n'est gardé.
// Envoyé au compte TLI Companion du joueur (privé) : le TOB propose alors « Depuis l'app » sans choisir de fichier.
// Le jeu coupe le bloc de connexion à ~30 rubriques, dans un ordre qui change à chaque fois : l'équipement porté
// (« +bag+wearItems ») ou les talents (« +geniusInfos+info ») manquent parfois à toutes les connexions gardées. On
// garde donc aussi, pour chaque personnage, la dernière connexion qui avait chacune de ces rubriques (réduite à ces
// rubriques : une connexion complète fait ~265 Ko) et les changements d'équipement porté depuis : le TOB reprend
// l'équipement de cette connexion et rejoue les changements, comme avec un log qui contiendrait toutes les sessions.
// Le jeu recrée UE_game.log à chaque lancement : les UE_game-backup-*.log sont relus au démarrage (readBackups).
// Depuis le 02/12/2026 le serveur n'écrit plus du tout « +bag » dans le bloc, alors qu'à chaque connexion le jeu écrit
// « ItemChange@ Update Id=... PageId=-1 SlotId=N » pour chaque objet porté (identifiant seulement, sans affixes). L'app
// garde donc durablement (données de l'app, voir main.js) le détail de chaque objet vu dans une rubrique « bag »
// (porté ou dans les sacs), par identifiant, et l'ajoute au dernier bloc de connexion quand celui-ci n'a pas
// l'équipement porté (« +bag+bags+99+items+N+Item... ») : le TOB y trouve le détail des objets portés.
// Objet jamais vu dans une rubrique « bag » (nouveau joueur) : reconstruit depuis un price check de l'hôtel des ventes
// fait sur lui (xchgitems.js), mis dans le même cache (marqué « x », remplacé dès que sa vraie fiche est vue).
const fs = require('fs');
const xchg = require('./xchgitems');
const path = require('path');
const readline = require('readline');

const START = 'RecvMessage STT----GetPlayerData';
const END = '----Socket RecvMessage End----';
const CHANGE = /ItemChange@ (Update|Add|Delete) Id=\d+_[0-9a-f-]+(?: BagNum=\d+)? in PageId=(-6|-1) SlotId=\d+/;
const GEAR_CHANGE = /ItemChange@ (Update|Add|Delete) Id=\d+_[0-9a-f-]+(?: BagNum=\d+)? in PageId=-1 SlotId=\d+/;
const SERVANT = /\+ServantInfos\+servantData|\+servantId \[|\+starLevel \[/;
const MAX_BLOCK_LINES = 30000;
const MAX_SESSION_EXTRA = 5000;
const MAX_GEAR_LOG = 5000;
const KEEP_SESSIONS = 2;
// Rubriques reprises d'une connexion plus ancienne quand le jeu les a coupées : [rubrique, sous-rubrique gardée].
const ANCHORS = [['bag', 'wearItems'], ['geniusInfos', 'info'], ['talentBlockInfluence'], ['heroCharacterv3OverView']];
const MAX_ITEMS = 800; // objets gardés dans le cache (les plus récemment vus)
const CACHE_PAGE = 99; // page de sac du bloc où le cache est ajouté (le TOB lit les objets de toutes les pages)
const BACKUPS = 3; // UE_game-backup-*.log relus au démarrage (les plus récents)
// « AttributeMgr:SetPlayerEquipment(BaseId=3711, GoldId=112212, 1) » (comparaison de l'infobulle) : base d'un légendaire.
const SET_EQUIP = /AttributeMgr:SetPlayerEquipment\(BaseId=(\d+), GoldId=(\d+),/;
const WORN_CHANGE = /ItemChange@ (Update|Add|Delete) Id=(\d+_[0-9a-f-]+)(?: BagNum=\d+)? in PageId=-1 SlotId=(\d+)/;
// Talents et mémoires changés en jeu : le jeu ne réécrit ni le nœud ni la mémoire (seulement à la connexion suivante).
const TALENT_EDIT = /MsgValue = Func_Talent_(RepentSuccess|AddPointSuccess)/;
const MEMORY_EDIT = /AudioEnum\s+== HeroSpecial_(Install|Uninstall)\b/;
let SEED_REFERS = {};
let GOLD_BASES = {}; // légendaire -> BaseId de sa base
try { ({ refers: SEED_REFERS = {}, goldBases: GOLD_BASES = {} } = require('../data/xchg-affixes.json')); } catch { /* facultatif */ }
const BACKUP_MAX_AGE = 30 * 86400000;
// Nom vu juste avant la connexion (« SwitchBattleAreaUtil:_JoinFight Pseudo#1234:700 ») : certaines connexions n'écrivent pas
// le groupe « +player » (nom, héros) ; on garde alors ce nom et on l'ajoute au bloc pour que le TOB le reconnaisse.
const JOIN = /_JoinFight (.+#\d+):\d+\s*$/;

// Nom du personnage dans un bloc : le premier « +Name [...] » du groupe « +player » (comme le TOB).
function charName(lines) {
  let inPlayer = false;
  for (const l of lines) {
    if (/^\+player\+/.test(l)) inPlayer = true;
    else if (/^\+/.test(l)) inPlayer = false;
    const n = inPlayer ? /\+Name \[(.+)\]\s*$/.exec(l) : /\+Name \[([^\]]+#\d+)\]/.exec(l);
    if (n) return n[1].trim();
  }
  return null;
}

// Lignes d'une rubrique du bloc (« +bag... » jusqu'à la rubrique suivante), ou seulement d'une de ses sous-rubriques :
// « +bag+wearItems » (1re clé) ou « |   +wearItems » (clé suivante), écrite alors « +bag+wearItems » (même colonne :
// le TOB la lit pareil). Le TOB imbrique les clés d'après la colonne de leur « + ».
function sectionLines(lines, top, sub) {
  const out = [];
  const col = top.length + 1; // colonne des clés directes de la rubrique
  const head = new RegExp(`^\\+${top}(?=[+ [\\]]|$)`);
  let inTop = false;
  let inSub = false;
  for (const l of lines) {
    if (l.startsWith('+')) {
      if (inTop) break;
      inTop = head.test(l);
    }
    if (!inTop) continue;
    if (!sub) { out.push(l); continue; }
    const first = l.indexOf('+');
    if (first < 0 || first > col) { if (inSub) out.push(l); continue; }
    const direct = l[col] === '+' && (first === col || l.startsWith(`+${top}+`));
    if (!direct) { if (inSub) break; continue; }
    const key = /^[^+ []+/.exec(l.slice(col + 1));
    if (key && key[0] === sub) {
      inSub = true;
      out.push(`+${top}` + l.slice(col));
    } else if (inSub) break;
  }
  return out.length ? out : null;
}

// Objets d'une rubrique « bag » : identifiant -> lignes du détail (« +Item+Id [...] » et ses enfants), chaque ligne
// gardée comme [décalage de colonne par rapport à « +Item », texte à partir de son premier « + »]. Seuls les objets
// portés (PageId -1) ou avec des affixes (équipement) sont gardés : pas les sorts, matériaux, etc.
function bagItems(lines) {
  const out = new Map();
  let cur = null; // { id, col, lines, gear, open }
  let inBag = false;
  const close = () => { if (cur && cur.gear) out.set(cur.id, cur.lines); cur = null; };
  for (const l of lines) {
    if (l.startsWith('+')) {
      if (inBag && !l.startsWith('+bag+')) break;
      inBag = l.startsWith('+bag+');
    }
    if (!inBag) continue;
    const m = /\+Item\+Id \[([^\]]+)\]\s*$/.exec(l);
    if (m) {
      close();
      cur = { id: m[1], col: l.lastIndexOf('+Item+Id'), lines: [[0, `+Item+Id [${m[1]}]`]], gear: false, open: true };
      continue;
    }
    if (!cur) continue;
    const first = l.indexOf('+');
    if (first < 0) continue;
    const rest = l.slice(first);
    if (cur.open && first > cur.col) {
      cur.lines.push([first - cur.col, rest]);
      if (/^\+(Prefix|Suffix|BaseAttrAffix)\+/.test(rest)) cur.gear = true;
    } else if (first === cur.col) {
      cur.open = false; // « +Index », « +PageId » : à côté de l'objet, plus dedans
      if (/^\+PageId \[-1\]/.test(rest)) cur.gear = true;
    } else close();
  }
  close();
  return out;
}

class CharCapture {
  constructor() {
    // nom -> { name, at, seasonId, sessions: [{ seq, lines, extra }], anchors: { rubrique: { seq, head, end, lines } },
    //          gearLog: [{ seq, line }] (changements d'équipement porté depuis l'ancre « bag »), rev }
    this.chars = new Map();
    this.seq = 0; // numéro de chaque connexion, dans l'ordre du log
    this.items = new Map(); // identifiant d'objet -> { at, lines } : détail vu dans une rubrique « bag » (durable)
    // nom -> { rubrique: { head, end, lines } } : dernières talents / tablettes / traits connus (durable). Le serveur
    // peut ne plus jamais les écrire (ordre des rubriques fixe depuis le 02/12/2026) : repris au lancement suivant.
    this.saved = new Map();
    this.onSave = null; // () => void : cache des objets ou rubriques gardées modifiés (à sauvegarder, saveData)
    // Price checks de l'hôtel des ventes (xchgitems.js) : objets portés reconstruits quand le jeu n'a pas écrit leur
    // détail. Dictionnaire refer -> affixe : data/xchg-affixes.json + appris ici (durable).
    this.pc = null; // requête en cours de lecture
    this.pcs = []; // derniers price checks (rejoués pour apprendre quand le détail d'un objet arrive plus tard)
    this.refers = {}; // appris
    this.goldBase = new Map(); // légendaire (GoldId) -> BaseId, vu dans « AttributeMgr:SetPlayerEquipment »
    this.block = null;
    this.joinName = null;
    this.current = null; // personnage de la session en cours
    this.onChange = null; // (name) => void : nouvelle connexion ou changement après la connexion
  }

  feed(line) {
    if (this.block) {
      if (line.includes(END)) {
        const lines = this.block;
        this.block = null;
        this._login([...lines, line]);
      } else if (this.block.length < MAX_BLOCK_LINES) this.block.push(line);
      return;
    }
    if (this.pc) {
      if (line.includes(xchg.PC_END)) { const l = this.pc; this.pc = null; this._priceCheck(l); }
      else if (this.pc.length < 2000) this.pc.push(line);
      return;
    }
    if (line.includes(START)) { this.block = [line]; return; }
    if (line.includes(xchg.PC_START)) { this.pc = []; return; }
    const eq = SET_EQUIP.exec(line);
    if (eq && +eq[2] > 0) this.goldBase.set(+eq[2], +eq[1]);
    const j = JOIN.exec(line);
    if (j) this.joinName = j[1].trim();
    const c = this.current && this.chars.get(this.current);
    if (!c) return;
    const edit = TALENT_EDIT.test(line) ? 'talents' : MEMORY_EDIT.test(line) ? 'memories' : null;
    if (edit && !c.edited[edit]) { c.edited = { ...c.edited, [edit]: true }; c.editRev = (c.editRev || 0) + 1; }
    if (CHANGE.test(line) || SERVANT.test(line)) {
      const s = c.sessions[c.sessions.length - 1];
      if (s.extra.length < MAX_SESSION_EXTRA) { s.extra.push(line); c.rev++; if (this.onChange) this.onChange(c.name); }
      if (c.anchors.bag && c.gearLog.length < MAX_GEAR_LOG && GEAR_CHANGE.test(line)) c.gearLog.push({ seq: s.seq, line });
    }
  }

  // Fin d'un fichier de log (backup relu, ou log recréé par le jeu) : rien ne continue dans le suivant.
  endFile() {
    this.block = null;
    this.pc = null;
    this.joinName = null;
    this.current = null;
  }

  _login(lines) {
    let name = charName(lines);
    if (!name) {
      name = this.joinName || this.current;
      if (!name) return;
      lines = [lines[0], `+player+Name [${name}]`, ...lines.slice(1)];
    }
    let c = this.chars.get(name);
    if (!c) {
      // Rubriques gardées d'un lancement précédent de l'app : plus anciennes que toute connexion lue (seq 0).
      const anchors = {};
      for (const [top, a] of Object.entries(this.saved.get(name) || {})) anchors[top] = { ...a, seq: 0 };
      c = { name, sessions: [], anchors, gearLog: [], rev: 0 };
    }
    const seq = ++this.seq;
    c.sessions.push({ seq, lines, extra: [] });
    c.edited = {}; // talents / mémoires changés en jeu depuis cette connexion
    if (c.sessions.length > KEEP_SESSIONS) c.sessions.splice(0, c.sessions.length - KEEP_SESSIONS);
    let save = false;
    for (const [top, sub] of ANCHORS) {
      const part = sectionLines(lines, top, sub);
      if (!part) continue;
      const a = { head: lines[0], end: lines[lines.length - 1], lines: part };
      c.anchors[top] = { seq, ...a };
      if (top === 'bag') c.gearLog = [];
      else { this.saved.set(name, { ...this.saved.get(name), [top]: a }); save = true; }
    }
    const seen = bagItems(lines);
    if (seen.size) {
      const at = Date.now();
      for (const [id, l] of seen) { this.items.delete(id); this.items.set(id, { at, lines: l }); }
      // La Map garde l'ordre d'ajout : les premiers sont les moins récemment vus.
      for (const id of this.items.keys()) { if (this.items.size <= MAX_ITEMS) break; this.items.delete(id); }
      save = true;
      // Price checks d'objets dont on n'avait pas le détail : de quoi apprendre leurs refers maintenant.
      for (const p of this.pcs) if (this._learn(p)) save = true;
    }
    if (save && this.onSave) this.onSave();
    const ts = /^\[(\d{4})\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d)/.exec(lines[0]);
    c.at = ts ? Date.UTC(+ts[1], +ts[2] - 1, +ts[3], +ts[4], +ts[5], +ts[6]) : Date.now();
    // « SeasonId » avec une majuscule (1601 = saison normale, 1631 = Hardcore) ; « seasonId » est autre chose.
    const sid = lines.map((l) => /\+SeasonId \[(\d+)\]/.exec(l)).find(Boolean);
    if (sid) c.seasonId = +sid[1];
    c.rev++;
    this.chars.set(name, c);
    this.current = name;
    if (this.onChange) this.onChange(name);
  }

  // Extrait du log pour ce personnage, dans l'ordre : ce que le TOB lit (extractFromLog).
  excerpt(name) {
    const c = this.chars.get(name);
    if (!c) return null;
    // Connexions gardées pour leurs rubriques (quand elles ne sont plus dans les sessions gardées), réduites à ces
    // rubriques, chacune suivie des changements d'équipement porté qui ont eu lieu jusqu'au bloc suivant de l'extrait.
    const kept = new Set(c.sessions.map((s) => s.seq));
    const blocks = new Map();
    for (const a of Object.values(c.anchors)) {
      if (kept.has(a.seq)) continue;
      const b = blocks.get(a.seq) || { seq: a.seq, lines: [a.head, `+player+Name [${c.name}]`], end: a.end };
      b.lines.push(...a.lines);
      blocks.set(a.seq, b);
    }
    const old = [...blocks.values()].sort((x, y) => x.seq - y.seq);
    old.forEach((b, i) => {
      const next = i + 1 < old.length ? old[i + 1].seq : c.sessions[0].seq;
      b.lines.push(b.end);
      b.extra = c.gearLog.filter((g) => g.seq >= b.seq && g.seq < next).map((g) => g.line);
    });
    const last = c.sessions[c.sessions.length - 1];
    const sessions = c.sessions.map((s) => (s === last ? { ...s, lines: this._withCachedGear(s) } : s));
    return [...old, ...sessions].flatMap((s) => [...s.lines, ...s.extra]).join('\n');
  }

  // Dernier bloc de connexion sans l'équipement porté : on y ajoute le détail (cache) des objets portés depuis cette
  // connexion (le jeu écrit leurs identifiants juste après, « ItemChange@ ... PageId=-1 »), avant la ligne de fin.
  _withCachedGear(s) {
    if (s.lines.some((l) => l.startsWith('+bag+wearItems'))) return s.lines;
    const ids = [];
    for (const l of s.extra) {
      const m = /ItemChange@ (?:Update|Add) Id=(\d+_[0-9a-f-]+)(?: BagNum=\d+)? in PageId=-1 /.exec(l);
      if (m && !ids.includes(m[1]) && this.items.has(m[1])) ids.push(m[1]);
    }
    if (!ids.length) return s.lines;
    const add = [];
    ids.forEach((id, k) => {
      const prefix = `+bag+bags+${CACHE_PAGE}+items+${k + 1}`;
      for (const [off, rest] of this.items.get(id).lines) add.push(off ? ' '.repeat(prefix.length + off) + rest : prefix + rest);
    });
    return [...s.lines.slice(0, -1), ...add, s.lines[s.lines.length - 1]];
  }

  // Dictionnaire refer -> affixe complet : celui de l'app (data/) et ce qu'elle a appris.
  _dict() { return { ...SEED_REFERS, ...this.refers }; }

  _learn(pc) {
    const dict = this._dict();
    const before = Object.keys(dict).length;
    xchg.learn(pc, this.items, dict);
    for (const k of Object.keys(dict)) if (!SEED_REFERS[k] && !this.refers[k]) this.refers[k] = dict[k];
    return Object.keys(dict).length > before;
  }

  // Objets portés à la dernière connexion du personnage (identifiants écrits juste après le bloc, puis changements).
  _worn(c) {
    const s = c && c.sessions[c.sessions.length - 1];
    const slots = new Map();
    for (const l of s ? s.extra : []) {
      const m = WORN_CHANGE.exec(l);
      if (!m) continue;
      if (m[1] !== 'Delete') slots.set(m[3], m[2]);
      else if (slots.get(m[3]) === m[2]) slots.delete(m[3]);
    }
    return slots;
  }

  // Price check : apprend ses refers (objet connu), sinon reconstruit l'objet porté qu'il décrit (s'il n'y en a qu'un).
  _priceCheck(lines) {
    const pc = xchg.readPriceCheck(lines);
    if (!pc) return;
    this.pcs.push(pc);
    if (this.pcs.length > 30) this.pcs.shift();
    let save = this._learn(pc);
    const c = this.current && this.chars.get(this.current);
    const base = pc.gold ? this.goldBase.get(pc.gold) || GOLD_BASES[pc.gold] || [...this.items.values()].map((it) => xchg.readItem(it.lines)).find((it) => it.gold === pc.gold)?.base : pc.base;
    if (c && base) {
      // Objet porté de cette base dont le détail n'est pas connu : il doit être le seul (deux bagues de même base : la
      // 2e est celle qui reste inconnue). Sinon un seul déjà reconstruit de cette base : mis à jour (objet modifié).
      const sameBase = [...new Set(this._worn(c).values())].filter((uid) => +uid.split('_')[0] === base);
      const unknown = sameBase.filter((uid) => !this.items.has(uid));
      const rebuilt = sameBase.filter((uid) => this.items.has(uid) && this.items.get(uid).src === 'x');
      const cand = unknown.length ? unknown : rebuilt;
      const built = cand.length === 1 ? xchg.buildItem(cand[0], pc, this._dict()) : null;
      if (built) {
        this.items.delete(cand[0]);
        this.items.set(cand[0], { at: Date.now(), lines: built, src: 'x' });
        save = true;
        c.rev++;
        if (this.onChange) this.onChange(c.name);
      }
    }
    if (save && this.onSave) this.onSave();
  }

  // Ce qui manque au dernier personnage connecté pour le TOB : objets portés sans détail (ni dans le bloc, ni dans le
  // cache), talents absents (ni dans le bloc, ni gardés d'une connexion précédente).
  gaps(name) {
    const c = this.chars.get(name);
    const s = c && c.sessions[c.sessions.length - 1];
    if (!s) return null;
    // Appelé à chaque rafraîchissement de l'accueil : recalculé seulement si le perso ou le cache a changé.
    const memo = `${name}|${c.rev}|${this.items.size}|${c.editRev || 0}`;
    if (this._gaps && this._gaps.memo === memo) return this._gaps.val;
    const val = this._gapsOf(c, s);
    this._gaps = { memo, val };
    return val;
  }

  _gapsOf(c, s) {
    const inBlock = bagItems(s.lines);
    const worn = [...new Set(this._worn(c).values())];
    return {
      gear: worn.filter((uid) => !inBlock.has(uid) && !this.items.has(uid)).length,
      worn: worn.length,
      talents: !s.lines.some((l) => l.startsWith('+geniusInfos+info')) && !c.anchors.geniusInfos,
      edited: Object.keys(c.edited || {}), // « talents », « memories » : changés en jeu depuis la connexion
    };
  }

  // Gardé entre deux lancements de l'app : { items: { identifiant: [at, lignes, 'x' si reconstruit] },
  // anchors: { nom: { rubrique: ... } }, refers: { refer: { id, g } } }.
  saveData() {
    const items = {};
    for (const [id, it] of this.items) items[id] = it.src ? [it.at, it.lines, it.src] : [it.at, it.lines];
    return { items, anchors: Object.fromEntries(this.saved), refers: this.refers };
  }

  loadData(d) {
    const list = Object.entries((d && d.items) || {}).filter(([, v]) => Array.isArray(v) && Array.isArray(v[1]))
      .sort((a, b) => a[1][0] - b[1][0]);
    for (const [id, [at, lines, src]] of list.slice(-MAX_ITEMS)) this.items.set(id, src === 'x' ? { at, lines, src } : { at, lines });
    for (const [k, v] of Object.entries((d && d.refers) || {})) if (v && typeof v.id === 'string') this.refers[k] = { id: v.id, g: v.g === 'Suffix' ? 'Suffix' : 'Prefix' };
    for (const [name, anchors] of Object.entries((d && d.anchors) || {})) {
      const ok = {};
      for (const [top, a] of Object.entries(anchors || {}))
        if (ANCHORS.some(([t]) => t === top && t !== 'bag') && a && typeof a.head === 'string' && Array.isArray(a.lines)) ok[top] = a;
      if (Object.keys(ok).length) this.saved.set(name, ok);
    }
  }

  list() {
    return [...this.chars.values()].map((c) => ({ name: c.name, at: c.at, seasonId: c.seasonId || null, rev: c.rev }));
  }
}

// Relit les UE_game-backup-*.log du dossier du log (les plus récents, du plus ancien au plus récent), à faire avant le
// log lui-même : le jeu recrée UE_game.log à chaque lancement, l'équipement ou les talents d'hier sont dans les backups.
async function readBackups(cap, logFile) {
  const dir = path.dirname(logFile);
  let names;
  try { names = await fs.promises.readdir(dir); } catch { return 0; }
  const files = [];
  for (const n of names.filter((x) => /^UE_game-backup-.*\.log$/i.test(x)).sort().slice(-BACKUPS)) {
    try {
      const st = await fs.promises.stat(path.join(dir, n));
      if (Date.now() - st.mtimeMs < BACKUP_MAX_AGE) files.push(path.join(dir, n));
    } catch { /* fichier supprimé entre-temps */ }
  }
  for (const f of files) {
    try {
      const rl = readline.createInterface({ input: fs.createReadStream(f, { encoding: 'utf8' }), crlfDelay: Infinity });
      for await (const l of rl) cap.feed(l);
    } catch (e) { console.error('backup log:', e.message); }
    cap.endFile();
  }
  return files.length;
}

module.exports = { CharCapture, charName, sectionLines, bagItems, readBackups };
