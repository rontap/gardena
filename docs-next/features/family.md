# Family

Code: `SKILLS`, `EXPERT_CROPS`, `expertCropsOf`, `expertTier`, `expertGain`, `seedBankQuality`, `jamRotMul` in `defs/skills.ts`, `sim/family.ts` (picking, known and open), `skillTier` and `hasSkill` on `World`, `ui/family.tsx` and `ui/tree-panel.tsx` (the panel); each effect is applied where its feature is computed; see [[code-map]].
Unlocked: from the start. Some skills also need a research row.

## Purpose

The family is the farm's skill tree. Odd ended days earn a skill point, and points buy lasting bonuses: the gardener walks faster and grows better crops, the husband runs machines faster and gets land and vehicles further, the daughter sells for more and gets more contracts. Ranks cost more points each, so the player spreads points or specialises. Skills never unlock content; research and contracts do that.

The Experts give the player slight control over what Contracts offer. A farm that grows Raspberry, Apple and Cherry can buy **Rose Expert**, and the offers then ask for those crops, and for what is made from them, a little more often ([[features/contracts]]).

## Rules

### Points

`World.points` is one bank for the whole farm. It grows by `pointsForEndedDay`: `POINTS_PER_DAY` at the end of an odd day (ended days 1, 3, 5, …) and 0 at the end of an even day ([[features/weather-day]]). It also grows by `FAMILIARITY_POINT` when a crop's familiarity reaches `familiarityMax` ([[features/machines]]), by skill-point prizes from contracts ([[features/contracts]]), by the skill-point entry of a burrow, 1 a find ([[features/burrow]]), and by `NECRO_PAGE_POINT` for each Necronomicon page a ritual closes ([[features/necronomicon]]). Rank *n* of any skill costs *n* points.

### The tree

Skills (`SkillId`, `SKILLS`) form three trees, one per family member, each starting at a skill with no parent. A skill has a `parent`, a `maxTier` (1 or 3 ranks), an optional research `gate`, and an `effect`.

```
gardener   boots ─┬─ tending
                  ├─ seed-bank ── rose-expert, tropical-expert, nightshade-expert, dry-warm-expert, careless-expert
                  ├─ grafting
                  └─ mycologist
husband    bulk-up ─┬─ machinery ── driving-classes
                    └─ inherit-land
daughter   saleswoman ─┬─ jam
                       ├─ specialty
                       └─ broker ─┬─ industrial
                                  └─ export-contracts
```

- **Open**: no parent, or the parent has at least one rank (`skillOpen`).
- **Known**: no parent, or the parent is open (`skillKnown`). A skill that is not known shows as **Unknown**, **You do not know what this does.**
- A known skill whose research gate is not done shows its real name, disabled.

**Get skill** (`pickSkill`, a command) takes the next rank when the skill is known, open, its research is done, it is below `maxTier`, and the bank holds that rank's cost. Only the host picks: a guest's `pickSkill` is dropped ([[systems/net]]). Ranks are never refunded.

### Skills

Percentages add per rank; they do not compound.

