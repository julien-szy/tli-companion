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
    namesNote: 'Names and icons: in-game text of Torchlight: Infinite (© XD Inc.), from the tli-game-names name table (CC0). The game text itself belongs to XD Inc.',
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
    rvOnly: 'Only validators chosen by an admin can check corrections.', rvNone: 'Nothing waiting.',
    rvTotal: "{n} proposal(s) waiting", loadMore: "Load more ({n} left)", selAll: "Select all ({n})", selNone: "Clear the selection", selCount: "{n} selected", selCountSkip: "{n} selected, {k} would stay waiting", selectOne: "Select this proposal", bulkAccept: "Accept the selection", bulkReject: "Refuse the selection", bulkCm: "Comment for the whole selection (required to refuse)", grpTitle: "Groups", grpTables: "By table", grpAuthors: "By author or API key", grpBatches: "By sending (same API request)", grpCheck: "Select this group ({n})", grpShow: "Show only these", grpShowAll: "Show all", grpInfo: "{n} proposal(s), {c} value(s)", grpMine: "{n} of yours", grpSamples: "Examples (before → after)", grpMore: "+{n} more sendings not shown", showing: "Showing: {what}", single: "single proposal", confirmAccept: "Accept {n} proposal(s) ({c} values)?", confirmReject: "Refuse {n} proposal(s) ({c} values)?\nComment: “{m}”", confirmSkip: "{k} will stay waiting (changed since, or your own).", needComment: "Write a comment to refuse: the proposers will see it.", selEmpty: "Nothing selected.", bulkDone: "{n} proposal(s) decided ({c} values).", skippedHead: "{n} left waiting:", skip_conflict: "changed since", skip_own: "your own proposal", skip_empty: "nothing waiting",
    by: 'by {by}', base: 'on v{v}', row: 'Entry', path: 'Value', old: 'Current value', newV: 'Proposed', comment: 'Comment (required to refuse)',
    accept: 'Accept', reject: 'Refuse', acceptSel: 'Accept selected', rejectSel: 'Refuse selected', acceptAll: 'Accept all {n}', rejectAll: 'Refuse all {n}', conflict: 'Changed since: now {v}',
    admin: 'Admin', validators: 'Validators', addVal: 'Add (account name or id)', add: 'Add', remove: 'Remove', patchL: 'Game patch of the files', save: 'Save',
    recent: 'Recent accepted corrections', revert: 'Cancel', revertReason: 'Why cancel it?', audit: 'Audit log', tabPending: 'Waiting', tabDone: 'Checked', source: 'Source',
    histTitle: "History of accepted corrections", histSub: "Every accepted (or cancelled) correction, newest first: one line per review decision, with its number of values. Open a line to see each value.", histAll: "See the whole history ({n})", histAllTables: "All tables", histAuthor: "Author", histAllAuthors: "All authors", histN: "{n} correction(s)", histChecked: "checked by {rev}, {at}", histCount: "{c} correction(s) in {n} review decision(s)", histPage: "Page {p} of {n}", histOut: "This page does not exist: there are {n} page(s).", histLast: "Go to the last page", histOnly: "Only admins can see the whole history here.",
    sysPen: "Correct the text of this system", sysEn: "Text in English: one line of the guide per line, a blank line between parts", sysHelp: "Only the lines you change are sent, and a validator checks each one before it shows.", sysSame: "Nothing changed.", apiSent: "Sent by a tool through the API (its key)", patchL: "game version", nmPen: "Propose a name for this id", nmTitle: "Name of {what} {id}", nm_tag: "tag", nm_stat: "stat", nm_weapon: "weapon kind", nmCur: "Current name", nmNone: "none yet", nmEn: "Name in English (required)", nmHelp: "The name as the game shows it. Once a validator accepts it, it shows everywhere this id appears, and in the API.", nmStatHelp: "Write {v} where the value goes, e.g. +{v}% Fire Damage. Once accepted, it shows everywhere this stat appears, and in the API.", nmOther: "Other languages (optional)", descPen: "Propose a new description", descEn: "Description in English (required): a blank line separates the parts", descHelp: "Write the numbers as at level 20: the table by level fills in each level’s values.", descNone: "No description yet.", descCommunity: "Text proposed by a player and accepted by a validator, shown at level 20; the table below fills in each level’s values.", lvShortNote: "Only the lines whose values change with the level. “Full text per level” shows the whole description.", lvNoChange: "No line of the description changes with the level.", lvChanges: "What changes", fullText: "Full text per level", shortText: "Only what changes",     propose: 'Propose a correction for this value', pickHelp: 'Click ✎ next to a value on this page to propose a correction, or search it in the technical details.', levelL: 'Level', fieldL: 'Field', searchVals: 'Search a value (name, path or number)', allVals: 'All values ({n})', skTitle: 'Skill', skType: 'Type', skTags: 'Tags', skOtherTags: 'Hidden tags', skMain: 'Main stat', skWeapons: 'Weapons', skNeeds: 'Supports', skExcludes: 'Cannot support', skMana: 'Mana cost multiplier', skCast: 'Cast time', skEff: 'Effectiveness of added damage', skDesc: 'Description', skDescNote: 'Game text (English) from Torchlight of Building, shown at level 20; the table below fills in each level’s values.', skLevels: 'By level', skCharLv: 'Character level', skLines: 'Fixed effects', skAlts: 'Variants', skMinion: 'Minion skills', skDamage: 'Damage values', skDamageNote: 'Values from {t} #{id}: ✎ proposes a correction there.', showAllLv: 'Show all levels ({n})', str: 'Strength', dex: 'Dexterity', int: 'Intelligence', skSlots: 'Slots', skSealed: 'Sealed mana', skFixed: 'Fixed affixes', levelSame: 'Same at every level', skKind: 'Kind', noStatName: 'stat {id} (no name yet)', showAll: 'Show all ({n})', rawToggle: 'Technical details / raw', sameAll: 'Same on every row', usually: 'except where shown', effect: 'Effect', groupN: 'Group {g}',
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
    namesNote: 'Noms et icônes : textes du jeu Torchlight: Infinite (© XD Inc.), tirés de la table de noms tli-game-names (CC0). Le texte du jeu lui-même appartient à XD Inc. Le jeu n’existe pas en français : les noms restent en anglais.',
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
    rvOnly: 'Seuls les validateurs choisis par un admin peuvent vérifier les corrections.', rvNone: 'Rien en attente.',
    rvTotal: "{n} proposition(s) en attente", loadMore: "Charger la suite ({n} restantes)", selAll: "Tout cocher ({n})", selNone: "Tout décocher", selCount: "{n} sélectionnée(s)", selCountSkip: "{n} sélectionnée(s), {k} resteraient en attente", selectOne: "Cocher cette proposition", bulkAccept: "Accepter la sélection", bulkReject: "Refuser la sélection", bulkCm: "Commentaire pour toute la sélection (obligatoire pour refuser)", grpTitle: "Groupes", grpTables: "Par table", grpAuthors: "Par auteur ou clé API", grpBatches: "Par envoi (même requête API)", grpCheck: "Cocher ce groupe ({n})", grpShow: "Afficher seulement", grpShowAll: "Tout afficher", grpInfo: "{n} proposition(s), {c} valeur(s)", grpMine: "{n} à toi", grpSamples: "Exemples (avant → après)", grpMore: "+{n} autres envois non affichés", showing: "Affiché : {what}", single: "proposition seule", confirmAccept: "Accepter {n} proposition(s) ({c} valeurs) ?", confirmReject: "Refuser {n} proposition(s) ({c} valeurs) ?\nCommentaire : « {m} »", confirmSkip: "{k} resteront en attente (modifiées depuis, ou à toi).", needComment: "Écris un commentaire pour refuser : les auteurs le verront.", selEmpty: "Rien de coché.", bulkDone: "{n} proposition(s) décidée(s) ({c} valeurs).", skippedHead: "{n} restée(s) en attente :", skip_conflict: "modifiée depuis", skip_own: "ta propre proposition", skip_empty: "plus rien en attente",
    by: 'par {by}', base: 'sur la v{v}', row: 'Entrée', path: 'Valeur', old: 'Valeur actuelle', newV: 'Proposée', comment: 'Commentaire (obligatoire pour refuser)',
    accept: 'Accepter', reject: 'Refuser', acceptSel: 'Accepter la sélection', rejectSel: 'Refuser la sélection', acceptAll: 'Tout accepter ({n})', rejectAll: 'Tout refuser ({n})', conflict: 'Modifiée depuis : maintenant {v}',
    admin: 'Admin', validators: 'Validateurs', addVal: 'Ajouter (nom du compte ou id)', add: 'Ajouter', remove: 'Retirer', patchL: 'Patch du jeu des fichiers', save: 'Enregistrer',
    recent: 'Corrections acceptées récentes', revert: 'Annuler', revertReason: 'Pourquoi l’annuler ?', audit: 'Journal', tabPending: 'En attente', tabDone: 'Vérifiées', source: 'Source',
    histTitle: "Historique des corrections acceptées", histSub: "Toutes les corrections acceptées (ou annulées), de la plus récente à la plus ancienne : une ligne par validation, avec son nombre de valeurs. Ouvre une ligne pour voir chaque valeur.", histAll: "Voir tout l’historique ({n})", histAllTables: "Toutes les tables", histAuthor: "Auteur", histAllAuthors: "Tous les auteurs", histN: "{n} correction(s)", histChecked: "validé par {rev}, {at}", histCount: "{c} correction(s) en {n} validation(s)", histPage: "Page {p} sur {n}", histOut: "Cette page n’existe pas : il y a {n} page(s).", histLast: "Aller à la dernière page", histOnly: "Seuls les admins voient tout l’historique ici.",
    sysPen: "Corriger le texte de ce système", sysEn: "Texte en anglais : une ligne du guide par ligne, une ligne vide entre les parties", sysHelp: "Seules les lignes changées sont envoyées, et un validateur vérifie chacune avant qu’elle s’affiche.", sysSame: "Rien n’a changé.", apiSent: "Envoyé par un outil via l’API (sa clé)", patchL: "version du jeu", nmPen: "Proposer un nom pour cet id", nmTitle: "Nom — {what} {id}", nm_tag: "tag", nm_stat: "stat", nm_weapon: "type d’arme", nmCur: "Nom actuel", nmNone: "pas encore de nom", nmEn: "Nom en anglais (obligatoire)", nmHelp: "Le nom tel que le jeu l’affiche. Une fois accepté par un validateur, il s’affiche partout où cet id apparaît, et dans l’API.", nmStatHelp: "Écris {v} là où va la valeur, par ex. +{v}% Fire Damage. Une fois accepté, il s’affiche partout où cette stat apparaît, et dans l’API.", nmOther: "Autres langues (facultatif)", descPen: "Proposer une nouvelle description", descEn: "Description en anglais (obligatoire) : une ligne vide sépare les parties", descHelp: "Écris les nombres au niveau 20 : le tableau par niveau remplit les valeurs de chaque niveau.", descNone: "Pas encore de description.", descCommunity: "Texte proposé par un joueur et accepté par un validateur, au niveau 20 ; le tableau dessous remplit les valeurs de chaque niveau.", lvShortNote: "Seulement les lignes dont les valeurs changent avec le niveau. « Texte complet par niveau » montre toute la description.", lvNoChange: "Aucune ligne de la description ne change avec le niveau.", lvChanges: "Ce qui change", fullText: "Texte complet par niveau", shortText: "Seulement ce qui change",     propose: 'Proposer une correction pour cette valeur', pickHelp: 'Clique sur ✎ à côté d’une valeur de la page pour proposer une correction, ou cherche-la dans les détails techniques.', levelL: 'Niveau', fieldL: 'Champ', searchVals: 'Chercher une valeur (nom, chemin ou nombre)', allVals: 'Toutes les valeurs ({n})', skTitle: 'Compétence', skType: 'Type', skTags: 'Tags', skOtherTags: 'Tags cachés', skMain: 'Stat principale', skWeapons: 'Armes', skNeeds: 'Soutient', skExcludes: 'Ne soutient pas', skMana: 'Multiplicateur de coût en mana', skCast: 'Temps d’incantation', skEff: 'Efficacité des dégâts ajoutés', skDesc: 'Description', skDescNote: 'Texte du jeu (anglais) tiré de Torchlight of Building, au niveau 20 ; le tableau dessous remplit les valeurs de chaque niveau.', skLevels: 'Par niveau', skCharLv: 'Niveau du personnage', skLines: 'Effets fixes', skAlts: 'Variantes', skMinion: 'Compétences des serviteurs', skDamage: 'Valeurs de dégâts', skDamageNote: 'Valeurs de {t} #{id} : ✎ propose une correction là-bas.', showAllLv: 'Tous les niveaux ({n})', str: 'Force', dex: 'Dextérité', int: 'Intelligence', skSlots: 'Emplacements', skSealed: 'Mana scellé', skFixed: 'Affixes fixes', levelSame: 'Pareil à chaque niveau', skKind: 'Genre', noStatName: 'stat {id} (pas encore de nom)', showAll: 'Tout afficher ({n})', rawToggle: 'Détails techniques / brut', sameAll: 'Pareil sur chaque ligne', usually: 'sauf là où c’est indiqué', effect: 'Effet', groupN: 'Groupe {g}',
  },
  // Russe et chinois : seulement les textes des tableaux de valeurs ; le reste retombe sur l'anglais.
  ru: { histTitle: "История принятых исправлений", histSub: "Все принятые (или отменённые) исправления, сначала новые: одна строка на решение валидатора, с числом значений. Откройте строку, чтобы увидеть каждое значение.", histAll: "Вся история ({n})", histAllTables: "Все таблицы", histAuthor: "Автор", histAllAuthors: "Все авторы", histN: "Исправлений: {n}", histChecked: "проверил {rev}, {at}", histCount: "Исправлений: {c}, решений: {n}", histPage: "Страница {p} из {n}", histOut: "Такой страницы нет: всего страниц {n}.", histLast: "На последнюю страницу", histOnly: "Всю историю здесь видят только администраторы.", prev: "← Назад", next: "Вперёд →", table: "Таблица", none: "Ничего не найдено.", searching: "Поиск…", by: "от {by}", of: "{a}–{b} из {n}", recent: "Последние принятые исправления", rvTotal: "Ожидают проверки: {n}", loadMore: "Загрузить ещё (осталось {n})", selAll: "Выбрать все ({n})", selNone: "Снять выбор", selCount: "Выбрано: {n}", selCountSkip: "Выбрано: {n}, останутся в ожидании: {k}", selectOne: "Выбрать это предложение", bulkAccept: "Принять выбранное", bulkReject: "Отклонить выбранное", bulkCm: "Комментарий для всего выбранного (обязателен при отклонении)", grpTitle: "Группы", grpTables: "По таблице", grpAuthors: "По автору или ключу API", grpBatches: "По отправке (один запрос API)", grpCheck: "Выбрать группу ({n})", grpShow: "Показать только их", grpShowAll: "Показать все", grpInfo: "Предложений: {n}, значений: {c}", grpMine: "ваших: {n}", grpSamples: "Примеры (было → стало)", grpMore: "Ещё отправок не показано: {n}", showing: "Показано: {what}", single: "одно предложение", confirmAccept: "Принять предложения ({n}, значений: {c})?", confirmReject: "Отклонить предложения ({n}, значений: {c})?\nКомментарий: «{m}»", confirmSkip: "Останутся в ожидании: {k} (изменены с тех пор или ваши).", needComment: "Напишите комментарий для отклонения: авторы его увидят.", selEmpty: "Ничего не выбрано.", bulkDone: "Решено предложений: {n} (значений: {c}).", skippedHead: "Остались в ожидании: {n}", skip_conflict: "изменено с тех пор", skip_own: "ваше предложение", skip_empty: "больше нечего решать", sysPen: "Исправить текст этой системы", sysEn: "Текст на английском: одна строка руководства на строку, пустая строка между частями", sysHelp: "Отправляются только изменённые строки, валидатор проверяет каждую перед показом.", sysSame: "Ничего не изменилось.", apiSent: "Отправлено инструментом через API (его ключ)", patchL: "версия игры", nmPen: "Предложить название для этого id", nmTitle: "Название: {what} {id}", nm_tag: "тег", nm_stat: "стат", nm_weapon: "тип оружия", nmCur: "Текущее название", nmNone: "пока нет", nmEn: "Название на английском (обязательно)", nmHelp: "Название, как его показывает игра. После одобрения валидатором оно появится везде, где встречается этот id, и в API.", nmStatHelp: "Пишите {v} на месте значения, например +{v}% Fire Damage. После одобрения появится везде, где встречается этот стат, и в API.", nmOther: "Другие языки (необязательно)", descPen: "Предложить новое описание", descEn: "Описание на английском (обязательно): пустая строка разделяет части", descHelp: "Пишите числа для 20 уровня: таблица по уровням подставит значения каждого уровня.", descNone: "Описания пока нет.", descCommunity: "Текст предложен игроком и одобрен валидатором, на 20 уровне; таблица ниже подставляет значения каждого уровня.", lvShortNote: "Только строки, значения которых меняются с уровнем. «Полный текст по уровням» показывает всё описание.", lvNoChange: "Ни одна строка описания не меняется с уровнем.", lvChanges: "Что меняется", fullText: "Полный текст по уровням", shortText: "Только изменения", propose: 'Предложить исправление', pickHelp: 'Нажмите ✎ рядом со значением, чтобы предложить исправление, или найдите его в технических деталях.', levelL: 'Уровень', fieldL: 'Поле', searchVals: 'Поиск значения', allVals: 'Все значения ({n})', skTitle: 'Умение', skType: 'Тип', skTags: 'Теги', skOtherTags: 'Скрытые теги', skMain: 'Основной атрибут', skWeapons: 'Оружие', skNeeds: 'Поддерживает', skExcludes: 'Не поддерживает', skMana: 'Множитель затрат маны', skCast: 'Время применения', skEff: 'Эффективность добавленного урона', skDesc: 'Описание', skDescNote: 'Текст игры (английский) из Torchlight of Building, на 20 уровне; таблица ниже подставляет значения каждого уровня.', skLevels: 'По уровням', skCharLv: 'Уровень персонажа', skLines: 'Постоянные эффекты', skAlts: 'Варианты', skMinion: 'Умения миньонов', skDamage: 'Значения урона', skDamageNote: 'Значения из {t} #{id}: ✎ предлагает исправление там.', showAllLv: 'Все уровни ({n})', str: 'Сила', dex: 'Ловкость', int: 'Интеллект', skSlots: 'Слоты', skSealed: 'Запечатанная мана', skFixed: 'Фиксированные аффиксы', levelSame: 'Одинаково на всех уровнях', skKind: 'Вид', noStatName: 'стат {id} (пока без названия)', showAll: 'Показать все ({n})', rawToggle: 'Технические детали / сырые данные', sameAll: 'Одинаково во всех строках', usually: 'кроме указанных строк', effect: 'Эффект', groupN: 'Группа {g}' },
  zh: { histTitle: "已接受修正的历史", histSub: "所有已接受（或已撤销）的修正，最新的在前：每次审核决定一行，并显示其数值数量。展开一行可查看每个数值。", histAll: "查看全部历史（{n}）", histAllTables: "所有表", histAuthor: "作者", histAllAuthors: "所有作者", histN: "{n} 条修正", histChecked: "由 {rev} 审核，{at}", histCount: "{c} 条修正，共 {n} 次审核", histPage: "第 {p} 页，共 {n} 页", histOut: "此页不存在：共有 {n} 页。", histLast: "前往最后一页", histOnly: "只有管理员可以在此查看全部历史。", prev: "← 上一页", next: "下一页 →", table: "表", none: "未找到。", searching: "搜索中…", by: "来自 {by}", of: "{a}–{b}，共 {n}", recent: "最近接受的修正", rvTotal: "{n} 条提议待审", loadMore: "加载更多（剩余 {n}）", selAll: "全选（{n}）", selNone: "取消选择", selCount: "已选 {n}", selCountSkip: "已选 {n}，{k} 条将保持待审", selectOne: "选择此提议", bulkAccept: "接受所选", bulkReject: "拒绝所选", bulkCm: "对所选全部的备注（拒绝时必填）", grpTitle: "分组", grpTables: "按数据表", grpAuthors: "按作者或 API 密钥", grpBatches: "按发送批次（同一 API 请求）", grpCheck: "选择此组（{n}）", grpShow: "只显示这些", grpShowAll: "显示全部", grpInfo: "{n} 条提议，{c} 个数值", grpMine: "其中 {n} 条是你的", grpSamples: "示例（修改前 → 修改后）", grpMore: "另有 {n} 个批次未显示", showing: "显示：{what}", single: "单条提议", confirmAccept: "接受 {n} 条提议（{c} 个数值）？", confirmReject: "拒绝 {n} 条提议（{c} 个数值）？\n备注：“{m}”", confirmSkip: "{k} 条将保持待审（之后已改动，或是你自己的）。", needComment: "拒绝时请写备注：提议者会看到。", selEmpty: "未选择任何内容。", bulkDone: "已处理 {n} 条提议（{c} 个数值）。", skippedHead: "{n} 条保持待审：", skip_conflict: "之后已改动", skip_own: "你自己的提议", skip_empty: "已无待审内容", sysPen: "修正此系统的文本", sysEn: "英文文本：每行对应指南的一行，各部分之间空一行", sysHelp: "只发送修改过的行，每行在显示前都由验证者检查。", sysSame: "没有改动。", apiSent: "由工具通过 API 发送（其密钥）", patchL: "游戏版本", nmPen: "为此 id 提出名称", nmTitle: "{what} {id} 的名称", nm_tag: "标签", nm_stat: "属性", nm_weapon: "武器类型", nmCur: "当前名称", nmNone: "暂无", nmEn: "英文名称（必填）", nmHelp: "游戏中显示的名称。验证者接受后，会显示在此 id 出现的所有地方以及 API 中。", nmStatHelp: "在数值的位置写 {v}，例如 +{v}% Fire Damage。接受后，会显示在此属性出现的所有地方以及 API 中。", nmOther: "其他语言（可选）", descPen: "提出新的描述", descEn: "英文描述（必填）：用空行分隔各部分", descHelp: "按 20 级填写数字：等级表会填入每级的数值。", descNone: "暂无描述。", descCommunity: "由玩家提出并经验证者接受的文本，为 20 级数值；下表填入每级数值。", lvShortNote: "只显示数值随等级变化的行。“每级完整文本”显示全部描述。", lvNoChange: "描述中没有随等级变化的行。", lvChanges: "变化内容", fullText: "每级完整文本", shortText: "只看变化", propose: '为此数值提出修正', pickHelp: '点击数值旁的 ✎ 提出修正，或在技术细节中搜索。', levelL: '等级', fieldL: '字段', searchVals: '搜索数值', allVals: '全部数值（{n}）', skTitle: '技能', skType: '类型', skTags: '标签', skOtherTags: '隐藏标签', skMain: '主属性', skWeapons: '武器', skNeeds: '辅助', skExcludes: '不能辅助', skMana: '魔力消耗倍率', skCast: '施法时间', skEff: '附加伤害效用', skDesc: '描述', skDescNote: '游戏文本（英文），来自 Torchlight of Building，为 20 级数值；下表填入每级数值。', skLevels: '按等级', skCharLv: '角色等级', skLines: '固定效果', skAlts: '变体', skMinion: '召唤物技能', skDamage: '伤害数值', skDamageNote: '数值来自 {t} #{id}：✎ 在那里提出修正。', showAllLv: '全部等级（{n}）', str: '力量', dex: '敏捷', int: '智慧', skSlots: '槽位', skSealed: '封印魔力', skFixed: '固定词缀', levelSame: '每级相同', skKind: '种类', noStatName: '属性 {id}（暂无名称）', showAll: '全部显示（{n}）', rawToggle: '技术细节 / 原始数据', sameAll: '每行相同', usually: '标注的行除外', effect: '效果', groupN: '组 {g}' },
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
// ---------- Navigation sans recharger (/data) ----------
// Un lien vers /data échange le contenu de la page : l'ancien reste affiché jusqu'à l'arrivée du nouveau. NAV compte les
// changements de page : une réponse demandée par une page déjà quittée est abandonnée (promesse jamais résolue), pour
// qu'elle n'écrive ni dans la page ni dans l'adresse de la suivante.
let NAV = 0;
let FRESH = true; // premier rendu depuis le changement de page : refaire aussi la structure (pageBrowse, pageTable)
let CUR = location.pathname + location.search; // adresse de la page affichée
const setUrl = (u) => { history.replaceState(history.state, '', u); CUR = location.pathname + location.search; };
const live = async (p) => { const n = NAV; const r = await p; return n === NAV ? r : new Promise(() => {}); };
const later = (fn, ms) => { const n = NAV; return setTimeout(() => { if (n === NAV) fn(); }, ms); };
let pageAc = null; // écouteurs posés sur #content par la fiche affichée : retirés au rendu suivant
const pageSignal = () => { if (pageAc) pageAc.abort(); pageAc = new AbortController(); return pageAc.signal; };
async function call(method, p, body) { return live(callRaw(method, p, body).then((j) => ({ j }), (e) => ({ e }))).then((r) => { if (r.e) throw r.e; return r.j; }); }
async function callRaw(method, p, body) {
  // cache: 'no-cache' : une correction envoyée ou décidée se voit tout de suite (l'API garde son cache pour les autres sites).
  const r = await fetch(p, { method, cache: 'no-cache', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return localImages(j);
}
const loginHref = () => `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
const rowHref = (t, r) => `/data?t=${encodeURIComponent(t)}&r=${encodeURIComponent(r)}&raw=1`;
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
const pen = () => ''; // plus de ✎ sur chaque case : une entrée « Proposer une correction » par page
const penOld = (p, t, row) => (p ? ` <button class="dh-pen" type="button" data-fix="${esc(JSON.stringify(p))}"${t ? ` data-fix-t="${esc(t)}" data-fix-r="${esc(row)}"` : ''} title="${esc(dt('propose'))}" aria-label="${esc(dt('propose'))}">✎</button>` : '');
// Tags : leur nom quand on le connaît, sinon le numéro brut.
// ✎ « proposer un nom » pour un id (tag, stat, type d'arme), connu ou pas : la proposition va sur l'id lui-même.
const namePen = () => '';
const namePenOld = (kind, id, cur) => ` <button class="dh-pen dh-pen-nm" type="button" data-nm="${esc(`${kind}:${id}`)}" data-nm-cur="${esc(cur || '')}" title="${esc(dt('nmPen'))}" aria-label="${esc(dt('nmPen'))}">✎</button>`;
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
const effTags = (e) => (e && !Array.isArray(e) && e.tags && !isEmpty(e.tags) ? ` <span class="small muted">${esc(Object.entries(e.tags).filter(([, t]) => !isEmpty(t)).map(([k, t]) => `${fieldLabel(k)} ${[].concat(t).join(', ')}`).join(', '))}</span>` : '');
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
  const head = sum.length ? `<p class="small muted dh-same">${esc(dt('sameAll'))} : ${sum.join(', ')}</p>` : '';
  const cell = (x, c, i) => (c in usual && same(x[c] ?? null, usual[c]) ? '' : renderValue(x[c], c, depth + 1, p && [...p, i, c]));
  let last;
  const body = v.map((x, i) => {
    const g = groups && !same(x.group, last) ? `<tr class="dh-grp${i >= MAX_ROWS ? ' dh-hide' : ''}"><td colspan="${shown.length + (fx ? 2 : 1)}">${esc(dt('groupN', { g: x.group }))}${perGroup.filter((c) => !isEmpty(x[c])).map((c) => `, ${esc(fieldLabel(c))} ${renderValue(x[c], c, depth + 1)}`).join('')}</td></tr>` : '';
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
  const lab = (path) => path.map((k, j) => (typeof k === 'number' ? (path[j - 1] === 'parts' ? dt('part', { n: k + 1 }) : `#${k + 1}`) : fieldLabel(k))).join(', ');
  const constant = [];
  const varying = [];
  for (const [k, vals] of rel) (vals.every((v) => same(v, vals[0])) && vals.length === items.length ? constant : varying).push([JSON.parse(k), vals]);
  if (!constant.length && !varying.length) return '';
  return `<p class="small muted dh-same">${esc(dt('levelSame'))} : ${constant.map(([path, vals]) => `${esc(lab(path))} <b>${esc(fmt(vals[0], path.filter((x) => typeof x === 'string').pop()) ?? short(vals[0], 40))}</b>`).join(', ')}</p>${varying.length ? `<details class="dh-raw"><summary class="small muted">${esc(dt('rawToggle'))}</summary><ul class="small">${varying.map(([path, vals]) => `<li>${esc(lab(path))} : ${vals.map((v, i) => `${i + 1}: ${esc(fmt(v, path.filter((x) => typeof x === 'string').pop()) ?? short(v, 30))}`).join(', ')}</li>`).join('')}</ul></details>` : ''}`;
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
    if (p[2] === 'effectiveness') return L(`${head}, ${dt('eff')}`, head);
    if (p[2] === 'parts' && p[5] === 'values') return L(`${head}, ${p[6] === 0 ? dt('minDmg') : p[6] === 1 ? dt('maxDmg') : fieldLabel('value') + ' ' + (p[6] + 1)}${p[3] > 0 ? ' (' + dt('part', { n: p[3] + 1 }) + ')' : ''}`, head);
  }
  if (tbl === 'attack-coefficients' && p[0] === 'weaponDamagePct') return L(`${dt('lvShort', { n: p[1] + 1 })}, ${fieldLabel('weaponDamagePct')}`, dt('lvShort', { n: p[1] + 1 }));
  if (tbl === 'direct-dot-curves' && p[0] === 'ranges') return L(`${dt('lvShort', { n: p[1] + 1 })}, ${p[2] === 0 ? dt('minDmg') : dt('maxDmg')}`, dt('lvShort', { n: p[1] + 1 }));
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
  return L(out.join(', '), null, p.length > 2 || p.some((k) => /^(type|attrs?|stats?|level)$/.test(String(k))));
}
function leaves(v, p = [], out = []) {
  if (v && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length)) {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, [...p, i], out));
    else for (const [k, x] of Object.entries(v)) leaves(x, [...p, k], out);
  } else out.push({ path: p, value: v });
  return out;
}

