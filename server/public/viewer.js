// Visionneuse de builds (façon pobb.in) : un code TOB1 (TorchOfBuilding, TOB, tli-dps-calc) collé sur /v, ou un lien
// court /b/<id>, affiché en entier : en-tête (héros, niveau, compétence, DPS), équipement, compétences, traits et
// mémoires, talents, tablettes de Divinité sur leur plateau, pactes, suivant, configuration, variantes (loadouts).
// En haut à droite : le code TOB1 à copier pour l'importer ailleurs, « Partager » (lien court, côté serveur :
// buildView.js) et, sur un lien court, « Rendre ce build public » (liste /b, pbuilds.js). Le code est décodé ici (DecompressionStream), rien n'est calculé : le DPS est celui que le build porte.
// Format : build-format.md de TorchOfBuilding ; tablettes : leurs règles de placement (slate-placement.md), comme
// dans notre bibliothèque tob1 (MIT).
'use strict';

// Bouton « Ouvrir dans TorchOfBuilding » (comme « Open in PoB » sur pobb.in) : lien torchofbuilding://import/<id>,
// l'appli lit https://tlicompanion.com/b/<id>.tob1. Allumé avant la sortie de la version de TorchOfBuilding qui le gère
// (à la demande de l'utilisateur). Forme id seulement : les liens longs sont coupés par Windows.
const TOB_OPEN = true;
// Version minimale de TorchOfBuilding qui gère le lien (à remplir avec celle annoncée par Gdefiled), lancée au moins une fois.
const TOB_OPEN_MIN = '0.11.0';
// Où télécharger TorchOfBuilding (le planificateur de build de Gdefiled, gratuit, Windows) pour faire son build.
const TOB_DL = 'https://github.com/tlidpscalc/TorchOfBuilding/releases';
// Icônes de l'interface : SVG en trait de 1,8 px (docs/design/tokens.md, règle 7), pas d'emoji.
const BI_PATHS = {
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const bi = (k) => `<svg class="bi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BI_PATHS[k]}</svg>`;

const VS = {
  en: {
    publish: 'Make this build public', pubTitle: 'Make this build public', isPublic: 'Public build', seeList: 'See the public builds', pubConfirm: 'Make it public', cancel: 'Cancel', unpublish: 'Make private', unpubConfirm: 'Make this build private? It leaves the public list; the link keeps working.', pubErr: 'Could not make it public', pubOnlyAuthor: 'Only the author of this link can make it public.', pubTop: 'Share this build with everyone', pubTopText: 'Right now, only people with the link can see it. Make it public to add it to the Builds list.', pubLater: 'Not now', pubCopy: 'Someone has already shared this exact build. Only publish it if you made it: you will get your own link.', pubTwin: 'This build is already public, published by another player.', rename: 'Rename', upd: 'Update this build', updTitle: 'Paste the new TOB1 code', updNote: 'What changed? (optional)', updHint: 'The link stays the same. Everyone who has it can also see the older versions.', updGo: 'Save this version', updErr: 'Could not update the build', updSame: 'This is already the current version.', updFull: 'This build has 50 versions, the maximum. Delete an old one first.', snaps: 'Snapshots', snapUpd: 'Updates of this link', snapCur: 'Current build', snapN: 'Snapshot {n}', snapOld: 'You are looking at the snapshot “{n}”.', snapBack: 'See the current build', snapFirst: 'First snapshot', snapBad: 'This snapshot could not be read.', snapInfo: 'Snapshots: {n}', versions: 'Versions', verN: 'Version {n}', verCur: 'current', verInfo: 'Version {n}, updated {d}', verOld: 'You are looking at version {n}, from {d}.', verBack: 'See the current version', verFirst: 'First version', verNone: 'Nothing visible changed', verStats: 'New stats', verSup: 'New supports', verMod: 'changed', verShown: 'shown', verSee: 'View', verDel: 'Delete', verDelQ: 'Delete version {n}? This cannot be undone.', verDelErr: 'Could not delete this version', nameF: 'Build name', save: 'Save', renErr: 'Could not rename the build',
    pubWarnIn: 'It will appear in the public Builds list under your account name ({n}). You can make it private again at any time, from this page.', pubLogin: 'Log in to make this build public: public builds are tied to an account, which can make them private again.', login: 'Log in',
    pasteTitle: 'Build viewer', pasteSub: 'Paste a TOB1 build code (TorchOfBuilding, tli-dps-calc) to see the whole build. You get a short link to share right away.',
    pastePh: 'TOB1:… or https://tlicompanion.com/b/…', view: 'View the build', bad: 'This is not a TOB1 build code', badWhy: { 'not-tob1': 'it must start with “TOB1:”', 'too-long': 'it is longer than 256K characters', 'bad-base64': 'it has characters a TOB1 code never has', 'too-short': 'it is too short', 'too-large': 'the build is too large', 'bad-zlib': 'it is cut or damaged', 'bad-json': 'it is damaged', 'not-object': 'it holds no build', 'not-a-build': 'it holds no build' },
    loading: 'Loading the build…', notFound: 'This build link does not exist (or was removed).', tobOnly: 'This build was shared from the TOB planner, which is not open to everyone yet: it can only be opened there.', loadErr: 'Could not load the build',
    code: 'TOB1 code', raw: 'Raw TOB1', rawTip: 'Only the TOB1 code, as plain text (for “Import from link” in other tools)', copy: 'Copy', copied: 'Copied!', tobTitle: 'No build code yet?', tobText: 'Make your build in TorchOfBuilding, the free build planner for Torchlight: Infinite (Windows, no install: unzip and run). Then use Import / Share › Copy share code and paste it here.', tobDl: 'Download TorchOfBuilding', openTob: 'Open in TorchOfBuilding', openTobMin: 'Needs TorchOfBuilding {v}+, started once', openTobTip: 'Opens the build in the TorchOfBuilding app (installed, recent version)', importHint: 'Import it in TOB, TorchOfBuilding or tli-dps-calc.',
    share: 'Share', shareTitle: 'Share this build', titleF: 'Title (optional)', authorF: 'Author (optional)', makeLink: 'Create the link', link: 'Link', copyLink: 'Copy the link', remove: 'Remove this link', removeConfirm: 'Remove this link? It will stop working for everyone.', removed: 'Link removed.', shareErr: 'Could not share', sharePrivacy: 'The code, the title and the author are stored on tlicompanion.com and readable by anyone with the link. If you are logged in, your account is also noted (never shown): only it can make the build public.',
    newBuild: 'Another code', lv: 'Lv {n}', by: 'by {a}', dps: 'DPS', dpsFrom: 'recorded in the build', dpsTob: 'calculated by TorchOfBuilding {v}', dpsMain: 'main skill alone: {n}', noDps: 'no DPS in this build', mainSkill: 'Main skill',
    loadout: 'Loadout', warnLen: 'This code declares a wrong length: TorchOfBuilding’s next version may refuse it.',
    gear: 'Gear', spare: 'Spare gear ({n})', empty: 'empty', skills: 'Skills', active: 'Active skills', passive: 'Passive skills', off: 'off', grantedBy: 'granted by {x}', supports: 'Supports',
    dxOpen: 'Open in game data', skActiveOne: 'Active Skill', skPassiveOne: 'Passive', locked: 'Locked', supOpen: 'Open the support page', memBase: 'Base stat', memFixed: 'Fixed affixes', memRandom: 'Random affixes', memRevival: 'Memory revival', skDetails: 'Details', skOpen: 'Open the skill page', skNoDesc: 'No description yet.', tierN: 'tier {n}', skAtLv: 'Values at level {n}', skAtMax: 'Values at level {n}: our data stops there', skEnOnly: '',
    hero: 'Hero', traits: 'Hero traits', memories: 'Hero memories', spareMem: 'Spare memories ({n})', rarity: ['Normal', 'Magic', 'Rare', 'Epic', 'Ultimate'],
    talents: 'Talents', page: ['God', 'Profession', 'Profession', 'Profession'], points: '{n} points', cores: 'Core talents', prism: 'Prism', inverse: 'Inverse Image', emptyPage: 'empty page', coreAdd: 'Added to the core talent', coreRep: 'Replaces the core talent', coreNone: 'No core talent picked on this page: the base effect does nothing', coreOn: 'Applies to the core talent: {c}', prismAdd: 'Added by the prism', prismRep: 'Replaced by the prism',
    slates: 'Divinity slates', spareSlates: 'In the inventory ({n})', pacts: 'Pactspirits', follower: 'Follower', innate: 'Innate', playerLines: 'Gives the player', config: 'Configuration',
    enemy: 'Enemy', res: 'Resistance', armorP: 'Physical armor', armorNP: 'Non-physical armor', flagsOn: 'On', flagsOff: 'Forced off', vars: 'Values', extra: 'Extra modifiers', notes: 'Notes', dummy: 'Dummy runs',
    none: 'nothing', lines: '{n} lines', level: 'level {n}', active10: '{n}/10 active', corroded: 'Corroded', lvl: { B: 'Basic craft affix', A: 'Advanced craft affix', U: 'Ultimate craft affix' }, corrLegend: 'corroded mod', viewGame: 'In-game view', viewList: 'List view', gearHint: 'Hover an item to see it; click to pin it.', summary: 'Summary', sumHero: 'Hero', sumLevel: 'Level', sumLegs: 'Legendaries worn', sumCorr: 'Corroded mods', sumEnemy: 'Enemy (config)', sumFlags: 'Conditions on', sumLoadout: 'Loadout', sec: { base: 'Base', prefix: 'Prefixes', suffix: 'Suffixes', legendary: 'Legendary affixes', tower: 'Tower Sequence', blend: 'Blending', mutation: 'Mutation', organ: 'Organ' },
  },
  fr: {
    publish: 'Rendre ce build public', pubTitle: 'Rendre ce build public', isPublic: 'Build public', seeList: 'Voir les builds publics', pubConfirm: 'Le rendre public', cancel: 'Annuler', unpublish: 'Rendre privé', unpubConfirm: 'Rendre ce build privé ? Il quitte la liste publique ; le lien marche toujours.', pubErr: 'Impossible de le rendre public', pubOnlyAuthor: 'Seul l’auteur de ce lien peut le rendre public.', pubTop: 'Partager ce build avec tout le monde', pubTopText: 'Pour l’instant, seuls ceux qui ont le lien peuvent le voir. Rends-le public pour l’ajouter à la liste des builds.', pubLater: 'Pas maintenant', pubCopy: 'Quelqu’un a déjà partagé exactement ce build. Publie-le seulement si c’est le tien : tu auras ton propre lien.', pubTwin: 'Ce build est déjà public, publié par un autre joueur.', rename: 'Renommer', upd: 'Mettre à jour ce build', updTitle: 'Colle le nouveau code TOB1', updNote: 'Qu’est-ce qui change ? (facultatif)', updHint: 'Le lien reste le même. Tous ceux qui l’ont peuvent aussi voir les anciennes versions.', updGo: 'Enregistrer cette version', updErr: 'Impossible de mettre à jour le build', updSame: 'C’est déjà la version actuelle.', updFull: 'Ce build a 50 versions, le maximum. Supprimes-en une ancienne d’abord.', snaps: 'Snapshots', snapUpd: 'Mises à jour de ce lien', snapCur: 'Build actuel', snapN: 'Snapshot {n}', snapOld: 'Tu regardes le snapshot « {n} ».', snapBack: 'Voir le build actuel', snapFirst: 'Premier snapshot', snapBad: 'Impossible de lire ce snapshot.', snapInfo: 'Snapshots : {n}', versions: 'Versions', verN: 'Version {n}', verCur: 'actuelle', verInfo: 'Version {n}, mise à jour le {d}', verOld: 'Tu regardes la version {n}, du {d}.', verBack: 'Voir la version actuelle', verFirst: 'Première version', verNone: 'Aucun changement visible', verStats: 'Nouvelles stats', verSup: 'Nouveaux soutiens', verMod: 'modifié', verShown: 'affichée', verSee: 'Voir', verDel: 'Supprimer', verDelQ: 'Supprimer la version {n} ? C’est définitif.', verDelErr: 'Impossible de supprimer cette version', nameF: 'Nom du build', save: 'Enregistrer', renErr: 'Impossible de renommer le build',
    pubWarnIn: 'Il apparaîtra dans la liste publique des builds sous le nom de ton compte ({n}). Tu pourras le rendre privé à tout moment, depuis cette page.', pubLogin: 'Connecte-toi pour rendre ce build public : un build public est lié à un compte, qui peut le rendre privé.', login: 'Se connecter',
    pasteTitle: 'Visionneuse de builds', pasteSub: 'Colle un code de build TOB1 (TorchOfBuilding, tli-dps-calc) pour voir tout le build. Tu obtiens tout de suite un lien court à partager.',
    pastePh: 'TOB1:… ou https://tlicompanion.com/b/…', view: 'Voir le build', bad: "Ce n'est pas un code de build TOB1", badWhy: { 'not-tob1': 'il doit commencer par « TOB1: »', 'too-long': 'il dépasse 256K caractères', 'bad-base64': "il contient des caractères qu'un code TOB1 n'a jamais", 'too-short': 'il est trop court', 'too-large': 'le build est trop gros', 'bad-zlib': 'il est coupé ou abîmé', 'bad-json': 'il est abîmé', 'not-object': 'il ne contient pas de build', 'not-a-build': 'il ne contient pas de build' },
    loading: 'Chargement du build…', notFound: "Ce lien de build n'existe pas (ou a été retiré).", tobOnly: "Ce build a été partagé depuis le planificateur TOB, qui n'est pas encore ouvert à tous : il ne s'ouvre que là-bas.", loadErr: 'Impossible de charger le build',
    code: 'Code TOB1', raw: 'TOB1 brut', rawTip: 'Seulement le code TOB1, en texte brut (pour « Importer depuis un lien » dans les autres outils)', copy: 'Copier', copied: 'Copié !', tobTitle: 'Pas encore de code de build ?', tobText: "Fais ton build dans TorchOfBuilding, le planificateur de build gratuit pour Torchlight: Infinite (Windows, sans installation : tu décompresses et tu lances). Ensuite Import / Share › Copy share code, et colle le code ici.", tobDl: 'Télécharger TorchOfBuilding', openTob: 'Ouvrir dans TorchOfBuilding', openTobMin: 'Nécessite TorchOfBuilding {v}+, lancé une fois', openTobTip: "Ouvre le build dans l'appli TorchOfBuilding (installée, version récente)", importHint: "À importer dans le TOB, TorchOfBuilding ou tli-dps-calc.",
    share: 'Partager', shareTitle: 'Partager ce build', titleF: 'Titre (facultatif)', authorF: 'Auteur (facultatif)', makeLink: 'Créer le lien', link: 'Lien', copyLink: 'Copier le lien', remove: 'Retirer ce lien', removeConfirm: 'Retirer ce lien ? Il ne marchera plus pour personne.', removed: 'Lien retiré.', shareErr: 'Partage impossible', sharePrivacy: "Le code, le titre et l'auteur sont gardés sur tlicompanion.com et lisibles par toute personne qui a le lien. Si tu es connecté, ton compte est aussi noté (jamais affiché) : lui seul pourra rendre ce build public.",
    newBuild: 'Un autre code', lv: 'Niv. {n}', by: 'par {a}', dps: 'DPS', dpsFrom: 'enregistré dans le build', dpsTob: 'calculé par TorchOfBuilding {v}', dpsMain: 'compétence principale seule : {n}', noDps: 'pas de DPS dans ce build', mainSkill: 'Compétence principale',
    loadout: 'Variante', warnLen: 'Ce code annonce une mauvaise longueur : la prochaine version de TorchOfBuilding pourrait le refuser.',
    gear: 'Équipement', spare: 'Équipement de rechange ({n})', empty: 'vide', skills: 'Compétences', active: 'Compétences actives', passive: 'Compétences passives', off: 'désactivée', grantedBy: 'donnée par {x}', supports: 'Soutiens',
    dxOpen: 'Ouvrir dans les données du jeu', skActiveOne: 'Compétence active', skPassiveOne: 'Passive', locked: 'Verrouillé', supOpen: 'Ouvrir la fiche du soutien', memBase: 'Stat de base', memFixed: 'Affixes fixes', memRandom: 'Affixes aléatoires', memRevival: 'Renaissance de la mémoire', skDetails: 'Détails', skOpen: 'Ouvrir la fiche de la compétence', skNoDesc: 'Pas encore de description.', tierN: 'palier {n}', skAtLv: 'Valeurs au niveau {n}', skAtMax: 'Valeurs au niveau {n} : nos données s’arrêtent là', skEnOnly: 'Texte du jeu en anglais pour l’instant.',
    hero: 'Héros', traits: 'Traits du héros', memories: 'Mémoires du héros', spareMem: 'Mémoires de rechange ({n})', rarity: ['Normale', 'Magique', 'Rare', 'Épique', 'Ultime'],
    talents: 'Talents', page: ['Dieu', 'Profession', 'Profession', 'Profession'], points: '{n} points', cores: 'Talents de base', prism: 'Prisme', inverse: 'Image inversée', emptyPage: 'page vide', coreAdd: 'Ajouté au talent principal', coreRep: 'Remplace le talent principal', coreNone: 'Aucun talent principal choisi sur cette page : l’effet de base ne fait rien', coreOn: 'S’applique au talent principal : {c}', prismAdd: 'Ajouté par le prisme', prismRep: 'Remplacé par le prisme',
    slates: 'Tablettes de Divinité', spareSlates: "Dans l'inventaire ({n})", pacts: 'Pactes', follower: 'Suivant', innate: 'Inné', playerLines: 'Donne au joueur', config: 'Configuration',
    enemy: 'Ennemi', res: 'Résistance', armorP: 'Armure physique', armorNP: 'Armure non physique', flagsOn: 'Activés', flagsOff: 'Forcés à non', vars: 'Valeurs', extra: 'Modificateurs en plus', notes: 'Notes', dummy: 'Essais sur mannequin',
    none: 'rien', lines: '{n} lignes', level: 'niveau {n}', active10: '{n}/10 actifs', corroded: 'Corrodé', lvl: { B: 'Affixe de craft basique (Basic)', A: 'Affixe de craft avancé (Advanced)', U: 'Affixe de craft ultime (Ultimate)' }, corrLegend: 'mod corrodé', viewGame: 'Vue jeu', viewList: 'Vue liste', gearHint: 'Survole un objet pour le voir ; clique pour le garder affiché.', summary: 'Résumé', sumHero: 'Héros', sumLevel: 'Niveau', sumLegs: 'Légendaires portés', sumCorr: 'Mods corrodés', sumEnemy: 'Ennemi (config)', sumFlags: 'Conditions actives', sumLoadout: 'Variante', sec: { base: 'Base', prefix: 'Préfixes', suffix: 'Suffixes', legendary: 'Affixes légendaires', tower: 'Séquence de la Tour', blend: 'Mélange', mutation: 'Mutation', organ: 'Organe' },
  },
  ru: {
    publish: 'Сделать билд публичным', pubTitle: 'Сделать билд публичным', isPublic: 'Публичный билд', seeList: 'Публичные билды', pubConfirm: 'Сделать публичным', cancel: 'Отмена', unpublish: 'Сделать приватным', unpubConfirm: 'Сделать билд приватным? Он исчезнет из публичного списка; ссылка продолжит работать.', pubErr: 'Не удалось сделать публичным', pubOnlyAuthor: 'Только автор этой ссылки может сделать её публичной.', pubTop: 'Покажите билд всем', pubTopText: 'Сейчас его видят только те, у кого есть ссылка. Сделайте его публичным, чтобы он появился в списке билдов.', pubLater: 'Не сейчас', pubCopy: 'Кто-то уже поделился точно таким же билдом. Публикуйте его, только если он ваш: вы получите свою ссылку.', pubTwin: 'Этот билд уже опубликован другим игроком.', rename: 'Переименовать', upd: 'Обновить билд', updTitle: 'Вставьте новый код TOB1', updNote: 'Что изменилось? (необязательно)', updHint: 'Ссылка останется прежней. Все, у кого она есть, увидят и старые версии.', updGo: 'Сохранить версию', updErr: 'Не удалось обновить билд', updSame: 'Это уже текущая версия.', updFull: 'У билда 50 версий, это максимум. Сначала удалите одну из старых.', snaps: 'Снимки билда', snapUpd: 'Обновления ссылки', snapCur: 'Текущий билд', snapN: 'Снимок {n}', snapOld: 'Вы смотрите снимок «{n}».', snapBack: 'Открыть текущий билд', snapFirst: 'Первый снимок', snapBad: 'Не удалось прочитать этот снимок.', snapInfo: 'Снимки билда: {n}', versions: 'Версии', verN: 'Версия {n}', verCur: 'текущая', verInfo: 'Версия {n}, обновлено {d}', verOld: 'Вы смотрите версию {n} от {d}.', verBack: 'Открыть текущую версию', verFirst: 'Первая версия', verNone: 'Видимых изменений нет', verStats: 'Новые свойства', verSup: 'Новые камни поддержки', verMod: 'изменено', verShown: 'открыта', verSee: 'Открыть', verDel: 'Удалить', verDelQ: 'Удалить версию {n}? Это нельзя отменить.', verDelErr: 'Не удалось удалить версию', nameF: 'Название билда', save: 'Сохранить', renErr: 'Не удалось переименовать билд',
    pubWarnIn: 'Он появится в списке публичных билдов под именем вашего аккаунта ({n}). Вы сможете сделать его приватным в любой момент на этой странице.', pubLogin: 'Войдите, чтобы сделать билд публичным: публичный билд привязан к аккаунту, который может снова сделать его приватным.', login: 'Войти',
    pasteTitle: 'Просмотр билдов', pasteSub: 'Вставьте код билда TOB1 (TorchOfBuilding, tli-dps-calc), чтобы увидеть весь билд. Короткая ссылка для обмена создаётся сразу.',
    pastePh: 'TOB1:eJy…', view: 'Показать билд', bad: 'Это не код билда TOB1', badWhy: { 'not-tob1': 'он должен начинаться с «TOB1:»', 'too-long': 'он длиннее 256K символов', 'bad-base64': 'в нём есть символы, которых не бывает в коде TOB1', 'too-short': 'он слишком короткий', 'too-large': 'билд слишком большой', 'bad-zlib': 'он обрезан или повреждён', 'bad-json': 'он повреждён', 'not-object': 'в нём нет билда', 'not-a-build': 'в нём нет билда' },
    loading: 'Загрузка билда…', notFound: 'Такой ссылки на билд нет (или она удалена).', tobOnly: 'Этот билд опубликован из планировщика TOB, который пока открыт не всем: открыть его можно только там.', loadErr: 'Не удалось загрузить билд',
    code: 'Код TOB1', tobTitle: 'Ещё нет кода билда?', tobText: 'Соберите билд в TorchOfBuilding — бесплатном планировщике билдов для Torchlight: Infinite (Windows, без установки: распакуйте и запустите). Затем Import / Share › Copy share code и вставьте код сюда.', tobDl: 'Скачать TorchOfBuilding', openTob: 'Открыть в TorchOfBuilding', openTobMin: 'Нужен TorchOfBuilding {v}+, запущенный хотя бы раз', openTobTip: 'Открывает билд в приложении TorchOfBuilding (установленном, свежей версии)', raw: 'TOB1 текстом', rawTip: 'Только код TOB1 обычным текстом (для «Импорта по ссылке» в других инструментах)', copy: 'Копировать', copied: 'Скопировано!', importHint: 'Импортируйте его в TOB, TorchOfBuilding или tli-dps-calc.',
    share: 'Поделиться', shareTitle: 'Поделиться билдом', titleF: 'Название (необязательно)', authorF: 'Автор (необязательно)', makeLink: 'Создать ссылку', link: 'Ссылка', copyLink: 'Копировать ссылку', remove: 'Удалить ссылку', removeConfirm: 'Удалить ссылку? Она перестанет работать для всех.', removed: 'Ссылка удалена.', shareErr: 'Не удалось поделиться', sharePrivacy: 'Код, название и автор хранятся на tlicompanion.com и видны всем, у кого есть ссылка. Если вы вошли в аккаунт, он тоже сохраняется (не показывается): только он сможет сделать билд публичным.',
    newBuild: 'Другой код', lv: 'Ур. {n}', by: 'автор: {a}', dps: 'DPS', dpsFrom: 'записан в билде', dpsTob: 'рассчитано TorchOfBuilding {v}', dpsMain: 'только основное умение: {n}', noDps: 'в билде нет DPS', mainSkill: 'Основное умение',
    loadout: 'Вариант', warnLen: 'В коде указана неверная длина: следующая версия TorchOfBuilding может его отклонить.',
    gear: 'Снаряжение', spare: 'Запасное снаряжение ({n})', empty: 'пусто', skills: 'Умения', active: 'Активные умения', passive: 'Пассивные умения', off: 'выкл.', grantedBy: 'даёт {x}', supports: 'Поддержки',
    dxOpen: 'Открыть в данных игры', skActiveOne: 'Активное умение', skPassiveOne: 'Пассивное', locked: 'Закрыто', supOpen: 'Открыть страницу поддержки', memBase: 'Базовый стат', memFixed: 'Фиксированные аффиксы', memRandom: 'Случайные аффиксы', memRevival: 'Возрождение воспоминания', skDetails: 'Подробнее', skOpen: 'Открыть страницу умения', skNoDesc: 'Описания пока нет.', tierN: 'ступень {n}', skAtLv: 'Значения на уровне {n}', skAtMax: 'Значения на уровне {n}: дальше данных нет', skEnOnly: 'Текст игры пока только на английском.',
    hero: 'Герой', traits: 'Черты героя', memories: 'Воспоминания героя', spareMem: 'Запасные воспоминания ({n})', rarity: ['Обычное', 'Магическое', 'Редкое', 'Эпическое', 'Предельное'],
    talents: 'Таланты', page: ['Бог', 'Профессия', 'Профессия', 'Профессия'], points: '{n} очков', cores: 'Ключевые таланты', prism: 'Призма', inverse: 'Обратный образ', emptyPage: 'пустая страница', coreAdd: 'Добавляется к ключевому таланту', coreRep: 'Заменяет ключевой талант', coreNone: 'На странице не выбран ключевой талант: базовый эффект не действует', coreOn: 'Действует на ключевой талант: {c}', prismAdd: 'Добавлено призмой', prismRep: 'Заменено призмой',
    slates: 'Скрижали божества', spareSlates: 'В инвентаре ({n})', pacts: 'Пакты', follower: 'Последователь', innate: 'Врождённое', playerLines: 'Даёт игроку', config: 'Настройки',
    enemy: 'Враг', res: 'Сопротивление', armorP: 'Физическая броня', armorNP: 'Нефизическая броня', flagsOn: 'Включено', flagsOff: 'Принудительно выкл.', vars: 'Значения', extra: 'Доп. модификаторы', notes: 'Заметки', dummy: 'Тесты на манекене',
    none: 'ничего', lines: '{n} строк', level: 'уровень {n}', active10: 'активно {n}/10', corroded: 'Коррозия', lvl: { B: 'Базовый аффикс крафта (Basic)', A: 'Продвинутый аффикс крафта (Advanced)', U: 'Высший аффикс крафта (Ultimate)' }, corrLegend: 'аффикс с коррозией', viewGame: 'Как в игре', viewList: 'Списком', gearHint: 'Наведите на предмет, чтобы увидеть его; щёлкните, чтобы закрепить.', summary: 'Сводка', sumHero: 'Герой', sumLevel: 'Уровень', sumLegs: 'Легендарные предметы', sumCorr: 'Аффиксы с коррозией', sumEnemy: 'Враг (настройки)', sumFlags: 'Включённые условия', sumLoadout: 'Вариант', sec: { base: 'Основа', prefix: 'Префиксы', suffix: 'Суффиксы', legendary: 'Легендарные аффиксы', tower: 'Последовательность башни', blend: 'Смешение', mutation: 'Мутация', organ: 'Орган' },
  },
  zh: {
    publish: '公开此构筑', pubTitle: '公开此构筑', isPublic: '公开构筑', seeList: '查看公开构筑', pubConfirm: '设为公开', cancel: '取消', unpublish: '设为私密', unpubConfirm: '将此构筑设为私密？它会离开公开列表；链接仍然有效。', pubErr: '无法公开', pubOnlyAuthor: '只有此链接的作者可以将其公开。', pubTop: '与所有人分享此构筑', pubTopText: '目前只有拿到链接的人才能看到。公开后会加入构筑列表。', pubLater: '暂时不要', pubCopy: '已有人分享过完全相同的构筑。只有当它是你自己的构筑时才公开：你会得到自己的链接。', pubTwin: '此构筑已由其他玩家公开。', rename: '重命名', upd: '更新此构筑', updTitle: '粘贴新的 TOB1 代码', updNote: '有哪些改动？（可选）', updHint: '链接保持不变。拿到链接的人也能查看旧版本。', updGo: '保存此版本', updErr: '无法更新构筑', updSame: '这已经是当前版本。', updFull: '此构筑已有 50 个版本，达到上限。请先删除一个旧版本。', snaps: '构筑快照', snapUpd: '此链接的更新', snapCur: '当前构筑', snapN: '快照 {n}', snapOld: '你正在查看快照“{n}”。', snapBack: '查看当前构筑', snapFirst: '首个快照', snapBad: '无法读取此快照。', snapInfo: '构筑快照：{n}', versions: '版本', verN: '版本 {n}', verCur: '当前', verInfo: '版本 {n}，更新于 {d}', verOld: '你正在查看 {d} 的版本 {n}。', verBack: '查看当前版本', verFirst: '首个版本', verNone: '没有可见的改动', verStats: '属性有变', verSup: '辅助有变', verMod: '有改动', verShown: '正在查看', verSee: '查看', verDel: '删除', verDelQ: '删除版本 {n}？此操作无法撤销。', verDelErr: '无法删除此版本', nameF: '构筑名称', save: '保存', renErr: '无法重命名构筑',
    pubWarnIn: '它将以你的账号名（{n}）出现在公开构筑列表中。你可以随时在此页面将其设为私密。', pubLogin: '登录后才能公开此构筑：公开构筑绑定到账号，账号可以随时将其设为私密。', login: '登录',
    pasteTitle: '构筑查看器', pasteSub: '粘贴 TOB1 构筑代码（TorchOfBuilding、tli-dps-calc），查看完整构筑，并立即获得可分享的短链接。',
    pastePh: 'TOB1:eJy…', view: '查看构筑', bad: '这不是 TOB1 构筑代码', badWhy: { 'not-tob1': '必须以“TOB1:”开头', 'too-long': '超过 256K 个字符', 'bad-base64': '包含 TOB1 代码不会有的字符', 'too-short': '太短', 'too-large': '构筑太大', 'bad-zlib': '代码不完整或已损坏', 'bad-json': '代码已损坏', 'not-object': '其中没有构筑', 'not-a-build': '其中没有构筑' },
    loading: '正在加载构筑…', notFound: '此构筑链接不存在（或已被删除）。', tobOnly: '此构筑是从 TOB 规划器分享的，TOB 尚未对所有人开放：只能在那里打开。', loadErr: '无法加载构筑',
    code: 'TOB1 代码', tobTitle: '还没有构筑代码？', tobText: '在 TorchOfBuilding（免费的 Torchlight: Infinite 构筑规划器，Windows，免安装：解压即可运行）中制作构筑，然后点 Import / Share › Copy share code，把代码粘贴到这里。', tobDl: '下载 TorchOfBuilding', openTob: '在 TorchOfBuilding 中打开', openTobMin: '需要 TorchOfBuilding {v}+，并至少启动过一次', openTobTip: '在 TorchOfBuilding 应用中打开此构筑（需安装较新版本）', raw: 'TOB1 原始文本', rawTip: '仅 TOB1 代码的纯文本（供其他工具“从链接导入”）', copy: '复制', copied: '已复制！', importHint: '可导入 TOB、TorchOfBuilding 或 tli-dps-calc。',
    share: '分享', shareTitle: '分享此构筑', titleF: '标题（可选）', authorF: '作者（可选）', makeLink: '生成链接', link: '链接', copyLink: '复制链接', remove: '删除此链接', removeConfirm: '删除此链接？所有人都将无法再打开。', removed: '链接已删除。', shareErr: '分享失败', sharePrivacy: '代码、标题和作者保存在 tlicompanion.com 上，任何拥有链接的人都能看到。如果你已登录，你的账号也会被记录（不会显示）：只有它能公开此构筑。',
    newBuild: '换一个代码', lv: '{n} 级', by: '作者：{a}', dps: 'DPS', dpsFrom: '构筑中记录', dpsTob: '由 TorchOfBuilding {v} 计算', dpsMain: '仅主技能：{n}', noDps: '此构筑没有 DPS', mainSkill: '主技能',
    loadout: '方案', warnLen: '此代码声明的长度不正确：TorchOfBuilding 的下一版本可能会拒绝它。',
    gear: '装备', spare: '备用装备（{n}）', empty: '空', skills: '技能', active: '主动技能', passive: '被动技能', off: '未开启', grantedBy: '由 {x} 提供', supports: '辅助',
    dxOpen: '在游戏数据中打开', skActiveOne: '主动技能', skPassiveOne: '被动', locked: '未解锁', supOpen: '打开辅助技能页面', memBase: '基础属性', memFixed: '固定词缀', memRandom: '随机词缀', memRevival: '追忆复苏', skDetails: '详情', skOpen: '打开技能页面', skNoDesc: '暂无描述。', tierN: '{n} 阶', skAtLv: '{n} 级数值', skAtMax: '{n} 级数值：我们的数据只到这一级', skEnOnly: '游戏文本暂时只有英文。',
    hero: '英雄', traits: '英雄特性', memories: '英雄追忆', spareMem: '备用追忆（{n}）', rarity: ['普通', '魔法', '稀有', '史诗', '至臻'],
    talents: '天赋', page: ['神', '职业', '职业', '职业'], points: '{n} 点', cores: '核心天赋', prism: '棱镜', inverse: '逆像', emptyPage: '空页', coreAdd: '附加到核心天赋', coreRep: '替换核心天赋', coreNone: '此页未选择核心天赋：基础效果无效', coreOn: '作用于核心天赋：{c}', prismAdd: '棱镜附加', prismRep: '已被棱镜替换',
    slates: '神格石板', spareSlates: '在背包中（{n}）', pacts: '契灵', follower: '追随者', innate: '天生', playerLines: '提供给玩家', config: '配置',
    enemy: '敌人', res: '抗性', armorP: '物理护甲', armorNP: '非物理护甲', flagsOn: '开启', flagsOff: '强制关闭', vars: '数值', extra: '额外词缀', notes: '备注', dummy: '木桩测试',
    none: '无', lines: '{n} 行', level: '{n} 级', active10: '已激活 {n}/10', corroded: '腐化', lvl: { B: '基础制作词缀（Basic）', A: '进阶制作词缀（Advanced）', U: '至臻制作词缀（Ultimate）' }, corrLegend: '腐化词缀', viewGame: '游戏视图', viewList: '列表', gearHint: '悬停查看装备，点击固定显示。', summary: '概要', sumHero: '英雄', sumLevel: '等级', sumLegs: '穿戴的传奇', sumCorr: '腐化词缀', sumEnemy: '敌人（配置）', sumFlags: '已开启的条件', sumLoadout: '方案', sec: { base: '基础', prefix: '前缀', suffix: '后缀', legendary: '传奇词缀', tower: '高塔序列', blend: '融合', mutation: '变异', organ: '器官' },
  },
};
// Niveaux devinés (level_guessed), niveau fixe, lancer à la main, rotation, Full DPS, niveaux des traits (format TOB1 §4, §5).
Object.entries({
  en: { lvGuess: 'Level not read, 20 assumed', fixedLv: 'fixed level: level bonuses do not apply', noHand: 'not cast by hand', rotCasts: '{n} casts per rotation', fullDps: 'counted in Full DPS', trLevels: 'Trait levels', side: 'side: {x}' },
  fr: { lvGuess: 'Niveau non lu, 20 par défaut', fixedLv: 'niveau fixe : les bonus de niveau ne s’appliquent pas', noHand: 'pas lancée à la main', rotCasts: '{n} lancers par rotation', fullDps: 'comptée dans le Full DPS', trLevels: 'Niveaux des traits', side: 'côté : {x}' },
  ru: { lvGuess: 'Уровень не прочитан, принят 20', fixedLv: 'фиксированный уровень: бонусы к уровню не действуют', noHand: 'не применяется вручную', rotCasts: '{n} применений за ротацию', fullDps: 'учтено в Full DPS', trLevels: 'Уровни черт', side: 'сторона: {x}' },
  zh: { lvGuess: '未读取到等级，默认 20', fixedLv: '固定等级：等级加成不生效', noHand: '不手动施放', rotCasts: '每轮施放 {n} 次', fullDps: '计入 Full DPS', trLevels: '特性等级', side: '方向：{x}' },
}).forEach(([l, o]) => { if (VS[l]) Object.assign(VS[l], o); });
// Notes du build (notes) et panneau de stats (reported) des codes TorchOfBuilding 0.11.2+ / 0.12.0+.
Object.entries({
  en: { bnotes: 'Build notes', bnotesBtn: 'Build notes', ntab: { hero: 'Hero', talents: 'Talents', slates: 'Divinity Slates', pactspirits: 'Pactspirits', follower: 'Follower', skills: 'Skills', gear: 'Gear', config: 'Config', summary: 'Summary' },
    stats: 'Stats', stDps: 'DPS (TorchOfBuilding {v})', stSnap: "Snapshot declared by the code's author, not recalculated here.", stMainDps: 'main skill alone',
    stChar: 'Character', stDef: 'Defence', stRes: 'Resistances', stHit: 'Max hit', stRec: 'Recovery', stOff: 'Offence', stSkills: 'Skills',
    stLevel: 'Level', stStr: 'Strength', stDex: 'Dexterity', stInt: 'Intelligence', stMove: 'Movement speed', stLife: 'Life', stMana: 'Mana', stEs: 'Energy shield', stUnsealed: 'unsealed',
    stArmor: 'Armor', stArmorRed: 'phys. hit taken off', stEva: 'Evasion', stEvade: 'evade chance', stAvoid: 'Avoid damage', stAtkBlock: 'Attack block', stSpBlock: 'Spell block', stBlockRatio: 'Block ratio', stEhp: 'EHP pool',
    stFire: 'Fire', stCold: 'Cold', stLight: 'Lightning', stEro: 'Erosion', stPhys: 'Physical', stOver: 'total {t}% (cap {m}%)',
    stLifeRegen: 'Life regen / s', stLifeRegain: 'Life regain', stEsRegain: 'ES regain', stUps: 'Uses / s', stAvgHit: 'Average hit', stCrit: 'Crit chance', stCritDmg: 'Crit damage' },
  fr: { bnotes: 'Notes du build', bnotesBtn: 'Notes du build', ntab: { hero: 'Héros', talents: 'Talents', slates: 'Tablettes de Divinité', pactspirits: 'Pactes', follower: 'Suivant', skills: 'Compétences', gear: 'Équipement', config: 'Configuration', summary: 'Résumé' },
    stats: 'Stats', stDps: 'DPS (TorchOfBuilding {v})', stSnap: "Instantané déclaré par l'auteur du code, pas recalculé ici.", stMainDps: 'compétence principale seule',
    stChar: 'Personnage', stDef: 'Défense', stRes: 'Résistances', stHit: 'Coups max', stRec: 'Récupération', stOff: 'Attaque', stSkills: 'Compétences',
    stLevel: 'Niveau', stStr: 'Force', stDex: 'Dextérité', stInt: 'Intelligence', stMove: 'Vitesse de déplacement', stLife: 'Vie', stMana: 'Mana', stEs: "Bouclier d'énergie", stUnsealed: 'non scellée',
    stArmor: 'Armure', stArmorRed: 'réduction des coups phys.', stEva: 'Évasion', stEvade: "chance d'esquive", stAvoid: 'Éviter les dégâts', stAtkBlock: 'Blocage des attaques', stSpBlock: 'Blocage des sorts', stBlockRatio: 'Ratio de blocage', stEhp: 'Réserve EHP',
    stFire: 'Feu', stCold: 'Froid', stLight: 'Foudre', stEro: 'Érosion', stPhys: 'Physique', stOver: 'total {t} % (max {m} %)',
    stLifeRegen: 'Régén. de vie / s', stLifeRegain: 'Regain de vie', stEsRegain: 'Regain de BE', stUps: 'Utilisations / s', stAvgHit: 'Coup moyen', stCrit: 'Chance de critique', stCritDmg: 'Dégâts critiques' },
  ru: { bnotes: 'Заметки к билду', bnotesBtn: 'Заметки к билду', ntab: { hero: 'Герой', talents: 'Таланты', slates: 'Скрижали Божественности', pactspirits: 'Духи пакта', follower: 'Последователь', skills: 'Умения', gear: 'Снаряжение', config: 'Настройки', summary: 'Сводка' },
    stats: 'Статы', stDps: 'DPS (TorchOfBuilding {v})', stSnap: 'Снимок, заявленный автором кода; здесь не пересчитывается.', stMainDps: 'только основное умение',
    stChar: 'Персонаж', stDef: 'Защита', stRes: 'Сопротивления', stHit: 'Макс. удар', stRec: 'Восстановление', stOff: 'Атака', stSkills: 'Умения',
    stLevel: 'Уровень', stStr: 'Сила', stDex: 'Ловкость', stInt: 'Интеллект', stMove: 'Скорость передвижения', stLife: 'Здоровье', stMana: 'Мана', stEs: 'Энергощит', stUnsealed: 'незапечатано',
    stArmor: 'Броня', stArmorRed: 'снижение физ. удара', stEva: 'Уклонение', stEvade: 'шанс уклонения', stAvoid: 'Избежание урона', stAtkBlock: 'Блок атак', stSpBlock: 'Блок чар', stBlockRatio: 'Доля блока', stEhp: 'Запас EHP',
    stFire: 'Огонь', stCold: 'Холод', stLight: 'Молния', stEro: 'Эрозия', stPhys: 'Физический', stOver: 'всего {t}% (макс. {m}%)',
    stLifeRegen: 'Реген. здоровья / с', stLifeRegain: 'Возврат здоровья', stEsRegain: 'Возврат ЭЩ', stUps: 'Применений / с', stAvgHit: 'Средний удар', stCrit: 'Шанс крита', stCritDmg: 'Урон крита' },
  zh: { bnotes: '构筑备注', bnotesBtn: '构筑备注', ntab: { hero: '英雄', talents: '天赋', slates: '神格石板', pactspirits: '契灵', follower: '追随者', skills: '技能', gear: '装备', config: '配置', summary: '概要' },
    stats: '属性', stDps: 'DPS（TorchOfBuilding {v}）', stSnap: '由代码作者提供的快照，本站未重新计算。', stMainDps: '仅主技能',
    stChar: '角色', stDef: '防御', stRes: '抗性', stHit: '最大承受伤害', stRec: '恢复', stOff: '进攻', stSkills: '技能',
    stLevel: '等级', stStr: '力量', stDex: '敏捷', stInt: '智慧', stMove: '移动速度', stLife: '生命', stMana: '魔力', stEs: '护盾', stUnsealed: '未封印',
    stArmor: '护甲', stArmorRed: '物理减伤', stEva: '闪避值', stEvade: '闪避几率', stAvoid: '躲避伤害', stAtkBlock: '攻击格挡', stSpBlock: '法术格挡', stBlockRatio: '格挡比例', stEhp: '有效生命池',
    stFire: '火焰', stCold: '冰冷', stLight: '闪电', stEro: '腐蚀', stPhys: '物理', stOver: '总计 {t}%（上限 {m}%）',
    stLifeRegen: '生命回复 / 秒', stLifeRegain: '生命回收', stEsRegain: '护盾回收', stUps: '每秒使用', stAvgHit: '平均击中', stCrit: '暴击率', stCritDmg: '暴击伤害' },
}).forEach(([l, o]) => { if (VS[l]) Object.assign(VS[l], o); });
// Code TOB1 replié, résumé pour les nouveaux joueurs (buildfacts.js) et coût estimé de l'équipement (prix du site).
// kd : nature de la compétence (attack, spell, summon) et portée (melee, ranged) ; el : élément tel qu'il suit « dégâts ».
Object.entries({
  en: { copyCode: 'Copy the code', showCode: 'Show the code', codeHint: 'Paste it in TorchOfBuilding, TOB or tli-dps-calc to open the build.',
    aboutTip: "Read from the main skill’s tags and from the stats saved in the build code.",
    kd: { attack: 'attack', attack_melee: 'melee attack', attack_ranged: 'ranged attack', spell: 'spell', spell_melee: 'melee spell', spell_ranged: 'ranged spell', summon: 'summon skill', summon_melee: 'melee summon skill', summon_ranged: 'ranged summon skill', melee: 'melee skill', ranged: 'ranged skill' },
    el: { physical: 'physical', fire: 'fire', cold: 'cold', lightning: 'lightning', erosion: 'erosion' }, elDmg: '{l} damage', and: ' and ', proj: 'projectiles',
    strongs: 'Strong points', resCapped: 'all resistances at max', blockBoth: '{a}% attack block, {s}% spell block', blockAtk: '{a}% attack block', blockSp: '{s}% spell block', evadeN: '{n}% evade chance',
    cost: 'Estimated gear cost', costKpi: 'Gear cost', costEst: 'Estimate for {l}: median prices seen by TLI Companion players, the item’s own affixes and corrosion are not counted.',
    costUnknown: 'unknown price', costNone: 'None of the worn items has a known price (rare items with random affixes are never priced).', costLoading: 'Loading prices…', costErr: 'Prices are unavailable right now.',
    costMiss: '{n} items without a known price are not counted.', costOld: 'old price', costOldTip: 'No recent sale: last price seen', seePrice: 'See the price', fe: 'FE', colon: ': ' },
  fr: { copyCode: 'Copier le code', showCode: 'Voir le code', codeHint: 'À coller dans TorchOfBuilding, le TOB ou tli-dps-calc pour ouvrir le build.',
    aboutTip: "Lu dans les tags de la compétence principale et dans les stats enregistrées dans le code du build.",
    kd: { attack: 'attaque', attack_melee: 'attaque de mêlée', attack_ranged: 'attaque à distance', spell: 'sort', spell_melee: 'sort de mêlée', spell_ranged: 'sort à distance', summon: "compétence d'invocation", summon_melee: "invocation de mêlée", summon_ranged: 'invocation à distance', melee: 'compétence de mêlée', ranged: 'compétence à distance' },
    el: { physical: 'physiques', fire: 'de feu', cold: 'de froid', lightning: 'de foudre', erosion: "d'érosion" }, elDmg: 'dégâts {l}', and: ' et ', proj: 'projectiles',
    strongs: 'Points forts', resCapped: 'toutes les résistances au max', blockBoth: '{a} % de blocage des attaques, {s} % des sorts', blockAtk: '{a} % de blocage des attaques', blockSp: '{s} % de blocage des sorts', evadeN: "{n} % de chance d'esquive",
    cost: "Coût estimé de l'équipement", costKpi: "Coût de l'équipement", costEst: 'Estimation pour {l} : prix médians vus par les joueurs de TLI Companion, sans compter les affixes ni la corrosion de chaque objet.',
    costUnknown: 'prix inconnu', costNone: "Aucun objet porté n'a de prix connu (les objets rares aux affixes variables ne sont jamais cotés).", costLoading: 'Chargement des prix…', costErr: 'Les prix sont indisponibles pour le moment.',
    costMiss: '{n} objets sans prix connu ne sont pas comptés.', costOld: 'ancien prix', costOldTip: 'Pas de vente récente : dernier prix vu', seePrice: 'Voir le prix', fe: 'FE', colon: ' : ' },
  ru: { copyCode: 'Копировать код', showCode: 'Показать код', codeHint: 'Вставьте его в TorchOfBuilding, TOB или tli-dps-calc, чтобы открыть билд.',
    aboutTip: "Взято из тегов основного умения и статов, сохранённых в коде билда.",
    kd: { attack: 'атака', attack_melee: 'атака ближнего боя', attack_ranged: 'атака дальнего боя', spell: 'чары', spell_melee: 'чары ближнего боя', spell_ranged: 'чары дальнего боя', summon: 'призыв', summon_melee: 'призыв ближнего боя', summon_ranged: 'призыв дальнего боя', melee: 'умение ближнего боя', ranged: 'умение дальнего боя' },
    el: { physical: 'физический', fire: 'огонь', cold: 'холод', lightning: 'молния', erosion: 'эрозия' }, elDmg: 'урон: {l}', and: ' и ', proj: 'снаряды',
    strongs: 'Сильные стороны', resCapped: 'все сопротивления на максимуме', blockBoth: 'блок атак {a}%, блок чар {s}%', blockAtk: 'блок атак {a}%', blockSp: 'блок чар {s}%', evadeN: 'шанс уклонения {n}%',
    cost: 'Примерная стоимость снаряжения', costKpi: 'Стоимость снаряжения', costEst: 'Оценка для {l}: медианные цены игроков TLI Companion, без учёта аффиксов и коррозии каждого предмета.',
    costUnknown: 'цена неизвестна', costNone: 'Ни у одного надетого предмета нет известной цены (редкие предметы со случайными аффиксами не оцениваются).', costLoading: 'Загрузка цен…', costErr: 'Цены сейчас недоступны.',
    costMiss: 'Предметы без известной цены ({n}) не учтены.', costOld: 'старая цена', costOldTip: 'Нет недавних продаж: последняя цена', seePrice: 'Цена', fe: 'FE', colon: ': ' },
  zh: { copyCode: '复制代码', showCode: '显示代码', codeHint: '粘贴到 TorchOfBuilding、TOB 或 tli-dps-calc 即可打开此构筑。',
    aboutTip: "取自主技能标签和构筑代码中保存的属性。",
    kd: { attack: '攻击', attack_melee: '近战攻击', attack_ranged: '远程攻击', spell: '法术', spell_melee: '近战法术', spell_ranged: '远程法术', summon: '召唤技能', summon_melee: '近战召唤技能', summon_ranged: '远程召唤技能', melee: '近战技能', ranged: '远程技能' },
    el: { physical: '物理', fire: '火焰', cold: '冰冷', lightning: '闪电', erosion: '腐蚀' }, elDmg: '{l}伤害', and: '、', proj: '投射物',
    strongs: '优势', resCapped: '全部抗性已满', blockBoth: '攻击格挡 {a}%，法术格挡 {s}%', blockAtk: '攻击格挡 {a}%', blockSp: '法术格挡 {s}%', evadeN: '闪避几率 {n}%',
    cost: '装备估价', costKpi: '装备估价', costEst: '{l} 的估价：TLI Companion 玩家看到的中位价格，不计各件装备自身的词缀和腐化。',
    costUnknown: '价格未知', costNone: '所穿装备都没有已知价格（随机词缀的稀有装备从不估价）。', costLoading: '正在加载价格…', costErr: '价格暂时不可用。',
    costMiss: '{n} 件没有已知价格的装备未计入。', costOld: '旧价格', costOldTip: '近期无成交：最后看到的价格', seePrice: '查看价格', fe: 'FE', colon: '：', sep: '，' },
}).forEach(([l, o]) => { if (VS[l]) Object.assign(VS[l], o); });
const vs = (k, vars) => {
  let s = (VS[LANG] || VS.en)[k] ?? VS.en[k] ?? k;
  if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (m, n) => (vars[n] != null ? vars[n] : m));
  return s;
};

