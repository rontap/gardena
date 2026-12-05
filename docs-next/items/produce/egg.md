# Egg

| | |
|---|---|
| item kind | `'egg'` |
| unit | count |
| stack limit | `STACK_MAX` (+ `bulk-up`) |
| made by | a hen ([[features/chickens]]) |
| sold at | Market |

An egg a hen lays on the ground of her pen, in a game with the `DLC_BnB` flag. The player takes it with **Pick up**.

## Variants

None. Every egg is white.

## Properties

Freshness: 1 when laid, falling by 1 ÷ `EGG_ROT_SECONDS` a second wherever the egg is, × `FREEZER_ROT_MUL` in a Freezer; at 0 the stack becomes Rotten produce of class `fruit` (`tickFreshness`, [[systems/tick]]). No quality, no variety.

A vehicle route picks it as the produce good `egg`, with the `DLC_BnB` flag only ([[features/vehicles]]).

## Selling

`EGG_SALE` an egg × `freshMul(freshness)` × the `saleswoman` skill at the Market, with the price drop of a Plain fruit: step `SAT_STEP_FRUIT`, cap `SAT_IMPACT_FRUIT.plain` ([[features/market]]). Freshness sets the value at drop-off, the same rule as fruit. `egg` is in `CONTRACT_OFF`, so no contract asks for it.

## Art

`items/item-egg.svg`, made by `egg` in `scripts/art/designs.py`: one white egg, 12 × 15 units, in `house` with `slab` shading on the lower right.
