# Expansion

Code: `faces` and `expandBody` in `feature-place/place.ts`, `expandPrice`, `expandSlots`, `expandLeft` and `tax` on `World`, `gen.ts` (new land, `isPond`), `noise.ts` (ground quality, `wetness`), chunk helpers in `building.ts`, `pondSiteOk` and `landfillSiteOk` in `prompt.ts`; see [[code-map]].
Unlocked: `unlock-expand` ([[features/research]]).

## Purpose

The farm starts on one chunk of land. Expanding buys a neighbouring chunk: more ground to plant and build on, with its own soil, rocks, ponds and burrows. Each chunk makes the daily land tax higher, and each expansion needs a permit as well as money, so land is gained a few chunks at a time through research, a skill, tokens and burrows, not bought with money alone.

## Rules

### Chunks

The map is split into chunks of `CHUNK` × `CHUNK` tiles (`chunkOf`, `chunkRect`). `World.owned` lists the chunks the farm owns; a new game owns chunk (0, 0), which holds the starting buildings. Only tiles in owned chunks exist for the game (`inWorld`): the gardener, vehicles, placement and every tick stop at the edge.

```
            +--------+
            | (0,-1) |           a chunk can be bought when it shares a side
   +--------+--------+--------+  with an owned chunk; diagonals do not count
   | (-1,0) | (0,0)  | (1,0)  |
   +--------+--------+--------+
            | (0,1)  |
            +--------+
```

### Buying a chunk

After `unlock-expand`, an **Expand** plate with the price sits just outside the middle of each side of the owned land that faces an unowned chunk (`faces`), only while the **Expansion** lens is on. Clicking it buys that chunk at once (`expand`, a command). The purchase is refused unless all of these hold:

- `unlock-expand` is done;
- a permit is left (`expandLeft() > 0`);
- the chunk is not owned and shares a side with an owned chunk;
- the farm has the price in money.

The price is 40 + 15 × `purchases` (`expandPrice`), so each chunk costs 15 more than the last. Buying one spends the money and one permit, adds the chunk to `owned`, generates its tiles, and rebuilds the indexes and water networks.

### Permits

```
expandSlots = 1 for each of unlock-expand, eminent-domain
            + the inherit-land skill rank (up to 3)
            + prizeSlots (expansion permits bought with tokens or dug from burrows)
expandLeft  = expandSlots − purchases, not below 0
```

Permits come from research ([[features/research]]), the `inherit-land` skill ([[features/family]]), tokens ([[features/tokens]]) and burrows ([[features/burrow]]). A permit dug from a burrow counts at once, also before `unlock-expand`. A permit is sold for tokens only after `eminent-domain`. `expandLeft` is computed, not stored.

### Land tax

At every day change the farm pays `tax()`: 2 + 6 × (owned chunks − 1), at least 1. Money may go below zero ([[features/weather-day]]).

### New land

`generateChunk` fills a chunk from the game's seed. Every value is read from the `gen` stream at the tile's position ([[systems/rng]]), so a chunk's content depends on the seed and its position, not on when or in what order it was bought.

1. **Ground quality.** `goodness(col, row)` is layered noise from 0 to 1, raised near the house door. Below `VERY_HARD_MAX` the ground is very hard, below `HARD_MAX` hard, above that soft; hardness is 1 − goodness. Goodness is also the fertilizer a plot gets when tilled there ([[features/plants]]).
2. **Ponds.** A tile is wet where `wetness(col, row)`, a second layered noise from 0 to 1, is above `POND_WET` and goodness is above `POND_GOOD`. Reserved tiles and tiles within `CLEAR` of the house door are never wet. A wet tile is a pond (`isPond`) when it and the wet tiles joined to it side by side number at least `POND_MIN`. `isPond` reads only the seed and the position, so a pond that crosses a chunk border is the same pond in both chunks.
3. **Rocks.** Each tile that is not a pond becomes a rock with chance `ROCK_BASE` + `ROCK_EDGE` × (distance from the middle of chunk (0, 0) ÷ 32) + `ROCK_HARD` × hardness, so rocks are more common farther from the farm and on hard ground. A rock is one tile, or with a second roll two tiles wide or two tall where the neighbour is free and not a pond.
4. **Around the door** (chunk (0, 0) only, within `CLEAR` tiles of the house door): no rocks, no ponds, and all ground soft.
5. **Chunk (0, 0) only:** the starting buildings, one wild apple tree on the first pair of soft tiles one above the other, and `BURROW_START_N` burrows ([[features/burrow]]).

Reserved tiles (`isReserved`): the tiles of the starting buildings, the house door, the tiles west of the door (`YARD`) and the Produce Warehouse drop-off tiles. Generation and burrows leave them empty, so no rock, pond or burrow is ever placed on the door, the yard or the drop-off tiles.

Unit tests generate land without ponds: `test-setup.ts` sets `GEN.noPond`, which makes no tile wet, so a test that places a building on a fixed tile does not depend on the seed. `pond.test.ts` clears it.

### Ponds

