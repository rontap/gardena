# Paving

| | |
|---|---|
| Build tab | `building`, shelf **Flooring**, group Paving |
| unlocked by | per kind, below |
| placed on | untilled ground that is not Very hard soil, without a burrow, or under a placed building (not rock or a tree) (`isPavingSite`); a pond tile in a straight line (`pavingSiteOk`) |
| demolish | **Demolish paving** |

A decorative layer on untilled ground. Stored in `World.paving`, beside the tile, not in it; the ground under it keeps its type. Very hard soil refuses it: **Cannot place on Very hard soil**. Placing on grass cover sets that cover to bare. Wild grass does not sprout on a paved tile ([[features/weeds]]).

The Paving tool lays one tile per click, or a dragged run of tiles the same way Wooden fence does (`routeCells`, Shift flips the corner). A dragged run is placed only if the farm can pay for every new tile in it (**{n} {name} · {cost}** while dragging); tiles that already have paving are skipped in the run. A single click still replaces paving already there.

### Over a pond

Paving lays on a pond tile, a bridge or a pier, when every paved pond tile then has its paved pond neighbours on one axis only: east and west, or north and south (`pavingSiteOk`, `bridgeStraight` in `prompt.ts`). Paved land tiles beside it do not count, so a bridge may meet land paving at any angle, and a pier may end in the water. The tile stays a pond under the paving; Demolish paving leaves the pond. Otherwise the prompt is **Paving over a Pond must run in a straight line**. A dragged run counts its own earlier tiles, so the preview shows the tiles the clicks will pave. On the bridge the gardener walks at the paving's walk factor ([[systems/commands]]) and the hover line names the paving. The meadow draws the water under the bridge and a stone wall on the pond tiles along its sides ([[art/variants]]).

```
  ~ ~ ~ ~ ~        ~ ~ ~ ~ ~        ~  pond
  # # # # #        # # # ~ ~        #  paving
  ~ ~ ~ ~ ~        ~ ~ # ~ ~
  allowed          refused: the corner tile has paved pond neighbours on both axes
```

## Kinds

| | Asphalt | Paving slab | Brickwork | Cobblestone | Rustic |
|---|---|---|---|---|---|
| SKU | `buy-tile-asphalt` | `buy-tile-paved` | `buy-tile-brick` | `buy-tile-cobble` | `buy-tile-rustic` |
| tile id | `asphalt` | `paved` | `brick` | `cobble` | `rustic` |
| unlocked by | `unlock-vehicles` | `unlock-landscaping` | `unlock-expand` | `unlock-landscaping` | `unlock-landscaping` |
| walk factor | `WALK_PAVING.asphalt` | `WALK_PAVING.paved` | `WALK_PAVING.brick` | `WALK_PAVING.cobble` | `WALK_PAVING.rustic` |

The Paving tool stays selected after placing. Vehicles drive at `SURFACE_PAVED` × their top speed on Asphalt and Paving slab, and at `SURFACE_NORMAL` × on Brickwork, Cobblestone and Rustic ([[items/other/vehicles]]). The gardener walks at `WALK` × the walk factor on paving; Boots does not change it, and paving under a building does not count ([[systems/commands]]).

## Art

Paving is painted into the meadow picture of its block by `paintPaving` (`view/paving.ts`), per art unit, from the seed, the unit's position and the paving of the tiles around it. Patterns run across tile edges, and a block painted on its own matches its neighbours ([[art/variants]]). Each kind is painted against every tile that is not the same kind.

| kind | surface | edge |
|---|---|---|
| Asphalt | dark asphalt in three tones, grit, square repair patches, cracks | a darker rim; beside bare ground the edge is broken by up to two units with grit on the grass, never on a tile beside a pond |
| Brickwork | staggered rows of bricks, each its own shade; on a tile with this paving above or below and none beside, the rows run top to bottom | a border of square brick ends `BRICK_ROW` deep, one square brick at each corner |
| Cobblestone | small stones laid in arcs (`FAN_R`, `FAN_W`, `FAN_H`) | a border of long pale stones `EDGING_DEPTH` deep |
| Paving slab | sandstone slabs of mixed lengths in two course heights | grass in the joints within `GRASS_DEPTH` of the edge |
| Rustic | irregular pale stones around jittered centres (`STONE`); the joints show the meadow, grass green on a tile beside a pond | the outer stones are whole, with a round outer side reaching up to `STONE_OUT` onto the ground beside |

Every kind casts a one-unit shadow on bare ground below and to the right. `tile-<id>.svg` is one tile cut from the middle of a large painted area; the placement preview draws it. `item-<id>.svg` is a piece of the same in an `ink` frame, the item and shop picture. Both are cut from the painter's output, not drawn by hand.

## Invariants

| id | rule | test |
|---|---|---|
| `tiles.paving` | paving is `World.paving`, not a cover; it stays under a building and is removed only once nothing stands on the tile: fence, then building, then paving | `soil.test.ts` |
| `tiles.paving-site` | paving lays on untilled ground that is not Very hard, or under a solid building; never on tilled soil, a burrow, a rock, a tree, or Very hard soil; paving over paving replaces it | `soil.test.ts` |
| `pond.bridge` | paving lays on a pond only where every paved pond tile keeps its paved pond neighbours on one axis; demolishing it leaves the pond | `pond.test.ts` |
| `tiles.paving-grass` | placing paving on grass cover sets that cover to bare | `soil.test.ts` |
