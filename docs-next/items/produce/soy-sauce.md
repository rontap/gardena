# Soy sauce

| | |
|---|---|
| item kind | `'soy-sauce'` |
| unit | count |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/barrel]] from [[items/crops/soybean]] |
| sold at | Market |

A bottle of soy sauce. Part of the Birds&Bees DLC ([[features/bees]]).

## Variants

None.

## Properties

`quality` is the average of the soybeans that went in; `unitSale` is set by the Barrel. Merging averages both by count. No freshness. Its price does not rise with age, unlike wine and cider ([[items/produce/cask]]).

## Selling

`unitSale` = `SOY_SAUCE` × `qualityMul(quality)`. At the Market × the `saleswoman` skill; then the price drop applies, with the baked goods' rules (`isBakedStall`, [[features/market]]). `SOY_SAUCE` is above `BARREL_SOY_IN` × `CROPS.soybean.sale`, the Market price of the soybeans that made one bottle. Not a contract good (`CONTRACT_OFF`, [[features/contracts]]).

## Affected by

- `saleswoman` skill.

## Art

`items/item-soy-sauce.svg`, drawn by `soy_sauce` in `scripts/art/designs.py`: a tabletop dispenser with a red cap and dark sauce.
