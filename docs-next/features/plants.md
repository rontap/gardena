# Plants

Code: `feature-field/`, `plant.ts`, `soil.ts`, `modifiers.ts`, `defs/crops.ts`, `defs/varieties.ts`; see [[code-map]].
Unlocked: carrot and potato seed packs from the start; other seed packs through [[features/research]] (the `unlock` of each `pack-*` SKU in `defs/research.ts`).

## Purpose

The player sows seeds on plots, keeps each plot's water and fertilizer inside the crop's range, and harvests fruit to sell or process. How well a plant is kept while it grows sets the quality of its fruit, and a high-quality harvest can turn a plant into a better variety of its crop. A plant kept badly grows slower, loses happiness and dies. Fruit loses freshness from the moment it ripens.

This page covers annual crops. Trees: [[features/trees]]. Sown grass: [[features/weeds]].

## Rules

### Crops

`CROPS` in `defs/crops.ts` defines every crop: class (`root`, `grain`, `fruit`), `growSeconds`, `waterUsePerSec`, `waterTolerance`, `waterMidMul`, `fertTolerance`, `fertUseMul`, `weedDropPerDay`, `sale`, `seed` price and `rotSeconds`. Annual crops are `PLANT_CROPS` in `ids.ts`; trees share the `CROPS` table.

Three fields carry a rule that most crops leave at its neutral value. Each is base-game logic that any crop, in any DLC, can set:

- `waterMidMul` scales the plot's water middle (below). Each crop sets its own; most are 1. Where a crop's green range sits decides whether the limits a pond gives suit it ([[features/water]]).
- `fertUseMul` below 0 makes the crop give fertilizer instead of using it (below). Soybean has it.
- `weedDropPerDay` above 0 lowers the plot's `weedChance` while the crop grows (below). Every crop has 0 except Coffee.

### Plot soil

A plot's `Soil` holds `water` (0 to `SOIL_WATER_MAX` litres), `fertilizer` (0 to `FERT_PLOT_MAX`) and `weedChance`. Tilling sets water to `SOIL_TILL_WATER` and fertilizer to the ground quality at that tile (`goodness`). The same `Soil` stays on the plot through planting, growth, harvest, death and rot, so a harvest leaves the next crop the water and fertilizer that were left.

Mining Very hard soil with a pickaxe leaves Infertile soil (`kind: 'infertile'`): no `Soil`, a shovel cannot till it, and seeds have no prompt. **Pour extract** with Extract or Infused Extract uses `EXTRACT_SOIL_LITERS` L and replaces the tile with untilled soft ground, hardness 0, bare cover. A bag with less than `EXTRACT_SOIL_LITERS` L, or any other item, is refused. Infused Extract has no extra effect here: the tile has no `Soil`. The tile is drawn with `tile-infertile` over the meadow ([[art/variants]]).

### Water and fertilizer ranges

Each plant has a water range and a fertilizer range, each shown as green, orange or red.

Water: the plant's water middle is the plot's `waterMid` × the crop's `waterMidMul` (`Soil.mid`). `d` is the distance between the plot's water and that middle. Green when `d` ≤ the plant's water tolerance; red when `d` ≥ (middle + tolerance) ÷ 2; orange between. When (middle + tolerance) ÷ 2 is not above the tolerance, there is no orange: red begins where green ends. Above the middle the plot counts as too wet (`Soil.drowning`); below, as too dry. The diagram below is for `waterMidMul` 1, with `SOIL_WATER_MID` as the middle.

```
water in the plot (tol = the plant's water tolerance, r = (SOIL_WATER_MID + tol) / 2)

 0                                  SOIL_WATER_MID                              SOIL_WATER_MAX
 |----- red -----|-- orange --|------ green ------|------ green ------|-- orange --|----- red -----|
               mid-r        mid-tol              mid              mid+tol        mid+r
 <-------------------- too dry --------------------|-------------------- too wet ------------------>
```

