# Bees

Code: `defs/bees.ts` (numbers, `honeySeconds`, `hiveSeconds`), `Beehive` in `building.ts`, `feature-bees/bees.ts` (`hiveKinds`, `nearHive`, `hiveRoom`), the Beehive arms of `confirmPlace` and `deleteBuildingBody` in `feature-place/place.helpers.ts`, the hive bonus in `upgradeVariety` (`feature-field/field.helpers.ts`), honey in `store.ts`, `stall.ts` and `feature-contracts/market.ts`; see [[code-map]].
Unlocked: only in a game with the `DLC_BnB` feature flag (Birds&Bees, [[systems/world]]); Beehives are bought with tokens ([[features/tokens]]) and come from other hives.

## Purpose

A Beehive turns a mixed garden into honey and into better varieties. It makes honey on its own, faster the more different crops and varieties grow around it, so it rewards planting many kinds together instead of one field of one crop. Plants that ripen near it are more likely to become their next variety, which replaces the bonus for planting two varieties of a crop side by side. Honey sells at the Market, fills contracts at high difficulty, and stands in for sugar in the Jam machine.

## Rules

### The flag

Everything on this page exists only while `World.flags` holds `DLC_BnB`. Without it no Beehive can be bought or placed, honey is never a contract good, and the next-variety roll keeps `CROSSBREED_VAR_BONUS` ([[features/plants]]).

### The square

A hive works on the square of side 2 × `HIVE_REACH` + 1 centred on it (`hiveSquare`). Two hives may not share any tile of their squares: placing needs no other Beehive within 2 × `HIVE_REACH` tiles on both axes (`hiveRoom`).

```
 . . . . .
 . . . . .      H = the hive
 . . H . .      . = its square, HIVE_REACH on each side
 . . . . .
 . . . . .
```

### Kinds

`hiveKinds` counts the different crop and variety pairs in the square: growing and ripe plants, and grown trees that are not stumps (`juvenile` 1, `trunk` false). A tree counts once. Saplings, weeds, sown grass, mushrooms, dead plants and rotten produce do not count. The count is taken on every step.

### Honey

`Beehive.honey` fills from 0 to 1 over `honeySeconds(kinds)`:

```
honeySeconds(k) = HONEY_SECONDS × (1 − min(k × HONEY_KIND_CUT, HONEY_CUT_MAX))
```

At 1 the hive puts one jar of [[items/produce/honey]] out the way a machine does (`emitProduct`): into a Chest or Freezer east of it, else onto the first ground tile in front of it, below first. With no room the bar stays at 1 and the jar goes out as soon as there is.

### New hive

`Beehive.swarm` fills from 0 to 1 over `hiveSeconds(kinds)`:

```
hiveSeconds(k) = HIVE_SECONDS × (1 − k × HIVE_KIND_CUT)
```

The square holds at most 24 kinds, so this has no lower limit of its own. At 1 the bar goes back to 0 and `World.prizeHives` rises by 1: one more Beehive to place from Build.

### Placing and demolishing

The Beehive SKU (`buy-beehive`) costs 0 and has `need: 'prize'`: it is shown and can be placed only while `prizeHives` is above 0 (`prizeStock`). Placing takes 1 from `prizeHives`; **Demolish** adds 1 back ([[features/build]]). It stands where any 1 × 1 building can, plus `hiveRoom`.

`prizeHives` also rises by 1 for each Beehive bought in the Tokens tab, `TOKEN_PRICE.beehive` tokens and `TOKEN_MONEY.beehive` money each ([[features/tokens]]). No contract pays a Beehive.

### Next variety

With the flag, a plant that ripens within `HIVE_REACH` of a Beehive (`nearHive`) adds `HIVE_VAR_BONUS` to its next-variety chance, and the `CROSSBREED_VAR_BONUS` term is left out ([[features/plants]]). Squares do not overlap, so no plant is near two hives. Trees still change variety only by a graft ([[features/trees]]).

### Honey as sugar

The Jam machine takes a jar of honey as `HONEY_SUGAR` L into its sugar store, only when the whole `HONEY_SUGAR` fits under `JAM_BUFFER` ([[items/buildings/jam-machine]]).

### Honey at the Market and in contracts

Honey is the Market good `honey`, sold at `HONEY_SALE` a jar with the price drop of a Plain fruit ([[features/market]]). It is in `BNB_GOODS`, so only `BNB_TUNING` lets contracts ask for it; its `GOOD_SHARES` reach 0 at difficulty 30 and grow slowly after. A honey line never carries the quality condition ([[features/contracts]]).

