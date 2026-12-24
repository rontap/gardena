# Tasks

In order. **Developer** marks a stop: the developer plays it and answers before the next task starts.

```
1 share ── 2 rules ── 3 plain boxes ── Developer ── 4 screen ───────────┐
                                           │                           ├── 8 multiplayer ── 9 close
                                           └── 5 style set ── Developer ── 6 all models
                                                                  └────── 7 light, effects, items
```

After the first stop, task 4 can run beside 5; after the second, 6 beside 7. They write different files.

## First iteration

The developer asked for something running early (2026-12-24), so parts of tasks 2 to 6 were built before task 1.

**Runs:** V switches views; terrain, plots, crops, trees, rocks, buildings; walking in any direction, blocking, reach; aiming, jobs, placing single buildings, panels; items in the hand and on the ground; running and jumping; turning a building with the scroll wheel while placing it; working machines, sound, effects, bars, shadows, sprinkler sprays. Both renderers stay alive after the first switch, so later switches are short; the cube (`ui/turn.tsx`) covers the building of a view, and a farm's first load on the map keeps **Loading...**. Models are the `.glb` files in `src/assets/models/`. Anything without one is drawn from its `SHAPE` parts.

**Not tried in 3D:** driving, multiplayer between two machines, the Electron build, how it sounds.

**Next for the code**

- Driving: wheels, steering and the driver's view ([[plans/first-person/driving]]).
- The steam frames read as flat squares beside the models, most of all over the Jam machine.
- A return to 3D after many changes on the map once took more than half a second, with the old picture standing still. The cause was not found.
- Leaves of trees near the camera are still drawn; leaves of plants are not.
- Round items ([[plans/first-person/models]], What is not modelled): bottles, jars, eggs and round fruit turned from the drawing's outline, buckets with an added handle.

**Next models:** gardener, chickens and Chicken coop, sprinklers, sensors, hangar, field silos, Refueling station, Infuser, Necronomicon, Weather station, burrow and mushrooms.

## 1. Take the shared parts out of the Pixi view

The table under **Two views, one farm** in [[plans/first-person/renderer]].

Done: the map looks and sounds the same, no test changed its claim, and no file the 3D view will import from `src/game/view/` imports `pixi.js`, directly or through another file. `atlas.ts`, `meadow.ts` and `meter.ts` do today; `hit.ts`, `outline.ts` and `cursor.ts` have to stay clear of them.

## 2. Rules in the simulation

[[plans/first-person/rules]], all of it, with its invariants as unit tests. No 3D is needed: a test sets `Seat.view` and sends commands.

Done: those tests pass, and a farm with every seat on the map gives the same results as before, except keyboard walking on the diagonals, where the rounded table moves the gardener less than 0.0001 tiles per step differently.

## 3. The farm in plain boxes

three.js, `FirstView`, the V key, mouse look, walking with prediction, `aim`, jobs by click. The ground uses the real painted meadow. Everything on it is drawn as its `SHAPE` parts, each in one palette colour, so what the developer sees is exactly what blocks and what can be aimed at.

Done: a carrot can be dug, planted, watered, harvested and dropped off without opening the map, solo at 60 frames a second.

**Developer:** walks it, an orchard and a row of machines included. Settle `EYE`, `HEAD`, field of view, `REACH`, `BODY`, and the widths, depths and heights in `SHAPE`. Two known doubts to put to them:

- `WALK` is six tiles a second. If a tile reads as a metre, that is a run. Try a higher `EYE` first; `WALK` also moves the map's gardener, so changing it changes balance.
- A tile in a dense field is small on screen at the edge of reach. If aiming is tiring, enlarge the outline or lower `REACH`.

## 4. The screen in 3D

Holding and freeing the mouse, every panel, the object panels, speech, placing with a preview, map tools switching to the map, driving. [[plans/first-person/controls]].

Done: every `Panel` kind and every `HudTarget` kind has been opened and closed in 3D with ×, Tab and Escape, and the mouse is held or free as the one rule says each time.

## 5. Style set

Install Blender, write the shared scripts, and make these: house, chest, Mill (moving part), Furnace (`off` and `on`), carrot and wheat in every stage, apple tree, rock, fence joins, gardener.

Done: sheets for each, and a real farm with the rest still boxes.

**Developer:** judges the style in the running game, not from the sheets alone. Offer labelled variants where a picture leaves the choice open, such as roof height, leaf cut-outs against solid leaves, and how much detail the back of a building has. Nothing else is modelled before this is answered.

## 6. All other models

One agent per group, each with its own files: crops; trees, weeds, grass, mushrooms, burrows; stores and machines; water parts; sensors; vehicles and trailers; animals. Send the sheets per group.

Done: every `ModelKey` has its node, and no box is left.

## 7. Light, sky, effects, bars, items

[[plans/first-person/renderer]] and the run-time slabs in [[plans/first-person/models]].

Done: a full day passes with no visible jump, a wilting plant is recognised in 3D without the inspect column, and the cost target holds on the Radeon.

## 8. Multiplayer

One player in 3D and one on the map, both as host and as guest, with a delay of 150 ms added in an `MpWire` around the connection. `jitterLoopback` is an example of such a wire: it holds messages until a test releases them.

Done: a guest walking along a wall and around corners sees no backward pull, a third player joining leaves the 3D player in 3D, and ten minutes of play give no digest mismatch.

## 9. Close

- Rules move to [[systems/view]], [[systems/commands]], [[systems/net]], [[systems/save]], [[shell]], [[process/stack]], [[code-map]] and a new `docs-next/art/` page for models. This folder is deleted.
- [[howto/add-crop]] gains the model step. Without it the next crop ships invisible in 3D. `howto/_index` also lists pages for adding a building and adding art that are not written; write their model step when they exist.
- New player strings go to the game-text-writer ([[process/agents]]): the too-far line, the names of the two views, the key hints.
- One e2e spec for the new path: switch to 3D, harvest by aiming, open a chest, switch back.
