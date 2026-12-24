# Models

Owner once built: a new page under `docs-next/art/`, beside [[art/svg]].

## Source

The source of a model is a Python script in `scripts/models/`, run by Blender without its window. The exported `.glb` in `src/assets/models/` is committed with it. No `.blend` file: it cannot be compared in a diff, and the next agent cannot see how it was made. This is how `scripts/art/designs.py` already works for SVGs.

The live Blender connection is for looking and trying. What is found there is written into the script, and the `.glb` always comes from a clean run of the script.

**Before starting:** on 2026-12-21 the development machine had no Blender in its install list, on the path or in Program Files, and the session had no Blender connection. Install it, record its version in [[process/stack]], and read the exporter's parameters from that version; they change between releases.

Shared code in `scripts/models/`: the palette table imported from `scripts/art/gen.py`, the box and prism builders, the texture painter, the exporter, and a sheet renderer.

## Files and names

One `.glb` per SVG file with the same base name: `prop-mill.svg` → `prop-mill.glb`. One node per SVG group with the same id: `off`, `on`, `sprout`, `ripe-named`. The pair (file, group id) already names every picture in `atlas.ts`, so one key selects both the drawing and the model, and [[art/svg]] stays the only list of states.

- Moving parts are their own nodes with the origin at the hub: `sails`, the pump's arm, the tap's lever. The view turns them as `PropsLayer` does.
- **A working machine has its own node and one animation clip** (2026-12-24: the working state has to show what kind of work the machine does). The node is `on` where the drawing has that group, otherwise `work`. It is the whole machine again with everything that moves as separate child nodes. The clip has the node's name and loops without a jump. It moves nodes only: position, rotation, scale. No skeletons, no shape keys, so the view can play it on many copies. The rest node stays as the loader asks for it (`main`, `off`, or `body` and `arm`), and both nodes agree on everything that does not move.
- Where smoke, steam, dust or drips leave a working machine, an empty child node marks the place: `fx-smoke`, `fx-steam`, `fx-dust`, `fx-drip`.
- The `hat` of the gardener, Quad and Tractor is its own node with a white texture, tinted per seat by `HAT`.
- A type `ModelKey` extracts the modelled keys from `AtlasKey`. A test checks that every `ModelKey` has a node and every node a key, as `atlas.test.ts` does (`view.groups`).
- Pipes, fences and valves reuse `pipeFit` and `fenceFit`: one model per join, turned by `rot`.

## Shape

- One unit is one tile. Origin: the north-west corner of the footprint at ground level for anything placed on tiles, so a model occupies x from 0 to its width and y from 0 to minus its depth. The centre for anything that turns: vehicles, trailers, joins, sprinklers, gardener, animals.
- The front faces south (−Y in Blender), the side the SVG shows. Vehicles face +X, as in the SVG.
- `REACH`, `EYE`, `HEAD`, `BODY` and `SHAPE` are settled before the first model ([[plans/first-person/tasks]]). Doors, counters and handles are sized to `EYE`.
- **The model fills its `SHAPE`, not its footprint** ([[plans/first-person/rules]]). Leave the empty margin the drawing leaves; the ground or paving under a building shows there, as on the map. Do not widen a machine to close the gap to the next one.
- Below `HEAD` nothing may stand outside the parts, or the gardener walks through it, and no part may be much larger than the model, or the gardener stops at nothing. Roofs, crowns and sails above `HEAD` may overhang.
- The scripts read `SHAPE` from the TypeScript file, printed as JSON by `node`. Never retype its numbers in Python. Keep that file free of imports other than types so `node` can run it.
- Build a machine from separate parts with depth: legs, a drum, a lid, a crank, a pipe. The silhouette from every side matters more than texture detail. A box with the SVG pasted on its front is not acceptable.

**The other three sides are new design.** Every building is drawn as a flat front view, and the player in 3D walks around it. No picture shows the back of the house or the top of the freezer. Ask the developer about the sides that carry a decision, such as where a pipe or a chute enters; continue plain walls and roofs from the front. The rule against borrowing the farmhouse's roof, walls or windows for other buildings holds here.

**Plants are reminiscent of their drawing, not copies of it** (developer, 2026-12-24). Keep the colours and the overall shape, so a player who knows the map recognises the crop and its stage at once. Change what 3D needs changed: how leaves are arranged around the stem, how many there are, thickness, height, how the fruit hangs. The model has to read from every side, from above and from eye height, and a drawing made for one side does not decide that. Where the two disagree, a plant that looks right in the field wins over one that matches the SVG.

What must still match: which stage it is, whether it is ripe or dead, and Plain or Named, which shows in the fruit only.

## Textures

- **48 pixels per tile** on every surface of every model, the density of the redrawn SVGs. Two densities side by side are the most visible fault in this style. Align the corners of each face to whole pixels.
- One small texture per file, sides a power of two, colours only from [[art/palette]]. No shared texture for all models: at a distance the reduced copies mix neighbouring parts.
- Up close `NearestFilter`, at a distance `LinearMipmapLinearFilter`. Without the reduced copies the ground and roofs shimmer while walking. Set both in the loader for every texture and do not depend on what Blender wrote into the file.
- Paint colour and detail, not light. The sun gives the lit and shaded sides, so a `roof-lit` edge painted for the front view is wrong on the north side.
- Leaves may be flat cut-outs with `alphaTest`. No blended transparency on plants: thousands of them would need sorting every frame.

## What is not modelled

| things | how they are drawn |
|---|---|
| flat items on the ground and in the hand: tools, bags, cuttings | a slab made at run time from the item's drawing: each filled pixel gets a front, a back and the sides that border an empty one, with a depth that suits the thing. Cached per picture. Round items (bottles, jars, buckets, round fruit) are never slabs; they need a round body (developer, 2026-12-24) |
| effects | the `vfx-*` frames |
| ground, paving, ponds | painted canvases |
| loading spots, refuel and return marks, chutes | flat pictures on the ground |

The own gardener is not drawn; the hand and its item are. Other gardeners are.

## Triangle limits

Preferences; correct them after the first measured field.

| kind | triangles |
|---|---|
| crop, weed, grass, per stage | 200 |
| tree | 1000 |
| sensor, join, rock | 800 |
| machine, store | 3000 |
| house, hangar, field silo, vehicle | 8000 |

Crops and grass stay low because a farm shows thousands of them. Machines and buildings are few, so detail there costs little.

## Chickens

`doingPose` picks a pose from what the animal does, and `chicken-art.ts` draws it from parts (`head`, `legs`, `wing`, `lift`). Model the parts, not the poses: one node each for body, head, wings and legs, placed by the same `Pose`. Turn the body by the animal's motion instead of the eight bearings; keep the head's still-then-forward movement in `walkPose`, which the developer chose in [[features/chickens]].

## Checking a model

The sheet renderer writes one PNG per file: every node from the four sides, from above, and from `EYE` height at `REACH`, with the SVG at the same pixel density beside it and the outline of its `SHAPE` parts drawn over the view from above. Send that PNG to the developer; do not build a debug page for it.
