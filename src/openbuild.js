// Conversion entre le build de l'app (builds.js) et le format ouvert « tlicompanion-build » v1, celui du TOB (le
// planificateur du site, /builds/). Sert aux builds du compte : un build enregistré dans le TOB est lu ici, un
// build de l'app est envoyé au compte dans ce format pour que le TOB puisse l'ouvrir.
// Les deux côtés se comprennent par les noms anglais de tlidb (héros, traits, compétences, arbres, légendaires) ;
// les positions des nœuds de talents sont les mêmes (colonne, ligne).
// Ce que l'app ne sait pas garder (pactes, tablettes, souvenirs, soutiens spéciaux) reste dans le build du compte :
// le TOB le retrouve dans son code.
const path = require('path');

const DATA = path.join(__dirname, '..', 'data');
const BD = require(path.join(DATA, 'builddata.json'));
const HEROES = require(path.join(DATA, 'heroes.json')).heroes;
const GEAR = require(path.join(DATA, 'geardata.json'));

const lc = (s) => String(s || '').toLowerCase().trim();
const skillByName = new Map(BD.skills.map((s) => [lc(s.name), s]));
const skillBySlug = new Map(BD.skills.map((s) => [s.slug, s]));
const skillByItem = new Map(BD.skills.filter((s) => s.itemId).map((s) => [s.itemId, s]));
const treeBySlug = new Map(BD.trees.map((t) => [t.slug, t]));
const treeByName = new Map(BD.trees.flatMap((t) => [[lc(t.name), t], [lc(t.slug), t]]));

// Emplacements d'équipement : format ouvert (TOB) <-> app.
const SLOT_TO_APP = { helmet: 'helmet', chest: 'chest', neck: 'necklace', gloves: 'gloves', belt: 'belt', boots: 'boots', leftRing: 'ring1', rightRing: 'ring2', mainHand: 'weapon1', offHand: 'weapon2' };
const SLOT_TO_OPEN = Object.fromEntries(Object.entries(SLOT_TO_APP).map(([k, v]) => [v, k]));
// Traits du héros : niveau requis -> emplacement du TOB (le 2e choisi au même niveau va dans « …b »).
const TRAIT_KEYS = { 1: ['level1'], 45: ['level45', 'level45b'], 60: ['level60', 'level60b'], 75: ['level75', 'level75b'] };

// Type d'objet : clé de geardata (« STR_Helmet », « One-Handed_Sword ») <-> type du TOB (« Helmet (STR) », « One-Handed Sword »).
const ARMOR = /^(STR|DEX|INT)_(Helmet|Chest_Armor|Gloves|Boots|Shield)$/;
function typeToOpen(key) {
  if (!key) return null;
  const m = ARMOR.exec(key);
  if (m) return `${m[2].replace(/_/g, ' ')} (${m[1]})`;
  return key.replace(/_/g, ' ');
}
function typeFromOpen(t) {
  if (!t) return null;
  const m = /^(.+) \((STR|DEX|INT)\)$/.exec(t);
  const key = m ? `${m[2]}_${m[1].replace(/ /g, '_')}` : t.replace(/ /g, '_');
  return GEAR.types[key] ? key : null;
}

