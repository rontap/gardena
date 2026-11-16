# Animals

Code: `defs/animals.ts` (`ANIMALS`, `FEED_VALUE`, `HOUSE_PIPE_RATE`), `sim/animal.ts` (`Animal`), `AnimalHouse` in `building.ts`, `feature-animals/animals.ts` (`tickAnimals`, `animalsSeam`), `Enclosure.house` in `feature-enclosure/enclosure.ts`, the pen pick in `sproutGrass` (`feature-field/field.ts`), the building panel `ui/feature-animals/house.tsx`; see [[code-map]].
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
| `lifeDays` | ends of day an animal lives |
| `tilesPer` | walkable pen tiles per animal in the recommended count |
| `speed` | walking speed, tiles per second |
| `roam` | how far, in tiles, a walk with no need goes |
| `idleSeconds` | how long an animal stands after such a walk |
| `eatSeconds` | time to eat what one tile holds |
| `seek` | water or food level below which the animal goes to drink or eat |
| `waterPerSec`, `foodPerSec` | level lost per second |
| `waterTol`, `foodTol` | width of the green range |
| `drinkLiters` | litres taken from the building for a full water level |
| `gainSeconds`, `sadSeconds` | happiness gain and loss times |
| `laySeconds` | time per product at `HAPPY_MAX` |
| `product` | the item the animal lays |
| `waterStore`, `feedStore` | litres of water and feed the building holds |

### Animal building

An animal building (`AnimalHouse`) keeps the animals of one kind: up to `houseCap` of them, a feed store up to `feedStore` and a water store up to `waterStore` litres. Each kind of animal has its own building.

It is placed only where every tile of its footprint is inside one fenced area ([[features/fences]]) that holds no other animal building, on tiles where any building of its size can stand ([[features/build]]). Anywhere else placing is refused. Demolish is refused while the building holds an animal.

### Pen

A pen is a fenced area that holds exactly one animal building (`Enclosure.house`, set by `rebuild`, [[features/fences]]). Its walkable tiles are its inside tiles that hold no rock, tree or building. Fence tiles are not inside tiles, so an animal does not stand on one.

### Buying

The building's panel buys one animal for `price` while the building holds fewer than `houseCap` and the farm can pay. This is the only way an animal comes onto the farm. The animal starts inside the building, Plain (`Animal.named` false), at `HAPPY_START`, with water and food at 1 and age 0.

The panel shows a recommended count: the pen's walkable tiles ÷ `tilesPer`, rounded down. It does not limit buying.

### Needs and happiness

Each animal has a water level and a food level, each from 0 to 1. Except while waiting (below), they fall by `waterPerSec` and `foodPerSec` every second, inside the building and outside it.

Each level has a range shaped like a plant's fertilizer range ([[features/plants]]): the floor is 1 − the tolerance (`waterTol`, `foodTol`); green at or above the floor, red at or below half the floor, orange between.

```
level (floor = 1 - tolerance)

 0                     floor / 2                  floor                          1
 |-------- red ------------|-------- orange --------|------------ green ------------|
```

Happiness runs from 0 to `HAPPY_MAX` and starts at `HAPPY_START`. Every step, except while waiting:

- a range red: happiness falls by `dt` ÷ `sadSeconds`;
- neither red: each green range adds `dt` ÷ `gainSeconds`.

### Drinking and eating

Water comes only from the building. Drinking fills the water level to 1 and takes (1 − level) × `drinkLiters` litres from the water store; with less in the store it takes all of it, and the level rises by that share.

Food comes from the pen's ground and from the building's feed store:

| eaten | food added | the tile after |
|---|---|---|
| Grass | `FEED_VALUE.grass` | bare untilled ground |
| a ripe plant | `FEED_VALUE.fruit` | an empty plot with the same soil |
| a weed | `FEED_VALUE.weed` | an empty plot with the same soil and weed chance |
| feed in the building | what the level lacks, taken from the feed store | — |

Eating a tile takes `eatSeconds`; the food is added at the end if the tile still holds it. Food above 1 is lost. Growing plants, dead plants, Rotten produce, trees, mushrooms and items on the ground are not eaten.

