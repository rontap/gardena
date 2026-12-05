# Animals

Code: `defs/animals.ts` (`ANIMALS`, `FEED_VALUE`, `NAMED_FEED`, `HOUSE_PIPE_RATE`, `DRINK_SECONDS`, `OUT_GAP`, `CALL_TILES`), `sim/animal.ts` (`Animal`, `Goal`, `Step`, `Doing`), `AnimalHouse` in `building.ts`, `feature-animals/animals.ts` (`tickHouse`, `animalsSeam`, `houseSite`, `houseJob`, `doHouse`, `buyAnimal`, `penOf`, `recommended`, `animalAt`), `feature-animals/names.ts` (`ANIMAL_NAME`, `houseLook`), `Enclosure.house` in `feature-enclosure/enclosure.ts`, the pen branch of `sproutGrass` (`feature-field/field.ts`), the panel `ui/feature-animals/house.tsx`, `HouseBars`, `AnimalBars` and `animalStats` in `ui/status.tsx`, `view/chicken-art.ts` and `view/chicken-pose.ts`; see [[code-map]].
Unlocked: the rules on this page are base game. Each animal kind and its building come with their own flag: chickens with `DLC_BnB` ([[features/chickens]]).

## Purpose

An animal turns the grass, ripe plants and weeds of a fenced area, and the feed the player brings, into a product. The player builds a fence around the animal's building, keeps its feed and water stocked, and picks up what the animals lay. The animals walk, graze, eat, drink and lay through the day, go into their building at Twilight, and die of age or when they go without water or food. A happier animal lays more often, so a pen with grass to spare, feed in store and water from a pipe makes more than a crowded or empty one.

## Rules

### Animal kinds

`ANIMALS` holds one row per kind of animal. Every rule on this page reads the animal's row, so a new animal is a new row and a new building with no new rule. Each value is a preference.

| field | sets |
|---|---|
| `price` | money for one animal from the building's panel |
| `houseCap` | how many animals one building holds |
| `lifeDays`, `lifeSpread` | ends of day an animal lives: `lifeDays` − `lifeSpread` to `lifeDays` + `lifeSpread`, drawn at buying |
| `tilesPer` | walkable pen tiles per animal in the recommended count |
| `speed`, `runSpeed` | walking and running speed, tiles per second |
| `roam` | farthest a walk with no need goes, in tiles |
| `idleSeconds` | read by no rule; each standing animation sets its own length |
| `eatSeconds` | time to eat what one tile holds |
| `seekWater`, `seekFood` | water level below which the animal goes to drink, food level below which it goes to eat |
| `waterPerSec`, `foodPerSec` | level lost per second |
| `waterTol`, `foodTol` | width of the green range |
| `dayLiters` | litres one animal drinks in a day; a full water level is `dayLiters` ÷ (`waterPerSec` × `DAY_SECONDS`) litres |
| `gainSeconds`, `sadSeconds` | happiness gain and loss times |
| `laySeconds` | time per product at `HAPPY_MAX` |
| `product` | the item the animal lays |
| `waterStore`, `feedStore` | litres of water and feed level the building holds |

### Animal building

An animal building (`AnimalHouse`) keeps the animals of one kind: up to `houseCap` of them, a feed store up to `feedStore` and a water store up to `waterStore` litres. Each kind of animal has its own building, 2 × 2 tiles, with its door in the middle of its south side.

`houseSite` decides placing, on tiles where a 2 × 2 building can stand (`squareSiteOk`, [[features/build]]):

| site | result |
|---|---|
| the four tiles are not inside one fenced area ([[features/fences]]) | refused, `fence` |
| that area already holds an animal building | refused, `taken` |
| either tile in front of the door is outside that area, or not a plot, or a Pond | refused, `door` |
| otherwise | placed; `rebuild` runs, so the area records it as `Enclosure.house` |

