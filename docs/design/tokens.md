# Jetons et règles du design (direction A « Registre »)

Source de vérité : le haut de `server/public/style.css` (sections 1 à 5). Ce document dit **quoi utiliser et quand**.
Il s'applique aux lots 1 à 5 du site et à l'app Electron (`src/`), qui reprend les mêmes noms et les mêmes valeurs.

Contexte : `docs/design/audit.md` (constat, sections 4 à 7) et la maquette `docs/design/direction-a.html`.

## 1. Les règles en une liste

1. **Une seule couleur de marque** : l'or du Flame Elementium (`--fe`). Plate. Jamais de dégradé, de reflet métallique, de lueur ni de halo. On s'en sert peu : bouton principal (un seul par écran), onglet actif, focus, sélection, filet de la ligne active. Pas pour décorer un titre.
2. **Pas de couleur en dur** dans une feuille de page. Tout passe par un jeton. Seules exceptions : les couleurs de service des boutons de connexion (Discord, Steam, Google) et les couleurs de rareté des pactes, déjà dans `style.css`.
3. **Un thème = un jeu de valeurs.** Le clair est la classe `html.light` (posée par `setTheme()` dans `layout.js`) qui redonne d'autres valeurs aux **mêmes** jetons. Une règle écrite avec les jetons marche dans les deux thèmes sans rien ajouter. Ne plus écrire `html:has(link[data-light])` ; ne plus générer de feuille claire pour le site.
4. **Les couleurs du jeu (éléments, raretés) sont des données.** On ne les emploie que pour dire « ceci est du feu » ou « ceci est légendaire », jamais comme décor.
5. **Des tables et des lignes, pas des cartes.** Une liste de choses comparables est une `<table>` (colonnes, en-tête, chiffres à droite). Le panneau (`.panel`) sert à isoler un bloc d'outil, pas à mettre chaque paragraphe en boîte. Pas de grille de cartes identiques « icône + titre + 2 lignes ».
6. **Typographie** : Barlow pour l'interface et le texte, Barlow Condensed pour les titres de page et **tous les chiffres** (`.num`, `th.n`/`td.n`). Pas de capitales espacées pour les libellés, pas de mot mis en couleur dans un titre.
7. **Pas d'emoji dans l'interface.** Icônes : celles du jeu pour le contenu, des SVG en trait de 1,8 px (`stroke="currentColor"`, 16 à 18 px) pour l'interface.
8. **Textes** : phrases courtes, verbes simples, casse de phrase. Pas de chaînes jointes par des points médians (« A · B · C ») : écrire une phrase ou séparer par des virgules. Un seul appel à l'action principal par écran.
9. **Une seule ombre** (`--shadow-pop`), réservée à ce qui flotte au-dessus de la page (menus déroulants, fenêtres, recherche).
10. **Focus visible partout** : `:focus-visible` = contour 2 px `--fe`. Ne jamais le retirer sans le remplacer.

## 2. Couleurs

Mêmes noms dans les deux thèmes. Contrastes vérifiés (WCAG AA) sur `--bg` et `--surface`.

| Jeton | Sombre | Clair | Usage |
|---|---|---|---|
| `--bg` | `#101317` | `#f3f4f6` | Fond de page, en-tête |
| `--surface` | `#161a20` | `#ffffff` | Panneaux, tables, champs, fenêtres |
| `--raised` | `#1d222a` | `#eceef2` | Survol, en-têtes de table, étiquettes neutres |
| `--rule` | `#282e38` | `#d6dae1` | Bordures des panneaux, champs, boutons |
| `--rule-soft` | `#1f242c` | `#e6e9ee` | Séparateurs de lignes de table |
| `--rule-strong` | `#3a414d` | `#b8bec8` | Bordure au survol |
| `--text` | `#dce1e8` | `#171b21` | Texte principal |
| `--soft` | `#b0b8c4` | `#3c4450` | Paragraphes de second plan |
| `--muted` | `#8a94a3` | `#5f6977` | Libellés, aides, métadonnées (≥ 4,5:1) |
| `--fe` | `#e9b44c` | `#8f6300` | Marque (voir règle 1) |
| `--fe-ink` | `#2a1d05` | `#ffffff` | Texte posé sur `--fe` |
| `--fe-bg` | `--fe` à 12 % | idem | Fond d'un élément actif ou sélectionné |
| `--fe-line` | `--fe` à 45 % | idem | Bordure d'un élément actif |
| `--gain` / `--loss` | `#5bd48a` / `#f2706b` | `#18783f` / `#c43c37` | Profit / perte, succès / erreur |
| `--warn` / `--info` | `#e0b84a` / `#6fb4ff` | `#8f6a00` / `#2b66c4` | Avertissement / information |

