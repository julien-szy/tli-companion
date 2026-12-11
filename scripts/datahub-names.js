// Noms lisibles des lignes de la base de données du jeu (/data) : le nom en jeu d'une compétence, d'un objet, d'un affixe,
// d'un talent, d'un trait ou d'un pacte, en anglais, chinois, russe et coréen quand on les a, et une icône déjà servie par le site.
// Appelé par scripts/datahub-seed.js (écrit server/datahub-seed/names.json.gz).
//
// Source prioritaire : la table de noms « tli-game-names » (un dossier de .json par famille : id, name, names{ko,ru,zh-CN}),
// à côté du dépôt (../tli-game-names, ou --names <dossier> / TLI_GAME_NAMES). Quand elle a l'id, son nom passe devant nos
// correspondances ; sinon on garde nos correspondances (tlidb / TOB) en repli. La table est sous CC0 1.0 (décision du
// propriétaire du site, 2026-12-03 : son README ne donne ni auteur ni licence) ; le texte du jeu reste à XD Inc., donc
// les noms sont toujours servis à part des valeurs, avec names.notice.
//
// Ces noms ne sont PAS sous CC0 : le texte du jeu appartient à XD Inc. et la correspondance numéro -> nom vient des
// données déjà publiées par le site (tirées de tlidb.com) et du TOB (../tli-pob, lu seulement). Le serveur les sert
// à part, avec cet avertissement (names.notice).
//
// Jointures avec tli-game-names (vérifiées : sur les lignes que nous nommions déjà, même nom anglais dans 99 % des cas ;
// les écarts sont des renommages du jeu, ex. pierre 1800 « Blurry Steps » -> « Swiftness Dew ») :
//   skill-stones, supports, attack-coefficients, direct-dot-curves  objet de la pierre -> skills.json (même id d'objet),
//                                          sinon skills.json.skillId = numéro de la pierre (Chain Lightning 1370 -> 7047)
//   item-bases -> base-items (puis gear-base) ; legendaries -> legendary ; talents -> talent-variants ;
//   hero-traits -> trait-node (values[0] = numéro du trait) ; pactspirits -> pactspirit ; character-buffs -> buffs ;
//   memories -> memory-kind ; slates -> legendary-slate, god-slate, nether-slate ; skill-damage -> par la pierre, sinon par le nom anglais.
//
// Correspondances de repli (vérifiées sur des cas connus : Chain Lightning = dégâts 211, 73-1393 au niveau 20 ; Leap Attack =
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

// Table de noms tli-game-names : famille -> Map(id -> { name, names }). Absente : Map vides (on garde le repli).
function gameNames(dir) {
  const fam = (f) => {
    const a = dir ? tryJson(path.join(dir, `${f}.json`)) : null;
    return new Map((Array.isArray(a) ? a : []).map((x) => [String(x.id), x]));
  };
  const G = {};
  for (const f of ['skills', 'base-items', 'gear-base', 'gear-kind', 'legendary', 'talent-variants', 'pactspirit', 'buffs', 'memory-kind', 'legendary-slate', 'god-slate', 'nether-slate']) G[f] = fam(f);
  G.traitNode = new Map([...fam('trait-node').values()].filter((x) => Array.isArray(x.values)).map((x) => [String(x.values[0]), x]));
  G.bySkill = new Map();
  G.byEn = new Map();
  for (const x of G.skills.values()) {
    if (!x.name) continue;
    if (!G.bySkill.has(String(x.skillId))) G.bySkill.set(String(x.skillId), x);
    G.byEn.set(x.name, G.byEn.has(x.name) && G.byEn.get(x.name) !== x ? null : x);
  }
  G.count = Object.values(G).reduce((n, m) => n + (m instanceof Map ? m.size : 0), 0);
  return G;
}

