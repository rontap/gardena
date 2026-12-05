import { describe, expect, test } from 'vitest'
import {
  HIVE_KIND_CUT,
  HIVE_REACH,
  HIVE_SECONDS,
  HIVE_VAR_BONUS,
  HONEY_CUT_MAX,
  HONEY_KIND_CUT,
  HONEY_SALE,
  HONEY_SECONDS,
  HONEY_SUGAR,
  hiveSeconds,
  honeySeconds,
} from '../defs/bees.ts'
import { JAM_BUFFER } from '../defs/items.ts'
import { TOKEN_MONEY, TOKEN_PRICE } from '../defs/tokens.ts'
import { tokenGoodShown } from './feature-tokens/tokens.ts'
import { HARDNESS, RULES_NORMAL } from '../defs/rules.ts'
import { TREE_HAPPY_START } from '../defs/trees.ts'
import { CROSSBREED_VAR_BONUS, varietyChance } from '../defs/varieties.ts'
import { Beehive, Chest, JamMachine, Tree, type Coord } from './building.ts'
import { hiveKinds } from './feature-bees/bees.ts'
import {
  BNB_TUNING,
  CONTRACT_OFFERS,
  CONTRACT_TUNING,
  PRIZE_TOOLS,
  rollBoardAtD,
  sharesAt,
  unitOf,
} from './feature-contracts/market.ts'
import type { ContractTuning } from './feature-contracts/market.h.ts'
import { upgradeVariety } from './feature-field/field.helpers.ts'
import { dump, parse } from './feature-save/save.ts'
import { Plant } from './plant.ts'
import { bare } from './plot.ts'
import { Rng } from './rng.ts'
import { makeTreeSoil, Soil, SOIL_WATER_MID, TREE_FERT_MAX, TREE_WATER_MID } from './soil.ts'
import { World } from './world.ts'

const AT = { col: 10, row: 20 }
const WEED_CHANCE = HARDNESS.normal.weedChance
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1)

function at(dc: number, dr: number): Coord {
  return { col: AT.col + dc, row: AT.row + dr }
}

function bed(): Soil {
  return new Soil(SOIL_WATER_MID, 1, WEED_CHANCE)
}

function clear(w: World, reach: number): void {
  for (let dr = -reach; dr <= reach; dr++) {
    for (let dc = -reach; dc <= reach; dc++) w.setCell(at(dc, dr), bare('soft', 0))
  }
}

function bees(): World {
  const w = new World(1, undefined, RULES_NORMAL, ['DLC_BnB'])
  clear(w, 6)
  return w
}

function hiveAt(w: World, p: Coord): Beehive {
  const hive = new Beehive({ shape: 'rect', col: p.col, row: p.row, w: 1, h: 1 })
  w.setCell(p, hive)
  return hive
}

function goodsOf(t: ContractTuning, D: number, seeds: readonly number[]): string[] {
  return seeds
    .flatMap(s => rollBoardAtD(new Rng(s), D, CONTRACT_OFFERS, 0.5, t))
    .flatMap(o => o.lines)
    .map(l => (l.kind === 'plain' ? l.good : l.group))
}