Note : l'or clair passe de `#a8740f` (maquette) à `#8f6300`, et le vert clair de `#1d8a4b` à `#18783f`, pour tenir 4,5:1 en petit texte et sous le texte blanc du bouton principal.

**Couleurs du jeu** (données seulement) :

| Jeton | Sombre | Clair |
|---|---|---|
| `--fire` | `#ff8f5a` | `#c94a12` |
| `--cold` | `#6fd0ff` | `#0f7fb5` |
| `--lightning` | `#ffd84a` | `#8f7100` |
| `--erosion` | `#c69bff` | `#7a3fc4` |
| `--physical` | `#cfc6b4` | `#6b6455` |
| `--rar-normal` | `#d8dce2` | `#4a515c` |
| `--rar-magic` | `#5fb3ff` | `#1f6fc0` |
| `--rar-rare` | `#e8c547` | `#8a6d00` |
| `--rar-legendary` | `#ff8a3d` | `#c2530f` |
| `--rar-vorax` | `#c45cff` | `#8a2fc4` |

Pour une couleur de donnée qui n'a pas de jeton clair, la mélanger au texte : `color-mix(in srgb, #c0ffee 75%, var(--text))` reste lisible dans les deux thèmes.

## 3. Typographie

Polices auto-hébergées (`server/public/fonts/fonts.css`, OFL) : Barlow 400/500/600, Barlow Condensed 500/600/700.

| Jeton | Valeur | Usage |
|---|---|---|
| `--f-ui` | Barlow | Interface, texte |
| `--f-num` | Barlow Condensed | Titres `h1`, titres de section, tous les chiffres (tabulaires) |
| `--f-code` | ui-monospace, Consolas | Code, identifiants, chemins |

