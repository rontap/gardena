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

None.

## Properties

Freshness: 1 when laid, falling by 1 ÷ `EGG_ROT_SECONDS` a second wherever the egg is, slowed in a Freezer by `FREEZER_ROT_MUL`; at 0 it becomes Rotten produce ([[systems/tick]]). No quality, no variety. Stacks merge as fruit stacks do ([[features/inventory]]).

## Selling

Market good `egg`: `EGG_SALE` an egg, × the `saleswoman` skill, and less below `FRESH_FULL` freshness as fruit is; then the price drop applies ([[features/market]]).

## Affected by

- `saleswoman` skill.
