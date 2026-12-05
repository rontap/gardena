# Build

Code: `ui/build.tsx` (the panel), `ui/sku-card.tsx` (`SkuCard`, `SkuCallout`, `rowState`, `gateLine`), `defs/shelf.ts` (`SHELVES`), `feature-place/place.ts` (`buyBody`, `clickBody`, `rotatePlaceBody`, `cancelPlaceBody`, `rightClickBody`, `skuPrice`), `feature-place/place.helpers.ts` (`confirmPlace`, `deleteBuildingBody`), placing prompts in `prompt.ts` (`readPrompt`, `placeSolidOk`), `STAY_ARMED` and the hit tests in `view/hit.ts`, `skuBase` and `SKU_FOOT` in `building.ts`, drag runs in `view/map.tsx` (`floorOk` and `floorStart` in `view/hit.ts` for the `FloorSku` run of paving, Dig pond and Landfill); see [[code-map]].
Unlocked: from the start; each shelf appears once one of its SKUs is shown ([[features/research]]).

## Purpose

Build is where the player buys every building, tool, sensor and paving tile and puts it on the farm. A building is paid for when it is placed, not when it is picked, so picking and cancelling costs nothing. Demolish takes buildings down again, without a refund of money; a Large freezer or Beehive goes back to Build to be placed again.

## Rules

### The panel

**Build** on the left rail opens a panel beside the rail with a search field, a column of shelves, a grid of cards and a footer. `SHELVES` sets the shelves, their order, the groups inside each and each shelf's footer line:

| shelf | groups |
|---|---|
| **Tools** | Digging, Mining, Carry |
| **Water** | Source, Flow, Output |
| **Automation** | Grinding, Brewing, Preserving, Beekeeping, Infusing, Compost, Grafting, Necronomicon |
| **Vehicles** | Vehicles |
| **Storage** | Boxes, Silos, Sorting |
| **Sensors** | Signal, Readers, Fencing |
| **Flooring** | Paving, Ponds |

A card is shown when its SKU is shown (`skuShown`); a shelf with no shown card is not drawn. Within a group, cards whose research is not done sort to the end. With no shelf to draw, the panel reads **Nothing here yet. Research opens this shelf.** Seed packs, fertilizer, Weed spray and sugar are not on Build; they are bought at the Seed silo and the Additive store ([[features/inventory]]). Vehicles and trailers are bought at the hangar ([[features/vehicles]]). After `unlock-contracts` a **Tokens** tab follows the shelves: it is not a shelf, has no lens and no search, and its cards are bought with tokens ([[features/tokens]]).

Each card shows the SKU's picture, name and price (`skuPrice`: the SKU price, plus `STATION_PRICE_STEP` per research station on the farm for `buy-research-station`, doubled on a Drought day for SKUs of the `seeds` and `utility` kinds). A card that cannot be bought is drawn muted and its hover gives the reason (`rowState`, `gateLine`): the research it needs (**Needs the {name} research**), not enough money, or a full store. The selected card shows **placing**. Hovering a card opens the callout beside the panel with the shelf name, the name, the description, every recipe of a machine ([[features/machines]]) and the reason it is blocked.

Typing in the search field lists every shown card whose name, shelf or description matches, across all shelves; the footer counts them. Escape in a field with text clears it; in an empty field it does what Escape does on the screen ([[shell]]).

Opening a shelf turns on its lens (`BUILD_LENS`): Water the Pipes lens, Sensors the Sensors lens, Vehicles the Vehicle interactions lens. The lens that was on before comes back when a shelf without a lens is opened or Build closes; a locked lens is left as it is ([[shell]]).

### Picking and placing

A click on a card runs `buy`. For a building, a sensor, paving or a fence, `buy` only selects it (`Seat.place`); nothing is paid yet. While something is selected, the map shows its footprint and the hover line is **Place {name}** or why it cannot be placed. A click on a valid tile pays `skuPrice` and builds (`confirmPlace`). A tool or bucket is placed as an item on the clicked plot, and the gardener picks it up from there.

After a placement, the tool stays selected for pipes, valves, sprinklers, every sensor and logic device (`STAY_ARMED`), fences, paving, Dig pond and Landfill; any other SKU is deselected. Holding Shift on the click selects the same SKU again (**Hold Shift while you click to keep this tool in hand.** in the footer). Right-click, **Cancel**, Escape, closing Build or opening another panel deselects it.

Where each kind can go:

- a 1 × 1 building: an owned tile with no item lying on it, either untilled with bare or grass cover, or an empty tilled plot (`placeSolidOk`); a Beehive also needs no other Beehive within 2 × `HIVE_REACH` tiles on both axes (`hiveRoom`, **Another Beehive is too close**, [[features/bees]]);
- larger buildings: every tile of the footprint (`skuBase`, `SKU_FOOT`) must be such a tile;
- pipes, valves and sprinklers: tile edges and corners ([[features/water]]);
- fences: [[features/fences]]; paving: [[items/buildings/paving]]; Dig pond and Landfill: [[features/expansion]].

