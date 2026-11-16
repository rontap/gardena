# Contracts

Code: `feature-contracts/market.ts` (generation, delivery, outcomes), `feature-contracts/market.h.ts` (types), `defs/companies.ts` (companies and prizes), `store.ts` (`fillContracts`), `ui/feature-contracts/contracts.tsx`, `ui/debug-contracts-balance.tsx` (`#debug-contracts-balance`); see [[code-map]].
Unlocked: research `unlock-contracts` ([[features/research]]). The skills `broker` and `industrial` need it too ([[features/family]]).

## Purpose

A contract is an order from a company: a set amount of one or two goods, delivered within a number of days. It pays more than the Market would for the same goods and leaves Market prices as they are, and two of each day's offers pay an item instead of money. Some of those items cannot be bought: Named tree seeds, vanilla seeds, the Large freezer, the Beehive in a game with Birds&Bees ([[features/bees]]), the Rotary shovel and Diamond pickaxe, expansion permits, and Dinner with CEO while the Necronomicon asks for it ([[features/necronomicon]]). Contracts give the player a reason to plan what to plant and make, and to deliver on time: a missed or cancelled contract costs money and reputation, and reputation makes later contracts larger.

Goals. Generation is judged against these four:

1. **Varied work.** Contracts ask the player to grow and make more kinds of goods than the Market rewards, and pay for it in money and in items that money cannot buy.
2. **Planning and adapting.** An offer is filled by planning ahead or by a faster route: Extract on a growing plant, goods kept in a Freezer, a surplus made into jam, spirits or casks. The farm that does well is one that can switch to what is asked.
3. **Real decisions.** Offers differ a lot in size and in goods, over a very large number of combinations, so choosing one is a decision.
4. **Progression.** Finishing contracts makes later ones harder and their rewards better, and the difficulty corrects itself: a player who misses gets easier offers.

## Rules

### Today's contracts

Each day has a fixed list of offers. `rollBoard(rng, day, slots, repDay, ceoDay, penaltyRate, t)` builds it from the world seed, the day number, the number of positions, the reputation at the start of the day, whether Dinner with CEO can be a prize that day and the Experts owned at the start of the day (inside `t`), and from these alone; `penaltyRate` sets only the penalty. The Contracts panel, the accept command and the play API each call it and get the same list.

- **Settings.** Every number generation reads comes from `t: ContractTuning`, never from a constant. The game passes `tuningOf(World.flags, World.contracts.expertDay)`: `CONTRACT_TUNING`, or `BNB_TUNING` when `DLC_BnB` is on ([[systems/world]]), with the Expert shares added (**Experts used**, below). `CONTRACT_TUNING` is built from the constants this page names: `goods[good]` from `GOOD_SHARES`, `unitOf` and `STARTER_CROPS`, with `on` for every Market good in neither `CONTRACT_OFF` nor `BNB_GOODS`; `groupShares` from `GROUP_SHARES`; `deadlines[kind]` from `DEADLINE_DAYS` and `MARKUP_BAND`; `conditionWeight` from `CONDITION_WEIGHT`; `conditionDays` from `CONDITION_DAYS`; `orderFruit` from `ORDER_FRUIT`; `beehivePrize` false; the rest one field per constant. `BNB_TUNING` is `CONTRACT_TUNING` with `on` set for the `BNB_GOODS` (honey) and `beehivePrize` true. `#debug-contracts-balance` passes an edited copy of `CONTRACT_TUNING`.

- **Positions.** `contractSlots()` = `CONTRACT_OFFERS` + the `broker` rank. Offer ids are `day × CONTRACT_SLOT_MAX + slot`. A `broker` rank taken during the day adds positions at the end; positions `0` to `CONTRACT_OFFERS` − 1 stay the same.
- **Lifetime.** An offer that is not accepted is gone at the end of the day, when the day number changes. An accepted offer's id goes into `takenToday`, and the list hides it for the rest of the day, also after the contract is cancelled.
- **Reputation used.** `repDay` is the reputation copied at the end of the previous day. Reputation gained or lost during the day changes tomorrow's list, not today's.
- **Dinner with CEO used.** `ceoDay` is copied at the end of the previous day: true while `World.ceo` is `unlocked` ([[features/necronomicon]] Dinner with CEO). A change to `World.ceo` during the day changes tomorrow's list, not today's.
- **Experts used.** `expertDay` is copied at the end of the previous day: the `EXPERT_IDS` with a rank in `World.family`. An Expert picked during the day changes tomorrow's list, not today's. `tuningOf` adds `EXPERT_CROP_SHARE` to both ends of the `shares` of each crop of an owned Expert (`EXPERT_CROPS`), and `EXPERT_PRODUCT_SHARE` to both ends of the `shares` of each good made from that crop: its jam, spirit and cask (`productsOf`), olive oil for Olive and bread for Wheat (`MILLED`). Each raised good is made from one crop, so no good takes two additions. The Any groups and Mixed spirit belong to no crop and take nothing. The addition comes before the cut at 0 (`sharesAt`): a good whose shares start below 0 first appears at a lower difficulty, and a good still below 0 at difficulty 0 is not offered there.

### How an offer is generated

Every random value comes from the `contract` stream, `stream.at(day, slot, k)` ([[systems/rng]]):

