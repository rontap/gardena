# Coffee

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-coffee`, only with `DLC_BnB`; Grinder |
| unlocked by | `unlock-furnace`, with `DLC_BnB` |
| code id | `'coffee'` |

A crop that slowly raises its plot's weed resistance while it grows. It is part of the Birds&Bees DLC ([[features/bees]]); the weed rule is in the base game ([[features/plants]], [[features/weeds]]).

## Varieties

| | Plain | Named |
|---|---|---|
| name | Coffee | — |
| purpose | — | — |
| placement need | — | — |

## Growing

Fields of `CROPS.coffee`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `waterMidMul`, `fertTolerance`, `fertUseMul`, `weedDropPerDay`, `rotSeconds`. Its `weedDropPerDay` is above 0: each day of growth lowers the plot's `weedChance` by that much, down to `WEED_SPRAYED`, and the growing plot's hover shows the **Weed resistance** bar. When the plant ripens the plot recovers like any other, 0.15 a day. Rules: [[features/plants]], [[features/weeds]].

## Selling

Fruit at the Market for `CROPS.coffee.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop ([[features/market]]). A contract good only at `BNB_TUNING` ([[features/contracts]]).

## Affected by

- `DLC_BnB`: without it the pack is hidden and closed, the Almanac row is hidden and contracts do not ask for it.

## Invariants

| id | rule | test |
|---|---|---|
| `plants.weed-drop` | a growing coffee lowers its plot's `weedChance` and stops at `WEED_SPRAYED` | `crop-rules.test.ts` |
| `plants.bnb-crops` | the pack and contract goods exist only with `DLC_BnB` | `crop-rules.test.ts` |

## Art

`crop-coffee.svg`, `fruit-coffee.svg`.
