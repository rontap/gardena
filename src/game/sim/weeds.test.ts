// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { SPRAY_WORK, WEED_SPRAY_BAG } from '../defs/items.ts'
import { SKUS } from '../defs/research.ts'
import { ADDITIVE_BASE, CHUNK, chunkRect } from './building.ts'
import { DAY_SECONDS } from './clock.ts'
import { onCell } from './drop.ts'
import { GRASS_VARIANTS, Plant, Weed } from './plant.ts'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import { Rng } from './rng.ts'
import { GRASS_CHANCE, GRASS_RAMP_START, Soil, WEED_GONE_DAYS, WEED_GROW, SOIL_WATER_MID, ramped } from './soil.ts'
import { doShovel } from './feature-field/field.helpers.ts'
import { makeShovel } from './item.ts'
import { bare } from './plot.ts'
import { doPickup } from './queue.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { dump } from './feature-save/save.ts'
import { parse } from './feature-save/save.parse.ts'
import { DT_MAX, World } from './world.ts'

const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

function weeded(w: World, maturity: number): Weed {
  const weed = new Weed(0)
  weed.maturity = maturity
  w.setCell(AT, { kind: 'weed', soil: new Soil(SOIL_WATER_MID, 1, WEED_CHANCE), weed })
  return weed
}

describe('weeds.gone', () => {
  test('weeds.gone - Maturity 1 stamps readyAt with the day. The seam WEED_GONE_DAYS later leaves soft untilled ground under a grass cover, no Soil and no drop.', () => {
    const w = new World(1)
    const weed = weeded(w, 1 - DT_MAX / WEED_GROW / 2)
    expect(weed.readyAt).toEqual({ kind: 'growing' })
    w.tick(DT_MAX)
    expect(weed.maturity).toBe(1)
    expect(weed.readyAt).toEqual({ kind: 'ready', day: w.clock.day })
    const stamped = w.clock.day

    w.clock.t = DAY_SECONDS - 0.001
    w.tick(1)
    expect(w.clock.day - stamped).toBe(WEED_GONE_DAYS)
    const c = w.cell(AT)
    expect(c.kind).toBe('untilled')
    expect(c.kind === 'untilled' && c.ground).toBe('soft')
    expect(c.kind === 'untilled' && c.hardness).toBe(0)
    expect(c.kind === 'untilled' && c.cover.kind).toBe('grass')
    expect('soil' in c).toBe(false)
    expect(onCell(w.drops, AT)).toHaveLength(0)
  })

  test('weeds.gone - A weed still short of maturity 1 survives the seam, and readyAt round-trips through a save.', () => {
    const w = new World(1)
    const weed = weeded(w, 0.5)
    w.clock.t = DAY_SECONDS - 0.001
    w.tick(1)
    expect(w.cell(AT).kind).toBe('weed')
    expect(weed.readyAt).toEqual({ kind: 'growing' })

    const ripe = new World(1)
    const grown = weeded(ripe, 1)
    grown.readyAt = { kind: 'ready', day: ripe.clock.day }
    const back = parse(JSON.stringify(dump(ripe)))
    expect(back.ok).toBe(true)
    if (!back.ok) return
    const cell = back.world.cell(AT)
    expect(cell.kind === 'weed' && cell.weed.readyAt).toEqual({ kind: 'ready', day: ripe.clock.day })
  })
})

const LEVELS: readonly Difficulty[] = ['peaceful', 'normal', 'hard']

