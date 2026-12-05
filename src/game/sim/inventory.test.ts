// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import {
  BULK_UP_CRAFTED_STEP,
  BULK_UP_STEP,
  COMPOST_LITERS,
  COMPOST_SECONDS,
  CONTAINERS,
  FERT_BAG_LITERS,
  GRASS_PACK,
  SHOVELS,
  SILO_H,
  SILO_SEED_CAP,
  SILO_W,
  SPEECH_S,
  STACK_MAX,
  STACK_MAX_CRAFTED,
  SUGAR_BAG,
  WEED_SPRAY_BAG,
} from '../defs/items.ts'
import { SKUS } from '../defs/research.ts'
import { SEED_BANK_QUALITY, SKILL_IDS, SKILLS } from '../defs/skills.ts'
import { SHELF_SKUS } from '../defs/shelf.ts'
import { ADDITIVE_BAG, SiloSeed, SiloSpray } from './building.ts'
import { packSku, type AnnualId, type PlantCrop, type SkuId } from './ids.ts'
import { makeShovel, skuItem, type Hand, type Item } from './item.ts'
import { Act } from './log.ts'
import { Plant } from './plant.ts'
import { HARDNESS } from '../defs/rules.ts'
import { PLANT_FERT_PER_SEC, Soil, SOIL_WATER_MID, WEED_FERT_PER_SEC } from './soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { DT_MAX, World } from './world.ts'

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


