# Sensors

Code: device classes in `sensor.ts`, `evalSensors` in `nets.ts`, `armWireBody`, `placeWireBody` and `deleteWireBody` on `World`, port hits in `view/hit.ts` (`PORT_HIT`), `dispatchClick`, `toolLensOf` and `sensorArmed` in `App.tsx`, tuning panels in `ui/objecthud.tsx`, the Sensors shelf (`logic`) in `defs/shelf.ts`; see [[code-map]].
Unlocked: `unlock-sensors` (parent `unlock-irrigation`) shows the Sensors shelf and the Sensors lens; `unlock-advanced-sensors` and `unlock-smart-irrigation` open more devices ([[features/research]]).

## Purpose

Sensors let the farm react without the player watching it. A sensor reads something (a thirsty plant, a ripe field, the weather, a vehicle on a tile) and sends a signal along a wire; logic devices combine and shape signals; machines, pumps, sprinklers, valves and lamps act on them. The player builds small circuits, such as a sprinkler that runs only while a plant in the field is thirsty, or a machine that pauses while its output chest is full.

## Rules

### Devices

Every device is a 1 × 1 building bought from the **Sensors** shelf of Build, in two groups: **Signal** (Lever, Button, Lamp, Logic gate, NOT gate, Pulser, Counter) and **Readers** (Water, Fertilizer, Harvest, Variety, Weather and Day sensors, Pressure plate). The Wooden fence is on the same shelf ([[features/fences]]). The Traffic light and the Vehicle dispatcher are on the Vehicles shelf ([[features/vehicles]]). Placing a device keeps the Build tool selected.

| group | page |
|---|---|
| crop sensors: Water, Fertilizer, Harvest, Variety | [[items/buildings/sensors-crop]] |
| environment sensors: Weather, Day, Pressure plate | [[items/buildings/sensors-environment]] |
| logic devices: Lever, Button, Lamp, Logic gate, NOT gate, Pulser, Counter, Traffic light | [[items/buildings/sensors-logic]] |
| Vehicle dispatcher | [[features/vehicles]] |

Every sensor SKU is shown from `unlock-sensors`; each is bought after its own research row (`SKUS[id].unlock`): Pulser and Counter after `unlock-advanced-sensors`, the Day and Weather sensors after `unlock-smart-irrigation`, the Variety sensor after `unlock-crop-variants`, the Water sensor after `unlock-auto-irrigation`, the Traffic light after `unlock-dispatch`.

Buildings with signal ports, how wires combine, held outputs and the order of a step: [[systems/signals]].

### Where a reader looks

A crop sensor watches the eight tiles around it; the Pressure plate watches those eight and its own tile. On a fence tile that closes a fenced area, either watches the inside of that area instead; on a fence that closes nothing it reads 0 ([[features/fences]]). The Weather and Day sensors read the day, not tiles.

### Wiring

Wires are drawn in the Sensors lens. The lens turns on by itself while the Sensors shelf is open or a sensor is the selected Build tool (`toolLensOf`), and placing a sensor locks it on (**Lock view**, [[shell]]).

In the Sensors lens each port is a disc of radius `PORT_HIT` at its place on the tile ([[systems/signals]]). A tap on an output disc picks it (`armWire`); a tap on an input disc then draws the wire from it (`placeWire`). Drawing a wire between two ports that a wire already joins removes that wire instead (**Remove wire**). A wire is refused when either end is not a port the tile has, and when it would close a loop through devices that work out their output in the same step (**Cannot loop**, `wouldCycle`). With Demolish selected, a tap on a wire removes it (**Demolish wire**). Demolishing a device removes every wire on it.

A tap on the body of a device, in any lens, runs the device's own action: **Flip lever**, **Press button**, or **Tune {name}** to open its panel.

### Pump input

A pump has a signal input. Unwired, or with the input off, it draws water into its tank; with the input on it does not draw, and the water already stored can still be taken ([[features/water]]).

## Screen

- The Sensors lens (**Sensors**, `hud_lens_sensors_blurb`) draws wires, ports and the tiles each reader watches; hovering a reader shows the tiles it watches as a wash.
- Hover on a device: **{name} - on** / **{name} - off**; on an open fence: **open fence, close it to turn the sensor on**.
- Tuning panels open under **Send signal when...** (`objecthud.tsx`); each device's settings are on its page.
- Prompts: **Cannot wire here**, **Cannot loop**, **Remove wire**, **Demolish wire**; a machine paused by its input shows **Paused by wire**.

## Guest

A guest can place, wire, tune and demolish devices, and flip levers and press buttons.

## Save and sync

Saved: the wires and each device's settings and state ([[systems/signals]]). The digest carries each device's input and output values ([[systems/net]]).

## Art

Device art is on each device's page. Wires and ports are drawn by the overlay layer in the Sensors lens ([[systems/view]]).

## Invariants

| id | rule | test |
|---|---|---|
| `sensors.fence-place` | a fence then a sensor, or a sensor then a fence, give the same tile: sensor and fence | `sensor.test.ts` |
| `sensors.fence-delete` | the first Demolish on a sensor-and-fence tile removes the sensor and its wires; the fence stays | `sensor.test.ts` |
| `sensors.fence-range` | a fenceable sensor on a closing fence reads the fenced area's inside; on an open fence it reads 0; inside a ring but off the fence it reads its usual tiles | `sensor.test.ts` |
| `sensors.logic` | the Logic gate's mode is OR or AND, OR when placed, and is saved | `sensor.test.ts` |
| `sensors.pressure` | the Pressure plate reads its ticked kinds on its own tile and the eight around it; with nothing ticked it reads 0 | `sensor.test.ts` |
| `sensors.variety` | the Variety sensor has Plain ticked when placed and counts trees; with nothing ticked it reads 0 | `sensor.test.ts` |
| `sensors.weather` | the Weather sensor reads today's weather, with Clear ticked when placed; with nothing ticked it reads 0 | `sensor.test.ts` |
| `sensors.pump` | an unwired pump draws water; a pump with its input on does not; its stored water still fills | `sensor.test.ts` |

## When you change this

- A new device: [[systems/signals]] **When you change this**; a row on its device page and the shelf group in `defs/shelf.ts`; add its SKU to `SENSOR_CELL_SKUS` (`SENSOR_LENS_SKUS` is that list) so the Sensors lens comes on while it is selected.
- A new reader that should watch fenced areas: set `fenceable` ([[features/fences]]).
- Port positions: the lens draws the disc where `portXY` puts it, and the disc is the hit area; change both together.
