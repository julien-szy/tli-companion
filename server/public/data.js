// Base de données ouverte du jeu : /data (chercher par nom, parcourir par thème, fiche lisible d'une ligne, signaler une
// valeur fausse) et /data/review (validateurs : accepter ou refuser chaque valeur ; admins : validateurs, patch,
// annulation, journal). Serveur : server/datahub.js ; textes des tables : server/datahub-labels.json.
const DH = {
  en: {
    title: 'Game data', sub: 'Look up the real numbers of Torchlight: Infinite: skill damage by level, affixes, legendaries, talents, hero traits, pactspirits… Each value says where it comes from. Free to reuse.',
    searchPh: 'Search a skill, an item, an affix, a talent… (e.g. Chain Lightning)', searchNone: 'Nothing found for “{q}”.', searching: 'Searching…',
    browse: 'Browse by theme', rowsN: '{n} entries', namedN: '{n} with a name', open: 'Open', dlJson: 'Download (JSON)', back: '← All game data',
    inTable: 'Search in this table…', changedOnly: 'Corrected values only', none: 'Nothing found.', prev: '← Previous', next: 'Next →', of: '{a}–{b} of {n}',
    whereFrom: 'Where does it come from?', kindIs: '{kind}: {help}', srcIs: 'Source: {src}.', srcOpen: 'see the source file',
    values: 'Values', byLevel: 'By level', level: 'Level', lvShort: 'Lv {n}', techVals: 'Other values (technical)', otherVals: 'Other values', minDmg: 'Min damage', maxDmg: 'Max damage', part: 'part {n}', eff: 'Effectiveness',
    related: 'Same name elsewhere', history: 'Corrections', noHistory: 'No correction since the import: these are the values of the source.',
    correctedBy: 'Corrected in v{v} by {by}, checked by {rev}', reverted: 'Cancelled', pendingN: '{n} correction(s) of this entry are waiting for a check.',
    forDevs: 'For developers (ids, raw data)', tableId: 'Table id', rowId: 'Row id', apiUrl: 'API', rawJson: 'Raw data (JSON)', ownSource: 'Values with their own source',
    namesNote: 'Names and icons: in-game text of Torchlight: Infinite (© XD Inc.), from the tli-game-names name table (CC0) and tlidb.com. The game text itself belongs to XD Inc.',
    wrong: 'Is a value wrong?', wrongHelp: 'Tell us the right one. Nothing changes until a validator checks it.', loginToFix: 'Sign in to report a wrong value.', login: 'Sign in',
    whichValue: 'Which value?', current: 'Current value', newValue: 'Right value', howKnown: 'How do you know?',
    kindHelpPick: { measured: 'I measured it in game (test, character sheet, damage numbers)', estimate: 'I worked it out or read it somewhere (approximate)', 'game-file': 'I read it in a game file' },
    srcL: 'Proof', srcPh: 'A link to a screenshot or video, or what you did (e.g. “Chain Lightning lv 20 on the dummy, tooltip”)', reasonL: 'What is wrong?', reasonPh: 'e.g. “The tooltip says 75-1400 at level 20, not 73-1393.”',
    send: 'Send', sent: 'Thanks! Correction #{id} sent: a validator will check it.', badValue: 'Enter a value.', badJson: 'The value is not valid JSON.',
    advanced: 'Advanced: edit the JSON or upload a whole table', uploadHelp: 'Download a table, change values in the file, upload it: the server compares it value by value. Only existing values can be changed.', table: 'Table', file: 'File (.json)', jsonValue: 'Value as JSON',
    mine: 'My corrections', mineNone: 'No correction sent yet.', withdraw: 'Withdraw', reviewLink: 'Check corrections ({n} waiting)',
    status: { pending: 'waiting', accepted: 'accepted', rejected: 'refused', withdrawn: 'withdrawn', reverted: 'cancelled', done: 'checked' },
    apiTitle: 'Use the API', apiSub: 'Free, read-only, open to any website (CORS). Add lang=zh, lang=ru or lang=ko for names in that language (lang=fr: French labels, English names). Ids stay the same over time.',
    apiEx1: 'Find something by name', apiEx2: 'One entry with its values, name and source', apiEx3: 'A whole table as a JSON file', copy: 'Copy', copied: 'Copied',
    aboutTitle: 'Sources, licence and credits', licence: 'Values: public domain (CC0 1.0) for our part. Names and icons belong to XD Inc. Corrections are proposed by players and checked by validators; files are rebuilt after each accepted correction.',
    notPub: 'Not published here (and why)', pack: 'Everything in one file',
    rvTitle: 'Check corrections', rvSub: 'Accept or refuse each value. Accepting creates a new version of the table and rebuilds its files. You cannot accept your own corrections.',
    rvOnly: 'Only validators chosen by an admin can check corrections.', rvNone: 'Nothing waiting. 🎉',
    by: 'by {by}', base: 'on v{v}', row: 'Entry', path: 'Value', old: 'Current value', newV: 'Proposed', comment: 'Comment (required to refuse)',
    accept: 'Accept', reject: 'Refuse', acceptSel: 'Accept selected', rejectSel: 'Refuse selected', acceptAll: 'Accept all {n}', rejectAll: 'Refuse all {n}', conflict: 'Changed since: now {v}',
    admin: 'Admin', validators: 'Validators', addVal: 'Add (account name or id)', add: 'Add', remove: 'Remove', patchL: 'Game patch of the files', save: 'Save',
    recent: 'Recent accepted corrections', revert: 'Cancel', revertReason: 'Why cancel it?', audit: 'Audit log', tabPending: 'Waiting', tabDone: 'Checked', source: 'Source',
    noStatName: 'stat {id} (no name yet)', showAll: 'Show all ({n})', rawToggle: 'Technical details / raw', sameAll: 'Same on every row', usually: 'except where shown', effect: 'Effect', groupN: 'Group {g}',
  },
  fr: {
    title: 'Données du jeu', sub: 'Les vrais chiffres de Torchlight: Infinite : dégâts des compétences par niveau, affixes, légendaires, talents, traits de héros, pactes… Chaque valeur dit d’où elle vient. Libre de réutilisation.',
    searchPh: 'Cherche une compétence, un objet, un affixe, un talent… (ex. Chain Lightning)', searchNone: 'Rien trouvé pour « {q} ».', searching: 'Recherche…',
    browse: 'Parcourir par thème', rowsN: '{n} entrées', namedN: '{n} avec un nom', open: 'Ouvrir', dlJson: 'Télécharger (JSON)', back: '← Toutes les données du jeu',
    inTable: 'Chercher dans cette table…', changedOnly: 'Valeurs corrigées seulement', none: 'Rien trouvé.', prev: '← Précédent', next: 'Suivant →', of: '{a}–{b} sur {n}',
    whereFrom: 'D’où ça vient ?', kindIs: '{kind} : {help}', srcIs: 'Source : {src}.', srcOpen: 'voir le fichier source',
    values: 'Valeurs', byLevel: 'Par niveau', level: 'Niveau', lvShort: 'Niv. {n}', techVals: 'Autres valeurs (techniques)', otherVals: 'Autres valeurs', minDmg: 'Dégâts min', maxDmg: 'Dégâts max', part: 'partie {n}', eff: 'Efficacité',
    related: 'Même nom ailleurs', history: 'Corrections', noHistory: 'Aucune correction depuis l’import : ce sont les valeurs de la source.',
    correctedBy: 'Corrigé en v{v} par {by}, vérifié par {rev}', reverted: 'Annulé', pendingN: '{n} correction(s) de cette entrée attendent une vérification.',
    forDevs: 'Pour les développeurs (ids, données brutes)', tableId: 'Id de la table', rowId: 'Id de la ligne', apiUrl: 'API', rawJson: 'Données brutes (JSON)', ownSource: 'Valeurs avec leur propre source',
    namesNote: 'Noms et icônes : textes du jeu Torchlight: Infinite (© XD Inc.), tirés de la table de noms tli-game-names (CC0) et de tlidb.com. Le texte du jeu lui-même appartient à XD Inc. Le jeu n’existe pas en français : les noms restent en anglais.',
    wrong: 'Une valeur est fausse ?', wrongHelp: 'Donne-nous la bonne. Rien ne change tant qu’un validateur ne l’a pas vérifiée.', loginToFix: 'Connecte-toi pour signaler une valeur fausse.', login: 'Se connecter',
    whichValue: 'Quelle valeur ?', current: 'Valeur actuelle', newValue: 'Bonne valeur', howKnown: 'Comment le sais-tu ?',
    kindHelpPick: { measured: 'Je l’ai mesurée en jeu (test, fiche du personnage, chiffres des dégâts)', estimate: 'Je l’ai déduite ou lue quelque part (approximative)', 'game-file': 'Je l’ai lue dans un fichier du jeu' },
    srcL: 'Preuve', srcPh: 'Un lien vers une capture ou une vidéo, ou ce que tu as fait (ex. « Chain Lightning niv. 20 sur le mannequin, infobulle »)', reasonL: 'Qu’est-ce qui est faux ?', reasonPh: 'ex. « L’infobulle indique 75-1400 au niveau 20, pas 73-1393. »',
    send: 'Envoyer', sent: 'Merci ! Correction n°{id} envoyée : un validateur va la vérifier.', badValue: 'Indique une valeur.', badJson: 'La valeur n’est pas du JSON valide.',
    advanced: 'Avancé : modifier le JSON ou envoyer une table entière', uploadHelp: 'Télécharge une table, change des valeurs dans le fichier, envoie-le : le serveur le compare valeur par valeur. Seules les valeurs existantes peuvent changer.', table: 'Table', file: 'Fichier (.json)', jsonValue: 'Valeur en JSON',
    mine: 'Mes corrections', mineNone: 'Aucune correction envoyée.', withdraw: 'Retirer', reviewLink: 'Vérifier les corrections ({n} en attente)',
    status: { pending: 'en attente', accepted: 'acceptée', rejected: 'refusée', withdrawn: 'retirée', reverted: 'annulée', done: 'vérifiée' },
    apiTitle: 'Utiliser l’API', apiSub: 'Gratuite, en lecture seule, ouverte à tous les sites (CORS). Ajoute lang=zh, lang=ru ou lang=ko pour les noms dans cette langue (lang=fr : libellés en français, noms en anglais). Les ids ne changent pas.',
    apiEx1: 'Chercher par nom', apiEx2: 'Une entrée avec ses valeurs, son nom et sa source', apiEx3: 'Une table entière en fichier JSON', copy: 'Copier', copied: 'Copié',
    aboutTitle: 'Sources, licence et crédits', licence: 'Valeurs : domaine public (CC0 1.0) pour notre part. Les noms et icônes appartiennent à XD Inc. Les corrections sont proposées par des joueurs et vérifiées par des validateurs ; les fichiers sont refaits après chaque correction acceptée.',
    notPub: 'Non publié ici (et pourquoi)', pack: 'Tout en un fichier',
    rvTitle: 'Vérifier les corrections', rvSub: 'Accepte ou refuse chaque valeur. Accepter crée une nouvelle version de la table et refait ses fichiers. Tu ne peux pas accepter tes propres corrections.',
    rvOnly: 'Seuls les validateurs choisis par un admin peuvent vérifier les corrections.', rvNone: 'Rien en attente. 🎉',
    by: 'par {by}', base: 'sur la v{v}', row: 'Entrée', path: 'Valeur', old: 'Valeur actuelle', newV: 'Proposée', comment: 'Commentaire (obligatoire pour refuser)',
    accept: 'Accepter', reject: 'Refuser', acceptSel: 'Accepter la sélection', rejectSel: 'Refuser la sélection', acceptAll: 'Tout accepter ({n})', rejectAll: 'Tout refuser ({n})', conflict: 'Modifiée depuis : maintenant {v}',
    admin: 'Admin', validators: 'Validateurs', addVal: 'Ajouter (nom du compte ou id)', add: 'Ajouter', remove: 'Retirer', patchL: 'Patch du jeu des fichiers', save: 'Enregistrer',
    recent: 'Corrections acceptées récentes', revert: 'Annuler', revertReason: 'Pourquoi l’annuler ?', audit: 'Journal', tabPending: 'En attente', tabDone: 'Vérifiées', source: 'Source',
    noStatName: 'stat {id} (pas encore de nom)', showAll: 'Tout afficher ({n})', rawToggle: 'Détails techniques / brut', sameAll: 'Pareil sur chaque ligne', usually: 'sauf là où c’est indiqué', effect: 'Effet', groupN: 'Groupe {g}',
  },
  // Russe et chinois : seulement les textes des tableaux de valeurs ; le reste retombe sur l'anglais.
  ru: { noStatName: 'стат {id} (пока без названия)', showAll: 'Показать все ({n})', rawToggle: 'Технические детали / сырые данные', sameAll: 'Одинаково во всех строках', usually: 'кроме указанных строк', effect: 'Эффект', groupN: 'Группа {g}' },
  zh: { noStatName: '属性 {id}（暂无名称）', showAll: '全部显示（{n}）', rawToggle: '技术细节 / 原始数据', sameAll: '每行相同', usually: '标注的行除外', effect: '效果', groupN: '组 {g}' },
};
const DL = DH[LANG] || DH.en;
const dt = (k, v) => String(DL[k] ?? DH.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const stLabel = (s) => (DL.status || DH.en.status)[s] || s;
const REVIEW = location.pathname.replace(/\/+$/, '') === '/data/review';
document.title = `TLI Companion — ${dt(REVIEW ? 'rvTitle' : 'title')}`;
const root = $('content');
const json = (v) => JSON.stringify(v);
const short = (v, n = 160) => { const s = typeof v === 'string' ? v : json(v); return s && s.length > n ? s.slice(0, n) + '…' : s; };
const when = (ms) => (ms ? new Date(ms).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }) : '');
const stTag = (s) => `<span class="dh-st ${esc(s)}">${esc(stLabel(s))}</span>`;
const srcLink = (s) => (/^https?:\/\//.test(s || '') ? `<a href="${esc(s)}" target="_blank" rel="noopener nofollow">${esc(s)}</a>` : esc(s || ''));
const msg = (el, ok, text) => { el.innerHTML = `<div class="dh-msg ${ok ? 'ok' : 'err'}">${esc(text)}</div>`; };
const API_LANG = ['fr', 'zh', 'ru'].includes(LANG) ? LANG : 'en';
const withLang = (p) => p + (p.includes('?') ? '&' : '?') + 'lang=' + API_LANG;
async function call(method, p, body) {
  // cache: 'no-cache' : une correction envoyée ou décidée se voit tout de suite (l'API garde son cache pour les autres sites).
  const r = await fetch(p, { method, cache: 'no-cache', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return tlidbDeep(j);
}
const loginHref = () => `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
const rowHref = (t, r) => `/data?t=${encodeURIComponent(t)}&r=${encodeURIComponent(r)}`;
const iconImg = (src, size = 32) => (src ? `<img class="dh-ic" src="${esc(src)}" width="${size}" height="${size}" loading="lazy" alt="">` : '');
// Pas de onerror="…" ici : la CSP du site (script-src 'self') l'interdit ; common.js gère déjà les images en erreur.
const kindTag = (k, label) => `<span class="dh-kind ${esc(k)}">${esc(label || (IDX && IDX.kinds[k] ? IDX.kinds[k].label : k))}</span>`;

// ---------- Mise en forme des valeurs ----------
let IDX = null; // index de l'API (thèmes, tables, champs, types)
const field = (k) => (IDX && IDX.fields[k]) || null;
const fieldLabel = (k) => (field(k) ? field(k).label : String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()));
// Champs qui contiennent des numéros (ids, groupes, stats, tags) : affichés tels quels, jamais « 402,150,101 ».
const ID_KEYS = new Set(['id', 'ids', 'group', 'groups', 'stat', 'tiers', 'tags', 'base', 'items', 'needs', 'excludes', 'mine', 'others', 'notMine', 'notOthers', 'refers', 'lines', 'types', 'skill', 'skillId']);
const isIdKey = (k) => typeof k === 'string' && (ID_KEYS.has(k) || /(Id|Ids|Refs|Tags|Attributes)$/.test(k));
function fmt(v, k) {
  if (v === null || v === undefined) return '–';
  if (typeof v === 'boolean') return v ? '✓' : '✗';
  if (typeof v === 'number' && isIdKey(k) && Number.isInteger(v)) return String(v);
  if (typeof v === 'number') return nf3.format(v) + (field(k) && field(k).unit === 'pct' ? ' %' : '');
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.every((x) => typeof x !== 'object' || x === null)) return v.length ? v.map((x) => fmt(x, k)).join(', ') : '–';
  return null; // structure : rendue en tableau
}
// ---------- Textes en jeu des numéros (affixes, paliers, stats), servis avec la fiche (texts, stats) ----------
let TX = { texts: {}, stats: {} };
const idTag = (id) => `<span class="dh-id" title="id">${esc(String(id))}</span>`;
const isEmpty = (v) => v == null || (Array.isArray(v) ? v.every(isEmpty) : typeof v === 'object' ? Object.values(v).every(isEmpty) : false);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Plage [lo, hi] -> « 90 » ou « 88–90 » (multipliée / en valeur absolue comme le texte de la stat l'attend).
function rangeText(r, st) {
  let [lo, hi] = Array.isArray(r) ? [r[0], r.length > 1 ? r[1] : r[0]] : [r, r];
  if (typeof lo !== 'number' || typeof hi !== 'number') return fmt(r) || short(r, 40);
  if (st && st.k) { lo *= st.k; hi *= st.k; }
  if (st && st.abs) { lo = Math.abs(lo); hi = Math.abs(hi); }
  return lo === hi ? nf3.format(lo) : `${nf3.format(lo)}–${nf3.format(hi)}`;
}
// Texte d'une stat : « +88–90 Strength », sinon « stat 101010001 (pas encore de nom) : 88–90 ».
function statText(id, range) {
  const st = TX.stats[String(id)];
  const v = range == null ? '#' : rangeText(range, st);
  if (st) return st.t.replace('{v}', v);
  return dt('noStatName', { id }) + (range == null ? '' : ` : ${v}`);
}
const effStat = (e) => (Array.isArray(e) ? e[0] : e && (e.statId ?? e.stat));
const effTags = (e) => (e && !Array.isArray(e) && e.tags && !isEmpty(e.tags) ? ` <span class="small muted">${esc(Object.entries(e.tags).filter(([, t]) => !isEmpty(t)).map(([k, t]) => `${fieldLabel(k)} ${[].concat(t).join(', ')}`).join(' · '))}</span>` : '');
// Effets d'un palier ou d'un affixe : le texte en jeu exact si on l'a (id), sinon une ligne par stat avec sa valeur.
function effectsHtml(x) {
  const effects = Array.isArray(x.effects) ? x.effects : [];
  const ranges = Array.isArray(x.ranges) ? x.ranges : [];
  const exact = x.id != null && TX.texts[String(x.id)];
  if (exact) return `${esc(exact)}${effects.map(effTags).join('')} ${effects.map((e) => idTag(effStat(e))).join(' ')}`;
  if (!effects.length) return ranges.length ? esc(ranges.map((r) => rangeText(r)).join(', ')) : '–';
  return effects.map((e, i) => `<div>${esc(statText(effStat(e), ranges.length === effects.length ? ranges[i] : ranges.length === 1 ? ranges[0] : null))}${effTags(e)} ${idTag(effStat(e))}</div>`).join('');
}
const MAX_ROWS = 10;
const moreBtn = (n) => (n > MAX_ROWS ? `<button class="btn small dh-showall" data-showall>${esc(dt('showAll', { n }))}</button>` : '');
const hideCls = (i) => (i >= MAX_ROWS ? ' class="dh-hide"' : '');
const rawBox = (v) => `<details class="dh-raw"><summary class="small muted">${esc(dt('rawToggle'))}</summary><div class="dh-json">${esc(JSON.stringify(v, null, 1))}</div></details>`;
// Tableau d'objets lisible : colonnes vides retirées, colonnes identiques partout dites une fois au-dessus, effets en texte,
// ids en petit, 10 lignes puis « Tout afficher », le détail brut replié dessous.
function objectTable(v, depth) {
  const all = [...new Set(v.flatMap((x) => Object.keys(x)))];
  const fx = all.includes('effects');
  const skip = new Set(fx ? ['effects', 'ranges', 'id'] : []);
  const cols = all.filter((c) => !skip.has(c) && !v.every((x) => isEmpty(x[c])));
  const constant = v.length > 1 ? cols.filter((c) => v.every((x) => same(x[c], v[0][c]))) : [];
  // Colonne presque toujours pareille (au moins 80 % des lignes, hors numéros) : sa valeur habituelle dite une fois
  // au-dessus, et la case seulement là où elle diffère.
  // Paliers rangés par groupe : une colonne pareille dans chaque groupe (type, note) va dans la ligne du groupe.
  const grouped = fx && cols.includes('group') && !constant.includes('group');
  const byGroup = new Map();
  if (grouped) for (const x of v) { const k = JSON.stringify(x.group); if (!byGroup.has(k)) byGroup.set(k, []); byGroup.get(k).push(x); }
  const perGroup = grouped ? cols.filter((c) => c !== 'group' && !constant.includes(c) && !isIdKey(c) && c !== 'tier' && [...byGroup.values()].every((g) => g.every((x) => same(x[c], g[0][c])))) : [];
  const usual = {};
  if (v.length > 3) {
    for (const c of cols) {
      if (constant.includes(c) || perGroup.includes(c) || c === 'group' || isIdKey(c) || c === 'tier') continue;
      const n = new Map();
      for (const x of v) { const k = JSON.stringify(x[c] ?? null); n.set(k, (n.get(k) || 0) + 1); }
      const [k, cnt] = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
      if (cnt >= v.length * 0.8) usual[c] = JSON.parse(k);
    }
  }
  const shown = cols.filter((c) => !constant.includes(c) && !perGroup.includes(c) && !(fx && c === 'group') && !(c in usual && v.every((x) => same(x[c] ?? null, usual[c]))));
  const groups = grouped;
  const sum = [
    ...constant.map((c) => `${esc(fieldLabel(c))} <b>${renderValue(v[0][c], c, depth + 1)}</b>`),
    ...Object.keys(usual).map((c) => `${esc(fieldLabel(c))} <b>${renderValue(usual[c], c, depth + 1)}</b>${v.some((x) => !same(x[c] ?? null, usual[c])) ? ` <span class="muted">(${esc(dt('usually'))})</span>` : ''}`),
  ];
  const head = sum.length ? `<p class="small muted dh-same">${esc(dt('sameAll'))} : ${sum.join(' · ')}</p>` : '';
  const cell = (x, c) => (c in usual && same(x[c] ?? null, usual[c]) ? '' : renderValue(x[c], c, depth + 1));
  let last;
  const body = v.map((x, i) => {
    const g = groups && !same(x.group, last) ? `<tr class="dh-grp${i >= MAX_ROWS ? ' dh-hide' : ''}"><td colspan="${shown.length + (fx ? 2 : 1)}">${esc(dt('groupN', { g: x.group }))}${perGroup.filter((c) => !isEmpty(x[c])).map((c) => ` · ${esc(fieldLabel(c))} ${renderValue(x[c], c, depth + 1)}`).join('')}</td></tr>` : '';
    last = x.group;
    return `${g}<tr${hideCls(i)}>${fx ? '' : `<td class="muted">${i + 1}</td>`}${shown.map((c) => `<td${isIdKey(c) && typeof x[c] === 'number' ? ' class="nw"' : ''}>${cell(x, c)}</td>`).join('')}${fx ? `<td>${effectsHtml(x)}</td><td class="r">${x.id != null ? idTag(x.id) : ''}</td>` : ''}</tr>`;
  }).join('');
  return `<div class="dh-objtable">${head}<div class="dh-tablewrap"><table class="dh-vt"><thead><tr>${fx ? '' : '<th>#</th>'}${shown.map((c) => `<th>${esc(fieldLabel(c))}</th>`).join('')}${fx ? `<th>${esc(dt('effect'))}</th><th class="r">Id</th>` : ''}</tr></thead><tbody>${body}</tbody></table></div>${moreBtn(v.length)}${depth <= 1 ? rawBox(v) : ''}</div>`;
}
// Rendu d'une valeur structurée : objets en liste « champ : valeur », tableaux d'objets en vrai tableau.
function renderValue(v, k, depth = 0) {
  if ((k === 'statId' || k === 'stat') && typeof v === 'number') return `${esc(statText(v))} ${idTag(v)}`;
  if (k === 'ranges' && Array.isArray(v) && v.length && v.every((r) => Array.isArray(r) && r.every((x) => typeof x === 'number'))) return esc(v.map((r) => rangeText(r)).join(', '));
  // Liste de numéros d'affixes ou de paliers dont on a le texte : une ligne par texte, le numéro en petit.
  if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'number') && v.some((x) => TX.texts[String(x)])) {
    return `<ul class="dh-txl">${v.map((x, i) => `<li${hideCls(i)}>${esc(TX.texts[String(x)] || '–')} ${idTag(x)}</li>`).join('')}</ul>${moreBtn(v.length)}`;
  }
  const f = fmt(v, k);
  if (f !== null) return esc(f);
  if (depth > 3) return `<span class="dh-mono small">${esc(short(v, 200))}</span>`;
  if (Array.isArray(v)) {
    if (v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) return objectTable(v, depth);
    return `<ol class="dh-ol">${v.map((x, i) => `<li${hideCls(i)}>${renderValue(x, k, depth + 1)}</li>`).join('')}</ol>${moreBtn(v.length)}`;
  }
  // Un affixe (effects + ranges) : ses effets en texte, sur une seule ligne « Effet ».
  const entries = Object.entries(v).filter(([kk, x]) => !(Array.isArray(v.effects) && (kk === 'effects' || kk === 'ranges')) && !(depth > 0 && isEmpty(x)));
  const fxLine = Array.isArray(v.effects) ? `<dt>${esc(dt('effect'))}</dt><dd>${effectsHtml(v)}</dd>` : '';
  return `<dl class="dh-dl">${fxLine}${entries.map(([kk, x]) => `<dt>${esc(fieldLabel(kk))}</dt><dd>${renderValue(x, kk, depth + 1)}</dd>`).join('')}</dl>`;
}
// « Tout afficher » (pas de onclick dans le HTML : la CSP du site l'interdit).
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-showall]');
  if (!b) return;
  const box = b.previousElementSibling;
  if (box) box.querySelectorAll('.dh-hide').forEach((x) => x.classList.remove('dh-hide'));
  b.remove();
});
// Vues faites pour les tables « par niveau » : une ligne par niveau, des colonnes lisibles.
function levelView(tbl, d) {
  if (tbl === 'skill-damage' && Array.isArray(d.levels)) {
    const parts = [];
    (d.levels[0].parts || []).forEach((p, pi) => p.forEach((e, ei) => { if ((e.values || []).some((_, vi) => d.levels.some((l) => (((l.parts[pi] || [])[ei] || {}).values || [])[vi]))) parts.push([pi, ei]); }));
    const cols = parts.flatMap(([pi, ei]) => {
      const suffix = parts.length > 1 ? ` (${dt('part', { n: parts.indexOf(parts.find((x) => x[0] === pi && x[1] === ei)) + 1 })})` : '';
      return [{ h: dt('minDmg') + suffix, get: (l) => (((l.parts[pi] || [])[ei] || {}).values || [])[0] }, { h: dt('maxDmg') + suffix, get: (l) => (((l.parts[pi] || [])[ei] || {}).values || [])[1] }];
    });
    cols.push({ h: dt('eff'), get: (l) => l.effectiveness, pct: true });
    return levelTable(d.levels.map((l) => l.level), cols, d.levels);
  }
  if (tbl === 'attack-coefficients' && Array.isArray(d.weaponDamagePct)) return levelTable(d.weaponDamagePct.map((_, i) => i + 1), [{ h: fieldLabel('weaponDamagePct'), get: (x) => x, pct: true }], d.weaponDamagePct);
  if (tbl === 'direct-dot-curves' && Array.isArray(d.ranges)) return levelTable(d.ranges.map((_, i) => i + 1), [{ h: dt('minDmg'), get: (x) => x[0] }, { h: dt('maxDmg'), get: (x) => x[1] }], d.ranges);
  return null;
}
function levelTable(levels, cols, items) {
  return `<div class="dh-tablewrap"><table class="dh-vt dh-levels"><thead><tr><th>${esc(dt('level'))}</th>${cols.map((c) => `<th class="r">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>
    ${items.map((x, i) => `<tr id="lv-${levels[i]}"><td><b>${esc(levels[i])}</b></td>${cols.map((c) => { const v = c.get(x); return `<td class="r">${v == null ? '–' : esc(nf3.format(v) + (c.pct ? ' %' : ''))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// Nom lisible d'une valeur (formulaire « valeur fausse ») : « Niveau 20 · Dégâts max ».
const pathKey = (p) => p.map((k, i) => (typeof k === 'number' ? `[${k}]` : (i ? '.' : '') + k)).join('');
function pathLabel(tbl, d, p) { return pathInfo(tbl, d, p).label; }
// { label, group (niveau) ou null, tech : libellé générique }
function pathInfo(tbl, d, p) {
  const L = (label, group, tech = false) => ({ label, group, tech });
  if (tbl === 'skill-damage' && p[0] === 'levels') {
    const lv = ((d && d.levels && d.levels[p[1]]) || {}).level ?? p[1] + 1;
    const head = dt('lvShort', { n: lv });
    if (p[2] === 'effectiveness') return L(`${head} · ${dt('eff')}`, head);
    if (p[2] === 'parts' && p[5] === 'values') return L(`${head} · ${p[6] === 0 ? dt('minDmg') : p[6] === 1 ? dt('maxDmg') : fieldLabel('value') + ' ' + (p[6] + 1)}${p[3] > 0 ? ' (' + dt('part', { n: p[3] + 1 }) + ')' : ''}`, head);
  }
  if (tbl === 'attack-coefficients' && p[0] === 'weaponDamagePct') return L(`${dt('lvShort', { n: p[1] + 1 })} · ${fieldLabel('weaponDamagePct')}`, dt('lvShort', { n: p[1] + 1 }));
  if (tbl === 'direct-dot-curves' && p[0] === 'ranges') return L(`${dt('lvShort', { n: p[1] + 1 })} · ${p[2] === 0 ? dt('minDmg') : dt('maxDmg')}`, dt('lvShort', { n: p[1] + 1 }));
  const out = [];
  let cur = d;
  p.forEach((k) => {
    if (typeof k === 'number') {
      const item = cur && cur[k];
      out.push(item && typeof item === 'object' && item.level != null ? dt('lvShort', { n: item.level }) : `#${k + 1}`);
    } else out.push(fieldLabel(k));
    cur = cur == null ? undefined : cur[k];
  });
  // Libellé générique : « technique » s'il est profond ou s'il s'agit d'un type, d'attributs, de stats ou du numéro de niveau.
  return L(out.join(' · '), null, p.length > 2 || p.some((k) => /^(type|attrs?|stats?|level)$/.test(String(k))));
}
function leaves(v, p = [], out = []) {
  if (v && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length)) {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, [...p, i], out));
    else for (const [k, x] of Object.entries(v)) leaves(x, [...p, k], out);
  } else out.push({ path: p, value: v });
  return out;
}

let ME = { user: null, validator: false, admin: false };

// ---------------- /data : accueil (recherche + thèmes) ----------------
async function pageHome() {
  const I = IDX;
  const byId = new Map(I.tables.map((t) => [t.id, t]));
  const origin = location.origin;
  const ex = [
    [dt('apiEx1'), `curl "${origin}/api/data/v1/search?q=chain%20lightning&lang=${API_LANG}"`],
    [dt('apiEx2'), `curl "${origin}/api/data/v1/tables/skill-damage/rows/211?lang=${API_LANG}"`],
    [dt('apiEx3'), `curl -O "${origin}/api/data/v1/download/skill-damage.json"`],
  ];
  root.innerHTML = `
    <section class="pagehead"><h1>${esc(dt('title'))}</h1><p>${esc(dt('sub'))}</p>
      ${ME.validator ? `<p><a class="btn small" href="/data/review">${esc(dt('reviewLink', { n: ME.pending || 0 }))}</a></p>` : ''}</section>
    <div class="card dh-searchcard"><input type="search" id="dhSearch" class="dh-bigsearch" placeholder="${esc(dt('searchPh'))}" autocomplete="off"><div id="dhResults"></div></div>
    <h2 class="section-title">${esc(dt('browse'))}</h2>
    <div class="dh-groups">${I.groups.map((g) => `<div class="card dh-group"><h3>${esc(g.icon || '')} ${esc(g.title)}</h3>
      ${g.tables.map((id) => byId.get(id)).map((t) => `<a class="dh-tcard" href="/data?t=${esc(t.id)}"><b>${esc(t.title)}</b><span class="muted small">${esc(t.description || '')}</span>
        <span class="small">${esc(dt('rowsN', { n: nf0.format(t.rows) }))}${t.named ? ` · ${esc(dt('namedN', { n: nf0.format(t.named) }))}` : ''} · ${kindTag(t.kind, t.kindLabel)}</span></a>`).join('')}</div>`).join('')}</div>
    <details class="card dh-howto" id="api"><summary><b>${esc(dt('apiTitle'))}</b></summary><p class="muted">${esc(dt('apiSub'))}</p>
      ${ex.map(([h, c], i) => `<p><b>${i + 1}. ${esc(h)}</b></p><div class="dh-code"><code>${esc(c)}</code><button class="btn small" data-copy="${esc(c)}">${esc(dt('copy'))}</button></div>`).join('')}
      <p class="small muted">GET /api/data/v1 · /api/data/v1/search?q= · /api/data/v1/tables/&lt;table&gt;?q=&amp;offset=&amp;limit= · /api/data/v1/tables/&lt;table&gt;/rows/&lt;id&gt; · /api/data/v1/changes · /api/data/v1/download/&lt;table&gt;.json · <a href="${esc(I.pack.latest)}" download>${esc(dt('pack'))}</a></p></details>
    <details class="card dh-howto"><summary><b>${esc(dt('aboutTitle'))}</b></summary>
      <p>${esc(dt('licence'))}</p><p class="small muted">${esc(dt('namesNote'))}</p>
      <ul>${I.credits.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.label)}</a> — ${esc(c.license)}. <span class="muted">${esc(c.credit || '')}</span></li>`).join('')}</ul>
      <h3>${esc(dt('notPub'))}</h3>
      <ul>${[...I.notPublished.held, ...I.notPublished.excluded].map((x) => `<li><b>${esc(x.what)}</b> — <span class="muted">${esc(x.reason)}</span></li>`).join('')}</ul></details>
    <div id="contrib"></div>`;
  root.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = dt('copied'); } catch { /* presse-papiers refusé */ } }));
  let timer;
  const run = async () => {
    const q = $('dhSearch').value.trim();
    const box = $('dhResults');
    if (q.length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = `<p class="muted small">${esc(dt('searching'))}</p>`;
    try {
      const r = await call('GET', withLang(`/api/data/v1/search?q=${encodeURIComponent(q)}&limit=30`));
      if ($('dhSearch').value.trim() !== q) return;
      box.innerHTML = r.results.length ? `<ul class="dh-results">${r.results.map((x) => `<li><a href="${rowHref(x.table, x.id)}">${iconImg(x.icon)}<span><b>${esc(x.label)}</b>${x.sub ? ` <span class="muted small">${esc(x.sub)}</span>` : ''}<br><span class="small muted">${esc(x.groupTitle)} › ${esc(x.tableTitle)}</span></span></a></li>`).join('')}</ul>`
        : `<p class="muted">${esc(dt('searchNone', { q }))}</p>`;
    } catch (e) { msg(box, false, e.message); }
  };
  $('dhSearch').oninput = () => { clearTimeout(timer); timer = setTimeout(run, 250); };
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) { $('dhSearch').value = q0; run(); }
  renderContrib(null);
  if (typeof dhReviewersHome === 'function') dhReviewersHome(); // « Devenir validateur » : data-reviewers.js
}

// ---------------- /data?t= : une table ----------------
const tst = { q: '', changed: false, offset: 0 };
async function pageTable(tbl) {
  const p = new URLSearchParams({ offset: tst.offset, limit: 50 });
  if (tst.q) p.set('q', tst.q);
  if (tst.changed) p.set('changed', '1');
  const r = await call('GET', withLang(`/api/data/v1/tables/${encodeURIComponent(tbl)}?${p}`));
  const t = r.table;
  const first = !$('dhRows');
  if (first) {
    root.innerHTML = `<p><a href="/data">${esc(dt('back'))}</a> <span class="muted">› ${esc(t.groupTitle)}</span></p>
      <section class="pagehead"><h1>${esc(t.title)}</h1><p>${esc(t.description || '')}</p>
        <p class="small">${kindTag(t.kind, t.kindLabel)} ${esc(t.kindHelp || '')} ${esc(dt('srcIs', { src: t.source.text }))} <a class="btn small" href="${esc(t.download.latest)}" download>⬇ ${esc(dt('dlJson'))}</a></p></section>
      <div class="card"><div class="filters"><input type="search" id="dhQ" placeholder="${esc(dt('inTable'))}" value="${esc(tst.q)}" style="flex:1">
        <label class="small"><input type="checkbox" id="dhCh" ${tst.changed ? 'checked' : ''}> ${esc(dt('changedOnly'))}</label></div><div id="dhRows"></div></div>`;
    let timer;
    $('dhQ').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { tst.q = e.target.value.trim(); tst.offset = 0; pageTable(tbl); }, 300); };
    $('dhCh').onchange = (e) => { tst.changed = e.target.checked; tst.offset = 0; pageTable(tbl); };
  }
  $('dhRows').innerHTML = `${r.rows.length ? `<ul class="dh-rows">${r.rows.map((x) => `<li><a href="${rowHref(tbl, x.id)}">${iconImg(x.icon, 28)}<span class="rname">${esc(x.label)}${x.sub ? ` <span class="muted small">${esc(x.sub)}</span>` : ''}</span><span class="rsum">${esc(summary(tbl, x.data))}</span>${x.values ? '<span class="tag">✎</span>' : ''}<span class="rid muted" title="id">${esc(x.id)}</span></a></li>`).join('')}</ul>` : `<p class="muted">${esc(dt('none'))}</p>`}
    <div class="dh-pager"><button class="btn small" id="dhPrev" ${tst.offset ? '' : 'disabled'}>${esc(dt('prev'))}</button>
      <span class="muted small">${r.total ? esc(dt('of', { a: tst.offset + 1, b: Math.min(tst.offset + r.limit, r.total), n: nf0.format(r.total) })) : ''}</span>
      <button class="btn small" id="dhNext" ${tst.offset + r.limit < r.total ? '' : 'disabled'}>${esc(dt('next'))}</button></div>`;
  $('dhPrev').onclick = () => { tst.offset = Math.max(0, tst.offset - 50); pageTable(tbl); };
  $('dhNext').onclick = () => { tst.offset += 50; pageTable(tbl); };
}
// Résumé d'une ligne dans la liste : la valeur la plus parlante.
function summary(tbl, d) {
  try {
    if (tbl === 'skill-damage') { const l = d.levels[Math.min(19, d.levels.length - 1)]; const v = ((l.parts[0] || [])[0] || {}).values || []; return v[1] ? `${dt('lvShort', { n: l.level })} : ${nf0.format(v[0])}–${nf0.format(v[1])}` : ''; }
    if (tbl === 'attack-coefficients') return `${dt('lvShort', { n: d.weaponDamagePct.length })} : ${nf0.format(d.weaponDamagePct[d.weaponDamagePct.length - 1])} %`;
    if (tbl === 'direct-dot-curves') { const x = d.ranges[d.ranges.length - 1]; return `${dt('lvShort', { n: d.ranges.length })} : ${nf0.format(x[0])}–${nf0.format(x[1])}`; }
    if (tbl === 'npc-reference') return `${fieldLabel('accuracy')} ${nf0.format(d.accuracy)} · ${fieldLabel('physicalDamage')} ${nf0.format(d.physicalDamage)}`;
    if (d.requiredLevel != null) return `${fieldLabel('requiredLevel')} ${d.requiredLevel}`;
    if (d.unlockLevel != null) return `${fieldLabel('unlockLevel')} ${d.unlockLevel}`;
  } catch { /* forme inattendue */ }
  return '';
}

// ---------------- /data?t=&r= : fiche d'une entrée ----------------
async function pageRow(tbl, id) {
  const r = await call('GET', withLang(`/api/data/v1/tables/${encodeURIComponent(tbl)}/rows/${encodeURIComponent(id)}`));
  TX = { texts: r.texts || {}, stats: r.stats || {} };
  const t = r.table;
  const ov = r.values || {};
  const view = levelView(tbl, r.data);
  const shown = view ? Object.fromEntries(Object.entries(r.data).filter(([k]) => !['levels', 'weaponDamagePct', 'ranges', 'id', 'stoneId', 'damageId'].includes(k))) : Object.fromEntries(Object.entries(r.data).filter(([k]) => k !== 'id'));
  const otherNames = r.names ? Object.entries(r.names).filter(([l, n]) => n !== r.label).map(([l, n]) => `${n} (${l})`) : [];
  root.innerHTML = `<p><a href="/data">${esc(dt('back'))}</a> <span class="muted">› ${esc(t.groupTitle)} › <a href="/data?t=${esc(t.id)}">${esc(t.title)}</a></span></p>
    <section class="pagehead dh-rowhead">${iconImg(r.icon, 64)}<div><h1>${esc(r.label)}</h1>
      <p>${r.sub ? `${esc(r.sub)} · ` : ''}${esc(t.title)}${otherNames.length ? ` · <span class="muted">${esc(otherNames.join(' · '))}</span>` : ''}</p></div></section>
    <div class="card dh-where"><b>${esc(dt('whereFrom'))}</b>
      <p>${kindTag(r.kind, r.kindLabel)} ${esc(dt('kindIs', { kind: r.kindLabel, help: r.kindHelp || '' }))}</p>
      <p>${esc(dt('srcIs', { src: r.source.text }))} ${r.source.url ? `<a href="${esc(r.source.url)}" target="_blank" rel="noopener" class="small">${esc(dt('srcOpen'))}</a>` : ''}</p>
      ${Object.keys(ov).length ? `<p class="small">${esc(dt('ownSource'))} : ${Object.entries(ov).map(([k, o]) => `${esc(pathLabel(tbl, r.data, parsePath(k)))} — ${esc((IDX.kinds[o.kind] || {}).label || o.kind)}, ${srcLink(o.source)}`).join(' ; ')}</p>` : ''}
      ${r.pendingChanges ? `<p class="small muted">⏳ ${esc(dt('pendingN', { n: r.pendingChanges }))}</p>` : ''}</div>
    ${r.related && r.related.length ? `<div class="card"><b>${esc(dt('related'))}</b> : ${r.related.map((x) => `<a href="${rowHref(x.table, x.id)}">${esc(x.tableTitle)}${x.sub ? ` (${esc(x.sub)})` : ''}</a>`).join(' · ')}</div>` : ''}
    ${view ? `<div class="card"><h2>${esc(dt('byLevel'))}</h2>${view}</div>` : ''}
    ${Object.keys(shown).length ? `<div class="card"><h2>${esc(dt('values'))}</h2>${renderValue(shown)}</div>` : ''}
    <div class="card" id="dhFix"></div>
    <div class="card"><h2>${esc(dt('history'))}</h2>
      ${r.history.length ? `<ul class="dh-hist">${r.history.map((h) => `<li>${h.status === 'reverted' || h.revertOf ? `<b>${esc(dt('reverted'))}</b> · ` : ''}<b>${esc(pathLabel(tbl, r.data, h.path))}</b> : ${esc(short(fmt(h.old) ?? h.old, 80))} → <b>${esc(short(fmt(h.new) ?? h.new, 80))}</b>
        <div class="small muted">${esc(dt('correctedBy', { v: h.version, by: h.by || '?', rev: h.reviewer || '?' }))} · ${esc(when(h.decidedAt))}</div>
        ${h.source ? `<div class="small">${esc(dt('source'))} : ${srcLink(h.source)}</div>` : ''}${h.reason ? `<div class="small muted">${esc(h.reason)}</div>` : ''}</li>`).join('')}</ul>` : `<p class="muted small">${esc(dt('noHistory'))}</p>`}</div>
    <details class="card dh-howto"><summary class="muted">${esc(dt('forDevs'))}</summary>
      <p class="small">${esc(dt('tableId'))} : <code>${esc(t.id)}</code> · ${esc(dt('rowId'))} : <code>${esc(r.id)}</code> · v${esc(r.version)} · ${esc(t.source.sourceId || t.source.id)}</p>
      <p class="small">${esc(dt('apiUrl'))} : <code>/api/data/v1/tables/${esc(t.id)}/rows/${esc(encodeURIComponent(r.id))}</code></p>
      <div class="dh-json">${esc(JSON.stringify(r.data, null, 1))}</div>
      ${r.namesNotice ? `<p class="small muted">${esc(dt('namesNote'))}</p>` : ''}</details>`;
  renderFix(tbl, r);
  const lv = location.hash.match(/^#lv-(\d+)$/);
  if (lv && $(`lv-${lv[1]}`)) $(`lv-${lv[1]}`).scrollIntoView({ block: 'center' });
}
const parsePath = (s) => (s.match(/[^.[\]]+/g) || []).map((k) => (/^\d+$/.test(k) ? +k : k));

// Liste des valeurs du formulaire : par niveau quand la table en a, les champs techniques à la fin.
function fixOptions(tbl, d, all) {
  const groups = new Map();
  const tech = [];
  all.forEach((l, i) => {
    const p = pathInfo(tbl, d, l.path);
    const o = `<option value="${i}">${esc(p.label)} = ${esc(short(fmt(l.value, l.path[l.path.length - 1]) ?? l.value, 40))}</option>`;
    if (p.tech) tech.push(o);
    else { const g = p.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(o); }
  });
  const og = (label, opts) => (label ? `<optgroup label="${esc(label)}">${opts.join('')}</optgroup>` : opts.join(''));
  return [...groups].map(([g, o]) => og(g || (groups.size > 1 ? dt('otherVals') : ''), o)).join('') + (tech.length ? og(dt('techVals'), tech) : '');
}

// « Une valeur est fausse ? » : choisir la valeur, donner la bonne, dire comment on le sait. Pas de JSON.
function renderFix(tbl, r) {
  const box = $('dhFix');
  if (!ME.user) { box.innerHTML = `<h2>${esc(dt('wrong'))}</h2><p>${esc(dt('loginToFix'))}</p><a class="btn primary" href="${loginHref()}">${esc(dt('login'))}</a>`; return; }
  const all = leaves(r.data).filter((l) => !['id', 'stoneId', 'damageId'].includes(l.path[0]) && l.value != null && typeof l.value !== 'object').slice(0, 3000);
  const kinds = ['measured', 'estimate', 'game-file'];
  box.innerHTML = `<h2>${esc(dt('wrong'))}</h2><p class="muted">${esc(dt('wrongHelp'))}</p>
    <div class="dh-form">
      <label>${esc(dt('whichValue'))}<select id="fxPath">${fixOptions(tbl, r.data, all)}</select></label>
      <label>${esc(dt('current'))}<input id="fxCur" disabled></label>
      <label>${esc(dt('newValue'))}<input id="fxVal"></label>
      <fieldset class="dh-kinds"><legend>${esc(dt('howKnown'))}</legend>${kinds.map((k, i) => `<label><input type="radio" name="fxKind" value="${k}" ${i ? '' : 'checked'}> ${esc((DL.kindHelpPick || DH.en.kindHelpPick)[k])}</label>`).join('')}</fieldset>
      <label>${esc(dt('srcL'))}<input id="fxSrc" maxlength="300" placeholder="${esc(dt('srcPh'))}"></label>
      <label>${esc(dt('reasonL'))}<textarea id="fxWhy" maxlength="1000" placeholder="${esc(dt('reasonPh'))}"></textarea></label>
      <div><button class="btn primary" id="fxSend">${esc(dt('send'))}</button></div><div id="fxOut"></div>
    </div>
    <details class="dh-adv"><summary class="small muted">${esc(dt('advanced'))}</summary>
      <div class="dh-form"><label>${esc(dt('jsonValue'))}<textarea id="fxJson" class="dh-mono"></textarea></label>
        <button class="btn small" id="fxJsonSend">${esc(dt('send'))}</button><div id="fxJsonOut"></div>
        <p class="small muted">${esc(dt('uploadHelp'))}</p>
        <label>${esc(dt('file'))}<input type="file" id="upF" accept=".json,application/json"></label>
        <button class="btn small" id="upSend">${esc(dt('send'))}</button><div id="upOut"></div></div></details>`;
  const sel = $('fxPath');
  const cur = () => all[+sel.value];
  const sync = () => { const l = cur(); $('fxCur').value = typeof l.value === 'string' ? l.value : json(l.value); $('fxVal').value = ''; $('fxVal').type = typeof l.value === 'number' ? 'number' : 'text'; $('fxJson').value = json(l.value); };
  sel.onchange = sync;
  sync();
  const meta = () => ({ table: tbl, kind: (document.querySelector('input[name=fxKind]:checked') || {}).value, source: $('fxSrc').value, reason: $('fxWhy').value });
  const post = async (body, out) => {
    try { const o = await call('POST', '/api/datahub/proposals', body); msg($(out), true, dt('sent', { id: o.id })); renderMine(); } catch (e) { msg($(out), false, e.message); }
  };
  $('fxSend').onclick = () => {
    const l = cur();
    const raw = $('fxVal').value.trim();
    if (!raw) return msg($('fxOut'), false, dt('badValue'));
    const value = typeof l.value === 'number' ? Number(raw.replace(',', '.')) : typeof l.value === 'boolean' ? /^(1|true|oui|yes|✓)$/i.test(raw) : raw;
    if (typeof l.value === 'number' && !Number.isFinite(value)) return msg($('fxOut'), false, dt('badValue'));
    post({ ...meta(), row: r.id, path: l.path, value }, 'fxOut');
  };
  $('fxJsonSend').onclick = () => {
    let value;
    try { value = JSON.parse($('fxJson').value); } catch { return msg($('fxJsonOut'), false, dt('badJson')); }
    post({ ...meta(), row: r.id, path: cur().path, value }, 'fxJsonOut');
  };
  $('upSend').onclick = async () => {
    const f = $('upF').files[0];
    if (!f) return msg($('upOut'), false, dt('file'));
    let file;
    try { file = JSON.parse(await f.text()); } catch { return msg($('upOut'), false, dt('badJson')); }
    post({ ...meta(), table: file.table || tbl, file }, 'upOut');
  };
  renderContrib(box);
}
// « Mes corrections » sous l'accueil ou la fiche.
function renderContrib(after) {
  if (!ME.user) return;
  const div = document.createElement('div');
  div.className = 'card';
  div.innerHTML = `<h2>${esc(dt('mine'))}</h2><div id="mine"></div>`;
  if (after) after.after(div); else $('contrib').appendChild(div);
  renderMine();
}

function diffTable(p, review) {
  return `<table class="dh-diff"><thead><tr>${review ? '<th><input type="checkbox" data-all></th>' : ''}<th>${esc(dt('row'))}</th><th>${esc(dt('path'))}</th><th>${esc(dt('old'))}</th><th>${esc(dt('newV'))}</th><th></th></tr></thead><tbody>
    ${p.changes.map((c) => `<tr class="${c.conflict ? 'conflict' : ''}">${review ? `<td>${c.status === 'pending' ? `<input type="checkbox" data-c="${c.id}">` : ''}</td>` : ''}
      <td class="dh-mono"><a href="/data?t=${encodeURIComponent(p.table)}&r=${encodeURIComponent(c.row)}" target="_blank">${esc(c.rowLabel || c.row)}</a> <span class="muted small">${esc(c.row)}</span></td><td title="${esc(c.pathText)}">${esc(Array.isArray(c.path) && c.path.length ? pathLabel(p.table, null, c.path) : c.pathText)}</td>
      <td class="old v">${esc(short(c.old, 300))}</td><td class="new v">${esc(short(c.new, 300))}${c.conflict ? `<div class="small" style="color:var(--neg)">${esc(dt('conflict', { v: short(c.current, 80) }))}</div>` : ''}</td>
      <td>${stTag(c.status)}${c.comment ? `<div class="small">💬 ${esc(c.comment)}</div>` : ''}${c.reviewer ? `<div class="small muted">${esc(c.reviewer)}</div>` : ''}
        ${review && c.status === 'pending' ? `<div class="dh-actions"><button class="btn small" data-one="accept" data-id="${c.id}">✔</button><button class="btn small danger" data-one="reject" data-id="${c.id}">✖</button></div>` : ''}</td></tr>`).join('')}
    </tbody></table>${p.total > p.changes.length ? `<p class="muted small">+${p.total - p.changes.length}</p>` : ''}`;
}
const propHead = (p) => `<h3>#${p.id} · <a href="/data?t=${encodeURIComponent(p.table)}">${esc(((IDX && IDX.tables.find((x) => x.id === p.table)) || {}).title || p.table)}</a> ${stTag(p.status)} <span class="muted small">${esc(dt('by', { by: p.by }))} · ${esc(when(p.createdAt))} · ${esc(dt('base', { v: p.baseVersion }))}</span></h3>
  <p class="small">${kindTag(p.kind)} ${esc(dt('source'))} : ${srcLink(p.source)}</p><p class="small muted">${esc(p.reason)}</p>`;
async function renderMine() {
  const box = $('mine');
  if (!box) return;
  const { proposals } = await call('GET', '/api/datahub/proposals?mine=1');
  box.innerHTML = proposals.length ? proposals.map((p) => `<div class="card">${propHead(p)}${diffTable(p, false)}
    ${p.status === 'pending' ? `<div class="dh-actions"><button class="btn small" data-wd="${p.id}">${esc(dt('withdraw'))}</button></div>` : ''}</div>`).join('') : `<p class="muted">${esc(dt('mineNone'))}</p>`;
  box.querySelectorAll('[data-wd]').forEach((b) => (b.onclick = async () => { await call('POST', `/api/datahub/proposals/${b.dataset.wd}/withdraw`); renderMine(); }));
}

// ---------------- /data/review ----------------
let rvTab = 'pending';
async function pageReview() {
  if (!ME.user) { root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1></section><div class="card"><p>${esc(dt('rvOnly'))}</p><a class="btn primary" href="${loginHref()}">${esc(dt('login'))}</a></div>`; return; }
  if (!ME.validator) { root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1></section><div class="card"><p>${esc(dt('rvOnly'))}</p></div>`; return; }
  root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1><p>${esc(dt('rvSub'))}</p><p><a href="/data">← ${esc(dt('title'))}</a></p></section>
    <div class="filters"><div class="seg"><button data-tab="pending" class="${rvTab === 'pending' ? 'on' : ''}">${esc(dt('tabPending'))}</button><button data-tab="done" class="${rvTab === 'done' ? 'on' : ''}">${esc(dt('tabDone'))}</button></div></div>
    <div id="rvList"></div>${ME.admin ? '<div id="rvAdmin"></div>' : ''}`;
  root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { rvTab = b.dataset.tab; pageReview(); }));
  await renderReviewList();
  if (ME.admin) renderAdmin();
}
async function renderReviewList() {
  const box = $('rvList');
  const { proposals } = await call('GET', `/api/datahub/proposals?status=${rvTab}`);
  if (!proposals.length) { box.innerHTML = `<div class="card"><p class="muted">${esc(dt('rvNone'))}</p></div>`; return; }
  box.innerHTML = proposals.map((p) => `<div class="card" data-p="${p.id}">${propHead(p)}${diffTable(p, rvTab === 'pending' && !p.mine)}
    ${rvTab === 'pending' && !p.mine ? `<div class="dh-actions"><input type="text" data-cm placeholder="${esc(dt('comment'))}" maxlength="500">
      <button class="btn small primary" data-sel="accept">${esc(dt('acceptSel'))}</button><button class="btn small danger" data-sel="reject">${esc(dt('rejectSel'))}</button>
      ${(p.counts.pending || 0) > 1 ? `<button class="btn small" data-allp="accept">${esc(dt('acceptAll', { n: p.counts.pending }))}</button><button class="btn small danger" data-allp="reject">${esc(dt('rejectAll', { n: p.counts.pending }))}</button>` : ''}</div><div data-out></div>` : ''}</div>`).join('');
  box.querySelectorAll('[data-p]').forEach((card) => {
    const out = card.querySelector('[data-out]');
    const comment = () => (card.querySelector('[data-cm]') || {}).value || '';
    const send = async (body) => {
      try { await call('POST', '/api/datahub/decide', { ...body, comment: comment() }); await renderReviewList(); } catch (e) { msg(out, false, e.message); }
    };
    const decide = (ids, decision) => (ids.length ? send({ changeIds: ids, decision }) : null);
    card.querySelectorAll('[data-allp]').forEach((b) => (b.onclick = () => send({ proposalId: +card.dataset.p, decision: b.dataset.allp })));
    const all = card.querySelector('[data-all]');
    if (all) all.onchange = () => card.querySelectorAll('[data-c]').forEach((c) => (c.checked = all.checked));
    card.querySelectorAll('[data-one]').forEach((b) => (b.onclick = () => decide([+b.dataset.id], b.dataset.one)));
    card.querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => decide([...card.querySelectorAll('[data-c]:checked')].map((c) => +c.dataset.c), b.dataset.sel)));
  });
}
async function renderAdmin() {
  const box = $('rvAdmin');
  const [{ validators }, { changes }, { audit }, idx] = await Promise.all([call('GET', '/api/datahub/validators'), call('GET', '/api/data/v1/changes?limit=30'), call('GET', '/api/datahub/audit'), call('GET', '/api/data/v1')]);
  box.innerHTML = `<h2>${esc(dt('admin'))}</h2>
    <div class="card"><h3>${esc(dt('validators'))}</h3>
      <ul>${validators.map((v) => `<li>${esc(v.name || '?')} <span class="muted small dh-mono">${esc(v.id)}</span> <button class="btn small" data-rm="${esc(v.id)}">${esc(dt('remove'))}</button></li>`).join('')}</ul>
      <div class="dh-actions"><input type="text" id="vAdd" placeholder="${esc(dt('addVal'))}"><button class="btn small primary" id="vAddB">${esc(dt('add'))}</button></div>
      <div class="dh-actions"><label class="small">${esc(dt('patchL'))} <input type="text" id="pVal" value="${esc(idx.patch)}" maxlength="24" style="width:110px"></label><button class="btn small" id="pSave">${esc(dt('save'))}</button></div><div id="vOut"></div></div>
    <div class="card"><h3>${esc(dt('recent'))}</h3>
      <table class="dh-diff"><tbody>${changes.map((c) => `<tr><td>#${c.id} ${stTag(c.status)}</td><td class="dh-mono">${esc(c.table)} / ${esc(c.row)}<br>${esc(c.pathText)}</td><td class="old v">${esc(short(c.old, 120))}</td><td class="new v">${esc(short(c.new, 120))}</td>
        <td class="small">v${esc(c.version)} · ${esc(c.by || '')} → ${esc(c.reviewer || '')}<br>${esc(when(c.decidedAt))}</td><td>${c.status === 'accepted' ? `<button class="btn small danger" data-rv="${c.id}">${esc(dt('revert'))}</button>` : ''}</td></tr>`).join('')}</tbody></table><div id="rvOut"></div></div>
    <div class="card"><h3>${esc(dt('audit'))}</h3><table class="dh-diff"><tbody>${audit.map((a) => `<tr><td class="small nowrap">${esc(when(a.at))}</td><td>${esc(a.by || '')}</td><td><b>${esc(a.action)}</b> ${esc(a.table || '')}</td><td class="v">${esc(short(a.detail, 200))}</td></tr>`).join('')}</tbody></table></div>`;
  const run = async (fn, out) => { try { await fn(); await renderAdmin(); } catch (e) { msg($(out), false, e.message); } };
  $('vAddB').onclick = () => run(() => call('PUT', '/api/datahub/validators', { add: $('vAdd').value }), 'vOut');
  box.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => run(() => call('PUT', '/api/datahub/validators', { remove: b.dataset.rm }), 'vOut')));
  $('pSave').onclick = () => run(() => call('PUT', '/api/datahub/patch', { patch: $('pVal').value }), 'vOut');
  if (typeof dhReviewersAdmin === 'function') dhReviewersAdmin(box); // demandes de validateur : data-reviewers.js
  box.querySelectorAll('[data-rv]').forEach((b) => (b.onclick = () => {
    const reason = prompt(dt('revertReason'));
    if (reason) run(() => call('POST', '/api/datahub/revert', { changeIds: [+b.dataset.rv], reason }), 'rvOut');
  }));
}

(async () => {
  try { ME = await call('GET', '/api/datahub/me'); } catch { /* hors ligne : lecture seule */ }
  try {
    IDX = await call('GET', withLang('/api/data/v1'));
    if (REVIEW) return await pageReview();
    const q = new URLSearchParams(location.search);
    const t = q.get('t');
    if (t && IDX.tables.some((x) => x.id === t)) await (q.get('r') ? pageRow(t, q.get('r')) : pageTable(t));
    else await pageHome();
  } catch (e) { root.innerHTML = `<div class="card"><p class="muted">${esc(e.message)}</p><p><a href="/data">${esc(dt('back'))}</a></p></div>`; }
})();