### The building's water and feed

The building joins a water network at any corner of any tile it covers, as a Tap does ([[features/water]]). Each step it takes up to `HOUSE_PIPE_RATE` × `dt` litres, not above `waterStore`, through `World.pullWater`, so litres from a Pump are billed. **Fill water** with a bucket pours what fits and leaves the rest in the bucket.

The feed store takes any item with a `FEED_VALUE`: fruit of any crop (`fruit`), seeds and tree seeds (`seeds`), and Cut grass (`grass`). Quality, freshness and variety do not change the value. It takes as many items as fit whole under `feedStore`: from the hand (**Feed**), from a Chest on its input side, and from a vehicle at its unload spots ([[systems/building-io]]).

### What an animal does

An animal with no goal picks one, first match in this order:

1. Twilight, or waiting: go into the building.
2. Water below `seek`: go to the building and drink.
3. Food below `seek`: go to the nearest walkable pen tile with grass, a ripe plant or a weed that no other animal of the building is going to, and eat it; with none, go to the building and eat feed; with no feed either, take goal 4.
4. Walk to a random walkable tile within `roam`, then stand for `idleSeconds`.

It walks at `speed` along a shortest way over the pen's walkable tiles, in eight directions, and goes in or out of the building from any walkable tile beside it. The goal is dropped and a new one picked when Twilight starts, when waiting starts, and when the target tile no longer holds food. Random choices use the `animals` stream ([[systems/rng]]).

Inside the building at Twilight an animal drinks and eats from the stores whenever a level is below `seek`, without walking. At Sunrise every animal comes out.

### Laying

Each animal has a lay bar from 0 to 1. Except while waiting, it fills by happiness ÷ `HAPPY_MAX` ÷ `laySeconds` per second: one product every `laySeconds` at `HAPPY_MAX`, none at 0. At 1 the animal puts one `product` on the ground on its tile, or, while inside, in front of the building as a machine with no output Chest does (`dropSpot`, [[systems/building-io]]); the bar goes back to 0. The player takes it with **Pick up**.

### Age and death

At every end of day each animal's age rises by 1 (`animalsSeam`, [[systems/tick]]). An animal dies:

- at the end of day on which its age reaches `lifeDays`;
- on the step its happiness is 0 while its water or its food is 0.

A dead animal leaves its building's list and puts one [[items/other/bones]] on the ground on its tile, or in front of the building while inside.

### Waiting

A building that is in no pen keeps its animals inside: its fence ring was opened, or fences changed so its fenced area holds a second animal building. Every animal outside walks back to the building over owned walkable tiles and goes in. While waiting, water, food, happiness and the lay bar do not change; the age still rises at each end of day, and an animal still dies of age. The animals come out when the building is in a pen again, except at Twilight.

### Grass in a pen

While the farm holds fewer than `CHUNK` grass tiles per owned chunk, wild grass grows as [[features/weeds]] states, and a pen's tiles are drawn like any other owned tile. At that limit, the same step picks one tile at random on the `grass` stream among the pens' bare untilled tiles that are not Very hard soil, not paved and not under an item, and grows grass there; the limit does not apply to it. With no such tile nothing grows. The weather multiplier and the start-of-game ramp apply as they do to wild grass, so no grass grows in a pen on Dry and Drought days.

```
farm grass < CHUNK x owned chunks   ->  wild grass rule, any owned tile
farm grass >= CHUNK x owned chunks  ->  one bare tile inside a pen, if there is one
```

## Screen

- Build: each animal's building on the Automation shelf, group **Animals**, only with its flag. **Place {name}**, refused with **A {name} needs a closed fence around it** or **This fenced area already has a {name}**. Demolish refused with **Cannot demolish here (holds {animals})**.
- Map: each animal drawn at its position while outside; none drawn while inside.
- Hover an animal: its name, with **Happiness**, **Water** and **Food** bars.
- Hover the building: its name, **{n} of {cap} {animals}**, **Feed** and **Water** bars; while waiting, **open fence, close it to let the {animals} out**.
- Prompts on the building: **Feed** with a feed item in hand, **Fill water** with a bucket holding water, **Open {name}** with an empty hand.
- Panel: the building's name; **Feed** and **Water** bars of its stores; **{n} of {cap} {animals}**; **Recommended for this area: {n}**; one row per animal with its name, **Happiness**, **Water** and **Food** bars and **{d} of {life} days**; **Buy {animal}** with its price, greyed with **{name} full** or **Cannot afford** when refused.

