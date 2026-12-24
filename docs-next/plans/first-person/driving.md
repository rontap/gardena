# Driving in 3D

Not built. The models exist: `prop-quad`, `prop-tractor`, `prop-trailer-seed`, `prop-trailer-spray`, `prop-trailer-harvest`, `prop-trailer-rake`, from `scripts/models/vehicles.py` and `trailers.py`. This page holds what the code needs from them.

## Moving nodes

Under `main`, positions in tiles: forward, up, right (± is both sides). `body` holds the rest.

| node | Tractor | Quad |
|---|---|---|
| `wheel-rl`, `wheel-rr` | −0.208, 0.292, ±0.383 | −0.262, 0.196, ±0.354 |
| `steer-fl`, `steer-fr` | 0.323, 0.179, ±0.304 | 0.262, 0.196, ±0.242 |
| `wheel-fl`, `wheel-fr`, inside the `steer-*` node | 0.1 further out | 0.112 further out |
| `steer`, wheel or handlebar | −0.054, 0.938, 0 | 0.175, 0.646, 0 |
| `fx-eye` | −0.354, 1.333, 0 | −0.229, 1.125, 0 |
| `fx-smoke` | 0.219, 1.292, 0.229 | −0.479, 0.375, 0.175 |

Trailers: `wheel-fl`, `wheel-fr` at 0.092, 0.162, ±0.404 and `wheel-rl`, `wheel-rr` at −0.325, 0.162, ±0.404.

- A wheel turns about its local z; a negative angle rolls forward. The height of its centre is its radius.
- Every `steer*` turns about its local y; a negative angle is to the right. `steer` is tilted in the file, so apply the turn after its own rotation.
- The tow pin and the trailer's ring are 0.5 from the centre, 0.21 high.
- The rake lies wholly behind its origin, as on the map.

## `SHAPE` parts

x; y; height in 1/24 tile, from the vehicle's centre, front to +x. ± is both sides.

- **Tractor:** rear wheels −12 to 2.7; ±6.5 to 11.8; 0 to 15.5. Front wheels 3.5 to 12; ±8.3 to 11.1; 0 to 8.6. Gearbox −12 to 10; −3 to 3; 4 to 12. Hood 1.3 to 11.4; −4 to 4; 7 to 20.5. Seat −11 to −4.3; −3.5 to 3.5; 9 to 21. Steering wheel −4.5 to 2; −3.5 to 3.5; 21 to 25.5. Exhaust 3.7 to 6.7; 4 to 7; 11 to 31.
- **Quad:** wheels ±1.6 to 11; ±6 to 11; 0 to 9.4. Guards −11.5 to 11.5; −10.8 to 10.8; 8 to 11.3. Body −10.5 to 9; −3.3 to 3.3; 4 to 16.5. Racks 5.7 to 11.8; −6 to 6; 14 to 16.5 and −11.8 to −7.3; −6.5 to 6.5; 14 to 17. Handlebar 0.5 to 4; −7.4 to 7.4; 18 to 22.
- **Trailers, all:** wheels −11.7 to −3.9 and −1.7 to 6.1; ±8 to 11.3; 0 to 7.8. Drawbar 6 to 13.4; −1.5 to 1.5; 4 to 6. Bodies: Seeder −11.5 to 7.5; −6.8 to 6.8; 7 to 20. Sprayer −10.5 to 6.8; −7 to 7; 6.5 to 23. Harvester −11.5 to 7.5; −7.4 to 7.4; 7 to 16.5.
- **Rake:** bar −2.8 to −1.2; −36 to 36; 4.7 to 6.3. Tines −7.5 to −3.5; −34.5 to 34.5; 0 to 4.4.

## To settle while building

- Looking level at 70° field of view, only the tip of the hood or the front rack is in the picture. Tilt the driver's view down by 10° to 15° at the start, or raise `fx-eye` less.
- `movers.ts` puts other drivers at the vehicle's centre; put them on the seat.
- `Dash` and its buttons need a free mouse ([[plans/first-person/controls]], Driving).
- Vehicles are not blocked by buildings ([[plans/first-person/_index]]).
