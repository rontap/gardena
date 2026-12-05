# Lavender

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-lavender`; Grinder |
| unlocked by | `unlock-lavender` |
| code id | `'lavender'` |

A crop whose best water level is lower than every other crop's, so a plot watered for other crops drowns it. It is a base-game crop; the water rule is in [[features/plants]].

## Varieties

| | Plain | Named |
|---|---|---|
| name | Lavender | — |
| purpose | — | — |
| placement need | — | — |

## Growing

Fields of `CROPS.lavender`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `waterMidMul`, `fertTolerance`, `fertUseMul`, `weedDropPerDay`, `rotSeconds`. Its `waterMidMul` is below 1: the plant's water middle is the plot's `waterMid` × `waterMidMul`, and the green range, the drowning test, the bucket's target (`pourTarget`), the Water bar and the Almanac range all use it. The bucket stops at a lower level than for any other annual crop. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.lavender.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]). A contract good at `CONTRACT_TUNING` and at `BNB_TUNING` ([[features/contracts]]).

## Affected by

- A Beehive, with `DLC_BnB`, counts it as one kind of plant like any other crop ([[features/bees]]).

## Invariants

| id | rule | test |
|---|---|---|
| `plants.water-mid` | the water range, drowning test and bucket target follow the crop's `waterMidMul` | `crop-rules.test.ts` |
| `research.crop-packs` | `unlock-lavender` (parent `unlock-advanced-plants`) opens the pack in every game | `crop-rules.test.ts` |

## Art

`crop-lavender.svg`, `fruit-lavender.svg`.
