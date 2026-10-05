# Chilli

| | |
|---|---|
| kind | annual |
| class | fruit |
| seeds from | Seed silo pack `pack-chilli`; Grinder |
| unlocked by | `unlock-infusion` |
| code id | `'chilli'` |

A fruit crop with low water use and long freshness, grown for [[items/produce/flakes]].

## Varieties

| | Plain | Named | Heirloom |
|---|---|---|---|
| name | Chilli | — | — |
| purpose | — | — | — |
| placement need | — | — | — |

## Growing

Fields of `CROPS.chilli`: `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`. It has the highest `fertUseMul` of the annual crops. Rules: [[features/plants]].

## Selling

Fruit at the Market for `CROPS.chilli.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(variety, 'produce')` × the `saleswoman` skill × the `heirloom` skill for an Heirloom variety, then the price drop ([[features/market]]).

## Invariants

| id | rule | test |
|---|---|---|
| `infusion.chilli` | chilli is an annual with one variety, Plain; `pack-chilli` is shown and bought after `unlock-infusion`, at quality 0; there is no chilli research row and no `better-chilli` | `infusion.test.ts` |
| `plants.chilli` | chilli grows slower than potato and faster than vanilla, keeps its freshness longer than potato, and the Mill makes flakes from it | `plants.test.ts` |

## Art

`crop-chilli.svg`, `fruit-chilli.svg`.
