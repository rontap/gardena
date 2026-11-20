# Chicken coop

| | |
|---|---|
| SKU | `buy-chicken-coop` (Build shelf Automation, group Animals) |
| price | `COOP_PRICE` |
| size | 2 × 2 tiles (`SKU_FOOT`) |
| unlocked by | the `DLC_BnB` flag; unlock `start` |
| demolish | yes, while it holds no chicken |
| cell kind | `'chicken-coop'` (`ChickenCoop`, an `AnimalHouse`) |

Keeps the chickens of a pen and holds their feed and water. The rules are on [[features/animals]] and [[features/chickens]].

## Use

Placed only inside a closed fenced area that has no other animal building, with both tiles in front of its door inside that area and open (`houseSite`). **Feed** puts fruit, seeds, tree seeds or Cut grass into its feed store; **Fill water** pours a bucket into its water store; **Open Chicken coop** opens its panel, where **Buy chicken** buys a hen. All three are the walk-up job `coop` (`houseJob`, `doHouse`).

## Connections

Takes water from a water network at any corner of its tiles (`netOfCell`, [[features/water]]). Vehicle unload spots on the tiles above its north side take feed ([[systems/building-io]]); it has no load spots. It is in `PAD_SKUS`, and the placement preview draws only those unload spots. `storePorts` names an input on the left of its bottom row, but no Chest feeds it: `pullMachineStores` reads only machines. No output side, no signal.

## Screen

Hover **Chicken coop**, **{n} of {cap} chickens**, **Feed** and **Water** bars. Panel as [[features/animals]] **Screen**.

## Art

`src/assets/props/prop-chicken-coop.svg`, one group, made by `chicken_coop` in `scripts/art/designs.py`: a plank house on four posts with a wooden shingle roof, a mesh vent under the roof edge, a nest box with a lid on the east side, a rooster weather vane, and a ramp from the door in the middle of the south side down to the bottom edge. Build face `items/item-chicken-coop.svg` (`chicken_coop_face`), the same house redrawn for 24 × 24.
