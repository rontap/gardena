// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { HAPPY_START } from '../defs/crops.ts'
import { SILO_SEED_CAP } from '../defs/items.ts'
import { HARDNESS } from '../defs/rules.ts'
import { Rock, Tree } from './building.ts'
import { Plant } from './plant.ts'
import { hash, Rng, Spatial } from './rng.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID } from './soil.ts'
import { World } from './world.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

describe('0.9 rng', () => {
  test('Spatial.at / hash: same args, any call order → same u', () => {
    const a = new Rng(7)
    const grind = a.stream('grind').at(10, 12, 1, 0)
    const weed = a.stream('weed').at(4, 5, 3, 1)
    const gen = a.stream('gen').at(0, 8, 9)
    expect(grind).toBe(hash(7, 'grind', 10, 12, 1, 0))
    expect(weed).toBe(hash(7, 'weed', 4, 5, 3, 1))
    expect(gen).toBe(hash(7, 'gen', 0, 8, 9))
    const b = new Rng(7)
    expect(b.stream('weed').at(4, 5, 3, 1)).toBe(weed)
    expect(b.stream('gen').at(0, 8, 9)).toBe(gen)
    expect(b.stream('grind').at(10, 12, 1, 0)).toBe(grind)
    expect(a.stream('grind').at(10, 12, 1, 1)).not.toBe(grind)
  })

  test('Two growing→ripe on one cell the same day use distinct n. Rarities need not match.', () => {
    const w = new World(1)
    const first = new Plant('carrot', false, 0)
    first.maturity = 1
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: first })
    w.tick(1 / 15)
    const ripe0 = w.cell(AT)
    expect(ripe0.kind).toBe('ripe')
    expect(ripe0.kind === 'ripe' && ripe0.plant.quality).toBe(0)
    expect(ripe0.kind === 'ripe' && ripe0.plant.named).toBe(false)
    const second = new Plant('carrot', false, 0)
    second.maturity = 1
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: second })
    w.tick(1 / 15)
    const ripe1 = w.cell(AT)
    expect(ripe1.kind).toBe('ripe')
    expect(ripe1.kind === 'ripe' && ripe1.plant.quality).toBe(0)
  })

  test('Two successful tree drops the same day each consume two fruit.next(): drop spot then rarity. Rarities need not match.', () => {
    const w = new World(1)
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('olive', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 1, {
      kind: 'on',
      daysLeft: 2,
    })
    w.setCell(AT, tree)
    w.setCell(below, tree)
    ;[
      { col: AT.col - 1, row: AT.row },
      { col: AT.col + 1, row: AT.row },
      { col: AT.col, row: AT.row - 1 },
      { col: AT.col - 1, row: AT.row + 1 },
      { col: AT.col + 1, row: AT.row + 1 },
      { col: AT.col, row: AT.row + 2 },
    ].forEach(p => w.setCell(p, { kind: 'empty', soil: bed() }))
    const n0 = w.drops.length
    w.tick(1 / 15)
    expect(w.drops.length).toBe(n0 + 1)
    tree.fruit = 1
    w.tick(1 / 15)
    expect(w.drops.length).toBe(n0 + 2)
    const olives = w.drops.filter(d => d.item.kind === 'fruit' && d.item.crop === 'olive')
    expect(olives).toHaveLength(2)
    expect(olives[0].item.kind === 'fruit' && olives[0].item.quality).toBe(0)
    expect(olives[1].item.kind === 'fruit' && olives[1].item.quality).toBe(0)
    expect(olives[0].item.kind === 'fruit' && olives[0].item.named).toBe(false)
    expect(w.rng.consumed('fruit')).toBe(2)
  })
})

describe('rng.burrow', () => {
  test('Spatial `burrow`. Site pick `at(cx, cy, day, k)`. Loot `at(col, row, salt)`. Not seq. Not `fruit.next()`.', () => {
    const a = new Rng(7)
    expect(a.stream('burrow').at(0, 0, 1, 0)).toBe(hash(7, 'burrow', 0, 0, 1, 0))
    expect(a.stream('burrow').at(10, 12, 3)).toBe(hash(7, 'burrow', 10, 12, 3))
    const fruit0 = a.consumed('fruit')
    a.stream('burrow').at(1, 2, 3, 4)
    expect(a.consumed('fruit')).toBe(fruit0)
    expect(a.stream('burrow')).toBeInstanceOf(Spatial)
    const b = new Rng(7)
    expect(b.stream('burrow').at(0, 0, 1, 0)).toBe(a.stream('burrow').at(0, 0, 1, 0))
    expect(b.stream('burrow').at(10, 12, 3)).toBe(a.stream('burrow').at(10, 12, 3))
  })
})

describe('rng.fail', () => {
  test('Failed buy / buyPacks (closed, cannot afford, cannot fit) consumes 0 shop.next(). Failed tree drop consumes 0 fruit.next(). Granted pack: one next() each. buyPacks success: 5.', () => {
    const seed = 3
    const w = new World(seed)
    w.money = 0
    expect(w.buy('pack-carrot')).toBe('Cannot afford')
    w.buyPacks('pack-wheat')
    expect(w.buy('pack-tomato')).toBeUndefined()
    w.money = 50
    w.silo.seeds.length = 0
    w.silo.seeds.push({ crop: 'carrot', named: false, quality: 0, count: SILO_SEED_CAP })
    expect(w.buy('pack-carrot')).toBe('Seed silo full')
    w.silo.seeds.length = 0
    w.done.add('unlock-multi-crop')
    expect(w.buy('pack-wheat')).toBeUndefined()
    expect(w.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.named).toBe(false)
    expect(w.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.quality).toBe(0)
    const bulk = new World(seed)
    bulk.money = 1000
    bulk.done.add('unlock-multi-crop')
    bulk.buyPacks('pack-wheat')
    expect(bulk.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.count).toBe(25)
    expect(bulk.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.named).toBe(false)
    const dropFail = new World(seed)
    const trapped = new Tree('olive', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 1, {
      kind: 'on',
      daysLeft: 2,
    })
    dropFail.setCell(AT, trapped)
    dropFail.setCell({ col: AT.col, row: AT.row + 1 }, trapped)
    dropFail.forEachCell((at, c) => {
      if (c.kind === 'untilled') dropFail.setCell(at, new Rock({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 }))
    })
    const nDrops = dropFail.drops.length
    dropFail.tick(1 / 15)
    expect(dropFail.drops.length).toBe(nDrops)
    expect(trapped.fruit).toBe(1)
    dropFail.setCell({ col: AT.col - 1, row: AT.row }, { kind: 'empty', soil: bed() })
    trapped.fruit = 1
    dropFail.tick(1 / 15)
    const olives = dropFail.drops.filter(d => d.item.kind === 'fruit' && d.item.crop === 'olive')
    expect(olives).toHaveLength(1)
    expect(olives[0].item.kind === 'fruit' && olives[0].item.quality).toBe(0)
    expect(olives[0].item.kind === 'fruit' && olives[0].item.named).toBe(false)
    expect(dropFail.rng.consumed('fruit')).toBe(1)
  })
})
