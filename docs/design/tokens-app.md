# Jetons de l'app (thème Registre)

Source : `src/ui/registre.css`, bloc « Jetons » en tête. Valeurs reprises de `docs/design/direction-a.html`
(maquette du site). `docs/design/tokens.md` (site, lot 0) n'existait pas au moment de ce lot : **à réconcilier** avec lui,
les noms ci-dessous sont ceux de la maquette A et doivent rester identiques des deux côtés.

Clair et sombre = **mêmes noms**, deux jeux de valeurs (`:root` et `html.light`). Dans l'app, `html.light` est posé par
`dashboard.js` quand le thème est « Clair » ; `app.light.css` (généré par `scripts/lighttheme.js`, inchangé) reste chargé
dessous pour les règles d'`app.css` que Registre ne reprend pas.

## Couleurs

| Jeton | Sombre | Clair | Rôle |
|-------|--------|-------|------|
| `--bg` | `#101317` | `#f3f4f6` | fond de fenêtre, rail, sous-onglets |
| `--surface` | `#161a20` | `#ffffff` | panneaux, tables, champs |
| `--raised` | `#1d222a` | `#eceef2` | en-tête de table, survol, onglet actif |
| `--rule` | `#282e38` | `#d6dae1` | filets, bordures |
| `--rule-soft` | `#1f242c` | `#e6e9ee` | séparateurs de lignes de table |
| `--text` | `#dce1e8` | `#171b21` | texte |
| `--soft` | `#b0b8c4` | `#3c4450` | texte secondaire |
| `--muted` | `#8a94a3` | `#5f6977` | libellés, en-têtes de colonnes |
| `--fe` | `#e9b44c` | `#8f6300` ⚠ | **seule couleur de marque** (Flame Elementium) : bouton principal, onglet actif, sélection, focus |
| `--fe-ink` | `#2a1d05` | `#ffffff` | texte sur fond FE |
| `--fe-hover` | `#f0c262` | `#7a5309` | survol du bouton principal *(ajout app, absent de la maquette)* |
| `--gain` / `--loss` | `#5bd48a` / `#f2706b` | `#18783f` ⚠ / `#c43c37` | montants positifs / négatifs, états OK / erreur |
| `--warn` | `#e9b44c` | `#8a5d06` | filet des avertissements *(ajout app)* |
| `--fire` `--cold` `--lightning` `--erosion` `--physical` | `#ff8f5a` `#6fd0ff` `#ffd84a` `#c69bff` `#cfc6b4` | `#c94a12` `#0f7fb5` `#8f7100` `#7a3fc4` `#6b6455` | éléments du jeu, données seulement |

Raretés du jeu : inchangées (définies là où elles servent, `app.css` `.gt.leg`, `.gr-item.rare`…), jamais décoratives.

## Rayons, espacements, polices

| Jeton | Valeur |
|-------|--------|
| `--r-1` / `--r-2` | 3 px (puces, champs, étiquettes) / 5 px (panneaux, tables, boutons) |
| `--s-1` … `--s-7` | 4 / 8 / 12 / 16 / 24 / 40 / 64 px |
| `--f-ui` | Barlow, "Segoe UI", system-ui, sans-serif |
| `--f-num` | "Barlow Condensed", "Bahnschrift SemiCondensed", "Arial Narrow", sans-serif : tous les chiffres comparés, titres |
| `--t-xs` … `--t-2xl` *(ajout app)* | 12 / 13 / 14 / 15 / 17 / 22 / 30 px. Base de l'app : 14 px (le site : 15 px) ; chiffres de table : 15 px condensé |

Polices : auto-hébergées dans `src/ui/fonts/` (OFL), chargées par `fonts/fonts.css` (Barlow 400/500/600, Barlow Condensed 500/600/700).

## Alias pour l'existant

`app.css`, les autres thèmes et les scripts utilisent d'anciens noms. Registre les fait pointer sur les jetons :

| Ancien | → |
|--------|---|
| `--panel`, `--panel2` | `--surface`, `--raised` |
| `--line`, `--line2` | `--rule`, `--rule-soft` |
| `--side` | `--bg` |
| `--tile`, `--tile2` | `--raised`, `--rule` |
| `--accent`, `--accent2`, `--acc-rgb`, `--accent-bg` | `--fe`, `--fe-hover`, `233,180,76` (clair `143,98,11`), FE à 12 % |
| `--pos`, `--neg` | `--gain`, `--loss` |
| `--radius` | `--r-2` |

## Widget en jeu et page OBS

`src/ui/skins/registre.css` reprend les mêmes valeurs (fond `#101317` à 93 % de l'opacité choisie, `--muted` remonté à
`#9aa3b0` pour garder 4,5:1 sur une scène claire du jeu, contrôlé par `npm run check:skins`).

## À réconcilier avec le site (lot 0)

- ⚠ **Contraste en clair** : les valeurs de la maquette ne passent pas 4,5:1 pour du texte normal. `--fe` `#a8740f` = 4,06:1 sur blanc et 3,69:1 sur `--bg` ; `--gain` `#1d8a4b` = 4,38:1 sur blanc. L'app utilise `#8f6300` (5,36:1 sur blanc, 4,87:1 sur `--bg`) et `#18783f` (5,38:1). À reprendre côté site, ou à arbitrer.

- Ajouts propres à l'app : `--fe-hover`, `--warn`, l'échelle `--t-*`. À reprendre côté site ou à renommer selon `tokens.md`.
- Base typographique : 14 px dans l'app (fenêtre dense) contre 15 px sur le site : volontaire.