| skill | name | ranks | research | effect |
|---|---|---|---|---|
| `boots` | **Boots** | 3 | | + `BOOTS_STEP` per rank to the walk factor of untilled ground, grass, Infertile soil and tilled plots; paving, ponds and buildings keep their factor ([[systems/commands]]) |
| `tending` | **Careful tending** | 1 | | **Tend** a growing plant or an out-of-season tree once, for happiness ([[features/plants]], [[features/trees]]) |
| `seed-bank` | **Trusted seed bank** | 1 | | bought seeds come with quality `SEED_BANK_QUALITY` ([[features/inventory]]) |
| `rose-expert` | **Rose Expert** | 1 | `unlock-advanced-plants` | raspberry, apple, cherry; see **Experts** |
| `tropical-expert` | **Tropical Expert** | 1 | `unlock-advanced-plants` | coffee, vanilla, sugar cane; see **Experts** |
| `nightshade-expert` | **Nightshade Expert** | 1 | `unlock-advanced-plants` | tomato, chilli, potato; see **Experts** |
| `dry-warm-expert` | **Dry Warm Expert** | 1 | `unlock-advanced-plants` | grape, olive, apricot; see **Experts** |
| `careless-expert` | **Careless Expert** | 1 | `unlock-advanced-plants` | wheat, soybean, lavender; see **Experts** |
| `grafting` | **Tree Grafting** | 1 | | chopping a tree also drops `CHOP_GRAFTS` grafts of its species and variety ([[features/trees]]) |
| `mycologist` | **Mycologist** | 3 | | each grown tree's mushroom chance + `MUSHROOM_MYCOLOGIST` per rank, before the happiness factor ([[features/mushrooms]]); each chunk's daily burrow chance + `BURROW_DAY_MYCOLOGIST` per rank ([[features/burrow]]) |
| `bulk-up` | **Bulk up** | 3 | | hand and slot stack limits + `BULK_UP_STEP` raw, + `BULK_UP_CRAFTED_STEP` processed, per rank ([[features/inventory]]) |
| `machinery` | **Machinery** | 3 | `unlock-grinder` | machines that run on time work + `MACHINE_PCT` % faster per rank (`machineMul`, [[features/machines]]) |
| `driving-classes` | **Driving classes** | 3 | `unlock-vehicles` | vehicles + `DRIVE_PCT` % top speed and acceleration, − 5% fuel use per rank ([[features/vehicles]]) |
| `inherit-land` | **Inherit land** | 3 | `unlock-expand` | one expansion permit per rank ([[features/expansion]]) |
| `saleswoman` | **Saleswoman** | 3 | | every Market sale + `SALE_PCT` % per rank ([[features/market]]) |
| `jam` | **Still good for jam** | 3 | | fruit below `JAM_ROT_FRESH` freshness, on the plant or held, loses freshness `JAM_ROT` × rank slower |
| `specialty` | **Specialty Maker** | 3 | `unlock-preservatives` | Named jam, spirits, wine and cider sell + `SPECIALTY_PCT` % per rank |
| `broker` | **Broker** | 3 | `unlock-contracts` | one more contract offer and one more running contract per rank ([[features/contracts]]) |
| `industrial` | **Industrial farmer** | 3 | `unlock-contracts` | money contracts pay + `INDUSTRIAL_PCT` % per rank |
| `export-contracts` | **Export contracts** | 1 | `unlock-contracts` | **Swap offers** in the Contracts window, once a day: every offer not taken today is replaced by a new one (`swappedToday`, [[features/contracts]] Swapping offers) |

### Experts

Five skills, each one rank, parent `seed-bank`, research `unlock-advanced-plants` and no other. Each covers three crops (`EXPERT_CROPS`, `ExpertId`):

| skill | crops | what the group has in common |
|---|---|---|
| `rose-expert` | raspberry, apple, cherry | the rose family |
| `tropical-expert` | coffee, vanilla, sugar cane | tropical climate |
| `nightshade-expert` | tomato, chilli, potato | the nightshade family |
| `dry-warm-expert` | grape, olive, apricot | dry warm climate |
| `careless-expert` | wheat, soybean, lavender | low care |

A crop belongs to one Expert. Carrot belongs to none. Coffee and soybean exist only with `DLC_BnB` ([[features/bees]]); the skill covers them whether or not the game has the DLC, and the detail panel lists them only with it.

