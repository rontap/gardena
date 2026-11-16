# Roasted coffee beans

| | |
|---|---|
| item kind | `'roasted-coffee'` |
| unit | count |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/furnace]] from [[items/crops/coffee]] |
| sold at | not sold |

Coffee fruit roasted in the Furnace. Part of the Birds&Bees DLC ([[features/bees]]); the Furnace's roast recipe is in the base game.

## Variants

None.

## Properties

Carries `quality` and `count`; no `unitSale`. No freshness: it does not rot. Merging averages quality by count.

## Selling

Not a Market good (`consignUnits` returns 0). The Furnace does not burn it (`furnaceValue` 0) and the Compost box does not take it (`compostValue` 0).

## Art

`items/item-roasted-coffee.svg`, drawn by `roasted_coffee` in `scripts/art/designs.py`: the bean of `fruit-coffee.svg` in darker browns, with one glint of oil.
