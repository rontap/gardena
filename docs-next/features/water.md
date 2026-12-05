# Water

Code: `water.ts`, `nets.ts`, `pipe.ts`, `pond.ts`, `defs/pond.ts`, pipe and sprinkler parts of `feature-place/`, `tickFill` and `fillDraw` in `queue.ts`, `doWater` in `feature-field/`; see [[code-map]].
Unlocked: the bucket and the starting Pump from the start. Pipes and taps with `unlock-irrigation`; sprinklers and valves with `unlock-auto-irrigation`; the Vertical and Large sprinklers with `unlock-adv-irrigation`; the Pumpjack and the Well with `unlock-water-storage`; sprinkler output and signal inputs with `unlock-smart-irrigation` ([[features/research]]).

## Purpose

Every plant uses water from its plot, and a plot out of its water range makes the plant unhappy ([[features/plants]]). At first the player carries water in a bucket from the Pump to each plot. Research replaces the walk: pipes join sources into a water network, taps put a filling point next to the field, and sprinklers pour on every growing plot in their area without the gardener. A pond fills buckets without limit and, with no building at all, adds a little water to the growing plants within two tiles of it, so a field beside a pond needs fewer trips before any pipe is researched. Water from a Pump is billed each day; a Well is not billed but refills more slowly. Valves and, later, sensors decide which part of a network pours and when.

## Rules

### Sources

A source is a building with its own tank (`Reservoir`): the Pump and Pumpjack (`SOURCE.pump`) and the Well (`SOURCE.well`). Each tank starts full, refills by `rate` litres per second up to `capacity`, and is refilled every step in `gatherWater`. A Pump whose signal input is on does not refill ([[systems/signals]]).

| | Pump, Pumpjack | Well |
|---|---|---|
| tank | `SOURCE.pump.capacity` | `SOURCE.well.capacity` |
| refill | `SOURCE.pump.rate` L/s | `SOURCE.well.rate` L/s, times `WELL_DROUGHT` on a Drought day |
| bucket fill | `SOURCE.pump.fill` L/s | `SOURCE.well.fill` L/s |
| billed | yes | no |

The weather multiplier (`sourceRateMul`) is set on every source when the day's weather is applied. It changes the refill rate only, never the fill rate.

### Water bill

Every litre taken from a Pump or Pumpjack tank, by a bucket, a tap, a sprinkler or a Pot still, is added to `World.pumpLiters`. At the day change the farm pays `pumpBill`: those litres × `PUMP_COST_PER_L` × `pumpCostMul` of the day that ended (`PUMP_COST_DRY` on Dry, `PUMP_COST_DROUGHT` on Drought, 1 otherwise). `PUMP_COST_PER_L` is `PUMP_DAY_COST` divided by one Pump's refill over a whole day, so a Pump drawn at its refill rate for a Clear day costs `PUMP_DAY_COST`. The bill is the **Water** line of the end-of-day summary ([[features/weather-day]]).

### Bucket

A bucket (`container` item, [[items/other/bucket]]) is filled and poured by the gardener.

- **Fill**, at a Pump, Pumpjack, Well, tap or pond (below): a job that runs each step until the bucket is full, the hand changes, or the job is cancelled. At a Pump or Well it takes `SOURCE[kind].fill × dt` from that tank; an empty tank gives what it holds, so the bucket then fills at the refill rate. At a tap it pulls `TAP_RATE × dt` from the tap's network. A tap is a fill target only while its network has at least one source (`fillable`). Without a bucket in hand the hover and the click speech name the source: **I need a bucket to use {Pump|Well|Tap} to fill water**. The gardener walks to the building's origin tile, not to the tile clicked.
- **Water**, on an empty, weed, growing or ripe plot, or on either tile of a tree: pours up to the plot's target (`pourTarget`) and uses only the difference, or what the bucket holds if that is less. The target is the middle of the soil's water range (`SOIL_WATER_MID`) for an empty or weed plot, and the top of the plant's green water band (the middle plus the plant's `waterTolerance`) for a growing or ripe plot or a tree. A plot already at or above its target cannot be watered.

