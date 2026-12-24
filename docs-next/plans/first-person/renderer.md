# Renderer

Owner once built: [[systems/view]]. Code goes in `src/game/first/`, beside `src/game/view/`.

## Choice

three.js with `WebGLRenderer`, called directly, no React wrapper: the same shape as Pixi here, a class that owns a canvas and reads `World`. `WebGPURenderer` was rejected because nothing in this scene needs it and Playwright in CI runs without a graphics card. A physics library was rejected because blocking is a rule in the simulation ([[plans/first-person/rules]]).

[[process/stack]] locks the renderer to Pixi. Add three.js there in the same change that installs it. Load the 3D view with a dynamic `import()`, so a player who stays on the map downloads neither three.js nor a model.

## Axes

| | map | three.js | Blender |
|---|---|---|---|
| east | +col | +x | +X |
| south | +row | +z | −Y |
| up | — | +y | +Z |

One unit is one tile in all three. A map heading `h` is `rotation.y = -h`. A three.js camera with no rotation looks north. Keep these conversions in one file; a second copy is where a mirrored farm comes from.

## Two views, one farm

`App.tsx` mounts `MapView` or `FirstView` by the local seat's `view`. Both take the same props and report through the same `onHover` and `onClick`, so `dispatchClick`, `Status` and `Queue` need no second version.

The switch is used constantly, because runs and lenses are on the map. After the first switch keep both renderers alive and stop the hidden one: `app.ticker.stop()` for Pixi, no animation loop for three.js. A hidden view ignores `dirty` and repaints everything when it is shown.

These parts are inside Pixi classes and have to come out first. Each is a move with no visible change:

| now | problem for a second view | becomes |
|---|---|---|
| `bindSound`, `tickSound` in `WorldView` | with the map stopped there is no sound | called by the component that owns the farm, not by a renderer. The menu's backdrop farm uses `WorldView` too: keep what it plays today |
| `VfxLayer.ingest` calls `drainBursts` | the call empties the list, so only one reader gets each burst | one reader outside the views; the visible view gets the bursts |
| `VfxLayer.tick` decides which effects run and draws them in one pass | the 3D view needs the list without the drawing | a function from `World` to `VfxMount[]` |
| `PlotsLayer`, `PropsLayer` choose the stage, the on/off picture, and the water and fertilizer bars while drawing | the choice would be written twice and the views would show different states | functions from `World` and a cell to an `AtlasKey`, and to a list of bars |
| `GroundLayer.tiles` and `sig` | same tiles, same repaint test | a module both ground painters use |
| `paintMeadow` and `raster` return a Pixi `Texture` | three.js needs the canvas | return the canvas; the Pixi layer wraps it |
| `strokeFoot`, `coverFoot`, `hiveFoot` in `map.tsx` | the 3D view outlines the same tiles | exported from `outline.ts` as lists of tiles |

## Smooth movement

The simulation steps every `DT_MAX`, 15 times a second, and a guest's input takes a round trip. Drawn directly, the camera jumps. The mouse and the walk need different answers.

**Turning** is local and immediate. It is camera state and is never late.

**The own gardener** is drawn from a predicted position:

- Each frame the view runs `stepBody` on its own `Point` with the keys held now. It is the simulation's function, so walls and ground speeds agree.
- Predicted positions are kept with their times for the last second. When the simulation has stepped, compare its position with the predicted one from `lag` ago. `lag` is the measured time from sending a `stride` to seeing it in `World`; solo it is at most one step.
- Remove the difference over about 0.2 s. Above one tile, jump: that is a vehicle, a snapshot or a new farm.
- Do not compare with the predicted position of *now*. The simulation is always behind it while walking, so the camera would be pulled back on every step.
- Stop predicting while paused, while **Catching up** shows, and while driving.

This does not change the decision in [[systems/net]] that guests do not predict: the prediction is drawing only and `World` never reads it. Jobs and reach use the simulation's position.

