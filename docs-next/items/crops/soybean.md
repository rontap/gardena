# Soybean

| | |
|---|---|
| kind | annual |
| class | grain |
| seeds from | Seed silo pack `pack-soybean`, only with `DLC_BnB`; Grinder |
| unlocked by | `unlock-advanced-plants`, with `DLC_BnB` |
| code id | `'soybean'` |

A crop that gives fertilizer to its plot while it grows instead of using it, so the next crop on that plot starts with more. Its fruit sells for little at the Market. It is part of the Birds&Bees DLC ([[features/bees]]); the fertilizer rule is in the base game ([[features/plants]]).

## Varieties

| | Plain | Named |
|---|---|---|
| name | Soybean | — |
| purpose | — | — |
| placement need | — | — |

## Growing

Fields of `CROPS.soybean`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `waterMidMul`, `fertTolerance`, `fertUseMul`, `weedDropPerDay`, `rotSeconds`. Its `fertUseMul` is negative: a growing plant adds `PLANT_FERT_PER_SEC` × −`fertUseMul` fertilizer per second to the plot, up to the plot's `fertMax`, and the Fertilizer bar rises. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.soybean.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]). A contract good only at `BNB_TUNING` ([[features/contracts]]).

## Affected by

- `DLC_BnB`: without it the pack is hidden and closed, the Almanac row is hidden and contracts do not ask for it. `unlock-advanced-plants` still runs and opens Tomato and Grape seeds.

## Invariants

| id | rule | test |
|---|---|---|
| `plants.fert-give` | a growing soybean adds fertilizer to its plot and stops at `fertMax` | `plants.test.ts` |
| `plants.bnb-crops` | the pack and contract goods exist only with `DLC_BnB` | `plants.test.ts` |

## Art

`crop-soybean.svg`, `fruit-soybean.svg`. `item-soy-sauce.svg` is drawn and used by no item yet.
