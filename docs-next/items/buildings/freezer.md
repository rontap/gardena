# Freezer

| | |
|---|---|
| size | 1 × 1 |
| demolish | yes |
| cell kind | `'freezer'` |

A chest that slows the loss of freshness: fruit inside loses freshness at `FREEZER_ROT_MUL` of the normal rate.

## Sizes

| | Freezer | Large freezer |
|---|---|---|
| SKU | `buy-freezer` | `buy-freezer-large` |
| slots | `FREEZER_SLOTS` | `FREEZER_LARGE_SLOTS` |
| obtained | Build, after `unlock-preservatives` | only while `World.prizeFreezers` is above 0, bought with tokens after `unlock-preservatives` ([[features/tokens]]); placing one takes 1 from it and **Demolish** gives it back |

## Use

**Open Freezer** walks the gardener to it and opens its panel; clicking a slot swaps it with the hand. Works as a machine input or output chest like a [[items/buildings/chest]].

## Connections

Vehicle loading spots above and below; signal output, on when every slot holds something ([[systems/building-io]], [[systems/signals]]).

## Art

`prop-freezer.svg`.

## Sound

Opening and closing play the chest's lid sounds ([[systems/sound]]).