// Texte d'une stat avec sa valeur à la place de {v} (« +{v} Strength »), tiré des affixes à un seul effet dont on a le
// texte : « +(91–117) Strength » pour la plage [91, 117] donne « +{v} Strength ». Le modèle le plus fréquent gagne.
const numText = (x) => String(Math.round(x * 100) / 100);
function statTemplate(text, lo, hi) {
  for (const k of [1, 100]) {
    for (const [a, b] of [[lo, hi], [Math.abs(lo), Math.abs(hi)]]) {
      const L = numText(a * k);
      const H = numText(b * k);
      const pats = [`(${L}–${H})`, `(${L}-${H})`, `(${L} - ${H})`, ...(L === H ? [L] : [])];
      for (const p of pats) {
        const re = new RegExp(`(^|[^0-9.])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9.])`, 'g');
        const hits = [...text.matchAll(re)];
        if (hits.length !== 1) continue;
        const h = hits[0];
        const at = h.index + h[1].length;
        return { t: text.slice(0, at) + '{v}' + text.slice(at + p.length), k: k === 1 ? undefined : k, abs: a !== lo || b !== hi ? true : undefined };
      }
    }
  }
  return null;
}

// Compétences du TOB (../tli-pob, MIT) : type, tags (noms), description, stats principales, valeurs par niveau, modèles
// des supports. Vide si le TOB n'est pas là.
function tobSkills() {
  if (!fs.existsSync(path.join(POB, 'node_modules', 'typescript'))) return [];
  const out = [];
  for (const f of fs.readdirSync(path.join(POB, 'src', 'data', 'skill')).filter((x) => !/index|types/.test(x))) {
    for (const v of Object.values(tobModule(`data/skill/${f}`))) if (Array.isArray(v)) for (const sk of v) if (sk && sk.name && Array.isArray(sk.tags)) out.push(sk);
  }
  return out;
}
// Nom des numéros de tags : une compétence a les mêmes tags dans tli-game-names (numéros) et dans le TOB (noms) ;
// un numéro prend le seul nom présent sur toutes les compétences qui l'ont (Hammer of Ash : Area, Fire, Attack…).
function tagNames(tob, gameSkills) {
  const byName = new Map(gameSkills.filter((x) => x.name).map((x) => [x.name, x]));
  const cand = new Map();
  for (const t of tob) {
    const g = byName.get(t.name);
    if (!g || !Array.isArray(g.tags)) continue;
    const tn = new Set(t.tags);
    for (const id of g.tags) cand.set(id, cand.has(id) ? new Set([...cand.get(id)].filter((x) => tn.has(x))) : new Set(tn));
  }
  const map = {};
  for (let changed = true; changed;) {
    changed = false;
    const used = new Set(Object.values(map));
    for (const [id, c] of cand) {
      if (map[id]) continue;
      const left = [...c].filter((x) => !used.has(x));
      if (left.length === 1) { map[id] = left[0]; used.add(left[0]); changed = true; }
    }
  }
  return map;
}