## Screen

- Build: **Beehive** on the Automation shelf, group Beekeeping, while one is waiting to be placed. Placing prompt **Place Beehive**, refused with **Another Beehive is too close**.
- Map, while a Beehive is selected and while the pointer rests on a placed one with nothing selected (`hiveFoot` in `view/map.tsx`): the hive's square, filled and outlined in the inspect green, and the area no other hive may stand in (2 × `HIVE_REACH` on each side), outlined dashed in the inspect red.
- Hover and click prompt (`hiveLook`): **Beehive**, **{n} kinds of plants**, **Honey every {s}s**, with the honey time in real seconds at the game speed. A click does nothing.
- Inspect bars: **Honey** and **New hive**, each the bar's fill.
- Command Center: **{n} Beehives to place** while `prizeHives` is above 0; clicking opens Build ([[shell]]).
- Jam machine: **Fill honey** with honey in hand.
- Almanac: a Beehive page on the Machines tab, shown only with the flag: the description, one card of the hive with its bees, and **Recipes** ([[features/almanac]]). The description has no numbers.
- Recipes (`HIVE_RECIPES` in `recipe.ts`), on the Almanac page and the Build callout: every crop and tree cycling with **nearby** under it, to one Honey in `HONEY_SECONDS` and to one Beehive in `HIVE_SECONDS`. The times are the times with no plants around, as Furnace speed-up is left out of machine rows.
- Cheat: **Add contract items** adds five Large freezers and five Beehives to place, and one Rotary shovel, Diamond pickaxe and Electric chainsaw to the inventory.

## Guest

A guest can place and demolish Beehives and use honey like the host.

## Save and sync

Saved: each hive's `honey` and `swarm` on its cell, `World.prizeHives`, and the flags. The digest carries none of these.

## Art

`props/prop-beehive.svg` (a yellow two-box hive on legs with a `roof` lid), `items/item-beehive.svg` (its Build face), `items/item-honey.svg` (a honey pot with a dipper), and the `bees` effect (`vfx/vfx-bees.svg`, [[art/vfx]]) drawn over every hive.

## Sound

A jar going out plays the Jam machine's working cue (`machine` `jam`, [[systems/sound]]).

## Invariants

| id | rule | test |
|---|---|---|
| `bees.kinds` | a hive counts each crop and variety once among growing and ripe plants and grown trees in its square; weeds, dead plants, stumps and plants outside the square do not count | `bees.test.ts` |
| `bees.honey` | a jar takes `honeySeconds` of the kinds and goes into a Chest east of the hive, else onto the ground in front | `bees.test.ts` |
| `bees.swarm` | after `hiveSeconds` of the kinds a hive adds 1 to `prizeHives`, and Build shows the Beehive | `bees.test.ts` |
| `bees.place` | placing takes 1 from `prizeHives`, demolishing adds it back, and two hives cannot share a square | `bees.test.ts` |
| `bees.variety` | with the flag a plant ripening in a hive's square adds `HIVE_VAR_BONUS` and a different variety nearby adds nothing; without it `CROSSBREED_VAR_BONUS` holds | `bees.test.ts` |
| `bees.jam` | the Jam machine takes a jar of honey as `HONEY_SUGAR` L only while that much fits under `JAM_BUFFER` | `bees.test.ts` |
| `bees.save` | a hive's bars, `prizeHives` and the flag load back as saved | `bees.test.ts` |
| `bees.token` | the Tokens tab sells the Beehive only with the flag, for `TOKEN_PRICE.beehive` tokens and `TOKEN_MONEY.beehive` money, and a buy adds 1 to `prizeHives` | `bees.test.ts` |
| `cheat.contract-items` | the cheat adds five to `prizeFreezers` and `prizeHives` and one of each `PRIZE_TOOLS` | `bees.test.ts` |

## When you change this

- Square size or spacing: `HIVE_REACH` sets both the square and `hiveRoom`; the catalog description fills the side from it.
- A new kind of plant: decide in `kindOf` (`feature-bees/bees.ts`) whether it counts.
- Honey price or sugar: `HONEY_SALE` is also the contract price (`unitOf`); `HONEY_SUGAR` is also honey's `fruitPer` in contracts.

## Decisions

- The hive replaces the "different variety nearby" bonus instead of adding to it, so the way to better varieties is a hive in a mixed garden.
- Squares may not overlap, so one hive's honey and bonus are its own and a plant is never near two hives.
- The kinds are counted every step instead of being stored, so a loaded game and a guest count the same without a saved count.
