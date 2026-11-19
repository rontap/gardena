// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { CROPS, HAPPY_MAX, HAPPY_START } from '../defs/crops.ts'
import {
  BULK_UP_CRAFTED_STEP,
  BULK_UP_STEP,
  COMPOST_LITERS,
  COMPOST_SECONDS,
  CONTAINERS,
  FERT_BAG_LITERS,
  SHOVELS,
  FREEZER_LARGE_SLOTS,
  CHOP_GRAFTS,
  GRASS_PACK,
  GRIND_MAX,
  GRIND_MIN,
  grindMinAt,
  NEIGHBOUR_REACH,
  SILO_SEED_CAP,
  SPEECH_S,
  SPRAY_WORK,
  STACK_MAX,
  STACK_MAX_CRAFTED,
  STILL_WATER,
  WEED_SPRAY_BAG,
} from '../defs/items.ts'
import {
  EXPERT_QUALITY,
  CROSSBREED_REACH,
  purposeMul,
  qualityMul,
  namedOptions,
  varietyChance,
  FAMILIARITY_POINT,
  familiarityMax,
} from '../defs/varieties.ts'
import { BNB_TUNING, CONTRACT_TUNING, SAT_IMPACT_FRUIT, SAT_STEP_FRUIT, saleUnits } from './feature-contracts/market.ts'
import { hasCrossbreed, pourTarget, upgradeVariety } from './feature-field/field.helpers.ts'
import { RESEARCH, SKUS } from '../defs/research.ts'
import { JAM_ROT, SKILL_IDS, SEED_BANK_QUALITY, SKILLS, TEND_WORK } from '../defs/skills.ts'
import { ANNUAL_IDS, GROWN_IDS, packSku, type AnnualId, type PlantCrop, type SkuId } from './ids.ts'
import {
  Chest,
  CHUNK,
  Freezer,
  Grinder,
  Mill,
  PAD,
  WAREHOUSE_BASE,
  PotStill,
  chunkRect,
} from './building.ts'
import { FREEZER_ROT_MUL, SUGAR_BAG, SUGAR_MILL } from '../defs/items.ts'
import { TREES, TREE_HAPPY_START, TREE_YIELD_DAYS } from '../defs/trees.ts'
import { dump, parse } from './feature-save/save.ts'
import { makeShovel, skuItem, type Hand, type Item } from './item.ts'
import { GRASS_VARIANTS, Plant, Weed } from './plant.ts'
import { ADDITIVE_BASE, Rock, Tree } from './building.ts'
import { Act, type Cmd } from './log.ts'
import { Rng } from './rng.ts'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID, WEED_FERT_PER_SEC, GRASS_CHANCE, GRASS_RAMP_START, PLANT_FERT_PER_SEC, ramped, waterBand, WEED_SPRAYED } from './soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { bare } from './plot.ts'
import { STALL_IDS } from './stall.ts'
import { statsOf } from './modifiers.ts'
import { grindAccept, grindApply, grindProduct } from './feature-machines/machine.ts'
import { footOutline } from '../view/outline.ts'
import { DT_MAX, POINTS_PER_DAY, World } from './world.ts'
import { SHELF_SKUS } from '../defs/shelf.ts'

const AT = { col: 10, row: 12 }

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
  return new Soil(water, fertilizer, WEED_CHANCE)
}

function handOf(w: World): Hand {
  return w.seats[0].hand
}

function siloCount(w: World, crop: AnnualId, named: boolean): number {
  const hit = w.silo.seeds.find(st => st.crop === crop && st.named === named)
  if (hit === undefined) return 0
  return hit.count
}

function play(seed: number, cmds: Cmd[], dt = 1 / 15): World {
  const w = new World(seed)
  for (const cmd of cmds) {
    while (w.now < cmd.t) w.tick(dt)
    w.apply(cmd)
  }
  return w
}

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

function digest(w: World) {
  const cells: string[] = []
  w.forEachCell((at, c) => {
    let s = `${at.col},${at.row}:${c.kind}`
    if (c.kind === 'growing' || c.kind === 'ripe' || c.kind === 'dead') {
      s += `:${c.plant.crop}:${c.plant.named}:${c.plant.quality}:${c.plant.maturity}`
    }
    cells.push(s)
  })
  return {
    money: w.money,
    day: w.clock.day,
    t: w.clock.t,
    hand: w.seats[0].hand,
    inventory: w.seats[0].inventory,
    cells,
    drops: w.drops.length,
    done: [...w.done].sort(),
    family: [...w.family.owned.entries()].sort(),
    stall: Object.fromEntries(STALL_IDS.map(id => [id, w.stall[id].stock])),
  }
}

