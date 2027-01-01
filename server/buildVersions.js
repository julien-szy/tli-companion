// Versions d'un build partagé (/b/<id>) : l'auteur met son lien à jour avec un nouveau code, et chaque état reste
// consultable (/b/<id>?v=<n>), avec son niveau, son DPS et ce qui a changé depuis la version d'avant.
// build_views.code est toujours la dernière version. La version 1 n'est écrite qu'à la première mise à jour : un lien
// jamais mis à jour n'a aucune ligne ici.
const MAX_VERSIONS = 50; // par lien ; au-delà, l'auteur en supprime une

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
function diff(a, b, wornItems) {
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

module.exports = function ({ db, decodeTob1, summaryOf, wornItems }) {
  db.exec(`CREATE TABLE IF NOT EXISTS build_versions (
    build_id    TEXT NOT NULL,
    n           INTEGER NOT NULL,
    code        TEXT NOT NULL,
    summary     TEXT NOT NULL DEFAULT '{}',
    changes     TEXT NOT NULL DEFAULT '{}',
    note        TEXT NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (build_id, n)
  )`);
  const parse = (s) => { try { return JSON.parse(s) || {}; } catch { return {}; } };
  const changesOf = (from, to) => {
    const a = decodeTob1(from), b = decodeTob1(to);
    if (!a.ok || !b.ok) return '{}';
    try { return JSON.stringify(diff(a.build, b.build, wornItems)); } catch { return '{}'; }
  };
  const insert = (id, n, code, build, changes, note, at) => db.prepare('INSERT INTO build_versions (build_id, n, code, summary, changes, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, n, code, JSON.stringify(summaryOf(build)), changes, note, at);
  const last = (id) => db.prepare('SELECT MAX(n) n FROM build_versions WHERE build_id = ?').get(id).n || 0;
  return {
    MAX_VERSIONS,
    count: (id) => db.prepare('SELECT COUNT(*) c FROM build_versions WHERE build_id = ?').get(id).c,
    // De la plus récente à la plus ancienne, sans les codes. Vide tant que le lien n'a jamais été mis à jour.
    list: (id) => db.prepare('SELECT n, summary, changes, note, created_at FROM build_versions WHERE build_id = ? ORDER BY n DESC').all(id).map((r) => {
      const s = parse(r.summary);
      return { n: r.n, date: r.created_at, note: r.note, level: s.level ?? null, dps: s.dps ?? null, skill: s.skill || '', changes: parse(r.changes) };
    }),
    get: (id, n) => db.prepare('SELECT n, code, created_at FROM build_versions WHERE build_id = ? AND n = ?').get(id, n) || null,
    last,
    // v : la ligne de build_views avant la mise à jour ; d : le nouveau code décodé. À appeler dans une transaction.
    add(v, d, note) {
      let n = last(v.id);
      if (!n) { const old = decodeTob1(v.code); insert(v.id, 1, v.code, old.ok ? old.build : {}, '{}', '', v.created_at); n = 1; }
      insert(v.id, n + 1, d.code, d.build, changesOf(v.code, d.code), note, Date.now());
      return n + 1;
    },
    // Supprime une ancienne version (pas la dernière) ; la suivante se compare alors à celle d'avant.
    remove(id, n) {
      if (!db.prepare('DELETE FROM build_versions WHERE build_id = ? AND n = ?').run(id, n).changes) return false;
      const next = db.prepare('SELECT n, code FROM build_versions WHERE build_id = ? AND n > ? ORDER BY n LIMIT 1').get(id, n);
      const prev = db.prepare('SELECT code FROM build_versions WHERE build_id = ? AND n < ? ORDER BY n DESC LIMIT 1').get(id, n);
      if (next) db.prepare('UPDATE build_versions SET changes = ? WHERE build_id = ? AND n = ?').run(prev ? changesOf(prev.code, next.code) : '{}', id, next.n);
      return true;
    },
    removeAll: (id) => db.prepare('DELETE FROM build_versions WHERE build_id = ?').run(id),
  };
};
module.exports.diff = diff;
