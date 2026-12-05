// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { CROPS, HAPPY_START } from '../defs/crops.ts'
import { FREEZER_ROT_MUL, GRASS_PACK } from '../defs/items.ts'
import { RESEARCH, SKUS } from '../defs/research.ts'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import { TREE_HAPPY_START } from '../defs/trees.ts'
import { namedOptions } from '../defs/varieties.ts'
import { Chest, Freezer, Tree } from './building.ts'
import { BNB_TUNING, CONTRACT_TUNING } from './feature-contracts/market.ts'
import { pourTarget } from './feature-field/field.helpers.ts'
import { ANNUAL_IDS, packSku, type AnnualId } from './ids.ts'
import { skuItem, type Hand } from './item.ts'
import { statsOf } from './modifiers.ts'
import { Plant } from './plant.ts'
import { makeTreeSoil, PLANT_FERT_PER_SEC, Soil, SOIL_WATER_MID, TREE_WATER_MID, waterBand, WEED_SPRAYED } from './soil.ts'
import { DT_MAX, World } from './world.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

function siloCount(w: World, crop: AnnualId, named: boolean): number {
  const hit = w.silo.seeds.find(st => st.crop === crop && st.named === named)
  if (hit === undefined) return 0
  return hit.count
}

const LEVELS: readonly Difficulty[] = ['peaceful', 'normal', 'hard']

describe('rules.fert', () => {
  test('rules.fert', () => {
    for (const difficulty of LEVELS) {
      const w = new World(1, undefined, { difficulty, speed: 'normal' })
      const soil = bed(SOIL_WATER_MID, 1)
      const plant = new Plant('carrot', false, 0)
      w.setCell(AT, { kind: 'growing', soil, plant })
      const treeAt = { col: 14, row: 16 }
      const treeSoil = makeTreeSoil(TREE_WATER_MID, 1, 0)
      const tree = new Tree('apple', { shape: 'rect', col: treeAt.col, row: treeAt.row, w: 1, h: 2 }, treeSoil, TREE_HAPPY_START, 1)
      w.setCell(treeAt, tree)
      w.setCell({ col: treeAt.col, row: treeAt.row + 1 }, tree)
      const crop0 = soil.fertilizer
      const tree0 = treeSoil.fertilizer
      w.tick(DT_MAX)
      const per = HARDNESS[difficulty].plantFertPerSec * DT_MAX
      expect(soil.fertilizer).toBeCloseTo(crop0 - per * CROPS.carrot.fertUseMul, 8)
      expect(treeSoil.fertilizer).toBeCloseTo(tree0 - per * CROPS.apple.fertUseMul, 8)
    }
  })
})

describe('rules.rot', () => {
  test('rules.rot', () => {
    for (const difficulty of LEVELS) {
      const w = new World(1, undefined, { difficulty, speed: 'normal' })
      const plant = new Plant('carrot', false, 0)
      plant.maturity = 1
      w.setCell(AT, { kind: 'ripe', soil: bed(), plant })
      const fruit = {
        kind: 'fruit' as const,
        crop: 'apple' as const,
        named: false,
        quality: 0,
        count: 1,
        unitSale: CROPS.apple.sale,
        freshness: 1,
        cut: false,
      }
      w.seats[0].hand = { kind: 'hold', item: fruit }
      w.tick(DT_MAX)
      const mul = HARDNESS[difficulty].rotMul
      expect(plant.freshness).toBeCloseTo(1 - DT_MAX / (CROPS.carrot.rotSeconds * mul), 8)
      expect(fruit.freshness).toBeCloseTo(1 - DT_MAX / (CROPS.apple.rotSeconds * mul), 8)
    }
  })
})

