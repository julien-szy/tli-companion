// Fiches fusionnées de la base de données du jeu (/data et /api/data/v1/entities/…) : une fiche par chose du jeu
// (compétence, légendaire, base d'objet, talent, trait de héros, pacte, affixe), qui réunit toutes les tables où elle
// apparaît (une compétence : sa pierre ou son soutien, ses dégâts par niveau « partie 1 / partie 2 », ses dégâts d'arme,
// ses dégâts sur la durée, sa description). Les séries identiques sont dites une fois, les séries toutes à zéro
// disparaissent. Chaque valeur garde sa source (table + ligne + chemin) pour les corrections relues.
// Appelé par datahub.js avec ses outils (noms, textes, tables) ; rien n'est écrit ici, tout se lit.
const MAX_LV = 20;

// Textes lisibles (en, fr, ru, zh ; une langue absente retombe sur l'anglais).
const T = {
  skill: { en: 'Skills', fr: 'Compétences', ru: 'Умения', zh: '技能' },
  legendary: { en: 'Legendary gear', fr: 'Équipement légendaire', ru: 'Легендарные предметы', zh: '传奇装备' },
  item: { en: 'Item bases', fr: "Bases d'objets", ru: 'Базовые предметы', zh: '装备基底' },
  talent: { en: 'Talents', fr: 'Talents', ru: 'Таланты', zh: '天赋' },
  'hero-trait': { en: 'Heroes', fr: 'Héros', ru: 'Герои', zh: '英雄' },
  pactspirit: { en: 'Pactspirits', fr: 'Pactes', ru: 'Духи договора', zh: '契灵' },
  goods: { en: 'Items & currency', fr: 'Objets et monnaies', ru: 'Предметы и валюта', zh: '道具与货币' },
  system: { en: 'Game systems', fr: 'Systèmes du jeu', ru: 'Игровые системы', zh: '游戏系统' },
  affix: { en: 'Affixes', fr: 'Affixes', ru: 'Аффиксы', zh: '词缀' },
  skillOne: { en: 'Skill', fr: 'Compétence', ru: 'Умение', zh: '技能' },
  legendaryOne: { en: 'Legendary', fr: 'Légendaire', ru: 'Легендарный предмет', zh: '传奇' },
  itemOne: { en: 'Item base', fr: "Base d'objet", ru: 'Базовый предмет', zh: '装备基底' },
  talentOne: { en: 'Talent', fr: 'Talent', ru: 'Талант', zh: '天赋' },
  'hero-traitOne': { en: 'Hero trait', fr: 'Trait de héros', ru: 'Черта героя', zh: '英雄特性' },
  pactspiritOne: { en: 'Pactspirit', fr: 'Pacte', ru: 'Дух договора', zh: '契灵' },
  goodsOne: { en: 'Item', fr: 'Objet', ru: 'Предмет', zh: '道具' },
  systemOne: { en: 'Game system', fr: 'Système du jeu', ru: 'Игровая система', zh: '游戏系统' },
  affixOne: { en: 'Affix', fr: 'Affixe', ru: 'Аффикс', zh: '词缀' },
  skillDesc: { en: 'Tags, description and damage by level.', fr: 'Tags, description et dégâts par niveau.' },
  legendaryDesc: { en: 'Base and the affixes each line can roll.', fr: 'Base et affixes possibles sur chaque ligne.' },
  itemDesc: { en: 'Required level, base stats and weapon damage.', fr: 'Niveau requis, stats de base et dégâts d’arme.' },
  talentDesc: { en: 'Nodes of each god and class tree.', fr: 'Les nœuds des arbres de chaque dieu et classe.' },
  'hero-traitDesc': { en: 'Every hero and their trait trees, level by level.', fr: 'Chaque héros et ses arbres de traits, niveau par niveau.' },
  pactspiritDesc: { en: 'The bonus of each point.', fr: 'Le bonus de chaque point.' },
  goodsDesc: { en: 'Currency, prisms, compasses, beacons, fate cards and materials: what they do and where they drop.', fr: 'Monnaies, prismes, boussoles, balises, cartes du destin et matériaux : ce qu’ils font et où les trouver.', ru: 'Все остальные предметы: валюта, призмы, компасы, маяки, материалы…', zh: '其他所有道具：货币、棱镜、罗盘、信标、命运卡、材料……' },
  systemDesc: { en: 'Craft, corrosion, blending rituals, grafts, TOWER sequence, destiny, compasses, Netherrealm, Void Chart.', fr: 'Craft, corrosion, rituels de mélange, greffes, séquence TOWER, destin, boussoles, Netherrealm, Void Chart.', ru: 'Крафт, коррозия, ритуалы, прививки, TOWER, судьба, компасы, Netherrealm…', zh: '制作、腐化、调和仪式、嫁接、TOWER 序列、命运、罗盘、深空、虚空星图……每个系统的全部数据表。' },
  systemTabs: { en: 'Tables', fr: 'Tables', ru: 'Таблицы', zh: '数据表' },
  systemRows: { en: 'Entries', fr: 'Entrées', ru: 'Записи', zh: '条目' },
  slateShapes: { en: 'Shapes it can have', fr: 'Formes possibles', ru: 'Возможные формы', zh: '可能的形状' },
  slateGod: { en: 'Craftable affixes — god', fr: 'Affixes craftables — dieu', ru: 'Создаваемые аффиксы — бог', zh: '可制作词缀 — 神' },
  slateClass: { en: 'Craftable affixes — class', fr: 'Affixes craftables — classe', ru: 'Создаваемые аффиксы — класс', zh: '可制作词缀 — 职业' },
  slateAny: { en: 'Craftable affixes — no god given', fr: 'Affixes craftables — sans dieu indiqué', ru: 'Создаваемые аффиксы — без бога', zh: '可制作词缀 — 未注明神' },
  goodsBound: { en: 'Bound (can’t be traded), same as', fr: 'Lié (non échangeable), identique à', ru: 'Привязан (нельзя обменять), как', zh: '绑定（不可交易），同' },
  goodsDrops: { en: 'Where to get it', fr: 'Où l’obtenir', ru: 'Где получить', zh: '获取途径' },
  nkSockets: { en: 'Brand slots', fr: 'Emplacements de marque', ru: 'Ячейки клейма', zh: '烙印槽位' },
  nkMax: { en: 'Max active', fr: 'Actives au maximum', ru: 'Макс. активных', zh: '最多生效' },
  nkGuide: { en: 'How it works', fr: 'Fonctionnement', ru: 'Как это работает', zh: '玩法说明' },
  nkNodes: { en: 'Brand talent nodes only for {t}', fr: 'Nœuds de marque propres à {t}', ru: 'Узлы клейма только для {t}', zh: '仅限{t}的烙印天赋' },
  mapFx: { en: 'Map effects (game files)', fr: 'Effets sur la carte (fichiers du jeu)', ru: 'Эффекты на карте (файлы игры)', zh: '地图效果（游戏文件）' },
  goodsEffects: { en: 'Effects', fr: 'Effets', ru: 'Эффекты', zh: '效果' },
  goodsAbout: { en: 'Description', fr: 'Description', ru: 'Описание', zh: '描述' },
  goodsSystem: { en: 'Game system', fr: 'Système du jeu', ru: 'Игровая система', zh: '游戏系统' },
  goodsLegendary: { en: 'Its legendary gear', fr: 'Son équipement légendaire', ru: 'Его легендарный предмет', zh: '对应传奇装备' },
  versions: { en: 'Versions of this name ({n})', fr: 'Versions de ce nom ({n})', ru: 'Версии с этим именем ({n})', zh: '同名版本（{n}）' },
  talentTree: { en: 'Talent tree', fr: 'Arbre de talents', ru: 'Древо талантов', zh: '天赋树' },
  craftOn: { en: 'Craftable affixes — {t}', fr: 'Affixes craftables — {t}', ru: 'Аффиксы крафта — {t}', zh: '可制作词缀 — {t}' },
  craftSeq: { en: 'TOWER Sequence affixes', fr: 'Affixes de la séquence TOWER', ru: 'Аффиксы TOWER', zh: 'TOWER 序列词缀' },
  corroded: { en: 'Corroded version (Corrosion)', fr: 'Version corrompue (Corrosion)', ru: 'Коррозированная версия', zh: '腐化版本' },
  corrodedNote: { en: 'Corroded', fr: 'Corrompu', ru: 'Коррозия', zh: '腐化' },
  forgeBasic: { en: 'Basic forge weight by item type', fr: 'Poids de forge Basic par type d’objet' },
  forgeLine: { en: 'weight {w} / {t} in its tier · forge level {l}', fr: 'poids {w} / {t} dans son palier · niveau de forge {l}' },
  forgeNote: { en: 'Basic library (1), valid rows with a weight. Client-derived first-roll data from tli-toolkit (SS14 build 26452573): Blemish, unchanged and failed outcomes are not modelled. Table forge-weights.', fr: 'Bibliothèque Basic (1), lignes valides avec un poids. Données du premier tirage tirées du client par tli-toolkit (SS14 build 26452573) : les résultats Blemish, inchangé et raté ne sont pas modélisés. Table forge-weights.' },
  prefix: { en: 'Prefix', fr: 'Préfixe' },
  suffix: { en: 'Suffix', fr: 'Suffixe' },
  rollsWhere: { en: 'Where it rolls', fr: 'Où il apparaît', ru: 'Где выпадает', zh: '出现位置' },
  affixFamily: { en: 'Same affix, other values', fr: 'Même affixe, autres valeurs', ru: 'Тот же аффикс, другие значения', zh: '同词缀其他数值' },
  affixValues: { en: 'Values', fr: 'Valeurs', ru: 'Значения', zh: '数值' },
  sysItems: { en: 'Related items', fr: 'Objets liés', ru: 'Связанные предметы', zh: '相关道具' },
  sysBound: { en: 'Bound', fr: 'Lié', ru: 'Привязанный', zh: '绑定' },
  goodsMentioned: { en: 'Also in {s}', fr: 'Aussi dans {s}', ru: 'Также в {s}', zh: '另见 {s}' },
  season: { en: 'Season', fr: 'Saison', ru: 'Сезон', zh: '赛季' },
  price: { en: 'Market price', fr: 'Prix du marché', ru: 'Цена', zh: '市场价格' },
  priceSee: { en: 'See the price →', fr: 'Voir le prix →', ru: 'Смотреть цену →', zh: '查看价格 →' },
  affixDesc: { en: 'The values they can roll.', fr: 'Les valeurs qu’ils peuvent avoir.' },
  // Types de compétence
  active: { en: 'Active', fr: 'Active', ru: 'Активное', zh: '主动' },
  passive: { en: 'Passive', fr: 'Passive', ru: 'Пассивное', zh: '被动' },
  support: { en: 'Support', fr: 'Soutien', ru: 'Поддержка', zh: '辅助' },
  magnificent: { en: 'Magnificent support', fr: 'Soutien magnifique', ru: 'Роскошная поддержка' },
  noble: { en: 'Noble support', fr: 'Soutien noble', ru: 'Благородная поддержка' },
  activation: { en: 'Activation medium', fr: 'Médium d’activation', ru: 'Медиум активации' },
  triggered: { en: 'Triggered', fr: 'Déclenchée', ru: 'Срабатывающее' },
  module: { en: 'Module', fr: 'Module', ru: 'Модуль' },
  tartarus: { en: 'Tartarus', fr: 'Tartare', ru: 'Тартар' },
  originTartarus: { en: 'Origin of Tartarus', fr: 'Origine du Tartare', ru: 'Исток Тартара' },
  // Séries par niveau
  dmg: { en: 'Base damage', fr: 'Dégâts de base', ru: 'Базовый урон', zh: '基础伤害' },
  weapon: { en: 'Weapon damage', fr: 'Dégâts d’arme', ru: 'Урон оружия', zh: '武器伤害' },
  eff: { en: 'Effectiveness of added damage', fr: 'Efficacité des dégâts ajoutés', ru: 'Эффективность добавленного урона', zh: '附加伤害效用' },
  dot: { en: 'Damage over time', fr: 'Dégâts sur la durée', ru: 'Урон со временем', zh: '持续伤害' },
  cast: { en: 'Cast time', fr: 'Temps d’incantation', ru: 'Время применения', zh: '施法时间' },
  charLevel: { en: 'Required character level', fr: 'Niveau de personnage requis', ru: 'Требуемый уровень персонажа', zh: '需求角色等级' },
  otherVal: { en: 'Other damage value', fr: 'Autre valeur de dégâts', ru: 'Другое значение урона' },
  meleeDmgPct: { en: 'Melee damage bonus', fr: 'Bonus de dégâts de mêlée' },
  spellDmgPct: { en: 'Spell damage bonus', fr: 'Bonus de dégâts des sorts' },
  dmgPct: { en: 'Damage bonus', fr: 'Bonus de dégâts' },
  attackDmgPct: { en: 'Attack damage bonus', fr: 'Bonus de dégâts d’attaque' },
  projectileDmgPct: { en: 'Projectile damage bonus', fr: 'Bonus de dégâts des projectiles' },
  projDmgPct: { en: 'Projectile damage bonus', fr: 'Bonus de dégâts des projectiles' },
  areaDmgPct: { en: 'Area damage bonus', fr: 'Bonus de dégâts de zone' },
  coldDmgPct: { en: 'Cold damage bonus', fr: 'Bonus de dégâts de froid' },
  lightningDmgPct: { en: 'Lightning damage bonus', fr: 'Bonus de dégâts de foudre' },
  erosionDmgPct: { en: 'Erosion damage bonus', fr: 'Bonus de dégâts d’érosion' },
  ailmentDmgPct: { en: 'Ailment damage bonus', fr: 'Bonus de dégâts des altérations' },
  dotDmgPct: { en: 'Damage over time bonus', fr: 'Bonus de dégâts sur la durée' },
  skillAreaPct: { en: 'Skill area', fr: 'Zone de la compétence' },
  movementSpeedPct: { en: 'Movement speed', fr: 'Vitesse de déplacement' },
  projectileSpeedPct: { en: 'Projectile speed', fr: 'Vitesse des projectiles' },
  critRating: { en: 'Critical strike rating', fr: 'Indice de coup critique' },
  armor: { en: 'Armor', fr: 'Armure' }, evasion: { en: 'Evasion', fr: 'Esquive' }, energyShield: { en: 'Energy shield', fr: 'Bouclier d’énergie' },
  // Éléments (attributs de dégâts des tables)
  e5002: { en: 'Physical', fr: 'Physique', ru: 'Физический', zh: '物理' },
  e5107: { en: 'Fire', fr: 'Feu', ru: 'Огонь', zh: '火焰' },
  e5108: { en: 'Lightning', fr: 'Foudre', ru: 'Молния', zh: '闪电' },
  e5109: { en: 'Cold', fr: 'Froid', ru: 'Холод', zh: '冰冷' },
  e5402: { en: 'Erosion', fr: 'Érosion', ru: 'Эрозия', zh: '腐蚀' },
  // Données manquantes (drapeau sur les cartes, filtre de la liste)
  gapIcon: { en: 'No icon', fr: 'Pas d’icône', ru: 'Нет иконки', zh: '缺少图标' },
  gapLevels: { en: 'No text per level', fr: 'Pas de texte par niveau', ru: 'Нет текста по уровням', zh: '缺少各等级文本' },
  gapDesc: { en: 'No description', fr: 'Pas de description', ru: 'Нет описания', zh: '缺少描述' },
  gapEffects: { en: 'No effects', fr: 'Pas d’effets', ru: 'Нет эффектов', zh: '缺少效果' },
  // Faits et sections
  type: { en: 'Type', fr: 'Type', ru: 'Тип', zh: '类型' },
  tags: { en: 'Tags', fr: 'Tags', ru: 'Теги', zh: '标签' },
  mainStat: { en: 'Main attribute', fr: 'Attribut principal', ru: 'Основной атрибут', zh: '主属性' },
  str: { en: 'Strength', fr: 'Force', ru: 'Сила', zh: '力量' }, dex: { en: 'Dexterity', fr: 'Dextérité', ru: 'Ловкость', zh: '敏捷' }, int: { en: 'Intelligence', fr: 'Intelligence', ru: 'Интеллект', zh: '智慧' },
  weapons: { en: 'Weapons', fr: 'Armes', ru: 'Оружие', zh: '武器' },
  mana: { en: 'Mana cost multiplier', fr: 'Multiplicateur de coût en mana', ru: 'Множитель затрат маны', zh: '魔力消耗倍率' },
  sealed: { en: 'Sealed mana', fr: 'Mana scellé', ru: 'Запечатанная мана', zh: '封印魔力' },
  supports: { en: 'Can support', fr: 'Peut soutenir', ru: 'Может поддерживать', zh: '可辅助' },
  excludes: { en: 'Cannot support', fr: 'Ne soutient pas', ru: 'Не поддерживает', zh: '不能辅助' },
  minions: { en: 'Minion skills', fr: 'Compétences des serviteurs', ru: 'Умения миньонов', zh: '召唤物技能' },
  fixed: { en: 'Fixed effects', fr: 'Effets fixes', ru: 'Постоянные эффекты', zh: '固定效果' },
  specials: { en: 'Its special supports', fr: 'Ses soutiens dédiés', ru: 'Особые поддержки', zh: '专属辅助' },
  family: { en: 'Related', fr: 'Liées', ru: 'Связанные', zh: '相关' },
  parentSkill: { en: 'Skill', fr: 'Compétence', ru: 'Умение', zh: '技能' },
  base: { en: 'Base item', fr: 'Objet de base', ru: 'Базовый предмет', zh: '基底' },
  slot: { en: 'Item type', fr: 'Type d’objet', ru: 'Тип предмета', zh: '装备类型' },
  reqLevel: { en: 'Required level', fr: 'Niveau requis', ru: 'Требуемый уровень', zh: '需求等级' },
  physDmg: { en: 'Physical damage', fr: 'Dégâts physiques', ru: 'Физический урон', zh: '物理伤害' },
  crit: { en: 'Critical strike rating', fr: 'Indice de coup critique', ru: 'Рейтинг крит. удара', zh: '暴击值' },
  aspd: { en: 'Attacks per second', fr: 'Attaques par seconde', ru: 'Атак в секунду', zh: '每秒攻击次数' },
  // Stats de base d'une compétence (carte du jeu, public/skillprog/<slug>.json « stats »)
  baseStats: { en: 'Base stats', fr: 'Stats de base', ru: 'Базовые параметры', zh: '基础属性' },
  manaCost: { en: 'Mana Cost', fr: 'Coût en mana', ru: 'Затраты маны', zh: '魔力消耗' },
  castSpeed: { en: 'Cast Speed', fr: 'Vitesse de lancement', ru: 'Скорость сотворения', zh: '施法速度' },
  attackSpeed: { en: 'Attack Speed', fr: 'Vitesse d’attaque', ru: 'Скорость атаки', zh: '攻击速度' },
  cooldown: { en: 'Cooldown', fr: 'Temps de recharge', ru: 'Перезарядка', zh: '冷却时间' },
  effectiveness: { en: 'Effectiveness of added damage', fr: 'Efficacité des dégâts ajoutés', ru: 'Эффективность добавленного урона', zh: '附加伤害效用' },
  manaMultiplier: { en: 'Mana Multiplier', fr: 'Multiplicateur de mana', ru: 'Множитель маны', zh: '魔力倍率' },
  sealedMana: { en: 'Sealed Mana', fr: 'Mana scellé', ru: 'Запечатанная мана', zh: '封印魔力' },
  duration: { en: 'Duration', fr: 'Durée', ru: 'Длительность', zh: '持续时间' },
  charges: { en: 'Charges', fr: 'Charges', ru: 'Заряды', zh: '充能' },
  atLevel: { en: 'at level {n}', fr: 'au niveau {n}', ru: 'на уровне {n}', zh: '{n} 级' },
  baseStats: { en: 'Base stats', fr: 'Stats de base', ru: 'Базовые характеристики', zh: '基础属性' },
  implicit: { en: 'Implicit affixes', fr: 'Affixes implicites', ru: 'Неявные аффиксы', zh: '基底词缀' },
  usedBy: { en: 'Legendaries on this base', fr: 'Légendaires sur cette base', ru: 'Легендарные предметы на этой основе', zh: '使用此基底的传奇' },
  lines: { en: 'Affixes', fr: 'Affixes', ru: 'Аффиксы', zh: '词缀' },
  lineN: { en: 'Line {n}', fr: 'Ligne {n}', ru: 'Строка {n}', zh: '第 {n} 行' },
  effects: { en: 'Effects', fr: 'Effets', ru: 'Эффекты', zh: '效果' },
  god: { en: 'God / class', fr: 'Dieu / classe', ru: 'Бог / класс', zh: '神 / 职业' },
  maxPoints: { en: 'Max points', fr: 'Points max', ru: 'Макс. очков', zh: '最大点数' },
  inactive: { en: 'Inactive · not in game', fr: 'Inactif · absent du jeu', ru: 'Неактивен · нет в игре', zh: '未启用 · 游戏中不存在' },
  inactiveWhy: { en: 'Tree column 8–9 (21/24-point gate): live talent trees stop at 18 points, and no god or Nether King slate pool contains this node.', fr: 'Colonne 8–9 de l’arbre (palier 21/24 points) : les arbres en jeu s’arrêtent à 18 points, et aucun pool de tablette de dieu ou du Nether King ne contient ce nœud.' },
  gate: { en: 'Points needed in the tree', fr: 'Points requis dans l’arbre', ru: 'Нужно очков в древе', zh: '所需天赋点' },
  requires: { en: 'Requires', fr: 'Nécessite', ru: 'Требует', zh: '前置' },
  unlock: { en: 'Unlocks at level', fr: 'Débloqué au niveau', ru: 'Открывается на уровне', zh: '解锁等级' },
  trait: { en: 'Trait', fr: 'Trait', ru: 'Черта', zh: '特性' },
  levelN: { en: 'Level {n}', fr: 'Niveau {n}', ru: 'Уровень {n}', zh: '{n} 级' },
  traitMax: { en: 'Trait levels', fr: 'Niveaux du trait', ru: 'Уровней черты', zh: '特性等级数' },
  tierN: { en: 'Tier {n}', fr: 'Palier {n}', ru: 'Ступень {n}', zh: '阶段 {n}' },
  pointN: { en: 'Point {n}', fr: 'Point {n}', ru: 'Очко {n}', zh: '第 {n} 点' },
  rarity: { en: 'Rarity', fr: 'Rareté', ru: 'Редкость', zh: '稀有度' },
  source: { en: 'Kind', fr: 'Genre', ru: 'Вид', zh: '种类' },
  hidden: { en: '{n} more effect(s) without a text yet', fr: '{n} autre(s) effet(s) sans texte pour l’instant', ru: 'Ещё {n} эффект(ов) пока без текста', zh: '另有 {n} 个效果暂无文本' },
  common: { en: 'Common nodes', fr: 'Nœuds communs', ru: 'Общие узлы', zh: '通用节点' },
  byLevel: { en: 'By level', fr: 'Par niveau', ru: 'По уровням', zh: '按等级' },
  rollsN: { en: 'or', fr: 'ou', ru: 'или', zh: '或' },
};
const tx = (k, lang, v) => String((T[k] && (T[k][lang] || T[k].en)) || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const ELEMENTS = [5002, 5107, 5108, 5109, 5402];
const nf = (x) => (typeof x === 'number' ? (Number.isInteger(x) ? String(x) : String(Math.round(x * 1000) / 1000)) : String(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

module.exports = function entities(ctx) {
  // Portrait de chaque trait de héros (une tête par trait, comme en jeu) : public/heroes.json, image via /tlidb/.
  const PORTRAIT = (() => {
    try {
      const j = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'heroes.json'), 'utf8'));
      return new Map((j.heroes || []).filter((h) => h.trait && h.portrait).map((h) => [h.trait.toLowerCase(), String(h.portrait).replace('https://cdn.tlidb.com/', '/tlidb/')]));
    } catch { return new Map(); }
  })();
  // Adresse d'une icône servie par nous : cdn.tlidb.com -> /tlidb/ (notre copie, sinon renvoi vers tlidb), le site lui-même
  // -> chemin relatif, et chemin tlidb déplacé -> le nouveau (server/tlidb-icons.json, scripts/tlidb-icon-map.js).
  const MOVED = (() => { try { return JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'tlidb-icons.json'), 'utf8')); } catch { return {}; } })();
  const iconUrl = (u) => {
    if (!u) return null;
    let s = String(u).replace(/^https:\/\/tlicompanion\.com\//, '/').replace(/^https:\/\/cdn\.tlidb\.com\//, '/tlidb/');
    if (s.startsWith('/tlidb/')) { let k = s.slice(7); try { k = decodeURIComponent(k); } catch { /* tel quel */ } if (Object.prototype.hasOwnProperty.call(MOVED, k)) s = '/tlidb/' + MOVED[k]; }
    return s;
  };
  const iconFor = (kind, n) => iconUrl((kind === 'hero-trait' && n && n.en && PORTRAIT.get(String(n.en).toLowerCase())) || (n && n.icon) || null);
  const { db, HttpError, names, LABELS, nameIn, namesOut, idName, statOf, commIn, skillSheet, tableRow, rowHistory, versionKey, kindLabel, NAME_LANGS, trMap, communityOf } = ctx;
  const KINDS = [
    { id: 'skill', tables: ['skill-stones', 'supports'], icon: '✨' },
    { id: 'legendary', tables: ['legendaries'], icon: '👑' },
    { id: 'item', tables: ['item-bases'], icon: '🛡️' },
    { id: 'talent', tables: ['talents'], icon: '🌟' },
    { id: 'hero-trait', tables: ['hero-traits'], icon: '🦸' },
    { id: 'pactspirit', tables: ['pactspirits'], icon: '🐾' },
    { id: 'goods', tables: [], icon: '💎' },
    { id: 'system', tables: [], icon: '⚒️' },
    { id: 'affix', tables: ['affixes', 'affixes-2'], icon: '📜' },
  ];
  const SKILL_ORDER = ['active', 'passive', 'support', 'magnificent', 'noble', 'activation', 'triggered', 'module', 'tartarus', 'originTartarus'];
  const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const getRow = db.prepare('SELECT id, data, meta, version FROM hub_rows WHERE tbl = ? AND id = ?');
  const rowData = (tbl, id) => { const r = getRow.get(tbl, String(id)); return r ? JSON.parse(r.data) : null; };
  const nameOf = (tbl, id) => ((names().tables || {})[tbl] || {})[String(id)] || null;
  const textOf = (id) => (names().texts || {})[String(id)] || null;
  const nm = (n, lang) => (n ? nameIn(n, lang) : null);
  // Clé stable d'un tag (son nom anglais en minuscules, « summon », « slash-strike ») : la couleur de sa famille sur /data et /b.
  const tagKey = (en) => String(en || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || null;
  const tagName = (id, lang) => { const o = idName('tag', id); return o ? (o.community ? commIn(o, lang) : nameIn(o, lang)) : null; };
  const weaponName = (id, lang) => { const o = idName('weapon', id); return o ? (o.community ? commIn(o, lang) : nameIn(o, lang)) : null; };

  // Valeur d'une stat : « 90 » ou « 88–90 » (multipliée / en valeur absolue comme le texte de la stat l'attend).
  function rangeText(r, st) {
    let [lo, hi] = Array.isArray(r) ? [r[0], r.length > 1 ? r[1] : r[0]] : [r, r];
    if (typeof lo !== 'number' || typeof hi !== 'number') return '#';
    if (st && st.k) { lo *= st.k; hi *= st.k; }
    if (st && st.abs) { lo = Math.abs(lo); hi = Math.abs(hi); }
    return lo === hi ? nf(lo) : `${nf(lo)}–${nf(hi)}`;
  }
  // Texte d'une stat avec sa valeur ; null si on n'a pas encore son texte (jamais un numéro brut pour les joueurs).
  function statLine(id, range, lang) {
    const st = statOf(String(id), lang);
    return st ? st.t.replace('{v}', range == null ? '#' : rangeText(range, st)) : null;
  }
  // Liste d'effets : les textes connus, et combien n'en ont pas encore (dits en une ligne discrète).
  function effectList(list, lang) {
    const items = [];
    let hidden = 0;
    const seen = new Set();
    for (const x of list) {
      const t = x.text || (x.stat != null ? statLine(x.stat, x.range, lang) : null);
      if (!t) { hidden++; continue; }
      const k = t + '\u0000' + (x.note || '');
      if (seen.has(k)) continue;
      seen.add(k);
      items.push({ text: t, ...(x.note ? { note: x.note } : {}), ...(x.alt && x.alt.length ? { alt: x.alt } : {}) });
    }
    return { items, ...(hidden ? { hidden, hiddenText: tx('hidden', lang, { n: hidden }) } : {}) };
  }
  const paramRange = (ps) => { const n = (ps || []).filter((x) => typeof x === 'number'); return n.length ? [n[0], n[n.length > 1 ? 1 : 0]] : null; };

  // ---------- Séries par niveau d'une compétence (fusionnées, sans doublons ni zéros) ----------
  const cap = (a) => (Array.isArray(a) ? a.slice(0, MAX_LV) : []);
  const allZero = (vals) => vals.every((v) => v == null || v === 0 || (Array.isArray(v) && v.every((x) => !x)));
  // Une série : { key, label, unit, type: value|range|text, values, element?, main?, tech?, sources: [{ table, row, path (« # » = index du niveau), kind }] }
  function mergeSeries(list) {
    const out = [];
    for (const s of list) {
      if (!s.values.length || allZero(s.values)) continue;
      const twin = out.find((o) => o.type === s.type && o.unit === s.unit && same(o.values, s.values));
      if (twin) {
        for (const src of s.sources) if (!twin.sources.some((x) => same(x, src))) twin.sources.push(src);
        if (!twin.element && s.element) twin.element = s.element;
        if (twin.tech && !s.tech) { twin.tech = false; twin.label = s.label; twin.key = s.key; }
        if (s.main) twin.main = true;
        if (s.key !== twin.key && !s.tech && !twin.tech && !twin.alsoLabel) twin.alsoLabel = s.label;
        continue;
      }
      out.push({ ...s, sources: [...s.sources] });
    }
    return out;
  }
  function damageRowsFor(id, name) {
    const out = [];
    const ac = rowData('attack-coefficients', id);
    if (ac) out.push({ table: 'attack-coefficients', id: String(id), data: ac });
    const dd = rowData('direct-dot-curves', id);
    if (dd) out.push({ table: 'direct-dot-curves', id: String(id), data: dd });
    // Dégâts par niveau : la ligne citée par les dégâts d'arme, puis celles du même nom (« partie 2 » comprise).
    const sdIds = new Set();
    if (ac && ac.damageId != null) sdIds.add(String(ac.damageId));
    if (dd && dd.damageId != null) sdIds.add(String(dd.damageId));
    if (name) for (const [rid, n] of Object.entries((names().tables || {})['skill-damage'] || {})) if (n.en === name) sdIds.add(rid);
    for (const rid of sdIds) { const d = rowData('skill-damage', rid); if (d) out.push({ table: 'skill-damage', id: rid, data: d }); }
    return out;
  }
  function skillSeries(sk, id, name, lang, damageRows = damageRowsFor(id, name)) {
    const list = [];
    const tableKind = (t) => (tableRow(t) || {}).kind || 'measured';
    for (const r of damageRows) {
      const d = r.data;
      const src = (path) => ({ table: r.table, row: r.id, path, kind: tableKind(r.table) });
      if (r.table === 'skill-damage' && Array.isArray(d.levels)) {
        const lv = cap(d.levels);
        const first = lv[0] || {};
        (first.parts || []).forEach((part, pi) => (part || []).forEach((e, ei) => {
          const at = (l) => (((l.parts || [])[pi] || [])[ei] || {});
          const el = (e.attributes || []).find((a) => ELEMENTS.includes(a));
          const elName = el ? tx('e' + el, lang) : null;
          if (e.kind === 1) {
            list.push({ key: 'dmg', label: tx('dmg', lang), unit: '', type: 'range', element: elName, main: true, values: lv.map((l) => [(at(l).values || [])[0] ?? null, (at(l).values || [])[1] ?? null]),
              sources: [src(['levels', '#', 'parts', pi, ei, 'values'])] });
          } else if (e.kind === 2) {
            list.push({ key: 'weapon', label: tx('weapon', lang), unit: '%', type: 'value', main: true, values: lv.map((l) => (at(l).values || [])[0] ?? null), sources: [src(['levels', '#', 'parts', pi, ei, 'values', 0])] });
          } else {
            for (const vi of [0, 1]) {
              list.push({ key: `part${pi}.${ei}.${vi}`, label: `${tx('otherVal', lang)}${elName ? ` (${elName})` : ''}`, unit: '', type: 'value', tech: true, element: elName,
                values: lv.map((l) => (at(l).values || [])[vi] ?? null), sources: [src(['levels', '#', 'parts', pi, ei, 'values', vi])] });
            }
          }
        }));
        list.push({ key: 'eff', label: tx('eff', lang), unit: '%', type: 'value', values: lv.map((l) => l.effectiveness ?? null), sources: [src(['levels', '#', 'effectiveness'])] });
      } else if (r.table === 'attack-coefficients' && Array.isArray(d.weaponDamagePct)) {
        list.push({ key: 'weapon', label: tx('weapon', lang), unit: '%', type: 'value', main: true, values: cap(d.weaponDamagePct), sources: [src(['weaponDamagePct', '#'])] });
      } else if (r.table === 'direct-dot-curves' && Array.isArray(d.ranges)) {
        list.push({ key: 'dot', label: tx('dot', lang), unit: '', type: 'range', main: true, values: cap(d.ranges).map((x) => [x[0], x[1]]), sources: [src(['ranges', '#'])] });
      }
    }
    // Valeurs du TOB (texte du jeu) : seulement celles qu'on sait nommer ; les autres servent à la description par niveau.
    const lvv = ((sk && sk.tob) || {}).levelValues || {};
    const tob = { ref: 'tob', kind: 'game-file' };
    if (Array.isArray(lvv.spellDmgMin) && Array.isArray(lvv.spellDmgMax)) list.push({ key: 'dmg', label: tx('dmg', lang), unit: '', type: 'range', main: true, values: cap(lvv.spellDmgMin).map((x, i) => [x, cap(lvv.spellDmgMax)[i] ?? null]), sources: [tob] });
    if (Array.isArray(lvv.weaponAtkDmgPct)) list.push({ key: 'weapon', label: tx('weapon', lang), unit: '%', type: 'value', main: true, values: cap(lvv.weaponAtkDmgPct), sources: [tob] });
    if (Array.isArray(lvv.addedDmgEffPct)) list.push({ key: 'eff', label: tx('eff', lang), unit: '%', type: 'value', values: cap(lvv.addedDmgEffPct), sources: [tob] });
    if (Array.isArray(lvv.castTime)) list.push({ key: 'cast', label: tx('cast', lang), unit: 's', type: 'value', values: cap(lvv.castTime), sources: [tob] });
    for (const k of Object.keys(lvv)) {
      if (!T[k] || ['castTime'].includes(k) || !Array.isArray(lvv[k])) continue;
      list.push({ key: k, label: tx(k, lang), unit: /Pct$/.test(k) ? '%' : '', type: 'value', values: cap(lvv[k]), sources: [tob] });
    }
    // Modèles des soutiens (« {value}% additional … ») : une série par ligne, son texte comme libellé.
    for (const [i, t] of ((((sk && sk.tob) || {}).templates) || []).entries()) {
      if (!Array.isArray(t.levelValues) || !t.template) continue;
      list.push({ key: 'tpl' + i, label: t.template, template: true, unit: '', type: 'value', values: cap(t.levelValues), sources: [tob] });
    }
    if (sk && Array.isArray(sk.charLevel)) list.push({ key: 'charLevel', label: tx('charLevel', lang), unit: '', type: 'value', values: cap(sk.charLevel), sources: [{ ref: 'game-names', kind: 'game-file' }] });
    // Efficacité = dégâts d'arme (attaques) : une seule ligne « Dégâts d'arme ».
    const merged = mergeSeries(list.filter((s) => s.key !== 'charLevel'));
    const weapon = merged.find((s) => s.key === 'weapon');
    for (const s of merged) if (s !== weapon && s.key === 'eff' && weapon && same(s.values, weapon.values)) { weapon.alsoLabel = s.label; weapon.sources.push(...s.sources.filter((x) => !weapon.sources.some((y) => same(x, y)))); s.drop = true; }
    const cl = list.find((s) => s.key === 'charLevel');
    return [...merged.filter((s) => !s.drop), ...(cl && !allZero(cl.values) ? [cl] : [])];
  }
  // Valeur la plus parlante au niveau 20 (cartes de la liste).
  function headline(series, lang) {
    const pick = series.find((s) => s.main && s.type === 'range' && !s.tech) || series.find((s) => s.main && !s.tech) || series.find((s) => s.key === 'eff');
    if (!pick) return null;
    const i = pick.values.length - 1;
    const v = pick.values[i];
    const txt = pick.type === 'range' ? `${nf(v[0])}–${nf(v[1])}${pick.element ? ` ${pick.element}` : ''}` : `${nf(v)}${pick.unit === '%' ? '%' : pick.unit ? ' ' + pick.unit : ''}`;
    return { label: pick.label, value: txt, level: i + 1 };
  }

  // ---------- Objets du jeu (monnaies, prismes, boussoles…) : catalogue de l'app + pages tlidb ----------
  const GOODS_SKIP = new Set(['主动技能', '辅助技能', '崇高辅助技能', '华贵辅助技能', '被动技能', '触媒技能', '塔罗斯技能', '始源塔罗斯技能', '传奇装备']);
  let GOODS = null;
  function goodsSrc() {
    if (GOODS) return GOODS;
    const fs = require('fs');
    const path = require('path');
    const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
    // server/goods_seed.json : extrait de data/items_seed_en.json envoyé avec le serveur (data/ ne part pas en ligne).
    const seed = ((read(path.join(__dirname, 'goods_seed.json')) || read(path.join(__dirname, '..', 'data', 'items_seed_en.json')) || {}).items || []).filter((x) => x.name_en && !GOODS_SKIP.has(x.type_cn));
    const pages = read(path.join(__dirname, 'public', 'goods.json')) || {};
    const priced = read(path.join(__dirname, 'item_names_seed.json')) || {};
    // Objets « Bound X » : le même objet que « X », seulement impossible à échanger. Sans fiche à eux, ils prennent le
    // texte de « X » (description, effets, catégorie) ; pas ses sources d'obtention, qui ne sont pas les mêmes.
    const byName = new Map(seed.map((x) => [x.name_en, x]));
    for (const x of seed) {
      const m = /^Bound (.+)$/.exec(x.name_en);
      const own = pages[x.id];
      if (!m || (own && (own.blocks || []).length)) continue;
      const u = byName.get(m[1]);
      const up = u && pages[u.id];
      if (!up || !(up.blocks || []).length) continue;
      pages[x.id] = { ...(own || {}), slug: (own && own.slug) || up.slug, tags: up.tags, blocks: up.blocks, ver: up.ver, drops: (own && own.drops) || [], extra: [], boundOf: String(u.id) };
    }
    GOODS = { seed, pages, priced, byId: new Map(seed.map((x) => [String(x.id), x])) };
    return GOODS;
  }
  // Catégorie d'un objet : la 1re étiquette tlidb, sauf quand c'est une phrase (« Require lv 58 », « Used in the TOWER
  // Sequence system. Consumed after use. ») : alors la catégorie la plus courante des objets du même type en jeu (type_cn).
  const badFacet = (t) => !t || /[.。]|^Require lv|obtained by|^Used (in|to)\b/i.test(t);
  let FACET = null;
  function facetOf(x) {
    const G = goodsSrc();
    if (!FACET) {
      const cnt = new Map();
      for (const y of G.seed) { const t = ((G.pages[y.id] || {}).tags || [])[0]; if (badFacet(t)) continue; const m = cnt.get(y.type_cn) || new Map(); m.set(t, (m.get(t) || 0) + 1); cnt.set(y.type_cn, m); }
      FACET = new Map([...cnt].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
    }
    const tags = (G.pages[x.id] || {}).tags || [];
    return tags.find((t) => !badFacet(t)) || FACET.get(x.type_cn) || 'Item';
  }
  // Cartes des pages système (tlidb-sections, sauf Tip) qui parlent d'un objet : par lien (slug tlidb) ou par nom.
  // La carte au nom de l'objet est la sienne (son effet : Destiny, prismes, boussoles…) ; les autres le mentionnent
  // (rituels de mélange qui l'utilisent, nœuds du Void Chart qui le font tomber…). L'onglet « Drops everywhere in
  // Netherrealm » n'est que la liste des objets : ignoré.
  let MENTIONS = null;
  function mentionSrc() {
    if (MENTIONS) return MENTIONS;
    const bySlug = new Map();
    const byName = new Map();
    const add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const x of systemSrc().index) {
      if (x.slug === 'Tip') continue;
      let f = null;
      try { f = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'tlidb-sections', `${x.slug}.json`), 'utf8')); } catch { f = null; }
      for (const t of (f && f.tabs) || []) {
        if (/^Drops everywhere/i.test(t.title)) continue;
        for (const pt of t.parts) for (const r of pt.items || []) {
          const e = { sys: x.slug, title: x.title, tab: t.title, name: r.name || '', text: r.text || '' };
          if (r.link) add(bySlug, r.link, e);
          if (r.name) add(byName, r.name, e);
        }
      }
    }
    MENTIONS = { bySlug, byName };
    return MENTIONS;
  }
  // Texte recollé d'une carte tlidb (« ResistanceInstall to… », « Lv.0Sage ») -> lignes (même règle que sysCard dans data.js).
  const unglue = (t) => String(t || '').replace(/([a-z0-9\])%])([A-Z][a-z])/g, '$1\n$2').replace(/\.(?=[+-]\d)/g, '.\n').replace(/([a-z])(\d+ gear )/gi, '$1\n$2')
    .replace(/([a-z)])\.(?=[A-Z])/g, '$1.\n').replace(/([a-z)])(?=[+-]\d)/g, '$1\n').replace(/([a-z])(?=\([A-Z])/g, '$1\n').replace(/([a-z])(?=\d+(\.\d+)? [A-Z])/g, '$1\n').replace(/、/g, ', ')
    .split('\n').map((l) => l.trim()).filter(Boolean);
  const normTxt = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9%]+/g, '');
  function goodsMentions(x) {
    const M = mentionSrc();
    const pg = goodsSrc().pages[x.id] || {};
    const seen = new Set();
    const all = [...((pg.slug && M.bySlug.get(pg.slug)) || []), ...(M.byName.get(x.name_en) || [])].filter((e) => { const k = `${e.sys}|${e.tab}|${e.name}|${e.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
    return { own: all.filter((e) => e.name === x.name_en), other: all.filter((e) => e.name !== x.name_en) };
  }
  // Systèmes d'un objet : ceux dont une carte parle de lui, et ceux que son texte nomme (« …Darkness Corrosion »,
  // « Used during Grafting… »). Sert au lien « Système du jeu » de la fiche et, dans l'autre sens, aux « Objets liés »
  // de la page système.
  const SYS_WORDS = [['Graft', /\bGraft/], ['Corrosion', /Corrosion/], ['TOWER_Sequence', /TOWER Sequence/], ['Memory_Revival', /Memory Revival/], ['Blending_Rituals', /\bBlending/],
    ['Ethereal_Prism', /Ethereal Prism/], ['Destiny', /\bDestin(y|ies)\b/], ['Compass', /\bCompass/], ['Void_Chart', /Void Chart/], ['Nether_Kings_Divinity', /Nether King/], ['Probe', /\bProbe/],
    ['Path_of_the_Brave', /Path of the Brave/], ['Path_of_Progression', /Path of Progression/], ['Confusion_Card_Library', /Confusion Card/]];
  function goodsSystems(x) {
    const pg = goodsSrc().pages[x.id] || {};
    const men = goodsMentions(x);
    const ownTxt = [x.name_en, facetOf(x), ...(pg.blocks || []).flatMap((b) => b.lines)].join('\n');
    const named = SYS_WORDS.filter(([sy, re]) => re.test(ownTxt) && systemSrc().index.some((y) => y.slug === sy)).map(([sy]) => sy);
    return [...new Set([...men.own, ...men.other].map((e) => e.sys).concat(named))];
  }
  let SYSGOODS = null;
  function systemGoods(slug) {
    if (!SYSGOODS) {
      SYSGOODS = new Map();
      for (const x of goodsSrc().seed) for (const sy of goodsSystems(x)) { if (!SYSGOODS.has(sy)) SYSGOODS.set(sy, []); SYSGOODS.get(sy).push(String(x.id)); }
    }
    return SYSGOODS.get(slug) || [];
  }
  function goodsCards() {
    const G = goodsSrc();
    return G.seed.map((x) => {
      const pg = G.pages[x.id] || {};
      const pr = G.priced[x.id];
      const icon = ((pr && pr[1]) || x.img) ? String((pr && pr[1]) || x.img).replace(/^https:\/\/tlicompanion\.com\//, '/').replace('https://cdn.tlidb.com/UI/Textures/Common/Icon/UI/Textures/', '/tlidb/UIV2/Common/Icon/UI/Textures/').replace('https://cdn.tlidb.com/', '/tlidb/') : null;
      const facet = facetOf(x);
      return { id: String(x.id), table: null, n: { en: x.name_en, zh: x.name_cn || undefined, icon, sub: facet }, facet };
    });
  }
  // Tablettes de divinité (« God of Might's Divinity »…) : formes possibles (icônes du jeu) et affixes qu'on peut y
  // crafter (table Craft de tlidb, type « Non-Legendary Divinity Slate ») : ceux du dieu, de ses classes, et ceux sans dieu.
  let SLATES = null;
  function slateSrc() {
    if (SLATES) return SLATES;
    const fs = require('fs');
    const path = require('path');
    const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'public', f), 'utf8')); } catch { return null; } };
    const trees = ((read('builddata.json') || {}).trees || []);
    const gods = new Map(trees.filter((t) => !t.parent).map((g) => [g.name, trees.filter((t) => t.parent === g.name).map((t) => t.name)]));
    const craft = read('tlidb-sections/Craft.json');
    const rows = ((((craft && craft.tabs[0]) || {}).parts || [{}])[0].rows || []).filter((r) => r.c && r.c[1] === 'Non-Legendary Divinity Slate');
    const bySrc = new Map();
    for (const r of rows) {
      const m = /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(r.c[0].replace(/\s*\(Max Active Divinity:\s*\d+\)\s*$/i, '').trim());
      const it = m ? { note: m[1], text: m[2].trim() } : { text: r.c[0] };
      if (!bySrc.has(r.c[2])) bySrc.set(r.c[2], []);
      bySrc.get(r.c[2]).push(it);
    }
    SLATES = { gods, bySrc };
    return SLATES;
  }
  const SLATE_SHAPES = ['Z1', 'Z2', 'L1', 'L2', 'O1', 'T1'];
  function slateExtra(x, lang) {
    const m = /^(.+?)'s? Divinity$/.exec(x.name_en);
    const S = slateSrc();
    if (!m || !S.gods.has(m[1])) return null;
    const god = m[1];
    const suf = (/_Icon_([A-Za-z]+)_\d+\.webp$/.exec(x.img || '') || [])[1];
    const shapes = suf ? SLATE_SHAPES.map((k) => ({ name: k, icon: `/tlidb/UIV2/Common/Icon/UI/Textures/TalentSlate/NoAtlas_112_160/UI_TalantNG_${k}_0_Icon_${suf}_112.webp` })) : [];
    const sections = [];
    for (const src of [god, ...S.gods.get(god)]) {
      const items = S.bySrc.get(src) || [];
      if (items.length) sections.push({ id: `slate-${src}`, title: `${tx(src === god ? 'slateGod' : 'slateClass', lang)} · ${src}`, items, cls: 'dx-slate' });
    }
    const any = S.bySrc.get('') || [];
    if (any.length) sections.push({ id: 'slate-any', title: tx('slateAny', lang), items: any, cls: 'dx-slate' });
    return { shapes, sections };
  }
  // Divinités du Nether King : la fiche tlidb de l'objet ne dit que « (Max Active Divinity Slate: 1) » ; l'effet de
  // chaque type est dans le guide de la page système (tlidb-sections/Nether_Kings_Divinity.json), les nœuds aussi.
  let NK = null;
  function netherKingSrc() {
    if (NK) return NK;
    let j = null;
    try { j = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'tlidb-sections', 'Nether_Kings_Divinity.json'), 'utf8')); } catch { j = null; }
    const parts = ((j && j.tabs) || []).flatMap((t) => t.parts);
    const guide = (parts.find((pt) => pt.type === 'text') || {}).text || '';
    const nodes = parts.filter((pt) => pt.type === 'cards').flatMap((pt) => pt.items).filter((r) => !r.name && /Talent Node\d+\/\d+/.test(r.text || ''));
    NK = { lines: guide.split('\n').map((l) => l.trim()).filter(Boolean), nodes };
    return NK;
  }
  // -> { type, broken, blocks: ['Titre:\nlignes'], nodes: [texte] } pour « Nether King's (Broken) Divinity: <Type> ».
  function netherKingInfo(name) {
    const m = /^Nether King's (Broken )?Divinity: (\w+)$/.exec(name || '');
    if (!m) return null;
    const type = m[2];
    const L = netherKingSrc().lines;
    const head = (l) => /^Nether King's Divinity: (Judgment|Contamination|Banishment)$/.test(l);
    const three = L.findIndex((x) => /^Three types/i.test(x));
    const start = L.findIndex((l, i) => i > three && l === `Nether King's Divinity: ${type}`);
    const blocks = [];
    if (three >= 0 && start >= 0) {
      let cur = null;
      for (let i = start + 1; i < L.length && !head(L[i]); i++) {
        const q = /^["“「](.+?)["”」]$/.exec(L[i]);
        if (q) { cur = [`${q[1].replace(/^\w+:\s*/, '')}:`]; blocks.push(cur); continue; }
        if (!cur) { cur = []; blocks.push(cur); }
        cur.push(L[i]);
      }
    }
    const re = new RegExp(`\\b${type}\\b`);
    const nodes = netherKingSrc().nodes.filter((r) => re.test(r.text) || r.link === type)
      .map((r) => r.text.replace(/^.*?Talent Node\d+\/\d+/, '').trim());
    return { type, broken: !!m[1], blocks: blocks.map((b) => b.join('\n')), nodes };
  }
  // ---------- Tables d'affixes des systèmes (tlidb-sections) : où roule chaque affixe ----------
  // Lignes avec `mod` (= id de nos tables affixes / affixes-2) de Craft, Graft, Corrosion, Ethereal Prism, Memory Revival
  // et TOWER Sequence : { sys, text, src (type d'objet, parfois une liste), type (Base Affix, Basic Pre-fix…, ou le nom
  // d'un légendaire, « … Corroded » pour sa version corrompue), tier }.
  const CRAFT_SYS = ['Craft', 'Graft', 'Corrosion', 'Ethereal_Prism', 'Memory_Revival', 'TOWER_Sequence'];
  const srcKey = (s) => String(s || '').toLowerCase().replace(/[-\s]+/g, ' ').trim();
  let CRAFT = null;
  function craftSrc() {
    if (CRAFT) return CRAFT;
    const byMod = new Map();
    const bySrc = new Map();
    const byLeg = new Map();
    const add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const sys of CRAFT_SYS) {
      let f = null;
      try { f = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'tlidb-sections', `${sys}.json`), 'utf8')); } catch { f = null; }
      const title = ((systemSrc().index.find((y) => y.slug === sys)) || {}).title || sys;
      for (const t of (f && f.tabs) || []) for (const pt of t.parts) for (const r of pt.rows || []) {
        if (!r.mod || !r.c) continue;
        const e = { sys, sysTitle: title, text: String(r.c[0] || ''), src: String(r.c[1] || ''), type: String(r.c[2] || ''), tier: r.tier };
        add(byMod, String(r.mod), e);
        if (sys === 'Craft') {
          for (const s of e.src.split(',')) add(bySrc, srcKey(s), e);
          const leg = /^(.+?)( Corroded)?$/.exec(e.type);
          if (leg && !CRAFT_TYPES.includes(e.type.replace(/ Corroded$/, ''))) add(byLeg, `${leg[1]}\u0000${srcKey(e.src)}`, { ...e, corroded: !!leg[2] });
        }
      }
    }
    CRAFT = { byMod, bySrc, byLeg };
    return CRAFT;
  }
  // Genres d'affixes des bases, dans l'ordre du jeu ; les autres types de la table Craft sont des légendaires.
  const CRAFT_TYPES = ['Base Affix', 'Corrosion Base', 'Basic Pre-fix', 'Advanced Pre-fix', 'Ultimate Pre-fix', 'Basic Suffix', 'Advanced Suffix', 'Ultimate Suffix', 'Base Stats', 'Fixed Affix', 'Random Affix',
    'Mutated Affix', 'Positive Affix', 'Negative Affix', 'Revived Affix', 'Special Random Affix', 'Blending Rituals', 'Memory', 'Nether King', 'New God'];
  const tierNote = (e) => (e.tier != null && e.tier !== '' ? `T${e.tier}` : null);
  const lineText = (t) => String(t).split('\n').map((l) => l.trim()).filter(Boolean).join(' / ');
  // Modèle d'un affixe (valeurs remplacées par #) : les paliers d'un même affixe ont le même modèle.
  const affixTpl = (s) => String(s || '').replace(/[+-]?\(?\d+(\.\d+)?([–-]\d+(\.\d+)?)?\)?/g, '#').replace(/\s+/g, ' ').trim();
  // Tables de la catégorie Cartes reliées aux fiches d'objets (même id) : effets lus tels quels, « portée : valeurs ».
  const MAP_TABLES = ['probes', 'compasses'];
  const scopeLabel = (k) => String(k || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());
  function mapRows(id) {
    return MAP_TABLES.map((table) => ({ table, d: rowData(table, id) })).filter((x) => x.d);
  }
  function goodsEntity(id, lang) {
    const G = goodsSrc();
    const x = G.byId.get(String(id));
    if (!x) return null;
    const c = (catalog().cards.goods || []).find((y) => y.id === String(id));
    const pg = G.pages[x.id] || {};
    const desc = (pg.blocks || []).filter((b) => /^(description|detail)/.test(b.k));
    const fx = (pg.blocks || []).filter((b) => !/^(description|detail)/.test(b.k));
    const sections = [];
    if (fx.length) sections.push({ id: 'effects', title: tx('goodsEffects', lang), items: fx.flatMap((b) => b.lines.map((t) => ({ text: t }))) });
    if ((pg.drops || []).length) sections.push({ id: 'drops', title: tx('goodsDrops', lang), items: pg.drops.map((t) => ({ text: t })) });
    // Recoupement avec les pages système : l'effet de sa propre carte quand la fiche tlidb ne le dit pas (186 Destiny
    // sur 190 n'ont que « Can be installed… »), puis les cartes qui le mentionnent, par système et onglet.
    const men = goodsMentions(x);
    const have = normTxt((pg.blocks || []).flatMap((b) => b.lines).join(' '));
    const ownLines = [];
    // Le texte de la carte recolle souvent la description de la fiche (« …with One For All(Up to 1 Ethereal Prism…) ») : retirée.
    const descLines = (pg.blocks || []).flatMap((b) => b.lines).flatMap((l) => l.split('\n')).map((l) => l.trim()).filter((l) => l.length > 12);
    for (const e of men.own) {
      let t = String(e.text || '');
      for (const l of descLines) t = t.split(l).join('\n');
      for (const l of unglue(t)) if (!have.includes(normTxt(l)) && !ownLines.includes(l)) ownLines.push(l);
    }
    if (ownLines.length) {
      const fxs = sections.find((s) => s.id === 'effects');
      if (fxs) fxs.items.unshift(...ownLines.map((t) => ({ text: t })));
      else sections.unshift({ id: 'effects', title: tx('goodsEffects', lang), items: ownLines.map((t) => ({ text: t })) });
    }
    const groups = new Map();
    for (const e of men.other) {
      const k = `${e.title} · ${e.tab}`;
      if (!groups.has(k)) groups.set(k, { sys: e.sys, items: [] });
      // Rituel de mélange : « effet Medium Talent Lv.0Sage Lv. 1 x3, … » -> note « Medium Talent », effet ← recette.
      const br = /^([\s\S]*?)\s*((?:Micro|Medium|Legendary Medium|Core) Talents?) Lv\.\d+([\s\S]*)$/.exec(e.text || '');
      if (br) { groups.get(k).items.push({ note: br[2], text: `${unglue(br[1]).join(' · ')} ← ${br[3].trim()}` }); continue; }
      const L = unglue(e.text);
      if (L.length) groups.get(k).items.push({ ...(e.name ? { note: e.name } : {}), text: L.join(' · ') });
    }
    for (const [k, g] of groups) if (g.items.length) {
      const MAXM = 30;
      sections.push({ id: `m-${g.sys}-${sections.length}`, title: tx('goodsMentioned', lang, { s: k }), items: g.items.slice(0, MAXM), ...(g.items.length > MAXM ? { hiddenText: `+${g.items.length - MAXM}` } : {}) });
    }
    const slate = slateExtra(x, lang);
    if (slate) sections.unshift(...slate.sections);
    const mrows = mapRows(String(x.id));
    for (const m of mrows) {
      const items = (m.d.effects || []).map((e) => ({ text: `${scopeLabel(e.scope)}: ${(e.values || []).join(', ')}` }));
      if (items.length) sections.unshift({ id: `map-${m.table}`, title: tx('mapFx', lang), items });
    }
    for (const e of pg.extra || []) sections.push({ id: 'x-' + e.title, title: e.title, items: e.rows.map((t) => ({ text: t })), ...(e.more ? { hiddenText: `+${e.more}` } : {}) });
    const facts = [];
    if (c && c.facet) facts.push({ key: 'type', label: tx('type', lang), value: c.facet });
    if (pg.ver) facts.push({ key: 'season', label: tx('season', lang), value: pg.ver.replace(/Season$/, '') });
    if (pg.boundOf) { const u = G.byId.get(pg.boundOf); facts.push({ key: 'bound', label: tx('goodsBound', lang), value: u ? u.name_en : pg.boundOf, link: { kind: 'goods', id: pg.boundOf } }); }
    for (const sy of goodsSystems(x)) {
      const t = (systemSrc().index.find((y) => y.slug === sy) || {}).title || sy;
      if (!facts.some((f) => f.link && f.link.kind === 'system' && f.link.id === sy)) facts.push({ key: `system-${sy}`, label: tx('goodsSystem', lang), value: t, link: { kind: 'system', id: sy } });
    }
    // Organe (« affixes related to [Siren Faceguard] ») : le légendaire dont il vient, avec ses lignes.
    const links = [];
    const legNames = [...new Set((pg.blocks || []).flatMap((b) => b.lines).flatMap((l) => [...l.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])))];
    if (legNames.length) {
      const legs = (catalog().cards.legendary || []).filter((c) => legNames.includes(c.n.en));
      const seenN = new Set();
      const items = legs.filter((c) => (seenN.has(c.n.en) ? false : seenN.add(c.n.en))).map((c) => cardOut('legendary', c, lang));
      if (items.length) links.push({ id: 'legendary', title: tx('goodsLegendary', lang), items });
    }
    const nk = netherKingInfo(x.name_en);
    if (nk) {
      facts.push({ key: 'sockets', label: tx('nkSockets', lang), value: nk.broken ? '2' : '3' }, { key: 'maxActive', label: tx('nkMax', lang), value: '1' },
        { key: 'guide', label: tx('nkGuide', lang), value: 'Nether Kings Divinity', link: { kind: 'system', id: 'Nether_Kings_Divinity' } });
      if (nk.nodes.length) sections.unshift({ id: 'nk-nodes', title: tx('nkNodes', lang).replace('{t}', nk.type), items: nk.nodes.map((t) => ({ text: t })) });
    }
    const descBlocks = nk && nk.blocks.length ? nk.blocks : desc.map((b) => b.lines.join('\n')).filter((b) => !(nk && /^\(Max Active Divinity Slate/.test(b)));
    const names = { en: x.name_en, ...(x.name_cn ? { zh: x.name_cn } : {}) };
    return {
      kind: 'goods', kindTitle: tx('goodsOne', lang), id: String(x.id), table: null, name: nm(names, lang), names: namesOut(names), ...(c && c.n.icon ? { icon: iconFor('goods', c.n) } : {}),
      type: c ? c.facet : null, ...(c ? { cat: goodsCatOf(c.facet) } : {}), facts, ...(slate && slate.shapes.length ? { shapes: { title: tx('slateShapes', lang), list: slate.shapes } } : {}),
      description: descBlocks.length ? { blocks: descBlocks, source: 'game', editable: null } : null,
      ...(G.priced[x.id] ? { price: { url: `/prices/${encodeURIComponent(x.id)}`, label: tx('priceSee', lang), title: tx('price', lang) } } : {}),
      sections, links, rows: rowsBlock(mrows.map((m) => ({ table: m.table, id: String(x.id) })), lang),
      source: pg.slug ? { name: 'Torchlight: Infinite (in-game text)', url: null } : null,
    };
  }
  // ---------- Systèmes du jeu (craft, corrosion…) : tables de tlidb lues dans notre copie (scripts/tlidb-sections.js) ----------
  let SYS = null;
  function systemSrc() {
    if (SYS) return SYS;
    const fs = require('fs');
    const path = require('path');
    const dir = path.join(__dirname, 'public', 'tlidb-sections');
    const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
    const index = read('index.json') || [];
    // Icône d'une section : la première image de ses tables ; textes d'aide pour la description.
    const extra = {};
    for (const x of index) {
      const full = read(`${x.slug}.json`);
      let icon = null;
      const help = [];
      const slugs = new Set();
      for (const t of (full && full.tabs) || []) for (const pt of t.parts) {
        if (!icon) icon = (pt.items || pt.rows || []).map((r) => r.img).find(Boolean) || null;
        if (pt.type === 'text') help.push(pt.text);
        for (const r of pt.items || pt.rows || []) if (r.link) slugs.add(r.link);
      }
      extra[x.slug] = { icon, help, slugs };
    }
    SYS = { index, extra };
    return SYS;
  }
  // Texte d'aide d'un système (guide tlidb en un seul bloc) -> blocs lisibles : « Titre:\nlignes… » à chaque ligne-titre
  // (courte, sans ponctuation finale), « ### Sous-titre » pour les lignes entre guillemets ; sans le pied de page du site
  // ni la 1re ligne quand elle répète le nom de la page. Même découpage côté page (data.js, guideSplit).
  function guideBlocks(text, title) {
    const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const lines = String(text).replace(/\nSites\npoedb\.tw[\s\S]*$/, '').replace(/([a-z0-9%)])\.(?=[A-Z])/g, '$1.\n')
      .split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length && norm(lines[0]) === norm(title)) lines.shift();
    const quoted = /^["“”「」『』'](.+)["“”「」『』']$/;
    const isHead = (l) => l.length <= 60 && !/[.!?:;,。：]$/.test(l) && /^[A-Z]/.test(l) && l.split(/\s+/).length <= 8 && !/\d+%/.test(l);
    const blocks = [];
    let cur = [];
    for (const l of lines) {
      const q = quoted.exec(l);
      if (q) cur.push('### ' + q[1].trim());
      else if (isHead(l)) { if (cur.length) blocks.push(cur); cur = [l + ':']; } else cur.push(l);
    }
    if (cur.length) blocks.push(cur);
    return blocks.map((b) => b.join('\n'));
  }
  function systemCards() {
    const S = systemSrc();
    // « Tip » (astuces de l'écran de chargement + glossaire des liens tlidb) n'est pas un système du jeu : hors de la
    // liste, sa page et son fichier restent accessibles par leur adresse.
    return S.index.filter((x) => x.slug !== 'Tip').map((x) => ({ id: x.slug, table: null, n: { en: x.title, icon: S.extra[x.slug].icon, sub: x.tabs.map((t) => t.title).slice(0, 3).join(' · ') }, facet: null }));
  }
  function systemEntity(id, lang) {
    const S = systemSrc();
    const x = S.index.find((y) => y.slug === String(id));
    if (!x) return null;
    const total = x.tabs.reduce((a, t) => a + t.n, 0);
    // Liens vers nos fiches d'objets (slug tlidb -> id) pour les lignes des tables. « Bound X » reprend le slug de « X » :
    // le lien principal va à l'objet échangeable (200003 Fine Ember), la version liée a son propre lien à côté
    // (goodsBound : 201003 Bound Fine Ember), chacun avec son libellé.
    const goodsLinks = {};
    const goodsBound = {};
    const pagesG = goodsSrc().pages;
    for (const [gid, pg] of Object.entries(pagesG)) if (pg && pg.slug && !pg.boundOf) goodsLinks[pg.slug] = gid;
    for (const [gid, pg] of Object.entries(pagesG)) {
      if (!pg || !pg.slug || !pg.boundOf) continue;
      if (goodsLinks[pg.slug]) goodsBound[pg.slug] = gid; else goodsLinks[pg.slug] = gid;
    }
    // Guide : la ligne de la table « system » (corrigée par propositions validées), sinon le texte du fichier.
    const sysRow = rowData('system', x.slug);
    const help = sysRow && Array.isArray(sysRow.text) ? sysRow.text.join('\n').split(/\n{2,}/).filter((h) => h.trim()) : S.extra[x.slug].help;
    // Objets liés à ce système que ses tables ne montrent pas déjà (organes pour Graft, objets de corrosion…) : en cartes.
    const inPage = S.extra[x.slug].slugs || new Set();
    const C = catalog();
    const items = systemGoods(x.slug).filter((gid) => !inPage.has((goodsSrc().pages[gid] || {}).slug))
      .map((gid) => (C.cards.goods || []).find((c) => c.id === gid)).filter(Boolean)
      .sort((a, b) => String(a.facet).localeCompare(String(b.facet)) || String(a.n.en).localeCompare(String(b.n.en)))
      .map((c) => cardOut('goods', c, lang));
    return {
      kind: 'system', kindTitle: tx('systemOne', lang), id: x.slug, table: null, name: nm({ en: x.title }, lang), names: namesOut({ en: x.title }),
      ...(S.extra[x.slug].icon ? { icon: iconUrl(S.extra[x.slug].icon) } : {}),
      facts: [{ key: 'tabs', label: tx('systemTabs', lang), value: String(x.tabs.length) }, { key: 'rows', label: tx('systemRows', lang), value: total.toLocaleString('en') }],
      description: help.length ? { blocks: help.slice(0, 6).flatMap((h) => guideBlocks(h, x.title)), source: 'game', editable: sysRow ? { table: 'system', row: x.slug, lines: sysRow.text } : null } : null,
      system: { file: `/tlidb-sections/${encodeURIComponent(x.slug)}.json`, tabs: x.tabs, goodsLinks, goodsBound, boundLabel: tx('sysBound', lang), ...(items.length ? { items, itemsTitle: tx('sysItems', lang) } : {}) },
      sections: [], links: [], rows: sysRow ? rowsBlock([{ table: 'system', id: x.slug }], lang) : [],
      source: { name: 'Torchlight: Infinite (in-game text)', url: null },
    };
  }
  // ---------- Catalogue (cartes de la liste, refait quand une table ou les noms changent) ----------
  let CAT = { key: null };
  // ---------- Poids de forge Basic (table forge-weights, paquet de tli-toolkit) : affixe -> types d'objet ----------
  // Lignes valides de la bibliothèque Basic (1) avec un poids ; total du palier = poids Basic valides du même type, côté
  // et palier. Index refait quand les données changent (versionKey).
  let FORGE = { key: null, byAffix: new Map() };
  function forgeIndex() {
    const key = versionKey();
    if (FORGE.key === key) return FORGE.byAffix;
    const byAffix = new Map();
    for (const r of db.prepare("SELECT data FROM hub_rows WHERE tbl = 'forge-weights'").all()) {
      const d = JSON.parse(r.data);
      const basic = (d.affixes || []).filter((a) => a.library === 1 && a.valid && a.weight > 0);
      const total = new Map();
      for (const a of basic) total.set(a.tier, (total.get(a.tier) || 0) + a.weight);
      for (const a of basic) {
        const k = String(a.affixId);
        if (!byAffix.has(k)) byAffix.set(k, []);
        byAffix.get(k).push({ path: d.itemTypePath, kind: d.kind, side: d.sideName, tier: a.tier, weight: a.weight, tierTotal: total.get(a.tier), forgeLevel: a.forgeLevel });
      }
    }
    FORGE = { key, byAffix };
    return byAffix;
  }
  function catalog() {
    const key = versionKey();
    if (CAT.key === key) return CAT;
    const N = names();
    const tabIds = (t) => new Set(db.prepare('SELECT id FROM hub_rows WHERE tbl = ?').all(t).map((r) => r.id));
    const cards = {};
    // Compétences : une carte par nom et par type (doublons retirés), ses soutiens dédiés reliés.
    {
      const stones = tabIds('skill-stones');
      const sups = tabIds('supports');
      const byKey = new Map();
      for (const [id, sk] of Object.entries(N.skills || {})) {
        const table = stones.has(id) ? 'skill-stones' : sups.has(id) ? 'supports' : null;
        if (!table) continue;
        const n = nameOf(table, id) || nameOf('skill-stones', id) || nameOf('supports', id);
        if (!n) continue;
        const k = `${n.en}\u0000${sk.kind}`;
        const cur = byKey.get(k);
        const better = !cur || (!!sk.tob && !cur.sk.tob) || (!!sk.tob === !!cur.sk.tob && +id < +cur.id);
        if (better) byKey.set(k, { id, table, n, sk, dup: cur ? [...cur.dup, cur.id] : [] }); else cur.dup.push(id);
      }
      cards.skill = [...byKey.values()].map((x) => ({ id: x.id, table: x.table, n: x.n, facet: x.sk.kind, tags: (x.sk.tags || []).map(String), dup: x.dup, sk: x.sk }));
      const dupTo = {};
      for (const c of cards.skill) for (const d of c.dup) dupTo[d] = c.id;
      CAT.dupTo = dupTo;
    }
    const simple = (kind, table, facetOf) => Object.entries((N.tables || {})[table] || {}).map(([id, n]) => ({ id, table, n, facet: facetOf ? facetOf(n, id) : null }));
    // Même nom, plusieurs lignes (bases : versions par niveau requis ; légendaires : « Voyager's Commemorative … » ×19,
    // une par choix de lignes) : une carte par nom ; la fiche de chacune liste les autres versions (ids gardés).
    const oneByName = (list, pick, keyOf = (c) => c.n.en) => {
      const by = new Map();
      for (const c of list) { const k = keyOf(c); if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
      return { cards: [...by.values()].map(pick), same: new Map([...by].filter(([, l]) => l.length > 1).map(([k, l]) => [k, l.map((c) => c.id)])) };
    };
    const lowest = (l) => l.reduce((a, b) => (+b.id < +a.id ? b : a));
    const leg = oneByName(simple('legendary', 'legendaries', (n) => (n.sub || '').split(' · ')[1] || null), lowest, (c) => `${c.n.en}\u0000${c.facet || ''}`);
    const itm = oneByName(simple('item', 'item-bases', (n) => itemType(n.sub) || null), (l) => lowest(l.filter((c) => c.n.sub).length ? l.filter((c) => c.n.sub) : l));
    cards.legendary = leg.cards;
    cards.item = itm.cards;
    CAT.sameName = { legendary: leg.same, item: itm.same };
    // Talents : le dieu ou la classe (« God of Might »…) ; les nœuds sans classe prennent le nom de leur dieu.
    {
      const godName = {};
      const godOf = {};
      for (const r of db.prepare("SELECT id, data FROM hub_rows WHERE tbl = 'talents'").all()) {
        const d = JSON.parse(r.data);
        godOf[r.id] = d.god;
        const n = nameOf('talents', r.id);
        if (n && n.sub && /^(God|Goddess|New God)\b/.test(n.sub)) godName[d.god] = n.sub;
      }
      // Les nœuds sans nom à eux (« Micro Talent »…, 1 167) ne font pas de carte : ils sont dans la page de leur arbre.
      const allT = simple('talent', 'talents', (n, id) => n.sub || godName[godOf[id]] || null);
      CAT.talentFacet = new Map(allT.map((c) => [c.id, c.facet]));
      cards.talent = allT.filter((c) => !GENERIC_TALENT.test(c.n.en || ''));
    }
    cards['hero-trait'] = simple('hero-trait', 'hero-traits', (n) => (n.sub || '').split(' · ')[0] || null);
    cards.pactspirit = simple('pactspirit', 'pactspirits', null);
    cards.goods = goodsCards();
    cards.system = systemCards();
    // Affixes : une carte par affixe (paliers et valeurs d'un même texte regroupés : 21 000 lignes -> ~2 300 cartes) ;
    // chaque palier garde sa page (id stable), qui relie les autres. La carte est celui qu'on trouve dans les tables de
    // craft, sinon le plus petit id.
    {
      const all = [...simple('affix', 'affixes', null), ...simple('affix', 'affixes-2', null).filter((x) => !(((N.tables || {}).affixes || {})[x.id]))];
      const fam = new Map();
      for (const c of all) { const k = affixTpl(c.n.en); if (!fam.has(k)) fam.set(k, []); fam.get(k).push(c); }
      const byMod = craftSrc().byMod;
      cards.affix = [...fam.values()].map((list) => list.find((c) => byMod.has(c.id)) || list.reduce((a, b) => (+b.id < +a.id ? b : a)));
      CAT.affixFam = new Map([...fam].map(([k, list]) => [k, list.map((c) => c.id)]));
      // Catégorie, sous-filtre et préfixe / suffixe de chaque carte, d'après toutes les lignes de son affixe.
      for (const c of cards.affix) c.ax = affixEntries(fam.get(affixTpl(c.n.en)) || [c], byMod);
    }
    // Légendaires par base (fiche d'une base : « Légendaires sur cette base »).
    const byBase = {};
    for (const r of db.prepare("SELECT id, data FROM hub_rows WHERE tbl = 'legendaries'").all()) {
      const b = JSON.parse(r.data).baseId;
      if (b != null && nameOf('legendaries', r.id)) (byBase[String(b)] = byBase[String(b)] || []).push(r.id);
    }
    for (const list of Object.values(cards)) for (const c of list) c.low = `${[...new Set(NAME_LANGS.map((l) => nm(c.n, l) || ''))].join(' ')} ${c.n.sub || ''}`.toLowerCase();
    CAT = { ...CAT, key, cards, byBase, heads: {} };
    return CAT;
  }
  // Ce qui manque à une fiche : texte par niveau (tlidb, public/skillprog), description, effets, icône.
  let GAPSRC = null;
  function gapSrc() {
    if (GAPSRC) return GAPSRC;
    const read = (f) => { try { return JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', f), 'utf8')); } catch { return null; } };
    const prog = read('skillprog/index.json') || {};
    const fx = new Set();
    for (const h of ((read('builddata.json') || {}).heroes || [])) for (const t of h.traits || []) if ((t.effects || []).length) fx.add(String(t.id));
    GAPSRC = { prog, fx };
    return GAPSRC;
  }
  function gapsOf(kind, c) {
    if (c.gaps) return c.gaps;
    if (kind === 'system') return (c.gaps = []);
    const g = [];
    const G = gapSrc();
    if (kind === 'skill') {
      const prog = !!G.prog[String(c.n.en || '').toLowerCase()];
      const desc = !!(c.sk && c.sk.tob && (c.sk.tob.description || []).length);
      if (!prog) g.push('levels');
      if (!prog && !desc) g.push('desc');
    }
    if (kind === 'hero-trait' && !G.fx.has(String(c.id))) g.push('effects');
    if (kind === 'goods') { const pg = goodsSrc().pages[c.id]; const x = goodsSrc().byId.get(c.id); if ((!pg || !(pg.blocks || []).length) && !(x && slateExtra(x, 'en')) && !(x && goodsMentions(x).own.some((e) => e.text)) && !(x && (netherKingInfo(x.name_en) || {blocks:[]}).blocks.length)) g.push('desc'); }
    // Les affixes n'ont pas d'image dans le jeu (ni chez tlidb) : pas d'icône n'est pas un manque pour eux.
    if (kind !== 'affix' && !iconFor(kind, c.n)) g.push('icon');
    c.gaps = g;
    return g;
  }
  const GAP_KEY = { levels: 'gapLevels', desc: 'gapDesc', effects: 'gapEffects', icon: 'gapIcon' };
  const gapOut = (g, lang) => g.map((id) => ({ id, label: tx(GAP_KEY[id], lang) }));
  function cardOut(kind, c, lang) {
    // Français : pas de nom officiel en jeu, donc l'anglais reste à côté d'un nom traduit par les joueurs.
    const o = { kind, id: c.id, name: nm(c.n, lang), ...(lang === 'fr' && nm(c.n, lang) !== c.n.en ? { en: c.n.en } : {}), ...(iconFor(kind, c.n) ? { icon: iconFor(kind, c.n) } : {}), ...(c.n.sub ? { sub: c.n.sub } : {}), url: `/api/data/v1/entities/${kind}/${encodeURIComponent(c.id)}` };
    if (kind === 'skill') {
      o.type = tx(c.facet, lang);
      o.typeKey = c.facet;
      const tg = c.tags.map((t) => [tagName(t, lang), tagName(t, 'en')]).filter((t) => t[0]).slice(0, 6);
      o.tags = tg.map((t) => t[0]);
      o.tagKeys = tg.map((t) => tagKey(t[1]));
      const hk = `${c.id}\u0000${lang}`;
      if (!(hk in CAT.heads)) CAT.heads[hk] = headline(skillSeries(c.sk, c.id, c.n.en, lang), lang);
      if (CAT.heads[hk]) o.stat = CAT.heads[hk];
    } else if (c.facet) o.type = c.facet;
    if (kind === 'item' && o.sub) o.sub = itemType(o.sub);
    // Affixe : préfixe / suffixe / base sur la carte (les genres de toutes ses lignes de craft).
    if (kind === 'affix' && c.ax) { const P = AFFIX_POS.filter((p) => p.id !== 'other' && c.ax.some((e) => e.pos === p.id)); if (P.length) o.type = P.map((p) => p.n[lang] || p.n.en).join(' / '); }
    const g = gapsOf(kind, c);
    if (g.length) o.gaps = gapOut(g, lang);
    return o;
  }
  // ---------- Texte d'une carte (lines=1) : ses effets ou le début de sa description, courts, pour la lire sans l'ouvrir ----------
  const LINES_MAX = 5;
  let CORE = null;
  function coreFx() {
    if (CORE) return CORE;
    CORE = new Map();
    try { for (const t of JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'builddata.json'), 'utf8')).trees || []) for (const c of t.core || []) CORE.set(c.name, c.effects || []); } catch { /* pas de builddata */ }
    // Talents majeurs des prismes : leur effet n'est écrit que dans les lignes de craft, « [Adaptive Defense] If you haven't… ».
    try {
      const walk = (x) => { if (typeof x === 'string') { const m = /^\[([^\]]{3,40})\] ([\s\S]+)$/.exec(x); if (m && !CORE.has(m[1])) CORE.set(m[1], m[2].split('\n')); } else if (x && typeof x === 'object') for (const y of Object.values(x)) walk(y); };
      walk(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'tlidb-sections', 'Craft.json'), 'utf8')));
    } catch { /* pas de table de craft */ }
    return CORE;
  }
  // Texte du jeu d'un trait de héros : ses effets, et les mêmes lignes palier par palier (public/builddata.json, anglais).
  let TFX = null;
  function traitText(id) {
    if (!TFX) {
      TFX = new Map();
      try { for (const h of JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'builddata.json'), 'utf8')).heroes || []) for (const t of h.traits || []) {
        const clean = (l) => (l || []).filter((x) => !/\$\(|function\s*\(/.test(x));
        TFX.set(String(t.id), { fx: clean(t.effects), tiers: (t.tiers || []).map((l, i) => ({ tier: i + 1, level: i + 1, lines: clean(l) })) });
      } } catch { /* pas de builddata */ }
    }
    return TFX.get(String(id)) || { fx: [], tiers: [] };
  }
  const traitFxOf = (id) => traitText(id).fx;
  // Niveaux d'un trait : le trait de base (débloqué au niveau 1) se monte comme ceux des niveaux 45, 60 et 75.
  function traitLevels(id) {
    const d = rowData('hero-traits', id) || {};
    const tiers = traitText(id).tiers;
    return { baseTrait: d.unlockLevel === 1, unlockLevel: d.unlockLevel ?? null, maxLevel: tiers.length || (d.levels || []).length || null, tiers };
  }
  // Phrases répétées sur toute une catégorie (« peut être posé sur… ») : retirées quand la carte a autre chose à dire.
  const BOILER = /^\(?(Up to \d+ Ethereal Prism|Can be installed on a Non-Core|Install to replace a|Additional items will be consumed|Collect the specified number of Fluorescent|This skill can only be installed in the)/;
  let PACTI = null;
  const PACTS = new Map();
  // Pactspirit : son résumé, ses tags et son premier palier (public/pactprog, ce que montre sa page).
  function pactCard(c) {
    const read = (f) => { try { return JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'pactprog', f + '.json'), 'utf8')); } catch { return null; } };
    if (!PACTI) PACTI = read('index') || {};
    const slug = PACTI[String(c.n.en || '').toLowerCase()];
    if (!slug) return null;
    if (!PACTS.has(slug)) {
      const p = read(slug);
      const t = p && (p.tiers || []).slice().sort((a, b) => a.tier - b.tier)[0];
      PACTS.set(slug, p ? { sub: (p.desc || []).join(', '), tags: p.tags || [], lines: ((t && t.lines) || (p.nodes || []).flatMap((n) => n.lines || [])).map((l) => String(l).replace(/\u0001/g, '')) } : null);
    }
    return PACTS.get(slug);
  }
  // Gardé par carte et par langue, jusqu'au prochain changement de données ou de traduction.
  function cardLines(kind, c, lang) {
    const T = trMap();
    if (!c.ln || c.ln.T !== T) c.ln = { T };
    return c.ln[lang] || (c.ln[lang] = cardText(kind, c, lang));
  }
  function cardText(kind, c, lang) {
    let all = [];
    const pact = kind === 'pactspirit' ? pactCard(c) : null;
    const e = kind === 'affix' ? null : BUILD[kind](String(c.id), lang);
    if (!e) return { lines: [], more: 0 };
    const sec = (re) => (e.sections || []).filter((x) => re.test(x.id)).flatMap((x) => x.items.map((i) => i.text));
    const desc = () => (trText(kind, e.id, lang) || blocksText(e)).split('\n');
    if (kind === 'skill') { all = desc(); if (!all.some((l) => l.trim())) all = sec(/^fixed$/); }
    else if (kind === 'legendary') all = sec(/^lines$/);
    else if (kind === 'item') all = sec(/^(base|implicit)$/);
    else if (kind === 'talent') { const fx = coreFx().get(c.n.en); all = fx && fx.length ? fx : sec(/^effects$/); }
    else if (kind === 'hero-trait') { all = traitFxOf(c.id); if (!all.length) all = sec(/^effects$/); }
    else if (kind === 'pactspirit') all = pact && pact.lines.length ? pact.lines : sec(/^tier/);
    else if (kind === 'system') all = desc().filter((l) => l.trim()).slice(0, 2);
    else if (kind === 'goods' && /^Ethereal Prism: /.test(c.n.en || '') && coreFx().has(c.n.en.slice(16))) all = coreFx().get(c.n.en.slice(16));
    else if (kind === 'goods') { all = [...desc(), ...sec(/^(effects|nk-nodes|map-.*)$/)]; }
    let lines = [...new Set(all.flatMap((l) => String(l || '').split('\n')).map((l) => l.trim().replace(/\b(\d+(?:\.\d+)?) - \1(?![\d.])/g, '$1')).filter(Boolean))];
    // « 0% chance », « +0 » : des effets qui n'existent pas encore au premier palier d'un pactspirit ; « Aimed Shot: » : un titre seul.
    if (kind === 'pactspirit') lines = lines.filter((l) => !/(^|[^\d.])0% chance|\+0$/.test(l));
    if (kind === 'skill') lines = lines.filter((l) => !/^[^.]{1,40}:$/.test(l));
    if (lines.some((l) => !BOILER.test(l))) lines = lines.filter((l) => !BOILER.test(l));
    return { ...(pact ? { ...(pact.sub ? { sub: pact.sub } : {}), tags: pact.tags } : {}), lines: lines.slice(0, LINES_MAX), more: Math.max(0, lines.length - LINES_MAX) };
  }
  // Recherche dans les effets aussi : le texte anglais de chaque carte, lu une fois par catalogue.
  function effectText(kind, c) {
    // Compétences : la description brute, sans bâtir 900 fiches.
    if (c.fxLow == null) c.fxLow = kind === 'affix' || kind === 'system' ? '' : kind === 'skill' ? ((c.sk && c.sk.tob && c.sk.tob.description) || []).join('\n').toLowerCase() : cardLines(kind, c, 'en').lines.join('\n').toLowerCase();
    return c.fxLow;
  }
  // « STR Helmet » et « Str Helmet », « One Handed » et « One-Handed » : le même type, écrit de deux façons dans les données du jeu.
  const itemType = (t) => (t ? String(t).replace(/^(STR|DEX|INT)\b/, (m) => m[0] + m.slice(1).toLowerCase()).replace(/^(One|Two) Handed/, '$1-Handed') : t);
  // Emplacement d'un équipement (légendaires, bases) : sept filtres de joueur au lieu d'un par type d'objet.
  const SLOTS = [
    { id: 'weapon', re: /^(Sacrificial Blade|Cannon)$/, n: { en: 'Weapons', fr: 'Armes', ru: 'Оружие', zh: '武器' } },
    { id: 'helmet', re: /Helmet$/i, n: { en: 'Helmets', fr: 'Casques', ru: 'Шлемы', zh: '头盔' } },
    { id: 'chest', re: /Chest Armor$/i, n: { en: 'Chests', fr: 'Torses', ru: 'Нагрудники', zh: '胸甲' } },
    { id: 'gloves', re: /Gloves$/i, n: { en: 'Gloves', fr: 'Gants', ru: 'Перчатки', zh: '手套' } },
    { id: 'boots', re: /Boots$/i, n: { en: 'Boots', fr: 'Bottes', ru: 'Сапоги', zh: '鞋子' } },
    { id: 'shield', re: /Shield$/i, n: { en: 'Shields', fr: 'Boucliers', ru: 'Щиты', zh: '盾牌' } },
    { id: 'jewelry', re: /^(Belt|Necklace|Ring|Spirit Ring)$/i, n: { en: 'Jewelry', fr: 'Bijoux', ru: 'Украшения', zh: '饰品' } },
    { id: 'other', n: { en: 'Other', fr: 'Autres', ru: 'Прочее', zh: '其他' } },
  ];
  const SLOT_KINDS = ['legendary', 'item'];
  const slotOf = (facet) => (SLOTS.find((x) => x.re && x.re.test(String(facet || ''))) || (WEAPON.test(String(facet || '').replace(/ Handed/, '-Handed')) ? SLOTS[0] : SLOTS[7])).id;
  // Menu de /data : tout ce qu'on peut ouvrir, rangé comme un joueur le cherche.
  const NAV_T = {
    hero: { en: 'Heroes', fr: 'Héros', ru: 'Герои', zh: '英雄' },
    skill: { en: 'Skills', fr: 'Compétences', ru: 'Навыки', zh: '技能' },
    gear: { en: 'Gear', fr: 'Équipement', ru: 'Снаряжение', zh: '装备' },
    goods: { en: 'Items', fr: 'Objets', ru: 'Предметы', zh: '道具' },
    system: { en: 'Game systems', fr: 'Systèmes du jeu', ru: 'Системы игры', zh: '游戏系统' },
    all: { en: 'All skills', fr: 'Toutes les compétences', ru: 'Все навыки', zh: '全部技能' },
  };
  let NAVC = { key: null, by: new Map() };
  function nav(lang) {
    const C = catalog();
    const key = `${C.key}|${trMap().size}`;
    if (NAVC.key !== key) NAVC = { key, by: new Map() };
    if (NAVC.by.has(lang)) return NAVC.by.get(lang);
    const t = (k) => NAV_T[k][lang] || NAV_T[k].en;
    const count = (list, f) => { const m = new Map(); for (const c of list || []) { const k = f(c); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const kind = (id, label) => ({ kind: id, label: label || tx(id, lang), count: id === 'hero-trait' ? new Set(HEROES.map((h) => h.hero)).size : (C.cards[id] || []).length });
    const gc = count(C.cards.goods, (c) => goodsCatOf(c.facet));
    const goods = (id) => { const g = GOODS_CATS.find((x) => x.id === id); return { kind: 'goods', cat: id, label: (g.n[lang] || g.n.en).replace(/ ?[(（].*$/, ''), count: gc.get(id) || 0 }; };
    const sc = count(C.cards.skill, (c) => c.facet);
    const out = { lang, groups: [
      { id: 'hero', label: t('hero'), items: [kind('hero-trait'), kind('talent'), kind('pactspirit'), goods('prism'), goods('memory')] },
      { id: 'skill', label: t('skill'), items: [kind('skill', t('all')), ...SKILL_ORDER.filter((f) => sc.get(f)).map((f) => ({ kind: 'skill', type: f, label: tx(f, lang), count: sc.get(f) }))] },
      { id: 'gear', label: t('gear'), items: [kind('legendary'), kind('item'), kind('affix'), goods('graft')] },
      { id: 'goods', label: t('goods'), items: ['currency', 'craft', 'divinity', 'compass', 'destiny', 'season'].map(goods) },
      { id: 'system', label: t('system'), items: (C.cards.system || []).map((c) => ({ kind: 'system', id: c.id, label: nm(c.n, lang) })) },
    ].map((g) => ({ ...g, items: g.items.filter((x) => x.count !== 0) })) };
    NAVC.by.set(lang, out);
    return out;
  }
  // Une carte correspond à la recherche : la phrase entière, ou chaque mot (« hunting t1 » : nom + sous-titre).
  function matches(c, low) {
    if (c.low.includes(low)) return true;
    const words = low.split(/\s+/).filter(Boolean);
    return words.length > 1 && words.every((w) => c.low.includes(w));
  }
  function score(c, low) {
    if (!c.low.includes(low)) return 3;
    const all = NAME_LANGS.map((l) => String(nm(c.n, l) || '').toLowerCase());
    return all.includes(low) ? 0 : all.some((x) => x.startsWith(low)) ? 1 : 2;
  }

  // GET /api/data/v1/entities : les genres de fiches avec leur nombre.
  // Quelques vraies icônes du jeu par genre (vitrine de l'accueil /data) : des noms connus d'abord, puis les premières cartes.
  const SAMPLE_PREF = {
    skill: ['Chain Lightning', 'Frost Nova', 'Thunder Slash', 'Blade Ring', 'Fireball'],
    legendary: ['Hammer of Ash', 'Iron Nest', 'Phantom'],
    talent: [], item: [], pactspirit: [], affix: [], goods: ['Inverse Image Echo', 'Flame Elementium', 'Fallen Starlight'],
  };
  function sampleIcons(kind, C) {
    if (kind === 'hero-trait') return [...new Set(HEROES.map((h) => h.portrait).filter(Boolean))].filter((x, i) => i % 3 === 0).slice(0, 5).map((x) => String(x).replace('https://cdn.tlidb.com/', '/tlidb/'));
    const cards = (C.cards[kind] || []).filter((c) => iconFor(kind, c.n));
    const pref = SAMPLE_PREF[kind] || [];
    const picked = pref.map((n) => cards.find((c) => c.n.en === n)).filter(Boolean);
    const step = Math.max(1, Math.floor(cards.length / 9));
    for (let i = 0; picked.length < 5 && i < cards.length; i += step) if (!picked.includes(cards[i])) picked.push(cards[i]);
    return [...new Set(picked.map((c) => String(iconFor(kind, c.n)).replace('https://cdn.tlidb.com/', '/tlidb/').replace(/^https:\/\/tlicompanion\.com\//, '/')))].slice(0, 5);
  }
  function kinds(lang) {
    const C = catalog();
    return {
      lang,
      kinds: KINDS.filter((k) => (C.cards[k.id] || []).length).map((k) => ({ id: k.id, title: tx(k.id, lang), one: tx(k.id + 'One', lang), description: tx(k.id + 'Desc', lang), icon: k.icon,
        count: C.cards[k.id].length, ...(k.id === 'hero-trait' ? { shown: new Set(HEROES.map((h) => h.hero)).size } : {}), sample: sampleIcons(k.id, C), tables: k.tables, url: `/api/data/v1/entities/${k.id}` })),
    };
  }
  function needKind(kind) {
    if (!KIND[kind]) throw new HttpError(404, `unknown kind "${String(kind).slice(0, 30)}": one of ${KINDS.map((k) => k.id).join(', ')}`);
    return KIND[kind];
  }
  // Objets et monnaies (goods) : les types du jeu regroupés en catégories de joueur (/data?k=goods&cat=<id>, API &cat=).
  // Un type absent de la liste tombe dans « Saison et événements ». Le paramètre type= reste valable seul.
  const GOODS_CATS = [
    { id: 'currency', icon: '💰', sample: 'Flame Elementium', types: ['Fuel', 'Ember', 'Item', 'Inheritance Axis'],
      n: { en: 'Currencies & base materials', fr: 'Monnaies et matériaux de base', ru: 'Валюта и базовые материалы', zh: '货币与基础材料' } },
    { id: 'craft', icon: '⚒️', sample: 'Aemberon Core', types: ['Fossil', 'Imprint Material', 'Gear Imprint Material', 'Gear Blueprint', 'Corrosion Item', 'TOWER Token', /^Proof of Reaching Level/, /Tartarus Skill Tempering Material$/],
      n: { en: 'Craft, Corrosion & TOWER', fr: 'Craft, corrosion et TOWER', ru: 'Крафт, коррозия и TOWER', zh: '制作、腐化与 TOWER' } },
    { id: 'graft', icon: '🫀', sample: 'Organ: Aeterna Martyr', types: ['Core Organ', 'Special Organ - Pre-fix', 'Special Organ - Suffix', 'Normal Organ', 'Suture', 'Cutting Instrument', 'Vorax Amputated Limb', 'Aromatic Material'],
      n: { en: 'Graft (organs, sutures, instruments)', fr: 'Greffe (organes, sutures, instruments)', ru: 'Пересадка (органы, швы, инструменты)', zh: '移植（器官、缝合、器械）' } },
    { id: 'divinity', icon: '🗿', sample: "God of Machines' Divinity", types: ['Statue of The New God', 'Divinity Slate', 'Divinity Emblems', 'Divinity Stone', 'Divine Remnant', "Nether King's Divinity", 'Soul Nail'],
      n: { en: 'Divinity (slates, Nether King, remnants)', fr: 'Divinité (tablettes, Nether King, restes divins)', ru: 'Божественность (скрижали, Король Преисподней)', zh: '神格（石板、冥王、神之遗骸）' } },
    { id: 'destiny', icon: '🔮', sample: 'Dual Kismet: Banshee', types: ['Destiny'],
      n: { en: 'Destiny', fr: 'Destin', ru: 'Судьба', zh: '命运' } },
    { id: 'compass', icon: '🧭', sample: 'Aeterna Compass', types: ['Compass', 'Season Compass', 'Probe', 'Beacon', 'Netherrealm Item'],
      n: { en: 'Compasses, probes & beacons', fr: 'Boussoles, sondes et balises', ru: 'Компасы, зонды и маяки', zh: '罗盘、探针与信标' } },
    { id: 'memory', icon: '💠', sample: 'A Terrible Price', types: ['Fluorescent Memory', 'Hero Memories', 'Memory enhancement item', 'Memory Revival Material', 'Memory Revival Material - Lunar Phase'],
      n: { en: 'Memories & Memory Revival', fr: 'Mémoires et Memory Revival', ru: 'Воспоминания и их возрождение', zh: '记忆与记忆复苏' } },
    { id: 'prism', icon: '💎', sample: 'Ethereal Prism: Haze', types: ['Prism', 'Prism Level', 'Prism Gauge', 'Prism Repairer'],
      n: { en: 'Ethereal Prisms', fr: 'Prismes éthérés', ru: 'Эфирные призмы', zh: '虚灵棱镜' } },
    { id: 'season', icon: '🎪', sample: 'Edict: Doom', types: [],
      n: { en: 'Season & events', fr: 'Saison et événements', ru: 'Сезон и события', zh: '赛季与活动' } },
  ];
  // Affixes : catégories de joueur d'après les tables de tlidb où chaque affixe roule (Craft, Graft, Corrosion, Ethereal
  // Prism, Memory Revival, TOWER Sequence) : la source d'abord (greffe, prisme, mémoire, bougie / rituel / divinité,
  // TOWER, corrosion), puis pour le craft d'équipement l'emplacement (arme, armure, bijou) ; un type de la table Craft qui
  // n'est pas un genre d'affixe est un légendaire. Un affixe peut être dans plusieurs catégories (même texte sur une arme
  // et un casque). Sous-filtre (type=) : l'emplacement, ou le genre pour prismes et mémoires. pos= : préfixe, suffixe, base.
  const AFFIX_CATS = [
    { id: 'weapon', icon: '⚔️', sample: ['item', 'One-Handed Sword'], n: { en: 'Weapons', fr: 'Armes', ru: 'Оружие', zh: '武器' } },
    { id: 'armor', icon: '🛡️', sample: ['item', 'Str Helmet'], n: { en: 'Armor (helmet, chest, gloves, boots, shield)', fr: 'Armures (casque, torse, gants, bottes, bouclier)', ru: 'Броня (шлем, нагрудник, перчатки, сапоги, щит)', zh: '防具（头盔、胸甲、手套、鞋子、盾牌）' } },
    { id: 'jewelry', icon: '💍', sample: ['item', 'Ring'], n: { en: 'Jewelry (belt, necklace, rings)', fr: 'Bijoux (ceinture, collier, anneaux)', ru: 'Украшения (пояс, ожерелье, кольца)', zh: '饰品（腰带、项链、戒指）' } },
    { id: 'legendary', icon: '🌟', sample: ['legendary', 'Hammer of Ash'], n: { en: 'Legendary gear', fr: 'Équipement légendaire', ru: 'Легендарные предметы', zh: '传奇装备' } },
    { id: 'corrosion', icon: '🧪', sample: ['goods', 'TOWER Token - Corrosion'], n: { en: 'Corrosion', fr: 'Corrosion', ru: 'Коррозия', zh: '腐化' } },
    { id: 'tower', icon: '🗼', sample: ['goods', 'TOWER Token - Affix'], n: { en: 'TOWER Sequence', fr: 'Séquence TOWER', ru: 'Последовательность TOWER', zh: 'TOWER 序列' } },
    { id: 'graft', icon: '🫀', sample: ['goods', 'Organ: Aeterna Martyr'], n: { en: 'Graft (Vorax limbs)', fr: 'Greffe (membres Vorax)', ru: 'Пересадка (конечности Vorax)', zh: '移植（Vorax 肢体）' } },
    { id: 'prism', icon: '💎', sample: ['goods', 'Ethereal Prism: Haze'], n: { en: 'Ethereal Prisms', fr: 'Prismes éthérés', ru: 'Эфирные призмы', zh: '虚灵棱镜' } },
    { id: 'memory', icon: '💠', sample: ['goods', 'Memory of Origin'], n: { en: 'Memories & Memory Revival', fr: 'Mémoires et Memory Revival', ru: 'Воспоминания и их возрождение', zh: '记忆与记忆复苏' } },
    { id: 'special', icon: '🕯️', sample: ['goods', "God of Machines' Divinity"], n: { en: 'Soul Candle, Blending & Divinity', fr: 'Bougie d’âme, rituels de mélange et divinité', ru: 'Свеча души, смешение и божественность', zh: '灵魂蜡烛、融合仪式与神格' } },
    { id: 'other', icon: '📜', sample: null, n: { en: 'Other (in no crafting table)', fr: 'Autres (dans aucune table de craft)', ru: 'Прочие (нет в таблицах крафта)', zh: '其他（不在制作表中）' } },
  ];
  const AFFIX_POS = [
    { id: 'prefix', n: { en: 'Prefix', fr: 'Préfixe', ru: 'Префикс', zh: '前缀' } },
    { id: 'suffix', n: { en: 'Suffix', fr: 'Suffixe', ru: 'Суффикс', zh: '后缀' } },
    { id: 'base', n: { en: 'Base affix', fr: 'Affixe de base', ru: 'Базовый аффикс', zh: '基础词缀' } },
    { id: 'other', n: { en: 'Other', fr: 'Autre', ru: 'Другое', zh: '其他' } },
  ];
  const GEAR_TYPES = /^(Base Affix|Base Stats|(Basic|Advanced|Ultimate) (Pre-fix|Suffix))$/;
  const WEAPON = /^(Claw|Cane|Dagger|Pistol|Bow|Cudgel|Musket|Fire Cannon|Crossbow|Wand|Tin Staff|Scepter|Rod|(One|Two)-Handed (Hammer|Sword|Axe))$/;
  const ARMOR = /(Helmet|Chest Armor|Gloves|Boots|Shield)$/;
  const JEWEL = /^(Belt|Necklace|Ring|Spirit Ring)$/;
  const posOf = (type, sys) => (/Pre-fix/.test(type) ? 'prefix' : /Suffix/.test(type) ? 'suffix' : (/^(Base Affix|Base Stats|Corrosion Base)$/.test(type) || sys === 'Corrosion') ? 'base' : 'other');
  function affixEntries(list, byMod) {
    const out = new Map();
    const put = (cat, sub, pos) => out.set(`${cat}\u0000${sub || ''}\u0000${pos}`, { cat, sub: sub || null, pos });
    for (const c of list) for (const e of byMod.get(c.id) || []) {
      // Corrosion (onglet « Corrosion Base Affix ») : la 2e colonne est le texte, la 3e l'emplacement.
      if (e.sys === 'Corrosion') { put('corrosion', e.type, 'base'); continue; }
      const type = e.type.replace(/ Corroded$/, '');
      const pos = posOf(type, e.sys);
      for (const src of (e.src || '').split(',').map((x) => x.trim())) {
        if (/^Vorax/.test(src)) put('graft', src, pos);
        else if (src === 'Ethereal Prism') put('prism', type, pos);
        else if (/Memory/.test(src)) put('memory', src, pos);
        else if (src === 'Soul Candle' || /Divinity Slate/.test(src) || /^(Blending Rituals|Nether King|New God)$/.test(type)) put('special', src === 'Soul Candle' || /Divinity Slate/.test(src) ? src : type, pos);
        else if (e.sys === 'TOWER_Sequence') put('tower', src, 'other');
        else if (type === 'Corrosion Base') put('corrosion', src, 'base');
        else if (GEAR_TYPES.test(type)) put(WEAPON.test(src) ? 'weapon' : ARMOR.test(src) ? 'armor' : JEWEL.test(src) ? 'jewelry' : 'other', src, pos);
        else put('legendary', src, pos);
      }
    }
    if (!out.size) put('other', null, 'other');
    return [...out.values()];
  }
  const goodsCatOf = (facet) => (GOODS_CATS.find((g) => g.types.some((t) => (t instanceof RegExp ? t.test(String(facet)) : t === facet))) || GOODS_CATS[GOODS_CATS.length - 1]).id;
  // GET /api/data/v1/entities/<kind>?q=&cat=&type=&pos=&tag=&offset=&limit= (cat= : goods et affix ; pos= : affix) : cartes, filtres (type, tags) avec leur nombre.
  function list(kind, q, lang) {
    needKind(kind);
    const C = catalog();
    const all = C.cards[kind] || [];
    const s = String(q.get('q') || '').trim().slice(0, 80).toLowerCase();
    const type = kind === 'item' ? itemType(q.get('type')) : q.get('type');
    const tag = q.get('tag');
    const limit = Math.min(200, Math.max(1, +q.get('limit') || 48));
    const offset = Math.max(0, +q.get('offset') || 0);
    const withLines = q.get('lines') === '1';
    let hits = s ? all.filter((c) => matches(c, s) || (withLines && s.length >= 3 && effectText(kind, c).includes(s))) : all;
    // Catégories (goods) : leur nombre selon la recherche, puis le filtre ; les types listés sont ceux de la catégorie.
    let cats = null;
    let cat = kind === 'goods' ? String(q.get('cat') || '') : '';
    // Affixes : catégorie, sous-filtre (type=) et position (pos=) jugés ensemble sur chaque ligne d'où vient l'affixe.
    let pos = '';
    let positions = null;
    let affixTypes = null;
    if (kind === 'affix') {
      cat = String(q.get('cat') || '');
      if (!AFFIX_CATS.some((g) => g.id === cat)) cat = '';
      // type= seul (Claw, STR Helmet…) : la catégorie où cet emplacement a le plus d'affixes.
      if (!cat && type) {
        const n = new Map();
        for (const c of all) for (const g of new Set(c.ax.filter((e) => e.sub === type).map((e) => e.cat))) n.set(g, (n.get(g) || 0) + 1);
        cat = ([...n].sort((a, b) => b[1] - a[1])[0] || [''])[0];
      }
      pos = String(q.get('pos') || '');
      if (!AFFIX_POS.some((p) => p.id === pos)) pos = '';
      const ok = (c, f) => c.ax.some((e) => (!f.cat || e.cat === f.cat) && (!f.pos || e.pos === f.pos) && (!f.type || e.sub === f.type));
      const typ = cat ? type : '';
      const cc = new Map();
      for (const c of hits) for (const g of new Set(c.ax.filter((e) => (!pos || e.pos === pos)).map((e) => e.cat))) cc.set(g, (cc.get(g) || 0) + 1);
      cats = AFFIX_CATS.map((g) => {
        const pool = g.sample ? (C.cards[g.sample[0]] || []).filter((c) => iconFor(g.sample[0], c.n)) : [];
        const pic = pool.find((c) => c.n.en === g.sample[1] || c.facet === g.sample[1]) || pool[0];
        return { id: g.id, label: g.n[lang] || g.n.en, emoji: g.icon, icon: pic ? iconFor(g.sample[0], pic.n) : null, count: cc.get(g.id) || 0 };
      });
      const pc = new Map();
      for (const c of hits) for (const p of new Set(c.ax.filter((e) => (!cat || e.cat === cat) && (!typ || e.sub === typ)).map((e) => e.pos))) pc.set(p, (pc.get(p) || 0) + 1);
      positions = AFFIX_POS.map((p) => ({ id: p.id, label: p.n[lang] || p.n.en, count: pc.get(p.id) || 0 })).filter((p) => p.count || p.id === pos);
      if (cat) {
        const tc = new Map();
        for (const c of hits) for (const t of new Set(c.ax.filter((e) => e.cat === cat && (!pos || e.pos === pos) && e.sub).map((e) => e.sub))) tc.set(t, (tc.get(t) || 0) + 1);
        affixTypes = [...tc].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id, n]) => ({ id, label: id, count: n }));
      }
      hits = hits.filter((c) => ok(c, { cat, pos, type: typ }));
    }
    if (kind === 'goods') {
      if (!cat && type) cat = goodsCatOf(type);
      if (cat && !GOODS_CATS.some((g) => g.id === cat)) cat = '';
      const cc = new Map();
      for (const c of hits) { const g = goodsCatOf(c.facet); cc.set(g, (cc.get(g) || 0) + 1); }
      cats = GOODS_CATS.map((g) => {
        const pic = all.find((c) => c.n.en === g.sample && c.n.icon) || all.find((c) => goodsCatOf(c.facet) === g.id && c.n.icon);
        return { id: g.id, label: g.n[lang] || g.n.en, emoji: g.icon, icon: pic ? iconUrl(pic.n.icon) : null, count: cc.get(g.id) || 0 };
      });
      if (cat) hits = hits.filter((c) => goodsCatOf(c.facet) === cat);
    }
    // Légendaires et bases : l'emplacement d'abord (slot=), puis le type exact de cet emplacement.
    let slots = null;
    let slot = '';
    if (SLOT_KINDS.includes(kind)) {
      slot = String(q.get('slot') || '');
      if (!SLOTS.some((x) => x.id === slot)) slot = '';
      if (!slot && type) slot = slotOf(type);
      const n = new Map();
      for (const c of hits) { const x = slotOf(c.facet); n.set(x, (n.get(x) || 0) + 1); }
      slots = SLOTS.map((x) => ({ id: x.id, label: x.n[lang] || x.n.en, count: n.get(x.id) || 0 })).filter((x) => x.count || x.id === slot);
      if (slot) hits = hits.filter((c) => slotOf(c.facet) === slot);
    }
    const facetCount = new Map();
    for (const c of hits) if (c.facet != null) facetCount.set(c.facet, (facetCount.get(c.facet) || 0) + 1);
    if (type && kind !== 'affix') hits = hits.filter((c) => String(c.facet) === type);
    const tagCount = new Map();
    if (kind === 'skill') for (const c of hits) for (const t of c.tags) tagCount.set(t, (tagCount.get(t) || 0) + 1);
    if (tag && kind === 'skill') hits = hits.filter((c) => c.tags.includes(String(tag)));
    // Données manquantes : leur nombre par sorte, puis le filtre (missing=1 : toutes, missing=<sorte> : une seule).
    const gapCount = new Map();
    for (const c of hits) for (const g of gapsOf(kind, c)) gapCount.set(g, (gapCount.get(g) || 0) + 1);
    const missingAll = hits.filter((c) => gapsOf(kind, c).length).length;
    const missing = q.get('missing');
    if (missing) hits = hits.filter((c) => (missing === '1' ? gapsOf(kind, c).length : gapsOf(kind, c).includes(missing)));
    const canTr = lang !== 'en' && kind !== 'affix';
    const untr = canTr ? hits.filter((c) => untranslated(kind, c, lang)) : [];
    if (canTr && q.get('tr')) hits = untr;
    const rank = (c) => (kind === 'skill' ? (SKILL_ORDER.indexOf(c.facet) + 1 || 99) : slots && withLines && !s ? SLOTS.findIndex((x) => x.id === slotOf(c.facet)) : 0);
    const byFacet = (a, b) => (slots && withLines && !s ? String(a.facet || '').localeCompare(String(b.facet || '')) : 0);
    hits = [...hits].sort((a, b) => (s ? score(a, s) - score(b, s) : 0) || rank(a) - rank(b) || byFacet(a, b) || a.n.en.localeCompare(b.n.en));
    const facetLabel = (f) => (kind === 'skill' ? tx(f, lang) : String(f));
    return {
      kind, title: tx(kind, lang), one: tx(kind + 'One', lang), description: tx(kind + 'Desc', lang), lang, q: s, total: hits.length, offset, limit,
      types: affixTypes || [...facetCount].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id: String(id), label: facetLabel(id), count: n })),
      ...(cats ? { cats, cat: cat || null } : {}),
      ...(slots ? { slots, slot: slot || null } : {}),
      ...(positions ? { positions, pos: pos || null } : {}),
      ...(kind === 'skill' ? { tags: [...tagCount].map(([id, n]) => ({ id, name: tagName(id, lang), key: tagKey(tagName(id, 'en')), count: n })).filter((t) => t.name).sort((a, b) => b.count - a.count) } : {}),
      missing: { total: missingAll, kinds: [...gapCount].map(([id, n]) => ({ id, label: tx(GAP_KEY[id], lang), count: n })) },
      ...(canTr ? { untranslated: untr.length } : {}),
      items: hits.slice(offset, offset + limit).map((c) => ({ ...cardOut(kind, c, lang), ...(slots ? { slot: slotOf(c.facet) } : {}), ...(withLines ? cardLines(kind, c, lang) : {}), ...(kind === 'hero-trait' && q.get('tiers') === '1' ? traitLevels(c.id) : {}) })),
    };
  }
  // GET /api/data/v1/entities/search?q= : toutes les fiches, les plus proches d'abord (une seule par chose du jeu).
  // withEn (recherche du site, siteSearch.js) : ajoute le nom anglais de chaque carte, pour la relier à son prix.
  function search(q, lang, { withEn = false } = {}) {
    const s = String(q.get('q') || '').trim().slice(0, 80).toLowerCase();
    if (s.length < 2) throw new HttpError(400, 'q: at least 2 characters');
    const limit = Math.min(100, Math.max(1, +q.get('limit') || 30));
    const C = catalog();
    const hits = [];
    KINDS.forEach((k, ki) => { for (const c of C.cards[k.id] || []) if (matches(c, s)) hits.push({ k: k.id, ki, c, sc: score(c, s) }); });
    hits.sort((a, b) => a.sc - b.sc || a.ki - b.ki || a.c.n.en.length - b.c.n.en.length);
    return { q: s, lang, total: hits.length, results: hits.slice(0, limit).map((h) => (withEn ? { ...cardOut(h.k, h.c, lang), en: h.c.n.en } : cardOut(h.k, h.c, lang))) };
  }
  // Une ligne de table -> sa fiche (pour relier les anciennes adresses /data?t=&r= et la recherche par table).
  function entityOf(tbl, id) {
    const C = catalog();
    id = String(id);
    if (['skill-stones', 'supports'].includes(tbl)) { const r = C.dupTo[id] || id; return C.cards.skill.some((c) => c.id === r) ? { kind: 'skill', id: r } : null; }
    if (['attack-coefficients', 'direct-dot-curves'].includes(tbl)) return C.cards.skill.some((c) => c.id === id) ? { kind: 'skill', id } : null;
    if (tbl === 'skill-damage') { const n = nameOf(tbl, id); const c = n && C.cards.skill.find((x) => x.n.en === n.en && ['active', 'passive', 'triggered', 'activation', 'module'].includes(x.facet)) || (n && C.cards.skill.find((x) => x.n.en === n.en)); return c ? { kind: 'skill', id: c.id } : null; }
    // Sondes et compas : mêmes ids que l'objet (fiche goods).
    if (MAP_TABLES.includes(tbl)) return (C.cards.goods || []).some((c) => c.id === id) ? { kind: 'goods', id } : null;
    for (const k of KINDS) if (k.id !== 'skill' && k.tables.includes(tbl) && (C.cards[k.id] || []).some((c) => c.id === id)) return { kind: k.id, id };
    return null;
  }

  // ---------- Une fiche ----------
  const srcInfo = (lang) => (t) => { const tr = t.table ? tableRow(t.table) : null; return { ...t, kindLabel: kindLabel(tr ? tr.kind : t.kind, lang) }; };
  // Carte d'un lien ; une ligne qui n'a pas de carte à elle (version d'un même nom, palier d'un affixe) en a une faite
  // de son nom.
  const FACET_OF = { legendary: (n) => (n.sub || '').split(' · ')[1] || null, item: (n) => n.sub || null };
  const linkCard = (kind, id, lang) => {
    const C = catalog();
    let c = (C.cards[kind] || []).find((x) => x.id === String(id));
    if (!c && kind !== 'skill' && KIND[kind]) {
      const t = KIND[kind].tables.find((tb) => nameOf(tb, id));
      if (t) { const n = nameOf(t, id); c = { id: String(id), table: t, n, facet: FACET_OF[kind] ? FACET_OF[kind](n) : null }; }
    }
    return c ? cardOut(kind, c, lang) : null;
  };
  // Autres versions du même nom (bases, légendaires) : cartes avec ce qui les distingue en chiffre.
  const versionsOf = (kind, id, key) => ((catalog().sameName || {})[kind] || new Map()).get(key) || [];
  function rowsBlock(rows, lang) {
    // Lignes de tables d'où vient la fiche : id stable, version, genre, lien API, corrections acceptées / en attente.
    return rows.filter((r) => r && getRow.get(r.table, r.id)).map((r) => {
      const t = tableRow(r.table);
      const live = getRow.get(r.table, r.id);
      const h = rowHistory(r.table, r.id);
      return { table: r.table, row: r.id, version: live.version, kind: t.kind, kindLabel: kindLabel(t.kind, lang), corrected: !!live.meta, pending: h.pending, history: h.history,
        api: `/api/data/v1/tables/${r.table}/rows/${encodeURIComponent(r.id)}` };
    });
  }
  function base(kind, id, table, lang) {
    const n = nameOf(table, id);
    return { kind, kindTitle: tx(kind + 'One', lang), id: String(id), table, name: nm(n, lang) || `${tx(kind + 'One', lang)} ${id}`, ...(n ? { names: namesOut(n) } : {}), ...(iconFor(kind, n) ? { icon: iconFor(kind, n) } : {}), ...(n && n.sub ? { sub: n.sub } : {}) };
  }
  // Stats de base d'une compétence : champ « stats » de public/skillprog/<slug>.json (scripts/buildsdata.js --skill-stats),
  // au niveau de la carte du jeu (20 ; 5 pour les soutiens nobles / magnifiques ; aucun pour une carte à paliers sans
  // niveau, médium d'activation). Le TOB complète le multiplicateur de
  // coût et le mana scellé s'ils manquent. Chaque ligne : { key, label, value (texte), num (nombre ou null), unit }.
  const PROGSTATS = new Map();
  const BASE_STATS = [['manaCost', ''], ['castSpeed', ''], ['attackSpeed', ''], ['cooldown', 's'], ['duration', 's'], ['charges', ''],
    ['effectiveness', '%'], ['manaMultiplier', '%'], ['sealedMana', '%']];
  const tierOnly = (p, slug) => !!(p && p.tier) && !/_(Noble|Magnificent)$/.test(String(p.slug || slug || ''));
  function baseStatsOf(nameEn, tob, lang) {
    const k = String(nameEn || '').toLowerCase();
    if (!PROGSTATS.has(k)) {
      let st = null;
      const slug = gapSrc().prog[k];
      if (slug) {
        try {
          const p = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'skillprog', `${slug}.json`), 'utf8'));
          st = p.stats || null;
          // Carte à paliers (« tier ») sans niveau en jeu (médiums d'activation) : le niveau lu sur la carte (20) est celui
          // de la page, pas du jeu. Les soutiens nobles / magnifiques, à paliers eux aussi, gardent le niveau de leur carte.
          if (st && tierOnly(p, slug)) { st = { ...st }; delete st.level; }
        } catch { st = null; }
      }
      PROGSTATS.set(k, st);
    }
    const st = { ...(PROGSTATS.get(k) || {}) };
    if (st.manaMultiplier == null && tob && tob.manaCostMultiplierPct != null) st.manaMultiplier = tob.manaCostMultiplierPct;
    if (st.sealedMana == null && tob && tob.sealedManaPct != null) st.sealedMana = tob.sealedManaPct;
    const items = [];
    for (const [key, unit] of BASE_STATS) {
      const v = st[key];
      if (v == null || v === '') continue;
      const num = typeof v === 'number' ? v : null;
      items.push({ key, label: tx(key, lang), value: num == null ? String(v) : `${nf(num)}${unit === 's' ? ' s' : unit}`, num, unit: num == null ? null : unit || null });
    }
    if (!items.length) return null;
    return { level: st.level || null, items, mainStat: st.mainStat || null };
  }
  function skillEntity(id, lang) {
    const C = catalog();
    id = C.dupTo[id] || id;
    const card = C.cards.skill.find((c) => c.id === id);
    if (!card) return null;
    const sheet = skillSheet(tableRow(card.table), id, lang);
    if (!sheet) return null;
    const sk = (names().skills || {})[id];
    const dmgRows = damageRowsFor(id, card.n.en);
    const series = skillSeries(sk, id, card.n.en, lang, dmgRows);
    const tob = sheet.tob || {};
    const facts = [];
    const add = (key, value, extra) => { if (value != null && value !== '' && !(Array.isArray(value) && !value.length)) facts.push({ key, label: tx(key, lang), value, ...(extra || {}) }); };
    if (tob.mainStats) add('mainStat', tob.mainStats.map((x) => tx(x, lang)).join(', '));
    if (sheet.weapons) add('weapons', sheet.weapons.map((w) => w.name).filter(Boolean).join(', ') || null);
    // Stats de base (carte du jeu, public/skillprog) : un bloc à part ; le multiplicateur et le mana scellé du TOB n'y
    // sont repris que s'il manque.
    const bs = baseStatsOf(card.n.en, tob, lang);
    if (!bs && tob.manaCostMultiplierPct != null) add('mana', `${nf(tob.manaCostMultiplierPct)}%`);
    if (!(bs && bs.items.some((x) => x.key === 'sealedMana')) && tob.sealedManaPct != null) add('sealed', `${nf(tob.sealedManaPct)}%`);
    if (!tob.mainStats && bs && bs.mainStat) add('mainStat', bs.mainStat.map((x) => tx(({ Strength: 'str', Dexterity: 'dex', Intelligence: 'int' })[x] || x, lang)).join(', '));
    const groups = (gs) => (gs || []).map((g) => g.map((t) => t.name).filter(Boolean)).filter((g) => g.length);
    if (sheet.needs) { const g = groups(sheet.needs); if (g.length) add('supports', null, { chips: g.map((x) => x.join(' + ')) }); }
    if (sheet.excludes) { const g = groups(sheet.excludes); if (g.length) add('excludes', null, { chips: g.map((x) => x.join(' + ')) }); }
    if (tob.minionSkills) add('minions', tob.minionSkills.join(', '));
    const factsOut = facts.map((f) => (f.chips ? { ...f, value: f.chips.join(' · ') } : f));
    const named = (sheet.tags || []).filter((t) => t.name);
    const curve = (v) => (Array.isArray(v) ? (v.length && Array.isArray(v[0]) ? [v[0][1], v[v.length - 1][1]] : v) : [v, v]);
    const fixed = effectList([...(sk.lines || []), ...(sk.lines2 || [])].map(([st, v]) => ({ stat: st, range: v == null ? null : curve(v) })), lang);
    for (const f of tob.fixedAffixes || []) if (!fixed.items.some((x) => x.text === f)) fixed.items.push({ text: f });
    const sections = [];
    if (fixed.items.length) sections.push({ id: 'fixed', title: tx('fixed', lang), ...fixed });
    // Famille (« alts », dans les deux sens) : pour une compétence, ses soutiens magnifiques / nobles ; pour l'un
    // d'eux, la compétence qu'il soutient ; le reste de la famille en « Liées ».
    const SPECIAL = ['magnificent', 'noble'];
    const fam = [...new Set((sheet.alts || []).map((a) => C.dupTo[a.id] || a.id))].filter((x) => x !== id).map((x) => linkCard('skill', x, lang)).filter(Boolean);
    const links = [];
    const mine = SPECIAL.includes(sheet.kind);
    const specials = mine ? [] : fam.filter((c) => SPECIAL.includes(c.typeKey));
    const parents = fam.filter((c) => !SPECIAL.includes(c.typeKey) && mine);
    const others = fam.filter((c) => !specials.includes(c) && !parents.includes(c));
    if (parents.length) links.push({ id: 'parent', title: tx('parentSkill', lang), items: parents });
    if (specials.length) links.push({ id: 'specials', title: tx('specials', lang), items: specials });
    if (others.length) links.push({ id: 'family', title: tx('family', lang), items: others });
    // Valeurs par niveau qui ne sont pas nommées (TOB) : elles remplissent la description niveau par niveau.
    const fill = Object.fromEntries(Object.entries(tob.levelValues || {}).filter(([, a]) => Array.isArray(a) && a.every((x) => typeof x === 'number')).map(([k, a]) => [k, cap(a)]));
    const sourceRows = [{ table: card.table, id }, ...dmgRows.map((r) => ({ table: r.table, id: r.id }))];
    return {
      ...base('skill', id, card.table, lang), type: tx(sheet.kind, lang), typeKey: sheet.kind,
      tags: named.map((t) => ({ id: t.id, name: t.name, key: tagKey(tagName(t.id, 'en') || t.name) })), hiddenTags: (sheet.tags || []).filter((t) => !t.name).length + (sheet.ruleTags || []).length,
      hiddenTagIds: [...(sheet.tags || []).filter((t) => !t.name), ...(sheet.ruleTags || [])].map((t) => t.id),
      facts: factsOut,
      ...(bs ? { stats: { title: tx('baseStats', lang), level: bs.level, levelNote: bs.level ? tx('atLevel', lang, { n: bs.level }) : null, items: bs.items } } : {}),
      description: { blocks: (tob.description || []), source: sheet.descSource || null, editable: { row: `desc:${id}` } },
      levels: { max: Math.max(0, ...series.map((s) => s.values.length)), series: series.map((s) => ({ ...s, sources: s.sources.map(srcInfo(lang)) })), fill },
      sections, links,
      rows: rowsBlock(sourceRows.map((r) => ({ table: r.table, id: String(r.id) })), lang),
    };
  }
  function legendaryEntity(id, lang) {
    const d = rowData('legendaries', id);
    if (!d || !nameOf('legendaries', id)) return null;
    const o = base('legendary', id, 'legendaries', lang);
    const b = d.baseId != null ? linkCard('item', d.baseId, lang) : null;
    const facts = [];
    if (b) facts.push({ key: 'base', label: tx('base', lang), value: b.name, link: { kind: 'item', id: b.id } });
    const slot = (o.sub || '').split(' · ')[1];
    if (slot) facts.push({ key: 'slot', label: tx('slot', lang), value: slot });
    const lines = [];
    let hidden = 0;
    (d.lines || []).forEach((ln, i) => {
      for (const g of ln || []) {
        const texts = (g.tiers || []).map(textOf).filter(Boolean);
        if (!texts.length) { hidden++; continue; }
        lines.push({ text: texts[0], note: tx('lineN', lang, { n: i + 1 }), ...(texts.length > 1 ? { alt: texts.slice(1) } : {}) });
      }
    });
    const sections = [{ id: 'lines', title: tx('lines', lang), items: lines, ...(hidden ? { hidden, hiddenText: tx('hidden', lang, { n: hidden }) } : {}), altLabel: tx('rollsN', lang) }];
    // Version corrompue de ses lignes (table Craft de tlidb, type « <nom> Corroded ») : ce que donne la Corrosion.
    const en = (nameOf('legendaries', id) || {}).en;
    // Nos lignes ont souvent déjà la valeur corrompue (en premier, l'autre en « ou ») : seules les lignes absentes sont dites.
    const cor = (craftSrc().byLeg.get(`${en}\u0000${srcKey(slot)}`) || []).filter((e) => e.corroded);
    const known = new Set(lines.flatMap((l) => [l.text, ...(l.alt || [])]).map(normTxt));
    const extra = cor.filter((e) => !known.has(normTxt(lineText(e.text))));
    if (extra.length) sections.push({ id: 'corroded', title: tx('corroded', lang), items: extra.map((e) => ({ text: lineText(e.text), note: tx('corrodedNote', lang) })) });
    if (cor.length) {
      facts.push({ key: 'corrosion', label: tx('goodsSystem', lang), value: 'Corrosion', link: { kind: 'system', id: 'Corrosion' } });
    }
    // Son organe (Graft) : « Organ: <nom> ».
    const organ = en && (catalog().cards.goods || []).find((c) => c.n.en === `Organ: ${en}`);
    const links = organ ? [{ id: 'organ', title: tx('goodsOne', lang), items: [cardOut('goods', organ, lang)] }] : [];
    // Autres versions du même nom (« Voyager's Commemorative … » ×19) : ce que chacune a en propre (lignes absentes des autres).
    const vers = versionsOf('legendary', id, `${en}\u0000${slot || ''}`);
    if (vers.length > 1) {
      const firstTexts = (vid) => ((rowData('legendaries', vid) || {}).lines || []).flatMap((ln) => (ln || []).map((g) => (g.tiers || []).map(textOf).find(Boolean))).filter(Boolean);
      const per = new Map(vers.map((v) => [v, firstTexts(v)]));
      const common = [...per.values()].reduce((a, l) => a.filter((t) => l.includes(t)));
      const own = (v) => per.get(v).filter((t) => !common.includes(t));
      links.push({ id: 'versions', title: tx('versions', lang, { n: vers.length }), items: vers.map((v) => { const c = linkCard('legendary', v, lang); return c && { ...c, ...(own(v).length ? { stat: { label: v === String(id) ? '●' : '', value: own(v).join(' · ').slice(0, 120) } } : {}) }; }).filter(Boolean) });
    }
    return { ...o, type: slot || null, facts, sections, links, rows: rowsBlock([{ table: 'legendaries', id: String(id) }], lang) };
  }
  function itemEntity(id, lang) {
    const d = rowData('item-bases', id);
    if (!d || !nameOf('item-bases', id)) return null;
    const o = base('item', id, 'item-bases', lang);
    const facts = [];
    if (o.sub) facts.push({ key: 'slot', label: tx('slot', lang), value: o.sub });
    if (d.requiredLevel != null) facts.push({ key: 'reqLevel', label: tx('reqLevel', lang), value: String(d.requiredLevel) });
    if (d.weapon) {
      if (Array.isArray(d.weapon.physical) && d.weapon.physical.some(Boolean)) facts.push({ key: 'physDmg', label: tx('physDmg', lang), value: rangeText(d.weapon.physical) });
      if (d.weapon.critRating) facts.push({ key: 'crit', label: tx('crit', lang), value: nf(d.weapon.critRating) });
      if (d.weapon.attackSpeed) facts.push({ key: 'aspd', label: tx('aspd', lang), value: nf(d.weapon.attackSpeed) });
    }
    const sections = [];
    const bs = effectList((d.baseAttributes || []).map((x) => ({ text: textOf(x) })), lang);
    if (bs.items.length) sections.push({ id: 'base', title: tx('baseStats', lang), ...bs });
    const im = effectList((d.implicitRefs || []).map((x) => ({ text: textOf(typeof x === 'object' && x ? x.id : x) })), lang);
    if (im.items.length) sections.push({ id: 'implicit', title: tx('implicit', lang), ...im });
    // Affixes craftables sur ce type d'objet (table Craft de tlidb, colonne Source = « Claw », « STR Helmet »…), par genre.
    const rowsC = (craftSrc().bySrc.get(srcKey(o.sub)) || []);
    for (const ty of CRAFT_TYPES) {
      const its = rowsC.filter((e) => e.type === ty);
      if (its.length) sections.push({ id: `craft-${srcKey(ty).replace(/ /g, '-')}`, title: tx('craftOn', lang, { t: ty }), items: its.map((e) => ({ text: lineText(e.text), ...(tierNote(e) ? { note: tierNote(e) } : {}) })) });
    }
    const seq = rowsC.filter((e) => /Sequence/.test(e.type));
    if (seq.length) sections.push({ id: 'craft-seq', title: tx('craftSeq', lang), items: seq.map((e) => ({ text: lineText(e.text), note: e.type.replace(/ Sequence/, '') })) });
    const seenL = new Set();
    const used = (catalog().byBase[String(id)] || []).map((x) => linkCard('legendary', x, lang)).filter((c) => c && !seenL.has(c.name) && seenL.add(c.name));
    const links = used.length ? [{ id: 'usedBy', title: tx('usedBy', lang), items: used }] : [];
    // Autres versions du même nom (niveau requis, dégâts, stats différents) : cartes avec leur niveau requis.
    const vers = versionsOf('item', id, (nameOf('item-bases', id) || {}).en);
    if (vers.length > 1) links.push({ id: 'versions', title: tx('versions', lang, { n: vers.length }), items: vers.map((v) => {
      const c = linkCard('item', v, lang);
      const dv = rowData('item-bases', v) || {};
      const bits = [dv.requiredLevel != null ? `${tx('reqLevel', lang)} ${dv.requiredLevel}` : null, dv.weapon && Array.isArray(dv.weapon.physical) && dv.weapon.physical.some(Boolean) ? rangeText(dv.weapon.physical) : null].filter(Boolean);
      return c && { ...c, ...(bits.length ? { stat: { label: v === String(id) ? '●' : '', value: bits.join(' · ') } } : {}) };
    }).filter(Boolean) });
    return { ...o, type: o.sub || null, facts, sections, links, rows: rowsBlock([{ table: 'item-bases', id: String(id) }], lang) };
  }
  const GENERIC_TALENT = /^(Micro|Medium|Legendary Medium) Talent$/;
  // Arbre de talents d'un dieu ou d'une classe (public/builddata.json, copie tlidb : les pages /data?k=talent&tree=).
  let TT = null;
  function talentTreeOf(facet) {
    if (!facet) return null;
    if (!TT) {
      let bd = null;
      try { bd = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'builddata.json'), 'utf8')); } catch { bd = null; }
      TT = new Map(((bd && bd.trees) || []).map((t) => [t.name, { name: t.name, href: `/data?k=talent&tree=${encodeURIComponent(t.slug)}` }]));
    }
    if (TT.has(facet)) return TT.get(facet);
    if (facet === 'Nether King') return { name: 'Nether Kings Divinity', system: 'Nether_Kings_Divinity' };
    return null;
  }
  function talentEntity(id, lang) {
    const d = rowData('talents', id);
    if (!d || !nameOf('talents', id)) return null;
    const o = base('talent', id, 'talents', lang);
    const C = catalog();
    const card = C.cards.talent.find((c) => c.id === String(id)) || (C.talentFacet.has(String(id)) ? { id: String(id), facet: C.talentFacet.get(String(id)) } : null);
    const facts = [];
    if (card && card.facet) facts.push({ key: 'god', label: tx('god', lang), value: card.facet });
    if (d.maxPoints) facts.push({ key: 'maxPoints', label: tx('maxPoints', lang), value: String(d.maxPoints) });
    if (d.gate) facts.push({ key: 'gate', label: tx('gate', lang), value: String(d.gate) });
    const req = (d.requires || []).map((x) => linkCard('talent', x, lang)).filter(Boolean);
    const fx = effectList((d.affixes || []).map((a) => ({ stat: a.statId, range: paramRange(a.parameters) })), lang);
    // Son arbre (page /data?k=talent&tree=<slug>, grille complète avec les effets) ; Nether King : la page du système.
    const tree = card && talentTreeOf(card.facet);
    if (tree) facts.unshift({ key: 'tree', label: tx('talentTree', lang), value: tree.name, link: tree.href ? { href: tree.href } : { kind: 'system', id: tree.system } });
    // « Micro / Medium / Legendary Medium Talent » : un nœud sans nom à lui, qui n'a de sens que dans son arbre. La page
    // l'y renvoie (l'API garde la fiche).
    // Nœud inactif (colonnes 8-9, drapeau de scripts/datahub-talents.js) : absent de l'arbre affiché, donc pas de renvoi.
    const inactive = d.inactive ? { label: tx('inactive', lang), reason: tx('inactiveWhy', lang) } : null;
    if (inactive) facts.push({ key: 'inactive', label: inactive.label, value: inactive.reason });
    const generic = !inactive && GENERIC_TALENT.test(o.name || '') && tree ? (tree.href || `/data?k=system&id=${encodeURIComponent(tree.system)}`) : null;
    return { ...o, type: card ? card.facet : null, ...(inactive ? { inactive } : {}), facts, sections: fx.items.length ? [{ id: 'effects', title: tx('effects', lang), ...fx }] : [], links: req.length ? [{ id: 'requires', title: tx('requires', lang), items: req }] : [],
      ...(generic ? { pageRedirect: generic } : {}), rows: rowsBlock([{ table: 'talents', id: String(id) }], lang) };
  }
  function heroTraitEntity(id, lang) {
    const d = rowData('hero-traits', id);
    if (!d || !nameOf('hero-traits', id)) return null;
    const o = base('hero-trait', id, 'hero-traits', lang);
    const facts = [];
    const trait = (o.sub || '').split(' · ')[0];
    if (trait) facts.push({ key: 'trait', label: tx('trait', lang), value: trait });
    if (d.unlockLevel != null) facts.push({ key: 'unlock', label: tx('unlock', lang), value: String(d.unlockLevel) });
    const lvl = traitLevels(id);
    if (lvl.maxLevel) facts.push({ key: 'maxLevel', label: tx('traitMax', lang), value: String(lvl.maxLevel) });
    const sections = [];
    const fx = effectList((d.base || []).map((a) => ({ stat: a.statId, range: paramRange(a.parameters) })), lang);
    if (fx.items.length) sections.push({ id: 'effects', title: tx('effects', lang), ...fx });
    // Par niveau : seulement les niveaux dont les effets changent.
    let prev = null;
    const lv = [];
    for (const l of d.levels || []) {
      const e = effectList((l.affixes || []).map((a) => ({ stat: a.statId, range: paramRange(a.parameters) })), lang);
      const k = JSON.stringify(e.items);
      if (e.items.length && k !== prev && k !== JSON.stringify(fx.items)) lv.push(...e.items.map((x) => ({ ...x, note: tx('levelN', lang, { n: l.level }) })));
      prev = k;
    }
    if (lv.length) sections.push({ id: 'levels', title: tx('byLevel', lang), items: lv });
    const req = (d.requires || []).map((x) => linkCard('hero-trait', x, lang)).filter(Boolean);
    // tiers : le texte lisible, à côté des sections tirées des statId (valeurs pas toujours connues, « # »).
    return { ...o, type: trait || null, facts, sections, ...lvl, links: req.length ? [{ id: 'requires', title: tx('requires', lang), items: req }] : [], rows: rowsBlock([{ table: 'hero-traits', id: String(id) }], lang) };
  }
  function pactEntity(id, lang) {
    const d = rowData('pactspirits', id);
    if (!d || !nameOf('pactspirits', id)) return null;
    const o = base('pactspirit', id, 'pactspirits', lang);
    const sections = (d.tiers || []).map((t) => {
      const fx = effectList((t.points || []).flatMap((p) => (p.affixes || []).map((a) => ({ stat: a.statId, range: paramRange(a.parameters), note: tx('pointN', lang, { n: p.point }) }))), lang);
      return { id: `tier${t.tier}`, title: (d.tiers || []).length > 1 ? tx('tierN', lang, { n: t.tier + 1 }) : tx('effects', lang), ...fx };
    }).filter((s) => s.items.length);
    return { ...o, type: null, facts: [], sections, links: [], rows: rowsBlock([{ table: 'pactspirits', id: String(id) }], lang) };
  }
  function affixEntity(id, lang) {
    const tables = ['affixes', 'affixes-2'].filter((t) => rowData(t, id) && nameOf(t, id));
    if (!tables.length) return null;
    const o = base('affix', id, tables[0], lang);
    const d = rowData(tables[0], id);
    const fx = effectList((d.effects || []).map((e, i) => ({ stat: Array.isArray(e) ? e[0] : e && (e.statId ?? e.stat), range: (d.ranges || [])[i] })), lang);
    const facts = d.source ? [{ key: 'source', label: tx('source', lang), value: String(d.source) }] : [];
    const sections = fx.items.length > 1 ? [{ id: 'effects', title: tx('effects', lang), ...fx }] : [];
    // Où il roule (tables Craft / Graft / Corrosion / prismes… de tlidb, par id) : système, objet, genre, palier.
    const where = craftSrc().byMod.get(String(id)) || [];
    if (where.length) {
      sections.unshift({ id: 'where', title: tx('rollsWhere', lang), items: where.map((e) => ({ note: [e.type, tierNote(e)].filter(Boolean).join(' · '), text: `${e.sysTitle} · ${e.src || '—'}` })) });
      for (const sy of [...new Set(where.map((e) => e.sys))]) facts.push({ key: `system-${sy}`, label: tx('goodsSystem', lang), value: where.find((e) => e.sys === sy).sysTitle, link: { kind: 'system', id: sy } });
    }
    // Poids de forge Basic sur chaque type d'objet (forge-weights) : nom du genre (item-kinds), chemin, palier, côté.
    const forge = forgeIndex().get(String(id)) || [];
    if (forge.length) {
      const pathCmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
      sections.push({ id: 'forge', title: tx('forgeBasic', lang), hiddenText: tx('forgeNote', lang),
        items: [...forge].sort((a, b) => pathCmp(a.path, b.path)).map((e) => {
          const kn = nm(nameOf('item-kinds', e.kind), lang);
          return { note: [`T${e.tier}`, e.side ? tx(e.side, lang) : null].filter(Boolean).join(' · '), text: `${kn ? `${kn} (${e.path})` : e.path} · ${tx('forgeLine', lang, { w: e.weight, t: e.tierTotal, l: e.forgeLevel })}` };
        }) });
    }
    // Les autres paliers / valeurs du même affixe (même texte, valeurs à part) : une page les relie toutes.
    const seenV = new Set([o.name]);
    const fam = (catalog().affixFam.get(affixTpl(o.name)) || []).filter((x) => {
      const v = (nameOf('affixes', x) || nameOf('affixes-2', x) || {}).en;
      if (x === String(id) || !v || seenV.has(v)) return false;
      seenV.add(v);
      return true;
    });
    const links = fam.length ? [{ id: 'family', title: `${tx('affixFamily', lang)} (${fam.length})`, items: fam.slice(0, 60).map((x) => linkCard('affix', x, lang) || cardOut('affix', { id: x, table: null, n: nameOf('affixes', x) || nameOf('affixes-2', x) || { en: x }, facet: null }, lang)) }] : [];
    return { ...o, type: null, facts, sections, links, rows: rowsBlock(tables.map((t) => ({ table: t, id: String(id) })), lang) };
  }
  // GET /api/data/v1/hero-trees : les héros, chacun avec ses arbres de traits (un par trait de base), nœuds par niveau.
  const HEROES = (() => {
    try { return JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'public', 'heroes.json'), 'utf8')).heroes || []; } catch { return []; }
  })();
  function heroTrees(lang) {
    const byTree = new Map();
    for (const r of db.prepare("SELECT id, data FROM hub_rows WHERE tbl = 'hero-traits'").all()) {
      const d = JSON.parse(r.data);
      const n = nameOf('hero-traits', r.id);
      if (!n || d.tree == null) continue;
      // Trait orphelin (niveau > 1 sans prérequis, ex. « Amazing Friends ») : absent de l'arbre en jeu, on ne le place pas.
      if ((d.unlockLevel ?? 1) > 1 && !(d.requires || []).length) continue;
      if (!byTree.has(d.tree)) byTree.set(d.tree, []);
      byTree.get(d.tree).push({ id: String(r.id), name: nm(n, lang), icon: (n.icon || '').replace('https://cdn.tlidb.com/', '/tlidb/').replace(/^https:\/\/tlicompanion\.com\//, '/') || null,
        level: d.unlockLevel ?? null, requires: (d.requires || []).map(String) });
    }
    const heroes = [];
    const seen = new Set();
    for (const h of HEROES) {
      const nodes = byTree.get(h.gameId);
      if (!nodes) continue;
      seen.add(h.gameId);
      nodes.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || +a.id - +b.id);
      const root = nodes.find((x) => x.level === 1) || nodes[0];
      let hero = heroes.find((x) => x.name === h.hero);
      if (!hero) { hero = { name: h.hero, key: String(h.hero).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), portrait: null, trees: [] }; heroes.push(hero); }
      const portrait = h.portrait ? String(h.portrait).replace('https://cdn.tlidb.com/', '/tlidb/') : null;
      if (!hero.portrait) hero.portrait = portrait;
      hero.trees.push({ id: h.gameId, trait: (root && root.name) || h.trait, portrait, nodes });
    }
    // Arbres sans héros connu (nouveau héros) : un héros chacun, au nom de son trait.
    for (const [tree, nodes] of byTree) {
      if (seen.has(tree)) continue;
      nodes.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || +a.id - +b.id);
      const root = nodes.find((x) => x.level === 1) || nodes[0];
      heroes.push({ name: root.name, key: `tree-${tree}`, portrait: root.icon, trees: [{ id: tree, trait: root.name, portrait: root.icon, nodes }] });
    }
    return { lang, heroes };
  }
  const BUILD = { skill: skillEntity, legendary: legendaryEntity, item: itemEntity, talent: talentEntity, 'hero-trait': heroTraitEntity, pactspirit: pactEntity, affix: affixEntity, goods: goodsEntity, system: systemEntity };
  // ---------- Traductions des joueurs (table translations de datahub.js) ----------
  const TEXT_KINDS = ['skill', 'goods', 'system'];
  const blocksText = (e) => ((e && e.description && e.description.blocks) || []).join('\n\n');
  // Description traduite d'une fiche, seulement si l'anglais traduit est encore celui d'aujourd'hui.
  function trText(kind, id, lang) {
    const x = lang !== 'en' && TEXT_KINDS.includes(kind) ? trMap().get(`${lang}:${kind}:${id}`) : null;
    return x && x.en === blocksText(BUILD[kind](id, 'en')) ? x.text : null;
  }
  // Ce qui se traduit sur une fiche : son nom et ses tags (sauf s'ils ont un nom officiel dans cette langue), sa description.
  function transItems(kind, id, lang) {
    needKind(kind);
    if (kind === 'affix') return [];
    const en = BUILD[kind](id, 'en');
    if (!en) throw new HttpError(404, `unknown ${kind} "${String(id).slice(0, 40)}"`);
    const out = [];
    const name = (field, n) => { if (n && n.en && !n[lang] && n.en.length <= 100 && !out.some((x) => x.key === `${lang}:name:${n.en}`)) out.push({ key: `${lang}:name:${n.en}`, field, en: n.en, text: nm(n, lang) === n.en ? '' : nm(n, lang) }); };
    name('name', kind === 'goods' ? ((catalog().cards.goods || []).find((c) => c.id === en.id) || {}).n : en.table ? nameOf(en.table, en.id) : { en: en.names.en });
    const src = TEXT_KINDS.includes(kind) ? blocksText(en) : '';
    if (src) { const cur = trText(kind, en.id, lang) || blocksText(BUILD[kind](en.id, lang)); const old = trMap().get(`${lang}:${kind}:${en.id}`); out.push({ key: `${lang}:${kind}:${en.id}`, field: 'text', en: src, text: cur !== src ? cur : (old && old.text) || '', ...(old && cur === src ? { outdated: true } : {}) }); }
    for (const t of en.tags || []) name('tag', idName('tag', t.id));
    return out;
  }
  // Carte pas encore traduite : le nom, ou la description quand il y en a une.
  function untranslated(kind, c, lang) {
    if (nm(c.n, lang) === c.n.en && !c.n[lang] && !trMap().has(`${lang}:name:${c.n.en}`)) return true;
    if (!TEXT_KINDS.includes(kind)) return false;
    if (trMap().has(`${lang}:${kind}:${c.id}`)) return !trText(kind, c.id, lang);
    // Compétence : sans bâtir la fiche entière (900 cartes à compter).
    if (kind === 'skill') { const cd = communityOf(`desc:${c.id}`); return cd ? !cd[lang] : !!((c.sk && c.sk.tob && c.sk.tob.description) || []).length; }
    if (!c.hasText) c.hasText = new Map();
    if (!c.hasText.has(lang)) { const en = blocksText(BUILD[kind](c.id, 'en')); c.hasText.set(lang, !!en && blocksText(BUILD[kind](c.id, lang)) === en); }
    return c.hasText.get(lang);
  }
  const titleOf = (kind, id) => { const c = (catalog().cards[kind] || []).find((x) => x.id === String(id)); return c ? c.n.en : null; };
  // GET /api/data/v1/entities/<kind>/<id> : la fiche complète.
  function entity(kind, id, lang) {
    needKind(kind);
    const e = BUILD[kind](String(id), lang);
    if (!e) throw new HttpError(404, `unknown ${kind} "${String(id).slice(0, 40)}"`);
    const tt = trText(kind, e.id, lang);
    if (tt) e.description = { ...e.description, blocks: tt.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), translated: true };
    const pending = e.rows.reduce((a, r) => a + r.pending, 0);
    const c = (catalog().cards[kind] || []).find((x) => x.id === String(e.id));
    const gaps = c ? gapOut(gapsOf(kind, c), lang) : [];
    return { ...e, lang, ...(gaps.length ? { gaps } : {}), pendingChanges: pending, api: { self: `/api/data/v1/entities/${kind}/${encodeURIComponent(e.id)}`, rows: e.rows.map((r) => r.api) },
      namesNotice: (names().notice) || null };
  }
  // POST /api/data/v1/resolve : beaucoup de noms et de lignes d'affixe -> leur fiche, en une fois (liens de /b, /v).
  // Nom : égal au nom anglais de la fiche (casse, espaces et apostrophes ignorés), genres préférés d'abord ; sans la
  // précision finale entre parenthèses s'il le faut (« Fallen Starlight (Lv86) ») ; une pièce Vorax renvoie à la page
  // système de la greffe. Ligne d'affixe : voir resolveAffix. Index refaits avec le catalogue.
  const RES_MAX = 400;
  const rNorm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  // Un nombre ou une fourchette « +(15–20) », « (-20–-10) » ; le modèle d'une ligne les remplace par #.
  const R_NUM = /([+-]?)\(\s*([+-]?\d+(?:\.\d+)?)\s*[–—-]\s*([+-]?\d+(?:\.\d+)?)\s*\)|[+-]?\d+(?:\.\d+)?/g;
  const rTpl = (s) => rNorm(s).replace(R_NUM, '#');
  // Valeurs d'une ligne : [min, max] par nombre (un nombre seul : [n, n]), signe compris.
  const rVals = (s) => [...rNorm(s).matchAll(R_NUM)].map((m) => {
    if (m[2] == null) return [+m[0], +m[0]];
    const k = m[1] === '-' ? -1 : 1;
    const a = k * +m[2], b = k * +m[3];
    return [Math.min(a, b), Math.max(a, b)];
  });
  // Lignes « où il apparaît » (tables Craft, Graft, Corrosion, prismes, Memory Revival, TOWER) qui ont une fiche
  // d'affixe : une entrée par ligne de texte (un affixe de deux lignes en donne deux), avec ses fourchettes.
  let RES_ROWS = null;
  function resolveRows() {
    if (RES_ROWS) return RES_ROWS;
    const byTpl = new Map();
    for (const [mod, list] of craftSrc().byMod) {
      if (!['affixes', 'affixes-2'].some((t) => nameOf(t, mod))) continue;
      for (const e of list) {
        // Corrosion : 1re colonne vide, le texte en 2e, l'emplacement en 3e.
        const text = e.sys === 'Corrosion' ? e.src : e.text;
        const src = e.sys === 'Corrosion' ? e.type : e.src;
        const type0 = e.sys === 'Corrosion' ? 'Corrosion Base' : e.type;
        const corr = / Corroded$/.test(type0);
        const row = { id: mod, fam: Math.floor(+mod / 100), sys: e.sys, type: type0.replace(/ Corroded$/, ''), corr, srcs: new Set(String(src).split(',').map(srcKey).filter(Boolean)) };
        const parts = new Set();
        for (const l of String(text).split('\n').map((x) => x.trim()).filter(Boolean)) {
          // « [Artificial Moon: Discipline] Base Traits… », « [Ultimate Nether King Talent Node] Immune… » : le build montre
          // la ligne sans le nom entre crochets (gardé aussi : « [Gale] 60%… » le montre).
          for (const v of new Set([l, l.replace(/^\[[^\]]+\]\s*/, '')])) {
            parts.add(v);
            for (const p of v.split(/\.\s+(?=[+\-(\d])/)) if (p.trim()) parts.add(p.trim().replace(/\.$/, ''));
          }
        }
        for (const p of parts) {
          const t = rTpl(p);
          if (!byTpl.has(t)) byTpl.set(t, []);
          byTpl.get(t).push({ ...row, vals: rVals(p) });
        }
      }
    }
    RES_ROWS = { byTpl };
    return RES_ROWS;
  }
  // Ligne d'affixe -> le palier qui roule vraiment à cet endroit. Contexte (ctx, facultatif mais conseillé) :
  //   src  objet où est la ligne : type de base (« INT Gloves », « One-Handed Sword », « Vorax Limb: Chest »), nom de
  //        mémoire (« Memory of Progress »), « Memory Revival », « Ethereal Prism », « slate » (tablettes de divinité) ;
  //   sec  section : base, prefix, suffix, legendary, corroded, tower, blend, mutation, organ, fixed, random, revival ;
  //   leg  nom du légendaire (lignes d'un objet légendaire) ; corr : ligne corrompue ; fam : famille du mod (code TOB) ;
  //   slot emplacement quand le type de base manque (« Gloves », « Amulet ») : base d'un légendaire.
  // Les lignes « où il apparaît » qui ne vont pas avec le contexte sont écartées ; parmi les autres, le palier dont les
  // fourchettes contiennent les valeurs, sinon le plus proche de même signe (valeurs d'une mémoire selon son niveau) ;
  // jamais un signe contraire. Rien qui aille : pas de fiche (ni de lien). Sans contexte : toutes les lignes, puis le
  // modèle de la carte d'affixe, de même signe.
  const SEC_TYPES = {
    base: (r) => /^(Base Affix|Base Stats|Corrosion Base)$/.test(r.type), prefix: (r) => /Pre-fix$/.test(r.type), suffix: (r) => /Suffix$/.test(r.type),
    fixed: (r) => r.type === 'Fixed Affix', random: (r) => /Random Affix$/.test(r.type), tower: (r) => r.sys === 'TOWER_Sequence',
    blend: (r) => r.type === 'Blending Rituals', corroded: (r) => r.type === 'Corrosion Base', mutation: (r) => /Mutat/.test(r.type),
    organ: (r) => r.sys === 'Graft', revival: (r) => r.sys === 'Memory_Revival' || r.srcs.has('memory revival'),
  };
  function valScore(vals, want) {
    if (vals.length !== want.length) return null;
    let d = 0;
    for (let i = 0; i < vals.length; i++) {
      const [a, b] = vals[i], v = want[i];
      if (v >= a - 1e-9 && v <= b + 1e-9) continue;
      if ((v > 0 && b < 0) || (v < 0 && a > 0) || (v === 0 && (a > 0 || b < 0))) return null; // signe contraire
      d += Math.min(Math.abs(v - a), Math.abs(v - b)) / Math.max(1, Math.abs(v));
    }
    return d;
  }
  function resolveAffix(text, ctx, R) {
    const tpl = rTpl(text);
    if (!tpl.replace(/[#\s]/g, '')) return null;
    const want = rVals(text).map((x) => x[0]);
    const has = ctx && Object.keys(ctx).length;
    let rows = resolveRows().byTpl.get(tpl) || [];
    if (has) {
      const src = ctx.src ? srcKey(ctx.src) : '';
      const leg = ctx.leg ? rNorm(ctx.leg) : '';
      // Emplacement seul (base d'un légendaire) : « Gloves » va avec STR / DEX / INT Gloves ; Amulet = Necklace.
      const slot = ({ amulet: 'necklace', 'ring 1': 'ring', 'ring 2': 'ring', 'main hand': '', 'off hand': '' })[srcKey(ctx.slot)] ?? srcKey(ctx.slot);
      rows = rows.filter((r) => {
        // Légendaire : ses propres lignes (version corrompue pour une ligne corrompue), ou une corrosion de base.
        const inSlot = () => (src ? r.srcs.has(src) : !!slot && [...r.srcs].some((x) => x.split(' ').includes(slot)));
        if (leg) return (rNorm(r.type) === leg && !!r.corr === !!ctx.corr) || (!!ctx.corr && r.type === 'Corrosion Base' && inSlot());
        if (src === 'slate') { if (![...r.srcs].some((s) => /divinity slate/.test(s)) && !/^(Nether King|New God)$/.test(r.type)) return false; }
        else if (src && !r.srcs.has(src)) return false;
        else if (!src && slot && !inSlot()) return false;
        const sec = SEC_TYPES[ctx.sec];
        if (sec && !leg && !(sec(r) || (ctx.corr && SEC_TYPES.corroded(r)))) return false;
        return true;
      });
      const fam = ctx.fam != null && ctx.fam !== '' ? +ctx.fam : null;
      if (fam != null && rows.some((r) => r.fam === fam)) rows = rows.filter((r) => r.fam === fam);
    }
    let best = null, bestD = Infinity;
    for (const r of rows) { const d = valScore(r.vals, want); if (d != null && d < bestD) { best = r; bestD = d; } }
    if (best) return { kind: 'affix', id: best.id };
    if (has) return null;
    const c = R.byTpl.get(tpl);
    return c && valScore(c.vals, want) != null ? { kind: 'affix', id: c.id } : null;
  }
  function resolveIndex() {
    const C = catalog();
    if (C.res && C.res.key === C.key) return C.res; // CAT est recopié à chaque nouvelle version : clé à vérifier
    const byName = new Map();
    KINDS.forEach((k, ki) => {
      for (const c of C.cards[k.id] || []) {
        if (k.id === 'affix') continue;
        const key = rNorm(nm(c.n, 'en'));
        if (!key) continue;
        if (!byName.has(key)) byName.set(key, []);
        byName.get(key).push({ kind: k.id, id: c.id, ki, len: String(c.n.en || '').length });
      }
    });
    for (const l of byName.values()) l.sort((a, b) => a.ki - b.ki || a.len - b.len);
    const byTpl = new Map();
    for (const c of [...(C.cards.affix || [])].sort((a, b) => String(a.n.en || '').localeCompare(String(b.n.en || '')))) {
      const t = rTpl(nm(c.n, 'en'));
      if (t && !byTpl.has(t)) byTpl.set(t, { kind: 'affix', id: c.id, vals: rVals(nm(c.n, 'en')) });
    }
    const sys = (C.cards.system || []).filter((c) => c.low.includes('graft'));
    const g = sys.find((c) => rNorm(c.n.en) === 'graft') || sys[0];
    C.res = { key: C.key, byName, byTpl, graft: g ? { kind: 'system', id: g.id } : null };
    return C.res;
  }
  function resolve(body) {
    const items = Array.isArray(body) ? body : body && Array.isArray(body.items) ? body.items : null;
    if (!items) throw new HttpError(400, 'items: an array of { text, type, kinds }');
    if (items.length > RES_MAX) throw new HttpError(413, `at most ${RES_MAX} items per request`);
    const R = resolveIndex();
    const named = (text, ks) => {
      const l = R.byName.get(rNorm(text));
      if (!l) return null;
      const hit = ks.length ? l.filter((x) => ks.includes(x.kind)).sort((a, b) => ks.indexOf(a.kind) - ks.indexOf(b.kind))[0] : l[0];
      return hit ? { kind: hit.kind, id: hit.id } : null;
    };
    const results = items.map((it) => {
      const o = typeof it === 'string' ? { text: it } : it || {};
      const text = String(o.text == null ? '' : o.text).slice(0, 300);
      if (!text.trim()) return null;
      if (o.type === 'affix') return resolveAffix(text, o.ctx && typeof o.ctx === 'object' ? o.ctx : null, R);
      const ks = (Array.isArray(o.kinds) ? o.kinds : String(o.kinds || '').split(',')).map((k) => String(k).trim()).filter((k) => KIND[k]);
      let hit = named(text, ks);
      const bare = text.replace(/\s*\([^)]*\)\s*$/, '');
      if (!hit && bare !== text) hit = named(bare, ks);
      if (!hit && /^\s*vorax /i.test(text)) hit = R.graft;
      return hit;
    });
    return { total: results.length, found: results.filter(Boolean).length, results };
  }
  // Toutes les fiches (plan du site).
  const allIds =() => { const C = catalog(); return KINDS.flatMap((k) => (C.cards[k.id] || []).map((c) => ({ kind: k.id, id: c.id }))); };
  return { nav, transItems, titleOf, kinds, list, search, resolve, entity, entityOf, heroTrees, allIds, KINDS: KINDS.map((k) => k.id) };
};
module.exports.MAX_LV = MAX_LV;
