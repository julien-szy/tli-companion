// Tables « craft » de /data (paquet de forge de tli-toolkit, scripts/datahub-forge.js) :
//  1. lignes tirées de data/forge/ss14-26452573 (nombres du README, exemple du casque refait à partir des lignes) ;
//  2. serveur sur une petite graine : catégorie craft, source avec build et notes, section « poids de forge » d'un affixe.
const assert = require('assert');
const { tmpDir, cleanup } = require('./_tmp');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn } = require('child_process');
const forge = require('../scripts/datahub-forge');

const d = forge.load();
assert.ok(!d.missing, `paquet présent : ${d.missing}`);
const W = d['forge-weights'];
assert.strictEqual(W.length, 80, '40 types × 2 côtés');
assert.strictEqual(W.reduce((n, r) => n + r.affixes.length, 0), 25054, '25 054 lignes du README');
assert.strictEqual(new Set(W.map((r) => r.id)).size, 80);
assert.strictEqual(d['forge-tier-gates'].length, 7);
assert.strictEqual(d['forge-tables'].length, 69);
const recipes = {};
for (const r of d['forge-tables']) recipes[r.recipe] = (recipes[r.recipe] || 0) + 1;
assert.deepStrictEqual(recipes, { cost: 6, precise: 48, organ: 9, upgrade: 6 });
// Coverage : les 28 entrées non jointes du README, réparties sur les côtés.
assert.strictEqual(W.reduce((n, r) => n + r.unmatched.length, 0), 28);

// Exemple du README : casque 1.2.15.70 niveau 86, préfixe, affixe 104700002 -> 9,338334 % au premier tirage.
function firstRoll(row, gates, level, affixId) {
  const ok = row.affixes.filter((a) => a.library === 1 && a.valid && a.weight > 0 && a.forgeLevel <= level);
  const byTier = new Map();
  for (const a of ok) { if (!byTier.has(a.tier)) byTier.set(a.tier, []); byTier.get(a.tier).push(a); }
  let left = 1;
  const mass = new Map();
  for (const g of gates) {
    const pool = byTier.get(g.tier) || [];
    if (!pool.length) continue;
    if (g.mode === 1) { const m = left * Math.min(1, (g.basisPoints * pool.length) / g.scale); mass.set(g.tier, m); left -= m; }
    else if (left > 0) { mass.set(g.tier, left); left = 0; }
  }
  const a = ok.find((x) => x.affixId === affixId);
  const pool = byTier.get(a.tier);
  return (mass.get(a.tier) || 0) * a.weight / pool.reduce((n, x) => n + x.weight, 0);
}
const helm = W.find((r) => r.id === '1.2.15.70-3');
assert.ok(helm && helm.sideName === 'prefix' && helm.kind === 70);
const ex = d['forge-tier-gates'].find((g) => g.example).example;
assert.strictEqual(ex.id, 104700002);
assert.ok(Math.abs(firstRoll(helm, d['forge-tier-gates'], 86, 104700002) - ex.probability) < 1e-9, 'exemple du README refait');

(async () => {
  const dir = tmpDir('tli-forge-');
  const seedDir = path.join(dir, 'seed');
  const port = 28000 + Math.floor(Math.random() * 1500);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const ref = { source: 'tli-toolkit', file: 'data/forge/ss14-26452573/forge-weights.ss14.json', build: forge.BUILD, notes: forge.NOTES };
  const tables = [
    { id: 'affixes', title: 'Affixes', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', file: 'x' }, rows: [{ id: '104700002', data: { id: 104700002, effects: [], ranges: [] } }] },
    { id: 'forge-weights', title: 'Forge weights', kind: 'game-file', ref, rows: W.filter((r) => r.itemTypePath === '1.2.15.70').map((r) => ({ id: r.id, data: r })) },
    { id: 'forge-tier-gates', title: 'Forge tier rule', kind: 'estimate', ref, rows: d['forge-tier-gates'].map((r) => ({ id: r.id, data: r })) },
  ];
  const NAMES = { notice: 'x', tables: { affixes: { 104700002: { en: '+10% test life' } }, 'item-kinds': { 70: { en: 'STR Helmet' } } }, texts: {}, stats: {}, tags: {}, skills: {} };
  fs.mkdirSync(seedDir, { recursive: true });
  fs.writeFileSync(path.join(seedDir, 'names.json.gz'), zlib.gzipSync(JSON.stringify(NAMES)));
  const index = { patch: 'SS14', tables: [] };
  for (const t of tables) {
    fs.writeFileSync(path.join(seedDir, `${t.id}.json.gz`), zlib.gzipSync(JSON.stringify(t)));
    index.tables.push({ id: t.id, title: t.title, kind: t.kind, ref: t.ref, rows: t.rows.length, hash: sha(JSON.stringify(t.rows)) });
  }
  fs.writeFileSync(path.join(seedDir, 'index.json'), JSON.stringify(index));
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', DATAHUB_SEED: seedDir }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (x) => (log += x));
  srv.stderr.on('data', (x) => (log += x));
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    const get = async (p) => { const r = await fetch(base + p); const j = await r.json(); assert.strictEqual(r.status, 200, `${p} : ${JSON.stringify(j).slice(0, 300)}`); return j; };
    const cats = await get('/api/data/v1/categories');
    const craft = cats.categories.find((c) => c.id === 'craft');
    assert.ok(craft, 'catégorie craft');
    assert.deepStrictEqual(craft.tables.map((t) => t.id).sort(), ['forge-tier-gates', 'forge-weights']);
    const page = await get('/api/data/v1/tables/forge-weights?limit=1');
    assert.strictEqual(page.rows.length, 1, 'paginable');
    assert.strictEqual(page.total, 2);
    const one = await get('/api/data/v1/tables/forge-weights/rows/1.2.15.70-3');
    const src = one.source || (one.table && one.table.source);
    assert.ok(src && src.id === 'tli-toolkit' && src.build.build === 26452573 && /Blemish/.test(src.notes), `source : ${JSON.stringify(src)}`);
    const e = await get('/api/data/v1/entities/affix/104700002?lang=en');
    const sec = e.sections.find((s) => s.id === 'forge');
    assert.ok(sec, 'section poids de forge');
    assert.strictEqual(sec.items.length, 1);
    assert.strictEqual(sec.items[0].note, 'T2 · Prefix');
    assert.ok(/STR Helmet \(1\.2\.15\.70\) · weight 200 \/ 1200 in its tier/.test(sec.items[0].text), sec.items[0].text);
    console.log('datahub-forge OK');
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