### Pipes

Pipes lie on the edges between tiles, and sprinklers sit on the corners where four tiles meet. A source, a tap or a Pot still joins a network at any corner of any tile it covers.

```
   +-----+-----+-----+          + corner (vertex): sprinklers, pipe joints
   |     |     |     |          - | edge: pipes and valves
   |  P  =  P  |     |          P a 2 x 1 Pump: all 6 of its corners join
   +-----+-----+--o--+          o a sprinkler on a corner
   |     |     |     |
   +-----+-----+-----+
```

The Pipe tool lays one edge per click, or a dragged run of edges. A dragged run is placed only if the farm can pay for every edge in it (**{n} pipe · {cost}** while dragging); otherwise none is placed. An edge must be on owned land (`edgeOwned`) and have no pipe. Demolishing a pipe removes its edge; demolishing a valve leaves the pipe and removes the valve and its wires.

### Valves

A valve sits on one pipe edge. Placed on an edge with no pipe, it lays the pipe and the valve together and charges both, or places neither. Placed on a bare pipe it charges the valve alone. An edge that already has a valve is refused: **Pipe already has a valve**.

A closed valve blocks its own edge only; water reaches the rest of the network by any other open route. **Open valve** / **Close valve** is a job: the gardener walks to the tile beside the edge (`valveStand`) and switches it. A wired valve follows its signal input instead, and its own open or closed setting returns when its last wire is removed ([[systems/signals]]).

### Sprinklers

A sprinkler is placed on an owned corner with no sprinkler, and only where its whole area is on owned land. It is on a network when at least one pipe edge that carries water (`conducts`) touches its corner. Areas and sizes are in [[items/buildings/sprinkler]].

Each step, each sprinkler that may pour (`mayPour`) pours on its targets: every growing plot in its area, and every tree with a tile in its area, counted once at the tree's origin. Ripe, dead and empty plots are not targets. What it asks for is targets × its rate per tile. A network's sprinklers pull their total from the network's tanks together; when the tanks hold less than the total, each sprinkler gets its share in proportion to what it asked for, and each target gets an equal part of its sprinkler's share. A sprinkler with no targets, or on a network with no water, pours nothing and shows no spray.

The rate per tile starts at `SPRINKLER_TILE_DAY` litres a day, which is more water than any crop uses. After `unlock-smart-irrigation`:

- **Tune sprinkler** opens **Sprinkler output**: a slider from 0 to `SPRINKLER_TILE_DAY` L/day per tile on `SPRINKLER_STEP` stops, with a mark for each crop at the amount that crop uses. The value is snapped (`snapFlow`) when the command is applied, so a guest's setting lands on a stop too.
- A sprinkler set to exactly one crop's amount shows that crop above it on the map (`tunedCrop`); one set between two crops shows none.
- The sprinkler has a signal input. Not wired, it pours. Wired, it pours while the input is on and stops while it is off ([[systems/signals]]).

### Taps

A tap has no tank. It joins a network at any corner and fills buckets at `TAP_RATE` from that network's tanks; when they are empty, the bucket fills only as fast as the sources refill.

### Ponds

A pond tile ([[features/expansion]]) has no tank and no network, and is never billed.

**Bucket.** **Fill** works on a pond tile without paving, at `POND_FILL` L/s, and the pond never runs short. The gardener walks onto the clicked pond tile (`dest` is the tile itself, as for any cell without a `base`). A paved pond tile, a bridge or a pier, is walked, not filled from.

**Plants beside a pond.** On each big tick, `tickPond` adds water to every growing plot and every tree within two side steps of a pond tile, while the soil holds less than its limit. A diagonal tile is two steps away.

```
 . . 1 . .        P  a pond tile
 . 1 2 1 .        2  one step: POND_NEAR
 1 2 P 2 1        1  two steps: POND_FAR
 . 1 2 1 .        .  nothing
 . . 1 . .
```

