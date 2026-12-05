# Burrow

Code: `feature-burrow/` (`mintStart`, `mintSeam`, `extractBurrow`, `digBurrow`, `entryAt`, `toolItem`, `seedPool`, `treePool`), the daily chance (`burrowDayChance`), the table `BURROW_ENTRIES` and its total `BURROW_WEIGHT` in `defs/burrow.ts`, the cover on `plot.ts`, the Almanac card in `ui/feature-almanac/concepts.tsx`; see [[code-map]].
Unlocked: from the start.

## Purpose

A burrow is a hole in untilled ground. Digging it with a shovel gives one find: seeds, tree seeds, a tool, a Pulled weed, Bones, money, a Fly agaric or a Truffle, a token, a skill point, or an expansion permit. Burrows appear on the farm's land at the end of most days, more often on the starting chunk than on chunks added later, so they are a small, steady source of items the player does not buy. The find is drawn at random from one table of weighted entries; where the burrow is and when it is dug do not change the chances.

## Rules

### Where burrows appear

A burrow is untilled cover, `{ kind: 'burrow' }`, on a tile with the same `ground` and `hardness` as before. It holds no item until it is dug.

**New game.** Generating chunk (0, 0) places `BURROW_START_N` burrows on tiles more than `BURROW_START_R` tiles from the house door. A tile qualifies when it is untilled, not very hard, and not reserved (`isReserved`). The tiles are picked from that list without repeats.

**Each day.** At the end of each day (`mintSeam`, [[systems/tick]]), each owned chunk draws once against `burrowDayChance`: `BURROW_DAY_CHANCE` + `BURROW_DAY_MYCOLOGIST` × the farm's `mycologist` rank ([[features/family]]), with the `start` values for chunk (0, 0) and the `other` values for every other chunk.

| chunk | rank 0 | I | II | III |
|---|---|---|---|---|
| (0, 0), `start` | 66% | 69% | 72% | 75% |
| every other, `other` | 33% | 44% | 55% | 66% |

The rank changes only this chance, not the find. On a hit, one burrow appears on one tile of that chunk that is:

- untilled and not very hard;
- bare or grass (the grass is removed);
- not reserved, not paved, and without an item on the ground.

A chunk with no such tile gets nothing that day. There is no distance limit from the door, no limit on burrows per chunk, and a burrow that is not dug stays. A newly bought chunk gets no burrows when it is bought; its first come from the daily draw.

### Digging

With any shovel in hand, the prompt on a burrow is **Dig** (`{ act: 'shovel'; at }`). The dig takes the shovel's work seconds × `BURROW_MUL`; the ground's hardness does not change it. It uses one shovel use, on hard ground too, and a shovel at 0 uses leaves the hand.

When the dig completes:

1. The find is drawn (Finds below).
2. The tile becomes bare untilled ground with the same `ground` and `hardness`; it is not tilled.
3. An item drops on the first neighbouring plot tile inside the owned land (`nearSite`), or on the dug tile when there is none. An expansion permit, a skill point and a token do not drop: they are added to the farm.

With a pickaxe in hand the hover line is **Burrow** and nothing happens.

A burrow is not solid; the gardener walks across it. Placing a building, paving, a fence or a tree seed on it is refused (`placeSolidOk`, `isPavingSite`, `isFenceSite`).

### Finds

`BURROW_ENTRIES` is a table of entries, each with a `weight`. `BURROW_WEIGHT` is the sum of the weights, 37. One draw `u` from 0 up to but not including 1 picks the entry (`entryAt`): the entries in table order take turns of their weight each, and the entry whose turn holds `u` × `BURROW_WEIGHT` is picked. An entry's chance is its weight ÷ `BURROW_WEIGHT`. The same chances hold on every tile and every day; the distance from the door, the day, earlier digs and skills do not change them.

A second draw picks inside the entry: a whole number of coins for Treasure, one crop or tree for seeds. Seeds and tree seeds have quality 0.

