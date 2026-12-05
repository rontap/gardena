// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import {
  JAM_BUFFER,
  MILL_GRASS,
  MILL_IN,
  BARREL_MATURE,
  CASK_SALE,
  AXES,
  COMPOST_NEED,
  COMPOST_SECONDS,
  COMPOST_VALUE,
  FURNACE_ASH,
  FURNACE_CAP,
  FURNACE_HASTE,
  FURNACE_NEED,
  FURNACE_REACH,
  FURNACE_SECONDS,
  FURNACE_VALUE,
  FUEL_BATCH,
  FUEL_SECONDS,
  FUEL_STORE,
  MIXED_MUL,
  SPIRIT_SALE,
  STILL_CAP,
  STILL_SECONDS,
  STILL_SPRAY_IN,
  STILL_SPRAY_SECONDS,
  WEED_SPRAY_BAG,
  FAMILIARITY_GAIN,
  stationSeconds,
  STATION_SECONDS_BASE,
  STATION_SECONDS_STEP,
  STATION_PRICE_STEP,
  GRAFT_WORK,
  SUGAR_BAG,
  SUGAR_MILL,
  SUGAR_SHOP,
  GRIND_MAX,
  GRIND_MIN,
  grindMinAt,
  STILL_WATER,
} from '../../defs/items.ts'
import { SKUS } from '../../defs/research.ts'
import { FAMILIARITY_PER_VARIETY, FAMILIARITY_POINT, FAMILIARITY_SEED_QUALITY, familiarityMax, NAMED_SALE, purposeMul, QUALITY_TOP, qualityMul } from '../../defs/varieties.ts'
import { boughtSeedQuality } from '../store.ts'
import { SAT_IMPACT_FRUIT, SAT_STEP_FRUIT, saleUnits } from '../feature-contracts/market.ts'
import {
  bakeCaskSale,
  bakeSpiritSale,
  barrelAccept,
  barrelNeed,
  caskAgeMul,
  caskAgeTop,
  grindAccept,
  grindApply,
  grindProduct,
  jamFruitAccept,
  jamSale,
  millAccept,
  stillAccept,
  stillProduct,
  stillUnits,
  furnaceAccept,
  furnaceCoveringCells,
  furnaceMul,
  furnaceStateVfx,
  furnaceWorking,
  meanQuality,
  millNeed,
  millProduct,
  millWork,
  millRecipeOf,
  machineEast,
  machineWest,
  spiritKind,
  stationAccept,
  stationApply,
  stationWorking,
} from './machine.ts'
import { CASK_NAME, caskMulOf, caskName, compostValue, furnaceValue, makeShovel, mergeInto, type Item } from '../item.ts'
import { MACHINE_IDS } from './recipe.ts'
import { emptyVehicleSlots, makeQuad, transferUnload } from '../feature-vehicles/vehicle.ts'
import { allSlots, ANY } from '../feature-vehicles/pick.ts'
import { CASK_IDS, GROWN_IDS } from '../ids.ts'
import { BARREL_AGE, CASK_AGE_MAX, CASK_AGE_MIN, FLOUR, JAM_SALE, MILL_H, MILL_W, SENSOR_HOLD } from '../../defs/items.ts'
import { Plant } from '../plant.ts'
import { HARDNESS } from '../../defs/rules.ts'
import { Soil, SOIL_WATER_MID } from '../soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { Barrel, Chest, CompostBox, Freezer, Furnace, Grinder, Infuser, JamMachine, Machine, Mill, occupiedCells, PAD, PotStill, Refuel, ResearchStation, WAREHOUSE_BASE } from '../building.ts'
import { lookText } from '../look.ts'
import { bare } from '../plot.ts'
import { Lamp, Lever } from '../sensor.ts'
import { BIG_TICK } from '../soil.ts'
import { DT_MAX, World } from '../world.ts'
import { m } from '../../../paraglide/messages.js'
import { DAY_SECONDS } from '../clock.ts'

const AT = { col: 10, row: 12 }

function wheat(n: number) {
  return { kind: 'fruit' as const, crop: 'wheat' as const, named: false as const, quality: 0 as const, count: n, unitSale: 8, freshness: 1, cut: false }
}

function ticks(w: World, seconds: number): void {
  const n = Math.ceil(seconds / DT_MAX) + 1
  for (let i = 0; i < n; i++) w.tick(DT_MAX)
}

describe('machines', () => {
  test('10 common potato fruit `marketGain` $50. One still batch of 10 common potato is vodka `unitSale` $66.', () => {
    const w = new World()
    w.seats[0].actor.x = PAD.col + 0.5
    w.seats[0].actor.y = PAD.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 10, unitSale: 5, freshness: 1, cut: false },
    }
    const before = w.money
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    expect(w.money - before).toBeCloseTo(saleUnits(0, 10, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 5, 0).paid, 9)
    expect(spiritKind([{ crop: 'potato', named: false, count: 10 }])).toBe('vodka')
    expect(bakeSpiritSale('vodka', false, 0)).toBe(66)
  })

  test('10 Named potato fruit sold raw take the Plain price, off their purpose. A still batch of one Named potato bakes `NAMED_SALE`.', () => {
    const w = new World()
    w.seats[0].actor.x = PAD.col + 0.5
    w.seats[0].actor.y = PAD.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: true, quality: 1, count: 10, unitSale: 17.5, freshness: 1, cut: false },
    }
    const before = w.money
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    expect(w.money - before).toBeCloseTo(saleUnits(0, 10, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.named, 5 * QUALITY_TOP, 0).paid, 9)
    expect(bakeSpiritSale('vodka', true, 1)).toBe(SPIRIT_SALE.vodka * NAMED_SALE * QUALITY_TOP)
  })

  test('Mixed still `unitSale` = `MIXED_MUL` × that rarity’s spirit sale. Mixed common vodka < 10 common potato fruit $50.', () => {
    const mixed = bakeSpiritSale('mixed', false, 0)
    expect(mixed).toBe(MIXED_MUL * SPIRIT_SALE.vodka)
    expect(mixed).toBeLessThan(50)
    expect(
      spiritKind([
        { crop: 'potato', named: false, count: 5 },
        { crop: 'wheat', named: false, count: 5 },
      ]),
    ).toBe('mixed')
  })

  test('`SUGAR_MILL` 15 / L > `SUGAR_SHOP` 8 / L. `buy-sugar` $16 for `SUGAR_BAG` 2 L.', () => {
    expect(SUGAR_MILL).toBe(15)
    expect(SUGAR_SHOP).toBe(8)
    expect(SUGAR_MILL).toBeGreaterThan(SUGAR_SHOP)
    expect(SUGAR_BAG).toBe(2)
    expect(SUGAR_SHOP * SUGAR_BAG).toBe(16)
    expect(millNeed('sugar-cane')).toBe(MILL_IN)
    expect(millNeed('grass')).toBe(MILL_GRASS)
    expect(millProduct('sugar-cane', false, 0)).toEqual({
      kind: 'sugar',
      liters: SUGAR_BAG,
      capacityLiters: SUGAR_BAG,
      unitSale: SUGAR_MILL,
      quality: 0,
    })
    expect(millRecipeOf({ kind: 'fruit', crop: 'sugar-cane', named: false, quality: 0, count: 1, unitSale: 5, freshness: 1, cut: false })).toBe(
      'sugar-cane',
    )
  })

  test('Barrel locks one `BarrelCrop` on first dump: grape → wine, apple → cider. No mix. Collect clears `crop`. No whisky. `barrelNeed(\'apple\')` 4, `barrelNeed(\'grape\')` 5. `recipesOf(\'barrel\')` lists `BARREL_CROPS`. Rows: 2. Catalog/recipe rows use `barrelNeed`. `CASK_SALE.cider` unchanged.', () => {
    expect(barrelNeed('apple')).toBe(4)
    expect(barrelNeed('grape')).toBe(5)
    expect(meanQuality([{ quality: 0, count: 1 }, { quality: 1, count: 1 }])).toBe(0.5)
    expect(meanQuality([{ quality: 1, count: 1 }])).toBe(1)
    expect(meanQuality([{ quality: 0, count: 1 }])).toBe(0)
    expect(bakeCaskSale('cider', false, 0, BARREL_MATURE)).toBe(CASK_SALE.cider)
    const w = new World(1)
    const at = { col: AT.col, row: AT.row + 6 }
    w.setCell(at, new Barrel({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 }))
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 1.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'apple', named: false, quality: 0, count: 2, unitSale: 8, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'barrel', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const barrel = w.cell(at) as Barrel
    expect(barrel.crop).toBe('apple')
    expect(barrel.feed[0].count).toBe(2)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'grape', named: false, quality: 0, count: 3, unitSale: 18, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'barrel', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(barrel.feed[0].count).toBe(2)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'apple', named: false, quality: 0, count: 2, unitSale: 8, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'barrel', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(barrel.feed[0].count).toBe(barrelNeed('apple'))
    w.family.owned.set('expert-brewer', 1)
    barrel.age = BARREL_MATURE
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'cask', cask: 'cider', named: false, quality: 0, count: 1, unitSale: CASK_SALE.cider, infused: false },
    }
    w.enqueue({ act: 'barrel', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind === 'cask' && hand.item.cask).toBe('cider')
    expect(hand.kind === 'hold' && hand.item.kind === 'cask' && hand.item.count).toBe(2)
    expect(barrel.crop).toBe('none')
  })

  test('Each `BIG_TICK`, dump-all legal from the west store into the machine.', () => {
    const w = new World(1)
    const mill = new Mill({ shape: 'rect', col: AT.col, row: AT.row, w: MILL_W, h: MILL_H })
    occupiedCells(mill.base, w.owned).forEach(p => w.setCell(p, mill))
    const west = machineWest(mill.base)
    w.setCell(west, new Chest({ shape: 'rect', col: west.col, row: west.row, w: 1, h: 1 }))
    const chest = w.cell(west)
    if (chest.kind !== 'chest') throw new Error('chest')
    chest.slots[0] = { kind: 'hold', item: wheat(MILL_IN) }
    chest.slots[1] = { kind: 'hold', item: wheat(2) }
    ticks(w, BIG_TICK)
    expect(mill.recipe).toBe('wheat')
    expect(mill.units).toBe(MILL_IN + 2)
    expect(chest.slots.every(s => s.kind === 'empty')).toBe(true)
    const jamAt = { col: AT.col, row: AT.row + 6 }
    const jam = new JamMachine({ shape: 'rect', col: jamAt.col, row: jamAt.row, w: 1, h: 1 })
    const jw = { col: jamAt.col - 1, row: jamAt.row }
    w.setCell(jamAt, jam)
    w.setCell(jw, new Chest({ shape: 'rect', col: jw.col, row: jw.row, w: 1, h: 1 }))
    const jc = w.cell(jw)
    if (jc.kind !== 'chest') throw new Error('chest')
    jc.slots[0] = {
      kind: 'hold',
      item: { kind: 'sugar', liters: 10, capacityLiters: 10, unitSale: SUGAR_MILL, quality: 0 },
    }
    ticks(w, BIG_TICK)
    expect(jam.sugar).toBe(JAM_BUFFER)
    expect(jc.slots[0].kind === 'hold' && jc.slots[0].item.kind === 'sugar' && jc.slots[0].item.liters).toBe(10 - JAM_BUFFER)
    const stillAt = { col: AT.col, row: AT.row + 8 }
    const still = new PotStill({ shape: 'rect', col: stillAt.col, row: stillAt.row, w: 2, h: 1 })
    w.setCell(stillAt, still)
    w.setCell({ col: stillAt.col + 1, row: stillAt.row }, still)
    const sw = { col: stillAt.col - 1, row: stillAt.row }
    w.setCell(sw, new Chest({ shape: 'rect', col: sw.col, row: sw.row, w: 1, h: 1 }))
    const sc = w.cell(sw)
    if (sc.kind !== 'chest') throw new Error('chest')
    sc.slots[0] = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 12, unitSale: 5, freshness: 1, cut: false },
    }
    ticks(w, BIG_TICK)
    expect(stillUnits(still.load)).toBe(STILL_CAP)
    expect(sc.slots[0].kind === 'hold' && sc.slots[0].item.kind === 'fruit' && sc.slots[0].item.count).toBe(2)
    const boxAt = { col: AT.col, row: AT.row + 10 }
    const box = new CompostBox({ shape: 'rect', col: boxAt.col, row: boxAt.row, w: 1, h: 1 })
    const bw = { col: boxAt.col - 1, row: boxAt.row }
    w.setCell(boxAt, box)
    w.setCell(bw, new Chest({ shape: 'rect', col: bw.col, row: bw.row, w: 1, h: 1 }))
    const bc = w.cell(bw)
    if (bc.kind !== 'chest') throw new Error('chest')
    bc.slots[0] = { kind: 'hold', item: wheat(2) }
    ticks(w, BIG_TICK)
    expect(box.units).toBe(COMPOST_VALUE.fruit * 2)
    expect(bc.slots.every(s => s.kind === 'empty')).toBe(true)
  })

  test('Produce inserts into the east store if present; else `frontOf`. East store full → wait.', () => {
    const w = new World(1)
    const put = (at: { col: number; row: number }) => {
      const m = new Mill({ shape: 'rect', col: at.col, row: at.row, w: MILL_W, h: MILL_H })
      m.recipe = 'wheat'
      m.units = MILL_IN
      occupiedCells(m.base, w.owned).forEach(p => w.setCell(p, m))
      return m
    }
    const mill = put(AT)
    const east = machineEast(mill.base)
    w.setCell(east, new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 }))
    ticks(w, millWork('wheat'))
    const chest = w.cell(east)
    if (chest.kind !== 'chest') throw new Error('chest')
    expect(chest.slots.some(s => s.kind === 'hold' && s.item.kind === 'flour')).toBe(true)
    expect(mill.units).toBe(0)
    expect(w.drops.filter(d => d.item.kind === 'flour')).toHaveLength(0)
    const mill2At = { col: AT.col, row: AT.row + 4 }
    const mill2 = put(mill2At)
    const e2 = machineEast(mill2.base)
    const full = new Chest({ shape: 'rect', col: e2.col, row: e2.row, w: 1, h: 1 })
    full.slots.forEach((_, i) => {
      full.slots[i] = { kind: 'hold', item: { kind: 'tree-seed', tree: 'olive', named: false, quality: 0 } }
    })
    w.setCell(e2, full)
    const flour0 = w.drops.filter(d => d.item.kind === 'flour').length
    ticks(w, millWork('wheat'))
    expect(mill2.units).toBe(MILL_IN)
    expect(w.drops.filter(d => d.item.kind === 'flour').length).toBe(flour0)
    const mill3At = { col: AT.col, row: AT.row + 8 }
    const mill3 = put(mill3At)
    ticks(w, millWork('wheat'))
    expect(mill3.units).toBe(0)
    expect(w.drops.some(d => d.item.kind === 'flour' && d.at.col === mill3At.col && d.at.row === mill3At.row + MILL_H)).toBe(
      true,
    )
  })
})

