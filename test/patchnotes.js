// scripts/patchnotes.js : lecture d'un patch note officiel (page chinoise + dictionnaire anglais intégré) et
// rapprochement avec /data. Page synthétique qui reprend la structure de torchlight.xd.com/ssNNpn, noms inventés
// sauf « Whirlwind » et « Ice Lances: Rebound (Magnificent) ».
const assert = require('assert');
const { tmpDir } = require('./_tmp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const PN = require('../scripts/patchnotes');
const H = require('../scripts/lib/minihtml');

const EN = {
  'SS99·测试赛季': 'SS99 · Test Season',
  '一、新玩法和新内容': 'I. New Gameplay and New Content',
  '新英雄': 'New Hero',
  '测试者·阿尔法/第一特性': 'Tester · Alpha / First Trait',
  '最初之人': 'The First One',
  '我即开端': 'I Am the Beginning',
  '我会继续': 'I Will Go On',
  '获得测试核心': 'Gain Test Core',
  '额外+8%伤害': 'Deals +8% more damage.',
  '测试核心': 'Test Core',
  '辅助技能': 'Support Skill',
  '新主动技能': 'New Active Skills',
  '虚构飞弹': 'Fictional Missile',
  '主动·法术·投射物': 'Active · Spell · Projectile',
  '释放该技能发射1个投射物，造成10-20法术火焰伤害': 'Fires 1 Projectile that deals 10-20 Spell Fire Damage.',
  '新辅助技能': 'New Support Skills',
  '虚构飞弹：回响（华贵）': 'Fictional Missile: Echo (Magnificent)',
  '被辅助技能额外+25%投射物速度': 'The supported skill gains an additional +25% Projectile Speed.',
  '新增契灵': 'New Pactspirits',
  '战斗契灵': 'Combat Pactspirit',
  '测试魔女': 'Test Witch',
  '中小点1+24%/12%法术伤害': 'Small/Medium Node 1: +24%/12% Spell Damage',
  '新增传奇装备': 'New Legendary Gear',
  '虚构之握(手套)': 'Fictional Grip (Gloves)',
  '+(1-2)%元素抗性上限': '+(1 - 2)% Max Elemental Resistance',
  '<随机一条传奇词缀>': '<Random Legendary Affix>',
  '二、流派相关调整优化': 'II. Build Adjustments',
  '英雄特性调整': 'Hero Trait Adjustments',
  '众神之伟智': 'Wisdom of the Gods',
  '每两秒获得一个神之祝福': 'Gain a divine blessing every two seconds.',
  '狂人雷恩': 'Rehan the Berserker',
  '虚构怒影': 'Fictional Fury',
  '暴气状态下，额外+(20/26)%→+(10/15)%伤害': 'In Berserk state, +(20/26)% → +(10/15)% more damage.',
  '技能': 'Skills',
  '旋风斩': 'Whirlwind',
  '哨卫的基础启动时间调整0.3秒→0.2秒；': 'Base Sentry activation time changes from 0.3s → 0.2s.',
  '不存在的技能': 'Nonexistent Skill',
  '冷却时间5秒→3秒': 'Cooldown: 5s → 3s',
  '传奇装备修改': 'Legendary Gear Changes',
  '虚构日轮': 'Fictional Sun',
  '移除以下词缀：': 'Removed the following affixes:',
  '拥有护盾时，额外+20%受到的伤害': 'While you have Energy Shield, take an additional +20% damage.',
  '天赋': 'Talent',
  '神射手': 'Marksman',
  '虚构闪避：新增：受到击中时，0.5秒后消耗': 'Fictional Dodge — Added: "When you are hit, it is consumed after 0.5 seconds."',
  '10月14日补充更新日志': 'October 14 Supplementary Patch Notes',
  '流派调整': 'Archetype Adjustments',
  '技能调整·冰锥术：回弹': 'Skill Adjustments · Ice Lances: Rebound',
  '使被辅助技能额外增加的伤害调整18%-22%（T0）→25%-29%（T0）；': 'Additional Damage granted to the Supported Skill: 18%-22% (T0) → 25%-29% (T0);',
};

const GW = {
  meta: { traitName: '众神之伟智', purchaseName: '神谕者 希雅|众神之伟智', heroId: '1100' },
  nodes: [{ id: 1100001, name: '众神之伟智', icon: 'UI_YueNv011', level: 1, beforeId: null, group: '1', position: [0, 350],
    nodeAffix: [{ kind: 'node', classId: 730765, params: {}, template: '每两秒获得一个神之祝福' }],
    tiers: [{ tier: 1, tierId: 110000101, affix: [{ kind: 'affix', classId: 364300, params: { P1: '15' }, template: '冷却 $P1$ 秒' }] }] }],
  edges: [{ from: 1100001, to: 1100011 }],
  links: { 737: { id: 737, name: '聚能祝福', desc: '每层聚能祝福额外 +5% 伤害。' } },
};

const HERO_JS = `
const ref = (id, name) => \`<button class="term" data-ref="\${id}">\${name}</button>\`;
const core = () => ref('80070','测试核心');
const n = value => \`<strong>\${value}</strong>\`;
const nodes = [
 {id:'1990001',name:'我即开端',icon:'UI_Test301',pos:[1,2],size:130,unlock:1,parent:null,lines:l=>[
  \`获得\${core()}\`]},
 {id:'1990011',name:'我会继续',icon:'UI_Test302',pos:[3,4],size:95,unlock:45,parent:'1990001',lines:l=>[
  ...(l?[\`额外 \${n('+'+[0,2,4,6,8][l]+'%')} 伤害\`]:[])]}
];
const terms = {
 '80070': {name:'测试核心',kind:'辅助技能',icon:'UI_Skill_TestCore_Icon',tags:['辅助'],lines:[\`召唤测试核心\`]}
};
const effects = [
 {id:1120,name:'虚构飞弹',icon:'Icon_Skill_Fictional_128',lines:[\`每拥有 \${n(3)} 点智慧\`]}
];
`;

const page = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>SS99·测试赛季</title>
<script id="i18n-data-en" type="application/json">${JSON.stringify(Object.fromEntries(Object.entries(EN).map(([k, v]) => [k.replace(/（/g, '(').replace(/）/g, ')').replace(/\s+/g, ''), v])))}</script>
</head><body>
<article class="chapter" id="ch-supplement-20991014"><header class="section-head"><h2 class="section-title" id="ch-supplement-20991014-title">10月14日补充更新日志</h2></header>
<div class="plain-section"><h3 class="plain-subtitle" id="ch-supplement-20991014-group-2">流派调整</h3>
<h4 class="plain-title">技能调整 · 冰锥术：回弹</h4>
<ul><li>使被辅助技能额外增加的伤害调整 <span class="num">18%</span>-<span class="num">22%</span>（T0）<span class="arrow">→</span> 25%-29%（T0）；</li></ul></div></article>
<article class="chapter" id="ch-1"><header class="section-head"><h2 class="section-title">一、新玩法和新内容</h2></header>
<section class="subch"><header class="subch-head"><h3 class="subch-title">新英雄</h3></header>
<div class="final-one-module"><section class="intro"><img class="portrait" src="https://x.test/assets/icons/UI_Hero_Alpha_01_256.png" alt=""><div>
<div class="eyebrow">测试者 · 阿尔法 / 第一特性</div><h1>最初之人</h1><p>说明</p></div></section></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">新增契灵</h3></header>
<div class="servant-card"><div class="sv-portrait"><img src="https://x.test/assets/icons/UI_Pet_SSR_Test_01.png" alt=""></div><div class="sv-body"><div class="sv-kicker">战斗契灵</div><h4 class="sv-name">测试魔女</h4>
<ul class="sv-tiers"><li><span class="li-part"></span>中小点<span class="num">1</span> <span class="num">+24%/12%</span> 法术伤害</li></ul></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">新主动技能</h3></header>
<div class="skill-table"><div class="st-row"><div class="st-icon-wrap"><img src="https://x.test/assets/icons/UI_Skill_FictionalMissile_Icon.png" alt="虚构飞弹"></div>
<div class="st-body"><div class="st-name">虚构飞弹</div><div class="st-tags">主动 · 法术 · 投射物</div><div class="st-effect"><ul><li>释放该技能发射 <span class="num">1</span> 个投射物，造成 <span class="num">10</span>-<span class="num">20</span> 法术火焰伤害</li></ul></div></div></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">新辅助技能</h3></header>
<div class="skill-table"><div class="st-row"><div class="st-icon-wrap"><img src="https://x.test/assets/icons/UI_Skill_FictionalEcho.png" alt=""></div>
<div class="st-body"><div class="st-name">虚构飞弹：回响（华贵）</div><div class="st-effect"><ul><li>被辅助技能额外 <span class="num">+25%</span> 投射物速度</li></ul></div></div></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">新增传奇装备</h3></header>
<div class="change is-legendary" data-kind="new"><div class="icon"><img src="https://x.test/assets/icons/Icon_Equip_Gloves_Epic_999.png" alt=""></div>
<div class="body"><h4>虚构之握（手套）</h4><ul><li>+(<span class="num">1</span> - <span class="num">2</span>)% 元素抗性上限</li><li><随机一条传奇词缀></li></ul></div></div></section>
</article>
<article class="chapter" id="ch-2"><header class="section-head"><h2 class="section-title">二、流派相关调整优化</h2></header>
<section class="subch"><header class="subch-head"><h3 class="subch-title">英雄特性调整</h3></header>
<div class="gw-module" id="gw-module"><div class="eyebrow">神谕者</div></div>
<script type="application/json" id="gw-data">${JSON.stringify(GW)}</script>
<div class="hero-trait-list"><div class="hero-trait-block"><div class="ht-header"><div class="ht-title"><span class="ht-kicker">狂人 雷恩</span><h4 class="ht-branch-name">虚构怒影</h4></div></div>
<div class="ht-traits"><div class="ht-trait"><div class="ht-trait-icon"><img src="https://x.test/assets/icons/YeManRen999.png" alt=""></div><div class="ht-trait-body"><div class="ht-trait-head"><span class="ht-trait-name">虚构怒影</span></div>
<ul class="ht-trait-bullets"><li>暴气状态下，额外+(<span class="num">20</span>/<span class="num">26</span>)%<span class="arrow">→</span>+(<span class="num">10</span>/<span class="num">15</span>)% 伤害</li></ul></div></div></div></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">技能</h3></header><div class="plain-section">
<div class="plain-nested"><h4 class="plain-minor-title">旋风斩</h4><ul><li>哨卫的基础启动时间调整 <span class="num">0.3</span>秒 <span class="arrow">→</span> <span class="num">0.2</span>秒；</li></ul></div>
<div class="plain-nested"><h4 class="plain-minor-title">不存在的技能</h4><ul><li>冷却时间 5 秒 → 3 秒</li></ul></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">传奇装备修改</h3></header><div class="plain-section">
<div class="change is-legendary" data-kind="neutral"><div class="icon"><img src="https://x.test/assets/icons/Icon_Equip_Ring_Epic_001.png" alt=""></div>
<div class="body"><h4>虚构日轮</h4><ul><li class="plain-label">移除以下词缀：</li><li>拥有护盾时，额外 +<span class="num">20%</span> 受到的伤害</li></ul></div></div></div></section>
<section class="subch"><header class="subch-head"><h3 class="subch-title">天赋</h3></header><div class="plain-section">
<div class="plain-nested"><h4 class="plain-minor-title">神射手</h4><ul><li>虚构闪避：新增：受到击中时，0.5 秒后消耗</li></ul></div></div></section>
</article>
<script>${HERO_JS}</script>
</body></html>`;

// Parseur : « < » qui n'ouvre pas de balise, balises vides, scripts bruts.
{
  const r = H.parse('<ul><li>a <随机> b<li>c</ul><img src="x.png"><p>d &amp; e</p><script>if (a<b) x()</script>');
  const lis = H.findAll(r, H.byTag('li'));
  assert.strictEqual(lis.length, 2);
  assert.strictEqual(H.clean(H.text(lis[0])), 'a <随机> b');
  assert.strictEqual(H.clean(H.text(H.find(r, H.byTag('p')))), 'd & e');
  assert.strictEqual(H.find(r, H.byTag('script')).raw, 'if (a<b) x()');
}

// Avant → après
{
  const a = PN.splitChange('Base Sentry activation time changes from 0.3s → 0.2s.');
  assert.deepStrictEqual([a.changes[0].before, a.changes[0].after], ['0.3s', '0.2s']);
  const b = PN.splitChange('Base damage Lv. 1: 7-11 → 6-11, Lv. 20: 529-881 → 498-831;');
  assert.deepStrictEqual(b.changes.map(c => [c.before, c.after]), [['7-11', '6-11'], ['529-881', '498-831']]);
  assert.strictEqual(b.before, undefined);
  const c = PN.splitChange('Total Suppression: +50% CC effect for you and allies → +20% CC effect for you and allies');
  assert.deepStrictEqual([c.changes[0].before, c.changes[0].after], ['+50%', '+20%']);
  assert.strictEqual(c.before, 'Total Suppression: +50% CC effect for you and allies');
  assert.deepStrictEqual(c.changes[0].afterNums, ['+20%']);
  assert.strictEqual(PN.splitChange('No change here'), null);
}

const res = PN.analyze(page);
assert.strictEqual(res.source.chineseSource, true);
assert.strictEqual(res.source.season, 'ss99');

assert.strictEqual(res.newSkills.length, 1);
const sk = res.newSkills[0];
assert.strictEqual(sk.name.en, 'Fictional Missile');
assert.deepStrictEqual(sk.tags.en, ['Active', 'Spell', 'Projectile']);
assert.strictEqual(sk.icon, 'UI_Skill_FictionalMissile_Icon');
assert.strictEqual(sk.lines[0].en, 'Fires 1 Projectile that deals 10-20 Spell Fire Damage.');

assert.strictEqual(res.newSupports.length, 1);
assert.strictEqual(res.newSupports[0].name.en, 'Fictional Missile: Echo (Magnificent)');

assert.strictEqual(res.legendaries.new.length, 1);
const lg = res.legendaries.new[0];
assert.deepStrictEqual([lg.name.en, lg.slot.en, lg.name.zh, lg.slot.zh], ['Fictional Grip', 'Gloves', '虚构之握', '手套']);
assert.strictEqual(lg.lines[1].en, '<Random Legendary Affix>');
assert.strictEqual(res.legendaries.changed.length, 1);
assert.strictEqual(res.legendaries.changed[0].lines[0].label, 'Removed the following affixes:');

assert.strictEqual(res.pactspirits.length, 1);
assert.strictEqual(res.pactspirits[0].name.en, 'Test Witch');
assert.strictEqual(res.pactspirits[0].type.en, 'Combat Pactspirit');

// Nouveau héros : lu dans le script de la page, sans l'exécuter.
const hero = res.newHero;
assert.ok(hero, 'nouveau héros');
assert.strictEqual(hero.hero.en, 'Tester · Alpha / First Trait');
assert.deepStrictEqual(hero.nodes.map(x => [x.id, x.name.en, x.unlockLevel, x.parent]), [['1990001', 'I Am the Beginning', 1, null], ['1990011', 'I Will Go On', 45, '1990001']]);
assert.strictEqual(hero.nodes[0].lines[0].en, 'Gain Test Core');
assert.strictEqual(hero.nodes[1].lines[0].zh, '额外 +(0/2/4/6/8)% 伤害');
assert.strictEqual(hero.nodes[1].lines[0].en, 'Deals +8% more damage.');
assert.strictEqual(hero.nodes[1].lines[0].enAtTraitLevel, 5);
assert.strictEqual(hero.terms[0].id, '80070');
assert.strictEqual(hero.terms[0].icon, 'UI_Skill_TestCore_Icon');
assert.strictEqual(hero.effects[0].skillId, '1120');

// Arbre #gw-data avec ses identifiants d'affixes.
const tree = res.heroTraitTree;
assert.strictEqual(tree.meta.heroId, '1100');
assert.strictEqual(tree.meta.traitNameEn, 'Wisdom of the Gods');
assert.strictEqual(tree.nodes[0].affixes[0].classId, 730765);
assert.strictEqual(tree.nodes[0].affixes[0].template.en, 'Gain a divine blessing every two seconds.');
assert.strictEqual(tree.nodes[0].tiers[0].affixes[0].params.P1, '15');

// Termes data-ref (script de la page et liens #gw-data).
const terms = Object.fromEntries(res.terms.map(t => [t.id, t]));
assert.strictEqual(terms['80070'].en, 'Test Core');
assert.strictEqual(terms['737'].zh, '聚能祝福');
assert.ok(terms['skill-1120']);

// Équilibrage
const skills = res.balance.find(s => s.title.en === 'Skills');
const ww = skills.items.find(i => i.name.en === 'Whirlwind');
assert.deepStrictEqual([ww.lines[0].changes[0].before, ww.lines[0].changes[0].after], ['0.3s', '0.2s']);
const trait = res.balance.find(s => s.title.en === 'Hero Trait Adjustments').items[0];
assert.strictEqual(trait.kind, 'hero-trait');
assert.strictEqual(trait.hero.en, 'Rehan the Berserker');
assert.deepStrictEqual([trait.lines[0].changes[0].before, trait.lines[0].changes[0].after], ['+(20/26)%', '+(10/15)%']);

// Patch complémentaire
assert.strictEqual(res.supplements.length, 1);
assert.strictEqual(res.supplements[0].date, '2099-10-14');
assert.strictEqual(res.supplements[0].items[0].name.en, 'Skill Adjustments · Ice Lances: Rebound');
assert.strictEqual(res.supplements[0].items[0].group, 'Archetype Adjustments');

// Rapprochement et fichiers écrits (graine minimale, sans server/public/skillprog).
const dir = tmpDir('tli-patchnotes-');
try {
  const seed = path.join(dir, 'seed');
  fs.mkdirSync(seed);
  fs.writeFileSync(path.join(seed, 'names.json.gz'), zlib.gzipSync(JSON.stringify({ tables: {
    'skill-stones': { 1150: { en: 'Whirlwind', zh: '旋风斩' }, 10003651: { en: 'Ice Lances: Rebound (Magnificent)', zh: '冰锥术：回弹（华贵）' } },
    legendaries: { 5: { en: 'Fictional Sun' } },
    'hero-traits': { 7: { en: 'Some Trait', icon: 'https://cdn.test/HeroTraits/Rehan/YeManRen999.webp' } },
    talents: { 8: { en: 'Fictional Dodge', sub: 'Marksman' }, 9: { en: 'Fictional Dodge', sub: 'Ronin' } },
    pactspirits: { 21230: { en: 'Test Witch' } },
  } })));
  const html = path.join(dir, 'page.html');
  fs.writeFileSync(html, page);
  const out = path.join(dir, 'out');
  (async () => {
    const code = await PN.main(['--file', html, '--out', out, '--seed', seed, '--skillprog', path.join(dir, 'none'), '--quiet']);
    assert.strictEqual(code, 0);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'ss99.json'), 'utf8'));
    const m = j.match;
    const names = g => m[g].map(e => e.name).sort();
    // Nouveau absent : skill, support, légendaire, traits du nouveau héros.
    assert.deepStrictEqual(names('nouveau'), ['Fictional Grip', 'Fictional Missile', 'Fictional Missile: Echo (Magnificent)', 'I Am the Beginning', 'I Will Go On']);
    assert.deepStrictEqual(names('dejaPresent'), ['Test Witch']);
    // Existant modifié : par nom anglais, par nom d'icône (trait), avec la rareté (supplément), par sujet de ligne (talent).
    assert.deepStrictEqual(names('modifie'), ['Fictional Dodge', 'Fictional Sun', 'Fictional Fury', 'Skill Adjustments · Ice Lances: Rebound', 'Whirlwind'].sort());
    const byName = Object.fromEntries(m.modifie.map(e => [e.name, e]));
    assert.strictEqual(byName['Fictional Fury'].match.how, "nom d'icône");
    assert.strictEqual(byName['Skill Adjustments · Ice Lances: Rebound'].match.hits[0].id, '10003651');
    assert.strictEqual(byName['Fictional Dodge'].match.hits.length, 1);
    assert.strictEqual(byName['Fictional Dodge'].match.hits[0].id, '8');
    assert.deepStrictEqual(names('introuvable'), ['Nonexistent Skill']);
    const md = fs.readFileSync(path.join(out, 'ss99.md'), 'utf8');
    assert.ok(md.includes('## Comptes'));
    assert.ok(md.includes('| **Nouveau, absent de /data** | 5 |'));
    assert.ok(md.includes('`0.3s` → `0.2s`'));
    assert.ok(!/tlidb/i.test(md));
    fs.rmSync(dir, { recursive: true, force: true });
    console.log('patchnotes OK');
  })().catch(e => { fs.rmSync(dir, { recursive: true, force: true }); console.error(e); process.exit(1); });
} catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
