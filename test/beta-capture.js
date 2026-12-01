// Captures bêta de l'app (src/betacapture.js) sur des lignes au format du vrai log : fiche de stats (passes fusionnées,
// une fiche par 30 s au plus), séance au mannequin (défense, messages), rien d'autre. Lancé par npm test.
const assert = require('assert');
const { BetaCapture } = require('../src/betacapture');

const ts = (s, ms = 0) => {
  const d = new Date(new Date(2026, 11, 1, 2, 46, 0).getTime() + s * 1000 + ms); // heure locale, comme le jeu
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `[${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}-${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}:${p(d.getMilliseconds(), 3)}][  1]TLLua: Display: [Game] `;
};
const pass = (s, n, life) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const name = i === 0 ? 'Total Life' : i === 1 ? 'Total Main-Hand Attack Damage' : `Stat ${i}`;
    out.push(`${ts(s)}RoleAttrMgr@Attri.Id  ${name}  ${10000 + i}`);
    out.push(`${ts(s)}RoleAttrMgr@[1] = ${i === 0 ? life : i}${i === 1 ? ', [2] = 9.5' : ''}`);
  }
  return out;
};

const b = new BetaCapture();
b.charName = () => 'Alice#1';
const sheets = []; const dummies = [];
b.onSheet = (x) => sheets.push(x);
b.onDummy = (x) => dummies.push(x);
const lines = [
  `${ts(0)}bruit sans rapport`,
  ...pass(1, 30, 2270), ...pass(2, 10, 2271), // 2 passes dans la même fiche : fusionnées
  `${ts(10)}autre ligne`,                    // silence de plus de 4 s : fiche envoyée
  `${ts(20)}WoodenMan Run`,
  `${ts(21)}WoodenManMgr@GetDefenseValue`, `${ts(21)}27988.0859478`,
  `${ts(22)}MsgMgr@:Show MsgValue = Func_WoodenMan_Notice2`,
  `${ts(22)}WoodenManMgr@GetDefenseValue`, `${ts(22)}28904.5`,
  ...pass(23, 25, 3000),                     // fiche ouverte pendant le combat
  `${ts(24)}WoodenManMgr@GetDefenseValue`, `${ts(24)}26000`,
  ...pass(40, 25, 3100),                     // même fiche, plus de 30 s après : nouvelle fiche
];
for (const l of lines) b.feed(l);
// Protocole lancé à 22 s (heure du log) : morceau de séance envoyé sans fermer la séance.
assert.strictEqual(b.segment(new Date(2026, 11, 1, 2, 46, 22).getTime()), true);
assert.strictEqual(dummies.length, 1);
assert.ok(dummies[0].partial && dummies[0].data.samples === 2 && dummies[0].data.start === new Date(2026, 11, 1, 2, 46, 22).getTime());
assert.ok(b.inDummy, 'séance toujours ouverte');
dummies.length = 0;
b.feed(`${ts(51)}WoodenMan Destory`);
b.flush(Date.now() + 10000);

assert.strictEqual(sheets.length, 3, 'deux fiches en ville / au combat + la dernière');
assert.deepStrictEqual(sheets[0].values['Total Life'], [2271], 'passes fusionnées, dernière valeur');
assert.deepStrictEqual(sheets[0].values['Total Main-Hand Attack Damage'], [1, 9.5]);
assert.strictEqual(Object.keys(sheets[0].values).length, 30);
assert.strictEqual(sheets[0].char, 'Alice#1');
assert.strictEqual(sheets[0].inDummy, false);
assert.strictEqual(sheets[1].inDummy, true);
assert.deepStrictEqual(sheets[2].values['Total Life'], [3100]);
assert.strictEqual(dummies.length, 1);
const d = dummies[0].data;
assert.strictEqual((d.end - d.start) / 1000, 31);
assert.strictEqual(d.samples, 3);
assert.strictEqual(d.defense, 27988.0859478, 'défense médiane');
assert.deepStrictEqual([d.defenseMin, d.defenseMax], [26000, 28904.5]);
assert.deepStrictEqual(d.notices.map((n) => n.n), [2]);
assert.ok(!JSON.stringify({ sheets, dummies }).includes('bruit') && !JSON.stringify({ sheets, dummies }).includes('autre ligne'), 'rien d\'autre du log');
// Fiche trop courte : ignorée.
const c = new BetaCapture();
let n = 0;
c.onSheet = () => n++;
for (const l of pass(1, 5, 10)) c.feed(l);
c.flush(0, true);
assert.strictEqual(n, 0);
console.log('beta-capture : OK');
