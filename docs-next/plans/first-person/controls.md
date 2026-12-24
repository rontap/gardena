# Controls

Owner once built: [[shell]].

## Keys

| input | in 3D |
|---|---|
| mouse | look; up and down stop short of vertical |
| W, A, S, D | walk relative to where the player looks; in a vehicle, drive as on the map |
| left click | the job or the placement at the aim point |
| right click | as on the map: cancel the Build tool, or drop the item in hand |
| Enter | get in or out of a vehicle, unchanged |
| V | switch between 3D and the map |
| Tab | with a panel open, close it and take the mouse back; otherwise free the mouse for the rails, or take it back |

The camera is `EYE` tiles above the ground (preference, start at 1.6). V and Tab are preferences. Both are ignored in a text field, like the walking keys. Tab needs `preventDefault`, or the browser moves the focus.

Walking direction is the camera angle plus the keys, rounded to a `Heading`. Shift with a Build tool keeps the tool selected, as on the map.

## Holding the mouse

The browser's Pointer Lock hides the cursor and gives raw movement. Its rules shape the design:

- It starts only from a click or a key press.
- **Escape always ends it**, and the page cannot prevent that. A request right after an Escape exit must fail by the specification; an exit made by code may be followed by a new request. Do not rely on the `keydown` for Escape arriving while the mouse is held: listen to `pointerlockchange`.
- So a panel closed with its × or with Tab can take the mouse back at once. After Escape the player clicks the farm, and **that click only takes the mouse; it is not a job**.
- A failed request is a normal case with a visible state: the mouse stays free and the farm waits for a click.
- Check the behaviour in Chrome and in the Electron build; both are shipped.

One rule for the rest: **the mouse is held only when no panel, popup or object panel is open and the player has not freed it.** `App.tsx` opens panels by itself when the gardener reaches a chest or the house (`cue`), and each of those paths has to release the mouse. Compute it from the open panel, `recapDay`, `storyBeat` and `world.hud` in one place instead of calling release from each opener.

On release, send `stride` `'none'`: the key-up may go to a panel.

## Aiming

The aim point is the centre of the screen, or the cursor while the mouse is free. `aim(world, ray)` is a pure function, no three.js import:

1. Follow the ray over the tiles it crosses, nearest first.
2. For each tile take the parts of what is on it from `SHAPE` ([[plans/first-person/rules]]), by cell kind and by stage for crops and trees. If the ray enters a part, the target is that tile. A ray that passes beside a trunk or a barrel goes on to what is behind it.
3. Otherwise the target is the point where the ray meets the ground.
4. Pass the result to `clickHit(world, wx, wy, 'off')`: the tile's centre for a part, the exact ground point otherwise. `clickHit` keeps choosing between a sprinkler, a valve, a sensor's panel, an item on the ground and the tile.

- Bare ground beside a trunk or a machine, but on its tile, still picks the tree or the machine, as on the map. Nothing else can be on that tile.
- Crops are the one exception to true size. Keep them low in the table: with true heights, a front row of Sugar cane takes every click meant for the plot behind it.
- An item on the ground is hit through `dropRect` on the ground, as on the map.
- Vehicles are found by tile (`parkedAt`). Give the tile a vehicle is on the vehicle's height.
- The hover line, the outline and the click all use this one result, once per frame.

The aim mark takes its colour from `cursorFor`, so the player sees the kind of job before clicking, as the map's cursor shows it. Out of reach it is dimmed and the hover line says why; a control that does nothing has to say so.

## Placing

The building's model is drawn half transparent at the aimed tile, and its footprint is outlined on the ground, red when `world.prompt` does not answer `place`. The Furnace's and the Beehive's areas are outlined from `coverFoot` and `hiveFoot`. A ray that meets no ground places nothing.

**The scroll wheel turns the building** (developer, 2026-12-24: looks only). Quarter steps for a square footprint, half turns for any other, because the footprint does not change. Input and output sides, loading spots and signal inputs stay where they are; only the model, its `SHAPE` parts and its effects turn. The turn is saved and every player sees it. The map does not show it, and its wheel keeps zooming.

The player can place a building on their own tile and then stands inside it; `first.leave` covers this ([[plans/first-person/rules]]).

## Map tools

Selecting a map tool ([[plans/first-person/_index]]) or a lens in 3D sends the command for the map view first, then selects the tool. The map opens centred on the gardener at the last zoom. A Command Center row that opens a lens (`goNotice`) does the same.

On the map the seat has the map's rules, so a click there walks the gardener. That is intended.

## What was positioned by the flat camera

| on the map | in 3D |
|---|---|
| `ObjectHud`, placed with `cam` and `TILE` | a fixed place beside the centre of the screen; the mouse is free while it is open |
| speech over the gardener | a line above the bottom edge; the speaker is the camera |
| hovered and highlighted tiles, SVG outlines | lines on the ground from the same tile lists |
| queue marks over tiles | none; the job list panel shows them, and every job is within reach |
| Buy land buttons | none; they belong to the Expansion lens, which is on the map |

## Driving

The camera sits at the driver's head and turns with the drawn heading; the mouse looks around from there. `Dash` stays as it is. Its buttons need a free mouse, so the player presses Tab first. The Tractor's working width has to be visible on the ground from the seat: outline the tiles from `boomHits`.

## Browser tests

Existing specs aim through `screenOf`, which reads the map's camera. They stay on the map and need no change. A 3D spec needs a hook on `window` that sets the look direction and returns `aim`, because holding the mouse is unreliable in a headless browser.