**Everyone else**, animals and vehicles: keep the last two simulated positions and draw between them by time. Do not copy `QUAD_FOLLOW` and `BIRD_FOLLOW` from the map; they move a fixed share per frame, so the result depends on the frame rate.

## Terrain

Height exists in the 3D view only. The simulation stays flat: no rule, speed, reach or path reads it.

- Height comes from `hardnessOf(goodness(rng, col, row))`, a function of the seed, times `RELIEF` (preference, start at 2 tiles). **Do not read `cell.hardness`**: digging and grass set it to 0, and the land would drop under the shovel.
- `goodness` adds a random amount per tile near the house (`BOOST_SPAN`). Average each tile corner over its neighbours, or the yard is covered in spikes.
- One function `heightAt(x, y)` serves the ground mesh, everything placed on it, the camera and aiming. It interpolates the same way the mesh's triangles do, or things float and sink.
- Land under a building is level, blended into the slope around it. Ponds are level and lower than their banks.
- Aiming at the ground follows the ray against `heightAt`, not against a flat plane.

## Ground

- One mesh per 16 × 16 tiles, shaped by `heightAt`, with the `paintMeadow` canvas as its texture once that is shared, repainted by the shared `sig`, at most one per frame. Each repaint paints and uploads the whole picture.
- `paintMeadow` paints reeds, lily pads and tall grass as front views onto the ground. From above that reads well; from eye height they lie flat. Add a switch that leaves out the standing plants, and stand them up as small models from the same scatter positions.
- Tilled plots are a second set of squares just above the meadow, with `dirt-*`, `dirt-edge` and `dirt-inset` and the tint from `wetTint`. Raise them by geometry, not by a depth offset: at a low angle two squares at one height flicker.
- `goodness` and `isPond` work on any tile without generating a chunk, so the meadow can be painted beyond the farm up to the fog. Do not call `generateChunk` for land the player does not own.
- Land outside the farm needs a visible edge, which the map gives by fading it. Use the same `alpha` values as a darker tint, not as transparency.

## Drawing cost

- One `InstancedMesh` per model node and 32 × 32 chunk. A field of one crop is one draw call per chunk.
- Rebuild the instance lists from the `World` indexes on `dirty`, as `view.scan` requires. After changing matrices call `computeBoundingSphere()`: three.js keeps the old sphere, and plants disappear at the edge of the view.
- An `InstancedMesh` has a fixed size. Grow by making a new one at double size and disposing of the old one.
- Every geometry, material and texture has to be disposed of by hand when the view is destroyed. Loading a save makes a new `World`, so a leak grows with each load.
- Target: 60 frames a second at 1920 × 1080 on the integrated graphics of the developer's laptop (Radeon 780M), on a farm of several chunks full of crops. The Radeon has to be selected on purpose; the laptop also has an RTX 4070, and a test on it proves nothing.

## Light and sky

The map has neither. From eye height the sky fills a large part of the picture, so both are needed.

- One sun and one sky light. Their colours and the sun's angle follow `clock.t` through the four phases, blended, with no jump at a phase change. The fog has the colour of the horizon.
- Twilight has to stay bright enough to work in; the Necronomicon's ritual happens then.
- `toneMapping` off, and `colorSpace` set on every texture. Otherwise palette colours shift and no model matches [[art/palette]].
- Shadows: start with none, add one shadow map around the player when the cost target holds.
- Weather is not drawn on the map today and is not part of this plan.

## Effects, bars and items

- `vfx-*` frames are drawn as flat pictures that turn to face the camera around the vertical axis, at the machine's outlet instead of over its tile. The sprinkler sprays are drawn from above and lie on the ground.
- Water and fertilizer bars on plots and the working bar on machines (`meterOf`) face the camera above the plant or machine, shown by the same rule as on the map.
- `vfxReduced()` applies: no head movement while walking, still effects.
- Items on the ground and in the hand: [[plans/first-person/models]].
