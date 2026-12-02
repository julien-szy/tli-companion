// Objets portés reconstruits depuis les price checks de l'hôtel des ventes (src/xchgitems.js + src/charcapture.js) :
// faux log anonymisé (identifiants d'objets et noms inventés), au format du jeu. Lancé par npm test.
const assert = require('assert');
const X = require('../src/xchgitems');
const { CharCapture } = require('../src/charcapture');

const T = '[2026.12.02-16.10.23:053][368]TLNetGame: Display: [Game] ';
const login = (extra = []) => [`${T}----Socket RecvMessage STT----GetPlayerData----SynId = 9`,
  '+player+Name [Testeur#1]', '+SeasonId [1601]', '+geniusInfos+info+1+geniusCareerId [2]', ...extra, `${T}----Socket RecvMessage End----`];
const worn = (id, slot, op = 'Update') => `[x]TLLua: Display: [Game] ItemChange@ ${op} Id=${id} BagNum=1 in PageId=-1 SlotId=${slot}`;
// Requête de price check : filtres { key, params (min), refer } comme le jeu les écrit.
const priceCheck = (typ, filters) => {
  const out = [`${T}----Socket SendMessage STT----XchgSearchPrice----SynId = 1`, `${T}`, `+typ3 [${typ}]`];
  filters.forEach((f, i) => {
    const head = i === 0 ? '+filters+1' : `|       +${i + 1}`;
    const pad = i === 0 ? '|       |' : '|       |';
    out.push(`${head}+key [${f.key}]`);
    if (f.params) {
      if (!f.params.length) out.push(`${pad} +params`);
      f.params.forEach((v, k) => {
        out.push(k === 0 ? `${pad} +params+1+min [${v}]` : `${pad} |      +${k + 1}+min [${v}]`);
        out.push(`${pad} |      | +max [0]`, `${pad} |      | +minSet [true]`);
      });
    }
    out.push(`${pad} +refer [${f.refer ?? 0}]`);
  });
  out.push(`${T}----Socket SendMessage End----`, `${T}UIButton@ normal-click TradeQueryButton`);
  return out;
};
const affix = (refer, ...params) => ({ key: 5, refer, params });

// ---------- Lecture d'une requête ----------
const rarePc = priceCheck(14, [{ key: 24 }, { key: 4, refer: 121, params: [] }, { key: 1, params: [86] }, { key: 15, params: [0] },
  affix('101010004_d1_d2_mt3', 38, 46), affix('101010003_d1_mt3', 93), affix('912259264_d1_d2_mt4', 47, -12), affix('101010007_d1_mt4', 48)]);
const pc = X.readPriceCheck(rarePc.slice(1, -2));
assert.deepStrictEqual(pc, { typ: 14, gold: undefined, base: 121, level: 86, affixes: [
  { refer: '101010004_d1_d2_mt3', mt: 3, vals: [38, 46] }, { refer: '101010003_d1_mt3', mt: 3, vals: [93] },
  { refer: '912259264_d1_d2_mt4', mt: 4, vals: [47, -12] }, { refer: '101010007_d1_mt4', mt: 4, vals: [48] }] }, 'requête lue');

// ---------- Reconstruction (dictionnaire de l'app) ----------
const built = X.buildItem('121_aaaa-0001', pc, require('../data/xchg-affixes.json').refers);
const back = X.readItem(built);
assert.deepStrictEqual(back, { base: 121, gold: undefined, level: 86,
  Prefix: [{ id: '106010001', args: [38, 46] }, { id: '107010001', args: [93] }],
  Suffix: [{ id: '110010001', args: [47, -12] }, { id: '110010101', args: [48] }] }, 'objet reconstruit, relu comme le TOB');
assert.strictEqual(X.buildItem('121_aaaa-0001', { ...pc, affixes: [...pc.affixes, { refer: '999_d1_mt3', mt: 3, vals: [1] }] }, {}), null, 'refer inconnu : rien');

// ---------- Dans la capture : connexion sans équipement, price check des objets portés ----------
const cc = new CharCapture();
let saved = 0;
cc.onSave = () => saved++;
for (const l of [...login(), worn('121_aaaa-0001', 2), worn('3711_bbbb-0002', 1), worn('4729_cccc-0003', 8)]) cc.feed(l);
assert.deepStrictEqual(cc.gaps('Testeur#1'), { gear: 3, worn: 3, talents: false, edited: [] }, '3 objets portés sans détail');
for (const l of rarePc) cc.feed(l);
// Légendaire : base trouvée par la table de l'app (data/xchg-affixes.json, goldBases), affixes propres au légendaire.
for (const l of priceCheck(2, [{ key: 16, refer: 112212 }, { key: 21 }, affix('101010011_d1_mt6', 229), affix('722678272_d1_mt6', 10),
  affix('101140017_d1_mt6', 68), affix('101070020_mt6')])) cc.feed(l);
assert.deepStrictEqual(cc.gaps('Testeur#1'), { gear: 1, worn: 3, talents: false, edited: [] }, 'arme et légendaire reconstruits');
assert.ok(saved >= 2, 'cache sauvegardé');
const leg = X.readItem(cc.items.get('3711_bbbb-0002').lines);
assert.deepStrictEqual([leg.base, leg.gold, leg.Prefix.map((a) => a.id), leg.Prefix.map((a) => a.args)],
  [3711, 112212, ['51421221', '51421231', '51421241', '51421251'], [[229], [10], [68], []]], 'légendaire reconstruit');
const ex = cc.excerpt('Testeur#1').split('\n');
const end = ex.lastIndexOf(`${T}----Socket RecvMessage End----`);
const at = ex.indexOf('+bag+bags+99+items+1+Item+Id [121_aaaa-0001]');
assert.ok(at > 0 && at < end, 'objet reconstruit ajouté au bloc envoyé au TOB');
assert.ok(ex.includes('+bag+bags+99+items+2+Item+Id [3711_bbbb-0002]'));