A pond tile holds `{ kind: 'pond' }`. Nothing is planted or built on it: a shovel cannot dig it, seeds cannot be sown, and `placeSolidOk` and `isFenceSite` are false for it, so every building and fence piece is refused. Paving lays on it only in a straight line, a bridge or a pier, and the tile stays a pond under it ([[items/buildings/paving]]). Everything else treats it as a plot (`isPlot`): the gardener walks across it at the `WALK_POND` factor ([[systems/commands]]) and items can be dropped on it. A pond fills buckets and adds water to the growing plots and trees within two tiles of it ([[features/water]]); it has no tank and is not billed.

Two SKUs on the **Flooring** shelf, group Ponds, change ponds after `unlock-expand`. Each is paid per tile, lays one tile per click or a dragged run the way paving does ([[items/buildings/paving]]), and stays selected after placing:

| SKU | name | site | result |
|---|---|---|---|
| `buy-dig-pond` | **Dig pond** | an owned untilled tile with bare or grass cover, no paving and no fence (`pondSiteOk`); any ground, Very hard soil included | a pond |
| `buy-landfill` | **Landfill** | an owned pond tile (`landfillSiteOk`) | soft untilled bare ground, as Demolish leaves under a building |

A dug pond can be a single tile; `POND_MIN` applies to generated land only. Items lying on the tile stay.

### Land around the farm

Unowned tiles up to `FADE` tiles outside the owned land are drawn faded, from the same ground quality and the same ponds (`isPond`) ([[art/variants]]). Clicking there says the land is not owned. Nothing is drawn farther out.

## Screen

- **Expansion** lens (after `unlock-expand`): **Expand** plates on each buyable side, about two tiles by three, rustic `Chrome` box, **Expand** and the price, greyed when the farm cannot pay; **No permit left** when `expandLeft` is 0. Hovering it: **Expand {price}**, or **Cannot afford**. The plates are gone when this lens is off.
- Command Center: **{n} farm expansion opportunity** / **opportunities** while permits are left; clicking it turns the Expansion lens on, and does not open the Lens dock.
- End-of-day summary: the land tax line.
- The **Land quality** view (after `unlock-expand`) colours ground by goodness ([[shell]]).
- Hovering a pond: **Pond**, or the paving's name on a bridge tile. With a shovel, a pickaxe or seeds in hand: **Cannot dig a Pond**. Placing a building or a fence on it: **Cannot place on a Pond**. Paving off a straight line: **Paving over a Pond must run in a straight line**.
- **Dig pond**: hover **Dig pond** on a valid tile; **Ponds need untilled ground** on a tile that is not untilled; **Cannot place here** on untilled ground with a burrow, a mushroom, paving or a fence. **Landfill**: hover **Fill pond** on a pond; **Only a Pond can be filled** elsewhere. Build cards use `item-dig-pond.svg` and `item-landfill.svg`, which also mark the tiles of a dragged run.

## Guest

A guest cannot expand: `permit` refuses `expand` from a guest, and the **Expand** plates are drawn only for the host.

## Save and sync

Saved: `owned`, `purchases`, `prizeSlots`, and every tile of every owned chunk. Land is not regenerated on load. The digest carries the tiles through the cell list ([[systems/net]]).

## Invariants

| id | rule | test |
|---|---|---|
| `expansion.price` | the price starts at 40 and rises 15 per purchase; tax is 2 + 6 × (chunks − 1); money may go negative at the day change | `world.test.ts` |
| `expansion.refuse` | no purchase before `unlock-expand`, without the money, for an owned chunk or a chunk that shares no side | — |
| `mp.guest` | a guest's `expand` is dropped | `mp.test.ts` |
| `pond.gen` | ponds are groups of at least `POND_MIN` tiles on soft ground, at least `CLEAR` from the door; generated land holds a pond exactly where `isPond` says | `pond.test.ts` |
| `pond.block` | a pond refuses digging, sowing, buildings and fences with the pond prompts, takes paving only as `pond.bridge` allows ([[items/buildings/paving]]), and is saved | `pond.test.ts` |
| `pond.tools` | Dig pond turns untilled ground with no paving into a pond and refuses other ground; Landfill turns a pond into soft untilled bare ground; each takes its SKU price | `pond.test.ts` |

## When you change this

- Permit sources: `expandSlots` reads research, the `inherit-land` rank and `prizeSlots`, which tokens and burrows raise; the research and skill descriptions promise one permit each ([[features/research]], [[features/family]], [[features/tokens]], [[features/burrow]]). The token price of a permit reads `purchases` ([[features/tokens]]).
- What new land contains: `gen.ts`; burrows on later days are minted by [[features/burrow]], wild grass by [[features/weeds]].
- Chunk size: `CHUNK` also sizes the grass limit ([[features/weeds]]) and the chunk key used by indexes ([[systems/world]]).
- Ground quality: `goodness` drives soil fertilizer in [[features/plants]], dig time in [[items/other/shovel]], and ground art in [[art/variants]].
- Ponds: `isPond` is read by generation and by the ground layer for the faded land ([[art/variants]]); a new tool or placement that should refuse a pond checks the `pond` cell kind.

## Decisions

- Money alone does not buy land: every chunk also spends a permit, so expansion follows progress in research, skills and contracts.