describe('0.8 plants and trees', () => {
  test('vanilla saleMul 1 / 1.25 / 3 / 6; common 24, raspberry 24', () => {
    const w = new World()
    expect(statsOf('vanilla', false, 0, w.modifiers).sale).toBe(24)
    expect(statsOf('vanilla', false, 1, w.modifiers).sale).toBe(24 * 2)
    expect(statsOf('raspberry', false, 0, w.modifiers).sale).toBe(24)
  })

  test('fermentation unlocks cane; raspberry parent is advanced plants', () => {
    expect(RESEARCH['unlock-fermentation']).toMatchObject({ parent: 'unlock-preservatives', cost: 48, seconds: 60 })
    expect(SKUS['pack-sugar-cane'].unlock).toBe('unlock-fermentation')
    expect(RESEARCH['unlock-raspberry'].parent).toBe('unlock-advanced-plants')
    expect(Object.keys(RESEARCH).includes('unlock-vanilla')).toBe(false)
    expect(Object.keys(RESEARCH).includes('unlock-olive')).toBe(false)
  })

  test('vanilla, olive and the two late tools have no shop SKU: contract prizes only', () => {
    expect(Object.keys(SKUS).includes('pack-vanilla')).toBe(false)
    expect(Object.keys(SKUS).includes('pack-olive')).toBe(false)
    expect(Object.keys(SKUS).includes('buy-rotary-shovel')).toBe(false)
    expect(Object.keys(SKUS).includes('buy-diamond-pickaxe')).toBe(false)
    expect(packSku('vanilla')).toBeUndefined()
    expect(packSku('grape')).toBe('pack-grape')
  })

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

  test('tree juvenile then pending; next seam starts yield', () => {
    const w = new World()
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('olive', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, { kind: 'pending' })
    w.setCell(AT, tree)
    w.setCell(below, tree)
    expect(tree.yield.kind).toBe('pending')
    w.clock.t = 239.9
    const d0 = w.clock.day
    for (let i = 0; i < 20 && w.clock.day === d0; i++) w.tick(1)
    expect(tree.yield.kind).toBe('on')
    if (tree.yield.kind === 'on') expect(tree.yield.daysLeft).toBe(2)
  })

  test('juvenile growth does not ping', () => {
    const w = new World()
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('olive', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 0, 0, { kind: 'pending' })
    w.setCell(AT, tree)
    w.setCell(below, tree)
    let n = 0
    w.on(() => {
      n += 1
    })
    for (let i = 0; i < 30; i++) w.tick(DT_MAX)
    w.flushDirty()
    expect(n).toBe(0)
    expect(tree.juvenile).toBeGreaterThan(0)
    expect(tree.juvenile).toBeLessThan(1)
  })

  test('till grass does not bump groundRev', () => {
    const w = new World()
    w.seats[0].hand = { kind: 'hold', item: { kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0 } }
    w.setCell(AT, bare('soft', 0))
    const rev = w.groundRev
    w.seats[0].actor.x = 10.5
    w.seats[0].actor.y = 12.5
    w.click(AT)
    w.tick(0.05)
    expect(w.cell(AT).kind).toBe('empty')
    expect(w.groundRev).toBe(rev)
  })
})

describe('1.2 machines', () => {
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

  test('still water refuse', () => {
    const w = new World()
    const still = new PotStill({ shape: 'rect', col: AT.col, row: AT.row, w: 2, h: 1 })
    w.setCell(AT, still)
    w.setCell({ col: AT.col + 1, row: AT.row }, still)
    w.stills.push(still)
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 10, unitSale: 5, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'still', at: AT })
    for (let i = 0; i < 40; i++) w.tick(DT_MAX)
    expect(still.progress).toBe(0)
    expect(w.drops.some(d => d.item.kind === 'spirit')).toBe(false)
  })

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

  test('Dropping a processed good off sells it at its baked `unitSale`.', () => {
    const w = new World()
    w.seats[0].actor.x = PAD.col + 0.5
    w.seats[0].actor.y = PAD.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'spirit', spirit: 'vodka', named: false, quality: 0, count: 1, unitSale: 72, infused: false },
    }
    const before = w.money
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    expect(w.money).toBe(before + 72)
    expect(w.seats[0].hand.kind).toBe('empty')
  })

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