| `k` | at | decides |
|---|---|---|
| 0 | `(day, slot)` | the position's difficulty |
| 2 | `(day, slot)` | the good of line 1, by shares |
| 9 | `(day, slot)` | the variety line 1 asks for, when the offer carries `variety` |
| 6 | `(day, slot)` | the deadline length |
| 40 | `(day, slot)` | the condition count's random spread |
| 41 + *n* | `(day, slot)` | the *n*-th condition draw |
| 7 | `(day, slot)` | the good of line 2, by shares |
| 20 + *i* | `(day, 0)` | the company order |
| 30, 31, 33–36 | `(day, 0)` | the `PRIZE_SLOTS` positions that pay a prize, one value each in that order (`PRIZE_K`) |
| 32 | `(day, slot)` | which prize, where the company's prize entry has a choice |
| 37 | `(day, slot)` | whether a prize position pays Dinner with CEO, while `ceoDay` (`CEO_K`) |

The order of work:

```
rollBoard(day, slots, repDay, ceoDay)
  shuffled          company for each position
  for each position:
    slotD           D: the position's difficulty
    offerAt
      conditionsOf  which conditions the offer draws
      frameOf       deadline kind and days, one line or two, fruit per offer and per line
      candidates    the goods and Any groups a line may be
      spendLine     line 1: a good or Any group by shares, and its variety
      spendLine     line 2 (two goods only), not line 1's family
      conditions    the drawn conditions that apply to the goods picked
      difficulty    D plus the goods' adjustment -> final difficulty, stars
      need          line 1's minimum quality, freshness and variety
      lineAmount    units of each line
      payment       clean value, markup, reward, penalty
  withPrizes        PRIZE_SLOTS positions get a prize: Dinner with CEO, or from their company
```

#### Company

`shuffled` shuffles `COMPANY_IDS` once per day and gives position *i* the company at *i* mod the number of companies. The first `CONTRACT_OFFERS` positions have six different companies; `broker` positions repeat the companies of positions 0 to 2. The company decides only the prize.

#### Difficulty

```
cap   = min(DIFFICULTY_START + DIFFICULTY_PER_DAY × day, DIFFICULTY_MAX)
f     = cap ÷ DIFFICULTY_MAX
l, h  = round(low × f), round(high × f)            low, high = SLOT_BANDS[slot]
D     = l + floor(u × (h − l + 1)) + repDay, at most DIFFICULTY_CEILING
```

`SLOT_BANDS` gives each position its own difficulty range, so one day offers a spread of difficulties. Both ends of every range grow with the day number until `DIFFICULTY_START + DIFFICULTY_PER_DAY × day` reaches `DIFFICULTY_MAX`; the top position's range then ends at `DIFFICULTY_MAX`. Reputation is added as it is, up to `REP_MAX`, so `D` need not be a whole number. `DIFFICULTY_MAX` + `REP_MAX` is `DIFFICULTY_CEILING`: the day number gives half the range and Reputation the other half.

`D` sets the shares, the fruit, the condition count and the condition strengths. Stars come from the final difficulty (below); `starsOf` gives the highest rating whose `STAR_MIN` is at most the difficulty.

#### Conditions

An offer is one good at a normal deadline, plus the conditions it carries (`offer.conditions`, `Condition`):

| condition | effect | applies when |
|---|---|---|
| `pair` | two lines; the offer's fruit is split between them | a good fits line 2 |
| `freshness` | line 1 takes only units at or above a minimum freshness | line 1 is fruit |
| `quality` | line 1 takes only units at or above a minimum quality | line 1 is not honey, which has no quality |
| `variety` | line 1 asks for the Named variety (`{ kind: 'named' }`) and takes only Named units | line 1's good is in `VARIETY_GOODS` |
| `short` | the deadline kind is `short` | always |
| `large` | the offer's fruit is multiplied by `LARGE_MUL` | always |

```
x      = clamp(D ÷ DIFFICULTY_CEILING, 0, 1)
n      = clamp(round(D × CONDITIONS_PER_LEVEL + (2u − 1) × CONDITIONS_JITTER), 0, CONDITIONS_MAX)
```

`conditionsOf` draws up to `n` different conditions, one value `k` 41 + *n* per draw, each by `CONDITION_WEIGHT` among the ones not drawn yet. A condition that would leave line 1 with no candidate is dropped and the next draw is made; only `pair` can, because it halves the fruit a line has. The goods are picked after the draw, without regard to `freshness` or `variety`. A drawn condition that does not apply to the goods picked (third column) is left out of `offer.conditions` and is not replaced, so an offer can carry fewer than `n`.

Each condition the offer carries adds `CONDITION_DAYS[condition]` to its deadline (Deadline, below).

The conditions apply to line 1 only. Line 2 takes any unit of its good (`ANY_NEED`). Strengths rise with `x`:

```
freshness = round(lerp(FRESHNESS_RANGE, x), to hundredths)
quality   = round(lerp(QUALITY_RANGE, x), to hundredths)
```

`VARIETY_GOODS` lists the goods the variety condition can ask for: the products of every crop with a Named variety, as fruit and as the jam, spirit and cask of that crop, kept when `is(lineItem(good, true, 1))` matches one of the `defs/contracts.ts` groups `NamedProduce`, `OfftypeNamedProduce`, `SpecialtyAlcohol` and `SpecialtyProcessed`. That gives the 9 Named fruits plus Barackpálinka, Premium wine, Black raspberry jam and Passata. With `variety`, `askedVariety` asks for Named when line 1's good is in that list. Carrot, Vanilla, Chilli, Sugar cane and the Any groups are not in it, so the condition never applies to them.

