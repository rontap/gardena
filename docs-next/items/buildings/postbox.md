# Postbox

| | |
|---|---|
| SKU | starting building; not sold |
| size | 1 × 1 (`POSTBOX_BASE`) |
| demolish | no |
| cell kind | `'postbox'` |

Receives tree seeds that contracts pay ([[features/contracts]]), and the tools and Truffles bought with tokens ([[features/tokens]]).

## Use

`POSTBOX_SLOTS` slots. Clicking a slot takes the item into an empty hand. The player cannot put items in. An item that arrives with no empty slot is dropped at the house door.

## Art

`prop-postbox.svg`, made by `postbox` in `scripts/art/designs.py` at 48 px per tile, grass at the foot of the post. Group `off`: the red flag lies on its pivot at the box's right side. Group `on`, while a slot holds an item: the flag stands up on its stalk from the same pivot.

## Sound

Opening and closing play the chest's lid sounds ([[systems/sound]]).
