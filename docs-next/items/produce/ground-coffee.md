# Ground coffee

| | |
|---|---|
| item kind | `'ground-coffee'` |
| unit | count |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/mill]] from [[items/produce/roasted-coffee]] |
| sold at | Market |

A bag of ground coffee. Part of the Birds&Bees DLC ([[features/bees]]).

## Variants

None.

## Properties

`quality` and `unitSale` are set by the Mill. Merging averages both by count. No freshness.

## Selling

`unitSale` = `GROUND_COFFEE` × `qualityMul(quality)`. At the Market × the `saleswoman` skill; then the price drop applies, with the baked goods' rules (`isBakedStall`, [[features/market]]). `GROUND_COFFEE` is above `MILL_COFFEE_IN` × `CROPS.coffee.sale`, the Market price of the coffee fruit that made one bag. Not a contract good (`CONTRACT_OFF`, [[features/contracts]]).

## Affected by

- `saleswoman` skill.

## Art

`items/item-ground-coffee.svg`, drawn by `ground_coffee` in `scripts/art/designs.py`: a sealed coffee bag with a bean on its label.
