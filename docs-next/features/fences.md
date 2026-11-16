# Fences

Code: `feature-enclosure/enclosure.ts` (`rebuild`, `lookup`), `enclosure.h.ts` (`Enclosure`), `World.fences`, `hasFence` and `fenceArms` on `World`, `isFenceSite` in `plot.ts`, the `buy-fence` arms of `confirmPlace` and `deleteBuildingBody` in `feature-place/place.helpers.ts`, `fenceOk` in `view/hit.ts`, the fence drawing in `view/layers/pipes.ts`; see [[code-map]].
Unlocked: `buy-fence` is shown from the start and bought after `unlock-landscaping` ([[features/research]]).

## Purpose

A Wooden fence marks a boundary on the farm; the gardener still walks through it. A closed ring of fences makes a fenced area, and a crop sensor or Pressure plate placed on that ring watches every tile inside it instead of the tiles around it. The player fences a field to have one sensor watch the whole field. An animal building placed inside a fenced area makes it a pen and keeps its animals inside it ([[features/animals]]).

## Rules

### Placing and demolishing

A fence stands in the middle of a tile and joins the fences on the four tiles beside it (`fenceArms`). `World.fences` holds the fenced tiles; a fence is not a cell, so the tile keeps what it had.

A fence goes on untilled ground whose cover is bare or grass, or on the tile of a sensor that can stand on a fence (`fenceable`: the crop sensors and the Pressure plate) (`isFenceSite`). A tile that already has a fence is refused. Each piece costs `SKUS['buy-fence'].price`; the Fence tool stays selected after placing, and dragging lays a run ([[features/build]]).

A fenceable sensor can be placed on a fence tile and a fence on a sensor tile; either order gives the same tile: sensor and fence. Demolish on such a tile removes the sensor and its wires first; the fence stays until a second Demolish. Paving under a fence stays until the fence is gone ([[items/buildings/paving]]).

### Fenced areas

`rebuild(w)` runs after every fence placed or removed, every animal building placed or demolished ([[features/animals]]), and when the world is indexed (`indexAll`). It never runs on a tick, and reading a sensor or hovering never runs it.

1. Every tile outside the owned land, and every owned tile without a fence that is 8-connected to it, is outside.
2. Each 8-connected group of the remaining owned tiles without a fence is one fenced area (`Enclosure.interior`).
3. The area's fences are every fence tile within one tile (Chebyshev distance) of the interior, corners included (`Enclosure.fences`).
4. The area's animal building (`Enclosure.house`) is the one animal building with a tile in the interior; with none, or with more than one, the area has none.

The map edge and land the farm does not own count as outside, not as a wall. Outside spreads diagonally, so a ring with a diagonal gap is open.

```
CLOSED              OPEN (gap south)     OPEN (diagonal gap)
F F F               F F F                F F .
F . F               F . F                F . F
F F F               F . F                . F F
                    F   F
```

`World.enclosures` maps an `EnclosureId` to its area. `World.fenceEnclosures` maps a fence tile to every area it borders, and `World.plotEnclosures` maps an inside tile to every area it is in. None of the three is saved; each is rebuilt from `World.fences`.

One fence can border several areas. The middle fence of a 2 × 2 grid of rooms borders all four. In a ring inside a ring, the inner ring's fences border both the outer area and the inner one; the outer ring's fences border the outer area only.

```
F F F F F           F F F F F F F
F A F B F           F D D D D D F
F F F F F           F D F F F D F
F C F D F           F D F H F D F
F F F F F           F D F F F D F
                    F D D D D D F
                    F F F F F F F
```

### Sensors on a fence

A fenceable sensor reads its area from where it stands ([[features/sensors]]):

| where the sensor is | it watches |
|---|---|
| on a fence that borders at least one fenced area | every inside tile of every area that fence borders (`lookup`) |
| on a fence that borders no fenced area | nothing; it reads 0 and its hover line says the fence is open |
| not on a fence, inside a ring or not | its usual tiles around itself |

## Screen

- Prompts while placing: **Place Wooden fence**, **Fences need untilled ground**, **Already fenced**; a dragged run shows **{n} Wooden fence · {cost}**.
- Demolish prompt: **Demolish wooden fence**, or the sensor's name first on a sensor tile.
- Hover: **Wooden fence**. A fenceable sensor on an open fence: **open fence, close it to turn the sensor on**.
- A fence that borders a fenced area is drawn opaque; a fence that borders none is drawn at reduced opacity.

## Guest

A guest can place and demolish fences.

## Save and sync

Saved: the fenced tiles (`Save.fences`). The fenced areas are rebuilt on load. The digest does not carry fences.

## Art

Fence pieces are chosen by `fenceFit` from the four arms and drawn in the pipes layer, on every lens.

## Invariants

| id | rule | test |
|---|---|---|
| `enclosure.close` | a ring of eight fences around one owned tile makes one fenced area: that tile inside, the eight fences, corners included | `enclosure.test.ts` |
| `enclosure.leak` | one gap in a ring, straight or diagonal, makes no fenced area | `enclosure.test.ts` |
| `enclosure.grid` | the middle fence of a 2 × 2 grid of rooms borders four fenced areas | `enclosure.test.ts` |
| `enclosure.nest` | a fence of the inner ring borders the outer area and the inner one; a fence of the outer ring borders the outer area only | `enclosure.test.ts` |
| `enclosure.static` | fenced areas are rebuilt only when a fence or an animal building is placed or removed and when the world is indexed; reading sensors and hovering never rebuild them | `enclosure.test.ts` |
| `enclosure.house` | a fenced area records the one animal building inside it; with two inside it records none | `enclosure.test.ts` |

## When you change this

- What counts as a fence site: `isFenceSite` decides both placing and the sensor-on-fence order; the sensor pages read it ([[items/buildings/sensors-crop]], [[items/buildings/sensors-environment]]).
- A new sensor that should watch fenced areas: set `fenceable` on its class and read `lookup` where its range is built (`nets.ts`, `view/layers/overlay.ts`).
- Anything that changes which tiles are owned: fenced areas depend on the owned land; buying land runs `indexAll`, which rebuilds them ([[features/expansion]]).
