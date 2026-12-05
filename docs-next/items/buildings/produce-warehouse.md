# Produce Warehouse

| | |
|---|---|
| SKU | starting building at `WAREHOUSE_BASE`; also `buy-warehouse` (Build shelf Storage, Silos group) |
| price | placed copies: `TOKEN_PRICE.warehouse` tokens and `TOKEN_MONEY.warehouse` money in the Tokens tab; placed from `World.prizeWarehouses` (`need: 'prize'`) |
| size | 2 × 2 |
| unlocked by | `unlock-silos` (placed copies, `TOKEN_UNLOCK.warehouse`) |
| demolish | starter no; placed copies yes, and adds 1 back to `prizeWarehouses` |
| cell kind | `'warehouse'` |

Where goods are sold. **Drop off** here fills accepted contracts first and sells the rest at once ([[features/market]], [[features/contracts]]). Every warehouse on the farm uses the same Market stock and the same contracts list.

## Use

Clicking it with a sellable item in hand walks the gardener to the first loading spot below **that** building (`warehousePads`) and drops the item off. The items it takes are listed in [[features/market]]. `World.warehouse` is the starter, used for reserved tiles and chunk gen. Placed copies are further `Warehouse` cells of the same kind.

## Connections

Vehicle unload spots on the row below it (`warehousePads`); a route unload there takes fruit, produce and alcohol ([[features/vehicles]]). Demolishing a placed copy strips route stops on its spots.

## Screen

Hover: **Produce Warehouse**. Prompt: **Drop off** when the hand holds a good the warehouse takes. Empty hand or any other item: **I don't have produce in my hand I can sell here**, spoken on click.

## Art

`prop-produce-warehouse.svg`. The Build card uses the same face.
