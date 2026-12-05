// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { HAPPY_MAX, HAPPY_START } from '../defs/crops.ts'
import { NEIGHBOUR_REACH } from '../defs/items.ts'
import { HARDNESS } from '../defs/rules.ts'
import { CROSSBREED_REACH, EXPERT_QUALITY, familiarityMax, varietyChance } from '../defs/varieties.ts'
import { footOutline } from '../view/outline.ts'
import { Grinder, Tree } from './building.ts'
import { grindApply, grindProduct } from './feature-machines/machine.ts'
import { hasCrossbreed, upgradeVariety } from './feature-field/field.helpers.ts'
import { Plant } from './plant.ts'
import { Rng } from './rng.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID } from './soil.ts'
import { DT_MAX, World } from './world.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

describe('quality.ripen', () => {
  test('No roll at ripen. Bought seed quality 0 stays 0 if happiness stays `HAPPY_START`. `expertGain` only if the Expert of that crop is owned. Tree fruit quality is 0.', () => {
    const w = new World(1)
    const p = new Plant('potato', false, 0)
    p.maturity = 1
    p.happiness = HAPPY_START
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    w.tick(DT_MAX)
    const ripe = w.cell(AT)
    expect(ripe.kind === 'ripe' && ripe.plant.quality).toBe(0)
    expect(ripe.kind === 'ripe' && ripe.plant.named).toBe(false)
    const cared = new Plant('potato', false, 0)
    cared.maturity = 1
    cared.happiness = HAPPY_MAX
    w.setCell({ col: 11, row: 12 }, { kind: 'growing', soil: bed(), plant: cared })
    w.tick(DT_MAX)
    const ripeCared = w.cell({ col: 11, row: 12 })
    expect(ripeCared.kind === 'ripe' && ripeCared.plant.quality).toBeCloseTo(0.25, 8)
    w.family.owned.set('nightshade-expert', 1)
    const skilled = new Plant('potato', false, 0)
    skilled.maturity = 1
    skilled.happiness = HAPPY_MAX
    w.setCell({ col: 12, row: 12 }, { kind: 'growing', soil: bed(), plant: skilled })
    w.tick(DT_MAX)
    const ripeSkill = w.cell({ col: 12, row: 12 })
    expect(ripeSkill.kind === 'ripe' && ripeSkill.plant.quality).toBeCloseTo(0.25 + EXPERT_QUALITY, 8)
    const tree = new Tree('olive', { shape: 'rect', col: 8, row: 12, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 1, { kind: 'on', daysLeft: 2 })
    w.setCell({ col: 8, row: 12 }, tree)
    w.setCell({ col: 8, row: 13 }, tree)
    ;[
      { col: 7, row: 12 },
      { col: 9, row: 12 },
      { col: 8, row: 11 },
      { col: 7, row: 13 },
      { col: 9, row: 13 },
      { col: 8, row: 14 },
    ].forEach(at => w.setCell(at, { kind: 'empty', soil: bed() }))
    const n = w.drops.length
    w.tick(DT_MAX)
    const fruit = w.drops.find((d, i) => i >= n && d.item.kind === 'fruit')
    expect(fruit !== undefined && fruit.item.kind === 'fruit' && fruit.item.quality).toBe(0)
  })
})

describe('quality.carry', () => {
  test("Grind seed quality equals the fruit's quality. Graft copies quality onto the target.", () => {
    const g = new Grinder({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    grindApply(g, { crop: 'tomato', named: true, quality: 0.62, n: 1 })
    expect(grindProduct(g, 1).quality).toBeCloseTo(0.62, 9)

    const w = new World()
    const p = new Plant('grape', false, 0.05)
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'graft', crop: 'grape', named: true, quality: 0.77, count: 1 },
    }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.click(AT)
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(p.quality).toBeCloseTo(0.77, 9)
  })
})

describe('plants.variety-roll', () => {
  const NAME =
    "At ripen an annual rolls `varietyChance` off the `variety` stream. A hit sets the plant Named and its quality to 0. A crop with no Named Variety, or a Named plant, rolls nothing. `CROSSBREED_REACH` is Chebyshev 1, same crop, the other of Plain and Named, growing or ripe."

  function ripenAt(w: World, at: { col: number; row: number }, plant: Plant): void {
    plant.maturity = 1
    plant.happiness = HAPPY_START
    w.setCell(at, { kind: 'growing', soil: bed(), plant })
    w.tick(DT_MAX)
  }

  test(NAME, () => {
    const w = new World(11)
    const near = { col: AT.col + CROSSBREED_REACH, row: AT.row }
    const far = { col: AT.col + CROSSBREED_REACH + 1, row: AT.row }

    w.setCell(near, { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(hasCrossbreed(w, AT, 'tomato', false)).toBe(true)
    expect(hasCrossbreed(w, AT, 'tomato', true)).toBe(false)
    expect(hasCrossbreed(w, AT, 'potato', false)).toBe(false)
    w.setCell(near, { kind: 'ripe', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(hasCrossbreed(w, AT, 'tomato', false)).toBe(true)
    w.setCell(near, { kind: 'dead', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(hasCrossbreed(w, AT, 'tomato', false)).toBe(false)
    w.setCell(near, { kind: 'empty', soil: bed() })
    w.setCell(far, { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(hasCrossbreed(w, AT, 'tomato', false)).toBe(false)
    w.setCell(far, { kind: 'empty', soil: bed() })

    const stream = new Rng(w.seed).stream('variety')
    const roll = (q: number) => stream.at(AT.col, AT.row, w.clock.day, Math.round(q * 10000))
    const qualities = Array.from({ length: 2000 }, (_, i) => 1 - i / 10000)
    const hitQ = qualities.find(q => roll(q) < varietyChance(q, false, 0))
    const missQ = qualities.find(q => roll(q) >= varietyChance(q, false, 0))
    if (hitQ === undefined || missQ === undefined) throw new Error('roll')

    const hit = new Plant('tomato', false, hitQ)
    expect(upgradeVariety(w, AT, hit)).toBe(true)
    expect(hit.named).toBe(true)
    expect(hit.quality).toBe(0)

    const miss = new Plant('tomato', false, missQ)
    expect(upgradeVariety(w, AT, miss)).toBe(false)
    expect(miss.named).toBe(false)
    expect(miss.quality).toBe(missQ)

    const carrot = new Plant('carrot', false, 1)
    expect(upgradeVariety(w, AT, carrot)).toBe(false)
    expect(carrot.quality).toBe(1)

    const top = new Plant('tomato', true, 1)
    expect(upgradeVariety(w, AT, top)).toBe(false)
    expect(top.named).toBe(true)
  })

  test('Familiarity with that crop is read from the World and raises the same roll: a quality that misses at 0 hits once the crop is studied to its cap.', () => {
    const w = new World(7)
    const bed = () => new Soil(SOIL_WATER_MID, 1, WEED_CHANCE)
    w.setCell(AT, { kind: 'empty', soil: bed() })
    const stream = new Rng(w.seed).stream('variety')
    const roll = (q: number) => stream.at(AT.col, AT.row, w.clock.day, Math.round(q * 10000))
    const cap = familiarityMax('tomato')
    const q = Array.from({ length: 4000 }, (_, i) => 1 - i / 10000).find(
      x => roll(x) >= varietyChance(x, false, 0) && roll(x) < varietyChance(x, false, cap),
    )
    if (q === undefined) throw new Error('roll')

    const cold = new Plant('tomato', false, q)
    expect(upgradeVariety(w, AT, cold)).toBe(false)
    expect(cold.named).toBe(false)

    w.learn('tomato', cap)
    expect(w.familiarity.tomato).toBe(cap)
    const studied = new Plant('tomato', false, q)
    expect(upgradeVariety(w, AT, studied)).toBe(true)
    expect(studied.named).toBe(true)
  })

  test('The roll runs on the ripen seam, so the ripe plot carries the new Variety and Quality 0.', () => {
    const w = new World(11)
    const stream = new Rng(w.seed).stream('variety')
    const qualities = Array.from({ length: 2000 }, (_, i) => 1 - i / 10000)
    const hitQ = qualities.find(
      q => stream.at(AT.col, AT.row, w.clock.day, Math.round(q * 10000)) < varietyChance(q, false, 0),
    )
    if (hitQ === undefined) throw new Error('roll')

    ripenAt(w, AT, new Plant('tomato', false, hitQ))
    const c = w.cell(AT)
    expect(c.kind).toBe('ripe')
    if (c.kind !== 'ripe') return
    expect(c.plant.named).toBe(true)
    expect(c.plant.quality).toBe(0)
  })
})

describe('variety.neighbour', () => {
  const NAME =
    'Named grape, apple and cherry need a Plain neighbour in Chebyshev `NEIGHBOUR_REACH`. Without one, annual `maturity` does not increase; tree `fruit` does not increase and the seam does not turn `pending` into `on`. Juvenile still grows. Water, fertilizer, happiness, stunt, death still tick.'

  test(NAME, () => {
    const w = new World()
    const lonely = new Plant('grape', true, 0)
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: lonely })
    w.tick(1)
    expect(lonely.maturity).toBe(0)

    w.setCell({ col: AT.col + NEIGHBOUR_REACH, row: AT.row }, {
      kind: 'growing',
      soil: bed(),
      plant: new Plant('grape', false, 0),
    })
    w.tick(1)
    expect(lonely.maturity).toBeGreaterThan(0)
  })

  test('A lonely plant still drinks and still loses happiness.', () => {
    const w = new World()
    const lonely = new Plant('grape', true, 0)
    w.setCell(AT, { kind: 'growing', soil: bed(0), plant: lonely })
    const before = lonely.happiness
    w.tick(1)
    expect(lonely.maturity).toBe(0)
    expect(lonely.happiness).toBeLessThan(before)
  })

  test('Hover reach is the Chebyshev block the outline walks: 25 cells from a plot, 30 from a 1x2 tree, one path.', () => {
    const w = new World()
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: new Plant('grape', true, 0) })
    const plot = w.neighbourWatch(AT)
    if (plot === undefined) throw new Error('watch')
    expect(plot.reach.length).toBe((NEIGHBOUR_REACH * 2 + 1) ** 2)
    expect(plot.tree).toBe(false)
    const plotPath = footOutline(plot.reach)
    if (plotPath === undefined) throw new Error('outline')
    expect(plotPath.d.match(/M/g)?.length).toBe(1)

    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, { kind: 'pending' })
    tree.named = true
    w.setCell(AT, tree)
    w.setCell(below, tree)
    const t = w.neighbourWatch(AT)
    if (t === undefined) throw new Error('watch')
    expect(t.reach.length).toBe((NEIGHBOUR_REACH * 2 + 1) * (NEIGHBOUR_REACH * 2 + 2))
    expect(t.tree).toBe(true)
    const treePath = footOutline(t.reach)
    if (treePath === undefined) throw new Error('outline')
    expect(treePath.d.match(/M/g)?.length).toBe(1)
  })

  test('A lone tree raises `juvenile` but not `fruit`, and the seam leaves `pending` alone.', () => {
    const w = new World()
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 0.5, 0, { kind: 'pending' })
    tree.named = true
    w.setCell(AT, tree)
    w.setCell(below, tree)
    w.tick(1)
    expect(tree.juvenile).toBeGreaterThan(0.5)

    tree.juvenile = 1
    tree.fruit = 0
    tree.yield = { kind: 'pending' }
    w.clock.t = 239.9
    const d3 = w.clock.day
    for (let i = 0; i < 20 && w.clock.day === d3; i++) w.tick(1)
    expect(tree.yield.kind).toBe('pending')
    expect(tree.fruit).toBe(0)

    const sibAt = { col: AT.col + NEIGHBOUR_REACH, row: AT.row }
    const sib = new Tree('apple', { shape: 'rect', col: sibAt.col, row: sibAt.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, {
      kind: 'pending',
    })
    w.setCell(sibAt, sib)
    w.setCell({ col: sibAt.col, row: sibAt.row + 1 }, sib)
    w.clock.t = 239.9
    const d4 = w.clock.day
    for (let i = 0; i < 20 && w.clock.day === d4; i++) w.tick(1)
    expect(tree.yield.kind).toBe('on')
  })
})
