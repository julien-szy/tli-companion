// Liens entre talents (« ce talent demande celui-là ») repris des données de TOB (../tli-pob), qui ont aussi
// les liens en diagonale (tlidb les dessine en biais : buildsdata.js ne lit que les traits horizontaux).
// À relancer après buildsdata.js :  node scripts/talentlinks-from-tob.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'tli-pob', 'src', 'data', 'talent-tree', 'talent-trees.ts'), 'utf8')
  .replace(/^import .*$/gm, '').replace(/export const TalentTrees: readonly TalentTreeData\[\] =/, 'TalentTrees =');
const ctx = {}; vm.runInNewContext(src, ctx);
const tob = new Map(ctx.TalentTrees.map((t) => [t.name.toLowerCase().replace(/[^a-z]/g, ''), t]));

for (const file of ['data/builddata.json', 'server/public/builddata.json']) {
  const f = path.join(__dirname, '..', file);
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  let changed = 0, missing = [];
  for (const tree of d.trees) {
    const t = tob.get(String(tree.slug || tree.name).toLowerCase().replace(/[^a-z]/g, '')) || tob.get(tree.name.toLowerCase().replace(/[^a-z]/g, ''));
    if (!t) { missing.push(tree.name); continue; }
    for (const n of tree.nodes) {
      const o = t.nodes.find((x) => x.position.x === n.col && x.position.y === n.row);
      if (!o) continue;
      const req = o.prerequisite ? `${o.prerequisite.x}-${o.prerequisite.y}` : undefined;
      if (req !== n.req) { changed++; if (req) n.req = req; else delete n.req; }
    }
  }
  fs.writeFileSync(f, JSON.stringify(d));
  console.log(`${file} : ${changed} lien(s) corrigé(s)${missing.length ? ` · arbres absents de TOB : ${missing.join(', ')}` : ''}`);
}