describe('machines.io-side', () => {
  test('West chest/freezer is input. East is output. Same row `base.row + base.h - 1`. Mill, Infuser, Furnace: south row (west of the south-west cell, east of the south-east cell). Furnace origin row is not I/O. Jam, still, station unchanged (`h = 1`). Still: west of origin, east of east cell. Station: west of `at`, east of `at`.', () => {
    const w = new World(1)
    const mill = new Mill({ shape: 'rect', col: AT.col, row: AT.row, w: MILL_W, h: MILL_H })
    occupiedCells(mill.base, w.owned).forEach(p => w.setCell(p, mill))
    const millWest = machineWest(mill.base)
    const millEast = machineEast(mill.base)
    expect(millWest).toEqual({ col: AT.col - 1, row: AT.row + MILL_H - 1 })
    expect(millEast).toEqual({ col: AT.col + MILL_W, row: AT.row + MILL_H - 1 })
    w.setCell({ col: AT.col - 1, row: AT.row }, new Chest({ shape: 'rect', col: AT.col - 1, row: AT.row, w: 1, h: 1 }))
    w.setCell(millWest, new Chest({ shape: 'rect', col: millWest.col, row: millWest.row, w: 1, h: 1 }))
    w.setCell(millEast, new Freezer({ shape: 'rect', col: millEast.col, row: millEast.row, w: 1, h: 1 }))
    const infAt = { col: AT.col + 6, row: AT.row }
    const inf = new Infuser({ shape: 'rect', col: infAt.col, row: infAt.row, w: MILL_W, h: MILL_H })
    occupiedCells(inf.base, w.owned).forEach(p => w.setCell(p, inf))
    const infWest = machineWest(inf.base)
    const infEast = machineEast(inf.base)
    expect(infWest.row).toBe(infAt.row + MILL_H - 1)
    expect(infEast.row).toBe(infAt.row + MILL_H - 1)
    w.setCell(infWest, new Chest({ shape: 'rect', col: infWest.col, row: infWest.row, w: 1, h: 1 }))
    w.setCell(infEast, new Freezer({ shape: 'rect', col: infEast.col, row: infEast.row, w: 1, h: 1 }))
    const furnaceAt = { col: AT.col, row: AT.row + 4 }
    const furnace = putFurnace(w, furnaceAt)
    const furnaceWest = machineWest(furnace.base)
    const furnaceEast = machineEast(furnace.base)
    expect(furnaceWest).toEqual({ col: furnaceAt.col - 1, row: furnaceAt.row + 1 })
    expect(furnaceEast).toEqual({ col: furnaceAt.col + 1, row: furnaceAt.row + 1 })
    w.setCell({ col: furnaceAt.col - 1, row: furnaceAt.row }, new Chest({ shape: 'rect', col: furnaceAt.col - 1, row: furnaceAt.row, w: 1, h: 1 }))
    w.setCell(furnaceWest, new Chest({ shape: 'rect', col: furnaceWest.col, row: furnaceWest.row, w: 1, h: 1 }))
    w.setCell(furnaceEast, new Freezer({ shape: 'rect', col: furnaceEast.col, row: furnaceEast.row, w: 1, h: 1 }))
    const stillAt = { col: AT.col + 6, row: AT.row + 4 }
    const still = new PotStill({ shape: 'rect', col: stillAt.col, row: stillAt.row, w: 2, h: 1 })
    w.setCell(stillAt, still)
    w.setCell({ col: stillAt.col + 1, row: stillAt.row }, still)
    const stillWest = machineWest(still.base)
    const stillEast = machineEast(still.base)
    expect(stillWest).toEqual({ col: stillAt.col - 1, row: stillAt.row })
    expect(stillEast).toEqual({ col: stillAt.col + 2, row: stillAt.row })
    w.setCell(stillWest, new Chest({ shape: 'rect', col: stillWest.col, row: stillWest.row, w: 1, h: 1 }))
    w.setCell(stillEast, new Freezer({ shape: 'rect', col: stillEast.col, row: stillEast.row, w: 1, h: 1 }))
    const jamAt = { col: AT.col, row: AT.row + 8 }
    const jam = new JamMachine({ shape: 'rect', col: jamAt.col, row: jamAt.row, w: 1, h: 1 })
    w.setCell(jamAt, jam)
    const jamWest = machineWest(jam.base)
    const jamEast = machineEast(jam.base)
    expect(jamWest).toEqual({ col: jamAt.col - 1, row: jamAt.row })
    expect(jamEast).toEqual({ col: jamAt.col + 1, row: jamAt.row })
    w.setCell(jamWest, new Chest({ shape: 'rect', col: jamWest.col, row: jamWest.row, w: 1, h: 1 }))
    w.setCell(jamEast, new Freezer({ shape: 'rect', col: jamEast.col, row: jamEast.row, w: 1, h: 1 }))
    const stationAt = { col: AT.col + 6, row: AT.row + 8 }
    const station = new ResearchStation({ shape: 'rect', col: stationAt.col, row: stationAt.row, w: 1, h: 1 })
    w.setCell(stationAt, station)
    const stationWest = machineWest(station.base)
    const stationEast = machineEast(station.base)
    expect(stationWest).toEqual({ col: stationAt.col - 1, row: stationAt.row })
    expect(stationEast).toEqual({ col: stationAt.col + station.base.w, row: stationAt.row })
    w.setCell(stationWest, new Chest({ shape: 'rect', col: stationWest.col, row: stationWest.row, w: 1, h: 1 }))
    w.setCell(stationEast, new Freezer({ shape: 'rect', col: stationEast.col, row: stationEast.row, w: 1, h: 1 }))
    const links = w.machineLinks()
    expect(links.some(l => l.side === 'in' && l.x === mill.base.col - 0.5 && l.y === millWest.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === mill.base.col + mill.base.w - 0.5 && l.y === millEast.row)).toBe(true)
    expect(links.some(l => l.side === 'in' && l.x === mill.base.col - 0.5 && l.y === mill.base.row)).toBe(false)
    expect(links.some(l => l.side === 'in' && l.x === inf.base.col - 0.5 && l.y === infWest.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === inf.base.col + inf.base.w - 0.5 && l.y === infEast.row)).toBe(true)
    expect(links.some(l => l.side === 'in' && l.x === furnace.base.col - 0.5 && l.y === furnaceWest.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === furnace.base.col + furnace.base.w - 0.5 && l.y === furnaceEast.row)).toBe(true)
    expect(links.some(l => l.x === furnace.base.col - 0.5 && l.y === furnace.base.row)).toBe(false)
    expect(links.some(l => l.x === furnace.base.col + furnace.base.w - 0.5 && l.y === furnace.base.row)).toBe(false)
    expect(links.some(l => l.side === 'in' && l.x === still.base.col - 0.5 && l.y === stillAt.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === still.base.col + still.base.w - 0.5 && l.y === stillAt.row)).toBe(true)
    expect(links.some(l => l.side === 'in' && l.x === jam.base.col - 0.5 && l.y === jamAt.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === jam.base.col + jam.base.w - 0.5 && l.y === jamAt.row)).toBe(true)
    expect(links.some(l => l.side === 'in' && l.x === station.base.col - 0.5 && l.y === stationAt.row)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === station.base.col + station.base.w - 0.5 && l.y === stationAt.row)).toBe(true)
  })
})