describe('weeds.levels', () => {
  test('weeds.levels', () => {
    for (const difficulty of LEVELS) {
      const w = new World(1, undefined, { difficulty, speed: 'normal' })
      const till = { col: 8, row: 16 }
      w.setCell(till, bare('soft', 0))
      w.seats[0].hand = { kind: 'hold', item: makeShovel('shovel') }
      expect(doShovel(w, till)).toBe(true)
      const tilled = w.cell(till)
      expect(tilled.kind).toBe('empty')
      if (tilled.kind !== 'empty') return
      expect(tilled.soil.weedChance).toBe(w.hard.weedChance)

      const weedAt = { col: 8, row: 18 }
      const next = { col: 9, row: 18 }
      w.setCell(next, { kind: 'empty', soil: new Soil(SOIL_WATER_MID, 1, w.hard.weedChance) })
      const weed = new Weed(0)
      weed.maturity = 1 - DT_MAX / WEED_GROW / 2
      w.setCell(weedAt, { kind: 'weed', soil: new Soil(SOIL_WATER_MID, 1, w.hard.weedChance), weed })
      w.tick(DT_MAX)
      const neighbour = w.cell(next)
      expect(neighbour.kind).toBe('empty')
      if (neighbour.kind !== 'empty') return
      expect(neighbour.soil.weedChance).toBe(w.hard.weedChance + w.hard.weedNeighbour)

      const pullAt = { col: 8, row: 20 }
      const pullSoil = new Soil(SOIL_WATER_MID, 1, 0.2)
      w.setCell(pullAt, { kind: 'weed', soil: pullSoil, weed: new Weed(0) })
      w.seats[0].hand = { kind: 'empty' }
      doPickup(w, pullAt)
      expect(pullSoil.weedChance).toBe(w.hard.weedPulled)
      expect(w.cell(pullAt).kind).toBe('empty')

      expect(ramped(w.hard.weedChance, 0, w.hard.weedStart)).toBe(w.hard.weedStart)
    }
  })
})

describe('weeds.hold', () => {
  test('weeds.hold', () => {
    const w = new World(1)
    const soil = new Soil(SOIL_WATER_MID, 1, 0)
    const plant = new Plant('carrot', false, 0)
    w.setCell(AT, { kind: 'growing', soil, plant })
    w.tick(DT_MAX)
    expect(soil.weedChance).toBe(0)
    expect(w.cell(AT).kind).toBe('growing')
    plant.maturity = 1
    w.tick(DT_MAX)
    expect(soil.weedChance).toBe(0)
    expect(w.cell(AT).kind).toBe('ripe')
    w.tick(DT_MAX)
    expect(soil.weedChance).toBeCloseTo((0.15 * DT_MAX) / DAY_SECONDS, 10)
  })
})

function stepBig(w: World): void {
  const n = w.bigTicks
  while (w.bigTicks === n) w.tick(DT_MAX)
}

function grassCount(w: World): number {
  let n = 0
  w.forEachCell((_at, c) => {
    if (c.kind === 'untilled' && c.cover.kind === 'grass') n += 1
  })
  return n
}

function ownedGrassPick(w: World, bigTicks: number, i: number): { col: number; row: number } {
  const n = w.owned.length * CHUNK * CHUNK
  const u = new Rng(w.seed).stream('grass').at(bigTicks, i, 0)
  let index = Math.floor(u * n)
  if (index >= n) index = n - 1
  const per = CHUNK * CHUNK
  const id = w.owned[Math.floor(index / per)]
  const localIx = index % per
  const { col0, row0 } = chunkRect(id)
  return { col: col0 + (localIx % CHUNK), row: row0 + Math.floor(localIx / CHUNK) }
}

function aabbGrassPick(w: World, bigTicks: number, i: number): { col: number; row: number } {
  const b = w.bounds()
  const grass = new Rng(w.seed).stream('grass')
  return {
    col: b.col0 + Math.floor(grass.at(bigTicks, i, 0) * (b.col1 - b.col0)),
    row: b.row0 + Math.floor(grass.at(bigTicks, i, 1) * (b.row1 - b.row0)),
  }
}

