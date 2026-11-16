# Chicken coop

| | |
|---|---|
| SKU | `buy-chicken-coop` (Build shelf Automation, group Animals) |
| price | `SKUS['buy-chicken-coop'].price` |
| size | 2 × 2 tiles (`SKU_FOOT`) |
| unlocked by | the `DLC_BnB` flag |
| demolish | yes, while it holds no chicken |
| cell kind | `'chicken-coop'` |

Keeps the chickens of a pen and holds their feed and water. The rules are on [[features/animals]] and [[features/chickens]].

## Use

Placed only inside a closed fenced area that has no other animal building. **Feed** puts fruit, seeds, tree seeds or Cut grass into its feed store; **Fill water** pours a bucket into its water store; **Open Chicken coop** opens its panel, where **Buy chicken** buys a hen.

## Connections

Joins a water network at any corner of its tiles, as a Tap does ([[features/water]]). Chest input on the left of its bottom row takes feed; vehicle unload spots above it take feed ([[systems/building-io]]). No output side, no signal.

## Screen

Hover **Chicken coop**, **{n} of {cap} chickens**, **Feed** and **Water** bars. Panel as [[features/animals]] **Screen**.

## Art

`src/assets/props/prop-chicken-coop.svg`, one group; Build face `items/item-chicken-coop.svg`.
