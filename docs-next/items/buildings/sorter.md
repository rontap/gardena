# Variety sorter

| | |
|---|---|
| SKU | `buy-sorter` (Build tab `automation`) |
| price | `SKUS['buy-sorter'].price` |
| size | 1 × `SORT_LEN` or `SORT_LEN` × 1, by facing |
| unlocked by | `unlock-crop-variants` |
| demolish | yes |
| cell kind | `'sorter'` |
| recipe kind | none ([[features/machines]]) |

Splits seeds, fruit, tree seeds and grafts by variety tier into three chests.

## Use

Rotated when placed (**Rotate**, four facings). It takes one item with a variety at a time from the chest at its input, holds it `SORT_SECONDS`, and puts it into the chest at the output for its tier: Plain, Named or Heirloom. If that chest is full it waits with the item.

```
facing e:
              +---+
              | S |--> Plain chest
              +---+
  input  -->  | S |--> Named chest
  chest       +---+
              | S |--> Heirloom chest
              +---+
```

## Connections

Input and outputs as drawn; the same tiles serve vehicles ([[systems/building-io]]).

## Screen

Hover: **Variety sorter**, sorting **{name}**, or **The {tier} side is full**.

## Invariants

| id | rule | test |
|---|---|---|
| `sorter.foot` | the Sorter is 1 × `SORT_LEN`, one instance on every tile, in four facings; facing east or west stands it upright, north or south lays it flat | `sorter.test.ts` |
| `sorter.ports` | one input sits beside the middle tile and three outputs beside the tiles on the far side, Plain, Named, Heirloom in footprint order; the vehicle loading spots are those same tiles | `sorter.test.ts` |
| `sorter.takes` | seeds, tree seeds, fruit and grafts sort; anything else is refused, and a Sorter holding an item refuses a second | `sorter.test.ts` |
| `sorter.route` | an item pulled from the input chest leaves on the side its variety tier owns, one item every `SORT_SECONDS`, into the chest on that side | `sorter.test.ts` |
| `sorter.ground` | an output side with no chest drops the item beside its own tile, so the three tiers land on three tiles | `sorter.test.ts` |
| `sorter.skip` | a full chest on one side stops that tier only; the Sorter does not pull an item it has nowhere to put, so the other tiers keep moving and nothing is lost | `sorter.test.ts` |
| `sorter.save` | the save keeps the footprint, facing, the item being sorted and its progress; a load puts one instance back on all its tiles | `sorter.test.ts` |
| `sorter.demolish` | demolishing turns every tile back to bare ground and drops the held item at the first tile | `sorter.test.ts` |

## Art

`prop-sorter-h.svg`, `prop-sorter-v.svg`.
