# Audit design de tlicompanion.com (phase 1 : constat et directions)

Date : 17/12/2026. Site live en v2.4.8, thème sombre et clair, 1440 px et 390 px.
Captures : `docs/design/shots/` (`<page>-<thème>-<largeur>.jpg`, pages coupées à environ 2 600 px de haut).
Maquettes : `docs/design/direction-a.html`, `direction-b.html`, `direction-c.html` (ouvrir dans un navigateur, bouton « Thème clair / sombre » en haut à droite). Leurs captures : `shots/mock-*.jpg`.

`/guides` redirige vers l'accueil sans connexion : page non auditée.

---

## 1. Le diagnostic en une phrase

Le site n'a pas un problème de qualité, il a un problème de **gabarit** : chaque page est découpée en cartes arrondies identiques posées sur un fond presque noir, avec un seul accent de couleur, des petits titres en capitales et des chiffres géants. C'est exactement la grammaire des pages générées. Rien dans la forme ne dit « Torchlight: Infinite » ou « outil de farm ». Seules les pages build (`/b/<id>`) et les icônes du jeu ont une vraie personnalité.

## 2. Les 5 problèmes prioritaires

| # | Problème | Où | Pourquoi ça compte |
|---|----------|----|--------------------|
| 1 | **Deux identités selon le thème.** Le sombre est cyan (« Graphite », `atelier.css`), le clair repasse à l'orange d'origine, avec des dégradés et des ombres orangées, parce que `atelier.css` et `home-atelier.css` sont `data-dark-only` et que `style.light.css` est généré depuis l'ancien `style.css`. Les titres de section de l'accueil sont centrés en sombre et alignés à gauche en clair. | Toutes les pages (`home-light-desktop.jpg` vs `home-dark-desktop.jpg`) | La marque n'a pas de couleur. C'est la source de la moitié des incohérences. |
| 2 | **Le gabarit « landing page SaaS » de l'accueil** : héros titre + un mot en couleur (« really »), 2 boutons, capture à droite ; bandeau de 4 gros chiffres en cartes ; 6 cartes « icône dans un carré teinté + titre + 2 lignes » ; 3 étapes numérotées 1-2-3 en cartes ; FAQ en accordéon ; bandeau d'appel final. Même chose sur `/download`. | `/`, `/download` | Chaque bloc est le réglage par défaut d'un générateur. Le visiteur lit « template », pas « outil fait par un joueur », alors que le texte, lui, est personnel (« I made it because I was tired of tracking my farm in a spreadsheet »). |
| 3 | **L'en-tête est surchargé** : 9 liens + 2 menus, recherche, bouton Discord violet, bouton Support jaune vif, bouton thème avec emoji, 2 listes déroulantes, Compte. Il tient sur **2 lignes à 1440 px** et sur **5 lignes (≈260 px, un tiers de l'écran) sur mobile**. Discord et Buy Me a Coffee utilisent leurs couleurs de marque : ce sont les deux éléments les plus visibles du site. | Toutes les pages (`*-mobile.jpg`) | La première chose qu'on voit, c'est la barre d'outils et deux boutons tiers, pas le produit. |
| 4 | **Les données ne sont pas présentées comme des données.** La table brute `/data?t=skill-damage` est une liste d'une colonne (nom, une valeur grise, un id minuscule à droite) avec des lignes de 42 px : pas de colonnes, pas de tri, pas d'en-tête. Les tuiles de `/data` affichent des cadres d'icônes vides quand les images tardent. | `/data`, `/data?t=…` (`data-table-*.jpg`, `data-dark-desktop.jpg`) | C'est la partie du site que les joueurs et les développeurs comparent à poe.ninja ou aux wikis : ici la densité est un argument. |
| 5 | **Pas de système de valeurs** : 566 couleurs hexadécimales et 414 `rgba()` en dur dans `server/public/*.css`, 26 tailles de police différentes (dont 9,5 / 10,5 / 11,5 / 12,5 / 13,5 / 14,5 px), 10 rayons d'angle (2 à 16 px, plus 999 px), 229 valeurs d'espacement distinctes. `atelier.css` réécrit `style.css` après coup (« plus de halo orange ni de dégradé ») et `data.css` porte 33 règles `html:has(link[data-light])`. L'ordre de chargement change selon la page (`atelier.css` avant `data.css` sur `/data`, après `viewer.css` sur le viewer). | `style.css`, `atelier.css`, `data.css`, `viewer.css`, `pbuilds.css` | Chaque correction locale crée une nouvelle variante. Toute refonte doit commencer par des jetons. |

