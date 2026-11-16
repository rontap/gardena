# {Crop}

| | |
|---|---|
| kind | annual / tree |
| class | root / grain / fruit (`CROPS.{id}.cls`) |
| seeds from | {Seed silo pack, contract prize, Grinder, …} |
| unlocked by | {research id of the pack, or start} |
| code id | `'{id}'` |

{One or two sentences: what the crop is for the player and what sets it apart.}

## Varieties

Always these two columns; `—` where the crop has no Named variety. Purpose and placement need: [[features/plants]].

| | Plain | Named |
|---|---|---|
| name | {Crop} | {name} / — |
| purpose | — | Fresh / Preserving / Alcohol / — |
| placement need | — | — / neighbour |

## Growing

Fields of `CROPS.{id}` (trees also `TREES.{id}`): `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. {Anything specific to this crop.}

## Selling

Fruit at the Market for `CROPS.{id}.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]).

## Affected by

- {skills, research specific to this crop}

## Art

`crop-{id}.svg` / `prop-{id}-tree.svg`, `fruit-{id}.svg`.