function expectedGrassAt(w: World, bigTicks: number): { col: number; row: number } | undefined {
  const n = w.owned.length * CHUNK * CHUNK
  const grass = new Rng(w.seed).stream('grass')
  if (!(Math.min(1, ramped(GRASS_CHANCE, bigTicks, GRASS_RAMP_START) * n) > grass.at(bigTicks))) return undefined
  for (let i = 0; i < 24; i++) {
    const at = ownedGrassPick(w, bigTicks, i)
    const c = w.cell(at)
    if (c.kind !== 'untilled' || c.ground === 'very-hard' || c.cover.kind !== 'bare') continue
    if (w.pavingAt(at) !== 'none') continue
    if (w.drops.some(d => d.at.col === at.col && d.at.row === at.row)) continue
    return at
  }
  return undefined
}

describe('weeds.chance', () => {
  test('`Soil.weedChance: number` required. New soil (till, expand) = `WEED_CHANCE`. Copy soil on harvest/death keeps the field. Spawn: `mul` 0 → skip; else `weed.at(col, row, bigTicks) < ramped(soil.weedChance, bigTicks) * mul`. Recover: iff `weedChance < WEED_CHANCE`, `min(WEED_CHANCE, weedChance + 0.15 × dt / DAY_SECONDS)`. Does not pull outbreak down. Tick every `dt` on the recover index (tilled cells with `weedChance < WEED_CHANCE`). Same formula.', () => {
    expect(WEED_CHANCE).toBe(0.0275)
    const w = new World()
    const soil = bed()
    expect(soil.weedChance).toBe(WEED_CHANCE)
    soil.weedChance = 0
    w.setCell(AT, { kind: 'empty', soil })
    w.tick(DT_MAX)
    expect(soil.weedChance).toBeCloseTo((0.15 * DT_MAX) / 240, 8)
    soil.weedChance = 0.08
    w.tick(DT_MAX)
    expect(soil.weedChance).toBe(0.08)
  })
})

describe('weeds.outbreak', () => {
  test('Outbreak: when a weed first reaches maturity 1, once. `Weed.spread: boolean`, starts `false`. `+0.05` on 4-adj (cardinals) that are empty tilled. No cap. Skip self / missing / not empty. Then `spread = true`.', () => {
    const w = new World()
    const soil = bed()
    const weed = new Weed(0)
    weed.maturity = 0.999
    w.setCell(AT, { kind: 'weed', soil, weed })
    const n = { col: AT.col + 1, row: AT.row }
    const adj = bed()
    w.setCell(n, { kind: 'empty', soil: adj })
    w.tick(1)
    expect(weed.spread).toBe(true)
    expect(weed.maturity).toBe(1)
    expect(adj.weedChance).toBeCloseTo(WEED_CHANCE + HARDNESS.normal.weedNeighbour, 8)
    const again = adj.weedChance
    w.tick(1)
    expect(adj.weedChance).toBe(again)
  })
})

