# Chickens

Code: the `chicken` row of `ANIMALS` (`defs/animals.ts`), `ChickenCoop` in `building.ts`, the hen names `names_hen_*` in `messages/en/names.json`; see [[code-map]].
Unlocked: only in a game with the `DLC_BnB` feature flag (Birds&Bees, [[systems/world]]); the Chicken coop is bought in Build.

## Purpose

Chickens turn the grass, ripe plants and weeds of a fenced area, and the fruit, seeds and Cut grass the player brings, into eggs. Happier hens lay more often, so a coop with grass to spare, feed in store and water from a pipe lays more than a crowded or empty one. Every rule is on [[features/animals]]; this page holds what is the chicken's own.

## Rules

### The flag

Everything on this page exists only while `World.flags` holds `DLC_BnB`. Without it the Chicken coop is not shown in Build and cannot be placed.

### Chicken coop

The chicken's animal building is the [[items/buildings/chicken-coop]]. It holds `ANIMALS.chicken.houseCap` chickens, and **Buy chicken** on its panel buys them.

### Hens and names

Every chicken is a hen. A bought hen takes a name from the hen list (`names_hen_*`, 40 names) that no other hen in the same coop has, drawn on the `animals` stream. The same file holds 10 rooster names (`names_rooster_*`).

### Eggs

A hen's `product` is the [[items/produce/egg]]. She lays it on the ground where she stands, or in front of the coop while inside ([[features/animals]]).

### Numbers

Every rule reads the `chicken` row of `ANIMALS`; [[features/animals]] lists what each field sets.

## Screen

- Build: **Chicken coop**, Automation shelf, group **Animals**.
- Placing: **Place Chicken coop**, refused with **A Chicken coop needs a closed fence around it** or **This fenced area already has a Chicken coop**; demolish refused with **Cannot demolish here (holds chickens)**.
- Hover a hen: her name, with **Happiness**, **Water** and **Food** bars.
- Coop hover and panel: **{n} of {cap} chickens**, **Buy chicken**, **Chicken coop full**; while waiting, **open fence, close it to let the chickens out** ([[features/animals]]).

## Guest

A guest can buy, feed and water chickens like the host.

## Save and sync

As [[features/animals]].

## Art

`props/prop-chicken-coop.svg`, Build face `items/item-chicken-coop.svg`, the hen `animals/animal-chicken.svg` with groups `stand`, `walk` and `eat`, the egg `items/item-egg.svg`.

## Invariants

| id | rule | test |
|---|---|---|
| `chickens.flag` | without `DLC_BnB` the Chicken coop is not in Build and cannot be placed | `chickens.test.ts` |
| `chickens.buy` | **Buy chicken** adds one Plain hen inside the coop, with a hen name no other hen in that coop has | `chickens.test.ts` |
| `chickens.egg` | a hen lays eggs | `chickens.test.ts` |

## Decisions

- Chickens are the first animal. Their rules are on [[features/animals]] in the base game, so the next animal adds a row in `ANIMALS` and a building.
