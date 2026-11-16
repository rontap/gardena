# Raspberry

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-raspberry`; Grinder; contract prize (Named) |
| unlocked by | `unlock-raspberry` |
| code id | `'raspberry'` |

A high-price fruit crop with a short freshness time.

## Varieties

| | Plain | Named |
|---|---|---|
| name | Raspberry | Black raspberry |
| purpose | — | Preserving |
| placement need | — | — |

## Growing

Fields of `CROPS.raspberry`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.raspberry.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]).

## Affected by

- `rose-expert` skill ([[features/family]]).

## Art

`crop-raspberry.svg`, `fruit-raspberry.svg`.
