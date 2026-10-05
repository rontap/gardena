# Paving

| | |
|---|---|
| Build tab | `building` |
| unlocked by | `unlock-landscaping` |
| placed on | untilled ground that is not Very hard soil, without a burrow, or under a placed building (not rock or a tree) (`isPavingSite`) |
| demolish | **Demolish paving** |

A decorative layer on untilled ground. Stored in `World.paving`, beside the tile, not in it; the ground under it keeps its type. Very hard soil refuses it: **Cannot place on Very hard soil**. Placing on grass cover sets that cover to bare. Wild grass does not sprout on a paved tile ([[features/weeds]]).

The Paving tool lays one tile per click, or a dragged run of tiles the same way Wooden fence does (`routeCells`, Shift flips the corner). A dragged run is placed only if the farm can pay for every new tile in it (**{n} {name} · {cost}** while dragging); tiles that already have paving are skipped in the run. A single click still replaces paving already there.

## Kinds

| | Asphalt | Paving slab | Brickwork | Cobblestone |
|---|---|---|---|---|
| SKU | `buy-tile-asphalt` | `buy-tile-paved` | `buy-tile-brick` | `buy-tile-cobble` |
| tile id | `asphalt` | `paved` | `brick` | `cobble` |

The Paving tool stays selected after placing. Vehicles drive at `SURFACE_PAVED` × their top speed on Asphalt and Paving slab, and at `SURFACE_NORMAL` × on Brickwork and Cobblestone ([[items/other/vehicles]]).

## Art

`src/assets/tiles/`. On each side of a paved tile whose neighbour is not the same paving, `tile-kerb` is drawn, rotated to that side; it is padded like the tilled edges and draws over the neighbour ([[art/variants]]). All paving tiles are drawn before any kerb, so a kerb is never covered by the next tile.

## Invariants

| id | rule | test |
|---|---|---|
| `tiles.paving` | paving is `World.paving`, not a cover; it stays under a building and is removed only once nothing stands on the tile: fence, then building, then paving | `soil.test.ts` |
| `tiles.paving-site` | paving lays on untilled ground that is not Very hard, or under a solid building; never on tilled soil, a burrow, a rock, a tree, or Very hard soil; paving over paving replaces it | `soil.test.ts` |
| `tiles.paving-grass` | placing paving on grass cover sets that cover to bare | `soil.test.ts` |
