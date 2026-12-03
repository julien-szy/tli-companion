// Noms lisibles des lignes de la base de données du jeu (/data) : le nom en jeu d'une compétence, d'un objet, d'un affixe,
// d'un talent, d'un trait ou d'un pacte, en anglais et en chinois quand on l'a, et une icône déjà servie par le site.
// Appelé par scripts/datahub-seed.js (écrit server/datahub-seed/names.json.gz).
//
// Ces noms ne sont PAS sous CC0 : le texte du jeu appartient à XD Inc. et la correspondance numéro -> nom vient des
// données déjà publiées par le site (tirées de tlidb.com) et du TOB (../tli-pob, lu seulement). Le serveur les sert
// à part, avec cet avertissement (names.notice).
//
// Correspondances (vérifiées sur des cas connus : Chain Lightning = dégâts 211, 73-1393 au niveau 20 ; Leap Attack =
// pierre 1020 = dégâts 31 dans attack-coefficients) :
//   affixes, affixes-2, xchg-affix-refers  numéro d'affixe -> texte (data/gear_affixes.json, game-ids.json du TOB)
//   hero-traits, talents, pactspirits, item-bases, legendaries  -> game-ids.json du TOB, base d'objets de l'app
//   skill-stones, supports                 objet de la pierre -> nom de l'objet (data/items_seed_en.json)
//   skill-damage                           valeurs niveau par niveau identiques à celles d'une compétence du TOB ;
//                                          les autres parties d'une même compétence (211 -> 212) prennent son nom ;
//                                          plus les paires pierre/dégâts de attack-coefficients et direct-dot-curves.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const POB = path.join(ROOT, '..', 'tli-pob');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const tryJson = (f) => { try { return readJson(f); } catch { return null; } };

