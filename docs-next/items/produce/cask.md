# Wine and cider

| | |
|---|---|
| item kind | `'cask'` |
| unit | count (bottles) |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/barrel]] |
| sold at | Market |

Bottles collected from a Barrel. The longer the barrel ages after it matures, the more each bottle is worth.

## Variants

A Barrel takes one crop and one variety, so every bottle is Plain or Named. A bottle of a Named variety is a specialty bottle: the `specialty` skill raises its price.

| crop | Plain | Named |
|---|---|---|
| [[items/crops/grape]] (`wine`) | Wine | Kéknyelű: **Premium wine** |
| [[items/crops/apple]] (`cider`) | Cider | Pink Lady: **Premium cider** |

Named bottles are named Premium (`caskName`). Each bottle also carries `infused`. An infused bottle shows **Infused {name}** ([[features/machines]]).

## Properties

`unitSale` is set at collection (`bakeCaskSale`): `CASK_SALE[cask]` × the Alcohol best-for multiplier × `qualityMul(quality)` × the age multiplier. The age multiplier rises from 1 at maturity (`BARREL_MATURE`) to `caskAgeTop(quality)` over `BARREL_AGE`; `caskAgeTop` goes from `CASK_AGE_MIN` at quality 0 to `CASK_AGE_MAX` at quality 1.

```
age multiplier

 caskAgeTop(q) |                      +------------
               |                   /
               |                /
               |             /
             1 |          +
               |          .
               +----------+-----------+------------> barrel age
                          A           B

 A = BARREL_MATURE: the barrel can be collected from here on
 B = BARREL_MATURE + BARREL_AGE: the multiplier stops rising
```

The Alcohol best-for multiplier is `NAMED_SALE` for Kéknyelű (an Alcohol variety) and 1 for Pink Lady and for Plain.

Bottles merge only with the same cask, variety and `infused`. No freshness.

## Selling

`unitSale`, at the Market × the `saleswoman` skill, × the `specialty` skill for a Named variety; then the price drop applies ([[features/market]]).

## Affected by

- `saleswoman`, `specialty` skills.
- Infusion ([[items/buildings/infuser]]): infused bottles sell without adding to the price drop, and raise contract reputation by up to 25% ([[features/machines]]).