**Rotate** turns the Vertical sprinkler between its two facings and the Variety sorter through its four. Pipes, fences, paving, Dig pond and Landfill can be laid by dragging a run; the run is paid whole or not at all.

While a building is selected, the map draws the chest connections and vehicle loading spots it will have: chest input and output beside the bottom row (`IO_SKUS`), and, after `unlock-vehicles`, the loading spots (`PAD_SKUS`, `HANGAR_PAD_SKUS`, `SILO_PAD_SKUS`) ([[systems/building-io]]). Placing or hovering a Furnace outlines its speed-up area ([[items/buildings/furnace]]). Placing or hovering a Beehive draws its square and, dashed, the area where no other hive may stand ([[features/bees]]).

### Demolish

**Demolish** on the left rail (while Build is open or something is selected) selects the demolish tool; it stays selected after each use. A click takes down what is under it, nothing is refunded:

| under the pointer | result |
|---|---|
| a wire, pipe, valve or sprinkler | that piece goes; a valve leaves its pipe ([[features/water]], [[features/sensors]]) |
| a sensor on a fence | the sensor and its wires go, the fence stays |
| a fence | the fence goes ([[features/fences]]) |
| paving on a plot with nothing on it | the paving goes |
| a building | every tile it stood on becomes soft untilled bare ground, with no water and no fertilizer kept |
| a hangar storing a vehicle or trailer | refused: **Cannot demolish here (stores a vehicle)** |
| the Necronomicon | refused: **The Necronomicon stays where you put it.** |
| the house, the starting buildings, a rock, a tree, a plant or an empty plot | refused: **Cannot demolish here** |

A building that loses its tiles drops what it was holding where the building's own rule says (for example the Variety sorter's held item, [[items/buildings/sorter]]).

The SKUs with `need: 'prize'` are placed from a count on `World` instead of money: `prizeFreezers` for the Large freezer, `prizeWarehouses` for the Produce Warehouse, `prizeHives` for the Beehive and `prizeBooks` for the Necronomicon (`prizeStock`). Placing one takes 1 from its count; demolishing one adds 1 back, except the Necronomicon, which cannot be demolished and the starting Produce Warehouse, which gives nothing back. A Freezer bought with money adds nothing; the Large freezer is told apart by its slot count (`Freezer.large`).

### Setting an item down

A right-click on an owned plot with nothing selected and an item in hand queues a drop there. No left click sets the hand down.

## Screen

- Rail: **Build**; while Build is open or something is selected, **Demolish**, **Rotate** (for rotatable SKUs) and **Cancel** ([[shell]]).
- Panel title **Build**; search placeholder **Search the build menu**.
- Prompts: **Place {name}**, **Demolish {name}**, **Demolish paving**, **Demolish seed grinder**, **Demolish Crop Variety Station**, **Demolish Infuser**, **Demolish Variety sorter**, **Cannot place here**, **Another Beehive is too close**, **Cannot afford**, **Cannot demolish here**, **Dig pond**, **Fill pond**, **Ponds need untilled ground**, **Only a Pond can be filled**.

## Guest

A guest can buy, place, rotate and demolish like the host.

## Save and sync

Nothing on this page is saved beyond what the placed things save. The selected tool (`Seat.place`) is not saved.

## Invariants

| id | rule | test |
|---|---|---|
| `place.ghost-io` | the footprint, chest connections and loading spots drawn while a SKU is selected match the building `confirmPlace` builds | `place.test.ts` |
| `place.demolish-land` | demolishing a building leaves soft untilled bare ground on every tile it stood on, with no water and no fertilizer | `place.test.ts` |
| `place.demolish-filter` | the demolish prompt reads **Demolish …** on every tile `deleteBuildingBody` takes down, including the research station and paving, and is refused on the tiles it does not | `place.test.ts` |
| `place.drop` | only a right-click queues a drop; no left click sets the hand down, and a right-click with a SKU selected deselects it instead | `place.test.ts` |
| `place.prize-back` | demolishing a Large freezer adds 1 to `prizeFreezers`; demolishing a Freezer bought with money does not | `place.test.ts` |

## When you change this

- A new SKU on Build: its `SKUS` row ([[features/research]]), its place in a `SHELVES` group, its footprint in `SKU_FOOT`, its arm in `confirmPlace`, and its demolish arm and name (`deleteBuildingBody`, `DELETE_NAME`); if it should stay selected after placing, add it to `STAY_ARMED`.
- A building with chest connections or loading spots: add it to `IO_SKUS` or the pad sets, so the preview matches (`place.ghost-io`).
- A new reason a card cannot be bought: a `RowState` and its line in `REASON`.
