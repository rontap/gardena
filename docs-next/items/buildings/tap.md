# Tap

| | |
|---|---|
| SKU | `buy-tap` (Build tab `automation`) |
| price | `SKUS['buy-tap'].price` |
| size | 1 × 1 |
| unlocked by | `unlock-irrigation` |
| demolish | yes |
| cell kind | `'tap'` |

A bucket filling point on a water network, so the gardener does not walk back to the source.

## Use

**Fill** with a [[items/other/bucket]] at `TAP_RATE` L/s while the network's tanks hold water; when they are empty, only as fast as the sources refill. It joins a network at any corner of its tile and has no tank of its own ([[features/water]]).

## Art

`prop-tap.svg`, made by `tap_body`, `tap_lever` and `tap_flow` in `scripts/art/designs.py` at 48 px per tile: a cast-iron standpipe with a domed top, a spout, a side lever, and a drain in a stone slab. Group `body` is static. Group `lever` turns on `TAP_PIVOT`: while a seat is filling at the tap (`Seat.filling`) the props layer turns it down by `TAP_PRESS` radians and draws the water, `flow-a` and `flow-b` in turn every `TAP_FLOW` seconds; `flow-a` alone with reduced motion. The Build face is `item-tap.svg`.