describe('0.9 log and rng', () => {
  test('World.now starts 0. Each tick() entry, including recap return, now += 1. dispatch stamps Cmd.t = now. Same-t cmds apply in log order. Ticks are not cmds.', () => {
    const w = new World(1)
    expect(w.now).toBe(0)
    expect(w.log).toEqual([])
    w.cheatMoney()
    w.cheatPoints()
    expect(w.log).toEqual([
      { a: Act.cheat, t: 0, p: 0, k: 'money' },
      { a: Act.cheat, t: 0, p: 0, k: 'points' },
    ])
    w.tick(1 / 15)
    expect(w.now).toBe(1)
    expect(w.log).toHaveLength(2)
    w.clock.t = 239.999
    w.tick(1)
    expect(w.seam.kind).toBe('play')
    expect(w.recaps).toHaveLength(1)
    const n = w.now
    w.tick(1 / 15)
    expect(w.now).toBe(n + 1)
    expect(w.log.every(c => c.a !== undefined)).toBe(true)
    expect(w.log).toHaveLength(2)
  })

  test('dispatch appends to World.log and sink, then apply. apply does not log. Replay is apply only. enqueue does not dispatch. Map fence run commits `world.click` per cell. Not `confirmPlace`. `confirmPlace` stays a mutator for `apply` and tests.', () => {
    const w = new World(1)
    w.apply({ a: Act.cheat, t: 0, p: 0, k: 'money' })
    expect(w.log).toEqual([])
    expect(w.money).toBe(250)
    w.cheatMoney()
    expect(w.log).toEqual([{ a: Act.cheat, t: 0, p: 0, k: 'money' }])
    expect(w.money).toBe(450)
    w.enqueue({ act: 'walk', at: AT })
    expect(w.log).toHaveLength(1)
    expect(w.seats[0].queue[0]).toEqual({ act: 'walk', at: AT })
    w.done.add('unlock-landscaping')
    w.money = 999
    w.buy('buy-fence')
    const a = { col: 4, row: 18 }
    const b = { col: 5, row: 18 }
    w.setCell(a, bare('soft', 0))
    w.setCell(b, bare('soft', 0))
    const n = w.log.length
    w.confirmPlace(a)
    expect(w.hasFence(a)).toBe(true)
    expect(w.log).toHaveLength(n)
    w.click(b)
    expect(w.hasFence(b)).toBe(true)
    expect(w.log).toHaveLength(n + 1)
    expect(w.log[n]).toEqual({ a: Act.click, t: w.now, p: 0, c: [b.col, b.row] })
  })

  test('Log is player Cmds only. Not sips, rot, weed sprout, ripen, tree drop, grass, stall ticks, research drain, walk, panel, camera, hover, lens.', () => {
    const w = new World(1)
    const p = new Plant('carrot', false, 0)
    p.maturity = 1
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    w.tick(1 / 15)
    expect(w.cell(AT).kind).toBe('ripe')
    expect(w.log).toEqual([])
    w.buy('pack-carrot')
    const house = w.houseCell()
    expect(w.log).toEqual([{ a: Act.buy, t: 1, p: 0, s: 'pack-carrot', c: [house.col, house.row] }])
  })

  test('Same seed + same Cmd[] applied at those t with dt = 1/15 → equal digest: money, clock.day, clock.t, hand, inventory, cell kinds, plant crop/rarity/maturity, drop count, done, family owned, stall stock.', () => {
    const seed = 42
    const w = new World(seed)
    for (let i = 0; i < 15; i++) w.tick(1 / 15)
    w.cheatMoney()
    w.buy('pack-carrot')
    w.armDelete()
    w.cancelPlace()
    w.sellAll()
    w.swap(0)
    const copy = play(seed, w.log)
    expect(digest(copy)).toEqual(digest(w))
  })

  test('Two Worlds, same seed, no cmds, N ticks of 1/15 → equal digest.', () => {
    const a = new World(5)
    const b = new World(5)
    for (let i = 0; i < 45; i++) {
      a.tick(1 / 15)
      b.tick(1 / 15)
    }
    expect(digest(a)).toEqual(digest(b))
  })

  test('shop.next() does not move when grow rolls. Same seed: shop-only vs plant-then-shop, first granted pack rarity matches.', () => {
    const seed = 9
    const shopOnly = new World(seed)
    expect(shopOnly.buy('pack-carrot')).toBeUndefined()
    const grown = new World(seed)
    const p = new Plant('carrot', false, 0)
    p.maturity = 1
    grown.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    grown.tick(1 / 15)
    expect(grown.buy('pack-carrot')).toBeUndefined()
    const stack = (w: World) => w.silo.seeds.find(st => st.crop === 'carrot' && !st.named)
    expect(stack(shopOnly)?.named).toBe(false)
    expect(stack(grown)?.named).toBe(false)
    expect(stack(shopOnly)?.quality).toBe(0)
    expect(stack(grown)?.quality).toBe(0)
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

  test('existing common carrot stack in the silo: buy and buyPacks merge; shop.next consumed 1 then 5', () => {
    const w = new World(1)
    w.money = 50
    expect(siloCount(w, 'carrot', false)).toBe(7)
    expect(w.buy('pack-carrot')).toBeUndefined()
    expect(siloCount(w, 'carrot', false)).toBe(12)
    const bulk = new World(1)
    bulk.money = 50
    bulk.buyPacks('pack-carrot')
    expect(siloCount(bulk, 'carrot', false)).toBe(32)
  })

  test("A bought pack is Plain at `seedBankQuality(skillTier('seed-bank'))` — quality 0 without that skill, `SEED_BANK_QUALITY` with it. Single buy and the five-pack buy both. No rarity roll. Not `clock.t`. Not money.", () => {
    const w = new World(1)
    w.clock.t = 80
    w.money = 80
    w.done.add('unlock-multi-crop')
    expect(w.buy('pack-wheat')).toBeUndefined()
    expect(w.silo.seeds.find(st => st.crop === 'wheat' && !st.named)).toEqual({
      crop: 'wheat',
      named: false,
      quality: 0,
      count: 5,
    })

    const b = new World(1)
    b.money = 400
    b.done.add('unlock-multi-crop')
    b.family.owned.set('seed-bank', 1)
    expect(b.buy('pack-wheat')).toBeUndefined()
    expect(b.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.quality).toBe(SEED_BANK_QUALITY)

    const c = new World(1)
    c.money = 400
    c.family.owned.set('seed-bank', 1)
    c.buyPacks('pack-carrot')
    expect(c.silo.seeds.find(st => st.crop === 'carrot' && !st.named)?.quality).toBeGreaterThan(0)
  })
})

describe('1.5.2', () => {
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
    hole.done.add('expand-land')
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

  test("`driving-classes` max 3, gate `unlock-vehicles`. `machinery` gated on `unlock-grinder`. Hangar-buys still not `skuPrice`. Drought ×2 on `seeds` | `utility`. `jam` max 3, `JAM_ROT`. `industrial` max 3, complete `× (1 + 0.03 × tier)`. `broker` max 3, gate `unlock-contracts`; each rank `+1` offered and `+1` active.", () => {
    expect(SKILL_IDS.includes('driving-classes')).toBe(false)
    expect(SKILLS['driving-classes'].maxTier).toBe(3)
    expect(SKILLS['driving-classes'].gate).toEqual({ kind: 'research', id: 'unlock-vehicles' })
    expect(SKILLS.machinery.gate).toEqual({ kind: 'research', id: 'unlock-grinder' })
    expect('forecast' in SKILLS).toBe(false)
    expect(SKILLS.jam.effect).toEqual({ kind: 'jam' })
    expect(JAM_ROT).toBe(0.15)
    expect(SKILLS.jam.maxTier).toBe(3)
    expect(SKILLS.industrial.maxTier).toBe(3)
    expect(SKILLS.broker.maxTier).toBe(3)
    expect(SKILLS.broker.gate).toEqual({ kind: 'research', id: 'unlock-contracts' })
    const w = new World()
    expect(w.skuPrice('buy-shovel')).toBe(SKUS['buy-shovel'].price)
    expect(w.skuPrice('buy-hangar')).toBe(SKUS['buy-hangar'].price)
    expect(w.contractSlots()).toBe(6)
    expect(w.contractCap()).toBe(3)
    w.family.owned.set('broker', 1)
    expect(w.contractSlots()).toBe(7)
    expect(w.contractCap()).toBe(4)
    w.family.owned.set('broker', 2)
    expect(w.contractSlots()).toBe(8)
    expect(w.contractCap()).toBe(5)
    w.family.owned.set('broker', 3)
    expect(w.contractSlots()).toBe(9)
    expect(w.contractCap()).toBe(6)
  })

  test("`unlock-crop-variants` parent `unlock-multi-crop`, cost 30, 60s, `effect` `feature`. Ladder effects die: shop packs Plain quality 0 with or without it; ripen does not roll; silo does not hide columns. `buy-research-station` unlock and show that row.", () => {
    expect(RESEARCH['unlock-crop-variants']).toMatchObject({
      path: 'unlock-multi-crop',
      parent: 'unlock-multi-crop',
      cost: 30,
      seconds: 60,
      effect: { kind: 'feature' },
    })
    expect(SKUS['buy-compost-box']).toMatchObject({ unlock: 'start', price: 8 })
    expect(SKUS['buy-sensor-fert'].need).toEqual([])
    const locked = new World(1)
    locked.done.add('unlock-multi-crop')
    expect(locked.buy('pack-wheat')).toBeUndefined()
    expect(locked.silo.seeds.find(st => st.crop === 'wheat' && !st.named)?.named).toBe(false)
    const p = new Plant('carrot', false, 0)
    p.maturity = 1
    p.happiness = HAPPY_MAX
    locked.setCell(AT, { kind: 'growing', soil: bed(), plant: p })
    locked.tick(1 / 15)
    const ripe = locked.cell(AT)
    expect(ripe.kind === 'ripe' && ripe.plant.named).toBe(false)
    expect(ripe.kind === 'ripe' && ripe.plant.quality).toBeCloseTo(0.25, 8)
  })

  test('jam rank N: fruit with freshness < 0.5 rots 15% × N slower. Ripe plant and picked fruit. Freezer skips.', () => {
    const w = new World(1)
    w.family.owned.set('jam', 2)
    const fruit: Extract<Item, { kind: 'fruit' }> = {
      kind: 'fruit',
      crop: 'carrot',
      named: false, quality: 0,
      count: 1,
      unitSale: 4,
      freshness: 0.4,
      cut: false,
    }
    w.seats[0].hand = { kind: 'hold', item: fruit }
    const rot = statsOf('carrot', false, 0, w.modifiers).rotSeconds
    w.tick(DT_MAX)
    expect(fruit.freshness).toBeCloseTo(0.4 - DT_MAX / (rot * (1 + 0.15 * 2)), 8)
  })

  test('inventory.containers', () => {
    expect(CONTAINERS.bucket.capacityLiters).toBe(5)
    expect(CONTAINERS['large-bucket'].capacityLiters).toBe(10)
    expect(FERT_BAG_LITERS).toBe(7)
    expect(SKUS['buy-fertilizer'].price).toBe(18)
    expect(COMPOST_LITERS).toBe(5)
    expect(SHOVELS.shovel.uses).toBe(60)
    expect(SHOVELS['better-shovel'].uses).toBe(120)
    expect(WEED_SPRAY_BAG).toBe(30)
    expect(SKUS['buy-weed-spray'].price).toBe(16)
    expect(COMPOST_SECONDS).toBe(90)
    expect(PLANT_FERT_PER_SEC).toBe(0.000875)
    expect(WEED_FERT_PER_SEC).toBeCloseTo((1 / 240) * 0.6 * 0.9, 12)
  })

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

  test('`Seat.stride`. Not driver, `presence === \'in\'`, not recap: if `stride !== {0,0}` clear queue+work, `actor += dir * walkSpeed() * dt`, diagonal normalized. Surfaces not. Ignored while driver. Not in Save. `Act.stride` logged; integrate not.', () => {
    const w = new World(1)
    const x0 = w.seats[0].actor.x
    const y0 = w.seats[0].actor.y
    w.stride(1, 0)
    expect(w.log.some(c => c.a === Act.stride)).toBe(true)
    w.tick(DT_MAX)
    expect(w.seats[0].actor.x).toBeCloseTo(x0 + w.walkSpeed() * DT_MAX, 8)
    expect(w.seats[0].actor.y).toBe(y0)
    const s = dump(w)
    expect('stride' in s.seats[0]).toBe(false)
    w.stride(1, 1)
    const x1 = w.seats[0].actor.x
    const y1 = w.seats[0].actor.y
    w.tick(DT_MAX)
    const step = (w.walkSpeed() * DT_MAX) / Math.hypot(1, 1)
    expect(w.seats[0].actor.x).toBeCloseTo(x1 + step, 8)
    expect(w.seats[0].actor.y).toBeCloseTo(y1 + step, 8)
  })

  test('`STILL_WATER` 5. Start still requires full pull.', () => {
    expect(STILL_WATER).toBe(5)
  })

  test('trees.yield', () => {
    expect(TREES.apricot).toMatchObject({ juvenileSeconds: 192, fruitSeconds: 175 })
    expect(TREES.apple).toMatchObject({ juvenileSeconds: 240, fruitSeconds: 275 })
    expect(TREES.cherry).toMatchObject({ juvenileSeconds: 336, fruitSeconds: 135 })
    expect(TREES.olive).toMatchObject({ juvenileSeconds: 384, fruitSeconds: 235 })
    expect(CROPS.apricot.sale).toBe(5)
    expect(CROPS.apple.sale).toBe(8)
    expect(CROPS.cherry.sale).toBe(4)
    expect(CROPS.olive.sale).toBe(10)
    expect(TREE_YIELD_DAYS).toBe(2)
    const w = new World()
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('olive', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, { kind: 'pending' })
    w.setCell(AT, tree)
    w.setCell(below, tree)
    w.clock.t = 239.9
    const d1 = w.clock.day
    for (let i = 0; i < 20 && w.clock.day === d1; i++) w.tick(DT_MAX)
    expect(tree.yield).toEqual({ kind: 'on', daysLeft: TREE_YIELD_DAYS })
    expect(tree.juvenile).toBe(1)
    tree.fruit = 0
    w.tick(DT_MAX)
    expect(tree.fruit).toBeCloseTo(DT_MAX / (TREES.olive.fruitSeconds / (2.75 + tree.happiness * 0.5)), 8)
    tree.yield = { kind: 'on', daysLeft: 1 }
    tree.tended = true
    w.clock.t = 239.9
    const d2 = w.clock.day
    for (let i = 0; i < 20 && w.clock.day === d2; i++) w.tick(DT_MAX)
    expect(tree.tended).toBe(false)
    expect(tree.yield).toEqual({ kind: 'off', chance: -0.25 + tree.happiness * 0.1 })
    tree.fruit = 0
    w.tick(DT_MAX)
    expect(tree.fruit).toBeCloseTo(DT_MAX / (TREES.olive.fruitSeconds / (0.25 + tree.happiness * 0.5)), 8)
    expect(tree.juvenile).toBe(1)
    tree.soil.starve(tree.soil.fertilizer)
    tree.happiness = 0
    tree.yield = { kind: 'on', daysLeft: 2 }
    tree.fruit = 0
    w.tick(DT_MAX)
    expect(tree.fruit).toBeCloseTo(DT_MAX / (TREES.olive.fruitSeconds / 2.75), 8)
    expect(tree.happiness).toBe(0)
    tree.soil.feed(TREE_FERT_MAX)
    tree.happiness = 1
    tree.fruit = 0
    w.tick(DT_MAX)
    expect(tree.fruit).toBeCloseTo(DT_MAX / (TREES.olive.fruitSeconds / 3.25), 8)
  })

  test('Tend once per off-season: player owns `tending`, empty hand, `cell.kind === \'tree\'`, `juvenile >= 1`, `yield.kind === \'off\'`, `Tree.tended === false`. Either cell of the 1×2. Work `TEND_WORK`. Then `chance += 0.15`, `tended = true`. No cap. Seam `on` → `off`: `tended = false`, then `chance = -0.2`. Not pending. Not `{ on }`. Not juvenile. Prompt **Tend**. Witness `Tree.tended`.', () => {
    const w = new World()
    w.family.owned.set('tending', 1)
    const below = { col: AT.col, row: AT.row + 1 }
    const tree = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 1, 0, { kind: 'off', chance: 0 })
    w.setCell(AT, tree)
    w.setCell(below, tree)
    expect(tree.tended).toBe(false)
    w.seats[0].hand = { kind: 'empty' }
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    expect(w.canTend(AT)).toBe(true)
    expect(w.canTend(below)).toBe(true)
    w.enqueue({ act: 'tend', at: AT })
    for (let i = 0; i < Math.ceil(TEND_WORK / DT_MAX) + 2; i++) w.tick(DT_MAX)
    expect(tree.tended).toBe(true)
    expect(tree.yield).toEqual({ kind: 'off', chance: 0.15 })
    expect(w.canTend(AT)).toBe(false)
    tree.yield = { kind: 'pending' }
    expect(w.canTend(AT)).toBe(false)
    tree.yield = { kind: 'on', daysLeft: 2 }
    expect(w.canTend(AT)).toBe(false)
    tree.juvenile = 0.5
    tree.yield = { kind: 'off', chance: 0 }
    tree.tended = false
    expect(w.canTend(AT)).toBe(false)
    const saved = dump(w)
    const cell = saved.chunks[0].cells[AT.row][AT.col]
    expect(cell.kind === 'tree' && cell.tended).toBe(false)
    tree.juvenile = 1
    tree.tended = true
    const round = parse(JSON.stringify(dump(w)))
    expect(round.ok).toBe(true)
    if (round.ok) {
      const loaded = round.world.cell(AT)
      expect(loaded.kind === 'tree' && loaded.tended).toBe(true)
    }
  })
})

describe('1.8 permits and points', () => {
  test('Expansion permits come from three researches, `inherit-land` II and contract prizes. Each expansion spends one.', () => {
    const w = new World(1)
    expect(w.expandSlots()).toBe(0)
    expect(w.expandLeft()).toBe(0)
    w.done.add('unlock-expand')
    expect(w.expandSlots()).toBe(1)
    w.done.add('expand-land')
    w.done.add('eminent-domain')
    expect(w.expandSlots()).toBe(3)
    w.family.owned.set('inherit-land', 2)
    expect(w.expandSlots()).toBe(5)
    w.prizeSlots = 2
    expect(w.expandSlots()).toBe(7)
    w.purchases = 7
    expect(w.expandLeft()).toBe(0)
  })

  test('`expand` is refused once the permits run out, whatever the money says.', () => {
    const w = new World(1)
    w.done.add('unlock-expand')
    w.money = 99999
    w.expand({ cx: 1, cy: 0 })
    expect(w.owned).toHaveLength(2)
    expect(w.expandLeft()).toBe(0)
    w.expand({ cx: 0, cy: 1 })
    expect(w.owned).toHaveLength(2)
    w.done.add('expand-land')
    w.expand({ cx: 0, cy: 1 })
    expect(w.owned).toHaveLength(3)
  })

  test('`inherit-land` is gated on `unlock-expand`, max 3.', () => {
    expect(SKILL_IDS.includes('inherit-land')).toBe(true)
    expect(SKILLS['inherit-land'].maxTier).toBe(3)
    expect(SKILLS['inherit-land'].gate).toEqual({ kind: 'research', id: 'unlock-expand' })
  })

  test('Reaching `familiarityMax` grants `FAMILIARITY_POINT` once per grown crop. There are 16.', () => {
    const w = new World(1)
    w.learn('tomato', familiarityMax('tomato') - 1)
    expect(w.points).toBe(0)
    w.learn('tomato', 1)
    expect(w.familiarity.tomato).toBe(familiarityMax('tomato'))
    expect(w.points).toBe(FAMILIARITY_POINT)
    w.learn('tomato', 1)
    expect(w.points).toBe(FAMILIARITY_POINT)
    GROWN_IDS.forEach(c => w.learn(c, familiarityMax(c)))
    expect(GROWN_IDS).toHaveLength(16)
    expect(w.points).toBe(16 * FAMILIARITY_POINT)
  })

  test('Skill points are one shared bank. `POINTS_PER_DAY` is 1.', () => {
    const w = new World(1)
    expect(w.points).toBe(0)
    w.grantPoints(POINTS_PER_DAY)
    expect(w.points).toBe(1)
    w.pickSkill('boots')
    expect(w.points).toBe(0)
    expect(w.family.owned.get('boots')).toBe(1)
    const before = w.family.owned.size
    w.pickSkill('saleswoman')
    expect(w.family.owned.size).toBe(before)
  })

  test('The large freezer is not for sale: it opens only while a contract prize is banked, and placing it spends the stock.', () => {
    const w = new World(1)
    expect(SKUS['buy-freezer-large'].need).toBe('prize')
    expect(w.skuShown('buy-freezer-large')).toBe(false)
    expect(w.skuOpen('buy-freezer-large')).toBe(false)
    w.prizeFreezers = 1
    expect(w.skuShown('buy-freezer-large')).toBe(true)
    expect(w.skuOpen('buy-freezer-large')).toBe(true)
    const at = { col: 10, row: 12 }
    w.buy('buy-freezer-large')
    w.confirmPlace(at)
    const cell = w.cell(at)
    expect(cell.kind).toBe('freezer')
    if (cell.kind !== 'freezer') return
    expect(cell.slots).toHaveLength(FREEZER_LARGE_SLOTS)
    expect(w.prizeFreezers).toBe(0)
    expect(w.skuShown('buy-freezer-large')).toBe(false)
  })
})

describe('1.9 stacks', () => {
  function ripeAt(w: World, at: { col: number; row: number }, crop: PlantCrop, named = false): void {
    w.setCell(at, { kind: 'ripe', soil: bed(), plant: new Plant(crop, named, 0) })
  }

  function pickAt(w: World, at: { col: number; row: number }): void {
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 0.5
    w.enqueue({ act: 'harvest', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
  }

  test('Hand merges same-kind only. Fruit picks onto the held stack up to `STACK_MAX`.', () => {
    const w = new World(1)
    w.seats[0].hand = { kind: 'empty' }
    for (let i = 0; i < STACK_MAX; i++) {
      const at = { col: 10 + i, row: 12 }
      ripeAt(w, at, 'carrot', false)
      pickAt(w, at)
    }
    const hand = handOf(w)
    expect(hand.kind === 'hold' && hand.item.kind === 'fruit' && hand.item.count).toBe(STACK_MAX)
  })

  test('A full hand refuses the merge, keeps the crop on the plant, and says so.', () => {
    const w = new World(1)
    const at = { col: 10, row: 12 }
    ripeAt(w, at, 'carrot', false)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: STACK_MAX, unitSale: 4, freshness: 1, cut: false },
    }
    expect(w.prompt(at)).toEqual({ kind: 'blocked', text: 'My hand is full!' })
    pickAt(w, at)
    expect(w.cell(at).kind).toBe('ripe')
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind === 'fruit' && hand.item.count).toBe(STACK_MAX)
  })

  test('Clicking a ripe plot with a full hand speaks `HAND_FULL`, not the wrong-tool line.', () => {
    const w = new World(1)
    const at = { col: 10, row: 12 }
    ripeAt(w, at, 'carrot', false)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: STACK_MAX, unitSale: 4, freshness: 1, cut: false },
    }
    w.click(at)
    expect(w.speech).toEqual({ kind: 'say', text: 'My hand is full!', left: SPEECH_S })
    expect(w.seats[0].queue).toHaveLength(0)
  })

  test('A different crop or rarity does not merge; the plant keeps its fruit.', () => {
    const w = new World(1)
    const at = { col: 10, row: 12 }
    ripeAt(w, at, 'carrot', false)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false },
    }
    pickAt(w, at)
    expect(w.cell(at).kind).toBe('ripe')
    ripeAt(w, at, 'potato')
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: true, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false },
    }
    pickAt(w, at)
    expect(w.cell(at).kind).toBe('ripe')
  })

  test('Bottled and jarred goods cap at `STACK_MAX_CRAFTED`.', () => {
    const w = new World(1)
    expect(w.stackMax({ kind: 'jam', crop: 'apricot', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(STACK_MAX_CRAFTED)
    expect(w.stackMax({ kind: 'cask', cask: 'wine', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(STACK_MAX_CRAFTED)
    expect(w.stackMax({ kind: 'spirit', spirit: 'vodka', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(STACK_MAX_CRAFTED)
    expect(w.stackMax({ kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 1, unitSale: 1, freshness: 1, cut: false })).toBe(STACK_MAX)
    expect(w.stackMax({ kind: 'weed', count: 1 })).toBe(STACK_MAX)
  })

  test('`bulk-up` adds `BULK_UP_STEP` per rank, `BULK_UP_CRAFTED_STEP` for bottled and jarred goods. Player skill, three ranks, no gate.', () => {
    const w = new World(1)
    expect(SKILLS['bulk-up'].maxTier).toBe(3)
    expect(SKILLS['bulk-up'].gate).toEqual({ kind: 'none' })
    expect(SKILL_IDS.includes('bulk-up')).toBe(true)
    w.family.owned.set('bulk-up', 2)
    expect(w.stackMax({ kind: 'weed', count: 1 })).toBe(STACK_MAX + 2 * BULK_UP_STEP)
    expect(w.stackMax({ kind: 'jam', crop: 'apricot', named: false, quality: 0, count: 1, unitSale: 1, infused: false })).toBe(STACK_MAX_CRAFTED + 2 * BULK_UP_CRAFTED_STEP)
  })

  test('Pick up merges what fits and leaves the remainder on the ground.', () => {
    const w = new World(1)
    const at = { col: 10, row: 12 }
    w.setCell(at, { kind: 'empty', soil: bed() })
    w.drops.push({
      at,
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 8, unitSale: 4, freshness: 1, cut: false },
    })
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 5, unitSale: 4, freshness: 1, cut: false },
    }
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 0.5
    w.enqueue({ act: 'pickup', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind === 'fruit' && hand.item.count).toBe(STACK_MAX)
    const left = w.drops.filter(d => d.at.col === at.col && d.at.row === at.row)
    expect(left).toHaveLength(1)
    expect(left[0].item.kind === 'fruit' && left[0].item.count).toBe(13 - STACK_MAX)
  })

  test('Pick up of an item that does not stack still swaps hand and ground.', () => {
    const w = new World(1)
    const at = { col: 10, row: 12 }
    w.setCell(at, { kind: 'empty', soil: bed() })
    w.drops.push({ at, item: { kind: 'tree-seed', tree: 'apple', named: false, quality: 0 } })
    w.seats[0].hand = { kind: 'hold', item: makeShovel('shovel') }
    w.seats[0].actor.x = at.col + 0.5
    w.seats[0].actor.y = at.row + 0.5
    w.enqueue({ act: 'pickup', at })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    const hand = w.seats[0].hand
    expect(hand.kind === 'hold' && hand.item.kind).toBe('tree-seed')
    const left = w.drops.filter(d => d.at.col === at.col && d.at.row === at.row)
    expect(left).toHaveLength(1)
    expect(left[0].item.kind).toBe('shovel')
  })

  test('Boxes are gone: no `buy-box` SKU, no `unlock-large-box` research, no box in the almanac.', () => {
    expect(Object.keys(SKUS).includes('buy-box')).toBe(false)
    expect(Object.keys(SKUS).includes('buy-box-large')).toBe(false)
    expect(Object.keys(RESEARCH).includes('unlock-large-box')).toBe(false)
    expect(SHELF_SKUS.includes('buy-box' as SkuId)).toBe(false)
  })
})

describe('variety.stack', () => {
  test('Different variety never merges. Same variety at different quality merges and averages quality, weighted by count — by liters for sugar.', () => {
    const w = new World(1)
    w.seats[0].inventory[0] = { kind: 'hold', item: { kind: 'seeds', crop: 'potato', named: false, quality: 0, count: 2 } }
    w.seats[0].inventory[1] = { kind: 'hold', item: { kind: 'seeds', crop: 'potato', named: true, quality: 0, count: 3 } }
    w.compactInventory()
    expect(w.seats[0].inventory.filter(s => s.kind === 'hold' && s.item.kind === 'seeds')).toHaveLength(2)
    w.seats[0].inventory[0] = { kind: 'hold', item: { kind: 'seeds', crop: 'potato', named: true, quality: 0, count: 2 } }
    w.seats[0].inventory[1] = { kind: 'hold', item: { kind: 'seeds', crop: 'potato', named: true, quality: 1, count: 2 } }
    w.compactInventory()
    const merged = w.seats[0].inventory[0]
    expect(merged.kind === 'hold' && merged.item.kind === 'seeds' && merged.item.count).toBe(4)
    expect(merged.kind === 'hold' && merged.item.kind === 'seeds' && merged.item.quality).toBe(0.5)
    w.seats[0].inventory[0] = {
      kind: 'hold',
      item: { kind: 'sugar', liters: 1, capacityLiters: 2, unitSale: 5, quality: 0 },
    }
    w.seats[0].inventory[1] = {
      kind: 'hold',
      item: { kind: 'sugar', liters: 1, capacityLiters: 2, unitSale: 5, quality: 1 },
    }
    w.compactInventory()
    const sugar = w.seats[0].inventory[0]
    expect(sugar.kind === 'hold' && sugar.item.kind === 'sugar' && sugar.item.liters).toBe(2)
    expect(sugar.kind === 'hold' && sugar.item.kind === 'sugar' && sugar.item.quality).toBe(0.5)
  })
})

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

describe('market.quality', () => {
  test('market.quality', () => {
    const w = new World(1)
    w.seats[0].actor.x = PAD.col + 0.5
    w.seats[0].actor.y = PAD.row + 0.5
    w.seats[0].hand = {
      kind: 'hold',
      item: {
        kind: 'fruit',
        crop: 'potato',
        named: true,
        quality: 0,
        count: 2,
        unitSale: 5,
        freshness: 1,
        cut: false,
      },
    }
    const before = w.money
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    const unit = qualityMul(0) * purposeMul('potato', true, 'produce') * CROPS.potato.sale
    const paid = saleUnits(0, 2, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.named, unit, 0).paid
    expect(w.money).toBeCloseTo(before + paid, 9)
  })
})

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

  test('A Named plant cannot be grafted over.', () => {
    const w = new World()
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: new Plant('grape', true, 0) })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'graft', crop: 'grape', named: true, quality: 0.5, count: 1 } }
    expect(w.canGraft(AT)).toBe(false)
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

  test('Out of reach, a Named sibling, a ripe plant and a starving one are not neighbours.', () => {
    const w = new World()
    const lonely = new Plant('grape', true, 0)
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: lonely })
    w.setCell({ col: AT.col + NEIGHBOUR_REACH + 1, row: AT.row }, {
      kind: 'growing',
      soil: bed(),
      plant: new Plant('grape', false, 0),
    })
    w.tick(1)
    expect(lonely.maturity).toBe(0)

    const near = { col: AT.col + 1, row: AT.row }
    w.setCell(near, { kind: 'growing', soil: bed(), plant: new Plant('grape', true, 0) })
    w.tick(1)
    expect(lonely.maturity).toBe(0)

    w.setCell(near, { kind: 'ripe', soil: bed(), plant: new Plant('grape', false, 0) })
    w.tick(1)
    expect(lonely.maturity).toBe(0)

    w.setCell(near, { kind: 'growing', soil: bed(0), plant: new Plant('grape', false, 0) })
    w.tick(1)
    expect(lonely.maturity).toBe(0)

    w.setCell(near, { kind: 'growing', soil: bed(), plant: new Plant('grape', false, 0) })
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

  test('No watch on a Named crop that needs no neighbour, nor on a juvenile or trunk tree.', () => {
    const w = new World()
    w.setCell(AT, { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(w.neighbourWatch(AT)).toBeUndefined()

    const below = { col: AT.col, row: AT.row + 1 }
    const sapling = new Tree('apple', { shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 }, makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE), HAPPY_START, 0.5, 0, { kind: 'pending' })
    sapling.named = true
    w.setCell(AT, sapling)
    w.setCell(below, sapling)
    expect(w.neighbourWatch(AT)).toBeUndefined()
    sapling.juvenile = 1
    sapling.trunk = true
    expect(w.neighbourWatch(AT)).toBeUndefined()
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
  test('Lavender has its best water level below the plot middle; every other crop has it at the middle. A level that suits carrot drowns lavender, and the bucket stops sooner.', () => {
    const w = new World(1)
    const lav = statsOf('lavender', false, 0, w.modifiers)
    const car = statsOf('carrot', false, 0, w.modifiers)
    expect(CROPS.lavender.waterMidMul).toBeLessThan(1)
    expect(GROWN_IDS.filter(c => c !== 'lavender').every(c => CROPS[c].waterMidMul === 1)).toBe(true)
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