// ---------------- Code TOB1 ----------------
const TAG = 'TOB1:';
const MAX_CODE = 256 * 1024;
const MAX_JSON = 16 * 1024 * 1024;
const BUILD_FIELDS = ['skills', 'items', 'inventory', 'equipped', 'traits', 'hero', 'talents', 'pactspirits', 'slates', 'hero_memories', 'config', 'character_level', 'follower', 'loadouts'];

// { ok, build, code, strict } ou { ok: false, error } ; lecture permissive comme TorchOfBuilding 0.10.0.
async function decodeTob1(input) {
  const code = String(input || '').replace(/\s+/g, '');
  if (!code.startsWith(TAG)) return { ok: false, error: 'not-tob1' };
  if (code.length > MAX_CODE) return { ok: false, error: 'too-long' };
  const b64 = code.slice(TAG.length);
  if (!/^[A-Za-z0-9_-]+$/.test(b64) || b64.length % 4 === 1) return { ok: false, error: 'bad-base64' };
  let bytes;
  try {
    const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
    bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch { return { ok: false, error: 'bad-base64' }; }
  if (bytes.length < 5) return { ok: false, error: 'too-short' };
  const declared = ((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3];
  if (declared > MAX_JSON) return { ok: false, error: 'too-large' };
  // Flux zlib : les octets qui suivent sa fin font échouer le flux après coup ; ce qui a été lu suffit alors.
  const chunks = [];
  let size = 0, failed = false;
  try {
    const reader = new Blob([bytes.subarray(4)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_JSON) return { ok: false, error: 'too-large' };
      chunks.push(value);
    }
  } catch { failed = true; }
  const raw = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) { raw.set(c, o); o += c.length; }
  let build;
  try { build = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch { return { ok: false, error: failed ? 'bad-zlib' : 'bad-json' }; }
  if (!build || typeof build !== 'object' || Array.isArray(build)) return { ok: false, error: 'not-object' };
  if (!BUILD_FIELDS.some((k) => Object.prototype.hasOwnProperty.call(build, k))) return { ok: false, error: 'not-a-build' };
  return { ok: true, build, code, strict: declared === size && !failed };
}

// ---------------- Tablettes : cases occupées (règles de placement de TorchOfBuilding) ----------------
const SHAPES = {
  L: [[0, 0], [0, 1], [0, 2], [1, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1]], Box: [[0, 0], [1, 0], [0, 1], [1, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  '1x1': [[0, 0]], 'Fallen Starlight': [[0, 0], [0, 1]], 'A Corner of Divinity': [[0, 0], [0, 1], [1, 1]],
  'Space Rift': [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]],
  'Pedigree of Gods': [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]],
  'Residence of Stars': [[2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [1, 3]],
};
const NETHER = { Judgment: [[0, -3], [3, -3]], Banishment: [[1, -1], [2, -2]], Contamination: [[0, 1], [0, -1]] };
const turns = (n) => ((Math.trunc(Number(n) || 0) % 4) + 4) % 4;
const turn = ([c, r]) => [-r || 0, c];
function slateCells(s) {
  if (!Array.isArray(s.cell) || s.cell.length < 2) return null;
  const at = [Number(s.cell[0]), Number(s.cell[1])];
  if (s.kind === 'netherking') {
    const d = NETHER[s.divinity] ? s.divinity : 'Judgment';
    const t = d === 'Contamination' ? 0 : turns(s.rotation);
    const brands = Array.isArray(s.branded) ? s.branded.length : 0;
    return [at, ...NETHER[d].slice(0, Math.max(0, Math.min(2, brands - 1))).map((p) => { for (let k = 0; k < t; k++) p = turn(p); return [at[0] + p[0], at[1] + p[1]]; })];
  }
  let shape = String(s.shape || '');
  let flip = s.flip === true;
  if (shape === 'Z') { shape = 'S'; flip = !flip; }
  if (!SHAPES[shape]) return null;
  let pts = SHAPES[shape].map(([c, r]) => [flip ? -c || 0 : c, r]);
  for (let k = 0; k < (shape === 'Space Rift' ? 0 : turns(s.rotation)); k++) pts = pts.map(turn);
  const c0 = Math.min(...pts.map((p) => p[0])), r0 = Math.min(...pts.map((p) => p[1]));
  return pts.map(([c, r]) => [c - c0 + at[0], r - r0 + at[1]]);
}
function onBoard(c, r) {
  if (r < 0 || r > 5 || c < 0 || c > 5) return false;
  const inset = r === 0 || r === 5 ? 2 : r === 1 || r === 4 ? 1 : 0;
  return c >= inset && c <= 5 - inset;
}

// ---------------- Variantes (loadouts) ----------------
// Le haut du build est la variante active ; les autres gardent une copie complète de leurs champs dans `parts`,
// et l'emplacement des tablettes dans `slate_board` (les tablettes elles-mêmes sont communes).
function loadouts(b) {
  const L = b.loadouts && Array.isArray(b.loadouts.list) ? b.loadouts.list : [];
  if (L.length < 2) return [{ name: (L[0] && L[0].name) || '', view: b }];
  const active = Number.isInteger(b.loadouts.active) ? b.loadouts.active : 0;
  return L.map((l, i) => {
    const name = String((l && l.name) || `#${i + 1}`);
    if (i === active || !l || !l.parts) return { name, view: b };
    const p = l.parts;
    const v = { ...b, ...p };
    if (Array.isArray(b.slates)) {
      const board = Array.isArray(p.slate_board) ? p.slate_board : [];
      v.slates = b.slates.map((s) => {
        const c = { ...s };
        for (const k of ['cell', 'effective_lines', 'inactive_lines', 'status', 'core_talent_effect']) delete c[k];
        const e = board.find((x) => x && x.uid === s.uid);
        return e ? Object.assign(c, e) : c;
      });
    }
    return { name, view: v };
  });
}

// Objets portés (format TOB1 §6) : avec un inventaire (commun aux variantes), inventory + equipped (emplacement -> id,
// 0 = vide) priment, items en est la copie refaite à l'ouverture ; sans inventaire, items. Sert à chaque variante.
function wornItems(v, b) {
  const inv = (Array.isArray(b && b.inventory) ? b.inventory : []).filter((x) => x && x.id != null);
  const eq = v && v.equipped && typeof v.equipped === 'object' && !Array.isArray(v.equipped) ? v.equipped : null;
  if (inv.length && eq) {
    const out = [];
    for (const [slot, id] of Object.entries(eq)) {
      if (id == null || id === 0 || id === '') continue;
      const it = inv.find((x) => String(x.id) === String(id));
      if (it) out.push({ ...it, slot });
    }
    if (out.length || !Array.isArray(v.items)) return out; // aucun id retrouvé : code incohérent, items en secours
  }
  return (Array.isArray(v && v.items) ? v.items : []).filter(Boolean);
}

// ---------------- Données du site (noms, icônes) ----------------
// Version de tob-icons.json (scripts/tob-icons.js) : à monter à chaque nouveau fichier, sinon le navigateur garde l'ancien.
const TOB_ICONS_V = 2;
let ICONS = { gear: {}, skill: {}, pact: {}, trait: {}, type: {}, organ: {} };
let BD = { heroes: [], trees: [] };
// Niveau de craft de chaque famille d'affixe (B, A, U), fait par scripts/craft-levels.js depuis les tables Craft et Graft.
const CRAFT_LV = new Map();
const CRAFT_N = new Map(); // familles dont l'affixe fait plusieurs lignes en jeu : leur nombre de lignes
const loadData = Promise.all([
  fetch('/craft-levels.json?v=3').then((r) => (r.ok ? r.json() : null)).then((j) => { if (!j) return; for (const L of ['B', 'A', 'U']) for (const f of j[L] || []) CRAFT_LV.set(String(f), L); for (const [f, n] of Object.entries(j.n || {})) CRAFT_N.set(String(f), n); }).catch(() => {}),
  fetch(`/tob-icons.json?v=${TOB_ICONS_V}`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) ICONS = j; }).catch(() => {}),
  fetch('/builddata.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) BD = j; }).catch(() => {}),
  // Arbres des héros dessinés comme sur /data (trees.js).
  typeof heroData === 'function' ? heroData().catch(() => null) : null,
  // Portrait de chaque trait (une tête par trait, comme en jeu).
  fetch('/heroes.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const h of j.heroes || []) if (h.trait && h.portrait) PORTRAITS.set(h.trait.toLowerCase(), h.portrait); }).catch(() => {}),
]);
const PORTRAITS = new Map();
// Icônes servies sous /image/ : mémoires du héros, suivants (lettre de recommandation), prismes.
const IMAGE_DIR = '/image/';
const MEM_ICON = { origin: 'BenYuanDeZhuiYi', discipline: 'ShouJiDeZhuiYi', progress: 'FenJinDeZhuiYi' };
const memIcon = (name) => { const k = (/Memory of (\w+)/i.exec(name || '') || [])[1]; const f = k && MEM_ICON[k.toLowerCase()]; return f ? `${IMAGE_DIR}UIV2/Common/Icon/UI/Textures/Item/NoAtlas_112_160/UI_Item_${f}_Icon_112.webp` : ''; };
const FOLLOWER_ICON = { 'Lone Wolf': 'langnv', 'Blade of the Silver Moon': 'langnv', 'Relentless Claws': 'langnv', 'Howl of the Pack': 'langnv', Mammoth: 'mengmaxiang', 'Iron Curtain': 'mengmaxiang', 'Wild Barbarian King': 'mengmaxiang', 'Vessel of Sin': 'mengmaxiang', 'Witch Rat': 'shunan', 'Curl-Tailed Sentinel': 'shunan', Plague: 'shunan', 'Rampaging Rat': 'shunan', 'Lion Queen': 'cishi', 'Golden-Mane Bastion': 'cishi', 'Scion of Light': 'cishi', 'Chant of Conquest': 'cishi' };
const followerIcon = (f) => { const t = `${(f.letter && f.letter.title) || ''} ${f.name || ''}`; const k = Object.keys(FOLLOWER_ICON).sort((a, b) => b.length - a.length).find((x) => t.includes(x)); return k ? `${IMAGE_DIR}UIV2/Common/Icon/UI/Textures/S16/NoAtlas_112_160/UI_mercenary_headicon_${FOLLOWER_ICON[k]}_Icon1_112.webp` : ''; };
const PRISM_ICON = { Haze: 'Blue00', 'One For All': 'Purple02', 'Unwavering Fortress': 'Purple03', 'Unstoppable Force': 'Purple04', "Hare's Agility": 'Purple05', 'Sweeping Fury': 'Purple06', "Fortune's Flip": 'Purple07', 'Keen Intellect': 'Purple08', 'Towering Presence': 'Purple09', 'Spell Ripple': 'Purple10', Juggernaut: 'Purple11', 'Adaptive Defense': 'Purple12', 'Unmatched Valor': 'Purple13', 'Self-Delusion': 'Purple14', 'Escalating Affliction': 'Purple15', 'Guaranteed Reaping': 'Purple16', "Commander's Gambit": 'Purple17', 'Circle of Life': 'Purple18', 'Miraculous Touch': 'Purple19', 'Dark Advance': 'Purple20', 'Effortless Command': 'Purple21', 'Crushing Blast': 'Purple22', 'Tainted Flesh': 'Purple23', Phantasmagoria: 'Purple_guihuan01', 'Fiery Fantasy': 'Purple23', "Storm's Command": 'Purple22', "Fire's Allure": 'Purple23' };
const prismIcon = (pr) => { const n = (/Ethereal Prism:\s*(.+)$/.exec((pr && pr.name) || '') || [])[1]; const f = (n && PRISM_ICON[n.trim()]) || (pr && /legend|unique/i.test(pr.rarity || '') ? 'Purple02' : 'Blue00'); return `${IMAGE_DIR}UI/Textures/Common/Icon/Item/UI_S12_LengJing_${f}.webp`; };
const INVERSE_ICON = `${IMAGE_DIR}UI/Textures/Common/Icon/Item/UI_S12_LengJing_Golden01.webp`;
// Compétence d'un suivant (« Tartarus: Icy Blade III ») -> compétence de base (« Icy Blade ») et palier.
const tartarusBase = (n) => { const m = /^(?:Origin\s+)?Tartarus:\s*(.+?)(?:\s+(I{1,3}|IV|V))?$/.exec(n || ''); return m ? { base: m[1], tier: m[2] || '' } : { base: n || '', tier: '' }; };
// Lignes identiques (même texte, un seul nombre) additionnées : « +12% crit » + « +12% crit » -> « +24% crit ».
function sumLines(lines) {
  const out = [], at = new Map();
  for (const l of Array.isArray(lines) ? lines : []) {
    const t = lineText(l);
    const nums = t.match(/-?\d+(?:\.\d+)?/g) || [];
    const key = nums.length === 1 ? t.replace(/-?\d+(?:\.\d+)?/, '#') : null;
    if (key && at.has(key)) { const o = out[at.get(key)]; o.v = Math.round((o.v + Number(nums[0])) * 100) / 100; o.n++; continue; }
    if (key) at.set(key, out.length);
    out.push({ t, key, v: key ? Number(nums[0]) : null, n: 1 });
  }
  return out.map((o) => (o.n > 1 ? o.key.replace('#', String(o.v)).replace(/^\+-/, '-') : o.t));
}
const iconImg = (src, cls = 'ic') => (src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="${cls} ph"></span>`);
const skillIcon = (n) => ICONS.skill && ICONS.skill[n];
const heroOf = (b) => BD.heroes.find((h) => b.traits && h.slug === b.traits.tree) || null;
const treeOf = (slug) => BD.trees.find((t) => t.slug === slug) || null;
const slugName = (s) => String(s || '').replace(/_/g, ' ');
const lineText = (l) => (typeof l === 'string' ? l : l && typeof l.text === 'string' ? l.text + (l.uptime != null ? ` (${Math.round(l.uptime * 100)}% uptime)` : '') : '');
// dx : lignes d'affixes (équipement, mémoires, prismes, tablettes) reliées à leur fiche /data (voir dxScan) ; un objet
// { src, sec… } donne leur contexte à /api/data/v1/resolve (où elles roulent).
const linesHtml = (arr, cls = 'lines', dx = false) => {
  const a = (Array.isArray(arr) ? arr : []).map(lineText).filter(Boolean);
  const ctx = dx && typeof dx === 'object' ? ` data-dxo="${esc(JSON.stringify(dx))}"` : '';
  return a.length ? `<ul class="${cls}">${a.map((l) => `<li${dx ? ` data-dxa${ctx}` : ''}>${esc(l)}</li>`).join('')}</ul>` : '';
};
// Nom relié à sa fiche /data au survol : kinds = types de fiches acceptés, dans l'ordre de préférence (vide : tous).
const dxAttr = (name, kinds = '') => (name ? ` data-dx="${esc(name)}"${kinds ? ` data-dxk="${esc(kinds)}"` : ''}` : '');
function compact(n) {
  if (!Number.isFinite(n)) return '';
  // K, M, B, T dans toutes les langues (comme la carte d'aperçu du lien, buildView.js), séparateur décimal local.
  const a = Math.abs(n);
  const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([d]) => a >= d);
  const x = u ? n / u[0] : n;
  return x.toLocaleString(LOCALE, { maximumFractionDigits: u && Math.abs(x) >= 100 ? 1 : 2 }) + (u ? u[1] : '');
}
// DPS : notre champ tlicompanion, sinon celui que TorchOfBuilding (0.11.2+) écrit dans ses codes (reported, un par
// variante : repLoadout), sinon le meilleur essai sur mannequin.
function buildDps(b) {
  const tc = b.tlicompanion;
  if (tc && Number(tc.dps) > 0) return { value: Number(tc.dps), label: '' };
  if (st.snap && st.snap.dps) return { value: st.snap.dps, label: '' }; // un snapshot n'a pas de « reported »
  const rl = repLoadout(st.build || b);
  if (rl) {
    const v = Number(rl.e.dps), m = Number(rl.e.main_skill_dps);
    if (v > 0) return { value: v, label: vs('dpsTob', { v: repVer(rl.r) }).trim(), main: m > 0 && Math.abs(m - v) > 0.5 ? m : null };
  }
  let best = null;
  for (const d of Array.isArray(b.dummy_tests) ? b.dummy_tests : []) {
    const v = Number(d && d.average_dps);
    if (v > 0 && (!best || v > best.value)) best = { value: v, label: String(d.label || '') };
  }
  return best;
}

// ---------------- Rendu ----------------
const SLOTS = ['Helmet', 'Chest', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2', 'Main Hand', 'Off Hand'];
function rarityOf(it) {
  const k = it.craft && it.craft.kind;
  if (k === 'legendary') return 'leg';
  if (/^Vorax/i.test(it.name || '') || k === 'vorax' || (it.craft && it.craft.organ)) return 'vorax';
  const ic = ICONS.gear && ICONS.gear[it.name];
  if (ic && /_Epic_/.test(ic)) return 'leg';
  return 'rare';
}
// Lignes corrodées d'un objet. Le code TOB marque chaque mod (craft.legendary.lines/choices, craft.organ.lines) mais
// pas les lignes affichées (it.lines, qui ajoutent les stats de base, la mutation, le mélange…) : on les retrouve par
// leurs valeurs, dans l'ordre, puis les mods sans valeur par leur place entre deux lignes retrouvées.
const nums = (t) => (String(t).match(/\d+(?:\.\d+)?/g) || []).map(Number);
const hasVals = (text, vals) => {
  const ns = nums(text);
  let k = 0;
  for (const v of vals) {
    const a = Math.abs(Number(v));
    while (k < ns.length && Math.abs(ns[k] - a) > 0.011 && Math.round(ns[k]) !== Math.round(a)) k++;
    if (k++ >= ns.length) return false;
  }
  return true;
};
function corrodedLines(it) {
  const out = new Set();
  const c = it.craft || {};
  const lines = (Array.isArray(it.lines) ? it.lines : []).map(lineText);
  const owner = new Array(lines.length).fill(null); // index du mod qui occupe la ligne
  if (c.corrosion === 'mutation' && c.legendary && c.legendary.mutation && c.legendary.mutation.text) {
    const j = lines.indexOf(c.legendary.mutation.text);
    if (j >= 0) out.add(j);
  }
  if (c.organ && Array.isArray(c.organ.lines)) {
    for (const l of c.organ.lines) if (l && l.corroded) for (const r of l.resolved || [l.text]) { const j = lines.indexOf(r); if (j >= 0) out.add(j); }
  }
  const leg = c.legendary;
  if (!leg || !Array.isArray(leg.lines)) return out;
  // Lignes ajoutées en fin d'objet (mélange, mutation, tour) : jamais des mods légendaires.
  const tail = new Set([c.blending, leg.mutation, c.tower].filter((x) => x && x.text).map((x) => x.text));
  const mods = leg.lines.map((l) => ({ vals: (l && Array.isArray(l.values) ? l.values : []), corroded: !!(l && l.corroded), at: [] }));
  let p = 0;
  mods.forEach((m, i) => {
    if (!m.vals.length) return;
    const ok = (j) => owner[j] == null && !tail.has(lines[j]);
    for (let j = p; j < lines.length && !m.at.length; j++) if (ok(j) && hasVals(lines[j], m.vals)) m.at = [j];
    // Un mod à plusieurs valeurs peut s'afficher sur deux lignes : chaque ligne porte une partie des valeurs.
    for (let j = p; j + 1 < lines.length && !m.at.length && m.vals.length > 1; j++) {
      if (!ok(j) || !ok(j + 1)) continue;
      for (let k = 1; k < m.vals.length; k++) if (hasVals(lines[j], m.vals.slice(0, k)) && hasVals(lines[j + 1], m.vals.slice(k))) { m.at = [j, j + 1]; break; }
    }
    if (m.at.length) { for (const j of m.at) owner[j] = i; p = m.at[m.at.length - 1] + 1; }
  });
  for (const ch of Array.isArray(leg.choices) ? leg.choices : []) {
    const vals = ch && Array.isArray(ch.values) ? ch.values : [];
    if (!vals.length) continue;
    const j = lines.findIndex((t, k) => owner[k] == null && !tail.has(t) && hasVals(t, vals));
    if (j >= 0) { owner[j] = 'choice'; if (ch.corroded) out.add(j); }
  }
  // Mods sans valeur : remplissent, dans l'ordre, les lignes libres entre le mod retrouvé d'avant et celui d'après.
  const free = (a, b) => { const r = []; for (let j = a; j < b; j++) if (owner[j] == null && !tail.has(lines[j])) r.push(j); return r; };
  for (let i = 0; i < mods.length;) {
    if (mods[i].at.length || mods[i].vals.length) { i++; continue; }
    let e = i;
    while (e < mods.length && !mods[e].at.length && !mods[e].vals.length) e++;
    if (e < mods.length && !mods[e].at.length) { i = e; continue; } // mod d'après non retrouvé : on ne devine pas
    const prev = i > 0 ? mods[i - 1].at : null;
    if (i > 0 && !(prev && prev.length)) { i = e; continue; }
    const from = prev ? prev[prev.length - 1] + 1 : 0;
    const to = e < mods.length ? mods[e].at[0] : lines.length;
    let slots = free(from, to);
    const n = e - i;
    if (!prev) slots = slots.slice(-n); // en tête : les stats de base viennent avant
    if (slots.length === n) for (let k = 0; k < n; k++) { mods[i + k].at = [slots[k]]; owner[slots[k]] = i + k; }
    i = e;
  }
  for (const m of mods) if (m.corroded) for (const j of m.at) out.add(j);
  // Première ligne des mods légendaires (avant : les stats de base de l'objet), pour itemSections.
  const owned = owner.map((o, j) => (o != null ? j : null)).filter((j) => j != null);
  out.first = owned.length ? Math.min(...owned) : null;
  out.loose = (Array.isArray(leg.choices) ? leg.choices : []).filter((ch) => !ch || !Array.isArray(ch.values) || !ch.values.length).length; // choix sans valeur, non placés
  return out;
}
// Lignes d'un objet rangées par section, comme en jeu : base, préfixes, suffixes (ou mods légendaires), puis tour,
// mélange, mutation, organe. Les sections se retrouvent avec les mods du code TOB (valeurs, textes) ; au moindre doute
// on renvoie null et la carte garde la liste simple. [{ key, idx: [indices de it.lines] }]
const normTxt = (t) => String(t).replace(/\(\s*-?[\d.]+\s*[–-]\s*-?[\d.]+\s*\)|-?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
function itemSections(it, corr) {
  const c = it.craft || {};
  const lines = (Array.isArray(it.lines) ? it.lines : []).map(lineText);
  if (!lines.length || !c.kind) return null;
  const used = new Array(lines.length).fill(null);
  const claim = (texts, key) => { for (const tx of texts) { const j = lines.findIndex((l, k) => used[k] == null && l === tx); if (j >= 0) used[j] = key; } };
  const leg = c.legendary || {};
  if (c.tower && c.tower.text) claim([c.tower.text], 'tower');
  if (c.blending && c.blending.text) claim(String(c.blending.text).split(' | '), 'blend');
  if (leg.mutation && leg.mutation.text) claim([leg.mutation.text], 'mutation');
  if (c.organ && Array.isArray(c.organ.lines)) claim(c.organ.lines.flatMap((l) => (l ? l.resolved || [l.text] : [])), 'organ');
  const core = lines.map((_, k) => k).filter((k) => used[k] == null);
  const out = [];
  const add = (key, idx) => { if (idx.length) out.push({ key, idx }); };
  if (c.kind === 'legendary') {
    if (corr.first == null) return null;
    // Un choix sans valeur (aura au hasard…) n'a pas pu être placé : il précède les mods légendaires, pas la base.
    const base = core.filter((k) => k < corr.first);
    const cut = Math.max(0, base.length - (corr.loose || 0));
    add('base', base.slice(0, cut));
    add('legendary', [...base.slice(cut), ...core.filter((k) => k >= corr.first)]);
  } else {
    const P = Array.isArray(c.prefixes) ? c.prefixes : [], S = Array.isArray(c.suffixes) ? c.suffixes : [];
    if (!P.length && !S.length) return null;
    // Fin de la base : dernière ligne qui reprend un affixe de base (texte sans les nombres), dans l'ordre.
    let baseEnd = -1;
    for (const b of Array.isArray(c.base_affixes) ? c.base_affixes : []) {
      const x = core.findIndex((k, n) => n > baseEnd && b && normTxt(lines[k]) === normTxt(b.text));
      if (x >= 0) baseEnd = x;
    }
    // Stats de base d'une arme (dégâts, taux critique, vitesse d'attaque) : le code du build ne les met pas dans
    // base_affixes. Elles viennent en tête, sans « + », « % » ni « Adds » : elles prolongent la base.
    const WEAPON_BASE = /^\d+(?:\.\d+)? - \d+(?:\.\d+)? [A-Za-z]+ Damage$|^\d+(?:\.\d+)? (?:Critical Strike Rating|Attack Speed|Cast Speed)$/;
    while (baseEnd + 1 < core.length && WEAPON_BASE.test(String(lines[core[baseEnd + 1]]).trim())) baseEnd++;
    const find = (vals, from) => { for (let x = from; x < core.length; x++) if (hasVals(lines[core[x]], vals)) return x; return -1; };
    const startOf = (list, from) => { // début de la liste : 1er mod à valeurs retrouvé, moins les mods sans valeur d'avant
      let p = from, start = null;
      list.forEach((a, i) => {
        const v = a && Array.isArray(a.values) ? a.values : [];
        if (!v.length) return;
        const x = find(v, p);
        if (x < 0) return;
        if (start == null) start = x - i;
        p = x + 1;
      });
      return { start, next: p };
    };
    const pr = startOf(P, baseEnd + 1);
    let pStart = P.length ? (pr.start ?? (baseEnd >= 0 ? baseEnd + 1 : null)) : null;
    const sr = startOf(S, Math.max(pr.next, (pStart ?? 0) + P.length));
    let sStart = S.length ? sr.start : core.length;
    if (!P.length) pStart = sStart;
    if (pStart == null || sStart == null || pStart < 0 || pStart <= baseEnd || pStart + P.length > sStart || sStart + S.length > core.length) return null;
    add('base', core.slice(0, pStart));
    add('prefix', core.slice(pStart, sStart));
    add('suffix', core.slice(sStart));
  }
  for (const key of ['tower', 'blend', 'mutation', 'organ']) add(key, used.map((u, k) => (u === key ? k : null)).filter((k) => k != null));
  return out;
}
function itemCard(it, slot) {
  if (!it) return `<div class="bv-item empty"><div class="slot">${esc(slot)}</div><div class="muted">${esc(vs('empty'))}</div></div>`;
  const r = rarityOf(it);
  const base = it.craft && (it.craft.base || it.craft.type) ? it.craft.base || it.craft.type : it.type || '';
  const ic = (ICONS.gear && ICONS.gear[it.name]) || (ICONS.type && ICONS.type[base]) || '';
  const corr = it.craft && it.craft.corrosion && it.craft.corrosion !== 'none' ? String(it.craft.corrosion) : '';
  const cl = corrodedLines(it);
  const all = (Array.isArray(it.lines) ? it.lines : []).map((l, i) => ({ t: lineText(l), c: cl.has(i) }));
  let secs = null;
  try { secs = itemSections(it, cl); } catch { secs = null; }
  // Préfixes et suffixes craftés : badge B, A ou U (Basic, Advanced, Ultimate) d'après la famille du mod (code TOB),
  // un badge par mod. Un mod peut faire plusieurs lignes (« Shadow Quantity +2 » puis « +15% additional Shadow Damage »),
  // donc on ne compte pas les lignes : chaque mod à valeurs est retrouvé, dans l'ordre, sur la ligne qui porte ses
  // nombres (plusieurs valeurs : sur deux lignes qui se suivent si besoin) ; un mod sans valeur prend la ligne qui suit le mod
  // d'avant (nombre de lignes par famille : craft-levels.json, n), s'il en reste une avant le mod suivant.
  for (const sct of secs || []) {
    const mods = sct.key === 'prefix' ? (it.craft || {}).prefixes : sct.key === 'suffix' ? (it.craft || {}).suffixes : null;
    if (!Array.isArray(mods) || !mods.length) continue;
    const I = sct.idx, T = I.map((k) => (all[k] ? all[k].t : ''));
    const span = (m) => (m && m.family != null && CRAFT_N.get(String(m.family))) || 1;
    const vals = (m) => (m && Array.isArray(m.values) ? m.values.filter((x) => x != null && x !== '') : []);
    const at = new Array(mods.length).fill(null);
    let p = 0;
    mods.forEach((m, i) => {
      const v = vals(m);
      if (!v.length) return;
      for (let x = p; x < T.length; x++) {
        if (hasVals(T[x], v)) { at[i] = x; p = x + 1; return; }
        if (v.length > 1 && x + 1 < T.length && hasVals(`${T[x]} ${T[x + 1]}`, v)) { at[i] = x; p = x + 2; return; }
      }
    });
    // Mod de plusieurs lignes retrouvé par une ligne du bas : badge remonté sur sa première ligne, sans empiéter sur le
    // mod d'avant (« Shadow Quantity +2 » plutôt que « +15% additional Shadow Damage »).
    mods.forEach((m, i) => {
      if (at[i] == null || span(m) < 2) return;
      const floor = !i ? 0 : at[i - 1] != null ? at[i - 1] + span(mods[i - 1]) : null;
      if (floor != null) at[i] = Math.max(floor, at[i] - (span(m) - 1));
    });
    mods.forEach((m, i) => {
      if (at[i] != null || vals(m).length) return;
      const prev = i ? at[i - 1] : -1;
      if (i && prev == null) return;
      const x = i ? prev + span(mods[i - 1]) : 0;
      const next = at.slice(i + 1).find((y) => y != null);
      if (x < T.length && (next == null || x < next) && !at.includes(x)) at[i] = x;
    });
    mods.forEach((m, i) => {
      const L = m && m.family != null ? CRAFT_LV.get(String(m.family)) : null;
      const k = at[i] != null ? I[at[i]] : null;
      if (L && k != null && all[k]) all[k].lv = L;
      // Famille du mod sur ses lignes, pour le lien /data (resolve, ctx.fam).
      if (at[i] != null && m && m.family != null) for (let x = at[i]; x < Math.min(T.length, at[i] + span(m)); x++) if (all[I[x]] && all[I[x]].fam == null) all[I[x]].fam = m.family;
    });
  }
  // Contexte de chaque ligne pour son lien /data : l'objet (type de base, ou nom du légendaire), la section, la famille
  // du mod, corrompue ou non. /api/data/v1/resolve ne garde que les affixes qui roulent à cet endroit.
  for (const sct of secs || []) for (const k of sct.idx) if (all[k]) all[k].sec = sct.key;
  const isLeg = !!(it.craft && it.craft.kind === 'legendary');
  const ctxOf = (x) => {
    const o = {};
    if (isLeg && x.sec !== 'base') o.leg = it.name || '';
    if (!o.leg && it.craft && it.craft.type) o.src = it.craft.type;
    else if (it.slot) o.slot = it.slot;
    if (x.sec) o.sec = x.sec;
    if (x.fam != null) o.fam = x.fam;
    if (x.c) o.corr = 1;
    return ` data-dxo="${esc(JSON.stringify(o))}"`;
  };
  const lvb = (x) => (x.lv ? `<span class="lvb lv-${x.lv}" title="${esc(vs('lvl')[x.lv])}">${x.lv}</span>` : '');
  const li = (x) => (x.c ? `<li class="corr${x.lv ? ' haslv' : ''}" title="${esc(vs('corroded'))}" data-dxa${ctxOf(x)}>${lvb(x)}${esc(x.t)}</li>` : `<li${x.lv ? ' class="haslv"' : ''} data-dxa${ctxOf(x)}>${lvb(x)}${esc(x.t)}</li>`);
  // Organe greffé (pièce Vorax) : nom du légendaire, avec son image et un lien vers sa fiche /data (tob-icons.json, organ).
  const oName = it.craft && it.craft.organ && it.craft.organ.legendary ? String(it.craft.organ.legendary) : '';
  const oInfo = oName && ICONS.organ && ICONS.organ[oName];
  const organ = !oName ? '' : `, ${oInfo ? `<a class="organ-l" href="/data?k=goods&amp;id=${encodeURIComponent(oInfo.id)}">${oInfo.icon ? `<img src="${esc(oInfo.icon)}" alt="" loading="lazy">` : ''}${esc(oName)}</a>` : esc(oName)}`;
  const body = secs
    ? secs.map((sct) => `<div class="isec"><div class="isec-k">${esc(vs('sec')[sct.key] || sct.key)}${sct.key === 'organ' ? organ : ''}</div><ul class="lines">${sct.idx.map((k) => all[k]).filter((x) => x.t).map(li).join('')}</ul></div>`).join('')
    : '';
  const shown = all.filter((x) => x.t);
  const tag = corr ? `<span class="tag corr">${esc(vs('corroded'))}, ${esc(corr)}</span>` : '';
  return `<div class="bv-item r-${r}">
    <div class="ihead">${iconImg(ic, 'gic')}<div><div class="slot">${esc(slot || it.slot || '')}</div><div class="iname"><span${dxAttr(it.name, 'legendary,item,goods')}>${esc(it.name || '?')}</span></div>${base && base !== it.name ? `<div class="muted small"><span${dxAttr(base, 'item')}>${esc(base)}</span></div>` : ''}${tag}</div></div>
    ${body || (shown.length ? `<ul class="lines">${shown.map(li).join('')}</ul>` : '')}</div>`;
}
// Emplacements de l'équipement façon jeu : grille de 8 colonnes × 6 rangées (ligne, colonne de début / fin).
const DOLL = {
  'Main Hand': '1 / 1 / 5 / 3', Helmet: '1 / 4 / 3 / 6', 'Off Hand': '1 / 7 / 5 / 9',
  Amulet: '3 / 6 / 4 / 7', 'Ring 1': '4 / 3 / 5 / 4', Chest: '3 / 4 / 6 / 6', 'Ring 2': '4 / 6 / 5 / 7',
  Gloves: '5 / 2 / 7 / 4', Belt: '6 / 4 / 7 / 6', Boots: '5 / 6 / 7 / 8',
};
function slotTile(it, slot) {
  const area = DOLL[slot] ? ` style="grid-area:${DOLL[slot]}"` : '';
  if (!it) return `<div class="bv-slot empty"${area} title="${esc(slot)}"><span>${esc(slot)}</span></div>`;
  const base = it.craft && (it.craft.base || it.craft.type) ? it.craft.base || it.craft.type : it.type || '';
  const ic = (ICONS.gear && ICONS.gear[it.name]) || (ICONS.type && ICONS.type[base]) || '';
  const k = 'g' + Object.keys(st.cards).length;
  st.cards[k] = itemCard(it, slot);
  const corr = corrodedLines(it).size || (it.craft && it.craft.corrosion && it.craft.corrosion !== 'none');
  return `<button type="button" class="bv-slot r-${rarityOf(it)}${st.pick === slot ? ' on' : ''}" data-k="${k}" data-slot="${esc(slot)}"${area} aria-label="${esc(slot + ' : ' + (it.name || ''))}">
    ${ic ? `<img src="${esc(ic)}" alt="" loading="lazy">` : `<span>${esc(it.name || slot)}</span>`}${corr ? '<i class="cdot" aria-hidden="true">◆</i>' : ''}</button>`;
}
function summaryHtml(v, items) {
  const h = heroOf(v);
  const [htitle, hname] = String(v.hero || '').split('|');
  const legs = items.filter((i) => rarityOf(i) === 'leg').map((i) => i.name);
  const corr = items.reduce((a, i) => a + corrodedLines(i).size, 0);
  const cfg = v.config || {}, en = cfg.enemy || {};
  const L = loadouts(st.build);
  const row = (k, val) => (val ? `<div class="sr"><span>${esc(k)}</span><b>${val}</b></div>` : '');
  const dps = buildDps(v.tlicompanion ? v : st.build, st.lo);
  return `<aside class="bv-sum"><h3>${esc(vs('summary'))}</h3>
    ${row(vs('sumHero'), esc([hname ? hname.trim() : htitle, h ? h.name : slugName(v.traits && v.traits.tree)].filter(Boolean).join(', ')))}
    ${row(vs('sumLevel'), st.build.character_level ? esc(String(st.build.character_level)) : '')}
    ${L.length > 1 ? row(vs('sumLoadout'), esc(L[st.lo].name)) : ''}
    ${row(vs('dps'), dps ? esc(compact(dps.value)) : '')}
    ${row(vs('sumCorr'), corr ? esc(String(corr)) : '')}
    ${row(vs('sumEnemy'), [en.resistance != null ? `${vs('res')} ${en.resistance}%` : '', en.armor_physical != null ? `${vs('armorP')} ${en.armor_physical}%` : ''].filter(Boolean).map(esc).join('<br>'))}
    ${row(vs('sumFlags'), Array.isArray(cfg.flags) && cfg.flags.length ? esc(cfg.flags.join(', ')) : '')}
    ${legs.length ? `<div class="sr col"><span>${esc(vs('sumLegs'))}</span><ul>${legs.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
  </aside>`;
}
function gearHtml(v, b) {
  st.cards = {};
  const items = wornItems(v, b);
  const bySlot = new Map(items.map((i) => [i.slot, i]));
  const extra = items.filter((i) => !SLOTS.includes(i.slot));
  const worn = new Set(items.map((i) => String(i.id)));
  const equippedIds = new Set(Object.values(v.equipped || {}).map(String));
  const spare = (Array.isArray(b.inventory) ? b.inventory : []).filter((i) => i && !worn.has(String(i.id)) && !equippedIds.has(String(i.id)));
  const anyCorr = [...items, ...spare].some((i) => corrodedLines(i).size);
  const toggle = `<button type="button" class="btn sm bv-view" data-view="${gearView === 'game' ? 'list' : 'game'}">${esc(vs(gearView === 'game' ? 'viewList' : 'viewGame'))}</button>`;
  const note = anyCorr ? `<p class="muted small bv-corr-note"><span class="corr-mark">◆</span> ${esc(vs('corrLegend'))}</p>` : '';
  const spareHtml = spare.length ? `<details class="bv-fold"><summary>${esc(vs('spare', { n: spare.length }))}</summary><div class="bv-gear">${spare.map((i) => itemCard(i, i.slot)).join('')}</div></details>` : '';
  if (gearView !== 'game') {
    return `<section class="bv-sec" id="gear"><h2>${esc(vs('gear'))}${toggle}</h2>${note}
    <div class="bv-gear">${SLOTS.map((s) => itemCard(bySlot.get(s), s)).join('')}${extra.map((i) => itemCard(i, i.slot)).join('')}</div>${spareHtml}</section>`;
  }
  const picked = st.pick && bySlot.get(st.pick) ? itemCard(bySlot.get(st.pick), st.pick) : '';
  return `<section class="bv-sec" id="gear"><h2>${esc(vs('gear'))}${toggle}</h2>
    <div class="bv-eq">
      <div class="bv-eqmain">
        <div class="bv-doll">${SLOTS.map((s) => slotTile(bySlot.get(s), s)).join('')}</div>
        ${extra.length ? `<div class="bv-extra">${extra.map((i) => slotTile(i, i.slot)).join('')}</div>` : ''}
        <p class="muted small bv-hint">${esc(vs('gearHint'))}</p>${note}
      </div>
      ${summaryHtml(v, items)}
    </div>
    <div class="bv-pick">${picked}</div>${spareHtml}</section>`;
}
// Fiche de l'objet survolé, comme une infobulle du jeu (une seule, placée à côté de la case).
function gearEvents(root) {
  let tip = document.getElementById('bvTip');
  if (!tip) { tip = document.createElement('div'); tip.id = 'bvTip'; tip.className = 'bv bv-tip'; tip.hidden = true; document.body.appendChild(tip); }
  const hide = () => { tip.hidden = true; };
  const hover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
  root.querySelectorAll('.bv-slot[data-k]').forEach((el) => {
    // Image qui ne se charge pas (bloquée, absente) : le nom de l'objet à sa place, comme pour un objet sans image.
    const im = el.querySelector('img');
    const noImg = () => { if (!im.isConnected) return; const sp = document.createElement('span'); sp.textContent = (el.getAttribute('aria-label') || '').replace(/^.*? : /, ''); im.replaceWith(sp); };
    if (im) { if (im.complete && !im.naturalWidth && im.getAttribute('src')) noImg(); else im.addEventListener('error', noImg, { once: true }); }
    if (hover) {
      el.onmouseenter = () => {
        tip.innerHTML = st.cards[el.dataset.k] || '';
        kwMark(tip);
        tip.hidden = false;
        const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
        let x = r.right + 10;
        if (x + w > window.innerWidth - 8) x = Math.max(8, r.left - w - 10);
        const y = Math.max(8, Math.min(r.top, window.innerHeight - h - 8));
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      };
      el.onmouseleave = hide;
    }
    el.onclick = () => {
      hide();
      st.pick = st.pick === el.dataset.slot ? null : el.dataset.slot;
      root.querySelectorAll('.bv-slot.on').forEach((x) => x.classList.remove('on'));
      const pick = root.querySelector('.bv-pick');
      if (st.pick) { el.classList.add('on'); pick.innerHTML = st.cards[el.dataset.k] || ''; if (!hover) pick.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else pick.innerHTML = '';
    };
  });
  window.addEventListener('scroll', hide, { passive: true, once: true });
  root.querySelectorAll('.bv-view').forEach((x) => (x.onclick = () => { gearView = x.dataset.view; try { localStorage.setItem('bvGearView', gearView); } catch { /* rien */ } hide(); render(); }));
}

function supportHtml(s) {
  if (!s) return '';
  const extra = [];
  if (s.stars) extra.push('★'.repeat(Math.max(1, Math.min(5, Number(s.stars) || 1))));
  if (s.bonus) extra.push(String(s.bonus));
  return `<li class="sk-row">${iconImg(skillIcon(s.name), 'sic')}<div class="sk-n"><span${dxAttr(s.name, 'skill')}>${esc(s.name)}</span>${extra.length ? ` <span class="muted small">${esc(extra.join(', '))}</span>` : ''}${isMedium(s) ? '' : linesHtml(s.lines, 'lines small')}</div><span class="sk-lv">${lvOf(s) ? lvNum(lvOf(s)) : ''}</span></li>`;
}
// Compétences : liste à gauche (actives avec leur niveau, puis passives) ; la compétence choisie à droite, dans un
// hexagone entouré de ses 5 emplacements de soutien (le 1er, en haut, reçoit l'Activation Medium). Survol ou clic sur
// un soutien : ses détails sous l'hexagone. Au chargement, la compétence principale est choisie.
let SKL = [];
const supObj = (x) => (x ? (typeof x === 'string' ? { name: x } : x) : null);
// Niveau d'une compétence ou d'un soutien (format TOB1 §5) : level absent = le 20 choisi par le joueur ; level_guessed :
// niveau non lu (import du journal du jeu), 20 par défaut, affiché « 20 ? » en gris. Pas de niveau pour un soutien
// Noble/Magnificent (étoiles, obligatoires : sans elles c'est un soutien ordinaire) ni pour une Activation Medium.
const isMedium = (s) => /^Activation Medium/i.test((s && s.name) || '');
const lvOf = (s) => (s.stars || isMedium(s) ? null : { n: s.level != null ? String(s.level) : '20', guess: s.level_guessed === true });
const supLevel = (s) => { const l = lvOf(s); return l ? l.n : ''; };
const lvGuessed = (txt) => `<span class="lv-guess" title="${esc(vs('lvGuess'))}">${esc(txt)}</span>`;
const lvNum = (l) => (l.guess ? lvGuessed(`${l.n} ?`) : esc(l.n));
const lvWord = (l) => (l.guess ? lvGuessed(vs('level', { n: `${l.n} ?` })) : esc(vs('level', { n: l.n })));
function skillNotes(s) {
  const notes = [];
  if (s.granted_by) notes.push(vs('grantedBy', { x: s.granted_by }));
  if (s.passive && s.enabled === false) notes.push(vs('off'));
  if (s.fixed_level === true) notes.push(vs('fixedLv'));
  if (!s.passive && s.hand_cast === false) notes.push(vs('noHand'));
  if (!s.passive && Number(s.rotation_casts) > 0) notes.push(vs('rotCasts', { n: Number(s.rotation_casts) }));
  if (!s.passive && s.full_dps === true && !s.main) notes.push(vs('fullDps'));
  if (Array.isArray(s.module_affixes) && s.module_affixes.length) notes.push(s.module_affixes.join(', '));
  if (Array.isArray(s.ingredients) && s.ingredients.length) notes.push(s.ingredients.join(', '));
  return notes;
}
function skillsHtml(v) {
  const sk = v.skills || {};
  const act = (Array.isArray(sk.active) ? sk.active : []).filter((s) => s && s.name).map((s, i) => ({ ...s, key: 'a' + i, passive: false }));
  const pas = (Array.isArray(sk.passive) ? sk.passive : []).filter((s) => s && s.name).map((s, i) => ({ ...s, key: 'p' + i, passive: true }));
  SKL = [...act, ...pas];
  if (!SKL.length) return '';
  for (const s of SKL) s.main = s.name === sk.main;
  if (!SKL.some((s) => s.key === st.sk)) st.sk = (SKL.find((s) => s.main) || SKL[0]).key;
  st.sup = st.supKeep != null ? st.supKeep : 'core'; // supKeep : élément repris au retour de /data (render le vide)
  const item = (s) => `<button type="button" class="sk2-it${s.key === st.sk ? ' on' : ''}${s.passive && s.enabled === false ? ' off' : ''}" data-sk="${s.key}">${iconImg(skillIcon(s.name), 'sic')}<span class="sk2-nm">${s.main ? '★ ' : ''}${esc(s.name)}</span><span class="sk-lv">${lvNum(lvOf(s))}</span></button>`;
  return `<section class="bv-sec" id="skills"><h2>${esc(vs('skills'))}</h2>
    <div class="bv-sk2"><nav class="sk2-list" aria-label="${esc(vs('skills'))}">
      ${act.length ? `<div class="sk2-h">${esc(vs('active'))}</div>${act.map(item).join('')}` : ''}
      ${pas.length ? `<div class="sk2-h">${esc(vs('passive'))}</div>${pas.map(item).join('')}` : ''}
    </nav><div class="sk2-pane">${skillPane()}</div></div></section>`;
}
function skillPane() {
  const s = SKL.find((x) => x.key === st.sk);
  if (!s) return '';
  const raw = Array.isArray(s.supports) ? s.supports : [];
  // Emplacements 1 à 5 : rempli, vide (null dans le code TOB) ou verrouillé (absent du code).
  const slot = (i) => {
    const area = ` style="grid-area:s${i + 1}"`;
    if (i >= raw.length) return `<div class="sk2-slot lock"${area}><span class="sk2-hx"><i>${bi('lock')}</i></span><span class="sk2-sn muted">${esc(vs('locked'))}</span></div>`;
    const x = supObj(raw[i]);
    if (!x || !x.name) return `<div class="sk2-slot empty"${area}><span class="sk2-hx"></span><span class="sk2-sn muted">${esc(vs('empty'))}</span></div>`;
    const kind = /\(Magnificent\)/i.test(x.name) ? ' mag' : /\(Noble\)/i.test(x.name) ? ' nob' : /^Activation Medium/i.test(x.name) ? ' am' : '';
    const lv = lvOf(x);
    return `<button type="button" class="sk2-slot${kind}"${area} data-sup="${i}"><span class="sk2-hx">${iconImg(skillIcon(x.name), 'sic')}</span><span class="sk2-sn">${esc(x.name.replace(/\s*\((Noble|Magnificent)\)$/i, ''))}</span>${lv || x.stars ? `<span class="sk2-lv">${x.stars ? esc('★'.repeat(Math.max(1, Math.min(5, Number(x.stars) || 1)))) : lvNum(lv)}</span>` : ''}</button>`;
  };
  return `<div class="sk2-hexes">
      ${[0, 1, 2, 3, 4].map(slot).join('')}
      <button type="button" class="sk2-core${s.main ? ' main' : ''}" data-sup="core"><span class="sk2-ring"><span class="sk2-big">${iconImg(skillIcon(s.name), 'kic')}<span class="sk2-cn">${esc(s.name)}</span><span class="sk2-ck">${skillKind(s)}</span></span></span></button>
    </div>
    <div class="sk2-det" aria-live="polite">${supDetail(st.sup)}</div>`;
}
// HTML : genre et niveau (« 20 ? » si deviné). Passives : leur niveau aussi (level, 20 par défaut).
const skillKind = (s) => `${esc(vs(s.passive ? 'skPassiveOne' : 'skActiveOne'))}, ${lvWord(lvOf(s))}`;
// Ligne fixe sous l'hexagone pour l'élément choisi (clic, toucher ou clavier) : nom, genre et niveau, lien vers sa fiche
// /data. Toujours une ligne : la page ne bouge pas. Le détail (lignes, tags, valeurs, texte du jeu) est dans
// l'infobulle flottante (skTip), au survol ou au toucher.
// HTML (le niveau deviné porte son infobulle).
function supExtra(x) {
  const extra = [];
  const lv = lvOf(x);
  if (lv) extra.push(lvWord(lv));
  if (x.stars) extra.push(esc('★'.repeat(Math.max(1, Math.min(5, Number(x.stars) || 1)))));
  if (x.bonus) extra.push(esc(String(x.bonus)));
  if (x.fixed_level === true) extra.push(esc(vs('fixedLv')));
  return extra.join(', ');
}
function supDetail(i) {
  const s = SKL.find((x) => x.key === st.sk);
  if (!s) return '';
  const x = i != null && i !== 'core' ? supObj((s.supports || [])[i]) : null;
  const name = x ? x.name : s.name, sub = x ? supExtra(x) : skillKind(s);
  return `<div class="sk2-dh">${iconImg(skillIcon(name), 'sic')}<b>${esc(name)}</b>${sub ? ` <span class="muted small">${sub}</span>` : ''}<span class="sk2-link" data-q="${esc(name)}" data-l="${x ? 'supOpen' : 'skOpen'}"></span></div>`;
}
// Contenu de l'infobulle d'une compétence (i = 'core') ou d'un soutien : en-tête et lignes tout de suite, puis skInfo.
function skTipParts(s, i) {
  const x = i != null && i !== 'core' ? supObj((s.supports || [])[i]) : null;
  if (!x) {
    const notes = skillNotes(s);
    return { head: `<b>${esc(s.name)}</b><span class="hx-tiplv">${skillKind(s)}</span>${notes.length ? `<div class="muted small">${notes.map(esc).join(', ')}</div>` : ''}`, q: s.name, lv: supLevel(s) };
  }
  const sub = supExtra(x);
  // Activation Medium : le moteur refait ses lignes depuis line_tiers / values, une clé lines y est ignorée (§5).
  return { head: `<b>${esc(x.name)}</b>${sub ? `<span class="hx-tiplv">${sub}</span>` : ''}${isMedium(x) ? '' : linesHtml(x.lines, 'lines small')}`, q: x.name, lv: supLevel(x) || '' };
}
// Fiche /data d'une compétence ou d'un soutien, cherchée par nom (puis sans « (Noble) », puis après « X: »).
const skLinkCache = new Map();
async function skLink(name) {
  if (skLinkCache.has(name)) return skLinkCache.get(name);
  const tries = [...new Set([name, name.replace(/\s*\((Noble|Magnificent)\)$/i, ''), name.replace(/\s*\((Noble|Magnificent)\)$/i, '').replace(/^.*?:\s*/, '')])];
  let id = null;
  for (const q of tries) {
    try {
      const l = await fetch(`/api/data/v1/entities/skill?q=${encodeURIComponent(q)}&limit=8`).then((r) => r.json());
      const hit = (l.items || []).find((y) => String(y.name).toLowerCase() === q.toLowerCase());
      if (hit) { id = hit.id; break; }
    } catch { break; }
  }
  skLinkCache.set(name, id);
  return id;
}
// Ce que fait la compétence ou le soutien, d'après sa fiche /data (/api/data/v1/entities/skill/<id>) et son texte par
// niveau (/skillprog) : tags, valeurs chiffrées au niveau du build (dégâts, coût de mana…), puis la description du
// jeu au même niveau. Montré dans l'infobulle des compétences (skTip), où les mots-clés sont soulignés et définis.
const skEntCache = new Map();
// Couleur d'un tag par famille (classes .tg-* de data.css, comme sur /data) : clé = nom anglais du tag (« key » de l'API).
const SK_TAG_FAM = { fire: 'fire', cold: 'cold', lightning: 'lightning', erosion: 'erosion', physical: 'physical', spell: 'spell', attack: 'attack',
  melee: 'melee', 'slash-strike': 'melee', 'shadow-strike': 'melee', demolisher: 'melee', combo: 'melee',
  projectile: 'proj', ranged: 'proj', chain: 'proj', barrage: 'proj', parabolic: 'proj', horizontal: 'proj', vertical: 'proj', beam: 'proj',
  area: 'area', terra: 'area', persistent: 'sustain', aura: 'sustain', channeled: 'sustain', focus: 'sustain', empower: 'sustain',
  defensive: 'defense', restoration: 'defense', elixir: 'defense', summon: 'minion', minion: 'minion', 'synthetic-troop': 'minion', 'spirit-magus': 'minion', sentry: 'minion',
  mobility: 'mobility', warcry: 'debuff', curse: 'debuff', ultimate: 'special', 'base-skill': 'special', 'enhanced-skill': 'special', support: 'special' };
const skTagCls = (t) => { const f = SK_TAG_FAM[String(t.key || t.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')]; return f ? ` tg tg-${f}` : ''; };
const skJson = (url) => {
  if (!skEntCache.has(url)) skEntCache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return skEntCache.get(url);
};
const skNum = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString(LANG) : String(+v.toFixed(2))) : String(v));
// Ligne sans ses nombres : repère les lignes déjà montrées (lignes du build, bloc d'introduction répété).
const skNorm = (l) => String(l).replace(/[-+−–\d.,()%{}\s]+/g, ' ').trim().toLowerCase();
// Titre de bloc (« Pummel: », « Ember Projectile: »), pas une phrase qui finit par « : ».
const skHead = (l) => /^[^.:]{1,40}:\s*$/.test(String(l));
// Entités HTML restées dans le texte du jeu (« &nbsp; » seul en fin de bloc) : décodées ; la ligne vide est ensuite ôtée.
const SK_ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—' };
const skTxt = (l) => String(l).replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (m, n) => (n[0] === '#' ? String.fromCodePoint(n[1].toLowerCase() === 'x' ? parseInt(n.slice(2), 16) : +n.slice(1)) : SK_ENT[n.toLowerCase()] ?? m)).replace(/ /g, ' ');
async function skInfo(name, lvTxt, shown = []) {
  const id = await skLink(name);
  if (!id) return '';
  const e = await skJson(`/api/data/v1/entities/skill/${encodeURIComponent(id)}?lang=${encodeURIComponent(LANG)}`);
  if (!e) return '';
  const idx = await skJson('/skillprog/index.json');
  const slug = idx && idx[String((e.names && e.names.en) || name).toLowerCase()];
  const p = slug ? await skJson(`/skillprog/${encodeURIComponent(slug)}.json`) : null;
  const lv = Number(lvTxt) || 0;
  const max = Math.max(Number(e.levels && e.levels.max) || 0, p && !p.tier ? p.n || 0 : 0);
  const at = lv ? Math.min(lv, max || 20) : 20; // passives et soutiens sans niveau : niveau 20, celui du texte du jeu
  const k = at - 1;
  // Valeurs : séries nommées (pas les modèles de soutien, déjà dans le texte, ni le niveau de personnage requis).
  const stats = [];
  for (const sr of (e.levels && e.levels.series) || []) {
    if (sr.template || sr.tech || sr.key === 'charLevel') continue;
    const v = sr.values[Math.min(k, sr.values.length - 1)];
    if (v == null || (Array.isArray(v) && v[0] == null)) continue;
    const txt = sr.type === 'range' ? `${skNum(v[0])}–${skNum(v[1])}${sr.element ? ' ' + sr.element : ''}` : `${skNum(v)}${sr.unit === '%' ? '%' : sr.unit ? ' ' + sr.unit : ''}`;
    stats.push([sr.label, txt]);
  }
  // Stats de base de la carte du jeu (coût de mana, vitesse de lancement, recharge, efficacité, multiplicateur…), puis
  // l'attribut principal (et le multiplicateur / mana scellé du TOB quand la carte ne les a pas).
  const had = new Set(stats.map((x) => x[0]));
  for (const x of (e.stats && e.stats.items) || []) if (!had.has(x.label)) stats.push([x.label, x.value]);
  for (const f of e.facts || []) if (['mana', 'sealed', 'mainStat'].includes(f.key)) stats.push([f.label, f.value]);
  // Description au niveau : phrase d'introduction du jeu (écrite au niveau 20, ses nombres suivent le niveau) puis
  // les blocs du texte par niveau ; sans texte par niveau, celui du jeu (niveau 20).
  const tob = (e.description && e.description.blocks) || [];
  let blocks = tob.map((b) => b.split('\n').map(skTxt));
  if (p && !p.tier && p.tpl && p.vals && p.vals[Math.min(k, p.n - 1)]) {
    const row = p.vals[Math.min(k, p.n - 1)];
    const lines = p.tpl.map((b) => b.map((l) => skTxt(l.replace(/\{(\d+)\}/g, (m, j) => row[+j] ?? ''))));
    let lead = tob[0] ? tob[0].split('\n') : null;
    if (lead && p.n >= 20 && k !== 19) {
      const swap = new Map();
      p.vals[19].forEach((v, j) => { const a = String(v).replace(/^\+/, ''); const b = String(row[j]).replace(/^\+/, ''); if (a !== b && !swap.has(a)) swap.set(a, b); });
      const keys = [...swap.keys()].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (keys.length) { const re = new RegExp(`(?<![\\d.])(${keys.join('|')})(?![\\d.])`, 'g'); lead = lead.map((l) => l.replace(re, (m) => swap.get(m))); }
    } else if (lead && p.n < 20) lead = null;
    // Soutiens, passives, malédictions… : le texte du jeu redit le premier bloc (ou le commence), qui est plus complet.
    const first = lines[0] && lines[0][0] ? skNorm(lines[0][0]) : '';
    if (lead && first && !skHead(lines[0][0]) && skNorm(lead[0]).startsWith(first)) lead = null;
    blocks = [...(lead ? [lead] : []), ...lines];
  } else if (p && !p.tier && Array.isArray(p.levels) && p.levels[Math.min(k, p.n - 1)]) {
    blocks = p.levels[Math.min(k, p.n - 1)].map((b) => b.map((l) => skTxt(l.split('\u0001').join(''))));
  }
  // Texte du jeu seul (auras…) : un premier bloc résumé, redit en détail par le suivant.
  if (blocks.length > 1 && blocks[0][0] && blocks[1][0] && !skHead(blocks[1][0]) && skNorm(blocks[0][0]).startsWith(skNorm(blocks[1][0]))) blocks.shift();
  // Pas de répétition : une ligne déjà montrée par le build (lignes du soutien, valeur tirée), ni deux fois la même
  // ligne dans un bloc.
  const seen = new Set(shown.map(skNorm));
  blocks = blocks.map((b) => b.filter((l, i) => l.trim() && !(skNorm(l) && seen.has(skNorm(l))) && b.indexOf(l) === i));
  const desc = blocks.filter((b) => b.some((l) => l.trim() && !(skHead(l) && b.length === 1))).map((b) => {
    const ls = b.slice();
    const head = ls.length > 1 && skHead(ls[0]) ? ls.shift().replace(/:\s*$/, '') : null;
    return `<div class="sk2-db">${head ? `<h4>${esc(head)}</h4>` : ''}${ls.filter((l) => l.trim()).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
  }).join('');
  const tags = (e.tags || []).map((t) => `<span class="sk2-tag${skTagCls(t)}">${esc(t.name)}</span>`).join('');
  const note = !lv ? '' : lv > at ? vs('skAtMax', { n: at }) : stats.length || desc ? vs('skAtLv', { n: at }) : '';
  return `${tags ? `<div class="sk2-tags">${tags}</div>` : ''}
    ${stats.length ? `<div class="sk2-stats">${stats.map(([l, v]) => `<span><span class="muted">${esc(l)}</span> <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
    ${desc ? `<div class="sk2-desc">${desc}</div>` : ''}
    ${note || (desc && vs('skEnOnly')) ? `<div class="sk2-note muted">${esc([note, desc ? vs('skEnOnly') : ''].filter(Boolean).join(', '))}</div>` : ''}`;
}
const HOVER = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);
// Infobulle flottante des compétences et soutiens de l'hexagone (pas la liste de gauche, qui ne fait que choisir). Survol ou focus : un aperçu, qui
// se ferme en quittant l'élément. Clic (ou appui au toucher) : elle est épinglée et reste ouverte, reçoit la souris
// (ses mots-clés ont leur propre infobulle) et défile si elle dépasse l'écran ; tant qu'elle l'est, le survol d'un
// autre élément ne la remplace pas. Clic ailleurs, Échap ou nouveau clic sur le même élément : fermée. Un clic sur
// un autre élément épingle celui-là. Les mots-clés du texte y sont soulignés et définis en bas (kwMark).
const skTip = (() => {
  let el = null, on = null, onKey = '', pinned = false, tok = 0;
  const box = () => {
    if (!el) {
      el = document.createElement('div'); el.id = 'skTip'; el.className = 'hx-tip sk-tip'; el.setAttribute('role', 'tooltip'); document.body.appendChild(el);
      el.addEventListener('scroll', () => kwTip.hide(), { passive: true }); // kwTip : défini plus bas, prêt bien avant
    }
    return el;
  };
  const place = (a) => {
    if (!a.isConnected) return;
    const b = box(), r = a.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
    let x = r.right + 10, y = r.top;
    if (x + w > innerWidth - 8) x = r.left - w - 10;
    if (x < 8) { x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); y = r.bottom + 6; if (y + h > innerHeight - 8) y = r.top - h - 6; }
    y = Math.max(8, Math.min(y, innerHeight - h - 8));
    b.style.left = `${x}px`; b.style.top = `${y}px`;
  };
  const hide = () => {
    if (el) { el.style.display = 'none'; el.classList.remove('pin'); }
    if (on || pinned) kwTip.hide();
    on = null; onKey = ''; pinned = false; tok++;
  };
  const show = async (a, s, i) => {
    if (!s) return;
    const key = `${s.key}|${i}`;
    if (on === a && onKey === key && el && el.style.display === 'block') return; // déjà affichée (aperçu puis clic)
    const me = ++tok;
    on = a; onKey = key;
    const P = skTipParts(s, i), b = box();
    b.scrollTop = 0;
    b.innerHTML = `${P.head}<div class="sk2-info"></div>`;
    b.querySelectorAll('[data-dxa]').forEach((n) => n.removeAttribute('data-dxa'));
    b.style.display = 'block';
    kwMark(b);
    place(a);
    const shown = [...b.querySelectorAll('.lines li')].map((li) => li.textContent);
    const html = await skInfo(P.q, P.lv, shown).catch(() => '');
    if (me !== tok || !html) return;
    b.querySelector('.sk2-info').innerHTML = html;
    b.querySelectorAll('.kw-gl').forEach((g) => g.remove());
    b.removeAttribute('data-kwg');
    kwMark(b);
    place(a);
  };
  // Aperçu (survol, focus) : rien tant qu'une infobulle est épinglée.
  const peek = (a, s, i) => { if (!pinned) show(a, s, i); };
  const unpeek = () => { if (!pinned) hide(); };
  // Clic : épingle (ou ferme si c'est déjà l'élément épinglé).
  const toggle = (a, s, i) => {
    if (pinned && on === a && onKey === `${s && s.key}|${i}`) { hide(); return; }
    if (pinned && on !== a) hide();
    pinned = true;
    box().classList.add('pin');
    show(a, s, i);
  };
  window.addEventListener('scroll', () => { if (pinned) { if (on) place(on); } else if (HOVER) hide(); }, { passive: true });
  window.addEventListener('resize', () => { if (pinned && on) place(on); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (on || pinned)) hide(); });
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target : null;
    if (on && !(t && (t.closest('[data-sktip]') || t.closest('#skTip')))) hide();
  });
  return { peek, unpeek, toggle, hide };
})();
function skillEvents(root) {
  const box = root.querySelector('.bv-sk2');
  if (!box) return;
  const pane = box.querySelector('.sk2-pane');
  const fillLink = async (det) => {
    const a = det.querySelector('.sk2-link');
    if (!a || !a.dataset.q) return;
    const id = await skLink(a.dataset.q);
    if (id && a.isConnected) a.innerHTML = `<a href="/data?k=skill&amp;id=${encodeURIComponent(id)}">${esc(vs(a.dataset.l))} →</a>`;
  };
  // Clic, toucher ou clavier : l'élément devient le choix (ligne sous l'hexagone). Le survol ne montre que l'infobulle.
  const pick = (i) => {
    if (st.sup === i) return;
    st.sup = i;
    const det = pane.querySelector('.sk2-det');
    det.innerHTML = supDetail(i);
    fillLink(det);
    pane.querySelectorAll('[data-sup]').forEach((b) => b.classList.toggle('on', b.dataset.sup === String(i)));
  };
  // Infobulle d'un déclencheur : aperçu au survol / focus ; le clic (ou l'appui) l'épingle (tapTip).
  const tip = (a, sOf, i) => {
    a.dataset.sktip = '';
    if (HOVER) {
      a.addEventListener('mouseenter', () => skTip.peek(a, sOf(), i));
      a.addEventListener('mouseleave', skTip.unpeek);
    }
    a.addEventListener('focus', () => { if (HOVER) skTip.peek(a, sOf(), i); });
    a.addEventListener('blur', () => { if (HOVER) skTip.unpeek(); });
  };
  const tapTip = (a, s, i) => skTip.toggle(a, s, i);
  const cur = () => SKL.find((x) => x.key === st.sk);
  const wire = () => {
    pane.querySelectorAll('[data-sup]').forEach((b) => {
      const i = b.dataset.sup === 'core' ? 'core' : Number(b.dataset.sup);
      tip(b, cur, i);
      b.onfocus = () => pick(i);
      b.onclick = () => { pick(i); tapTip(b, cur(), i); };
      b.classList.toggle('on', b.dataset.sup === String(st.sup));
    });
    fillLink(pane.querySelector('.sk2-det'));
  };
  // Liste de gauche : le clic (ou Entrée, Espace, toucher) choisit la compétence montrée dans l'hexagone. Pas
  // d'infobulle, elle recouvrirait l'hexagone ; ce clic ferme celle qui serait ouverte (clic hors [data-sktip]).
  box.querySelectorAll('.sk2-it').forEach((b) => {
    b.onclick = () => {
      if (st.sk === b.dataset.sk) return;
      st.sk = b.dataset.sk; st.sup = 'core';
      box.querySelectorAll('.sk2-it').forEach((x) => x.classList.toggle('on', x === b));
      pane.innerHTML = skillPane();
      wire();
    };
  });
  wire();
}

// Rareté d'une mémoire (0 Normale … 4 Ultime), qui donne sa couleur en jeu. Chaque rareté a un niveau max (tables du
// jeu, tli-dps-calc data/derived/memories.json, « levels[].cap » : Normale 10, Magique 20, Rare 30, Épique 40,
// Ultime 50) : un niveau au-dessus du plafond d'une rareté impose la suivante (31-40 Épique, 41-50 Ultime). On prend
// la rareté du code TOB, relevée si son niveau l'exige ; sans rareté, celle du niveau. -1 : inconnue.
const MEM_CAP = [10, 20, 30, 40, 50];
function memRarity(mem) {
  const lv = Number(mem && mem.level) || 0;
  const i = MEM_CAP.findIndex((c) => lv <= c);
  const byLv = lv > 0 ? (i < 0 ? MEM_CAP.length - 1 : i) : -1;
  const r = Number.isInteger(mem && mem.rarity) && mem.rarity >= 0 && mem.rarity < MEM_CAP.length ? mem.rarity : -1;
  return Math.max(r, byLv);
}
function memoryCard(m) {
  const mem = m.memory || {};
  const rar = memRarity(mem);
  const meta = [];
  if (rar >= 0) meta.push(vs('rarity')[rar] || '');
  if (mem.level) meta.push(vs('lv', { n: mem.level }));
  if (!m.memory && m.trait_level_bonus) meta.push(`+${m.trait_level_bonus}`);
  // Lignes du code TOB dans l'ordre du jeu : stat de base, affixes fixes, affixes aléatoires, puis la renaissance.
  const L = (Array.isArray(m.lines) ? m.lines : []).slice();
  const nf = Array.isArray(mem.fixed) ? mem.fixed.length : 0, nr = Array.isArray(mem.random) ? mem.random.length : 0;
  let body = '';
  if (m.memory && L.length >= 1 + nf + nr) {
    const grp = (title, arr, cls, ctx) => (arr.length ? `<div class="mem-grp ${cls}"><div class="mem-gt">${esc(title)}</div>${linesHtml(arr, 'lines', ctx)}</div>` : '');
    const src = m.name || '';
    body = grp(vs('memBase'), L.slice(0, 1), '', { src, sec: 'base' }) + grp(vs('memFixed'), L.slice(1, 1 + nf), '', { src, sec: 'fixed' }) + grp(vs('memRandom'), L.slice(1 + nf, 1 + nf + nr), 'rnd', { src, sec: 'random' }) + grp(vs('memRevival'), L.slice(1 + nf + nr), 'rev', { src: 'Memory Revival', sec: 'revival' });
  } else body = linesHtml(m.lines, 'lines', { src: m.name || '' });
  return `<div class="bv-mem${rar >= 0 ? ` r-mem${rar}` : ''}"><div class="mem-head">${iconImg(memIcon(m.name), 'mic')}<div><div class="slot">${esc(m.slot || '')}</div><div class="iname"><span${dxAttr(m.name, 'goods')}>${esc(m.name || '?')}</span></div>
    ${meta.length ? `<div class="muted small">${esc(meta.filter(Boolean).join(', '))}</div>` : ''}</div></div>${body}</div>`;
}
// Arbre de traits de la variante du build (même dessin que /data) : les traits choisis ressortent, les autres s'effacent ;
// au survol, l'effet du trait. Rien si l'arbre n'est pas connu (la liste des traits s’affiche alors à la place).
function heroTreeHtml(h, nodes) {
  if (!h || typeof treeHtml !== 'function' || !Array.isArray(HX_HEROES)) return '';
  const rootId = String((h.traits && h.traits[0] && h.traits[0].id) || '');
  let t = null;
  for (const x of HX_HEROES) for (const y of x.trees) if (y.nodes.some((n) => n.id === rootId)) t = y;
  if (!t) return '';
  const pick = new Set(nodes.map((n) => String(n.name || '').toLowerCase()).filter(Boolean));
  return `<div class="bv-herotree" data-dxc${dxAttr(h.traits && h.traits[0] && h.traits[0].name, 'hero-trait')}>${treeHtml(t, { pick })}${typeof herbsHtml === 'function' ? herbsHtml(t) : ''}</div>`;
}
function heroHtml(v, b) {
  const tr = v.traits || {};
  const h = heroOf(v);
  const traitIcon = (n) => (ICONS.trait && ICONS.trait[n]) || (h && (h.traits.find((x) => x.name === n) || {}).icon) || '';
  const traitFx = (n) => ((h && (h.traits.find((x) => x.name === n) || {}).effects) || []).filter((l) => !/\$\(|function\s*\(/.test(l)).map((l) => l.replace(/\s*Skill Shop\s*\/.*$/, '').trim()).filter(Boolean);
  const nodes = Array.isArray(tr.nodes) && tr.nodes.length ? tr.nodes : [tr.tree ? { name: slugName(tr.tree), level: 1 } : null, ...(tr.picks || []).filter(Boolean).map((n) => ({ name: n }))].filter(Boolean);
  const mems = (Array.isArray(v.hero_memories) ? v.hero_memories : []).filter(Boolean);
  const worn = new Set(Object.values(v.memory_equipped || {}));
  const spare = (Array.isArray(b.memory_inventory) ? b.memory_inventory : []).filter((m) => m && !worn.has(m.id));
  if (!nodes.length && !mems.length) return '';
  const treeH = heroTreeHtml(h, nodes);
  const trLv = treeH ? nodes.filter((n) => n && n.name && n.level != null) : [];
  return `<section class="bv-sec" id="hero"><h2>${esc(vs('hero'))}</h2>
    ${treeH}${trLv.length ? `<p class="muted small bv-trlv">${esc(vs('trLevels'))} : ${trLv.map((n) => `<span${dxAttr(n.name, 'hero-trait')}>${esc(n.name)}</span> <b>${esc(String(n.level))}</b>`).join(', ')}</p>` : ''}
    ${nodes.length && !treeH ? `<h3>${esc(vs('traits'))}</h3><div class="bv-traits">${nodes.map((n) => `<div class="bv-trait" title="${esc(traitFx(n.name).join('\n'))}">${iconImg(traitIcon(n.name), 'tic')}<div><div class="sname"><span${dxAttr(n.name, 'hero-trait')}>${esc(n.name)}</span></div>${n.level != null ? `<div class="muted small">${esc(vs('level', { n: n.level }))}</div>` : ''}</div></div>`).join('')}</div>` : ''}
    ${mems.length ? `<h3>${esc(vs('memories'))}</h3><div class="bv-mems">${mems.map(memoryCard).join('')}</div>` : ''}
    ${spare.length ? `<details class="bv-fold"><summary>${esc(vs('spareMem', { n: spare.length }))}</summary><div class="bv-mems">${spare.map(memoryCard).join('')}</div></details>` : ''}</section>`;
}

// Traits de héros du build (minuscules) : certains remplacent des talents (Prophecy of Revelation : 4e panneau activé).
function buildTraits() {
  const tr = (st.build && st.build.traits) || {};
  const names = [...(Array.isArray(tr.nodes) ? tr.nodes.map((n) => n && n.name) : []), ...(Array.isArray(tr.picks) ? tr.picks : [])];
  return new Set(names.filter(Boolean).map((x) => String(x).toLowerCase()));
}
// Prisme (règles TOB, docs prisms.md) : effet de base, lignes, effets aléatoires (slot2 / slot3, plusieurs lignes
// jointes par « | »). core_add / core_replace : lignes ajoutées au talent principal de la page / qui le remplacent ;
// elles ne comptent que si la page a un talent principal choisi.
const prismSplit = (l) => String(l || '').split(/\s*\n\s*|\s+\|\s+/).map((x) => x.trim()).filter(Boolean);
function prismLines(pr) {
  return [pr.base_text, ...(pr.lines || []), pr.slot2, pr.slot3].filter(Boolean).flatMap(prismSplit);
}
// En-tête d'un prisme d'ajout : « Adds an additional effect to the Core Talent on the God of Might/…/God of Machines
// Advanced Talent Panel: » ; les lignes qui le suivent dans l'effet de base sont celles ajoutées au talent principal.
const PRISM_ADD_HEAD = /^Adds an additional effect to the Core Talent on .+ Advanced Talent Panel:?$/i;
// { add, rep, base } : lignes ajoutées au talent principal / qui le remplacent, lignes de l'effet de base. Un code sans
// core_add (ancien, ou écrit par un autre outil) : lignes tirées de l'effet de base d'un prisme d'ajout.
function prismCore(pr) {
  const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []).map((l) => String(l).trim()).filter(Boolean);
  const base = prismSplit(pr && pr.base_text);
  let add = arr(pr && pr.core_add);
  const rep = arr(pr && pr.core_replace);
  if (!add.length && !rep.length && base.length > 1 && PRISM_ADD_HEAD.test(base[0])) add = base.slice(1);
  return { add, rep, base };
}
// Taille de la zone du prisme (« 3x4 ») : seulement s'il en a une (trees.js, prismArea : effet « within the area »).
function prismAreaTxt(pr) {
  const a = pr && typeof prismArea === 'function' ? prismArea(pr) : null;
  return a ? `${a[0]}x${a[1]}` : '';
}
function prismCoreHtml(pr, cores) {
  const { add, rep, base } = prismCore(pr);
  if (!add.length && !rep.length) return '';
  const sec = (k, ls) => (ls.length ? `<span class="tx-tipsec">${esc(vs(k))}</span><ul class="hx-fx">${ls.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '');
  // Lignes déjà écrites dans l'effet de base (prisme d'ajout) : pas répétées.
  const note = cores.length ? vs('coreOn', { c: cores.join(', ') }) : vs('coreNone');
  return `${sec('coreAdd', add.filter((l) => !base.includes(l)))}${sec('coreRep', rep)}<span class="tx-tipnote">${esc(note)}</span>`;
}
// Lignes du prisme (encadré sous la grille), reliées à /data. L'en-tête d'un prisme d'ajout est le même pour tous :
// seul il mènerait au premier de ces prismes ; il prend le lien de sa première ligne d'effet (celui du bon prisme).
function prismLinesHtml(pr) {
  const L = prismLines(pr), base = prismSplit(pr.base_text);
  const ctx = esc(JSON.stringify({ src: 'Ethereal Prism' }));
  const via = (l) => (base.length > 1 && l === base[0] && PRISM_ADD_HEAD.test(l) ? ` data-dxt="${esc(base[1])}"` : '');
  return L.length ? `<ul class="lines small">${L.map((l) => `<li data-dxa data-dxo="${ctx}"${via(l)}>${esc(l)}</li>`).join('')}</ul>` : '';
}
// Une page de talents : nom du plateau, cœurs, grille 7 × 5 (points posés sur chaque nœud), prisme, image inversée.
function talentPage(p, i) {
  const role = vs('page')[i] || '';
  if (!p || !p.board) return `<div class="bv-tpage empty"><div class="slot">${esc(role)}</div><div class="muted">${esc(vs('emptyPage'))}</div></div>`;
  const tree = treeOf(p.board);
  const pts = new Map();
  let total = 0;
  const prismAt = p.prism && Array.isArray(p.prism.slot) ? `${p.prism.slot[0]},${p.prism.slot[1]}` : '';
  // Règles TOB : la case du prisme remplace son talent, les points qui y sont posés ne comptent pas.
  for (const n of Array.isArray(p.nodes) ? p.nodes : []) if (Array.isArray(n) && `${n[0]},${n[1]}` !== prismAt) { pts.set(`${n[0]},${n[1]}`, Number(n[2]) || 0); total += Number(n[2]) || 0; }
  const invAt = p.inverse && Array.isArray(p.inverse.slot) ? `${p.inverse.slot[0]},${p.inverse.slot[1]}` : '';
  const known = new Map(((tree && tree.nodes) || []).map((n) => [`${n.col},${n.row}`, n]));
  const cores = (Array.isArray(p.core) ? p.core : []).filter(Boolean);
  let grid = '';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
    const k = `${c},${r}`, n = known.get(k), got = pts.get(k) || 0;
    if (k === prismAt) { grid += `<div class="tn prism" title="${esc(p.prism.name || vs('prism'))}">◆</div>`; continue; }
    if (k === invAt) { grid += `<div class="tn inv" title="${esc(p.inverse.name || vs('inverse'))}">◇</div>`; continue; }
    if (!n && !got) { grid += '<div class="tn none"></div>'; continue; }
    const tip = n ? `${n.name}${n.effects ? '\n' + n.effects.join('\n') : ''}` : '';
    grid += `<div class="tn ${got ? 'on' : ''} ${n ? n.kind || '' : ''}" title="${esc(tip)}">${n && n.icon ? `<img src="${esc(n.icon)}" alt="" loading="lazy">` : ''}${got ? `<b>${got}${n && n.max ? `/${n.max}` : ''}</b>` : ''}</div>`;
  }
  const coreInfo = (name) => (tree && tree.core.find((c) => c.name === name)) || null;
  // Talent principal touché par le prisme (règles TOB) : lignes ajoutées après les siennes, ou qui les remplacent.
  const pc = p.prism ? prismCore(p.prism) : { add: [], rep: [] };
  const coreTip = (c, ci) => {
    const sec = (k, ls) => (ls.length ? `<span class="tx-tipsec">${esc(vs(k))}</span><ul class="hx-fx">${ls.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '');
    const own = ci ? `<ul class="hx-fx">${(ci.effects || []).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
    if (!ci && !pc.add.length && !pc.rep.length) return '';
    return `<span class="hx-tipsrc" hidden><b>${esc(ci ? ci.name : c)}</b>${pc.rep.length ? sec('prismRep', pc.rep) : own + sec('prismAdd', pc.add)}</span>`;
  };
  const prismed = pc.add.length || pc.rep.length;
  // Grille de /data (trees.js) quand l'arbre est connu : liaisons, points posés « x/max », infobulles.
  if (tree && typeof talentBoardHtml === 'function') {
    const pTip = p.prism ? `<b>${esc(p.prism.name || vs('prism'))}</b>${prismAreaTxt(p.prism) ? `<span class="hx-tiplv">${esc(prismAreaTxt(p.prism))}</span>` : ''}<ul class="hx-fx">${prismLines(p.prism).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${prismCoreHtml(p.prism, cores)}` : '';
    const iTip = p.inverse ? `<b>${esc(p.inverse.name || vs('inverse'))}</b><ul class="hx-fx">${['micro', 'medium', 'legendary'].filter((k) => p.inverse[k] != null).map((k) => `<li>${esc(k)} ${p.inverse[k] > 0 ? '+' : ''}${esc(p.inverse[k])}%</li>`).join('')}</ul>` : '';
    grid = talentBoardHtml(tree, { points: pts, prism: prismAt || null, inverse: invAt || null, prismName: p.prism && p.prism.name, prismInfo: p.prism || null, inverseName: p.inverse && p.inverse.name,
      prismIcon: p.prism ? prismIcon(p.prism) : null, prismTip: pTip, inverseIcon: INVERSE_ICON, inverseTip: iTip, inverseInfo: p.inverse || null, traits: i === 3 ? buildTraits() : new Set() });
  }
  const pr = p.prism;
  return `<div class="bv-tpage">
    <div class="thead">${iconImg(tree && tree.icon ? tree.icon : '', 'bic')}<div><div class="slot">${esc(role)}</div><div class="sname">${esc(tree ? tree.name : slugName(p.board))}${tree && tree.slug && typeof talentHref === 'function' ? ` <a class="dxl" href="${esc(talentHref(tree.slug))}" title="${esc(vs('dxOpen'))}" aria-label="${esc(vs('dxOpen'))}">↗</a>` : ''}</div><div class="muted small">${esc(vs('points', { n: total }))}</div></div></div>
    ${cores.length ? `<div class="cores">${cores.map((c) => { const ci = coreInfo(c); return `<span class="core hx-n" tabindex="0"${dxAttr(c, 'talent')}>${ci && ci.icon ? `<img src="${esc(ci.icon)}" alt="">` : ''}${esc(c)}${prismed ? `<span class="cpr" title="${esc(vs(pc.rep.length ? 'prismRep' : 'prismAdd'))}">◆</span>` : ''}${coreTip(c, ci)}</span>`; }).join('')}</div>` : ''}
    ${tree && typeof talentBoardHtml === 'function' ? grid : `<div class="tgrid">${grid}</div>`}
    ${pr ? `<div class="prismbox">${iconImg(prismIcon(pr), 'pic')}<b${dxAttr(pr.name, 'goods')}>${esc(pr.name || vs('prism'))}</b>${prismAreaTxt(pr) ? ` <span class="muted small">${esc(prismAreaTxt(pr))}</span>` : ''}${prismLinesHtml(pr)}${prismCoreHtml(pr, cores)}</div>` : ''}
    ${p.inverse ? `<div class="prismbox">${iconImg(INVERSE_ICON, 'pic')}<b${dxAttr(p.inverse.name || 'Inverse Image', 'goods')}>${esc(p.inverse.name || vs('inverse'))}</b> <span class="muted small">${esc(['micro', 'medium', 'legendary'].filter((k) => p.inverse[k] != null).map((k) => `${k} ${p.inverse[k] > 0 ? '+' : ''}${p.inverse[k]}%`).join(', '))}</span></div>` : ''}
  </div>`;
}
function talentsHtml(v) {
  const T = Array.isArray(v.talents) ? v.talents : [];
  if (!T.some((p) => p && p.board)) return '';
  return `<section class="bv-sec" id="talents"><h2>${esc(vs('talents'))}</h2><div class="bv-tpages">${[0, 1, 2, 3].map((i) => talentPage(T[i], i)).join('')}</div></section>`;
}

const SLATE_COLORS = ['#e5864a', '#5aa9e6', '#8fd16a', '#c77dff', '#f2c14e', '#4ecdc4', '#ff6b9a', '#a3a86b', '#7f8cff', '#e07a5f', '#68d8a0', '#d4a5ff'];
function slateName(s) {
  if (s.kind === 'netherking') return `${s.name || "Nether King's Divinity"}${s.divinity ? ` (${s.divinity})` : ''}`;
  if (s.kind === 'god') return s.name || `${s.god || ''} (${s.shape || ''})`;
  return s.name || s.slate || s.shape || '?';
}
// Nom de la fiche /data d'une tablette : divinité d'un dieu ou du Nether King (objets du jeu) ; sinon son propre nom.
function slateDx(s) {
  if (s.kind === 'netherking' && s.divinity) return `Nether King's Divinity: ${s.divinity}`;
  if (s.kind === 'god' && s.god) return `${s.god}${/s$/.test(s.god) ? "'" : "'s"} Divinity`;
  return slateName(s);
}
// Nether King : effet de bannissement choisi (Banishment) ; Sparks : côté d'où viennent ses lignes (§9).
const slateMeta = (s) => [s.kind === 'netherking' && s.effect ? String(s.effect) : '', s.kind === 'sparks' && s.side ? vs('side', { x: s.side }) : ''].filter(Boolean).join(', ');
function slatesHtml(v) {
  const S = (Array.isArray(v.slates) ? v.slates : []).filter(Boolean);
  if (!S.length) return '';
  const placed = [], spare = [];
  const owner = new Map();
  S.forEach((s) => {
    const cells = slateCells(s);
    if (!cells) { spare.push(s); return; }
    const idx = placed.length;
    placed.push({ s, cells, color: SLATE_COLORS[idx % SLATE_COLORS.length] });
    cells.forEach(([c, r], k) => { if (!owner.has(`${c},${r}`)) owner.set(`${c},${r}`, { idx, first: k === 0 }); });
  });
  let board = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
    if (!onBoard(c, r)) { board += '<div class="sc out"></div>'; continue; }
    const o = owner.get(`${c},${r}`);
    if (!o) { board += '<div class="sc"></div>'; continue; }
    const p = placed[o.idx];
    // Bords entre deux cases d'une même tablette effacés : chaque tablette se lit comme une pièce.
    const same = (dc, dr) => { const x = owner.get(`${c + dc},${r + dr}`); return x && x.idx === o.idx; };
    const cls = ['sc', 'on', same(0, -1) ? 'jt' : '', same(0, 1) ? 'jb' : '', same(-1, 0) ? 'jl' : '', same(1, 0) ? 'jr' : ''].join(' ');
    board += `<div class="${cls}" style="--sc:${p.color}" title="${esc(slateName(p.s))}">${o.first ? `<span>${o.idx + 1}</span>` : ''}</div>`;
  }
  const card = (p, i) => {
    const s = p ? p.s : i;
    const lines = Array.isArray(s.effective_lines) && s.effective_lines.length ? s.effective_lines : s.lines;
    return `<div class="bv-slate">${p ? `<span class="sw" style="--sc:${p.color}">${placed.indexOf(p) + 1}</span>` : ''}<div><div class="sname"><span${dxAttr(slateDx(s), 'goods')}>${esc(slateName(s))}</span></div>
      ${slateMeta(s) ? `<div class="muted small">${esc(slateMeta(s))}</div>` : ''}${s.status ? `<div class="muted small">${esc(s.status)}</div>` : ''}${linesHtml(lines, 'lines small', { src: 'slate' })}
      ${Array.isArray(s.core_talents) && s.core_talents.length ? `<div class="muted small">${esc(vs('cores'))}: ${esc(s.core_talents.join(', '))}</div>` : ''}</div></div>`;
  };
  return `<section class="bv-sec" id="slates"><h2>${esc(vs('slates'))}</h2>
    <div class="bv-slates"><div class="sboard">${board}</div><div class="slist">${placed.map((p) => card(p)).join('')}</div></div>
    ${spare.length ? `<details class="bv-fold"><summary>${esc(vs('spareSlates', { n: spare.length }))}</summary><div class="slist">${spare.map((s) => card(null, s)).join('')}</div></details>` : ''}</section>`;
}

function pactsHtml(v) {
  const P = (Array.isArray(v.pactspirits) ? v.pactspirits : []).filter((p) => p && p.name);
  if (!P.length) return '';
  return `<section class="bv-sec" id="pacts"><h2>${esc(vs('pacts'))}</h2><div class="bv-pacts">${P.map((p) => `<div class="bv-pact">
    <div class="shead">${iconImg(ICONS.pact && ICONS.pact[p.name], 'kic')}<div><div class="sname"><span${dxAttr(p.name, 'pactspirit')}>${esc(p.name)}</span></div><div class="muted small">${esc([p.level != null ? vs('level', { n: p.level }) : '', p.active != null ? vs('active10', { n: p.active }) : ''].filter(Boolean).join(', '))}</div></div></div>
    ${linesHtml(sumLines(p.lines), 'lines small')}</div>`).join('')}</div></section>`;
}

function followerHtml(v) {
  const f = v.follower;
  if (!f || !(f.name || f.innate || (f.skills && f.skills.length))) return '';
  const sk = (s, tag) => {
    if (!s || !s.name) return '';
    const tb = tartarusBase(s.name);
    const ic = skillIcon(s.name) || skillIcon(tb.base);
    return `<div class="bv-skill"><div class="shead">${iconImg(ic, 'kic')}<div><div class="sname"><span${dxAttr(tb.base, 'skill')}>${esc(s.name)}</span></div>${tag ? `<div class="muted small">${esc(tag)}</div>` : ''}</div></div>
    ${(s.supports || []).filter(Boolean).length ? `<ul class="sups">${s.supports.filter(Boolean).map((x) => supportHtml(typeof x === 'string' ? { name: x } : x)).join('')}</ul>` : ''}
    <details class="bv-skdet" data-skill="${esc(tb.base)}"><summary class="small">${esc(vs('skDetails'))}</summary><div class="bv-skdesc muted small">…</div></details></div>`;
  };
  const letter = f.letter && f.letter.title ? [f.letter.title, f.letter.rarity].filter(Boolean).join(', ') : '';
  // Fiche /data du suivant : sa lettre de recommandation (« Ajax Iron Curtain » -> « Recommendation Letter - Iron Curtain »).
  const fT = `${(f.letter && f.letter.title) || ''} ${f.name || ''}`;
  const fKey = Object.keys(FOLLOWER_ICON).sort((a, b) => b.length - a.length).find((x) => fT.includes(x));
  const fLetter = fKey ? `Recommendation Letter - ${fKey}` : '';
  return `<section class="bv-sec" id="follower"><h2>${esc(vs('follower'))}</h2>
    <div class="bv-fhead">${iconImg(followerIcon(f), 'fic')}<div><div class="sname big"><span${dxAttr(fLetter, 'goods')}>${esc(f.name || '')}</span></div>${letter && letter !== f.name ? `<div class="muted small"><span${dxAttr(fLetter, 'goods')}>${esc(letter)}</span></div>` : ''}</div></div>
    <div class="bv-skills">${sk(f.innate, vs('innate'))}${(f.skills || []).map((s) => sk(s)).join('')}</div>
    ${(f.player_lines || []).length ? `<h3>${esc(vs('playerLines'))}</h3>${linesHtml(f.player_lines)}` : ''}${linesHtml(f.custom_lines)}</section>`;
}

function configHtml(v, b) {
  const c = v.config || {};
  const e = c.enemy || {};
  const rows = [];
  rows.push(`<div><h3>${esc(vs('enemy'))}</h3><ul class="kv"><li>${esc(vs('res'))} <b>${esc(e.resistance ?? 30)}%</b></li><li>${esc(vs('armorP'))} <b>${esc(e.armor_physical ?? 50)}%</b></li><li>${esc(vs('armorNP'))} <b>${esc(e.armor_non_physical ?? 30)}%</b></li></ul></div>`);
  const chips = (a, cls = '') => (a.length ? a.map((x) => `<span class="chip ${cls}">${esc(x)}</span>`).join('') : `<span class="muted">${esc(vs('none'))}</span>`);
  rows.push(`<div><h3>${esc(vs('flagsOn'))}</h3>${chips(Array.isArray(c.flags) ? c.flags : [])}${Array.isArray(c.flags_off) && c.flags_off.length ? `<h3>${esc(vs('flagsOff'))}</h3>${chips(c.flags_off, 'off')}` : ''}</div>`);
  const vars = Object.entries(c.vars || {});
  if (vars.length) rows.push(`<div><h3>${esc(vs('vars'))}</h3><ul class="kv">${vars.map(([k, x]) => `<li>${esc(k)} <b>${esc(x)}</b></li>`).join('')}</ul></div>`);
  if (Array.isArray(v.extra_lines) && v.extra_lines.length) rows.push(`<div><h3>${esc(vs('extra'))}</h3>${linesHtml(v.extra_lines)}</div>`);
  const dummy = Array.isArray(b.dummy_tests) ? b.dummy_tests.filter((d) => d && d.average_dps) : [];
  if (dummy.length) rows.push(`<div><h3>${esc(vs('dummy'))}</h3><ul class="kv">${dummy.map((d) => `<li>${esc(d.label || '')} <b>${esc(compact(Number(d.average_dps)))}</b></li>`).join('')}</ul></div>`);
  return `<section class="bv-sec" id="config"><h2>${esc(vs('config'))}</h2><div class="bv-config">${rows.join('')}</div>
    ${typeof b._comment === 'string' && b._comment.trim() ? `<h3>${esc(vs('notes'))}</h3><p class="note">${esc(b._comment)}</p>` : ''}</section>`;
}

// ---------------- Notes du build (notes, TorchOfBuilding 0.12.0+) ----------------
// Un petit HTML par onglet de l'appli. Un code fait à la main peut y mettre n'importe quoi : on ne garde que les
// balises de la liste et, sur <span>, une couleur #rrggbb ; le reste est réécrit (texte échappé), jamais injecté tel quel.
const NOTE_KEYS = ['hero', 'talents', 'slates', 'pactspirits', 'follower', 'skills', 'gear', 'config'];
const NOTE_TAGS = new Set(['p', 'ul', 'li', 'br', 'b', 'i', 'u', 'span']);
const NOTE_DROP = new Set(['script', 'style', 'template', 'iframe', 'frame', 'object', 'embed', 'noscript', 'textarea', 'select', 'option', 'svg', 'math', 'head', 'title', 'meta', 'link', 'button', 'input', 'form', 'img', 'video', 'audio', 'canvas']);
const NOTE_BLOCK = new Set(['body', 'ul', 'ol', 'html']); // espaces seuls entre blocs : pas de ligne vide en pre-wrap
function cleanNote(html) {
  if (typeof html !== 'string' || !html.trim()) return '';
  let doc;
  try { doc = new DOMParser().parseFromString(html.slice(0, 100000), 'text/html'); } catch { return ''; }
  const walk = (node, depth) => {
    let out = '';
    for (const c of node.childNodes) {
      if (c.nodeType === 3) {
        if (NOTE_BLOCK.has(node.nodeName.toLowerCase()) && !c.nodeValue.trim()) continue;
        out += esc(c.nodeValue);
        continue;
      }
      if (c.nodeType !== 1 || depth > 30) continue;
      const tag = c.nodeName.toLowerCase();
      if (NOTE_DROP.has(tag)) continue;
      if (tag === 'br') { out += '<br>'; continue; }
      const inner = walk(c, depth + 1);
      if (!NOTE_TAGS.has(tag)) { out += inner; continue; }
      if (tag === 'p' && !inner) { out += '<p><br></p>'; continue; } // paragraphe vide (-qt-paragraph-type:empty) : ligne vide
      let attr = '';
      if (tag === 'span') {
        const m = /(?:^|;)\s*color\s*:\s*(#[0-9a-f]{6})\s*(?:;|$)/i.exec(c.getAttribute('style') || '');
        if (m) attr = ` style="color:${m[1].toLowerCase()}"`;
      }
      out += `<${tag}${attr}>${inner}</${tag}>`;
    }
    return out;
  };
  return doc.body ? walk(doc.body, 0) : '';
}
function buildNotes(b) {
  const n = b && b.notes && typeof b.notes === 'object' && !Array.isArray(b.notes) ? b.notes : {};
  const keys = [...NOTE_KEYS.filter((k) => k in n), ...Object.keys(n).filter((k) => !NOTE_KEYS.includes(k))];
  const tabs = vs('ntab') || {};
  return keys.map((k) => {
    const html = cleanNote(n[k]);
    if (!html.replace(/<[^>]*>/g, '').trim()) return null;
    const title = tabs[k] || String(k).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
    return { k, title, html };
  }).filter(Boolean);
}
function notesHtml(b) {
  const notes = buildNotes(b);
  if (!notes.length) return '';
  return `<section class="bv-sec bv-notes" id="notes"><h2>${esc(vs('bnotes'))}</h2>
    ${notes.map((x) => `<div class="bv-note"><h3>${esc(x.title)}</h3><div class="bv-notetxt">${x.html}</div></div>`).join('')}</section>`;
}

// ---------------- Panneau de stats (reported, TorchOfBuilding 0.11.2+) ----------------
// Ce que l'appli de l'auteur affichait au moment du partage, une entrée par variante. Champ absent : ligne absente
// (jamais 0) ; champs inconnus ignorés. Instantané déclaré par l'auteur, pas recalculé.
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const objOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const repVer = (r) => String((r && r.app) || '').replace(/-.*$/, '').slice(0, 20);
function repLoadout(b) {
  const r = b && b.reported;
  if (!r || typeof r !== 'object' || !Array.isArray(r.loadouts) || !r.loadouts.length) return null;
  const n = loadouts(b).length;
  const i = n > 1 && r.loadouts.length === n ? st.lo : Number.isInteger(r.active) && r.loadouts[r.active] ? r.active : 0;
  const e = r.loadouts[i];
  return e && typeof e === 'object' ? { r, e, i, multi: n > 1 && r.loadouts.length === n } : null;
}
const stNum = (x, d = 1) => (!isNum(x) ? '' : Math.abs(x) < 10000 ? x.toLocaleString(LOCALE, { maximumFractionDigits: d }) : compact(x));
const stPct = (x) => (isNum(x) ? `${x.toLocaleString(LOCALE, { maximumFractionDigits: 1 })}%` : '');
function statsHtml(b) {
  const rl = repLoadout(b);
  if (!rl) return '';
  const { r, e } = rl;
  // Aucune variante avec un DPS ou un résumé (calcul raté, vieux code) : pas de panneau.
  if (!r.loadouts.some((l) => l && (isNum(l.dps) || (l.summary && typeof l.summary === 'object')))) return '';
  const s = objOf(e.summary), ch = objOf(s.character), df = objOf(s.defence), rs = objOf(df.resistances), mh = objOf(df.max_hit), rc = objOf(s.recovery), of = objOf(s.offence);
  const row = (cls, k, val, sub = '', title = '') => (val ? `<div class="st-r ${cls}"${title ? ` title="${esc(title)}"` : ''}><span>${esc(vs(k))}</span><b>${esc(val)}${sub ? ` <small>${esc(sub)}</small>` : ''}</b></div>` : '');
  const subOf = (k, val) => (val ? `${vs(k)} ${val}` : '');
  const blk = (k, rows) => (rows.join('') ? `<div class="st-b"><h4>${esc(vs(k))}</h4>${rows.join('')}</div>` : '');
  const res = (key, k) => {
    const o = objOf(rs[key]);
    const over = isNum(o.total) && isNum(o.max) && o.total > o.max ? o.total - o.max : 0;
    return row(`c-${key}`, k, stPct(o.value), over ? `+${stNum(Math.round(over * 10) / 10)}` : '', isNum(o.total) && isNum(o.max) ? vs('stOver', { t: stNum(o.total), m: stNum(o.max) }) : '');
  };
  const skills = (Array.isArray(s.skills) ? s.skills : []).filter((x) => x && typeof x === 'object' && x.name);
  const ver = repVer(r);
  const dps = isNum(e.dps) && e.dps > 0 ? e.dps : null, mdps = isNum(e.main_skill_dps) && e.main_skill_dps > 0 ? e.main_skill_dps : null;
  const mainSkill = typeof e.main_skill === 'string' ? e.main_skill : '';
  return `<aside class="bv-stats" aria-label="${esc(vs('stats'))}">
    <div class="st-dps"><div class="k">${esc(ver ? vs('stDps', { v: ver }) : vs('dps'))}</div>
      <div class="v">${dps ? esc(compact(dps)) : '—'}</div>
      ${mainSkill ? `<div class="st-ms">${iconImg(skillIcon(mainSkill), 'sic')}<span>${esc(mainSkill)}</span></div>` : ''}
      ${dps && mdps && Math.abs(mdps - dps) > 0.5 ? `<div class="muted small">${esc(vs('stMainDps'))} : ${esc(compact(mdps))}</div>` : ''}
      ${rl.multi ? `<div class="st-lo">${r.loadouts.map((l, i) => `<button class="chip${i === rl.i ? ' on' : ''}" data-lo="${i}">${esc(String((l && l.name) || `#${i + 1}`))}</button>`).join('')}</div>` : ''}
      <div class="muted small st-snap">${esc(vs('stSnap'))}</div></div>
    ${blk('stChar', [row('', 'stLevel', stNum(ch.level, 0)), row('c-str', 'stStr', stNum(ch.strength)), row('c-dex', 'stDex', stNum(ch.dexterity)), row('c-int', 'stInt', stNum(ch.intelligence)), row('', 'stMove', stPct(ch.movement_speed))])}
    ${blk('stDef', [row('c-life', 'stLife', stNum(df.life), subOf('stUnsealed', stNum(df.unsealed_life))), row('c-mana', 'stMana', stNum(df.mana), subOf('stUnsealed', stNum(df.unsealed_mana))), row('c-es', 'stEs', stNum(df.energy_shield)),
      row('c-physical', 'stArmor', stNum(df.armor), subOf('stArmorRed', stPct(df.armor_reduction))), row('c-eva', 'stEva', stNum(df.evasion), subOf('stEvade', stPct(df.evade_chance))), row('', 'stAvoid', stPct(df.avoid_chance)),
      row('', 'stAtkBlock', stPct(df.attack_block)), row('', 'stSpBlock', stPct(df.spell_block)), row('', 'stBlockRatio', stPct(df.block_ratio)), row('c-ehp', 'stEhp', stNum(df.ehp_pool))])}
    ${blk('stRes', [res('fire', 'stFire'), res('cold', 'stCold'), res('lightning', 'stLight'), res('erosion', 'stEro')])}
    ${blk('stHit', [row('c-physical', 'stPhys', stNum(mh.physical)), row('c-fire', 'stFire', stNum(mh.fire)), row('c-cold', 'stCold', stNum(mh.cold)), row('c-lightning', 'stLight', stNum(mh.lightning)), row('c-erosion', 'stEro', stNum(mh.erosion))])}
    ${blk('stRec', [row('c-life', 'stLifeRegen', stNum(rc.life_regen)), row('c-life', 'stLifeRegain', stPct(rc.life_regain)), row('c-es', 'stEsRegain', stPct(rc.energy_shield_regain))])}
    ${blk('stOff', [row('', 'stUps', stNum(of.uses_per_second, 2)), row('', 'stAvgHit', stNum(of.average_hit)), row('', 'stCrit', stPct(of.crit_chance)), row('', 'stCritDmg', stPct(of.crit_damage))])}
    ${skills.length ? `<div class="st-b"><h4>${esc(vs('stSkills'))}</h4>${skills.map((x) => `<div class="st-r st-sk${x.main ? ' main' : ''}"><span>${iconImg(skillIcon(x.name), 'sic')}${esc(String(x.name))}</span><b>${isNum(x.dps) && x.dps > 0 ? esc(compact(x.dps)) : ''}</b></div>`).join('')}</div>` : ''}
  </aside>`;
}

// ---------------- Page ----------------
const main = document.getElementById('content');
const st = { build: null, code: '', strict: true, share: null, lo: 0, cards: {}, pick: null, sk: null, sup: null };
let gearView = (() => { try { return localStorage.getItem('bvGearView') || 'game'; } catch { return 'game'; } })();
const shareId = (/^\/b\/([A-Za-z0-9]{8})$/.exec(location.pathname) || [])[1] || null;
const keys = () => { try { return JSON.parse(localStorage.getItem('bvShares') || '{}'); } catch { return {}; } };
const saveKey = (id, key) => { try { const k = keys(); if (key) k[id] = key; else delete k[id]; localStorage.setItem('bvShares', JSON.stringify(k)); } catch { /* navigation privée */ } };

async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* rien */ } ta.remove();
  }
  // Confirmation visible sur le bouton (« ✓ Copié ! » en vert), puis retour au texte d'origine.
  if (btn) {
    const lab = btn.querySelector('span') || btn;
    if (!btn.dataset.label) btn.dataset.label = lab.textContent;
    clearTimeout(btn._copyT);
    lab.textContent = `✓ ${vs('copied')}`; btn.classList.add('copied');
    btn._copyT = setTimeout(() => { lab.textContent = btn.dataset.label; btn.classList.remove('copied'); }, 1800);
  }
}

function pastePage(err) {
  document.title = `${vs('pasteTitle')} — TLI Companion`;
  main.innerHTML = `<div class="bv-paste">
    <h1>${esc(vs('pasteTitle'))}</h1><p class="muted">${esc(vs('pasteSub'))}</p>
    <textarea id="bvCode" spellcheck="false" autocomplete="off" placeholder="${esc(vs('pastePh'))}"></textarea>
    <div class="row"><button class="btn primary" id="bvGo">${esc(vs('view'))}</button><span id="bvErr" class="neg">${err ? esc(err) : ''}</span></div>
    <div class="bv-tob"><div><b>${esc(vs('tobTitle'))}</b><p class="muted">${esc(vs('tobText'))}</p></div>
      <a class="btn primary" href="${TOB_DL}" target="_blank" rel="noopener">${bi('download')}${esc(vs('tobDl'))}</a></div></div>`;
  const ta = document.getElementById('bvCode');
  const go = async () => {
    // Un lien court collé (…/b/<id>, avec ou sans .tob1) : on l'ouvre.
    const link = /\/b\/([A-Za-z0-9]{8})(?:\.tob1)?\/?(?:[?#].*)?$/.exec(ta.value.trim());
    if (link) { location.href = `/b/${link[1]}`; return; }
    const d = await decodeTob1(ta.value);
    if (!d.ok) { document.getElementById('bvErr').textContent = `${vs('bad')} : ${vs('badWhy')[d.error] || d.error}`; return; }
    st.build = d.build; st.snap = null; st.code = d.code; st.strict = d.strict; st.share = null; st.lo = 0;
    // Lien court créé tout de suite (pas besoin de cliquer sur « Partager ») : la page devient /b/<id>.
    // En cas d'échec (limite atteinte, hors ligne), le build s'affiche quand même, avec « Partager » pour réessayer.
    try {
      const r = await fetch('/api/v/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: d.code }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.id) {
        if (j.key) saveKey(j.id, j.key); else pubMine(j.id, true);
        st.share = { id: j.id, title: '', author: '', source: 'view', public: false, canUnpublish: false, ...(j.key ? {} : await rightsOf(j.id)) };
        history.replaceState(null, '', `/b/${j.id}`);
      }
    } catch { /* affiché sans lien */ }
    await loadData;
    render();
    window.scrollTo(0, 0);
  };
  document.getElementById('bvGo').onclick = go;
  ta.addEventListener('paste', () => setTimeout(() => { if (ta.value.trim().startsWith(TAG) || /\/b\/[A-Za-z0-9]{8}/.test(ta.value)) go(); }, 0));
  ta.focus();
}

// Une ou deux lignes pour les nouveaux joueurs (BuildFacts) : ce que disent les tags de la compétence principale, puis
// les points forts lus dans les stats du code. Rien quand les données ne disent rien.
function aboutHtml(v, b) {
  if (!window.BuildFacts) return '';
  const lines = [];
  const f = BuildFacts.skillFacts(BuildFacts.mainSkillOf(v), BD.skills);
  if (f) {
    const kd = vs('kd') || {};
    const parts = [];
    const k = f.kind && f.delivery ? `${f.kind}_${f.delivery}` : f.kind || f.delivery;
    if (k && kd[k]) parts.push(kd[k]);
    if (f.elements.length) { const el = vs('el') || {}; parts.push(vs('elDmg', { l: f.elements.map((e) => el[e] || e).join(vs('and')) })); }
    if (f.projectile) parts.push(vs('proj'));
    if (parts.length) { const s = parts.join(VS[LANG] && VS[LANG].sep ? VS[LANG].sep : ', '); lines.push(`<b>${esc(f.skill)}</b>${esc(vs('colon'))}${esc(s.charAt(0).toUpperCase() + s.slice(1))}`); }
  }
  const rl = repLoadout(b);
  const strong = rl ? BuildFacts.strengths(rl.e.summary).map((x) => {
    const n = (y) => stNum(y, 1);
    if (x.key === 'block') {
      const a = x.value.attack >= 50, s = x.value.spell >= 50;
      return vs(a && s ? 'blockBoth' : a ? 'blockAtk' : 'blockSp', { a: n(x.value.attack), s: n(x.value.spell) });
    }
    if (x.key === 'evade') return vs('evadeN', { n: n(x.value) });
    return vs(x.key);
  }) : [];
  if (strong.length) lines.push(`${esc(vs('strongs'))}${esc(vs('colon'))}${esc(strong.join(', '))}`);
  return lines.length ? `<div class="bv-about" title="${esc(vs('aboutTip'))}">${lines.map((l) => `<p>${l}</p>`).join('')}</div>` : '';
}

function headerHtml(v) {
  const b = st.build;
  const h = heroOf(v);
  const [htitle, hname] = String(v.hero || '').split('|');
  const heroName = hname ? hname.trim() : (h ? h.hero : (htitle || '').trim());
  const heroSub = [hname ? htitle : '', h ? h.name : slugName(v.traits && v.traits.tree)].filter(Boolean).join(', ');
  const face = h && PORTRAITS.get(String(h.name || h.slug || '').toLowerCase());
  const portrait = (face || (h && h.traits[0] && h.traits[0].icon) || '');
  const sk = v.skills || {};
  const mainSkill = sk.main || ((sk.active || []).find((s) => s && s.name) || {}).name || '';
  const dps = buildDps(v.tlicompanion ? v : b, st.lo);
  const title = (st.share && st.share.title) || (b.tlicompanion && b.tlicompanion.name) || '';
  const author = st.share && st.share.author;
  const L = loadouts(b);
  return `<div class="bv-top">
    <div class="bv-id">${iconImg(portrait, 'hic')}<div>
      ${title ? `<h1>${esc(title)}</h1>` : ''}
      <div class="${title ? 'hsub' : 'htitle'}">${esc(heroName || '?')}${b.character_level ? ` <span class="lvl">${esc(vs('lv', { n: b.character_level }))}</span>` : ''}</div>
      ${!isOld() && (canRename() || canUpdate()) ? `<div id="bvRenBox" class="bv-ren">${canUpdate() ? `<button type="button" class="btn sm" id="bvUp">${esc(vs('upd'))}</button>` : ''}${canRename() ? `<button type="button" class="linkbtn small" id="bvRen">${esc(vs('rename'))}</button>` : ''}</div>` : ''}
      ${snapsOf().length && !st.snap ? `<div class="muted small"><a href="#versions">${esc(vs('snapInfo', { n: snapsOf().length - 1 }))}</a></div>` : ''}
      ${st.share && (st.share.versions || []).length > 1 && !isOld() ? `<div class="muted small"><a href="#versions">${esc(vs('verInfo', { n: st.share.version, d: verDate(st.share.versions[0].date) }))}</a></div>` : ''}
      ${heroSub ? `<div class="muted">${esc(heroSub)}</div>` : ''}
      ${author ? `<div class="muted small">${esc(vs('by', { a: author }))}</div>` : ''}
      ${aboutHtml(v, b)}
      <div class="bv-kpis">
        ${mainSkill ? `<div class="kpi">${iconImg(skillIcon(mainSkill), 'kic')}<div><div class="k">${esc(vs('mainSkill'))}</div><div class="v">${esc(mainSkill)}</div></div></div>` : ''}
        <div class="kpi"><div><div class="k">${esc(vs('dps'))}</div>${dps ? `<div class="v big">${esc(compact(dps.value))}</div><div class="muted small">${esc(dps.label || vs('dpsFrom'))}</div>${dps.main ? `<div class="muted small">${esc(vs('dpsMain', { n: compact(dps.main) }))}</div>` : ''}` : `<div class="muted">${esc(vs('noDps'))}</div>`}</div></div>
      </div>
      ${buildNotes(b).length ? `<div class="row"><button type="button" class="btn bv-notesbtn" id="bvNotesBtn">${esc(vs('bnotesBtn'))}</button></div>` : ''}
      ${L.length > 1 ? `<div class="bv-lo" role="tablist"><span class="muted small">${esc(vs('loadout'))}</span>${L.map((l, i) => `<button class="chip${i === st.lo ? ' on' : ''}" data-lo="${i}" role="tab" aria-selected="${i === st.lo}">${esc(l.name)}</button>`).join('')}</div>` : ''}
    </div></div>
    <div class="bv-code">
      <div class="actions"><button class="btn primary bv-copybtn" id="bvCopy" aria-live="polite">${bi('copy')}<span>${esc(vs('copyCode'))}</span></button>${TOB_OPEN && st.share && st.share.id && !isOld() ? `<a class="btn" href="torchofbuilding://import/${esc(st.share.id)}" title="${esc(vs('openTobTip'))}">${esc(vs('openTob'))}</a>` : ''}</div>
      <div class="muted small right">${esc(vs('codeHint'))}</div>
      ${st.strict ? '' : `<div class="warn small">${esc(vs('warnLen'))}</div>`}
      <details class="bv-codefold"><summary>${esc(vs('showCode'))}</summary><pre class="codefull" tabindex="0">${esc(st.code)}</pre></details>
      ${TOB_OPEN && TOB_OPEN_MIN && st.share && st.share.id && !isOld() ? `<div class="muted small right">${esc(vs('openTobMin', { v: TOB_OPEN_MIN }))}</div>` : ''}
      ${st.share && st.share.id && st.share.source === 'view' && !isOld() ? pubHtml() : ''}
      ${st.share && st.share.id ? '' : `<div class="row"><button class="btn" id="bvShare">${bi('link')}${esc(vs('share'))}</button>${shareId ? '' : `<button class="btn" id="bvNew">${esc(vs('newBuild'))}</button>`}</div>
      <div id="bvShareBox"></div>`}
    </div></div>`;
}

// Liste publique (/b) : « Rendre ce build public » sous le code (connecté, et créateur du lien, sa clé ou admin), ou l'état public (et « Rendre
// privé » pour le compte qui l'a publié, ou un admin). Côté serveur : buildView.js (publish / unpublish).
function pubHtml() {
  const s = st.share;
  if (s.public) {
    return `<div class="bv-pub on"><div class="pubstate"><span class="pubtag">${bi('globe')}${esc(vs('isPublic'))}</span><a href="/b">${esc(vs('seeList'))}</a></div>
      ${s.canUnpublish ? `<button class="linkbtn small" id="bvUnpub">${esc(vs('unpublish'))}</button>` : ''}<div id="bvPubErr" class="neg small"></div></div>`;
  }
  // Bouton seulement pour qui peut publier : le compte qui a créé le lien (ou un admin), ou le navigateur qui garde sa
  // clé de retrait. Les autres : une mention discrète. Partage du TOB : rien (il ne peut pas être public).
  if (pubTop()) return ''; // l'encadré du haut a déjà le bouton
  if (s.canPublish || keys()[s.id]) return `<div class="bv-pub"><button class="btn pubbtn" id="bvPub">${bi('globe')}${esc(vs('publish'))}</button><div id="bvPubBox"></div></div>`;
  return s.source === 'view' ? `<div class="bv-pub"><p class="muted small pubonly">${esc(vs('pubOnlyAuthor'))}</p></div>` : '';
}

// Encadré en haut de la page : proposé à l'auteur d'un build pas encore public (pas aux admins sur les liens des
// autres), jusqu'à « Pas maintenant ». Ouvert d'office quand l'outil le demande (#key=…&publish=1) : ce choix survit au
// passage par la page de connexion. Rien n'est publié sans la confirmation du joueur.
const pubWant = (id, on) => { try { const k = 'bvPubWant:' + id; if (on === undefined) return !!sessionStorage.getItem(k); if (on) sessionStorage.setItem(k, '1'); else sessionStorage.removeItem(k); } catch { /* navigation privée */ } return !!on; };
// Lien que ce joueur vient de demander lui-même, mais qui existait déjà (même code) : on le lui propose aussi.
const pubMine = (id, on) => { try { if (on) sessionStorage.setItem('bvPubMine:' + id, '1'); return !!sessionStorage.getItem('bvPubMine:' + id); } catch { return !!on; } };
// Peut publier ce lien-là ; sinon, publier crée d'abord un lien à lui.
const pubOwn = () => { const s = st.share; return !!(s.isAuthor || s.canPublish || keys()[s.id]); };
const pubLater = (id, on) => { try { const l = JSON.parse(localStorage.getItem('bvPubLater') || '[]'); if (!on) return l.includes(id); localStorage.setItem('bvPubLater', JSON.stringify([id, ...l.filter((x) => x !== id)].slice(0, 200))); } catch { /* navigation privée */ } return !!on; };
function pubTop() {
  const s = st.share;
  if (!s || !s.id || s.source !== 'view' || isOld()) return false;
  if (s.public) return false;
  const mayAsk = s.isAuthor || !!keys()[s.id] || pubMine(s.id);
  return (mayAsk && !pubLater(s.id)) || pubWant(s.id);
}
const pubTopHtml = () => (pubTop() ? `<section class="bv-pub bv-pubtop" aria-labelledby="bvPubH">${bi('globe')}<div class="txt"><h2 id="bvPubH">${esc(vs('pubTop'))}</h2><p>${esc(vs(st.share.account && !pubOwn() ? 'pubCopy' : 'pubTopText'))}</p><div id="bvPubBox"></div></div>
  <div class="row" id="bvPubBtns"><button class="btn primary" id="bvPub">${esc(vs('publish'))}</button><button class="btn" id="bvPubLater">${esc(vs('pubLater'))}</button></div></section>` : '');

// Seulement connecté : sinon un message et un lien de connexion qui revient sur ce /b/<id>.
async function publishBox() {
  const box = document.getElementById('bvPubBox');
  if (!box) return;
  // Compte connecté : celui du menu (window.ME), sinon celui que GET /api/v/<id> renvoie (account). Jamais /api/me
  // ici : il répond 401 à un visiteur sans compte.
  const s = st.share;
  let me = window.ME && window.ME.name ? window.ME : null;
  if (!me && s.account === undefined) {
    const j = await fetch(`/api/v/${s.id}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    s.account = j ? j.account || null : null;
  }
  if (!me && s.account && s.account.name) me = s.account;
  const btns = document.getElementById('bvPubBtns');
  (btns || document.getElementById('bvPub')).hidden = true;
  const cancel = () => { pubWant(s.id, false); render(); };
  if (!me) {
    box.innerHTML = `<div class="pubform"><p class="pubwarn">${esc(vs('pubLogin'))}</p>
      <div class="row"><a class="btn primary" href="/login?next=${encodeURIComponent(location.pathname)}">${esc(vs('login'))}</a><button class="btn" id="bvPubCancel">${esc(vs('cancel'))}</button></div></div>`;
    document.getElementById('bvPubCancel').onclick = cancel;
    return;
  }
  box.innerHTML = `<div class="pubform"><div class="k">${esc(vs('pubTitle'))}</div>
    <input id="bvPubTitle" maxlength="80" aria-label="${esc(vs('titleF'))}" placeholder="${esc(vs('titleF'))}" value="${esc(s.title || (st.build.tlicompanion && st.build.tlicompanion.name) || '')}">
    <p class="pubwarn in">${esc(vs('pubWarnIn', { n: me.name }))}</p>
    <div class="row"><button class="btn primary" id="bvPubGo">${esc(vs('pubConfirm'))}</button><button class="btn" id="bvPubCancel">${esc(vs('cancel'))}</button></div>
    <div id="bvPubErr" class="neg small"></div></div>`;
  document.getElementById('bvPubCancel').onclick = cancel;
  document.getElementById('bvPubGo').onclick = async (e) => {
    const go = e.currentTarget; // null après une attente
    go.disabled = true;
    try {
      const title = document.getElementById('bvPubTitle').value;
      const post = (url, body) => fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      let id = s.id;
      if (!pubOwn()) {
        const c = await post('/api/v/share', { code: st.code, title, author: s.author || '', own: true });
        const k = await c.json().catch(() => ({}));
        if (!c.ok) throw new Error(k.error || c.status);
        if (k.key) saveKey(k.id, k.key);
        id = k.id;
      }
      const r = await post(`/api/v/${id}/publish`, { title, editTitle: true, key: keys()[id] || undefined });
      const j = await r.json().catch(() => ({}));
      if (j.reason === 'already-public') {
        const twin = (/\/b\/([A-Za-z0-9]{8})$/.exec(j.error) || [])[1];
        document.getElementById('bvPubErr').innerHTML = `${esc(vs('pubTwin'))}${twin ? ` <a href="/b/${twin}">${esc(vs('verSee'))}</a>` : ''}`;
        return;
      }
      if (!r.ok) throw new Error(j.error || r.status);
      pubWant(s.id, false);
      if (id !== s.id) { location.href = `/b/${id}`; return; }
      await refreshShare();
    } catch (err) {
      document.getElementById('bvPubErr').textContent = `${vs('pubErr')} (${err.message})`;
      go.disabled = false;
    }
  };
}

// ---- Versions (buildVersions.js) : l'auteur colle un nouveau code, le lien reste le même ; chaque version s'ouvre
// avec ?v=<n>, et l'historique dit ce qui a changé depuis celle d'avant.
const verDate = (t) => new Date(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const isOld = () => { const s = st.share; return !!st.snap || !!(s && s.version && s.latest && s.version !== s.latest); };
const canUpdate = () => { const s = st.share; return !!(s && s.id && s.source === 'view' && (s.canUpdate || keys()[s.id])); };
const verErr = (j, r) => ({ 'same-code': vs('updSame'), 'too-many-versions': vs('updFull'), 'already-public': vs('pubTwin') }[j.reason] || (vs('badWhy')[j.reason] ? `${vs('bad')} : ${vs('badWhy')[j.reason]}` : `${vs('updErr')} (${j.error || (r && r.status) || 'error'})`));
function updateBox() {
  const box = document.getElementById('bvRenBox');
  const s = st.share;
  box.innerHTML = `<form class="renform updform"><textarea id="bvUpCode" spellcheck="false" autocomplete="off" aria-label="${esc(vs('updTitle'))}" placeholder="${esc(vs('updTitle'))}"></textarea>
    <input id="bvUpNote" maxlength="200" aria-label="${esc(vs('updNote'))}" placeholder="${esc(vs('updNote'))}"><p class="muted small">${esc(vs('updHint'))}</p>
    <button class="btn primary" id="bvUpGo">${esc(vs('updGo'))}</button><button type="button" class="btn" id="bvUpCancel">${esc(vs('cancel'))}</button></form><div id="bvUpErr" class="neg small" role="alert"></div>`;
  const ta = document.getElementById('bvUpCode');
  const err = (x) => { document.getElementById('bvUpErr').textContent = x; };
  ta.focus();
  const back = () => { render(); const x = document.getElementById('bvUp'); if (x) x.focus(); };
  box.onkeydown = (e) => { if (e.key === 'Escape') back(); };
  document.getElementById('bvUpCancel').onclick = back;
  box.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    err('');
    const d = await decodeTob1(ta.value);
    if (!d.ok) return err(`${vs('bad')} : ${vs('badWhy')[d.error] || d.error}`);
    const go = document.getElementById('bvUpGo');
    go.disabled = true;
    const r = await fetch(`/api/v/${s.id}/version`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: d.code, note: document.getElementById('bvUpNote').value, key: keys()[s.id] || undefined }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok) { err(verErr(j, r)); go.disabled = false; return; }
    st.build = d.build; st.snap = null; st.code = d.code; st.strict = d.strict; st.lo = 0; st.sk = null; st.pick = null;
    await refreshShare();
    window.scrollTo(0, 0);
  };
}
// Ce qui a changé, une ligne par partie du build : « + ajouté », « − retiré », « avant → après ».
function changesHtml(c) {
  const row = (k, parts) => (parts.length ? `<li><span class="muted">${esc(k)}${LANG === 'fr' ? ' :' : ':'}</span> ${parts.join(', ')}</li>` : '');
  const plus = (x) => `<span class="gain">+ ${esc(x)}</span>`, minus = (x) => `<span class="lost">− ${esc(x)}</span>`;
  const ad = (d) => (d ? [...(d.add || []).map(plus), ...(d.del || []).map(minus)] : []);
  const tal = ad(c.talents);
  const li = [
    row(vs('hero'), ad(c.hero)),
    row(vs('gear'), (c.gear || []).map(([, a, b]) => (a && b ? `${esc(a)} → <b>${esc(b)}</b>` : b ? plus(b) : minus(a)))),
    row(vs('verStats'), (c.stats || []).map(esc)),
    row(vs('skills'), ad(c.skills)), row(vs('verSup'), (c.supports || []).map(esc)),
    row(vs('talents'), c.talents ? (tal.length ? tal : [esc(vs('verMod'))]) : []),
    row(vs('slates'), c.slates ? [esc(vs('verMod'))] : []), row(vs('pacts'), ad(c.pacts)), row(vs('follower'), ad(c.follower)),
  ].join('');
  return li ? `<ul class="ver-ch">${li}</ul>` : `<p class="muted small">${esc(vs('verNone'))}</p>`;
}
// Snapshots gardés dans le code par TorchOfBuilding (snapshots.js). st.snap : celui qu'on regarde, { n, live } ; live : le
// build du lien (build, code, strict), auquel les snapshots appartiennent.
const snapCache = new WeakMap();
function snapsOf() {
  const b = st.snap ? st.snap.live.build : st.build;
  if (!b || typeof BuildSnaps === 'undefined') return [];
  if (!snapCache.has(b)) {
    const L = BuildSnaps.read(b);
    const d = buildDps(b);
    const cur = { n: 0, level: Number(b.character_level) || null, dps: d ? d.value : null, build: b };
    const all = L.length ? [...L, cur] : [];
    all.forEach((x, i) => { const p = all[i - 1]; try { x.changes = p && p.build && x.build ? BuildSnaps.diff(p.build, x.build) : null; } catch { x.changes = null; } });
    snapCache.set(b, all.reverse());
  }
  return snapCache.get(b);
}
const snapDate = (d) => (d ? verDate(`${d}T12:00:00`) : '');
const snapName = (x) => (x.n ? x.name || vs('snapN', { n: x.n }) : vs('snapCur'));
async function encodeTob1(build) {
  const raw = new TextEncoder().encode(JSON.stringify(build));
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const out = new Uint8Array(4 + z.length);
  new DataView(out.buffer).setUint32(0, raw.length);
  out.set(z, 4);
  let s = '';
  for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.subarray(i, i + 8192));
  return TAG + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Montre le snapshot n (0 : le build actuel).
async function openSnap(n) {
  const live = st.snap ? st.snap.live : { build: st.build, code: st.code, strict: st.strict };
  const x = n ? snapsOf().find((y) => y.n === n && y.build) : null;
  if (n && !x) return false;
  const code = x ? await encodeTob1(x.build) : live.code;
  st.build = x ? x.build : live.build; st.code = code; st.strict = x ? true : live.strict; st.snap = x ? { n, live, dps: x.dps } : null;
  st.lo = 0; st.sk = null; st.pick = null;
  return true;
}
const dpsDelta = (x, p) => {
  const pct = p && x.dps > 0 && p.dps > 0 ? (x.dps / p.dps - 1) * 100 : null;
  return pct == null || Math.abs(pct) < 0.05 ? '' : ` <span class="${pct > 0 ? 'gain' : 'lost'}">${pct > 0 ? (pct >= 1000 ? `×${esc(compact(x.dps / p.dps))}` : `+${esc(stPct(pct))}`) : `−${esc(stPct(-pct))}`}</span>`;
};
const verKeys = (x, p) => `<span class="ver-k">${x.level != null ? `<span>${esc(vs('lv', { n: x.level }))}</span>` : ''}${x.dps ? `<span>${esc(vs('dps'))} <b>${esc(compact(x.dps))}</b>${dpsDelta(x, p)}</span>` : ''}</span>`;
// Adresse d'un snapshot sur un lien court : ?s=<n>, avec la version du lien regardée (?v=).
function snapUrl(n) {
  const s = st.share, q = new URLSearchParams();
  if (s.version !== s.latest) q.set('v', s.version);
  if (n) q.set('s', n);
  return `/b/${s.id}${q.size ? `?${q}` : ''}`;
}
const snapLink = (n, label, cls) => (st.share && st.share.id ? `<a class="${cls}" href="${esc(snapUrl(n))}">${esc(label)}</a>` : `<button type="button" class="${cls}" data-snap="${n}">${esc(label)}</button>`);
function snapsHtml() {
  const on = st.snap ? st.snap.n : 0;
  return `<ol class="bv-vers">${snapsOf().map((x, i, A) => {
    const p = A[i + 1];
    return `<li class="${x.n === on ? 'on' : ''}"><div class="ver-h"><b>${esc(snapName(x))}</b>${x.date ? `<span class="muted small">${esc(snapDate(x.date))}</span>` : ''}
      ${verKeys(x, p)}
      <span class="ver-a">${x.n === on ? `<span class="muted small">${esc(vs('verShown'))}</span>` : x.build ? snapLink(x.n, vs('verSee'), 'btn sm') : ''}</span></div>
      ${x.note ? `<p class="ver-note">${esc(x.note)}</p>` : ''}${!x.build ? `<p class="muted small">${esc(vs('snapBad'))}</p>` : x.changes ? changesHtml(x.changes) : p ? '' : `<p class="muted small">${esc(vs('snapFirst'))}</p>`}</li>`;
  }).join('')}</ol>`;
}
function versionsHtml() {
  const V = (st.share && st.share.versions) || [], two = V.length > 1, snaps = snapsOf().length > 0;
  if (!two && !snaps) return '';
  return `<section class="bv-sec" id="versions"><h2>${esc(vs('versions'))}</h2>${snaps ? `${two ? `<h3>${esc(vs('snaps'))}</h3>` : ''}${snapsHtml()}` : ''}${two ? `${snaps ? `<h3>${esc(vs('snapUpd'))}</h3>` : ''}${linkVersionsHtml()}` : ''}</section>`;
}
function linkVersionsHtml() {
  const s = st.share, V = s.versions;
  return `<ol class="bv-vers">${V.map((x, i) => {
    const p = V[i + 1];
    const on = x.n === s.version;
    return `<li class="${on ? 'on' : ''}"><div class="ver-h"><b>${esc(vs('verN', { n: x.n }))}</b><span class="muted small">${esc(verDate(x.date))}${i === 0 ? `, ${esc(vs('verCur'))}` : ''}</span>
      ${verKeys(x, p)}
      <span class="ver-a">${on ? `<span class="muted small">${esc(vs('verShown'))}</span>` : `<a class="btn sm" href="/b/${esc(s.id)}${i === 0 ? '' : `?v=${x.n}`}">${esc(vs('verSee'))}</a>`}${i > 0 && canUpdate() ? `<button type="button" class="linkbtn small" data-verdel="${x.n}">${esc(vs('verDel'))}</button>` : ''}</span></div>
      ${x.note ? `<p class="ver-note">${esc(x.note)}</p>` : ''}${p ? changesHtml(x.changes || {}) : `<p class="muted small">${esc(vs('verFirst'))}</p>`}</li>`;
  }).join('')}</ol><div id="bvVerErr" class="neg small" role="alert"></div>`;
}
const oldHtml = () => {
  if (st.snap) {
    const x = snapsOf().find((y) => y.n === st.snap.n);
    return `<div class="bv-old"><span>${esc(vs('snapOld', { n: snapName(x) }))}</span>${snapLink(0, vs('snapBack'), 'btn')}</div>`;
  }
  if (!isOld()) return '';
  const x = (st.share.versions || []).find((y) => y.n === st.share.version) || {};
  return `<div class="bv-old"><span>${esc(vs('verOld', { n: st.share.version, d: verDate(x.date) }))}</span><a class="btn" href="/b/${esc(st.share.id)}">${esc(vs('verBack'))}</a></div>`;
};
async function deleteVersion(n) {
  if (!confirm(vs('verDelQ', { n }))) return;
  const s = st.share;
  const r = await fetch(`/api/v/${s.id}/version/delete`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n, key: keys()[s.id] || undefined }) }).catch(() => null);
  if (!r || !r.ok) { document.getElementById('bvVerErr').textContent = vs('verDelErr'); return; }
  if (n === s.version) { location.href = `/b/${s.id}`; return; }
  await refreshShare();
}

// Renommer : l'auteur du lien (compte, ou navigateur qui garde la clé de retrait), même une fois le build public.
const canRename = () => { const s = st.share; return !!(s && s.id && s.source === 'view' && (s.canRename || keys()[s.id])); };
function renameBox() {
  const box = document.getElementById('bvRenBox');
  const s = st.share;
  box.innerHTML = `<form class="renform"><input id="bvRenIn" maxlength="80" aria-label="${esc(vs('nameF'))}" placeholder="${esc(vs('nameF'))}" value="${esc(s.title || '')}">
    <button class="btn primary" id="bvRenGo">${esc(vs('save'))}</button><button type="button" class="btn" id="bvRenCancel">${esc(vs('cancel'))}</button></form><div id="bvRenErr" class="neg small" role="alert"></div>`;
  const input = document.getElementById('bvRenIn');
  const back = () => { render(); const x = document.getElementById('bvRen'); if (x) x.focus(); };
  input.focus();
  input.select();
  input.onkeydown = (e) => { if (e.key === 'Escape') back(); };
  document.getElementById('bvRenCancel').onclick = back;
  box.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const go = document.getElementById('bvRenGo');
    go.disabled = true;
    try {
      const r = await fetch(`/api/v/${s.id}/rename`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: input.value, key: keys()[s.id] || undefined }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.status);
      s.title = j.title;
      back();
    } catch (err) {
      document.getElementById('bvRenErr').textContent = `${vs('renErr')} (${err.message})`;
      go.disabled = false;
    }
  };
}

async function unpublish() {
  if (!confirm(vs('unpubConfirm'))) return;
  const r = await fetch(`/api/v/${st.share.id}/unpublish`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok) { const x = document.getElementById('bvPubErr'); if (x) x.textContent = (j && j.error) || 'error'; return; }
  await refreshShare();
}

// Relit l'état du lien (public, titre, auteur…) après une publication.
async function refreshShare() {
  const r = await fetch(`/api/v/${st.share.id}${isOld() ? `?v=${st.share.version}` : ''}`, { credentials: 'same-origin' });
  if (r.ok) { const j = await r.json(); st.share = shareOf(j); }
  render();
}
const shareOf = (j) => ({ id: j.id, title: j.title, author: j.author, source: j.source, public: !!j.public, canUnpublish: !!j.canUnpublish, canPublish: !!j.canPublish, isAuthor: !!j.isAuthor, canRename: !!j.canRename, canUpdate: !!j.canUpdate, version: j.version, latest: j.latest, versions: j.versions || [], account: j.account || null });
// Lien déjà là (même code : pas de clé) : le serveur dit si le compte connecté peut le publier.
const rightsOf = async (id) => { try { const r = await fetch(`/api/v/${id}`, { credentials: 'same-origin' }); const j = r.ok ? await r.json() : {}; return { public: !!j.public, canUnpublish: !!j.canUnpublish, account: j.account || null, canPublish: !!j.canPublish, isAuthor: !!j.isAuthor, canRename: !!j.canRename, canUpdate: !!j.canUpdate, version: j.version, latest: j.latest, versions: j.versions || [] }; } catch { return { canPublish: false, canRename: false }; } };

function navHtml(v) {
  const has = { gear: true, skills: !!skillsHtml(v), hero: true, talents: !!talentsHtml(v), slates: Array.isArray(v.slates) && v.slates.length > 0, pacts: (v.pactspirits || []).some((p) => p && p.name), follower: !!(v.follower && v.follower.name), config: true, notes: buildNotes(st.build).length > 0, versions: ((st.share && st.share.versions) || []).length > 1 || snapsOf().length > 0 };
  return `<nav class="bv-nav">${Object.keys(has).filter((k) => has[k]).map((k) => `<a href="#${k}">${esc(vs(k === 'notes' ? 'bnotes' : k))}</a>`).join('')}</nav>`;
}

function render() {
  // Retour depuis /data : même variante, compétence, élément choisi et objet épinglé, puis même défilement.
  const ret = RETURN_STATE && st.build ? RETURN_STATE : null;
  if (ret) {
    RETURN_STATE = null;
    if (Number.isInteger(ret.lo) && ret.lo >= 0) st.lo = ret.lo;
    if (typeof ret.sk === 'string') st.sk = ret.sk;
    st.supKeep = ret.sup === 'core' || Number.isInteger(ret.sup) ? ret.sup : null;
    if (typeof ret.pick === 'string') st.pick = ret.pick;
  }
  const b = st.build;
  const L = loadouts(b);
  if (st.lo >= L.length) st.lo = 0;
  const v = L[st.lo].view;
  // Panneau de stats (reported) à droite, collant ; notes tout en bas. Mobile : contenu, stats, puis notes.
  const stats = statsHtml(b);
  main.innerHTML = oldHtml() + pubTopHtml() + headerHtml(v) + `<div class="bv-body${stats ? ' has-stats' : ''}"><div class="bv-main">`
    + navHtml(v) + gearHtml(v, b) + skillsHtml(v) + heroHtml(v, b) + talentsHtml(v) + slatesHtml(v) + pactsHtml(v) + followerHtml(v) + configHtml(v, b) + versionsHtml()
    + `</div>${stats}${notesHtml(b)}</div>`;
  main.classList.toggle('has-stats', !!stats);
  st.supKeep = null;
  document.getElementById('bvCopy').onclick = (e) => copyText(st.code, e.currentTarget);
  // Page d'un lien court : l'adresse de la page est déjà le lien à partager, donc ni « Partager » ni « Retirer ».
  const sb = document.getElementById('bvShare');
  if (sb) sb.onclick = shareBox;
  const pb = document.getElementById('bvPub');
  if (pb) pb.onclick = publishBox;
  const pl = document.getElementById('bvPubLater');
  if (pl) pl.onclick = () => { pubWant(st.share.id, false); pubLater(st.share.id, true); render(); const x = document.getElementById('bvPub'); if (x) x.focus(); };
  if (pb && pl && pubWant(st.share.id)) publishBox();
  const upb = document.getElementById('bvUp');
  if (upb) upb.onclick = updateBox;
  main.querySelectorAll('[data-snap]').forEach((x) => (x.onclick = async () => { if (await openSnap(Number(x.dataset.snap))) { render(); window.scrollTo(0, 0); } }));
  main.querySelectorAll('[data-verdel]').forEach((x) => (x.onclick = () => deleteVersion(Number(x.dataset.verdel))));
  const rb = document.getElementById('bvRen');
  if (rb) rb.onclick = renameBox;
  const ub = document.getElementById('bvUnpub');
  if (ub) ub.onclick = unpublish;
  const notesBtn = document.getElementById('bvNotesBtn');
  if (notesBtn) notesBtn.onclick = () => { const x = document.getElementById('notes'); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const nb = document.getElementById('bvNew');
  if (nb) nb.onclick = () => pastePage();
  main.querySelectorAll('[data-lo]').forEach((x) => (x.onclick = () => { st.lo = Number(x.dataset.lo); render(); }));
  gearEvents(main);
  skillEvents(main);
  if (typeof hxTipEvents === 'function') hxTipEvents(main);
  main.querySelectorAll('details.bv-skdet').forEach((dt) => dt.addEventListener('toggle', async () => {
    if (!dt.open || dt.dataset.done) return;
    dt.dataset.done = '1';
    const box = dt.querySelector('.bv-skdesc');
    try {
      const q = dt.dataset.skill;
      const l = await fetch(`/api/data/v1/entities/skill?q=${encodeURIComponent(q)}&type=active&limit=8`).then((r) => r.json());
      const hit = (l.items || []).find((x) => x.name.toLowerCase() === q.toLowerCase()) || (l.items || [])[0];
      if (!hit) { box.textContent = vs('skNoDesc'); return; }
      const e = await fetch(hit.url).then((r) => r.json());
      const blocks = (e.description && e.description.blocks) || [];
      box.innerHTML = `${blocks.length ? blocks.slice(0, 1).map((b) => `<p>${esc(skTxt(b).trim()).replace(/\n/g, '<br>')}</p>`).join('') : `<p>${esc(vs('skNoDesc'))}</p>`}
        ${(e.tags || []).length ? `<p>${e.tags.map((t) => `<span class="chip">${esc(t.name)}</span>`).join('')}</p>` : ''}
        <p><a href="/data?k=skill&id=${encodeURIComponent(e.id)}">${esc(vs('skOpen'))} →</a></p>`;
    } catch { box.textContent = vs('skNoDesc'); }
  }));
  if (ret && ret.y > 0) {
    // Après le rendu, puis une fois les images et les arbres posés (sauf si on a déjà fait défiler).
    const y = ret.y;
    window.scrollTo(0, y);
    let moved = false;
    const off = () => { moved = true; };
    window.addEventListener('wheel', off, { once: true, passive: true });
    window.addEventListener('touchstart', off, { once: true, passive: true });
    window.addEventListener('keydown', off, { once: true });
    [150, 600].forEach((ms) => setTimeout(() => { if (!moved) window.scrollTo(0, y); }, ms));
  }
}

// Partage : lien court (un lien déjà là est montré ; sinon titre et auteur facultatifs puis « Créer le lien »).
function shareBox() {
  const box = document.getElementById('bvShareBox');
  if (!box) return;
  const s = st.share;
  if (s && s.id) {
    const url = `${location.origin}/b/${s.id}`;
    const key = keys()[s.id];
    box.innerHTML = `<div class="sharebox"><div class="k">${esc(vs('link'))}</div><div class="codebox"><a href="/b/${esc(s.id)}">${esc(url)}</a><button class="btn" id="bvCopyLink">${esc(vs('copyLink'))}</button></div>
      ${key ? `<button class="linkbtn small" id="bvRemove">${esc(vs('remove'))}</button>` : ''}</div>`;
    document.getElementById('bvCopyLink').onclick = (e) => copyText(url, e.currentTarget);
    const rm = document.getElementById('bvRemove');
    if (rm) rm.onclick = async () => {
      if (!confirm(vs('removeConfirm'))) return;
      const r = await fetch(`/api/v/${s.id}/delete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) }).catch(() => null);
      if (r && (r.ok || r.status === 404)) { saveKey(s.id, null); box.innerHTML = `<div class="muted small">${esc(vs('removed'))}</div>`; st.share = null; }
    };
    return;
  }
  box.innerHTML = `<div class="sharebox"><div class="k">${esc(vs('shareTitle'))}</div>
    <input id="bvTitle" maxlength="80" placeholder="${esc(vs('titleF'))}" value="${esc((st.build.tlicompanion && st.build.tlicompanion.name) || '')}">
    <input id="bvAuthor" maxlength="40" placeholder="${esc(vs('authorF'))}">
    <button class="btn primary" id="bvMake">${esc(vs('makeLink'))}</button><div class="muted small">${esc(vs('sharePrivacy'))}</div><div id="bvShareErr" class="neg small"></div></div>`;
  document.getElementById('bvMake').onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const r = await fetch('/api/v/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: st.code, title: document.getElementById('bvTitle').value, author: document.getElementById('bvAuthor').value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.status);
      if (j.key) saveKey(j.id, j.key); else pubMine(j.id, true);
      st.share = { id: j.id, title: document.getElementById('bvTitle').value.trim(), author: document.getElementById('bvAuthor').value.trim(), source: 'view', public: false, ...(j.key ? {} : await rightsOf(j.id)) };
      history.replaceState(null, '', `/b/${j.id}`);
      render();
    } catch (err) {
      document.getElementById('bvShareErr').textContent = `${vs('shareErr')} (${err.message})`;
      e.currentTarget.disabled = false;
    }
  };
}

// ---------------- Liens discrets vers les fiches /data ----------------
// Un nom (data-dx, types data-dxk) ou une ligne d'affixe (data-dxa) reçoit un petit « ↗ » gris vers sa fiche, visible
// tout de suite. Dès qu'un bout de page apparaît (rendu, infobulle, fiche épinglée), tout ce qui n'est pas encore connu
// est demandé en une fois à POST /api/data/v1/resolve (paquets de 400) : nom exact, ou ligne d'affixe sans ses nombres
// comparée aux modèles « +(15–20) Dexterity ». Les fiches des infobulles d'objets (st.cards) sont demandées en même
// temps, pour que leurs liens soient prêts au survol. Pas de fiche trouvée : pas de lien.
// Réponses déjà connues (href, ou '' : pas de fiche), gardées pour l'onglet : un retour sur le build ne redemande rien.
let DXS = {};
try { DXS = JSON.parse(sessionStorage.getItem('tlic.dx') || '{}') || {}; } catch { DXS = {}; }
const dxSave = () => { try { sessionStorage.setItem('tlic.dx', JSON.stringify(DXS)); } catch { /* plein : tant pis */ } };
const dxNorm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
const dxHref = (kind, id) => `/data?k=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
// Modèle d'un affixe : nombres et fourchettes « +(15–20) » remplacés par # (signe compris).
const dxTpl = (s) => dxNorm(s).replace(/[+-]?\(\s*[+-]?\d+(?:\.\d+)?\s*[–—-]\s*[+-]?\d+(?:\.\d+)?\s*\)/g, '#').replace(/[+-]?\d+(?:\.\d+)?/g, '#');
// Texte d'une ligne sans sa pastille de niveau (B, A, U) ni son lien.
const dxText = (el) => [...el.childNodes].filter((n) => !(n.nodeType === 1 && n.matches('.lvb,.dxl'))).map((n) => n.textContent).join('');
// Clé de cache et question pour l'API.
function dxItem(el) {
  if (el.hasAttribute('data-dxa')) {
    const t = el.dataset.dxt || dxText(el), o = el.dataset.dxo || '';
    let ctx = null;
    try { ctx = o ? JSON.parse(o) : null; } catch { ctx = null; }
    // Le palier dépend des valeurs et de l'endroit : clé = contexte + texte entier.
    return dxTpl(t).replace(/[#\s]/g, '') ? { key: `a|${o}|${dxNorm(t)}`, q: { text: t, type: 'affix', ...(ctx ? { ctx } : {}) } } : null;
  }
  const n = el.dataset.dx, k = el.dataset.dxk || '';
  return n ? { key: `n|${k}|${n}`, q: { text: n, type: 'name', kinds: k ? k.split(',') : [] } } : null;
}
function dxPlace(el, href) {
  el.dataset.dxs = '1';
  if (!href || el.querySelector(':scope > .dxl')) return;
  const a = document.createElement('a');
  a.className = el.hasAttribute('data-dxc') ? 'dxl corner' : 'dxl';
  a.href = href;
  a.textContent = el.hasAttribute('data-dxc') ? '↗ /data' : '↗';
  a.title = vs('dxOpen');
  a.setAttribute('aria-label', vs('dxOpen'));
  el.appendChild(a);
}
const dxWait = new Map(); // clé -> question, en attente du prochain envoi
const dxSent = new Set(); // clés en route
let dxTimer = 0;
let dxPause = 0, dxBack = 0; // après une erreur (réseau, 429) : attente croissante avant le nouvel essai
function dxScan(root) {
  root.querySelectorAll('[data-dx]:not([data-dxs]),[data-dxa]:not([data-dxs])').forEach((el) => {
    const it = dxItem(el);
    if (!it) { el.dataset.dxs = '1'; return; }
    if (Object.prototype.hasOwnProperty.call(DXS, it.key)) dxPlace(el, DXS[it.key]);
    else if (!dxSent.has(it.key)) dxWait.set(it.key, it.q);
  });
  if (dxWait.size && !dxTimer) dxTimer = setTimeout(dxFlush, Math.max(30, dxPause - Date.now()));
}
function dxFlush() {
  dxTimer = 0;
  const all = [...dxWait];
  dxWait.clear();
  for (let i = 0; i < all.length; i += 400) {
    const part = all.slice(i, i + 400);
    part.forEach(([k]) => dxSent.add(k));
    fetch('/api/data/v1/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: part.map(([, q]) => q) }) })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => {
        part.forEach(([k], n) => { const x = j.results && j.results[n]; DXS[k] = x ? dxHref(x.kind, x.id) : ''; });
        dxSave();
        dxBack = 0;
      }, () => { dxBack = Math.min(dxBack ? dxBack * 2 : 5000, 120000); dxPause = Date.now() + dxBack; })
      .finally(() => { part.forEach(([k]) => dxSent.delete(k)); dxScan(document); });
  }
}
// Fiches d'objets des infobulles (pas encore dans la page) : demandées avec le reste.
let dxCardsSeen = null;
function dxCards() {
  if (typeof st === 'undefined' || !st.cards || st.cards === dxCardsSeen) return;
  dxCardsSeen = st.cards;
  const box = document.createElement('div');
  box.innerHTML = Object.values(st.cards).join('');
  box.querySelectorAll('[data-dx],[data-dxa]').forEach((el) => { const it = dxItem(el); if (it && !Object.prototype.hasOwnProperty.call(DXS, it.key) && !dxSent.has(it.key)) dxWait.set(it.key, it.q); });
}
const dxRun = () => { dxCards(); dxScan(document); };
new MutationObserver(dxRun).observe(document.body, { childList: true, subtree: true });
dxRun();

// Mots-clés du jeu (Frail, Spell Burst, Focus Blessing…) : soulignés en pointillé dans les lignes d'affixes, de
// compétences, de talents et de prismes, avec leur définition en infobulle (survol, focus clavier, ou toucher : un appui
// ouvre, un autre ferme). Définitions : infobulles du jeu, /keywords.json (scripts/keywords.js), en anglais et en chinois.
// Seulement les lignes de la page (li, p) : pas les noms, titres, boutons ni liens. Les infobulles flottantes (talents,
// talents principaux, prisme : .hx-tipsrc ; objet survolé : #bvTip) ne se survolent pas : leurs mots-clés y sont
// soulignés et définis en bas, comme l'infobulle des compétences (#skTip). Le panneau des compétences (.bv-sk2) n'en a pas.
const KW_SKIP = 'a,button,h1,h2,h3,summary,label,textarea,input,select,code,pre,.kw,.kw-gl,.lvb,.dxl,.iname,.sname,.slot,.chip,.sk2-dh,.bv-sk2,.bv-paste,.codebox';
const KW_TXT = {
  en: { src: '', gl: 'Keywords' }, fr: { src: 'Définition du jeu (en anglais)', gl: 'Mots-clés' }, ru: { src: 'Определение из игры (на английском)', gl: 'Ключевые слова' }, zh: { src: '', gl: '关键词' },
};
const kwDef = (t) => (LANG === 'zh' && t.zh ? t.zh : t.en);
// Définitions en bas d'une infobulle flottante, pour les mots-clés de ses lignes (4 au plus, dans l'ordre).
function kwGloss(src) {
  src.dataset.kwg = '1';
  const seen = new Map();
  for (const k of src.querySelectorAll('.kw')) { const t = KW.def.get(k.dataset.kw); if (t && !seen.has(t.k)) seen.set(t.k, t); }
  if (!seen.size) return;
  const ts = [...seen.values()].slice(0, 4);
  src.insertAdjacentHTML('beforeend', `<span class="kw-gl"><span class="kw-glt">${esc((KW_TXT[LANG] || KW_TXT.en).gl)}</span>${ts.map((t) => `<span class="kw-gli"><b>${esc(LANG === 'zh' && t.zhk ? t.zhk : t.k)}</b> ${esc(kwDef(t)).replace(/\n/g, ' ')}</span>`).join('')}</span>`);
}
let KW = null; // { re, def: Map(forme -> terme) }
const kwLoad = fetch('/keywords.json?v=2').then((r) => (r.ok ? r.json() : null)).then((j) => {
  const terms = (j && Array.isArray(j.terms)) ? j.terms : [];
  const def = new Map();
  for (const t of terms) for (const f of [t.k, ...(t.alt || [])]) if (!def.has(f)) def.set(f, t);
  if (!def.size) return;
  const forms = [...def.keys()].sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  KW = { re: new RegExp(`(?<![A-Za-z-])(?:${forms.join('|')})(?![A-Za-z])`, 'g'), def };
  kwMark(main);
}).catch(() => null);
function kwMark(root) {
  if (!KW || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const p = n.parentElement;
      if (!p || n.nodeValue.length < 3 || p.closest(KW_SKIP) || !p.closest('li,p') || p.closest('.hx-tipsrc[data-kwg]')) return NodeFilter.FILTER_REJECT;
      KW.re.lastIndex = 0;
      return KW.re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const hits = [];
  while (w.nextNode()) hits.push(w.currentNode);
  for (const n of hits) {
    const s = n.nodeValue, frag = document.createDocumentFragment();
    let at = 0;
    KW.re.lastIndex = 0;
    for (const m of s.matchAll(KW.re)) {
      if (m.index > at) frag.append(s.slice(at, m.index));
      const sp = document.createElement('span');
      sp.className = 'kw';
      if (!n.parentElement.closest('.hx-tipsrc,#bvTip,#skTip')) sp.tabIndex = 0;
      sp.dataset.kw = m[0];
      sp.textContent = m[0];
      frag.append(sp);
      at = m.index + m[0].length;
    }
    if (at < s.length) frag.append(s.slice(at));
    n.replaceWith(frag);
  }
  root.querySelectorAll('.hx-tipsrc:not([data-kwg])').forEach(kwGloss);
  if (root.id === 'bvTip' || root.id === 'skTip') { const c = root.querySelector('.bv-item') || root; if (!c.dataset.kwg) kwGloss(c); }
}
let kwTimer = 0;
new MutationObserver(() => { if (KW && !kwTimer) kwTimer = setTimeout(() => { kwTimer = 0; kwMark(main); }, 30); }).observe(main, { childList: true, subtree: true });
const kwTip = (() => {
  let el = null, on = null;
  const box = () => {
    if (!el) { el = document.createElement('div'); el.id = 'kwTip'; el.className = 'hx-tip kw-tip'; el.setAttribute('role', 'tooltip'); document.body.appendChild(el); }
    return el;
  };
  const hide = () => { if (el) el.style.display = 'none'; on = null; };
  const show = (k) => {
    const t = KW && KW.def.get(k.dataset.kw);
    if (!t) return;
    const zh = LANG === 'zh' && t.zh;
    const src = (KW_TXT[LANG] || KW_TXT.en).src;
    const b = box();
    b.innerHTML = `<b class="kw-name">${esc(t.k)}${zh && t.zhk ? ` <span class="kw-zh">${esc(t.zhk)}</span>` : ''}</b><div class="kw-def">${esc(zh ? t.zh : t.en).replace(/\n/g, '<br>')}</div>${src && !zh ? `<div class="kw-src">${esc(src)}</div>` : ''}`;
    b.style.display = 'block';
    const r = k.getBoundingClientRect(), wd = b.offsetWidth, h = b.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - wd - 8, r.left + r.width / 2 - wd / 2));
    let y = r.bottom + 6;
    if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
    b.style.left = `${x}px`; b.style.top = `${y}px`;
    on = k;
  };
  const hover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
  const kwOf = (e) => (e.target && e.target.closest ? e.target.closest('.kw') : null);
  if (hover) {
    document.addEventListener('mouseover', (e) => { const k = kwOf(e); if (k && k !== on) show(k); });
    document.addEventListener('mouseout', (e) => { const k = kwOf(e); if (k && !k.contains(e.relatedTarget)) hide(); });
    document.addEventListener('focusin', (e) => { const k = kwOf(e); if (k) show(k); });
    document.addEventListener('focusout', (e) => { if (kwOf(e)) hide(); });
  } else {
    // Toucher : un appui sur le mot ouvre sa définition, un second (ou ailleurs) la ferme.
    document.addEventListener('click', (e) => { const k = kwOf(e); if (k && k !== on) { show(k); e.preventDefault(); } else hide(); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, { passive: true });
  return { hide };
})();

// Retour au build depuis une fiche /data : au clic sur un lien vers /data, on garde dans sessionStorage (cet onglet)
// l'adresse du build, le défilement, la variante, la compétence et l'élément choisis, l'objet épinglé, et la fiche
// ouverte (trail). data.js montre « ← Revenir au build » sur les fiches de cette suite ; au retour (ce bouton ou
// Précédent), la page reprend le même endroit. Lien du menu ou du pied de page : trail vide, donc pas de bouton. Contrat partagé avec data.js : clé BUILD_RETURN, { url, y, lo, sk, sup,
// pick, trail: ['/data?…'], t, back }.
const BUILD_RETURN = 'tlic.buildReturn';
function saveBuildReturn(e) {
  const a = e.target && e.target.closest && e.target.closest('a[href]');
  if (!a || !st.build) return;
  let u;
  try { u = new URL(a.getAttribute('href'), location.href); } catch { return; }
  if (u.origin !== location.origin || u.pathname !== '/data') return;
  try { sessionStorage.setItem(BUILD_RETURN, JSON.stringify({ url: location.href, y: Math.round(window.scrollY), lo: st.lo, sk: st.sk, sup: st.sup, pick: st.pick, trail: u.search && main.contains(a) ? [u.pathname + u.search] : [], t: Date.now() })); } catch { /* stockage refusé : pas de retour */ }
}
document.addEventListener('click', saveBuildReturn, true);
document.addEventListener('auxclick', saveBuildReturn, true);
// État à reprendre si on revient sur ce build (bouton de /data, ou Précédent quand la page est rechargée).
function buildReturnState() {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem(BUILD_RETURN) || 'null'); } catch { return null; }
  if (!r || r.url !== location.href) return null;
  const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  if (!r.back && nav.type !== 'back_forward') return null;
  try { r.back = false; sessionStorage.setItem(BUILD_RETURN, JSON.stringify(r)); } catch { /* rien */ }
  return r;
}
let RETURN_STATE = buildReturnState();

async function start() {
  if (!shareId) {
    // Ouverture directe par un autre outil, sans rien stocker : /v#TOB1:… (le fragment ne quitte pas le navigateur),
    // ou un lien court : /v#b=<id>, /v?b=<id>.
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch { /* tel quel */ }
    const b = (/^b=([A-Za-z0-9]{8})$/.exec(h) || [])[1] || new URLSearchParams(location.search).get('b');
    if (b && /^[A-Za-z0-9]{8}$/.test(b)) { location.replace(`/b/${b}`); return; }
    if (h.replace(/\s+/g, '').startsWith(TAG)) {
      const d = await decodeTob1(h);
      if (d.ok) { st.build = d.build; st.snap = null; st.code = d.code; st.strict = d.strict; st.share = null; st.lo = 0; await loadData; return render(); }
      pastePage(`${vs('bad')} : ${vs('badWhy')[d.error] || d.error}`);
      document.getElementById('bvCode').value = h;
      return;
    }
    return pastePage();
  }
  // Clé de retrait passée par l'outil qui a créé le lien (/b/<id>#key=…, avec &publish=1 si le joueur a demandé à le rendre public ; le fragment ne quitte pas le navigateur) :
  // gardée comme celle d'un partage fait ici (« Rendre ce build public », « Retirer ce lien »), puis effacée de l'adresse.
  const fp = new URLSearchParams(location.hash.slice(1));
  if (fp.has('key') || fp.has('publish')) {
    if (/^[A-Za-z0-9_-]{16,64}$/.test(fp.get('key') || '')) saveKey(shareId, fp.get('key'));
    if (fp.get('publish') === '1') pubWant(shareId, true);
    history.replaceState(null, '', location.pathname + location.search);
  }
  main.innerHTML = `<p class="muted">${esc(vs('loading'))}</p>`;
  try {
    const ver = new URLSearchParams(location.search).get('v');
    const r = await fetch(`/api/v/${shareId}${ver ? `?v=${encodeURIComponent(ver)}` : ''}`, { credentials: 'same-origin' });
    if (r.status === 404) { main.innerHTML = `<div class="bv-paste"><p>${esc(vs('notFound'))}</p><p><a class="btn" href="/v">${esc(vs('pasteTitle'))}</a></p></div>`; return; }
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.status);
    if (!j.code) { main.innerHTML = `<div class="bv-paste"><p>${esc(vs('tobOnly'))}</p><p><a class="btn" href="/v">${esc(vs('pasteTitle'))}</a></p></div>`; return; }
    const d = await decodeTob1(j.code);
    if (!d.ok) throw new Error(vs('badWhy')[d.error] || d.error);
    st.build = d.build; st.snap = null; st.code = d.code; st.strict = d.strict;
    st.share = shareOf(j);
    await loadData;
    const sn = new URLSearchParams(location.search).get('s');
    if (/^\d{1,3}$/.test(sn || '')) await openSnap(Number(sn));
    render();
  } catch (e) {
    main.innerHTML = `<div class="bv-paste"><p class="neg">${esc(vs('loadErr'))} (${esc(e.message)})</p></div>`;
  }
}
start();
// Un autre code mis dans le fragment (/v#TOB1:…) sans recharger la page.
// Les liens du menu (#gear, #notes…) changent aussi le fragment : seulement un code ou un lien court relance la page.
window.addEventListener('hashchange', () => {
  if (shareId) return;
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch { /* tel quel */ }
  if (h.replace(/\s+/g, '').startsWith(TAG) || /^b=/.test(h)) start();
});
