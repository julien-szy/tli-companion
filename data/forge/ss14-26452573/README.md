## Files

- `forge-weights.ss14.json` has 25,054 rows for 40 craftable item types. Look up `weights[itemTypePath][side][tier][group][affixId]`. Side 3 is prefix and side 4 is suffix. Each row has `forgeLevel`, `weight`, `library` and the numeric client `valid` flag. Library 1 is Basic. The file keeps zero-weight and inactive rows for reference.
- `tier-gates.json` has seven Basic tier rules and one worked example. It describes the client preview for an eligible blank rare item using the level-86–99 Basic recipe.
- `forge-tables.json` has 69 rows keyed by table name and row ID. These are precise craft (48), forge cost (6), organ (9) and upgrade (6). Cost-weight range keys are numeric `[min, max]` pairs. Description fields are omitted. Indexed Lua lists are keyed from 1.
- `talents-late-columns.json` gives the numeric tree, one-based column and point gate for 172 talent IDs. There are 90 rows in column 8 and 82 in column 9. Column 9 includes `13090300` with a 21-point gate. These are catalogue rows, and the current board omits them.

## Basic first roll

Pick one side and keep valid Basic rows with positive weight and `forgeLevel <= itemLevel`. At each tier, `n` is the number of eligible affixes at that tier and side. T1 gets `min(1, 333*n/10000)` of the starting mass. T2 gets `min(1, 1167*n/10000)` of what remains. An eligible T3 pool absorbs the rest. If T3 is empty, the first nonempty pool from T4 to T7 absorbs the remainder. Skip empty tiers. A row gets its tier's mass times its weight divided by that tier's total weight. Mode 1 scales with row count. Mode 2 applies the fixed basis-point gate when there is an eligible row.

For a level-86 helmet (`1.2.15.70`), prefix T1 gets 19.98% with six eligible rows. Prefix T2 gets 56.030004%, or 70.02% of the 80.02% left. T3 gets 23.989996%. Affix `104700002` has weight 200 of 1,200 at T2, giving **9.338334%** on the modeled first roll.

## Coverage and checks

The level-86 Basic add recipes and cached Companion item kinds agree on all 40 type paths. The join checks path, affix ID, group and side against the client row. `coverage[path].unmatched` lists every Companion entry that failed the join. Reason 1 means the ID was missing from indexed client gear. Reason 2 means the ID exists in another pool and includes the client path, side and group for comparison. `extra` lists indexed client rows without a matching Companion tuple for that path.

| Type path | Matched | Unmatched | Extra |
| --- | ---: | ---: | ---: |
| `1.1.1.4` | 612 | 0 | 0 |
| `1.1.1.11` | 675 | 0 | 0 |
| `1.1.2.6` | 600 | 0 | 0 |
| `1.1.2.10` | 663 | 0 | 0 |
| `1.1.3.26` | 654 | 0 | 0 |
| `1.1.3.27` | 628 | 0 | 0 |
| `1.1.3.28` | 642 | 0 | 0 |
| `1.1.4.9` | 586 | 0 | 0 |
| `1.1.4.29` | 626 | 0 | 0 |
| `1.1.5.2` | 637 | 0 | 0 |
| `1.1.5.3` | 571 | 0 | 0 |
| `1.1.5.12` | 734 | 0 | 0 |
| `1.1.5.14` | 609 | 0 | 0 |
| `1.1.5.32` | 770 | 0 | 0 |
| `1.1.5.33` | 737 | 0 | 0 |
| `1.1.5.34` | 767 | 0 | 0 |
| `1.1.8.5` | 554 | 0 | 0 |
| `1.1.8.8` | 613 | 0 | 0 |
| `1.1.9.1` | 644 | 0 | 0 |
| `1.1.10.7` | 629 | 0 | 0 |
| `1.1.10.13` | 635 | 0 | 0 |
| `1.2.12.40` | 624 | 1 | 0 |
| `1.2.12.41` | 629 | 13 | 0 |
| `1.2.12.42` | 655 | 0 | 0 |
| `1.2.13.50` | 585 | 0 | 0 |
| `1.2.13.51` | 590 | 0 | 0 |
| `1.2.13.52` | 613 | 0 | 0 |
| `1.2.14.60` | 531 | 0 | 0 |
| `1.2.14.61` | 557 | 0 | 0 |
| `1.2.14.62` | 565 | 0 | 0 |
| `1.2.15.70` | 584 | 0 | 0 |
| `1.2.15.71` | 592 | 0 | 0 |
| `1.2.15.72` | 659 | 0 | 0 |
| `1.3.11.80` | 464 | 9 | 0 |
| `1.3.11.81` | 490 | 0 | 0 |
| `1.3.11.82` | 546 | 5 | 0 |
| `1.4.16.20` | 663 | 0 | 0 |
| `1.4.17.23` | 571 | 0 | 0 |
| `1.4.18.21` | 753 | 0 | 0 |
| `1.4.18.90` | 797 | 0 | 0 |
| Total | 25,054 | 28 | 0 |

