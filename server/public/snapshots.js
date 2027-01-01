// Snapshots d'un build (champ « versions » des codes TorchOfBuilding, 0.15.0 et après : docs/build-format.md §17) et
// ce qui change entre deux builds. Partagé par la page (viewer.js, window.BuildSnaps) et le serveur (buildVersions.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BuildSnaps = factory();
})(typeof self !== 'undefined' ? self : this, () => {
const MAX_SNAPS = 200, MAX_OPS = 50000, MAX_SIZE = 64 * 1024 * 1024; // un code est écrit par n'importe qui
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function wornItems(b) {
  const inv = (Array.isArray(b && b.inventory) ? b.inventory : []).filter((x) => x && x.id != null);
  const eq = b && b.equipped && typeof b.equipped === 'object' && !Array.isArray(b.equipped) ? b.equipped : null;
  if (inv.length && eq) {
    const out = [];
    for (const [slot, id] of Object.entries(eq)) {
      if (id == null || id === 0 || id === '') continue;
      const it = inv.find((x) => String(x.id) === String(id));
      if (it) out.push({ ...it, slot });
    }
    if (out.length || !Array.isArray(b.items)) return out;
  }
  return (Array.isArray(b && b.items) ? b.items : []).filter(Boolean);
}

const names = (a) => (Array.isArray(a) ? a : []).map((x) => String((x && typeof x === 'object' ? x.name : x) || '').slice(0, 80)).filter(Boolean);
// Ajoutés et retirés entre deux listes de noms (un nom en double compte deux fois).
function listDiff(a, b) {
  const rest = a.slice(), add = [];
  for (const x of b) { const i = rest.indexOf(x); if (i >= 0) rest.splice(i, 1); else add.push(x); }
  return add.length || rest.length ? { add: add.slice(0, 20), del: rest.slice(0, 20) } : null;
}
const supports = (s) => JSON.stringify(names(s && s.supports).sort());

// Ce qui change de a à b : { gear: [[emplacement, avant, après]], stats: [objets gardés aux affixes différents],
// skills, pacts, talents, hero: { add, del }, supports: [compétences aux soutiens différents], slates, follower }.
function diff(a, b) {
  const out = {};
  const slots = (x) => new Map(wornItems(x).filter((i) => i && i.name).map((i) => [String(i.slot || i.name), i]));
  const A = slots(a), B = slots(b);
  const gear = [], stats = [];
  for (const s of new Set([...A.keys(), ...B.keys()])) {
    const x = A.get(s), y = B.get(s);
    const from = x ? String(x.name).slice(0, 80) : '', to = y ? String(y.name).slice(0, 80) : '';
    if (from !== to) gear.push([s.slice(0, 40), from, to]);
    else if (JSON.stringify(x.lines || []) !== JSON.stringify(y.lines || [])) stats.push(to);
  }
  if (gear.length) out.gear = gear.slice(0, 20);
  if (stats.length) out.stats = stats.slice(0, 20);
  const skills = (x) => { const s = (x && x.skills) || {}; return [...(Array.isArray(s.active) ? s.active : []), ...(Array.isArray(s.passive) ? s.passive : [])].filter((k) => k && k.name); };
  const sa = skills(a), sb = skills(b);
  const put = (k, d) => { if (d) out[k] = d; };
  put('skills', listDiff(names(sa), names(sb)));
  const sup = sb.filter((s) => { const o = sa.find((x) => x.name === s.name); return o && supports(o) !== supports(s); }).map((s) => String(s.name).slice(0, 80));
  if (sup.length) out.supports = sup.slice(0, 20);
  put('pacts', listDiff(names(a.pactspirits), names(b.pactspirits)));
  const boards = (x) => (Array.isArray(x.talents) ? x.talents : []).map((t) => String((t && t.board) || '').replace(/_/g, ' ').slice(0, 60)).filter(Boolean);
  put('talents', listDiff(boards(a), boards(b)));
  if (!out.talents && JSON.stringify(a.talents || []) !== JSON.stringify(b.talents || [])) out.talents = { add: [], del: [] };
  const hero = (x) => { const t = x.traits || {}; return [String(x.hero || '').split('|').reverse().join(', ').slice(0, 80), ...names(t.picks)].filter(Boolean); };
  put('hero', listDiff(hero(a), hero(b)));
  if (JSON.stringify(a.slates || []) !== JSON.stringify(b.slates || [])) out.slates = true;
  const fol = (x) => String((x.follower && x.follower.name) || '').slice(0, 80);
  if (fol(a) !== fol(b)) out.follower = { add: fol(b) ? [fol(b)] : [], del: fol(a) ? [fol(a)] : [] };
  return out;
}

// JSON Patch (RFC 6902), seulement add, remove et replace, comme TorchOfBuilding. Modifie doc ; une erreur arrête tout.
function applyPatch(doc, ops) {
  for (const op of ops) {
    if (!isObj(op) || !['add', 'remove', 'replace'].includes(op.op) || typeof op.path !== 'string') throw new Error('bad operation');
    if (op.op !== 'remove' && !own(op, 'value')) throw new Error('no value');
    if (op.path === '') { if (op.op === 'remove') throw new Error('bad path'); doc = op.value; continue; }
    if (op.path[0] !== '/') throw new Error('bad path');
    const keys = op.path.slice(1).split('/').map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'));
    if (keys.includes('__proto__')) throw new Error('bad path');
    const last = keys.pop();
    let at = doc;
    for (const k of keys) {
      if (!at || typeof at !== 'object' || !own(at, k) || (Array.isArray(at) && !/^(0|[1-9]\d*)$/.test(k))) throw new Error('bad path');
      at = at[k];
    }
    if (Array.isArray(at)) {
      const i = last === '-' && op.op === 'add' ? at.length : /^(0|[1-9]\d*)$/.test(last) ? Number(last) : -1;
      if (i < 0 || i > at.length || (op.op !== 'add' && i === at.length)) throw new Error('bad index');
      if (op.op === 'add') at.splice(i, 0, op.value); else if (op.op === 'remove') at.splice(i, 1); else at[i] = op.value;
    } else if (isObj(at)) {
      if (op.op !== 'add' && !own(at, last)) throw new Error('bad path');
      if (op.op === 'remove') delete at[last]; else at[last] = op.value;
    } else throw new Error('bad path');
  }
  return doc;
}

// Les snapshots d'un build, du plus ancien au plus récent : [{ n, name, note, date, level, dps, build }]. build : null si
// on ne peut pas le reconstruire. Une ancienne app peut avoir laissé la liste dans les parts d'une variante.
function read(b) {
  const list = isObj(b && b.loadouts) && Array.isArray(b.loadouts.list) ? b.loadouts.list : [];
  const src = [b, ...list.map((l) => l && l.parts)].map((x) => x && x.versions).find((v) => Array.isArray(v) && v.length);
  if (!src) return [];
  const txt = (x, max) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
  const num = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
  let prev = null, ops = 0, size = 0; // prev : le build d'avant, en JSON
  return src.slice(0, MAX_SNAPS).map((x, i) => {
    const s = isObj(x) ? x : {};
    let build = null;
    try {
      if (isObj(s.build)) build = JSON.parse(JSON.stringify(s.build));
      else if (Array.isArray(s.patch) && prev != null && (ops += s.patch.length) <= MAX_OPS) build = applyPatch(JSON.parse(prev), JSON.parse(JSON.stringify(s.patch)));
      if (!isObj(build)) build = null;
      prev = build && JSON.stringify(build);
      if (prev && (size += prev.length) > MAX_SIZE) { build = null; prev = null; }
    } catch { build = null; prev = null; }
    return { n: i + 1, name: txt(s.name, 80), note: txt(s.note, 2000), date: /^\d{4}-\d{2}-\d{2}/.test(s.date) ? s.date.slice(0, 10) : '', level: num(s.level), dps: num(s.dps), build };
  });
}
return { read, applyPatch, diff, wornItems };
});