Demolish is refused while the building holds an animal; demolishing an empty one runs `rebuild`.

### Pen

A pen is a fenced area that holds exactly one animal building (`Enclosure.house`, set by `rebuild`, [[features/fences]]). Its walkable tiles are its inside tiles whose cell is a plot other than a Pond (`isPlot`); a rock, tree, building or sensor is not walkable. Fence tiles are not inside tiles, so an animal does not stand on one.

### Buying

**Buy chicken** on the building's panel sends `Act.buyAnimal`; `buyAnimal` adds one animal for `price` while the building holds fewer than `houseCap` and the farm can pay. This is the only way an animal comes onto the farm. The animal starts inside the building, at its door, Plain (`Animal.named` false), at `HAPPY_START`, with water and food at 1 and age 0. Its name is drawn on the `animals` stream from the names no other animal in the same building has, and its life (`Animal.life`) from the whole days `lifeDays` − `lifeSpread` to `lifeDays` + `lifeSpread`, each equally likely.

The panel shows a recommended count: the pen's walkable tiles ÷ `tilesPer`, rounded down (`recommended`), 0 with no pen. It does not limit buying.

### Needs and happiness

Each animal has a water level and a food level, each from 0 to 1. Except while waiting (below), they fall by `waterPerSec` and `foodPerSec` every second, inside the building and outside it.

Each level has a range shaped like a plant's fertilizer range ([[features/plants]]): the floor is 1 − the tolerance (`waterTol`, `foodTol`); green at or above the floor, red at or below half the floor, orange between.

```
level (floor = 1 - tolerance)

 0                     floor / 2                  floor                          1
 |-------- red ------------|-------- orange --------|------------ green ------------|
```

Happiness runs from 0 to `HAPPY_MAX` and starts at `HAPPY_START` (the plant constants in `defs/crops.ts`). Every step, except while waiting:

- a range red: happiness falls by `dt` ÷ `sadSeconds`;
- neither red: each green range adds `dt` ÷ `gainSeconds`.

### Drinking and eating

Water comes from the building's water store (`fromStores`) for a water level below `seekWater`: drinking fills the level to 1 and takes what it lacks in litres, a full level being `dayLiters` ÷ (`waterPerSec` × `DAY_SECONDS`) litres, so an animal drinks `dayLiters` a day; with less in the store it takes all of it, and the level rises by that share. Feed comes from the feed store for a food level below `seekFood`: eating takes what the level lacks, or all of it.

Food also comes from the pen's ground:

| eaten | food added | the tile after |
|---|---|---|
| Grass | `FEED_VALUE.grass` | bare untilled ground |
| a ripe plant | `FEED_VALUE.fruit`, + `NAMED_FEED` when Named | an empty plot with the same soil |
| a weed | `FEED_VALUE.weed` | an empty plot with the same soil |
| an item on the ground with a feed value | its `unitFeed`, as in the feed store | one item fewer on the ground |

The items on the ground an animal eats are the ones the feed store takes: fruit of any crop at any freshness, seeds, tree seeds and Cut grass (`groundFood`).

An animal eats a thing only when its food added fits in what the food level lacks (`fits`): a level plus the food added never passes 1. A tile is eaten from its first item on the ground that fits, one item per eat; with none, from its Grass, ripe plant or weed if that fits. A hungry animal passes a thing too large for it and goes to the nearest tile holding one that fits.

Eating a tile takes `eatSeconds`; the food is added at the end if the tile still holds a thing that fits. Growing plants, dead plants, Rotten produce, trees, mushrooms and other items on the ground are not eaten.

### The building's water and feed

Each step the building pulls up to `HOUSE_PIPE_RATE` × `dt` litres, not above `waterStore`, from the water network at any corner of its tiles (`netOfCell`, [[features/water]]), through `World.pullWater`, so litres from a Pump are billed. **Fill water** with a bucket holding water pours what fits and leaves the rest in the bucket.

