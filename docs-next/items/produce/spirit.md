# Spirits

| | |
|---|---|
| item kind | `'spirit'` |
| unit | count (bottles) |
| stack limit | `STACK_MAX_CRAFTED` (+ `bulk-up`) |
| made by | [[items/buildings/still]], from [[items/crops/potato]], [[items/crops/wheat]] or [[items/crops/apricot]] only (`STILL_CROPS`) |
| sold at | Market |

One bottle per full Pot still batch (`STILL_CAP` fruit). What the bottle is depends on the batch.

## Variants

A batch of one crop and one variety makes that crop's spirit, Plain or Named. A bottle of a Named variety is a specialty spirit: the `specialty` skill raises its price.

| crop | Plain | Named |
|---|---|---|
| potato | Vodka | Bintje: Vodka |
| wheat | Beer | Red Fife: Beer |
| apricot | Brandy | Klosterneuburger: **Barackpálinka** |

A batch with more than one of these crops, or Plain and Named fruit together, makes **Mixed spirit**, Plain.

Barackpálinka is the one spirit with a name of its own. The other specialty spirits show the plain name; their variety is stored on the item. An infused bottle shows **Infused {name}** ([[features/machines]]).

## Properties

Bottles merge only with the same spirit, variety and `infused`; quality and `unitSale` are averaged by count. No freshness.

## Selling

`unitSale` (`bakeSpiritSale`):

- Vodka, Beer, Brandy, Barackpálinka: `SPIRIT_SALE[spirit]` × the Alcohol best-for multiplier of the variety × `qualityMul(quality)`. The multiplier is `NAMED_SALE` for Bintje and Klosterneuburger (Alcohol varieties), and 1 for Red Fife and for Plain.
- Mixed spirit: `SPIRIT_SALE.vodka` × `MIXED_MUL` × `qualityMul(quality)`.

At the Market × the `saleswoman` skill, × the `specialty` skill for a Named variety; then the price drop applies ([[features/market]]).

## Affected by

- `saleswoman`, `specialty` skills.
- Infusion ([[items/buildings/infuser]]): infused bottles sell without adding to the price drop, and raise contract reputation by up to 25% ([[features/machines]]).
