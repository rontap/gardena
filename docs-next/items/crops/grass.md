# Grass seed

| | |
|---|---|
| kind | annual (`AnnualId` `'grass'`); not a `Plant` |
| class | — (no `CROPS` row) |
| seeds from | Seed silo pack `pack-grass` (`GRASS_PACK` seeds) |
| unlocked by | `unlock-landscaping` |
| code id | `'grass'` |

Seeds that turn a tilled plot back into untilled grass ground. Sowing uses the prompt **Sow grass**. The plot becomes turf, which uses `GRASS_WATER_PER_SEC` water and after `GRASS_GROW` seconds becomes soft untilled ground with a grass cover; the plot's soil is removed. Turf has no happiness, no fertilizer use and no fruit ([[features/weeds]]).

## Varieties

| | Plain | Named | Heirloom |
|---|---|---|---|
| name | Grass seed | — | — |
| purpose | — | — | — |
| placement need | — | — | — |

## Selling

Not sold. Grass seed has no Market value.

## Invariants

| id | rule | test |
|---|---|---|
| `plants.grass` | grass seed is `{ kind: 'seeds'; crop: 'grass' }`, Plain only; sowing it by hand or with the Seeder on an empty plot makes sown grass, never a plant; `pack-grass` is sold at the Seed silo after `unlock-landscaping` | `plants.test.ts` |

## Art

`crop-grass.svg`.
