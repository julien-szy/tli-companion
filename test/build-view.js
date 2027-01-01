// Visionneuse de builds (server/buildView.js) : lecture des codes TOB1 (permissive, refus de ce qui n'est pas un
// build), résumé (héros, niveau, compétence, DPS porté par le build), partage sans compte (lien court /b/<id>, même
// code = même lien, origine vérifiée, limite par IP, clé pour retirer), page publique avec balises Open Graph,
// liens /b/<id> du TOB : TOB pour qui y a accès, visionneuse sinon (avec le code TOB1 joint, ou un message).
// Rendre public : seulement le compte qui a créé le lien sur /v, qui donne sa clé de retrait, ou un admin ; un lien
// créé par un outil n'a pas de créateur (clé ou admin).
// Serveur lancé sur une base vide. Lancé par npm test.
const assert = require('assert');
const { tmpDir, openDb, cleanup } = require('./_tmp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { decodeTob1, summaryOf, buildDps, listingOf } = require('../server/buildView');

const encode = (obj, { length, junk } = {}) => {
  const json = Buffer.from(JSON.stringify(obj), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32BE(length ?? json.length);
  return 'TOB1:' + Buffer.concat([head, zlib.deflateSync(json, { level: 9 }), junk || Buffer.alloc(0)]).toString('base64url');
};
const BUILD = {
  schema: 1, hero: 'Cateye|Erika', character_level: 95, traits: { tree: 'Wind_Stalker', nodes: [{ name: 'Wind Stalker', level: 1 }] },
  skills: { main: 'Corrosive Throw', active: [{ name: 'Corrosive Throw', level: 20, supports: [null, null, null, null, null] }, null, null, null, null], passive: [null, null, null, null] },
  items: [{ id: 1, slot: 'Helmet', name: 'Blind Vision', lines: ['+1920 gear Evasion'] }],
  dummy_tests: [{ label: 'run 1', average_dps: 1.5e12 }, { label: 'run 2', average_dps: 3.86e12 }],
  config: { flags: [], vars: {} },
};

// ---- Règle donnée aux outils pour tirer l'id d'un lien collé ----
{
  const ID = /(?:^|\/b\/)([A-Za-z0-9]{8})(?:\.tob1)?\/?(?:[?#].*)?$/;
  const idOf = (s) => (ID.exec(String(s).trim()) || [])[1] || null;
  for (const s of ['abcd1234', 'https://tlicompanion.com/b/abcd1234', 'tlicompanion.com/b/abcd1234/', 'https://tlicompanion.com/b/abcd1234.tob1',
    'https://tlicompanion.com/b/abcd1234?lang=fr', 'http://localhost:8094/b/abcd1234#gear', '  https://www.tlicompanion.com/b/abcd1234  ']) assert.strictEqual(idOf(s), 'abcd1234', s);
  for (const s of ['https://tlicompanion.com/b/abcd12345', 'https://tlicompanion.com/v', 'abcd-123', 'TOB1:abcd1234']) assert.strictEqual(idOf(s), null, s);
}

// ---- Faits pour les nouveaux joueurs et coût de l'équipement (server/public/buildfacts.js) ----
{
  const BF = require('../server/public/buildfacts.js');
  const SK = [
    { name: 'Frost Spike', tags: ['Attack', 'Melee', 'Projectile', 'Shadow Strike', 'Cold', 'Area'] },
    { name: 'Fireball', tags: ['Spell', 'Projectile', 'Fire', 'Ranged'] },
    { name: 'Mixed', tags: ['Attack', 'Spell', 'Melee', 'Ranged', 'Fire', 'Lightning'] },
    { name: 'Raise', tags: ['Summon', 'Persistent'] },
  ];
  assert.strictEqual(BF.mainSkillOf({ skills: { main: 'Fireball', active: [{ name: 'Frost Spike' }] } }), 'Fireball', 'skills.main d abord');
  assert.strictEqual(BF.mainSkillOf({ skills: { active: [null, { name: 'Frost Spike' }] } }), 'Frost Spike', 'sinon la première active');
  assert.strictEqual(BF.mainSkillOf({}), '');
  assert.deepStrictEqual(BF.skillFacts('frost  spike', SK), { skill: 'Frost Spike', kind: 'attack', delivery: 'melee', elements: ['cold'], projectile: true }, 'mêlée, froid, projectiles');
  assert.deepStrictEqual(BF.skillFacts('Fireball', SK), { skill: 'Fireball', kind: 'spell', delivery: 'ranged', elements: ['fire'], projectile: true }, 'sort à distance');
  const mx = BF.skillFacts('Mixed', SK);
  assert.deepStrictEqual([mx.kind, mx.delivery, mx.elements], [null, null, ['fire', 'lightning']], 'tags qui ne tranchent pas : rien affirmé');
  assert.deepStrictEqual(BF.skillFacts('Raise', SK), { skill: 'Raise', kind: 'summon', delivery: null, elements: [], projectile: false });
  assert.strictEqual(BF.skillFacts('Unknown', SK), null, 'compétence inconnue : rien');
  assert.strictEqual(BF.skillFacts('', SK), null);
  // Points forts : seuils fixes, rien sans stats.
  const res = (v, m = 60) => ({ value: v, max: m, total: v });
  assert.deepStrictEqual(BF.strengths(null), []);
  assert.deepStrictEqual(BF.strengths({ defence: { resistances: { fire: res(60), cold: res(60), lightning: res(61), erosion: res(60) }, attack_block: 10, spell_block: 0, evade_chance: 6 } }), [{ key: 'resCapped' }], 'toutes au max');
  assert.deepStrictEqual(BF.strengths({ defence: { resistances: { fire: res(60), cold: res(54), lightning: res(57), erosion: res(49) }, attack_block: 100, spell_block: 100, evade_chance: 6.4 } }),
    [{ key: 'block', value: { attack: 100, spell: 100 } }], 'une résistance sous le max : pas « au max »');
  assert.deepStrictEqual(BF.strengths({ defence: { resistances: { fire: res(60) }, attack_block: 0, spell_block: 55, evade_chance: 72 } }),
    [{ key: 'block', value: { attack: 0, spell: 55 } }, { key: 'evade', value: 72 }], 'résistances manquantes : rien affirmé');
  // Coût : seuls les légendaires cotés (catégorie gear), le reste « prix inconnu » ; prix frais avant l'ancien.
  const prices = [
    { id: 113222, name: 'Phantom', price: 12000, cat: 'gear' },
    { id: 113343, name: "Pantheon's Elegy", price: 3200, cat: 'gear', stale: true },
    { id: 9, name: "Pantheon's Elegy", price: 3000, cat: 'gear' },
    { id: 7054, name: 'Frost Spike', price: 50, cat: 'skills' },
    { id: 5, name: 'Glacier Caster Shield', price: 850, cat: 'gear' },
  ];
  const leg = { kind: 'legendary' };
  const items = [
    { slot: 'Amulet', name: 'Phantom', craft: leg },
    { slot: 'Belt', name: "Pantheon's Elegy", craft: leg },
    { slot: 'Helmet', name: "Ranger's Broken Mask", craft: { kind: 'crafted', base: "Ranger's Broken Mask" } },
    { slot: 'Off Hand', name: 'Glacier Caster Shield', craft: { kind: 'crafted', base: 'Glacier Caster Shield' } },
    { slot: 'Boots', name: "Lone Walker's Boots", craft: leg },
    { slot: 'Ring 1', name: 'Frost Spike', craft: leg },
  ];
  const c = BF.gearCost(items, prices);
  assert.strictEqual(c.total, 15000, 'total des prix connus');
  assert.deepStrictEqual([c.priced, c.unknown, c.stale], [2, 4, 0]);
  assert.deepStrictEqual(c.rows.map((x) => [x.slot, x.id || null, x.unknown || false]), [
    ['Amulet', 113222, false], ['Belt', 9, false], ['Helmet', null, true], ['Off Hand', null, true], ['Boots', null, true], ['Ring 1', null, true],
  ], 'cotés du plus cher au moins cher, puis sans prix ; un objet rare au nom d un légendaire n est pas coté ; autre catégorie ignorée');
  const none = BF.gearCost([{ slot: 'Helmet', name: 'X', craft: leg }], prices);
  assert.deepStrictEqual([none.total, none.unknown], [null, 1], 'aucun prix : total null, jamais 0 inventé');
  assert.strictEqual(BF.gearCost(items, []).total, null, 'sans prix du tout');
  const st = BF.gearCost([{ slot: 'Belt', name: "Pantheon's Elegy", craft: leg }], prices.filter((p) => p.id !== 9));
  assert.deepStrictEqual([st.total, st.stale, st.rows[0].stale], [3200, 1, true], 'ancien prix compté et signalé');
  assert.strictEqual(BF.priceHref(113222), '/prices/113222');
  assert.strictEqual(BF.priceHref('x'), null);
  // La page ne lit plus /api/me elle-même (401 pour un visiteur sans compte).
  const vjs = fs.readFileSync(path.join(__dirname, '../server/public/viewer.js'), 'utf8');
  assert.ok(!/fetch\(\s*'\/api\/me'/.test(vjs), 'viewer.js n appelle pas /api/me');
}

// ---- Lecture des codes ----
{
  const code = encode(BUILD);
  const d = decodeTob1(code);
  assert.ok(d.ok && d.strict, 'code valide');
  assert.deepStrictEqual(d.build, BUILD, 'build relu tel quel');
  const wrapped = code.slice(0, 40) + '\n  ' + code.slice(40);
  assert.ok(decodeTob1(wrapped).ok && decodeTob1(wrapped).code === code, 'espaces et retours à la ligne ignorés');
  const loose = decodeTob1(encode(BUILD, { length: 7, junk: Buffer.from('xx') }));
  assert.ok(loose.ok && !loose.strict, 'longueur fausse et octets en trop : lu, signalé non strict');
  assert.strictEqual(decodeTob1('hello').error, 'not-tob1');
  assert.strictEqual(decodeTob1('TOB1:abc+def').error, 'bad-base64');
  assert.strictEqual(decodeTob1('TOB1:AAAA').error, 'too-short');
  assert.strictEqual(decodeTob1('TOB1:' + 'A'.repeat(300 * 1024)).error, 'too-long');
  assert.strictEqual(decodeTob1(code.slice(0, code.length - 20)).error, 'bad-zlib');
  assert.strictEqual(decodeTob1(encode({ hello: 1 })).error, 'not-a-build', 'objet sans champ de build refusé');
  assert.strictEqual(decodeTob1(encode([1, 2])).error, 'not-object');
  // Objets portés (format TOB1 §6) : avec un inventaire, inventory + equipped priment sur items (copie périmée ici).
  const worn = listingOf({ skills: {}, items: [{ id: 1, slot: 'Amulet', name: 'Old Amulet', craft: { kind: 'legendary' } }],
    inventory: [{ id: 1, slot: 'Amulet', name: 'Old Amulet', craft: { kind: 'legendary' } }, { id: 2, slot: 'Ring', name: 'New Ring', craft: { kind: 'legendary' } }],
    equipped: { Amulet: 0, 'Ring 1': 2 } });
  assert.deepStrictEqual(worn.items, ['New Ring'], 'inventory + equipped avant items');
  assert.deepStrictEqual(listingOf({ skills: {}, items: [{ id: 1, slot: 'Amulet', name: 'Old Amulet', craft: { kind: 'legendary' } }] }).items, ['Old Amulet'], 'items seuls');
  const s = summaryOf(BUILD);
  assert.deepStrictEqual([s.hero, s.heroTitle, s.level, s.skill, s.dps, s.tree], ['Erika', 'Cateye', 95, 'Corrosive Throw', 3.86e12, 'Wind_Stalker'], 'résumé');
  assert.strictEqual(buildDps({ tlicompanion: { dps: 42 }, dummy_tests: BUILD.dummy_tests }).value, 42, 'DPS de tlicompanion avant les essais');
  assert.strictEqual(buildDps({}), null, 'pas de DPS');
  // DPS écrit par TorchOfBuilding 0.11.2+ (reported) : variante ouverte par défaut, avant les essais sur mannequin.
  const rep = { app: '0.11.2-alpha', active: 1, loadouts: [{ name: 'Default', main_skill: 'A', dps: 100, main_skill_dps: 80 }, { name: 'B', main_skill: 'B', dps: 3.92e12, main_skill_dps: 3.92e12 }, { name: 'C' }] };
  assert.strictEqual(buildDps({ reported: rep, dummy_tests: BUILD.dummy_tests }).value, 3.92e12, 'reported : variante active');
  assert.strictEqual(buildDps({ reported: rep }, 0).value, 100, 'reported : variante demandée');
  assert.strictEqual(buildDps({ reported: rep }, 0).main, 80);
  assert.strictEqual(buildDps({ reported: rep }, 0).tob, '0.11.2-alpha');
  assert.strictEqual(buildDps({ reported: rep, dummy_tests: BUILD.dummy_tests }, 2).value, 3.86e12, 'variante sans DPS : essais sur mannequin');
  assert.strictEqual(buildDps({ tlicompanion: { dps: 42 }, reported: rep }).value, 42, 'tlicompanion avant reported');
  assert.strictEqual(summaryOf({ ...BUILD, dummy_tests: [], reported: rep }).dps, 3.92e12, 'résumé : DPS reported');
  assert.strictEqual(summaryOf({ skills: { active: [null, { name: 'Aim' }] } }).skill, 'Aim', 'sans main : première compétence active');
}

// ---- Carte d'aperçu (buildCard.js) : texte échappé dans le SVG, héros retrouvé par son arbre de traits ----
{
  const Card = require('../server/buildCard')({ PUBLIC_DIR: path.join(__dirname, '..', 'server', 'public'), remotePortraits: false });
  const svg = Card.svg({ title: '<script>alert(1)</script> & "x"', hero: "Tom's", skill: 'AB', author: '</svg>' });
  assert.ok(svg.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;x&quot;') && !svg.includes('<script>') && !svg.includes(''), 'SVG : texte échappé');
  assert.ok(svg.includes('by &lt;/svg&gt;') && svg.trim().endsWith('</svg>') && svg.split('</svg>').length === 2, 'SVG : auteur échappé');
  assert.deepStrictEqual(Card.heroInfo('Wind_Stalker').hero, 'Cateye Erika', 'héros par son arbre');
  assert.deepStrictEqual([Card.heroInfo('Ice-Fire_Fusion').trait, Card.heroInfo('Unknown_Tree').trait], ['Ice-Fire Fusion', 'Unknown Tree'], 'trait');
}

(async () => {
  const dir = tmpDir('tli-build-view-');
  const port = 20000 + Math.floor(Math.random() * 20000);
  // TOB réservé à un compte (tob-access.json) : un visiteur d'un autre hôte que localhost n'y a pas accès.
  fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: ['someone'], adminIds: ['bvadmin'] }));
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, HOST: '127.0.0.1', TLI_CARD_REMOTE: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
  const base = `http://127.0.0.1:${port}`;
  const ORIGIN = `http://localhost:${port}`;
  const req = (p, { method = 'GET', body, ip = '10.0.0.1', origin = ORIGIN, redirect = 'manual' } = {}) => fetch(base + p, {
    method, redirect,
    headers: { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': ip, ...(origin ? { Origin: origin } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  // fetch ne change pas l'en-tête Host : visiteur d'un autre hôte (sans accès au TOB) par http.get.
  const remote = (p) => new Promise((resolve, reject) => {
    require('http').get({ host: '127.0.0.1', port, path: p, headers: { Host: 'tlicompanion.com', 'User-Agent': 'Mozilla/5.0 test' } }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, html: body, csp: res.headers['content-security-policy'] }));
    }).on('error', reject);
  });
  try {
    const code = encode(BUILD);
    // Partage
    assert.strictEqual((await req('/api/v/share', { method: 'POST', body: { code }, origin: 'https://evil.example' })).status, 403, 'autre site refusé');
    assert.strictEqual((await req('/api/v/share', { method: 'POST', body: { code: 'TOB1:nope' } })).status, 400, 'code invalide refusé');
    let r = await req('/api/v/share', { method: 'POST', body: { code, title: '  My <b>Erika</b>\n build ', author: 'Snoop' } });
    const sh = await r.json();
    assert.ok(r.ok && /^[A-Za-z0-9]{8}$/.test(sh.id) && sh.key && sh.url === `/b/${sh.id}`, 'lien court créé ' + JSON.stringify(sh));
    r = await req('/api/v/share', { method: 'POST', body: { code, title: 'My <b>Erika</b> build', author: 'Snoop' } });
    const again = await r.json();
    assert.ok(again.id === sh.id && !again.key, 'même code, même titre : même lien, sans clé');
    r = await req(`/api/v/${sh.id}`, { origin: null });
    let got = await r.json();
    assert.deepStrictEqual([got.code, got.title, got.author, got.source], [code, 'My bErika/b build', 'Snoop', 'view'], 'lecture publique, titre nettoyé');
    // Page publique avec Open Graph, même sans accès au TOB
    r = await remote(`/b/${sh.id}`);
    let html = r.html;
    assert.strictEqual(r.status, 200, 'page publique');
    assert.ok(html.includes('<meta property="og:title" content="My bErika/b build">'), 'og:title');
    assert.ok(html.includes('og:description" content="Cateye Erika · Wind Stalker · Lv 95 · Corrosive Throw · 3.86T DPS · by Snoop"'), 'og:description : héros · trait · niveau · compétence · DPS · auteur');
    assert.ok(html.includes(`og:url" content="https://tlicompanion.com/b/${sh.id}"`), 'og:url');
    assert.ok(html.includes('<meta property="og:site_name" content="TLI Companion">') && html.includes('<meta name="theme-color" content="#ff8a3d">'), 'og:site_name, theme-color');
    assert.ok(html.includes('<title>My bErika/b build — TLI Companion</title>'), '<title>');
    assert.ok(/<script src="\/viewer\.js/.test(html) && !/<script>/.test(html), 'script externe seulement (CSP)');
    assert.ok(/<script src="\/buildfacts\.js[^"]*"><\/script>\s*<script src="\/viewer\.js/.test(html), 'buildfacts.js chargé avant viewer.js');
    assert.strictEqual(got.account, null, 'visiteur sans compte : account null');
    assert.ok(/script-src 'self'/.test(r.csp || ''), 'CSP');
    // Image d'aperçu (buildCard.js) : modules WebAssembly de server/package.json (npm ci dans server).
    const cardDeps = (() => { try { for (const m of ['@resvg/resvg-wasm', '@jsquash/webp/package.json']) require.resolve(m, { paths: [path.join(__dirname, '..', 'server')] }); return true; } catch { return false; } })();
    const ogImage = (h) => ((/<meta property="og:image" content="([^"]*)">/.exec(h) || [])[1] || '').replace(/&amp;/g, '&');
    const png = async (p, ip, headers = {}) => {
      const x = await fetch(base + p, { headers: { 'X-Forwarded-For': ip, ...headers } });
      const b = Buffer.from(await x.arrayBuffer());
      return { status: x.status, type: x.headers.get('content-type'), cache: x.headers.get('cache-control') || '', etag: x.headers.get('etag'), b,
        size: b.length >= 24 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null };
    };
    if (cardDeps) {
      const img = ogImage(html);
      assert.ok(new RegExp(`^https://tlicompanion\\.com/b/${sh.id}/card\\.png\\?v=[0-9a-f]{12}$`).test(img), 'og:image : la carte du build ' + img);
      for (const [p, c] of [['og:image:type', 'image/png'], ['og:image:width', '1200'], ['og:image:height', '630']]) assert.ok(html.includes(`<meta property="${p}" content="${c}">`), p);
      assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'twitter:card');
      let c = await png(new URL(img).pathname + new URL(img).search, '10.0.0.30');
      assert.deepStrictEqual([c.status, c.type, c.size], [200, 'image/png', [1200, 630]], 'carte : PNG 1200×630');
      assert.ok(/immutable/.test(c.cache) && c.etag, 'carte à jour (?v=) : gardée longtemps, ETag');
      const first = c.b;
      c = await png(`/b/${sh.id}/card.png`, '10.0.0.30');
      assert.ok(c.status === 200 && c.b.equals(first) && /max-age=600\b/.test(c.cache), 'sans ?v= : même image, cache court');
      c = await png(`/b/${sh.id}/card.png`, '10.0.0.30', { 'If-None-Match': c.etag });
      assert.strictEqual(c.status, 304, 'If-None-Match : 304');
      c = await png('/b/zzzzzzzz/card.png', '10.0.0.30');
      assert.deepStrictEqual([c.status, c.type, c.size], [404, 'image/png', [1200, 630]], 'id inconnu : 404 avec la carte du site');
      c = await png('/b/card.png', '10.0.0.30');
      assert.deepStrictEqual([c.status, c.type, c.size], [200, 'image/png', [1200, 630]], 'carte du site');
      assert.strictEqual((await fetch(`${base}/b/${sh.id}/card.png`, { method: 'POST', headers: { 'X-Forwarded-For': '10.0.0.30' } })).status, 405, 'POST : 405');
      let lim = 0;
      for (let i = 0; i < 61; i++) lim = (await fetch(`${base}/b/${sh.id}/card.png`, { method: 'HEAD', headers: { 'X-Forwarded-For': '10.0.0.31' } })).status;
      assert.strictEqual(lim, 429, 'carte : 61e demande dans la minute refusée');
    } else {
      console.log('build-view : modules de la carte absents (npm ci dans server) : repli testé');
      assert.ok(html.includes('<meta name="twitter:card" content="summary">'), 'sans carte : twitter:card summary');
      assert.strictEqual((await fetch(`${base}/b/${sh.id}/card.png`, { headers: { 'X-Forwarded-For': '10.0.0.30' } })).status, 503, 'sans modules : 503');
    }
    // Texte échappé : guillemets, apostrophes et & du titre et de l'auteur.
    r = await req('/api/v/share', { method: 'POST', body: { code, title: 'Tom & "Jerry\'s" build', author: 'A&B "q"' }, ip: '10.0.0.32' });
    const esc = await r.json();
    html = (await remote(`/b/${esc.id}`)).html;
    assert.ok(html.includes('<meta property="og:title" content="Tom &amp; &quot;Jerry&#39;s&quot; build">'), 'og:title échappé');
    assert.ok(html.includes('by A&amp;B &quot;q&quot;"') && !html.includes('"Jerry'), 'og:description échappée');
    assert.ok(html.includes('<title>Tom &amp; &quot;Jerry&#39;s&quot; build — TLI Companion</title>'), '<title> échappé');
    if (cardDeps) {
      const c = await png(`/b/${esc.id}/card.png`, '10.0.0.32');
      assert.deepStrictEqual([c.status, c.size], [200, [1200, 630]], 'carte d un titre à échapper');
    }
    r = await req('/b/zzzzzzzz', { origin: null });
    assert.strictEqual(r.status, 404, 'lien inconnu : 404');
    html = await r.text();
    assert.ok(html.includes('<meta property="og:title" content="Build not found">') && html.includes('og:url" content="https://tlicompanion.com/b/zzzzzzzz"'), 'lien inconnu : balises génériques');
    assert.ok(!html.includes('Corrosive') && (!cardDeps || ogImage(html) === 'https://tlicompanion.com/b/card.png?v=1'), 'lien inconnu : rien du build, carte du site');
    r = await req('/v', { origin: null });
    assert.ok(r.status === 200 && (await r.text()).includes('viewer.js'), '/v servie');
    // Code TOB1 brut : /b/<id>.tob1 (adresse principale) et /api/public/v1/builds/<id>/tob1 (alias)
    for (const p of [`/b/${sh.id}.tob1`, `/api/public/v1/builds/${sh.id}/tob1`]) {
      r = await req(p, { origin: 'https://some-tool.example', ip: '10.0.0.20' });
      assert.strictEqual(r.status, 200, p);
      assert.strictEqual(r.headers.get('content-type'), 'text/plain; charset=utf-8', 'texte brut ' + p);
      assert.strictEqual(r.headers.get('access-control-allow-origin'), '*', 'CORS ouvert ' + p);
      assert.ok(/max-age=\d+/.test(r.headers.get('cache-control') || '') && r.headers.get('etag'), 'cache + ETag ' + p);
      assert.strictEqual(await r.text(), code, 'exactement le code ' + p);
    }
    r = await req(`/b/${sh.id}.tob1`, { origin: null, ip: '10.0.0.20' });
    const etag = r.headers.get('etag');
    r = await fetch(`${base}/b/${sh.id}.tob1`, { headers: { 'User-Agent': 'x', 'If-None-Match': etag, 'X-Forwarded-For': '10.0.0.20' } });
    assert.strictEqual(r.status, 304, 'If-None-Match : 304');
    r = await fetch(`${base}/b/${sh.id}.tob1`, { method: 'HEAD', headers: { 'X-Forwarded-For': '10.0.0.20' } });
    assert.ok(r.status === 200 && (await r.text()) === '', 'HEAD sans corps');
    r = await fetch(`${base}/b/${sh.id}.tob1`, { method: 'OPTIONS', headers: { 'X-Forwarded-For': '10.0.0.20', Origin: 'https://x.example', 'Access-Control-Request-Method': 'GET' } });
    assert.ok(r.status === 204 && r.headers.get('access-control-allow-origin') === '*', 'préflight');
    r = await fetch(`${base}/b/zzzzzzzz.tob1`, { headers: { 'X-Forwarded-For': '10.0.0.20' } });
    assert.ok(r.status === 404 && r.headers.get('access-control-allow-origin') === '*' && /unknown build/.test(await r.text()), 'id inconnu : 404 texte');
    assert.strictEqual((await fetch(`${base}/b/abc.tob1`, { headers: { 'X-Forwarded-For': '10.0.0.20' } })).status, 404, 'id mal formé : 404');
    // Limite : 120 par minute et par IP
    let raw = 0;
    for (let i = 0; i < 121; i++) raw = (await fetch(`${base}/b/${sh.id}.tob1`, { headers: { 'X-Forwarded-For': '10.0.0.21' } })).status;
    assert.strictEqual(raw, 429, '121e demande dans la minute refusée');
    // Retirer
    assert.strictEqual((await req(`/api/v/${sh.id}/delete`, { method: 'POST', body: { key: 'wrong' } })).status, 404, 'mauvaise clé');
    assert.ok((await req(`/api/v/${sh.id}/delete`, { method: 'POST', body: { key: sh.key } })).ok, 'retiré avec sa clé');
    assert.strictEqual((await req(`/api/v/${sh.id}`, { origin: null })).status, 404, 'plus là');
    r = await remote(`/b/${sh.id}`);
    assert.ok(r.status === 404 && r.html.includes('og:title" content="Build not found"') && !r.html.includes('Erika'), 'lien retiré : balises génériques');
    if (cardDeps) assert.strictEqual((await png(`/b/${sh.id}/card.png`, '10.0.0.33')).status, 404, 'lien retiré : carte 404');
    assert.strictEqual((await fetch(`${base}/b/${sh.id}.tob1`, { headers: { 'X-Forwarded-For': '10.0.0.20' } })).status, 404, 'code brut retiré : 404');
    // Limite : 20 partages par heure et par IP
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await req('/api/v/share', { method: 'POST', body: { code, title: 'n' + i }, ip: '10.0.0.9' })).status;
    assert.strictEqual(last, 429, '21e partage dans l heure refusé');
    // Code au-delà de 256K caractères refusé ; corps encore plus gros coupé avant d'être lu.
    assert.strictEqual((await req('/api/v/share', { method: 'POST', body: { code: 'TOB1:' + 'A'.repeat(257 * 1024) }, ip: '10.0.0.3' })).status, 400, 'code trop long');
    const big = await req('/api/v/share', { method: 'POST', body: { code: 'TOB1:' + 'A'.repeat(400 * 1024) }, ip: '10.0.0.3' }).then((x) => x.status, () => 'cut');
    assert.ok(big === 413 || big === 'cut', 'corps trop gros : ' + big);

    // Liens /b/<id> du TOB
    const tobBuild = { format: 'tlicompanion-build', version: 1, name: 'From TOB' };
    r = await req('/api/tob/share', { method: 'POST', body: { code: 'abcDEF123', build: tobBuild, tob1: code }, ip: '10.0.0.4' });
    const withCode = await r.json();
    assert.ok(r.ok && withCode.id, 'partage du TOB avec son code TOB1');
    assert.strictEqual((await req('/api/tob/share', { method: 'POST', body: { code: 'abc', build: tobBuild, tob1: 'TOB1:bad' }, ip: '10.0.0.4' })).status, 400, 'code TOB1 joint invalide refusé');
    r = await req('/api/tob/share', { method: 'POST', body: { code: 'abcDEF123', build: tobBuild }, ip: '10.0.0.4' });
    const noCode = await r.json();
    // TOB désactivé (PAGES_OFF dans server.js) : même avec accès (localhost), la visionneuse.
    r = await req(`/b/${withCode.id}`, { origin: null });
    assert.deepStrictEqual([r.status, r.headers.get('location')], [200, null], 'TOB désactivé : visionneuse');
    // Sans accès : la visionneuse.
    r = await remote(`/b/${withCode.id}`);
    assert.ok(r.status === 200 && r.html.includes('og:title" content="From TOB"'), 'sans accès : visionneuse publique ' + r.status);
    got = await (await req(`/api/v/${withCode.id}`, { origin: null })).json();
    assert.deepStrictEqual([got.source, got.code], ['tob', code], 'code TOB1 du partage du TOB servi');
    r = await remote(`/b/${noCode.id}`);
    assert.strictEqual(r.status, 200, 'partage du TOB sans code : page (message)');
    assert.ok(r.html.includes('og:title" content="From TOB"') && r.html.includes('shared from the TOB planner'), 'partage du TOB sans code : balises génériques');
    got = await (await req(`/api/v/${noCode.id}`, { origin: null })).json();
    assert.strictEqual(got.code, null, 'pas de code : la page dit que le TOB n est pas ouvert');
    r = await fetch(`${base}/b/${withCode.id}.tob1`, { headers: { 'X-Forwarded-For': '10.0.0.22' } });
    assert.ok(r.status === 200 && (await r.text()) === code, 'partage du TOB avec code : code brut');
    r = await fetch(`${base}/api/public/v1/builds/${noCode.id}/tob1`, { headers: { 'X-Forwarded-For': '10.0.0.22' } });
    assert.ok(r.status === 404 && /without a TOB1 code/.test(await r.text()), 'partage du TOB sans code : 404 et raison');
    const pub = await (await req(`/api/public/v1/builds/${withCode.id}`, { origin: null })).json();
    assert.strictEqual(pub.build && pub.build.name, 'From TOB', 'API publique des builds du TOB inchangée');

    // API publique : créer un lien (POST /api/public/v1/builds), retirer (DELETE …/builds/<id>)
    const api = (p, { method = 'GET', body, type = 'application/json', ip = '10.1.0.1', headers = {} } = {}) => fetch(base + p, {
      method, headers: { Origin: 'https://some-tool.example', 'X-Forwarded-For': ip, ...(body != null ? { 'Content-Type': type } : {}), ...headers },
      body: body == null ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    r = await api('/api/public/v1/builds', { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST' } });
    assert.ok(r.status === 204 && r.headers.get('access-control-allow-origin') === '*' && /POST/.test(r.headers.get('access-control-allow-methods')) && /Authorization/.test(r.headers.get('access-control-allow-headers')), 'préflight création');
    const code2 = encode({ ...BUILD, character_level: 90 });
    r = await api('/api/public/v1/builds', { method: 'POST', body: { code: code2, title: 'From a tool', author: 'Gdefiled' } });
    const made = await r.json();
    assert.strictEqual(r.status, 201, 'créé : 201 ' + JSON.stringify(made));
    assert.strictEqual(r.headers.get('access-control-allow-origin'), '*', 'CORS ouvert');
    assert.ok(/^[A-Za-z0-9]{8}$/.test(made.id) && made.deleteKey && made.created === true, 'id et clé de retrait');
    assert.deepStrictEqual([made.url, made.raw, made.viewer], [`https://tlicompanion.com/b/${made.id}`, `https://tlicompanion.com/b/${made.id}.tob1`, `https://tlicompanion.com/b/${made.id}`], 'adresses');
    assert.strictEqual(await (await fetch(`${base}/b/${made.id}.tob1`, { headers: { 'X-Forwarded-For': '10.1.0.9' } })).text(), code2, 'code brut du lien créé');
    r = await api('/api/public/v1/builds', { method: 'POST', body: { code: code2, title: 'From a tool', author: 'Gdefiled' } });
    let again2 = await r.json();
    assert.ok(r.status === 200 && again2.id === made.id && again2.deleteKey === null && again2.created === false, 'même code : même id, sans clé');
    r = await api('/api/public/v1/builds', { method: 'POST', body: code2, type: 'text/plain' });
    const plain = await r.json();
    assert.ok(r.status === 201 && plain.id !== made.id, 'corps text/plain accepté (sans titre : autre lien)');
    // Lien venu de /v (même code, même titre, même auteur) = même id
    r = await req('/api/v/share', { method: 'POST', body: { code: code2, title: 'From a tool', author: 'Gdefiled' }, ip: '10.1.0.2' });
    assert.strictEqual((await r.json()).id, made.id, 'même logique que /v');
    // Validation stricte, avec une raison
    const bad = async (body, reason, type) => {
      const x = await api('/api/public/v1/builds', { method: 'POST', body, type });
      const j = await x.json();
      assert.ok(x.status === 400 && j.reason === reason && j.error, `${reason} : ${x.status} ${JSON.stringify(j)}`);
    };
    await bad({ code: encode(BUILD, { length: 9 }) }, 'bad-length');
    await bad({ code: encode(BUILD, { junk: Buffer.from('zz') }) }, 'bad-length');
    await bad({ code: encode({ foo: 1 }) }, 'not-a-build');
    await bad({ code: 'hello' }, 'not-tob1');
    await bad({ code: 'TOB1:' + 'A'.repeat(257 * 1024) }, 'too-long');
    await bad({ title: 'x' }, 'no-code');
    await bad('', 'no-code', 'text/plain');
    r = await api('/api/public/v1/builds', { method: 'POST', body: '{nope', ip: '10.1.0.1' });
    assert.strictEqual(r.status, 400, 'JSON invalide');
    assert.strictEqual((await api('/api/public/v1/builds', { method: 'PUT', body: { code: code2 } })).status, 405, 'PUT sur la création : 405');
    assert.strictEqual((await api('/api/public/v1/builds', { method: 'GET' })).status, 200, 'GET : liste publique (test/public-builds.js)');
    // Le lecteur de la visionneuse reste permissif (même code à longueur fausse : accepté sur /v)
    assert.strictEqual((await req('/api/v/share', { method: 'POST', body: { code: encode(BUILD, { length: 9 }) }, ip: '10.1.0.3' })).status, 200, '/v permissif');
    // Limite sans clé : 20 par heure et par IP (même compte que /v)
    let st429 = 0;
    for (let i = 0; i < 21; i++) st429 = (await api('/api/public/v1/builds', { method: 'POST', body: { code: code2, title: 'lim' + i }, ip: '10.1.0.5' })).status;
    assert.strictEqual(st429, 429, 'sans clé : 21e création refusée');
    // Avec une clé d'outil (toute portée) : limite par clé plus haute, nom de l'outil gardé
    {
      const kdb = openDb(path.join(dir, 'tli.db'));
      const sha = (x) => require('crypto').createHash('sha256').update(x).digest('hex');
      kdb.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run('dev1', 'dev', sha('t'), Date.now());
      const ins = kdb.prepare("INSERT INTO api_keys (user_id, tool, url, contact, sends, status, key_hash, created_at, scope) VALUES ('dev1', ?, 'https://x', 'x', 'x', ?, ?, ?, ?)");
      ins.run('TorchOfBuilding', 'active', sha('tlic_' + 'a'.repeat(43)), Date.now(), 'data');
      ins.run('Old tool', 'revoked', sha('tlic_' + 'b'.repeat(43)), Date.now(), 'both');
      kdb.close();
    }
    const KEY = { Authorization: 'Bearer tlic_' + 'a'.repeat(43) };
    for (let i = 0; i < 25; i++) st429 = (await api('/api/public/v1/builds', { method: 'POST', body: { code: code2, title: 'key' + i }, ip: '10.1.0.5', headers: KEY })).status;
    assert.strictEqual(st429, 201, 'avec clé : au-delà de la limite par IP');
    r = await api('/api/public/v1/builds', { method: 'POST', body: { code: code2 }, headers: { Authorization: 'Bearer tlic_' + 'b'.repeat(43) } });
    assert.strictEqual(r.status, 401, 'clé révoquée : 401');
    r = await api('/api/public/v1/builds', { method: 'POST', body: { code: code2 }, headers: { Authorization: 'Bearer nope' } });
    assert.strictEqual(r.status, 401, 'clé fausse : 401');
    {
      const kdb = openDb(path.join(dir, 'tli.db'));
      assert.strictEqual(kdb.prepare("SELECT source FROM build_views WHERE title = 'key0'").get().source, 'TorchOfBuilding', 'nom de l outil gardé');
      assert.strictEqual(kdb.prepare('SELECT source FROM build_views WHERE id = ?').get(made.id).source, '', 'sans clé : pas de source');
      kdb.close();
    }
    // Retirer
    r = await api(`/api/public/v1/builds/${made.id}`, { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'DELETE' } });
    assert.ok(r.status === 204 && /DELETE/.test(r.headers.get('access-control-allow-methods')) && /X-Delete-Key/.test(r.headers.get('access-control-allow-headers')), 'préflight retrait');
    assert.strictEqual((await api(`/api/public/v1/builds/${made.id}`, { method: 'DELETE', body: { deleteKey: 'wrong' } })).status, 404, 'mauvaise clé : 404');
    assert.strictEqual((await api(`/api/public/v1/builds/${made.id}`, { method: 'DELETE' })).status, 400, 'sans clé : 400');
    r = await api(`/api/public/v1/builds/${made.id}`, { method: 'DELETE', body: { deleteKey: made.deleteKey } });
    assert.deepStrictEqual([r.status, (await r.json()).deleted], [200, true], 'retiré');
    assert.strictEqual((await fetch(`${base}/b/${made.id}.tob1`, { headers: { 'X-Forwarded-For': '10.1.0.9' } })).status, 404, 'code brut retiré');
    r = await api(`/api/public/v1/builds/${plain.id}`, { method: 'DELETE', headers: { 'X-Delete-Key': plain.deleteKey } });
    assert.strictEqual(r.status, 200, 'retrait par en-tête X-Delete-Key');
    // GET /api/public/v1/builds/<id> (JSON des partages du TOB) toujours servi par l'API publique
    assert.strictEqual((await fetch(`${base}/api/public/v1/builds/${withCode.id}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).status, 200, 'JSON du TOB inchangé');

    // Identifiants : jamais les mêmes pour les deux sortes de partage.
    const db = openDb(path.join(dir, 'tli.db'));
    const ids = db.prepare('SELECT id FROM build_views UNION ALL SELECT id FROM tob_shares').all().map((x) => x.id);
    assert.strictEqual(new Set(ids).size, ids.length, 'identifiants uniques');
    const cols = db.prepare('PRAGMA table_info(build_views)').all().map((c) => c.name);
    assert.ok(!cols.some((c) => /ip|user/i.test(c)), 'ni IP stockée');
    // Partage anonyme : ni compte qui publie (owner_id), ni créateur (creator_id).
    assert.strictEqual(db.prepare("SELECT COUNT(*) n FROM build_views WHERE owner_id <> '' OR creator_id <> ''").get().n, 0, 'pas de compte gardé au partage anonyme');

    // ---- Rendre public : réservé au créateur du lien (compte ou clé) et aux admins ----
    const sha = (x) => require('crypto').createHash('sha256').update(x).digest('hex');
    const U = {};
    for (const id of ['alice', 'bob', 'bvadmin']) {
      const web = require('crypto').randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, id, sha('tok' + id), Date.now());
      db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
      U[id] = web;
    }
    // Un build par niveau (équipement différent : un build déjà public ne se republie pas).
    const lv = (n) => ({ ...BUILD, character_level: n, pactspirits: [{ name: 'Pact ' + n }] });
    const COOKIE_ORIGIN = 'http://localhost:8099';
    const as = (p, user, { method = 'GET', body, ip = '10.3.0.1' } = {}) => fetch(base + p, {
      method, headers: { 'User-Agent': 'Mozilla/5.0 test', 'X-Forwarded-For': ip, Origin: COOKIE_ORIGIN, ...(user ? { Cookie: `tlic_s=${U[user]}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const pubAs = (id, user, body = {}, ip) => as(`/api/v/${id}/publish`, user, { method: 'POST', body, ip });
    const infoAs = async (id, user) => (await as(`/api/v/${id}`, user)).json();
    const shareAs = async (lvl, user) => (await as('/api/v/share', user, { method: 'POST', body: { code: encode(lv(lvl)) }, ip: '10.3.0.2' })).json();

    // Créé par alice connectée : creator_id gardé, jamais renvoyé.
    const sA = await shareAs(61, 'alice');
    assert.ok(sA.id && sA.key, 'partage connecté : lien et clé');
    assert.strictEqual(db.prepare('SELECT creator_id FROM build_views WHERE id = ?').get(sA.id).creator_id, 'alice', 'créateur gardé');
    let ja = await infoAs(sA.id, 'alice');
    assert.deepStrictEqual([ja.canPublish, ja.public, 'creator_id' in ja, 'creatorId' in ja], [true, false, false, false], 'alice peut publier ; créateur non exposé');
    assert.strictEqual((await infoAs(sA.id, 'bob')).canPublish, false, 'bob ne peut pas publier');
    assert.strictEqual((await infoAs(sA.id, null)).canPublish, false, 'anonyme non plus');
    // Compte connecté renvoyé avec le lien (la page n'appelle pas /api/me, 401 sans compte) : son nom seulement.
    assert.deepStrictEqual(ja.account, { name: db.prepare('SELECT name FROM users WHERE id = ?').get('alice').name }, 'account : le compte connecté');
    assert.strictEqual((await infoAs(sA.id, null)).account, null, 'account : null sans compte');
    // Un autre compte : 403 (même avec une mauvaise clé) ; sans compte : 401.
    assert.strictEqual((await pubAs(sA.id, 'bob')).status, 403, 'autre compte : 403');
    assert.strictEqual((await pubAs(sA.id, 'bob', { key: 'wrong-key-wrong-key' })).status, 403, 'mauvaise clé : 403');
    assert.strictEqual((await pubAs(sA.id, null, { key: sA.key })).status, 401, 'clé sans compte : 401');
    assert.strictEqual((await infoAs(sA.id, 'alice')).public, false, 'toujours privé');
    // Le créateur connecté publie (sans clé).
    r = await pubAs(sA.id, 'alice');
    assert.ok(r.ok && (await r.json()).public === true, 'créateur connecté : publié');
    ja = await infoAs(sA.id, 'alice');
    assert.deepStrictEqual([ja.public, ja.mine, ja.canUnpublish, ja.canPublish], [true, true, true, false], 'public, à alice');
    assert.strictEqual((await pubAs(sA.id, 'bob')).status, 403, 'déjà public : toujours 403 pour un autre compte');
    assert.strictEqual(db.prepare('SELECT owner_id FROM build_views WHERE id = ?').get(sA.id).owner_id, 'alice', 'inchangé');

    // Créé sans compte : la bonne clé permet de publier (le navigateur qui l'a créé, une fois connecté).
    const sK = await shareAs(62, null);
    assert.strictEqual(db.prepare('SELECT creator_id FROM build_views WHERE id = ?').get(sK.id).creator_id, '', 'anonyme : pas de créateur');
    assert.strictEqual((await infoAs(sK.id, 'bob')).canPublish, false, 'sans clé, le serveur ne sait pas');
    assert.strictEqual((await pubAs(sK.id, 'alice')).status, 403, 'sans clé : 403');
    r = await pubAs(sK.id, 'bob', { key: sK.key });
    assert.ok(r.ok, 'bonne clé : publié');
    assert.strictEqual(db.prepare('SELECT owner_id FROM build_views WHERE id = ?').get(sK.id).owner_id, 'bob', 'au nom du compte connecté');
    // Même code partagé ensuite par un compte : même lien, le créateur ne change pas.
    const sK2 = await shareAs(63, null);
    const again3 = await shareAs(63, 'alice');
    assert.ok(again3.id === sK2.id && !again3.key, 'même lien, sans clé');
    assert.strictEqual((await infoAs(sK2.id, 'alice')).canPublish, false, 'le créateur reste le premier');

    // Admin : peut publier n'importe quel lien.
    assert.strictEqual((await infoAs(sK2.id, 'bvadmin')).canPublish, true, 'admin : canPublish');
    assert.ok((await pubAs(sK2.id, 'bvadmin')).ok, 'admin : publié');

    // Lien créé par un outil (clé d'outil) : pas de créateur ; personne ne le publie depuis le site sans sa clé, sauf un admin.
    const t1 = await (await api('/api/public/v1/builds', { method: 'POST', body: { code: encode(lv(64)) }, headers: KEY, ip: '10.3.0.3' })).json();
    assert.ok(t1.id && t1.deleteKey, 'lien d outil');
    let jt = await infoAs(t1.id, 'alice');
    assert.deepStrictEqual([jt.canPublish, jt.byTool], [false, true], 'lien d outil : pas de bouton');
    assert.strictEqual((await pubAs(t1.id, 'alice')).status, 403, 'lien d outil : 403 pour un compte');
    assert.strictEqual((await pubAs(t1.id, 'bob')).status, 403, 'lien d outil : 403 pour un autre');
    assert.strictEqual((await infoAs(t1.id, 'bvadmin')).canPublish, true, 'lien d outil : admin canPublish');
    assert.ok((await pubAs(t1.id, 'bvadmin')).ok, 'lien d outil : admin publie');
    // Ce que la doc propose aux outils : passer la clé de retrait à leur utilisateur, qui publie connecté.
    const t2 = await (await api('/api/public/v1/builds', { method: 'POST', body: { code: encode(lv(65)) }, headers: KEY, ip: '10.3.0.3' })).json();
    assert.ok((await pubAs(t2.id, 'bob', { key: t2.deleteKey })).ok, 'lien d outil : publié avec sa clé');
    // Le POST des outils reste inchangé : public: true refusé.
    r = await api('/api/public/v1/builds', { method: 'POST', body: { code: encode(lv(66)), public: true }, headers: KEY, ip: '10.3.0.3' });
    assert.deepStrictEqual([r.status, (await r.json()).reason], [400, 'public-needs-login'], 'API : public: true toujours refusé');

    // Publié avec la clé, remis en privé par ce compte : il le republie sans la clé (lien d'outil, donc sans créateur).
    const act = (id, what, user) => as(`/api/v/${id}/${what}`, user, { method: 'POST', body: {}, ip: '10.3.0.7' });
    assert.ok((await act(t2.id, 'unpublish', 'bob')).ok, 'lien d outil : remis en privé');
    jt = await infoAs(t2.id, 'bob');
    assert.deepStrictEqual([jt.public, jt.canPublish, jt.isAuthor, jt.canRename, 'last_owner_id' in jt], [false, true, true, true, false], 'celui qui l avait publié peut le republier');
    assert.deepStrictEqual([(await infoAs(t2.id, 'alice')).canPublish, (await act(t2.id, 'publish', 'alice')).status], [false, 403], 'pas un autre compte');
    assert.strictEqual((await infoAs(t2.id, 'bvadmin')).isAuthor, false, 'admin : pas l auteur');
    assert.ok((await act(t2.id, 'publish', 'bob')).ok, 'republié sans clé');
    // Retiré de la liste par un admin : le compte n'est pas gardé.
    assert.ok((await act(t2.id, 'unpublish', 'bvadmin')).ok, 'retiré par un admin');
    assert.strictEqual((await infoAs(t2.id, 'bob')).canPublish, false, 'pas republiable sans la clé');
    assert.ok((await pubAs(t2.id, 'bob', { key: t2.deleteKey })).ok, 'avec la clé, si');

    // ---- Renommer : créateur, clé, compte qui a publié ou admin ----
    const renAs = (id, user, body) => as(`/api/v/${id}/rename`, user, { method: 'POST', body, ip: '10.3.0.4' });
    assert.deepStrictEqual([(await infoAs(sA.id, 'alice')).canRename, (await infoAs(sA.id, 'bob')).canRename, (await infoAs(sA.id, null)).canRename, (await infoAs(sA.id, 'bvadmin')).canRename], [true, false, false, true], 'canRename');
    r = await renAs(sA.id, 'alice', { title: '  My   Rosa build ' });
    assert.deepStrictEqual([r.status, (await r.json()).title], [200, 'My Rosa build'], 'renommé par son créateur, déjà public');
    const listed = async (id) => ((await (await as('/api/v/builds', null)).json()).builds.find((x) => x.id === id) || {}).title;
    assert.strictEqual(await listed(sA.id), 'My Rosa build', 'nouveau titre dans la liste');
    assert.strictEqual((await renAs(sA.id, 'bob', { title: 'x' })).status, 403, 'autre compte : 403');
    assert.strictEqual((await renAs(sA.id, null, { title: 'x' })).status, 403, 'sans compte ni clé : 403');
    assert.strictEqual((await renAs(sA.id, 'alice', {})).status, 400, 'titre absent : 400');
    assert.strictEqual((await renAs('zzzzzzzz', 'alice', { title: 'x' })).status, 404, 'lien inconnu : 404');
    assert.strictEqual((await infoAs(sA.id, null)).title, 'My Rosa build', 'refus : titre inchangé');
    assert.ok((await renAs(sK.id, 'bob', { title: 'Bob' })).ok, 'compte qui a publié, sans clé');
    assert.ok((await renAs(t2.id, null, { title: 'By key', key: t2.deleteKey })).ok, 'clé de retrait, sans compte');
    assert.strictEqual((await (await renAs(sK2.id, 'bvadmin', { title: 'x'.repeat(200) })).json()).title.length, 80, 'admin ; 80 caractères au plus');
    // Le même code avec le nouveau titre redonne ce lien ; avec l'ancien, un nouveau lien.
    const reShare = async (title) => (await (await as('/api/v/share', null, { method: 'POST', body: { code: encode(lv(61)), title }, ip: '10.3.0.5' })).json()).id;
    assert.strictEqual(await reShare('My Rosa build'), sA.id, 'nouveau titre : même lien');
    assert.notStrictEqual(await reShare(''), sA.id, 'ancien titre : autre lien');
    assert.strictEqual((await (await renAs(sA.id, 'alice', { title: '' })).json()).title, '', 'titre vide permis');
    // Titre modifiable en rendant public (editTitle) ; sans editTitle, un titre déjà là reste.
    const pubT = async (lvl, body) => { const x = await (await as('/api/v/share', 'alice', { method: 'POST', body: { code: encode(lv(lvl)), title: 'Rosa: Frost Spike' }, ip: '10.3.0.6' })).json(); assert.ok((await pubAs(x.id, 'alice', body, '10.3.0.6')).ok); return listed(x.id); };
    assert.strictEqual(await pubT(71, { title: 'Frost one shot', editTitle: true }), 'Frost one shot', 'titre changé en publiant');
    assert.strictEqual(await pubT(72, { title: 'ignored' }), 'Rosa: Frost Spike', 'sans editTitle : gardé');
    assert.strictEqual(await pubT(73, { title: '' }), 'Rosa: Frost Spike', 'ancienne page : gardé');

    // Même code et même titre que le lien d'un autre : own donne un lien à soi, publiable.
    const twin = async (user, body) => (await as('/api/v/share', user, { method: 'POST', body: { code: encode({ ...BUILD, character_level: 77 }), title: 'Twin', ...body }, ip: '10.3.0.11' })).json();
    const tw1 = await twin('alice'), tw2 = await twin('bob', { own: true });
    assert.ok(tw2.id !== tw1.id && tw2.key, 'own : son propre lien');
    assert.strictEqual((await twin('bob', { own: true })).id, tw2.id, 'own : une seule fois');
    assert.deepStrictEqual([(await twin('bob')).id, (await twin(null, { own: true })).id], [tw1.id, tw1.id], 'sinon, ou sans compte : le premier lien');
    // Pas de copie d'un build déjà public, même avec un autre titre ou d'autres notes ; l'auteur du premier lien, si.
    assert.strictEqual((await pubAs(tw1.id, 'alice')).status, 200, 'alice publie');
    r = await pubAs(tw2.id, 'bob');
    j = await r.json();
    assert.deepStrictEqual([r.status, j.reason, j.error.endsWith('/b/' + tw1.id)], [409, 'already-public', true], 'copie refusée');
    const tw3 = await twin('bob', { code: encode({ ...BUILD, character_level: 78, notes: { summary: 'mine' } }), title: 'Mine' });
    assert.strictEqual((await pubAs(tw3.id, 'bob')).status, 409, 'autre titre et autres notes : refusée aussi');
    const other = await twin('bob', { code: encode({ ...BUILD, pactspirits: [{ name: 'Other' }] }), title: 'Twin' });
    assert.strictEqual((await pubAs(other.id, 'bob')).status, 200, 'même titre, autre build : publié');
    r = await as(`/api/v/${other.id}/version`, 'bob', { method: 'POST', body: { code: encode({ ...BUILD, character_level: 79 }) }, ip: '10.3.0.11' });
    assert.strictEqual(r.status, 409, 'un build public ne devient pas une copie');
    await as(`/api/v/${tw1.id}/unpublish`, 'alice', { method: 'POST', body: {}, ip: '10.3.0.11' });
    assert.strictEqual((await pubAs(tw2.id, 'bob')).status, 200, 'le premier n est plus public');
    assert.strictEqual((await pubAs(tw1.id, 'alice')).status, 200, 'le premier lien reste publiable par son auteur');

    // ---- Snapshots de TorchOfBuilding, dans le code (snapshots.js) ----
    {
      const SN = require('../server/public/snapshots');
      const d1 = { character_level: 62, hero: 'X', items: [{ slot: 'Helmet', name: 'Old Hat', lines: [] }], pactspirits: [{ name: 'A' }, { name: 'B' }], 'a/b': 1 };
      const list = [
        { name: 'Day 1', note: '<b>x</b>', date: '2027-01-01', level: 62, dps: 1000, build: d1 },
        { name: 'Day 2', date: 'hier', patch: [{ op: 'replace', path: '/items/0/name', value: 'New Hat' }, { op: 'remove', path: '/pactspirits/0' }, { op: 'add', path: '/pactspirits/-', value: { name: 'C' } }, { op: 'remove', path: '/a~1b' }] },
        { name: 'Day 3', patch: [{ op: 'move', from: '/hero', path: '/x' }] },
        { name: 'Day 4', patch: [] },
        { name: 'Day 5', build: d1 },
      ];
      const r = SN.read({ ...d1, versions: list });
      assert.deepStrictEqual(r.map((x) => [x.n, x.name, x.date, x.level, x.dps, !!x.build]), [[1, 'Day 1', '2027-01-01', 62, 1000, true], [2, 'Day 2', '', null, null, true], [3, 'Day 3', '', null, null, false], [4, 'Day 4', '', null, null, false], [5, 'Day 5', '', null, null, true]], 'snapshots lus, illisibles jusqu au prochain build entier');
      assert.deepStrictEqual(SN.diff(r[0].build, r[1].build), { gear: [['Helmet', 'Old Hat', 'New Hat']], pacts: { add: ['C'], del: ['A'] } }, 'ce qui change entre deux snapshots');
      assert.ok(!('a/b' in r[1].build) && d1['a/b'] === 1 && d1.items[0].name === 'Old Hat', 'chemin échappé, build d origine intact');
      assert.strictEqual(SN.read({ loadouts: { active: 0, list: [{ name: 'A' }, { name: 'B', parts: { versions: list } }] } }).length, 5, 'liste restée dans une variante');
      assert.deepStrictEqual([SN.read({}), SN.read({ versions: 'x' }), SN.read({ versions: [null] })[0].build], [[], [], null], 'rien ou abîmé');
      assert.throws(() => SN.applyPatch({}, [{ op: 'add', path: '/__proto__/polluted', value: 1 }]));
      assert.throws(() => SN.applyPatch({ a: [1] }, [{ op: 'replace', path: '/a/1', value: 1 }]));
      assert.strictEqual({}.polluted, undefined);
    }
    // ---- Versions ----
    const V1 = { ...BUILD, character_level: 81, items: [{ name: 'Old Hat', slot: 'Helmet', lines: ['+1 x'] }, { name: 'Same Belt', slot: 'Belt', lines: ['+1 x'] }], inventory: undefined, equipped: undefined, pactspirits: [{ name: 'A' }, { name: 'B' }] };
    const V2 = { ...V1, character_level: 90, items: [{ name: 'New Hat', slot: 'Helmet', lines: ['+1 x'] }, { name: 'Same Belt', slot: 'Belt', lines: ['+9 x'] }], pactspirits: [{ name: 'A' }, { name: 'C' }] };
    const V3 = { ...V2, character_level: 95 };
    const vb = await (await as('/api/v/share', 'alice', { method: 'POST', body: { code: encode(V1), title: 'Versions' }, ip: '10.3.0.8' })).json();
    const ver = (id, user, body, what = 'version') => as(`/api/v/${id}/${what}`, user, { method: 'POST', body, ip: '10.3.0.8' });
    ja = await infoAs(vb.id, 'alice');
    assert.deepStrictEqual([ja.version, ja.latest, ja.versions, ja.canUpdate, (await infoAs(vb.id, 'bvadmin')).canUpdate, (await infoAs(vb.id, 'bob')).canUpdate], [1, 1, [], true, false, false], 'jamais mis à jour');
    assert.ok((await pubAs(vb.id, 'alice')).ok);
    assert.deepStrictEqual([(await ver(vb.id, 'bob', { code: encode(V2) })).status, (await ver(vb.id, null, { code: encode(V2) })).status, (await ver(vb.id, 'bvadmin', { code: encode(V2) })).status], [403, 403, 403], 'auteur seulement');
    r = await ver(vb.id, 'alice', { code: encode(V1) });
    assert.deepStrictEqual([r.status, (await r.json()).reason], [409, 'same-code'], 'même code');
    assert.strictEqual((await ver(vb.id, 'alice', { code: 'TOB1:xx' })).status, 400, 'code illisible');
    r = await ver(vb.id, 'alice', { code: encode(V2), note: ' New   hat ' });
    assert.deepStrictEqual(await r.json(), { id: vb.id, version: 2, versions: 2 }, 'version 2');
    assert.ok((await ver(vb.id, null, { code: encode(V3), key: vb.key })).ok, 'version 3, avec la clé');
    ja = await infoAs(vb.id, null);
    assert.deepStrictEqual([ja.public, ja.code === encode(V3), ja.versions.map((x) => [x.n, x.level, x.note])], [true, true, [[3, 95, ''], [2, 90, 'New hat'], [1, 81, '']]], 'historique, lien à jour et toujours public');
    assert.deepStrictEqual(ja.versions[1].changes, { gear: [['Helmet', 'Old Hat', 'New Hat']], stats: ['Same Belt'], pacts: { add: ['C'], del: ['B'] } }, 'ce qui a changé');
    assert.strictEqual(((await (await as('/api/v/builds', null)).json()).builds.find((x) => x.id === vb.id) || {}).level, 95, 'liste à jour');
    const old1 = await (await as(`/api/v/${vb.id}?v=1`, null)).json();
    assert.deepStrictEqual([old1.version, old1.latest, old1.code === encode(V1)], [1, 3, true], '?v=1');
    assert.strictEqual((await as(`/api/v/${vb.id}?v=9`, null)).status, 404, 'version inconnue');
    assert.deepStrictEqual([await (await as(`/b/${vb.id}.tob1`, null)).text() === encode(V3), await (await as(`/b/${vb.id}.tob1?v=2`, null)).text() === encode(V2), (await as(`/b/${vb.id}.tob1?v=9`, null)).status], [true, true, 404], 'code brut');
    assert.strictEqual((await ver(vb.id, 'alice', { n: 3 }, 'version/delete')).status, 409, 'pas la version actuelle');
    assert.strictEqual((await ver(vb.id, 'bob', { n: 2 }, 'version/delete')).status, 403, 'suppression : auteur seulement');
    assert.ok((await ver(vb.id, 'alice', { n: 2 }, 'version/delete')).ok, 'version 2 supprimée');
    ja = await infoAs(vb.id, null);
    assert.deepStrictEqual([ja.versions.map((x) => x.n), ja.versions[0].changes.gear], [[3, 1], [['Helmet', 'Old Hat', 'New Hat']]], 'la suivante se compare à celle d avant');
    // Outils : même lien, avec la clé de retrait.
    const apiVer = (body, key) => api(`/api/public/v1/builds/${vb.id}/versions`, { method: 'POST', body, headers: key ? { 'X-Delete-Key': key } : {}, ip: '10.3.0.9' });
    assert.deepStrictEqual([(await apiVer({ code: encode(V2) })).status, (await apiVer({ code: encode(V2) }, 'nope')).status], [400, 403], 'outil : clé demandée');
    r = await apiVer({ code: encode(V2), note: 'tool' }, vb.key);
    assert.deepStrictEqual([r.status, (await r.json()).version], [201, 4], 'outil : version 4');
    assert.ok((await ver(vb.id, null, { key: vb.key }, 'delete')).ok, 'lien retiré');
    assert.strictEqual(db.prepare('SELECT COUNT(*) c FROM build_versions WHERE build_id = ?').get(vb.id).c, 0, 'ses versions aussi');

    // Retrait comme avant : rendre privé (compte qui a publié ou admin), retirer le lien avec sa clé.
    assert.strictEqual((await as(`/api/v/${sA.id}/unpublish`, 'bob', { method: 'POST', body: {} })).status, 403, 'privé : 403 pour un autre compte');
    assert.ok((await as(`/api/v/${sA.id}/unpublish`, 'alice', { method: 'POST', body: {} })).ok, 'privé : alice');
    assert.strictEqual((await infoAs(sA.id, 'alice')).canPublish, true, 'à nouveau publiable par son créateur');
    assert.ok((await as(`/api/v/${sK.id}/unpublish`, 'bvadmin', { method: 'POST', body: {} })).ok, 'privé : admin');
    assert.ok((await req(`/api/v/${sK2.id}/delete`, { method: 'POST', body: { key: 'nope' } })).status === 404, 'retrait : mauvaise clé');
    assert.ok((await api(`/api/public/v1/builds/${t2.id}`, { method: 'DELETE', headers: { 'X-Delete-Key': t2.deleteKey }, ip: '10.3.0.3' })).ok, 'retrait d un lien public d outil avec sa clé');
    assert.strictEqual((await req(`/api/v/${t2.id}`, { origin: null })).status, 404, 'retiré');
    r = await req(`/api/v/${sK.id}/delete`, { method: 'POST', body: { key: sK.key }, ip: '10.3.0.4' });
    assert.ok(r.ok, 'retrait /v avec sa clé');
    db.close();
    console.log('build-view : OK');
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