function putFurnace(w: World, at: { col: number; row: number }): Furnace {
  const f = new Furnace({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 2 })
  w.setCell(at, f)
  w.setCell({ col: at.col, row: at.row + 1 }, f)
  return f
}

describe('machines.furnace-feed', () => {
  test('Ash lock: compost feedstock + oil + spirit + wood + tree-seed + graft. Values as `FURNACE_VALUE`. Mix ash. Cap `FURNACE_CAP`. Refuse jam/cask/extract/vanilla-extract/flakes/bread/ash/tools. Flour is bread lock, not ash. Variety, quality, `infused` ignored on ash.', () => {
    expect(FURNACE_CAP).toBe(100)
    expect(FURNACE_VALUE).toEqual({ green: 1, fruit: 3, oil: 20, spirit: 26, wood: 32, 'fly-agaric': 1, truffle: 1, bones: FURNACE_NEED })
    expect(COMPOST_VALUE).toEqual({ seeds: 1, fruit: 7, grass: 1, weed: 2, rotten: 1, dead: 1, ash: 7, wood: 9, 'fly-agaric': 6, truffle: 6 })
    expect(AXES.axe).toEqual({ uses: 30, workSeconds: 5 })
    expect(AXES.chainsaw).toEqual({ uses: 90, workSeconds: 3 })
    const w = new World(1)
    const at = { col: AT.col, row: AT.row + 12 }
    const f = putFurnace(w, at)
    expect(furnaceValue({ kind: 'weed', count: 3 })).toBe(FURNACE_VALUE.green * 3)
    expect(furnaceValue({ kind: 'tree-seed', tree: 'apple', named: false, quality: 0 })).toBe(FURNACE_VALUE.green)
    expect(furnaceValue({ kind: 'fruit', crop: 'carrot', named: false, quality: 1, count: 2, unitSale: 1, freshness: 1, cut: false })).toBe(
      FURNACE_VALUE.fruit * 2,
    )
    expect(furnaceValue({ kind: 'sugar', liters: 3, capacityLiters: 3, unitSale: 1, quality: 0 })).toBe(FURNACE_VALUE.fruit * 3)
    expect(furnaceValue({ kind: 'oil', quality: 0, count: 1, unitSale: 1, infused: false })).toBe(FURNACE_VALUE.oil)
    expect(furnaceValue({ kind: 'spirit', spirit: 'vodka', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(FURNACE_VALUE.spirit)
    expect(furnaceValue({ kind: 'wood', count: 1 })).toBe(FURNACE_VALUE.wood)
    expect(furnaceValue({ kind: 'fly-agaric', count: 2 })).toBe(FURNACE_VALUE['fly-agaric'] * 2)
    expect(furnaceValue({ kind: 'ash', count: 3 })).toBe(0)
    expect(compostValue({ kind: 'wood', count: 2 })).toBe(COMPOST_VALUE.wood * 2)
    expect(compostValue({ kind: 'fly-agaric', count: 2 })).toBe(COMPOST_VALUE['fly-agaric'] * 2)
    expect(compostValue({ kind: 'ash', count: 1 })).toBe(COMPOST_VALUE.ash)
    expect(compostValue({ kind: 'oil', quality: 0, count: 1, unitSale: 1, infused: false })).toBe(0)
    expect(compostValue({ kind: 'spirit', spirit: 'vodka', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(0)
    expect(furnaceValue({ kind: 'jam', crop: 'grape', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(0)
    expect(furnaceValue({ kind: 'flour', quality: 0, count: 1, unitSale: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'flakes', quality: 0, count: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'vanilla-extract', quality: 0, count: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'bread', quality: 0, count: 1, unitSale: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'ash', count: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'axe', id: 'axe', usesLeft: 3, workSeconds: 1 })).toBe(0)
    expect(furnaceValue({ kind: 'axe', id: 'chainsaw', usesLeft: 3, workSeconds: 1 })).toBe(0)
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 2.5
    w.seats[0].hand = { kind: 'hold', item: { kind: 'wood', count: 1 } }
    w.enqueue({ act: 'furnace', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(f.units).toBe(FURNACE_VALUE.wood)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'weed', count: 2 } }
    w.enqueue({ act: 'furnace', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(f.units).toBe(FURNACE_VALUE.wood + FURNACE_VALUE.green * 2)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'jam', crop: 'grape', named: false, quality: 0, count: 1, unitSale: 1, infused: false } }
    w.enqueue({ act: 'furnace', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(f.units).toBe(FURNACE_VALUE.wood + FURNACE_VALUE.green * 2)
    f.units = FURNACE_CAP - 1
    expect(furnaceAccept(f, { kind: 'wood', count: 1 })).toBe(0)
    expect(furnaceAccept(f, { kind: 'sugar', liters: 4, capacityLiters: 4, unitSale: 1, quality: 0 })).toBe(1 / FURNACE_VALUE.fruit)
  })
})

describe('machines.furnace-burn', () => {
  test('`FURNACE_NEED` units, `FURNACE_SECONDS`, consume `FURNACE_NEED` at finish, drop `FURNACE_ASH` ash, leftover stays, `inn === 1` skips.', () => {
    expect(FURNACE_NEED).toBe(20)
    expect(FURNACE_SECONDS).toBe(220)
    expect(FURNACE_ASH).toBe(5)
    const w = new World(1)
    const at = { col: AT.col, row: AT.row + 12 }
    const f = putFurnace(w, at)
    f.recipe = 'ash'
    f.units = FURNACE_NEED + 4
    ticks(w, FURNACE_SECONDS)
    expect(f.units).toBe(4)
    expect(f.progress).toBe(0)
    expect(w.drops.some(d => d.item.kind === 'ash' && d.item.count === FURNACE_ASH)).toBe(true)
    f.units = FURNACE_NEED
    const leverAt = { col: at.col, row: at.row - 1 }
    const lever = new Lever({ shape: 'rect', col: leverAt.col, row: leverAt.row, w: 1, h: 1 })
    lever.on = true
    lever.out = 1
    w.setCell(leverAt, lever)
    w.wires.push({
      from: { kind: 'cell', at: leverAt, port: 'out' },
      to: { kind: 'cell', at, port: 'in' },
    })
    const p0 = f.progress
    ticks(w, FURNACE_SECONDS)
    expect(f.inn).toBe(1)
    expect(f.progress).toBe(p0)
    expect(f.units).toBe(FURNACE_NEED)
  })
})

describe('machines.furnace-haste', () => {
  test('Working furnace Chebyshev ≤ `FURNACE_REACH` on footprint. `1 + FURNACE_HASTE × n`, the target itself never in `n`. Still and compost take it. Barrel does not. Waiting / empty / gated do not count.', () => {
    const w = new World(1)
    const at = { col: 8, row: 14 }
    const f = putFurnace(w, at)
    f.recipe = 'ash'
    f.units = FURNACE_NEED
    expect(furnaceWorking(f)).toBe(true)
    expect(furnaceMul([f], f.base)).toBe(1)
    const g = putFurnace(w, { col: at.col + FURNACE_REACH, row: at.row })
    g.recipe = 'ash'
    g.units = FURNACE_NEED
    expect(furnaceMul([f, g], f.base)).toBe(1 + FURNACE_HASTE)
    expect(furnaceMul([f, g], g.base)).toBe(1 + FURNACE_HASTE)
    w.setCell({ col: at.col + FURNACE_REACH, row: at.row }, bare('soft', 0))
    w.setCell({ col: at.col + FURNACE_REACH, row: at.row + 1 }, bare('soft', 0))
    expect(FURNACE_REACH).toBe(3)
    expect(FURNACE_HASTE).toBe(0.25)
    const millAt = { col: at.col + 3, row: at.row }
    const mill = new Mill({ shape: 'rect', col: millAt.col, row: millAt.row, w: 1, h: 1 })
    mill.recipe = 'wheat'
    mill.units = MILL_IN
    w.setCell(millAt, mill)
    w.tick(DT_MAX)
    expect(mill.progress).toBeCloseTo((DT_MAX * (1 + FURNACE_HASTE)) / millWork('wheat'))
    const stillAt = { col: 8, row: 18 }
    const still = new PotStill({ shape: 'rect', col: stillAt.col, row: stillAt.row, w: 2, h: 1 })
    still.load = { kind: 'spirit', feed: [{ crop: 'potato', named: false, quality: 0, count: STILL_CAP }] }
    still.progress = 0.01
    w.setCell(stillAt, still)
    w.setCell({ col: stillAt.col + 1, row: stillAt.row }, still)
    const pStill = still.progress
    w.tick(DT_MAX)
    expect(still.progress - pStill).toBeCloseTo((DT_MAX * (1 + FURNACE_HASTE)) / STILL_SECONDS)
    const boxAt = { col: 10, row: 14 }
    const box = new CompostBox({ shape: 'rect', col: boxAt.col, row: boxAt.row, w: 1, h: 1 })
    box.units = COMPOST_NEED
    w.setCell(boxAt, box)
    w.tick(DT_MAX)
    expect(box.progress).toBeCloseTo((DT_MAX * (1 + FURNACE_HASTE)) / COMPOST_SECONDS)
    const barrelAt = { col: 6, row: 14 }
    const barrel = new Barrel({ shape: 'rect', col: barrelAt.col, row: barrelAt.row, w: 1, h: 1 })
    barrel.crop = 'grape'
    barrel.feed = [{ named: false, quality: 0, count: 5 }]
    w.setCell(barrelAt, barrel)
    w.tick(DT_MAX)
    expect(barrel.age).toBeCloseTo(DT_MAX)
    f.progress = 1
    expect(furnaceWorking(f)).toBe(false)
    f.progress = 0
    f.inn = 1
    expect(furnaceWorking(f)).toBe(false)
    f.inn = 0
    f.units = 0
    expect(furnaceWorking(f)).toBe(false)
  })
})

describe('machines.furnace-haste-look', () => {
  test('Hover mill / jam / still / grinder / compost-box / furnace: one look line iff covering working count `n > 0`. `{%}` is `FURNACE_HASTE × n` as percent. `{n}` is covering count. A furnace never counts itself, so a lone furnace has no line. Barrel never. `n === 0`: no line. Live working set, not `furnaceSnap`.', () => {
    const w = new World(1)
    const millAt = { col: AT.col, row: AT.row + 12 }
    const jamAt = { col: AT.col, row: AT.row + 14 }
    const grindAt = { col: AT.col - 4, row: AT.row + 14 }
    const boxAt = { col: AT.col - 4, row: AT.row + 16 }
    const stillAt = { col: AT.col, row: AT.row + 16 }
    const barrelAt = { col: AT.col - 4, row: AT.row + 12 }
    const f1At = { col: AT.col - 2, row: AT.row + 14 }
    const f2At = { col: AT.col + 1, row: AT.row + 14 }
    w.setCell(millAt, new Mill({ shape: 'rect', col: millAt.col, row: millAt.row, w: 1, h: 1 }))
    w.setCell(jamAt, new JamMachine({ shape: 'rect', col: jamAt.col, row: jamAt.row, w: 1, h: 1 }))
    w.setCell(grindAt, new Grinder({ shape: 'rect', col: grindAt.col, row: grindAt.row, w: 1, h: 1 }))
    w.setCell(boxAt, new CompostBox({ shape: 'rect', col: boxAt.col, row: boxAt.row, w: 1, h: 1 }))
    const still = new PotStill({ shape: 'rect', col: stillAt.col, row: stillAt.row, w: 2, h: 1 })
    w.setCell(stillAt, still)
    w.setCell({ col: stillAt.col + 1, row: stillAt.row }, still)
    w.setCell(barrelAt, new Barrel({ shape: 'rect', col: barrelAt.col, row: barrelAt.row, w: 1, h: 1 }))
    const one = `Finishes ${FURNACE_HASTE * 100}% faster with 1 working Furnace than without a Furnace.`
    const two = `Finishes ${FURNACE_HASTE * 2 * 100}% faster with 2 working Furnaces than without a Furnace.`
    const mill0 = lookText(w, { kind: 'cell', at: millAt }, false)
    expect(mill0.split('\n')).not.toContain(one)
    const f1 = putFurnace(w, f1At)
    f1.recipe = 'ash'
    f1.units = FURNACE_NEED
    const mill1 = lookText(w, { kind: 'cell', at: millAt }, false).split('\n')
    expect(mill1[0]).toBe('Mill')
    expect(mill1[1]).toBe(one)
    expect(mill1.filter(l => l === one)).toHaveLength(1)
    expect(lookText(w, { kind: 'cell', at: jamAt }, false).split('\n')).toContain(one)
    expect(lookText(w, { kind: 'cell', at: grindAt }, false).split('\n')).toContain(one)
    expect(lookText(w, { kind: 'cell', at: boxAt }, false).split('\n')).toContain(one)
    const stillOrigin = lookText(w, { kind: 'cell', at: stillAt }, false).split('\n')
    const stillEast = lookText(w, { kind: 'cell', at: { col: stillAt.col + 1, row: stillAt.row } }, false).split('\n')
    expect(stillOrigin.filter(l => l === one)).toHaveLength(1)
    expect(stillEast.filter(l => l === one)).toHaveLength(1)
    const alone = lookText(w, { kind: 'cell', at: f1At }, false).split('\n')
    const aloneSouth = lookText(w, { kind: 'cell', at: { col: f1At.col, row: f1At.row + 1 } }, false).split('\n')
    expect(alone).not.toContain(one)
    expect(aloneSouth).not.toContain(one)
    expect(lookText(w, { kind: 'cell', at: barrelAt }, false).split('\n')).not.toContain(one)
    const f2 = putFurnace(w, f2At)
    f2.recipe = 'ash'
    f2.units = FURNACE_NEED
    const mill2 = lookText(w, { kind: 'cell', at: millAt }, false).split('\n')
    expect(mill2[1]).toBe(two)
    expect(mill2.filter(l => l === two)).toHaveLength(1)
    const furnaceOrigin = lookText(w, { kind: 'cell', at: f1At }, false).split('\n')
    const furnaceSouth = lookText(w, { kind: 'cell', at: { col: f1At.col, row: f1At.row + 1 } }, false).split('\n')
    expect(furnaceOrigin[1]).toBe(one)
    expect(furnaceOrigin.filter(l => l === one)).toHaveLength(1)
    expect(furnaceSouth.filter(l => l === one)).toHaveLength(1)
    expect(lookText(w, { kind: 'cell', at: f2At }, false).split('\n')).toContain(one)
    w.tick(DT_MAX)
    f1.inn = 1
    f2.inn = 1
    expect(lookText(w, { kind: 'cell', at: millAt }, false).split('\n')).not.toContain(one)
    expect(lookText(w, { kind: 'cell', at: millAt }, false).split('\n')).not.toContain(two)
  })
})

describe('machines.furnace-io', () => {
  test('West pull, east push on the south row. Pads, `in` top, `out` bottom high iff `units === 0`. Signal ports stay origin. South cell no port. Origin row is not chest I/O.', () => {
    const w = new World(1)
    const at = { col: AT.col, row: AT.row + 12 }
    const f = putFurnace(w, at)
    const west = { col: at.col - 1, row: at.row }
    const east = { col: at.col + 1, row: at.row }
    const southWest = machineWest(f.base)
    const southEast = machineEast(f.base)
    w.setCell(west, new Chest({ shape: 'rect', col: west.col, row: west.row, w: 1, h: 1 }))
    w.setCell(east, new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 }))
    w.setCell(southWest, new Chest({ shape: 'rect', col: southWest.col, row: southWest.row, w: 1, h: 1 }))
    w.setCell(southEast, new Chest({ shape: 'rect', col: southEast.col, row: southEast.row, w: 1, h: 1 }))
    const links = w.machineLinks()
    expect(southWest.row).toBe(at.row + 1)
    expect(southEast.row).toBe(at.row + 1)
    expect(links.some(l => l.side === 'in' && l.x === at.col - 0.5 && l.y === at.row + 1)).toBe(true)
    expect(links.some(l => l.side === 'out' && l.x === at.col + 0.5 && l.y === at.row + 1)).toBe(true)
    expect(links.some(l => l.y === at.row)).toBe(false)
    const westChest = w.cell(west)
    if (westChest.kind !== 'chest') throw new Error('chest')
    westChest.slots[0] = { kind: 'hold', item: { kind: 'weed', count: 1 } }
    const southChest = w.cell(southWest)
    if (southChest.kind !== 'chest') throw new Error('chest')
    southChest.slots[0] = { kind: 'hold', item: { kind: 'wood', count: 1 } }
    ticks(w, BIG_TICK)
    expect(f.units).toBe(FURNACE_VALUE.wood)
    expect(westChest.slots[0].kind).toBe('hold')
    expect(southChest.slots.every(s => s.kind === 'empty')).toBe(true)
    f.units = FURNACE_NEED
    ticks(w, FURNACE_SECONDS)
    const eastChest = w.cell(east)
    if (eastChest.kind !== 'chest') throw new Error('chest')
    const southEastChest = w.cell(southEast)
    if (southEastChest.kind !== 'chest') throw new Error('chest')
    expect(eastChest.slots.every(s => s.kind === 'empty')).toBe(true)
    expect(southEastChest.slots.some(s => s.kind === 'hold' && s.item.kind === 'ash')).toBe(true)
    expect(f.units).toBe(0)
    w.tick(DT_MAX)
    expect(f.out).toBe(1)
    f.units = 1
    ticks(w, DT_MAX * SENSOR_HOLD)
    expect(f.out).toBe(0)
    const pads = w.machinePads()
    expect(pads.some(p => p.side === 'dropoff' && p.row === at.row - 1 && p.col === at.col)).toBe(true)
    expect(pads.some(p => p.side === 'takeup' && p.row === at.row + 2 && p.col === at.col)).toBe(true)
  })
})

describe('machines.furnace-smoke', () => {
  test('Working furnace mounts two state VFX: `furnace` at the south cell (opening) and `furnace-smoke` at the origin cell (chimney). File `src/assets/vfx/vfx-furnace-smoke.svg`. Reduced motion: frame 0 both. Idle: neither.', () => {
    const origin = { col: 10, row: 12 }
    const f = new Furnace({ shape: 'rect', col: origin.col, row: origin.row, w: 1, h: 2 })
    expect(furnaceWorking(f)).toBe(false)
    expect(furnaceStateVfx(origin)).toEqual([
      { id: 'furnace', col: origin.col, row: origin.row + 1 },
      { id: 'furnace-smoke', col: origin.col, row: origin.row },
    ])
    f.recipe = 'ash'
    f.units = FURNACE_NEED
    expect(furnaceWorking(f)).toBe(true)
    f.inn = 1
    expect(furnaceWorking(f)).toBe(false)
    f.inn = 0
    f.progress = 1
    expect(furnaceWorking(f)).toBe(false)
  })
})

describe('machines.furnace-cover', () => {
  test('Covering area is Chebyshev ≤ `FURNACE_REACH` over the 1×2 (derived 7×8). Armed `buy-furnace` and unarmed hover of a placed furnace (either cell) paint that area stroke-only. Footprint `data-cell-stroke` stays. Not a lens. Not a dock. Not sprinkler fill.', () => {
    const base = { shape: 'rect' as const, col: 10, row: 12, w: 1, h: 2 }
    const cells = furnaceCoveringCells(base)
    const cols = cells.map(c => c.col)
    const rows = cells.map(c => c.row)
    expect(new Set(cells.map(c => `${c.col},${c.row}`)).size).toBe(7 * 8)
    expect(Math.max(...cols) - Math.min(...cols) + 1).toBe(7)
    expect(Math.max(...rows) - Math.min(...rows) + 1).toBe(8)
    expect(Math.min(...cols)).toBe(10 - FURNACE_REACH)
    expect(Math.max(...cols)).toBe(10 + FURNACE_REACH)
    expect(Math.min(...rows)).toBe(12 - FURNACE_REACH)
    expect(Math.max(...rows)).toBe(13 + FURNACE_REACH)
    const origin = { col: 10, row: 12 }
    const south = { col: 10, row: 13 }
    const cheb = (a: { col: number; row: number }, b: { col: number; row: number }) =>
      Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))
    expect(cells.every(c => cheb(c, origin) <= FURNACE_REACH || cheb(c, south) <= FURNACE_REACH)).toBe(true)
    expect(cells.some(c => c.col === origin.col && c.row === origin.row)).toBe(true)
    expect(cells.some(c => c.col === south.col && c.row === south.row)).toBe(true)
  })
})

describe('view.furnace-cover', () => {
  test('Armed `buy-furnace` (ghost follows hover) and unarmed hover of a placed furnace (either cell): one `data-furnace-cover` path, the union of covering cells (Chebyshev ≤ `FURNACE_REACH` over the 1×2, derived 7×8). `fill-none` `stroke-ink` `strokeWidth` 2. Clip to owned (`inWorld`); drop fade and off-farm cells. Internal edges dropped. Footprint `data-cell-stroke` stays. Not sprinkler fill. Not a lens. Not a dock. Not Pixi overlay wash.', () => {
    const w = new World(1)
    const origin = { shape: 'rect' as const, col: 0, row: 0, w: 1, h: 2 }
    const clipped = furnaceCoveringCells(origin).filter(c => w.inWorld(c))
    expect(clipped.length).toBeGreaterThan(0)
    expect(clipped.length).toBeLessThan(7 * 8)
    expect(clipped.every(c => w.inWorld(c))).toBe(true)
    expect(clipped.some(c => c.col < 0 || c.row < 0)).toBe(false)
    const far = furnaceCoveringCells({ shape: 'rect', col: 100, row: 100, w: 1, h: 2 }).filter(c => w.inWorld(c))
    expect(far).toEqual([])
    const f = putFurnace(w, { col: 8, row: 14 })
    const south = w.cell({ col: f.base.col, row: f.base.row + 1 })
    if (south.kind !== 'furnace') throw new Error('furnace')
    expect(furnaceCoveringCells(south.base)).toEqual(furnaceCoveringCells(f.base))
  })
})

describe('inventory.ash', () => {
  test('1 ash = `COMPOST_VALUE.ash` compost waste, 1 wood = `COMPOST_VALUE.wood`. Wood/ash not stall goods.', () => {
    expect(COMPOST_VALUE.ash).toBe(7)
    expect(COMPOST_VALUE.wood).toBe(9)
    const w = new World(1)
    const at = { col: AT.col, row: AT.row + 12 }
    const box = new CompostBox({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, box)
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 1.5
    w.seats[0].hand = { kind: 'hold', item: { kind: 'ash', count: 2 } }
    w.enqueue({ act: 'compost', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(box.units).toBe(COMPOST_VALUE.ash * 2)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'wood', count: 1 } }
    w.enqueue({ act: 'compost', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(box.units).toBe(COMPOST_VALUE.ash * 2 + COMPOST_VALUE.wood)
    expect(Object.keys(w.stall).includes('ash')).toBe(false)
    expect(Object.keys(w.stall).includes('wood')).toBe(false)
  })
})

type PinnedFruit = Extract<Item, { kind: 'fruit' }>

function fruitOf(crop: PinnedFruit['crop'], named: boolean, count: number, quality = 0): PinnedFruit {
  return { kind: 'fruit', crop, named, quality, count, unitSale: 1, freshness: 1, cut: false }
}

const CELL = { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 } as const

describe('machines.variety-lock', () => {
  test('Mill, jam, barrel, grinder, station lock crop + `named`. Still does not. Furnace and compost ignore `named` and quality.', () => {
    const mill = new Mill(CELL)
    expect(millAccept(mill, fruitOf('wheat', false, 5))).toEqual({ recipe: 'wheat', n: 5 })
    mill.recipe = 'wheat'
    mill.named = false
    mill.units = 5
    expect(millAccept(mill, fruitOf('wheat', true, 5))).toBeUndefined()
    expect(millAccept(mill, fruitOf('wheat', false, 5))).toEqual({ recipe: 'wheat', n: 5 })

    const jam = new JamMachine(CELL)
    expect(jamFruitAccept(jam, fruitOf('grape', true, 5))).toBe(5)
    jam.crop = 'grape'
    jam.named = true
    jam.fruit = 5
    expect(jamFruitAccept(jam, fruitOf('grape', false, 5))).toBe(0)
    expect(jamFruitAccept(jam, fruitOf('grape', true, 2))).toBe(2)

    const barrel = new Barrel(CELL)
    expect(barrelAccept(barrel, fruitOf('grape', true, 2))).toMatchObject({ crop: 'grape', named: true, n: 2 })
    barrel.crop = 'grape'
    barrel.feed = [{ named: true, quality: 0, count: 2 }]
    expect(barrelAccept(barrel, fruitOf('grape', false, 2))).toBeUndefined()
    expect(barrelAccept(barrel, fruitOf('grape', true, 2))).toMatchObject({ n: 2 })

    const grinder = new Grinder(CELL)
    grinder.crop = 'wheat'
    grinder.named = false
    grinder.units = 1
    expect(grindAccept(grinder, fruitOf('wheat', true, 1))).toBeUndefined()
    expect(grindAccept(grinder, fruitOf('wheat', false, 1))).toMatchObject({ n: 1 })

    const still = new PotStill(CELL)
    expect(stillAccept(still, fruitOf('wheat', true, 3))).toBe(3)
    still.load = { kind: 'spirit', feed: [{ crop: 'wheat', named: true, quality: 0, count: 3 }] }
    expect(stillAccept(still, fruitOf('wheat', false, 3))).toBe(3)

    const furnace = new Furnace(CELL)
    expect(furnaceAccept(furnace, fruitOf('wheat', true, 1, 1))).toBe(furnaceAccept(furnace, fruitOf('wheat', false, 1, 0)))
  })
})

describe('still.variety', () => {
  test("On finish: every unit one crop and one `named` → that crop's spirit, Plain or Named. Else `mixed` at `SPIRIT_SALE.vodka × MIXED_MUL × qualityMul(mean q)`, neutral rating.", () => {
    expect(spiritKind([{ crop: 'potato', named: true, count: STILL_CAP }])).toBe('vodka')
    expect(
      spiritKind([
        { crop: 'potato', named: true, count: 5 },
        { crop: 'potato', named: false, count: 5 },
      ]),
    ).toBe('mixed')
    expect(
      spiritKind([
        { crop: 'potato', named: true, count: 5 },
        { crop: 'wheat', named: true, count: 5 },
      ]),
    ).toBe('mixed')
    expect(bakeSpiritSale('vodka', true, 0)).toBe(SPIRIT_SALE.vodka * NAMED_SALE)
    expect(bakeSpiritSale('mixed', false, 0.5)).toBe(SPIRIT_SALE.vodka * MIXED_MUL * qualityMul(0.5))
  })
})

describe('machines.quality-carry', () => {
  test("Output quality is the mean of what went in. Output sale takes `NAMED_SALE` when a Named input's purpose is that machine's path, × `qualityMul`.", () => {
    expect(meanQuality([{ quality: 0, count: 3 }, { quality: 1, count: 1 }])).toBe(0.25)

    const flour = millProduct('wheat', true, 1)
    expect(flour.kind === 'flour' && flour.unitSale).toBeCloseTo(FLOUR * NAMED_SALE * qualityMul(1), 9)
    expect(flour.kind === 'flour' && flour.quality).toBe(1)
    expect(millProduct('wheat', false, 0)).toMatchObject({ kind: 'flour', unitSale: FLOUR, quality: 0 })

    expect(jamSale('tomato', true, 0.5)).toBeCloseTo(JAM_SALE.tomato * NAMED_SALE * qualityMul(0.5), 9)
    expect(jamSale('tomato', false, 0)).toBe(JAM_SALE.tomato)

    expect(bakeSpiritSale('brandy', true, 0)).toBe(SPIRIT_SALE.brandy * NAMED_SALE)

    expect(bakeCaskSale('wine', true, 0, BARREL_MATURE)).toBe(CASK_SALE.wine * NAMED_SALE)
    expect(purposeMul('grape', true, 'alcohol')).toBe(NAMED_SALE)

    const w = new World(1)
    const mill = new Mill(CELL)
    occupiedCells(mill.base, w.owned).forEach(p => w.setCell(p, mill))
    const west = machineWest(mill.base)
    w.setCell(west, new Chest({ shape: 'rect', col: west.col, row: west.row, w: 1, h: 1 }))
    const chest = w.cell(west)
    if (chest.kind !== 'chest') throw new Error('chest')
    chest.slots[0] = { kind: 'hold', item: fruitOf('wheat', true, 3, 1) }
    chest.slots[1] = { kind: 'hold', item: fruitOf('wheat', true, 1, 0) }
    ticks(w, BIG_TICK)
    expect(mill.named).toBe(true)
    expect(mill.quality).toBe(0.75)
  })
})

describe('machines.barrel', () => {
  test('`caskAgeTop(q)` lerps the cap over quality. `caskMulOf` reads purpose and age back out of `unitSale` as one multiplier.', () => {
    expect(caskAgeTop(0)).toBe(CASK_AGE_MIN)
    expect(caskAgeTop(1)).toBe(CASK_AGE_MAX)
    expect(caskAgeTop(0.5)).toBe((CASK_AGE_MIN + CASK_AGE_MAX) / 2)
    expect(caskAgeMul(BARREL_MATURE, 1)).toBe(1)
    expect(caskAgeMul(BARREL_MATURE + BARREL_AGE, 1)).toBe(CASK_AGE_MAX)
    const age = BARREL_MATURE + BARREL_AGE / 2
    expect(caskMulOf({ cask: 'wine', quality: 0.5, unitSale: bakeCaskSale('wine', false, 0.5, age) })).toBeCloseTo(
      caskAgeMul(age, 0.5),
      9,
    )
    expect(caskMulOf({ cask: 'wine', quality: 0.5, unitSale: bakeCaskSale('wine', true, 0.5, age) })).toBeCloseTo(
      NAMED_SALE * caskAgeMul(age, 0.5),
      9,
    )
  })
})

describe('station.cut', () => {
  test('Fruit `cut: boolean` required, `false` from the field. Cut fruit is otherwise ordinary. Illegal: optional `cut`.', () => {
    const w = new World(1)
    w.setCell(AT, { kind: 'ripe', soil: new Soil(SOIL_WATER_MID, 1, WEED_CHANCE), plant: new Plant('wheat', true, 0) })
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.enqueue({ act: 'harvest', at: AT })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind === 'fruit' && hand.item.cut).toBe(false)

    const cut = fruitOf('wheat', false, 2)
    cut.cut = true
    const plain = fruitOf('wheat', false, 2)
    mergeInto(plain, cut, 2)
    expect(plain.cut).toBe(true)
    expect(plain.count).toBe(4)

    const mill = new Mill(CELL)
    expect(millAccept(mill, cut)).toEqual(millAccept(mill, fruitOf('wheat', false, 2)))
    expect(furnaceValue(cut)).toBe(furnaceValue(fruitOf('wheat', false, 2)))
  })
})

describe('machines.barrel aging look', () => {
  test('With `expert-brewer`, an aging barrel names the cask, the Variety it was made from, the days it can still age and the sale multiplier at the top. Without it, a matured barrel reads Collect.', () => {
    const w = new World(1)
    w.family.owned.set('expert-brewer', 1)
    const barrel = new Barrel(CELL)
    barrel.crop = 'grape'
    barrel.feed = [{ named: true, quality: 1, count: barrelNeed('grape') }]
    barrel.age = BARREL_MATURE
    w.setCell(AT, barrel)
    const lines = lookText(w, { kind: 'cell', at: AT }, false).split('\n')
    const top = lines.find(l => l.includes(String(Math.round(BARREL_AGE / DAY_SECONDS))))
    expect(top).toBeDefined()
    expect(top).toContain(caskName('wine', true))
    expect(caskName('wine', true)).not.toBe(m.names_cask_wine())
    expect(caskName('wine', false)).toBe(m.names_cask_wine())
    expect(top).toContain('Kéknyelű')
    expect(top).toContain(String(caskAgeTop(1)))

    barrel.age = BARREL_MATURE - 1
    const young = lookText(w, { kind: 'cell', at: AT }, false).split('\n')
    expect(young.some(l => l.includes(caskName('wine', true)))).toBe(false)

    w.family.owned.delete('expert-brewer')
    barrel.age = BARREL_MATURE
    const plain = lookText(w, { kind: 'cell', at: AT }, false).split('\n')
    expect(plain.some(l => l.includes(String(caskAgeTop(1))))).toBe(false)
    expect(plain.some(l => l.includes(m.prompt_collect({ name: caskName('wine', true).toLowerCase() })))).toBe(true)
  })
})

describe('machines.expert-brewer', () => {
  function full(w: World): Barrel {
    const barrel = new Barrel(CELL)
    barrel.crop = 'grape'
    barrel.feed = [{ named: false, quality: 1, count: barrelNeed('grape') }]
    w.setCell(AT, barrel)
    const east = { col: AT.col + 1, row: AT.row }
    w.setCell(east, new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 }))
    return barrel
  }
  function bottles(w: World): Item[] {
    const chest = w.cell({ col: AT.col + 1, row: AT.row }) as Chest
    return chest.slots.flatMap(s => (s.kind === 'hold' ? [s.item] : []))
  }

  test('Without `expert-brewer`, a full Barrel puts its bottle out at `BARREL_MATURE`, at the maturity value, and empties.', () => {
    const w = new World(1)
    const barrel = full(w)
    barrel.age = BARREL_MATURE - DT_MAX / 2
    w.tick(DT_MAX)
    expect(barrel.crop).toBe('none')
    expect(bottles(w)).toMatchObject([{ kind: 'cask', cask: 'wine', count: 1, unitSale: bakeCaskSale('wine', false, 1, BARREL_MATURE) }])
  })

  test('With `expert-brewer`, the Barrel keeps Aging past `BARREL_MATURE` and puts its bottle out at `BARREL_MATURE + BARREL_AGE`, at the top value.', () => {
    const w = new World(1)
    w.family.owned.set('expert-brewer', 1)
    const barrel = full(w)
    barrel.age = BARREL_MATURE
    w.tick(DT_MAX)
    expect(barrel.crop).toBe('grape')
    barrel.age = BARREL_MATURE + BARREL_AGE - DT_MAX / 2
    w.tick(DT_MAX)
    expect(barrel.crop).toBe('none')
    expect(bottles(w)).toMatchObject([{ kind: 'cask', cask: 'wine', count: 1, unitSale: bakeCaskSale('wine', false, 1, BARREL_MATURE + BARREL_AGE) }])
    expect(bakeCaskSale('wine', false, 1, BARREL_MATURE + BARREL_AGE)).toBeCloseTo(bakeCaskSale('wine', false, 1, BARREL_MATURE) * caskAgeTop(1), 9)
  })
})

describe('machines.cask-premium', () => {
  test('`machines.cask-premium` — A cask from a Named Variety reads Premium; a Plain one reads the plain cask name. The stall bin is a `CaskId` and keeps `CASK_NAME`.', () => {
    CASK_IDS.forEach(cask => {
      expect(caskName(cask, false)).toBe(CASK_NAME[cask]())
      expect(caskName(cask, true) === CASK_NAME[cask]()).toBe(false)
      expect(caskName(cask, true).includes(CASK_NAME[cask]().toLowerCase())).toBe(true)
    })
  })
})

describe('station.io', () => {
  test('Takes any fruit. First dump locks crop + `named`; later dumps must match.', () => {
    const fresh = () => 0
    expect(stationWorking(new ResearchStation(CELL))).toBe(false)
    const st = new ResearchStation(CELL)
    expect(stationAccept(st, fruitOf('tomato', false, 3), fresh)).toMatchObject({ crop: 'tomato', named: false, n: 3 })
    expect(stationAccept(st, fruitOf('tomato', true, 3), fresh)).toMatchObject({ named: true, n: 3 })

    stationApply(st, { crop: 'tomato', named: true, quality: 0.4, n: 1 })
    expect(st.crop).toBe('tomato')
    expect(stationAccept(st, fruitOf('tomato', false, 1), fresh)).toBeUndefined()
    expect(stationAccept(st, fruitOf('raspberry', true, 1), fresh)).toBeUndefined()
    expect(stationAccept(st, fruitOf('tomato', true, 1), fresh)).toMatchObject({ n: 1 })

    stationApply(st, { crop: 'tomato', named: true, quality: 0, n: 1 })
    expect(st.quality).toBeCloseTo(0.2, 9)
    expect(stationWorking(st)).toBe(true)
    st.inn = 1
    expect(stationWorking(st)).toBe(false)
  })

  test('One fruit leaves the hopper per cycle, nothing is emitted, and an empty hopper drops the lock.', () => {
    const w = new World(1)
    w.setCell(AT, new ResearchStation({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 }))
    const cell = w.cell(AT)
    if (cell.kind !== 'station') throw new Error('station')
    cell.crop = 'wheat'
    cell.named = true
    cell.units = 2
    ticks(w, stationSeconds(0) + DT_MAX)
    const one = w.cell(AT)
    expect(one.kind === 'station' && one.units).toBe(1)
    expect(w.drops.some(d => d.item.kind === 'fruit' || d.item.kind === 'graft')).toBe(false)
    ticks(w, stationSeconds(w.familiarity.wheat) + DT_MAX)
    const done = w.cell(AT)
    expect(done.kind === 'station' && done.units).toBe(0)
    expect(done.kind === 'station' && done.crop).toBe('none')
    expect(w.drops.some(d => d.item.kind === 'fruit' || d.item.kind === 'graft')).toBe(false)
  })
})

describe('familiarity.gain', () => {
  test('A new farm knows nothing. One fruit adds its `FAMILIARITY_GAIN` — Plain 1, Named 2 — and the crop stops at `familiarityMax`.', () => {
    const w = new World(1)
    expect(GROWN_IDS.every(c => w.familiarity[c] === 0)).toBe(true)
    w.learn('tomato', FAMILIARITY_GAIN.plain)
    expect(w.familiarity.tomato).toBe(1)
    w.learn('tomato', FAMILIARITY_GAIN.named)
    expect(w.familiarity.tomato).toBe(3)
    expect(w.points).toBe(0)
    w.learn('tomato', 999)
    expect(w.familiarity.tomato).toBe(familiarityMax('tomato'))
    expect(w.points).toBe(1)
    w.learn('tomato', 999)
    expect(w.points).toBe(1)
    expect(w.familiarity.wheat).toBe(0)
  })

  test('A crop with no Named Variety stops at one band; a crop with one stops at two.', () => {
    const w = new World(1)
    w.learn('carrot', 999)
    w.learn('wheat', 999)
    w.learn('grape', 999)
    expect(w.familiarity.carrot).toBe(FAMILIARITY_PER_VARIETY)
    expect(w.familiarity.wheat).toBe(FAMILIARITY_PER_VARIETY * 2)
    expect(w.familiarity.grape).toBe(FAMILIARITY_PER_VARIETY * 2)
    expect(w.points).toBe(3 * FAMILIARITY_POINT)
  })

  test('Each grown crop pays `FAMILIARITY_POINT` once when it reaches `familiarityMax`. There are 16.', () => {
    const w = new World(1)
    GROWN_IDS.forEach(c => w.learn(c, familiarityMax(c)))
    expect(GROWN_IDS).toHaveLength(16)
    expect(w.points).toBe(16 * FAMILIARITY_POINT)
    GROWN_IDS.forEach(c => w.learn(c, 1))
    expect(w.points).toBe(16 * FAMILIARITY_POINT)
  })

  test('A fruit finishing at the station raises the locked crop by its `FAMILIARITY_GAIN` and emits nothing.', () => {
    const w = new World(1)
    w.setCell(AT, new ResearchStation({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 }))
    const cell = w.cell(AT)
    if (cell.kind !== 'station') throw new Error('station')
    cell.crop = 'wheat'
    cell.named = true
    cell.units = 1
    ticks(w, stationSeconds(0) + DT_MAX)
    expect(w.familiarity.wheat).toBe(FAMILIARITY_GAIN.named)
  })

  test('Each level makes the next fruit slower: `stationSeconds` rises by `STATION_SECONDS_STEP` a level.', () => {
    expect(stationSeconds(0)).toBe(STATION_SECONDS_BASE)
    expect(stationSeconds(30)).toBe(STATION_SECONDS_BASE + STATION_SECONDS_STEP * 30)
    expect(stationSeconds(1) - stationSeconds(0)).toBe(STATION_SECONDS_STEP)
  })
})

describe('familiarity.seed', () => {
  test('Familiarity raises the quality of seed bought from a silo and won from a contract, on top of `seed-bank`. Seed already held, ground, or dug keeps the quality it has.', () => {
    const w = new World(1)
    expect(boughtSeedQuality(w, 'tomato')).toBe(0)
    w.learn('tomato', familiarityMax('tomato'))
    expect(boughtSeedQuality(w, 'tomato')).toBeCloseTo(familiarityMax('tomato') * FAMILIARITY_SEED_QUALITY, 9)
    expect(boughtSeedQuality(w, 'wheat')).toBe(0)
    expect(boughtSeedQuality(w, 'grass')).toBe(0)
  })

  test('A studied crop never seeds above quality 1.', () => {
    const w = new World(1)
    w.learn('grape', familiarityMax('grape'))
    expect(boughtSeedQuality(w, 'grape')).toBeLessThanOrEqual(1)
  })
})

describe('familiarity.refuse', () => {
  test('A crop at its cap is refused, and the station takes only as many fruit as can still count.', () => {
    const st = new ResearchStation(CELL)
    const cap = familiarityMax('tomato')
    expect(stationAccept(st, fruitOf('tomato', false, 5), () => cap)).toBeUndefined()
    expect(stationAccept(st, fruitOf('tomato', false, 5), () => cap - 2)).toMatchObject({ n: 2 })
    expect(stationAccept(st, fruitOf('tomato', true, 5), () => cap - 2)).toMatchObject({ n: 1 })
  })
})

describe('graft.attach', () => {
  test('A graft attaching copies its `named` and quality onto the target.', () => {
    const w = new World(1)
    w.setCell(AT, { kind: 'growing', soil: new Soil(SOIL_WATER_MID, 1, WEED_CHANCE), plant: new Plant('wheat', false, 0) })
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.seats[0].hand = { kind: 'hold', item: { kind: 'graft', crop: 'wheat', named: true, quality: 0.75, count: 1 } }
    expect(w.canGraft(AT)).toBe(true)
    w.enqueue({ act: 'graft', at: AT })
    ticks(w, GRAFT_WORK + DT_MAX)
    const cell = w.cell(AT)
    expect(cell.kind === 'growing' && cell.plant.named).toBe(true)
    expect(cell.kind === 'growing' && cell.plant.quality).toBe(0.75)
    expect(w.seats[0].hand.kind).toBe('empty')
  })
})

describe('building.flags', () => {
  test('`BaseBuilding` carries `solid` `ticks` `hasted` beside `ports` `pads` `takeAll`. A building that wants the default declares nothing. No call site re-derives a flag by listing kinds.', () => {
    const base = { shape: 'rect' as const, col: 0, row: 0, w: 1, h: 1 }
    const chest = new Chest(base)
    expect(chest.solid).toBe(true)
    expect(chest.ticks).toBe(false)
    expect(chest.hasted).toBe(false)
    const mill = new Mill(base)
    expect(mill.ticks).toBe(true)
    expect(mill.hasted).toBe(true)
    const station = new ResearchStation(base)
    expect(station.ticks).toBe(true)
    expect(station.hasted).toBe(false)
    const barrel = new Barrel(base)
    expect(barrel.ticks).toBe(true)
    expect(barrel.hasted).toBe(false)
    const box = new CompostBox(base)
    expect(box.ticks).toBe(true)
    expect(box.hasted).toBe(true)
    const grind = new Grinder(base)
    expect(grind.ticks).toBe(true)
    expect(grind.hasted).toBe(true)
  })
})

describe('building.ports-single', () => {
  test('`ports` is the only statement of which ports a cell has. `hit.ts` has no `portsOf`. Sensors carry the same field.', () => {
    const base = { shape: 'rect' as const, col: 0, row: 0, w: 1, h: 1 }
    expect([...new Mill(base).ports]).toEqual(['in'])
    expect([...new Furnace(base).ports]).toEqual(['in', 'out'])
    expect([...new Chest(base).ports]).toEqual(['out'])
    expect([...new Lamp(base).ports]).toEqual(['in'])
    expect([...new Lever(base).ports]).toEqual(['in', 'out'])
  })
})

describe('machines.grinder-io', () => {
  test('The Grinder has a signal input that pauses it, and vehicle loading spots: fruit in, seeds out.', () => {
    const w = new World(1)
    const at = { col: 18, row: 16 }
    const grinder = new Grinder({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, grinder)
    expect([...grinder.ports]).toEqual(['in'])
    expect(grinder.pads).toBe('both')
    expect(grinder.padGoods('in')).toEqual(allSlots('fruit'))
    expect(grinder.padGoods('out')).toEqual(allSlots('seed'))
    grinder.crop = 'wheat'
    grinder.named = false
    grinder.units = 1
    grinder.inn = 1
    grinder.tick(w, at, 1)
    expect(grinder.progress).toBe(0)
    grinder.inn = 0
    grinder.tick(w, at, 1)
    expect(grinder.progress).toBeGreaterThan(0)
  })
})

describe('machines.refuel-feed', () => {
  test('machines.refuel-feed', () => {
    const w = new World(1)
    const at = { col: 18, row: 16 }
    const station = new Refuel({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, station)
    const wood = (count: number): Item => ({ kind: 'wood', count })
    const oil = (count: number, infused: boolean): Item => ({ kind: 'oil', count, unitSale: 1, quality: 0.4, infused })
    const cane = (count: number): Item => ({
      kind: 'fruit',
      crop: 'sugar-cane',
      named: false,
      quality: 0.8,
      count,
      unitSale: 3,
      freshness: 1,
      cut: false,
    })
    const spirit = (infused: boolean): Item => ({
      kind: 'spirit',
      spirit: 'vodka',
      named: false,
      quality: 0.2,
      count: 1,
      unitSale: 4,
      infused,
    })
    const cask = (infused: boolean): Item => ({
      kind: 'cask',
      cask: 'wine',
      named: false,
      quality: 0.9,
      count: 1,
      unitSale: 5,
      infused,
    })
    expect(station.accept(wood(1))).toBe(1)
    expect(station.accept(oil(1, true))).toBe(1)
    expect(station.accept(cane(1))).toBe(1)
    expect(station.accept(spirit(true))).toBe(1)
    expect(station.accept(cask(false))).toBe(1)
    station.apply(wood(1), 1)
    station.apply(oil(1, true), 1)
    station.apply(spirit(true), 1)
    station.apply(cask(false), 1)
    station.apply(cane(2), 2)
    expect(station.units).toBe(10 + 20 + 15 + 15 + 6)
    station.units = 0
    expect(station.accept({ kind: 'sugar', liters: 4, capacityLiters: 4, unitSale: 1, quality: 0 })).toBe(0)
    expect(station.accept({ kind: 'seeds', crop: 'carrot', named: false, quality: 0, count: 3 })).toBe(0)
    expect(station.accept({ kind: 'jam', crop: 'grape', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(0)
    expect(station.accept(makeShovel('shovel'))).toBe(0)
    station.units = FURNACE_CAP - 5
    expect(station.accept(wood(2))).toBe(0)
    expect(station.accept(cane(3))).toBe(1)
    station.units = 0
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 0.5
    w.seats[0].hand = { kind: 'hold', item: wood(11) }
    w.enqueue({ act: 'refuel', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(station.units).toBe(100)
    const held = w.seats[0].hand
    expect(held.kind === 'hold' && held.item.kind === 'wood' && held.item.count).toBe(1)
    station.units = 20
    const west = { col: at.col - 1, row: at.row }
    const east = { col: at.col + 1, row: at.row }
    w.setCell(west, new Chest({ shape: 'rect', col: west.col, row: west.row, w: 1, h: 1 }))
    w.setCell(east, new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 }))
    const wc = w.cell(west)
    const ec = w.cell(east)
    if (wc.kind !== 'chest' || ec.kind !== 'chest') throw new Error('chest')
    wc.slots[0] = { kind: 'hold', item: cane(1) }
    wc.slots[1] = { kind: 'hold', item: { kind: 'sugar', liters: 2, capacityLiters: 2, unitSale: 1, quality: 0 } }
    ec.slots[0] = { kind: 'hold', item: wood(1) }
    ticks(w, BIG_TICK)
    expect(station.units).toBe(23)
    expect(wc.slots.some(s => s.kind === 'hold' && s.item.kind === 'fruit')).toBe(false)
    expect(wc.slots.some(s => s.kind === 'hold' && s.item.kind === 'sugar')).toBe(true)
    expect(ec.slots[0].kind === 'hold' && ec.slots[0].item.kind).toBe('wood')
    const north = { col: at.col, row: at.row - 1 }
    const quad = makeQuad(1, 1, emptyVehicleSlots(), {
      kind: 'field',
      x: north.col + 0.5,
      y: north.row + 0.5,
      heading: 0,
      speed: 0,
      driver: 'none',
    })
    quad.slots[0] = { kind: 'hold', item: oil(2, false) }
    transferUnload(w, quad, station, ANY)
    expect(station.units).toBe(23 + 40)
    station.units = 12
    station.store = 4
    const drops = w.drops.length
    w.armDelete()
    w.deleteBuilding(at)
    expect(w.drops).toHaveLength(drops)
    expect(w.cell(at).kind).not.toBe('refuel')
  })
})

describe('machines.refuel-cycle', () => {
  test('machines.refuel-cycle', () => {
    const w = new World(1)
    const at = { col: 18, row: 16 }
    const station = new Refuel({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, station)
    expect(station instanceof Machine).toBe(false)
    expect((MACHINE_IDS as readonly string[]).includes('refuel')).toBe(true)
    expect(FUEL_STORE).toBe(10)
    expect(FUEL_BATCH).toBe(10)
    expect(FUEL_SECONDS).toBe(60)
    station.units = 25
    station.store = 0
    w.family.owned.set('machinery', 4)
    expect(w.machineMul()).toBe(1.2)
    w.tick(DT_MAX)
    expect(station.progress).toBeCloseTo(DT_MAX / FUEL_SECONDS)
    const box = new CompostBox({ shape: 'rect', col: at.col + 1, row: at.row, w: 1, h: 1 })
    box.units = COMPOST_NEED
    w.setCell({ col: at.col + 1, row: at.row }, box)
    const before = box.progress
    w.tick(DT_MAX)
    expect(box.progress - before).toBeCloseTo(DT_MAX / COMPOST_SECONDS)
    const furnace = new Furnace({ shape: 'rect', col: at.col, row: at.row + 2, w: 1, h: 2 })
    furnace.recipe = 'ash'
    furnace.units = FURNACE_NEED
    w.setCell({ col: at.col, row: at.row + 2 }, furnace)
    w.setCell({ col: at.col, row: at.row + 3 }, furnace)
    const p0 = station.progress
    w.tick(DT_MAX)
    expect(station.progress - p0).toBeCloseTo((DT_MAX * (1 + FURNACE_HASTE)) / FUEL_SECONDS)
    station.progress = 0
    station.tick(w, at, FUEL_SECONDS * 5)
    expect(station.units).toBe(15)
    expect(station.store).toBe(FUEL_BATCH)
    expect(station.progress).toBe(0)
    const held = station.units
    const stored = station.store
    w.tick(DT_MAX)
    expect(station.units).toBe(held)
    expect(station.store).toBe(stored)
    expect(station.progress).toBe(0)
  })
})

describe('machines.tick-self', () => {
  test('`tickMachines` does not name a machine kind. Origin-cell guard and `ticks` live in the loop; rate and product live on the machine.', () => {
    const w = new World(1)
    const at = { col: 10, row: 14 }
    const mill = new Mill({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    mill.recipe = 'wheat'
    mill.units = MILL_IN
    w.setCell(at, mill)
    expect(mill.tick(w, at, DT_MAX)).toBe(false)
    expect(mill.progress).toBeCloseTo((DT_MAX * w.machineMul()) / millWork('wheat'))
  })

  test('`buy-research-station` costs its SKU price plus `STATION_PRICE_STEP` for each Crop Variety Station on the farm.', () => {
    const w = new World(1)
    const base = SKUS['buy-research-station'].price
    expect(w.skuPrice('buy-research-station')).toBe(base)
    w.setCell(AT, new ResearchStation({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 }))
    expect(w.skuPrice('buy-research-station')).toBe(base + STATION_PRICE_STEP)
    w.setCell({ col: AT.col + 3, row: AT.row }, new ResearchStation({ shape: 'rect', col: AT.col + 3, row: AT.row, w: 1, h: 1 }))
    expect(w.skuPrice('buy-research-station')).toBe(base + 2 * STATION_PRICE_STEP)
  })
})

describe('still.spray', () => {
  test('`STILL_SPRAY_IN` Rotten produce with `STILL_SPRAY_WATER` L of water make one `WEED_SPRAY_BAG` L bag of Weed spray in `STILL_SPRAY_SECONDS`; a load is fruit or Rotten produce, not both.', () => {
    const rotten = (count: number): Item => ({ kind: 'rotten', cls: 'root', count, createdAt: 1 })
    const still = new PotStill(CELL)
    expect(stillAccept(still, rotten(STILL_SPRAY_IN + 2))).toBe(STILL_SPRAY_IN)
    still.apply(rotten(2), 2)
    expect(still.load).toEqual({ kind: 'spray', count: 2 })
    expect(stillAccept(still, fruitOf('potato', false, 3))).toBe(0)
    expect(stillAccept(still, rotten(STILL_SPRAY_IN))).toBe(STILL_SPRAY_IN - 2)
    const fruit = new PotStill(CELL)
    fruit.apply(fruitOf('potato', false, 3), 3)
    expect(stillAccept(fruit, rotten(1))).toBe(0)
    expect(stillProduct({ kind: 'spray', count: STILL_SPRAY_IN })).toEqual({
      kind: 'weed-spray',
      liters: WEED_SPRAY_BAG,
      capacityLiters: WEED_SPRAY_BAG,
    })

    const w = new World(1)
    const at = { col: 8, row: 18 }
    const s = new PotStill({ shape: 'rect', col: at.col, row: at.row, w: 2, h: 1 })
    s.load = { kind: 'spray', count: STILL_SPRAY_IN }
    s.progress = 0.01
    w.setCell(at, s)
    w.setCell({ col: at.col + 1, row: at.row }, s)
    const east = machineEast(s.base)
    const chest = new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 })
    w.setCell(east, chest)
    w.tick(DT_MAX)
    expect(s.progress - 0.01).toBeCloseTo(DT_MAX / STILL_SPRAY_SECONDS)
    s.progress = 1 - 1e-9
    w.tick(DT_MAX)
    expect(s.load).toEqual({ kind: 'empty' })
    expect(chest.slots[0]).toEqual({ kind: 'hold', item: { kind: 'weed-spray', liters: WEED_SPRAY_BAG, capacityLiters: WEED_SPRAY_BAG } })
  })
})

describe('machines.sugar', () => {
  test('Mill 5 cane → 2 L', () => {
    const w = new World()
    const mill = new Mill({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
    w.setCell(AT, mill)
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'sugar-cane', named: false, quality: 0, count: 5, unitSale: 5, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'mill', at: AT })
    for (let i = 0; i < 200; i++) w.tick(DT_MAX)
    const drop = w.drops.find(d => d.item.kind === 'sugar')
    expect(drop?.item).toEqual({ kind: 'sugar', liters: SUGAR_BAG, capacityLiters: SUGAR_BAG, unitSale: SUGAR_MILL, quality: 0 })
    expect(mill.units).toBe(0)
  })
})

describe('machines.still', () => {
  test('`PotStill` `RectBase` `w = 2` `h = 1`, origin NW, no rotate, same instance both cells, tick origin, water join any corner.', () => {
    const w = new World(1)
    w.unlockAll()
    w.money = 999
    const at = { col: 10, row: 16 }
    w.buy('buy-still')
    w.confirmPlace(at)
    const a = w.cell(at)
    const b = w.cell({ col: 11, row: 16 })
    expect(a.kind).toBe('still')
    expect(b.kind).toBe('still')
    expect(a).toBe(b)
    if (a.kind !== 'still') return
    expect(a.base.w).toBe(2)
    expect(a.base.h).toBe(1)
    expect(a.base.col).toBe(10)
    expect(a.base.row).toBe(16)
    expect(w.stills).toContain(a)
    a.load = { kind: 'spirit', feed: [{ crop: 'potato', named: false, quality: 0, count: 10 }] }
    a.progress = 0.5
    w.tick(DT_MAX)
    expect(a.progress).toBeGreaterThan(0.5)
  })

  test('`STILL_WATER` 5. Start still requires full pull.', () => {
    expect(STILL_WATER).toBe(5)
  })
})

describe('machines.inn', () => {
  test('`inn === 1` freezes mill/jam/still ticks (progress + still water pull). Dump and Unload still fill.', () => {
    const w = new World(1)
    w.unlockAll()
    w.money = 999
    const millAt = { col: 10, row: 16 }
    w.buy('buy-mill')
    w.confirmPlace(millAt)
    const mill = w.cell(millAt)
    expect(mill.kind).toBe('mill')
    if (mill.kind !== 'mill') return
    mill.recipe = 'wheat'
    mill.units = 5
    mill.progress = 0.2
    const leverAt = { col: 10, row: 15 }
    w.buy('buy-lever')
    w.confirmPlace(leverAt)
    const lever = w.cell(leverAt)
    expect(lever.kind).toBe('lever')
    if (lever.kind !== 'lever') return
    lever.on = true
    lever.out = 1
    w.armWire({ kind: 'cell', at: leverAt, port: 'out' })
    w.placeWire({ kind: 'cell', at: leverAt, port: 'out' }, { kind: 'cell', at: millAt, port: 'in' })
    w.tick(DT_MAX)
    expect(mill.inn).toBe(1)
    expect(mill.progress).toBe(0.2)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'wheat', named: false, quality: 0, count: 3, unitSale: 4, freshness: 1, cut: false },
    }
    w.seats[0].actor.x = millAt.col + 0.5
    w.seats[0].actor.y = millAt.row + 0.5
    w.enqueue({ act: 'mill', at: millAt })
    for (let i = 0; i < 10; i++) w.tick(DT_MAX)
    expect(mill.units).toBe(8)
    expect(mill.progress).toBe(0.2)
  })
})

describe('machines.grind-tree', () => {
  const NAME =
    "Tree fruit accepted. Yield `{ kind: 'tree-seed' }` of that species, Plain. Annual fruit yields seeds that keep `named`. Seed quality equals fruit quality. Sugar refused. Hopper locks crop + `named`. `GRIND_MIN_AT(q)` raises the yield floor with quality."

  function hopper(): Grinder {
    return new Grinder({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
  }

  function fruitItem(crop: 'apple' | 'grape', named: boolean): Item {
    return { kind: 'fruit', crop, named, quality: 0, count: 1, unitSale: 1, freshness: 1, cut: false }
  }

  test(NAME, () => {
    const tree = hopper()
    grindApply(tree, { crop: 'apple', named: true, quality: 0.4, n: 1 })
    expect(grindProduct(tree, 2)).toEqual({ kind: 'tree-seed', tree: 'apple', named: false, quality: 0.4 })

    const heir = hopper()
    grindApply(heir, { crop: 'tomato', named: true, quality: 0.25, n: 1 })
    expect(grindProduct(heir, 2)).toEqual({
      kind: 'seeds',
      crop: 'tomato',
      named: true,
      quality: 0.25,
      count: 2,
    })

    const plain = hopper()
    grindApply(plain, { crop: 'grape', named: false, quality: 0.5, n: 1 })
    expect(grindProduct(plain, 2)).toEqual({ kind: 'seeds', crop: 'grape', named: false, quality: 0.5, count: 2 })

    const g = hopper()
    expect(grindAccept(g, { kind: 'sugar', liters: 5, capacityLiters: 5, unitSale: 1, quality: 0 })).toBeUndefined()
    expect(grindAccept(g, fruitItem('apple', false))).toMatchObject({ crop: 'apple', named: false })
    grindApply(g, { crop: 'apple', named: false, quality: 0, n: 1 })
    expect(grindAccept(g, fruitItem('apple', true))).toBeUndefined()
    expect(grindAccept(g, fruitItem('grape', false))).toBeUndefined()
  })

  test('`GRIND_MIN_AT(q)` raises the floor and full quality removes the roll.', () => {
    expect(grindMinAt(0)).toBe(GRIND_MIN)
    expect(grindMinAt(1)).toBe(GRIND_MAX)
    expect(grindMinAt(0.5)).toBe(GRIND_MIN + Math.round((GRIND_MAX - GRIND_MIN) * 0.5))
  })
})
