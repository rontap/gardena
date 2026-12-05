# Tokens

Code: `defs/tokens.ts` (`TokenGoodId`, `TOKEN_GOOD_IDS`, `TOKEN_PRICE`, `TOKEN_MONEY`, `TOKEN_UNLOCK`, `TOKEN_VANILLA_SEEDS`, `TOKEN_TRUFFLES`), `feature-tokens/tokens.ts` (`tokenPrice`, `tokenGoodShown`, `tokenFail`, `buyTokenBody`), `contractTokens` and `TOKEN_ABOVE` in `feature-contracts/market.ts`, `ui/tokens.tsx` (cards, callout, `researchTokenGoods`), the **Tokens** tab in `ui/build.tsx`, `TokenCount` in `ui/hud.tsx`, `Token` in `ui/frame.tsx`; see [[code-map]].
Unlocked: `unlock-contracts` ([[features/research]]) shows the count on the HUD and the **Tokens** tab in Build.

## Purpose

Tokens are a second currency that contracts pay and a burrow can give. They buy the items money alone cannot buy: the Large freezer, the Produce Warehouse, the Beehive, the Necronomicon, the three special tools, an Expansion, Vanilla seeds and Truffles. The Produce Warehouse, the Beehive and the Necronomicon also cost money. A player who wants one of them completes contracts and saves tokens for it, at any Reputation, instead of waiting for one company to offer it at one difficulty.

## Rules

### Earning

`World.tokens` is one count for the whole farm. It rises when a contract completes ([[features/contracts]] Tokens): by `contractTokens(eff)` for every contract, and by the count of a token prize; and when a burrow is dug and its find is a token entry: by that entry's `n`, 1 ([[features/burrow]]). A missed or cancelled contract pays none.

### Buying

`buyToken(id)` is a command (`Act.buyToken`). `buyTokenBody` refuses when `tokenGoodShown` is false or `tokenFail` names a reason, and otherwise takes `tokenPrice` from `World.tokens` and `TOKEN_MONEY[id]` from `World.money`, and delivers:

| `TokenGoodId` | research (`TOKEN_UNLOCK`) | price | delivered |
|---|---|---|---|
| `freezer-large` | `unlock-preservatives` | `TOKEN_PRICE['freezer-large']` | `World.prizeFreezers` + 1, and the seat's placing is set to `buy-freezer-large`: one Large freezer to place from Build ([[items/buildings/freezer]]) |
| `warehouse` | `unlock-silos` | `TOKEN_PRICE.warehouse` and `TOKEN_MONEY.warehouse` money | `World.prizeWarehouses` + 1, and the seat's placing is set to `buy-warehouse`: one more Produce Warehouse to place from Build ([[items/buildings/produce-warehouse]]) |
| `beehive` | `start` | `TOKEN_PRICE.beehive` and `TOKEN_MONEY.beehive` money | `World.prizeHives` + 1, and the seat's placing is set to `buy-beehive` ([[features/bees]]) |
| `necronomicon` | `start` | `TOKEN_PRICE.necronomicon` and `TOKEN_MONEY.necronomicon` money | `World.prizeBooks` + 1, and the seat's placing is set to `buy-necronomicon` ([[features/necronomicon]]) |
| `rotary-shovel`, `diamond-pickaxe`, `electric-chainsaw` | `unlock-hardened-tools` | `TOKEN_PRICE[id]` | the tool with all its uses (`prizeTool`), to the first empty Postbox slot (`post`), or on the ground at the house door when the Postbox is full |
| `expansion` | `eminent-domain` | `TOKEN_PRICE.expansion` + `World.purchases` | `World.prizeSlots` + 1: one more chunk the farm may buy ([[features/expansion]]) |
| `vanilla` | `unlock-infusion` | `TOKEN_PRICE.vanilla` | `TOKEN_VANILLA_SEEDS` Plain Vanilla seeds to the Seed silo at `boughtSeedQuality` |
| `truffle` | `start` | `TOKEN_PRICE.truffle` | `TOKEN_TRUFFLES` Truffle to the Postbox (`post`) |

`tokenFail` is `research`, with the row, when the good's `TOKEN_UNLOCK` row is not in `done`; `tokens` when `World.tokens` is below the price; `money` when `World.money` is below `TOKEN_MONEY[id]`; `silo` for `vanilla` when the Seed silo has fewer than `TOKEN_VANILLA_SEEDS` free places; and nothing otherwise, checked in that order. `tokenGoodShown` is false for `beehive` in a game without `DLC_BnB`, and for `necronomicon` until `World.grandma` is `told` and while a book stands or `prizeBooks` is above 0 ([[features/necronomicon]]).

