// Personnages du jeu pour le TOB (planificateur du site) : à chaque connexion, le jeu écrit le personnage complet
// dans le log (bloc « GetPlayerData » : héros, équipement, sorts, talents, pactes, tablettes). L'app garde, pour
// chaque personnage, l'extrait du log dont le TOB a besoin pour recréer le build (le même que s'il lisait
// UE_game.log lui-même) : ses 2 dernières sessions, chacune = son bloc de connexion + les changements
// d'équipement / de sorts et les étoiles des pactspirits qui suivent. Rien d'autre du log n'est gardé.
// Envoyé au compte TLI Companion du joueur (privé) : le TOB propose alors « Depuis l'app » sans choisir de fichier.
const START = 'RecvMessage STT----GetPlayerData';
const END = '----Socket RecvMessage End----';
const CHANGE = /ItemChange@ (Update|Add|Delete) Id=\d+_[0-9a-f-]+(?: BagNum=\d+)? in PageId=(-6|-1) SlotId=\d+/;
const SERVANT = /\+ServantInfos\+servantData|\+servantId \[|\+starLevel \[/;
const MAX_BLOCK_LINES = 30000;
const MAX_SESSION_EXTRA = 5000;
const KEEP_SESSIONS = 2;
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

class CharCapture {
  constructor() {
    this.chars = new Map(); // nom -> { name, at, seasonId, sessions: [{ lines: [], extra: [] }], rev }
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
    if (line.includes(START)) { this.block = [line]; return; }
    const j = JOIN.exec(line);
    if (j) this.joinName = j[1].trim();
    const c = this.current && this.chars.get(this.current);
    if (!c) return;
    if (CHANGE.test(line) || SERVANT.test(line)) {
      const s = c.sessions[c.sessions.length - 1];
      if (s.extra.length < MAX_SESSION_EXTRA) { s.extra.push(line); c.rev++; if (this.onChange) this.onChange(c.name); }
    }
  }

  _login(lines) {
    let name = charName(lines);
    if (!name) {
      name = this.joinName || this.current;
      if (!name) return;
      lines = [lines[0], `+player+Name [${name}]`, ...lines.slice(1)];
    }
    const c = this.chars.get(name) || { name, sessions: [], rev: 0 };
    c.sessions.push({ lines, extra: [] });
    if (c.sessions.length > KEEP_SESSIONS) c.sessions.splice(0, c.sessions.length - KEEP_SESSIONS);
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
    return c.sessions.flatMap((s) => [...s.lines, ...s.extra]).join('\n');
  }

  list() {
    return [...this.chars.values()].map((c) => ({ name: c.name, at: c.at, seasonId: c.seasonId || null, rev: c.rev }));
  }
}

module.exports = { CharCapture, charName };