Fertilizer: the floor is `FERT_PLOT_MAX` − the plant's fertilizer tolerance. Green at or above the floor; red at or below half the floor; orange between.

```
fertilizer in the plot (floor = FERT_PLOT_MAX - the plant's fertilizer tolerance)

 0                     floor / 2                  floor                     FERT_PLOT_MAX
 |-------- red ------------|-------- orange --------|---------- green -----------|
```

A range can be wider than the scale; then that colour never shows on that side.

A growing plant uses `waterUsePerSec` litres of water per second and `PLANT_FERT_PER_SEC` × `fertUseMul` fertilizer per second. A ripe plant uses neither. A pond within two tiles of a growing plant's plot adds water to the plot ([[features/water]]).

A crop with a negative `fertUseMul` gives fertilizer at that rate instead: `Soil.starve` adds the amount and stops at the plot's `fertMax`. The difficulty and skill multipliers on fertilizer use apply to the given amount as well. The next crop on the plot starts with the fertilizer that was added.

### Weed resistance from a crop

While a plant grows, its plot's `weedChance` falls by `weedDropPerDay` a day (`weedDropPerSec` in `Stats`), not below `WEED_SPRAYED`. Growing plots do not recover (`recovers`), so the fall stays until the plant ripens; from then the plot recovers at 0.15 a day like any other ([[features/weeds]]). A crop with `weedDropPerDay` 0 leaves `weedChance` as it is.

### Happiness

Each growing plant has happiness from 0 to `HAPPY_MAX`, starting at `HAPPY_START`. Every step:

- fertilizer red: happiness falls by `dt` ÷ `HAPPY_STARVE_SECONDS`;
- water red: happiness falls by `dt` ÷ `HAPPY_DROWN_SECONDS` when too wet, or `dt` ÷ `HAPPY_WILT_SECONDS` when too dry;
- neither red: each green range adds `dt` ÷ `HAPPY_GAIN_SECONDS`.

When happiness reaches 0 while a range is red, the plant dies. Too wet: the plot becomes Rotten produce. Too dry or no fertilizer: the plot becomes a dead plant. The day's death count increases.

### Growth

Growth goes from 0 to 1 over the plant's grow time. Each red range multiplies growth speed by `STUNT` (both red: `STUNT` × `STUNT`). The sprite shows the `sprout` group below 33% growth and the `grow` group after.

A Named plant whose `NAMED` entry has `neighbour: true` needs a neighbour to grow (`needsNeighbour`): a Plain plant of the same crop within `NEIGHBOUR_REACH` tiles that is growing and has no red range, or a grown Plain tree of that species. Without one, growth stops; water, fertilizer, happiness and death continue.

### Extract

**Pour extract** with an Extract or Infused Extract bag ([[items/produce/extract]]) on a growing plant that has not had Extract (`Plant.boosted` false) takes `EXTRACT_WORK` seconds, uses `EXTRACT_POUR` L, sets `boosted`, and sets `Plant.boost` to the bag's seconds. While `boost` is above 0, growth gains extra, and `boost` falls by `dt`:

```
extra growth per second   EXTRACT_GROWTH ÷ EXTRACT_SECONDS
                          × STUNT for each red range; 0 while a needed neighbour is missing
for                       EXTRACT_SECONDS           Extract
                          EXTRACT_INFUSED_SECONDS   Infused Extract
```

The extra is a share of the whole growth bar, the same for every crop, variety and `growSpeed` modifier, so it adds the same amount at any point of growth. Extract adds at most `EXTRACT_GROWTH`, and Infused Extract `EXTRACT_GROWTH` × `EXTRACT_INFUSED_SECONDS` ÷ `EXTRACT_SECONDS`. At ripening `boost` becomes 0 and the rest is lost. A plant takes Extract once: once `boosted` is set there is no prompt and nothing is used.

### Ripening and quality

At growth 1 the plant becomes ripe, freshness is set to 1, and quality is fixed:

quality = seed quality + happiness gain + Expert skill gain, clamped to 0–1.

