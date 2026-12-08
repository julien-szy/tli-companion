# Game data by category (for TorchOfBuilding)

TorchOfBuilding loads the game data it needs at start. Instead of one call per table
(`/api/data/v1/tables/<table>`, paged by 100 rows) or the whole pack, it can load one
category at a time. Server code: `server/datahub.js` (`categoryDefs`, `serveCategory`);
finer categories: `server/datahub-labels.json` (`categories`).

## Calls

- `GET /api/data/v1/categories?lang=` — the categories, their tables, number of rows
  and table versions, plus the pack `revision`.
- `GET /api/data/v1/categories/<id>?lang=&tables=a,b` — every table of the category
  with all its rows (no paging). `tables` keeps only some tables of the category
  (another table gives `400`). Unknown category: `404`.

Open without a key, CORS `*`, like the other reads. One category call counts as one
download for the limits (30 per minute per address without a key).

## Categories

- Every group of the `/data` page: `skills`, `gear`, `heroes`, `talents`, `pacts`,
  `enemies`, `maps`, `technical` (`kind: "group"`).
- Finer ones for a build planner (`kind: "game"`): `supports`, `items` (item bases,
  details, kinds, prisms), `affixes` (affixes, affixes-2, affix pools, Auction House
  searches) and `legendaries`.

A table can be in a group and in a finer category. A finer category whose tables
are all missing is left out of the list.

## Status, and the reserved `maps` category

Each table of `/categories` has a `status`: `"available"` (rows published) or
`"coming-soon"` (a reserved id, no rows yet). A category whose tables are all
coming soon has `"status": "coming-soon"` too (also in `category.status` of
`/categories/<id>`).

`maps` is for a map planner (how map mods affect a build, DPS against monster damage
reduction, probes, compasses). Its table ids are fixed:

| id | status | holds |
| --- | --- | --- |
| `map-mods` | coming soon | map affixes and their effects (monster buffs, player penalties, rewards), values by map tier |
| `monster-damage-reduction` | coming soon | monster armor, resistances and damage reduction by map level and mods |
| `probes` | available | the 15 Netherrealm probes: `rarity`, `effects` |
| `compasses` | available | the 93 Netherrealm compasses: `rarity`, `effects` |
| `map-tiers` | coming soon | each map tier with its area level and monster level |

`probes` and `compasses` come from tli-game-names (`probe-effects.json`,
`compass-effects.json`, CC0) through `scripts/datahub-seed.js`, like every other
table: in the pack, search, proposals and `/tables/<id>`. A row id is the item id, so
`/api/data/v1/entities/goods/<id>` (in the sitemap) is the same probe or compass, with
a "Map effects" section. `effects` is a list of `{ "scope", "values" }` read as is from
the game files: `drops`, `goblins`, `yourDamage`, `monsterLife`, `monsters`,
`bosses`, `rarity`, `ember`, `gear`, `memories`, `compass`, `beacons` and league
mechanics (`vorax`, `lunaria`, `overrealm`…). The values are not turned into
sentences: no game text says what each scope means yet. Names (en, zh, ru, ko) and
icons are in `names` / `icon` like other rows.

Coming-soon tables: `/categories` lists them with `rows: 0`; `/categories/maps` gives
them empty (`rows: []`, `rowCount: 0`, `status`, `title`, `description`, `group`).
They are not in the pack, search, sitemap or the index `tables` (the index lists them
in `planned` and `plannedGroups`); `/tables/<id>` and downloads give `404` ("coming
soon"). When a real table with one of these ids is imported, it takes its place and
`status` becomes `"available"`. Declared in `server/datahub-labels.json`
(`"status": "coming-soon"`); /data shows them with a "Coming soon" badge.

Not imported on purpose: `tracker-compasses.json` (id, name and rarity only, no effects;
the names are already on the item pages) and `void-chart-nodes.json` (Void Chart
nodes: map reward bonuses, 1 094 of the 1 542 named "Micro Node"; it says nothing about
a build or monster defenses). Either can be added later as its own table.

## Caching

- The answer has `revision` (the pack revision) and `version` (a hash of the data
  state, category, language and tables), and an `ETag` header (`W/"cat-<id>-<lang>-<hash>"`).
- Send it back in `If-None-Match`: `304`, no body, until the data changes (accepted
  correction, new table, new names, new patch).
- The server builds each answer once per data state, keeps it gzipped in memory
  (64 MB at most, oldest first out) and rebuilds the English categories after each
  change, with the pack. `Cache-Control: public, max-age=300`.

## Row format

Rows are the same as in `/api/data/v1/tables/<table>`: `id`, `label`, `name` (in
`lang`), `names` (every game language), `sub`, `icon`, `data`, `version`, and
`values` when a value has its own kind or source. Each table also has its metadata
(`title`, `kind`, `source`, `version`, `rowCount`, download links).
