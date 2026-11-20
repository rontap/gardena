// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { CROPS, HAPPY_START } from '../defs/crops.ts'
import { RESEARCH, SKUS } from '../defs/research.ts'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import { TREE_HAPPY_START } from '../defs/trees.ts'
import { Tree } from './building.ts'
import { BNB_TUNING, CONTRACT_TUNING } from './feature-contracts/market.ts'
import { pourTarget } from './feature-field/field.helpers.ts'
import { skuItem } from './item.ts'
import { statsOf } from './modifiers.ts'
import { Plant } from './plant.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_WATER_MID, waterBand, WEED_SPRAYED } from './soil.ts'
import { DT_MAX, World } from './world.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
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
