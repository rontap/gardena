# Furnace

| | |
|---|---|
| SKU | `buy-furnace` (Build tab `automation`) |
| price | `SKUS['buy-furnace'].price` |
| size | 1 × 2 |
| unlocked by | `unlock-furnace` |
| demolish | yes |
| cell kind | `'furnace'` |
| recipe kind | `fixed`; pooled for ash, locked for bread ([[features/machines]]) |

Burns waste into [[items/other/ash]] or bakes [[items/produce/flour]] into [[items/produce/bread]]. While burning it speeds up nearby machines.

## Use

The Furnace runs one of two recipes at a time, set by the first item put in:

- **Burn** (ash): any burnable item adds points (`FURNACE_VALUE`), up to `FURNACE_CAP` points. Every `FURNACE_NEED` points burn in `FURNACE_SECONDS` into `FURNACE_ASH` ash.
- **Bake** (bread): flour, up to `FURNACE_CAP`. Each `FURNACE_BREAD_IN` flour bakes in `FURNACE_SECONDS` into 1 bread with the flour's averaged quality.

It refuses flour while burning and burnable items while baking, until it is empty.

## Recipe

| input | points each (`FURNACE_VALUE`) |
|---|---|
| seeds, tree seeds, grafts, [[items/produce/rotten-produce]], dead plants, [[items/other/pulled-weed]], [[items/other/cut-grass]] | `green` |
| fruit (any crop) | `fruit` |
| [[items/produce/sugar]] | `fruit` per litre |
| [[items/produce/oil]] | `oil` |
| [[items/produce/spirit]] | `spirit` |
| [[items/other/wood]] | `wood` |
| [[items/other/fly-agaric]] | `fly-agaric` |
| [[items/other/truffle]] | `truffle` |

`FURNACE_NEED` points → `FURNACE_ASH` [[items/other/ash]]. `FURNACE_BREAD_IN` [[items/produce/flour]] → 1 [[items/produce/bread]].

## Speed-up area

While burning or baking, the Furnace adds `FURNACE_HASTE` to the speed of every other machine with a tile within `FURNACE_REACH` tiles (Chebyshev distance) of either of its tiles. Speed-ups from several Furnaces add up ([[features/machines]]).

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

Prompts: **Burn**, **Bake** with flour in hand.

## Invariants

| id | rule | test |
|---|---|---|
| `machines.furnace-feed` | burning takes the items in the Recipe table at their `FURNACE_VALUE`, mixed, up to `FURNACE_CAP` points; it refuses jam, casks, Extract, vanilla extract, flakes, bread, ash and tools; variety, quality and `infused` do not change the points | `machine.test.ts` |
| `infusion.furnace` | the first item sets the recipe: flour sets bake, anything burnable sets burn; the other kind is refused until the Furnace is empty | `infusion.test.ts` |
| `machines.furnace-burn` | `FURNACE_NEED` points burn in `FURNACE_SECONDS` into `FURNACE_ASH` ash; leftover points stay; the signal input on stops the batch | `machine.test.ts` |
| `machines.furnace-haste` | a burning Furnace adds `FURNACE_HASTE` to every machine with a tile within `FURNACE_REACH` of either of its tiles, never to itself; a paused, empty or waiting Furnace adds nothing; the Barrel takes no speed-up | `machine.test.ts` |
| `machines.furnace-haste-look` | a machine within reach of `n` burning Furnaces other than itself shows one hover line with `FURNACE_HASTE` × `n`; with `n` = 0, and on the Barrel, there is no line | `machine.test.ts` |
| `machines.furnace-cover` | the speed-up area is every tile within `FURNACE_REACH` of either Furnace tile; placing a Furnace or hovering a placed one outlines it | `machine.test.ts` |
| `machines.furnace-io` | chest input and output sit on the bottom tile's row, the top row has none; loading spots are above the top tile and below the bottom tile; the signal output is on while the Furnace holds no points | `machine.test.ts` |
| `machines.furnace-smoke` | while burning or baking, the Furnace shows the `furnace` effect at its bottom tile and `furnace-smoke` at its top tile; idle, it shows neither | `machine.test.ts` |

## Art

`prop-furnace.svg`, groups `off` and `on`. While working, a bar along the bottom of the footprint shows `progress` ([[features/machines]]).

## Sound

Putting an item in plays the machine load sound. Working and a batch put out push the `furnace` cues ([[systems/sound]]).
