# Furnace

| | |
|---|---|
| SKU | `buy-furnace` (Build tab `automation`) |
| price | `SKUS['buy-furnace'].price` |
| size | 1 × 2 |
| unlocked by | `unlock-furnace` |
| demolish | yes |
| cell kind | `'furnace'` |
| recipe kind | `fixed`; pooled for ash, locked for bread and roast ([[features/machines]]) |

Burns waste into [[items/other/ash]], bakes [[items/produce/flour]] into [[items/produce/bread]], or roasts [[items/crops/coffee]] into [[items/produce/roasted-coffee]]. While working it speeds up nearby machines.

## Use

The Furnace runs one of three recipes at a time (`FurnaceRecipe`), set by the first item put in (`furnaceRecipeOf`):

- **Burn** (`ash`): any burnable item adds points (`FURNACE_VALUE`), up to `FURNACE_CAP` points. Every `FURNACE_NEED` points burn in `FURNACE_SECONDS` into `FURNACE_ASH` ash.
- **Bake** (`bread`): flour, up to `FURNACE_CAP`. Each `FURNACE_BREAD_IN` flour bakes in `FURNACE_SECONDS` into 1 bread with the flour's averaged quality.
- **Roast** (`roast`): coffee fruit (`ROAST_CROP`, `roastable`), up to `FURNACE_CAP`. Each fruit roasts in `FURNACE_ROAST_SECONDS` into 1 Roasted coffee beans with the averaged quality. Coffee fruit is not burnable (`furnaceValue` 0). Coffee exists only with `DLC_BnB` ([[features/bees]]).

It refuses the items of the other two recipes until it is empty. `furnaceNeed`, `furnaceSeconds` and `furnaceProduct` give each recipe's batch, time and product.

## Recipe

| input | points each (`FURNACE_VALUE`) |
|---|---|
| seeds, tree seeds, grafts, [[items/produce/rotten-produce]], dead plants, [[items/other/pulled-weed]], [[items/other/cut-grass]] | `green` |
| fruit (any crop but coffee) | `fruit` |
| [[items/produce/sugar]] | `fruit` per litre |
| [[items/produce/oil]] | `oil` |
| [[items/produce/spirit]] | `spirit` |
| [[items/other/wood]] | `wood` |
| [[items/other/bones]] | `bones` |
| [[items/other/fly-agaric]] | `fly-agaric` |
| [[items/other/truffle]] | `truffle` |

`FURNACE_NEED` points → `FURNACE_ASH` [[items/other/ash]]. `FURNACE_BREAD_IN` [[items/produce/flour]] → 1 [[items/produce/bread]]. 1 [[items/crops/coffee]] → 1 [[items/produce/roasted-coffee]] in `FURNACE_ROAST_SECONDS`; this row carries `DLC_BnB` and is listed only in a game with the flag (`recipesShown`, [[features/machines]]).

## Speed-up area

While burning, baking or roasting (`furnaceWorking`), the Furnace adds `FURNACE_HASTE` to the speed of every other machine with a tile within `FURNACE_REACH` tiles (Chebyshev distance) of either of its tiles. Speed-ups from several Furnaces add up ([[features/machines]]).

```
  r r r r r r r
  r r r r r r r
  r r r r r r r
  r r r F r r r      F = Furnace (2 tiles), r = within FURNACE_REACH
  r r r F r r r
  r r r r r r r
  r r r r r r r
  r r r r r r r
```

Placing a Furnace, or hovering a placed one, outlines this area on the map.

## Connections

Chest input on the left of the bottom tile, output on the right; vehicle loading spots above and below; signal input (stops it) and signal output (on when it holds nothing to burn) ([[systems/building-io]], [[systems/signals]]).

## Screen

Prompts: **Burn**, **Bake** with flour in hand, **Roast** with coffee in hand. With an item of another recipe in hand, the hover names what the Furnace is making: **Furnace - {product} only**; with an item no recipe takes, **Furnace - will not burn this**.

## Invariants

| id | rule | test |
|---|---|---|
| `machines.furnace-feed` | burning takes the items in the Recipe table at their `FURNACE_VALUE`, mixed, up to `FURNACE_CAP` points; it refuses jam, casks, Extract, vanilla extract, flakes, bread, ash and tools; variety, quality and `infused` do not change the points | `machine.test.ts` |
| `infusion.furnace` | the first item sets the recipe: flour sets bake, anything burnable sets burn; the other kind is refused until the Furnace is empty | `infusion.test.ts` |
| `machines.furnace-roast` | coffee fruit does not burn and sets the roast recipe; a roasting Furnace takes up to `FURNACE_CAP` coffee and refuses flour and burnable items, a burning one refuses coffee; each fruit roasts in `FURNACE_ROAST_SECONDS` into 1 Roasted coffee beans with its quality; a roasting Furnace counts as working | `bnb-recipes.test.ts` |
| `machines.furnace-burn` | `FURNACE_NEED` points burn in `FURNACE_SECONDS` into `FURNACE_ASH` ash; leftover points stay; the signal input on stops the batch | `machine.test.ts` |
| `machines.furnace-haste` | a burning Furnace adds `FURNACE_HASTE` to every machine with a tile within `FURNACE_REACH` of either of its tiles, never to itself; a paused, empty or waiting Furnace adds nothing; the Barrel takes no speed-up | `machine.test.ts` |
| `machines.furnace-haste-look` | a machine within reach of `n` burning Furnaces other than itself shows one hover line with `FURNACE_HASTE` × `n`; with `n` = 0, and on the Barrel, there is no line | `machine.test.ts` |
| `machines.furnace-cover` | the speed-up area is every tile within `FURNACE_REACH` of either Furnace tile; placing a Furnace or hovering a placed one outlines it | `machine.test.ts` |
| `machines.furnace-io` | chest input and output sit on the bottom tile's row, the top row has none; loading spots are above the top tile and below the bottom tile; the signal output is on while the Furnace holds no points | `machine.test.ts` |
| `machines.furnace-smoke` | while working, the Furnace shows the `furnace` effect at its bottom tile and `furnace-smoke` at its top tile; idle, it shows neither | `machine.test.ts` |

## Art

`prop-furnace.svg`, groups `off` and `on`. While working, a bar along the bottom of the footprint shows `progress` ([[features/machines]]).

## Sound

Putting an item in plays the machine load sound. Working and a batch put out push the `furnace` cues ([[systems/sound]]).