| weight | entry | find |
|---|---|---|
| 4 | Pulled weed | 1 ([[items/other/pulled-weed]]) |
| 4 | Bones | 1 ([[items/other/bones]]) |
| 4 | Treasure | 20 to 60 coins, each whole number equally likely ([[items/other/treasure]]) |
| 4 | Plain seeds | 2 seeds of one crop of `FRUIT_ANNUAL_POOL`, Plain, each crop equally likely |
| 3 | Plain tree seed | one tree seed of a tree of `PLAIN_TREE_POOL`, Plain, each tree equally likely |
| 3 | Fly agaric | 1 ([[items/other/fly-agaric]]) |
| 3 | Token | 1 token, added to the farm's `World.tokens` ([[features/tokens]]) |
| 2 | Treasure | 50 to 100 coins, each whole number equally likely |
| 2 | Truffle | 1 ([[items/other/truffle]]) |
| 2 | Named seeds | 1 seed of one crop of `NAMED_ANNUAL_POOL`, Named, each crop equally likely |
| 1 | Named tree seed | one tree seed of a tree of `NAMED_TREE_POOL`, Named, each tree equally likely |
| 1 | Rotary shovel | with `BURROW_SPECIAL_SHARE` of its uses left, rounded ([[items/other/shovel]]) |
| 1 | Diamond pickaxe | with `BURROW_SPECIAL_SHARE` of its uses left, rounded ([[items/other/pickaxe]]) |
| 1 | Electric chainsaw | with `BURROW_SPECIAL_SHARE` of its uses left, rounded ([[items/other/axe]]) |
| 1 | Expansion permit | one, added to the farm ([[features/expansion]]) |
| 1 | Skill point | 1, added to the farm (`grantPoints`, [[features/family]]) |

The four pools are the contract prize pools in `feature-contracts/market.ts` ([[features/contracts]]), read through `seedPool` and `treePool`: `FRUIT_ANNUAL_POOL` is every annual of class `fruit` except vanilla, `NAMED_ANNUAL_POOL` every annual with a Named variety, `PLAIN_TREE_POOL` every tree, `NAMED_TREE_POOL` every tree with a Named variety. A new crop or a new Named variety changes the burrow's seeds without an edit to the table. The counts, the coin ranges and the weights are fields of the entries in `defs/burrow.ts`. The table is ordered largest weight first, which the Almanac page relies on ([[features/almanac]]).

The expansion permit counts from the dig, also when `unlock-expand` is not done yet; buying land with it needs that research ([[features/expansion]]).

### Random draws

Every draw is on the `burrow` stream ([[systems/rng]]). Where a burrow appears is drawn from the chunk, the day and an index (0 to 2, or `BURROW_DAY_SALT` for the daily chance). The entry is drawn from the tile, the dig day and `BURROW_DIG_SALT`; the coins or the crop or tree, from the same tile and day and `BURROW_DIG_SALT` + 1. Both stay clear of the chunk indexes. A tile holds one burrow at a time and a new one appears only at the end of a day, so no two digs share a tile and a day.

## Screen

- The map shows the burrow's hole; hovering it says **Burrow**. Nothing on screen names the find before the dig.
- Prompt **Dig** with a shovel.
- A Treasure lies on the ground; **Pick up** adds its coins to the farm's money, and it never goes into a hand.
- An expansion permit shows in the Command Center row for unused permits ([[features/expansion]]); a token in the token count on the HUD ([[features/tokens]]).
- Almanac, **Game concepts** tab, **Burrow** page: the description, then one wrapping row with one card per entry of `BURROW_ENTRIES`, in table order. A card is the Almanac item card (`Portrait`): the entry's name as its caption (**{tier} seeds**, **{tier} tree seed**, **Treasure {min}–{max}**, **Skill point**, **1 token**, **Expansion permit**, or the item's name), and a picture that cycles through the entry's pool; the skill point card shows the Family skill point picture and the token card the token.

## Guest

A guest can dig burrows. An expansion permit, a skill point or a token a guest digs up belongs to the farm.

## Save and sync

Saved: every burrow tile (the cover, no item). The digest carries burrows through the cell list. What a dig adds is saved where it lands: `prizeSlots`, `points`, `tokens`, the drops.

## Art

`prop-burrow.svg` and `prop-burrow-1.svg`, picked by tile position ([[art/variants]]). The dig plays the `burrow-pop` burst ([[art/vfx]]).

## Sound