describe('bees.kinds', () => {
  test('bees.kinds - A hive counts each crop and Variety once among the growing and ripe plants and the grown trees in its square; weeds, dead plants, stumps and plants outside the square do not count.', () => {
    const w = bees()
    hiveAt(w, AT)
    expect(hiveKinds(w, AT)).toBe(0)
    w.setCell(at(1, 0), { kind: 'growing', soil: bed(), plant: new Plant('carrot', false, 0) })
    w.setCell(at(-1, 0), { kind: 'ripe', soil: bed(), plant: new Plant('carrot', false, 0) })
    w.setCell(at(2, 2), { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    w.setCell(at(0, -2), { kind: 'dead', soil: bed(), plant: new Plant('potato', false, 0) })
    w.setCell(at(HIVE_REACH + 1, 0), { kind: 'growing', soil: bed(), plant: new Plant('wheat', false, 0) })
    const tree = new Tree(
      'apple',
      { shape: 'rect', col: AT.col - 2, row: AT.row + 1, w: 1, h: 2 },
      makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE),
      TREE_HAPPY_START,
      1,
    )
    w.setCell(at(-2, 1), tree)
    w.setCell(at(-2, 2), tree)
    expect(hiveKinds(w, AT)).toBe(3)
    tree.trunk = true
    expect(hiveKinds(w, AT)).toBe(2)
  })
})

describe('bees.honey', () => {
  test('bees.honey - Honey takes `honeySeconds` of the kinds: `HONEY_SECONDS` less `HONEY_KIND_CUT` per kind, at most `HONEY_CUT_MAX`. A full jar goes into a Chest on the east side, else onto the ground in front.', () => {
    expect(honeySeconds(0)).toBe(HONEY_SECONDS)
    expect(honeySeconds(1)).toBeCloseTo(HONEY_SECONDS * (1 - HONEY_KIND_CUT), 9)
    expect(honeySeconds(24)).toBeCloseTo(HONEY_SECONDS * (1 - HONEY_CUT_MAX), 9)

    const w = bees()
    const hive = hiveAt(w, AT)
    w.setCell(at(0, -1), { kind: 'growing', soil: bed(), plant: new Plant('carrot', false, 0) })
    const t = honeySeconds(1)
    hive.tick(w, AT, t - 1)
    expect(w.drops.some(d => d.item.kind === 'honey')).toBe(false)
    hive.tick(w, AT, 1)
    expect(w.drops.filter(d => d.item.kind === 'honey').map(d => d.at)).toEqual([at(0, 1)])
    expect(hive.honey).toBe(0)

    const chest = new Chest({ shape: 'rect', col: AT.col + 1, row: AT.row, w: 1, h: 1 })
    w.setCell(at(1, 0), chest)
    hive.tick(w, AT, t)
    expect(chest.slots.some(s => s.kind === 'hold' && s.item.kind === 'honey')).toBe(true)
  })
})

describe('bees.swarm', () => {
  test('bees.swarm - After `hiveSeconds` of the kinds a hive adds one Beehive to place, and Build shows it.', () => {
    expect(hiveSeconds(0)).toBe(HIVE_SECONDS)
    expect(hiveSeconds(24)).toBeCloseTo(HIVE_SECONDS * (1 - 24 * HIVE_KIND_CUT), 9)
    const w = bees()
    const hive = hiveAt(w, AT)
    expect(w.skuShown('buy-beehive')).toBe(false)
    hive.tick(w, AT, hiveSeconds(0))
    expect(w.prizeHives).toBe(1)
    expect(hive.swarm).toBe(0)
    expect(w.skuShown('buy-beehive')).toBe(true)
  })
})

describe('bees.place', () => {
  test('bees.place - Placing uses one Beehive from Build, Demolish gives it back, and two hives cannot share any of their square.', () => {
    const w = bees()
    w.prizeHives = 2
    w.buy('buy-beehive')
    w.confirmPlace(AT)
    expect(w.cell(AT).kind).toBe('beehive')
    expect(w.prizeHives).toBe(1)

    const near = at(HIVE_REACH * 2, HIVE_REACH * 2)
    w.buy('buy-beehive')
    expect(w.prompt(near).kind).toBe('blocked')
    w.confirmPlace(near)
    expect(w.cell(near).kind).toBe('untilled')
    const far = at(HIVE_REACH * 2 + 1, 0)
    expect(w.prompt(far).kind).toBe('place')
    w.confirmPlace(far)
    expect(w.cell(far).kind).toBe('beehive')
    expect(w.prizeHives).toBe(0)

    w.armDelete()
    w.click(AT)
    expect(w.cell(AT).kind).toBe('untilled')
    expect(w.prizeHives).toBe(1)
  })
})

describe('bees.variety', () => {
  test('bees.variety - With Birds&Bees a plant that ripens inside a hive square adds `HIVE_VAR_BONUS` to its next-variety chance, and a different Variety nearby adds nothing. Without it the `CROSSBREED_VAR_BONUS` rule holds.', () => {
    const stream = new Rng(1).stream('variety')
    const qs = Array.from({ length: 10000 }, (_, i) => 1 - i / 10000)
    const roll = (w: World, q: number) => stream.at(AT.col, AT.row, w.clock.day, Math.round(q * 10000))
    const within = (w: World, bonus: number) =>
      qs.find(q => roll(w, q) >= varietyChance(q, false, 0) && roll(w, q) < varietyChance(q, false, 0) + bonus)

    const w = bees()
    const hiveQ = within(w, HIVE_VAR_BONUS)
    if (hiveQ === undefined) throw new Error('hive roll')
    hiveAt(w, at(HIVE_REACH, 0))
    expect(upgradeVariety(w, AT, new Plant('tomato', false, hiveQ))).toBe(true)
    w.setCell(at(HIVE_REACH, 0), bare('soft', 0))
    expect(upgradeVariety(w, AT, new Plant('tomato', false, hiveQ))).toBe(false)

    const crossQ = within(w, CROSSBREED_VAR_BONUS)
    if (crossQ === undefined) throw new Error('cross roll')
    w.setCell(at(1, 0), { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(upgradeVariety(w, AT, new Plant('tomato', false, crossQ))).toBe(false)
    const plain = new World(1)
    clear(plain, 2)
    plain.setCell(at(1, 0), { kind: 'growing', soil: bed(), plant: new Plant('tomato', true, 0) })
    expect(upgradeVariety(plain, AT, new Plant('tomato', false, crossQ))).toBe(true)
  })
})

describe('bees.jam', () => {
  test('bees.jam - The Jam machine takes a jar of Honey as `HONEY_SUGAR` L of sugar, and only while that much fits under `JAM_BUFFER`.', () => {
    const jam = new JamMachine({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    const fit = Math.floor(JAM_BUFFER / HONEY_SUGAR)
    expect(jam.accept({ kind: 'honey', count: fit + 1 })).toBe(fit)
    jam.apply({ kind: 'honey', count: fit }, fit)
    expect(jam.sugar).toBe(fit * HONEY_SUGAR)
    expect(jam.accept({ kind: 'honey', count: 1 })).toBe(0)
    jam.sugar = JAM_BUFFER - HONEY_SUGAR + 0.4
    expect(jam.accept({ kind: 'honey', count: 1 })).toBe(0)
    jam.sugar = JAM_BUFFER - HONEY_SUGAR
    expect(jam.accept({ kind: 'honey', count: 1 })).toBe(1)
  })
})

describe('bees.contract', () => {
  test('bees.contract - Honey sells for `HONEY_SALE`. Contracts ask for it only with Birds&Bees and only above difficulty 30, with a share that grows with difficulty; a Honey line never asks for quality.', () => {
    expect(unitOf('honey')).toBe(HONEY_SALE)
    expect(sharesAt(BNB_TUNING, 'honey', 30)).toBe(0)
    expect(sharesAt(BNB_TUNING, 'honey', 45)).toBeGreaterThan(0)
    expect(sharesAt(BNB_TUNING, 'honey', 60)).toBeGreaterThan(sharesAt(BNB_TUNING, 'honey', 45))
    const low = Array.from({ length: 31 }, (_, D) => D).flatMap(D => goodsOf(BNB_TUNING, D, SEEDS.slice(0, 20)))
    expect(low).not.toContain('honey')
    expect(goodsOf(CONTRACT_TUNING, 60, SEEDS)).not.toContain('honey')
    expect(goodsOf(BNB_TUNING, 60, SEEDS)).toContain('honey')
    const lines = SEEDS.flatMap(s => rollBoardAtD(new Rng(s), 60, CONTRACT_OFFERS, 0.5, BNB_TUNING)).flatMap(o => o.lines)
    lines.filter(l => l.kind === 'plain' && l.good === 'honey').forEach(l => expect(l.need.quality).toBe(0))
  })
})

describe('bees.token', () => {
  test('bees.token - With Birds&Bees, the Tokens section sells the Beehive for `TOKEN_PRICE.beehive` tokens and `TOKEN_MONEY.beehive` money and a buy adds one to place; without Birds&Bees it is not sold.', () => {
    const w = bees()
    w.tokens = TOKEN_PRICE.beehive
    w.money = TOKEN_MONEY.beehive
    w.buyToken('beehive')
    expect(w.tokens).toBe(0)
    expect(w.money).toBe(0)
    expect(w.prizeHives).toBe(1)
    const plain = new World(1)
    plain.tokens = TOKEN_PRICE.beehive
    expect(tokenGoodShown(plain, 'beehive')).toBe(false)
    plain.buyToken('beehive')
    expect(plain.prizeHives).toBe(0)
    expect(plain.tokens).toBe(TOKEN_PRICE.beehive)
  })
})

describe('bees.save', () => {
  test('bees.save - A hive and the Beehives waiting in Build load back as saved.', () => {
    const w = bees()
    const hive = hiveAt(w, AT)
    hive.honey = 0.25
    hive.swarm = 0.5
    w.prizeHives = 3
    const loaded = parse(JSON.stringify(dump(w)))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const back = loaded.world.cell(AT)
    expect(back.kind === 'beehive' && [back.honey, back.swarm]).toEqual([0.25, 0.5])
    expect(loaded.world.prizeHives).toBe(3)
    expect(loaded.world.flags.has('DLC_BnB')).toBe(true)
  })
})

describe('cheat.contract-items', () => {
  test('cheat.contract-items - The cheat adds five Large freezers and five Beehives to Build and one of each contract tool.', () => {
    const w = new World(1)
    w.cheatContractItems()
    expect(w.prizeFreezers).toBe(5)
    expect(w.prizeHives).toBe(5)
    const held = w.seats[0].inventory.flatMap(s => (s.kind === 'hold' && 'id' in s.item ? [s.item.id] : []))
    PRIZE_TOOLS.forEach(tool => expect(held).toContain(tool))
  })
})
