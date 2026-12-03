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
    apiSent: "Sent by a tool through the API (its key)", patchL: "game version", nmPen: "Propose a name for this id", nmTitle: "Name of {what} {id}", nm_tag: "tag", nm_stat: "stat", nm_weapon: "weapon kind", nmCur: "Current name", nmNone: "none yet", nmEn: "Name in English (required)", nmHelp: "The name as the game shows it. Once a validator accepts it, it shows everywhere this id appears, and in the API.", nmStatHelp: "Write {v} where the value goes, e.g. +{v}% Fire Damage. Once accepted, it shows everywhere this stat appears, and in the API.", nmOther: "Other languages (optional)", descPen: "Propose a new description", descEn: "Description in English (required): a blank line separates the parts", descHelp: "Write the numbers as at level 20: the table by level fills in each level’s values.", descNone: "No description yet.", descCommunity: "Text proposed by a player and accepted by a validator, shown at level 20; the table below fills in each level’s values.", lvShortNote: "Only the lines whose values change with the level. “Full text per level” shows the whole description.", lvNoChange: "No line of the description changes with the level.", lvChanges: "What changes", fullText: "Full text per level", shortText: "Only what changes",     propose: 'Propose a correction for this value', pickHelp: 'Click ✎ next to a value on this page to propose a correction, or search it in the technical details.', levelL: 'Level', fieldL: 'Field', searchVals: 'Search a value (name, path or number)', allVals: 'All values ({n})', skTitle: 'Skill', skType: 'Type', skTags: 'Tags', skOtherTags: 'Hidden tags', skMain: 'Main stat', skWeapons: 'Weapons', skNeeds: 'Supports', skExcludes: 'Cannot support', skMana: 'Mana cost multiplier', skCast: 'Cast time', skEff: 'Effectiveness of added damage', skDesc: 'Description', skDescNote: 'Game text (English) from Torchlight of Building, shown at level 20; the table below fills in each level’s values.', skLevels: 'By level', skCharLv: 'Character level', skLines: 'Fixed effects', skAlts: 'Variants', skMinion: 'Minion skills', skDamage: 'Damage values', skDamageNote: 'Values from {t} #{id}: ✎ proposes a correction there.', showAllLv: 'Show all levels ({n})', str: 'Strength', dex: 'Dexterity', int: 'Intelligence', skSlots: 'Slots', skSealed: 'Sealed mana', skFixed: 'Fixed affixes', levelSame: 'Same at every level', skKind: 'Kind', noStatName: 'stat {id} (no name yet)', showAll: 'Show all ({n})', rawToggle: 'Technical details / raw', sameAll: 'Same on every row', usually: 'except where shown', effect: 'Effect', groupN: 'Group {g}',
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
    apiSent: "Envoyé par un outil via l’API (sa clé)", patchL: "version du jeu", nmPen: "Proposer un nom pour cet id", nmTitle: "Nom — {what} {id}", nm_tag: "tag", nm_stat: "stat", nm_weapon: "type d’arme", nmCur: "Nom actuel", nmNone: "pas encore de nom", nmEn: "Nom en anglais (obligatoire)", nmHelp: "Le nom tel que le jeu l’affiche. Une fois accepté par un validateur, il s’affiche partout où cet id apparaît, et dans l’API.", nmStatHelp: "Écris {v} là où va la valeur, par ex. +{v}% Fire Damage. Une fois accepté, il s’affiche partout où cette stat apparaît, et dans l’API.", nmOther: "Autres langues (facultatif)", descPen: "Proposer une nouvelle description", descEn: "Description en anglais (obligatoire) : une ligne vide sépare les parties", descHelp: "Écris les nombres au niveau 20 : le tableau par niveau remplit les valeurs de chaque niveau.", descNone: "Pas encore de description.", descCommunity: "Texte proposé par un joueur et accepté par un validateur, au niveau 20 ; le tableau dessous remplit les valeurs de chaque niveau.", lvShortNote: "Seulement les lignes dont les valeurs changent avec le niveau. « Texte complet par niveau » montre toute la description.", lvNoChange: "Aucune ligne de la description ne change avec le niveau.", lvChanges: "Ce qui change", fullText: "Texte complet par niveau", shortText: "Seulement ce qui change",     propose: 'Proposer une correction pour cette valeur', pickHelp: 'Clique sur ✎ à côté d’une valeur de la page pour proposer une correction, ou cherche-la dans les détails techniques.', levelL: 'Niveau', fieldL: 'Champ', searchVals: 'Chercher une valeur (nom, chemin ou nombre)', allVals: 'Toutes les valeurs ({n})', skTitle: 'Compétence', skType: 'Type', skTags: 'Tags', skOtherTags: 'Tags cachés', skMain: 'Stat principale', skWeapons: 'Armes', skNeeds: 'Soutient', skExcludes: 'Ne soutient pas', skMana: 'Multiplicateur de coût en mana', skCast: 'Temps d’incantation', skEff: 'Efficacité des dégâts ajoutés', skDesc: 'Description', skDescNote: 'Texte du jeu (anglais) tiré de Torchlight of Building, au niveau 20 ; le tableau dessous remplit les valeurs de chaque niveau.', skLevels: 'Par niveau', skCharLv: 'Niveau du personnage', skLines: 'Effets fixes', skAlts: 'Variantes', skMinion: 'Compétences des serviteurs', skDamage: 'Valeurs de dégâts', skDamageNote: 'Valeurs de {t} #{id} : ✎ propose une correction là-bas.', showAllLv: 'Tous les niveaux ({n})', str: 'Force', dex: 'Dextérité', int: 'Intelligence', skSlots: 'Emplacements', skSealed: 'Mana scellé', skFixed: 'Affixes fixes', levelSame: 'Pareil à chaque niveau', skKind: 'Genre', noStatName: 'stat {id} (pas encore de nom)', showAll: 'Tout afficher ({n})', rawToggle: 'Détails techniques / brut', sameAll: 'Pareil sur chaque ligne', usually: 'sauf là où c’est indiqué', effect: 'Effet', groupN: 'Groupe {g}',
  },
  // Russe et chinois : seulement les textes des tableaux de valeurs ; le reste retombe sur l'anglais.
  ru: { apiSent: "Отправлено инструментом через API (его ключ)", patchL: "версия игры", nmPen: "Предложить название для этого id", nmTitle: "Название: {what} {id}", nm_tag: "тег", nm_stat: "стат", nm_weapon: "тип оружия", nmCur: "Текущее название", nmNone: "пока нет", nmEn: "Название на английском (обязательно)", nmHelp: "Название, как его показывает игра. После одобрения валидатором оно появится везде, где встречается этот id, и в API.", nmStatHelp: "Пишите {v} на месте значения, например +{v}% Fire Damage. После одобрения появится везде, где встречается этот стат, и в API.", nmOther: "Другие языки (необязательно)", descPen: "Предложить новое описание", descEn: "Описание на английском (обязательно): пустая строка разделяет части", descHelp: "Пишите числа для 20 уровня: таблица по уровням подставит значения каждого уровня.", descNone: "Описания пока нет.", descCommunity: "Текст предложен игроком и одобрен валидатором, на 20 уровне; таблица ниже подставляет значения каждого уровня.", lvShortNote: "Только строки, значения которых меняются с уровнем. «Полный текст по уровням» показывает всё описание.", lvNoChange: "Ни одна строка описания не меняется с уровнем.", lvChanges: "Что меняется", fullText: "Полный текст по уровням", shortText: "Только изменения", propose: 'Предложить исправление', pickHelp: 'Нажмите ✎ рядом со значением, чтобы предложить исправление, или найдите его в технических деталях.', levelL: 'Уровень', fieldL: 'Поле', searchVals: 'Поиск значения', allVals: 'Все значения ({n})', skTitle: 'Умение', skType: 'Тип', skTags: 'Теги', skOtherTags: 'Скрытые теги', skMain: 'Основной атрибут', skWeapons: 'Оружие', skNeeds: 'Поддерживает', skExcludes: 'Не поддерживает', skMana: 'Множитель затрат маны', skCast: 'Время применения', skEff: 'Эффективность добавленного урона', skDesc: 'Описание', skDescNote: 'Текст игры (английский) из Torchlight of Building, на 20 уровне; таблица ниже подставляет значения каждого уровня.', skLevels: 'По уровням', skCharLv: 'Уровень персонажа', skLines: 'Постоянные эффекты', skAlts: 'Варианты', skMinion: 'Умения миньонов', skDamage: 'Значения урона', skDamageNote: 'Значения из {t} #{id}: ✎ предлагает исправление там.', showAllLv: 'Все уровни ({n})', str: 'Сила', dex: 'Ловкость', int: 'Интеллект', skSlots: 'Слоты', skSealed: 'Запечатанная мана', skFixed: 'Фиксированные аффиксы', levelSame: 'Одинаково на всех уровнях', skKind: 'Вид', noStatName: 'стат {id} (пока без названия)', showAll: 'Показать все ({n})', rawToggle: 'Технические детали / сырые данные', sameAll: 'Одинаково во всех строках', usually: 'кроме указанных строк', effect: 'Эффект', groupN: 'Группа {g}' },
  zh: { apiSent: "由工具通过 API 发送（其密钥）", patchL: "游戏版本", nmPen: "为此 id 提出名称", nmTitle: "{what} {id} 的名称", nm_tag: "标签", nm_stat: "属性", nm_weapon: "武器类型", nmCur: "当前名称", nmNone: "暂无", nmEn: "英文名称（必填）", nmHelp: "游戏中显示的名称。验证者接受后，会显示在此 id 出现的所有地方以及 API 中。", nmStatHelp: "在数值的位置写 {v}，例如 +{v}% Fire Damage。接受后，会显示在此属性出现的所有地方以及 API 中。", nmOther: "其他语言（可选）", descPen: "提出新的描述", descEn: "英文描述（必填）：用空行分隔各部分", descHelp: "按 20 级填写数字：等级表会填入每级的数值。", descNone: "暂无描述。", descCommunity: "由玩家提出并经验证者接受的文本，为 20 级数值；下表填入每级数值。", lvShortNote: "只显示数值随等级变化的行。“每级完整文本”显示全部描述。", lvNoChange: "描述中没有随等级变化的行。", lvChanges: "变化内容", fullText: "每级完整文本", shortText: "只看变化", propose: '为此数值提出修正', pickHelp: '点击数值旁的 ✎ 提出修正，或在技术细节中搜索。', levelL: '等级', fieldL: '字段', searchVals: '搜索数值', allVals: '全部数值（{n}）', skTitle: '技能', skType: '类型', skTags: '标签', skOtherTags: '隐藏标签', skMain: '主属性', skWeapons: '武器', skNeeds: '辅助', skExcludes: '不能辅助', skMana: '魔力消耗倍率', skCast: '施法时间', skEff: '附加伤害效用', skDesc: '描述', skDescNote: '游戏文本（英文），来自 Torchlight of Building，为 20 级数值；下表填入每级数值。', skLevels: '按等级', skCharLv: '角色等级', skLines: '固定效果', skAlts: '变体', skMinion: '召唤物技能', skDamage: '伤害数值', skDamageNote: '数值来自 {t} #{id}：✎ 在那里提出修正。', showAllLv: '全部等级（{n}）', str: '力量', dex: '敏捷', int: '智慧', skSlots: '槽位', skSealed: '封印魔力', skFixed: '固定词缀', levelSame: '每级相同', skKind: '种类', noStatName: '属性 {id}（暂无名称）', showAll: '全部显示（{n}）', rawToggle: '技术细节 / 原始数据', sameAll: '每行相同', usually: '标注的行除外', effect: '效果', groupN: '组 {g}' },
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
const isIdKey = (k) => typeof k === 'string' && (ID_KEYS.has(k) || /(Id|Ids|Refs|Tags|Attributes|Slots)$/.test(k) || k === 'slots');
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
let TX = { texts: {}, stats: {}, tags: {} };
// Page affichée : la correction d'une valeur vise cette table et cette ligne, sauf un ✎ qui dit les siennes.
let PAGE = { tbl: null, r: null };
const TAG_KEYS = new Set(['tags', 'needs', 'excludes', 'addsTags', 'removesTags', 'ruleTags', 'linkTags', 'groupTags', 'buffTags', 'mine', 'others', 'notMine', 'notOthers']);
// ✎ : propose une correction pour la valeur à ce chemin (data-fix), dans une autre table/ligne si data-fix-t/-r.
const pen = (p, t, row) => (p ? ` <button class="dh-pen" type="button" data-fix="${esc(JSON.stringify(p))}"${t ? ` data-fix-t="${esc(t)}" data-fix-r="${esc(row)}"` : ''} title="${esc(dt('propose'))}" aria-label="${esc(dt('propose'))}">✎</button>` : '');
// Tags : leur nom quand on le connaît, sinon le numéro brut.
// ✎ « proposer un nom » pour un id (tag, stat, type d'arme), connu ou pas : la proposition va sur l'id lui-même.
const namePen = (kind, id, cur) => ` <button class="dh-pen dh-pen-nm" type="button" data-nm="${esc(`${kind}:${id}`)}" data-nm-cur="${esc(cur || '')}" title="${esc(dt('nmPen'))}" aria-label="${esc(dt('nmPen'))}">✎</button>`;
const tagName = (x) => { const t = TX.tags[String(x)]; return t ? t[API_LANG] || t.en : null; };
const tagHtml = (ids) => [].concat(ids).flat(Infinity).map((x) => (tagName(x) ? `<span class="dh-chip">${esc(tagName(x))}</span>` : idTag(x) + namePen('tag', x))).join(' ');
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
  const sPen = (e) => namePen('stat', effStat(e), (TX.stats[String(effStat(e))] || {}).t);
  if (exact) return `${esc(exact)}${effects.map(effTags).join('')} ${effects.map((e) => idTag(effStat(e)) + sPen(e)).join(' ')}`;
  if (!effects.length) return ranges.length ? esc(ranges.map((r) => rangeText(r)).join(', ')) : '–';
  return effects.map((e, i) => `<div>${esc(statText(effStat(e), ranges.length === effects.length ? ranges[i] : ranges.length === 1 ? ranges[0] : null))}${effTags(e)} ${idTag(effStat(e))}${sPen(e)}</div>`).join('');
}
const MAX_ROWS = 10;
const moreBtn = (n) => (n > MAX_ROWS ? `<button class="btn small dh-showall" data-showall>${esc(dt('showAll', { n }))}</button>` : '');
const hideCls = (i) => (i >= MAX_ROWS ? ' class="dh-hide"' : '');
const rawBox = (v) => `<details class="dh-raw"><summary class="small muted">${esc(dt('rawToggle'))}</summary><div class="dh-json">${esc(JSON.stringify(v, null, 1))}</div></details>`;
// Tableau d'objets lisible : colonnes vides retirées, colonnes identiques partout dites une fois au-dessus, effets en texte,
// ids en petit, 10 lignes puis « Tout afficher », le détail brut replié dessous.
function objectTable(v, depth, p) {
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
  const cell = (x, c, i) => (c in usual && same(x[c] ?? null, usual[c]) ? '' : renderValue(x[c], c, depth + 1, p && [...p, i, c]));
  let last;
  const body = v.map((x, i) => {
    const g = groups && !same(x.group, last) ? `<tr class="dh-grp${i >= MAX_ROWS ? ' dh-hide' : ''}"><td colspan="${shown.length + (fx ? 2 : 1)}">${esc(dt('groupN', { g: x.group }))}${perGroup.filter((c) => !isEmpty(x[c])).map((c) => ` · ${esc(fieldLabel(c))} ${renderValue(x[c], c, depth + 1)}`).join('')}</td></tr>` : '';
    last = x.group;
    return `${g}<tr${hideCls(i)}>${fx ? '' : `<td class="muted">${i + 1}</td>`}${shown.map((c) => `<td${isIdKey(c) && typeof x[c] === 'number' ? ' class="nw"' : ''}>${cell(x, c, i)}</td>`).join('')}${fx ? `<td>${effectsHtml(x)}</td><td class="r">${x.id != null ? idTag(x.id) : ''}</td>` : ''}</tr>`;
  }).join('');
  return `<div class="dh-objtable">${head}<div class="dh-tablewrap"><table class="dh-vt"><thead><tr>${fx ? '' : '<th>#</th>'}${shown.map((c) => `<th>${esc(fieldLabel(c))}</th>`).join('')}${fx ? `<th>${esc(dt('effect'))}</th><th class="r">Id</th>` : ''}</tr></thead><tbody>${body}</tbody></table></div>${moreBtn(v.length)}${depth <= 1 ? rawBox(v) : ''}</div>`;
}
// Rendu d'une valeur structurée : objets en liste « champ : valeur », tableaux d'objets en vrai tableau.
function renderValue(v, k, depth = 0, p = null) {
  if ((k === 'statId' || k === 'stat') && typeof v === 'number') return `${esc(statText(v))} ${idTag(v)}${pen(p)}`;
  if (TAG_KEYS.has(k) && Array.isArray(v) && v.flat(Infinity).length && v.flat(Infinity).every((x) => typeof x === 'number')) return `${tagHtml(v)}${pen(p)}`;
  if (k === 'ranges' && Array.isArray(v) && v.length && v.every((r) => Array.isArray(r) && r.every((x) => typeof x === 'number'))) return esc(v.map((r) => rangeText(r)).join(', '));
  // Liste de numéros d'affixes ou de paliers dont on a le texte : une ligne par texte, le numéro en petit.
  if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'number') && v.some((x) => TX.texts[String(x)])) {
    return `<ul class="dh-txl">${v.map((x, i) => `<li${hideCls(i)}>${esc(TX.texts[String(x)] || '–')} ${idTag(x)}</li>`).join('')}</ul>${moreBtn(v.length)}`;
  }
  const f = fmt(v, k);
  if (f !== null) return esc(f) + pen(p);
  if (depth > 3) return `<span class="dh-mono small">${esc(short(v, 200))}</span>`;
  if (Array.isArray(v)) {
    if (v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) return objectTable(v, depth, p);
    return `<ol class="dh-ol">${v.map((x, i) => `<li${hideCls(i)}>${renderValue(x, k, depth + 1, p && [...p, i])}</li>`).join('')}</ol>${moreBtn(v.length)}`;
  }
  // Un affixe (effects + ranges) : ses effets en texte, sur une seule ligne « Effet ».
  const entries = Object.entries(v).filter(([kk, x]) => !(Array.isArray(v.effects) && (kk === 'effects' || kk === 'ranges')) && !(depth > 0 && isEmpty(x)));
  const fxLine = Array.isArray(v.effects) ? `<dt>${esc(dt('effect'))}</dt><dd>${effectsHtml(v)}</dd>` : '';
  return `<dl class="dh-dl">${fxLine}${entries.map(([kk, x]) => `<dt>${esc(fieldLabel(kk))}</dt><dd>${renderValue(x, kk, depth + 1, p && [...p, kk])}</dd>`).join('')}</dl>`;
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
function levelView(tbl, d, ctx = {}) {
  if (tbl === 'skill-damage' && Array.isArray(d.levels)) {
    const parts = [];
    (d.levels[0].parts || []).forEach((p, pi) => p.forEach((e, ei) => { if ((e.values || []).some((_, vi) => d.levels.some((l) => (((l.parts[pi] || [])[ei] || {}).values || [])[vi]))) parts.push([pi, ei]); }));
    const cols = parts.flatMap(([pi, ei]) => {
      const suffix = parts.length > 1 ? ` (${dt('part', { n: parts.indexOf(parts.find((x) => x[0] === pi && x[1] === ei)) + 1 })})` : '';
      return [{ h: dt('minDmg') + suffix, get: (l) => (((l.parts[pi] || [])[ei] || {}).values || [])[0], path: (i) => ['levels', i, 'parts', pi, ei, 'values', 0] }, { h: dt('maxDmg') + suffix, get: (l) => (((l.parts[pi] || [])[ei] || {}).values || [])[1], path: (i) => ['levels', i, 'parts', pi, ei, 'values', 1] }];
    });
    cols.push({ h: dt('eff'), get: (l) => l.effectiveness, pct: true, path: (i) => ['levels', i, 'effectiveness'] });
    return levelTable(d.levels.map((l) => l.level), cols, d.levels, ctx) + levelRest(d.levels, [['effectiveness'], ...parts.flatMap(([pi, ei]) => [['parts', pi, ei, 'values', 0], ['parts', pi, ei, 'values', 1]]), ['level']], ctx);
  }
  if (tbl === 'attack-coefficients' && Array.isArray(d.weaponDamagePct)) return levelTable(d.weaponDamagePct.map((_, i) => i + 1), [{ h: fieldLabel('weaponDamagePct'), get: (x) => x, pct: true, path: (i) => ['weaponDamagePct', i] }], d.weaponDamagePct, ctx);
  if (tbl === 'direct-dot-curves' && Array.isArray(d.ranges)) return levelTable(d.ranges.map((_, i) => i + 1), [{ h: dt('minDmg'), get: (x) => x[0], path: (i) => ['ranges', i, 0] }, { h: dt('maxDmg'), get: (x) => x[1], path: (i) => ['ranges', i, 1] }], d.ranges, ctx);
  return null;
}
// Tableau par niveau : une valeur qui change par rapport au niveau d'avant ressort (dh-chg) ; ✎ sur chaque case.
function levelTable(levels, cols, items, ctx = {}) {
  return `<div class="dh-tablewrap"><table class="dh-vt dh-levels"><thead><tr><th>${esc(dt('level'))}</th>${cols.map((c) => `<th class="r">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>
    ${items.map((x, i) => `<tr id="lv-${levels[i]}"><td><b>${esc(levels[i])}</b></td>${cols.map((c) => { const v = c.get(x); const chg = i > 0 && v != null && v !== c.get(items[i - 1]); return `<td class="r${chg ? ' dh-chg' : ''}">${v == null ? '–' : esc(nf3.format(v) + (c.pct ? ' %' : ''))}${v != null && c.path ? pen(c.path(i), ctx.t, ctx.r) : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// Autres champs de chaque niveau (genre, genre des parties, attributs…) : dits une fois s'ils sont pareils partout,
// sinon une ligne par niveau. Rien ne reste caché dans le formulaire.
function levelRest(items, shownPaths, ctx = {}) {
  const shownKeys = new Set(shownPaths.map((x) => JSON.stringify(x)));
  const rel = new Map();
  items.forEach((x, i) => leaves(x).forEach((l) => { const k = JSON.stringify(l.path); if (shownKeys.has(k) || l.value == null || (typeof l.value === 'object' && !Array.isArray(l.value))) return; if (!rel.has(k)) rel.set(k, []); rel.get(k)[i] = l.value; }));
  const lab = (path) => path.map((k, j) => (typeof k === 'number' ? (path[j - 1] === 'parts' ? dt('part', { n: k + 1 }) : `#${k + 1}`) : fieldLabel(k))).join(' · ');
  const constant = [];
  const varying = [];
  for (const [k, vals] of rel) (vals.every((v) => same(v, vals[0])) && vals.length === items.length ? constant : varying).push([JSON.parse(k), vals]);
  if (!constant.length && !varying.length) return '';
  return `<p class="small muted dh-same">${esc(dt('levelSame'))} : ${constant.map(([path, vals]) => `${esc(lab(path))} <b>${esc(fmt(vals[0], path.filter((x) => typeof x === 'string').pop()) ?? short(vals[0], 40))}</b>`).join(' · ')}</p>${varying.length ? `<details class="dh-raw"><summary class="small muted">${esc(dt('rawToggle'))}</summary><ul class="small">${varying.map(([path, vals]) => `<li>${esc(lab(path))} : ${vals.map((v, i) => `${i + 1}: ${esc(fmt(v, path.filter((x) => typeof x === 'string').pop()) ?? short(v, 30))}`).join(' · ')}</li>`).join('')}</ul></details>` : ''}`;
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

// ---------------- Fiche d'une compétence (pierre ou support) ----------------
const tagChips = (arr) => (arr || []).map((t) => (t.name ? `<span class="dh-chip">${esc(t.name)}${namePen('tag', t.id, t.name)}</span>` : idTag(t.id) + namePen('tag', t.id))).join(' ');
const MAX_LV = 20;
// Fiches de compétences : les tableaux par niveau s'arrêtent au niveau 20 (les chemins des ✎ restent les mêmes).
const capLv = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, ['levels', 'weaponDamagePct'].includes(k) && Array.isArray(v) ? v.slice(0, MAX_LV) : v]));
// Description du TOB (au niveau 20) avec les valeurs d'un niveau : un nombre égal à la valeur de niveau 20 d'une série
// qui varie prend la valeur de ce niveau ; il ressort s'il change par rapport au niveau d'avant.
function fillLevel(text, lv, i) {
  const series = Object.values(lv).filter((a) => Array.isArray(a) && a.length > i && a.every((x) => typeof x === 'number') && a.some((x) => x !== a[0]));
  const map = new Map();
  const ref = (a) => a[Math.min(19, a.length - 1)];
  for (const a of series) {
    const k = String(ref(a));
    const v = [a[i], i > 0 ? a[i - 1] : a[i]];
    if (map.has(k) && (map.get(k)[0] !== v[0])) map.set(k, null); else if (!map.has(k)) map.set(k, v);
  }
  let out = '';
  let at = 0;
  for (const m of text.matchAll(/\d+(?:\.\d+)?/g)) {
    out += esc(text.slice(at, m.index));
    const v = map.get(m[0]);
    out += v ? (v[0] !== v[1] ? `<mark class="dh-chg">${esc(String(v[0]))}</mark>` : esc(String(v[0]))) : esc(m[0]);
    at = m.index + m[0].length;
  }
  return (out + esc(text.slice(at))).replace(/\n/g, '<br>');
}
function skillView(r) {
  const s = r.skill;
  if (!s) return '';
  const tob = s.tob || {};
  // Séries par niveau : celles du TOB et celles des modèles des supports (« +{value}% chance… »).
  const lv = { ...(tob.levelValues || {}), ...Object.fromEntries((tob.templates || []).map((t, i) => ['tpl' + i, t.levelValues || []])) };
  const named = s.tags.filter((t) => t.name);
  const hidden = s.tags.filter((t) => !t.name).concat(s.ruleTags || []);
  const span = (a) => (Array.isArray(a) && a.length ? (a[0] === a[Math.min(19, a.length - 1)] ? nf3.format(a[0]) : `${nf3.format(a[0])} → ${nf3.format(a[Math.min(19, a.length - 1)])}`) : null);
  const curveText = (v) => (Array.isArray(v) ? (v.length && Array.isArray(v[0]) ? [v[0][1], v[v.length - 1][1]] : v) : [v, v]);
  const lines = [...(s.lines || []), ...(s.lines2 || [])].map(([st, v]) => `<li>${esc(statText(st, curveText(v)))} ${idTag(st)}${namePen('stat', st, (TX.stats[String(st)] || {}).t)}</li>`).join('');
  const dl = [
    [dt('skType'), `${esc(tob.type || s.kind || '–')} ${s.kind && tob.type ? `<span class="muted small">(${esc(s.kind)})</span>` : ''}`],
    [dt('skTags'), tagChips(named) || '–'],
    hidden.length && [dt('skOtherTags'), tagChips(hidden)],
    tob.mainStats && [dt('skMain'), esc(tob.mainStats.map((x) => dt(x)).join(', '))],
    s.weapons && [dt('skWeapons'), s.weapons.map((w) => `${w.name ? esc(w.name) : idTag(w.id)}${namePen('weapon', w.id, w.name)}`).join(', ')],
    s.needs && [dt('skNeeds'), s.needs.map(tagChips).join(' <span class="muted">/</span> ')],
    s.excludes && [dt('skExcludes'), s.excludes.map(tagChips).join(' <span class="muted">/</span> ')],
    (tob.manaCostMultiplierPct != null || s.mana) && [dt('skMana'), esc(tob.manaCostMultiplierPct != null ? `${nf3.format(tob.manaCostMultiplierPct)} %` : `${span(s.mana.map((x) => x[1]))} %`)],
    tob.sealedManaPct != null && [dt('skSealed'), esc(`${nf3.format(tob.sealedManaPct)} %`)],
    span(lv.castTime) && [dt('skCast'), esc(`${span(lv.castTime)} s`)],
    span(lv.addedDmgEffPct) && [dt('skEff'), esc(`${span(lv.addedDmgEffPct)} %`)],
    s.slots && [dt('skSlots'), esc(s.slots.join(', '))],
    tob.minionSkills && [dt('skMinion'), esc(tob.minionSkills.join(', '))],
    lines && [dt('skLines'), `<ul class="dh-txl">${lines}</ul>`],
    tob.fixedAffixes && [dt('skFixed'), tob.fixedAffixes.map((x) => esc(x)).join('<br>')],
    s.alts && s.alts.length && [dt('skAlts'), s.alts.map((a) => `<a href="${rowHref(a.table, a.id)}">${esc(a.label)}</a>`).join(' · ')],
  ].filter(Boolean);
  const desc = Array.isArray(tob.description) ? tob.description : [];
  // Par niveau : niveau du personnage requis, efficacité, la description détaillée (ou les modèles des supports) remplie.
  // La page s'arrête au niveau 20 (les données brutes peuvent aller plus loin).
  const n = Math.min(MAX_LV, Math.max((s.charLevel || []).length, ...Object.values(lv).map((a) => (Array.isArray(a) ? a.length : 0)), ...(tob.templates || []).map((t) => (t.levelValues || []).length), 0));
  const detail = desc.length > 1 ? desc.slice(1) : desc;
  // Lignes de la description, chacune avec le nom de sa partie (« Pummel: ») ; ne restent dans le tableau court que celles
  // dont une valeur change avec le niveau, une seule fois même si plusieurs parties la disent.
  const strip = (h) => h.replace(/<[^>]+>/g, '');
  const varies = (text) => n > 1 && strip(fillLevel(text, lv, 0)) !== strip(fillLevel(text, lv, n - 1));
  const vary = new Map();
  for (const d of detail) {
    const ls = d.split('\n');
    const part = ls.length > 1 && /:\s*$/.test(ls[0]) ? ls.shift().replace(/:\s*$/, '') : null;
    for (const l of ls) if (l.trim() && varies(l)) { if (!vary.has(l)) vary.set(l, []); if (part && !vary.get(l).includes(part)) vary.get(l).push(part); }
  }
  const tplLine = (t, i) => { const chg = i > 0 && t.levelValues[i] !== t.levelValues[i - 1]; return esc(t.template).replace('{value}', chg ? `<mark class="dh-chg">${esc(String(t.levelValues[i]))}</mark>` : esc(String(t.levelValues[i]))); };
  const tpls = detail.length ? [] : (tob.templates || []).filter((t) => Array.isArray(t.levelValues) && t.levelValues.length);
  const tplVary = tpls.filter((t) => t.levelValues.slice(0, n).some((v, _, a) => v !== a[0]));
  const tplSame = tpls.filter((t) => !tplVary.includes(t));
  const eff = lv.addedDmgEffPct;
  const effVaries = Array.isArray(eff) && eff.slice(0, n).some((v, _, a) => v !== a[0]);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const brief = [...[...vary].map(([l, parts]) => `${parts.length ? `<span class="muted">${esc(parts.join(', '))}:</span> ` : ''}${fillLevel(l, lv, i)}`),
      ...tplVary.filter((t) => t.levelValues[i] != null).map((t) => tplLine(t, i))];
    const full = [...detail.map((d) => fillLevel(d, lv, i)), ...tpls.filter((t) => t.levelValues[i] != null).map((t) => tplLine(t, i))];
    const cl = (s.charLevel || [])[i];
    rows.push(`<tr id="lv-${i + 1}"><td><b>${i + 1}</b></td><td class="r${i > 0 && cl !== s.charLevel[i - 1] ? ' dh-chg' : ''}">${cl == null ? '–' : esc(String(cl))}</td>
      ${effVaries ? `<td class="r nw">${eff[i] == null ? '–' : `${fillLevel(String(eff[Math.min(19, eff.length - 1)]), { e: eff }, i)} %`}</td>` : ''}
      <td class="dh-desc"><div class="dh-lshort">${brief.map((x) => `<div>${x}</div>`).join('') || '–'}</div><div class="dh-lfull">${full.map((x) => `<div>${x}</div>`).join('') || '–'}</div></td></tr>`);
  }
  const damage = (s.damage || []).map((x) => { const v = levelView(x.table, capLv(x.data), { t: x.table, r: x.id }); return v ? `<h3>${esc(x.tableTitle)}${x.sub ? ` · ${esc(x.sub)}` : ''}</h3><p class="small muted">${esc(dt('skDamageNote', { t: x.tableTitle, id: x.id }))} <a href="${rowHref(x.table, x.id)}">${esc(x.id)}</a></p>${v}` : ''; }).join('');
  const descPen = ` <button class="dh-pen" type="button" data-desc="${esc(String(r.id))}" title="${esc(dt('descPen'))}" aria-label="${esc(dt('descPen'))}">✎</button>`;
  const hasShort = vary.size || tplVary.length;
  return `<div class="card dh-skill"><h2>${esc(dt('skTitle'))}</h2><dl class="dh-dl">${dl.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl></div>
    <div class="card"><h2>${esc(dt('skDesc'))}${descPen}</h2>${desc.length ? desc.map((d) => `<p>${esc(d).replace(/\n/g, '<br>')}</p>`).join('') : `<p class="muted">${esc(dt('descNone'))}</p>`}
      ${desc.length ? `<p class="small muted">${esc(dt(s.descSource === 'community' ? 'descCommunity' : 'skDescNote'))}</p>` : ''}</div>
    ${n ? `<div class="card"><h2>${esc(dt('skLevels'))}</h2>${tplSame.length ? `<p class="small muted dh-same">${esc(dt('levelSame'))} : ${tplSame.map((t) => tplLine(t, 0)).join(' · ')}</p>` : ''}
      <p class="small muted">${esc(dt(hasShort ? 'lvShortNote' : 'lvNoChange'))}</p>
      <div class="dh-tablewrap"><table class="dh-vt dh-levels"><thead><tr><th>${esc(dt('levelL'))}</th><th class="r">${esc(dt('skCharLv'))}</th>${effVaries ? `<th class="r">${esc(dt('skEff'))}</th>` : ''}<th>${esc(dt('lvChanges'))}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      ${detail.length || tpls.length ? `<button class="btn small" type="button" data-fulltext>${esc(dt('fullText'))}</button>` : ''}</div>` : ''}
    ${damage ? `<div class="card"><h2>${esc(dt('skDamage'))}</h2>${damage}</div>` : ''}`;
}

// ---------------- /data?t=&r= : fiche d'une entrée ----------------
async function pageRow(tbl, id) {
  const r = await call('GET', withLang(`/api/data/v1/tables/${encodeURIComponent(tbl)}/rows/${encodeURIComponent(id)}`));
  TX = { texts: r.texts || {}, stats: r.stats || {}, tags: r.tags || {} };
  PAGE = { tbl, r };
  const t = r.table;
  const ov = r.values || {};
  const view = levelView(tbl, r.skill ? capLv(r.data) : r.data, { t: tbl, r: r.id });
  const shown = view ? Object.fromEntries(Object.entries(r.data).filter(([k]) => !['levels', 'weaponDamagePct', 'ranges', 'id', 'stoneId', 'damageId'].includes(k))) : Object.fromEntries(Object.entries(r.data).filter(([k]) => k !== 'id'));
  const otherNames = r.names ? Object.entries(r.names).filter(([l, n]) => n !== r.label).map(([l, n]) => `${n} (${l})`) : [];
  root.innerHTML = `<p><a href="/data">${esc(dt('back'))}</a> <span class="muted">› ${esc(t.groupTitle)} › <a href="/data?t=${esc(t.id)}">${esc(t.title)}</a></span></p>
    <section class="pagehead dh-rowhead">${iconImg(r.icon, 64)}<div><h1>${esc(r.label)}</h1>
      <p>${r.sub ? `${esc(r.sub)} · ` : ''}${esc(t.title)}${otherNames.length ? ` · <span class="muted">${esc(otherNames.join(' · '))}</span>` : ''}</p></div></section>
    ${skillView(r)}
    <div class="card dh-where"><b>${esc(dt('whereFrom'))}</b>
      <p>${kindTag(r.kind, r.kindLabel)} ${esc(dt('kindIs', { kind: r.kindLabel, help: r.kindHelp || '' }))}</p>
      <p>${esc(dt('srcIs', { src: r.source.text }))} ${r.source.url ? `<a href="${esc(r.source.url)}" target="_blank" rel="noopener" class="small">${esc(dt('srcOpen'))}</a>` : ''}</p>
      ${Object.keys(ov).length ? `<p class="small">${esc(dt('ownSource'))} : ${Object.entries(ov).map(([k, o]) => `${esc(pathLabel(tbl, r.data, parsePath(k)))} — ${esc((IDX.kinds[o.kind] || {}).label || o.kind)}, ${srcLink(o.source)}`).join(' ; ')}</p>` : ''}
      ${r.pendingChanges ? `<p class="small muted">⏳ ${esc(dt('pendingN', { n: r.pendingChanges }))}</p>` : ''}</div>
    ${r.related && r.related.length ? `<div class="card"><b>${esc(dt('related'))}</b> : ${r.related.map((x) => `<a href="${rowHref(x.table, x.id)}">${esc(x.tableTitle)}${x.sub ? ` (${esc(x.sub)})` : ''}</a>`).join(' · ')}</div>` : ''}
    ${view ? `<div class="card"><h2>${esc(dt('byLevel'))}</h2>${view}</div>` : ''}
    ${Object.keys(shown).length ? `<div class="card"><h2>${esc(dt('values'))}</h2>${renderValue(shown, undefined, 0, [])}</div>` : ''}
    <div class="card" id="dhFix"></div>
    <div class="card"><h2>${esc(dt('history'))}</h2>
      ${r.history.length ? `<ul class="dh-hist">${r.history.map((h) => `<li>${h.status === 'reverted' || h.revertOf ? `<b>${esc(dt('reverted'))}</b> · ` : ''}<b>${esc(pathLabel(tbl, r.data, h.path))}</b> : ${esc(short(fmt(h.old) ?? h.old, 80))} → <b>${esc(short(fmt(h.new) ?? h.new, 80))}</b>
        <div class="small muted">${esc(dt('correctedBy', { v: h.version, by: h.by || '?', rev: h.reviewer || '?' }))} · ${esc(when(h.decidedAt))}</div>
        ${h.source ? `<div class="small">${esc(dt('source'))} : ${srcLink(h.source)}</div>` : ''}${h.reason ? `<div class="small muted">${esc(h.reason)}</div>` : ''}</li>`).join('')}</ul>` : `<p class="muted small">${esc(dt('noHistory'))}</p>`}</div>
    <details class="card dh-howto"><summary class="muted">${esc(dt('forDevs'))}</summary>
      <p class="small">${esc(dt('tableId'))} : <code>${esc(t.id)}</code> · ${esc(dt('rowId'))} : <code>${esc(r.id)}</code> · v${esc(r.version)} · ${esc(t.source.sourceId || t.source.id)}</p>
      <p class="small">${esc(dt('apiUrl'))} : <code>/api/data/v1/tables/${esc(t.id)}/rows/${esc(encodeURIComponent(r.id))}</code></p>
      <div id="fxTech"></div>
      <div class="dh-json">${esc(JSON.stringify(r.data, null, 1))}</div>
      ${r.namesNotice ? `<p class="small muted">${esc(dt('namesNote'))}</p>` : ''}</details>`;
  renderFix(tbl, r);
  renderTechList(tbl, r);
  const lv = location.hash.match(/^#lv-(\d+)$/);
  if (lv && $(`lv-${lv[1]}`)) $(`lv-${lv[1]}`).scrollIntoView({ block: 'center' });
}
const parsePath = (s) => (s.match(/[^.[\]]+/g) || []).map((k) => (/^\d+$/.test(k) ? +k : k));

// ---------- Proposer une correction : ✎ à côté de chaque valeur, le formulaire s'ouvre sur elle ----------
const getAt = (d, p) => p.reduce((o, k) => (o == null ? undefined : o[k]), d);
const lastKey = (p) => p.filter((k) => typeof k === 'string').pop();
// Données d'une ligne affichée : la fiche elle-même, ou une ligne de dégâts montrée sur la fiche d'une compétence.
function rowData(t, row) {
  if (t === PAGE.tbl && row === PAGE.r.id) return PAGE.r.data;
  const x = ((PAGE.r.skill || {}).damage || []).find((y) => y.table === t && y.id === row);
  return x ? x.data : null;
}
function renderFix(tbl, r) {
  const box = $('dhFix');
  box.innerHTML = `<h2>${esc(dt('wrong'))}</h2><p class="muted">${esc(dt('pickHelp'))}</p>${ME.user ? '' : `<p>${esc(dt('loginToFix'))}</p><a class="btn primary" href="${loginHref()}">${esc(dt('login'))}</a>`}<div id="fxForm"></div>`;
  renderContrib(box);
}
function openFix(t, row, path) {
  const box = $('fxForm');
  const d = rowData(t, row);
  if (!box || !d) return;
  box.closest('.card').scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (!ME.user) return;
  // Champ « par niveau » : le niveau d'abord, puis le champ de ce niveau.
  const arrKey = typeof path[1] === 'number' && Array.isArray(d[path[0]]) && ['levels', 'weaponDamagePct', 'ranges'].includes(path[0]) ? path[0] : null;
  let lvHtml = '';
  if (arrKey) {
    const arr = d[arrKey];
    const rel = path.slice(2);
    const fields = arrKey === 'levels' ? leaves(arr[path[1]]).filter((l) => l.value != null && typeof l.value !== 'object').map((l) => l.path) : [];
    lvHtml = `<label>${esc(dt('levelL'))}<select id="fxLv">${arr.map((x, i) => `<option value="${i}" ${i === path[1] ? 'selected' : ''}>${esc(String(x && x.level != null ? x.level : i + 1))}</option>`).join('')}</select></label>`
      + (fields.length ? `<label>${esc(dt('fieldL'))}<select id="fxField">${fields.map((fp) => `<option value="${esc(JSON.stringify(fp))}" ${same(fp, rel) ? 'selected' : ''}>${esc(pathLabel(t, d, [arrKey, path[1], ...fp]).split(' · ').filter((x) => x !== fieldLabel(arrKey) && x !== dt('lvShort', { n: (arr[path[1]] || {}).level ?? path[1] + 1 })).join(' · ') || pathKey(fp))}</option>`).join('')}</select></label>` : '');
  }
  const cur = getAt(d, path);
  const isObj = cur !== null && typeof cur === 'object';
  const kinds = ['measured', 'estimate', 'game-file'];
  box.innerHTML = `<div class="dh-form dh-fixform"><p><b>${esc(pathLabel(t, d, path))}</b>${t !== PAGE.tbl || row !== PAGE.r.id ? ` <span class="muted small">(${esc(t)} #${esc(row)})</span>` : ''}</p>${lvHtml}
      <label>${esc(dt('current'))}<input id="fxCur" disabled value="${esc(typeof cur === 'string' ? cur : isObj ? json(cur) : fmt(cur, lastKey(path)))}"></label>
      <label>${esc(dt(isObj ? 'jsonValue' : 'newValue'))}${isObj ? `<textarea id="fxVal" class="dh-mono">${esc(json(cur))}</textarea>` : `<input id="fxVal" ${typeof cur === 'number' ? 'type="number" step="any"' : ''}>`}</label>
      <fieldset class="dh-kinds"><legend>${esc(dt('howKnown'))}</legend>${kinds.map((k, i) => `<label><input type="radio" name="fxKind" value="${k}" ${i ? '' : 'checked'}> ${esc((DL.kindHelpPick || DH.en.kindHelpPick)[k])}</label>`).join('')}</fieldset>
      <label>${esc(dt('srcL'))}<input id="fxSrc" maxlength="300" placeholder="${esc(dt('srcPh'))}"></label>
      <label>${esc(dt('reasonL'))}<textarea id="fxWhy" maxlength="1000" placeholder="${esc(dt('reasonPh'))}"></textarea></label>
      <div><button class="btn primary" id="fxSend">${esc(dt('send'))}</button></div><div id="fxOut"></div></div>`;
  const repath = () => [arrKey, +$('fxLv').value, ...($('fxField') ? JSON.parse($('fxField').value) : path.slice(2))];
  if ($('fxLv')) $('fxLv').onchange = () => openFix(t, row, repath());
  if ($('fxField')) $('fxField').onchange = () => openFix(t, row, repath());
  $('fxVal').focus({ preventScroll: true });
  $('fxSend').onclick = async () => {
    const raw = $('fxVal').value.trim();
    if (!raw) return msg($('fxOut'), false, dt('badValue'));
    let value;
    if (isObj) { try { value = JSON.parse(raw); } catch { return msg($('fxOut'), false, dt('badJson')); } } else value = typeof cur === 'number' ? Number(raw.replace(',', '.')) : typeof cur === 'boolean' ? /^(1|true|oui|yes|✓)$/i.test(raw) : raw;
    if (typeof cur === 'number' && !Number.isFinite(value)) return msg($('fxOut'), false, dt('badValue'));
    try {
      const o = await call('POST', '/api/datahub/proposals', { table: t, kind: (document.querySelector('input[name=fxKind]:checked') || {}).value, source: $('fxSrc').value, reason: $('fxWhy').value, row, path, value });
      msg($('fxOut'), true, dt('sent', { id: o.id }));
      renderMine();
    } catch (e) { msg($('fxOut'), false, e.message); }
  };
}
// Nom d'un id (tag:…, stat:…, weapon:…) ou description d'une compétence (desc:…) : en anglais, autres langues en option.
// Va dans la table community-names, validé comme une valeur, puis montré partout où l'id apparaît.
const kindsHtml = () => `<fieldset class="dh-kinds"><legend>${esc(dt('howKnown'))}</legend>${['measured', 'estimate', 'game-file'].map((k, i) => `<label><input type="radio" name="fxKind" value="${k}" ${i ? '' : 'checked'}> ${esc((DL.kindHelpPick || DH.en.kindHelpPick)[k])}</label>`).join('')}</fieldset>`;
const OTHER_LANGS = [['fr', 'Français'], ['ru', 'Русский'], ['zh', '中文'], ['ko', '한국어']];
function openText(row, cur, prev) {
  const box = $('fxForm');
  if (!box) return;
  box.closest('.card').scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (!ME.user) return;
  const [kind, id] = row.split(':');
  const isDesc = kind === 'desc';
  const text = Array.isArray(cur) ? cur.join('\n\n') : cur || '';
  const known = prev || (kind === 'tag' ? TX.tags[id] : null) || {};
  const input = (lid, v, ph) => (isDesc ? `<textarea id="${lid}" class="dh-desc-in" maxlength="6000" placeholder="${esc(ph || '')}">${esc(v || '')}</textarea>` : `<input id="${lid}" maxlength="120" value="${esc(v || '')}" placeholder="${esc(ph || '')}">`);
  box.innerHTML = `<div class="dh-form dh-fixform"><p><b>${esc(dt(isDesc ? 'descPen' : 'nmTitle', { what: dt('nm_' + kind), id }))}</b></p>
      ${isDesc ? '' : `<label>${esc(dt('nmCur'))}<input disabled value="${esc(text || dt('nmNone'))}"></label>`}
      <label>${esc(dt(isDesc ? 'descEn' : 'nmEn'))}${input('nmEn', known.en || text)}</label>
      <p class="small muted">${esc(dt(isDesc ? 'descHelp' : kind === 'stat' ? 'nmStatHelp' : 'nmHelp'))}</p>
      <details class="dh-adv" ${OTHER_LANGS.some(([l]) => known[l]) ? 'open' : ''}><summary class="small">${esc(dt('nmOther'))}</summary>
        ${OTHER_LANGS.map(([l, name]) => `<label>${esc(name)}${input('nm_' + l, known[l])}</label>`).join('')}</details>
      ${kindsHtml()}
      <label>${esc(dt('srcL'))}<input id="fxSrc" maxlength="300" placeholder="${esc(dt('srcPh'))}"></label>
      <label>${esc(dt('reasonL'))}<textarea id="fxWhy" maxlength="1000" placeholder="${esc(dt('reasonPh'))}"></textarea></label>
      <div><button class="btn primary" id="fxSend">${esc(dt('send'))}</button></div><div id="fxOut"></div></div>`;
  $('nmEn').focus({ preventScroll: true });
  $('fxSend').onclick = async () => {
    const value = { en: $('nmEn').value.trim() };
    for (const [l] of OTHER_LANGS) if ($('nm_' + l).value.trim()) value[l] = $('nm_' + l).value.trim();
    if (!value.en) return msg($('fxOut'), false, dt('badValue'));
    try {
      const o = await call('POST', '/api/datahub/proposals', { table: 'community-names', kind: (document.querySelector('input[name=fxKind]:checked') || {}).value, source: $('fxSrc').value, reason: $('fxWhy').value, row, value });
      msg($('fxOut'), true, dt('sent', { id: o.id }));
      renderMine();
    } catch (e) { msg($('fxOut'), false, e.message); }
  };
}
// Texte complet par niveau ⇄ seulement ce qui change.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fulltext]');
  if (!b) return;
  const t = b.closest('.card').querySelector('.dh-levels');
  const on = t.classList.toggle('dh-full');
  b.textContent = dt(on ? 'shortText' : 'fullText');
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('.dh-pen');
  if (!b || !PAGE.r) return;
  if (b.dataset.nm) return openText(b.dataset.nm, b.dataset.nmCur);
  if (b.dataset.desc) return openText(`desc:${b.dataset.desc}`, ((PAGE.r.skill || {}).tob || {}).description, (PAGE.r.skill || {}).descText);
  openFix(b.dataset.fixT || PAGE.tbl, b.dataset.fixR || PAGE.r.id, JSON.parse(b.dataset.fix));
});
// Détails techniques : toutes les valeurs de la ligne, cherchables, chacune avec son ✎ ; envoi d'un fichier entier.
function renderTechList(tbl, r) {
  const box = $('fxTech');
  if (!box) return;
  const all = leaves(r.data).filter((l) => l.path[0] !== 'id' && (l.value === null || typeof l.value !== 'object'));
  box.innerHTML = `<label class="small">${esc(dt('allVals', { n: all.length }))}<input id="fxSearch" type="search" placeholder="${esc(dt('searchVals'))}"></label><ul class="dh-techlist small" id="fxList"></ul>
    ${ME.user ? `<details class="dh-adv"><summary class="small muted">${esc(dt('advanced'))}</summary><div class="dh-form"><p class="small muted">${esc(dt('uploadHelp'))}</p>
      <label>${esc(dt('file'))}<input type="file" id="upF" accept=".json,application/json"></label><button class="btn small" id="upSend">${esc(dt('send'))}</button><div id="upOut"></div></div></details>` : ''}`;
  const items = all.map((l) => ({ l, label: pathLabel(tbl, r.data, l.path), val: (fmt(l.value, lastKey(l.path)) ?? String(l.value)) + (TX.tags[String(l.value)] ? ` (${TX.tags[String(l.value)].en})` : '') }));
  const draw = () => {
    const q = $('fxSearch').value.trim().toLowerCase();
    const hit = items.filter((x) => !q || `${x.label} ${pathKey(x.l.path)} ${x.val}`.toLowerCase().includes(q));
    $('fxList').innerHTML = hit.slice(0, 100).map((x) => `<li>${esc(x.label)} = <b>${esc(short(x.val, 60))}</b> <span class="dh-id">${esc(pathKey(x.l.path))}</span>${pen(x.l.path)}</li>`).join('') + (hit.length > 100 ? `<li class="muted">+${hit.length - 100}</li>` : '');
  };
  $('fxSearch').addEventListener('input', draw);
  draw();
  if ($('upSend')) $('upSend').onclick = async () => {
    const fl = $('upF').files[0];
    if (!fl) return msg($('upOut'), false, dt('file'));
    let file;
    try { file = JSON.parse(await fl.text()); } catch { return msg($('upOut'), false, dt('badJson')); }
    try { const o = await call('POST', '/api/datahub/proposals', { table: file.table || tbl, kind: 'game-file', source: '', reason: '', file }); msg($('upOut'), true, dt('sent', { id: o.id })); } catch (e) { msg($('upOut'), false, e.message); }
  };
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
const propHead = (p) => `<h3>#${p.id} · <a href="/data?t=${encodeURIComponent(p.table)}">${esc(((IDX && IDX.tables.find((x) => x.id === p.table)) || {}).title || p.table)}</a> ${stTag(p.status)} <span class="muted small">${esc(dt('by', { by: p.by }))}${p.api ? ` <span class="tag dh-api" title="${esc(dt('apiSent'))}">API</span>` : ''} · ${esc(when(p.createdAt))} · ${esc(dt('base', { v: p.baseVersion }))}</span></h3>
  <p class="small">${kindTag(p.kind)} ${esc(dt('source'))} : ${srcLink(p.source)}${p.url ? ` · ${srcLink(p.url)}` : ''}${p.patch ? ` · ${esc(dt('patchL'))} ${esc(p.patch)}` : ''}</p><p class="small muted">${esc(p.reason)}</p>`;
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