#### Deadline

The deadline kind is `short` when the offer carries `short`, else `normal` (`DeadlineBand`). Its length:

```
lo, hi = DEADLINE_DAYS[kind]
steps  = (hi − lo) ÷ DEADLINE_STEP + 1
rolled = lo + DEADLINE_STEP × floor(u × steps)
days   = rolled + Σ CONDITION_DAYS[c] over the conditions the offer carries
```

`offer.days` is `days`; the card shows it, and the deadline counts it from acceptance. The kind also sets the markup (`MARKUP_BAND`). Neither the rolled length nor the added days change the fruit.

#### Order size

An offer asks for a number of fruit, set by difficulty:

```
solo   = lerp(ORDER_FRUIT, x), × LARGE_MUL when the offer carries `large`
share  = solo ÷ 2 when the offer carries `pair`, else solo
```

`fruitPer` gives the fruit one unit of a good takes, from the recipes, not an estimate of work:

| good | `fruitPer` |
|---|---|
| fruit | 1 |
| jam, Any jam | `JAM_IN` |
| olive oil, flour | `MILL_IN` |
| bread | `MILL_IN` × `FURNACE_BREAD_IN` |
| spirits, Any spirit | `STILL_CAP` |
| wine, cider | `barrelNeed` of the grape or apple |
| sugar, per litre | `MILL_IN` ÷ `SUGAR_BAG` |
| honey | `HONEY_SUGAR` × `MILL_IN` ÷ `SUGAR_BAG`, the cane for the sugar a jar stands for |

#### Goods

`contractGoods(t)` is every Market good whose `t.goods[good].on` is set; at `CONTRACT_TUNING`, every Market good except those in `CONTRACT_OFF` (sugar, beer, flour, Ground coffee and Soy sauce) and in `BNB_GOODS` (honey, soybean and coffee); at `BNB_TUNING`, the `BNB_GOODS` as well, and still none of `CONTRACT_OFF`. Honey's `GOOD_SHARES` start below 0 and reach 0 at difficulty 30, so it is a candidate only above that, with shares that grow slowly with `D`; the coffee share starts below 0 in the same way. Bread is a contract good. Extract is not a Market good, so no contract asks for it. A line picks from these goods and the two Any groups (`GROUP_IDS`: **Any jam**, **Any spirit**). One of them is a candidate when:

- its shares at `D` are above 0;
- `AMOUNT_MIN` units fit the line's fruit: `fruitPer × AMOUNT_MIN ≤ share`;
- for line 2, it is not line 1's family.

```
shares(D) = start + (final − start) × D ÷ DIFFICULTY_CEILING, at least 0
            start, final = t.goods[good].shares (GOOD_SHARES), or t.groupShares[group] (GROUP_SHARES)
```

With an owned Expert, `t.goods[good].shares` already holds the raised ends (**Experts used**).

`spendLine` picks one candidate with chance shares ÷ the candidates' total shares. An Any group becomes an **Any jam** or **Any spirit** line. A good gets its variety from `variety` when the offer carries it (Conditions, above), else any variety. A good with a negative `start` first appears at the difficulty where its shares pass 0.

The family rule (`familyOf`): jams and Any jam are one family, spirits and Any spirit another, and every other good is its own. Wine and cider are casks, not spirits, so they may appear beside a spirit or each other. When `pair` is drawn and no good qualifies for line 2, the offer has one line.

#### Final difficulty and stars

```
eff   = clamp(D + D_STARTER for each line whose good is in STARTER_CROPS, 0, DIFFICULTY_CEILING)
stars = starsOf(eff)
```

`STARTER_CROPS` are carrot, potato and wheat; a line of one of them makes the offer easier. `offer.difficulty` is `eff`. The stars on the card, the Reputation the contract moves and the prize entry use `eff`; the shares, fruit and conditions use `D`.

#### Amounts

```
target  = solo, or solo ÷ 2 for each line when there are two lines
wanted  = target ÷ fruitPer(line)
amount  = the smallest value in NICE_AMOUNTS that is at least wanted; the largest value when none is
```

A line asks for at least its fruit, up to the largest amount step. The amount does not depend on the deadline length or on how fast a farm can make the good. Every published amount is at least `AMOUNT_MIN`.

`cleanUnit` is a line's base price per unit, with no quality, freshness, variety or skill: `unitOf(good)`, which is `CROPS[crop].sale` for fruit, `JAM_SALE[crop]` for jam, `CASK_SALE` for wine and cider, `bakeSpiritSale(kind, 'base', 0)` for spirits, and `SUGAR_MILL`, `OIL`, `FLOUR`, `BREAD`, `HONEY_SALE` for the others. Any jam uses the lowest `JAM_SALE`; Any spirit uses the vodka price.

Generation prices a line with `priceOf(t, line)`: `t.goods[good].price`, the lowest jam price for Any jam, the vodka price for Any spirit. At `CONTRACT_TUNING` it equals `cleanUnit`; a miss or cancel sells the delivered units at `cleanUnit`.