describe('inventory.silo-buy', () => {
  test("Seed silo Buy row click `buy(packSku)`, Ctrl+click `buyPacks(packSku)`. Packs Plain quality 0. No pack: no Buy. `pack-chilli` after `unlock-infusion`. `pack-grass` after `unlock-landscaping`, `GRASS_PACK`, `{ kind: 'seeds'; crop: 'grass'; named: false; quality: 0 }`.", () => {
    expect(packSku('vanilla')).toBeUndefined()
    expect(packSku('carrot')).toBe('pack-carrot')
    const sku: SkuId = 'pack-carrot'
    const w = new World(1)
    w.money = 0
    expect(w.buy(sku)).toBe('Cannot afford')
    w.buyPacks(sku)
    expect(siloCount(w, 'carrot', false)).toBe(7)
    w.money = 50
    expect(w.buy(sku)).toBeUndefined()
    expect(siloCount(w, 'carrot', false)).toBe(12)
    const bulk = new World(1)
    bulk.money = 50
    bulk.buyPacks(sku)
    expect(siloCount(bulk, 'carrot', false)).toBe(32)
    const full = new World(1)
    full.money = 50
    full.silo.seeds.length = 0
    full.silo.seeds.push({ crop: 'carrot', named: false, quality: 0, count: SILO_SEED_CAP })
    expect(full.buy(sku)).toBe('Seed silo full')
    full.buyPacks(sku)
    expect(siloCount(full, 'carrot', false)).toBe(SILO_SEED_CAP)

    expect(SKUS['pack-chilli']).toMatchObject({ unlock: 'unlock-infusion', show: 'unlock-infusion' })
    const chilli = new World(1)
    chilli.money = 50
    expect(chilli.buy('pack-chilli')).toBeUndefined()
    expect(siloCount(chilli, 'chilli', false)).toBe(0)
    chilli.done.add('unlock-infusion')
    expect(chilli.buy('pack-chilli')).toBeUndefined()
    expect(siloCount(chilli, 'chilli', false)).toBe(5)

    expect(skuItem('pack-grass')).toEqual({ kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK })
    const grass = new World(1)
    grass.money = 50
    expect(grass.buy('pack-grass')).toBeUndefined()
    expect(siloCount(grass, 'grass', false)).toBe(0)
    grass.done.add('unlock-landscaping')
    expect(grass.buy('pack-grass')).toBeUndefined()
    const st = grass.silo.seeds.find(s => s.crop === 'grass' && !s.named)
    expect(st).toEqual({ crop: 'grass', named: false, quality: 0, count: GRASS_PACK })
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

describe('inventory.restock', () => {
  const SILO = { col: AT.col, row: AT.row }

  function seedSilo(w: World): SiloSeed {
    const made = new SiloSeed({ shape: 'rect', col: SILO.col, row: SILO.row, w: SILO_W, h: SILO_H })
    w.setCell(SILO, made)
    return made
  }

  test('On, a take buys whole packs back to the level held, stops when money runs out, and leaves a named Variety alone.', () => {
    const w = new World(1)
    const silo = seedSilo(w)
    w.money = 100
    silo.put('carrot', false, 0, 7)
    w.takeSilo(SILO, 'carrot', false)
    expect(silo.baseCount('carrot')).toBe(0)
    expect(w.money).toBe(100)

    w.setRestock(SILO, true)
    expect(silo.restock).toBe(true)
    silo.put('carrot', false, 0, 7)
    const price = w.skuPrice('pack-carrot')
    w.takeSilo(SILO, 'carrot', false)
    expect(silo.baseCount('carrot')).toBe(10)
    expect(w.money).toBe(100 - 2 * price)

    silo.put('potato', true, 0, 5)
    const before = w.money
    w.takeSilo(SILO, 'potato', true)
    expect(silo.seeds.filter(st => st.named)).toHaveLength(0)
    expect(w.money).toBe(before)

    w.money = 0
    silo.put('carrot', false, 0, 5)
    w.takeSilo(SILO, 'carrot', false)
    expect(w.money).toBe(0)
    expect(silo.baseCount('carrot')).toBe(0)
  })

  test('Additive silo rows restock a bag at a time; compost has no sku to buy.', () => {
    const w = new World(1)
    const made = new SiloSpray({ shape: 'rect', col: SILO.col, row: SILO.row, w: SILO_W, h: SILO_H })
    w.setCell(SILO, made)
    w.money = 500
    w.setRestock(SILO, true)
    expect(made.restock).toBe(true)

    made.putAdditive('fertilizer', ADDITIVE_BAG.fertilizer * 2)
    const held = made.litersOf('fertilizer')
    const price = w.skuPrice('buy-fertilizer')
    w.takeAdditive(SILO, 'fertilizer')
    expect(made.litersOf('fertilizer')).toBe(held)
    expect(w.money).toBe(500 - price)

    made.putAdditive('compost', ADDITIVE_BAG.compost)
    const paid = w.money
    w.takeAdditive(SILO, 'compost')
    expect(w.money).toBe(paid)
    expect(made.litersOf('compost')).toBe(0)
  })
})

describe('inventory.swap', () => {
  const SILO = { col: AT.col, row: AT.row }

  function held(w: World): Item {
    const h = w.seats[0].hand
    if (h.kind !== 'hold') throw new Error('hand')
    return h.item
  }

  function seedSilo(w: World): SiloSeed {
    const made = new SiloSeed({ shape: 'rect', col: SILO.col, row: SILO.row, w: SILO_W, h: SILO_H })
    w.setCell(SILO, made)
    w.seats[0].hand = { kind: 'empty' }
    return made
  }

  function spraySilo(w: World): SiloSpray {
    const made = new SiloSpray({ shape: 'rect', col: SILO.col, row: SILO.row, w: SILO_W, h: SILO_H })
    w.setCell(SILO, made)
    w.seats[0].hand = { kind: 'empty' }
    return made
  }

  test('Taking the row already in hand joins it: the counts add, quality averages by count, and the row goes.', () => {
    const w = new World(1)
    const silo = seedSilo(w)
    const dropped = w.drops.length
    silo.put('carrot', false, 0, 4)
    w.takeSilo(SILO, 'carrot', false)
    silo.put('carrot', false, 1, 4)
    w.takeSilo(SILO, 'carrot', false)
    const it = held(w)
    expect(it.kind === 'seeds' && it.count).toBe(8)
    expect(it.kind === 'seeds' && it.quality).toBe(0.5)
    expect(silo.baseCount('carrot')).toBe(0)
    expect(w.drops).toHaveLength(dropped)
  })

  test('Taking a different row puts the held seeds back in that store instead of on the ground.', () => {
    const w = new World(1)
    const silo = seedSilo(w)
    const dropped = w.drops.length
    silo.put('carrot', false, 0, 4)
    silo.put('potato', false, 0, 3)
    w.takeSilo(SILO, 'carrot', false)
    w.takeSilo(SILO, 'potato', false)
    const it = held(w)
    expect(it.kind === 'seeds' && it.crop).toBe('potato')
    expect(it.kind === 'seeds' && it.count).toBe(3)
    expect(silo.baseCount('carrot')).toBe(4)
    expect(w.drops).toHaveLength(dropped)
  })

  test('An item the store has no room for still goes on the ground.', () => {
    const w = new World(1)
    const silo = seedSilo(w)
    const dropped = w.drops.length
    silo.put('carrot', false, 0, silo.cap - 1)
    w.setCell({ col: AT.col + 3, row: AT.row }, { kind: 'empty', soil: bed() })
    w.seats[0].actor.x = AT.col + 3.5
    w.seats[0].actor.y = AT.row + 0.5
    w.seats[0].hand = { kind: 'hold', item: { kind: 'seeds', crop: 'potato', named: false, quality: 0, count: 4 } }
    w.takeSilo(SILO, 'carrot', false)
    expect(w.drops).toHaveLength(dropped + 1)
    const spill = w.drops[dropped].item
    expect(spill.kind === 'seeds' && spill.count).toBe(3)
    expect(silo.baseCount('potato')).toBe(1)
  })

  test('An Additive store row already in hand tops the bag up to its capacity and no further.', () => {
    const w = new World(1)
    const store = spraySilo(w)
    store.putAdditive('fertilizer', ADDITIVE_BAG.fertilizer * 2)
    w.takeAdditive(SILO, 'fertilizer')
    const first = held(w)
    expect(first.kind === 'fertilizer' && first.liters).toBe(ADDITIVE_BAG.fertilizer)
    w.takeAdditive(SILO, 'fertilizer')
    const again = held(w)
    expect(again.kind === 'fertilizer' && again.liters).toBe(ADDITIVE_BAG.fertilizer)
    expect(store.litersOf('fertilizer')).toBe(ADDITIVE_BAG.fertilizer)
    if (again.kind === 'fertilizer') again.liters = 2
    w.takeAdditive(SILO, 'fertilizer')
    const topped = held(w)
    expect(topped.kind === 'fertilizer' && topped.liters).toBe(ADDITIVE_BAG.fertilizer)
    expect(store.litersOf('fertilizer')).toBe(2)
  })

  test('A different Additive store row swaps: the held bag pours back in and the new one comes out.', () => {
    const w = new World(1)
    const store = spraySilo(w)
    const dropped = w.drops.length
    store.putAdditive('fertilizer', ADDITIVE_BAG.fertilizer)
    store.putAdditive('weed-spray', ADDITIVE_BAG['weed-spray'])
    w.takeAdditive(SILO, 'fertilizer')
    w.takeAdditive(SILO, 'weed-spray')
    expect(held(w).kind).toBe('weed-spray')
    expect(store.litersOf('fertilizer')).toBe(ADDITIVE_BAG.fertilizer)
    expect(store.litersOf('weed-spray')).toBe(0)
    expect(w.drops).toHaveLength(dropped)
  })

  test('Sugar in hand tops up from the bin and averages unit sale and quality by liters.', () => {
    const w = new World(1)
    const store = spraySilo(w)
    store.putSugar(SUGAR_BAG, 4, 0)
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'sugar', liters: SUGAR_BAG / 2, capacityLiters: SUGAR_BAG, unitSale: 8, quality: 1 },
    }
    w.takeSugar(SILO)
    const it = held(w)
    expect(it.kind === 'sugar' && it.liters).toBe(SUGAR_BAG)
    expect(it.kind === 'sugar' && it.unitSale).toBe(6)
    expect(it.kind === 'sugar' && it.quality).toBe(0.5)
    expect(store.sugar.liters).toBe(SUGAR_BAG / 2)
  })
})

describe('inventory.grass-silo', () => {
  test("`pack-grass` is not on Build. After `unlock-landscaping` it is sold at the Seed silo on the same path as `pack-chilli`: column when shown, Buy / bulk Buy, lands in the silo as a Plain stack, take to hand, walk-up deposits, field Seeding silos included. Item `{ kind: 'seeds'; crop: 'grass'; named: false; quality: 0; count }`. `packSku('grass')` is `pack-grass`. No `SeedStore.grass`. No `Act.takeStore` `k: 'grass'`. Take is `k: 'silo'` `c: 'grass'` `r: false`. No extra grass store type. Sow is turf.", () => {
    expect(SHELF_SKUS.includes('pack-grass')).toBe(false)
    expect(packSku('grass')).toBe('pack-grass')
    const w = new World(1)
    expect('grass' in w.silo).toBe(false)
    w.money = 50
    w.done.add('unlock-landscaping')
    expect(w.buy('pack-grass')).toBeUndefined()
    expect(siloCount(w, 'grass', false)).toBe(GRASS_PACK)
    w.takeSilo(w.houseCell(), 'grass', false)
    expect(w.seats[0].hand).toEqual({
      kind: 'hold',
      item: { kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK },
    })
    expect(w.log.some(c => c.a === Act.takeStore && c.k === 'silo' && c.c === 'grass' && !c.r)).toBe(true)
    const house = w.houseCell()
    w.seats[0].actor.x = house.col + 0.5
    w.seats[0].actor.y = house.row + 0.5
    w.enqueue({ act: 'silo', at: house })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(siloCount(w, 'grass', false)).toBe(GRASS_PACK)
    expect(w.seats[0].hand.kind).toBe('empty')

    const field = new World(1)
    field.unlockAll()
    field.money = 99999
    const at = { col: 6, row: 20 }
    field.buy('buy-silo-seed')
    field.confirmPlace(at)
    expect(field.buyInto(at, 'pack-grass')).toBeUndefined()
    const silo = field.cell(at)
    expect(silo.kind).toBe('silo-seed')
    if (silo.kind !== 'silo-seed') throw new Error('silo')
    expect(silo.seeds.find(st => st.crop === 'grass')).toEqual({
      crop: 'grass',
      named: false,
      quality: 0,
      count: GRASS_PACK,
    })
    field.buyPacksInto(at, 'pack-grass')
    expect(silo.seeds.find(st => st.crop === 'grass')?.count).toBe(GRASS_PACK * 6)
  })
})

describe('inventory.containers', () => {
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
})

describe('inventory.stacks', () => {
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