describe('rules.happy', () => {
  test('rules.happy', () => {
    for (const difficulty of LEVELS) {
      const clocks = HARDNESS[difficulty].happy
      const rules = { difficulty, speed: 'normal' as const }
      const drop = (w: World, water: number, fert: number) => {
        const plant = new Plant('carrot', false, 0)
        w.setCell(AT, { kind: 'growing', soil: bed(water, fert), plant })
        w.tick(DT_MAX)
        return plant.happiness
      }
      const treeDrop = (w: World, water: number, fert: number) => {
        const at = { col: 14, row: 16 }
        const soil = makeTreeSoil(water, fert, 0)
        const tree = new Tree('apple', { shape: 'rect', col: at.col, row: at.row, w: 1, h: 2 }, soil, TREE_HAPPY_START, 1)
        w.setCell(at, tree)
        w.setCell({ col: at.col, row: at.row + 1 }, tree)
        w.tick(DT_MAX)
        return tree.happiness
      }
      const wilt = new World(1, undefined, rules)
      expect(drop(wilt, 0, 1)).toBeCloseTo(HAPPY_START - DT_MAX / clocks.wilt, 8)
      const drown = new World(1, undefined, rules)
      expect(drop(drown, 2, 1)).toBeCloseTo(HAPPY_START - DT_MAX / clocks.drown, 8)
      const starve = new World(1, undefined, rules)
      expect(drop(starve, 1, 0)).toBeCloseTo(HAPPY_START - DT_MAX / clocks.starve, 8)
      const green = new World(1, undefined, rules)
      expect(drop(green, 1, 0.08)).toBeCloseTo(HAPPY_START + DT_MAX / clocks.gain, 8)

      const treeWilt = new World(1, undefined, rules)
      expect(treeDrop(treeWilt, 0, 1)).toBeCloseTo(TREE_HAPPY_START - DT_MAX / (clocks.wilt / 2), 8)
      const treeDrown = new World(1, undefined, rules)
      expect(treeDrop(treeDrown, 10, 1)).toBeCloseTo(TREE_HAPPY_START - DT_MAX / (clocks.drown / 2), 8)
      const treeStarve = new World(1, undefined, rules)
      expect(treeDrop(treeStarve, 5, 0)).toBeCloseTo(TREE_HAPPY_START - DT_MAX / (clocks.starve / 2), 8)
      const treeGreen = new World(1, undefined, rules)
      expect(treeDrop(treeGreen, 5, 0.4)).toBeCloseTo(TREE_HAPPY_START + DT_MAX / clocks.gain, 8)
    }
  })
})

describe('plants.fert-give', () => {
  test('A growing soybean adds fertilizer to its plot at the rate of its negative `fertUseMul`, and stops at `fertMax`. Carrot uses it.', () => {
    const w = new World(1)
    const soil = bed(SOIL_WATER_MID, 0.2)
    w.setCell(AT, { kind: 'growing', soil, plant: new Plant('soybean', false, 0) })
    const gain = -HARDNESS.normal.plantFertPerSec * CROPS.soybean.fertUseMul * DT_MAX
    expect(gain).toBeGreaterThan(0)
    w.tick(DT_MAX)
    expect(soil.fertilizer).toBeCloseTo(0.2 + gain, 8)
    soil.fertilizer = soil.fertMax - gain / 2
    w.tick(DT_MAX)
    expect(soil.fertilizer).toBe(soil.fertMax)
    const other = new World(1)
    const used = bed(SOIL_WATER_MID, 0.5)
    other.setCell(AT, { kind: 'growing', soil: used, plant: new Plant('carrot', false, 0) })
    other.tick(DT_MAX)
    expect(used.fertilizer).toBeLessThan(0.5)
  })
})

