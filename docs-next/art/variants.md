# Variants

Code: `view/layers/ground.ts`, `view/meadow.ts`, `view/paving.ts`, the position hash and value noise in `view/paint.ts`, `view/layers/plots.ts`, `tileVariant` in `view/camera.ts`, `goodness` and `groundLook` in `sim/noise.ts`, `isPond` in `sim/gen.ts`, the face selectors `ripeGroup`, `varietyGroup`, `jamArt`, `spiritArt` in `view/svgs.ts`; see [[code-map]].

Art that changes from tile to tile, so a field does not repeat, and art that changes with a crop's variety, so the player can see which variety they hold.

## Picking a variant by position

`tileVariant(col, row, n, salt)` hashes a tile's position to a number from 0 to n − 1. It is the same on every load and every player's screen, and it is not a random stream. Dirt, rocks and burrows use it.

| on the map | files | picked by |
|---|---|---|
| tilled plot | `tile-dirt-0`, `tile-dirt-1` | `tileVariant(col, row, 2)` |
| one-tile rock | `prop-rock`, `prop-rock-1` | `tileVariant(col, row, 2)`; a two-tile rock is `prop-rock-long` |
| burrow | `prop-burrow`, `prop-burrow-1` | `tileVariant(col, row, 2)` |

The two burrow files are two different cracks, not one crack mirrored: a mirrored copy is the same shape, and a field of them repeats.

## Meadow

The ground under everything is one picture per 16 × 16 tile block (`GROUND_CHUNK`), the meadow. `paintMeadow` paints it at one pixel per art unit, and the ground layer draws it at 2× with nearest filtering, the same scale as the atlas. It has no tile files, so patches, tufts, flowers and ponds cross tile edges and the tile grid does not show.

Every value in it comes from the seed and the art-unit position. The `meadow` stream gives one seed per layer and each layer hashes positions with it ([[systems/rng]]). A block painted on its own therefore matches its neighbours, and every player sees the same meadow. Nothing of it is saved.

| layer, bottom to top | what is drawn | set by |
|---|---|---|
| patches | three greens of `GREEN` in patches several tiles across, with wavy edges | a noise of `TONE_CELL` units, cut at `TONE_DARK` and `TONE_LIGHT` |
| dry ground | on hard ground the greens give way to the `DRY` steps, on the hardest very hard ground to `BARE` | dryness, below; a fine noise breaks the edge |
| grass tufts, tall grass, clover | marks one or two steps darker or lighter than the ground under them (`TUFTS`, `TALL`, `CLOVER`) | their own noises; tall grass and clover thin out on dry ground |
| flowers | patches where most flowers share one colour, open flowers in the middle and buds and small flowers toward the edge, and a few single flowers between patches | `BLOOM_AT`, `BLOOM_SOFT`, `FLOWERS`, `SINGLES`; none on dry ground |
| stones | `STONE` stones with a lit top left and a shadow below, more the drier the ground | `STONES_N` |
| ponds | water, bank, glints, lily pads and reeds | pond tiles, below |
| paving | each paved tile's paving, its edge, shadow and grit | `paintPaving` ([[items/buildings/paving]]) |

**Dryness.** Each tile gives a hardness: an untilled tile its `hardness`, any other tile `hardnessOf(goodness)`. Both pass through `groundLook`, which draws every soft value the same as the line between soft and hard ground. Dryness is that hardness interpolated between tile centres: 0 on soft ground, rising through hard ground, 1 near the hardest very hard ground. Hard and very hard ground have no tiles of their own: they are the meadow drying out and turning to stones, and the change follows the soil across tile edges. A tile made soft again (Extract on Infertile soil, a removed building) draws as soft ground.

**Ponds.** The tiles of a pond (the `pond` cell, or `isPond` on faded land, [[features/expansion]]) form a mask that is blurred twice by `BLUR` units and moved slightly by a noise. Above 0.6 the mask is water; from 0.4 it is bank: mud with a dark wet line at the water, dry grass at its outer edge. Water is lighter at the shore and darker in the middle, with a darker band under the north bank. Glints, lily pads (some with a pink flower) and reed clumps along parts of the shore are scattered by position. The water stays inside the pond's tiles, with straight sides along the tile rows and round corners. No tuft, flower or stone is drawn on a pond or its bank.

**On top of the meadow.** Infertile soil is `tile-infertile`, dirt and dry tufts with no base fill. A rock stands on the meadow of its own tile.

