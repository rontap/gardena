// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { HAPPY_START } from '../defs/crops.ts'
import { CHOP_GRAFTS } from '../defs/items.ts'
import { HARDNESS } from '../defs/rules.ts'
import { Tree } from './building.ts'
import { type Item } from './item.ts'
import { Plant } from './plant.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID } from './soil.ts'
import { DT_MAX, World } from './world.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

describe('graft.attach', () => {
  const NAME =
    "A graft is never planted. Same crop, Plain target. Annual `growing`. Tree `juvenile < 1`. Complete: target `named` and `quality` become the graft's; one consumed. Maturity, juvenile, `trunk`, happiness, `tended`, soil untouched."

  function grafter(w: World, item: Item): void {
    w.seats[0].hand = { kind: 'hold', item }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
  }

  test(NAME, () => {
    const w = new World()
    const p = new Plant('grape', false, 0.1)
    p.maturity = 0.4
    p.happiness = 0.7
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    grafter(w, { kind: 'graft', crop: 'grape', named: true, quality: 0.8, count: 2 })
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(p.named).toBe(true)
    expect(p.quality).toBeCloseTo(0.8, 9)
    expect(p.maturity).toBeGreaterThanOrEqual(0.4)
    expect(p.happiness).toBeGreaterThanOrEqual(0.7)
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind === 'graft' && hand.item.count).toBe(1)
  })

  test('Last graft leaves the hand empty. Wrong crop, ripe and empty plots are not targets.', () => {
    const w = new World()
    const p = new Plant('grape', false, 0)
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    grafter(w, { kind: 'graft', crop: 'grape', named: true, quality: 0.5, count: 1 })
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(p.named).toBe(true)
    expect(w.seats[0].hand.kind).toBe('empty')

    const w2 = new World()
    w2.setCell(AT, { kind: 'growing', soil: bed(), plant: new Plant('tomato', false, 0) })
    grafter(w2, { kind: 'graft', crop: 'grape', named: true, quality: 0.5, count: 1 })
    expect(w2.canGraft(AT)).toBe(false)
    w2.setCell(AT, { kind: 'ripe', soil: bed(), plant: new Plant('grape', false, 0) })
    expect(w2.canGraft(AT)).toBe(false)
    w2.setCell(AT, { kind: 'empty', soil: bed() })
    expect(w2.canGraft(AT)).toBe(false)
  })

  test('Tree target is `juvenile < 1` - a sapling or a trunk. Not mature. Variety changes; juvenile and `trunk` do not.', () => {
    const w = new World()
    const below = { col: AT.col, row: AT.row + 1 }
    const sapling = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 0.3, 0, { kind: 'pending' })
    w.setCell(AT, sapling)
    w.setCell(below, sapling)
    grafter(w, { kind: 'graft', crop: 'apple', named: true, quality: 0.6, count: 1 })
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(sapling.named).toBe(true)
    expect(sapling.juvenile).toBeGreaterThanOrEqual(0.3)
    expect(sapling.juvenile).toBeLessThan(1)
    expect(sapling.trunk).toBe(false)

    const w2 = new World()
    const mature = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, { kind: 'pending' })
    w2.setCell(AT, mature)
    w2.setCell(below, mature)
    grafter(w2, { kind: 'graft', crop: 'apple', named: true, quality: 0.6, count: 1 })
    expect(w2.canGraft(AT)).toBe(false)
  })
})

describe('graft.axe', () => {
  test('Chop complete drops 2 grafts of `Tree.named` at quality 0 iff `grafting` owned, then the trunk result.', () => {
    const w = new World()
    w.family.owned.set('grafting', 1)
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('cherry', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0.5, {
      kind: 'on',
      daysLeft: 2,
    })
    tree.named = true
    w.setCell(AT, tree)
    w.setCell(below, tree)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'axe', id: 'axe', usesLeft: 10, workSeconds: 0.1 } }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 2.5
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const grafts = w.drops.flatMap(d => (d.item.kind === 'graft' ? [d.item] : []))
    expect(grafts.length).toBe(1)
    expect(grafts[0]).toMatchObject({ crop: 'cherry', named: true, quality: 0, count: CHOP_GRAFTS })
    expect(w.drops.some(d => d.item.kind === 'wood')).toBe(true)
    expect(tree.trunk).toBe(true)
    expect(tree.juvenile).toBeLessThan(1)
    expect(tree.fruit).toBe(0)
    expect(tree.named).toBe(true)
  })
})