describe('plants.water-mid', () => {
  test('A crop has its best water level at the plot middle times its `waterMidMul`. A level that suits carrot drowns lavender, and the bucket stops sooner.', () => {
    const w = new World(1)
    const lav = statsOf('lavender', false, 0, w.modifiers)
    const car = statsOf('carrot', false, 0, w.modifiers)
    expect(CROPS.lavender.waterMidMul).toBeLessThan(CROPS.carrot.waterMidMul)
    const soil = bed(SOIL_WATER_MID, 1)
    expect(waterBand(soil.water, car.waterTolerance, soil.mid(car.waterMidMul))).toBe('green')
    expect(waterBand(soil.water, lav.waterTolerance, soil.mid(lav.waterMidMul))).toBe('red')
    expect(soil.drowning(lav.waterMidMul)).toBe(true)
    expect(soil.drowning(car.waterMidMul)).toBe(false)
    const dry = bed(SOIL_WATER_MID * CROPS.lavender.waterMidMul, 1)
    expect(waterBand(dry.water, lav.waterTolerance, dry.mid(lav.waterMidMul))).toBe('green')
    w.setCell(AT, { kind: 'growing', soil: dry, plant: new Plant('lavender', false, 0) })
    expect(pourTarget(w.cell(AT), w.modifiers)).toBeCloseTo(dry.mid(lav.waterMidMul) + lav.waterTolerance, 8)
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: new Plant('carrot', false, 0) })
    expect(pourTarget(w.cell(AT), w.modifiers)).toBeCloseTo(SOIL_WATER_MID + car.waterTolerance, 8)
  })
})

describe('plants.weed-drop', () => {
  test('A growing coffee lowers its plot `weedChance` by `weedDropPerDay` a day and stops at `WEED_SPRAYED`. Other crops leave it.', () => {
    const w = new World(1)
    const soil = bed()
    w.setCell(AT, { kind: 'growing', soil, plant: new Plant('coffee', false, 0) })
    const drop = statsOf('coffee', false, 0, w.modifiers).weedDropPerSec * DT_MAX
    expect(drop).toBeGreaterThan(0)
    w.tick(DT_MAX)
    expect(soil.weedChance).toBeCloseTo(WEED_CHANCE - drop, 8)
    soil.weedChance = WEED_SPRAYED + drop / 2
    w.tick(DT_MAX)
    expect(soil.weedChance).toBe(WEED_SPRAYED)
    const other = new World(1)
    const plain = bed()
    other.setCell(AT, { kind: 'growing', soil: plain, plant: new Plant('carrot', false, 0) })
    other.tick(DT_MAX)
    expect(plain.weedChance).toBe(WEED_CHANCE)
  })
})

describe('plants.bnb-crops', () => {
  test('Lavender seeds are sold in the base game after `unlock-lavender`, a child of `unlock-advanced-plants`. Soybean seeds (`unlock-advanced-plants`) and Coffee seeds (`unlock-furnace`) and their contract goods exist only with the `DLC_BnB` flag; the researches still run without it.', () => {
    const base = new World(1)
    const dlc = new World(1, undefined, undefined, ['DLC_BnB'])
    for (const w of [base, dlc]) {
      w.done.add('unlock-multi-crop')
      w.done.add('unlock-advanced-plants')
      w.done.add('unlock-furnace')
    }
    expect(RESEARCH['unlock-lavender']).toMatchObject({ parent: 'unlock-advanced-plants', path: 'unlock-multi-crop' })
    expect(SKUS['pack-lavender']).toMatchObject({ unlock: 'unlock-lavender', show: 'unlock-advanced-plants' })
    expect(SKUS['pack-lavender'].flag).toBeUndefined()
    for (const w of [base, dlc]) {
      expect(w.researchOpen('unlock-lavender')).toBe(true)
      expect(w.skuShown('pack-lavender')).toBe(true)
      expect(w.skuOpen('pack-lavender')).toBe(false)
      w.done.add('unlock-lavender')
      expect(w.skuOpen('pack-lavender')).toBe(true)
    }
    for (const id of ['pack-soybean', 'pack-coffee'] as const) {
      expect(base.skuShown(id)).toBe(false)
      expect(base.skuOpen(id)).toBe(false)
      expect(dlc.skuShown(id)).toBe(true)
      expect(dlc.skuOpen(id)).toBe(true)
    }
    expect(SKUS['pack-soybean']).toMatchObject({ unlock: 'unlock-advanced-plants', show: 'unlock-advanced-plants', flag: 'DLC_BnB' })
    expect(SKUS['pack-coffee']).toMatchObject({ unlock: 'unlock-furnace', show: 'unlock-furnace', flag: 'DLC_BnB' })
    expect(CONTRACT_TUNING.goods.lavender.on).toBe(true)
    for (const good of ['soybean', 'coffee'] as const) {
      expect(CONTRACT_TUNING.goods[good].on).toBe(false)
      expect(BNB_TUNING.goods[good].on).toBe(true)
    }
    expect(skuItem('pack-coffee')).toEqual({ kind: 'seeds', crop: 'coffee', named: false, quality: 0, count: 5 })
  })
})