#### Payment

```
clean   = round(Σ amount × priceOf(t, line))
markup  = round(MARKUP_BASE + MARKUP_PER_DIFFICULTY × eff + MARKUP_BAND[kind], to hundredths)
reward  = round(clean × (1 + markup))
penalty = round(penaltyRate × clean)              penaltyRate of the game difficulty setting (`HARDNESS`, `defs/rules.ts`)
```

All four are fixed when the offer is generated.

#### Prizes

`withPrizes` picks `t.prizeSlots` different positions from `0` to `CONTRACT_OFFERS` − 1, one value `k` each from `PRIZE_K` (30, 31, 33–36). At `CONTRACT_TUNING` that is `PRIZE_SLOTS` (2) prize offers a day, from values 30 and 31. `broker` positions always pay money. A prize offer pays its item and no money.

While `ceoDay`, each prize position first draws value `k` 37: below `eff ÷ t.ceoOdds` (`CEO_ODDS`, 90, at `CONTRACT_TUNING`) the prize is Dinner with CEO (`{ kind: 'ceo' }`), whatever the company. At `DIFFICULTY_CEILING` that chance is 60 ÷ 90. Otherwise, and on every day without `ceoDay`, the prize is the company's.

The company's item is `COMPANY_PRIZES[company][prizeBandOf(t.prizeBandMin, eff)]`. `prizeBandOf` picks the entry from the four minimums, `PRIZE_BAND_MIN` at `CONTRACT_TUNING`:

| company | from `PRIZE_BAND_MIN[0]` | from `PRIZE_BAND_MIN[1]` | from `PRIZE_BAND_MIN[2]` | from `PRIZE_BAND_MIN[3]` |
|---|---|---|---|---|
| Whole Cart | Cherry tree seed | Apricot tree seed | one Named tree seed | two Named tree seeds |
| Little Lid | Apple tree seed | one Plain Olive or Cherry tree seed | one Plain tree seed | one Named tree seed |
| Trade Jo | Apple tree seed | 1 skill point | 1 skill point | a tool |
| Mercanova | fertilizer | Large freezer | 1 skill point | expansion permit |
| Halbert Eijn | Plain fruit seeds, count from the reward | 1 Named annual seed | 2 Named annual seeds | a tool |
| Intercrop | `STARTER_CROPS` seeds, count from the reward | Plain fruit seeds, count from the reward | 2 Named annual seeds | 3 Named annual seeds, or 3 Vanilla seeds |

Where an entry names a group, value `k` 32 picks one member uniformly:

- Tree seeds: Plain is every tree, Plain (`PLAIN_TREE_POOL`); Named is every tree with a Named variety, Named (`NAMED_TREE_POOL`). A tree seed prize pays the entry's count of seeds of the one species drawn; a fixed species pays one.
- Annual seeds: Named is every annual with a Named variety, Named, grass excluded (`NAMED_ANNUAL_POOL`). Plain fruit is every annual of class `fruit` except vanilla, Plain (`FRUIT_ANNUAL_POOL`).
- "or Vanilla seeds": the Vanilla seeds are one more member beside the group's members.
- A tool: the Rotary shovel, the Diamond pickaxe or the Electric chainsaw, one in three (`PRIZE_TOOLS`).
- Little Lid at `PRIZE_BAND_MIN[1]`: one Plain tree seed, olive or cherry (`trees`), equal chance on the same `k` 32.
- Beehive: when `t.beehivePrize` is set, the entries `BEEHIVE_PRIZE` names (Little Lid at `PRIZE_BAND_MIN[1]` and `PRIZE_BAND_MIN[2]`) have the Beehive as one more member beside the entry's members, on the same `k` 32; the other members keep equal chances among themselves.
- "count from the reward": `ceil(reward ÷ CROPS[crop].seed)` seeds — as many as the reward would buy at the seed price.

The offer still has a `reward` and `penalty`. The fertilizer and "count from the reward" prizes use the reward; the penalty and cancel fee work as for money offers.

### Accepting

`acceptContractBody` accepts an offer when `unlock-contracts` is done, fewer than `contractCap()` contracts are running, the id is not in `takenToday`, and the id is on today's list (`rollBoard` at the current `contractSlots()`, `repDay` and `ceoDay`). `contractCap()` = `CONTRACT_ACTIVE` + the `broker` rank.

The running contract (`Active`) keeps a copy of the offer, one order line (`Bin`) per offer line with `filled` and `infusedFilled` at 0, and `dueDay = nowDay() + days`, where `nowDay()` is the day number minus 1 plus the time of day as a fraction of `DAY_SECONDS`. The deadline counts from acceptance.

### Delivering

Goods reach contracts only through **Drop off** at the Produce Warehouse, by hand or vehicle ([[features/market]]). `fillContracts` goes through the running contracts in list order, and through each contract's lines in order. A line takes units while it has room, accepts the good (`Accepts`), and the dropped stack meets the line's `need` (`meets`):

| line | accepts |
|---|---|
| one good | that `StallGoodId` only |
| Any jam | every jam in `JAM_IDS` |
| Any spirit | `SPIRIT_KINDS`: vodka, beer, brandy, mixed; not wine or cider |