// Deux bagues de même base : la 1re reconstruite, le price check de la 2e va à celle qui reste inconnue.
const rings = new CharCapture();
const ringPc = (v) => priceCheck(5, [{ key: 4, refer: 121, params: [] }, affix('101010003_d1_mt3', v)]);
for (const l of [...login(), worn('121_eeee-0005', 3), worn('121_ffff-0006', 4), ...ringPc(90)]) rings.feed(l);
assert.strictEqual(rings.items.size, 0, 'deux objets possibles : on ne choisit pas');
rings.items.set('121_eeee-0005', { at: 1, lines: X.buildItem('121_eeee-0005', X.readPriceCheck(ringPc(90).slice(1, -2)), require('../data/xchg-affixes.json').refers), src: 'x' });
for (const l of ringPc(70)) rings.feed(l);
assert.deepStrictEqual(X.readItem(rings.items.get('121_ffff-0006').lines).Prefix[0].args, [70], '2e bague reconstruite');
assert.deepStrictEqual(X.readItem(rings.items.get('121_eeee-0005').lines).Prefix[0].args, [90], '1re inchangée');

// Objet porté de même base qu'un autre déjà connu par sa vraie fiche : pas de confusion possible, on ne touche à rien.
const cc2 = new CharCapture();
const gearBag = ['+bag+wearItems+1+Item+Id [121_dddd-0004]', '|   |         | |    +Prefix+1+Id [106010001]', '|   |         | |    |      | +DynArgs+1 [38.0]',
  '|   |         | |    |      | |       +2 [46.0]', '|   |         | |    |      +2+Id [107010001]', '|   |         | |    |      | +DynArgs+1 [93.0]',
  '|   |         | |    +Suffix+1+Id [110010001]', '|   |         | |    |      | +DynArgs+1 [47.0]', '|   |         | |    |      | |       +2 [-12.0]',
  '|   |         | |    |      +2+Id [110010101]', '|   |         | |    |      | +DynArgs+1 [48.0]',
  '|   |         | |    +BaseId [121]', '|   |         | |    +Level [86]', '|   |         | +Index [2]', '|   |         | +PageId [-1]'];
for (const l of [...login(gearBag), worn('121_dddd-0004', 2), ...rarePc]) cc2.feed(l);
assert.ok(!cc2.items.get('121_dddd-0004').src, 'vraie fiche gardée telle quelle');

// ---------- Apprentissage : price check d'un objet dont la fiche est connue -> refers appris ----------
const cc3 = new CharCapture();
const known = gearBag.map((l) => l.replace('106010001', '106990001').replace('110010101', '110990101'));
for (const l of [...login(known), worn('121_dddd-0004', 2)]) cc3.feed(l);
for (const l of priceCheck(14, [{ key: 4, refer: 121, params: [] }, { key: 1, params: [86] },
  affix('777000001_d1_d2_mt3', 38, 46), affix('101010003_d1_mt3', 93), affix('912259264_d1_d2_mt4', 47, -12), affix('777000002_d1_mt4', 48)])) cc3.feed(l);
assert.deepStrictEqual(cc3.refers, { '777000001_d1_d2_mt3': { id: '106990001', g: 'Prefix' }, '777000002_d1_mt4': { id: '110990101', g: 'Suffix' } }, 'refers appris par les valeurs');
// Suffixes dans un autre ordre que l'objet : appariés par valeur.
const cc4 = new CharCapture();
for (const l of [...login(known), worn('121_dddd-0004', 2)]) cc4.feed(l);
for (const l of priceCheck(14, [{ key: 4, refer: 121, params: [] }, { key: 1, params: [86] },
  affix('777000001_d1_d2_mt3', 38, 46), affix('101010003_d1_mt3', 93), affix('777000002_d1_mt4', 48), affix('912259264_d1_d2_mt4', 47, -12)])) cc4.feed(l);
assert.strictEqual(cc4.refers['777000002_d1_mt4'].id, '110990101', 'suffixes appariés par valeur, pas par position');
// Pas tous les affixes cochés : on n'apprend rien (l'appariement serait douteux).
const cc5 = new CharCapture();
for (const l of [...login(known), worn('121_dddd-0004', 2), ...priceCheck(14, [{ key: 4, refer: 121, params: [] }, affix('777000001_d1_d2_mt3', 38, 46)])]) cc5.feed(l);
assert.deepStrictEqual(cc5.refers, {}, 'price check partiel : rien appris');
// Gardé d'un lancement à l'autre (avec les objets reconstruits).
const cc6 = new CharCapture();
cc6.loadData(JSON.parse(JSON.stringify({ ...cc3.saveData(), items: cc.saveData().items })));
assert.deepStrictEqual(cc6.refers, cc3.refers);
assert.strictEqual(cc6.items.get('121_aaaa-0001').src, 'x');

// Talents / mémoires changés en jeu après la connexion : signalés jusqu'à la connexion suivante.
const ed = new CharCapture();
for (const l of [...login(), '[x]TLLua: Display: [Game] MsgMgr@:Show MsgValue = Func_Talent_RepentSuccess', '[x]TLLua: Display: [Game] AudioMgr@PlayAudio  AudioEnum  == HeroSpecial_Install']) ed.feed(l);
assert.deepStrictEqual(ed.gaps('Testeur#1').edited, ['talents', 'memories'], 'talents et mémoires changés');
for (const l of login()) ed.feed(l);
assert.deepStrictEqual(ed.gaps('Testeur#1').edited, [], 'reconnexion : à jour');

console.log('xchg-items : OK');
