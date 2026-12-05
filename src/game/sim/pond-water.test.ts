import { describe, expect, test } from 'vitest'
import { m } from '../../paraglide/messages.js'
import { CROPS, HAPPY_START } from '../defs/crops.ts'
import { POND_FAR, POND_FILL, POND_NEAR, pondSizeMul } from '../defs/pond.ts'
import { Tree, type Coord } from './building.ts'
import { DAY_SECONDS } from './clock.ts'
import { makeContainer } from './item.ts'
import { Plant } from './plant.ts'
import { bare } from './plot.ts'
import { pondLine, pondReach, pondWaterOf, tickPond } from './pond.ts'
import type { WeatherKind } from './weather.ts'
import { POND_DROUGHT, POND_DRY } from '../defs/weather.ts'
import { readPrompt } from './prompt.ts'
import { tickFill } from './queue.ts'
import type { GrownCrop } from './ids.ts'
import { BIG_TICK, makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID, waterBand, type Band } from './soil.ts'
import { World } from './world.ts'

const POND = { col: 16, row: 22 }
const SHARE = BIG_TICK / DAY_SECONDS

function at(dc: number, dr: number, from: Coord = POND): Coord {
  return { col: from.col + dc, row: from.row + dr }
}

function key(c: Coord): string {
  return `${c.col},${c.row}`
}

function pondWorld(tiles: readonly Coord[]): World {
  const w = new World(1)
  tiles.forEach(t => w.setCell(t, { kind: 'pond' }))
  return w
}

function sow(w: World, to: Coord, water: number): Soil {
  const soil = new Soil(water, 1, 0)
  w.setCell(to, { kind: 'growing', soil, plant: new Plant('carrot', false, 0) })
  return soil
}

describe('pond.water', () => {
  test('pond.water - A plot with a growing plant gets the near rate beside a Pond and the far rate two tiles away; other plots and farther tiles get none.', () => {
    const w = pondWorld([POND])
    const near = sow(w, at(1, 0), 1)
    const diagonal = sow(w, at(1, 1), 1)
    const straight = sow(w, at(2, 0), 1)
    const away = sow(w, at(3, 0), 1)
    const bareSoil = new Soil(1, 1, 0)
    w.setCell(at(0, 1), { kind: 'empty', soil: bareSoil })
    expect(tickPond(w)).toBe(true)
    expect(near.water).toBeCloseTo(1 + POND_NEAR.perDay * pondSizeMul(1) * SHARE, 10)
    expect(diagonal.water).toBeCloseTo(1 + POND_FAR.perDay * pondSizeMul(1) * SHARE, 10)
    expect(straight.water).toBeCloseTo(1 + POND_FAR.perDay * pondSizeMul(1) * SHARE, 10)
    expect(away.water).toBe(1)
    expect(bareSoil.water).toBe(1)
  })

  test('pond.water - The Pond stops at the fill level of the tile: 1.4 L beside it, 1.2 L two tiles away.', () => {
    const w = pondWorld([POND])
    const near = sow(w, at(1, 0), 1.399)
    const far = sow(w, at(2, 0), 1.199)
    tickPond(w)
    expect(near.water).toBeCloseTo(1.4, 10)
    expect(far.water).toBeCloseTo(1.2, 10)
    expect(tickPond(w)).toBe(false)
  })
})

describe('pond.size', () => {
  test('pond.size - A Pond gives 2/9 of the rate at one tile, 1/3 at two, and the whole rate from eight.', () => {
    expect(pondSizeMul(1)).toBeCloseTo(2 / 9, 10)
    expect(pondSizeMul(2)).toBeCloseTo(3 / 9, 10)
    expect(pondSizeMul(8)).toBe(1)
    expect(pondSizeMul(30)).toBe(1)
  })
})

describe('pond.many', () => {
  test('pond.many - A tile takes the largest rate and the largest fill level among the Ponds in reach, never their sum.', () => {
    const plant = { col: 20, row: 10 }
    const row = Array.from({ length: 7 }, (_, i) => at(2 + i, 0, plant))
    const w = pondWorld([at(-1, 0, plant), ...row])
    sow(w, plant, 1)
    expect(pondWaterOf(w, plant)).toMatchObject({
      perDay: Math.max(POND_NEAR.perDay * pondSizeMul(1), POND_FAR.perDay * pondSizeMul(7)),
      fillMul: POND_NEAR.fillMul,
    })
  })
})