The feed store takes items with a feed value (`unitFeed`), in feed level units: fruit of any crop (`FEED_VALUE.fruit`), seeds and tree seeds (`FEED_VALUE.seeds`), Grass seeds (`FEED_VALUE.grassSeeds`), and Cut grass (`FEED_VALUE.grass`). A Named fruit, seed or tree seed adds `NAMED_FEED` to its value. Quality and freshness do not change the value. It takes as many items as fit whole under `feedStore` (`houseTakes`): from the hand (**Feed**) and from a vehicle at its unload spots, the tiles above its north side ([[systems/building-io]]). A Chest beside it does not feed it: `pullMachineStores` reads only machines (`isIoCell`).

### What an animal does

An animal with no steps plans a goal, first match in this order (`plan`):

1. Twilight, or waiting: walk to the entry, go in, stay inside.
2. Water below `seekWater` and water in the store: go in, drink, stay `DRINK_SECONDS`, come out.
3. Food below `seekFood`: walk to a point inside the nearest walkable pen tile holding Grass, a ripe plant, a weed or an item it eats on the ground that fits its food level, that no other animal of the building is going to, and eat it. With none, and feed in the store: go in, eat feed, stay `DRINK_SECONDS`, come out. With neither, the next rule.
4. A gardener of a seat that is in, not driving, holding an item with a feed value, within `CALL_TILES`: go to a point about 0.8 tiles from them, running when farther than 1.2 tiles, turn to them, peck or look around.
5. Lay bar at 1: sit for 2.2 seconds, then lay.
6. Otherwise, 7 times in 10: walk to a point between 0.8 tiles and `roam` away, near another animal's destination, then play one standing animation; 3 times in 10, play it where it stands.

Standing animations and their weights: peck 30, scratch 25, look around 20, preen 10, sit 10, flap 5. A scratch steps 0.1 tiles back on a walkable tile.

The steps are dropped and a goal planned again when Twilight starts or ends, when waiting starts or ends, when the target tile no longer holds food that fits, and, for a walk with no need, a call or a lay, when a gardener's call starts or stops.

**Moving.** An animal walks at `speed`, `runSpeed` when running, straight to its target when every point of the line is at least 0.2 tiles inside walkable tiles; otherwise along a shortest way over walkable tiles in eight directions, never cutting a corner, with straight stretches where the line is clear. A point it chooses is at least 0.4 tiles from every other outside animal of its building and from their destinations. It faces one of eight bearings; it turns one bearing per 0.045 seconds and does not walk while more than one bearing away from its way.

**The door.** The entry is the foot of the ramp, 0.4 tiles in front of the middle of the south side; when that point has no room, the centre of the first walkable tile around the building. An animal walks from the entry to the door and is inside; inside it is not drawn. An animal coming out appears at the door and walks to the entry.

**Sunrise.** Outside Twilight and while not waiting, an inside animal with no steps comes out, one every `OUT_GAP` seconds per building.

Inside at Twilight an animal drinks and eats from the stores whenever water is below `seekWater` or food below `seekFood`, without walking.

Random choices are drawn on the `animals` stream from the building's origin, the animal's place in the building's list, the day, the clock in milliseconds, and a salt ([[systems/rng]]).

### Laying

Each animal has a lay bar from 0 to 1. Except while waiting, it fills by happiness ÷ `HAPPY_MAX` ÷ `laySeconds` per second: one product every `laySeconds` at `HAPPY_MAX`, none at 0. At 1 an animal outside sits, then puts one `product` on the ground on its tile; one inside puts it in front of the building, where a machine with no output Chest drops (`dropSpot`, [[systems/building-io]]). The bar goes back to 0. The player takes it with **Pick up**.

### Age and death

At every end of day each animal's age rises by 1 (`animalsSeam`, [[systems/tick]]). An animal dies:

