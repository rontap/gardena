# Cherry

| | |
|---|---|
| kind | tree |
| class | fruit |
| seeds from | tree seed: contract prize; Grinder (Plain); digging up a cherry tree |
| unlocked by | start |
| code id | `'cherry'` |

A fruit tree with the shortest fruit time and the shortest freshness time of the four species.
## Varieties

| | Plain | Named |
|---|---|---|
| name | Cherry | Bing |
| purpose | — | Fresh |
| placement need | — | neighbour |

Planting: a soft untilled tile whose upper neighbour is also soft untilled (bare or grass). Neighbour: a Bing tree bears fruit and moves through its seasons only with a grown Plain cherry tree (past its juvenile period, not a stump) within `NEIGHBOUR_REACH` tiles. Variety comes from the seed or a graft on the young tree ([[features/trees]]).

## Growing

Fields of `TREES.cherry` (`juvenileSeconds`, `fruitSeconds`) and `CROPS.cherry` (`waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`). Rules: [[features/trees]].

## Selling

Fruit at the Market for `CROPS.cherry.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop. Tree fruit has quality 0 ([[features/market]]).

## Affected by

- `rose-expert` skill ([[features/family]]).

## Art

`prop-cherry-tree.svg`, `fruit-cherry.svg`.
