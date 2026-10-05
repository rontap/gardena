# Ash

| | |
|---|---|
| item kind | `'ash'` |
| unit | count |
| stack limit | `STACK_MAX` (+ `bulk-up`) |
| obtained from | [[items/buildings/furnace]]: `FURNACE_ASH` per burn |
| sold at | not sold |

What a Furnace leaves after burning. It does not lose freshness. A Necronomicon page asks for it ([[features/necronomicon]]).

## Invariants

| id | rule | test |
|---|---|---|
| `inventory.ash` | in the Compost box one ash is worth `COMPOST_VALUE.ash` and one wood `COMPOST_VALUE.wood`; neither is a Market good | `machine.test.ts` |