- Happiness gain: `QUALITY_STEP` at `HAPPY_MAX`, 0 at `HAPPY_START`, −`QUALITY_STEP` at 0 happiness, linear between.
- Expert skill gain: `EXPERT_QUALITY` × skill rank × happiness, only when the player owns the Expert that covers the crop (`expertGain`, [[features/family]]).

### Variety

A plant, tree, seed, fruit or graft is Plain or Named (`named: boolean`). A crop has a Named variety when `NAMED` has an entry for it (`hasNamed`); nine crops do. The entry gives the Named variety a purpose — fresh (`produce`), preserving (`processed`: jam machine and mill) or alcohol (`alcohol`: still and barrel) — and whether it needs a neighbour.

After quality is fixed, a Plain plant of a crop with a Named variety rolls once to turn Named (`canTurnNamed`):

chance = quality² × `MAX_QUALITY_VAR_IMPACT` + `CROSSBREED_VAR_BONUS` (with a growing or ripe Named plant of the same crop within `CROSSBREED_REACH`) + `FAMILIARITY_VAR_BONUS` × the crop's familiarity ([[features/machines]], research station).

With `DLC_BnB` on, the `CROSSBREED_VAR_BONUS` term is left out and `HIVE_VAR_BONUS` is added instead when a Beehive stands within `HIVE_REACH` of the plant ([[features/bees]]).

On success the plant becomes Named and its quality becomes 0. Named plants and crops with no Named variety do not roll.

A Named plant's stats: grow time × `NAMED_GROW`, water and fertilizer tolerances × `NAMED_TOL` (not below `TOL_MIN`), rot time × `NAMED_ROT`. `purposeMul(crop, named, path)` is `NAMED_SALE` on the Named variety's own purpose and 1 on the other two, so off its purpose it sells at the Plain price; Plain is × 1.

### Stats

`statsOf(crop, named, quality, modifiers)` returns a plant's current numbers. Sale price: `sale` × `qualityMul(quality)` (1 at quality 0, `QUALITY_TOP` at 1) × fresh-purpose multiplier × skill sale multipliers × the crop's `saleMul`. Grow time is divided by the product of `growSpeed` modifiers; water use is multiplied by the `waterUseMul` modifiers. Modifiers come from research and skills and apply to all crops or to one crop.

### Freshness and rot

A ripe plant loses freshness at 1 ÷ `rotSeconds` per second, slowed by the `jam` skill below half freshness. At 0 the plot becomes Rotten produce. Harvested fruit keeps losing freshness ([[systems/tick]], `tickFreshness`). Fruit sells at full price above `FRESH_FULL` freshness and proportionally less below ([[features/market]]).

### Player actions

| action | needs | effect |
|---|---|---|
| **Plant {crop}** | seeds of that crop, empty plot | a growing plant with the seed's variety and quality |
| **Water** | bucket with water | adds water up to the top of the plant's green range (its water middle + tolerance, `pourTarget`); an empty plot up to `SOIL_WATER_MID`; uses only the difference |
| **Fertilize** | fertilizer or compost bag | fills the plot to `FERT_PLOT_MAX`; uses only the difference |
| **Tend** | `tending` skill, empty hand, growing plant not yet tended | happiness + 0.1, once per plant |
| **Pour extract** | Extract or Infused Extract bag, growing plant that has not had Extract | extra growth for the bag's seconds (Extract, above); uses `EXTRACT_POUR` L, once per plant |
| **Harvest** | ripe plot; empty hand, or the same crop and variety in hand with room in the stack | one fruit into the hand with the plant's quality and freshness; plot becomes empty |
| **Dig up plant** | shovel, growing plant | one seed of that crop, variety and quality drops; plot becomes empty ([[items/other/shovel]]) |
| **Dig out dead plant** / pick up | shovel, or empty hand | removes a dead plant or Rotten produce; picking up gives the item |
| graft | graft of the same crop, growing Plain plant | the plant takes the graft's variety and quality ([[features/trees]]) |

