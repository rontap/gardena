# Vanilla extract

| | |
|---|---|
| item kind | `'vanilla-extract'` |
| unit | count |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/mill]] from [[items/crops/vanilla]] |
| sold at | not sold |

Crushed vanilla, used to infuse goods ([[features/machines]]). Different item from [[items/produce/extract]].

## Variants

None.

## Properties

Carries `quality` and `count`; no `unitSale`. No freshness.

## Selling

Not a Market good (`consignUnits` returns 0).

## Invariants

| id | rule | test |
|---|---|---|
| `infusion.extract` | the Mill makes vanilla extract from vanilla, a different item from the Extract bag it makes from Cut grass; neither vanilla extract nor flakes is a Market good or carries `unitSale` | `infusion.test.ts` |