For each crop of an owned Expert (`expertTier` is that Expert's rank, 0 when not owned):

| crop | effect |
|---|---|
| annual | ripens with + `EXPERT_QUALITY` × rank × happiness more quality (`expertGain`, [[features/plants]]) |
| tree: apple, cherry, apricot, olive | each end of day out of season adds `EXPERT_TREE_CHANCE` × rank to the tree's chance of turning in season; tree fruit has quality 0, so there is no quality effect ([[features/trees]]) |
| any | Contracts offers ask for the crop and for what is made from it more often, from the next day ([[features/contracts]]) |

An Expert does not change the chance that a Plain plant turns Named ([[features/plants]]).

## Screen

- **Family** on the left rail opens the tree panel (`TreePanel`, shared with Research): one chart per family member, each skill a card with its name, rank and next rank's cost (**{n} points**); hovering shows its description for the next rank (`skillBlurb`). Double-click a skill card runs `pickSkill` (the same command as **Get skill**).
- The selected card's detail says why it cannot be taken: **Needs {names} first.** (the research gate, else the parent skill), **Needs {n} points.**, **Done** at the last rank; a guest sees **Only the host can choose a skill.**
- An Expert's detail lists what it affects in the same rows as **Unlocks Skills** (`UnlockBlock`, `UnlockRow`): **Affects Crops** with one row per crop of the group, then **Affects Goods Made From Them** with one row per contract good made from those crops (`derivedOf`, kept when the good is on in `tuningOf`). Each row has the item face (`lineItem`, `faceGfx`) and the name (`stallGoodName`). A crop whose seed pack needs `DLC_BnB` is listed only in a game that has it. The description states the effects and does not name the crops.
- Footer: the bank, **{n} point to spend** / **points to spend**.
- Command Center: a row while points are unspent; clicking it opens Family.

## Guest

A guest can open the panel but not pick: skills are the host's choice.

## Save and sync

Saved: `family.owned` (skill and rank) and `points`. The digest carries `owned` and `points`. The Experts owned at the last day change are saved with Contracts (`expertDay`, [[features/contracts]]).

## Art

Skill icons `src/assets/skills/skill-{id}.svg`, one per skill for every rank; `skill-point.svg`, `skill-unknown.svg`, `skill-locked.svg` ([[art/svg]]). An Expert has no file of its own: `skillInner` draws the fruit face of the first crop of its group over `skill-better.svg`. `skill-mycologist.svg` is a Fly agaric with a Truffle at its foot.

## Invariants

| id | rule | test |
|---|---|---|
| `family.pick` | rank *n* costs *n* points; a pick needs known, open, research done, below `maxTier`; only the host picks | `family.test.ts` |
| `family.cost` | rank *n* of a skill costs *n* points from `World.points` | `family.test.ts` |
| `day.points` | an odd ended day grants `POINTS_PER_DAY`; an even ended day grants 0; ended days 1 through 80 grant 40 | `day.test.ts` |
| `family.skills` | `SKILL_IDS` is the one pool, in the tree's drawing order; `DEPRECATED_SKILL_IDS` stay in `SKILLS` and are never known; a skill is known when its parent is open and its research is done | `family.test.ts` |
| `family.lens` | the Water need lens needs `unlock-auto-irrigation`, the Land quality lens `unlock-expand`, the vehicle lens `unlock-vehicles` | `family.test.ts` |
| `family.jam-rot` | `jam` slows the loss of freshness below `JAM_ROT_FRESH` by `JAM_ROT` × rank | `family.test.ts` |
| `family.grafting` | chopping drops `CHOP_GRAFTS` grafts only with `grafting`; wood always | `family.test.ts` |
| `family.specialty` | `specialty` raises Named jam, spirit, wine and cider | `family.test.ts` |
| `family.mycologist` | `mycologist` is one skill with three ranks under `boots`, no research; its description names the Rain mushroom chance at half happiness and both daily burrow chances for that rank | `skills.test.ts` |
| `family.expert-set` | every grown crop but Carrot is in exactly one Expert's `EXPERT_CROPS`; each Expert is one rank under `seed-bank`, gated on `unlock-advanced-plants`; no `better-*` skill exists | `skills.test.ts`, `research.test.ts` |
| `family.expert-gain` | `expertGain` is `EXPERT_QUALITY` × owned rank × (happiness ÷ `HAPPY_MAX`) for a crop of an owned Expert, 0 for any other crop; no skill changes the chance of a Named variety | `skills.test.ts`, `varieties.test.ts` |

## When you change this

- A new skill: a `SkillId`, a `SKILLS` row with its parent and gate, a `SkillEffect` arm read where the feature computes, name and description in `skills.json` with numbers passed in, and an icon. The tree places it from `parent`.
- A new Expert: a `SkillId` ending in `-expert`, an `EXPERT_IDS` entry, an `EXPERT_CROPS` row, a `SKILLS` row from `expert()`, and a name message `skills_{id}_name`. Its quality, tree chance and contract shares follow from `EXPERT_CROPS`.
- A crop added to an Expert: an `EXPERT_CROPS` entry. A good made from that crop and offered by Contracts goes in `productsOf` or `MILLED` in `feature-contracts/market.ts`, or the Expert does not raise its shares.
- A research row that gates a skill: the gate is on the skill (`gate`), and the Research tree lists it automatically ([[features/research]]).

## Decisions

- One bank of points and one set of owned skills for the whole farm; no member owns a skill. The three members only group the tree.