// Héros : le TOB écrit « Berserker Rehan: Anger (#1) », l'app garde la clé du trait de base (« anger »).
function heroKeyFromOpen(hero) {
  if (!hero) return '';
  const candidates = [];
  if (typeof hero.name === 'string') {
    const n = hero.name.replace(/\s*\(#\d+\)\s*$/, '');
    candidates.push(n.slice(n.lastIndexOf(':') + 1), n);
  }
  if (hero.traits && hero.traits.level1) candidates.push(hero.traits.level1);
  for (const c of candidates) {
    const h = HEROES.find((x) => lc(x.trait) === lc(c));
    if (h) return h.key;
  }
  return '';
}
const bdHeroFor = (key) => {
  const h = HEROES.find((x) => x.key === key);
  return h ? BD.heroes.find((x) => lc(x.name) === lc(h.trait)) || null : null;
};

// Légendaire : nom -> numéro de l'objet (pour les prix). « Unholy Prayer (agility) » -> « Unholy Prayer ».
function legendaryIndex(itemDb) {
  const byName = new Map();
  if (itemDb && itemDb.items) for (const [id, it] of itemDb.items) if (it.type === '传奇装备') byName.set(lc(it.name), id);
  return (name) => byName.get(lc(name)) || byName.get(lc(String(name || '').replace(/\s*\([^)]*\)\s*$/, ''))) || null;
}

const texts = (v, n) => (Array.isArray(v) ? v : []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, n);

// ---------- Format ouvert -> build de l'app ----------
// opts : { itemDb, stepTitle } ; renvoie un build à passer à cleanBuild (sans id ni progression).
function fromOpen(open, opts = {}) {
  if (!open || open.format !== 'tlicompanion-build') throw new Error('invalid build');
  const legId = legendaryIndex(opts.itemDb);
  const heroKey = heroKeyFromOpen(open.hero);

  // Traits choisis (niveaux 45, 60, 75) : par nom, dans la liste du héros (sinon de tous les héros). Le trait de
  // base vient avec le héros : l'app ne le garde pas dans la liste.
  const bdHero = bdHeroFor(heroKey);
  const traitPool = bdHero ? bdHero.traits : BD.heroes.flatMap((h) => h.traits);
  const traits = Object.values((open.hero && open.hero.traits) || {})
    .map((n) => traitPool.find((t) => lc(t.name) === lc(n) && t.lv > 1)).filter(Boolean).map((t) => t.id);

  const slotOf = (s) => {
    const sk = skillByName.get(lc(s && s.name));
    return sk ? { id: sk.itemId || null, skill: sk.slug } : null;
  };
  const skills = (list) => (Array.isArray(list) ? list : []).slice().sort((a, b) => (a.slot || 0) - (b.slot || 0)).flatMap((s) => {
    const main = slotOf(s);
    if (!main) return [];
    const supports = (Array.isArray(s.supports) ? s.supports : []).slice().sort((a, b) => (a.slot || 0) - (b.slot || 0)).map(slotOf).filter(Boolean);
    return [{ ...main, supports }];
  });
  const loadout = { active: skills(open.skills && open.skills.active).slice(0, 5), passive: skills(open.skills && open.skills.passive).slice(0, 4) };

  // Talents : arbre par nom (« God of Might » ou « God_of_Might »), nœuds « colonne-ligne », talents principaux par nom.
  const talents = { trees: [], nodes: {}, core: {} };
  for (const t of Array.isArray(open.talents) ? open.talents : []) {
    const i = ['tree1', 'tree2', 'tree3', 'tree4'].indexOf(t.slot);
    const tree = treeByName.get(lc(t.tree)) || treeByName.get(lc(String(t.tree || '').replace(/ /g, '_')));
    if (i < 0 || !tree) continue;
    while (talents.trees.length < i) talents.trees.push(null);
    talents.trees[i] = tree.slug;
    const pts = {};
    for (const n of Array.isArray(t.nodes) ? t.nodes : []) {
      if (n.reflected || !(n.points > 0)) continue;
      const node = tree.nodes.find((x) => x.col === n.x && x.row === n.y);
      if (node) pts[node.id] = Math.min(node.max || 5, Math.trunc(n.points));
    }
    if (Object.keys(pts).length) talents.nodes[tree.slug] = pts;
    const core = (Array.isArray(t.coreTalents) ? t.coreTalents : []).map((c) => (tree.core.find((x) => lc(x.name) === lc(c)) || {}).id).filter(Boolean);
    if (core.length) talents.core[tree.slug] = [...new Set(core)];
  }

  // Équipement : légendaire (numéro de l'objet + ses lignes) ou pièce rare (base + affixes). Les « implicites » d'une
  // pièce rare de l'app sont les stats de sa base (planner.js) : baseStats dans le format ouvert.
  const gear = {};
  for (const g of Array.isArray(open.gear) ? open.gear : []) {
    const slot = SLOT_TO_APP[g.slot];
    if (!slot) continue;
    if (g.rarity === 'legendary' && g.legendaryName) {
      gear[slot] = { rarity: 'legendary', id: legId(g.legendaryName), name: String(g.legendaryName).slice(0, 80),
        stats: texts([...(g.legendaryAffixes || []), ...(g.other || [])], 12) };
    } else {
      const base = g.baseName || '';
      gear[slot] = { rarity: 'rare', name: String(base || g.itemType || '').slice(0, 80), base: String(base).slice(0, 80), type: typeFromOpen(g.itemType),
        implicit: texts([...(g.baseStats || []), ...(g.implicits || [])], 4), prefixes: texts(g.prefixes, 4), suffixes: texts(g.suffixes, 4) };
    }
  }

  // Étape unique pour le conseiller d'achat : légendaires et compétences du build (comme « depuis mon perso »).
  const ids = [
    ...Object.values(gear).filter((g) => g.rarity === 'legendary' && g.id).map((g) => g.id),
    ...[...loadout.active, ...loadout.passive].flatMap((s) => [s.id, ...s.supports.map((x) => x.id)]),
  ].filter((id, i, a) => id && a.indexOf(id) === i);
  return {
    title: String(open.name || 'Build').slice(0, 100),
    heroKey,
    description: '',
    steps: [{ title: opts.stepTitle || 'Build', notes: '', items: ids.map((id) => ({ id, qty: 1, priority: 'core', note: '' })) }],
    loadout, talents, gear, traits,
  };
}

// ---------- Build du compte -> build de l'app ----------
// remote : réponse de GET /api/me/builds/<id>. Build envoyé par l'app : tel quel. Build du TOB avec des versions
// (début, milieu, fin…) venues avec leur format ouvert : une étape par version, dans l'ordre, chacune avec les
// légendaires et compétences de sa version ; classe, équipement, compétences et talents de la dernière (le build
// visé). Sinon : le format ouvert de la version affichée, en une étape.
// opts : { itemDb, stepTitle }.
function fromAccount(remote, opts = {}) {
  if (remote.origin === 'app' && remote.app) return remote.app;
  const list = remote.versions && Array.isArray(remote.versions.list) ? remote.versions.list : [];
  const vs = list.filter((v) => v && v.build && v.build.format === 'tlicompanion-build');
  if (list.length > 1 && vs.length === list.length) {
    const conv = vs.map((v, i) => fromOpen(v.build, { ...opts, stepTitle: v.name || `${opts.stepTitle || 'Build'} ${i + 1}` }));
    const target = conv[conv.length - 1];
    return { ...target, title: String(remote.name || target.title).slice(0, 100), steps: conv.map((c) => c.steps[0]) };
  }
  return fromOpen(remote.build, opts);
}

// ---------- Build de l'app -> format ouvert ----------
function toOpen(b) {
  const h = HEROES.find((x) => x.key === b.heroKey);
  const bdHero = bdHeroFor(b.heroKey);
  const traits = {};
  if (h) traits.level1 = h.trait;
  for (const id of b.traits || []) {
    const t = bdHero && bdHero.traits.find((x) => x.id === id);
    if (!t) continue;
    const key = (TRAIT_KEYS[t.lv] || []).find((k) => !traits[k]);
    if (key) traits[key] = t.name;
  }
  const skillOf = (s) => (s && ((s.skill && skillBySlug.get(s.skill)) || (s.id && skillByItem.get(s.id)))) || null;
  const skills = (list) => (list || []).flatMap((s, i) => {
    const sk = skillOf(s);
    if (!sk) return [];
    return [{
      slot: i + 1, name: sk.name, level: 20, enabled: true,
      supports: (s.supports || []).flatMap((x, j) => { const su = skillOf(x); return su ? [{ slot: j + 1, name: su.name, kind: 'support', level: 20, gameIds: null }] : []; }),
      gameIds: null,
    }];
  });
  const tal = b.talents || {};
  const talents = (tal.trees || []).flatMap((slug, i) => {
    const tree = slug && treeBySlug.get(slug);
    if (!tree) return [];
    const pts = (tal.nodes || {})[slug] || {};
    const nodes = Object.entries(pts).flatMap(([id, p]) => {
      const n = tree.nodes.find((x) => x.id === id);
      return n && p > 0 ? [{ x: n.col, y: n.row, points: p, maxPoints: n.max, nodeType: n.kind, reflected: false, effects: n.effects || [], gameId: null }] : [];
    });
    return [{
      slot: `tree${i + 1}`, tree: tree.name, points: nodes.reduce((s, n) => s + n.points, 0),
      coreTalents: ((tal.core || {})[slug] || []).map((c) => (tree.core.find((x) => x.id === c) || {}).name).filter(Boolean),
      nodes, gameIds: null,
    }];
  });
  const empty = { baseStats: [], implicits: [], prefixes: [], suffixes: [], legendaryAffixes: [], blend: [], sweetDream: [], towerSequence: [], other: [] };
  const gear = Object.entries(b.gear || {}).flatMap(([slot, g]) => {
    const s = SLOT_TO_OPEN[slot];
    if (!s || !g) return [];
    if (g.rarity === 'legendary') {
      return [{ slot: s, itemType: null, rarity: 'legendary', legendaryName: g.name || null, baseName: null, ...empty, legendaryAffixes: texts(g.stats, 12), gameIds: null }];
    }
    return [{ slot: s, itemType: typeToOpen(g.type), rarity: 'rare', legendaryName: null, baseName: g.base || null, ...empty,
      baseStats: texts(g.implicit, 4), prefixes: texts(g.prefixes, 4), suffixes: texts(g.suffixes, 4), gameIds: null }];
  });
  return {
    format: 'tlicompanion-build', version: 1, name: b.title || 'Build',
    hero: { name: h ? `${h.hero}: ${h.trait}` : null, traits, gameIds: null },
    memories: [], gear,
    skills: { active: skills(b.loadout && b.loadout.active), passive: skills(b.loadout && b.loadout.passive) },
    talents, pactspirits: [], divinity: [], extraEffects: [], stats: null,
  };
}

module.exports = { fromOpen, fromAccount, toOpen, heroKeyFromOpen, typeToOpen, typeFromOpen };