The 28 unmatched entries are two families split across alternate type paths in the Companion cache. Each ID also exists under its matching client path and is exported there. The strict join rejected a fabricated ID and a real ID from the wrong path, side and group.

All 560 level-86 Basic side × tier pools summed to one within 1e-9. The helmet, chest and two-handed sword fixtures reproduced all 270 published affix probabilities exactly. Every talent row matched the pinned Companion talent snapshot by ID, tree and gate. A read-back check covered ZIP membership, CRCs and JSON values. Planted extra-file and long-string controls failed the expected checks.

## Sources

SS14 Steam client build **26452573**, patch **6435787**, from the 2026-11-22 export. The four recipe tables use the public WolfDan/Sembiance DataCfg transform. Their decoded bytes agreed with the pinned public-transform outputs after normalizing the XDI marker.

| Input | SHA-256 |
| --- | --- |
| `config_modifier_ChunkA0.bin` | `a73a981a7a332e3b1db9bdbcf8cecee4c6c01b00b0495641f794d89b99affb6a` |
| `config_preload_modifier_group.out` | `6f9157c65fc774fa452393af1cc0ec7b90a4d93662b2ce7bb5ef27a5f0410fba` |
| `ForgeV2Model.out` | `ddf5ae8dda9eaaa08e19100fda833961f6fa8633819f749968bf895e211713e6` |
| `config_cost_forgel.out` | `4b4b9cde3a5029a348fe39857d16c1af4348df0914668518ad1a314a10f371a6` |
| `config_forge_precise_config.out` | `0db85945ededdc328c6d4ffea40b1b3eeb9838cc9cb1c7cca9d62c2d327dca9a` |
| `config_forge_s13_organ_config.out` | `783e39c831c9c70da35a82b213ad033bf340150a611c327d88296c86c617af45` |
| `config_forge_upgarde_config.out` | `c568559b1be83c66770299f8559068e46f5829c00a2f807089ad84b5b8e1eceb` |
| `affix-pools.ss14-v1.body` | `e57c87c0d14bf7fb6353ed1b6865c13a29c722d815198fa926e01430014728b1` |
| `item-kinds.ss14-v1.body` | `34f7054616e92dff45f4226dd5bcf0b72e2b47bb39263bbd6bfed4ab455c504f` |
| `talents.json` | `4eecd1ce4456f68733876a8fe703cee35feaa1535964ec5ce56c1d8a72e64210` |
| `talents.ss14-v513.body` | `0ef2d0575413f2ce200f85654fc17468c2febcf52ee714dffd3f1157b52ebab9` |
| `r48 talent census (evidence.json)` | `90d7eee3ad1ba422878114ffe6302ae4013679e798c5b02779d4753bcb29ec56` |

## Gaps

These are client-derived first-roll estimates. Blemish, unchanged and failed-addition outcomes, retries, and occupied-slot replacement are outside the model. Live server rates were unmeasured. Use the four decoded tables for recipe predicates. The gameplay use of the cost-weight range schedule is unqualified.
