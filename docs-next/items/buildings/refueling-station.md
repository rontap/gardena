# Refueling station

| | |
|---|---|
| SKU | `buy-refuel` (Build tab `automation`) |
| price | `SKUS['buy-refuel'].price` |
| size | 1 × 1 |
| unlocked by | `unlock-dispatch` |
| demolish | yes |
| cell kind | `'refuel'` |
| recipe kind | `fixed`, pooled ([[features/machines]]) |

Makes vehicle fuel from wood, oil, sugar cane and alcohol, and stores it for vehicles.

## Use

Takes burnable goods; each adds fuel points (`FUEL_WORTH`), up to `FURNACE_CAP` points. When it holds `FUEL_BATCH` points and its fuel store is empty, it works for `FUEL_SECONDS`, sped up by nearby Furnaces, and moves `FUEL_BATCH` L of fuel into the store.

Vehicles take fuel from the store at a route stop or when driven onto it. With **Buy from market** ticked, fuel the store does not hold is bought with money ([[features/vehicles]]).

## Recipe

| input | fuel points each (`FUEL_WORTH`) |
|---|---|
| [[items/other/wood]] | `wood` |
| [[items/produce/oil]] | `oil` |
| [[items/crops/sugar-cane]] fruit | `cane` |
| [[items/produce/spirit]], [[items/produce/cask]] | `alcohol` |

`FUEL_BATCH` points → `FUEL_BATCH` L fuel.

## Connections

Chest input on the left of its tile; no output chest. Vehicle unload spot above ([[systems/building-io]]).

## Screen

Prompt: **Fill**. Hover: **{units}/{cap} units, {store}/{storeCap} L**. Panel: **Buy from market** checkbox.

## Invariants

| id | rule | test |
|---|---|---|
| `machines.refuel-feed` | it takes wood, oil, sugar cane, spirits and casks at `FUEL_WORTH`, plain or infused, up to `FURNACE_CAP` points, and refuses everything else; a left chest and an unloading vehicle feed it; demolishing it drops nothing | `machine.test.ts` |
| `machines.refuel-cycle` | while it holds `FUEL_BATCH` points and its fuel store is empty, `FUEL_BATCH` points become `FUEL_BATCH` L in `FUEL_SECONDS`; Furnaces speed this up, `machinery` does not | `machine.test.ts` |

## Art

`prop-refuel.svg`.

## Sound

Putting an item in plays the machine load sound. Working pushes the `refuel` working cue ([[systems/sound]]).
