# Mill

| | |
|---|---|
| SKU | `buy-mill` (Build tab `automation`) |
| price | `SKUS['buy-mill'].price` |
| size | `MILL_W` × `MILL_H` tiles |
| unlocked by | `unlock-grinder` |
| demolish | yes |
| cell kind | `'mill'` |
| recipe kind | `work`, locked ([[features/machines]]) |

Crushes one kind of crop or ingredient into a product.

## Use

The first item put in sets the Mill's recipe and variety. Until it is empty, it accepts only more of that crop and variety; Cut grass, Truffle and Roasted coffee beans have no variety. It accepts every unit offered. Quality is averaged over what went in.

When it holds at least the recipe's input amount, it runs for that recipe's seconds (`millWork`), divided by the machine speed skill (`machineMul`) and by the speed-up from working Furnaces nearby (`furnaceMul`). It then outputs one batch and starts the next if enough is left. A signal of 1 on its input stops it.

## Recipe

| input | amount | seconds | output |
|---|---|---|---|
| [[items/crops/sugar-cane]] | `MILL_IN` | `MILL_WORK` | `SUGAR_BAG` L [[items/produce/sugar]] |
| [[items/crops/olive]] | `MILL_IN` | `MILL_OLIVE_WORK` | 1 [[items/produce/oil]] |
| [[items/crops/wheat]] | `MILL_IN` | `MILL_WHEAT_WORK` | 1 [[items/produce/flour]] |
| [[items/other/cut-grass]] | `MILL_GRASS` | `MILL_GRASS_WORK` | one full bag of `EXTRACT_BAG_LITERS` L [[items/produce/extract]] |
| [[items/crops/vanilla]] | `MILL_VANILLA_IN` | `MILL_WORK` | `MILL_VANILLA_OUT` [[items/produce/vanilla-extract]] |
| [[items/crops/chilli]] | `MILL_CHILLI_IN` | `MILL_WORK` | `MILL_CHILLI_OUT` [[items/produce/flakes]] |
| [[items/other/truffle]] | `MILL_TRUFFLE_IN` | `MILL_WORK` | `MILL_TRUFFLE_OUT` [[items/produce/truffle-extract]] |
| [[items/produce/roasted-coffee]] | `MILL_COFFEE_IN` | `MILL_COFFEE_WORK` | 1 [[items/produce/ground-coffee]] |

Output value: the product's base price (`SUGAR_MILL` per litre, `OIL`, `FLOUR`) × the Preserving best-for multiplier of the locked variety × `qualityMul` of the averaged quality; Ground coffee is `GROUND_COFFEE` × `qualityMul`, with no variety. Extract, vanilla extract, flakes and Truffle extract have no sale price.

The Roasted coffee beans row carries `DLC_BnB` and is listed only in a game with the flag (`recipesShown`, [[features/machines]]).

## Connections

Chest input on the left of the bottom row, output on the right; vehicle loading spots above and below; signal input ([[systems/building-io]]).

## Screen

Hover line from `millLook`. Prompts with a matching item in hand: **Crush into {name}**, **Crush into flakes**. A Mill locked to Roasted coffee beans reads **Ground coffee only** when it refuses an item.

## Invariants

| id | rule | test |
|---|---|---|
| `machines.mill-vanilla` | `MILL_VANILLA_IN` vanilla make `MILL_VANILLA_OUT` vanilla extract, which is not Extract and has no sale price | `infusion.test.ts` |
| `machines.mill-coffee` | `MILL_COFFEE_IN` Roasted coffee beans crush in `MILL_COFFEE_WORK` into 1 Ground coffee at `GROUND_COFFEE` × `qualityMul`; the Mill refuses other items until empty; `GROUND_COFFEE` is above `MILL_COFFEE_IN` × `CROPS.coffee.sale` | `bnb-recipes.test.ts` |
| `machines.mill-chilli` | `MILL_CHILLI_IN` chilli make `MILL_CHILLI_OUT` flakes, which have no sale price | `infusion.test.ts` |

## Art

`prop-mill.svg`. While working, a bar along the bottom of the footprint shows `progress` ([[features/machines]]).

## Sound

Putting an item in plays the machine load sound. Working and a batch put out push the `mill` cues ([[systems/sound]]).