| steps | litres per day | limit |
|---|---|---|
| 1 | `POND_NEAR.perDay` | `POND_NEAR.fillMul` × the soil's water middle |
| 2 | `POND_FAR.perDay` | `POND_FAR.fillMul` × the soil's water middle |

The water middle is `SOIL_WATER_MID` for a plot and `TREE_WATER_MID` for a tree, not scaled by the crop's `waterMidMul`, so a plot's limit is 1.4 L beside a pond and 1.2 L two tiles away, and a tree's is 7 L and 6 L. A soil at or above its limit gets nothing; rain, a bucket or a sprinkler can take it above. The litres per day arrive in equal parts over the day, like weather water, and are multiplied by `pondMul` of today's weather: `POND_DRY` (0.9) on a Dry day, `POND_DROUGHT` (0.1) on a Drought day, 1 otherwise ([[features/weather-day]]). The limit does not change with weather. Empty, weed, ripe, dead and rotten plots are not fed, as sprinklers do not feed them.

**Size.** A pond is the group of pond tiles joined side by side, counting only tiles on owned land. Its litres per day are multiplied by `pondSizeMul(tiles)` = the smaller of 1 and (tiles + `POND_SIZE_PAD`) ÷ (`POND_SIZE_FULL` + `POND_SIZE_PAD`): 2/9 for one tile, 3/9 for two, rising by 1/9 a tile to 1 at `POND_SIZE_FULL` tiles. The limit does not change with size.

**Several ponds.** A tile takes the largest litres per day and the largest limit among the ponds that reach it. Rates are not added, so many one-tile ponds never beat one large pond. A tree takes the largest of its tiles', once.

**Cache.** `World.ponds` lists the pond tiles ([[systems/world]]). `pondReach(world)` maps each owned tile within two steps of a pond tile to its litres per day and limit, and is built on first use. It is dropped when `track` sees a pond tile added or removed and when `indexAll` runs after new land; planting, growing and harvesting do not drop it. `tickPond` visits only the tiles in that map.

### Pot still

A Pot still joins a network like a tap. It starts a batch only if the network's tanks hold the load's water, `STILL_WATER` litres for a load of fruit or `STILL_SPRAY_WATER` for a load of Rotten produce, and takes them at the start ([[items/buildings/still]]).

## Almanac

**Water** tab: an Overview, then one card page each for the Pump, Well, Tap, Pipe and Valve, and one page for the three sprinklers ([[features/almanac]]).

## Screen

- Hover a Pump or Well: the building name and a **Content** bar, litres stored of capacity.
- Hover a pond tile without paving with a bucket in hand: **Fill**. With another hand the prompts of [[features/expansion]] stay.
- Inspect a growing plot or a tree that a pond reaches: the Water bar shows the slow sweep while the soil is below its limit, and **Placed next to a Pond, passively getting {n}L of water each day.** follows the bars, with {n} the tile's litres per day after the size factor and today's `pondMul`, rounded to 2 decimals ([[features/plants]], [[features/trees]]). On a Dry or Drought day the line is **Placed next to a Pond, passively getting {n}L of water each day, reduced by {weather} weather.** with {weather} the lowercase weather name (`hud_pond_water_reduced`).
- Prompts: **Fill**, **Water**, **Open valve**, **Close valve**, **Valve - wired**, **Tune sprinkler**, **Place {name}**, **Pipe already has a valve**, **Cannot afford**, **Cannot place here**.
- Pipe joints with no source on their network are drawn dry (`-dry` art). While a water tool from `PIPE_PLACE` or the Demolish tool is held, or the **Pipes** view is on, pipes are drawn at full strength and source tiles are marked; otherwise pipes are drawn faint.
- Views: **Water need** (after `unlock-auto-irrigation`) colours plots and trees by their water band; **Pipes** shows the network and every sprinkler's area ([[shell]]).
- **Water need** also draws a pixel drop in the middle of every tile that `pondReachTiles` lists, over the band colour or the plain wash. A tile is listed when a Pond reaches it and it is a tree, tilled ground, or untilled ground with no paving, so the player can see where tilling would get water. Infertile ground, paving, rocks and buildings get no drop. The drop is `DROP_MASK`, 7 × 10 pixels in the water icon's colours (ink outline, `WATER` body, `WASH` highlight), drawn at `dropUnit(perDay)` screen pixels per mask pixel: `DROP_UNITS` × `perDay` ÷ `POND_NEAR.perDay`, rounded and at least 1, with `perDay` the tile's litres per day today (`pondRate`), so the drops shrink on a Dry or Drought day. With `DROP_UNITS` 3 there are three sizes: the largest is a tile beside a Pond of `POND_SIZE_FULL` tiles or more, and the smallest is a tile one step further from a small Pond. Hovering such a tile in this view shows the same **Placed next to a Pond, passively getting {n}L of water each day.** line at the pointer (`MapView`), also on untilled ground, where the water arrives once a plant grows. The inspect panel shows the line only for growing plots and trees.
- Command Center: **Water network is running low**, one row per network whose tanks hold less than `NOTICE_WATER_LOW` of their capacity, with a bar of stored ÷ capacity.
- End-of-day summary: **Water**, the day's bill.