## 3. Ce qui se lit « fait par une IA », page par page

Priorité : 🔴 haute, 🟡 moyenne, 🟢 basse.

### Partout (en-tête, pied de page)
- 🔴 En-tête sur 2 lignes (bureau) / 5 lignes (mobile), voir problème 3.
- 🔴 Emoji utilisés comme icônes : ☕ Support, ☀️/🌙 thème, 🛡️ Become a reviewer, 💬 Give feedback, 💚 et 💛 dans le pied, 🔧 Build on this data, 📋 Copy the code, 🗺 Maps. Ils n'ont ni la taille ni la couleur du reste et changent selon le système.
- 🟡 Pastille de version `v2.4.8` collée au lien Download : un badge de plus dans une barre déjà pleine.
- 🟡 Pied de page de 8 lignes centrées, dont un engagement en pilule (« free forever »), un lien Buy Me a Coffee souligné en emoji, un crédit de vérification et un crédit de collaboration : chaque ajout a eu sa ligne.
- 🟢 Chaînes jointes par des points médians partout (« Version 2.4.8 · 172 MB · Windows 10/11 · free », « Game data · Patch SS14 », « Lightbringer · Unsullied Blade »).

### Accueil `/`
- 🔴 Un seul mot accentué dans le titre (« really » en cyan, ou en dégradé orange en clair) : le tic n° 1 des pages générées.
- 🔴 Bandeau de 4 chiffres en cartes centrées, dont « 28 classes in the meta » qui n'apprend rien.
- 🔴 6 cartes identiques « icône dans un carré teinté » puis 3 cartes « étape 1-2-3 » : même rayon, même bordure, même hauteur.
- 🟡 Le produit (le widget) n'est montré qu'en capture réduite ; ses chiffres sont illisibles à la taille d'affichage.
- 🟡 La capture « Streamer mode » montre encore les styles Atelier / Reliquary abandonnés.
- 🟢 Le texte est bon et personnel : le garder, le resserrer (voir 6).

### `/data` (accueil des données)
- 🔴 Héros encadré avec petit titre en capitales cyan (« GAME DATA · PATCH SS14 »), puis un bloc de 4 statistiques en cartes : même gabarit que l'accueil.
- 🔴 Tuiles de catégories avec des cadres d'icônes vides superposés (décor qui ressemble à un chargement raté).
- 🟡 « BROWSE THE DATA » et « MAPS » en capitales espacées ; pastilles « Coming soon » en pointillés sur 3 cartes sur 5.
- 🟡 4 blocs empilés en bas (Build on this data, Sources, Reviewers, pied) qui se ressemblent tous.

### `/data?t=…` (table brute)
- 🔴 Pas de vraie table (problème 4). Les lignes « part 2 / part 3 » répètent le nom au lieu d'être groupées.
- 🟡 L'origine de la donnée (« Measured in game ») est un badge vert suivi d'une phrase longue en gris sur une ligne.
- 🟢 Sur mobile la valeur « Lv 20 : 498–831 » passe à la ligne au milieu du nom.

### Fiche entité `/data?k=skill&id=…`
- 🟡 Bonne structure (curseur de niveau, graphiques, sources). Même habillage carte + capitales que le reste ; les tuiles de stats ressemblent au bandeau de l'accueil.

### Builds `/b` et page build `/b/<id>`
- 🟢 La page build est la plus réussie du site : portrait, équipement dans sa grille, hexagones des compétences, arbre du héros. Les couleurs viennent du jeu (rareté, éléments). C'est la preuve qu'une direction « données du jeu d'abord » fonctionne.
- 🟡 Trop de styles de titres dans la colonne de droite (capitales grises, valeurs colorées par stat, sous-valeurs grises à droite) ; 3 boutons de couleurs différentes en haut à droite.
- 🟡 `/b` : bon filtrage, mais cartes de build arrondies identiques avec badges (SS14, Lv 96, DPS en cyan) sur chaque carte.

### `/download`
- 🔴 Même gabarit que l'accueil (héros + capture, 3 cartes de prérequis, 3 étapes numérotées, FAQ).
- 🟡 Les notes de version, utiles et vivantes, sont reléguées en bas dans des cartes.

