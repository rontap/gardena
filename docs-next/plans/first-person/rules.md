# Rules in the simulation

Owners once built: [[systems/commands]], [[systems/net]], [[systems/save]].

## The seat's view

`Seat.view: 'map' | 'first'`, required. A new command sets it; a guest may send it. It decides both the rules for that seat and which component `App.tsx` mounts for the local seat. There is no second copy in React state or `Settings`: two copies can differ, and then the picture and the rules differ.

It belongs in the simulation because every player's copy of the farm has to move each gardener by the same rules.

- **Save:** a field of `SaveSeat`. The multiplayer snapshot is the save, so leaving it out would put every 3D player back on the map each time anyone joins or resyncs. `rebase()` does not clear it.
- **Digest:** in the `seats` section of `digestParts`.
- A new seat (`liveSeat`) and the main menu's backdrop farm are `'map'`.
- Changing view clears the job list, the work timer, bucket filling, `way` and walking input, as walking does today. A job accepted under one view must not finish under the other's rules.
- The save shape and the command shape both change. `hello` compares `GAME_VERSION`, so this needs a version from the orchestrator before release ([[process/versions]]).

## Walking in any direction

`Act.stride` carries `x, y` of −1, 0 or 1 today. It becomes `dir: Heading | 'none'`, where `Heading` is a whole number from 0 to 255: a full turn in 256 steps, 0 = east (+col), increasing towards south (+row), the same sense as `pose.heading` of a vehicle. The map's keys send multiples of 32. One command shape for both views.

- The unit vectors are one table, built once, each component rounded to a multiple of 1/4096. `Math.cos` and `Math.sin` can differ in the last bit between browsers; the rounded table does not.
- Never send the camera angle itself. It is a float, it changes every frame, and no rule reads it.

**Command rate.** Turning the mouse while walking changes the heading every frame.

- Send at most one `stride` per `DT_MAX` of real time, and only when the `Heading` or the walking state changed. `World.log` keeps `LOG_CAP` commands and a guest that falls off it makes the host pause everyone and snapshot.
- `strideBody` calls `ping()`, which redraws every field layer and re-renders the HUD. That is unnoticed at one call per key press and costly at `DT_MAX` rate. Nothing on screen reads `stride`, so remove the call, and check `onPing` in `App.tsx`, which uses the same event to notice entering a vehicle.

## Shapes

One table in `src/game/defs/`, `SHAPE`, gives each cell kind a short list of parts. Walking, aiming and the models all use it. No second table of heights or widths anywhere.

```
Part = { x0, y0, x1, y1, from, to }     x, y in tiles from the footprint's north-west corner
                                        from, to = height above the ground, in tiles

tree, seen from the side                 seen from above (1 x 2 tiles)

      .-------.   crown: from >= HEAD     +-----+
      |       |   aimed at,               |     |
      '--. .--'   never blocks            |  #  |   trunk: 0.3 wide,
         | |                              |     |   middle of the footprint
      ___|_|___   trunk: from 0, blocks   +-----+
```

- A part blocks walking when its cell passes `blocksBody` and the part starts below `HEAD` (preference, start at 1.8 tiles). `blocksBody(cell) = isSolid(cell) && !isSensor(cell)` in `plot.ts`. `isSolid` exists for vehicles and paving; do not change it.
- Crops, weeds and grass have parts too, for aiming only.
- **Width comes from the drawing.** Measure the filled extent of the SVG; most props leave a margin at the sides, and the field silos, the Infuser and the Pot still leave a quarter of a tile each side.
- **Depth is not in the drawing.** An SVG is a front view: its vertical axis is height, not north to south. The Furnace is drawn 1.5 tiles tall on a footprint two tiles deep, and nothing drawn says how deep it is. Choose the depth inside the footprint, wide enough to look right from the side, and show it to the developer with the model.
- Trees: a trunk 0.3 tiles wide, the developer's number. Sapling and stump block with the same trunk. The crown starts at `HEAD` or higher, so a grown tree is taller in 3D than the two tiles it is drawn with.
- Parts are straight boxes along the tile edges, up to about four per kind. A round tower is a square one in this table; the model stays round. The Sorter needs its parts per facing.
- A gap can be walked through when it is wider than the gardener, 2 × `BODY`. A gap of exactly that width depends on rounding. Two field silos side by side leave exactly half a tile, so make them slightly wider or narrower on purpose.
- The footprint still decides everything on the map: placing, demolishing, what `clickHit` returns, pads and signal inputs. `SHAPE` never changes what a tile holds.

## Blocking

Movement becomes one pure function in `walk.ts`, called by `tickWorld` and by the 3D view:

