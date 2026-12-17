# Audit design de l'app TLI Companion (Electron)

Date : 17/12/2026, app 2.4.8, thème Graphite (défaut) et Clair, fenêtre 1180 × 760, widget en jeu 340 × 520.
Captures « avant » : `docs/design/app-shots/before-dark/` et `before-light/` ; « après » : `after-dark/` (anglais) et `after-light-fr/` (français) ; anciens thèmes et styles du widget toujours appliqués : `other-themes/`
(un fichier par onglet, `tabs-<onglet>.jpg`, plus `overlay-expanded.jpg` / `overlay-collapsed.jpg` pour le widget, posé sur un fond neutre).
Captures faites avec `show:false` + `capturePage()` (aucune fenêtre affichée), sur une copie des données de l'utilisateur.

Suite de `docs/design/audit.md` (le site). Direction retenue : **A « Registre »**.

## Critique : impression générale

L'app est plus utile que le site (vraies tables triables, chiffres partout), mais son habillage est le même gabarit
« tableau de bord SaaS » : rail d'icônes flottant arrondi, cartes à 12 px de rayon empilées, rangées de tuiles de chiffres
avec un petit libellé en capitales, gros bouton plein cyan, pastilles arrondies vertes pour les états. Le thème clair
change d'identité (orange en dégradé, voir `before-light/tabs-home.png`), comme sur le site.

## Ce qui se lit « fait par une IA »