**Colours.** `GREEN`, `DRY`, `BARE`, `STONE`, `WATER`, `BANK`, the petal colours and the pad and reed colours in `meadow.ts` belong to the meadow alone and are not in [[art/palette]]; nothing else draws with them. The paving colours in `paving.ts` belong to paving alone in the same way. `GREEN` holds `grass` and `grass-dark` as two of its eight steps.

**Repainting.** `GroundLayer.sig` repaints a block when the hardness, pond, paving or opacity of a tile in or around it changes, or Infertile soil inside it. `World.groundRev` rises when a cell change alters what `groundLook` draws, so tilling soft ground repaints nothing. Outside a full redraw at most one existing block is repainted per frame (`GroundLayer.pending`); the rest follow on the next frames.

## Land not owned

Tiles outside the owned chunks, up to `FADE` tiles away, are painted into the same meadow at reduced opacity, ponds included: the first ring more visible, the rest fainter. Clicking there says the land is not owned. Farther out the picture is transparent ([[features/expansion]]).

## Tilled edges

Tilled plots are sprites over the meadow, not part of it. Plots next to each other share one continuous dirt texture. Where a plot meets untilled ground, a rotated `tile-dirt-edge` draws a raised lip that hangs over the neighbour tile, so plot borders do not read as hard boxes. Where three of the four quarters around a corner are tilled and the fourth is not, `tile-dirt-inset` fills that corner. Watering tints the dirt (`wetTint`).

## Paving at a pond

A paved tile beside a pond tile counts as pond in the pond mask, so the water reaches the paving instead of stopping at a mud bank. Along that side of the pond tile a stone wall is drawn (`quay`): a lit top beside the paving, a jointed face, a darker face, then a shadow on the water.

A paved pond tile, a bridge or a pier ([[items/buildings/paving]]), is pond in the mask and its paving is painted over the water; the unpaved pond tiles along its sides draw the stone wall, so the bridge stands between two walls.

## Padded tiles

`tile-dirt-edge` and `tile-dirt-inset` draw outside their 24-unit box. The atlas pads them by `EDGE_PAD` on every side (a `-4 -4 32 32` viewBox) so the overhang is kept (`view.edge` in `atlas.test.ts`).

## Variety faces

A crop's variety is Plain (`base`) or Named (`named`) ([[features/plants]]). A crop has one face for each variety it has, no more and no fewer: a spare face is art no player can reach, and a copy of the base face is a variety the player cannot tell apart.

| art | groups | selector |
|---|---|---|
| ripe annual crop on a plot | `ripe`, `ripe-named` | `ripeGroup` |
| ripe tree | the same two, in `prop-*-tree` | `treeAtlasStage` |
| fruit | `base`, `named` | `varietyGroup` |
| graft | `base`, `named` in `item-graft-*`; an annual crop's graft draws the apple cutting (`graftSpecies`) | `varietyGroup` |
| wine and cider | `base`, `named` | `varietyGroup` |

Growing, dead and unripe stages carry no variety: the player cannot tell the variety until the fruit colours. The variety shows in the fruit's colour and shape only, never in a leaf or canopy tint.

A Named variety that renames its product draws its own file; every other jar or bottle of that crop draws the crop's face. `jamArt` and `spiritArt` are the only places this is decided (`view.named-face`):

| variety | product | file |
|---|---|---|
| Named raspberry (Black raspberry) | jam | `item-jam-black-raspberry` |
| Named tomato (San Marzano) | passata, sold in a can | `item-passata` |
| Plain tomato | ketchup | `item-ketchup` |
| Named apricot (Klosterneuburger) | brandy | `item-spirit-palinka` |

An infused good draws its plain face with `overlay-infused.svg` in the top-right corner ([[features/machines]]).

## Invariants

| id | rule | test |
|---|---|---|
| `view.variety` | ripe, fruit, cask, tree and graft faces pick Plain or Named as the group | `atlas.test.ts` |
| `view.named-face` | `jamArt` and `spiritArt` decide every renamed product face, and each face they name has a file | `atlas.test.ts` |
| `view.groups` | each file carries exactly the groups the code asks for | `atlas.test.ts` |
| `view.edge` | `tile-dirt-edge` and `tile-dirt-inset` are padded to 32 units; `tile-dirt-0` stays 24 | `atlas.test.ts` |

## When you change this

- A new Named variety: a `ripe-named` group, a `named` fruit group, and a `named` graft group for its species if it can be grafted; `atlas.test.ts` will name any missing one.
- The meadow's look: the constants at the top of `meadow.ts`. A change redraws the ground of every farm, old ones included, since the meadow is painted from the seed and not saved.
- A new cell that changes the ground's look: `groundSig` in `world.ts` and the tile values in `GroundLayer.tiles`.