let ME = { user: null, validator: false, admin: false };

// Textes de la nouvelle présentation (accueil, listes, fiches, tiroir de correction, zone développeurs).
const DX = {
  en: {
    colName: 'Name', colKind: 'Category', colType: 'Type', colEntries: 'Entries', colAbout: 'What it holds', colRows: 'Rows', colTable: 'Table', colSource: 'Source', colValue: 'Value', homeFacts: '{n} entries in {k} categories, patch {p}. Free to reuse (CC0).', sortLoaded: 'Sorted among the {n} rows loaded.', sortPage: 'Sorting applies to this page.',
    statEntries: 'Entries', statKinds: 'Categories', statPatch: 'Game patch', statLicence: 'Licence', browse: 'Browse the data', heroTitle: 'Torchlight: Infinite game data',
    searchPh: 'Search a skill, a legendary, a talent… e.g. Chain Lightning', tryL: 'Try', entries: '{n} entries', patch: 'Patch {p}', cc0: 'Values free to reuse (CC0)',
    results: '{n} results', noResults: 'Nothing found for “{q}”.', loadMore: 'Show more', all: 'All', tags: 'Tags', moreTags: 'More tags', lessTags: 'Fewer tags',
    asTable: 'Show as a table', asCards: 'Show as cards', searchFx: 'Search a name or an effect…',
    catAll: 'All categories', catPick: 'Pick a category, or search every item above.', catN: '{n} items', catPickAffix: 'Pick a category, or search every affix above. Prefix / suffix filters combine with a category.', catNAffix: '{n} affixes', posAll: 'Prefix & suffix', shown: '{a} of {n}', sysMore: 'Show {n} more', sysNone: 'Nothing matches.', sysLoading: 'Loading the tables…', filterIn: 'Search in {t}…', backBuild: '← Back to the build', home: 'Game data', level: 'Level', atLevel: 'Level {n}', details: 'Details', description: 'Description',
    byLevel: 'Level by level', showTable: 'Show every level', hideTable: 'Hide the table', lv: 'Lv',
    sources: 'Where the numbers come from', sourcesSub: 'Each block of data, the table it comes from and how it was obtained.', corrected: 'corrected by players', waiting: '{n} correction(s) waiting for a check',
    trBtn: 'Translate', trSend: 'Send', trSent: 'Sent. A validator will check it.', trEmpty: 'Write at least one new translation.', trSub: 'Name, tags and description in your language. A validator checks it before it goes live.', trLang: 'Language', trName: 'Name', trText: 'Description', trTag: 'Tag', trNone: 'Everything on this page already has an official name in this language.', trPend: 'A translation is already waiting for a validator.', trOld: 'The English text changed since this translation. Please update it.', trKeep: 'Keep the numbers, the line breaks and the lines ending with ":" as they are.', trPill: 'Not translated', trHelp: 'The name or the description is still in English. Open an entry and press "Translate".',
    history: 'Accepted corrections', suggest: 'Suggest a correction', suggestSub: 'Something wrong or missing on this page? Tell us: a validator checks it before anything changes.',
    devTitle: 'For developers', devSub: 'Stable ids, the API endpoints and the raw JSON of this page. Free, read-only, CORS open.', ids: 'Stable ids', api: 'API', rawJson: 'Raw JSON of this page', techView: 'Technical view',
    missingBtn: 'Missing data', missingAll: 'All', missingHelp: 'These entries are missing something. Know it? Open one and suggest the info: a validator checks it before it goes live.', gapBanner: 'Missing data on this page: {list}. Do you have it?', gapGive: 'Send the info', tierSrc: 'Tiers: in-game text (English)', tierN: 'Tier {n}', tierBest: 'best', tiersT: 'Tiers', progSrc: 'Text at each level 1 – {n}: in-game text (English)', copy: 'Copy', copied: 'Copied', otherNames: 'Other languages', gameTextEn: 'Game text (English)', seePrice: 'Market price', seePriceGo: 'See the price', gameText: 'Game text (via Torchlight of Building)', community: 'Text proposed by a player and checked by a validator',
    levelNote: 'Highlighted numbers change with the level: move the slider to see them at any level.',
    kindHelp: 'Measured in game: checked on a character or the training dummy. Game file: read in the game data. Estimate: worked out, approximate.',
    gameNames: 'Names and required levels (tli-game-names)', hiddenTags: '+{n} hidden tags', openPage: 'Open', rawTables: 'Raw tables', rawTablesSub: 'The source tables as they are, for tools and calculators.',
    devBand: 'Build on this data', devBandSub: 'A free, read-only API (CORS), JSON downloads of every table and of everything at once. Every value has a stable id and a history.',
    apiDoc: 'API documentation', dlAll: 'Download everything (JSON)', about: 'Sources, licence and credits', notPub: 'Not published here (and why)',
    // Tiroir de correction
    dwTitle: 'Suggest a correction', dwWhat: 'What is wrong?', dwLevel: 'A number by level', dwLevelSub: 'Damage, effectiveness, cast time… at one level',
    dwDesc: 'The description', dwDescSub: 'Missing or wrong text', dwTag: 'A tag name', dwTagSub: 'A tag with a wrong or missing name', dwOther: 'Another value', dwOtherSub: 'Any value of the source tables (technical)',
    dwSeries: 'Which number?', dwMinMax: 'Which end?', min: 'Minimum', max: 'Maximum', dwPickVal: 'Pick the value', dwSearch: 'Search a value (name or number)', dwBack: '← Back', close: 'Close',
    dwTagPick: 'Which tag?', noOption: 'Nothing to correct here yet: use “Another value”.',
    soon: 'Coming soon', soonSub: 'Reserved for the map planner: the ids and the API are ready, the data comes later.', soonTable: 'This table is reserved: no data yet. Its id and its place in the API (category {c}) are already fixed, so tools can plan for it.', soonApi: 'Category in the API', soonPart: 'For the map planner: some tables are ready, the others are reserved and come later.',
  },
  fr: {
    colName: 'Nom', colKind: 'Catégorie', colType: 'Type', colEntries: 'Entrées', colAbout: 'Ce qu\'on y trouve', colRows: 'Lignes', colTable: 'Table', colSource: 'Source', colValue: 'Valeur', homeFacts: '{n} entrées dans {k} catégories, patch {p}. Libres de réutilisation (CC0).', sortLoaded: 'Tri sur les {n} lignes chargées.', sortPage: 'Le tri porte sur cette page.',
    statEntries: 'Entrées', statKinds: 'Catégories', statPatch: 'Patch du jeu', statLicence: 'Licence', browse: 'Parcourir les données', heroTitle: 'Données du jeu Torchlight: Infinite',
    searchPh: 'Cherche une compétence, un légendaire, un talent… ex. Chain Lightning', tryL: 'Essaie', entries: '{n} entrées', patch: 'Patch {p}', cc0: 'Valeurs libres de réutilisation (CC0)',
    results: '{n} résultats', noResults: 'Rien trouvé pour « {q} ».', loadMore: 'Afficher plus', all: 'Tout', tags: 'Tags', moreTags: 'Plus de tags', lessTags: 'Moins de tags',
    asTable: 'Afficher en tableau', asCards: 'Afficher en cartes', searchFx: 'Chercher un nom ou un effet…',
    catAll: 'Toutes les catégories', catPick: 'Choisis une catégorie, ou cherche dans tous les objets ci-dessus.', catN: '{n} objets', catPickAffix: 'Choisis une catégorie, ou cherche dans tous les affixes ci-dessus. Le filtre préfixe / suffixe se combine avec une catégorie.', catNAffix: '{n} affixes', posAll: 'Préfixe et suffixe', shown: '{a} sur {n}', sysMore: 'En montrer {n} de plus', sysNone: 'Rien ne correspond.', sysLoading: 'Chargement des tables…', filterIn: 'Chercher dans {t}…', backBuild: '← Revenir au build', home: 'Données du jeu', level: 'Niveau', atLevel: 'Niveau {n}', details: 'Détails', description: 'Description',
    byLevel: 'Niveau par niveau', showTable: 'Voir chaque niveau', hideTable: 'Masquer le tableau', lv: 'Niv.',
    sources: 'D’où viennent les chiffres', sourcesSub: 'Chaque bloc de données, la table d’où il vient et comment il a été obtenu.', corrected: 'corrigé par des joueurs', waiting: '{n} correction(s) en attente de vérification',
    trBtn: 'Traduire', trSend: 'Envoyer', trSent: 'Envoyé. Un validateur va vérifier.', trEmpty: 'Écris au moins une nouvelle traduction.', trSub: 'Le nom, les tags et la description dans ta langue. Un validateur vérifie avant la mise en ligne.', trLang: 'Langue', trName: 'Nom', trText: 'Description', trTag: 'Tag', trNone: 'Tout a déjà un nom officiel dans cette langue sur cette page.', trPend: 'Une traduction attend déjà un validateur.', trOld: 'Le texte anglais a changé depuis cette traduction. Mets-la à jour.', trKeep: 'Garde les nombres, les retours à la ligne et les lignes qui finissent par « : » tels quels.', trPill: 'Pas traduit', trHelp: 'Le nom ou la description est encore en anglais. Ouvre une fiche et clique sur « Traduire ».',
    history: 'Corrections acceptées', suggest: 'Proposer une correction', suggestSub: 'Quelque chose de faux ou qui manque sur cette page ? Dis-le-nous : un validateur vérifie avant que rien ne change.',
    devTitle: 'Pour les développeurs', devSub: 'Ids stables, adresses de l’API et JSON brut de cette page. Gratuit, en lecture seule, CORS ouvert.', ids: 'Ids stables', api: 'API', rawJson: 'JSON brut de cette page', techView: 'Vue technique',
    missingBtn: 'Données manquantes', missingAll: 'Toutes', missingHelp: 'Il manque quelque chose à ces fiches. Tu sais ? Ouvre-en une et propose l’info : un validateur la vérifie avant la mise en ligne.', gapBanner: 'Il manque des données sur cette fiche : {list}. Tu les as ?', gapGive: 'Envoyer l’info', tierSrc: 'Paliers : texte du jeu (en anglais)', tierN: 'Palier {n}', tierBest: 'le meilleur', tiersT: 'Paliers', progSrc: 'Texte à chaque niveau 1 – {n} : texte du jeu (en anglais)', copy: 'Copier', copied: 'Copié', otherNames: 'Autres langues', gameTextEn: 'Texte du jeu (en anglais)', seePrice: 'Prix du marché', seePriceGo: 'Voir le prix', gameText: 'Texte du jeu (via Torchlight of Building)', community: 'Texte proposé par un joueur et vérifié par un validateur',
    levelNote: 'Les nombres surlignés changent avec le niveau : bouge le curseur pour les voir à n’importe quel niveau.',
    kindHelp: 'Mesuré en jeu : vérifié sur un personnage ou le mannequin. Fichier du jeu : lu dans les données du jeu. Estimation : calculé, approximatif.',
    gameNames: 'Noms et niveaux requis (tli-game-names)', hiddenTags: '+{n} tags cachés', openPage: 'Ouvrir', rawTables: 'Tables brutes', rawTablesSub: 'Les tables sources telles quelles, pour les outils et les calculateurs.',
    devBand: 'Construis sur ces données', devBandSub: 'Une API gratuite en lecture seule (CORS), chaque table et le tout en JSON. Chaque valeur a un id stable et un historique.',
    apiDoc: 'Documentation de l’API', dlAll: 'Tout télécharger (JSON)', about: 'Sources, licence et crédits', notPub: 'Non publié ici (et pourquoi)',
    dwTitle: 'Proposer une correction', dwWhat: 'Qu’est-ce qui est faux ?', dwLevel: 'Un nombre par niveau', dwLevelSub: 'Dégâts, efficacité, temps d’incantation… à un niveau',
    dwDesc: 'La description', dwDescSub: 'Texte manquant ou faux', dwTag: 'Le nom d’un tag', dwTagSub: 'Un tag au nom faux ou manquant', dwOther: 'Une autre valeur', dwOtherSub: 'N’importe quelle valeur des tables sources (technique)',
    dwSeries: 'Quel nombre ?', dwMinMax: 'Quelle borne ?', min: 'Minimum', max: 'Maximum', dwPickVal: 'Choisis la valeur', dwSearch: 'Chercher une valeur (nom ou nombre)', dwBack: '← Retour', close: 'Fermer',
    dwTagPick: 'Quel tag ?', noOption: 'Rien à corriger ici pour l’instant : utilise « Une autre valeur ».',
    soon: 'Bientôt', soonSub: 'Réservé au planificateur de cartes : les ids et l’API sont prêts, les données arrivent plus tard.', soonTable: 'Cette table est réservée : pas encore de données. Son id et sa place dans l’API (catégorie {c}) sont déjà fixés, les outils peuvent s’y préparer.', soonApi: 'Catégorie dans l’API', soonPart: 'Pour le planificateur de cartes : certaines tables sont prêtes, les autres sont réservées et arrivent plus tard.',
  },
  ru: {
    colName: 'Название', colKind: 'Категория', colType: 'Тип', colEntries: 'Записей', colAbout: 'Что внутри', colRows: 'Строк', colTable: 'Таблица', colSource: 'Источник', colValue: 'Значение', homeFacts: '{n} записей в {k} категориях, патч {p}. Можно свободно использовать (CC0).', sortLoaded: 'Сортировка по {n} загруженным строкам.', sortPage: 'Сортировка в пределах страницы.',
    statEntries: 'Записей', statKinds: 'Категорий', statPatch: 'Патч игры', statLicence: 'Лицензия', browse: 'Разделы', heroTitle: 'Игровые данные Torchlight: Infinite',
    searchPh: 'Найти умение, легендарку, талант… например Chain Lightning', tryL: 'Попробуйте', entries: '{n} записей', patch: 'Патч {p}', cc0: 'Значения свободны (CC0)',
    results: '{n} результатов', noResults: 'Ничего не найдено по «{q}».', loadMore: 'Показать ещё', all: 'Все', tags: 'Теги', moreTags: 'Больше тегов', lessTags: 'Меньше тегов',
    asTable: 'Показать таблицей', asCards: 'Показать карточками', searchFx: 'Название или эффект…',
    catAll: 'Все категории', catPick: 'Выберите категорию или ищите по всем предметам выше.', catN: '{n} предм.', catPickAffix: 'Выберите категорию или ищите по всем аффиксам выше. Фильтр префикс / суффикс сочетается с категорией.', catNAffix: '{n} аффикс.', posAll: 'Префикс и суффикс', shown: '{a} из {n}', sysMore: 'Показать ещё {n}', sysNone: 'Ничего не найдено.', sysLoading: 'Загрузка таблиц…', filterIn: 'Поиск: {t}…', backBuild: '← Вернуться к билду', home: 'Игровые данные', level: 'Уровень', atLevel: 'Уровень {n}', details: 'Подробности', description: 'Описание',
    byLevel: 'По уровням', showTable: 'Показать все уровни', hideTable: 'Скрыть таблицу', lv: 'Ур.',
    sources: 'Откуда цифры', sourcesSub: 'Каждый блок данных, его таблица и способ получения.', corrected: 'исправлено игроками', waiting: 'Ожидают проверки: {n}',
    trBtn: 'Перевести', trSend: 'Отправить', trSent: 'Отправлено. Валидатор проверит перевод.', trEmpty: 'Добавьте хотя бы один новый перевод.', trSub: 'Название, теги и описание на вашем языке. Перед публикацией перевод проверяет валидатор.', trLang: 'Язык', trName: 'Название', trText: 'Описание', trTag: 'Тег', trNone: 'На этой странице у всего уже есть официальное название на этом языке.', trPend: 'Перевод уже ждёт проверки.', trOld: 'Английский текст изменился после этого перевода. Обновите его.', trKeep: 'Не меняйте числа, переносы строк и строки, которые заканчиваются на «:».', trPill: 'Не переведено', trHelp: 'Название или описание пока на английском. Откройте запись и нажмите «Перевести».',
    history: 'Принятые исправления', suggest: 'Предложить исправление', suggestSub: 'Что-то неверно или отсутствует? Сообщите нам: валидатор проверит, прежде чем что-то изменится.',
    devTitle: 'Для разработчиков', devSub: 'Стабильные id, адреса API и сырой JSON этой страницы. Бесплатно, только чтение, CORS открыт.', ids: 'Стабильные id', api: 'API', rawJson: 'Сырой JSON страницы', techView: 'Техническое представление',
    missingBtn: 'Нет данных', missingAll: 'Все', missingHelp: 'В этих записях чего-то не хватает. Знаете? Откройте и предложите — валидатор проверит.', gapBanner: 'На этой странице не хватает: {list}. Есть данные?', gapGive: 'Отправить', tierSrc: 'Ступени: текст игры', tierN: 'Ступень {n}', tierBest: 'лучшая', tiersT: 'Ступени', progSrc: 'Текст на каждом уровне 1 – {n}: текст игры (на английском)', copy: 'Копировать', copied: 'Скопировано', otherNames: 'Другие языки', gameTextEn: 'Текст игры (на английском)', seePrice: 'Цена', seePriceGo: 'Смотреть цену', gameText: 'Текст игры (через Torchlight of Building)', community: 'Текст предложен игроком и проверен валидатором',
    levelNote: 'Выделенные числа меняются с уровнем: двигайте ползунок.', kindHelp: 'Измерено в игре: проверено на персонаже или манекене. Файл игры: прочитано в данных игры. Оценка: расчёт, приблизительно.',
    gameNames: 'Названия и требуемые уровни (tli-game-names)', hiddenTags: '+{n} скрытых тегов', openPage: 'Открыть', rawTables: 'Сырые таблицы', rawTablesSub: 'Исходные таблицы как есть, для инструментов и калькуляторов.',
    devBand: 'Стройте на этих данных', devBandSub: 'Бесплатный API только для чтения (CORS), JSON каждой таблицы и всего сразу. У каждого значения стабильный id и история.',
    apiDoc: 'Документация API', dlAll: 'Скачать всё (JSON)', about: 'Источники, лицензия и благодарности', notPub: 'Не опубликовано здесь (и почему)',
    dwTitle: 'Предложить исправление', dwWhat: 'Что неверно?', dwLevel: 'Число по уровню', dwLevelSub: 'Урон, эффективность, время применения… на уровне',
    dwDesc: 'Описание', dwDescSub: 'Текст отсутствует или неверен', dwTag: 'Название тега', dwTagSub: 'Тег с неверным или отсутствующим названием', dwOther: 'Другое значение', dwOtherSub: 'Любое значение исходных таблиц (технически)',
    dwSeries: 'Какое число?', dwMinMax: 'Какая граница?', min: 'Минимум', max: 'Максимум', dwPickVal: 'Выберите значение', dwSearch: 'Поиск значения', dwBack: '← Назад', close: 'Закрыть',
    dwTagPick: 'Какой тег?', noOption: 'Здесь пока нечего исправлять: используйте «Другое значение».',
    soon: 'Скоро', soonSub: 'Зарезервировано для планировщика карт: id и API готовы, данные появятся позже.', soonTable: 'Эта таблица зарезервирована: данных пока нет. Её id и место в API (категория {c}) уже закреплены, инструменты могут на них рассчитывать.', soonApi: 'Категория в API', soonPart: 'Для планировщика карт: часть таблиц готова, остальные зарезервированы и появятся позже.',
  },
  zh: {
    colName: '名称', colKind: '类别', colType: '类型', colEntries: '条目', colAbout: '内容', colRows: '行数', colTable: '表', colSource: '来源', colValue: '数值', homeFacts: '{k} 个类别共 {n} 条，补丁 {p}。可自由使用（CC0）。', sortLoaded: '仅对已加载的 {n} 行排序。', sortPage: '排序仅限本页。',
    statEntries: '条目', statKinds: '分类', statPatch: '游戏版本', statLicence: '许可', browse: '浏览数据', heroTitle: '火炬之光：无限 游戏数据',
    searchPh: '搜索技能、传奇、天赋…… 例如 Chain Lightning', tryL: '试试', entries: '{n} 条', patch: '版本 {p}', cc0: '数值可自由使用（CC0）',
    results: '{n} 个结果', noResults: '没有找到“{q}”。', loadMore: '显示更多', all: '全部', tags: '标签', moreTags: '更多标签', lessTags: '收起标签',
    asTable: '以表格显示', asCards: '以卡片显示', searchFx: '搜索名称或效果…',
    catAll: '全部分类', catPick: '选择一个分类，或在上方搜索全部道具。', catN: '{n} 个道具', catPickAffix: '选择一个分类，或在上方搜索全部词缀。前缀 / 后缀筛选可与分类组合。', catNAffix: '{n} 个词缀', posAll: '前缀与后缀', shown: '{a} / {n}', sysMore: '再显示 {n} 条', sysNone: '没有匹配项。', sysLoading: '正在加载数据表…', filterIn: '在{t}中搜索…', backBuild: '← 返回构筑', home: '游戏数据', level: '等级', atLevel: '{n} 级', details: '详情', description: '描述',
    byLevel: '逐级数值', showTable: '显示每一级', hideTable: '隐藏表格', lv: '级',
    sources: '数值来源', sourcesSub: '每块数据、其来源表以及获取方式。', corrected: '已由玩家修正', waiting: '{n} 个修正等待审核',
    trBtn: '翻译', trSend: '提交', trSent: '已提交，等待验证者审核。', trEmpty: '请至少填写一条新翻译。', trSub: '用你的语言填写名称、标签和描述。验证者审核后才会上线。', trLang: '语言', trName: '名称', trText: '描述', trTag: '标签', trNone: '本页内容在该语言中已有官方名称。', trPend: '已有一条翻译在等待审核。', trOld: '这条翻译之后英文原文有改动，请更新。', trKeep: '请保留数字、换行以及以“:”结尾的行。', trPill: '未翻译', trHelp: '名称或描述仍是英文。打开条目后点“翻译”。',
    history: '已接受的修正', suggest: '提出修正', suggestSub: '页面上有错误或缺失？告诉我们：验证者审核后才会修改。',
    devTitle: '开发者', devSub: '稳定 id、API 地址和本页原始 JSON。免费、只读、开放 CORS。', ids: '稳定 id', api: 'API', rawJson: '本页原始 JSON', techView: '技术视图',
    missingBtn: '缺少数据', missingAll: '全部', missingHelp: '这些条目缺少数据。你知道吗？打开一条并提交信息，验证者审核后上线。', gapBanner: '本页缺少数据：{list}。你有吗？', gapGive: '提交信息', tierSrc: '阶级：游戏英文文本', tierN: '{n} 阶', tierBest: '最佳', tiersT: '阶级', progSrc: '每个等级 1 – {n} 的文本：游戏英文文本', copy: '复制', copied: '已复制', otherNames: '其他语言', gameTextEn: '游戏文本（英文）', seePrice: '市场价格', seePriceGo: '查看价格', gameText: '游戏文本（来自 Torchlight of Building）', community: '由玩家提出并经验证者审核的文本',
    levelNote: '高亮的数字随等级变化：拖动滑块查看任意等级。', kindHelp: '游戏内实测：在角色或木桩上验证。游戏文件：读取自游戏数据。估算：推算，近似值。',
    gameNames: '名称与需求等级（tli-game-names）', hiddenTags: '+{n} 个隐藏标签', openPage: '打开', rawTables: '原始表', rawTablesSub: '原样的来源表，供工具和计算器使用。',
    devBand: '基于这些数据开发', devBandSub: '免费只读 API（CORS），每张表及全部数据的 JSON 下载。每个数值都有稳定 id 和历史记录。',
    apiDoc: 'API 文档', dlAll: '下载全部（JSON）', about: '来源、许可与致谢', notPub: '此处未发布的内容（及原因）',
    dwTitle: '提出修正', dwWhat: '哪里有误？', dwLevel: '某一级的数值', dwLevelSub: '伤害、效用、施法时间……某一级',
    dwDesc: '描述', dwDescSub: '文本缺失或错误', dwTag: '标签名称', dwTagSub: '名称错误或缺失的标签', dwOther: '其他数值', dwOtherSub: '来源表中的任意数值（技术）',
    dwSeries: '哪个数值？', dwMinMax: '哪一端？', min: '最小值', max: '最大值', dwPickVal: '选择数值', dwSearch: '搜索数值', dwBack: '← 返回', close: '关闭',
    dwTagPick: '哪个标签？', noOption: '这里暂时没有可修正的内容：请使用“其他数值”。',
    soon: '即将推出', soonSub: '为地图规划器预留：id 和 API 已就绪，数据稍后提供。', soonTable: '此表已预留：暂无数据。它的 id 和在 API 中的位置（分类 {c}）已经确定，工具可以提前适配。', soonApi: 'API 中的分类', soonPart: '用于地图规划器：部分数据表已就绪，其余已预留，稍后提供。',
  },
};
const DXL = DX[LANG] || DX.en;
const xt = (k, v) => String(DXL[k] ?? DX.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
// « ← Revenir au build » : seulement quand on vient d'un build (/b, /v). viewer.js garde dans sessionStorage (cet
// onglet) l'adresse du build et la fiche ouverte (trail) ; un clic sur un lien /data du contenu de la page ajoute la
// fiche suivante au trail. Une fiche ouverte par le menu, la recherche ou un lien direct sort du trail : pas de bouton.
// Jamais sur l'accueil /data, ni sur ce qu'on ouvre depuis là. backBar : à rappeler à chaque changement de page. Au clic, back: true dit au build de reprendre le même endroit (défilement, compétence…).
let backBar = () => {};
(function buildReturn() {
  const KEY = 'tlic.buildReturn';
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return; }
  if (!r || !r.url || !Array.isArray(r.trail)) return;
  let back;
  try { back = new URL(r.url); } catch { return; }
  if (back.origin !== location.origin || !/^\/(b\/[A-Za-z0-9]{8}|v)$/.test(back.pathname)) return;
  const on = () => !!location.search && r.trail.includes(location.pathname + location.search);
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(r)); } catch { /* rien */ } };
  const follow = (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || bar.contains(a)) return;
    let u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch { return; }
    if (u.origin !== location.origin || u.pathname !== '/data') return;
    const p = u.pathname + u.search;
    if (u.search && root.contains(a) && on()) {
      if (!r.trail.includes(p)) { r.trail.push(p); if (r.trail.length > 200) r.trail.splice(1, r.trail.length - 200); save(); }
    } else if (r.trail.includes(p)) { r.trail = r.trail.filter((x) => x !== p); save(); }
  };
  // Arrivée depuis une autre page du site que ce build ou /data : la suite est finie.
  const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  let from = '';
  try { from = new URL(document.referrer).pathname; } catch { /* pas de provenance */ }
  if (nav.type === 'navigate' && from && from !== back.pathname && from !== '/data') { r.trail = []; save(); }
  const bar = document.createElement('div');
  bar.className = 'dx-backbar';
  const a = document.createElement('a');
  a.className = 'btn small dx-backbuild';
  a.href = r.url;
  a.textContent = xt('backBuild');
  a.addEventListener('click', (e) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    r.back = true;
    save();
    location.href = r.url;
  });
  bar.appendChild(a);
  document.addEventListener('click', follow, true);
  document.addEventListener('auxclick', follow, true);
  backBar = () => { if (on()) { const sh = root.closest('.dx-shell') || root; sh.parentNode.insertBefore(bar, sh); } else bar.remove(); };
  backBar();
})();