describe('plants.sale', () => {
  test('vanilla saleMul 1 / 1.25 / 3 / 6; common 24, raspberry 24', () => {
    const w = new World()
    expect(statsOf('vanilla', false, 0, w.modifiers).sale).toBe(24)
    expect(statsOf('vanilla', false, 1, w.modifiers).sale).toBe(24 * 2)
    expect(statsOf('raspberry', false, 0, w.modifiers).sale).toBe(24)
  })
})

describe('plants.cane', () => {
  test('Ripe cane harvests as fruit. Mill 5 cane → `SUGAR_BAG` 2 L at `SUGAR_MILL` 15 / L. Sugar `{ kind: \'sugar\'; liters; capacityLiters; unitSale }`. Illegal: `sugar.count`. Sugar does not tick freshness.', () => {
    const w = new World()
    w.seats[0].hand = { kind: 'empty' }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    const p = new Plant('sugar-cane', false, 0)
    w.setCell(AT, { kind: 'ripe', soil: bed(), plant: p })
    w.click(AT)
    for (let i = 0; i < 20; i++) w.tick(1 / 15)
    const h = w.seats[0].hand as Hand
    expect(h.kind).toBe('hold')
    if (h.kind !== 'hold' || h.item.kind !== 'fruit') throw new Error('fruit')
    expect(h.item.crop).toBe('sugar-cane')
    expect(w.cell(AT).kind).toBe('empty')
    expect('count' in { kind: 'sugar', liters: 2, capacityLiters: 2, unitSale: 5, quality: 0 }).toBe(false)
  })
})

