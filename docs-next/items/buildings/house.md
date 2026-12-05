# House

| | |
|---|---|
| SKU | starting building; not sold |
| size | 4 × 3 (`HOUSE_BASE`) |
| demolish | no |
| cell kind | `'house'` |

The gardener's house. Its door (`DOOR`) is where the inventory is opened, where every gardener starts, and where items that cannot go elsewhere are dropped.

## Use

**Inventory** walks the gardener to the door and opens the seat's inventory ([[features/inventory]]). Contract prizes that do not fit in the [[items/buildings/postbox]] are dropped at the door.

## Art

`src/assets/props/prop-house.svg`, one group, made by `house` in `scripts/art/designs.py` at 48 pixels per tile ([[art/svg]]), with light from the top left. A hipped roof of rounded clay tiles in staggered courses, a few tiles older and darker, moss on the lower courses, caps along the ridge and both hips, and a wooden board under the eave. A brick chimney with a stone cap at the west end of the roof, its shadow on the tiles east of it. A limewashed wall with long and short corner stones, a plinth of two field-stone courses, and three bare stones where the limewash has fallen off. A two-leaf plank door in a stone frame over `DOOR`, with a stone step. Two windows of four panes under stone lintels, with curtains, green shutters, and flower boxes of red and pink flowers. A vine climbs the middle of the wall beside the door and runs both ways under the eave. Colours from the House section of [[art/palette]].
