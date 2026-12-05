# Beehive

| | |
|---|---|
| SKU | `buy-beehive` (Build shelf Automation, group Beekeeping) |
| price | `SKUS['buy-beehive'].price`, placed from `World.prizeHives` (`need: 'prize'`) |
| size | 1 × 1 tiles (`SKU_FOOT`) |
| unlocked by | the `DLC_BnB` flag; bought with `TOKEN_PRICE.beehive` tokens and `TOKEN_MONEY.beehive` money ([[features/tokens]]) or from another hive |
| demolish | yes; adds 1 back to `prizeHives` |
| cell kind | `'beehive'` |

Makes [[items/produce/honey]] from the plants around it and starts new hives. The rules are on [[features/bees]].

## Use

Nothing to do by hand: the hive fills its **Honey** and **New hive** bars on its own, faster with more kinds of plants in its square.

## Connections

A jar goes into a Chest or Freezer east of the hive, else onto the ground in front of it (`emitProduct`, [[systems/building-io]]). No vehicle loading spots, no signal.

## Screen

Hover **Beehive**, **{n} kinds of plants**, **Honey every {s}s**; inspect bars **Honey** and **New hive**; **Demolish beehive**. Placing or hovering one outlines its square and the area where no other hive may stand ([[features/bees]]).

## Art

`src/assets/props/prop-beehive.svg`, one group; Build face `items/item-beehive.svg`; the `bees` effect over it ([[art/vfx]]).
