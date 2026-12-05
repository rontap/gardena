# Honey

| | |
|---|---|
| item kind | `'honey'` |
| unit | count |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/beehive]] |
| sold at | Market |

A jar of honey from a Beehive, in a game with the `DLC_BnB` flag ([[features/bees]]).

## Variants

None.

## Properties

A count and nothing else: no quality, no `unitSale`, no freshness. Stacks merge by count.

## Selling

`HONEY_SALE` a jar, × the `saleswoman` skill at the Market; then the price drop of a Plain fruit applies: step `SAT_STEP_FRUIT`, cap `SAT_IMPACT_FRUIT.plain` ([[features/market]]). Contracts ask for it only at `BNB_TUNING` ([[features/contracts]]).

## Affected by

- `saleswoman` skill.