describe('weeds.spray', () => {
  test("Item `{ kind: 'weed-spray'; liters; capacityLiters }`. `WEED_SPRAY_BAG`. Illegal: `liters` 0 as held (empty bag leaves the hand). `buy-weed-spray` utility, unlock and show `unlock-better-tools`. Additive store. Click a tilled plot: need `>= 1` L, spend 1 L, `weedChance = −1`. Work `SPRAY_WORK`. Not untilled.", () => {
    expect(WEED_SPRAY_BAG).toBe(30)
    expect(SKUS['buy-weed-spray'].price).toBe(16)
    const w = new World()
    w.done.add('unlock-better-tools')
    w.money = 50
    expect(w.buy('buy-weed-spray')).toBeUndefined()
    expect(w.seats[0].place.kind).toBe('none')
    expect(w.additives.litersOf('weed-spray')).toBe(WEED_SPRAY_BAG)
    expect(w.seats[0].inventory.some(s => s.kind === 'hold' && s.item.kind === 'weed-spray')).toBe(false)
    w.takeAdditive(ADDITIVE_BASE, 'weed-spray')
    expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'weed-spray' && w.seats[0].hand.item.liters).toBe(WEED_SPRAY_BAG)
    const soil = bed()
    w.setCell(AT, { kind: 'empty', soil })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'weed-spray', liters: 1, capacityLiters: WEED_SPRAY_BAG } }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.enqueue({ act: 'weed-spray', at: AT })
    w.tick(DT_MAX)
    expect(soil.weedChance).toBe(WEED_CHANCE)
    expect(w.seats[0].workTotal).toBe(SPRAY_WORK)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(soil.weedChance).toBeCloseTo(-1 + (0.15 * DT_MAX) / 240, 8)
    expect(w.seats[0].hand.kind).toBe('empty')
    const dumped = dump(w)
    dumped.seats[0].hand = { kind: 'hold', item: { kind: 'weed-spray', liters: 12, capacityLiters: WEED_SPRAY_BAG } }
    const ok = parse(JSON.stringify(dumped))
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      const h = ok.world.seats[0].hand
      expect(h.kind === 'hold' && h.item.kind === 'weed-spray' && h.item.liters).toBe(12)
    }
  })

  test('weed spray clears the weed standing on the plot', () => {
    const w = new World()
    const soil = bed()
    w.setCell(AT, { kind: 'weed', soil, weed: new Weed(0) })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'weed-spray', liters: 2, capacityLiters: WEED_SPRAY_BAG } }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.enqueue({ act: 'weed-spray', at: AT })
    for (let i = 0; i < Math.ceil(SPRAY_WORK / DT_MAX) + 1; i++) w.tick(DT_MAX)
    const cell = w.cell(AT)
    expect(cell.kind).toBe('empty')
    expect(cell.kind === 'empty' && cell.soil).toBe(soil)
    expect(soil.weedChance).toBeLessThan(0)
  })
})

describe('weeds.pull', () => {
  test("Hand pull weed: drop `{ kind: 'weed' }`, `weedChance = 0`. Weeds in hand merge up to the stack cap; full is a no-op that says so. Shovel: no drop, `weedChance = −0.3`.", () => {
    const w = new World()
    const soil = bed()
    w.setCell(AT, { kind: 'weed', soil, weed: new Weed(0) })
    w.seats[0].hand = { kind: 'empty' }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.enqueue({ act: 'pickup', at: AT })
    w.tick(DT_MAX)
    expect(w.seats[0].hand).toEqual({ kind: 'hold', item: { kind: 'weed', count: 1 } })
    expect(soil.weedChance).toBeCloseTo(HARDNESS.normal.weedPulled + (0.15 * DT_MAX) / 240, 8)
    const soil2 = bed()
    const at2 = { col: 11, row: 12 }
    w.setCell(at2, { kind: 'weed', soil: soil2, weed: new Weed(0) })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'weed', count: 1 } }
    w.seats[0].actor.x = at2.col + 0.5
    w.seats[0].actor.y = at2.row + 0.5
    w.enqueue({ act: 'pickup', at: at2 })
    w.tick(DT_MAX)
    expect(w.seats[0].hand).toEqual({ kind: 'hold', item: { kind: 'weed', count: 2 } })
    expect(soil2.weedChance).toBeCloseTo(HARDNESS.normal.weedPulled + (0.15 * DT_MAX) / 240, 8)
    const soil3 = bed()
    const at3 = { col: 12, row: 12 }
    w.setCell(at3, { kind: 'weed', soil: soil3, weed: new Weed(0) })
    w.seats[0].hand = { kind: 'hold', item: makeShovel('shovel') }
    w.seats[0].actor.x = at3.col + 0.5
    w.seats[0].actor.y = at3.row + 0.5
    const drops = w.drops.length
    w.enqueue({ act: 'shovel', at: at3 })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(w.drops.length).toBe(drops)
    expect(soil3.weedChance).toBeCloseTo(-0.3, 3)
    expect(w.cell(at3).kind).toBe('empty')
  })
})