`meets` checks the stack's quality against `need.quality` (honey has none, and its line has no minimum), a fruit stack's freshness against `need.freshness`, and, when `need.variety` is `exact`, the stack's variety (`varietyOf`). A line without conditions has `ANY_NEED` and takes any variety and quality, infused or plain. A stack below one contract's minimum passes on to the next contract that it meets, and to the Market when it meets none. Sugar fills in litres. Fruit at freshness 0 and rotten produce go straight to the Market. Infused units add to the line's `infusedFilled` as well as `filled`. Units taken by a contract skip the Market's stock and price drop; what is left is sold at the Market in the same drop-off.

The player sets the order with the ▲ ▼ buttons (`reorderContractBody` swaps a contract with its neighbour), which decides which contract gets goods first.

### Completing

A contract is complete when every line is full. `finishFull` checks after each drop-off, so a contract completes on the drop-off that fills it; `tickContracts` also completes a full contract at its deadline. On completion (`resolveDone`):

- A money offer pays `reward × (1 + INDUSTRIAL_PCT % × industrial rank)`, at the rank at completion time.
- A prize offer pays the prize (`payPrize`):

| prize | goes to |
|---|---|
| tree seed, tool | the first empty Postbox slot, quality 0; on the ground at the house door (`DOOR`) when the Postbox is full |
| annual seeds | the Seed silo, at `boughtSeedQuality` (the quality of seeds bought in the shop); what does not fit is lost |
| fertilizer | the Additive store: `max(1, round(reward ÷ price of buy-fertilizer))` bags of `FERT_BAG_LITERS` L; what does not fit is lost |
| Large freezer | `World.prizeFreezers` + 1: one Large freezer to place from Build ([[items/buildings/freezer]]) |
| Beehive | `World.prizeHives` + 1: one Beehive to place from Build ([[features/bees]]) |
| expansion permit | `World.prizeSlots` + 1 ([[features/expansion]]) |
| skill point | `grantPoints` ([[features/family]]) |
| Dinner with CEO | `World.ceo` set to `received`; nothing else, also when it is already `received` ([[features/necronomicon]]) |

- Reputation rises by `REP_DONE[stars] × (1 + 0.25 × infused units ÷ units required)`, counted over all lines ([[features/machines]] infusion).
- `book[company].done` rises by 1, and the contract moves to the history.

### Missing

At the first step where `nowDay()` is at or past `dueDay` and a line is not full, the contract is missed (`resolveMiss`):

- The delivered units are sold (`dumpFilled`). Each line's units count as its good (Any jam as `jam-cherry`, Any spirit as `vodka`), at `cleanUnit`, at that good's current price drop with the Plain cap, plus the weather addition for fruit ([[features/market]]). Units that are not infused raise the price drop; infused units sell at the price drop in force and leave it as it is.
- The penalty is `round(penalty × max(1 − delivered ÷ required, PENALTY_FLOOR))` (`missPenalty`).
- Money changes by the sale minus the penalty. Reputation falls by `repLost[stars]` of the game difficulty setting. `book[company].missed` rises by 1.

### Cancelling

The **×** on a running contract cancels it at once (`cancelContractBody`). The delivered units are sold as for a miss, and the fee is:

```
elapsed = nowDay() − (dueDay − days)
t       = clamp(elapsed ÷ days, 0, 1)
fee     = round((1 − t) × CANCEL_MIN × clean + t × missPenalty)
```

Right after accepting, the fee is `CANCEL_MIN` of the clean value; at the deadline it equals the miss penalty for what was delivered. Reputation falls by `repLost[stars]` of the game difficulty setting. The company's `book` counts completed and missed contracts only.

### Reputation

`contracts.rep` runs from 0 to `REP_MAX`. `addRep` clamps it and returns the change it made, which the history stores. It changes:

| when | change |
|---|---|
| the `unlock-contracts` research completes (`startContracts`, from `tickJob`) | `rep` and `repDay` set to `REP_START` |
| a contract completes | + `REP_DONE[stars]` × (1 + 0.25 × infused share) |
| a contract is missed or cancelled | − `repLost[stars]` of the game difficulty setting |
| end of a day with `unlock-contracts` done and no contract accepted that day | − `repIdle` of the game difficulty setting |
| **Sacrifice CEO** in the Necronomicon (`sacrificeCeoBody`, [[features/necronomicon]]) | `rep` set to 0 |

`repLost` and `repIdle` are fields of `HARDNESS` in `defs/rules.ts`, one row per game difficulty setting.

Reputation is added to every position's difficulty, from the next day. A higher difficulty gives more fruit, other shares and so other goods, more conditions and stronger minimums, more stars, a higher markup, and the company's prize entry for that difficulty.

### End of day

In `tickWorld`, when the day changes: running contracts past their deadline are completed or missed (`tickContracts`); the end-of-day summary takes the contracts finished that day (`tally.contracts`); then reputation loses `repIdle` if no contract was accepted, `takenToday` is emptied, `repDay` is set to the reputation, `ceoDay` is set to whether `World.ceo` is `unlocked`, and the Market's daily demand change runs ([[features/market]], [[features/weather-day]]). The new day number gives a new list of offers.

### Broker

`broker` has three ranks (`BROKER_MAX_TIER`). Each rank adds one position and one running contract. `CONTRACT_SLOT_MAX` is `CONTRACT_OFFERS + BROKER_MAX_TIER`, and `SLOT_BANDS` has one row per position, so every position of every day has its own difficulty range and its own id.