### `/api`
- 🟢 Page de doc correcte ; hérite juste des cartes et capitales. Bénéficiera du lot de jetons sans travail propre.

## 4. Audit du design system (`server/public/*.css`)

| Point | Constat | Proposition |
|-------|---------|-------------|
| Couleurs | 566 hexadécimaux, 414 `rgba()`. Deux palettes vivantes (orange `#ff8a3d` dans `style.css`, cyan `#5ccfe6` dans `atelier.css`). Couleurs d'éléments définies dans `data.css` seulement (`--tgc`), redéfinies pour le clair à la main. | Un fichier de jetons : surfaces (3 niveaux), texte (3), règle (2), marque (1), gain/perte, éléments (5), raretés (5). Clair et sombre = deux jeux de valeurs pour les **mêmes** noms. |
| Thème clair | `style.light.css` généré par `scripts/lighttheme.js` depuis l'ancien `style.css` ; l'habillage actuel est désactivé en clair. | Supprimer la génération pour le site (la garder pour l'app) ; le clair devient un bloc `html.light { --… }` dans les jetons. |
| Typo | Segoe UI système partout, 26 tailles. Barlow, Barlow Condensed, Cinzel et Spectral sont déjà auto-hébergées (OFL) mais ne servent qu'à l'accueil Reliquaire abandonné. | Échelle de 7 tailles (12, 13, 15, 17, 22, 30, 44/52) ; une ou deux familles selon la direction. |
| Rayons | 2, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 999 px. | 2 rayons (petit et moyen) + cercle pour les portraits. |
| Espacements | 229 valeurs distinctes. | Échelle 4 / 8 / 12 / 16 / 24 / 40 / 64. |
| Cascade | `style.css` → page → `atelier.css` qui réécrit les deux, ordre variable selon la page ; 10 `!important`. | Un seul ordre : `tokens` → `base` → `composants` → `page`. `atelier.css` et `home-atelier.css` disparaissent. |
| Composants | `.btn`, `.card`, `.tag`, `.tagx`, `.soon`, `.soon-badge`, `.chip`, `.fchip`, `.seg`, `.pill`, `.meta-pb` : 5 façons de faire une pastille. | Bouton (plein, contour, discret), champ, puce de filtre, étiquette (élément / rareté / neutre), table, panneau. |

## 5. Les trois directions

Contraintes communes : polices déjà dans le repo (OFL, auto-hébergées), aucune ressource externe, couleurs d'éléments et de raretés du jeu réservées aux données, pas d'emoji dans l'interface, une seule couleur de marque, clair et sombre avec les mêmes jetons.

### A. Registre : un outil de données dense (`direction-a.html`)
- **Idée** : le site d'un outil, pas une plaquette. On montre le produit par ses chiffres.
- **Palette** : encre `#101317`, surface `#161a20`, relief `#1d222a`, règle `#282e38`, texte `#dce1e8`. Marque = **Flame Elementium** `#e9b44c` (la monnaie du jeu et la flamme du logo) ; gain `#5bd48a`, perte `#f2706b` ; éléments et raretés du jeu pour les données. Clair : mêmes noms, fond `#f3f4f6`, FE `#a8740f`.
- **Typo** : Barlow (interface, 15 px) + Barlow Condensed 600/700 pour les titres et tous les chiffres (tabulaires). Le condensé donne l'air d'un HUD sans ornement.
- **Densité** : lignes de table de 32 px, en-tête collant de 48 px sur une ligne, rayons 3 et 5 px.
- **Composants** : en-tête une ligne (onglet actif souligné de FE ; Discord et Support passent au pied de page) ; tables avec colonnes triables et filtres en puces ; boutons pleins FE ou contour ; étiquettes = texte coloré par élément, pas de pastilles.
- **Icônes** : icônes du jeu pour le contenu, un jeu de traits fins (1,5–2 px, SVG en ligne) pour l'interface, aucun emoji.
- **Ton** : phrases courtes, verbes simples, pas de mot mis en couleur. « Know what every map paid you ».
- **Par page** : accueil = un vrai relevé de session en HTML à la place des cartes ; `/data` = tables à colonnes, index en liste ; build = déjà proche, on aligne titres et boutons ; `/b` = vue tableau par défaut sur bureau ; `/download` = installation + notes de version en tête.

### B. Forge : un habillage de menu de jeu (`direction-b.html`)
- **Idée** : on reconnaît Torchlight: Infinite au premier coup d'œil, avec un seul ornement.
- **Palette** : suie `#14110e`, fer `#1e1a16`, joint `#3d3328`, parchemin `#ece3d3`, cendre `#b3a58f` ; braise `#ff7a2f` pour l'action principale, laiton `#c9a15b` pour les prix ; raretés normal / magique / rare / légendaire / set.
- **Typo** : Spectral 600 pour les titres et les noms d'objets (un serif de livre, pas d'inscription), Barlow pour l'interface, Barlow Condensed pour les chiffres.
- **Densité** : moyenne, lignes de 56 px avec gemme d'élément.
- **Composants** : panneaux et boutons à **coins coupés** (comme les fenêtres du jeu) : c'est l'ornement unique ; infobulle d'objet reprise du jeu pour les fiches ; tags « tamponnés » encadrés ; puces en losange.
- **Icônes** : art du jeu au premier plan, gemmes et losanges en CSS.
- **Ton** : un peu plus d'image (« priced to the last ember »), sans emphase.
- **Par page** : accueil = capture dans une fenêtre de jeu + infobulle ; `/data` = liste façon inventaire ; build = cadres à coins coupés, infobulles d'objets.
- **Risque** : l'habillage Reliquaire (Cinzel + or) a déjà été essayé puis retiré. B en garde l'esprit sans dégradés dorés ni filigranes, mais demande plus de travail sur chaque composant et vieillit plus vite.

