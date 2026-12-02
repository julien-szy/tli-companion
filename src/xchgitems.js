// Objets portés reconstruits depuis les price checks de l'hôtel des ventes, en secours quand la connexion n'a pas écrit
// l'équipement (rubrique « +bag ») et que le cache (charcapture.js) ne connaît pas l'objet.
//
// Un price check écrit sa requête dans le log (« ----Socket SendMessage STT----XchgSearchPrice », format arbre « + »,
// fin « ----Socket SendMessage End---- ») : « +typ3 » = catégorie, puis des filtres { key, params, refer } :
//   key 4  refer = BaseId de l'objet (rare)          key 1  params+1+min = niveau
//   key 16 refer = identifiant du légendaire (= UniqueItmId de l'objet)
//   key 5  un affixe : refer « <affixe de recherche>[_d1[_d2]]..._mtN » (mt3 préfixe, mt4 suffixe, mt6 légendaire),
//          params+K+min = K-ième valeur du jet de l'objet (préremplie par le jeu ; vide pour un affixe fixe).
// Les affixes y sont dans l'ordre de l'objet : préfixes puis suffixes. Pas de lignes de base (BaseAttrAffix), ni
// FixedBaseAffix, ni corrosion. L'identifiant de recherche n'est pas celui de l'affixe de l'objet : un dictionnaire
// (data/xchg-affixes.json + appris par l'app) donne l'affixe à partir du refer. Il s'apprend tout seul : un price check
// sur un objet dont le détail est connu (cache) apparie ses affixes à ceux de l'objet, valeur par valeur.
const PC_START = 'SendMessage STT----XchgSearchPrice';
const PC_END = '----Socket SendMessage End----';
const MT_GROUP = { 3: 'Prefix', 4: 'Suffix', 6: 'Prefix' }; // légendaire : tous dans Prefix (le TOB lit Prefix puis Suffix)