## Screen

- **Contracts** button on the HUD once `unlock-contracts` is done. It opens a window titled **Contracts**; in a solo game the game is paused while it is open.
- Top: a full-width **Reputation** row, bar of `rep ÷ REP_MAX` filling the remaining width. Hover: **Falls at the end of a day when no contract was accepted. Completing a contract raises it; more stars raise it more.** Then **Available {n}** over the offers, **Taken {n}/{max}** over the running contracts.
- Offer card: company icon and name, one dot per star, one row per line (item face and name, or **Any jam** / **Any spirit**), **Deadline {n} days** / **Deadline 1 day**, then the coin reward or the prize face and name. A line with a variety condition shows that variety's face and name (`lineItem`, `stallGoodName`), such as **Apple (Pink Lady)** or **Barackpálinka**; a line with a minimum shows **Quality at least {n}%.** and **Freshness at least {n}%.** under its name. Clicking accepts it; at the limit the cards are grey.
- Offer hover: **{difficulty}/{DIFFICULTY_CEILING} difficulty contract for {company}.**, **Deliver {amount} {good}.** per line followed by that line's minimums, **Contract duration is {days}, earn {reward} when completed ({markup}% more than farmer's market).** or **earn {prize} when completed.**, **Cancellation cost is {fee}.**, and **Click to accept offer**. The fee is `round(CANCEL_MIN × clean)`, the cost of cancelling right after accepting. At the limit it shows **Three contracts already running.**, **Four contracts already running.**, **Five contracts already running.** or **Six contracts already running.**, matching the limit.
- Running card: company, stars, ▲ ▼ to change the order, **×** to cancel with the hover **Cancelling this offer will incur a {fee} penalty.**; one row per line with the units still needed; **Deadline {x.x} days** with the time left; a bar of delivered ÷ required; the reward.
- **Finished**: the history, one chip each: company icon, one face per line with its amount, the reputation change, and the money paid, the penalty, the fee or the prize. Hover: **Completed** / **Missed** / **Cancelled**, **Day {n}**, **Difficulty {n}**.
- Empty: **There are no more contracts for today. New contracts will be available the next day.** on the left; **You currently don't have any contracts. …** on the right.
- Command Center: one row per running contract, **Contract · {n} days left** or **Contract · due today**, with the company face, the goods still needed and the delivered bar; **Contract completed** when one completes ([[shell]]). Clicking either opens the Contracts window.
- End-of-day summary: one line per contract finished that day (company, stars, day, **Completed** / **Missed** / **Cancelled**, **{sign}{n} Reputation**, money or prize), then **A new board is up.** ([[name-map]]: today's contracts).
- Research row: **Contracts button**, and a description that a Contracts button opens the Contracts window.

## Guest

A guest can accept, cancel and reorder contracts, and a guest's drop-offs fill them (`permit` refuses a guest only `pickSkill`, `expand` and `cheat`). The list of offers is computed on each machine from the shared seed.

## Save and sync

Saved in `contracts`: `active` (each with its copy of the offer, `dueDay`, and each line's `filled` and `infusedFilled`), `takenToday`, `history` (the last `CONTRACT_HISTORY_MAX` entries), `book`, `ceoDay` and `expertDay`; `rep` and `repDay` are saved at the top level; the day tally's `contracts` and each end-of-day summary's contract lines are saved with them. Today's offers are computed from the seed on load.

The digest carries `World.ceo`, `ceoDay`, `expertDay`, `takenToday` and, for each running contract, its id, `dueDay` and each line's `filled` ([[systems/net]]).

## Art

`src/assets/market/company-{id}.svg`, one per company (`COMPANY`); `ui-btn-contracts.svg` (HUD button); `stat-reputation.svg`. Prize faces use the item faces, the skill point and expansion icons, the Large freezer's and the Beehive's Build faces, and the Necronomicon's Build face for Dinner with CEO.

## Invariants

| id | rule | test |
|---|---|---|
| `contracts.board` | position *i* on day *d* depends only on the seed, *d*, *i*, `repDay`, `ceoDay` and `expertDay` | `market.test.ts` |
| `contracts.expert` | an owned Expert raises both ends of the shares of each crop of its group by `EXPERT_CROP_SHARE` and of the jam, spirit, cask, oil and bread made from it by `EXPERT_PRODUCT_SHARE`, and no other good; the addition comes before the cut at 0; `expertDay` is copied at the day change and saved, so a pick changes tomorrow's list | `market.test.ts` |
| `contracts.id` | `ContractId = day × CONTRACT_SLOT_MAX + slot`; `broker` positions do not change positions below `CONTRACT_OFFERS` | `market.test.ts` |
| `contracts.not-cmd` | generating the list is not a command | `market.test.ts` |
| `contracts.sat` | delivered units skip the Market's stock and price drop; a miss or cancel pays them at the Market price, and units that are not infused raise the price drop | `market.test.ts` |
| `contracts.amount` | every amount is at least `AMOUNT_MIN` and is a value of `NICE_AMOUNTS` | `market.test.ts` |
| `contracts.reward` | `reward = clean × (1 + markup)` is fixed at generation | `market.test.ts` |
| — | amount, clean, reward and penalty are whole numbers; markup is whole percent | `market.test.ts` |
| — | a pair never has two lines of one family | `market.test.ts` |
| — | no good in `CONTRACT_OFF` appears; bread is a contract good; extract is not | `market.test.ts` |
| `contracts.shares` | a good or Any group appears at difficulty `D` only when its shares at `D` are above 0, with chance shares ÷ the candidates' total shares | — |
| `contracts.fruit` | a line asks for `fruitPer` × amount ≥ its fruit, rounded up to `NICE_AMOUNTS`; the fruit reads `D` and the conditions, never the deadline length or the price | — |
| `contracts.days` | the deadline is the rolled length plus `CONDITION_DAYS` of the conditions the offer carries | `market.test.ts` |
| `contracts.rep-start` | completing `unlock-contracts` sets `rep` and `repDay` to `REP_START` | — |
| — | one day never offers the same company twice in the first `CONTRACT_OFFERS` positions | `market.test.ts` |
| — | final difficulty stays within 0 and `DIFFICULTY_CEILING` | `market.test.ts` |
| — | the list reads `repDay`, so reputation changes during the day do not change it | `market.test.ts` |
| `contracts.miss` | a miss pays the delivered units at the Market price and `penalty × max(PENALTY_FLOOR, 1 − delivered ÷ required)`; all lines full is a completion | `market.test.ts` |
| `contracts.cancel` | the cancel fee is `CANCEL_MIN × clean` at acceptance and the miss penalty at the deadline | `market.test.ts` |
| `contracts.consign` | drop-off fills running contracts in list order, then the Market; a full line passes units on | `market.test.ts` |
| `contracts.conditions` | conditions are distinct and at most `CONDITIONS_MAX`; `short` exactly when the kind is `short`; `pair` exactly when there are two lines; line 2 has `ANY_NEED`; quality and freshness minimums lie in their ranges and are 0 without their condition; `freshness` only when line 1 is fruit; `variety` only when line 1 names a `VARIETY_GOODS` entry, never Carrot, Vanilla, Chilli, Sugar cane or an Any group | `market.test.ts` |
| `contracts.need` | a stack below a line's minimum quality, freshness or variety does not fill it, fills the next running contract it meets, else goes to the Market | `market.test.ts` |
| `infusion.rep` | completion reputation is `REP_DONE[stars] × (1 + 0.25 × infused ÷ required)`; miss and cancel do not use it | `infusion.test.ts` |
| `contracts.get` | `get(pattern)` gives the item identity a good pattern stands for; a pattern that names neither `Plain` nor `Named` stands for Plain | `contracts.test.ts` |
| `contracts.is` | `is(item)(pattern)`: a crop pattern matches Plain and Named unless it names one; oil and bread match by kind; `Alcohol` matches every spirit and cask and `Alcohol(crop)` that crop's spirit, Plain or Named; `Infused` matches infused goods only, while `Jam` matches plain and infused; `NamedProduce` is Named fruit whose purpose is fresh, `OfftypeNamedProduce` Named fruit of another purpose | `contracts.test.ts` |
| `contracts.prize` | `PRIZE_SLOTS` of the first `CONTRACT_OFFERS` positions pay a prize from `COMPANY_PRIZES[company][prizeBandOf(PRIZE_BAND_MIN, eff)]`; `broker` positions pay money | `market.test.ts`, `e2e/contracts-prize.spec.ts` |
| `contracts.prize-pool` | the Named tree and annual groups are the crops with a `NAMED` entry; vanilla is in no group | `market.test.ts` |
| `contracts.prize-vanilla` | Vanilla seeds appear only in the last entries of Whole Cart and Intercrop, as one extra choice | `market.test.ts` |
| `contracts.prize-item` | a paid tree seed carries its variety at quality 0; paid seeds carry crop, variety and count; count from the reward is `ceil(reward ÷ CROPS[crop].seed)` | `market.test.ts` |
| — | a prize offer pays its item and no money | `market.test.ts` |
| `bees.contract` | honey is a contract good only at `BNB_TUNING` and only above difficulty 30, with shares that grow with `D`; a honey line has no quality minimum | `bees.test.ts` |
| `bees.prize` | at `BNB_TUNING` Little Lid can pay a Beehive at `PRIZE_BAND_MIN[1]` and `PRIZE_BAND_MIN[2]`; no other company pays one, and `CONTRACT_TUNING` never does | `bees.test.ts` |
| `contracts.ceo` | with `ceoDay`, a prize position pays Dinner with CEO when its value `k` 37 is below `eff ÷ ceoOdds`, and the rest of the list is the list without `ceoDay`; completing one sets `World.ceo` to `received` and pays no money | `market.test.ts` |
| — | guests may accept, cancel and reorder | `market.test.ts` |

## When you change this

- New Market good: its rows in `GOOD_SHARES` and `SAT_RECOVER`; `unitOf`; its case in `fruitPer` when one unit is not one fruit; `demandItem` and `demandName` for the cards; if it should not be ordered, add it to `CONTRACT_OFF` ([[features/market]]).
- A new good made from a crop in `EXPERT_CROPS`: add it to `productsOf` or `MILLED`, or its Expert does not raise its shares.
- New company: `CompanyId`, `COMPANY_IDS`, `COMPANIES`, a `COMPANY_PRIZES` row, `emptyBook`, an icon in `COMPANY`, its name string. The number of companies decides how many positions have different companies.
- New prize kind: `Prize`, `PrizeTemplate`, `prizeFor`, `payPrize`, `prizeName`, `prizeItem` or `PRIZE_ART`, and its save handling ([[systems/save]]).
- More `broker` ranks or offers: `SLOT_BANDS` needs a row and `CONTRACT_SLOT_MAX` must cover every position, or ids of two days collide.
- Generation constants change the difficulty of every day; check the `#debug-contracts` page, which shows the offers for each difficulty (`rollBoardAtD`) and for each day ([[systems/debug-pages]]).
- `#debug-contracts-balance` edits a copy of `CONTRACT_TUNING`. Sidebar: the game difficulty setting, `broker` rank and sample size; the scalar settings (Conditions: per difficulty point, spread, most, large order size; Difficulty; Order size (fruit) at difficulty 0 and at `DIFFICULTY_CEILING`; Amounts; Pay; Deadline step; Prizes). Left column: the goods table grouped by `Purpose` (Fresh, Preserving, Alcohol) with Offered, starting and final shares, `fruitPer` (read only), price and the starter tick, and an **Any jam** / **Any spirit** row with its shares under Preserving and Alcohol; the condition table (weight, chance, extra deadline days); the condition strengths at difficulty 0 and at `DIFFICULTY_CEILING`; the deadline table; the position table. Right column, from the edited copy once no input has changed for `SETTLE_MS`: six offer cards plus `broker` ones at the Day and Reputation sliders, re-rolled by seed; then, over `rollBoard` at seeds 1 to the sampled count (`sample`, `statsOf`), one pie per partition (conditions per offer, variety asked of line 1, goods per offer, reward kind, stars, deadline kind, deadline length, line kind, lines and Market value by `Purpose`, prize column and prize kind of prize offers), the spread of difficulty, reward, Market value, markup and penalty, each condition's share of offers, and each good's share of offers grouped by `Purpose`; last, a stacked chart of each good's and Any group's chance by difficulty from the shares alone (`oddsOf`). **CSV** downloads every setting beside its default. A setting that leaves a line with no good shows the error in place of the cards and pies.
- New generation number: a `ContractTuning` field, its constant, its place in `CONTRACT_TUNING`, a field or column on `#debug-contracts-balance`, and its row in `toCsv`.

## Decisions

- The list of offers reads reputation, `ceoDay` and `expertDay`, and no other player state. A generator that reads what the player planted or owns can be steered by planting one seed; reputation is earned by delivering, `ceoDay` by closing Necronomicon pages, and `expertDay` by spending skill points on an Expert.
- The player has slight control over what is offered, through the Experts ([[features/family]]). An Expert adds a fixed amount to the shares of three crops and of what is made from them (`EXPERT_CROP_SHARE` for the crop, `EXPERT_PRODUCT_SHARE` for each product), so those goods are picked a little more often and a late good appears a little earlier. It does not choose the goods, the amounts or the difficulty. Both amounts are first values, to be tuned by play.
- The deadline counts from acceptance.
- Contracts state a good; any variety and quality fills it unless the offer carries a freshness, quality or variety condition.
- Difficulty is paid out as a count of conditions: about one more per `1 ÷ CONDITIONS_PER_LEVEL` difficulty points, with a random spread, so offers of one difficulty still differ.
- Conditions are drawn first; the goods are picked without regard to them. `freshness` and `variety` apply only when the good picked can carry them, and one that does not apply is left out, not replaced. So the shares, not the conditions, decide the goods at every difficulty.
- Conditions apply to line 1 only.
- A condition that would leave line 1 with no possible good is dropped and the next one drawn.
- Conditions do not change the markup yet; a large order pays more only through its larger amount.
- One rule decides each question. The shares decide which goods appear at a difficulty; besides them only `CONTRACT_OFF`, the one-unit fruit check and the family rule remove a good, so the share chart on `#debug-contracts-balance` is the chance of a pick.
- Orders are sized in fruit, counted from the recipes, not in Coin. One difficulty asks for the same fruit whatever the good's price, so a cheap fruit is not ordered by the hundred while a processed good is ordered by one. The pay follows the Market price of what is asked.
- The deadline length does not change the order size: a longer deadline is more time, not a larger order. Planting runs in parallel, so time is not what limits the farm; units are.
- Two goods and a large order add `CONDITION_DAYS` to the deadline, for the second chain of work and the handling of more units, without adding fruit.
- The day number and Reputation each give half of `DIFFICULTY_CEILING`. A player who completes no contracts stays at `DIFFICULTY_MAX`; the rest is earned by delivering. The game is balanced around difficulty 40; `DIFFICULTY_CEILING` is the edge for long games.
- Which two positions pay a prize is random; which prize a company pays at a difficulty is fixed. Contracts pay items that money cannot buy.
- The reward and penalty are fixed when the offer is generated.
- No amount is limited by an estimate of what the farm can make. Work does not grow in proportion to units: more of one good shares seed packs, bucket fills and hand stacks, each further kind of good adds most of a crop's work again, and automation removes the limit. A fixed rate per good assumes a fixed farm size, which play contradicts.
- The player sets the order in which running contracts take a delivery, because only the player knows which contract they are saving goods for.