| # | Constat | Où | Gravité | Correction (Registre) |
|---|---------|----|---------|------------------------|
| 1 | Rangées de **tuiles de chiffres** avec libellé en capitales espacées (« FE / HOUR », « BAG VALUE ») | Accueil, Sac, Stats (5 tuiles + 3 tuiles imbriquées), barre de session | 🔴 | Une bande de chiffres coupée de filets, libellés en casse normale, chiffres en Barlow Condensed |
| 2 | **Cartes partout**, souvent carte dans carte (« Loot by category » dans la page Sessions, « DPS and defense » avec tuiles dedans) | Toutes les pages | 🔴 | Panneaux plats, rayon 5 px, filet 1 px, pas d'ombre ; les tables portent la structure |
| 3 | **Deux identités** : Graphite cyan en sombre, orange avec dégradés et halos en clair (`app.light.css` est généré depuis l'ancien `app.css`) | Thème Clair | 🔴 | Mêmes jetons pour les deux thèmes (`html.light`) |
| 4 | **Gros bouton plein** couleur d'accent, ombre colorée sous les boutons principaux (`box-shadow` orangé dans `app.css`) | Accueil, Sessions | 🟡 | Un seul bouton plein, FE à plat, sans ombre |
| 5 | **Couleurs de marques tierces** dans le rail et l'accueil : Discord violet, tasse jaune, bouton « Buy me a coffee » jaune vif `#ffdd00` | Rail, bas de l'accueil | 🟡 | Mêmes gris que les autres icônes ; bouton au contour |
| 6 | **Emoji** dans l'interface : ☕ (soutien), 📍 (Où ?), 💡 (astuces), 📈 (mouvements de prix), 🏆 🥇🥈🥉 (ligue), 🌐 (serveur global), 👋🧩⚙️⌨️🌍 (tutoriel), 🔔 (bêta), 🔥 (page OBS), 👍 (« aucune mort ») | `home.js`, `dashboard.js`, `farmadvisor.js`, `meta.js`, `beta.js`, `livepage.js`, `i18n.js` | 🟡 | Icônes au trait SVG (rail, tutoriel, « Où ? ») ou texte seul |
| 7 | **Pastilles arrondies** (999 px) : états, filtres, prix à vérifier, sélecteurs en pilule | Accueil, Sac, Prix, filtres | 🟡 | Puce rectangulaire 3 px, filet, sélection bordée de FE |
| 8 | Badges **« NEW » / « BETA »** en capitales sur fond teinté, en anglais dans toutes les langues | Sous-onglets | 🟢 | « Nouveau » / « New » en texte FE, traduits |
| 9 | Encart d'avertissement avec **rond « ! » jaune** et bord doré | Sac | 🟢 | Panneau plat, filet gauche 3 px |
| 10 | Rail **flottant** (marge, rayon 14 px) : décor sans fonction | Partout | 🟢 | Rail collé au bord, filet à droite, onglet actif marqué d'un trait FE |

## Utilisabilité

| Constat | Gravité | Recommandation |
|---------|---------|----------------|
| Les lignes des tables Sessions passent sur 2 lignes (date, classe) : 50 px par ligne, 8 sessions visibles | 🟡 | Date sans retour à la ligne, lignes de 32 px |
| Le champ « prix manuel » rend chaque ligne de Prix plus haute que nécessaire | 🟢 | Champ de 26 px dans les tables |
| Le bouton thème des Réglages n'explique pas que Graphite n'est plus le défaut | 🟢 | Libellés « Registre (par défaut) », « Clair », puis les anciens thèmes |

## Hiérarchie

- **Ce qui attire l'œil** : le gros bouton cyan et le « 0.0 » vert de 44 px, avant le nom de la carte ou les drops. Correct pour démarrer une session, trop fort une fois la session en cours.
- **Lecture** : titre, puis 4 tuiles de même poids, puis 2 cartes de même poids : rien ne guide.
- **Typo** : Segoe UI partout, 22 tailles différentes dans `app.css` (dont 9,5 / 10,5 / 11,5 / 12,5 / 13,5 / 14,5 px).

## Système (valeurs en dur dans `src/ui/**/*.css`)

| Fichier | Hex | rgba() | Tailles de police distinctes | Rayons distincts |
|---------|----:|-------:|----:|----:|
| `app.css` | 224 | 170 | 22 | 16 |
| `reliquaire.css` | 119 | 76 | 10 | – |
| `graphite.css` | 20 | 21 | 3 | 7 |
| `atelier.css` | 21 | 15 | 3 | 3 |
| `overlay.html` (styles du widget) | 42 | 65 | 13 | 11 |
| `skins/*.css` (7 styles) | 105 | 78 | 6 à 9 chacun | 0 à 3 |
| `dashboard.html` | 29 (aperçus des styles du widget, bandeau bêta) | 1 | 1 | 2 |

Rayons dans `app.css` + `graphite.css` : 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 30, 60, 999 px. 35 attributs `style=""` dans
`dashboard.html`, 55 dans `dashboard.js`.

## Accessibilité

- Contraste : texte courant et atténué au-dessus de 4,5:1 dans les deux thèmes (Registre : `--muted` #8a94a3 sur #161a20 ≈ 5,6:1 ; clair #5f6977 sur blanc ≈ 5,5:1). Le jaune `#ffdd00` du bouton soutien avec texte foncé passe, mais c'est l'élément le plus voyant de l'accueil.
- Widget : `npm run check:skins` passe pour les 8 styles, dont Registre (4,5:1 sur scène claire et sombre, opacité par défaut et contraste renforcé).
- Les icônes du rail n'ont pas de nom visible (infobulle au survol seulement) : inchangé.

## Ce qui marche

- Les tables triables (`tablesort.js`) et les colonnes de chiffres alignées à droite : la base d'un outil de données.
- Les icônes du jeu dans les tables ; les couleurs gain / perte réservées aux montants.
- Les icônes du rail sont déjà des SVG au trait.
- Le système de thèmes (couches CSS par-dessus `app.css`) et de styles du widget permet d'ajouter Registre sans casser les autres.

## Priorités (appliquées dans ce lot)

1. **Jetons et couche `registre.css`** : mêmes noms et valeurs que le site, clair et sombre ; anciens noms (`--panel`, `--accent`…) redirigés dessus.
2. **Bandes de chiffres et tables denses** au lieu des tuiles et des cartes.
3. **Retrait des emoji et des couleurs tierces** de l'interface ; widget Registre par défaut.