## Guest

A guest can do everything on this page, buying included.

## Save and sync

Saved on the building's cell: the feed and water stores, and for each animal its kind, name, `named`, age, happiness, water, food, lay bar, position and whether it is inside. Goals are not saved: `rebase` clears them and each animal picks a new one. `Enclosure.house` is not saved; `rebuild` sets it. The digest carries each building's animal count and each animal's happiness, water and food.

## Art

Each kind has a building prop and Build face, and an animal sprite in `src/assets/animals/` with groups `stand`, `walk` and `eat`. Animals are drawn in their own map layer ([[systems/view]]). Bones: `items/item-bones.svg`.

## Invariants

| id | rule | test |
|---|---|---|
| `animals.place` | an animal building is placed only with every tile inside one fenced area that holds no other animal building | `animals.test.ts` |
| `animals.demolish` | demolishing an animal building is refused while it holds an animal | `animals.test.ts` |
| `animals.buy` | buying adds one Plain animal inside the building at `HAPPY_START` with full water and food, and is refused at `houseCap` or without the money | `animals.test.ts` |
| `animals.bounds` | an animal outside its building stands only on walkable tiles of its building's pen | `animals.test.ts` |
| `animals.twilight` | at Twilight every animal goes into its building and uses its stores there; at Sunrise it comes out | `animals.test.ts` |
| `animals.needs` | water and food fall by their rates; drinking and eating from the building take only what the level lacks | `animals.test.ts` |
| `animals.happiness` | a red range lowers happiness by `dt` ÷ `sadSeconds`; with none red each green range adds `dt` ÷ `gainSeconds` | `animals.test.ts` |
| `animals.graze` | an animal eats Grass, ripe plants and weeds in its pen, leaving bare ground or an empty plot with its soil; it eats no growing plant and no tree | `animals.test.ts` |
| `animals.feed` | the building takes fruit, seeds, tree seeds and Cut grass at their `FEED_VALUE`, only as many as fit whole under `feedStore` | `animals.test.ts` |
| `animals.water` | the building joins a water network like a Tap and takes up to `HOUSE_PIPE_RATE` litres a second through `pullWater`; **Fill water** pours what fits | `animals.test.ts` |
| `animals.lay` | the lay bar fills by happiness ÷ `HAPPY_MAX` ÷ `laySeconds`; at 1 the product goes on the animal's tile, or in front of the building while inside | `animals.test.ts` |
| `animals.die` | an animal dies at the end of day its age reaches `lifeDays`, or when its happiness is 0 while its water or food is 0, and leaves one Bones | `animals.test.ts` |
| `animals.wait` | in no pen, the animals go inside; water, food, happiness and the lay bar hold while the age still rises; they come out when the building is in a pen again | `animals.test.ts` |
| `animals.pen-grass` | below the farm's grass limit grass grows as wild grass; at the limit one bare tile inside a pen grows grass on the same step, and no tile outside a pen does | `animals.test.ts` |
| `animals.save` | stores and every animal's fields load back as saved | `animals.test.ts` |

## When you change this

- A new animal: a row in `ANIMALS`, a building class extending `AnimalHouse`, its SKU behind its flag, its product item and its sprite; no rule on this page changes.
- What an animal eats on the ground or takes as feed: the eaten table and `FEED_VALUE`; the Compost box and the Furnace take some of the same items ([[features/machines]]).
- Fenced areas: [[features/fences]] owns `rebuild` and `Enclosure.house`.
- Wild grass: [[features/weeds]] owns the rule; the pen pick uses the same tile test.

## Decisions

- One animal building per pen, so a pen's grass, feed and water belong to one building's animals.
- Animals wait inside when their fence opens, so a fence change does not lose an animal.
- Pen grass passes the farm's grass limit only once that limit is reached, so a farm below it grows grass with no change from animals.