describe('pond.cache', () => {
  test('pond.cache - The reach is rebuilt only when a Pond tile is added or removed.', () => {
    const w = pondWorld([POND])
    const first = pondReach(w)
    sow(w, at(1, 0), 1)
    w.setCell(at(5, 5), bare('soft', 0))
    expect(pondReach(w)).toBe(first)
    w.setCell(at(5, 5), { kind: 'pond' })
    expect(pondReach(w)).not.toBe(first)
    w.setCell(POND, bare('soft', 0))
    w.setCell(at(5, 5), bare('soft', 0))
    expect(pondReach(w).has(key(at(1, 0)))).toBe(false)
  })
})

describe('pond.tree', () => {
  test('pond.tree - A tree takes the strongest rate of its tiles once, and stops at the fill level times its water middle.', () => {
    const origin = { col: 20, row: 10 }
    const foot = at(0, 1, origin)
    const w = pondWorld([at(-1, 1, origin)])
    const tree = new Tree('apple', { shape: 'rect', col: origin.col, row: origin.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, 0), HAPPY_START, 1)
    w.setCell(origin, tree)
    w.setCell(foot, tree)
    tickPond(w)
    expect(tree.soil.water).toBeCloseTo(TREE_WATER_MID + POND_NEAR.perDay * pondSizeMul(1) * SHARE, 10)
    tree.soil.water = TREE_WATER_MID * POND_NEAR.fillMul
    expect(tickPond(w)).toBe(false)
  })
})

function bandAt(crop: GrownCrop, tree: boolean, fillMul: number): Band {
  const base = tree ? TREE_WATER_MID : SOIL_WATER_MID
  return waterBand(base * fillMul, CROPS[crop].waterTolerance, base * CROPS[crop].waterMidMul)
}

describe('pond.fit', () => {
  test('pond.fit - At the fill levels, Sugar cane is happy beside a Pond and one away; Coffee is too wet beside and happy one away; Apricot drowns beside and Lavender drowns at both.', () => {
    expect([bandAt('sugar-cane', false, POND_NEAR.fillMul), bandAt('sugar-cane', false, POND_FAR.fillMul)]).toEqual(['green', 'green'])
    expect([bandAt('coffee', false, POND_NEAR.fillMul), bandAt('coffee', false, POND_FAR.fillMul)]).toEqual(['orange', 'green'])
    expect([bandAt('apricot', true, POND_NEAR.fillMul), bandAt('apricot', true, POND_FAR.fillMul)]).toEqual(['red', 'green'])
    expect([bandAt('lavender', false, POND_NEAR.fillMul), bandAt('lavender', false, POND_FAR.fillMul)]).toEqual(['red', 'red'])
  })
})

function dayOf(kind: WeatherKind): World {
  const w = pondWorld([POND])
  w.pinTomorrow(kind)
  w.clock.t = DAY_SECONDS - 0.001
  w.tick(1)
  return w
}

describe('pond.weather', () => {
  test('pond.weather - A Pond gives 90% of its litres per day on a Dry day and 10% on a Drought day, and its line says so only on those days.', () => {
    const rate = POND_NEAR.perDay * pondSizeMul(1)
    const gain = (kind: WeatherKind): number => {
      const w = dayOf(kind)
      const soil = sow(w, at(1, 0), 1)
      tickPond(w)
      return soil.water - 1
    }
    expect(gain('clear')).toBeCloseTo(rate * SHARE, 10)
    expect(gain('dry')).toBeCloseTo(rate * POND_DRY * SHARE, 10)
    expect(gain('drought')).toBeCloseTo(rate * POND_DROUGHT * SHARE, 10)
    const line = (kind: WeatherKind): string | undefined => {
      const w = dayOf(kind)
      sow(w, at(1, 0), 1)
      const water = pondWaterOf(w, at(1, 0))
      return water && pondLine(w, water)
    }
    const n = (mul: number): number => Math.round(rate * mul * 100) / 100
    expect(line('clear')).toBe(m.hud_pond_water({ n: n(1) }))
    expect(line('dry')).toBe(m.hud_pond_water_reduced({ n: n(POND_DRY), weather: 'dry' }))
    expect(line('drought')).toBe(m.hud_pond_water_reduced({ n: n(POND_DROUGHT), weather: 'drought' }))
  })
})

describe('pond.fill', () => {
  test('pond.fill - A bucket in hand over a Pond offers Fill, and a fill job adds the Pond rate per second.', () => {
    const w = pondWorld([POND])
    w.act = w.seats[0]
    w.act.hand = { kind: 'hold', item: makeContainer('bucket', 0) }
    expect(readPrompt(w, POND)).toEqual({ kind: 'intent', text: m.prompt_fill(), intent: { act: 'fill', at: POND } })
    w.act.queue = [{ act: 'fill', at: POND }]
    tickFill(w, 1)
    expect(w.act.hand.kind === 'hold' && w.act.hand.item.kind === 'container' && w.act.hand.item.liters).toBe(POND_FILL)
  })
})