function buildNames(tablesDir, namesDir) {
  const G = gameNames(namesDir);
  const load = (f) => tryJson(path.join(tablesDir, f));
  const gameIds = tryJson(path.join(POB, 'companion', 'data', 'game-ids.json')) || {};
  const gearAff = (tryJson(path.join(ROOT, 'data', 'gear_affixes.json')) || {}).affixes || {};
  const items = new Map(((tryJson(path.join(ROOT, 'data', 'items_seed_en.json')) || {}).items || []).map((i) => [String(i.id), i]));
  const icons = tryJson(path.join(ROOT, 'server', 'public', 'tob-icons.json')) || {};
  const extra = (tryJson(path.join(ROOT, 'data', 'extra_icons.json')) || {}).icons || {};
  const zh = zhCatalog();
  const out = {};
  const clean = (x) => String(x || '').replace(/\s+/g, ' ').trim();
  const iconOf = (en) => en && ((icons.skill || {})[en] || (icons.gear || {})[en] || (icons.pact || {})[en] || (icons.trait || {})[en] || extra[en]);
  // en : notre correspondance (repli) ; o.g : la ligne de tli-game-names pour cet id (prioritaire).
  const put = (tbl, id, en, o = {}) => {
    const own = clean(en);
    const g = o.g && (o.g.name || Object.keys(o.g.names || {}).length) ? o.g : null;
    const gn = (g && g.names) || {};
    const name = clean(g && g.name) || own;
    if (!name) return;
    const n = { en: name };
    const z = gn['zh-CN'] || (name === own ? o.zh || zh.get(own) : zh.get(name));
    if (z) n.zh = clean(z);
    if (gn.ru) n.ru = clean(gn.ru);
    if (gn.ko) n.ko = clean(gn.ko);
    if (o.sub) n.sub = o.sub;
    const ic = o.icon || iconOf(name) || iconOf(own);
    if (ic) n.icon = ic;
    (out[tbl] = out[tbl] || {})[String(id)] = n;
  };
  const affText = (id) => (gearAff[id] && gearAff[id].t) || (gameIds.affixes || {})[id] || null;
  const itemName = (id) => { const i = items.get(String(id)); return i && i.name_en ? i : null; };

  for (const t of ['affixes', 'affixes-2']) for (const r of load(`${t}.json`) || []) put(t, r.id, affText(String(r.id)));

  // Textes des affixes (id d'affixe ou de palier -> texte anglais) et modèles de texte des stats (statId -> « +{v} Strength »),
  // pour lire les paliers, pools et lignes d'affixes sur /data.
  const texts = {};
  for (const [id, x] of Object.entries(gearAff)) if (x && x.t) texts[id] = clean(x.t);
  for (const [id, x] of Object.entries(gameIds.affixes || {})) if (!texts[id] && x) texts[id] = clean(x);
  const votes = new Map();
  const vote = (affId, statId, range) => {
    const text = texts[String(affId)];
    if (!text || statId == null || !Array.isArray(range) || typeof range[0] !== 'number') return;
    const tpl = statTemplate(text, range[0], range.length > 1 && typeof range[1] === 'number' ? range[1] : range[0]);
    if (!tpl) return;
    const key = String(statId);
    if (!votes.has(key)) votes.set(key, new Map());
    const m = votes.get(key);
    const k = JSON.stringify(tpl);
    m.set(k, (m.get(k) || 0) + 1);
  };
  const one = (effects, ranges, statOf) => (Array.isArray(effects) && effects.length === 1 && Array.isArray(ranges) && ranges.length === 1 ? [statOf(effects[0]), ranges[0]] : null);
  for (const t of ['affixes', 'affixes-2']) for (const r of load(`${t}.json`) || []) { const x = one(r.effects, r.ranges, (e) => e[0]); if (x) vote(r.id, ...x); }
  for (const m of load('memories.json') || []) for (const r of m.tiers || []) { const x = one(r.effects, r.ranges, (e) => e.statId); if (x) vote(r.id, ...x); }
  for (const f of ['modifier-ranges', 'memory-affixes']) {
    const a = namesDir ? tryJson(path.join(namesDir, `${f}.json`)) : null;
    for (const r of Array.isArray(a) ? a : []) { const x = one(r.effects, r.ranges, (e) => e.stat); if (x) vote(r.id, ...x); }
  }
  const stats = {};
  for (const [id, m] of votes) stats[id] = JSON.parse([...m.entries()].sort((a, b) => b[1] - a[1])[0][0]);
  // Affixes sans texte connu mais dont chaque stat a un modèle : texte recomposé (« +36–44 Strength »).
  const fill = (st, r) => {
    let [lo, hi] = [r[0], r.length > 1 ? r[1] : r[0]];
    if (st.k) { lo *= st.k; hi *= st.k; }
    if (st.abs) { lo = Math.abs(lo); hi = Math.abs(hi); }
    return st.t.replace('{v}', lo === hi ? numText(lo) : `${numText(lo)}–${numText(hi)}`);
  };
  for (const t of ['affixes', 'affixes-2']) {
    for (const r of load(`${t}.json`) || []) {
      const id = String(r.id);
      if (texts[id] || !Array.isArray(r.effects) || !r.effects.length || !Array.isArray(r.ranges)) continue;
      const parts = r.effects.map((e, i) => {
        const st = stats[String(e[0])];
        const rg = r.ranges.length === r.effects.length ? r.ranges[i] : r.ranges.length === 1 ? r.ranges[0] : null;
        return st && Array.isArray(rg) && typeof rg[0] === 'number' ? fill(st, rg) : null;
      });
      if (parts.every(Boolean)) texts[id] = parts.join(', ');
    }
  }
  const refers = (tryJson(path.join(ROOT, 'data', 'xchg-affixes.json')) || {}).refers || {};
  for (const [k, v] of Object.entries(refers)) put('xchg-affix-refers', k, affText(String(v.id)), { sub: v.g });

  const traits = {};
  for (const [hero, list] of Object.entries(gameIds.traits || {})) for (const [id, x] of Object.entries(list)) traits[id] = { ...x, hero };
  for (const r of load('hero-traits.json') || []) { const x = traits[r.id]; put('hero-traits', r.id, x && x.name, { g: G.traitNode.get(String(r.id)), sub: x ? `${x.hero} · Lv ${x.level}` : undefined }); }
  for (const r of load('talents.json') || []) { const x = (gameIds.talents || {})[r.id]; put('talents', r.id, x && x.name, { g: G['talent-variants'].get(String(r.id)), sub: x && x.tree }); }
  for (const r of load('pactspirits.json') || []) put('pactspirits', r.id, (gameIds.servants || {})[r.id], { g: G.pactspirit.get(String(r.id)) });
  for (const r of load('character-buffs.json') || []) put('character-buffs', r.id, null, { g: G.buffs.get(String(r.id)) });
  // Sondes et compas (tables probes, compasses, lues dans tli-game-names) : leur nom vient de la même ligne ; l'icône est
  // celle de l'objet du même id (data/items_seed_en.json, ou server/goods_seed.json envoyé avec le serveur).
  const goods = new Map(((tryJson(path.join(ROOT, 'server', 'goods_seed.json')) || {}).items || []).map((i) => [String(i.id), i]));
  for (const [tbl, f] of [['probes', 'probe-effects'], ['compasses', 'compass-effects']]) {
    const a = namesDir ? tryJson(path.join(namesDir, `${f}.json`)) : null;
    for (const r of Array.isArray(a) ? a : []) { const i = items.get(String(r.id)) || goods.get(String(r.id)); put(tbl, r.id, i && i.name_en, { g: r, icon: (i && i.img && String(i.img).replace('https://cdn.tlidb.com/', 'https://tlicompanion.com/tlidb/')) || undefined, sub: r.rarity ? r.rarity.replace(/^./, (c) => c.toUpperCase()) : undefined }); }
  }
  const bases = gameIds.bases || {};
  const typeName = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  // Type d'une base : celui de game-ids quand il l'a, sinon le nom du genre (gear-kind de tli-game-names, 4e élément du
  // chemin de type : « Wand » pour 1.1.5.2 et 1.1.5.32). Les bases sans nom n'ont pas de ligne ici (leur genre est dans
  // item-base-details.kind -> item-kinds).
  const kindName = (r) => { const k = Array.isArray(r.types) ? G['gear-kind'].get(String(r.types[3])) : null; return (k && k.name) || undefined; };
  const kindsSeen = new Map();
  for (const r of load('item-bases.json') || []) {
    const b = bases[r.id];
    const g = [G['base-items'].get(String(r.id)), G['gear-base'].get(String(r.id))].find((x) => x && x.name);
    const sub = b ? typeName(b.type) : kindName(r);
    put('item-bases', r.id, b && b.name, { g, sub });
    put('item-base-details', r.id, b && b.name, { g, sub });
    if (Array.isArray(r.types) && !kindsSeen.has(r.types[3])) kindsSeen.set(r.types[3], r.types.join('.'));
  }
  // Genres d'objets : nom du genre, et en sous-titre le chemin de type (deux genres « Wand » : 1.1.5.2 et 1.1.5.32).
  for (const [k, g] of G['gear-kind']) put('item-kinds', k, null, { g, sub: kindsSeen.get(Number(k)) });
  // Poids de forge (paquet de tli-toolkit, datahub-forge.js) : nom du genre d'objet, en sous-titre le chemin et le côté.
  for (const r of require('./datahub-forge').weightRows()) put('forge-weights', r.id, null, { g: G['gear-kind'].get(String(r.kind)), sub: `${r.itemTypePath} · ${r.sideName}` });
  for (const r of load('legendaries.json') || []) {
    const n = (gameIds.items || {})[r.id] || (itemName(r.id) || {}).name_en;
    const i = itemName(r.id);
    const b = bases[r.baseId];
    put('legendaries', r.id, n, { g: G.legendary.get(String(r.id)), zh: i && i.name_cn, sub: b ? `${b.name} · ${typeName(b.type)}` : undefined, icon: i && i.img });
  }
  for (const [t, f] of [['memories', 'memory-kind'], ['slates', 'legendary-slate']]) for (const r of load(`${t}.json`) || []) { const i = itemName(r.id); put(t, r.id, i && i.name_en, { g: G[f].get(String(r.id)), zh: i && i.name_cn, icon: i && i.img }); }
  // Tablettes ordinaires (6 par dieu, une par forme : la forme en sous-titre) et du Nether King, ajoutées à slates par
  // datahub-slates.js : nom de god-slate / nether-slate, icône de l'objet du même id.
  // Tablette de dieu : l'icône de SA forme (la fiche objet n'en a souvent qu'une, celle de Z1, reprise par le nom pour les
  // 5 autres formes) : même image du jeu que les formes de la fiche /data, d'après le suffixe du dieu (« Agi », « Int »…).
  const godSuffix = new Map();
  for (const [id, g] of G['god-slate']) {
    const i = itemName(id);
    const suf = (/_Icon_([A-Za-z]+)_\d+\.webp$/.exec((i && i.img) || '') || [])[1];
    if (suf && g.god && !godSuffix.has(g.god.god)) godSuffix.set(g.god.god, suf);
  }
  const shapeIcon = (g) => (g.god && godSuffix.has(g.god.god) && /^[A-Z]\d$/.test(g.god.shape || '')
    ? `https://tlicompanion.com/tlidb/UIV2/Common/Icon/UI/Textures/TalentSlate/NoAtlas_112_160/UI_TalantNG_${g.god.shape}_0_Icon_${godSuffix.get(g.god.god)}_112.webp` : undefined);
  for (const f of ['god-slate', 'nether-slate']) for (const [id, g] of G[f]) { const i = itemName(id); put('slates', id, i && i.name_en, { g, zh: i && i.name_cn, icon: shapeIcon(g) || (i && i.img), sub: g.god ? g.god.shape : undefined }); }
  // Formes retirées du Nether King (« Broken », lignes historiques de slates) : nom de base-items.
  for (const x of require('./datahub-slates').retiredNether([...G['base-items'].values()], [...G['nether-slate'].values()])) {
    const i = itemName(x.id);
    put('slates', x.id, i && i.name_en, { g: G['base-items'].get(String(x.id)), zh: i && i.name_cn, icon: i && i.img });
  }

  // Pierres de compétence (et supports, mêmes numéros) : l'objet de la pierre.
  const stones = load('skill-stones.json') || [];
  // stoneName : numéro de la pierre -> { en, zh, g } (g = ligne de skills.json de tli-game-names).
  const stoneName = new Map();
  for (const s of stones) {
    const i = (s.items || []).map((x) => itemName(x.id)).find(Boolean);
    const g = (s.items || []).map((x) => G.skills.get(String(x.id))).find((x) => x && x.name) || G.bySkill.get(String(s.id));
    if (!i && !g) continue;
    const v = { en: i && i.name_en, zh: i && i.name_cn, g };
    stoneName.set(s.id, v);
    put('skill-stones', s.id, v.en, v);
  }
  const sup = load('supports.json') || {};
  for (const id of Object.keys(sup)) { const v = stoneName.get(+id) || { g: G.bySkill.get(String(id)) }; put('supports', id, v.en, v); }
  for (const t of ['attack-coefficients', 'direct-dot-curves']) for (const r of load(`${t}.json`) || []) { const v = stoneName.get(r.stoneId); if (v) put(t, r.stoneId, v.en, v); }

  // Dégâts par niveau : mêmes valeurs que les compétences du TOB (au moins 4 valeurs différentes sur 20 niveaux).
  const dmg = load('skill-damage.json') || [];
  const damageName = new Map();
  for (const t of ['attack-coefficients', 'direct-dot-curves']) for (const r of load(`${t}.json`) || []) { const v = stoneName.get(r.stoneId); if (v) damageName.set(r.damageId, v); }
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
      if (names.size === 1) { const en = [...names][0]; damageName.set(r.id, { en, g: G.byEn.get(en) || undefined }); }
    }
  }
  // Autres parties d'une même compétence : 211 -> 212 (même dizaine).
  for (const r of dmg) {
    if (damageName.has(r.id)) continue;
    const base = [...damageName.entries()].find(([id]) => Math.floor(id / 10) === Math.floor(r.id / 10) && id < 100000);
    if (base) damageName.set(r.id, base[1]);
  }
  for (const r of dmg) if (damageName.has(r.id)) { const v = damageName.get(r.id); put('skill-damage', r.id, v.en, { ...v, sub: r.id % 10 > 1 ? `part ${r.id % 10}` : undefined }); }

  // Fiches de compétence (pierres et supports, par numéro) : tli-game-names (type, tags, armes, niveau requis, mana,
  // lignes de stats, variantes) et TOB (description, stats principales, valeurs par niveau). Texte du jeu : hors CC0.
  const tob = tobSkills();
  const tobBy = new Map(tob.map((t) => [t.name, t]));
  const gSkills = [...G.skills.values()];
  const gStones = new Map();
  if (namesDir) for (const x of tryJson(path.join(namesDir, 'skill-stones.json')) || []) gStones.set(String(x.id), x);
  const tags = {};
  for (const [id, n] of Object.entries(tagNames(tob, gSkills))) { tags[id] = { en: n }; const z = zh.get(n); if (z) tags[id].zh = z; }
  const weapons = {};
  for (const x of (namesDir && tryJson(path.join(namesDir, 'gear-kind.json'))) || []) {
    if (!x.name) continue;
    const w = { en: x.name };
    for (const [l, k] of [['zh', 'zh-CN'], ['ru', 'ru'], ['ko', 'ko']]) if ((x.names || {})[k]) w[l] = x.names[k];
    weapons[x.id] = w;
  }
  const skills = {};
  const baseOf = (n) => String(n || '').split(':')[0].trim();
  const altsOf = new Map();
  for (const g of gSkills) if (g.name && g.name.includes(':')) { const b = baseOf(g.name); if (!altsOf.has(b)) altsOf.set(b, []); altsOf.get(b).push(String(g.skillId)); }
  for (const g of gSkills) {
    if (g.skillId == null || !g.name) continue;
    const id = String(g.skillId);
    if (skills[id]) continue;
    const st = gStones.get(id) || {};
    const t = tobBy.get(g.name);
    const o = { item: String(g.id), kind: g.kind };
    for (const k of ['tags', 'weapons', 'needs', 'excludes', 'mana', 'lines', 'lines2', 'ruleTags', 'adds', 'removes', 'slots']) if (g[k] != null && !(Array.isArray(g[k]) && !g[k].length)) o[k] = g[k];
    if (Array.isArray(st.levels) && st.levels.length) o.charLevel = st.levels.map((x) => x[1]);
    if (t) {
      o.tob = {};
      for (const k of ['type', 'description', 'mainStats', 'levelValues', 'templates', 'fixedAffixes', 'minionSkills', 'manaCostMultiplierPct', 'sealedManaPct', 'supportTargets', 'cannotSupportTargets', 'supportTarget']) if (t[k] != null) o.tob[k] = t[k];
    }
    const alts = g.name.includes(':') ? [String((gSkills.find((x) => x.name === baseOf(g.name)) || {}).skillId || '')].filter(Boolean).concat((altsOf.get(baseOf(g.name)) || []).filter((x) => x !== id)) : altsOf.get(g.name) || [];
    if (alts.length) o.alts = alts;
    skills[id] = o;
  }

  return {
    notice: `Names, texts and icons are in-game text and art of Torchlight: Infinite (© XD Inc.), ${G.count ? 'taken first from the tli-game-names name table (English, Chinese, Russian, Korean; the table is CC0 1.0), then ' : ''}matched to the ids from data tlicompanion.com already publishes and from Torchlight of Building. The in-game text and art themselves belong to XD Inc. and are NOT covered by the CC0 dedication of the values.`,
    tables: out,
    texts,
    stats,
    tags,
    weapons,
    skills,
  };
}

module.exports = { buildNames, gameNames, statTemplate, tagNames };
