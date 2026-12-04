// Images pour le TOB (../tli-pob) : équipement, pactes, compétences, traits et héros, repris de nos données
// (tlidb + icônes hébergées sur tlicompanion.com). Écrit server/public/tob-icons.json, chargé par le TOB.
// À relancer quand nos données ou celles du TOB changent :  node scripts/tob-icons.js
// Puis monter TOB_ICONS_V (server/public/viewer.js) et le ?v= de tob-icons.json dans pbuilds.js, et lancer
// node scripts/mirror-tlidb-icons.js pour copier les nouvelles images citées (/tlidb/…).
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const POB = path.join(ROOT, '..', 'tli-pob', 'src');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// Données du TOB : fichiers TypeScript, transpilés avec le compilateur du TOB (imports de types ignorés).
const ts = require(path.join(ROOT, '..', 'tli-pob', 'node_modules', 'typescript'));
const tobCache = new Map();
function tobData(file, name) {
  if (!tobCache.has(file)) {
    const js = ts.transpileModule(fs.readFileSync(path.join(POB, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const mod = { exports: {} };
    vm.runInNewContext(js, { module: mod, exports: mod.exports, require: () => new Proxy({}, { get: () => undefined }) });
    tobCache.set(file, mod.exports);
  }
  return tobCache.get(file)[name];
}

const key = (s) => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const extra = readJson('data/extra_icons.json').icons;
const byName = new Map(Object.entries(extra).map(([k, v]) => [key(k), v]));
const gear = readJson('data/geardata.json');
// Compétences et traits du planificateur (tlidb) ; puis une clé sans ponctuation pour les petites différences d'écriture.
const bd = readJson('data/builddata.json');
for (const sk of bd.skills || []) if (sk.icon && !byName.has(key(sk.name))) byName.set(key(sk.name), sk.icon);
for (const h of bd.heroes || []) for (const t of h.traits || []) if (t.icon && !byName.has(key(t.name))) byName.set(key(t.name), t.icon);
const loose = (s) => key(s).replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const byLoose = new Map([...byName].map(([k, v]) => [loose(k), v]));

// Bases et légendaires de nos données d'équipement (tlidb), par nom.
const gearIcon = new Map();
const typeIcon = {};
for (const [tname, t] of Object.entries(gear.types)) {
  for (const b of t.bases || []) if (b.icon) { gearIcon.set(key(b.name), b.icon); typeIcon[tname] = typeIcon[tname] || b.icon; }
  for (const u of t.uniques || t.legendaries || []) if (u.icon) gearIcon.set(key(u.name), u.icon);
}
// Les légendaires sont aussi rangés ailleurs dans geardata : on prend tout objet { name, icon }.
(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (o && typeof o === 'object') {
    if (typeof o.name === 'string' && typeof o.icon === 'string' && !gearIcon.has(key(o.name))) gearIcon.set(key(o.name), o.icon);
    Object.values(o).forEach(walk);
  }
})(gear.types);

// Objets des pages système tlidb (tlidb-sections : pièces Vorax de Graft…), par nom : image servie sous /tlidb/.
const SEC = path.join(ROOT, 'server', 'public', 'tlidb-sections');
for (const f of fs.readdirSync(SEC).filter((x) => x.endsWith('.json') && x !== 'index.json')) {
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      if (typeof o.name === 'string' && typeof o.img === 'string' && !gearIcon.has(key(o.name))) gearIcon.set(key(o.name), o.img);
      Object.values(o).forEach(walk);
    }
  })(JSON.parse(fs.readFileSync(path.join(SEC, f), 'utf8')));
}
// Pièces Vorax : celles du TOB et celles de tlidb (« Vorax Aberrant Limb: … »).
const voraxNames = [...tobData('data/vorax/all-vorax-limbs.ts', 'ALL_VORAX_LIMBS').map((l) => l.name), ...[...gearIcon.keys()].filter((k) => /^vorax (aberrant )?limb:/.test(k)).map((k) => k.replace(/(^|[\s:])([a-z])/g, (m, a, b) => a + b.toUpperCase()))];
typeIcon.Vorax_Limb_Chest = gearIcon.get(key('Vorax Limb: Chest'));

