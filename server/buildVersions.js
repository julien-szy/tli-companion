// Versions d'un build partagé (/b/<id>) : l'auteur met son lien à jour avec un nouveau code, et chaque état reste
// consultable (/b/<id>?v=<n>), avec son niveau, son DPS et ce qui a changé depuis la version d'avant.
// build_views.code est toujours la dernière version. La version 1 n'est écrite qu'à la première mise à jour : un lien
// jamais mis à jour n'a aucune ligne ici.
const { diff } = require('./public/snapshots');
const MAX_VERSIONS = 50; // par lien ; au-delà, l'auteur en supprime une

module.exports = function ({ db, decodeTob1, summaryOf }) {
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
    try { return JSON.stringify(diff(a.build, b.build)); } catch { return '{}'; }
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