- at the end of day on which its age reaches its own life, drawn at buying;
- on the step its happiness is 0 while its water or its food is 0.

A dead animal leaves its building's list and puts one [[items/other/bones]] on the ground on its tile, or in front of the building while inside.

### Waiting

A building that is in no pen keeps its animals inside: its fence ring was opened, or fences changed so its fenced area holds a second animal building. Every animal outside walks back to the building over owned, unfenced walkable tiles and goes in. While waiting, water, food, happiness and the lay bar do not change; the age still rises at each end of day, and an animal still dies of age. The animals come out when the building is in a pen again, except at Twilight.

### Grass in a pen

While the farm holds fewer than `CHUNK` grass tiles per owned chunk, wild grass grows as [[features/weeds]] states, and a pen's tiles are drawn like any other owned tile. At that limit, the same step picks one tile at random on the `grass` stream among the pens' bare untilled tiles that are not Very hard soil, not paved and not under an item, and grows grass there; the limit does not apply to it. With no such tile nothing grows. The weather multiplier and the start-of-game ramp apply as they do to wild grass, so no grass grows in a pen on Dry and Drought days.

```
farm grass < CHUNK x owned chunks   ->  wild grass rule, any owned tile
farm grass >= CHUNK x owned chunks  ->  one bare tile inside a pen, if there is one
```

## Screen

- Build: each animal's building on the Automation shelf, group **Animals**, only with its flag. **Place {name}**, refused with **A {name} needs a closed fence around it**, **This fenced area already has a {name}** or **The {name} needs open ground in front of its door**. Demolish refused with **Cannot demolish here (holds {animals})**.
- Map: the building's prop. Each animal outside is drawn in the actor layer, sorted with the gardeners by the line they stand on; its drawn position follows the simulation by half the gap each frame and snaps to whole art pixels ([[systems/view]]).
- Hover the building: its name and **{n} of {cap} {animals}**, with **Feed** (percent) and **Water** (litres) bars; while waiting, **open fence, close it to let the {animals} out**.
- Hover a tile an animal stands on: the animal nearest the tile's centre, its name with **Happiness**, **Water** and **Food** bars (`animalAt`).
- Prompts on the building (`houseJob`): **Feed** with an item it takes, **Fill water** with a bucket holding water while the store has room, otherwise **Open {name}**.
- Panel (`HouseUi`): the building's name; **Feed** and **Water** bars of its stores; **{n} of {cap} {animals}**; **Recommended for this area: {n}**; a table with **Happiness**, **Water** and **Food** named once over their columns and one line per animal: its name, **{d} of {life} days** and the three bars, thinner than the hover bars and without percent; **Buy {animal}** with its price, greyed with **{name} full** or **Cannot afford** when refused.

## Guest

A guest can do everything on this page, buying included.

## Save and sync

Saved on the building's cell: the feed and water stores, and for each animal its kind, name, life, `named`, age, happiness, water, food, lay bar, position, bearing and whether it is inside. Goals and steps are not saved: `World.rebase` calls `forget` on every animal building, which clears them and the building's Sunrise gap, and each animal plans again. `Enclosure.house` is not saved; `rebuild` sets it. The digest carries, on the building's origin cell, its animal count and each animal's happiness, water and food.

## Art

Each kind has a building prop and Build face. The animal is drawn in code, not from an SVG: `view/chicken-art.ts` puts each frame together from parts (body, head, legs, wings) and draws the ink outline around the whole shape; `view/chicken-pose.ts` turns the animal's `Doing`, bearing and stride into a pose ([[features/chickens]], [[art/svg]]). Bones: `items/item-bones.svg`.

## Invariants

