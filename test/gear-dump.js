// Équipement lu dans le bloc de connexion « GetPlayerData » (src/parser.js) : le jeu écrit les clés de chaque pièce
// dans n'importe quel ordre (PageId avant ou après l'objet, « +source » avant « +Id ») et un numéro à deux chiffres
// décale les colonnes. Lancé par npm test.
const assert = require('assert');
const { LogParser } = require('../src/parser');

const read = (lines) => {
  const ev = [];
  const p = new LogParser((e) => ev.push(e));
  for (const l of lines) p.feed(l);
  return ev.filter((e) => e.type === 'gearDump').flatMap((e) => e.items);
};
const START = '[2026.12.01-06.26.32:277][613]TLNetGame: Display: [Game] ----Socket RecvMessage STT----GetPlayerData----SynId = 8';
const END = '[2026.12.01-06.26.32:295][613]TLNetGame: Display: [Game] ----Socket RecvMessage End----';

// Format du 01/12 : objet d'abord, Index et PageId à la fin ; 10e pièce décalée d'une colonne.
const now = read([START,
  '+bag+wearItems+1+Item+Id [121_1b0a3a52-cebd-11f1-a09d-0000000000bf]',
  '|   |         | |    +Prefix+1+source [12]',
  '|   |         | |    |      | +DynArgs+1 [38.0]',
  '|   |         | |    |      | |       +2 [46.0]',
  '|   |         | |    |      | +Version [89]',
  '|   |         | |    |      | +Id [106010001]',
  '|   |         | |    |      +2+Id [107010001]',
  '|   |         | |    |      | +DynArgs+1 [93.0]',
  '|   |         | |    +PrefixSlots+1+affixId [106010001]',
  '|   |         | |    +Level [86]',
  '|   |         | +Index [2]',
  '|   |         | +PageId [-1]',
  '|   |         +10+Item+Id [3210_2a68cbb1-d2d2-11f1-91d9-0000000002c8]',
  '|   |         |  |    +UniqueItmId [112157]',
  '|   |         |  |    +Corrode [true]',
  '|   |         |  |    +BaseAttrAffix+1+Id [570010]',
  '|   |         |  |    |             | +DynArgs+1 [140.0]',
  '|   |         |  |    +Prefix+1+Id [80935331]',
  '|   |         |  |    |      +4+source [6]',
  '|   |         |  |    |      | +DynArgs+1 [-25.0]',
  '|   |         |  |    |      | |       +2 [23.0]',
  '|   |         |  |    |      | +Id [80935300]',
  '|   |         |  +Index [4]',
  '|   |         |  +PageId [-1]',
  '|   +dressSkillItems+1+Item+Id [7130_9b184c3f-ce8b-11f1-a14c-00000000003e]',
  '|   |               | +Index [5]',
  '|   |               | +PageId [-6]',
  END]);
assert.deepStrictEqual(now, [
  { slot: 2, uid: '121_1b0a3a52-cebd-11f1-a09d-0000000000bf', base: 121, page: -1, level: 86,
    affixes: [{ sec: 'Prefix', id: 106010001, args: [38, 46] }, { sec: 'Prefix', id: 107010001, args: [93] }] },
  { slot: 4, uid: '3210_2a68cbb1-d2d2-11f1-91d9-0000000002c8', base: 3210, page: -1, unique: 112157, corroded: true,
    affixes: [{ sec: 'BaseAttrAffix', id: 570010, args: [140] }, { sec: 'Prefix', id: 80935331, args: [] }, { sec: 'Prefix', id: 80935300, args: [-25, 23] }] },
]);

// Format du 30/11 : PageId d'abord, puis l'objet, Index à la fin.
const before = read([START,
  '|   +wearItems+1+PageId [-1]',
  '|   |         | +Item+DropSource [1011]',
  '|   |         | |    +Id [4011_a9119bb2-cfd1-11f1-879a-000000000065]',
  '|   |         | |    +BaseAttrAffix+1+Id [590011]',
  '|   |         | |    |             | +DynArgs+1 [1920.0]',
  '|   |         | |    +UniqueItmId [112414]',
  '|   |         | +Index [10]',
  '|   |         +2+PageId [100]',
  '|   |         | +Item+Id [4528_920e090d-d2cf-11f1-8cf9-000000000624]',
  '|   |         | |    +FixedBaseAffix+1+Id [640002]',
  '|   |         | |    |              | +DynArgs+1 [8.0]',
  '|   |         | +Index [5]',
  END]);
assert.deepStrictEqual(before.map((i) => [i.slot, i.page, i.base, i.unique || 0, i.affixes.map((a) => [a.id, ...a.args])]), [
  [10, -1, 4011, 112414, [[590011, 1920]]],
  [5, 100, 4528, 0, [[640002, 8]]],
]);
console.log('gear-dump : OK');
