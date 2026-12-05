# Bones

| | |
|---|---|
| item kind | `'bones'` |
| unit | count |
| stack limit | `STACK_MAX` (+ `bulk-up`) |
| obtained from | a dead animal ([[features/animals]]); a burrow, 1 a find, also without `DLC_BnB` ([[features/burrow]]) |
| sold at | not sold |

What an animal leaves on the ground when it dies. No freshness.

## Use

The Furnace burns it (**Burn**). One is `FURNACE_VALUE.bones` points, derived as `FURNACE_NEED`, so one burns into `FURNACE_ASH` [[items/other/ash]] ([[items/buildings/furnace]]).

A vehicle route picks it as the other good `bones`, with the `DLC_BnB` flag only ([[features/vehicles]]).

## Art

`items/item-bones.svg`, made by `bones` in `scripts/art/designs.py`: one bone lying on the diagonal, in `house` with `slab` shading.

## Invariants

| id | rule | test |
|---|---|---|
| `inventory.bones` | `FURNACE_VALUE.bones` equals `FURNACE_NEED`: one Bones burns into `FURNACE_ASH` Ash | none |
