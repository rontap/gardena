# Grape

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-grape`; Grinder; contract prize (Named) |
| unlocked by | `unlock-advanced-plants` |
| code id | `'grape'` |

A fruit crop between tomato and raspberry in price and freshness time.
## Varieties

| | Plain | Named |
|---|---|---|
| name | Grape | Kéknyelű |
| purpose | — | Alcohol |
| placement need | — | neighbour |

Neighbour: a Kéknyelű plant grows only with a Plain grape plant within `NEIGHBOUR_REACH` tiles, growing and with no red range ([[features/plants]]).

## Growing

Fields of `CROPS.grape`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.grape.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]).

## Affected by

- `dry-warm-expert` skill ([[features/family]]).

## Art

`crop-grape.svg`, `fruit-grape.svg`.