## Guest

A guest can fill, water, switch valves, lay and demolish pipes, place sprinklers and tune them.

## Save and sync

Saved: pipe edges and their valves (`segments`), sprinklers with their setting and input, held valve inputs (`valveHold`), and each source's stored litres on its cell. `pumpLiters` is not saved; networks are rebuilt on load. Pond reach is not saved: `World.ponds` and `pondReach` are rebuilt from the cells, and the water a pond added is already in each plot's saved and digested water. The digest carries each source's stored litres, `pumpLiters`, held valve inputs, and each wired sprinkler's input.

## Art

Sources and taps: `prop-pump.svg`, `prop-well.svg`, `prop-tap.svg`. Pipes: `assets/joints/pipe-{stub,i,l,t,x}.svg`, drawn from `pipeFit` with a `-dry` variant, `pipe-source.svg`, `pipe-valve.svg` (groups for open and closed), `pipe-valve-jack.svg` (the signal input, shown after `unlock-smart-irrigation`). Sprinklers: `prop-sprinkler.svg`, `prop-sprinkler-vert.svg`, `prop-sprinkler-large.svg`; spray: `vfx-spray.svg`, `vfx-spray-vert.svg`, `vfx-spray-large.svg`, shown only for sprinklers that poured this step ([[art/vfx]]).

## Sound

Watering a plot plays a pour while the job runs and a soak when it ends ([[systems/sound]]).

## Invariants

| id | rule | test |
|---|---|---|
| `water.fill` | refill is `SOURCE.rate`, weather on refill only; bucket fill is `SOURCE[kind].fill` at a source and `TAP_RATE` at a tap; an empty tank gives what it holds | `water.test.ts` |
| `water.pull` | `pull(sources, want)` takes from each tank in proportion to what it holds | `water.test.ts` |
| `water.bill` | `PUMP_COST_PER_L` = `PUMP_DAY_COST` ÷ one Pump's refill over a day | `water.test.ts` |
| `water.valve` | a closed valve blocks its own edge only; a bypass still waters | `e2e/water.spec.ts` |
| `water.join` | two sources on one network share it | `e2e/water.spec.ts` |
| `water.pour` | a connected sprinkler waters its growing plots; dry pipes are drawn dry | `e2e/irrigation.spec.ts` |
| `sprinkler.snap` | the slider offers 0 to `SPRINKLER_TILE_DAY` on `SPRINKLER_STEP` stops; a seat's command is snapped on arrival | `sprinkler-hud.test.ts` |
| `sprinkler.face` | a sprinkler shows the crop whose use matches its setting exactly, else none | `sprinkler-hud.test.ts` |
| `pond.water` | a growing plot beside a pond gains `POND_NEAR.perDay` × the size factor and one two steps away `POND_FAR.perDay` × the size factor, each up to its limit; empty plots and tiles farther away gain nothing | `pond-water.test.ts` |
| `pond.size` | the size factor is 2/9 at one tile, 3/9 at two, and 1 from `POND_SIZE_FULL` tiles | `pond-water.test.ts` |
| `pond.many` | a tile takes the largest litres per day and the largest limit among the ponds in reach, never their sum | `pond-water.test.ts` |
| `pond.cache` | `pondReach` is rebuilt only when a pond tile is added or removed | `pond-water.test.ts` |
| `pond.tree` | a tree takes the strongest of its tiles once, and stops at its fill multiple × `TREE_WATER_MID` | `pond-water.test.ts` |
| `pond.fill` | a bucket over a pond offers **Fill**, and a fill job adds `POND_FILL` litres per second | `pond-water.test.ts` |
| `pond.weather` | `tickPond` adds `POND_DRY` × the litres per day on a Dry day and `POND_DROUGHT` × on a Drought day; the line says **reduced by {weather} weather** only on those days | `pond-water.test.ts` |
| `pond.lens` | `pondReachTiles` lists the trees, tilled tiles and unpaved untilled tiles a pond reaches, and not infertile or paved ones; `dropUnit` grows with `perDay`; `pondLine` prints that tile's `perDay` rounded to 2 decimals | `overlay.test.ts` |