**Dig** on a burrow plays the shovel hits, lower and looser than on ground, and the `burrow` cue, a rising chime over the shovel's finish, when the burrow is dug out ([[systems/sound]]).

## Invariants

| id | rule | test |
|---|---|---|
| `burrow.start` | generating chunk (0, 0) places `BURROW_START_N` burrows more than `BURROW_START_R` tiles from the door; none on reserved, rock, tree or very hard tiles; no other chunk gets burrows when generated | `burrow.test.ts` |
| `burrow.day` | at the end of each day each owned chunk draws once against `burrowDayChance` and gets at most one burrow, on an untilled, not very hard, bare or grass tile that is not reserved, paved or under an item | `burrow.test.ts` |
| `burrow.block` | a burrow is untilled cover and holds no item; it is walkable; placing, paving, fencing and planting a tree seed on it are refused | `burrow.test.ts` |
| `burrow.dig` | any shovel digs it in work seconds × `BURROW_MUL`, one use, hardness ignored; the tile becomes bare untilled ground with the same ground and hardness; the item drops on `nearSite`; a pickaxe does nothing | `burrow.test.ts` |
| `burrow.weights` | a dig picks one entry of `BURROW_ENTRIES` with chance weight ÷ `BURROW_WEIGHT`; the weights are 4, 4, 4, 4, 3, 3, 3, 2, 2, 2, then 1 for the six others | `burrow.test.ts` |
| `burrow.items` | every find is one of the table; seeds and tree seeds have quality 0; Plain seeds come 2 at a time and Named seeds 1; Treasure is 20 to 100 coins; a tool has `BURROW_SPECIAL_SHARE` of its uses | `burrow.test.ts` |
| `burrow.farm` | an expansion permit, a skill point and a token are added to the farm and drop nothing | `burrow.test.ts` |
| `burrow.treasure` | Treasure is `{ kind: 'treasure'; coins }`: it does not stack and no compost, furnace, Market or silo takes it; picking it up adds its coins to the money and removes it, without entering the hand | `burrow.test.ts` |
| `burrow.truffle` | Truffle stacks, composts and burns like Fly agaric, and no store takes it; both are finds | `burrow.test.ts` |
| `burrow.mycologist` | chunk (0, 0) draws against 66% + 3% per `mycologist` rank, every other chunk against 33% + 11% per rank | `burrow.test.ts` |

## When you change this

- The pools: `FRUIT_ANNUAL_POOL`, `NAMED_ANNUAL_POOL`, `PLAIN_TREE_POOL` and `NAMED_TREE_POOL` also feed contract prizes ([[features/contracts]]); changing one changes both.
- The table: `BurrowEntry` in `defs/burrow.ts` feeds both the dig (`findOf`) and the Almanac **Burrow** card (`entryCard`, `ENTRY_FILL`), and the item pages list burrows as a source ([[items/other/treasure]], [[items/other/bones]], [[items/other/fly-agaric]], [[items/other/truffle]], [[items/other/tree-seed]], [[items/other/shovel]], [[items/other/pickaxe]], [[items/other/axe]], [[items/other/pulled-weed]]). Keep it ordered largest weight first; reordering it also changes which entry a given draw gives.
- The expansion permit: permits are counted in [[features/expansion]].
- The token: tokens are counted in [[features/tokens]], which names the burrow as a source.
- Fly agaric and Truffle: they also come up around trees ([[features/mushrooms]]).
- The skill point: skill points are spent in [[features/family]].
- The daily chance: the **Mycologist** description (`skillBlurb`) quotes both chances from `burrowDayChance` ([[features/family]]).
- A new draw: keep it on the `burrow` stream with integers that name it uniquely ([[systems/rng]]).

## Decisions

- The find has one table and fixed chances, so a find is read from the table alone: no rarity groups, no chances from distance or day, no count of earlier digs.
- Bones is a find in every game, also without `DLC_BnB`. The seed pools are not filtered by `DLC_BnB` either, so a game without the flag can dig Coffee seeds.
- The seed and tree pools are the contract pools, not a list of the burrow's own, so a crop is added to the game once and burrows follow.
- The three tools are three entries of weight 1, not one entry with a pool, so each tool has the same chance as the permit.