Échelle (pas d'autre taille) :

| Jeton | px | Usage |
|---|---|---|
| `--fs-12` | 12 | En-têtes de table, étiquettes, notes |
| `--fs-13` | 13 | Puces, pied de page, aides |
| `--fs-14` | 14 | Cellules de table, boutons, navigation, champs |
| `--fs-15` | 15 | Texte courant (corps de page) |
| `--fs-17` | 17 | Chapeau, titres de panneau (`h2` de `.panel`), `h3` |
| `--fs-22` | 22 | Titres de sous-section, chiffres mis en avant |
| `--fs-30` | 30 | Titre de page (`.pagehead h1`), titres de section |
| `--fs-44` / `--fs-52` | 44 / 52 | Titre de l'accueil seulement (44 sur mobile) |

Interlignes : `--lh-tight` 1,1 (titres), `--lh-ui` 1,4 (contrôles), `--lh-text` 1,55 (texte). Graisses : 400 texte, 500 navigation, 600 libellés et boutons, 700 titres condensés et chiffres. Lignes de texte ≤ 75 caractères (`max-width: 70ch` sur les paragraphes).

## 4. Espacements, rayons, bordures, hauteurs

- Espacements : `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 40, `--s-7` 64 px. Rien d'autre dans du nouveau code.
- Rayons : `--r-1` 3 px (puces, étiquettes, lignes de menu), `--r-2` 5 px (boutons, champs, panneaux, fenêtres), `--r-round` (portraits). Pas de pilule `999px`.
- Bordures : `--bw` 1 px partout ; `--bw-active` 2 px pour l'onglet actif, le filet de ligne active et le focus.
- Hauteurs : en-tête `--h-header` 48, contrôle `--h-control` 32 (champs, sélecteurs, boutons-icônes), bouton `--h-btn` 36, grand bouton `--h-btn-big` 44 (cible tactile), ligne de table `--h-row` 32.
- Largeur de page : `--w-page` 1280 px (`main`).

## 5. Composants de base (dans `style.css`)

| Composant | Classes | Règles |
|---|---|---|
| Bouton | `.btn` (contour), `.btn.primary` (plein or, un par écran), `.btn.quiet` (discret), `.btn.danger`, tailles `.btn.sm` / `.btn.big`, état `.btn.on` | Libellé = verbe + objet (« Télécharger l'installateur »). Icône SVG à gauche si utile. |
| Bouton-icône | `.icon-btn` | 32 × 32, toujours un `aria-label`. |
| Champ | `input`, `select`, `textarea` | Fond `--surface`, bordure `--rule`, focus bordure `--fe`. |
| Puce de filtre | `.chip` (`aria-pressed="true"` ou `.on`) | Filtres bascule au-dessus d'une table. Une pastille d'élément (`8 × 8`, cercle) peut précéder le texte. |
| Groupe exclusif | `.seg` > `button.on` | Période, ligue, vue. |
| Étiquette | `.tag` (neutre) | Texte sur `--raised`. Pour un élément ou une rareté, colorer le **texte** (`color: var(--fire)`), pas le fond. |
| Table | `table`, `th`, `td`, `th.n`/`td.n` (chiffres à droite, condensé), `tr.click`, `th[aria-sort]` | Lignes 32 px, en-tête 12 px gris, séparateurs `--rule-soft`. En-tête collant et colonnes triables : voir la maquette A. |
| Panneau | `.panel` (`.card` = ancien nom) | Fond `--surface`, bordure `--rule`, rayon `--r-2`, pas d'ombre. |
| Titre de page | `.pagehead` > `h1` + `p` | `h1` condensé 30 px ; un fil d'Ariane au-dessus si la page est profonde. |
| Chiffres en ligne | `.numbers` (accueil), `.stats` | Chiffre condensé + libellé en phrase, en ligne ; pas de cartes de statistiques. |
| Fenêtre | `.fb-bg` > `.fb-modal` | Voile `--scrim`, ombre `--shadow-pop`. |
| Utilitaires | `.num`, `.muted`, `.soft`, `.small`, `.pos`/`.neg`, `.r`, `.nowrap`, `.hide-sm`, `.sr-only` | |

## 6. En-tête, pied de page (lot 0, `layout.js`)

- **En-tête** d'une ligne, 48 px, collant : marque (flamme FE + nom), navigation (onglet actif souligné de 2 px `--fe`, `aria-current="page"`), recherche, ligue, langue, thème (icône soleil / lune), compte. Pas de lien « Accueil » (la marque y mène), pas de pastille de version.
- Entre 1100 et 1360 px : recherche en icône, libellé « Compte » masqué. **Sous 1100 px** : menu replié derrière un bouton (`#navToggle`, `aria-expanded`), recherche en icône (`#gsNav`) ; Échap ou un clic dehors referme le menu.
- **Discord et le soutien ne sont plus dans l'en-tête** : ils sont dans le pied de page, comme liens ordinaires (plus de violet Discord ni de jaune Buy Me a Coffee).
- **Pied de page** : une ligne de liens (Télécharger vX, Discord, Soutenir le projet, Donner mon avis, Code source, Données du jeu, API, Pourquoi TLI Companion, Confidentialité, Conditions), puis deux lignes de mentions.
- Un lot qui a besoin de toucher `layout.js` le signale au superviseur au lieu de le modifier.

## 7. Compatibilité en attendant chaque lot

- Anciens noms de variables (`--panel`, `--panel2`, `--line`, `--line2`, `--accent`, `--accent2`, `--accent-bg`, `--acc-rgb`, `--pos`, `--neg`, `--tile`, `--radius`…) : alias vers les jetons, section 2 de `style.css`. **Ne plus les utiliser** ; chaque lot les remplace dans ses fichiers, le lot 6 supprime les alias.
- `atelier.css` et `home-atelier.css` sont vides : chaque lot retire leur `<link>` de ses pages (le lot 1 supprime `home-atelier.css`, le lot 6 `atelier.css`). `style.light.css` est vide et n'est plus chargé : à supprimer au lot 6.
- `setTheme()` ajoute encore un `<link data-light>` vide (aucune requête) pour que les règles `html:has(link[data-light])` de `data.css` (lot 2) et de `viewer.css` (lot 3) continuent de marcher. Ces lots les réécrivent en `html.light …` ; le lot 6 retire le marqueur.
- Les styles de pages encore dans `style.css` (section 6 : accueil, prix, pactes, guide, stratégies, compte…) sont passés sur les jetons mais restent à leur place ; chaque lot les déplace dans la feuille de sa page s'il le souhaite.
- Le bloc « Compatibilité data.css » en bas de `style.css` reprend les quelques corrections qui vivaient dans `atelier.css` pour `/data` : le lot 2 le supprime.
- Le planificateur (`/p/planner.css`, copié de l'app par `scripts/sync-site.js`) garde sa feuille claire générée (`/p/planner.light.css`). `scripts/lighttheme.js` ne génère plus `style.light.css` ; il génère toujours le thème clair de l'app (`src/ui/app.light.css`).

## 8. Pour l'app Electron

Reprendre la section 1 (règles) et les sections 2 à 4 (valeurs) telles quelles : mêmes noms de jetons, mêmes valeurs, mêmes polices (`src/ui/fonts/`). Le widget en jeu et la page OBS gardent leurs styles propres (lisibilité sur la scène du jeu), mais l'or `--fe` y reste la seule couleur de marque.