## When you change this

- A new source kind: a `SOURCE` entry, a cell kind, `World.sources()`, the refill in `gatherWater`, the fill in `fillDraw`, `pumpLiters` if it is billed, and the digest's stored litres ([[systems/water-network]], [[systems/net]]).
- A new building that uses network water: join it through its corners as taps and stills do, add a list to `Net`, and take water through `World.pullWater` so Pump litres are billed ([[systems/water-network]]).
- Sprinkler areas or targets: `aoe`, `sprinklerTargets` and its cache ([[systems/water-network]]); the **Pipes** view draws the areas.
- Hand pour targets: they come from the plant's water band in [[features/plants]] and [[features/trees]].
- Weather effects on water: [[features/weather-day]] owns rain, evaporation and the multipliers; this page owns where they apply.
- Pond numbers: `defs/pond.ts` holds the two distances, their litres per day and limits, and the size rule. Pond water reaches plots and trees only through `pondReach` and `tickPond`; a new kind of cell that should be fed adds a branch in `tickPond` and in `pondWaterOf`.

## Decisions

- A sprinkler starts at more water than any crop uses, so an untuned sprinkler overwaters on purpose.
- A pond saves bucket trips and lets some plants stand beside it and others not. The limits (1.4 L and 1.2 L) are the same for every plant; each crop's `waterMidMul` moves its green range against them, following how well the plant takes a shallow water table in real farming. Sugar cane, Tomato, Chilli, Carrot, Potato, Wheat and Soybean are green at both limits. Vanilla, Grape, Raspberry and Coffee are too wet at 1.4 L and green at 1.2 L, so they stand one tile away. Lavender is red at both. Among trees, Apple is green at both, Cherry too wet beside, Apricot red beside and Olive red beside and too wet one away. A Named variety has a narrower range and can be one step worse: Named Raspberry and Named Grape are red beside a pond.
- The pond rates, 1.5 L a day and 0.75 L a day, halve with each step, and a one-tile pond gives 2/9 of them. 2 L and 1 L a day were tried and set back: above a plant's own use the pond holds the soil at its limit for the whole growth, and a plant above its green range can then only be lowered by its own use, which the pond refills. At 1.5 L beside a pond of `POND_SIZE_FULL` tiles, every crop and tree except Sugar cane (2.2 L a day) uses no more than the pond gives. A pond cannot lift a plant to its limit when the plant uses more water than the pond gives.
- Orange beside a pond costs a plant its happiness gain from that range and nothing more; red lowers happiness and can kill the plant. Coffee and Raspberry are orange beside a pond on purpose, not red.
- Rates and limits are the largest among ponds, not the sum, so digging many one-tile ponds does not out-water one large pond.
- A tree's limit is a multiple of its water middle, because its soil holds 10 L around 5 L, and a limit of 1.4 L would sit below the happy range of Apple, Cherry and Olive.
