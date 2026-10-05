# Crop Variety Station

| | |
|---|---|
| SKU | `buy-research-station` (Build tab `automation`) |
| price | `SKUS['buy-research-station'].price` + `STATION_PRICE_STEP` × the stations on the farm (`skuPrice`) |
| size | 2 × 1 |
| unlocked by | `unlock-crop-variants` |
| demolish | yes |
| cell kind | `'station'` |
| recipe kind | none; studies fruit ([[features/machines]]) |

Studies fruit to raise the farm's familiarity with a crop.

## Use

Takes fruit of any crop. The first fruit fixes the crop and variety. It takes fruit only up to what is left to learn about that crop (`stationRoom`). Each fruit takes `stationSeconds(level)` = `STATION_SECONDS_BASE` + `STATION_SECONDS_STEP` × the crop's current familiarity; neither the `machinery` skill nor Furnaces speed it up. Each fruit studied adds `FAMILIARITY_GAIN` of its variety tier to the crop's familiarity, up to `familiarityMax(crop)`. Reaching that cap grants `FAMILIARITY_POINT` skill points, once ([[features/machines]]).

Familiarity is stored on the farm, not on the station: several stations study the same numbers, and demolishing one loses nothing ([[features/machines]]).

Each station on the farm adds `STATION_PRICE_STEP` to the price of the next one; the count is the stations on the farm when the next is placed (the `station` cells in `World.machines`), so demolishing one lowers the price again.

## Connections

Chest input on the left; no output. Vehicle loading spots; signal input ([[systems/building-io]]).

## Screen

Prompt: **Study**. Hover: **Crop Variety Station**, **{name} · {left} left · {n}%**, or **Nothing left to learn about {name}**. Panel: `station.tsx`. A crop at `familiarityMax` shows a chip **{n} skill point** in the same row as the other study chips, with the skill-point icon. Hover: **Skill point**, **Studying this crop to its last level pays {n} skill point.**

## Invariants

| id | rule | test |
|---|---|---|
| `station.io` | the station takes fruit of any crop; the first fruit locks crop and variety and later fruit must match; one fruit leaves per study, nothing is put out, and an empty station drops the lock | `machine.test.ts` |
| `station.cut` | fruit carries `cut`, `false` when harvested; cut fruit sells, mills and burns like any other, and a stack is cut when either merged part was | `machine.test.ts` |
| `station.many` | a farm may have any number of stations; demolishing one keeps all familiarity, which is stored on the farm | `place.test.ts` |

## Art

`prop-research-station.svg`, groups `off` and `on`. While it studies (`stationWorking`), `station` plays on the screen and `station-lights` on the three lights: two green and one blue, the blue stepping from light to light ([[art/vfx]]).

## Sound

Putting an item in plays the machine load sound ([[systems/sound]]).
