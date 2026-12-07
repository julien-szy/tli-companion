# Patch notes officiels de Torchlight: Infinite : format (analysé sur SS14)

Page : https://torchlight.xd.com/ss14pn?lang=en (la prochaine saison sera sans doute `ss15pn`).
Langues : `?lang=en|zh-CN|zh-TW|ko|ja`. Ni français ni russe.

## Comment la page est faite

- **Une seule page HTML statique**, sans appel d'API : tout le contenu est dans le HTML et dans des `<script>` intégrés.
- **Texte source en chinois.** Les autres langues sont traduites dans le navigateur à partir de dictionnaires JSON intégrés (`<script type="application/json">` : chinois → zh-TW / en / ko / ja). Pour avoir l'anglais, il faut lire le texte après le rendu (navigateur sans affichage), ou appliquer soi-même le dictionnaire `en` au HTML chinois.
- **Images** sur `https://torchpn-ss14.workers.xd.team/assets/icons/<nom interne>.png`, sous le nom interne du jeu (`UI_Skill_InsightMissile_Icon`, `Icon_Equip_Gloves_Epic_441`…). On peut donc les rapprocher de nos icônes et de nos fichiers.

## Plan (identifiants stables)

- `#ch-season` : présentation de la saison.
- `#ch-supplement-YYYYMMDD` : patchs complémentaires ajoutés en cours de saison, en haut de la page (groupes `-group-1..4`).
- `#ch-1` Nouveautés : `sub-1` nouveau héros, `sub-2` Pactspirits, `sub-3` nouveau système, `sub-4` skills actifs, `sub-5` supports, `sub-6` légendaires, `sub-7` boussoles, `sub-8` affixes de base Ultimate.
- `#ch-2` Équilibrage des builds : `sub-1` traits de héros, `sub-2` skills, `sub-3` légendaires modifiés, `sub-4` Memory Revival, `sub-5` Nether King's Divinity, `sub-6` talents, `sub-7` équipement, `sub-8` base.
- `#ch-3` Gameplay et drops : drops, Netherrealm, cartes, boussoles, mécaniques de saison, monstres…
- `#ch-4` Autres améliorations : boutique, Trade House, UI… (peu utile pour les données).

## Blocs faciles à lire automatiquement

| Bloc | Sélecteurs | Contenu |
| --- | --- | --- |
| Nouveaux skills et supports | `.skill-table .st-row` → `.st-name`, `.st-tags` (séparés par « · »), `.st-effect li`, icône `img` | Nom, tags, texte avec valeurs (`span.num`) |
| Nouveaux légendaires et légendaires modifiés | `.change.is-legendary[data-kind=new]` → `h4` « Nom (Emplacement) », `li`, icône | Affixes avec fourchettes `(a - b)` |
| Changements d'équilibrage | `.subch` → `h4` / nom en gras puis `li` | Format « X → Y », par exemple `28% (Lv. 20) → 24% (Lv. 20)`, `Lv. 1: 9-9 → 7-7` |
| Termes liés | `button.term[data-ref]` | Identifiant interne : `80070` = Clockwork Core, `skill-1270` = Split Firebolt |
| Arbre de traits du nouveau héros | `<script id="gw-data" type="application/json">` : `meta` (heroId, nom), `nodes` (id, icône, niveau, position, `nodeAffix` : `classId`, `template` avec `$P1$`, `params`), `edges`, `links` | Arbre complet avec les identifiants d'affixes du jeu |

Valeurs : chaque nombre est dans un `span.num`. Les fourchettes sont écrites `629`-`1048`.
Le script `effects` indique « valeurs issues du tableau de configuration » : les chiffres sont ceux des fichiers du jeu.

## Ce qu'on peut en tirer le jour du patch

1. **Liste de ce qui change**, à mettre à jour en priorité dans /data : nouveaux skills et supports, légendaires, traits, Pactspirits, et skills rééquilibrés avec leurs anciennes et nouvelles valeurs.
2. **Nouveau héros** : arbre de traits complet avec les identifiants internes (`gw-data`), disponible avant tout site tiers.
3. **Rapprochement par nom d'icône** pour relier chaque élément à nos entités et aux icônes déjà en cache.
4. **Alerte « à revérifier »** dans /data pour chaque skill ou objet cité dans `ch-2` ; les valeurs exactes restent à confirmer dans le jeu.

Limites : ce sont des notes, pas les tableaux du jeu. Les valeurs ne sont données que pour certains niveaux (Lv. 1 / Lv. 20), et les textes sont résumés. Il faut s'en servir comme liste de ce qui change, pas comme source complète.