// Arbre « + » du jeu (comme companion/import/dump-parser.ts du TOB) : imbrication donnée par la colonne du premier « + ».
function parseTree(lines) {
  const root = {};
  const stack = [{ col: -1, node: root }];
  for (const raw of lines) {
    const line = raw.replace(/\r$/, '');
    const first = line.indexOf('+');
    if (first < 0 || /^\[\d{4}\./.test(line)) continue;
    const vm = /\s\[(.*)\]\s*$/.exec(line);
    const pathPart = vm ? line.slice(0, vm.index) : line.trimEnd();
    if (pathPart.endsWith('...')) continue;
    const segs = [];
    for (let i = first; i < pathPart.length; i++) {
      if (pathPart[i] !== '+') continue;
      const end = pathPart.indexOf('+', i + 1);
      const key = pathPart.slice(i + 1, end < 0 ? pathPart.length : end).trim();
      if (key) segs.push({ key, col: i });
    }
    if (!segs.length) continue;
    while (stack.length > 1 && stack[stack.length - 1].col >= segs[0].col) stack.pop();
    let node = stack[stack.length - 1].node;
    segs.forEach((s, k) => {
      if (k === segs.length - 1 && vm) { node[s.key] = vm[1]; return; }
      const next = node[s.key];
      const child = next && typeof next === 'object' ? next : (node[s.key] = {});
      stack.push({ col: s.col, node: child });
      node = child;
    });
  }
  return root;
}
const obj = (n) => (n && typeof n === 'object' ? n : {});
const list = (n) => Object.entries(obj(n)).filter(([k]) => /^\d+$/.test(k)).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const num = (v) => (typeof v === 'string' && v !== '' && Number.isFinite(+v) ? +v : undefined);

// Requête d'un price check -> { typ, gold, base, level, affixes: [{ refer, mt, vals }] } (null sans affixe).
function readPriceCheck(lines) {
  const t = parseTree(lines);
  const pc = { typ: num(t.typ3), gold: undefined, base: undefined, level: undefined, affixes: [] };
  for (const f of list(t.filters)) {
    const key = num(f.key);
    const refer = typeof f.refer === 'string' ? f.refer : '';
    const params = list(f.params).map((p) => num(obj(p).min));
    if (key === 16 && num(refer)) pc.gold = num(refer);
    else if (key === 4 && num(refer)) pc.base = num(refer);
    else if (key === 1 && params[0] > 0) pc.level = params[0];
    else if (key === 5 && refer) {
      const mt = /_mt(\d+)$/.exec(refer);
      pc.affixes.push({ refer, mt: mt ? +mt[1] : null, vals: params.filter((v) => v !== undefined) });
    }
  }
  return pc.affixes.length && (pc.gold || pc.base) ? pc : null;
}

// Détail d'un objet du cache ([décalage, texte] par ligne, voir charcapture.js) -> { base, gold, level, Prefix, Suffix }.
function readItem(rel) {
  const it = obj(parseTree(rel.map(([off, rest]) => ' '.repeat(off) + rest)).Item);
  const affixes = (n) => list(n).map((a) => ({ id: obj(a).Id, args: list(obj(a).DynArgs).map(num) }));
  return { base: num(it.BaseId), gold: num(it.UniqueItmId) || undefined, level: num(it.Level), Prefix: affixes(it.Prefix), Suffix: affixes(it.Suffix) };
}

// Clé du dictionnaire : le refer ; pour un légendaire, ses affixes lui sont propres (« <légendaire>|<refer> »).
const dictKey = (pc, a) => (a.mt === 6 && pc.gold ? `${pc.gold}|${a.refer}` : a.refer);
const sameVals = (a, b) => a.length === b.length && a.every((v, i) => Math.round(v) === Math.round(b[i]));

// Appariement des affixes du price check à ceux d'un objet connu : dans l'ordre quand les valeurs sont les mêmes, sinon
// l'affixe du même groupe (préfixes / suffixes) qui a les mêmes valeurs. null si un affixe ne trouve pas sa paire.
function matchItem(pc, item) {
  if (pc.gold ? item.gold !== pc.gold : item.base !== pc.base || item.gold) return null;
  const groups = pc.gold ? { 6: [...item.Prefix, ...item.Suffix] } : { 3: item.Prefix, 4: item.Suffix };
  const used = new Set();
  const pos = {};
  const out = [];
  for (const a of pc.affixes) {
    const g = groups[a.mt];
    if (!g) return null;
    const i = pos[a.mt] || 0;
    pos[a.mt] = i + 1;
    let k = i < g.length && !used.has(g[i]) && sameVals(a.vals, g[i].args) ? i : -1;
    if (k < 0) k = g.findIndex((x) => !used.has(x) && sameVals(a.vals, x.args));
    if (k < 0) return null;
    used.add(g[k]);
    out.push({ key: dictKey(pc, a), id: g[k].id, g: pc.gold ? 'Prefix' : a.mt === 3 ? 'Prefix' : 'Suffix' });
  }
  const total = Object.values(groups).reduce((n, g) => n + g.length, 0);
  return used.size === total ? out : null; // tous les affixes de l'objet cochés
}

// Apprend les refers d'un price check à partir des objets connus (Map identifiant -> { lines }). Renvoie le nombre
// de nouvelles entrées ajoutées à dict ({ clé: { id, g } }).
function learn(pc, items, dict) {
  let found = null;
  for (const it of items.values()) {
    if (it.src === 'x') continue; // objet reconstruit : rien à apprendre de lui
    const m = matchItem(pc, readItem(it.lines));
    if (!m) continue;
    if (found && JSON.stringify(found) !== JSON.stringify(m)) return 0; // deux objets, deux réponses : on ne sait pas
    found = m;
  }
  let n = 0;
  for (const e of found || []) if (!dict[e.key]) { dict[e.key] = { id: e.id, g: e.g }; n++; }
  return n;
}

// Détail de l'objet (lignes [décalage, texte] du cache) reconstruit depuis un price check, ou null si un refer est inconnu.
function buildItem(uid, pc, dict) {
  const groups = { Prefix: [], Suffix: [] };
  for (const a of pc.affixes) {
    const d = dict[dictKey(pc, a)] || (a.mt !== 6 ? null : dict[a.refer]);
    if (!d || !groups[d.g || MT_GROUP[a.mt]]) return null;
    groups[d.g || MT_GROUP[a.mt]].push({ id: d.id, args: a.vals });
  }
  const fmt = (v) => (Number.isInteger(v) ? `${v}.0` : String(v));
  const out = [[0, `+Item+Id [${uid}]`]];
  out.push([5, `+BaseId [${pc.base || uid.split('_')[0]}]`]);
  if (pc.gold) out.push([5, `+UniqueItmId [${pc.gold}]`]);
  if (pc.level) out.push([5, `+Level [${pc.level}]`]);
  for (const g of ['Prefix', 'Suffix']) {
    groups[g].forEach((a, i) => {
      const entry = i === 0 ? 5 : 5 + g.length + 1; // « +Prefix+1+Id » puis « +2+Id » sous « +Prefix »
      out.push([entry, `${i === 0 ? `+${g}` : ''}+${i + 1}+Id [${a.id}]`]);
      const dyn = 5 + g.length + 1 + `+${i + 1}`.length;
      a.args.forEach((v, k) => out.push(k === 0 ? [dyn, `+DynArgs+1 [${fmt(v)}]`] : [dyn + '+DynArgs'.length, `+${k + 1} [${fmt(v)}]`]));
    });
  }
  return out;
}

module.exports = { PC_START, PC_END, parseTree, readPriceCheck, readItem, matchItem, learn, buildItem, dictKey };
