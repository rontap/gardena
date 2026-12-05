# How to add a crop

Annual crops. A tree species also needs a `TREES` row and tree art: [[features/trees]].

## Ask the developer first

- Base game or a DLC? A DLC crop is gated by its feature flag (`FeatureFlag`, [[systems/world]]). The rule: logic goes in the base game, and the DLC adds only items and recipes. A crop's rule (`waterMidMul`, a negative `fertUseMul`, `weedDropPerDay`) is a field of every crop, whichever crop sets it; a DLC crop brings its seed pack, contract goods and Almanac row, and the research that opens the pack stays in the base game.
- The rule the crop adds, if any. A rule that is an existing `CropDef` field at a new value needs no new code. A new rule: see **A new crop rule** below.
- The numbers: class (`root`, `grain`, `fruit`), `growSeconds`, `waterUsePerSec`, `waterTolerance`, `fertTolerance`, `fertUseMul`, `sale`, `seed`, `rotSeconds`; the pack price; the research row that opens the pack and the one that shows it; the contract shares (`GOOD_SHARES`) and price recovery (`SAT_RECOVER`).
- Named variety or none. None is the default for a new crop; a Named variety also needs a `NAMED` entry, art for it and the roll ([[features/plants]]).
- Where seeds come from: a Seed silo pack, or tokens only (as for vanilla, which has no pack; [[features/tokens]]).
- The art and the player text. Text is final copy, per [[process/user-facing-text]] and [[process/lexicon]].

## Read

- [[features/plants]] — the rules a crop's numbers feed.
- [[features/research]], [[features/inventory]] — what opens a pack and how the Seed silo sells it.
- [[features/market]], [[features/contracts]] — the Market good and the contract tables.
- [[features/almanac]] — the row and the stat lines come from the tables below.
- [[art/svg]] — the SVG groups.
- [[items/crops/_template]] — the crop page.

## Steps

1. Art: `src/assets/crops/crop-{id}.svg` with groups `sprout`, `grow`, `ripe`, `dead`, and `src/assets/fruits/fruit-{id}.svg` with group `base` ([[art/svg]]).
2. `sim/ids.ts`: `AnnualId`, `ANNUAL_IDS`, `emptyFamiliarity`, and `SkuId` `pack-{id}`. `packSku` builds the pack id from the crop id. `PLANT_CROPS`, `GROWN_IDS` and `STALL_IDS` follow from `ANNUAL_IDS`.
3. `defs/crops.ts`: a `CROPS` row, a `CROP_NAME` row and a `NAMED_NAME` row. `defs/varieties.ts`: a `NAMED` entry, `undefined` when the crop has no Named variety.
4. `defs/contracts.ts`: `crop('{id}')`, a `Fruits` entry and a group (`Utility` for a crop grown for a machine, otherwise `BaseProduce`, `MidProduce` or `AdvProduce`). `defs/contracts.h.ts`: the `declare const`, the `type`, the `Fruits` entry and the group tuple.
5. `sim/feature-contracts/market.ts`: `SAT_RECOVER` and `GOOD_SHARES`. A DLC crop is also added to `BNB_GOODS`, so contracts ask for it only at `BNB_TUNING`.
6. The seed pack: `SKUS['pack-{id}']` in `defs/research.ts` with its price, `unlock` and `show` (a research id or `'start'`); a DLC crop sets `flag`, and the research row that opens it still runs in a game without the flag ([[features/research]]; the tree's detail lists only the packs the game has). `sim/item.ts`: `SKU_LABEL`, `skuText` and `skuItem`.
7. The view: the crop and fruit imports and the `CROPS`, `FRUIT` and `GRAFT_CUTTING` tables in `view/svgs.ts`; the imports and the `CROP` and `FRUIT` tables in `view/atlas.ts`; `CROP_LABEL` in `sim/prompt.ts`; `LINE` in `ui/debug-balance-chart.tsx`.
8. A DLC crop only: add its id to `BNB_ROWS` in `ui/feature-almanac/nav.tsx`, so the Almanac row is hidden without the flag.
9. Text: `names_crop_{id}` and `names_sku_pack_{id}` in `messages/en/names.json`; `catalog_crop_{id}` in `messages/en/catalog.json`. The pack description is the shared `catalog_sku_pack`.
10. Run `npx tsc -p tsconfig.app.json --noEmit`. Every table keyed by the crop id types that lacks the new row is an error. Then update the tests that list every crop: `plants.annual` (`crop-rules.test.ts`) and the familiarity counts (`machine.test.ts`), and the store list in `world.test.ts`.

Everything else follows from the id lists: the Almanac Fruits list, the Market box, the Grinder rows, the Compost box's seed rows, the graft rows, the Seed silo, `statsOf` and the debug pages.

## A new crop rule

1. Add the field to `CropDef` (`defs/crops.ts`) and to `Stats` (`sim/modifiers.ts`), set it in `apply`, and give every existing crop the neutral value in `CROPS`. Do not make the field optional; a later crop, in any DLC, sets it the same way.
2. Put the rule in the step that reads the field (`tickField` in `feature-field/field.ts` for growing plants), not in the crop's own code.
3. Every place that reads the value the rule changes must read the new field: the sim, the view layers, the Almanac stat lines, the Inspect bars and the hover text, the Command Center rows and the sensors. A grep for the old read (for example `waterMid`) lists them. The UI shows what the game does: a rule the player cannot see is a bug.
4. Write an invariant for the rule in [[features/plants]] and a test that sets the field on one crop and shows the other crops unchanged.

## Check

- `npx tsc -p tsconfig.app.json --noEmit`: no new errors.
- `npx vitest run --dir src` and `node scripts/no-defensive.mjs`.
- `#atlas` shows the crop's four stages and its fruit ([[art/svg]]).
- A game with and without the flag (`?start=unlock` and `?start=now`, [[menu]]): the pack, the Almanac row and the Market box appear only where the crop belongs.

## Update the docs

- [[items/crops/_template]] → `items/crops/{id}.md`, and the list in [[items/_index]].
- [[features/plants]] — the invariants table for a new rule.
- [[features/research]] — the row that opens the pack.
- [[features/contracts]] — `BNB_GOODS`, for a DLC crop.
- [[features/almanac]] — `BNB_ROWS`, for a DLC crop.
