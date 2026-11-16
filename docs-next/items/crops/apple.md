# Apple

| | |
|---|---|
| kind | tree |
| class | fruit |
| seeds from | tree seed: contract prize; Grinder (Plain); digging up an apple tree |
| unlocked by | start |
| code id | `'apple'` |

A fruit tree. It takes two tiles, grows for a juvenile period, then drops fruit onto nearby plots in season. 

## Varieties

| | Plain | Named |
|---|---|---|
| name | Apple | Pink Lady |
| purpose | — | Fresh |
| placement need | — | neighbour |

Every tree is planted from a tree seed on a soft untilled tile whose upper neighbour is also soft untilled (bare or grass). Neighbour: a Pink Lady tree bears fruit and moves through its seasons only with a grown Plain apple tree (past its juvenile period, not a stump) within `NEIGHBOUR_REACH` tiles. A tree's variety is set by its seed, or by a graft on a sapling or stump ([[features/trees]]).

## Growing

Fields of `TREES.apple` (`juvenileSeconds`, `fruitSeconds`) and `CROPS.apple` (`waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `rotSeconds`). Rules: [[features/trees]].

## Selling

Fruit at the Market for `CROPS.apple.sale` × `freshMul(freshness)` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × the `saleswoman` skill, then the price drop. Tree fruit has quality 0 ([[features/market]]).

## Affected by

- `rose-expert` skill ([[features/family]]).

## Art

`prop-apple-tree.svg`, `fruit-apple.svg`.