// Types d'équipement du TOB -> nos types (pour une image quand l'objet n'a pas de nom connu).
const TYPE_MAP = {
  'Helmet (STR)': 'STR_Helmet', 'Helmet (DEX)': 'DEX_Helmet', 'Helmet (INT)': 'INT_Helmet',
  'Chest Armor (STR)': 'STR_Chest_Armor', 'Chest Armor (DEX)': 'DEX_Chest_Armor', 'Chest Armor (INT)': 'INT_Chest_Armor',
  'Gloves (STR)': 'STR_Gloves', 'Gloves (DEX)': 'DEX_Gloves', 'Gloves (INT)': 'INT_Gloves',
  'Boots (STR)': 'STR_Boots', 'Boots (DEX)': 'DEX_Boots', 'Boots (INT)': 'INT_Boots',
  'Spirit Ring': 'Spirit_Ring', 'Vorax Gear': 'Vorax_Limb_Chest',
};
const type = {};
for (const t of tobData('lib/constants.ts', 'SLOT_TO_VALID_EQUIPMENT_TYPES') ? Object.values(tobData('lib/constants.ts', 'SLOT_TO_VALID_EQUIPMENT_TYPES')).flat() : []) {
  const ours = TYPE_MAP[t] || t.replace(/ /g, '_');
  if (typeIcon[ours]) type[t] = typeIcon[ours];
}

const out = { v: 1, gear: {}, type, pact: {}, skill: {}, trait: {}, hero: {}, organ: {} };
const stats = {};
function fill(kind, names, find) {
  let hit = 0;
  const miss = [];
  for (const n of new Set(names)) {
    const url = find(n);
    if (url) { out[kind][n] = url; hit++; } else miss.push(n);
  }
  stats[kind] = { hit, total: hit + miss.length, miss: miss.slice(0, 12) };
}

fill('gear', [...tobData('data/legendary/legendaries.ts', 'Legendaries').map((l) => l.name), ...tobData('data/gear-base/all-base-gear.ts', 'ALL_BASE_GEAR').map((b) => b.name), ...voraxNames],
  (n) => gearIcon.get(key(n)) || byName.get(key(n)) || gearIcon.get(key(n.replace(/ \(.*\)$/, ''))) || byLoose.get(loose(n)));
fill('pact', tobData('data/pactspirit/pactspirits.ts', 'Pactspirits').map((p) => p.name), (n) => byName.get(key(n)) || byName.get(key('Portrait of a ' + n)) || byLoose.get(loose(n)));
const skills = ['active.ts:ActiveSkills', 'passive.ts:PassiveSkills', 'support.ts:SupportSkills', 'support-noble.ts:NobleSupportSkills',
  'support-magnificent.ts:MagnificentSupportSkills', 'activation-medium.ts:ActivationMediumSkills']
  .flatMap((s) => { const [f, n] = s.split(':'); return tobData('data/skill/' + f, n).map((x) => x.name); });
fill('skill', skills, (n) => byName.get(key(n)) || byName.get(key(n.replace(/^(Noble|Magnificent|Activation Medium): /, ''))) || byLoose.get(loose(n)));
const traits = tobData('data/hero-trait/hero-traits.ts', 'HeroTraits');
fill('trait', traits.map((t) => t.name), (n) => byName.get(key(n)) || byLoose.get(loose(n)));
// Organes greffés sur une pièce Vorax (« Organ: Silent Avowal ») : par nom du légendaire, image et id de l'objet
// (fiche /data?k=goods&id=…). Liste des objets du jeu : data/items_seed_en.json.
const seedItems = readJson('data/items_seed_en.json').items || [];
const organs = seedItems.filter((x) => /^Organ: /.test(x.name_en || ''));
fill('organ', organs.map((x) => x.name_en.slice(7)), (n) => {
  const x = organs.find((o) => o.name_en === 'Organ: ' + n);
  const icon = byName.get(key(x.name_en)) || (x.img ? x.img.replace('https://cdn.tlidb.com/', '/tlidb/') : '');
  return icon ? { icon, id: String(x.id) } : null;
});
// Héros : portrait par nom de héros (« Cateye Erika: Wind Stalker » -> « Cateye Erika »).
const heroes = readJson('data/heroes.json').heroes;
fill('hero', traits.map((t) => t.hero).filter(Boolean), (n) => {
  const h = heroes.find((x) => key(n).startsWith(key(x.hero)) || key(n).includes(key(x.trait)));
  return h && h.portrait;
});

// Icônes hébergées par le site : chemin relatif (le TOB est servi par tlicompanion.com, et en local par le serveur de test).
fs.writeFileSync(path.join(ROOT, 'server', 'public', 'tob-icons.json'), JSON.stringify(out).split('https://tlicompanion.com/icons/').join('/icons/'));
for (const [k, s] of Object.entries(stats)) console.log(`${k.padEnd(6)} ${s.hit}/${s.total}${s.miss.length ? '  manquants ex. : ' + s.miss.join(' | ') : ''}`);
console.log('types d\'équipement :', Object.keys(type).length);