The Expansion's token price rises by one for each chunk bought (`purchases`); buying the chunk still costs its money price ([[features/expansion]]).

## Screen

- HUD: after `unlock-contracts`, the token face and `World.tokens` right of the money (`data-hud-tokens`). Hover: **Tokens**, **Completed contracts above difficulty {low} pay tokens; each card shows how many. Spend them in Build, under Tokens.**, with `TOKEN_ABOVE[0]`.
- Build: after `unlock-contracts`, a **Tokens** tab below the shelves. Footer: **Items money cannot buy, paid for with tokens from contracts.** One card per shown `TokenGoodId` (`TokenCard`, `data-token-good`): face, name, token price, and the money price when `TOKEN_MONEY[id]` is above 0. A card the player cannot buy is grey. Clicking a card buys it.
- Card names: the Large freezer's, the Produce Warehouse's, the Beehive's and the Necronomicon's SKU names, the tools' item names, **Expansion**, **Vanilla seeds**, **Truffle**.
- Callout (`TokenCallout`): the name, **Tokens**, the description, and in bold the reason when it cannot be bought: **Needs the {name} research**, **Not enough tokens**, **Not enough money** or **The seed silo is full**. The description is the Large freezer's, the Produce Warehouse's, the Beehive's or the Necronomicon's SKU description with **Ready to place as soon as it is bought.**; the tool's or the Truffle's Almanac description with **Arrives in the Postbox.**; the Vanilla crop description with **{n} seeds go to the Seed silo.**; for the Expansion, **Lets the farm buy one more piece of land next to it. The land still costs the money shown on its Expand plate. The token price rises with each piece of land bought.**
- Research: a row's **Unlocks** list carries the token goods whose `TOKEN_UNLOCK` is that row, with their card face and name (`researchTokenGoods`, [[features/research]]).
- Contracts: the token face and count on offer, running and finished cards, and **Also pays {tokens}.** in the offer hover ([[features/contracts]]).

## Guest

A guest can buy with tokens; the count is the farm's.

## Save and sync

Saved: `World.tokens`. The digest carries `tokens` ([[systems/net]]). What a buy delivers is saved where it lands: `prizeFreezers`, `prizeWarehouses`, `prizeHives`, `prizeBooks`, `prizeSlots`, the Postbox and the Seed silo.

## Art

`src/assets/ui/ui-token.svg` (`UI_TOKEN`): a round silver token, `steel` rim and centre on a `cobble` face, `cobble-lit` glint, `ink` outline, on the coin's 12 × 12 grid. Card faces reuse the Build faces of the Large freezer and the Beehive, the item faces of the tools, Vanilla seeds and Truffle, and the expansion icon.

## Invariants

| id | rule | test |
|---|---|---|
| `tokens.buy` | a buy takes `tokenPrice` and `TOKEN_MONEY[id]` and delivers the row's item; with fewer tokens than the price nothing changes; the Expansion costs `TOKEN_PRICE.expansion` + `purchases` | `tokens.test.ts`, `bees.test.ts`, `necronomicon.test.ts` |
| `tokens.research` | a good is bought only after its `TOKEN_UNLOCK` row is done | `tokens.test.ts` |
| `tokens.warehouse` | a buy takes `TOKEN_PRICE.warehouse` tokens and `TOKEN_MONEY.warehouse` money and adds 1 to `prizeWarehouses`; placing takes 1, demolishing a placed Produce Warehouse gives 1 back | `tokens.test.ts` |
| `bees.token` | the Beehive is sold only with `DLC_BnB`, and a buy adds 1 to `prizeHives` | `bees.test.ts` |
| `contracts.tokens` | see [[features/contracts]] | `market.test.ts` |

## When you change this

- New item for tokens: a `TokenGoodId`, its `TOKEN_GOOD_IDS` place, `TOKEN_PRICE`, `TOKEN_MONEY` and `TOKEN_UNLOCK`, its branch in `deliver`, and its name, description and face in `ui/tokens.tsx`.
- New token source: it adds to `World.tokens`; state it here and on the source's page.

## Decisions

- Tokens buy only what money alone cannot buy. The Produce Warehouse, the Beehive and the Necronomicon cost money as well as tokens; every other token good costs tokens only.
- Delivery is the delivery the contract prize had: placing counts for buildings, the Postbox for tools and Truffles, the Seed silo for seeds. Buying a Large freezer, a Produce Warehouse, a Beehive or the Necronomicon also starts placing it, so a cancelled placing leaves it in Build to place later.
- A Vanilla buy is refused when the Seed silo cannot take the seeds, so tokens are never spent on seeds that would be lost.