```
stepBody(world, from, dir, dt, view) -> Point

  'map'    from + unit(dir) * walkSpeed * dt          today's rule
  'first'  the same step, one axis at a time:
             x first: would the body's square overlap a blocking part? stop at that part's edge
             then y the same way
           then keep the point inside the farm + FADE
```

- The body is a square of half-width `BODY`: 0.25 tiles, so the gardener is half a tile wide, the developer's number. One axis at a time makes the gardener slide along a wall instead of stopping dead.
- Look up parts from the cells the square covers, and take each building once from its `base`, not once per tile.
- **A step must not pass over a thin part.** One step has to stay shorter than 2 × `BODY` plus the thinnest blocking part. On the fastest paving a step is a little over half a tile, and with a 0.3 trunk the limit is 0.8. Check it when paving, Boots or a thinner part changes.
- A part stops only movement towards it.
- **Already inside a part:** when the gardener's centre is inside a blocking part, nothing blocks that step. This is normal, not rare: jobs done on the map end on a building's tile, `disembarkBody` and `dockBody` put the gardener at the vehicle, and anyone can place a building on a gardener. Test the centre and never the body's square: after stopping at a wall, rounding can leave the square a last bit inside it, and a test on the square would then let the gardener walk through.
- **Outside the `FADE` tiles** when 3D starts, because the map has no limit: the first step puts the gardener back at the edge.
- **Closed in by buildings:** the map is the way out, because nothing blocks there. Do not add a rule for it.
- Most machines leave a gap narrower than the gardener, so a closed row of machines is still a wall. An orchard is not.
- Gardeners, animals and vehicles do not block.

## Running and jumping

Asked for by the developer on 2026-12-24, for a player in 3D. The map's walking does not change.

- **Run:** Shift held while walking multiplies the walk speed by `RUN`, 1.33. It is part of the walking command, because the simulation moves the gardener. It is a factor on `walkSpeed`, so ground, paving and Boots still count.
- **Jump:** Space. The jump is a command with a short timer on the seat, so other players see it, and the own view starts it at once without waiting. No rule reads it: a jump does not pass over a rock or a building, does not change speed or reach, and does not cancel a job. It is not saved, and `rebase()` clears it.
- Both do nothing while driving. With reduced motion a jump still happens, without extra camera movement.

## Reach

Today "is the gardener there" is `actor.inside(dest(intent))`, in five places: `tickQueue`, `begin` for `embark`, `taskProgress` and `taskName` in `queue.ts`, and `taskName` in `prompt.ts`. Replace all five with one `atJob(world, seat, intent)`:

- `'map'` — `actor.inside(dest(intent))`, unchanged.
- `'first'` — the distance from the gardener to the nearest point of the target's rectangle is at most `REACH` (preference, start at 2 tiles).

**The rectangle is the whole footprint, not `dest` and not `SHAPE`.** Reach is about the tiles a job belongs to, so it does not change when a model gets thinner. `dest` returns one tile: a building's top-left tile, `DOOR` for the inventory, the first loading spot for Drop off. Measured to `dest`, the far side of the house, the hangar and the field silos would be out of reach. Use `base` where the cell has one, the house for `inventory`, the Produce Warehouse for `consign`, the vehicle's position for `vehicle` and `embark`, and the tile otherwise.

For a `'first'` seat:

- `tickQueue` never walks. A first job out of reach is removed.
- `readPrompt` turns an `intent` out of reach into `blocked` with a new string, so the hover line and the click agree. Do it once at the end of `readPrompt`, not per building. `rightClickBody` and `clickValveBody` add jobs without that path and need the same check.
- `act: 'walk'` is not offered. In reach it does nothing, and out of reach it would move the camera.
- Walking still clears the job list, so digging or filling a bucket is done standing still. Turning does not clear it.

## Balance

A 3D player skips the walk between neighbouring plots, and walks around buildings the map player walks through. Neither is compensated. If the developer finds 3D faster, `REACH` is the number to change, not work times.

## Invariants to test

| id | rule |
|---|---|
| `first.block` | walking into a building in 3D stops at its edge and slides along it; the same walk on the map goes through |
| `first.orchard` | in 3D the gardener walks between two trees planted side by side, and is stopped by a trunk walked into |
| `first.leave` | a gardener standing in a building when 3D starts can walk out |
| `first.reach` | in 3D a plot within `REACH` is worked without the gardener moving; a plot beyond it adds no job |
| `first.far-side` | the hangar opens in 3D from every side |
| `first.mixed` | a map player and a 3D player on one farm give equal digests on host and guest |
