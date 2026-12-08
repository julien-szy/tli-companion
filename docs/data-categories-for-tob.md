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
  `enemies`, `technical` (`kind: "group"`).
- Finer ones for a build planner (`kind: "game"`): `supports`, `items` (item bases,
  details, kinds, prisms), `affixes` (affixes, affixes-2, affix pools, Auction House
  searches) and `legendaries`.

A table can be in a group and in a finer category. A finer category whose tables
are all missing is left out of the list.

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
