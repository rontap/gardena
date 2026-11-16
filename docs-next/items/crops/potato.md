# Potato

| | |
|---|---|
| kind | annual |
| class | root |
| seeds from | Seed silo pack `pack-potato`; Grinder; contract prize (Bintje) |
| unlocked by | start |
| code id | `'potato'` |

A root crop that uses less water than the carrot and keeps its freshness longer.

## Varieties

| | Plain | Named |
|---|---|---|
| name | Potato | Bintje |
| purpose | — | Alcohol |
| placement need | — | — |

## Growing

Fields of `CROPS.potato`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.potato.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]).

## Affected by

- `nightshade-expert` skill ([[features/family]]).

## Art

`crop-potato.svg`, `fruit-potato.svg`.