// ================= Présentation joueurs : accueil, listes en cartes, fiches fusionnées =================
// Adresses : /data (accueil), /data?k=skill (liste d'un genre, &q=&type=&tag=), /data?k=skill&id=1110 (fiche, &lv=).
// Les tables brutes restent sous /data?t=<table> et /data?t=<table>&r=<ligne> (vue technique pour les développeurs).
const ELEM = { fire: 'Fire', cold: 'Cold', lightning: 'Lightning', erosion: 'Erosion', physical: 'Physical' };
const elemCls = (name) => { const k = Object.keys(ELEM).find((e) => ELEM[e] === name); return k ? ` el-${k}` : ''; };
// Couleur d'un tag par famille (data.css .tg-*, aussi utilisée par l'infobulle de /b) : clé = nom anglais du tag
// (« key » de l'API ; à défaut, le nom affiché).
const TAG_FAM = { fire: 'fire', cold: 'cold', lightning: 'lightning', erosion: 'erosion', physical: 'physical', spell: 'spell', attack: 'attack',
  melee: 'melee', 'slash-strike': 'melee', 'shadow-strike': 'melee', demolisher: 'melee', combo: 'melee',
  projectile: 'proj', ranged: 'proj', chain: 'proj', barrage: 'proj', parabolic: 'proj', horizontal: 'proj', vertical: 'proj', beam: 'proj',
  area: 'area', terra: 'area', persistent: 'sustain', aura: 'sustain', channeled: 'sustain', focus: 'sustain', empower: 'sustain',
  defensive: 'defense', restoration: 'defense', elixir: 'defense', summon: 'minion', minion: 'minion', 'synthetic-troop': 'minion', 'spirit-magus': 'minion', sentry: 'minion',
  mobility: 'mobility', warcry: 'debuff', curse: 'debuff', ultimate: 'special', 'base-skill': 'special', 'enhanced-skill': 'special', support: 'special' };
const tagCls = (name, key) => { const f = TAG_FAM[String(key || name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')]; return f ? ` tg tg-${f}` : ''; };
const tagChip = (name, key) => `<span class="dx-tag${elemCls(name)}${tagCls(name, key)}">${esc(name)}</span>`;
const typeBadge = (label, key) => (label ? `<span class="dx-type t-${esc(key || 'x')}">${esc(label)}</span>` : '');
const soonBadge = () => `<span class="dx-soon">${esc(xt('soon'))}</span>`;
// Tables réservées (index.plannedGroups) : un bloc par thème, chaque table avec son badge et sa description.
// Les tables déjà remplies du même thème (sondes, compas) viennent d'abord, avec leur nombre de lignes.
const plannedHtml = (I) => (I.plannedGroups || []).map((g) => {
  const ready = ((I.groups || []).find((x) => x.id === g.id) || { tables: [] }).tables.map((id) => (I.tables || []).find((t) => t.id === id)).filter(Boolean);
  const soon = g.tables.map((id) => (I.planned || []).find((t) => t.id === id)).filter(Boolean);
  const rows = [...ready.map((t) => ({ t, ready: true })), ...soon.map((t) => ({ t }))];
  return `<section class="dx-planned"><h2 class="dx-h2">${esc(g.title)}</h2>
  <p>${esc(xt(ready.length ? 'soonPart' : 'soonSub'))} <a class="small" href="/api/data/v1/categories/${esc(g.id)}">/api/data/v1/categories/${esc(g.id)}</a></p>
  ${dataTable([
    { key: 't', label: xt('colTable'), cell: (x) => `<span class="dx-name wrap"><span><a href="/data?t=${esc(x.t.id)}">${esc(x.t.title)}</a> <code class="dx-sub">${esc(x.t.id)}</code></span></span>` },
    { key: 'n', label: xt('colRows'), cls: 'n', cell: (x) => (x.ready ? esc(nf0.format(x.t.rows)) : soonBadge()) },
    { key: 'd', label: xt('colAbout'), cls: 'hide-sm dx-desc-c', cell: (x) => esc(x.t.description || '') },
  ], rows, null, 'dx-index')}</section>`;
}).join('');
const kindBadge = (kind, label) => `<span class="dh-kind ${esc(kind)}">${esc(label || kind)}</span>`;
const fmtNum = (v) => (typeof v === 'number' ? nf3.format(v) : v == null ? '–' : String(v));
let KINDS = null; // /api/data/v1/entities
const kindInfo = (k) => (KINDS || []).find((x) => x.id === k) || { id: k, title: k, one: k };
const copyBtn = (text) => `<button class="btn small" type="button" data-copy="${esc(text)}">${esc(xt('copy'))}</button>`;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = xt('copied'); setTimeout(() => (b.textContent = xt('copy')), 1500); } catch { /* presse-papiers refusé */ }
});
// Stats de base d'une compétence ou d'un soutien (coût de mana, vitesse de lancement, recharge, efficacité, multiplicateur
// de mana…), au niveau de la carte du jeu.
// Soutiens à paliers (nobles / magnifiques) : pas de « au niveau 5 » (le niveau de leur carte), ils n'ont que des paliers.
const baseStatsHtml = (st, tiers) => `<section class="card dx-basestats"><h2>${esc(st.title)}${st.levelNote && !tiers ? ` <span class="muted small">${esc(st.levelNote)}</span>` : ''}</h2>
  <dl>${st.items.map((x) => `<div class="dx-bs-${esc(x.key)}"><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl></section>`;
const crumbs = (parts) => `<nav class="dx-crumbs" aria-label="${esc(xt('home'))}"><a href="/data">${esc(xt('home'))}</a>${parts.map((p) => ` <span aria-hidden="true">/</span> ${p.href ? `<a href="${esc(p.href)}">${esc(p.label)}</a>` : `<span class="dx-here">${esc(p.label)}</span>`}`).join('')}</nav>`;

// Icônes de l'interface : SVG en trait de 1,8 px (docs/design/tokens.md, règle 7), pas d'emoji.
const svgI = (d) => `<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO = {
  search: svgI('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  pen: svgI('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>'),
  dl: svgI('<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>'),
  flag: svgI('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  code: svgI('<path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/>'),
};
const searchBox = (attrs, small) => `<label class="dx-search${small ? ' small' : ''}"><span class="dx-search-ic">${ICO.search}</span><input type="search" autocomplete="off" ${attrs}>${small ? '' : '<kbd class="dx-kbd">/</kbd>'}</label>`;
// Image du jeu qui ne charge pas : cachée (pas de cadre vide), voir .dx-broken dans data.css.
document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('#content, .hx-tip')) t.classList.add('dx-broken'); }, true);

// ---------------- Tables triables ----------------
// cols : [{ key, label, cls, num, sortv(item), cell(item) }]. st : { key, dir } (1 croissant, -1 décroissant).
// Le tri porte sur les lignes chargées ; la page qui appelle dit si toutes le sont.
const sortTh = (c, st) => `<th class="${esc(c.cls || '')}"${st && st.key === c.key ? ` aria-sort="${st.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${st && c.sortv ? `<button type="button" class="dx-sortbtn" data-sort="${esc(c.key)}">${esc(c.label)}</button>` : esc(c.label)}</th>`;
function sortItems(list, cols, st) {
  const c = st.key && cols.find((x) => x.key === st.key);
  if (!c || !c.sortv) return list;
  const coll = new Intl.Collator(LANG, { numeric: true, sensitivity: 'base' });
  return list.slice().sort((a, b) => {
    const x = c.sortv(a); const y = c.sortv(b);
    if (x == null || x === '') return y == null || y === '' ? 0 : 1; // vides toujours à la fin
    if (y == null || y === '') return -1;
    return (typeof x === 'number' && typeof y === 'number' ? x - y : coll.compare(String(x), String(y))) * st.dir;
  });
}
const dataTable = (cols, items, st, cls = '') => `<div class="dx-dtwrap"><table class="dx-dt ${cls}"><thead><tr>${cols.map((c) => sortTh(c, st)).join('')}</tr></thead>
  <tbody>${(st ? sortItems(items, cols, st) : items).map((it) => `<tr>${cols.map((c) => `<td class="${esc(c.cls || '')}">${c.cell(it)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
// Clic sur un en-tête : même colonne = sens inverse ; autre colonne = croissant (texte) ou décroissant (chiffres).
function bindSort(box, cols, st, redraw) {
  box.querySelectorAll('[data-sort]').forEach((b) => (b.onclick = () => {
    const c = cols.find((x) => x.key === b.dataset.sort);
    if (st.key === c.key) st.dir = -st.dir; else { st.key = c.key; st.dir = c.num ? -1 : 1; }
    redraw();
  }));
}
const nameCell = (href, icon, name, sub, extra = '') => `<span class="dx-name">${icon ? `<img src="${esc(icon)}" alt="" loading="lazy">` : '<span class="dx-nopic"></span>'}<span><a href="${esc(href)}">${esc(name)}</a>${extra}${sub ? ` <span class="dx-sub">${esc(sub)}</span>` : ''}</span></span>`;
const gapFlag = (gaps) => (gaps ? ` <span class="dx-gapflag" title="${esc(gaps.map((g) => g.label).join(', '))}">${ICO.flag}<span class="sr-only">${esc(gaps.map((g) => g.label).join(', '))}</span></span>` : '');
// Dernier nombre d'un texte (« 73–1,393 Lightning » -> 1393), pour trier une colonne de valeurs.
const lastNum = (v) => { const m = String(v ?? '').match(/\d[\d,]*(?:\.\d+)?/g); return m ? parseFloat(m[m.length - 1].replace(/,/g, '')) : null; };
const statLabel = (items) => { const l = [...new Set(items.filter((c) => c.stat).map((c) => c.stat.label))]; return l.length === 1 ? l[0] : xt('colValue'); };
// Colonnes d'une liste de fiches (liste d'un genre, résultats de recherche, liens d'une fiche).
function entCols(items, { kind = true, id = false } = {}) {
  const has = (f) => items.some(f);
  return [
    { key: 'name', label: xt('colName'), sortv: (c) => c.name, cell: (c) => nameCell(entHref(c.kind, c.id), c.icon, c.name, String(c.sub || '').split(' · ').filter((x) => x !== c.type).join(', '), `${c.en ? ` <span class="dx-sub" lang="en">${esc(c.en)}</span>` : ''}${gapFlag(c.gaps)}`) },
    ...(kind ? [{ key: 'kind', label: xt('colKind'), cls: 'hide-sm', sortv: (c) => kindInfo(c.kind).one, cell: (c) => esc(kindInfo(c.kind).one) }] : []),
    ...(has((c) => c.type) ? [{ key: 'type', label: xt('colType'), cls: 'hide-sm', sortv: (c) => c.type || '', cell: (c) => (c.kind === 'skill' ? typeBadge(c.type, c.typeKey) : esc(c.type || '')) }] : []),
    ...(has((c) => (c.tags || []).length) ? [{ key: 'tags', label: xt('tags'), cls: 'hide-sm', cell: (c) => `<span class="dx-tagcell">${(c.tags || []).slice(0, 5).map((t, i) => tagChip(t, (c.tagKeys || [])[i])).join('')}</span>` }] : []),
    ...(has((c) => c.stat) ? [{ key: 'stat', label: statLabel(items), cls: 'n', num: true, sortv: (c) => lastNum(c.stat && c.stat.value), cell: (c) => (c.stat ? `<span title="${esc(c.stat.label)}">${esc(c.stat.value)}</span>` : '') }] : []),
    ...(!id ? [] : [{ key: 'id', label: 'ID', cls: 'n hide-sm', num: true, sortv: (c) => (/^\d+$/.test(c.id) ? +c.id : c.id), cell: (c) => `<span class="id">${esc(c.id)}</span>` }]),
  ];
}

// ---------------- /data : accueil ----------------
async function pageHome() {
  const H = await call('GET', withLang('/api/datahub/home'));
  const I = IDX;
  const total = KINDS.reduce((a, k) => a + k.count, 0);
  const tries = ['Chain Lightning', 'Hammer of Ash', 'Frost Nova', 'Ring'];
  const byId = new Map(I.tables.map((t) => [t.id, t]));
  const num = (v) => `<span class="num">${esc(v)}</span>`;
  const facts = esc(xt('homeFacts')).replace('{n}', num(nf0.format(total))).replace('{k}', num(nf0.format(KINDS.length))).replace('{p}', num(I.patch));
  const rawRow = (t, soon) => `<tr><td><a href="/data?t=${esc(t.id)}">${esc(t.title)}</a></td><td class="n">${soon ? soonBadge() : esc(nf0.format(t.rows))}</td>
    <td class="hide-sm">${soon ? '' : kindBadge(t.kind, t.kindLabel)}</td><td class="hide-sm"><code class="dx-sub">${esc(t.id)}</code></td></tr>`;
  const grpRow = (g) => `<tr class="grp"><td colspan="4">${esc(g.title)}</td></tr>`;
  root.innerHTML = `
    <section class="dx-home">
      <h1>${esc(xt('heroTitle'))}</h1>
      <p class="dx-facts">${facts}</p>
      ${searchBox(`id="dxQ" placeholder="${esc(xt('searchPh'))}" aria-label="${esc(xt('searchPh'))}"`)}
      <p class="dx-try">${esc(xt('tryL'))} ${tries.map((x) => `<a href="/data?q=${encodeURIComponent(x)}" data-try="${esc(x)}">${esc(x)}</a>`).join('')}</p>
      ${ME.validator ? `<p class="dx-revlink"><a class="btn small" href="/data/review">${esc(dt('reviewLink', { n: ME.pending || 0 }))}</a></p>` : ''}
    </section>
    <div id="dxResults"></div>
    <div id="dxCats" class="hm">${DataHome.render(H, { locale: LOCALE, lang: LANG })}${plannedHtml(I)}</div>
    <section class="dx-devband"><h2 class="dx-h2">${esc(xt('devBand'))}</h2><p>${esc(xt('devBandSub'))}</p>
      <div class="dx-devbtns"><a class="btn" href="/api#data">${ICO.code} ${esc(xt('apiDoc'))}</a><a class="btn" href="${esc(I.pack.latest)}" download>${ICO.dl} ${esc(xt('dlAll'))}</a></div>
      <details class="dx-raw" id="raw"${location.hash === '#raw' ? ' open' : ''}><summary><b>${esc(xt('rawTables'))}</b> <span class="muted small">${esc(xt('rawTablesSub'))}</span></summary>
        <div class="dx-dtwrap"><table class="dx-dt"><thead><tr><th>${esc(xt('colTable'))}</th><th class="n">${esc(xt('colRows'))}</th><th class="hide-sm">${esc(xt('colSource'))}</th><th class="hide-sm">ID</th></tr></thead>
        <tbody>${I.groups.map((g) => grpRow(g) + g.tables.map((id) => byId.get(id)).filter(Boolean).map((t) => rawRow(t)).join('')).join('')}
          ${(I.plannedGroups || []).map((g) => { const soon = g.tables.map((id) => (I.planned || []).find((t) => t.id === id)).filter(Boolean); return soon.length ? grpRow(g) + soon.map((t) => rawRow(t, true)).join('') : ''; }).join('')}</tbody></table></div></details></section>
    <details class="card dh-howto"><summary><b>${esc(xt('about'))}</b></summary>
      <p>${esc(dt('licence'))}</p><p class="small muted">${esc(dt('namesNote'))}</p>
      <ul>${I.credits.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.label)}</a> — ${esc(c.license)}. <span class="muted">${esc(c.credit || '')}</span></li>`).join('')}</ul>
      <h3>${esc(xt('notPub'))}</h3>
      <ul>${[...I.notPublished.held, ...I.notPublished.excluded].map((x) => `<li><b>${esc(x.what)}</b> — <span class="muted">${esc(x.reason)}</span></li>`).join('')}</ul></details>
    <div id="contrib"></div>`;
  DataHome.mount(root);
  let timer;
  const run = async () => {
    const q = $('dxQ').value.trim();
    const box = $('dxResults');
    setUrl(q ? `/data?q=${encodeURIComponent(q)}` : '/data');
    if (q.length < 2) { box.innerHTML = ''; $('dxCats').hidden = false; return; }
    try {
      const r = await call('GET', withLang(`/api/data/v1/entities/search?q=${encodeURIComponent(q)}&limit=60`));
      if ($('dxQ').value.trim() !== q) return;
      $('dxCats').hidden = r.results.length > 0;
      if (!r.results.length) { box.innerHTML = `<p class="dx-empty">${esc(xt('noResults', { q }))}</p>`; return; }
      const groups = new Map();
      for (const c of r.results) { if (!groups.has(c.kind)) groups.set(c.kind, []); groups.get(c.kind).push(c); }
      box.innerHTML = `<p class="muted small">${esc(xt('results', { n: nf0.format(r.total) }))}</p>${[...groups].map(([k, list]) => `<section class="dx-rgroup"><h2>${esc(kindInfo(k).title)} <a href="/data?k=${esc(k)}&q=${encodeURIComponent(q)}">${esc(xt('openPage'))} →</a></h2>${dataTable(entCols(list, { kind: false }), list, null)}</section>`).join('')}`;
    } catch (e) { msg(box, false, e.message); }
  };
  $('dxQ').oninput = () => { clearTimeout(timer); timer = later(run, 220); };
  root.querySelectorAll('[data-try]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); $('dxQ').value = a.dataset.try; run(); $('dxQ').focus(); }));
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) { $('dxQ').value = q0; run(); }
  renderContrib(null);
  if (typeof dhReviewersHome === 'function') dhReviewersHome(); // « Devenir validateur » : data-reviewers.js
}
document.addEventListener('keydown', (e) => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && $('dxQ')) { e.preventDefault(); $('dxQ').focus(); } });

// ---------------- /data?k=<genre> : liste en cartes, recherche et filtres ----------------
const bst = { q: '', cat: '', slot: '', type: '', pos: '', tag: '', missing: '', tr: '', offset: 0, moreTags: false, sort: { key: '', dir: 1 } };
const BR = { items: [], total: 0, types: [] }; // lignes chargées de la liste (« Afficher plus » ajoute la page suivante)
const BR_SORT_ALL = 1000; // trier charge d'abord toute la liste jusqu'à ce nombre de lignes
// Cartes, ou l'ancien tableau (colonnes triables, ID) pour qui le préfère : choix gardé dans le navigateur.
const viewTable = () => localStorage.getItem('dxView') === 'table';
const asCards = (kind) => DataLists.CARDS.has(kind) && !viewTable();
const browseUrl = (kind, offset, limit) => {
  const p = new URLSearchParams({ offset, limit, ...(asCards(kind) ? { lines: 1 } : {}) });
  for (const k of ['q', 'cat', 'slot', 'type', 'pos', 'tag', 'missing', 'tr']) if (bst[k]) p.set(k, bst[k]);
  return withLang(`/api/data/v1/entities/${encodeURIComponent(kind)}?${p}`);
};
function drawBrowse(kind) {
  const cardsOn = asCards(kind);
  const cols = entCols(BR.items, { kind: false, id: viewTable() });
  $('dxList').innerHTML = BR.items.length ? cardsOn ? DataLists.cards(BR.items, { types: BR.types, grouped: DataLists.GROUPED.has(kind) && !bst.q && !bst.type, locale: LOCALE, lang: LANG, flag: bst.missing ? (c) => gapFlag(c.gaps) : null }) : dataTable(cols, BR.items, bst.sort) : `<p class="dx-empty">${esc(xt('noResults', { q: bst.q || bst.tag || bst.type }))}</p>`;
  const shown = BR.items.length;
  const partial = bst.sort.key && shown < BR.total;
  $('dxCount').innerHTML = `<span class="num">${esc(xt('shown', { a: nf0.format(shown), n: nf0.format(BR.total) }))}</span>${partial ? ` <span class="dx-note">${esc(xt('sortLoaded', { n: nf0.format(shown) }))}</span>` : ''}`;
  $('dxMore').innerHTML = shown < BR.total ? `<button class="btn" type="button" id="dxMoreB">${esc(xt('loadMore'))}</button>` : '';
  if ($('dxMoreB')) $('dxMoreB').onclick = () => { bst.offset = shown; pageBrowse(kind, true); };
  if (!cardsOn) bindSort($('dxList'), cols, bst.sort, async () => { await browseRest(kind); drawBrowse(kind); });
}
// Trier une liste partielle : on charge d'abord le reste (jusqu'à BR_SORT_ALL lignes), sinon on trie ce qui est là.
async function browseRest(kind) {
  if (!bst.sort.key || BR.items.length >= BR.total || BR.total > BR_SORT_ALL) return;
  try {
    while (BR.items.length < BR.total) {
      const r = await call('GET', browseUrl(kind, BR.items.length, 100));
      if (!r.items.length) break;
      BR.items.push(...r.items);
    }
  } catch (e) { msg($('dxCount'), false, e.message); }
}
async function pageBrowse(kind, append = false) {
  const r = await call('GET', browseUrl(kind, bst.offset, 48));
  if (r.cats) bst.cat = r.cat || '';
  if (r.positions) bst.pos = r.pos || ''; // un ancien lien ?type= ouvre la catégorie de ce type
  const url = new URLSearchParams({ k: kind });
  if (r.slots) bst.slot = r.slot || '';
  for (const k of ['q', 'cat', 'slot', 'type', 'pos', 'tag', 'missing', 'tr']) if (bst[k]) url.set(k, bst[k]);
  setUrl(`/data?${url}`);
  if (FRESH || !$('dxList')) {
    FRESH = false;
    root.innerHTML = `<div id="dxCrumbs"></div>
      <section class="pagehead dx-listhead"><h1 id="dxH1"></h1></section>
      <div class="dx-toolbar">${searchBox(`id="dxQ" value="${esc(bst.q)}" placeholder="${esc(asCards(kind) && kind !== 'system' ? xt('searchFx') : xt('filterIn', { t: r.title.toLowerCase() }))}" aria-label="${esc(xt('filterIn', { t: r.title.toLowerCase() }))}"`, true)}<div id="dxPos" class="dx-pills"></div><div id="dxMiss" class="dx-pills"></div>${DataLists.CARDS.has(kind) ? '<button type="button" class="dx-linkbtn dl-view" id="dxView"></button>' : ''}</div>
      <div id="dxCats"></div><div id="dxSlots" class="dx-pills dx-slots"></div><div id="dxTypes" class="dx-pills dx-subtypes${kind === 'skill' ? ' dx-inmenu' : ''}"></div>
      <div id="dxMissBar" class="dx-missbar"></div><div id="dxTags" class="dx-tagbar"></div><p class="dx-foot" id="dxCount"></p><div id="dxList"></div><div class="dx-more" id="dxMore"></div>`;
    let timer;
    $('dxQ').oninput = (e) => { clearTimeout(timer); timer = later(() => { bst.q = e.target.value.trim(); bst.offset = 0; pageBrowse(kind); }, 250); };
  }
  const pill = (attr, id, label, n, on) => `<button type="button" class="dx-pill${on ? ' on' : ''}" ${attr}="${esc(id)}" aria-pressed="${on ? 'true' : 'false'}">${esc(label)}${n != null ? ` <span>${esc(nf0.format(n))}</span>` : ''}</button>`;
  // Objets et monnaies : d'abord les catégories (accueil en table, puis une rangée), les types de la catégorie en sous-filtres.
  const C = r.cats;
  const cur = C && C.find((g) => g.id === bst.cat);
  const typeL = kind === 'skill' && bst.type ? (r.types.find((t) => t.id === bst.type) || {}).label : null;
  $('dxH1').textContent = cur ? (kind === 'affix' ? `${r.title}: ${cur.label}` : cur.label) : typeL ? `${r.title}: ${typeL}` : r.title;
  navShow({ kind, cat: bst.cat, type: bst.type });
  if ($('dxView')) {
    $('dxView').textContent = xt(viewTable() ? 'asCards' : 'asTable');
    $('dxView').onclick = () => { localStorage.setItem('dxView', viewTable() ? 'cards' : 'table'); Object.assign(bst, { offset: 0, sort: { key: '', dir: 1 } }); pageBrowse(kind); };
  }
  $('dxCrumbs').innerHTML = crumbs(typeL ? [{ label: r.title, href: `/data?k=${kind}` }, { label: typeL }] : cur ? [{ label: r.title, href: `/data?k=${kind}` }, { label: cur.label }] : [{ label: r.title }]);
  const landing = C && !bst.cat && !bst.q && !bst.missing && !bst.tr && !bst.pos;
  // Affixes : préfixe / suffixe / base (pos=), combiné avec la catégorie et son sous-filtre.
  const P = r.positions;
  $('dxPos').innerHTML = P ? pill('data-pos', '', xt('posAll'), null, !bst.pos) + P.map((x) => pill('data-pos', x.id, x.label, x.count, bst.pos === x.id)).join('') : '';
  $('dxPos').querySelectorAll('[data-pos]').forEach((b) => (b.onclick = () => { bst.pos = b.dataset.pos; bst.offset = 0; pageBrowse(kind); }));
  const isAffix = kind === 'affix';
  for (const id of ['dxList', 'dxCount', 'dxMore', 'dxTags']) $(id).hidden = !!landing;
  if (C) {
    $('dxCats').innerHTML = landing
      ? `<p class="dx-foot">${esc(xt(isAffix ? 'catPickAffix' : 'catPick'))}</p>${DataLists.cats(kind, C, { locale: LOCALE })}`
      : `<div class="dx-pills dx-catpills${kind === 'goods' ? ' dx-inmenu' : ''}">${pill('data-cat', '', xt('catAll'), null, !bst.cat)}${C.filter((g) => g.count || g.id === bst.cat).map((g) => pill('data-cat', g.id, g.label, g.count, g.id === bst.cat)).join('')}</div>`;
    $('dxCats').querySelectorAll('[data-cat]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); bst.cat = b.dataset.cat; bst.type = ''; bst.offset = 0; pageBrowse(kind); }));
  }
  $('dxSlots').innerHTML = r.slots ? pill('data-slot', '', xt('all'), null, !bst.slot) + r.slots.map((t) => pill('data-slot', t.id, t.label, t.count, bst.slot === t.id)).join('') : '';
  $('dxSlots').querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => { bst.slot = b.dataset.slot; bst.type = ''; bst.offset = 0; pageBrowse(kind); }));
  if ((C && (!bst.cat || landing)) || (r.slots && !bst.slot)) $('dxTypes').innerHTML = '';
  else $('dxTypes').innerHTML = r.types.length > 1 || bst.type ? pill('data-type', '', xt('all'), null, !bst.type) + r.types.map((t) => pill('data-type', t.id, t.label, t.count, bst.type === t.id)).join('') : '';
  const tags = r.tags || [];
  const shownTags = bst.moreTags ? tags : tags.slice(0, 14);
  $('dxTags').innerHTML = tags.length ? `<span class="muted small">${esc(xt('tags'))}</span> ${shownTags.map((t) => `<button type="button" class="dx-tag${elemCls(t.name)}${tagCls(t.name, t.key)}${bst.tag === t.id ? ' on' : ''}" data-tag="${esc(t.id)}" aria-pressed="${bst.tag === t.id ? 'true' : 'false'}">${esc(t.name)} <span>${esc(nf0.format(t.count))}</span></button>`).join('')}${tags.length > 14 ? ` <button type="button" class="dx-linkbtn" data-moretags>${esc(xt(bst.moreTags ? 'lessTags' : 'moreTags'))}</button>` : ''}` : '';
  $('dxTypes').querySelectorAll('[data-type]').forEach((b) => (b.onclick = () => { bst.type = b.dataset.type; bst.offset = 0; pageBrowse(kind); }));
  $('dxTags').querySelectorAll('[data-tag]').forEach((b) => (b.onclick = () => { bst.tag = bst.tag === b.dataset.tag ? '' : b.dataset.tag; bst.offset = 0; pageBrowse(kind); }));
  const M = r.missing || { total: 0, kinds: [] };
  $('dxMiss').innerHTML = M.total || bst.missing ? `<button type="button" class="dx-pill dx-misspill${bst.missing ? ' on' : ''}" data-miss="${bst.missing ? '' : '1'}" aria-pressed="${bst.missing ? 'true' : 'false'}">${ICO.flag} ${esc(xt('missingBtn'))} <span>${esc(nf0.format(M.total))}</span></button>` : '';
  if (r.untranslated || bst.tr) $('dxMiss').innerHTML += `<button type="button" class="dx-pill${bst.tr ? ' on' : ''}" data-tr aria-pressed="${bst.tr ? 'true' : 'false'}">${esc(xt('trPill'))} <span>${esc(nf0.format(r.untranslated || 0))}</span></button>`;
  $('dxMissBar').innerHTML = (bst.tr ? `<p class="small">${esc(xt('trHelp'))}</p>` : '') + (bst.missing ? `<p class="small">${esc(xt('missingHelp'))}</p>${M.kinds.length > 1 ? `<div class="dx-pills">${pill('data-miss', '1', xt('missingAll'), M.total, bst.missing === '1')}${M.kinds.map((g) => pill('data-miss', g.id, g.label, g.count, bst.missing === g.id)).join('')}</div>` : ''}` : '');
  root.querySelectorAll('[data-tr]').forEach((b) => (b.onclick = () => { bst.tr = bst.tr ? '' : '1'; bst.offset = 0; pageBrowse(kind); }));
  root.querySelectorAll('[data-miss]').forEach((b) => (b.onclick = () => { bst.missing = b.dataset.miss; bst.offset = 0; pageBrowse(kind); }));
  const mt = $('dxTags').querySelector('[data-moretags]');
  if (mt) mt.onclick = () => { bst.moreTags = !bst.moreTags; pageBrowse(kind); };
  if (append) BR.items.push(...r.items); else BR.items = r.items.slice();
  BR.total = r.total;
  BR.types = r.types;
  await browseRest(kind); // un tri est actif : nouveau filtre, toute la liste triée
  drawBrowse(kind);
}