### C. Codex : un ouvrage de référence clair (`direction-c.html`)
- **Idée** : le site comme un wiki soigné, lisible longtemps ; le clair est le thème par défaut.
- **Palette** : page `#f5f6f8`, feuille `#ffffff`, teinte `#eef1f5`, règle `#dde1e7`, encre `#1b2230`, lien `#2d5bd8`, FE `#a8740f`. Sombre en miroir.
- **Typo** : Spectral pour les titres, le chapeau et les noms ; Barlow pour l'interface et les tables.
- **Densité** : faible ; colonne de lecture de 680 px, index latéral, lignes de table de 64 px.
- **Composants** : listes de définitions au lieu de cartes, encadré latéral pour les chiffres et l'installation, alphabet de navigation, tables de référence.
- **Ton** : descriptif et complet (« TLI Companion is a free Windows app. It reads… »).
- **Par page** : accueil = article avec figure légendée ; `/data` = index + tableau ; build = moins adapté (la page build est dense par nature).
- **Risque** : peu de joueurs d'ARPG utilisent un thème clair ; la densité baisse là où elle compte (tables, builds).

## 6. Recommandation : A (Registre), avec deux emprunts à B

Pourquoi A :
1. **Le contenu est des données.** Profit par carte, prix, méta, tables de jeu, builds : la forme la plus honnête est la table et le chiffre, pas la carte. A rend les pages plus utiles en même temps que moins génériques.
2. **La meilleure page actuelle (le build) est déjà dans cet esprit** : A généralise ce qui marche au lieu de tout repeindre.
3. **Une couleur qui a un sens.** L'or du Flame Elementium remplace le cyan arbitraire et l'orange historique, et marche en clair comme en sombre. C'est la fin du problème n° 1.
4. **Coût et risque bas** : polices déjà là, pas de clip-path partout, peu d'images ; les jetons se posent sous les pages existantes.

Emprunts à B, réservés aux pages « objet » (build, fiche entité, prix) : l'**infobulle d'objet** du jeu (nom en couleur de rareté, affixes, prix) et les **couleurs de rareté** comme jetons officiels.

Côté texte (passe `ux-copy`) : garder la voix personnelle, retirer le mot en couleur du titre, remplacer les cartes par des phrases et des listes, supprimer les emoji, sortir Discord et Support de l'en-tête, écrire « Version 2.4.8, 172 MB, Windows 10 and 11 » plutôt que des chaînes à points médians, ne garder qu'un appel à l'action par écran.

## 7. Découpage proposé pour la mise en œuvre

Principe : un lot fondation **seul d'abord**, puis des lots de pages en parallèle qui ne touchent pas les mêmes fichiers. Chaque lot vérifie sa page en clair / sombre, 1440 / 390 px.