| id | rule | test |
|---|---|---|
| `animals.place` | an animal building is placed only with every tile inside one fenced area that holds no other animal building, and open ground inside that area in front of its door | none |
| `animals.demolish` | demolishing an animal building is refused while it holds an animal | none |
| `animals.buy` | buying adds one Plain animal inside the building at `HAPPY_START` with full water and food, and is refused at `houseCap` or without the money | `animals.test.ts` |
| `animals.bounds` | an animal outside its building stands only on walkable tiles of its building's pen | `animals.test.ts` |
| `animals.twilight` | at Twilight every animal goes into its building and uses its stores there; after Twilight they come out one every `OUT_GAP` seconds | none |
| `animals.needs` | water and food fall by their rates; drinking and eating from the building take only what the level lacks | none |
| `animals.happiness` | a red range lowers happiness by `dt` ÷ `sadSeconds`; with none red each green range adds `dt` ÷ `gainSeconds` | none |
| `animals.graze` | an animal eats Grass, ripe plants and weeds in its pen, leaving bare ground or an empty plot with its soil; it eats no growing plant and no tree | none |
| `animals.ground-food` | a hungry animal eats fruit, seeds, tree seeds and Cut grass on the ground in its pen, one item per eat, at their `unitFeed`; it eats no other item | `animals.test.ts` |
| `animals.fits` | an animal eats a thing only when the food it adds fits in what its food level lacks, so the level never passes 1; a hungry animal passes a nearer thing that does not fit for one that does | `animals.test.ts` |
| `animals.feed` | the building takes fruit, seeds, tree seeds, Grass seeds and Cut grass at their `unitFeed`, a Named one with `NAMED_FEED` added, only as many as fit whole under `feedStore` | none |
| `animals.water` | the building takes up to `HOUSE_PIPE_RATE` litres a second through `pullWater` from a network at a corner of its tiles; **Fill water** pours what fits | none |
| `animals.lay` | the lay bar fills by happiness ÷ `HAPPY_MAX` ÷ `laySeconds`; at 1 the product goes on the animal's tile, or in front of the building while inside | `animals.test.ts` |
| `animals.life` | a bought animal's life is a whole number of days from `lifeDays` − `lifeSpread` to `lifeDays` + `lifeSpread`, and the save keeps it | `animals.test.ts` |
| `animals.die` | an animal dies at the end of day its age reaches its life, or when its happiness is 0 while its water or food is 0, and leaves one Bones | none |
| `animals.wait` | in no pen, the animals go inside; water, food, happiness and the lay bar hold while the age still rises; they come out when the building is in a pen again | none |
| `animals.pen-grass` | below the farm's grass limit grass grows as wild grass; at the limit one bare tile inside a pen grows grass on the same step, and no tile outside a pen does | none |
| `animals.save` | stores and every animal's saved fields load back as saved | `animals.test.ts` |

## When you change this

- A new animal: a row in `ANIMALS`, a building class extending `AnimalHouse` with its cell kind, its SKU behind its flag, its product item, its names in `ANIMAL_NAME`, and its drawing; the cell kind is matched by name in `houseSite`, `houses` and the prompt, panel and save branches.
- What an animal eats on the ground or takes as feed: the eaten table, `unitFeed` and `FEED_VALUE`; the Compost box and the Furnace take some of the same items ([[features/machines]]).
- Fenced areas: [[features/fences]] owns `rebuild` and `Enclosure.house`.
- Wild grass: [[features/weeds]] owns the rule; the pen pick uses the same tile test (`grassSpot`).
- Anything an animal decides: draw it on the `animals` stream, never `Math.random`; every multiplayer copy runs the same steps.

## Decisions

- One animal building per pen, so a pen's grass, feed and water belong to one building's animals.
- Animals wait inside when their fence opens, so a fence change does not lose an animal.
- Pen grass passes the farm's grass limit only once that limit is reached, so a farm below it grows grass with no change from animals.
- The building runs its animals in its own `tick`, so `World` holds no animal list.
- Animals go in and out through one door, so placing needs open ground in front of it.
- Animals are drawn from parts in code, so the head can hold still while the body walks and turn on its own without a drawing per combination.
