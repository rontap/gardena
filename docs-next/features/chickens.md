# Chickens

Code: the `chicken` row of `ANIMALS` and `COOP_PRICE` (`defs/animals.ts`), `ChickenCoop` in `building.ts`, the hen names `names_hen_*` in `messages/en/names.json` and `HEN_NAMES` in `feature-animals/names.ts`, the drawing in `view/chicken-art.ts` and `view/chicken-pose.ts`, the test page `ui/debug-chickens.tsx`; see [[code-map]].
Unlocked: only in a game with the `DLC_BnB` feature flag (Birds&Bees, [[systems/world]]); the Chicken coop is bought in Build.

## Purpose

Chickens turn the grass, ripe plants and weeds of a fenced area, and the fruit, seeds and Cut grass the player brings, into eggs. Happier hens lay more often, so a coop with grass to spare, feed in store and water from a pipe lays more than a crowded or empty one. Every rule is on [[features/animals]]; this page holds what is the chicken's own.

## Rules

### The flag

Everything on this page exists only while `World.flags` holds `DLC_BnB`. Without it the Chicken coop is not shown in Build and cannot be placed.

### Chicken coop

The chicken's animal building is the [[items/buildings/chicken-coop]]. It holds `ANIMALS.chicken.houseCap` chickens, and **Buy chicken** on its panel buys them.

### Hens and names

Every chicken is a hen. A bought hen takes a name from the hen list (`names_hen_*`, 40 names, `NAME_COUNT`) that no other hen in the same coop has, drawn on the `animals` stream. The save keeps the name's index.

### Drawing

A hen is drawn in code at the map's pixel size, 24 art pixels to a tile and 2 screen pixels to an art pixel at camera scale 1, with 1-pixel detail, about 15 × 14 art pixels standing. `view/chicken-art.ts` draws five views (side, front, back, front-diagonal, back-diagonal) and mirrors them for the west half of the eight bearings. Each frame is put together from parts: a body, a head with its neck, procedural legs, and a wing overlay; the ink outline is drawn once around the whole shape, so a moved head leaves no line across the neck. Both legs are `ripe`; the feathers are `house` and `slab`, the comb and wattle `fruit-red`.

`view/chicken-pose.ts` turns the hen's `Doing`, bearing, direction and stride into a pose:

| doing | pose |
|---|---|
| walk | four leg frames by distance walked, so the feet do not slide; the body lifts 1 pixel on the passing frames; the head holds its place on the ground and then moves forward, once per step |
| run | a longer step, the wings held out, the head 1 pixel further forward |
| peck, eat | the body bows and the head goes to the ground and back; eat looks up every fifth peck |
| scratch | two backward kicks of one foot, a step back, then pecks |
| look around | the head turns one bearing to one side, then two to the other |
| preen | the head turned back over the body, moving a pixel |
| sit | the legs tucked and the body on the ground |
| flap | the body lifted, the wings up and down |

The drawn position is rounded to whole art pixels. `#debug-chickens` shows every pose in all eight bearings and a pen with its own copy of the behaviour ([[systems/debug-pages]]).

### Eggs

A hen's `product` is the [[items/produce/egg]]. She lays it on the ground where she stands, or in front of the coop while inside ([[features/animals]]).

### Numbers

Every rule reads the `chicken` row of `ANIMALS`; [[features/animals]] lists what each field sets.

## Screen

- Build: **Chicken coop**, Automation shelf, group **Animals**.
- Placing: **Place Chicken coop**, refused with **A Chicken coop needs a closed fence around it**, **This fenced area already has a Chicken coop** or **The Chicken coop needs open ground in front of its door**; demolish refused with **Cannot demolish here (holds chickens)**.
- Hover a hen: her name, with **Happiness**, **Water** and **Food** bars.
- Coop hover and panel: **{n} of {cap} chickens**, **Buy chicken**, **Chicken coop full**; while waiting, **open fence, close it to let the chickens out** ([[features/animals]]).

## Guest

A guest can buy, feed and water chickens like the host.

## Save and sync

As [[features/animals]].

## Art

`props/prop-chicken-coop.svg`, Build face `items/item-chicken-coop.svg`, the egg `items/item-egg.svg`, all three made by `scripts/art/designs.py`. The hen has no SVG; see **Drawing** above.

## Invariants

| id | rule | test |
|---|---|---|
| `chickens.flag` | without `DLC_BnB` the Chicken coop is not in Build and cannot be placed | none |
| `chickens.buy` | **Buy chicken** adds one Plain hen inside the coop, with a hen name no other hen in that coop has | none |
| `chickens.egg` | a hen lays eggs | `animals.test.ts` |

## Decisions

- Chickens are the first animal. Their rules are on [[features/animals]] in the base game, so the next animal adds a row in `ANIMALS` and a building.
- The hen is drawn at the map's pixel size with 1-pixel detail, a bit over half the gardener's height, so it reads as the same pixel art as the ground.
- Eggs are white only.
