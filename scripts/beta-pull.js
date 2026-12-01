// Récupère les mesures des bêta-testeurs (export admin de server/beta.js) et prépare l'analyse TOB / jeu.
// Usage : node scripts/beta-pull.js [--all] [--out <dossier>]
// Clé : scripts/local/beta-export.json { "url": "https://tlicompanion.com", "key": "bx_…" } (créée sur /admin/beta,
// lecture seule, jamais publiée) ou variables TLI_BETA_URL / TLI_BETA_KEY.
// Sortie (par défaut scripts/local/beta-data/, jamais publié) :
//   captures.jsonl     toutes les mesures reçues (une par ligne, sans doublon)
//   feedback.json      retours (dernier état de chacun)
//   chars/<id>_<perso>.log   extrait du log de chaque personnage, lisible par l'import du TOB (« Depuis un log »)
//   dataset.json       un enregistrement par test (protocole) : perso, réglages, DPS du compteur, mannequin, fiche
//   report.md          résumé lisible : nouveautés depuis la dernière fois, tests, écarts à regarder
//   reports/<date>.md  copie de chaque rapport qui avait des nouveautés
//   state.json         date du dernier export reçu (le suivant ne demande que les nouveautés)
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const out = path.resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(__dirname, 'local', 'beta-data'));
const cfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'local', 'beta-export.json'), 'utf8')); } catch { return {}; } })();
const url = (process.env.TLI_BETA_URL || cfg.url || 'https://tlicompanion.com').replace(/\/$/, '');
const key = process.env.TLI_BETA_KEY || cfg.key;
if (!key) { console.error('Clé d\'export manquante : crée-la sur /admin/beta et mets-la dans scripts/local/beta-export.json'); process.exit(2); }

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')); } catch { return d; } };
const fmt = (n) => (n == null || !Number.isFinite(n) ? '–' : Math.abs(n) >= 1e9 ? (n / 1e9).toFixed(2) + ' G' : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : Math.abs(n) >= 1e4 ? (n / 1e3).toFixed(1) + ' k' : String(Math.round(n * 100) / 100));
const day = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16);
const safe = (s) => String(s || '').replace(/[^\w#-]+/g, '_').slice(0, 60);
// Stats de la fiche du jeu les plus utiles pour comparer au TOB (mêmes noms que l'onglet Exactitude du TOB).
const KEY_STATS = ['Total Life', 'Total Energy Shield', 'Total Armor', 'Total Evasion', 'Fire Resistance', 'Cold Resistance', 'Lightning Resistance', 'Erosion Resistance',
  'Attack DPS', 'Spell DPS', 'Main-Hand Attack Speed', 'Spells cast per second', 'Main-Hand Attack Critical Strike Chance', 'Attack Critical Strike Damage', 'Multistrike Chance'];

(async () => {
  fs.mkdirSync(path.join(out, 'chars'), { recursive: true });
  const state = readJson('state.json', { since: 0 });
  const since = args.includes('--all') ? 0 : state.since || 0;
  const r = await fetch(`${url}/api/admin/beta/export?since=${since}`, { headers: { Authorization: `Bearer ${key}`, 'X-TLI-Version': '9.9.9', 'User-Agent': 'tli-beta-pull' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) { console.error(`Export refusé : HTTP ${r.status} ${await r.text()}`); process.exit(1); }
  const exp = await r.json();

  // Mesures : ajoutées sans doublon (id du serveur).
  const capFile = path.join(out, 'captures.jsonl');
  const caps = new Map();
  if (fs.existsSync(capFile)) for (const l of fs.readFileSync(capFile, 'utf8').split('\n')) if (l.trim()) { const c = JSON.parse(l); caps.set(c.id, c); }
  const fresh = exp.captures.filter((c) => !caps.has(c.id));
  for (const c of exp.captures) caps.set(c.id, c);
  fs.writeFileSync(capFile, [...caps.values()].sort((a, b) => a.id - b.id).map((c) => JSON.stringify(c)).join('\n') + '\n');
  // Retours : dernier état de chacun (statut, réponse).
  const fb = new Map(readJson('feedback.json', []).map((f) => [f.id, f]));
  const freshFb = exp.feedback.filter((f) => !fb.has(f.id));
  for (const f of exp.feedback) fb.set(f.id, f);
  fs.writeFileSync(path.join(out, 'feedback.json'), JSON.stringify([...fb.values()].sort((a, b) => a.id - b.id), null, 1));
  // Personnages : l'extrait du log, tel que le TOB le lit.
  for (const c of exp.chars) fs.writeFileSync(path.join(out, 'chars', `${c.userId.slice(0, 8)}_${safe(c.name)}.log`), c.excerpt);
  const names = Object.fromEntries(exp.testers.map((t) => [t.id, t.name]));

  // Jeu de données : un enregistrement par test terminé (run), avec ses mesures liées.
  const all = [...caps.values()];
  const dataset = all.filter((c) => c.kind === 'run').map((run) => {
    const linked = all.filter((c) => c.runId && c.runId === run.runId && c.userId === run.userId && c.kind !== 'run');
    const sheet = linked.filter((c) => c.kind === 'sheet').sort((a, b) => b.at - a.at)[0];
    const dummy = linked.filter((c) => c.kind === 'dummy').sort((a, b) => b.data.durationS - a.data.durationS)[0];
    const charFile = `chars/${run.userId.slice(0, 8)}_${safe(run.char)}.log`;
    return {
      id: run.id, at: run.at, user: run.userId, tester: names[run.userId] || null, char: run.char, protocol: run.protocolId, appVersion: run.appVersion,
      settings: run.data.settings, note: run.data.note, recountDps: run.data.recountDps,
      dummy: dummy ? { durationS: dummy.data.durationS, defense: dummy.data.defense, samples: dummy.data.samples } : null,
      sheet: sheet ? { inDummy: sheet.data.inDummy, values: sheet.data.values } : null,
      sheetDpsVsRecount: sheet && run.data.recountDps ? Math.max(sheet.data.values['Attack DPS']?.[0] || 0, sheet.data.values['Spell DPS']?.[0] || 0) / run.data.recountDps : null,
      charLog: fs.existsSync(path.join(out, charFile)) ? charFile : null,
    };
  });
  fs.writeFileSync(path.join(out, 'dataset.json'), JSON.stringify(dataset, null, 1));

  // Rapport lisible.
  const freshRuns = dataset.filter((d) => fresh.some((c) => c.id === d.id));
  const latestSheets = new Map();
  for (const c of all.filter((x) => x.kind === 'sheet').sort((a, b) => a.at - b.at)) latestSheets.set(`${c.userId}|${c.char}`, c);
  const lines = [
    `# Bêta : mesures du jeu (${day(exp.at)} UTC)`, '',
    `Depuis le dernier passage (${since ? day(since) : 'début'}) : ${fresh.length} mesure(s) nouvelle(s) (${['sheet', 'dummy', 'run'].map((k) => `${fresh.filter((c) => c.kind === k).length} ${k}`).join(', ')}), ${freshFb.length} retour(s) nouveau(x), ${exp.testers.length} testeur(s).`,
    `Total gardé : ${all.length} mesures, ${dataset.length} tests terminés.`, '',
    '## Tests nouveaux', '',
    ...(freshRuns.length ? ['| Test | Testeur · perso | Réglages | DPS compteur | Mannequin | DPS fiche / compteur |', '|---|---|---|---|---|---|',
      ...freshRuns.map((d) => `| ${d.protocol} #${d.id} | ${d.tester || d.user.slice(0, 8)} · ${d.char || '?'} | ${Object.entries(d.settings || {}).map(([k, v]) => `${k}=${v}`).join(', ')} | ${fmt(d.recountDps)} | ${d.dummy ? `${d.dummy.durationS} s, déf. ${fmt(d.dummy.defense)}` : '–'} | ${d.sheetDpsVsRecount ? d.sheetDpsVsRecount.toFixed(4) : '–'} |`)] : ['Aucun.']),
    '', '## Retours nouveaux', '',
    ...(freshFb.length ? freshFb.map((f) => `- **${f.kind}** (${names[f.userId] || f.userId.slice(0, 8)}${f.char ? ' · ' + f.char : ''}${f.captureId ? ' · mesure #' + f.captureId : ''}${f.buildId ? ' · build ' + f.buildId : ''}) : ${f.message.replace(/\s+/g, ' ').slice(0, 400)}`) : ['Aucun.']),
    '', '## Dernière fiche de stats par personnage', '',
    ...(latestSheets.size ? ['| Testeur · perso | Date | En combat | ' + KEY_STATS.join(' | ') + ' |', '|' + '---|'.repeat(KEY_STATS.length + 3),
      ...[...latestSheets.values()].map((c) => `| ${names[c.userId] || c.userId.slice(0, 8)} · ${c.char || '?'} | ${day(c.at)} | ${c.data.inDummy ? 'oui' : 'non'} | ${KEY_STATS.map((k) => fmt(c.data.values[k]?.[0])).join(' | ')} |`)] : ['Aucune.']),
    '', `Fichiers : ${out}`, '- dataset.json (un test par ligne, avec la fiche et le mannequin liés), chars/*.log (import TOB « Depuis un log »), captures.jsonl, feedback.json', '',
  ];
  fs.writeFileSync(path.join(out, 'report.md'), lines.join('\n'));
  // Rapports avec des nouveautés : gardés dans reports/ (le suivant écrase report.md).
  if (fresh.length || freshFb.length) {
    fs.mkdirSync(path.join(out, 'reports'), { recursive: true });
    fs.writeFileSync(path.join(out, 'reports', `${new Date(exp.at).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`), lines.join('\n'));
  }
  fs.writeFileSync(path.join(out, 'state.json'), JSON.stringify({ since: exp.at, pulledAt: Date.now(), url }, null, 1));
  console.log(JSON.stringify({ fresh: fresh.length, freshRuns: freshRuns.length, freshFeedback: freshFb.length, total: all.length, runs: dataset.length, out }));
})().catch((e) => { console.error(e.message || e); process.exit(1); });
