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

**Runs:** V switches views; terrain, plots, crops, trees, rocks, buildings; walking in any direction, blocking, reach; aiming, jobs, placing single buildings, panels; items in the hand and on the ground. Models for the house, the field crops, weeds, grass, rocks, the fruit trees, and five machines at rest and working. Anything without a model is drawn from its `SHAPE` parts.

**Left:** playing the machines' clips, sound, effects, bars, shadows, sprinklers; round items; all other models; driving, multiplayer and the Electron build have not been tried in 3D. Task 1 is still open: the map's own drawing code has not been changed for it.

**Next for the code**, designed from reading and not built or tested:

- **Clips.** `gltf.animations[0].name` is the node's name, so no file is named in code. Give each working machine a weight from 0 to 1, eased over about 0.6 s, between the pose at the clip's start and the pose at its own point in the loop. Blend position, rotation and scale per node and then compose down the tree; blending finished matrices squashes a turning crank. Weight 0 shows the rest node. Check by eye that the clip's first pose matches it.
- **`SHAPE`** still has the old sizes for the trees and the five machines. Tree crowns start at 1.8 and reach 0.44 past the footprint east and west. North to south and top: apple −0.18 to 2.26, 3.29; apricot −0.39 to 2.44, 3.24; cherry −0.11 to 2.12, 4.12; olive −0.38 to 2.24, 3.01.
- **Produce Warehouse** parts for `SHAPE` (x; y; height): walls 0.06 to 1.94; 0.23 to 1.56; 0 to 2.46. Crates 0.08 to 0.49; 1.6 to 1.97; 0 to 0.95. Scale 1.56 to 1.92; 1.62 to 1.98; 0 to 1.2. Pallet at the north wall 0.25 to 1.65; 0.03 to 0.23; 0 to 0.77. Awning and sign 0.46 to 1.63; 1.6 to 1.98; 1.93 to 2.53. Roof 0 to 2; 0.05 to 1.74; 2.28 to 3.15.
- **Next models:** Seed silo, Additive store, postbox, chest, freezer, tap, well, fence joins. `kit.py`, `blend.py` and `build.py` already have centred origins and pivots for the joins, not yet used by any model.
- **Grape** has four arms now, so the half-turn exception in `turnOfPlant` can go.
- **Sound.** Bind and unbind in `App.tsx` by the farm shown, take both out of `WorldView`, and call `tickSound` from the 3D frame, where `drainCues` is called now. The music should then play on through a switch.
- **Effects.** Split `VfxLayer.tick` into pure functions in a file without `pixi.js`, keeping the order state, bursts, jobs. The Pot still's steam and drips are part of its model, so draw nothing at its `fx-steam` and `fx-drip`.
- **Bars.** `meter.ts` imports `pixi.js` only for `drawMeter`; move that to `props.ts`, its only user.
- **Shadows.** The hand is drawn in a second pass that would empty the shadow map: set `shadowMap.autoUpdate` to false and `needsUpdate` to true before the first pass only.
- **Hover line.** `inReach` in `prompt.ts` answers **Nothing to do here** for `walk` before it looks at the distance.
- **`REACH`** 2 makes the player look down a lot; try 2.5.
- **Leaves in front of the camera:** discard near fragments in the plant materials only. A larger near distance for the whole camera would show through walls.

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