function tobModule(file) {
  const ts = require(path.join(POB, 'node_modules', 'typescript'));
  const js = ts.transpileModule(fs.readFileSync(path.join(POB, 'src', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(js, { module: mod, exports: mod.exports, require: () => new Proxy({}, { get: () => undefined }) });
  return mod.exports;
}
// Catalogues chinois du TOB (msgid anglais -> msgstr chinois).
function zhCatalog() {
  const out = new Map();
  const dir = path.join(POB, 'src', 'locales', 'zh');
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.po'))) {
    const txt = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
    for (const m of txt.matchAll(/^msgid "((?:[^"\\]|\\.)+)"\nmsgstr "((?:[^"\\]|\\.)*)"/gm)) if (m[2]) out.set(m[1], m[2]);
  }
  return out;
}

function buildNames(tablesDir) {
  const load = (f) => tryJson(path.join(tablesDir, f));
  const gameIds = tryJson(path.join(POB, 'companion', 'data', 'game-ids.json')) || {};
  const gearAff = (tryJson(path.join(ROOT, 'data', 'gear_affixes.json')) || {}).affixes || {};
  const items = new Map(((tryJson(path.join(ROOT, 'data', 'items_seed_en.json')) || {}).items || []).map((i) => [String(i.id), i]));
  const icons = tryJson(path.join(ROOT, 'server', 'public', 'tob-icons.json')) || {};
  const extra = (tryJson(path.join(ROOT, 'data', 'extra_icons.json')) || {}).icons || {};
  const zh = zhCatalog();
  const out = {};
  const put = (tbl, id, en, o = {}) => {
    if (!en) return;
    en = String(en).replace(/\s+/g, ' ').trim();
    if (!en) return;
    const n = { en };
    const z = o.zh || zh.get(en);
    if (z) n.zh = z;
    if (o.sub) n.sub = o.sub;
    const ic = o.icon || (icons.skill || {})[en] || (icons.gear || {})[en] || (icons.pact || {})[en] || (icons.trait || {})[en] || extra[en];
    if (ic) n.icon = ic;
    (out[tbl] = out[tbl] || {})[String(id)] = n;
  };
  const affText = (id) => (gearAff[id] && gearAff[id].t) || (gameIds.affixes || {})[id] || null;
  const itemName = (id) => { const i = items.get(String(id)); return i && i.name_en ? i : null; };

  for (const t of ['affixes', 'affixes-2']) for (const r of load(`${t}.json`) || []) put(t, r.id, affText(String(r.id)));
  const refers = (tryJson(path.join(ROOT, 'data', 'xchg-affixes.json')) || {}).refers || {};
  for (const [k, v] of Object.entries(refers)) put('xchg-affix-refers', k, affText(String(v.id)), { sub: v.g });

  const traits = {};
  for (const [hero, list] of Object.entries(gameIds.traits || {})) for (const [id, x] of Object.entries(list)) traits[id] = { ...x, hero };
  for (const r of load('hero-traits.json') || []) { const x = traits[r.id]; if (x) put('hero-traits', r.id, x.name, { sub: `${x.hero} · Lv ${x.level}` }); }
  for (const r of load('talents.json') || []) { const x = (gameIds.talents || {})[r.id]; if (x) put('talents', r.id, x.name, { sub: x.tree }); }
  for (const r of load('pactspirits.json') || []) put('pactspirits', r.id, (gameIds.servants || {})[r.id]);
  const bases = gameIds.bases || {};
  const typeName = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  for (const r of load('item-bases.json') || []) { const b = bases[r.id]; if (b) put('item-bases', r.id, b.name, { sub: typeName(b.type) }); }
  for (const r of load('legendaries.json') || []) {
    const n = (gameIds.items || {})[r.id] || (itemName(r.id) || {}).name_en;
    const i = itemName(r.id);
    const b = bases[r.baseId];
    put('legendaries', r.id, n, { zh: i && i.name_cn, sub: b ? `${b.name} · ${typeName(b.type)}` : undefined, icon: i && i.img });
  }
  for (const t of ['memories', 'slates']) for (const r of load(`${t}.json`) || []) { const i = itemName(r.id); if (i) put(t, r.id, i.name_en, { zh: i.name_cn, icon: i.img }); }

  // Pierres de compétence (et supports, mêmes numéros) : l'objet de la pierre.
  const stones = load('skill-stones.json') || [];
  const stoneName = new Map();
  for (const s of stones) {
    const i = (s.items || []).map((x) => itemName(x.id)).find(Boolean);
    if (!i) continue;
    stoneName.set(s.id, i);
    put('skill-stones', s.id, i.name_en, { zh: i.name_cn });
  }
  const sup = load('supports.json') || {};
  for (const id of Object.keys(sup)) { const i = stoneName.get(+id); if (i) put('supports', id, i.name_en, { zh: i.name_cn }); }
  for (const t of ['attack-coefficients', 'direct-dot-curves']) for (const r of load(`${t}.json`) || []) { const i = stoneName.get(r.stoneId); if (i) put(t, r.stoneId, i.name_en, { zh: i.name_cn }); }

  // Dégâts par niveau : mêmes valeurs que les compétences du TOB (au moins 4 valeurs différentes sur 20 niveaux).
  const dmg = load('skill-damage.json') || [];
  const damageName = new Map();
  for (const t of ['attack-coefficients', 'direct-dot-curves']) for (const r of load(`${t}.json`) || []) { const i = stoneName.get(r.stoneId); if (i) damageName.set(r.damageId, i.name_en); }
  if (fs.existsSync(path.join(POB, 'node_modules', 'typescript'))) {
    const sigs = new Map();
    for (const f of fs.readdirSync(path.join(POB, 'src', 'data', 'skill')).filter((x) => !/index|types/.test(x))) {
      for (const v of Object.values(tobModule(`data/skill/${f}`))) {
        if (!Array.isArray(v)) continue;
        for (const s of v) {
          if (!s || !s.levelValues || !s.name) continue;
          for (const arr of Object.values(s.levelValues)) {
            if (!Array.isArray(arr) || arr.length < 20) continue;
            const a = arr.slice(0, 20);
            if (new Set(a).size < 4) continue;
            const k = a.join(',');
            if (!sigs.has(k)) sigs.set(k, new Set());
            sigs.get(k).add(s.name);
          }
        }
      }
    }
    for (const r of dmg) {
      if (damageName.has(r.id) || r.levels.length < 20) continue;
      const lv = r.levels.slice(0, 20);
      const series = [lv.map((l) => l.effectiveness)];
      (r.levels[0].parts || []).forEach((p, pi) => p.forEach((e, ei) => (e.values || []).forEach((_, vi) =>
        series.push(lv.map((l) => (((l.parts || [])[pi] || [])[ei] || { values: [] }).values[vi])))));
      const names = new Set();
      for (const s of series) for (const n of sigs.get(s.join(',')) || []) names.add(n);
      if (names.size === 1) damageName.set(r.id, [...names][0]);
    }
  }
  // Autres parties d'une même compétence : 211 -> 212 (même dizaine).
  for (const r of dmg) {
    if (damageName.has(r.id)) continue;
    const base = [...damageName.entries()].find(([id]) => Math.floor(id / 10) === Math.floor(r.id / 10) && id < 100000);
    if (base) damageName.set(r.id, base[1]);
  }
  for (const r of dmg) if (damageName.has(r.id)) put('skill-damage', r.id, damageName.get(r.id), { sub: r.id % 10 > 1 ? `part ${r.id % 10}` : undefined });

  return {
    notice: 'Names, texts and icons are in-game text and art of Torchlight: Infinite (© XD Inc.), matched to the ids from data tlicompanion.com already publishes (from tlidb.com) and from Torchlight of Building. They are NOT covered by the CC0 dedication of the values.',
    tables: out,
  };
}

module.exports = { buildNames };