// ---------------- /data?k=hero-trait : les héros, puis leurs arbres de traits (&hero=<clé>) ----------------
// Liste : une carte par variante (héros | trait), avec son portrait et sa présentation, comme en jeu.
async function pageHeroes(q0 = '') {
  const heroes = await live(heroData());
  const title = kindInfo('hero-trait').title;
  const variants = heroes.flatMap((h) => h.trees.map((t) => ({ h, t, desc: TREE_DESC.get(treeRoot(t).id) || '' })));
  root.innerHTML = `${crumbs([{ label: title }])}
    <section class="pagehead dx-listhead"><h1>${esc(title)}</h1></section>
    <div class="dx-toolbar"><label class="dx-search small"><span class="dx-search-ic">${ICO.search}</span><input id="dxQ" type="search" value="${esc(q0)}" placeholder="${esc(hx('search'))}" autocomplete="off"></label><a class="dx-pill dx-misspill" href="/data?k=hero-trait&missing=1">${ICO.flag} ${esc(xt('missingBtn'))}</a></div>
    <div class="hx-vgrid" id="hxGrid"></div>`;
  const norm = (x) => String(x || '').toLowerCase();
  const draw = () => {
    const raw = $('dxQ').value.trim();
    const q = norm(raw);
    setUrl(q ? `/data?k=hero-trait&q=${encodeURIComponent(raw)}` : '/data?k=hero-trait');
    const list = variants.filter((v) => !q || norm(v.h.name).includes(q) || norm(v.desc).includes(q) || v.t.nodes.some((n) => norm(n.name).includes(q)));
    $('hxGrid').innerHTML = list.map((v) => `<a class="hx-vcard" href="${treeHref(v.t.id)}">${pic(v.t.portrait, 'hx-vportrait', '')}
      <span class="hx-vbody"><span class="hx-vtitle"><span class="hx-vhero">${esc(v.h.name)}</span><b>${esc(v.t.trait)}</b></span>
      ${v.desc ? `<span class="hx-vdesc">${esc(v.desc)}</span>` : ''}</span></a>`).join('')
      || `<p class="dx-empty">${esc(xt('noResults', { q: raw }))}</p>`;
  };
  $('dxQ').oninput = draw;
  draw();
}
// Page d'une variante : son arbre ; les autres variantes du même héros en onglets.
async function pageTree(id) {
  const heroes = await live(heroData());
  const h = heroes.find((x) => x.trees.some((t) => String(t.id) === String(id)));
  if (!h) return pageHeroes();
  const t = h.trees.find((x) => String(x.id) === String(id));
  const desc = TREE_DESC.get(treeRoot(t).id) || '';
  const title = kindInfo('hero-trait').title;
  root.innerHTML = `${crumbs([{ label: title, href: '/data?k=hero-trait' }, { label: `${h.name} | ${t.trait}` }])}
    <section class="pagehead hx-head">${pic(t.portrait, 'hx-bigportrait', '')}<div class="hx-headtxt"><span class="hx-vhero">${esc(h.name)}</span><h1>${esc(t.trait)}</h1>
      ${desc ? `<p class="hx-headdesc">${esc(desc)}</p>` : ''}
      ${h.trees.length > 1 ? `<nav class="hx-jump">${h.trees.map((x) => `<a class="hx-chip${x === t ? ' on' : ''}" href="${treeHref(x.id)}">${pic(x.portrait, 'hx-mini', '')}${esc(x.trait)}</a>`).join('')}</nav>` : ''}
      <div class="hx-tiers"><span class="muted small">${esc(hx('tierPick'))}</span>${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="dx-pill${i === HX_TIER ? ' on' : ''}" data-tier="${i}">${i}</button>`).join('')}</div></div></section>
    ${treeHtml(t)}${herbsHtml(t)}
    <p class="muted small">${esc(hx('fxSrc'))}</p>`;
  hxTipEvents(root);
  root.querySelectorAll('[data-tier]').forEach((b) => (b.onclick = () => { HX_TIER = +b.dataset.tier; localStorage.setItem('hxTier', HX_TIER); const y = scrollY; pageTree(id).then(() => scrollTo(0, y)); }));
}
// Fiche d'un trait de héros : tout ce qu'on sait (effets à chaque niveau, ingrédients, place dans l'arbre, liens).
function heroTraitInfo(e) {
  const id = String(e.id);
  let h = null; let t = null;
  for (const x of HX_HEROES || []) for (const y of x.trees) if (y.nodes.some((n) => n.id === id)) { h = x; t = y; }
  const icon = TRAIT_ICON.get(id) || e.icon;
  const tiers = TRAIT_TIERS.get(id);
  const fx = TRAIT_FX.get(id) || [];
  const mark = (l, i) => (tiers && tiers.some((x) => x[i] !== l) ? String(l).split(/([+-]?\d+(?:\.\d+)?)/).map((x, j) => (j % 2 ? `<b class="hx-var">${esc(x)}</b>` : esc(x))).join('') : esc(l));
  const lines = (arr) => `<ul class="hx-fx">${arr.map((l, i) => `<li${/:$/.test(l) ? ' class="hx-fxh"' : ''}>${mark(l, i)}</li>`).join('')}</ul>`;
  const fxCard = tiers
    ? `<section class="card hxe-fx"><h2>${esc(hx('byTier'))}</h2><div class="hxe-tiers">${tiers.map((tl, i) => `<div class="hxe-tier${i + 1 === HX_TIER ? ' on' : ''}"><span class="hxe-tn">${esc(hx('tierCol'))} <b>${i + 1}</b></span>${lines(tl)}</div>`).join('')}</div>
      <p class="small muted">${esc(hx('tierNote'))} ${esc(hx('fxSrc'))}</p></section>`
    : `<section class="card hxe-fx"><h2>${esc(hx('effects'))}</h2>${fx.length ? lines(fx) : `<p class="muted">${esc(hx('noFx'))}</p>`}<p class="small muted">${esc(hx('fxSrc'))}</p></section>`;
  const hb = TRAIT_HERBS.get(id);
  let herbs = '';
  if (hb) {
    const max = hb.herbTiers ? hb.herbTiers.length : 1;
    const lv = Math.min(HX_TIER, max);
    const list = hb.herbTiers ? hb.herbTiers[lv - 1] : hb.herbs;
    herbs = `<section class="card hx-herbs"><div class="dx-sechead"><h2>${esc(hx('herbsAt', { n: lv }))}</h2>${max > 1 ? `<div class="hx-tiers">${Array.from({ length: max }, (_, i) => `<button type="button" class="dx-pill${i + 1 === lv ? ' on' : ''}" data-tier="${i + 1}">${i + 1}</button>`).join('')}</div>` : ''}</div>
      <div class="hx-herbgrid">${list.map((g) => `<div class="hx-herbgroup"><h3>${esc(g.group)}</h3>${g.items.map((it) => `<div class="hx-herb"><b>${esc(it.name)}</b><span>${esc(it.effect)}</span></div>`).join('')}</div>`).join('')}</div></section>`;
  }
  const links = [];
  const facts = [];
  let tree = '';
  if (t) {
    const me = t.nodes.find((n) => n.id === id);
    const it = (n) => ({ kind: 'hero-trait', id: n.id, name: n.name, icon: TRAIT_ICON.get(n.id) || n.icon, sub: hx('lv', { n: n.level ?? '?' }) });
    const req = t.nodes.filter((n) => me.requires.includes(n.id));
    const kids = t.nodes.filter((n) => n.requires.includes(id));
    const alts = t.nodes.filter((n) => n !== me && n.level === me.level && me.level > 1 && n.requires.slice().sort().join() === me.requires.slice().sort().join());
    if (req.length) links.push({ title: (e.links.find((l) => l.id === 'requires') || {}).title || 'Requires', items: req.map(it) });
    if (alts.length) links.push({ title: hx('alts'), items: alts.map(it) });
    if (kids.length) links.push({ title: hx('unlocks'), items: kids.map(it) });
    facts.push({ label: hx('hero'), value: h.name }, { label: hx('treeF'), value: t.trait });
    if (tiers) facts.push({ label: hx('tiersF'), value: `1 – ${tiers.length}` });
    tree = `<section class="hxe-treewrap"><div class="dx-sechead"><h2>${esc(hx('inTree'))}</h2><a class="btn small" href="${treeHref(t.id)}">${esc(hx('fullTree'))}</a></div>${treeHtml(t)}</section>`;
  }
  return { icon, top: fxCard + herbs, tree, links, facts };
}
// Anciennes adresses (&hero=<clé>) : la première variante du héros.
async function pageHero(key) {
  const h = (await live(heroData())).find((x) => x.key === key);
  if (!h) return pageHeroes();
  const m = /^#tree-(\d+)$/.exec(location.hash);
  const id = m && h.trees.some((t) => String(t.id) === m[1]) ? m[1] : h.trees[0].id;
  setUrl(treeHref(id));
  return pageTree(id);
}

// ---------------- /data?k=talent : les dieux et leurs classes, puis l'arbre de chacun (&tree=<slug>) ----------------
function talentCard(t, big) {
  return `<a class="tx-card${big ? ' tx-god' : ''}" href="${talentHref(t.slug)}"><span class="tx-ic">${pic(tdb(t.icon), 'tx-icimg', '')}</span>
    <span class="tx-body"><b>${esc(t.name)}</b>${(t.about || []).map((l, i) => `<span class="${i === (t.about.length - 1) ? 'tx-tag-line' : 'tx-about'}">${esc(l)}</span>`).join('')}
    ${(t.tags || []).length ? `<span class="tx-tags">${t.tags.map((x) => `<span class="dx-tag">${esc(x)}</span>`).join('')}</span>` : ''}</span></a>`;
}
async function pageTalents(q0 = '') {
  const trees = await live(talentTrees());
  const title = kindInfo('talent').title;
  root.innerHTML = `${crumbs([{ label: title }])}
    <section class="pagehead dx-listhead"><h1>${esc(title)}</h1></section>
    <div class="dx-toolbar"><label class="dx-search small"><span class="dx-search-ic">${ICO.search}</span><input id="dxQ" type="search" value="${esc(q0)}" placeholder="${esc(tx2('search'))}" autocomplete="off"></label>
      <a class="btn small" href="/data?k=talent&all=1">${esc(tx2('allNodes'))}</a><a class="dx-pill dx-misspill" href="/data?k=talent&missing=1">${ICO.flag} ${esc(xt('missingBtn'))}</a></div>
    <div id="txList"></div>`;
  const norm = (x) => String(x || '').toLowerCase();
  const draw = () => {
    const raw = $('dxQ').value.trim();
    const q = norm(raw);
    setUrl(q ? `/data?k=talent&q=${encodeURIComponent(raw)}` : '/data?k=talent');
    const hit = (t) => !q || norm(t.name).includes(q) || (t.about || []).some((l) => norm(l).includes(q)) || (t.tags || []).some((x) => norm(x).includes(q))
      || t.nodes.some((n) => (n.effects || []).some((e) => norm(e).includes(q))) || t.core.some((c) => norm(c.name).includes(q));
    const gods = trees.filter((t) => t.god);
    const html = gods.map((g) => {
      const kids = trees.filter((t) => t.parent === g.name && hit(t));
      if (!hit(g) && !kids.length) return '';
      return `<section class="tx-family"><div class="tx-famhead">${talentCard(g, true)}</div>
        ${kids.length ? `<div class="tx-kids">${kids.map((t) => talentCard(t)).join('')}</div>` : ''}</section>`;
    }).join('');
    $('txList').innerHTML = html || `<p class="dx-empty">${esc(xt('noResults', { q: raw }))}</p>`;
  };
  $('dxQ').oninput = draw;
  draw();
}
async function pageTalentTree(slug) {
  const trees = await live(talentTrees());
  const t = trees.find((x) => x.slug === slug);
  if (!t) return pageTalents();
  const title = kindInfo('talent').title;
  const god = t.god ? null : trees.find((x) => x.name === t.parent);
  const sibs = trees.filter((x) => (t.god ? x.parent === t.name : x.parent === t.parent));
  const coreGroups = [...new Set(t.core.map((c) => c.pts))].sort((a, b) => a - b).map((p) => ({ p, list: t.core.filter((c) => c.pts === p) }));
  root.innerHTML = `${crumbs([{ label: title, href: '/data?k=talent' }, ...(god ? [{ label: god.name, href: talentHref(god.slug) }] : []), { label: t.name }])}
    <section class="pagehead tx-head"><span class="tx-ic tx-ic-big">${pic(tdb(t.icon), 'tx-icimg', '')}</span><div>
      <h1>${esc(t.name)}</h1>${(t.about || []).map((l) => `<p class="tx-about">${esc(l)}</p>`).join('')}
      ${(t.tags || []).length ? `<p class="tx-tags">${t.tags.map((x) => `<span class="dx-tag">${esc(x)}</span>`).join('')}</p>` : ''}
      ${sibs.length ? `<nav class="hx-jump">${(god ? [god] : []).concat(sibs).map((x) => `<a class="hx-chip${x === t ? ' on' : ''}" href="${talentHref(x.slug)}">${pic(tdb(x.icon), 'hx-mini', '')}${esc(x.name)}</a>`).join('')}</nav>` : ''}</div></section>
    ${t.core.length ? `<section class="card tx-core"><h2>${esc(tx2('core'))}</h2><div class="tx-corewrap"><div class="tx-coregroups">${coreGroups.map((g) => `<div class="tx-coregroup"><span class="tx-coreat">${esc(tx2('coreAt', { n: g.p }))}</span>
      <div class="tx-corelist">${g.list.map((c) => `<button type="button" class="tx-corenode" data-core="${esc(c.id)}" aria-label="${esc(c.name)}">${pic(tdb(c.icon), 'tx-coreimg', '')}<span class="tx-corename">${esc(c.name)}</span></button>`).join('')}</div></div>`).join('')}</div>
      <div class="tx-coredetail" id="txCoreDetail"></div></div></section>` : ''}
    <section class="card tx-treecard">${talentBoardHtml(t)}</section>
    <p class="muted small">${esc(tx2('src'))}</p>`;
  hxTipEvents(root);
  // Talents principaux : l'encadré de droite suit l'icône survolée (ou touchée).
  // Tous les détails sont empilés dans la même case : l'encadré prend la hauteur du plus long, rien ne bouge en dessous.
  if ($('txCoreDetail')) $('txCoreDetail').innerHTML = t.core.map((c) => `<div class="tx-cdpane" data-pane="${esc(c.id)}"><div class="tx-cdhead">${pic(tdb(c.icon), 'tx-cdimg', '')}<div><b>${esc(c.name)}</b><span class="tx-coreat">${esc(tx2('coreAt', { n: c.pts }))}</span></div></div>
      <ul class="hx-fx">${(c.effects || []).map((l) => `<li>${hiNum(l)}</li>`).join('')}</ul></div>`).join('');
  const showCore = (id) => {
    if (!$('txCoreDetail')) return;
    root.querySelectorAll('[data-core]').forEach((b) => b.classList.toggle('on', b.dataset.core === id));
    root.querySelectorAll('[data-pane]').forEach((d) => d.classList.toggle('on', d.dataset.pane === id));
  };
  root.querySelectorAll('[data-core]').forEach((b) => { b.onmouseenter = () => showCore(b.dataset.core); b.onfocus = () => showCore(b.dataset.core); b.onclick = () => showCore(b.dataset.core); });
  if (t.core.length) showCore(t.core[0].id);
}

// La barre de niveau et la colonne de droite collent sous l'en-tête du site (collant lui aussi, hauteur variable).
const setTop = () => { const h = document.querySelector('header.site'); document.documentElement.style.setProperty('--dx-top', `${h && getComputedStyle(h).position === 'sticky' ? h.offsetHeight : 0}px`); };
window.addEventListener('resize', setTop);
// ---------------- /data?k=<genre>&id=<id> : la fiche ----------------
let ENT = null; // fiche affichée
let LV = 0; // index du niveau choisi (0 = niveau 1)
const lvSeries = () => ((ENT && ENT.levels && ENT.levels.series) || []);
const playerSeries = () => lvSeries().filter((s) => !s.tech);
const varies = (s) => s.values.some((v) => JSON.stringify(v) !== JSON.stringify(s.values[0]));
const unitTxt = (s, v) => (v == null ? '–' : `${fmtNum(v)}${s.unit === '%' ? '%' : s.unit ? ` ${s.unit}` : ''}`);
function seriesVal(s, i) {
  if (i >= s.values.length && varies(s)) return '–';
  const v = s.values[Math.min(i, s.values.length - 1)];
  if (s.type === 'range') return Array.isArray(v) ? (v[0] === v[1] ? fmtNum(v[0]) : `${fmtNum(v[0])}–${fmtNum(v[1])}`) : '–';
  return unitTxt(s, v);
}
const seriesLabel = (s) => (s.template ? s.label.replace('{value}', '#') : `${s.label}${s.element ? `, ${s.element}` : ''}`);
// Description (au niveau 20) remplie au niveau choisi : un nombre égal à la valeur de niveau 20 d'une série qui varie
// prend la valeur de ce niveau et ressort en orange.
function fillDesc(text, i) {
  const map = new Map();
  if (!ENT.levels) return esc(text);
  const series = [...Object.values(ENT.levels.fill || {}), ...lvSeries().flatMap((s) => (s.type === 'range' ? [s.values.map((v) => (v || [])[0]), s.values.map((v) => (v || [])[1])] : [s.values]))];
  for (const a of series) {
    if (!Array.isArray(a) || !a.length || !a.some((x) => x !== a[0]) || !a.every((x) => typeof x === 'number')) continue;
    const k = String(a[Math.min(19, a.length - 1)]);
    const v = a[Math.min(i, a.length - 1)];
    if (map.has(k) && map.get(k) !== v) map.set(k, null); else if (!map.has(k)) map.set(k, v);
  }
  let out = '';
  let at = 0;
  for (const m of text.matchAll(/\d+(?:\.\d+)?/g)) {
    out += esc(text.slice(at, m.index));
    const v = map.get(m[0]);
    out += v != null ? `<mark class="dx-var">${esc(fmtNum(v))}</mark>` : esc(m[0]);
    at = m.index + m[0].length;
  }
  return out + esc(text.slice(at));
}
// Texte de chaque niveau : modèle commun + valeurs ; les valeurs qui changent d'un niveau à l'autre en orange.
let PROG = null;
let NDEF = 0; // niveau affiché par défaut (20 : le plus haut sans bonus)
let PROG_INDEX = null;
async function skillProg(e) {
  try {
    if (!PROG_INDEX) PROG_INDEX = await fetch('/skillprog/index.json').then((r) => (r.ok ? r.json() : {}));
    const slug = PROG_INDEX[String((e.names && e.names.en) || e.name).toLowerCase()];
    if (!slug) return null;
    const p = await fetch(`/skillprog/${encodeURIComponent(slug)}.json`).then((r) => (r.ok ? r.json() : null));
    if (!p || !p.n) return null;
    if (p.tpl) p.varies = p.vals[0].map((v, k) => p.vals.some((row) => row[k] !== v));
    return p;
  } catch (_) { return null; }
}
function progHtml(i) {
  const p = PROG;
  const k = Math.min(i, p.n - 1);
  const mark = (v, on) => (on ? `<mark class="dx-var">${esc(v)}</mark>` : esc(v));
  let blocks;
  if (p.tpl) blocks = p.tpl.map((b) => b.map((l) => esc(l).replace(/\{(\d+)\}/g, (m, j) => mark(p.vals[k][+j] ?? '', p.varies[+j]))));
  else blocks = p.levels[k].map((b) => b.map((l) => l.split('\u0001').map((x, j) => (j % 2 ? `<mark class="dx-var">${esc(x)}</mark>` : esc(x))).join('')));
  // Phrase d'introduction du jeu (écrite au niveau 20) : ses nombres suivent aussi le niveau choisi.
  let lead = '';
  const tob = ((ENT.description && ENT.description.blocks) || [])[0];
  if (tob && p.tpl && p.n >= 20) {
    const swap = new Map();
    p.varies.forEach((on, j) => { if (on) { const a = String(p.vals[19][j]).replace(/^\+/, ''); if (!swap.has(a)) swap.set(a, String(p.vals[k][j]).replace(/^\+/, '')); } });
    const keys = [...swap.keys()].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = keys.length ? new RegExp(`(?<![\\d.])(${keys.join('|')})(?![\\d.])`, 'g') : null;
    lead = `<div class="dx-dblock lead">${tob.split('\n').map((l) => `<p>${re ? esc(l).replace(re, (m) => mark(swap.get(m), true)) : esc(l)}</p>`).join('')}</div>`;
  }
  const eff = p.eff && p.eff[k] ? `<p class="dx-eff">${esc(p.eff[k])}</p>` : '';
  return lead + blocks.map((b, bi) => {
    const lines = b.slice();
    const head = lines.length > 1 && /:\s*$/.test(lines[0]) ? lines.shift().replace(/:\s*$/, '') : null;
    return `<div class="dx-dblock">${bi === 0 ? eff : ''}${head ? `<h3>${head}</h3>` : ''}${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
  }).join('');
}
// Paliers (soutiens nobles / magnifiques) : tous montrés, du moins bon au meilleur (0).
let TIER = 0; // palier choisi (soutiens nobles / magnifiques) : 0 = le meilleur
function tiersHtml() {
  const p = PROG;
  const rows = p.lvs.map((lv, r) => {
    const line = (b) => b.map((l) => `<p>${esc(l).replace(/\{(\d+)\}/g, (m, j) => `<mark class="dx-var">${esc(p.vals[r][+j] ?? '')}</mark>`)}</p>`).join('');
    const body = p.tpl ? p.tpl.map(line).join('') : p.levels[r].map((b) => b.map((l) => `<p>${l.split('\u0001').map((x, j) => (j % 2 ? `<mark class="dx-var">${esc(x)}</mark>` : esc(x))).join('')}</p>`).join('')).join('');
    return `<div class="hxe-tier${lv === TIER ? ' on' : ''}" data-tierpick="${lv}"><span class="hxe-tn">${esc(xt('tierN', { n: lv }))}${lv === 0 ? `, ${esc(xt('tierBest'))}` : ''}</span>${body}</div>`;
  }).join('');
  return `<div class="dx-dblock"><h3>${esc(xt('tiersT'))}</h3><div class="hxe-tiers">${rows}</div></div>`;
}
function descHtml(i) {
  // Compétence dont le texte par niveau est en anglais : la traduction acceptée d'abord.
  const tr = PROG && ENT.description && ENT.description.translated ? guideHtml(ENT.description.blocks) : '';
  if (PROG && !PROG.tier) return tr + progHtml(i);
  if (PROG && PROG.tier) {
    const norm = (l) => String(l).replace(/[-+−–\d.,()%{}\s]+/g, ' ').trim().toLowerCase();
    const tierLines = new Set((PROG.tpl || []).flat().map(norm));
    const seen = new Set();
    // Le premier bloc (texte de base du jeu) reste entier ; les suivants perdent ce qui y est déjà (texte identique)
    // et la ligne du palier (montrée dans les paliers juste dessous).
    const base = ((ENT.description && ENT.description.blocks) || []).map((b, bi) => b.split('\n').filter((l) => l.trim() && (bi === 0 || (!tierLines.has(norm(l)) && !seen.has(l.trim()))) && seen.add(l.trim())))
      .filter((b) => b.length).map((b, bi) => `<div class="dx-dblock${bi === 0 ? ' lead' : ''}">${b.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`).join('');
    return (tr || base) + tiersHtml();
  }
  const blocks = (ENT.description && ENT.description.blocks) || [];
  return guideHtml(blocks, (l) => fillDesc(l, i));
}
// Blocs de texte -> HTML : 1re ligne « Titre: » = titre du bloc (aussi seule, dans un guide découpé), « ### x » = sous-titre.
function guideHtml(blocks, line = esc) {
  return blocks.map((b, bi) => {
    const lines = b.split('\n');
    const head = /:\s*$/.test(lines[0]) && (lines.length > 1 || blocks.length > 1) ? lines.shift().replace(/:\s*$/, '') : null;
    return `<div class="dx-dblock${bi === 0 ? ' lead' : ''}">${head ? `<h3>${esc(head)}</h3>` : ''}${lines.filter((l) => l.trim()).map((l) => (/^### /.test(l) ? `<h4>${esc(l.slice(4))}</h4>` : `<p>${line(l)}</p>`)).join('')}</div>`;
  }).join('');
}
// Courbe d'une série par niveau (SVG, sans script dans le HTML) : bande min–max pour une plage, ligne sinon ;
// le niveau choisi est marqué. Un clic sur la courbe choisit le niveau.
function chartSvg(s, i, wide) {
  const n = s.values.length;
  const W = wide ? 660 : 320, H = wide ? 190 : 150, L = 38, R = 10, Tp = 12, B = 22;
  const lo = s.values.map((v) => (s.type === 'range' ? (v || [])[0] : v)).map((x) => (typeof x === 'number' ? x : null));
  const hi = s.values.map((v) => (s.type === 'range' ? (v || [])[1] : v)).map((x) => (typeof x === 'number' ? x : null));
  const all = [...lo, ...hi].filter((x) => x != null);
  let max = Math.max(...all, 0);
  let min = Math.min(...all, 0);
  if (max === min) max = min + 1;
  const pow = 10 ** Math.floor(Math.log10(max - min));
  max = Math.ceil(max / pow) * pow;
  min = Math.floor(min / pow) * pow;
  const x = (k) => L + (n === 1 ? (W - L - R) / 2 : (k * (W - L - R)) / (n - 1));
  const y = (v) => Tp + (H - Tp - B) * (1 - (v - min) / (max - min));
  const path = (arr) => arr.map((v, k) => (v == null ? '' : `${k && arr[k - 1] != null ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`)).join('');
  const band = s.type === 'range' ? `<path class="dx-band" d="${path(hi)}${lo.map((v, k) => `L${x(n - 1 - k).toFixed(1)},${y(lo[n - 1 - k] ?? 0).toFixed(1)}`).join('')}Z"/>` : '';
  const ticks = [0, 0.5, 1].map((f) => min + (max - min) * f);
  const grid = ticks.map((v) => `<line class="dx-grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="dx-ax" x="${L - 5}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${esc(nf0.format(v))}</text>`).join('');
  const xt5 = [...new Set([0, Math.round((n - 1) / 2), n - 1])].map((k) => `<text class="dx-ax" x="${x(k).toFixed(1)}" y="${H - 6}" text-anchor="middle">${k + 1}</text>`).join('');
  const cx = x(Math.min(i, n - 1));
  const dot = (v) => (v == null ? '' : `<circle class="dx-dot" cx="${cx.toFixed(1)}" cy="${y(v).toFixed(1)}" r="4"/>`);
  return `<svg class="dx-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(seriesLabel(s))}" data-n="${n}" data-l="${L}" data-r="${R}" data-w="${W}">
    ${grid}${band}<path class="dx-line" d="${path(hi)}"/>${s.type === 'range' ? `<path class="dx-line lo" d="${path(lo)}"/>` : ''}
    <line class="dx-cur" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${Tp}" y2="${H - B}"/>${dot(hi[Math.min(i, n - 1)])}${s.type === 'range' ? dot(lo[Math.min(i, n - 1)]) : ''}${xt5}</svg>`;
}
function srcBadges(s) {
  const seen = new Set();
  return (s.sources || []).filter((x) => { const k = x.kind; if (seen.has(k)) return false; seen.add(k); return true; }).map((x) => kindBadge(x.kind, x.kindLabel)).join(' ');
}
function renderLevel() {
  const i = LV;
  if ($('dxLvN')) $('dxLvN').textContent = String(i + 1);
  if ($('dxLv')) $('dxLv').value = String(i + 1);
  const ps = playerSeries();
  if ($('dxTiles')) {
    $('dxTiles').innerHTML = ps.map((s) => `<div class="dx-tile${varies(s) ? ' var' : ''}"><span class="dx-tile-l">${s.template ? '' : esc(s.label)}${!s.template && s.alsoLabel ? ` <span class="muted">= ${esc(s.alsoLabel)}</span>` : ''}</span>
      <b class="dx-tile-v${s.template ? ' tpl' : ''}">${s.template ? esc(s.label).replace('{value}', `<mark class="dx-var">${esc(fmtNum(s.values[Math.min(i, s.values.length - 1)]))}</mark>`) : `${esc(seriesVal(s, i))}${s.element ? ` <span class="dx-tag${elemCls(ELEM[(s.element || '').toLowerCase()] ? s.element : '')}">${esc(s.element)}</span>` : ''}`}</b>
      <span class="dx-tile-s">${srcBadges(s)}</span></div>`).join('');
  }
  if ($('dxDesc')) $('dxDesc').innerHTML = descHtml(i);
  const cs = ps.filter((s) => varies(s) && s.key !== 'charLevel').slice(0, 4);
  if ($('dxCharts')) $('dxCharts').innerHTML = cs.map((s) => `<figure class="dx-fig"><figcaption>${esc(seriesLabel(s))} <b>${esc(seriesVal(s, i))}</b></figcaption>${chartSvg(s, i, cs.length === 1)}</figure>`).join('');
  document.querySelectorAll('#dxTable tr[data-lv]').forEach((tr) => tr.classList.toggle('on', +tr.dataset.lv === i));
  const u = new URL(location.href);
  if (i + 1 === NDEF) u.searchParams.delete('lv'); else u.searchParams.set('lv', i + 1);
  setUrl(u.pathname + u.search);
}
function levelTableHtml() {
  const ps = playerSeries();
  const vary = ps.filter(varies);
  const flat = ps.filter((s) => !varies(s));
  const n = ENT.levels.max;
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(`<tr data-lv="${i}"><td><b>${i + 1}</b></td>${vary.map((s) => `<td class="r">${esc(seriesVal(s, i))}</td>`).join('')}</tr>`);
  return `${flat.length ? `<p class="small muted">${esc(dt('levelSame'))} : ${flat.map((s) => `${esc(seriesLabel(s))} <b>${esc(seriesVal(s, 0))}</b>`).join(', ')}</p>` : ''}
    <div class="dh-tablewrap"><table class="dh-vt dx-lvtable" id="dxTable"><thead><tr><th>${esc(xt('lv'))}</th>${vary.map((s) => `<th class="r">${esc(seriesLabel(s))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function sectionHtml(sec) {
  return `<section class="card dx-sec${sec.cls ? ` ${esc(sec.cls)}` : ''}"><h2>${esc(sec.title)}</h2><ul class="dx-lines">${sec.items.map((it) => `<li>${it.note ? `<span class="dx-note">${esc(it.note)}</span>` : ''}<span class="dx-ltext">${esc(it.text)}${it.alt ? `<span class="dx-alt">${it.alt.map((a) => `<span><em>${esc(sec.altLabel || '/')}</em> ${esc(a)}</span>`).join('')}</span>` : ''}</span></li>`).join('')}</ul>
    ${sec.hiddenText ? `<p class="small muted">${esc(sec.hiddenText)}</p>` : ''}</section>`;
}
// Systèmes du jeu (craft, corrosion…) : tables lues dans notre copie, un onglet à la fois.
const SYS_PAGE = 100;
// Guide d'un système en un seul bloc -> blocs (même découpage que guideBlocks dans datahub-entities.js).
function guideSplit(text, title) {
  const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const lines = String(text).replace(/\nSites\npoedb\.tw[\s\S]*$/, '').replace(/([a-z0-9%)])\.(?=[A-Z])/g, '$1.\n')
    .split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length && norm(lines[0]) === norm(title)) lines.shift();
  const quoted = /^["“”「」『』'](.+)["“”「」『』']$/;
  const isHead = (l) => l.length <= 60 && !/[.!?:;,。：]$/.test(l) && /^[A-Z]/.test(l) && l.split(/\s+/).length <= 8 && !/\d+%/.test(l);
  const blocks = [];
  let cur = [];
  for (const l of lines) {
    const q = quoted.exec(l);
    if (q) cur.push('### ' + q[1].trim());
    else if (isHead(l)) { if (cur.length) blocks.push(cur); cur = [l + ':']; } else cur.push(l);
  }
  if (cur.length) blocks.push(cur);
  return blocks.map((b) => b.join('\n'));
}
// Texte d'une carte, souvent recollé (« Micro Nether King Talent Node0/1+9% damage », « BanishmentEffect: … »,
// « Medium NodeCost: … », « Gear Armor0 gear Evasion ») : remis en lignes ; sans nom, la 1re ligne devient le nom ;
// « 0/1 » (points du nœud) à part ; « (Max Active … ) » à part, en gris.
// Règles de recollage (mêmes que unglue dans datahub-entities.js) : « ResistanceInstall », « begins.When »,
// « monster(s)+20% », « Prism(Up to … », « Rating1.2 Attack », « Gloves、Chest ».
function unglueText(t) {
  return String(t || '').replace(/([a-z0-9\])%])([A-Z][a-z])/g, '$1\n$2').replace(/\.(?=[+-]\d)/g, '.\n').replace(/([a-z])(\d+ gear )/gi, '$1\n$2')
    .replace(/([a-z)])\.(?=[A-Z])/g, '$1.\n').replace(/([a-z)])(?=[+-]\d)/g, '$1\n').replace(/([a-z])(?=\([A-Z])/g, '$1\n').replace(/([a-z])(?=\d+(\.\d+)? [A-Z])/g, '$1\n').replace(/、/g, ', ');
}
function sysCard(r) {
  let text = String(r.text || '');
  let max = null;
  const m = /^(.*?Talent Node)(\d+\/\d+)([\s\S]*)$/.exec(text);
  if (m) { max = m[2]; text = `${m[1]}\n${m[3]}`; }
  text = unglueText(text);
  let note = null;
  text = text.replace(/\s*\((Max Active[^)]*)\)\s*$/, (x, a) => { note = a; return ''; });
  let name = r.name || '';
  if (!name) { const i = text.indexOf('\n'); name = i < 0 ? text : text.slice(0, i); text = i < 0 ? '' : text.slice(i + 1); }
  return { name, max, text: text.trim(), note };
}
function systemHtml(data, e, tabId, q, shown) {
  const tab = data.tabs.find((t) => t.id === tabId) || data.tabs[0];
  const low = q.trim().toLowerCase();
  const gl = (e.system && e.system.goodsLinks) || {};
  const gb = (e.system && e.system.goodsBound) || {};
  // Objet échangeable (Fine Ember 200003) et sa version liée (Bound Fine Ember 201003) : deux liens, chacun son libellé.
  const bl = esc(e.system.boundLabel || 'Bound');
  const linkTo = (slug, label) => (slug && gl[slug] ? `<a href="${entHref('goods', gl[slug])}">${label}</a>${gb[slug] ? ` <a class="dx-sysbound small" href="${entHref('goods', gb[slug])}" title="${bl}, #${esc(gb[slug])}">(${bl})</a>` : ''}` : label);
  const cell = (t) => esc(t).replace(/\n/g, '<br>');
  const parts = tab.parts.map((pt, pi) => {
    const head = pt.title ? `<h3>${esc(pt.title)}</h3>` : '';
    if (pt.type === 'text') return low && !pt.text.toLowerCase().includes(low) ? '' : `${head}<div class="dx-sysguide">${guideHtml(guideSplit(pt.text, e.name))}</div>`;
    const all = pt.type === 'table' ? pt.rows : pt.items;
    const hits = low ? all.filter((r) => (pt.type === 'table' ? r.c.join(' ') : pt.type === 'goods' ? `${r.name} ${r.type || ''}` : `${r.name} ${r.text}`).toLowerCase().includes(low)) : all;
    const lim = shown[pi] || SYS_PAGE;
    const more = hits.length > lim ? `<button class="btn small" type="button" data-sysmore="${pi}">${esc(xt('sysMore', { n: Math.min(SYS_PAGE * 5, hits.length - lim) }))}</button>` : '';
    const count = `<p class="small muted">${esc(xt('shown', { a: Math.min(lim, hits.length).toLocaleString(), n: hits.length.toLocaleString() }))}</p>`;
    if (!hits.length) return `${head}<p class="small muted">${esc(xt('sysNone'))}</p>`;
    if (pt.type === 'goods') return `${head}${count}${dataTable(entCols(hits.slice(0, lim), { kind: false }), hits.slice(0, lim), null)}${more}`;
    if (pt.type === 'table') {
      const cols = Math.max(pt.head.length, ...hits.slice(0, lim).map((r) => r.c.length));
      return `${head}${count}<div class="dh-tablewrap"><table class="dh-vt dx-systable">${pt.head.length ? `<thead><tr>${pt.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>
        ${hits.slice(0, lim).map((r) => `<tr>${Array.from({ length: cols }, (_, i) => `<td>${i === 0 && r.img ? pic(r.img, 'dx-sysimg', '') : ''}${i === 0 ? linkTo(r.link, cell(r.c[i] || '')) : cell(r.c[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${more}`;
    }
    return `${head}${count}<div class="dx-syscards">${hits.slice(0, lim).map((r) => { const k = sysCard(r); return `<div class="dx-syscard">${r.img ? pic(r.img, 'dx-sysimg', '') : ''}<div><b>${linkTo(r.link, esc(k.name))}</b>${k.max ? ` <span class="dx-sysmax">${esc(k.max)}</span>` : ''}${k.text ? `<p>${cell(k.text)}</p>` : ''}${k.note ? `<p class="small muted">${esc(k.note)}</p>` : ''}</div></div>`; }).join('')}</div>${more}`;
  }).join('');
  return `<div class="dx-pills dx-systabs">${data.tabs.map((t) => `<button type="button" class="dx-pill${t.id === tab.id ? ' on' : ''}" data-systab="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>
    <div class="dx-sysbody">${parts}</div>`;
}
async function systemMount(e) {
  const box = $('dxSys');
  if (!box) return;
  box.innerHTML = `<p class="small muted">${esc(xt('sysLoading'))}</p>`;
  let data;
  try { data = await live(fetch(e.system.file).then((r) => r.json())); } catch (_) { box.innerHTML = ''; return; }
  // Onglets de texte seul (guide) : déjà montrés en description au-dessus, donc retirés (s'il reste d'autres onglets).
  const tables = data.tabs.filter((t) => !t.parts.every((pt) => pt.type === 'text'));
  if (e.description && e.description.blocks.length && tables.length) data.tabs = tables;
  // Onglets de même titre (la source en a deux « TOWER Sequence », deux « Path of Achievements ») : un seul onglet.
  const byTitle = new Map();
  data.tabs = data.tabs.filter((t) => { const o = byTitle.get(t.title); if (o) { o.parts = o.parts.concat(t.parts); return false; } byTitle.set(t.title, t); return true; });
  // Objets liés au système que ses tables ne montrent pas (organes pour Graft…) : un onglet de cartes vers leurs fiches.
  if (e.system.items && e.system.items.length) data.tabs.push({ id: '_items', title: `${e.system.itemsTitle} (${e.system.items.length})`, parts: [{ type: 'goods', items: e.system.items }] });
  const u = new URL(location.href);
  let tab = u.searchParams.get('tab') || (data.tabs[0] && data.tabs[0].id);
  let q = '';
  let shown = {};
  const body = () => { box.querySelector('#dxSysOut').innerHTML = systemHtml(data, e, tab, q, shown); };
  box.innerHTML = `<label class="dx-search small dx-sysq"><span class="dx-search-ic">${ICO.search}</span><input type="search" placeholder="${esc(xt('filterIn', { t: e.name }))}" autocomplete="off"></label><div id="dxSysOut"></div>`;
  body();
  box.querySelector('.dx-sysq input').oninput = (ev) => { q = ev.target.value; shown = {}; body(); };
  box.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-systab]');
    if (t) { tab = t.dataset.systab; shown = {}; const v = new URL(location.href); v.searchParams.set('tab', tab); setUrl(v.pathname + v.search); body(); return; }
    const m = ev.target.closest('[data-sysmore]');
    if (m) { const i = +m.dataset.sysmore; shown[i] = (shown[i] || SYS_PAGE) + SYS_PAGE * 5; body(); }
  });
}
// ---------------- Pactspirits : nœuds, paliers (relus par scripts/pactspirits -> /pactprog/) ----------------
const PX = {
  en: { nodes: 'Pact nodes', tiers: 'Upgrade Reward', tier: 'Tier', tierN: 'Tier {n}', overview: 'Pactspirit overview', inner: 'Inner ring effect', mid: 'Mid ring effect', outer: 'Outer ring effect', destiny: 'Destiny', isNew: 'new', src: 'Nodes and tiers: in-game text (English)', destinyNote: '# : the value depends on the destiny installed in the slot.', changes: 'Highlighted: what changes from the tier before. # in the text: the value of the column.', pointN: 'Point {n}', sameAll: 'Same at every tier', byTier: 'What changes with the tier', effect: 'Effect' },
  fr: { nodes: 'Nœuds du pacte', tiers: 'Effet par palier (Upgrade Reward)', tier: 'Palier', tierN: 'Palier {n}', overview: 'Aperçu du pactspirit', inner: 'Anneau intérieur', mid: 'Anneau du milieu', outer: 'Anneau extérieur', destiny: 'Destin', isNew: 'nouveau', src: 'Nœuds et paliers : texte du jeu (en anglais)', destinyNote: '# : la valeur dépend du destin installé dans l’emplacement.', changes: 'En surligné : ce qui change par rapport au palier d’avant. # dans le texte : la valeur de la colonne.', pointN: 'Point {n}', sameAll: 'Pareil à chaque palier', byTier: 'Ce qui change avec le palier', effect: 'Effet' },
  ru: { nodes: 'Узлы договора', tiers: 'Награда за улучшение', tier: 'Ступень', tierN: 'Ступень {n}', overview: 'Обзор', inner: 'Внутреннее кольцо', mid: 'Среднее кольцо', outer: 'Внешнее кольцо', destiny: 'Судьба', isNew: 'новое', src: 'Узлы и ступени: текст игры (на английском)', destinyNote: '# : значение зависит от установленной судьбы.', changes: 'Выделено: изменения от прошлой ступени. # в тексте: значение из столбца.', pointN: 'Очко {n}', sameAll: 'Одинаково на всех ступенях', byTier: 'Что меняется со ступенью', effect: 'Эффект' },
  zh: { nodes: '契约节点', tiers: '升阶奖励', tier: '阶级', tierN: '{n} 阶', overview: '契灵概览', inner: '内环效果', mid: '中环效果', outer: '外环效果', destiny: '命运', isNew: '新', src: '节点与阶级：游戏英文文本', destinyNote: '#：数值取决于槽位中安装的命运。', changes: '高亮：相比上一阶的变化。文本中的 #：该列的数值。', pointN: '第 {n} 点', sameAll: '各阶相同', byTier: '随阶级变化', effect: '效果' },
};
const px = (k, v) => String((PX[LANG] || PX.en)[k] ?? PX.en[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
let PACT = null;
let PTIER = 1;
let PACT_INDEX = null;
async function pactProg(e) {
  try {
    if (!PACT_INDEX) PACT_INDEX = await fetch('/pactprog/index.json').then((r) => (r.ok ? r.json() : {}));
    const slug = PACT_INDEX[String((e.names && e.names.en) || e.name).toLowerCase()];
    if (!slug) return null;
    const p = await fetch(`/pactprog/${encodeURIComponent(slug)}.json`).then((r) => (r.ok ? r.json() : null));
    return p && p.nodes && p.nodes.length ? p : null;
  } catch (_) { return null; }
}
// Une ligne de palier en morceaux : texte, et nombres (ceux que la source met en avant entre \u0001, et tous les autres
// nombres de la ligne, que la source ne marque pas toujours : « 0% chance », « attempts +0 »). Un nombre qui change d'un
// palier à l'autre est mis en orange (hot = ses indices).
const PACT_NUM = /\u0001([^\u0001]*)\u0001|[+-]?\d+(?:\.\d+)?%?/g;
function pactParts(l) {
  const out = [];
  let last = 0;
  for (const m of String(l).matchAll(PACT_NUM)) {
    if (m.index > last) out.push({ t: l.slice(last, m.index) });
    out.push(m[1] != null ? { n: m[1], mark: true } : { n: m[0] });
    last = m.index + m[0].length;
  }
  if (last < l.length) out.push({ t: l.slice(last) });
  return out;
}
const pactTpl = (l) => pactParts(l).map((x) => (x.t != null ? x.t : '#')).join('');
const pactNums = (l) => pactParts(l).filter((x) => x.n != null).map((x) => x.n);
function pactLine(l, hot, slot) {
  let k = -1;
  return pactParts(l).map((x) => {
    if (x.t != null) return esc(x.t);
    k++;
    if (slot && slot.has(k)) return '<b class="px-slot">#</b>';
    if (hot && hot.has(k)) return `<mark class="dx-var">${esc(x.n)}</mark>`;
    return x.mark ? `<span class="px-num">${esc(x.n)}</span>` : esc(x.n);
  }).join('');
}
// Les lignes des paliers rapprochées par modèle (même texte, nombres à part ; une 2e ligne au même modèle reste à part).
function pactRows() {
  const rows = [];
  for (const t of PACT.tiers) {
    const seen = new Map();
    for (const l of t.lines) {
      const tp = pactTpl(l);
      const k = `${tp}\u0000${seen.get(tp) || 0}`;
      seen.set(tp, (seen.get(tp) || 0) + 1);
      let r = rows.find((x) => x.k === k);
      if (!r) rows.push((r = { k, by: {} }));
      r.by[t.tier] = l;
    }
  }
  return rows;
}
// Lignes d'un palier comparées au palier d'avant (nœud légendaire) : nouvelles lignes et nombres qui changent en orange.
function pactTierLines(t) {
  const tiers = PACT.tiers.map((x) => x.tier);
  const prevT = tiers[tiers.indexOf(t) - 1];
  return pactRows().filter((r) => r.by[t] != null).map((r) => {
    const l = r.by[t];
    if (prevT == null) return `<p>${pactLine(l)}</p>`;
    const p = r.by[prevT];
    const n = pactNums(l);
    if (p == null) return `<p class="px-new">${pactLine(l, new Set(n.map((x, i) => i)))} <span class="px-badge">${esc(px('isNew'))}</span></p>`;
    const a = pactNums(p);
    return `<p>${pactLine(l, new Set(n.map((x, i) => i).filter((i) => a[i] !== n[i])))}</p>`;
  }).join('');
}
// Upgrade Reward : ce qui ne change jamais une seule fois, puis un tableau des valeurs qui changent, palier par palier.
function pactTierTable() {
  const tiers = PACT.tiers.map((x) => x.tier);
  const rows = pactRows();
  const same = rows.filter((r) => tiers.every((t) => r.by[t] === r.by[tiers[0]]));
  const vary = rows.filter((r) => !same.includes(r));
  const head = tiers.map((t) => `<th class="${t === PTIER ? 'on' : ''}" data-ptier="${t}">${esc(px('tierN', { n: t }))}</th>`).join('');
  const body = vary.map((r) => {
    const ref = r.by[tiers.filter((t) => r.by[t] != null).pop()];
    const N = tiers.map((t) => (r.by[t] != null ? pactNums(r.by[t]) : null));
    // Les nombres qui changent entre deux paliers : ceux-là vont en colonnes, le reste reste dans le texte.
    const slot = new Set();
    N.forEach((v, i) => { if (v) N.forEach((w) => { if (w) v.forEach((x, j) => { if (w[j] !== x) slot.add(j); }); }); });
    const idx = [...slot].sort((x, y) => x - y);
    const cells = tiers.map((t, i) => {
      if (!N[i]) return `<td class="${t === PTIER ? 'on ' : ''}px-none">—</td>`;
      const fresh = i > 0 && !N[i - 1];
      const val = idx.map((j) => {
        const changed = i > 0 && N[i - 1] && N[i - 1][j] !== N[i][j];
        return changed || fresh ? `<mark class="dx-var">${esc(N[i][j] ?? '')}</mark>` : esc(N[i][j] ?? '');
      }).join(' / ') || '✓';
      return `<td class="${t === PTIER ? 'on' : ''}">${val}${fresh ? ` <span class="px-badge">${esc(px('isNew'))}</span>` : ''}</td>`;
    }).join('');
    return `<tr><td class="px-eff">${pactLine(ref, null, slot)}</td>${cells}</tr>`;
  }).join('');
  return `${same.length ? `<h3 class="px-h3">${esc(px('sameAll'))}</h3>${same.map((r) => `<p class="px-same">${pactLine(r.by[tiers[0]])}</p>`).join('')}` : ''}
    ${vary.length ? `<h3 class="px-h3">${esc(px('byTier'))}</h3><div class="px-twrap"><table class="px-ttab"><thead><tr><th class="px-eff">${esc(px('effect'))}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>` : ''}`;
}
function pactHtml() {
  const p = PACT;
  const tiers = p.tiers.map((t) => t.tier);
  const node = (n) => {
    const body = n.ring === 'outer' && tiers.length ? pactTierLines(PTIER) : n.lines.map((l) => `<p>${pactLine(l)}</p>`).join('');
    return `<div class="px-node px-${esc(n.ring || 'x')}" title="${esc(px('pointN', { n: n.point }))}">${pic(n.icon, 'px-nic', '')}<div><b>${esc(n.name)}</b>${body}<span class="px-ring">${esc(n.ring && PX.en[n.ring] ? px(n.ring) : n.ring || '')}</span></div></div>`;
  };
  const hasDestiny = p.nodes.some((n) => n.ring === 'destiny');
  return `${tiers.length ? `<div class="dx-lvbar dx-tierbar px-tierbar"><label>${esc(px('tier'))} <b>${PTIER}</b></label><div class="dx-pills">${tiers.map((t) => `<button type="button" class="dx-pill${t === PTIER ? ' on' : ''}" data-ptier="${t}">${t}</button>`).join('')}</div></div>` : ''}
    <section class="card px-over"><h2>${esc(px('overview'))}</h2>
      ${p.tags && p.tags.length ? `<div class="dx-badges">${p.tags.map((t) => `<span class="dx-chipg">${esc(t)}</span>`).join('')}</div>` : ''}
      ${p.desc.map((l) => `<p>${pactLine(l)}</p>`).join('')}${p.point ? `<p class="muted">${esc(p.point)}</p>` : ''}
      ${p.nodes.filter((n) => n.ring === 'outer').map(node).join('')}</section>
    <section class="card"><h2>${esc(px('nodes'))}</h2><div class="px-nodes">${p.nodes.map(node).join('')}</div>
      ${hasDestiny ? `<p class="small muted">${esc(px('destinyNote'))}</p>` : ''}</section>
    ${tiers.length ? `<section class="card"><h2>${esc(px('tiers'))}</h2>${pactTierTable()}
      <p class="small muted">${esc(px('changes'))}. ${esc(px('src'))}</p></section>` : `<p class="small muted">${esc(px('src'))}</p>`}`;
}
function pactMount() {
  const box = $('dxPact');
  if (!box || !PACT) return;
  box.innerHTML = pactHtml();
  box.onclick = (ev) => { const b = ev.target.closest('[data-ptier]'); if (b) { PTIER = +b.dataset.ptier; pactMount(); } };
}
async function pageEntity(kind, id) {
  ENT = await call('GET', withLang(`/api/data/v1/entities/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`));
  const e = ENT;
  if (e.cat || e.typeKey) navShow({ kind, cat: e.cat, type: e.typeKey, id });
  // Fiche fondue dans une autre page (nœud « Micro Talent » -> son arbre) : on y va, sauf avec &raw=1 (la fiche seule).
  if (e.pageRedirect && !new URLSearchParams(location.search).get('raw')) return go(e.pageRedirect, { replace: true });
  let HT = null;
  if (kind === 'hero-trait') { try { await live(heroData()); HT = heroTraitInfo(e); } catch (_) { HT = null; } }
  document.title = `${e.name} — ${e.kindTitle} — TLI Companion`;
  PROG = kind === 'skill' ? await live(skillProg(e)) : null;
  PACT = kind === 'pactspirit' ? await live(pactProg(e)) : null;
  if (PACT) PTIER = Math.max(1, Math.min(...(PACT.tiers.length ? PACT.tiers.map((t) => t.tier) : [1])));
  const nSer = (e.levels && e.levels.max) || 0;
  const tierMode = !!(PROG && PROG.tier);
  if (tierMode) TIER = Math.min(...PROG.lvs);
  const n = tierMode ? 0 : PROG ? Math.min(20, Math.max(nSer, PROG.n)) : nSer;
  NDEF = nSer || n;
  const qlv = +new URLSearchParams(location.search).get('lv');
  LV = n ? Math.max(0, Math.min(n - 1, (qlv || NDEF) - 1)) : 0;
  const others = e.names ? Object.entries(e.names).filter(([l, v]) => v && v !== e.name) : [];
  const ps = n ? playerSeries() : [];
  const tblTitle = (t) => ((IDX.tables.find((x) => x.id === t) || {}).title || t);
  // Sources non tirées d'une table (texte du jeu via le TOB, noms) : dites une fois.
  const extSrc = new Map();
  for (const s of lvSeries()) for (const x of s.sources) if (!x.table) extSrc.set(x.ref, x);
  const lvHasHub = lvSeries().some((s) => s.sources.some((x) => x.table));
  const signal = pageSignal();
  root.innerHTML = `${crumbs([{ label: kindInfo(kind).title, href: `/data?k=${kind}` }, { label: e.name }])}
    <section class="dx-ehead">
      <div class="dx-eicon">${pic(HT ? HT.icon : e.icon, 'dx-bigpic', '')}</div>
      <div class="dx-etitle"><p class="dx-kicker">${esc(e.kindTitle)}${e.type && kind !== 'skill' ? `, ${esc(e.type)}` : ''}</p><h1>${esc(e.name)}</h1>
        ${others.length ? `<p class="dx-other" title="${esc(xt('otherNames'))}">${others.map(([l, v]) => `<span lang="${esc(l)}">${esc(v)}</span>`).join('')}</p>` : ''}
        <div class="dx-badges">${e.inactive ? `<span class="dx-inactive" title="${esc(e.inactive.reason)}">${esc(e.inactive.label)}</span>` : ''}${kind === 'skill' ? typeBadge(e.type, e.typeKey) : ''}${(e.tags || []).map((t) => tagChip(t.name, t.key)).join('')}${e.hiddenTags ? `<span class="dx-sub">${esc(xt('hiddenTags', { n: e.hiddenTags }))}</span>` : ''}</div></div>
      <div class="dx-eactions"><button class="btn" type="button" data-suggest>${ICO.pen} ${esc(xt('suggest'))}</button>${kind === 'affix' ? '' : `<button class="btn" type="button" data-suggest="tr">${esc(xt('trBtn'))}</button>`}<a class="btn small dx-devlink" href="#dev">${ICO.code} ${esc(xt('devTitle'))}</a>
        ${e.pendingChanges ? `<p class="small dx-wait">${esc(xt('waiting', { n: e.pendingChanges }))}</p>` : ''}</div>
    </section>
    ${tierMode ? `<div class="dx-lvbar dx-tierbar"><label>${esc(xt('tiersT'))} <b id="dxTierN">${TIER}</b></label><div class="dx-pills">${PROG.lvs.map((lv) => `<button type="button" class="dx-pill${lv === TIER ? ' on' : ''}" data-tierpick="${lv}">${esc(xt('tierN', { n: lv }))}${lv === Math.min(...PROG.lvs) ? `, ${esc(xt('tierBest'))}` : ''}</button>`).join('')}</div></div>` : ''}
    ${n > 1 ? `<div class="dx-lvbar"><label for="dxLv">${esc(xt('level'))} <b id="dxLvN">${LV + 1}</b></label><input type="range" id="dxLv" min="1" max="${n}" value="${LV + 1}" step="1"><span class="muted small">1 – ${n}</span></div>` : ''}
    ${e.gaps && !(PROG && e.gaps.every((g) => g.id === 'levels' || g.id === 'desc')) ? `<div class="dx-gapbanner"><span>${ICO.flag} ${esc(xt('gapBanner', { list: e.gaps.map((g) => g.label.toLowerCase()).join(', ') }))}</span><button class="btn small" type="button" data-suggest>${ICO.pen} ${esc(xt('gapGive'))}</button></div>` : ''}
    ${ps.length ? `<div class="dx-tiles" id="dxTiles"></div>` : ''}
    <div class="dx-cols">
      <div class="dx-main">
        ${HT ? HT.top : ''}
        ${e.stats && e.stats.items.length ? baseStatsHtml(e.stats, tierMode) : ''}
        ${PROG || (e.description && e.description.blocks.length) ? `<section class="card dx-descard"><div class="dx-sechead"><h2>${esc(xt('description'))}</h2><button class="dx-linkbtn" type="button" data-suggest="desc" aria-label="${esc(xt('suggest'))}" title="${esc(xt('suggest'))}">${ICO.pen}</button></div><div id="dxDesc"></div>
          <p class="small muted">${esc(PROG ? (PROG.tier ? xt('tierSrc') : xt('progSrc', { n: PROG.n })) : e.description.source === 'community' ? xt('community') : e.description.source === 'game' ? xt('gameTextEn') : xt('gameText'))}${n > 1 ? `. ${esc(xt('levelNote'))}` : ''}</p></section>` : ''}
        ${n > 1 && ps.some(varies) ? `<section class="card"><div class="dx-sechead"><h2>${esc(xt('byLevel'))}</h2>${lvHasHub ? `<button class="dx-linkbtn" type="button" data-suggest="level">${ICO.pen} ${esc(xt('suggest'))}</button>` : ''}</div>
          <div class="dx-charts" id="dxCharts"></div><details class="dx-tbl"><summary class="btn small">${esc(xt('showTable'))}</summary>${levelTableHtml()}</details></section>` : ''}
        ${e.shapes ? `<section class="card dx-shapes"><h2>${esc(e.shapes.title)}</h2><div class="dx-shapelist">${e.shapes.list.map((x) => `<figure>${pic(x.icon, 'dx-shapeimg', '')}<figcaption>${esc(x.name)}</figcaption></figure>`).join('')}</div></section>` : ''}
        ${PACT ? '<div id="dxPact"></div>' : ''}
        ${(e.sections || []).filter((sec) => !(tierMode && sec.id === 'fixed') && !(PACT && /^tier\d/.test(sec.id))).map(sectionHtml).join('')}
        ${(HT && HT.links.length ? HT.links : e.links || []).map((l) => `<section class="dx-linkgroup"><h2>${esc(l.title)}</h2>${dataTable(entCols(l.items, { kind: l.items.some((x) => x.kind !== l.items[0].kind) }), l.items, null)}</section>`).join('')}
      </div>
      <aside class="dx-side">
        ${HT ? HT.facts.length ? `<section class="card"><h2>${esc(xt('details'))}</h2><dl class="dx-facts-dl">${HT.facts.concat((e.facts || []).filter((f) => f.key !== 'trait')).map((f) => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join('')}</dl></section>` : '' : ''}
        ${!(HT && HT.facts.length) && e.facts && e.facts.length ? `<section class="card"><h2>${esc(xt('details'))}</h2><dl class="dx-facts-dl">${e.facts.map((f) => `<dt>${esc(f.label)}</dt><dd>${f.link ? `<a href="${f.link.href ? esc(f.link.href) : entHref(f.link.kind, f.link.id)}">${esc(f.value)}</a>` : f.chips ? f.chips.map((c) => `<span class="dx-chipg">${esc(c)}</span>`).join('') : esc(f.value)}</dd>`).join('')}</dl></section>` : ''}
        ${e.price ? `<section class="card"><h2>${esc(xt('seePrice'))}</h2><a class="btn small" href="${esc(e.price.url)}">${esc(xt('seePriceGo'))} →</a></section>` : ''}
        <section class="card dx-sources"><h2>${esc(xt('sources'))}</h2>
          <ul>${[...new Set(e.rows.map((r) => r.table))].map((tb) => { const rs = e.rows.filter((r) => r.table === tb); const pend = rs.reduce((a, r) => a + r.pending, 0); return `<li><span>${kindBadge(rs[0].kind, rs[0].kindLabel)}</span><span><b>${esc(tblTitle(tb))}</b>${rs.length > 1 ? ` <span class="muted small">×${rs.length}</span>` : ''}${rs.some((r) => r.corrected) ? ` <span class="dx-ok">✓ ${esc(xt('corrected'))}</span>` : ''}${pend ? `<br><span class="small dx-wait">${esc(xt('waiting', { n: pend }))}</span>` : ''}</span></li>`; }).join('')}
            ${[...extSrc.values()].map((x) => `<li><span>${kindBadge(x.kind, x.kindLabel)}</span><span><b>${esc(x.ref === 'tob' ? xt('gameText') : xt('gameNames'))}</b></span></li>`).join('')}</ul>
          <p class="small muted">${esc(xt('kindHelp'))}</p>
          ${e.rows.some((r) => r.history.length) ? `<details><summary class="small">${esc(xt('history'))} (${e.rows.reduce((a, r) => a + r.history.length, 0)})</summary><ul class="dh-hist">${e.rows.flatMap((r) => r.history.map((h) => `<li>${h.status === 'reverted' || h.revertOf ? `<b>${esc(dt('reverted'))}</b>, ` : ''}<b>${esc(pathLabel(r.table, null, h.path))}</b> : ${esc(short(fmt(h.old) ?? h.old, 60))} → <b>${esc(short(fmt(h.new) ?? h.new, 60))}</b><div class="small muted">${esc(dt('correctedBy', { v: h.version, by: h.by || '?', rev: h.reviewer || '?' }))}, ${esc(when(h.decidedAt))}</div></li>`)).join('')}</ul></details>` : ''}
        </section>
        <section class="card dx-suggestcard"><h2>${esc(xt('suggest'))}</h2><p class="small muted">${esc(xt('suggestSub'))}</p><button class="btn small" type="button" data-suggest>${ICO.pen} ${esc(xt('suggest'))}</button></section>
      </aside>
    </div>
    ${e.system ? `<section class="card dx-sys" id="dxSys"></section>` : ''}
    ${HT ? HT.tree : ''}
    <details class="card dx-dev" id="dev"><summary><b>${esc(xt('devTitle'))}</b> <span class="muted small">— ${esc(xt('devSub'))}</span></summary>
      <h3>${esc(xt('ids'))}</h3>
      <table class="dh-vt dx-idt"><tbody><tr><td>${esc(e.kindTitle)}</td><td><code>${esc(kind)}/${esc(e.id)}</code></td><td></td></tr>
        ${e.rows.map((r) => `<tr><td>${esc(tblTitle(r.table))}</td><td><code>${esc(r.table)}</code>, <code>${esc(r.row)}</code>, v${esc(r.version)}</td><td><a class="small" href="/data?t=${encodeURIComponent(r.table)}&r=${encodeURIComponent(r.row)}&raw=1">${esc(xt('techView'))} →</a></td></tr>`).join('')}</tbody></table>
      <h3>${esc(xt('api'))}</h3>
      ${[e.api.self + (API_LANG !== 'en' ? `?lang=${API_LANG}` : ''), ...e.api.rows, ...[...new Set(e.rows.map((r) => `/api/data/v1/download/${r.table}.json`))]].map((u) => `<div class="dh-code"><code><a href="${esc(u)}" target="_blank" rel="noopener">${esc(location.origin + u)}</a></code>${copyBtn(location.origin + u)}</div>`).join('')}
      <details><summary class="small">${esc(xt('rawJson'))}</summary><div class="dh-json">${esc(JSON.stringify(e, null, 1))}</div></details>
      ${e.namesNotice ? `<p class="small muted">${esc(dt('namesNote'))}</p>` : ''}
    </details>
    <div id="contrib"></div>`;
  setTop();
  if (HT) {
    hxTipEvents(root);
    const here = root.querySelector(`.hxe-treewrap a.hx-n[href="${entHref('hero-trait', e.id)}"]`);
    if (here) here.classList.add('hx-here');
    root.querySelectorAll('[data-tier]').forEach((b) => (b.onclick = () => { HX_TIER = +b.dataset.tier; localStorage.setItem('hxTier', HX_TIER); const y = scrollY; pageEntity(kind, id).then(() => scrollTo(0, y)); }));
  }
  if (e.system) systemMount(e);
  pactMount();
  if (n) renderLevel();
  else if (!tierMode && $('dxDesc')) $('dxDesc').innerHTML = descHtml(0);
  if (tierMode) {
    const drawTier = () => {
      if ($('dxDesc')) $('dxDesc').innerHTML = descHtml(0);
      if ($('dxTierN')) $('dxTierN').textContent = String(TIER);
      root.querySelectorAll('.dx-tierbar [data-tierpick]').forEach((b) => b.classList.toggle('on', +b.dataset.tierpick === TIER));
    };
    root.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tierpick]'); if (b) { TIER = +b.dataset.tierpick; drawTier(); } }, { signal });
    drawTier();
  }
  if ($('dxLv')) $('dxLv').oninput = (ev) => { LV = +ev.target.value - 1; renderLevel(); };
  root.querySelectorAll('.dx-tbl').forEach((d) => d.addEventListener('toggle', () => { d.querySelector('summary').textContent = xt(d.open ? 'hideTable' : 'showTable'); }));
  root.addEventListener('click', (ev) => {
    const tr = ev.target.closest('#dxTable tr[data-lv]');
    if (tr) { LV = +tr.dataset.lv; renderLevel(); return; }
    const svg = ev.target.closest('svg.dx-chart');
    if (svg) {
      const b = svg.getBoundingClientRect();
      const W = +svg.dataset.w; const L = +svg.dataset.l; const R = +svg.dataset.r; const N = +svg.dataset.n;
      const px = ((ev.clientX - b.left) / b.width) * W;
      LV = Math.max(0, Math.min(N - 1, Math.round(((px - L) / (W - L - R)) * (N - 1))));
      renderLevel();
    }
  }, { signal });
  if (ME.user) renderContrib(root.querySelector('.dx-cols'));
}

// ---------------- Tiroir « Proposer une correction » (une entrée par page, pas de ✎ sur chaque case) ----------------
// rows : lignes de tables de la page [{ table, row }] ; la proposition passe par les propositions relues (/api/datahub/proposals).
function openDrawer(step) {
  closeDrawer();
  const wrap = document.createElement('div');
  wrap.className = 'dx-overlay';
  wrap.innerHTML = `<aside class="dx-drawer" role="dialog" aria-modal="true" aria-labelledby="dwT"><header><h2 id="dwT">${esc(xt('dwTitle'))}</h2><button class="dx-x" type="button" data-close aria-label="${esc(xt('close'))}">✕</button></header><div class="dx-dwbody" id="dwBody"></div></aside>`;
  document.body.appendChild(wrap);
  document.body.classList.add('dx-noscroll');
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) closeDrawer(); });
  wrap.querySelector('[data-close]').focus();
  if (!ME.user) { $('dwBody').innerHTML = `<p>${esc(dt('loginToFix'))}</p><a class="btn primary" href="${loginHref()}">${esc(dt('login'))}</a>`; return; }
  drawerStep(step || 'menu');
}
function closeDrawer() { document.querySelectorAll('.dx-overlay').forEach((x) => x.remove()); document.body.classList.remove('dx-noscroll'); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-suggest]'); if (b) openDrawer(b.dataset.suggest || 'menu'); });
const pageRows = () => (ENT ? ENT.rows.map((r) => ({ table: r.table, row: r.row })) : PAGE.r ? [{ table: PAGE.tbl, row: PAGE.r.id }] : []);
const hubSeries = () => lvSeries().filter((s) => s.sources.some((x) => x.table));
function drawerStep(step, arg) {
  const box = $('dwBody');
  if (!box) return;
  const back = `<button class="dx-linkbtn" type="button" data-dw="menu">${esc(xt('dwBack'))}</button>`;
  if (step === 'menu') {
    const opts = [];
    if (hubSeries().length) opts.push(['level', xt('dwLevel'), xt('dwLevelSub')]);
    if (ENT && ENT.description && ENT.description.editable) opts.push(['desc', xt('dwDesc'), xt('dwDescSub')]);
    if (ENT && ((ENT.tags || []).length || (ENT.hiddenTagIds || []).length)) opts.push(['tag', xt('dwTag'), xt('dwTagSub')]);
    if (ENT && ENT.kind !== 'affix') opts.push(['tr', xt('trBtn'), xt('trSub')]);
    opts.push(['other', xt('dwOther'), xt('dwOtherSub')]);
    box.innerHTML = `<p class="dx-dwq">${esc(xt('dwWhat'))}</p><div class="dx-opts">${opts.map(([k, t, s]) => `<button type="button" class="dx-opt" data-dw="${k}"><b>${esc(t)}</b><span>${esc(s)}</span></button>`).join('')}</div>`;
  } else if (step === 'level') {
    const ss = hubSeries();
    const n = ENT.levels.max;
    box.innerHTML = `${back}<div class="dh-form"><label>${esc(xt('dwSeries'))}<select id="dwS">${ss.map((s, k) => `<option value="${k}">${esc(seriesLabel(s))}</option>`).join('')}</select></label>
      <label>${esc(xt('level'))}<select id="dwL">${Array.from({ length: n }, (_, k) => `<option value="${k}" ${k === LV ? 'selected' : ''}>${k + 1}</option>`).join('')}</select></label>
      <label id="dwMMl">${esc(xt('dwMinMax'))}<select id="dwMM"><option value="0">${esc(xt('min'))}</option><option value="1">${esc(xt('max'))}</option></select></label><div id="dwForm"></div></div>`;
    const draw = () => {
      const s = ss[+$('dwS').value];
      const i = +$('dwL').value;
      $('dwMMl').hidden = s.type !== 'range';
      const src = s.sources.find((x) => x.table);
      const path = src.path.map((k) => (k === '#' ? i : k));
      let cur = s.values[i];
      if (s.type === 'range') { const mm = +$('dwMM').value; cur = (cur || [])[mm]; if (src.table === 'direct-dot-curves' || path[path.length - 1] === 'values') path.push(mm); }
      valueForm($('dwForm'), { table: src.table, row: src.row, path, cur, label: `${xt('atLevel', { n: i + 1 })}, ${seriesLabel(s)}${s.type === 'range' ? ` (${xt(+$('dwMM').value ? 'max' : 'min')})` : ''}` });
    };
    ['dwS', 'dwL', 'dwMM'].forEach((x) => ($(x).onchange = draw));
    draw();
  } else if (step === 'tr') {
    trForm(box, back);
  } else if (API_LANG !== 'en' && !arg && (step === 'tag' || (step === 'desc' && ENT.description.editable.table !== 'system'))) {
    // Ces formulaires corrigent l'anglais : on repart de la fiche anglaise, pas du texte traduit à l'écran.
    box.innerHTML = '…';
    call('GET', `/api/data/v1/entities/${encodeURIComponent(ENT.kind)}/${encodeURIComponent(ENT.id)}?lang=en`).then((en) => drawerStep(step, en)).catch((e) => msg(box, false, e.message));
    return;
  } else if (step === 'desc') {
    box.innerHTML = `${back}<div id="dwForm"></div>`;
    if (ENT.description.editable.table === 'system') sysForm($('dwForm'), ENT.description.editable); else textForm($('dwForm'), ENT.description.editable.row, ((arg || ENT).description.blocks || []).join('\n\n'));
  } else if (step === 'tag') {
    const tags = [...((arg || ENT).tags || []).map((t) => ({ id: t.id, name: t.name })), ...(ENT.hiddenTagIds || []).map((x) => ({ id: x, name: null }))];
    box.innerHTML = `${back}<div class="dh-form"><label>${esc(xt('dwTagPick'))}<select id="dwT2">${tags.map((t, k) => `<option value="${k}">${esc(t.name || `#${t.id} (${dt('nmNone')})`)}</option>`).join('')}</select></label><div id="dwForm"></div></div>`;
    const draw = () => { const t = tags[+$('dwT2').value]; textForm($('dwForm'), `tag:${t.id}`, t.name || ''); };
    $('dwT2').onchange = draw;
    draw();
  } else if (step === 'other') {
    box.innerHTML = `${back}<p class="small muted">${esc(xt('dwPickVal'))}</p><input id="dwQ" type="search" placeholder="${esc(xt('dwSearch'))}"><ul class="dx-vlist" id="dwList"><li class="muted">…</li></ul><div id="dwForm"></div>
      <details class="dh-adv"><summary class="small muted">${esc(dt('advanced'))}</summary><div class="dh-form"><p class="small muted">${esc(dt('uploadHelp'))}</p>
        <label>${esc(dt('file'))}<input type="file" id="upF" accept=".json,application/json"></label><button class="btn small" id="upSend" type="button">${esc(dt('send'))}</button><div id="upOut"></div></div></details>`;
    otherList();
    $('upSend').onclick = async () => {
      const fl = $('upF').files[0];
      if (!fl) return msg($('upOut'), false, dt('file'));
      let file;
      try { file = JSON.parse(await fl.text()); } catch { return msg($('upOut'), false, dt('badJson')); }
      try { const o = await call('POST', '/api/datahub/proposals', { table: file.table || pageRows()[0].table, kind: 'game-file', source: 'uploaded file', reason: 'table file edited and uploaded', file }); msg($('upOut'), true, dt('sent', { id: o.id })); } catch (e) { msg($('upOut'), false, e.message); }
    };
  }
  box.querySelectorAll('[data-dw]').forEach((b) => (b.onclick = () => drawerStep(b.dataset.dw)));
}
// Toutes les valeurs des lignes de la page, cherchables ; un clic ouvre le formulaire sur elle.
async function otherList() {
  const items = [];
  for (const { table, row } of pageRows()) {
    let d;
    try { d = table === PAGE.tbl && PAGE.r && row === PAGE.r.id ? PAGE.r.data : (await call('GET', `/api/data/v1/tables/${encodeURIComponent(table)}/rows/${encodeURIComponent(row)}`)).data; } catch { continue; }
    for (const l of leaves(d)) {
      if (l.path[0] === 'id' || (l.value !== null && typeof l.value === 'object')) continue;
      items.push({ table, row, d, path: l.path, value: l.value, label: pathLabel(table, d, l.path) });
    }
  }
  const multi = new Set(items.map((x) => x.table + x.row)).size > 1;
  const tblTitle = (t) => ((IDX.tables.find((x) => x.id === t) || {}).title || t);
  const draw = () => {
    if (!$('dwList')) return;
    const q = $('dwQ').value.trim().toLowerCase();
    const hit = items.filter((x) => !q || `${x.label} ${pathKey(x.path)} ${x.value}`.toLowerCase().includes(q));
    $('dwList').innerHTML = hit.slice(0, 120).map((x, k) => `<li><button type="button" data-v="${items.indexOf(x)}"><span>${multi ? `<span class="muted small">${esc(tblTitle(x.table))}, </span>` : ''}${esc(x.label)}</span><b>${esc(short(fmt(x.value, lastKey(x.path)) ?? String(x.value), 40))}</b></button></li>`).join('') + (hit.length > 120 ? `<li class="muted small">+${hit.length - 120}</li>` : '');
    $('dwList').querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { const x = items[+b.dataset.v]; valueForm($('dwForm'), { table: x.table, row: x.row, path: x.path, cur: x.value, label: `${multi ? tblTitle(x.table) + ', ' : ''}${x.label}` }); $('dwForm').scrollIntoView({ block: 'nearest' }); }));
  };
  $('dwQ').oninput = draw;
  draw();
}
const kindsPick = () => `<fieldset class="dh-kinds"><legend>${esc(dt('howKnown'))}</legend>${['measured', 'estimate', 'game-file'].map((k, i) => `<label><input type="radio" name="fxKind" value="${k}" ${i ? '' : 'checked'}> ${esc((DL.kindHelpPick || DH.en.kindHelpPick)[k])}</label>`).join('')}</fieldset>`;
const proofFields = () => `<label>${esc(dt('srcL'))}<input id="fxSrc" maxlength="300" placeholder="${esc(dt('srcPh'))}"></label><label>${esc(dt('reasonL'))}<textarea id="fxWhy" maxlength="1000" placeholder="${esc(dt('reasonPh'))}"></textarea></label>`;
const pickedKind = () => (document.querySelector('input[name=fxKind]:checked') || {}).value;
// Une valeur : actuelle, bonne valeur, comment on le sait, preuve, raison.
function valueForm(box, { table, row, path, cur, label }) {
  const isObj = cur !== null && typeof cur === 'object';
  box.innerHTML = `<div class="dh-form dx-vform"><p class="dx-vtitle"><b>${esc(label)}</b></p>
    <div class="dx-cur"><span class="muted small">${esc(dt('current'))}</span><b>${esc(isObj ? json(cur) : fmt(cur, lastKey(path)) ?? String(cur))}</b></div>
    <label>${esc(dt(isObj ? 'jsonValue' : 'newValue'))}${isObj ? `<textarea id="fxVal" class="dh-mono">${esc(json(cur))}</textarea>` : `<input id="fxVal" ${typeof cur === 'number' ? 'type="number" step="any"' : ''}>`}</label>
    ${kindsPick()}${proofFields()}<div><button class="btn primary" id="fxSend" type="button">${esc(dt('send'))}</button></div><div id="fxOut"></div></div>`;
  $('fxVal').focus({ preventScroll: true });
  $('fxSend').onclick = async () => {
    const raw = $('fxVal').value.trim();
    if (!raw) return msg($('fxOut'), false, dt('badValue'));
    let value;
    if (isObj) { try { value = JSON.parse(raw); } catch { return msg($('fxOut'), false, dt('badJson')); } } else value = typeof cur === 'number' ? Number(raw.replace(',', '.')) : typeof cur === 'boolean' ? /^(1|true|oui|yes|✓)$/i.test(raw) : raw;
    if (typeof cur === 'number' && !Number.isFinite(value)) return msg($('fxOut'), false, dt('badValue'));
    try {
      const o = await call('POST', '/api/datahub/proposals', { table, kind: pickedKind(), source: $('fxSrc').value, reason: $('fxWhy').value, row, path, value });
      msg($('fxOut'), true, dt('sent', { id: o.id }));
      renderMine();
    } catch (e) { msg($('fxOut'), false, e.message); }
  };
}
// Texte d'un système (table « system », une valeur par ligne du guide) : le texte entier à corriger ; le serveur ne garde
// que les lignes changées (une valeur chacune, validées une par une), ou la liste entière si le nombre de lignes change.
function sysForm(box, ed) {
  const cur = (ed.lines || []).join('\n');
  box.innerHTML = `<div class="dh-form dx-vform"><p class="dx-vtitle"><b>${esc(dt('sysPen'))}</b></p>
    <label>${esc(dt('sysEn'))}<textarea id="sysTxt" class="dh-desc-in" maxlength="20000">${esc(cur)}</textarea></label>
    <p class="small muted">${esc(dt('sysHelp'))}</p>
    ${kindsPick()}${proofFields()}<div><button class="btn primary" id="fxSend" type="button">${esc(dt('send'))}</button></div><div id="fxOut"></div></div>`;
  $('fxSend').onclick = async () => {
    const text = $('sysTxt').value.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
    while (text.length && !text[text.length - 1]) text.pop();
    if (text.join('\n') === cur) return msg($('fxOut'), false, dt('sysSame'));
    try {
      const o = await call('POST', '/api/datahub/proposals', { table: 'system', kind: pickedKind(), source: $('fxSrc').value, reason: $('fxWhy').value, rows: [{ id: ed.row, data: { text } }] });
      msg($('fxOut'), true, dt('sent', { id: o.id }));
      renderMine();
    } catch (e) { msg($('fxOut'), false, e.message); }
  };
}
// Nom d'un id (tag:…) ou description d'une compétence (desc:…) : anglais obligatoire, autres langues en option.
const TR_LANG = [['fr', 'Français'], ['ru', 'Русский'], ['zh', '中文'], ['ko', '한국어']];
// Traduire la fiche : l'anglais à côté de chaque champ. Seuls les champs remplis ou changés partent (relus par un validateur).
async function trForm(box, back, lang = API_LANG === 'en' ? 'fr' : API_LANG) {
  $('dwT').textContent = xt('trBtn');
  box.innerHTML = `${back}<div class="dh-form"><label>${esc(xt('trLang'))}<select id="trL">${TR_LANG.map(([l, n]) => `<option value="${l}"${l === lang ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label><div id="trF" class="dh-form">…</div></div>`;
  $('trL').onchange = () => { trForm(box, back, $('trL').value); };
  box.querySelectorAll('[data-dw]').forEach((b) => (b.onclick = () => { $('dwT').textContent = xt('dwTitle'); drawerStep(b.dataset.dw); }));
  let r;
  try { r = await call('GET', `/api/datahub/translate?${new URLSearchParams({ kind: ENT.kind, id: ENT.id, lang })}`); } catch (e) { if ($('trF')) msg($('trF'), false, e.message); return; }
  if (!$('trF') || $('trL').value !== lang) return;
  const NAMES = { name: 'trName', text: 'trText', tag: 'trTag' };
  $('trF').innerHTML = r.items.length ? `${r.items.map((x, k) => `<div class="dx-tritem"><label for="tr${k}"><b>${esc(xt(NAMES[x.field]))}</b></label>
      <div class="dx-tren" lang="en">${esc(x.en)}</div>
      ${x.outdated ? `<p class="small">${esc(xt('trOld'))}</p>` : ''}${x.pending ? `<p class="small">${esc(xt('trPend'))}</p>` : ''}
      ${x.field === 'text' ? `<p class="small muted">${esc(xt('trKeep'))}</p><textarea id="tr${k}" class="dh-desc-in" lang="${lang}" maxlength="20000">${esc(x.text)}</textarea>` : `<input id="tr${k}" lang="${lang}" maxlength="120" value="${esc(x.text)}">`}</div>`).join('')}
    <div><button class="btn primary" id="trSend" type="button">${esc(xt('trSend'))}</button></div><div id="trOut"></div>` : `<p>${esc(xt('trNone'))}</p>`;
  if (!r.items.length) return;
  $('trSend').onclick = async () => {
    const items = r.items.map((x, k) => ({ key: x.key, text: $('tr' + k).value.trim(), was: x.text })).filter((x) => x.text && x.text !== x.was).map(({ key, text }) => ({ key, text }));
    if (!items.length) return msg($('trOut'), false, xt('trEmpty'));
    $('trSend').disabled = true;
    try {
      const o = await call('POST', '/api/datahub/translate', { lang, kind: ENT.kind, id: ENT.id, items });
      msg($('trOut'), true, `${xt('trSent')} (#${o.id})`);
      renderMine();
    } catch (e) { $('trSend').disabled = false; msg($('trOut'), false, e.message); }
  };
}
function textForm(box, row, text) {
  const [kind, id] = row.split(':');
  const isDesc = kind === 'desc';
  const input = (lid, v) => (isDesc ? `<textarea id="${lid}" class="dh-desc-in" maxlength="6000">${esc(v || '')}</textarea>` : `<input id="${lid}" maxlength="120" value="${esc(v || '')}">`);
  box.innerHTML = `<div class="dh-form dx-vform"><p class="dx-vtitle"><b>${esc(dt(isDesc ? 'descPen' : 'nmTitle', { what: dt('nm_' + kind), id: text || id }))}</b></p>
    ${isDesc ? '' : `<div class="dx-cur"><span class="muted small">${esc(dt('nmCur'))}</span><b>${esc(text || dt('nmNone'))}</b></div>`}
    <label>${esc(dt(isDesc ? 'descEn' : 'nmEn'))}${input('nmEn', text)}</label>
    <p class="small muted">${esc(dt(isDesc ? 'descHelp' : 'nmHelp'))}</p>
    ${kindsPick()}${proofFields()}<div><button class="btn primary" id="fxSend" type="button">${esc(dt('send'))}</button></div><div id="fxOut"></div></div>`;
  $('fxSend').onclick = async () => {
    const value = { en: $('nmEn').value.trim() };
    if (!value.en) return msg($('fxOut'), false, dt('badValue'));
    try {
      const o = await call('POST', '/api/datahub/proposals', { table: 'community-names', kind: pickedKind(), source: $('fxSrc').value, reason: $('fxWhy').value, row, value });
      msg($('fxOut'), true, dt('sent', { id: o.id }));
      renderMine();
    } catch (e) { msg($('fxOut'), false, e.message); }
  };
}

// ---------------- /data?t= : une table ----------------
const tst = { q: '', changed: false, offset: 0, sort: { key: '', dir: 1 } };
const TBL_PAGE = 100; // lignes par page d'une table brute
function pagePlanned(tbl) {
  const t = IDX.planned.find((x) => x.id === tbl);
  const g = (IDX.plannedGroups || []).find((x) => x.id === t.group);
  const url = `/api/data/v1/categories/${t.group}`;
  root.innerHTML = `${crumbs([{ label: xt('rawTables'), href: '/data#raw' }, { label: t.title }])}
    <section class="pagehead"><h1>${esc(t.title)} ${soonBadge()}</h1><p>${esc(t.description || '')}</p></section>
    <section class="card"><p>${esc(xt('soonTable', { c: t.group }))}</p>
      <dl class="dx-facts-dl"><dt>${esc(xt('ids'))}</dt><dd><code>${esc(t.id)}</code></dd><dt>${esc(xt('soonApi'))}</dt><dd><a href="${esc(url)}"><code>${esc(url)}</code></a></dd></dl></section>
    ${g ? plannedHtml({ ...IDX, plannedGroups: [g] }) : ''}`;
}
// Colonnes d'une table brute : nom, puis les valeurs qui comptent pour cette table (triables), puis l'id.
const lvAt = (arr, lv) => (Array.isArray(arr) && arr.length ? arr[Math.min(lv, arr.length) - 1] : null);
function rawCols(tbl, rows) {
  const name = { key: 'name', label: xt('colName'), sortv: (x) => x.label, cell: (x) => nameCell(rowHref(tbl, x.id), x.icon, x.label, x.sub || '', x.values ? ` <span class="dx-ok" title="${esc(xt('corrected'))}">✓<span class="sr-only">${esc(xt('corrected'))}</span></span>` : '') };
  const id = { key: 'id', label: 'ID', cls: 'n hide-sm', num: true, sortv: (x) => (/^\d+$/.test(x.id) ? +x.id : x.id), cell: (x) => `<span class="id">${esc(x.id)}</span>` };
  const lvCol = (key, n, get, fmtv, hide) => ({ key, label: dt('lvShort', { n }), cls: `n${hide ? ' hide-sm' : ''}`, num: true, sortv: (x) => { try { const v = get(x.data); return Array.isArray(v) ? v[1] : v; } catch { return null; } }, cell: (x) => { try { const v = get(x.data); return v == null ? '' : esc(fmtv(v)); } catch { return ''; } } });
  const range = (v) => `${nf0.format(v[0])}–${nf0.format(v[1])}`;
  const pct = (v) => `${nf0.format(v)} %`;
  let mid = [];
  if (tbl === 'skill-damage') {
    const dmg = (lv) => (d) => { const v = ((lvAt(d.levels, lv).parts[0] || [])[0] || {}).values || []; return v[1] ? [v[0], v[1]] : null; };
    mid = [lvCol('l1', 1, dmg(1), range, true), lvCol('l20', 20, dmg(MAX_LV), range),
      { key: 'eff', label: fieldLabel('effectiveness'), cls: 'n hide-sm', num: true, sortv: (x) => (lvAt(x.data.levels, MAX_LV) || {}).effectiveness, cell: (x) => { const e = (lvAt(x.data.levels, MAX_LV) || {}).effectiveness; return e == null ? '' : esc(pct(e)); } }];
  } else if (tbl === 'attack-coefficients') {
    mid = [lvCol('l1', 1, (d) => lvAt(d.weaponDamagePct, 1), pct, true), lvCol('l20', MAX_LV, (d) => lvAt(d.weaponDamagePct, MAX_LV), pct)];
  } else if (tbl === 'direct-dot-curves') {
    mid = [lvCol('l1', 1, (d) => lvAt(d.ranges, 1), range, true), lvCol('l20', MAX_LV, (d) => lvAt(d.ranges, MAX_LV), range)];
  } else {
    // Champs simples (chiffres) présents dans les lignes : niveau requis, précision… au plus trois colonnes.
    const keys = ['requiredLevel', 'unlockLevel', 'accuracy', 'dodge', 'physicalDamage', 'level', 'tier', 'rarity'].filter((k) => rows.some((x) => x.data && typeof x.data[k] === 'number')).slice(0, 3);
    mid = keys.map((k) => ({ key: k, label: fieldLabel(k), cls: 'n', num: true, sortv: (x) => x.data[k], cell: (x) => (typeof x.data[k] === 'number' ? esc(nf0.format(x.data[k])) : '') }));
  }
  return [name, ...mid, id];
}
async function pageTable(tbl) {
  const p = new URLSearchParams({ offset: tst.offset, limit: TBL_PAGE });
  if (tst.q) p.set('q', tst.q);
  if (tst.changed) p.set('changed', '1');
  const r = await call('GET', withLang(`/api/data/v1/tables/${encodeURIComponent(tbl)}?${p}`));
  const t = r.table;
  if (FRESH || !$('dhRows')) {
    FRESH = false;
    document.title = `${t.title} — ${xt('home')} — TLI Companion`;
    root.innerHTML = `${crumbs([{ label: xt('rawTables'), href: '/data#raw' }, { label: t.title }])}
      <section class="pagehead"><h1>${esc(t.title)}</h1><p>${esc(t.description || '')}</p>
        <p class="dx-srcline">${kindTag(t.kind, t.kindLabel)} <span class="muted small">${esc(t.kindHelp || '')} ${esc(dt('srcIs', { src: t.source.text }))}</span></p>
        <p class="dx-devbtns"><a class="btn small" href="${esc(t.download.latest)}" download>${ICO.dl} ${esc(dt('dlJson'))}</a></p></section>
      <div class="dx-bar"><input type="search" id="dhQ" placeholder="${esc(dt('inTable'))}" aria-label="${esc(dt('inTable'))}" value="${esc(tst.q)}">
        <label class="small"><input type="checkbox" id="dhCh" ${tst.changed ? 'checked' : ''}> ${esc(dt('changedOnly'))}</label><span class="dx-count" id="dhCount"></span></div>
      <div id="dhRows"></div><div class="dx-foot" id="dhPager"></div>`;
    let timer;
    $('dhQ').oninput = (e) => { clearTimeout(timer); timer = later(() => { tst.q = e.target.value.trim(); tst.offset = 0; pageTable(tbl); }, 300); };
    $('dhCh').onchange = (e) => { tst.changed = e.target.checked; tst.offset = 0; pageTable(tbl); };
  }
  const cols = rawCols(tbl, r.rows);
  const draw = () => {
    $('dhRows').innerHTML = r.rows.length ? dataTable(cols, r.rows, tst.sort) : `<p class="dx-empty">${esc(dt('none'))}</p>`;
    bindSort($('dhRows'), cols, tst.sort, draw);
  };
  draw();
  $('dhCount').textContent = r.total ? dt('of', { a: nf0.format(tst.offset + 1), b: nf0.format(Math.min(tst.offset + r.limit, r.total)), n: nf0.format(r.total) }) : '';
  const many = r.total > r.limit;
  $('dhPager').innerHTML = many ? `<button class="btn small" id="dhPrev" ${tst.offset ? '' : 'disabled'}>${esc(dt('prev'))}</button>
      <span class="num">${esc(dt('of', { a: nf0.format(tst.offset + 1), b: nf0.format(Math.min(tst.offset + r.limit, r.total)), n: nf0.format(r.total) }))}</span>
      <button class="btn small" id="dhNext" ${tst.offset + r.limit < r.total ? '' : 'disabled'}>${esc(dt('next'))}</button><span class="dx-note">${esc(xt('sortPage'))}</span>` : '';
  if (many) {
    $('dhPrev').onclick = () => { tst.offset = Math.max(0, tst.offset - TBL_PAGE); pageTable(tbl).then(() => $('dhRows').scrollIntoView({ block: 'start' })); };
    $('dhNext').onclick = () => { tst.offset += TBL_PAGE; pageTable(tbl).then(() => $('dhRows').scrollIntoView({ block: 'start' })); };
  }
}

// Tableaux par niveau des vues techniques : niveau 20 au plus (les chemins restent les mêmes).
const MAX_LV = 20;
const capLv = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, ['levels', 'weaponDamagePct'].includes(k) && Array.isArray(v) ? v.slice(0, MAX_LV) : v]));

// ---------------- /data?t=&r= : vue technique d'une ligne (développeurs) ----------------
// Une ligne qui fait partie d'une fiche (compétence, légendaire…) renvoie vers la fiche, sauf avec &raw=1.
async function pageRow(tbl, id) {
  const r = await call('GET', withLang(`/api/data/v1/tables/${encodeURIComponent(tbl)}/rows/${encodeURIComponent(id)}`));
  if (r.entity && !new URLSearchParams(location.search).get('raw')) return go(entHref(r.entity.kind, r.entity.id), { replace: true });
  TX = { texts: r.texts || {}, stats: r.stats || {}, tags: r.tags || {} };
  PAGE = { tbl, r };
  ENT = null;
  const t = r.table;
  const ov = r.values || {};
  const view = levelView(tbl, r.skill ? capLv(r.data) : r.data, { t: tbl, r: r.id });
  const shown = view ? Object.fromEntries(Object.entries(r.data).filter(([k]) => !['levels', 'weaponDamagePct', 'ranges', 'id', 'stoneId', 'damageId'].includes(k))) : Object.fromEntries(Object.entries(r.data).filter(([k]) => k !== 'id'));
  document.title = `${r.label} — ${t.title} — TLI Companion`;
  root.innerHTML = `${crumbs([{ label: xt('rawTables'), href: '/data#raw' }, { label: t.title, href: `/data?t=${encodeURIComponent(t.id)}` }, { label: r.label }])}
    <section class="dx-ehead">
      <div class="dx-eicon">${pic(r.icon, 'dx-bigpic', '')}</div>
      <div class="dx-etitle"><p class="dx-kicker">${esc(t.title)}${r.sub ? `, ${esc(r.sub)}` : ''}</p><h1>${esc(r.label)}</h1>
        <div class="dx-badges">${kindBadge(r.kind, r.kindLabel)} <span class="dx-sub">${esc(dt('srcIs', { src: r.source.text }))}</span></div></div>
      <div class="dx-eactions"><button class="btn" type="button" data-suggest="other">${ICO.pen} ${esc(xt('suggest'))}</button>
        ${r.pendingChanges ? `<p class="small dx-wait">${esc(xt('waiting', { n: r.pendingChanges }))}</p>` : ''}</div>
    </section>
    ${r.entity ? `<p class="dx-banner"><a href="${entHref(r.entity.kind, r.entity.id)}"><b>${esc(r.label)}</b> — ${esc(kindInfo(r.entity.kind).one)}</a></p>` : ''}
    ${Object.keys(ov).length ? `<div class="card small">${esc(dt('ownSource'))} : ${Object.entries(ov).map(([k, o]) => `${esc(pathLabel(tbl, r.data, parsePath(k)))} — ${esc((IDX.kinds[o.kind] || {}).label || o.kind)}, ${srcLink(o.source)}`).join(' ; ')}</div>` : ''}
    ${view ? `<div class="card"><h2>${esc(dt('byLevel'))}</h2>${view}</div>` : ''}
    ${Object.keys(shown).length ? `<div class="card"><h2>${esc(dt('values'))}</h2>${renderValue(shown, undefined, 0, [])}</div>` : ''}
    <div class="card"><h2>${esc(dt('history'))}</h2>
      ${r.history.length ? `<ul class="dh-hist">${r.history.map((h) => `<li>${h.status === 'reverted' || h.revertOf ? `<b>${esc(dt('reverted'))}</b>, ` : ''}<b>${esc(pathLabel(tbl, r.data, h.path))}</b> : ${esc(short(fmt(h.old) ?? h.old, 80))} → <b>${esc(short(fmt(h.new) ?? h.new, 80))}</b>
        <div class="small muted">${esc(dt('correctedBy', { v: h.version, by: h.by || '?', rev: h.reviewer || '?' }))}, ${esc(when(h.decidedAt))}</div>
        ${h.source ? `<div class="small">${esc(dt('source'))} : ${srcLink(h.source)}</div>` : ''}${h.reason ? `<div class="small muted">${esc(h.reason)}</div>` : ''}</li>`).join('')}</ul>` : `<p class="muted small">${esc(dt('noHistory'))}</p>`}</div>
    <details class="card dx-dev" id="dev" open><summary><b>${esc(xt('devTitle'))}</b></summary>
      <p class="small">${esc(dt('tableId'))} : <code>${esc(t.id)}</code>, ${esc(dt('rowId'))} : <code>${esc(r.id)}</code>, v${esc(r.version)}, ${esc(t.source.sourceId || t.source.id)}</p>
      ${[`/api/data/v1/tables/${t.id}/rows/${encodeURIComponent(r.id)}`, ...(r.entity ? [r.entity.url] : [])].map((u) => `<div class="dh-code"><code><a href="${esc(u)}" target="_blank" rel="noopener">${esc(location.origin + u)}</a></code>${copyBtn(location.origin + u)}</div>`).join('')}
      <div class="dh-json">${esc(JSON.stringify(r.data, null, 1))}</div>
      ${r.namesNotice ? `<p class="small muted">${esc(dt('namesNote'))}</p>` : ''}</details>
    <div id="contrib"></div>`;
  renderContrib(null);
  const lv = location.hash.match(/^#lv-(\d+)$/);
  if (lv && $(`lv-${lv[1]}`)) $(`lv-${lv[1]}`).scrollIntoView({ block: 'center' });
}
const parsePath = (s) => (s.match(/[^.[\]]+/g) || []).map((k) => (/^\d+$/.test(k) ? +k : k));
const getAt = (d, p) => p.reduce((o, k) => (o == null ? undefined : o[k]), d);
const lastKey = (p) => p.filter((k) => typeof k === 'string').pop();

// « Mes corrections » sous l'accueil ou la fiche.
function renderContrib(after) {
  if (!ME.user) return;
  const div = document.createElement('div');
  div.className = 'card';
  div.innerHTML = `<h2>${esc(dt('mine'))}</h2><div id="mine"></div>`;
  if (after) after.after(div); else $('contrib').appendChild(div);
  renderMine();
}

// Traduction : le texte seul, l'anglais traduit dessous (pas le JSON de la ligne).
const trVal = (v) => (v ? `<div class="dx-trnew">${esc(v.text)}</div><div class="dx-tren" lang="en">${esc(v.en)}</div>` : '');
function diffTable(p, review) {
  const tr = p.table === 'translations';
  return `<table class="dh-diff"><thead><tr>${review ? '<th><input type="checkbox" data-all></th>' : ''}<th>${esc(dt('row'))}</th><th>${esc(dt('path'))}</th><th>${esc(dt('old'))}</th><th>${esc(dt('newV'))}</th><th></th></tr></thead><tbody>
    ${p.changes.map((c) => `<tr class="${c.conflict ? 'conflict' : ''}">${review ? `<td>${c.status === 'pending' ? `<input type="checkbox" data-c="${c.id}">` : ''}</td>` : ''}
      <td class="dh-mono"><a href="${esc(c.page || rowHref(p.table, c.row))}" target="_blank">${esc(c.rowLabel || c.row)}</a> <span class="muted small">${esc(c.row)}</span></td><td title="${esc(c.pathText)}">${esc(Array.isArray(c.path) && c.path.length ? pathLabel(p.table, null, c.path) : c.pathText)}</td>
      <td class="old v">${tr ? trVal(c.old) : esc(short(c.old, 300))}</td><td class="new v">${tr ? trVal(c.new) : esc(short(c.new, 300))}${c.conflict ? `<div class="small" style="color:var(--loss)">${esc(dt('conflict', { v: short(c.current, 80) }))}</div>` : ''}</td>
      <td>${stTag(c.status)}${c.comment ? `<div class="small">${esc(c.comment)}</div>` : ''}${c.reviewer ? `<div class="small muted">${esc(c.reviewer)}</div>` : ''}
        ${review && c.status === 'pending' ? `<div class="dh-actions"><button class="btn small" data-one="accept" data-id="${c.id}" aria-label="${esc(dt('accept'))}" title="${esc(dt('accept'))}">✓</button><button class="btn small danger" data-one="reject" data-id="${c.id}" aria-label="${esc(dt('reject'))}" title="${esc(dt('reject'))}">✕</button></div>` : ''}</td></tr>`).join('')}
    </tbody></table>${p.total > p.changes.length ? `<p class="muted small">+${p.total - p.changes.length}</p>` : ''}`;
}
const propHead = (p) => `<h3>#${p.id} <a href="/data?t=${encodeURIComponent(p.table)}">${esc(((IDX && IDX.tables.find((x) => x.id === p.table)) || {}).title || p.table)}</a> ${stTag(p.status)} <span class="muted small">${esc(dt('by', { by: p.by }))}${p.api ? ` <span class="tag dh-api" title="${esc(dt('apiSent'))}">API</span>` : ''}, ${esc(when(p.createdAt))}, ${esc(dt('base', { v: p.baseVersion }))}</span></h3>
  <p class="small">${kindTag(p.kind)} ${esc(dt('source'))} : ${srcLink(p.source)}${p.url ? `, ${srcLink(p.url)}` : ''}${p.patch ? `, ${esc(dt('patchL'))} ${esc(p.patch)}` : ''}</p><p class="small muted">${esc(p.reason)}</p>`;
async function renderMine() {
  const box = $('mine');
  if (!box) return;
  const { proposals } = await call('GET', '/api/datahub/proposals?mine=1');
  box.innerHTML = proposals.length ? proposals.map((p) => `<div class="card">${propHead(p)}${diffTable(p, false)}
    ${p.status === 'pending' ? `<div class="dh-actions"><button class="btn small" data-wd="${p.id}">${esc(dt('withdraw'))}</button></div>` : ''}</div>`).join('') : `<p class="muted">${esc(dt('mineNone'))}</p>`;
  box.querySelectorAll('[data-wd]').forEach((b) => (b.onclick = async () => { await call('POST', `/api/datahub/proposals/${b.dataset.wd}/withdraw`); renderMine(); }));
}

// ---------------- /data/review ----------------
// Liste paginée (vrai total, « Charger la suite »), groupes (table, auteur ou clé API, envoi) et sélection : toutes les
// propositions en attente, des groupes entiers, ou cochées une à une, moins celles décochées. La sélection est envoyée
// au serveur telle quelle (POST /api/datahub/decide-bulk) : elle couvre aussi les propositions pas encore chargées.
let rvTab = 'pending';
let rvFilter = {};
let rvSel = { all: false, groups: [], ids: new Set(), exclude: new Set() };
let rvLoaded = [];
let rvGroups = null;
const rvSelReset = () => { rvSel = { all: false, groups: [], ids: new Set(), exclude: new Set() }; };
const gKey = (g) => JSON.stringify({ table: g.table || undefined, author: g.author || undefined, batch: g.batch || undefined });
const gMatch = (g, p) => (!g.table || g.table === p.table) && (!g.author || g.author === p.author) && (!g.batch || g.batch === p.batch);
const rvIsSel = (p) => !rvSel.exclude.has(p.id) && (rvSel.all || rvSel.ids.has(p.id) || rvSel.groups.some((g) => gMatch(g, p)));
const rvSelBody = () => ({ all: rvSel.all, groups: rvSel.groups, ids: [...rvSel.ids], exclude: [...rvSel.exclude] });
const rvSelEmpty = () => !rvSel.all && !rvSel.groups.length && !rvSel.ids.size;
const tableTitle = (id) => ((IDX && IDX.tables.find((x) => x.id === id)) || {}).title || id;
async function pageReview() {
  if (!ME.user) { root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1></section><div class="card"><p>${esc(dt('rvOnly'))}</p><a class="btn primary" href="${loginHref()}">${esc(dt('login'))}</a></div>`; return; }
  if (!ME.validator) { root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1></section><div class="card"><p>${esc(dt('rvOnly'))}</p></div>`; return; }
  if (new URLSearchParams(location.search).get('history')) {
    if (!ME.admin) { root.innerHTML = `<section class="pagehead"><h1>${esc(dt('histTitle'))}</h1></section><div class="card"><p>${esc(dt('histOnly'))}</p></div>`; return; }
    document.title = `TLI Companion — ${dt('histTitle')}`;
    return pageHistory();
  }
  setTop(); // barre de la sélection collée sous l'en-tête du site
  root.innerHTML = `<section class="pagehead"><h1>${esc(dt('rvTitle'))}</h1><p>${esc(dt('rvSub'))}</p><p><a href="/data">← ${esc(dt('title'))}</a></p></section>
    <div class="filters"><div class="seg"><button data-tab="pending" class="${rvTab === 'pending' ? 'on' : ''}">${esc(dt('tabPending'))}</button><button data-tab="done" class="${rvTab === 'done' ? 'on' : ''}">${esc(dt('tabDone'))}</button></div></div>
    <div id="rvBulk"></div><div id="rvGroups"></div><div id="rvList"></div>${ME.admin ? '<div id="rvAdmin"></div>' : ''}`;
  root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { rvTab = b.dataset.tab; rvFilter = {}; rvSelReset(); pageReview(); }));
  await renderReview();
  if (ME.admin) renderAdmin();
}
async function renderReview() {
  if (rvTab === 'pending') {
    rvGroups = await call('GET', '/api/datahub/proposals/groups');
    renderGroups();
  }
  await renderReviewList();
}
// Barre de la sélection : « Tout cocher (n) », nombre coché, commentaire, Accepter / Refuser la sélection.
function renderBulk(total) {
  const box = $('rvBulk');
  if (!box) return;
  if (rvTab !== 'pending' || !total) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="card dh-bulk"><div class="dh-actions">
      <label class="dh-chk"><input type="checkbox" id="selAll" ${rvSel.all && !rvSel.exclude.size ? 'checked' : ''}> <b>${esc(dt('selAll', { n: total }))}</b></label>
      <span id="selCount" class="small muted"></span><button class="btn small" id="selNone">${esc(dt('selNone'))}</button></div>
    <div class="dh-actions"><input type="text" id="bulkCm" placeholder="${esc(dt('bulkCm'))}" maxlength="500">
      <button class="btn small primary" id="bulkA">${esc(dt('bulkAccept'))}</button><button class="btn small danger" id="bulkR">${esc(dt('bulkReject'))}</button></div><div id="bulkOut"></div></div>`;
  $('selAll').onchange = (e) => { rvSelReset(); rvSel.all = e.target.checked; rvSync(); };
  $('selNone').onclick = () => { rvSelReset(); rvSync(); };
  $('bulkA').onclick = () => rvBulk('accept');
  $('bulkR').onclick = () => rvBulk('reject');
  rvCount();
}
let rvCountT = null;
let rvCountN = 0;
function rvCount() {
  clearTimeout(rvCountT);
  const el = $('selCount');
  if (!el) return;
  if (rvSelEmpty()) { el.textContent = dt('selCount', { n: 0 }); return; }
  const n = ++rvCountN;
  rvCountT = setTimeout(async () => {
    try {
      const r = await call('POST', '/api/datahub/decide-bulk', { selection: rvSelBody(), decision: 'accept', dryRun: true });
      if (n === rvCountN && $('selCount')) $('selCount').textContent = r.skipped.length ? dt('selCountSkip', { n: r.selected, k: r.skipped.length }) : dt('selCount', { n: r.selected });
    } catch (e) { if ($('selCount')) $('selCount').textContent = e.message; }
  }, 250);
}
// Cases à jour après un changement de la sélection (sans recharger la liste).
function rvSync() {
  document.querySelectorAll('[data-ps]').forEach((c) => { const p = rvLoaded.find((x) => x.id === +c.dataset.ps); if (p) c.checked = rvIsSel(p); });
  document.querySelectorAll('[data-g]').forEach((c) => (c.checked = rvSel.groups.some((g) => gKey(g) === c.dataset.g)));
  if ($('selAll')) $('selAll').checked = rvSel.all && !rvSel.exclude.size;
  rvCount();
}
function renderGroups() {
  const box = $('rvGroups');
  const G = rvGroups;
  if (!box || !G || !G.total) { if (box) box.innerHTML = ''; return; }
  const sample = (s) => `<tr><td class="dh-mono small"><a href="${rowHref(s.table, s.row)}" target="_blank">${esc(s.rowLabel || s.row)}</a></td><td class="small" title="${esc(s.pathText)}">${esc(s.path && s.path.length ? pathLabel(s.table, null, s.path) : s.pathText)}</td><td class="old v">${esc(short(s.old, 120))}</td><td class="new v">${esc(short(s.new, 120))}</td></tr>`;
  const row = (g, label) => {
    const f = { table: g.table, author: g.author, batch: g.batch };
    const k = gKey(f);
    return `<div class="dh-grp"><div class="dh-actions">
        <label class="dh-chk"><input type="checkbox" data-g="${esc(k)}" ${rvSel.groups.some((x) => gKey(x) === k) ? 'checked' : ''}> ${esc(dt('grpCheck', { n: g.n }))}</label>
        <b>${label}</b><span class="small muted">${esc(dt('grpInfo', { n: g.n, c: g.changes }))}${g.mine ? `, ${esc(dt('grpMine', { n: g.mine }))}` : ''}</span>
        <button class="btn small" data-show="${esc(k)}">${esc(dt('grpShow'))}</button></div>
      ${g.samples.length ? `<details><summary class="small">${esc(dt('grpSamples'))}</summary><table class="dh-diff">${g.samples.map(sample).join('')}</table></details>` : ''}</div>`;
  };
  const api = (g) => (g.api ? ` <span class="tag dh-api" title="${esc(dt('apiSent'))}">API</span>` : '');
  const batchLabel = (g) => `${esc(g.label)}${api(g)}, ${esc(when(g.at))}, ${esc(g.tables.map(tableTitle).join(', '))}${/^p\d+$/.test(g.batch) ? `, <span class="muted">${esc(dt('single'))} #${esc(g.batch.slice(1))}</span>` : ''}`;
  const sec = (title, list, label, open) => `<details class="dh-grps" ${open ? 'open' : ''}><summary><b>${esc(title)}</b> <span class="muted small">(${list.length})</span></summary>${list.map((g) => row(g, label(g))).join('')}</details>`;
  box.innerHTML = `<div class="card"><h3>${esc(dt('grpTitle'))}, ${esc(dt('rvTotal', { n: G.total }))}</h3>
    ${sec(dt('grpTables'), G.tables, (g) => esc(tableTitle(g.table)), true)}
    ${sec(dt('grpAuthors'), G.authors, (g) => `${esc(g.label)}${api(g)}`, true)}
    ${sec(dt('grpBatches'), G.batches, batchLabel, G.batches.length <= 10)}
    ${G.batchCount > G.batches.length ? `<p class="small muted">${esc(dt('grpMore', { n: G.batchCount - G.batches.length }))}</p>` : ''}</div>`;
  box.querySelectorAll('[data-g]').forEach((c) => (c.onchange = () => {
    const f = JSON.parse(c.dataset.g);
    rvSel.groups = rvSel.groups.filter((x) => gKey(x) !== c.dataset.g);
    // Cocher un groupe recoche ses propositions décochées ; le décocher décoche celles cochées une à une.
    for (const p of rvLoaded) if (gMatch(f, p)) { rvSel.exclude.delete(p.id); if (!c.checked) rvSel.ids.delete(p.id); }
    if (c.checked) rvSel.groups.push(f);
    rvSync();
  }));
  box.querySelectorAll('[data-show]').forEach((b) => (b.onclick = () => { rvFilter = JSON.parse(b.dataset.show); renderReviewList(); }));
}
const filterLabel = (f) => [f.table && tableTitle(f.table), f.author && ((rvGroups && rvGroups.authors.find((a) => a.author === f.author)) || {}).label, f.batch && (/^p\d+$/.test(f.batch) ? `#${f.batch.slice(1)}` : f.batch)].filter(Boolean).join(', ');
const listUrl = (offset) => `/api/datahub/proposals?status=${rvTab}&offset=${offset}${['table', 'author', 'batch'].map((k) => (rvFilter[k] ? `&${k}=${encodeURIComponent(rvFilter[k])}` : '')).join('')}`;
async function renderReviewList() {
  const box = $('rvList');
  const r = await call('GET', listUrl(0));
  rvLoaded = [];
  renderBulk(rvTab === 'pending' ? (rvGroups || { total: r.total }).total : 0);
  const head = Object.keys(rvFilter).length ? `<div class="dh-actions"><span>${esc(dt('showing', { what: filterLabel(rvFilter) }))} — ${esc(dt('rvTotal', { n: r.total }))}</span><button class="btn small" id="rvAllF">${esc(dt('grpShowAll'))}</button></div>`
    : `<p class="muted small">${esc(dt('rvTotal', { n: r.total }))}</p>`;
  if (!r.proposals.length) { box.innerHTML = `${Object.keys(rvFilter).length ? head : ''}<div class="card"><p class="muted">${esc(dt('rvNone'))}</p></div>`; if ($('rvAllF')) $('rvAllF').onclick = () => { rvFilter = {}; renderReviewList(); }; return; }
  box.innerHTML = `${rvTab === 'pending' ? head : ''}<div id="rvItems"></div><div id="rvMore"></div>`;
  if ($('rvAllF')) $('rvAllF').onclick = () => { rvFilter = {}; renderReviewList(); };
  appendProposals(r);
}
function appendProposals(r) {
  const items = $('rvItems');
  const pend = rvTab === 'pending';
  rvLoaded.push(...r.proposals);
  const html = r.proposals.map((p) => `<div class="card" data-p="${p.id}">${pend ? `<label class="dh-chk dh-pick" title="${esc(dt('selectOne'))}"><input type="checkbox" data-ps="${p.id}" ${rvIsSel(p) ? 'checked' : ''}></label>` : ''}${propHead(p)}${diffTable(p, pend && !p.mine)}
    ${pend && !p.mine ? `<div class="dh-actions"><input type="text" data-cm placeholder="${esc(dt('comment'))}" maxlength="500">
      <button class="btn small primary" data-sel="accept">${esc(dt('acceptSel'))}</button><button class="btn small danger" data-sel="reject">${esc(dt('rejectSel'))}</button>
      ${(p.counts.pending || 0) > 1 ? `<button class="btn small" data-allp="accept">${esc(dt('acceptAll', { n: p.counts.pending }))}</button><button class="btn small danger" data-allp="reject">${esc(dt('rejectAll', { n: p.counts.pending }))}</button>` : ''}</div><div data-out></div>` : ''}</div>`).join('');
  items.insertAdjacentHTML('beforeend', html);
  for (const p of r.proposals) bindCard(items.querySelector(`[data-p="${p.id}"]`), p);
  const more = $('rvMore');
  more.innerHTML = r.nextOffset != null ? `<div class="dh-pager"><button class="btn" id="rvMoreB">${esc(dt('loadMore', { n: r.total - r.nextOffset }))}</button></div>` : '';
  if (r.nextOffset != null) $('rvMoreB').onclick = async () => { $('rvMoreB').disabled = true; appendProposals(await call('GET', listUrl(r.nextOffset))); };
}
function bindCard(card, p) {
  const out = card.querySelector('[data-out]');
  const comment = () => (card.querySelector('[data-cm]') || {}).value || '';
  const send = async (body) => {
    try { await call('POST', '/api/datahub/decide', { ...body, comment: comment() }); await renderReview(); } catch (e) { msg(out, false, e.message); }
  };
  const decide = (ids, decision) => (ids.length ? send({ changeIds: ids, decision }) : null);
  const pick = card.querySelector('[data-ps]');
  if (pick) pick.onchange = () => {
    if (pick.checked) { rvSel.exclude.delete(p.id); if (!rvIsSel(p)) rvSel.ids.add(p.id); } else { rvSel.ids.delete(p.id); if (rvIsSel(p)) rvSel.exclude.add(p.id); }
    rvSync();
  };
  card.querySelectorAll('[data-allp]').forEach((b) => (b.onclick = () => send({ proposalId: +card.dataset.p, decision: b.dataset.allp })));
  const all = card.querySelector('[data-all]');
  if (all) all.onchange = () => card.querySelectorAll('[data-c]').forEach((c) => (c.checked = all.checked));
  card.querySelectorAll('[data-one]').forEach((b) => (b.onclick = () => decide([+b.dataset.id], b.dataset.one)));
  card.querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => decide([...card.querySelectorAll('[data-c]:checked')].map((c) => +c.dataset.c), b.dataset.sel)));
}
// Décision groupée : le serveur compte d'abord (confirmation avec le nombre), puis décide ; les propositions en conflit
// (ou les siennes, pour accepter) restent en attente et sont listées.
async function rvBulk(decision) {
  const out = $('bulkOut');
  const m = ($('bulkCm').value || '').trim();
  if (rvSelEmpty()) return msg(out, false, dt('selEmpty'));
  if (decision === 'reject' && m.length < 3) return msg(out, false, dt('needComment'));
  try {
    const body = { selection: rvSelBody(), decision, comment: m };
    const plan = await call('POST', '/api/datahub/decide-bulk', { ...body, dryRun: true });
    if (!plan.decided) return msg(out, false, plan.selected ? `${dt('skippedHead', { n: plan.skipped.length })} ${plan.skipped.slice(0, 10).map((s) => `#${s.id} (${dt('skip_' + s.reason)})`).join(', ')}` : dt('selEmpty'));
    const q = dt(decision === 'accept' ? 'confirmAccept' : 'confirmReject', { n: plan.decided, c: plan.changes, m }) + (plan.skipped.length ? `\n${dt('confirmSkip', { k: plan.skipped.length })}` : '');
    if (!confirm(q)) return;
    $('bulkA').disabled = $('bulkR').disabled = true;
    const r = await call('POST', '/api/datahub/decide-bulk', body);
    rvSelReset();
    await renderReview();
    const o = $('bulkOut');
    if (o) {
      o.innerHTML = `<div class="dh-msg ok">${esc(dt('bulkDone', { n: r.decided, c: r.changes }))}</div>${r.skipped.length ? `<div class="dh-msg err">${esc(dt('skippedHead', { n: r.skipped.length }))}<ul>${r.skipped.slice(0, 50).map((s) => `<li>#${s.id} : ${esc(dt('skip_' + s.reason))}${s.detail ? ` — <span class="dh-mono small">${esc(s.detail)}</span>` : ''}</li>`).join('')}</ul></div>` : ''}`;
    }
  } catch (e) { msg($('bulkOut') || out, false, e.message); if ($('bulkA')) $('bulkA').disabled = $('bulkR').disabled = false; }
}
async function renderAdmin() {
  const box = $('rvAdmin');
  const [{ validators }, { changes, total: chTotal }, { audit }, idx] = await Promise.all([call('GET', '/api/datahub/validators'), call('GET', '/api/data/v1/changes?limit=10&page=1'), call('GET', '/api/datahub/audit'), call('GET', '/api/data/v1')]);
  box.innerHTML = `<h2>${esc(dt('admin'))}</h2>
    <div class="card"><h3>${esc(dt('validators'))}</h3>
      <ul>${validators.map((v) => `<li>${esc(v.name || '?')} <span class="muted small dh-mono">${esc(v.id)}</span> <button class="btn small" data-rm="${esc(v.id)}">${esc(dt('remove'))}</button></li>`).join('')}</ul>
      <div class="dh-actions"><input type="text" id="vAdd" placeholder="${esc(dt('addVal'))}"><button class="btn small primary" id="vAddB">${esc(dt('add'))}</button></div>
      <div class="dh-actions"><label class="small">${esc(dt('patchL'))} <input type="text" id="pVal" value="${esc(idx.patch)}" maxlength="24" style="width:110px"></label><button class="btn small" id="pSave">${esc(dt('save'))}</button></div><div id="vOut"></div></div>
    <div class="card"><h3>${esc(dt('recent'))}</h3>
      <table class="dh-diff"><tbody>${changes.map(changeTr).join('')}</tbody></table><div id="rvOut"></div>
      <p><a class="btn small" href="${histHref({})}">${esc(dt('histAll', { n: nf0.format(chTotal) }))} →</a></p></div>
    <div class="card"><h3>${esc(dt('audit'))}</h3><table class="dh-diff"><tbody>${audit.map((a) => `<tr><td class="small nowrap">${esc(when(a.at))}</td><td>${esc(a.by || '')}</td><td><b>${esc(a.action)}</b> ${esc(a.table || '')}</td><td class="v">${esc(short(a.detail, 200))}</td></tr>`).join('')}</tbody></table></div>`;
  const run = async (fn, out) => { try { await fn(); await renderAdmin(); } catch (e) { msg($(out), false, e.message); } };
  $('vAddB').onclick = () => run(() => call('PUT', '/api/datahub/validators', { add: $('vAdd').value }), 'vOut');
  box.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => run(() => call('PUT', '/api/datahub/validators', { remove: b.dataset.rm }), 'vOut')));
  $('pSave').onclick = () => run(() => call('PUT', '/api/datahub/patch', { patch: $('pVal').value }), 'vOut');
  if (typeof dhReviewersAdmin === 'function') dhReviewersAdmin(box); // demandes de validateur : data-reviewers.js
  revertButtons(box, (fn) => run(fn, 'rvOut'));
}
// ---------------- /data/review?history=1 : tout l'historique des corrections acceptées (admin) ----------------
// Une ligne par validation (les valeurs décidées ensemble : une correction seule, ou des centaines d'un envoi d'outil),
// de la plus récente à la plus ancienne, 25 par page ; une validation de plusieurs valeurs se déplie (50 valeurs à la fois).
// La page, la table et l'auteur restent dans l'URL.
const HIST_PER = 25;
const histHref = ({ page = 1, table = '', author = '' }) => {
  const u = new URLSearchParams({ history: '1' });
  if (page > 1) u.set('page', page);
  if (table) u.set('table', table);
  if (author) u.set('author', author);
  return `/data/review?${u}`;
};
const changeHref = (c) => `/data?t=${encodeURIComponent(c.table)}&r=${encodeURIComponent(c.row)}`;
function changeTr(c) {
  return `<tr><td class="nowrap">#${c.id} ${stTag(c.status)}</td><td><a href="${changeHref(c)}">${esc(tableTitle(c.table))}, ${esc(c.rowLabel || c.row)}</a><div class="dh-mono small muted">${esc(c.table)} / ${esc(c.row)}, ${esc(c.pathText)}</div></td>
    <td class="old v">${esc(short(c.old, 120))}</td><td class="new v">${esc(short(c.new, 120))}</td>
    <td class="small">v${esc(c.version || '')}, ${esc(c.by || '')}${c.api ? ` <span class="tag dh-api" title="${esc(dt('apiSent'))}">API</span>` : ''} → ${esc(c.reviewer || '')}<br>${esc(when(c.decidedAt))}</td>
    <td>${c.status === 'accepted' && ME.admin ? `<button class="btn small danger" data-rv="${c.id}">${esc(dt('revert'))}</button>` : ''}</td></tr>`;
}
function revertButtons(box, run) {
  box.querySelectorAll('[data-rv]').forEach((b) => (b.onclick = () => {
    const reason = prompt(dt('revertReason'));
    if (reason) run(() => call('POST', '/api/datahub/revert', { changeIds: [+b.dataset.rv], reason }));
  }));
}
// Numéros de page : la première, la dernière et deux de chaque côté de la page en cours, « … » entre.
function pagerHtml(page, pages, href) {
  if (pages <= 1) return '';
  const nums = [...new Set([1, pages, ...[-2, -1, 0, 1, 2].map((d) => page + d)])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push('<span class="muted">…</span>');
    out.push(n === page ? `<b class="dh-pgnum on" aria-current="page">${n}</b>` : `<a class="dh-pgnum" href="${href(n)}" data-pg="${n}">${n}</a>`);
  });
  const nav = (n, label) => (n >= 1 && n <= pages ? `<a class="btn small" href="${href(n)}" data-pg="${n}">${esc(label)}</a>` : `<span class="btn small" aria-disabled="true">${esc(label)}</span>`);
  return `<nav class="dh-pager" aria-label="${esc(dt('histPage', { p: page, n: pages }))}">${nav(page - 1, dt('prev'))}${out.join('')}${nav(page + 1, dt('next'))}</nav>`;
}
async function pageHistory() {
  const q = new URLSearchParams(location.search);
  const st = { page: Math.max(1, Math.floor(+q.get('page')) || 1), table: q.get('table') || '', author: q.get('author') || '' };
  const facets = await call('GET', '/api/data/v1/changes/facets');
  const filt = (o) => `${o.table ? `&table=${encodeURIComponent(o.table)}` : ''}${o.author ? `&author=${encodeURIComponent(o.author)}` : ''}`;
  root.innerHTML = `<section class="pagehead"><h1>${esc(dt('histTitle'))}</h1><p>${esc(dt('histSub'))}</p><p><a href="/data/review">← ${esc(dt('rvTitle'))}</a></p></section>
    <div class="filters">
      <label>${esc(dt('table'))} <select id="hTbl"><option value="">${esc(dt('histAllTables'))}</option>${facets.tables.map((t) => `<option value="${esc(t.id)}">${esc(tableTitle(t.id))} (${nf0.format(t.n)})</option>`).join('')}</select></label>
      <label>${esc(dt('histAuthor'))} <select id="hAuth"><option value="">${esc(dt('histAllAuthors'))}</option>${facets.authors.map((a) => `<option value="${esc(a.name)}">${esc(a.name)} (${nf0.format(a.n)})</option>`).join('')}</select></label>
    </div><div id="hList"></div>`;
  const go = (o, push = true) => {
    Object.assign(st, o);
    if (push) history.pushState(null, '', histHref(st));
    draw();
  };
  $('hTbl').value = st.table;
  $('hAuth').value = st.author;
  $('hTbl').onchange = () => go({ table: $('hTbl').value, page: 1 });
  $('hAuth').onchange = () => go({ author: $('hAuth').value, page: 1 });
  window.onpopstate = () => {
    const p = new URLSearchParams(location.search);
    if (!p.get('history')) { location.reload(); return; }
    st.page = Math.max(1, Math.floor(+p.get('page')) || 1); st.table = p.get('table') || ''; st.author = p.get('author') || '';
    $('hTbl').value = st.table; $('hAuth').value = st.author;
    draw();
  };
  async function draw() {
    const box = $('hList');
    box.innerHTML = `<p class="muted">${esc(dt('searching'))}</p>`;
    let r;
    try { r = await call('GET', `/api/data/v1/changes/groups?limit=${HIST_PER}&page=${st.page}${filt(st)}`); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
    const href = (n) => histHref({ ...st, page: n });
    const head = `<p class="muted small">${esc(dt('histCount', { c: nf0.format(r.totalChanges), n: nf0.format(r.total) }))}${r.pages > 1 ? `, ${esc(dt('histPage', { p: st.page, n: r.pages }))}` : ''}</p>`;
    if (!r.groups.length) {
      box.innerHTML = r.total ? `<div class="card"><p>${esc(dt('histOut', { n: r.pages }))}</p><p><a class="btn small" href="${href(r.pages)}" data-pg="${r.pages}">${esc(dt('histLast'))}</a></p></div>` : `${head}<p class="muted">${esc(dt('none'))}</p>`;
    } else {
      box.innerHTML = `${head}${pagerHtml(st.page, r.pages, href)}<div class="dh-hgroups">${r.groups.map((g) => {
        const meta = `<b>${esc(dt('histN', { n: nf0.format(g.n) }))}</b>, ${g.tables.map((t) => esc(tableTitle(t))).join(', ')}, ${esc(dt('by', { by: g.authors.map((a) => a.name).join(', ') || '?' }))}
          <span class="muted">, ${esc(dt('histChecked', { rev: g.reviewer || '?', at: when(g.at) }))}</span>`;
        if (g.n === 1) return `<div class="card dh-hgroup"><div class="small">${meta}</div><table class="dh-diff"><tbody>${g.changes.map(changeTr).join('')}</tbody></table></div>`;
        return `<details class="card dh-hgroup" data-key="${esc(g.key)}" data-n="${g.n}"><summary class="small">${meta}</summary><div class="dh-hbody"></div></details>`;
      }).join('')}</div>${pagerHtml(st.page, r.pages, href)}<div id="rvOut"></div>`;
      revertButtons(box, async (fn) => { try { await fn(); draw(); } catch (e) { msg($('rvOut'), false, e.message); } });
      box.querySelectorAll('details[data-key]').forEach((d) => (d.ontoggle = () => { if (d.open && !d.dataset.loaded) { d.dataset.loaded = '1'; groupPage(d, 1); } }));
    }
    box.querySelectorAll('[data-pg]').forEach((a) => (a.onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go({ page: +a.dataset.pg }); window.scrollTo(0, 0); }));
  }
  // Les valeurs d'une validation, 50 par page (la plus récente d'abord), avec les mêmes filtres.
  async function groupPage(d, page) {
    const body = d.querySelector('.dh-hbody');
    body.innerHTML = `<p class="muted small">${esc(dt('searching'))}</p>`;
    try {
      const r = await call('GET', `/api/data/v1/changes?decision=${encodeURIComponent(d.dataset.key)}&limit=50&page=${page}${filt(st)}`);
      body.innerHTML = `<table class="dh-diff"><tbody>${r.changes.map(changeTr).join('')}</tbody></table>${r.pages > 1 ? `<div class="dh-pager">
        <button class="btn small" data-gp="${page - 1}" ${page > 1 ? '' : 'disabled'}>${esc(dt('prev'))}</button><span class="small muted">${esc(dt('of', { a: nf0.format((page - 1) * r.limit + 1), b: nf0.format((page - 1) * r.limit + r.changes.length), n: nf0.format(r.total) }))}</span>
        <button class="btn small" data-gp="${page + 1}" ${page < r.pages ? '' : 'disabled'}>${esc(dt('next'))}</button></div>` : ''}`;
      body.querySelectorAll('[data-gp]').forEach((b) => (b.onclick = () => groupPage(d, +b.dataset.gp)));
      revertButtons(body, async (fn) => { try { await fn(); draw(); } catch (e) { msg($('rvOut'), false, e.message); } });
    } catch (e) { body.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  await draw();
}
// Squelette de chargement : la forme de la page arrive tout de suite, le contenu après les appels à l'API.
// La page pré-remplie par le serveur (dans la même langue) reste affichée à la place.
function skeleton() {
  const q = new URLSearchParams(location.search);
  const bar = (w, h = 14) => `<span class="skel" style="width:${w};height:${h}px"></span>`;
  const cardsk = (n) => `<div class="dx-dtwrap skel-card">${bar('100%', 32)}${Array.from({ length: n }, () => bar('100%', 24)).join('')}</div>`; // lignes de table
  if (q.get('k') && (q.get('id') || q.get('tree'))) {
    return `<div class="skel-wrap">${bar('220px', 12)}<section class="dx-ehead"><span class="skel skel-big"></span><div class="dx-etitle">${bar('120px', 12)}${bar('340px', 34)}${bar('220px', 12)}</div></section>
      <div class="dx-cols"><div class="dx-main"><section class="card">${bar('140px', 18)}${bar('100%')}${bar('92%')}${bar('80%')}${bar('86%')}</section><section class="card">${bar('160px', 18)}${bar('100%', 120)}</section></div>
      <aside class="dx-side"><section class="card">${bar('90px', 16)}${bar('100%')}${bar('70%')}${bar('85%')}</section></aside></div></div>`;
  }
  if (q.get('k')) return `<div class="skel-wrap">${bar('160px', 12)}<section class="pagehead">${bar('260px', 34)}${bar('60%')}</section>${bar('100%', 40)}${cardsk(12)}</div>`;
  return `<div class="skel-wrap"><section class="dx-home">${bar('420px', 34)}${bar('70%')}${bar('40%', 12)}${bar('720px', 44)}</section>${cardsk(9)}</div>`;
}
// La page que demande l'adresse.
// Menu de gauche (data-lists.js) : sur l'accueil et toutes les pages d'un genre (?k=). Il reste en place d'une page à l'autre.
let NAVD = null;
async function navShow(cur) {
  const box = $('dxNav');
  const shell = box.parentNode;
  box.hidden = !cur;
  shell.classList.toggle('has-nav', !!cur);
  if (!cur) return;
  if (!NAVD) { try { NAVD = await callRaw('GET', withLang('/api/datahub/nav')); } catch { return; } if (!shell.classList.contains('has-nav')) return; }
  if (box.dataset.lang !== API_LANG) {
    box.dataset.lang = API_LANG;
    box.innerHTML = DataLists.menu(NAVD, cur, { locale: LOCALE, lang: LANG });
  } else DataLists.mark(box, NAVD, cur);
  // Menu plus haut que l'écran : l'entrée de la page y est visible.
  const a = box.querySelector('[aria-current]');
  if (a && box.scrollHeight > box.clientHeight) {
    const r = a.getBoundingClientRect(); const b = box.getBoundingClientRect();
    if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 2;
  }
}
$('dxNav').addEventListener('click', (e) => {
  const b = e.target.closest('.dl-navbtn');
  const open = b ? !$('dxNav').classList.contains('open') : false;
  if (!b && !e.target.closest('a')) return;
  $('dxNav').classList.toggle('open', open);
  $('dxNav').querySelector('.dl-navbtn').setAttribute('aria-expanded', String(open));
});
async function route() {
  const q = new URLSearchParams(location.search);
  const k = q.get('k');
  const t = q.get('t');
  navShow(k && KINDS.some((x) => x.id === k) ? { kind: k, cat: q.get('cat'), type: q.get('type'), id: q.get('id') } : !k && !t ? {} : null);
  if (k && KINDS.some((x) => x.id === k)) {
    if (q.get('id')) await pageEntity(k, q.get('id'));
    else if (k === 'hero-trait' && q.get('tree')) await pageTree(q.get('tree'));
    else if (k === 'hero-trait' && q.get('hero')) await pageHero(q.get('hero'));
    else if (k === 'hero-trait' && !q.get('missing') && !q.get('tr')) await pageHeroes(q.get('q') || '');
    else if (k === 'talent' && q.get('tree')) await pageTalentTree(q.get('tree'));
    else if (k === 'talent' && !q.get('all') && !q.get('type') && !q.get('tag') && !q.get('missing') && !q.get('tr')) await pageTalents(q.get('q') || '');
    else { for (const x of ['q', 'cat', 'slot', 'type', 'pos', 'tag', 'missing', 'tr']) bst[x] = q.get(x) || ''; await pageBrowse(k); }
  } else if (t && (IDX.planned || []).some((x) => x.id === t)) pagePlanned(t);
  else if (t && IDX.tables.some((x) => x.id === t)) await (q.get('r') ? pageRow(t, q.get('r')) : pageTable(t));
  else await pageHome();
}
const showError = (e) => { root.innerHTML = `<div class="card"><p class="muted">${esc(e.message)}</p><p><a href="/data">${esc(dt('back'))}</a></p></div>`; };

// Défilement de chaque entrée de l'historique (history.state.k), gardé pour l'onglet : Précédent revient au même endroit.
let POS = {};
try { POS = JSON.parse(sessionStorage.getItem('tlic.dataPos') || '{}') || {}; } catch { POS = {}; }
let KEY = (history.state && history.state.k) || ''; // entrée affichée
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const keepPos = () => {
  if (!KEY) return;
  POS[KEY] = Math.round(scrollY);
  const ks = Object.keys(POS);
  if (ks.length > 100) for (const x of ks.slice(0, ks.length - 100)) delete POS[x];
  try { sessionStorage.setItem('tlic.dataPos', JSON.stringify(POS)); } catch { /* stockage refusé */ }
};
const toHash = () => {
  let el = null;
  try { el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* ancre illisible */ }
  if (el && el.tagName === 'DETAILS') el.open = true;
  if (el) el.scrollIntoView({ block: 'start' });
  return !!el;
};
// go : ouvre une adresse /data. replace : à la place de l'entrée actuelle (fiche fondue dans une autre page).
function go(url, { replace = false } = {}) {
  if (!replace) keepPos();
  if (!replace || !KEY) KEY = newKey();
  history[replace ? 'replaceState' : 'pushState']({ k: KEY }, '', url);
  return show(null);
}
async function show(y) {
  const n = ++NAV;
  FRESH = true;
  CUR = location.pathname + location.search;
  backBar();
  closeDrawer();
  const tip = document.getElementById('hxTip');
  if (tip) tip.style.display = 'none';
  // Le temps de charger, l'ancienne page reste visible mais ne répond plus (ses réglages changeraient l'adresse).
  root.inert = true;
  root.setAttribute('aria-busy', 'true');
  Object.assign(bst, { offset: 0, moreTags: false, sort: { key: '', dir: 1 } });
  Object.assign(tst, { q: '', changed: false, offset: 0, sort: { key: '', dir: 1 } });
  if (pageAc) pageAc.abort();
  const title = document.title;
  // La fiche quittée reste lisible par sa page jusqu'au rendu : ENT et PAGE sont vidés par la page suivante.
  const oldEnt = ENT;
  const oldPage = PAGE;
  try { await route(); } catch (e) { if (n !== NAV) return; showError(e); }
  if (n !== NAV) return;
  if (ENT === oldEnt) ENT = null;
  if (PAGE === oldPage) PAGE = { tbl: null, r: null };
  root.inert = false;
  root.removeAttribute('aria-busy');
  if (document.title === title) {
    const h1 = root.querySelector('h1');
    document.title = location.search && h1 ? `${h1.textContent.trim()} — TLI Companion` : `TLI Companion — ${dt('title')}`;
  }
  root.focus({ preventScroll: true });
  if (y != null) window.scrollTo(0, y);
  else if (!toHash()) window.scrollTo(0, 0);
}
function startNav() {
  history.scrollRestoration = 'manual';
  if (!KEY) { KEY = newKey(); history.replaceState({ k: KEY }, '', location.href); }
  root.tabIndex = -1;
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.getAttribute('href')[0] === '#') return;
    // Hors du contenu (menu, recherche du site), avec le bouton « Revenir au build » : page rechargée, il disparaît.
    if (!root.contains(a) && document.querySelector('.dx-backbar')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname !== '/data') return;
    e.preventDefault();
    if (u.pathname + u.search === CUR && u.hash) { if (u.hash !== location.hash) { keepPos(); KEY = newKey(); history.pushState({ k: KEY }, '', u.href); } toHash(); return; }
    go(u.href, { replace: u.href === location.href });
  });
  window.addEventListener('popstate', () => {
    keepPos();
    const same = location.pathname + location.search === CUR;
    if (history.state && history.state.k) KEY = history.state.k;
    else { KEY = newKey(); history.replaceState({ k: KEY }, '', location.href); } // ancre suivie par le navigateur
    const y = POS[KEY];
    if (!same) { show(y ?? null); return; }
    if (y != null) window.scrollTo(0, y); else if (!toHash()) window.scrollTo(0, 0);
  });
  window.addEventListener('pagehide', keepPos);
}

setTop();
{
  const ssr = root.querySelector('.dx-ssr');
  if (!ssr || ssr.dataset.lang !== API_LANG) root.innerHTML = skeleton();
}
(async () => {
  try { ME = await call('GET', '/api/datahub/me'); } catch { /* hors ligne : lecture seule */ }
  try {
    IDX = await call('GET', withLang('/api/data/v1'));
    if (REVIEW) return await pageReview();
    KINDS = (await call('GET', withLang('/api/data/v1/entities'))).kinds;
    const y = KEY ? POS[KEY] : null; // page rechargée, ou retour depuis une autre page du site
    startNav();
    const n = NAV;
    await route();
    if (n !== NAV) return;
    if (y) window.scrollTo(0, y); else toHash();
  } catch (e) { showError(e); }
})();