The Harvester trailer also harvests plots ([[features/vehicles]]).

## Screen

- Hover on a growing or ripe plant: **{Crop} ({Variety})**. With plant details on: **Happiness {n}%**, **Water {stored} of {mid} - {word}**, **Fertilizer {n}% - {word}**. Current water words: happy, thirsty, too wet, wilting, drowning. Current fertilizer words: fertilized, needs fertilizer, starving for fertilizer. [[name-map]] lists the replacements.
- A neighbour-needing plant without a neighbour: **Needs another Plain {name} nearby.**
- Inspect bars: growing plot — Growth, Happiness, Water, Fertilizer, and **Weed resistance** when the crop has `weedDropPerDay` above 0; ripe plot and fruit — Quality, Freshness. The Water bar's green segment and the hover's **{mid}** follow the crop's water middle. While a pond is adding water to the plot, the Water bar shows the slow sweep, and **Placed next to a Pond, passively getting {n}L of water each day.** follows the bars. While a crop adds fertilizer (negative `fertUseMul`, plot below `fertMax`) its Fertilizer bar shows the slow sweep, and while a crop lowers `weedChance` (above `WEED_SPRAYED`) its Weed resistance bar does ([[shell]]).
- Command Center, red ranges only: **{crop} is wilting**, **{crop} is drowning**, **{crop} is starving for fertilizer**; **{crop} is losing freshness** below `FRESH_FULL`; **Dead plant**; **Rotten produce**.
- Prompts: **Plant {name}**, **Water**, **Fertilize**, **Tend**, **Pour extract**, **Harvest**, **Dig up plant**, **Dig out dead plant**.
- todo-almanac

## Guest

A guest can do every action on this page.

## Save and sync

Saved per plot: soil (water, fertilizer, weed chance) and plant (crop, variety, quality, growth, freshness, happiness, tended, `boost`, `boosted`). The digest carries each plant's crop, variety, quality, growth and happiness, and each plot's water and fertilizer.

## Art

`src/assets/crops/crop-{crop}.svg`: groups `sprout`, `grow`, `dead`, and one ripe group per variety of that crop (`ripe`, and `ripe-named` when the crop has a Named variety). `crop-rotten.svg` for Rotten produce. Fruit items: `src/assets/fruits/`.

## Sound

Digging with a shovel plays a dig on every stretch of work and a turn of soil at the end; watering plays a pour and a soak; pouring Extract plays the pour; fertilizing plays a bag pour; harvesting plays leaves and the fruit coming off ([[systems/sound]]).

## Invariants