describe('weeds.grass', () => {
  test('Each `BIG_TICK`, world roll: `mul` 0 → skip; else `min(1, ramped(GRASS_CHANCE, bigTicks) * ownedCellCount) * mul > grass.at(bigTicks)`. `ownedCellCount = owned.length * CHUNK * CHUNK`. Same day-one ramp. `mul` from current weather. If it fires, pick eligible untilled (untilled, not very-hard, cover bare, no drop, no paving) via grass stream try-index `i` mapped onto owned cells, not `bounds()` AABB. At most one tuft. Variant `grass.at(col, row, bigTicks)`.', () => {
    expect(ramped(GRASS_CHANCE, 0, GRASS_RAMP_START)).toBeLessThan(0)
    expect(ramped(GRASS_CHANCE, 1, GRASS_RAMP_START)).toBeLessThan(0)
    const fresh = new World(1)
    expect(grassCount(fresh)).toBe(0)
    stepBig(fresh)
    expect(fresh.bigTicks).toBe(1)
    expect(grassCount(fresh)).toBe(0)

    const seed = 1
    const n = CHUNK * CHUNK
    let tFire = 0
    const grass = new Rng(seed).stream('grass')
    for (let t = 1; t <= 24; t++) {
      const u = grass.at(t)
      const r = ramped(GRASS_CHANCE, t, GRASS_RAMP_START)
      if (r <= u && Math.min(1, r * n) > u) {
        tFire = t
        break
      }
    }
    expect(tFire).toBeGreaterThan(0)
    const w = new World(seed)
    w.bigTicks = tFire - 1
    const want = expectedGrassAt(w, tFire)
    expect(want).toBeDefined()
    stepBig(w)
    expect(w.bigTicks).toBe(tFire)
    expect(grassCount(w)).toBe(1)
    if (want === undefined) return
    expect(w.inWorld(want)).toBe(true)
    const grew = w.cell(want)
    expect(grew.kind === 'untilled' && grew.cover.kind === 'grass').toBe(true)
    if (grew.kind === 'untilled' && grew.cover.kind === 'grass') {
      expect(grew.cover.variant).toBe(Math.floor(new Rng(seed).stream('grass').at(want.col, want.row, tFire) * GRASS_VARIANTS))
    }

    const hole = new World(seed)
    hole.done.add('unlock-expand')
    hole.done.add('eminent-domain')
    hole.money = 999
    hole.expand({ cx: 1, cy: 0 })
    hole.expand({ cx: 0, cy: 1 })
    expect(hole.owned).toHaveLength(3)
    const b = hole.bounds()
    expect(b).toEqual({ col0: 0, row0: 0, col1: 64, row1: 64 })
    expect(hole.inWorld({ col: 40, row: 40 })).toBe(false)
    const ownedN = hole.owned.length * CHUNK * CHUNK
    let holeTick = 0
    let aabbOutside = false
    for (let t = 5; t <= 24; t++) {
      const u = new Rng(seed).stream('grass').at(t)
      if (!(Math.min(1, ramped(GRASS_CHANCE, t, GRASS_RAMP_START) * ownedN) > u)) continue
      for (let i = 0; i < 24; i++) {
        const aabb = aabbGrassPick(hole, t, i)
        const owned = ownedGrassPick(hole, t, i)
        expect(hole.inWorld(owned)).toBe(true)
        if (!hole.inWorld(aabb) && aabb.col >= b.col0 && aabb.col < b.col1 && aabb.row >= b.row0 && aabb.row < b.row1) {
          aabbOutside = true
          holeTick = t
        }
      }
      if (aabbOutside) break
    }
    expect(aabbOutside).toBe(true)
    hole.bigTicks = holeTick - 1
    const at = expectedGrassAt(hole, holeTick)
    const before = grassCount(hole)
    stepBig(hole)
    expect(hole.bigTicks).toBe(holeTick)
    const after = grassCount(hole)
    expect(after - before).toBeLessThanOrEqual(1)
    expect(after - before).toBe(at === undefined ? 0 : 1)
    if (at !== undefined) {
      expect(hole.inWorld(at)).toBe(true)
      const c = hole.cell(at)
      expect(c.kind === 'untilled' && c.cover.kind === 'grass').toBe(true)
    }
  })
})
