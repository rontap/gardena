# First-person 3D view

Being built: [[plans/first-person/tasks]] says what runs. A second renderer draws the same `World` in 3D from the gardener's eyes. The Pixi map stays and the player switches between the two during play. When a task here is built, its rules move to the owning `docs-next` page and leave this folder.

- [[plans/first-person/rules]] — what changes in `sim/`: the seat's view, walking in any direction, blocked tiles, reach.
- [[plans/first-person/renderer]] — three.js, what the two views share, smooth movement, ground, drawing cost.
- [[plans/first-person/controls]] — mouse, keys, aiming, panels, the switch to the map.
- [[plans/first-person/models]] — Blender scripts, file and node names, textures, what gets a model.
- [[plans/first-person/driving]] — the vehicles' moving nodes and sizes, for the coder who builds driving.
- [[plans/first-person/tasks]] — the order of work and when each task is done.

## Decided by the developer, 2026-12-21

1. **Rules differ per player.** For a player in 3D, buildings, trees and rocks block walking, and a job works from about two tiles away without walking. A player on the map keeps the map's rules. Both can be on one multiplayer farm.
2. **3D covers** hand work, driving, panels and placing single buildings. Pipes, fence and paving runs, wires, vehicle routes and lenses are done on the map, opened with one key.
3. **Look:** low-poly models with pixel-art textures, close to the SVG drawings.
4. The renderer was left to the technical lead: three.js.
5. **A thing is as large as it is drawn, not as large as its tiles** (2026-12-24). Most drawings leave part of the footprint empty, and 3D keeps that: walking, aiming and the model all follow the drawn shape. The gardener walks between the trunks of trees planted side by side. This holds for every building, tree and rock, and for everything added later.
6. **Models may be moderately complex.** A machine is a real object with depth and separate parts, not a textured box.

7. **Hardness is the height of the land** (2026-12-24): harder ground is higher. The terrain is smooth. Minecraft is an inspiration for the look, not for the structure: no block steps. [[plans/first-person/renderer]], Terrain.
8. **The first iterations do not touch the map view.** The 3D view reads `World` and `src/game/defs/` and has its own drawing code; nothing is moved out of the Pixi classes yet.

## How the answers were read

Each line is an assumption. Build it as written unless the developer changes it.

- **Map tools** are the Build tools aimed at an edge, a corner or a run: `buy-pipe`, `buy-valve`, `SPRINKLER_SKU`, `buy-fence`, every `isFloorSku`, wires, and Demolish, whose target can be a pipe, a sprinkler or a wire. Selecting one in 3D switches to the map. Every other Build tool places in 3D, taps, wells and sensors included.
- **The map does not switch back by itself** when a map tool is put down. The key does it.
- **Sensors do not block walking.** They are drawn sunk into the ground, and a Pressure plate has to be walked on. Fences do not block either: [[features/fences]] says the gardener walks through them.
- **Placing a building has no reach**, as on the map. Reach is for jobs.
- **Driving keeps its rules.** Vehicles slow down on a building's tile and are not blocked by it, so the camera passes through walls while driving.
- **Walking speed is still read per tile.** On a tree's or a building's tile the factor is `WALK_BUILDING`, beside the trunk too, so an orchard is slower to cross than open ground.
- **Walking in 3D stops at the outer edge of the `FADE` tiles.** Keyboard walking on the map has no limit, and in 3D the player would walk off the drawn ground.

## The four things most likely to be done wrong

1. Letting the 3D view move the gardener. `view.read` holds for both views: the view may draw the gardener ahead of the simulation, and only a command moves them.
2. Aiming with three.js mesh intersection. Aiming is arithmetic on `World`, so it can be unit tested and does not depend on a model's shape ([[plans/first-person/controls]]).
3. Sending a walking command per mouse event ([[plans/first-person/rules]], Command rate).
4. Making models before the developer has walked the farm with plain boxes. Eye height, field of view and reach decide how large a door, a crop and a fence must be.
