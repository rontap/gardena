# Tomato

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-tomato`; Grinder; contract prize (Named) |
| unlocked by | `unlock-advanced-plants` |
| code id | `'tomato'` |

A fruit crop with a long grow time and narrow water and fertilizer ranges; it sells for more per fruit than the starting root crops.
## Varieties

| | Plain | Named |
|---|---|---|
| name | Tomato | San Marzano |
| purpose | — | Preserving |
| placement need | — | — |

## Growing

Fields of `CROPS.tomato`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.tomato.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]).

## Affected by

- `nightshade-expert` skill ([[features/family]]).

## Art

`crop-tomato.svg`, `fruit-tomato.svg`.