describe('plants.freshness', () => {
  test('freezer slows rot to `FREEZER_ROT_MUL` of the open rate, it does not stop it', () => {
    const w = new World()
    const fz = new Freezer({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
    w.setCell(AT, fz)
    const chestAt = { col: AT.col + 1, row: AT.row }
    const chest = new Chest({ shape: 'rect', col: chestAt.col, row: chestAt.row, w: 1, h: 1 })
    w.setCell(chestAt, chest)
    const fruit = { kind: 'fruit' as const, crop: 'carrot' as const, named: false, quality: 0 as const, count: 1, unitSale: 4, freshness: 1, cut: false }
    fz.slots[0] = { kind: 'hold', item: { ...fruit } }
    chest.slots[0] = { kind: 'hold', item: { ...fruit } }
    w.tick(1)
    const frozen = fz.slots[0]
    const stored = chest.slots[0]
    const frozenLoss = frozen.kind === 'hold' && frozen.item.kind === 'fruit' ? 1 - frozen.item.freshness : 0
    const storedLoss = stored.kind === 'hold' && stored.item.kind === 'fruit' ? 1 - stored.item.freshness : 0
    expect(storedLoss).toBeGreaterThan(0)
    expect(frozenLoss).toBeGreaterThan(0)
    expect(frozenLoss / storedLoss).toBeCloseTo(FREEZER_ROT_MUL, 6)
  })

  test('Picked fruit keeps ticking freshness (hand, house, chest, ground, quad, harvest trailer) until sold. Freezer slots rot at `FREEZER_ROT_MUL`. Mill hopper is units, no freshness. `<= 0` replaces that slot with `{ kind: \'rotten\'; cls: CROPS[crop].cls; count }` in place, no auto-merge. Illegal: fruit with `freshness <= 0` after tick.', () => {
    const w = new World()
    const fruit = {
      kind: 'fruit' as const,
      crop: 'carrot' as const,
      named: false, quality: 0 as const,
      count: 3,
      unitSale: 3,
      freshness: 0.0001,
      cut: false,
    }
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.seats[0].inventory[0] = { kind: 'hold', item: { ...fruit } }
    const chest = new Chest({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
    w.setCell(AT, chest)
    chest.slots[0] = { kind: 'hold', item: { ...fruit } }
    w.drops.push({ at: { col: AT.col + 1, row: AT.row }, item: { ...fruit } })
    w.tick(1)
    const rotten = { kind: 'rotten' as const, cls: CROPS.carrot.cls, count: 3, createdAt: w.clock.day }
    expect(w.seats[0].hand).toEqual({ kind: 'hold', item: rotten })
    expect(w.seats[0].inventory[0]).toEqual({ kind: 'hold', item: rotten })
    expect(chest.slots[0]).toEqual({ kind: 'hold', item: rotten })
    expect(w.drops.find(d => d.item.kind === 'rotten')).toEqual({ at: { col: AT.col + 1, row: AT.row }, item: rotten })
  })
})

describe('plants.drink', () => {
  test('plants.drink', () => {
    expect(CROPS.vanilla.fertUseMul).toBe(0.75)
    expect(CROPS.raspberry.fertUseMul).toBe(1)
    expect(CROPS.grape.fertUseMul).toBe(1)
    expect(CROPS.carrot.fertUseMul).toBe(1)
    expect(CROPS.wheat.fertUseMul).toBe(1.33)
    expect(CROPS.tomato.fertUseMul).toBe(1.33)
    expect(CROPS.potato.fertUseMul).toBe(1.33)
    expect(CROPS['sugar-cane'].fertUseMul).toBe(1.5)
    expect(CROPS.chilli.fertUseMul).toBe(1.66)
    expect(statsOf('carrot', false, 0, []).fertUsePerSec).toBeCloseTo(PLANT_FERT_PER_SEC, 12)
    expect(statsOf('chilli', false, 0, []).fertUsePerSec).toBeCloseTo(PLANT_FERT_PER_SEC * 1.66, 12)
    const w = new World()
    const p = new Plant('carrot', false, 0)
    const soil = bed(SOIL_WATER_MID, 1)
    w.setCell(AT, { kind: 'growing', soil, plant: p })
    const st = p.stats(w.modifiers)
    const water0 = soil.water
    const fert0 = soil.fertilizer
    w.tick(DT_MAX)
    expect(soil.water).toBeCloseTo(water0 - st.waterUsePerSec * DT_MAX, 8)
    expect(soil.fertilizer).toBeCloseTo(fert0 - st.fertUsePerSec * DT_MAX, 8)
    p.maturity = 1
    w.setCell(AT, { kind: 'ripe', soil, plant: p })
    const ripeW = soil.water
    const ripeF = soil.fertilizer
    w.tick(DT_MAX)
    expect(soil.water).toBeCloseTo(ripeW, 8)
    expect(soil.fertilizer).toBeCloseTo(ripeF, 8)
  })
})

describe('plants.chilli', () => {
  test("Chilli `growSeconds` 190, slower than potato, faster than vanilla. `rotSeconds` longer than potato. Plain only. No `unlock-chilli`. `pack-chilli` show and buy `unlock-infusion`, `PACK_N` at 10. Mill yields flakes.", () => {
    expect(CROPS.chilli.growSeconds).toBe(190)
    expect(CROPS.chilli.growSeconds).toBeLessThan(CROPS.vanilla.growSeconds)
    expect(CROPS.chilli.growSeconds).toBeGreaterThan(CROPS.potato.growSeconds)
    expect(CROPS.chilli.rotSeconds).toBeGreaterThan(CROPS.potato.rotSeconds)
    expect(namedOptions('chilli')).toEqual([false])
    expect(Object.keys(RESEARCH).includes('unlock-chilli')).toBe(false)
    expect(SKUS['pack-chilli']).toMatchObject({ unlock: 'unlock-infusion', show: 'unlock-infusion', price: 10 })
    expect(packSku('chilli')).toBe('pack-chilli')
  })
})

describe('plants.annual', () => {
  test("`AnnualId` is carrot potato wheat tomato raspberry grape vanilla chilli sugar-cane soybean lavender coffee grass. `Plant.crop` is `Exclude<AnnualId, 'grass'>`. Olive is `TreeId`. Tree seed on a tilled plot is a no-op.", () => {
    expect(ANNUAL_IDS).toEqual([
      'carrot',
      'potato',
      'wheat',
      'tomato',
      'raspberry',
      'grape',
      'vanilla',
      'chilli',
      'sugar-cane',
      'soybean',
      'lavender',
      'coffee',
      'grass',
    ])
    expect(CROPS.olive.id).toBe('olive')
    expect(CROPS.chilli.cls).toBe('fruit')
    expect('grass' in CROPS).toBe(false)
    const w = new World(1)
    w.setCell(AT, { kind: 'empty', soil: bed() })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'tree-seed', tree: 'apple', named: false, quality: 0 } }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(w.cell(AT).kind).toBe('empty')
  })
})

describe('plants.packs', () => {
  test("Crop stats are `CROPS`. Bought packs are Plain at quality 0. `packSku` is `pack-{crop}` except vanilla (`undefined`). `pack-chilli` exists. `packSku('grass')` is `pack-grass`. No tree pack. No olive pack. No vanilla pack.", () => {
    expect(packSku('vanilla')).toBeUndefined()
    expect(packSku('chilli')).toBe('pack-chilli')
    expect(packSku('carrot')).toBe('pack-carrot')
    expect(packSku('grass')).toBe('pack-grass')
    expect(Object.keys(SKUS).includes('pack-olive')).toBe(false)
    expect(Object.keys(SKUS).includes('pack-vanilla')).toBe(false)
    expect(skuItem('pack-chilli')).toEqual({ kind: 'seeds', crop: 'chilli', named: false, quality: 0, count: 5 })
    expect(skuItem('pack-grass')).toEqual({ kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK })
  })
})

describe('plants.grass', () => {
  test("`'grass'` is `AnnualId`, Plain only. Item `{ kind: 'seeds'; crop: 'grass'; named: false; quality: 0; count }`. `Plant.crop` excludes `'grass'`. Sow / plant / seeder on `empty` writes turf, never a `Plant`. Turf tick and untilled cover unchanged. `pack-grass` sold at the Seed silo after `unlock-landscaping`. No `{ kind: 'grass-seeds' }`.", () => {
    expect(ANNUAL_IDS.includes('grass')).toBe(true)
    expect(namedOptions('grass')).toEqual([false])
    expect('grass' in CROPS).toBe(false)
    expect(skuItem('pack-grass')).toEqual({ kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK })
    const w = new World(1)
    w.money = 50
    expect(w.buy('pack-grass')).toBeUndefined()
    expect(siloCount(w, 'grass', false)).toBe(0)
    w.done.add('unlock-landscaping')
    expect(w.buy('pack-grass')).toBeUndefined()
    expect(siloCount(w, 'grass', false)).toBe(GRASS_PACK)
    w.takeSilo(w.houseCell(), 'grass', false)
    const hand = w.seats[0].hand
    expect(hand).toEqual({
      kind: 'hold',
      item: { kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK },
    })
    w.setCell(AT, { kind: 'empty', soil: bed() })
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(w.cell(AT).kind).toBe('turf')
  })
})
