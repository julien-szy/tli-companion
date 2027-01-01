// Fiches fusionnées de /data : /api/data/v1/entities (une page par chose du jeu, toutes ses lignes réunies).
// Lance le serveur sur une petite graine : une compétence, ses dégâts (deux lignes du même nom), un soutien noble
// et un légendaire.
const assert = require('assert');
const { tmpDir, cleanup } = require('./_tmp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn } = require('child_process');

(async () => {
  const dir = tmpDir('tli-entities-');
  const seedDir = path.join(dir, 'seed');
  const port = 26000 + Math.floor(Math.random() * 2000);
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const lv = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const NAMES = {
    notice: 'Names: (c) XD Inc., NOT CC0',
    tables: {
      'skill-stones': { 10: { en: 'Bolt', ru: 'Молния', icon: '/i/bolt.webp' } },
      // Un vrai nom de soutien : ses stats de base viennent de server/public/skillprog (champ « stats »).
      // Médium d'activation : carte à paliers (tier) sans niveau en jeu, sa fiche skillprog ne doit pas donner de niveau.
      supports: { 11: { en: 'Acuteness Focus: Dull Pain (Noble)' }, 12: { en: 'Activation Medium: Preparation' } },
      // Nœud d'arbre inactif (colonne 8, drapeau de scripts/datahub-talents.js) et deux tablettes de dieu (nom + forme).
      talents: { 61080400: { en: 'Micro Talent' } },
      slates: { 260001: { en: "Goddess of Hunting's Divinity", sub: 'Z1' }, 260006: { en: "Goddess of Hunting's Divinity", sub: 'T1' } },
      'skill-damage': { 7: { en: 'Bolt' }, 8: { en: 'Bolt' } },
      legendaries: { 5: { en: 'Ring of Test', sub: 'Ring · Ring' } },
      'hero-traits': { 310001: { en: 'Anger', sub: 'Anger · Lv 1' }, 600011: { en: 'Ammo Expert', sub: 'Ranger of Glory · Lv 45' } },
    },
    texts: {}, stats: {},
    tags: { 1: { en: 'Spell' }, 2: { en: 'Lightning' } },
    skills: {
      10: { kind: 'active', tags: [1, 2], alts: ['11'] },
      11: { kind: 'noble', tags: [1], alts: ['10'] },
      12: { kind: 'activation', tags: [] },
    },
  };
  const tables = [
    { id: 'skill-stones', title: 'Skills', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'x' }, rows: [{ id: '10', data: { id: 10 } }] },
    { id: 'supports', title: 'Supports', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'x' }, rows: [{ id: '11', data: { id: 11 } }, { id: '12', data: { id: 12 } }] },
    { id: 'talents', title: 'Talents', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', file: 'x' }, rows: [
      { id: '61080400', data: { id: 61080400, tree: 61, god: 6, maxPoints: 3, gate: 21, requires: [], affixes: [], inactive: true, inactiveReason: 'Tree column 8-9' } },
    ] },
    { id: 'slates', title: 'Divinity slates', kind: 'measured', ref: { source: 'tlicompanion-derived', file: 'x' }, rows: [
      { id: '260001', data: { id: 260001, kind: 'god', god: 2, shape: 'Z1' } }, { id: '260006', data: { id: 260006, kind: 'god', god: 2, shape: 'T1' } },
      { id: '394001', data: { id: 394001, kind: 'nether', type: 'judgment', retired: true, notes: ['retired'] } },
    ] },
    { id: 'skill-damage', title: 'Skill damage', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', file: 'x' }, rows: [
      // Une « partie 1 » avec la fourchette de dégâts par niveau, et une « partie 2 » qui la répète : une seule courbe.
      { id: '7', data: { levels: lv(25, (l) => ({ level: l, effectiveness: 100 + l, parts: [[{ kind: 1, attributes: [5108], values: [l, l * 10] }]] })) } },
      { id: '8', data: { levels: lv(25, (l) => ({ level: l, effectiveness: 100 + l, parts: [[{ kind: 1, attributes: [5108], values: [l, l * 10] }]] })) } },
    ] },
    { id: 'legendaries', title: 'Legendaries', kind: 'game-file', ref: { source: 'tlicompanion-game-log', file: 'x' }, rows: [{ id: '5', data: { id: 5 } }] },
    { id: 'hero-traits', title: 'Hero traits', kind: 'measured', ref: { source: 'shef1k-tli-dps-calc', file: 'x' }, rows: [{ id: '310001', data: { id: 310001, tree: 1001, unlockLevel: 1, requires: [], base: [], levels: [] } }, { id: '600011', data: { id: 600011, tree: 6001, unlockLevel: 45, requires: [], base: [], levels: [] } }] },
  ];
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
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 100 && !/TLI Companion server sur/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(/TLI Companion server sur/.test(log), 'serveur démarré\n' + log);
    const get = async (p, status = 200) => {
      const r = await fetch(base + p);
      const j = await r.json();
      assert.strictEqual(r.status, status, `${p} : ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
      return j;
    };

    // Les genres, avec leur nombre.
    const k = await get('/api/data/v1/entities?lang=fr');
    const kinds = Object.fromEntries((k.kinds || k).map((x) => [x.id, x]));
    assert.strictEqual(kinds.skill.count, 3, 'trois compétences');
    assert.strictEqual(kinds.legendary.count, 1, 'un légendaire');
    assert.strictEqual(kinds.skill.title, 'Compétences');

    // La liste des compétences : cartes, types et tags avec leur nombre.
    const l = await get('/api/data/v1/entities/skill?lang=en');
    assert.strictEqual(l.total, 3);
    assert.deepStrictEqual(l.items.map((c) => c.id), ['10', '11', '12'], 'actives avant les soutiens');
    assert.strictEqual(l.items[0].name, 'Bolt');
    assert.deepStrictEqual(l.items[0].tags, ['Spell', 'Lightning']);
    assert.ok(l.items[0].stat, 'valeur phare au niveau 20');
    assert.ok(l.types.some((t) => t.id === 'noble' && t.count === 1));
    assert.strictEqual((await get('/api/data/v1/entities/skill?type=noble')).items[0].id, '11');
    assert.strictEqual((await get('/api/data/v1/entities/skill?tag=2')).total, 1, 'filtre par tag');
    await get('/api/data/v1/entities/nope', 404);

    // Recherche dans toutes les fiches, dans toutes les langues.
    const s = await get('/api/data/v1/entities/search?q=' + encodeURIComponent('молния'));
    assert.strictEqual(s.results[0].id, '10');
    assert.strictEqual((await get('/api/data/v1/entities/search?q=ring')).results[0].kind, 'legendary');

    // Une compétence : ses deux lignes de dégâts réunies en une courbe, niveaux 1 à 20, avec leurs sources.
    const e = await get('/api/data/v1/entities/skill/10?lang=en');
    assert.strictEqual(e.name, 'Bolt');
    assert.strictEqual(e.levels.max, 20);
    const dmg = e.levels.series.filter((x) => x.key === 'dmg');
    assert.strictEqual(dmg.length, 1, 'pas de « partie 2 » en double');
    assert.strictEqual(dmg[0].values.length, 20, 'plafonné au niveau 20');
    assert.deepStrictEqual(dmg[0].values[19], [20, 200]);
    assert.strictEqual(dmg[0].element, 'Lightning');
    assert.deepStrictEqual(dmg[0].sources.map((x) => x.row).sort(), ['7', '8']);
    assert.ok(dmg[0].sources.every((x) => x.kind === 'measured' && x.path.includes('#')));
    assert.ok(e.levels.series.some((x) => x.key === 'eff' && x.values[0] === 101), 'efficacité');
    assert.ok(e.links.some((g) => g.id === 'specials' && g.items[0].id === '11'), 'ses soutiens dédiés');
    assert.ok(e.rows.some((r) => r.table === 'skill-damage'), 'lignes brutes');
    assert.strictEqual(e.api.self, '/api/data/v1/entities/skill/10');
    assert.match(e.namesNotice, /NOT CC0/);
    // Le soutien noble renvoie vers sa compétence.
    const sup = await get('/api/data/v1/entities/skill/11');
    assert.ok(sup.links.some((g) => g.id === 'parent' && g.items[0].id === '10'), 'compétence soutenue');
    // Stats de base (carte du jeu) : multiplicateur de mana du soutien, au niveau de sa carte ; tags avec leur clé anglaise.
    assert.ok(sup.stats && sup.stats.items.some((x) => x.key === 'manaMultiplier' && x.value === '110%' && x.num === 110), 'multiplicateur de mana');
    assert.strictEqual(sup.stats.level, 5);
    // Médium d'activation (carte à paliers) : stats de base sans niveau, ni « au niveau 20 ».
    const med = await get('/api/data/v1/entities/skill/12?lang=en');
    assert.ok(med.stats && med.stats.items.some((x) => x.key === 'manaMultiplier'), 'stats du médium');
    assert.strictEqual(med.stats.level, null, 'pas de niveau pour une carte à paliers');
    assert.strictEqual(med.stats.levelNote, null);
    assert.ok(!JSON.stringify(med).includes('at level 20'));
    // Talent inactif : drapeau dans la fiche (libellé, raison en fait), pas de renvoi vers l'arbre.
    const ti = await get('/api/data/v1/entities/talent/61080400?lang=en');
    assert.strictEqual(ti.inactive.label, 'Inactive · not in game');
    assert.ok(ti.facts.some((f) => f.key === 'inactive'));
    assert.ok(!ti.pageRedirect);
    assert.strictEqual((await get('/api/data/v1/tables/talents/rows/61080400')).data.inactive, true);
    // Recherche par nom + forme (« hunting t1 ») : tous les mots, nom ou sous-titre.
    const sl = await get('/api/data/v1/search?q=' + encodeURIComponent('hunting t1'));
    assert.deepStrictEqual(sl.results.filter((r) => r.table === 'slates').map((r) => r.id), ['260006']);
    assert.deepStrictEqual((await get('/api/data/v1/search?q=t1')).results.filter((r) => r.table === 'slates').map((r) => r.id), ['260006']);
    assert.strictEqual((await get('/api/data/v1/tables/slates/rows/394001')).data.retired, true);
    assert.ok(!sup.facts.some((f) => f.key === 'mana'), 'pas de multiplicateur en double dans les faits');
    assert.ok(!e.stats, 'pas de stats sans fiche skillprog');
    assert.deepStrictEqual(e.tags.map((t) => t.key), ['spell', 'lightning']);
    assert.strictEqual((await get('/api/data/v1/entities/skill/11?lang=fr')).stats.items[0].label, 'Multiplicateur de mana');
    await get('/api/data/v1/entities/skill/999', 404);

    // Une ligne brute dit à quelle fiche elle appartient.
    const row = await get('/api/data/v1/tables/skill-damage/rows/8');
    assert.deepStrictEqual({ kind: row.entity.kind, id: row.entity.id }, { kind: 'skill', id: '10' });
    assert.strictEqual(row.entity.url, '/api/data/v1/entities/skill/10');

    // Systèmes du jeu : le guide vient de la table « system » (corrigeable par proposition), textes SS14 à jour.
    const craft = await get('/api/data/v1/entities/system/Craft');
    assert.deepStrictEqual([craft.description.editable.table, craft.description.editable.row], ['system', 'Craft'], 'guide modifiable');
    const craftTxt = craft.description.blocks.join('\n');
    assert.ok(/Truth Fossils can be used to re-roll/.test(craftTxt) && !/Truth Embers/.test(craftTxt), 'Truth Fossil, pas Truth Embers');
    assert.deepStrictEqual(craft.rows.map((r) => [r.table, r.row || r.id]), [['system', 'Craft']], 'ligne source : table system');
    // Fine Ember (200003) et sa version liée (201003) : chacun son lien.
    assert.deepStrictEqual([craft.system.goodsLinks.Fine_Ember, craft.system.goodsBound.Fine_Ember], ['200003', '201003']);
    assert.deepStrictEqual([craft.system.goodsLinks.Precious_Ember, craft.system.goodsBound.Precious_Ember], ['200028', '201028']);
    assert.strictEqual(craft.system.boundLabel, 'Bound');
    const nk = (await get('/api/data/v1/entities/system/Nether_Kings_Divinity')).description.blocks.join('\n');
    assert.ok(/links between Divinities have 40% increased affix effect; -30% effect for its own Brand Talents/.test(nk), 'Judgment SS14');
    assert.ok(/projected at 12% strength/.test(nk), 'Contamination SS14');
    assert.ok(/Corroded once \(except First Aember/.test((await get('/api/data/v1/entities/system/Corrosion')).description.blocks.join('\n')), 'exception First Aember');
    const sysT = await get('/api/data/v1/tables/system/rows/Craft');
    assert.ok(Array.isArray(sysT.data.text) && sysT.data.title === 'Craft', 'ligne brute { title, text }');
    assert.ok(!(await get('/api/data/v1/tables/system?limit=50')).rows.some((r) => r.id === 'Tip'), 'Tip n est pas un système');

    // ---------- Traductions des joueurs : proposées sur la fiche, relues, une ligne par langue ----------
    {
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(path.join(dir, 'tli.db'));
      const U = {};
      for (const name of ['admin', 'val', 'bob']) {
        const id = crypto.randomUUID();
        const web = crypto.randomBytes(32).toString('base64url');
        db.prepare('INSERT INTO users (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, sha(crypto.randomBytes(8).toString('hex')), Date.now());
        db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(sha(web), id, 'web', Date.now(), Date.now() + 86400000);
        U[name] = { id, h: { Cookie: `tlic_s=${web}` } };
      }
      db.close();
      fs.writeFileSync(path.join(dir, 'tob-access.json'), JSON.stringify({ userIds: [U.admin.id], adminIds: [U.admin.id] }));
      const call = async (m, p, u, body, status = 200) => {
        const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 test', Origin: 'http://localhost:8099', ...(u ? u.h : {}) }, body: body && JSON.stringify(body) });
        const j = await r.json();
        assert.strictEqual(r.status, status, `${m} ${p} : ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
        return j;
      };
      await call('PUT', '/api/datahub/validators', U.admin, { add: 'val' });
      const tr = (kind, id, lang) => call('GET', `/api/datahub/translate?kind=${kind}&id=${id}&lang=${lang}`);
      const send = (u, lang, kind, id, items, status) => call('POST', '/api/datahub/translate', u, { lang, kind, id, items }, status);
      const accept = (p) => call('POST', '/api/datahub/decide', U.val, { proposalId: p.id, decision: 'accept' });
      const fr = await tr('skill', 10, 'fr');
      assert.deepStrictEqual(fr.items.filter((x) => x.field !== 'text').map((x) => [x.key, x.text]), [['fr:name:Bolt', ''], ['fr:name:Spell', ''], ['fr:name:Lightning', '']]);
      assert.ok(!(await tr('skill', 10, 'ru')).items.some((x) => x.field === 'name'), 'nom russe officiel : pas à traduire');
      await call('GET', '/api/datahub/translate?kind=skill&id=10&lang=de', null, undefined, 400);
      await send(null, 'fr', 'skill', '10', [{ key: 'fr:name:Bolt', text: 'Éclair' }], 401);
      await send(U.bob, 'ru', 'skill', '10', [{ key: 'ru:name:Bolt', text: 'x' }], 400);
      await send(U.bob, 'fr', 'skill', '10', [{ key: 'fr:name:Bolt', text: '  ' }], 400);
      await call('POST', '/api/datahub/proposals', U.bob, { table: 'translations', kind: 'measured', source: 'abc', reason: 'abcdef', row: 'fr:name:Bolt', path: [], value: { en: 'Bolt', text: 'x' } }, 400);
      const before = await get('/api/data/v1/entities/skill?lang=fr');
      const p1 = await send(U.bob, 'fr', 'skill', '10', [{ key: 'fr:name:Bolt', text: ' Éclair ' }, { key: 'fr:name:Spell', text: 'Sort' }]);
      assert.strictEqual((await tr('skill', 10, 'fr')).items[0].pending, true, 'en attente');
      assert.strictEqual((await get('/api/data/v1/entities/skill/10?lang=fr')).name, 'Bolt', 'rien avant la validation');
      const seen = (await call('GET', `/api/datahub/proposals/${p1.id}`, U.val)).changes[0];
      assert.deepStrictEqual([seen.rowLabel, seen.new], ['French: name "Bolt"', { en: 'Bolt', text: 'Éclair' }], 'le validateur voit la langue et l anglais');
      await accept(p1);
      const f = await get('/api/data/v1/entities/skill/10?lang=fr');
      assert.deepStrictEqual([f.name, f.names.en, f.names.fr, f.names.ru, f.tags[0].name], ['Éclair', 'Bolt', 'Éclair', 'Молния', 'Sort']);
      assert.strictEqual((await get('/api/data/v1/entities/skill/10?lang=en')).name, 'Bolt');
      const after = await get('/api/data/v1/entities/skill?lang=fr');
      assert.deepStrictEqual([after.items[0].name, after.items[0].en], ['Éclair', 'Bolt'], 'liste : l anglais à côté');
      assert.ok(before.untranslated === 3 && after.untranslated <= 3 && (await get('/api/data/v1/entities/skill?lang=fr&tr=1')).total === after.untranslated, 'filtre « pas traduit »');
      assert.strictEqual((await get('/api/data/v1/entities/skill?lang=en')).untranslated, undefined);
      assert.strictEqual((await get('/api/data/v1/entities/search?q=' + encodeURIComponent('éclair'))).results[0].id, '10', 'recherche par le nom traduit');
      // Textes : le russe n'efface pas le français, et un texte dont l'anglais a changé n'est plus montré.
      const en0 = (await tr('system', 'Craft', 'fr')).items.find((x) => x.field === 'text').en;
      await accept(await send(U.bob, 'fr', 'system', 'Craft', [{ key: 'fr:system:Craft', text: 'Titre :\n\nTexte' }]));
      await accept(await send(U.bob, 'ru', 'system', 'Craft', [{ key: 'ru:system:Craft', text: 'Текст' }]));
      const sf = await get('/api/data/v1/entities/system/Craft?lang=fr');
      assert.deepStrictEqual([sf.description.blocks, sf.description.translated], [['Titre :', 'Texte'], true]);
      assert.deepStrictEqual((await get('/api/data/v1/entities/system/Craft?lang=ru')).description.blocks, ['Текст']);
      assert.strictEqual((await get('/api/data/v1/entities/system/Craft?lang=en')).description.blocks.join('\n\n'), en0);
      const line = (await get('/api/data/v1/tables/system/rows/Craft')).data.text[0];
      await accept(await call('POST', '/api/datahub/proposals', U.bob, { table: 'system', kind: 'measured', source: 'Seen in game', reason: 'Wording changed', row: 'Craft', path: ['text', 0], value: line + ' Changed.' }));
      const old = (await tr('system', 'Craft', 'fr')).items.find((x) => x.field === 'text');
      assert.deepStrictEqual([old.outdated, old.text], [true, 'Titre :\n\nTexte'], 'anglais changé : à refaire, ancien texte gardé');
      assert.ok(!(await get('/api/data/v1/entities/system/Craft?lang=fr')).description.translated);
    }

    // Images : adresses de notre site seulement, l'ancienne adresse répond encore.
    const gone = await fetch(base + '/image/UI/Nope_Icon.webp', { redirect: 'manual' });
    assert.strictEqual(gone.status, 404, 'image absente : pas de renvoi vers un autre site');
    assert.match((await fetch(base + '/data')).headers.get('content-security-policy') || '', /img-src 'self' data:;.*script-src 'self'/, 'images : ce site seulement');
    for (const p of ['/api/data/v1/entities/system/Craft', '/api/data/v1/entities/goods?limit=100', '/api/data/v1/entities/hero-trait?limit=100', '/data', '/data?k=goods', '/builddata.json', '/heroes.json', '/tob-icons.json', '/geardata.json', '/voidchart.json', '/extra_icons.json', '/systems/Tip.json', '/systems/Craft.json', '/tlidb-sections/Craft.json', '/pactprog/index.json', '/common.js', '/data.js', '/viewer.js', '/trees.js', '/pbuilds.js']) {
      const r = await fetch(base + p);
      assert.ok(r.status === 200 || p.startsWith('/pactprog'), `${p} : ${r.status}`);
      assert.ok(!/tlidb/i.test(await r.text()), `${p} : aucune adresse tlidb`);
    }

    // La page /data elle-même : pas de script en ligne (CSP script-src 'self').
    const html = await (await fetch(base + '/data')).text();
    assert.ok(!/<script>(?!\s*<\/script>)|<script(?![^>]*\bsrc=)[^>]*>\s*\S/.test(html), 'pas de script en ligne');
    assert.ok(!/\son[a-z]+=/.test(html), 'pas de gestionnaire en ligne');
    // Accueil : les mêmes fiches dans la page servie et dans l'API, liens vers /data seulement, rien d'indéfini.
    const hd = await (await fetch(base + '/api/datahub/home', { headers: { 'User-Agent': 'Mozilla/5.0 test' } })).json(); // route du site, pas de l API publique
    assert.ok(hd.kinds.length && Array.isArray(hd.legendary) && Array.isArray(hd.skill) && Array.isArray(hd.cats.goods), 'données de l accueil');
    const DataHome = require('../server/public/data-home');
    assert.ok(html.includes(DataHome.render(hd)), 'même HTML côté serveur et dans la page');
    assert.ok(!/undefined|\[object/.test(DataHome.render(hd)), 'rien d indéfini');
    const fake = DataHome.render({ kinds: [], heroes: [{ name: '<b>', title: '', portrait: '/a"b', tree: 1 }], legendary: [{ id: 1, name: 'X', icon: '/x', sub: '', lines: ['+(4320–5184) Gear Armor', "Magnus' +16% Strength"] }], skill: [], gods: [], pacts: [], cats: {}, systems: [] });
    assert.ok(fake.includes('&lt;b&gt;') && fake.includes('/a&quot;b') && fake.includes('<b>+(4320–5184)</b> Gear Armor') && fake.includes('Magnus&#39; <b>+16%</b>'), 'textes échappés, nombres en gras');
    // Menu de gauche : cinq groupes, chaque entrée ouvre une liste qui a bien ce nombre de fiches.
    const UA = { headers: { 'User-Agent': 'Mozilla/5.0 test' } };
    const navd = await (await fetch(base + '/api/datahub/nav', UA)).json();
    assert.deepStrictEqual(navd.groups.map((g) => g.id), ['hero', 'skill', 'gear', 'goods', 'system']);
    for (const x of navd.groups.flatMap((g) => g.items)) {
      if (x.id || x.kind === 'hero-trait') continue;
      const l = await (await fetch(`${base}/api/data/v1/entities/${x.kind}?limit=1${x.cat ? '&cat=' + x.cat : ''}${x.type ? '&type=' + x.type : ''}`)).json();
      assert.strictEqual(l.total, x.count, `menu ${x.kind} ${x.cat || x.type || ''}`);
    }
    // lines=1 : le texte des cartes ; sans lui, la réponse publique ne change pas.
    const legL = await (await fetch(base + '/api/data/v1/entities/legendary?lines=1')).json();
    const gL = await (await fetch(base + '/api/data/v1/entities/goods?cat=prism&lines=1')).json();
    assert.ok(gL.items.length && gL.items.some((c) => c.lines.length), 'effets des prismes');
    assert.ok(legL.items.length && legL.items.every((c) => Array.isArray(c.lines) && c.slot), 'effets et emplacement des légendaires');
    assert.ok(!('lines' in (await (await fetch(base + '/api/data/v1/entities/legendary')).json()).items[0]), 'pas de texte sans lines=1');
    assert.strictEqual(legL.slots.reduce((n, x) => n + x.count, 0), legL.total, 'chaque légendaire a un emplacement');
    const bySlot = await (await fetch(`${base}/api/data/v1/entities/legendary?slot=${legL.slots[0].id}`)).json();
    assert.strictEqual(bySlot.total, legL.slots[0].count, 'filtre par emplacement');
    const word = gL.items.flatMap((c) => c.lines).join(' ').match(/[A-Za-z]{7,}/)[0].toLowerCase();
    assert.ok((await (await fetch(`${base}/api/data/v1/entities/goods?cat=prism&lines=1&q=${word}`)).json()).total > 0, 'recherche dans les effets');
    // Traits de héros : leur texte lisible par palier, dans la fiche et (tiers=1) dans la liste.
    const trAll = (await (await fetch(base + '/api/data/v1/entities/hero-trait?tiers=1')).json()).items;
    const trL = trAll.filter((c) => c.id === '600011');
    const trB = trAll.find((c) => c.id === '310001');
    assert.ok(trB.baseTrait && trB.unlockLevel === 1 && trB.maxLevel === 5 && trB.tiers[4].level === 5 && trB.tiers[0].lines.join() !== trB.tiers[4].lines.join(), 'le trait de base a cinq niveaux');
    assert.ok(!trL[0].baseTrait && trL[0].unlockLevel === 45 && trL[0].maxLevel === 5, 'trait de niveau 45');
    assert.ok(trL.length && trL[0].tiers.length === 5 && trL[0].tiers[4].tier === 5 && trL[0].tiers[4].lines.some((l) => /^\+47% additional damage/.test(l)), 'paliers dans la liste');
    const trE = await (await fetch(`${base}/api/data/v1/entities/hero-trait/${trL[0].id}`)).json();
    assert.deepStrictEqual(trE.tiers, trL[0].tiers, 'mêmes paliers dans la fiche');
    assert.ok(!('tiers' in (await (await fetch(base + '/api/data/v1/entities/hero-trait')).json()).items[0]), 'pas de paliers sans tiers=1');
    // Page servie : menu marqué, cartes, pas de colonne ID.
    const DataLists = require('../server/public/data-lists');
    const pg = await (await fetch(base + '/data?k=legendary')).text();
    assert.ok(/aria-current="page"><span>Legendary gear/.test(pg) && pg.includes('class="dl-card k-legendary"') && !pg.includes('class="id"'), 'liste servie en cartes');
    assert.ok(html.includes('has-nav') && !html.includes('aria-current="page"><span>'), 'menu sur l accueil, sans entrée marquée');
    assert.strictEqual((html.match(/<details data-g="\w+" open>/g) || []).length, 5, 'les cinq groupes sont dépliés');
    assert.ok(!(await (await fetch(base + '/data?t=legendaries')).text()).includes('has-nav'), 'pas de menu sur les tables brutes');
    const xss = DataLists.cards([{ kind: 'skill', id: '1"', name: '<i>', lines: ['<b>12%'], slot: 'x' }], {});
    assert.ok(xss.includes('&lt;i&gt;') && xss.includes('&lt;b&gt;<b>12%</b>') && xss.includes('id=1%22') && xss.includes('dl-shape'), 'cartes : textes échappés, silhouette sans image');
    console.log('datahub-entities : OK');
  } finally {
    await cleanup(srv, dir);
  }
})().catch((e) => { console.error(e); process.exit(1); });
