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

Not available: `buy-sorter` has `need: 'off'`, so its Build card shows **Not available yet** and it cannot be bought. It does not sort.

## Use

Rotated when placed (**Rotate**, four facings). It has one input beside its middle tile and no output (`sorterPorts`), so it pulls nothing from the chest at its input. It accepts one seed, tree seed, fruit or graft at a time into `held`.

```
facing e:
              +---+
              | S |
              +---+
  input  -->  | S |
  chest       +---+
              | S |
              +---+
```

## Connections

The input tile is also the vehicle unload spot; there is no load spot ([[systems/building-io]]).

## Screen

Hover: **Variety sorter**, sorting **{name}**.

## Invariants

| id | rule | test |
|---|---|---|
| `sorter.foot` | the Sorter is 1 × `SORT_LEN`, one instance on every tile, in four facings; facing east or west stands it upright, north or south lays it flat | `sorter.test.ts` |
| `sorter.ports` | one input sits beside the middle tile and there is no output; the vehicle unload spot is that input tile | `sorter.test.ts` |
| `sorter.takes` | seeds, tree seeds, fruit and grafts are accepted; anything else is refused, and a Sorter holding an item refuses a second | `sorter.test.ts` |
| `sorter.save` | the save keeps the footprint, facing, the held item and its progress; a load puts one instance back on all its tiles | `sorter.test.ts` |
| `sorter.demolish` | demolishing turns every tile back to bare ground and drops the held item at the first tile | `sorter.test.ts` |

## Art

`prop-sorter-h.svg`, `prop-sorter-v.svg`.