| Lot | Contenu | Fichiers (exclusifs au lot) | Dépend de |
|-----|---------|-----------------------------|-----------|
| **0. Fondation** (seul, d'abord) | Jetons clair + sombre en tête de `style.css` ; base (typo, liens, focus, boutons, champs, puces, étiquettes, table, panneau) ; en-tête une ligne + menu mobile replié + pied de page court ; icônes SVG de l'interface à la place des emoji de l'en-tête et du pied ; suppression de `atelier.css` / `home-atelier.css` (vidés, puis liens retirés au lot de chaque page) ; arrêt de la génération de `style.light.css` pour le site (`scripts/lighttheme.js`, l'app inchangée) ; `setTheme()` passe à une classe `html.light`. Toutes les chaînes de l'en-tête, du pied, de l'accueil et de `/download` dans `layout.js` sont réécrites ici (elles vivent dans ce fichier). | `style.css`, `style.light.css`, `atelier.css`, `layout.js`, `common.js` (si besoin), `scripts/lighttheme.js`, `fonts/fonts.css` | — |
| **1. Accueil + téléchargement** | Héros avec relevé de session en HTML, preuve en une ligne, « In the app » en liste, fin des cartes ; `/download` avec installation puis notes de version. Nouvelle capture streamer. | `home.html`, `home-atelier.css` (supprimé), `home.js`, `download.html`, `download.js`, `img/streamer.*` | 0 |
| **2. Données** | Accueil `/data` en index, tables à colonnes triables et en-tête collant, fiche entité alignée, retrait des cadres d'icônes vides, couleurs d'éléments depuis les jetons, fin des règles `html:has(link[data-light])`. | `data.html`, `data.css`, `data.js`, `data-reviewers.css`, `data-reviewers.js` | 0 |
| **3. Builds** | Page build : titres et boutons alignés, infobulle d'objet, couleurs de rareté en jetons ; liste `/b` avec vue tableau par défaut sur bureau. | `viewer.html`, `viewer.css`, `viewer.js`, `build.html`, `build.js`, `pbuilds.html`, `pbuilds.css`, `pbuilds.js`, `builds*.js/html` | 0 ; **vérifier après le lot 2** car `viewer.html` charge `data.css` |
| **4. Méta, prix, pactes, classements** | Passage des tables et filtres sur les composants de base. | `meta.*`, `prices.*`, `price.*`, `pacts.*`, `league.*`, `strategies.*`, `strategy.*`, `movers.js`, `trees.js` | 0 |
| **5. Pages secondaires** | `/api`, compte, profil, connexion, légal, why, beta, planner : retrait des liens vers `atelier.css`, contrôle visuel. | `api.html`, `api-page.js`, `account.*`, `profile.*`, `login.*`, `privacy.html`, `terms.html`, `why.*`, `beta.*`, `planner.*`, `admin-*` | 0 |
| **6. Contrôle final** (seul, à la fin) | Tour de toutes les pages dans les 4 combinaisons, contraste AA, focus clavier, chasse aux couleurs en dur restantes. | aucun fichier propre ; corrections renvoyées aux lots | 1 à 5 |

Les lots 1 à 5 peuvent tourner en même temps. Le seul fichier partagé à risque est `layout.js` : il appartient au lot 0, et un lot qui aurait besoin d'y toucher ensuite le signale au lieu de le modifier.

## 8. Accessibilité (passage rapide)
- Le mot « really » orange `#ff8a3d` sur blanc (thème clair) est à environ 2,3:1 : sous le minimum de 3:1 pour un grand titre.
- La pastille `v2.4.8` orange sur rose pâle en clair et les « Coming soon » jaune sur sombre sont sous 4,5:1.
- Le bouton thème n'a qu'un emoji comme contenu (l'étiquette `title` existe, mais pas de nom visible).
- Sur mobile, les liens de l'en-tête sont de bonne taille ; c'est leur nombre qui pose problème.
- Les maquettes A, B et C ont un focus visible et passent AA sur le texte courant dans les deux thèmes.

## 9. Notes sur les maquettes
- Contenu réel : noms, tags et dégâts niveau 20 des skills viennent de l'API live (`/api/data/v1/entities/skill`) ; chiffres de l'accueil et session de démo repris du site.
- Contenu d'exemple : colonnes « Lv 1 » et « Added dmg eff. » de A, affixes de l'infobulle de B et lignes de drops de B.
- Les icônes de skills sont remplacées par des pastilles d'élément (les icônes ne sont pas dans le repo) ; le vrai site gardera les icônes du jeu.