| id             | rule                                                                                                                                | test             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `plants.drink` | a growing plant uses its crop's water and fertilizer from the plot's soil                                                           | `crop-rules.test.ts` |
| `plants.extract` | Extract adds `EXTRACT_GROWTH` ÷ `EXTRACT_SECONDS` growth per second for the bag's seconds, × `STUNT` per red range, none without a needed neighbour; ripening ends it; once per plant, and a second pour shows no prompt and uses nothing | `extract.test.ts` |
| `plants.extract-soil` | `EXTRACT_SOIL_LITERS` L of Extract or Infused Extract on Infertile soil makes untilled soft ground, hardness 0, bare; less than that, or any other item, is refused | `extract.test.ts` |
| `quality.ripen` | quality is fixed at ripening from seed quality, happiness and the crop's Expert; bought seed at `HAPPY_START` stays at quality 0; tree fruit drops at quality 0 | `variety.test.ts` |
| `quality.carry` | seed from the Grinder takes the fruit's quality; a graft gives its target the graft's quality | `variety.test.ts` |
| `quality.sale` | fruit sale is `sale` × `qualityMul(quality)` × `purposeMul(crop, named, 'produce')` × skill sale multipliers; `qualityMul(0)` is 1 | `varieties.test.ts` |
| `variety.identity` | every plant, tree, seed, fruit and graft is Plain or Named; Plain is valid on every crop, Named only on a crop with a `NAMED` entry; it is set at planting and changes only by a graft or the ripening roll | `varieties.test.ts` |
| `variety.purpose` | each Named variety has one purpose; `purposeMul` pays `NAMED_SALE` on it and 1 on the other two, and Plain pays 1 | `varieties.test.ts` |
| `variety.named` | only a Plain plant of a crop with a Named variety rolls to turn Named; the roll's chance is the formula under **Variety** and nothing else | `varieties.test.ts` |
| `plants.variety-roll` | the roll runs at ripening and reads the crop's familiarity from the farm; on success the ripe plot holds a Named plant at quality 0 | `variety.test.ts` |
| `variety.neighbour` | a Named plant or tree whose `NAMED` entry needs a neighbour, with no Plain neighbour within `NEIGHBOUR_REACH`, does not advance toward fruit, while water, fertilizer, happiness and death go on; a Named plant, a ripe plant and a plant with a red range are not neighbours | `variety.test.ts` |
| `graft.attach` | a graft of the same crop gives a growing Plain plant, a Plain sapling or a Plain stump its variety and quality; ripe and empty plots, other crops and Named targets are refused; the last graft leaves the hand empty | `graft.test.ts`, `machine.test.ts` |
| `plants.annual` | the annual crops are `ANNUAL_IDS`; grass is among them but grows as sown grass, never as a plant; olive is a tree; a tree seed on a tilled plot does nothing | `crop-rules.test.ts` |
| `plants.packs` | crop numbers come from `CROPS`; a seed pack is `pack-{crop}` for every annual but vanilla, and gives Plain seeds; there is no pack for vanilla or any tree | `crop-rules.test.ts` |
| `plants.fert-give` | a growing crop with a negative `fertUseMul` adds fertilizer at that rate and stops at `fertMax`; other crops use it | `crop-rules.test.ts` |
| `plants.water-mid` | a crop's water middle is `waterMid` × `waterMidMul`; the range, the drowning test and the bucket target all follow it, and each crop has its own `waterMidMul` | `crop-rules.test.ts` |
| `plants.weed-drop` | a growing crop lowers its plot's `weedChance` by `weedDropPerDay` a day, not below `WEED_SPRAYED`; other crops leave it | `crop-rules.test.ts` |
| `plants.bnb-crops` | Lavender's seed pack is sold in the base game after `unlock-lavender`; Soybean's and Coffee's packs are not shown or open, and their contract goods are off, without `DLC_BnB`, though the researches that would open them still run | `crop-rules.test.ts` |
| `soil.hardness` | untilled ground carries a hardness from 0 to 1 that matches its ground band; generation writes 1 − `goodness`, clearing a rock or a tree writes 0; shovel time is work seconds × (1 + `DIG_HARD_SPAN` × hardness) | `soil.test.ts` |
| —              | two plots ripening on the same day roll on different stream values                                                                  | `rng.test.ts` |
| —              | a picked fruit keeps losing freshness in the hand, house, chest, ground, Quad and Harvester trailer; freezers slow it               | `crop-rules.test.ts` |
| —              | harvest merges only into the same crop and variety; a full hand keeps the fruit on the plant                                        | `inventory.test.ts` |

## When you change this

- Crop numbers: [[features/market]] (sale), [[features/contracts]] (order sizes use expected daily output), [[features/machines]] (inputs).
- A new crop: [[howto/add-crop]]; art groups per variety; a `NAMED` entry; research unlock; Seed silo pack ([[features/inventory]]).
- A new crop rule: put it in `CropDef` and `Stats` for every crop with the neutral value, so a later DLC crop can use it too; the DLC adds only the crop's items (pack, goods, Almanac page), not the rule ([[howto/add-crop]]).
- Happiness or range rules: [[features/trees]] uses the same functions with its own constants; [[features/sensors]] water and fertilizer sensors read the same ranges; the Command Center rows ([[shell]]).
- Plot soil: [[features/weeds]] and [[features/water]] write to the same `Soil`.
