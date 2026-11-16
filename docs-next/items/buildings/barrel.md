# Barrel

| | |
|---|---|
| SKU | `buy-barrel` (Build tab `automation`) |
| price | `SKUS['buy-barrel'].price` |
| size | 1 × 1 |
| unlocked by | `unlock-fermentation` |
| demolish | yes |
| cell kind | `'barrel'` |
| recipe kind | `age`, locked, by hand only ([[features/machines]]) |

Ages grapes into wine and apples into cider ([[items/produce/cask]]), and soybeans into [[items/produce/soy-sauce]].

## Use

Filled by hand only: no chest input, no vehicle loading spots, no signal input. The first fruit fixes the crop and variety (`Barrel.crop`, a `BarrelFill`). It takes fruit until it holds the batch (`barrelNeed`: 5 grapes, 4 apples or `BARREL_SOY_IN` soybeans).

A full barrel ages. Wine and cider: after `BARREL_MATURE` seconds it can be collected; quality is fixed then as the average of the fruit. It keeps aging, and the bottle's value rises until `BARREL_MATURE` + `BARREL_AGE` ([[items/produce/cask]]). Without `expert-brewer` the bottle goes out at `BARREL_MATURE`; with it, at `BARREL_MATURE` + `BARREL_AGE` (`barrelTop`).

Soy sauce: ready after `BARREL_SOY_SECONDS` (`barrelMature`) and goes out then, with or without `expert-brewer`; its price does not rise with age.

A bottle goes out the way a machine's product does (`emitProduct`): into a Chest east of the barrel, else onto the ground in front. **Collect {name}** with an empty hand, or with a stack of the same product that has room (`barrelCollectOk`), gives 1 bottle and empties a barrel that is ready.

```
  fill by hand          full                    mature                    top value
  ------------> [ 0 .. need ] ---- ages ----> BARREL_MATURE ---- ages ----> BARREL_MATURE + BARREL_AGE
                                                   |  collect any time from here: 1 bottle
```

## Recipe

| input | output |
|---|---|
| 5 [[items/crops/grape]] of one variety | 1 Wine; Kéknyelű: Premium wine |
| 4 [[items/crops/apple]] of one variety | 1 Cider; Pink Lady: Premium cider |
| `BARREL_SOY_IN` [[items/crops/soybean]] | 1 Soy sauce at `SOY_SAUCE` × `qualityMul`, in `BARREL_SOY_SECONDS` |

The soybean row carries `DLC_BnB` and is listed only in a game with the flag (`recipesShown`, [[features/machines]]).

## Screen

Prompts: **Fill barrel**; **Collect {name}** once mature. With a fruit the barrel does not take in hand, the hover names the crops it does take (`barrelFills`): Grape and Apple, and Soybean with `DLC_BnB`.

## Invariants

| id | rule | test |
|---|---|---|
| `machines.barrel` | the age cap `caskAgeTop(q)` runs from `CASK_AGE_MIN` at quality 0 to `CASK_AGE_MAX` at quality 1; `caskMulOf` reads the variety and age multiplier back out of a bottle's `unitSale` | `machine.test.ts` |
| `machines.expert-brewer` | without `expert-brewer` a full Barrel puts its bottle out at `BARREL_MATURE`; with it, the Barrel keeps aging and puts the bottle out at `BARREL_MATURE` + `BARREL_AGE`, at the top value; a mature Barrel with `expert-brewer` names the cask, variety, days left and multiplier on hover | `machine.test.ts` |
| `machines.barrel-soy` | a barrel takes up to `BARREL_SOY_IN` soybeans and locks to them; at `BARREL_SOY_SECONDS` it puts out 1 Soy sauce at `SOY_SAUCE` × `qualityMul` and empties, with or without `expert-brewer`; `SOY_SAUCE` is above `BARREL_SOY_IN` × `CROPS.soybean.sale` | `bnb-recipes.test.ts` |
| `machines.cask-premium` | a bottle from a Named variety is named **Premium {cask}**, a Plain one the plain cask name; the Market bin keeps `CASK_NAME` | `machine.test.ts` |

## Art

`prop-barrel.svg`.

## Sound

Putting an item in plays the machine load sound. Aging pushes the `barrel` working cue, and reaching `BARREL_MATURE` pushes its batch cue ([[systems/sound]]).
