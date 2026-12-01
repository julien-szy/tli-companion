// Programme bêta (voir server/beta.js) : l'app repère dans le log ce qui sert à comparer le TOB au jeu et n'en garde
// que des valeurs. Rien d'autre du log n'est gardé ni envoyé.
//   - Fiche de stats : quand l'onglet Attributs (touche C) est ouvert, le jeu écrit ~270 lignes
//       « RoleAttrMgr@Attri.Id  Total Life  10500 » puis « RoleAttrMgr@[1] = 2270[, [2] = 2300] »,
//     et les réécrit à chaque mise à jour. Passes fusionnées ; une fiche toutes les 30 s au plus, ou après un silence.
//   - Mannequin : « WoodenMan Run » … « WoodenMan Destory » (sic), avec chaque seconde
//       « WoodenManMgr@GetDefenseValue » suivi d'une ligne qui ne contient que la valeur ; et les messages
//       « MsgMgr@:Show MsgValue = Func_WoodenMan_NoticeN ». Le DPS du compteur Recount n'est pas dans le log.
const ATTR_NAME = /RoleAttrMgr@Attri\.Id\s+(.+?)\s+(\d+)\s*$/;
const ATTR_VAL = /RoleAttrMgr@\[1\] = ([-\d.eE+]+)(?:, \[2\] = ([-\d.eE+]+))?/;
const TS = /^\[(\d{4})\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d):(\d{3})\]/;
const VALUE_LINE = /\[Game\]\s+(-?\d+(?:\.\d+)?)\s*$/;
const NOTICE = /Func_WoodenMan_Notice(\d+)/;
const MIN_SHEET = 20;       // en dessous : fiche partielle, ignorée
const SHEET_IDLE_MS = 4000; // silence après lequel une fiche en cours est considérée complète
const SHEET_EVERY_MS = 30000;
const MAX_DUMMY_MS = 2 * 3600000;

const tsOf = (line) => {
  const m = TS.exec(line);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], +m[7]).getTime() : null; // heure locale, comme le jeu l'écrit
};

class BetaCapture {
  constructor() {
    this.sheet = null;     // { at, ids: Set, values: {}, name }
    this.attrName = null;
    this.dummy = null;     // { start, defenses: [], notices: [] }
    this.wantDefense = false;
    this.lastTs = null;
    this.charName = () => null; // personnage en cours (fourni par main.js, depuis CharCapture)
    this.onSheet = null;  // ({ at, char, values, inDummy }) => void
    this.onDummy = null;  // ({ at, char, data }) => void
  }

  feed(line) {
    const ts = tsOf(line);
    if (ts) this.lastTs = ts;
    // Fiche commencée puis plus rien depuis un moment : terminée.
    if (this.sheet && ts && ts - this.sheet.last > SHEET_IDLE_MS) this._endSheet();

    if (this.wantDefense) {
      this.wantDefense = false;
      const v = VALUE_LINE.exec(line);
      if (v && this.dummy) { this.dummy.defenses.push({ v: +v[1], t: this.lastTs }); return; }
    }
    if (line.includes('RoleAttrMgr@')) { this._attr(line); return; }
    if (!line.includes('WoodenMan')) return;
    if (line.includes('WoodenManMgr@GetDefenseValue')) { if (this.dummy) this.wantDefense = true; return; }
    if (/\[Game\] WoodenMan Run\s*$/.test(line)) {
      if (!this.dummy) this.dummy = { start: this.lastTs, defenses: [], notices: [] };
      return;
    }
    if (/\[Game\] WoodenMan Destory\s*$/.test(line)) { this._endDummy(); return; }
    const n = NOTICE.exec(line);
    if (n && this.dummy && line.includes('MsgMgr@')) this.dummy.notices.push({ n: +n[1], t: this.lastTs });
  }

  _attr(line) {
    const n = ATTR_NAME.exec(line);
    if (n) {
      const id = +n[2];
      // Le jeu réécrit la fiche en continu tant que l'onglet est ouvert (passes parfois partielles) : les passes
      // sont fusionnées, et une fiche part au plus toutes les 30 s (ou quand le log se tait).
      if (this.sheet && this.sheet.ids.has(id) && this.lastTs - this.sheet.at >= SHEET_EVERY_MS) this._endSheet();
      if (!this.sheet) this.sheet = { at: this.lastTs, ids: new Set(), values: {}, last: this.lastTs };
      this.sheet.ids.add(id);
      this.sheet.last = this.lastTs;
      this.sheet.wall = Date.now();
      this.attrName = n[1].trim();
      return;
    }
    const v = ATTR_VAL.exec(line);
    if (v && this.sheet && this.attrName) {
      this.sheet.values[this.attrName] = v[2] != null ? [+v[1], +v[2]] : [+v[1]];
      this.sheet.last = this.lastTs;
      this.attrName = null;
    }
  }

  _endSheet() {
    const s = this.sheet;
    this.sheet = null;
    this.attrName = null;
    if (!s || Object.keys(s.values).length < MIN_SHEET) return;
    if (this.onSheet) this.onSheet({ at: s.at, char: this.charName(), values: s.values, inDummy: !!this.dummy });
  }

  // Résumé d'une séance (ou d'un morceau de séance, depuis fromTs) : défense médiane, min, max, messages.
  _summary(d, fromTs, end) {
    const start = Math.max(d.start, fromTs || 0);
    const defs = d.defenses.filter((x) => x.t == null || x.t >= start).map((x) => x.v).sort((a, b) => a - b);
    return {
      start, end, samples: defs.length,
      defense: defs.length ? defs[Math.floor(defs.length / 2)] : null,
      defenseMin: defs.length ? defs[0] : null, defenseMax: defs.length ? defs[defs.length - 1] : null,
      notices: d.notices.filter((n) => n.t == null || n.t >= start).slice(0, 50),
    };
  }

  _endDummy() {
    const d = this.dummy;
    this.dummy = null;
    this.wantDefense = false;
    if (!d || d.start == null || this.lastTs == null) return;
    const end = this.lastTs;
    if (end - d.start < 1000 || end - d.start > MAX_DUMMY_MS) return;
    if (this.onDummy) this.onDummy({ at: d.start, char: this.charName(), data: this._summary(d, d.start, end) });
  }

  // Protocole de test terminé pendant une séance au mannequin encore ouverte : envoie le morceau depuis fromTs
  // (heure du log au départ du protocole) sans fermer la séance.
  segment(fromTs) {
    const d = this.dummy;
    if (!d || d.start == null || this.lastTs == null) return false;
    const data = this._summary(d, fromTs, this.lastTs);
    if (data.end - data.start < 1000) return false;
    if (this.onDummy) this.onDummy({ at: data.start, char: this.charName(), data, partial: true });
    return true;
  }

  // Appelé régulièrement (horloge réelle) : termine une fiche restée en suspens (onglet fermé, le log se tait).
  flush(now = Date.now(), force = false) {
    if (this.sheet && (force || now - (this.sheet.wall || 0) > SHEET_IDLE_MS)) this._endSheet();
  }

  get inDummy() { return !!this.dummy; }
}

module.exports = { BetaCapture };
