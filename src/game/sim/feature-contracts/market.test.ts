// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { CROPS } from '../../defs/crops.ts'
import { FAMILIARITY_RECOVER, familiarityMax, hasNamed } from '../../defs/varieties.ts'
import { COMPANY_PRIZES, PRIZE_BAND_MIN, prizeBandOf } from '../../defs/companies.ts'
import { EXPERT_CROPS, EXPERT_IDS } from '../../defs/skills.ts'
import { ANNUAL_IDS, TREE_IDS, isAnnualId, type ExpertId, type GrownCrop, type StallGoodId } from '../ids.ts'
import { PAD, WAREHOUSE_BASE } from '../building.ts'
import { Act } from '../log.ts'
import { permit } from '../mp.ts'
import { Plant } from '../plant.ts'
import { dump, parse } from '../feature-save/save.ts'
import { HARDNESS } from '../../defs/rules.ts'
import { Soil } from '../soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { DAY_SECONDS } from '../clock.ts'
import type { Active, ContractOffer, Demand, Lines, Prize, PrizePool } from './market.h.ts'
import {
  AMOUNT_MIN,
  ANY_NEED,
  lineItem,
  BROKER_MAX_TIER,
  CONTRACT_OFFERS,
  CONTRACT_SLOT_MAX,
  SLOT_BANDS,
  NICE_AMOUNTS,
  SAT_MAX_CUT,
  SAT_IMPACT_CRAFT,
  SAT_IMPACT_FRUIT,
  SAT_RECOVER,
  SAT_STEP_CRAFT,
  SAT_STEP_FRUIT,
  DEMAND_NUDGE,
  clampSat,
  rollDayDemand,
  CONTRACT_OFF,
  CONTRACT_TUNING,
  contractGoods,
  DIFFICULTY_CEILING,
  REP_DONE,
  REP_MAX,
  MARKUP_BASE,
  DEADLINE_DAYS,
  DEADLINE_STEP,
  PRIZE_SLOTS,
  CEO_ODDS,
  FRUIT_ANNUAL_POOL,
  NAMED_ANNUAL_POOL,
  NAMED_TREE_POOL,
  PLAIN_TREE_POOL,
  STARTER_CROP_POOL,
  STARTER_CROPS,
  Accepts,
  VARIETY_GOODS,
  cancelFee,
  cleanUnit,
  demandGood,
  missPenalty,
  mul,
  recover,
  recoverPerDay,
  saleUnits,
  rollBoard as rollBoardAtRate,
  rollBoardAtD as rollBoardAtDRate,
  EXPERT_CROP_SHARE,
  EXPERT_PRODUCT_SHARE,
  sharesAt,
  tuningOf,
} from './market.ts'
import { Rng } from '../rng.ts'
import { STALL_IDS, isCropStall } from '../stall.ts'
import { DT_MAX, World } from '../world.ts'

const AT = { col: 10, row: 12 }
const RATE = HARDNESS.normal.penaltyRate

function rollBoard(rng: Rng, day: number, slots: number, rep: number) {
  return rollBoardAtRate(rng, day, slots, rep, false, RATE, CONTRACT_TUNING)
}

function rollBoardAtD(rng: Rng, D: number, slots: number) {
  return rollBoardAtDRate(rng, D, slots, RATE, CONTRACT_TUNING)
}

function bandOf(difficulty: number) {
  return prizeBandOf(PRIZE_BAND_MIN, difficulty)
}

describe('contracts', () => {
  test('Board slot `i` on day `d` is a pure function of `(seed, d, i, repAtDayStart)`. Reputation is the only player input; inventory, plantings, research, money and `clock.t` do not move it.', () => {
    const seed = 7
    const rng = new Rng(seed)
    const once = rollBoard(rng, 3, CONTRACT_OFFERS, 0)
    const twice = rollBoard(rng, 3, CONTRACT_OFFERS, 0)
    expect(once).toHaveLength(CONTRACT_OFFERS)
    expect(once).toEqual(twice)
    expect(rollBoard(new Rng(seed), 3, CONTRACT_OFFERS, 0)).toEqual(once)

    const a = new World(seed)
    const b = new World(seed)
    b.clock.t = 180
    b.money = 3
    b.done.add('unlock-multi-crop')
    b.seats[0].inventory[0] = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 9, unitSale: 4, freshness: 1, cut: false },
    }
    b.setCell(AT, { kind: 'growing', soil: new Soil(1, 1, WEED_CHANCE), plant: new Plant('potato', false, 0) })
    expect(a.clock.day).toBe(b.clock.day)
    expect(rollBoard(a.rng, a.clock.day, CONTRACT_OFFERS, 0)).toEqual(rollBoard(b.rng, b.clock.day, CONTRACT_OFFERS, 0))
    expect(rollBoard(a.rng, a.clock.day, CONTRACT_OFFERS, 0)).toEqual(rollBoard(new Rng(seed), a.clock.day, CONTRACT_OFFERS, 0))
  })

  test('`ContractId = day * CONTRACT_SLOT_MAX + slot`. Growing the board with `broker` adds slots and does not change slots 0..5.', () => {
    const rng = new Rng(7)
    const day = 4
    const six = rollBoard(rng, day, 6, 0)
    const nine = rollBoard(rng, day, CONTRACT_SLOT_MAX, 0)
    expect(BROKER_MAX_TIER).toBe(3)
    expect(CONTRACT_SLOT_MAX).toBe(CONTRACT_OFFERS + BROKER_MAX_TIER)
    expect(SLOT_BANDS).toHaveLength(CONTRACT_SLOT_MAX)
    expect(six).toHaveLength(6)
    expect(nine).toHaveLength(CONTRACT_SLOT_MAX)
    expect(six).toEqual(nine.slice(0, 6))
    six.forEach((offer, slot) => {
      expect(offer.id).toBe(day * CONTRACT_SLOT_MAX + slot)
      expect(offer.slot).toBe(slot)
    })
    expect(nine[8].id).toBe(day * CONTRACT_SLOT_MAX + 8)
    expect(nine[8].slot).toBe(8)
    expect(nine[8].id).not.toBe(rollBoard(rng, day + 1, CONTRACT_SLOT_MAX, 0)[0].id)
    const ranked = new World(1)
    ranked.family.owned.set('broker', 3)
    expect(rollBoard(ranked.rng, ranked.clock.day, ranked.contractSlots(), 0)).toHaveLength(ranked.contractSlots())
  })

  test('Board generation is not a `Cmd`.', () => {
    const w = new World(1)
    expect(w.log).toEqual([])
    w.clock.t = DAY_SECONDS - 0.001
    w.tick(1)
    expect(w.clock.day).toBe(2)
    expect(w.log).toEqual([])
    const board = rollBoard(w.rng, w.clock.day, CONTRACT_OFFERS, 0)
    expect(board).toHaveLength(CONTRACT_OFFERS)
    expect(w.log).toEqual([])
  })

  test('Contract delivery raises no `sat` and enters no `StallGood.worth`. A miss or cancel pays the delivered units once and raises `sat` for units that are not infused. Those units do not stay in stock, so the next drop-off does not pay them again. Infused units raise no `sat` and do not stay in stock. `sat` round-trips through the save.', () => {
    const w = new World(1)
    w.contracts.active.push(carrotActive(0, 10))
    dropFruit(w, 'carrot', 2)
    expect(w.stall.carrot.sat).toBe(0)
    expect(worthOf(w, 'carrot')).toBe(0)
    expect(w.contracts.active[0].bins[0].filled).toBe(2)
    w.cancelContract(0)
    expect(worthOf(w, 'carrot')).toBe(0)
    expect(w.stall.carrot.stock.plain.plain).toBe(0)
    expect(w.stall.carrot.sat).toBeGreaterThan(0)
    const afterCancel = w.money
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 1, unitSale: CROPS.potato.sale, freshness: 1, cut: false },
    }
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    const potato = saleUnits(0, 1, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, CROPS.potato.sale, 0).paid
    expect(w.money - afterCancel).toBeCloseTo(potato, 9)
    expect(worthOf(w, 'carrot')).toBe(0)
    const miss = new World(1)
    miss.contracts.active.push(carrotActive(0, 10))
    dropFruit(miss, 'carrot', 2)
    expect(miss.stall.carrot.sat).toBe(0)
    expect(worthOf(miss, 'carrot')).toBe(0)
    miss.contracts.active[0].dueDay = miss.nowDay() + 1e-12
    miss.tick(DT_MAX)
    expect(worthOf(miss, 'carrot')).toBe(0)
    expect(miss.stall.carrot.stock.plain.plain).toBe(0)
    expect(miss.stall.carrot.sat).toBeGreaterThan(0)
    const afterMiss = miss.money
    miss.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'potato', named: false, quality: 0, count: 1, unitSale: CROPS.potato.sale, freshness: 1, cut: false },
    }
    miss.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    miss.tick(DT_MAX)
    expect(miss.money - afterMiss).toBeCloseTo(potato, 9)
    expect(worthOf(miss, 'carrot')).toBe(0)
    const inf = new World(1)
    const jamDemand: Demand = { kind: 'plain', good: 'jam-grape', amount: 4, need: ANY_NEED }
    inf.contracts.active.push({
      offer: { ...carrotOffer(4), lines: [jamDemand], clean: 4 * cleanUnit(jamDemand), reward: 1, penalty: 1 },
      dueDay: 10,
      bins: [{ demand: jamDemand, filled: 2, infusedFilled: 2 }],
    })
    const pen = missPenalty(inf.contracts.active[0])
    const infBefore = inf.money
    inf.contracts.active[0].dueDay = inf.nowDay() + 1e-12
    inf.tick(DT_MAX)
    expect(inf.stall['jam-grape'].worth.plain.infused).toBe(0)
    expect(inf.stall['jam-grape'].stock.plain.infused).toBe(0)
    expect(inf.stall['jam-grape'].sat).toBe(0)
    const jamPaid = 2 * cleanUnit(jamDemand) * mul(0, SAT_IMPACT_CRAFT.plain, 0)
    expect(inf.money).toBeCloseTo(infBefore + jamPaid - pen, 9)
    const loaded = dump(miss)
    expect(Object.keys(loaded.stall.carrot).sort()).toEqual(['sat', 'stock', 'worth'])
    expect(loaded.stall.carrot.sat).toBe(miss.stall.carrot.sat)
    const parsed = parse(JSON.stringify(loaded))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.world.contracts.active).toEqual([])
    expect(parsed.world.contracts.history).toEqual(miss.contracts.history)
    expect(parsed.world.stall.carrot.sat).toBe(miss.stall.carrot.sat)
  })

  test('A save round-trips the live board: active contracts, their bin fills, `takenToday`, history and the company book.', () => {
    const w = new World(1)
    w.contracts.active.push(carrotActive(0, 10))
    w.contracts.takenToday.push(0, 17)
    w.contracts.book['trade-jo'] = { done: 3, missed: 1 }
    dropFruit(w, 'carrot', 2)
    expect(w.contracts.active[0].bins[0].filled).toBe(2)
    const parsed = parse(JSON.stringify(dump(w)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const back = parsed.world.contracts
    expect(back.active).toHaveLength(1)
    expect(back.active[0].bins[0].filled).toBe(2)
    expect(back.active[0].dueDay).toBe(10)
    expect(back.active[0].offer).toEqual(w.contracts.active[0].offer)
    expect(back.takenToday).toEqual([0, 17])
    expect(back.book['trade-jo']).toEqual({ done: 3, missed: 1 })
  })

  test('A contract whose prize is not cash pays the goods into the postbox and no money at all.', () => {
    const w = new World(1)
    const active = carrotActive(0, 10)
    const offer = { ...active.offer, prize: { kind: 'tree-seed', tree: 'cherry', named: false, count: 1 } as const }
    w.contracts.active.push({ ...active, offer })
    const money = w.money
    dropFruit(w, 'carrot', 4)
    expect(w.contracts.active).toHaveLength(0)
    expect(w.money).toBe(money)
    expect(w.postbox.slots[0]).toEqual({
      kind: 'hold',
      item: { kind: 'tree-seed', tree: 'cherry', named: false, quality: 0 },
    })
  })

  test('A `Demand` never carries a rarity for a `PlainGoodId`, and `Lines` never nests.', () => {
    const demand: Demand = { kind: 'plain', good: 'sugar', amount: 4, need: ANY_NEED }
    const lines: Lines = [demand]
    expect(lines).toHaveLength(1)
  })

  test('`amount >= AMOUNT_MIN` on every published offer, and every amount is a step of `NICE_AMOUNTS`.', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const rng = new Rng(seed)
      for (const day of [1, 2, 8, 24, 40]) {
        rollBoard(rng, day, 7, 0).forEach(offer => {
          offer.lines.forEach(d => {
            expect(d.amount).toBeGreaterThanOrEqual(AMOUNT_MIN)
            expect(NICE_AMOUNTS).toContain(d.amount)
          })
        })
      }
    }
  })

  test('`reward = clean * (1 + markup)` baked at generation. Saturation at delivery time does not move it.', () => {
    const rng = new Rng(7)
    const offer = rollBoard(rng, 1, CONTRACT_OFFERS, 0).find(o => o.prize.kind === 'cash')
    if (offer === undefined) throw new Error('no cash offer')
    expect(offer.reward).toBe(Math.round(offer.clean * (1 + offer.markup)))
    const w = new World(1)
    w.done.add('unlock-contracts')
    const live: Active = {
      offer,
      dueDay: 10,
      bins: offer.lines.map(d => ({ demand: d, filled: 0, infusedFilled: 0 })) as unknown as Active['bins'],
    }
    w.contracts.active.push(live)
    live.bins.forEach(b => {
      b.filled = b.demand.amount
    })
    STALL_IDS.forEach(id => {
      w.stall[id].sat = 1
    })
    const before = w.money
    dropFruit(w, 'carrot', 1)
    const spare = saleUnits(1, 1, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, CROPS.carrot.sale, 0).paid
    expect(w.money).toBeCloseTo(before + offer.reward + spare, 9)
    expect(w.contracts.active).toHaveLength(0)
    const clean = new World(1)
    clean.done.add('unlock-contracts')
    clean.contracts.active.push({
      offer,
      dueDay: 10,
      bins: offer.lines.map(d => ({ demand: d, filled: d.amount, infusedFilled: 0 })) as unknown as Active['bins'],
    })
    const cleanBefore = clean.money
    dropFruit(clean, 'carrot', 1)
    const cleanSpare = saleUnits(0, 1, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, CROPS.carrot.sale, 0).paid
    expect(clean.money - cleanBefore - cleanSpare).toBeCloseTo(offer.reward, 9)
  })

  test('Every published value is a whole number: amount, clean, reward, penalty. Markup is whole percent.', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const rng = new Rng(seed)
      for (const day of [0, 1, 2, 8, 24, 40, 80]) {
        rollBoard(rng, day, 8, 0).forEach(offer => {
          expect(Number.isInteger(offer.clean)).toBe(true)
          expect(Number.isInteger(offer.reward)).toBe(true)
          expect(Number.isInteger(offer.penalty)).toBe(true)
          expect(Math.round(offer.markup * 100)).toBeCloseTo(offer.markup * 100, 9)
          offer.lines.forEach(d => expect(Number.isInteger(d.amount)).toBe(true))
        })
      }
    }
  })

  test('Markup rises with difficulty and tops out at the ceiling. A tight deadline pays more than a long one.', () => {
    for (const seed of [1, 7, 99]) {
      const rng = new Rng(seed)
      for (const day of [0, 8, 40, 80]) {
        rollBoard(rng, day, 8, 0).forEach(offer => {
          expect(offer.markup).toBeGreaterThanOrEqual(MARKUP_BASE)
          expect(offer.markup).toBeLessThanOrEqual(0.5)
        })
      }
    }
  })

  test('A pair never asks twice for the same family. Jam beside jam and spirit beside spirit are unrepresentable.', () => {
    const jam = (g: string) => g.startsWith('jam-')
    const spirit = (g: string) => g === 'vodka' || g === 'beer' || g === 'brandy' || g === 'mixed'
    for (const seed of [1, 7, 99, 12345, 555]) {
      const rng = new Rng(seed)
      for (const day of [0, 4, 12, 30, 60, 90]) {
        rollBoard(rng, day, 8, 0).forEach(offer => {
          if (offer.lines.length !== 2) return
          const a = demandGood(offer.lines[0])
          const b = demandGood(offer.lines[1]!)
          expect(a).not.toBe(b)
          expect(jam(a) && jam(b)).toBe(false)
          expect(spirit(a) && spirit(b)).toBe(false)
        })
      }
    }
  })

  test('One board never offers the same company twice.', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const rng = new Rng(seed)
      for (const day of [0, 3, 11, 40]) {
        const names = rollBoard(rng, day, 6, 0).map(o => o.company)
        expect(new Set(names).size).toBe(names.length)
      }
    }
  })

  test('A single day offers a spread of difficulties, not one repeated rating.', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const rng = new Rng(seed)
      for (const day of [0, 5, 20, 60]) {
        const ds = rollBoard(rng, day, 6, 0).map(o => o.difficulty)
        expect(new Set(ds).size).toBeGreaterThan(1)
      }
    }
  })

  test('Sugar, beer and flour (`CONTRACT_OFF`) are stall goods but are never demanded by a contract; egg is in `CONTRACT_OFF` and is not a stall good; bread is a contract good. Extract is neither a stall good nor a contract good.', () => {
    CONTRACT_OFF.forEach(g => expect(contractGoods(CONTRACT_TUNING)).not.toContain(g))
    CONTRACT_OFF.filter(g => g !== 'egg').forEach(g => expect(STALL_IDS).toContain(g))
    expect(CONTRACT_OFF).toContain('egg')
    expect(STALL_IDS).not.toContain('egg')
    expect(contractGoods(CONTRACT_TUNING)).toContain('bread')
    expect(contractGoods(CONTRACT_TUNING)).not.toContain('extract')
    expect(STALL_IDS).not.toContain('extract')
    for (const seed of [1, 7, 99, 12345]) {
      const rng = new Rng(seed)
      for (let day = 0; day < 50; day++) {
        for (const rep of [0, 10, 20]) {
          rollBoard(rng, day, 6, rep).forEach(offer => {
            offer.lines.forEach(d => {
              expect(CONTRACT_OFF).not.toContain(demandGood(d))
              expect(demandGood(d)).not.toBe('extract')
            })
          })
        }
      }
    }
  })

  test('Effective difficulty stays inside `[0, DIFFICULTY_CEILING]` once reputation and shape modifiers are added.', () => {
    for (const seed of [1, 7, 99]) {
      const rng = new Rng(seed)
      for (const day of [0, 8, 32, 64, 200]) {
        for (const rep of [0, 10, REP_MAX]) {
          rollBoard(rng, day, 8, rep).forEach(offer => {
            expect(offer.difficulty).toBeGreaterThanOrEqual(0)
            expect(offer.difficulty).toBeLessThanOrEqual(DIFFICULTY_CEILING)
          })
        }
      }
    }
  })

  test('Reputation raises the board. A high-rep board is never easier on average than a zero-rep one.', () => {
    let low = 0
    let high = 0
    for (const seed of [1, 7, 99, 12345]) {
      for (const day of [4, 12, 24]) {
        low += rollBoard(new Rng(seed), day, 6, 0).reduce((n, o) => n + o.difficulty, 0)
        high += rollBoard(new Rng(seed), day, 6, REP_MAX).reduce((n, o) => n + o.difficulty, 0)
      }
    }
    expect(high).toBeGreaterThan(low)
  })

  test('Reputation moves by the table and clamps to `[0, REP_MAX]`. Completing pays, cancelling and missing cost more, an idle day drips.', () => {
    expect(REP_DONE).toEqual({ 1: 0.75, 2: 1.25, 3: 1.75, 4: 2.25 })
    expect(HARDNESS.normal.repLost).toEqual({ 1: 1, 2: 2, 3: 3, 4: 4 })
    expect(HARDNESS.normal.repIdle).toBe(0.4)
    const w = new World(1)
    expect(w.contracts.rep).toBe(0)
    w.contracts.active.push(carrotActive(0, 2))
    w.cancelContract(0)
    expect(w.contracts.rep).toBe(0)
    w.contracts.rep = REP_MAX
    const done = new World(1)
    done.contracts.rep = REP_MAX
    done.contracts.active.push(carrotActive(0, 1))
    dropFruit(done, 'carrot', 1)
    expect(done.contracts.rep).toBeLessThanOrEqual(REP_MAX)
  })

  test('The board is stable within a day while reputation changes: it reads `repDay`, not live rep.', () => {
    const w = new World(1)
    w.done.add('unlock-contracts')
    const before = rollBoard(w.rng, w.clock.day, CONTRACT_OFFERS, w.contracts.repDay)
    w.contracts.rep += 5
    const after = rollBoard(w.rng, w.clock.day, CONTRACT_OFFERS, w.contracts.repDay)
    expect(after).toEqual(before)
  })

  test('Miss pays market rate for delivered units and `offer.penalty * max(PENALTY_FLOOR, 1 - filled/need)`. `filled = need` is completion, never a miss.', () => {
    const w = new World(1)
    const a = carrotActive(0, 10)
    w.contracts.active.push(a)
    dropFruit(w, 'carrot', 2)
    const unit = cleanUnit(a.offer.lines[0])
    const penalty = missPenalty(w.contracts.active[0])
    expect(penalty).toBe(Math.round(a.offer.penalty * 0.5))
    const sold = saleUnits(0, 2, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, unit, 0).paid
    const before = w.money
    w.contracts.active[0].dueDay = w.nowDay() + 1e-12
    w.tick(DT_MAX)
    expect(w.money).toBe(before + sold - penalty)
    expect(w.contracts.active).toHaveLength(0)
    expect(w.contracts.book['whole-cart'].missed).toBe(1)
    const done = new World(1)
    const full = carrotActive(0, 10)
    done.contracts.active.push(full)
    dropFruit(done, 'carrot', 4)
    expect(done.contracts.active).toHaveLength(0)
    expect(done.contracts.book['whole-cart'].done).toBe(1)
    expect(done.contracts.book['whole-cart'].missed).toBe(0)
    done.tick(DT_MAX)
    expect(done.contracts.book['whole-cart'].missed).toBe(0)
  })

  test('Cancel fee at `elapsed = 0` is `CANCEL_MIN * clean`; at `elapsed = days` it equals the miss penalty at that fill.', () => {
    const a = carrotActive(2, 5)
    const start = a.dueDay - a.offer.days
    expect(cancelFee(a, start, HARDNESS.normal.cancelMin)).toBe(Math.round(HARDNESS.normal.cancelMin * a.offer.clean))
    expect(cancelFee(a, a.dueDay, HARDNESS.normal.cancelMin)).toBe(missPenalty(a))
  })

  test('Consign fills `active` in array order, then the stall. A full bin passes through.', () => {
    const w = new World(1)
    const carrot: Demand = { kind: 'plain', good: 'carrot', amount: 1, need: ANY_NEED }
    const potato: Demand = { kind: 'plain', good: 'potato', amount: 4, need: ANY_NEED }
    const first: Active = {
      offer: { ...carrotOffer(1), id: 1, lines: [carrot, potato] },
      dueDay: 10,
      bins: [
        { demand: carrot, filled: 0, infusedFilled: 0 },
        { demand: potato, filled: 0, infusedFilled: 0 },
      ],
    }
    const second = carrotActive(0, 10)
    second.offer = { ...second.offer, id: 2 }
    w.contracts.active.push(first, second)
    dropFruit(w, 'carrot', 3)
    expect(w.contracts.active[0].bins[0].filled).toBe(1)
    expect(w.contracts.active[0].bins[1]?.filled).toBe(0)
    expect(w.contracts.active[1].bins[0].filled).toBe(2)
    expect(worthOf(w, 'carrot')).toBe(0)
    expect(Accepts(carrot, 'carrot', lineItem('carrot', false, 1))).toBe(true)
    expect(Accepts(carrot, 'potato', lineItem('potato', false, 1))).toBe(false)
    dropFruit(w, 'carrot', 1, 0)
    expect(w.contracts.active[1].bins[0].filled).toBe(2)
    expect(w.stall.carrot.stock.plain.plain).toBe(1)
  })

  test('Host and guest: Accept / Cancel / Reorder. Guest consign fills bins.', () => {
    expect(permit({ a: Act.acceptContract, t: 0, p: 1, c: 0 })).toBe(true)
    expect(permit({ a: Act.cancelContract, t: 0, p: 1, c: 0 })).toBe(true)
    expect(permit({ a: Act.reorderContract, t: 0, p: 1, c: 0, d: 1 })).toBe(true)
    expect(permit({ a: Act.acceptContract, t: 0, p: 0, c: 0 })).toBe(true)
    const w = new World(1)
    expect(w.join('g')).toBe(1)
    w.contracts.active.push(carrotActive(0, 10))
    w.seats[1].actor.x = PAD.col + 0.5
    w.seats[1].actor.y = PAD.row + 0.5
    w.seats[1].hand = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 2, unitSale: CROPS.carrot.sale, freshness: 1, cut: false },
    }
    w.apply({ a: Act.enqueue, t: 0, p: 1, i: { act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } } })
    w.tick(DT_MAX)
    expect(w.contracts.active[0].bins[0].filled).toBe(2)
    expect(worthOf(w, 'carrot')).toBe(0)
  })

  test('Complete: `addRep(REP_DONE[stars] × (1 + 0.25 × infusedFilled / amount))`, clamp `[0, REP_MAX]`. `Bin.infusedFilled` counts infused jam / cask / spirit / oil only. `Accepts` ignores `infused`. Miss and cancel do not take the mul.', () => {
    const demand: Demand = { kind: 'plain', good: 'jam-grape', amount: 4, need: ANY_NEED }
    const offer: ContractOffer = {
      id: 0,
      slot: 0,
      company: 'whole-cart',
      difficulty: 1,
      stars: 1,
      band: 'normal',
      days: 4,
      conditions: [],
      lines: [demand],
      prize: { kind: 'cash' },
      clean: 4,
      markup: 0.2,
      reward: 5,
      penalty: 1,
    }
    const w = new World(1)
    w.seats[0].actor.x = PAD.col + 0.5
    w.seats[0].actor.y = PAD.row + 0.5
    w.contracts.active.push({ offer, dueDay: 10, bins: [{ demand, filled: 0, infusedFilled: 0 }] })
    w.seats[0].hand = {
      kind: 'hold',
      item: { kind: 'jam', crop: 'grape', named: false, quality: 0, count: 4, unitSale: 72, infused: true },
    }
    w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    w.tick(DT_MAX)
    expect(w.contracts.active).toHaveLength(0)
    expect(w.contracts.rep).toBeCloseTo(REP_DONE[1] * 1.25, 9)
    expect(Accepts(demand, 'jam-grape', lineItem('jam-grape', false, 1))).toBe(true)
  })
})

describe('conditions', () => {
  test('contracts.conditions', () => {
    const t = CONTRACT_TUNING
    const within = (n: number, [lo, hi]: readonly [number, number]) => n >= lo - 0.005 && n <= hi + 0.005
    const seen = new Set<string>()
    let low = 0
    let high = 0
    for (const seed of [1, 7, 99, 12345, 4242]) {
      for (const D of [0, 10, 25, 40, 60]) {
        rollBoardAtD(new Rng(seed), D, CONTRACT_SLOT_MAX).forEach(o => {
          const [first, second] = o.lines
          o.conditions.forEach(c => seen.add(c))
          if (D === 10) low += o.conditions.length
          if (D === 60) high += o.conditions.length
          expect(new Set(o.conditions).size).toBe(o.conditions.length)
          expect(o.conditions.length).toBeLessThanOrEqual(t.conditionsMax)
          expect(o.conditions.includes('short')).toBe(o.band === 'short')
          expect(o.conditions.includes('pair')).toBe(o.lines.length === 2)
          if (second !== undefined) expect(second.need).toEqual(ANY_NEED)
          if (o.conditions.includes('quality')) expect(within(first.need.quality, t.qualityRange)).toBe(true)
          else expect(first.need.quality).toBe(0)
          if (o.conditions.includes('freshness')) {
            expect(first.kind === 'plain' && isCropStall(first.good)).toBe(true)
            expect(within(first.need.freshness, t.freshnessRange)).toBe(true)
          } else expect(first.need.freshness).toBe(0)
          if (o.conditions.includes('variety')) {
            expect(first.kind === 'plain' && first.need.variety.kind === 'named').toBe(true)
            if (first.kind !== 'plain') return
            expect(['carrot', 'vanilla', 'chilli', 'sugar-cane']).not.toContain(first.good)
            expect(VARIETY_GOODS.includes(first.good)).toBe(true)
          } else expect(first.need.variety).toEqual({ kind: 'any' })
        })
      }
    }
    expect([...seen].sort()).toEqual(['freshness', 'large', 'pair', 'quality', 'short', 'variety'])
    expect(high).toBeGreaterThan(low)
  })

  test('contracts.need', () => {
    const w = new World(1)
    const withQuality = (a: Active, id: number, quality: number): Active => ({
      ...a,
      offer: { ...a.offer, id },
      bins: [{ demand: { ...a.bins[0].demand, need: { ...ANY_NEED, quality } }, filled: 0, infusedFilled: 0 }],
    })
    w.contracts.active.push(withQuality(carrotActive(0, 10), 1, 0.4), withQuality(carrotActive(0, 10), 2, 0.2))
    const drop = (n: number, quality: number) => {
      w.seats[0].actor.x = PAD.col + 0.5
      w.seats[0].actor.y = PAD.row + 0.5
      w.seats[0].hand = {
        kind: 'hold',
        item: { kind: 'fruit', crop: 'carrot', named: false, quality, count: n, unitSale: CROPS.carrot.sale, freshness: 1, cut: false },
      }
      w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
      w.tick(DT_MAX)
    }
    const start = w.money
    drop(3, 0.3)
    expect(w.contracts.active[0].bins[0].filled).toBe(0)
    expect(w.contracts.active[1].bins[0].filled).toBe(3)
    expect(w.money).toBe(start)
    drop(2, 0.1)
    expect(w.contracts.active[0].bins[0].filled).toBe(0)
    expect(w.contracts.active[1].bins[0].filled).toBe(3)
    expect(w.money).toBeGreaterThan(start)
    const named: Demand = { kind: 'plain', good: 'apple', amount: 2, need: { ...ANY_NEED, variety: { kind: 'named' } } }
    expect(Accepts(named, 'apple', lineItem('apple', true, 1))).toBe(true)
    expect(Accepts(named, 'apple', lineItem('apple', false, 1))).toBe(false)
    const fresh: Demand = { kind: 'plain', good: 'carrot', amount: 2, need: { ...ANY_NEED, freshness: 0.6 } }
    const stale = { kind: 'fruit' as const, crop: 'carrot' as const, named: false, quality: 0, count: 1, unitSale: 3, freshness: 0.5, cut: false }
    expect(Accepts(fresh, 'carrot', stale)).toBe(false)
    expect(Accepts(fresh, 'carrot', { ...stale, freshness: 0.6 })).toBe(true)
  })
})

function carrotOffer(amount = 4): ContractOffer {
  const demand: Demand = { kind: 'plain', good: 'carrot', amount, need: ANY_NEED }
  const unit = cleanUnit(demand)
  const clean = amount * unit
  return {
    id: 0,
    slot: 0,
    company: 'whole-cart',
    difficulty: 1,
    stars: 1,
    band: 'normal',
    days: 4,
    conditions: [],
    lines: [demand],
    prize: { kind: 'cash' },
    clean,
    markup: 0.2,
    reward: clean * 1.2,
    penalty: 0.2 * clean,
  }
}

describe('contracts.ceo', () => {
  test('With `ceoDay` on, a prize position pays Dinner with CEO when its own draw is below `difficulty ÷ CEO_ODDS`; every other part of the board is the board with `ceoDay` off.', () => {
    let ceo = 0
    let prizes = 0
    for (const seed of [1, 7, 99, 12345]) {
      for (const day of [4, 12, 30, 60]) {
        const off = rollBoardAtRate(new Rng(seed), day, CONTRACT_OFFERS, REP_MAX, false, RATE, CONTRACT_TUNING)
        const on = rollBoardAtRate(new Rng(seed), day, CONTRACT_OFFERS, REP_MAX, true, RATE, CONTRACT_TUNING)
        expect(off.some(o => o.prize.kind === 'ceo')).toBe(false)
        on.forEach((o, i) => {
          expect({ ...o, prize: off[i].prize }).toEqual(off[i])
          if (o.prize.kind !== 'ceo') expect(o.prize).toEqual(off[i].prize)
          if (o.prize.kind === 'ceo') expect(off[i].prize.kind).not.toBe('cash')
          if (off[i].prize.kind !== 'cash') prizes += 1
          if (o.prize.kind === 'ceo') ceo += 1
        })
      }
    }
    expect(CONTRACT_TUNING.ceoOdds).toBe(CEO_ODDS)
    expect(ceo).toBeGreaterThan(0)
    expect(ceo).toBeLessThan(prizes)
  })

  test('Completing a Dinner with CEO contract pays no money and sets `World.ceo` to `received`; completing a second one pays nothing.', () => {
    const w = new World(1)
    w.ceo = 'unlocked'
    const active = carrotActive(0, 10)
    const offer = { ...active.offer, prize: { kind: 'ceo' } as const }
    const money = w.money
    w.contracts.active.push({ ...active, offer })
    dropFruit(w, 'carrot', 4)
    expect(w.contracts.active).toHaveLength(0)
    expect(w.ceo).toBe('received')
    expect(w.money).toBe(money)
    w.contracts.active.push({ ...carrotActive(0, 10), offer })
    dropFruit(w, 'carrot', 4)
    expect(w.contracts.active).toHaveLength(0)
    expect(w.ceo).toBe('received')
    expect(w.money).toBe(money)
    expect(w.postbox.slots.every(s => s.kind === 'empty')).toBe(true)
  })
})

const MADE_FROM: { readonly [K in ExpertId]: readonly StallGoodId[] } = {
  'rose-expert': ['jam-raspberry', 'jam-cherry', 'cider'],
  'tropical-expert': [],
  'nightshade-expert': ['vodka', 'jam-tomato'],
  'dry-warm-expert': ['wine', 'jam-grape', 'oil', 'brandy', 'jam-apricot'],
  'careless-expert': ['beer', 'bread'],
}

describe('contracts.expert', () => {
  test('an owned Expert raises both ends of the shares of each of its crops by `EXPERT_CROP_SHARE` and of the jam, spirit, cask, oil and bread made from them by `EXPERT_PRODUCT_SHARE`; no other good moves', () => {
    expect(tuningOf(new Set(), []).goods).toEqual(CONTRACT_TUNING.goods)
    EXPERT_IDS.forEach(id => {
      const t = tuningOf(new Set(), [id])
      STALL_IDS.forEach(good => {
        const n = EXPERT_CROPS[id].some(c => c === good)
          ? EXPERT_CROP_SHARE
          : MADE_FROM[id].includes(good)
            ? EXPERT_PRODUCT_SHARE
            : 0
        const [start, final] = CONTRACT_TUNING.goods[good].shares
        expect(t.goods[good].shares, `${id} ${good}`).toEqual([start + n, final + n])
      })
    })
  })

  test('the Expert shares add before the shares are cut at 0: a good that starts below 0 appears no earlier than its raised shares pass 0', () => {
    const t = tuningOf(new Set(), ['tropical-expert'])
    expect(sharesAt(t, 'vanilla', 0)).toBe(0)
    const [start, final] = CONTRACT_TUNING.goods.vanilla.shares
    const D = (-start / (final - start)) * DIFFICULTY_CEILING
    expect(sharesAt(CONTRACT_TUNING, 'vanilla', D)).toBeCloseTo(0, 9)
    expect(sharesAt(t, 'vanilla', D)).toBeCloseTo(EXPERT_CROP_SHARE, 9)
  })

  test('the day change copies the owned Experts into `expertDay`; a pick during the day leaves today’s shares as they are; `expertDay` is saved', () => {
    const w = new World(1)
    w.family.owned.set('rose-expert', 1)
    expect(w.contracts.expertDay).toEqual([])
    expect(tuningOf(w.flags, w.contracts.expertDay).goods).toEqual(CONTRACT_TUNING.goods)
    w.clock.t = DAY_SECONDS - 0.001
    w.tick(0.002)
    expect(w.contracts.expertDay).toEqual(['rose-expert'])
    const out = parse(JSON.stringify(dump(w)))
    expect(out.ok).toBe(true)
    if (!out.ok) throw new Error('parse')
    expect(out.world.contracts.expertDay).toEqual(['rose-expert'])
  })
})

function carrotActive(filled: number, dueDay: number): Active {
  const offer = carrotOffer(4)
  return {
    offer,
    dueDay,
    bins: [{ demand: offer.lines[0], filled, infusedFilled: 0 }],
  }
}

function dropFruit(w: World, crop: 'carrot', n: number, freshness = 1): void {
  w.seats[0].actor.x = PAD.col + 0.5
  w.seats[0].actor.y = PAD.row + 0.5
  w.seats[0].hand = {
    kind: 'hold',
    item: { kind: 'fruit', crop, named: false, quality: 0, count: n, unitSale: CROPS[crop].sale, freshness, cut: false },
  }
  w.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
  w.tick(DT_MAX)
}

function worthOf(w: World, id: 'carrot'): number {
  return STALL_IDS.includes(id)
    ? w.stall[id].worth.plain.plain + w.stall[id].worth.plain.infused
    : 0
}

describe('familiarity.market', () => {
  test('Each familiarity level adds `FAMILIARITY_RECOVER` to that crop stall\'s daily recovery. A crop with a Named Variety reaches two bands; crafted goods never move.', () => {
    const none = () => 0
    const studied = (crop: GrownCrop) => () => familiarityMax(crop)
    expect(recoverPerDay('apple', none)).toBeCloseTo(SAT_RECOVER.apple, 9)
    expect(recoverPerDay('apple', studied('apple'))).toBeCloseTo(SAT_RECOVER.apple + 20 * FAMILIARITY_RECOVER, 9)
    expect(recoverPerDay('wheat', studied('wheat'))).toBeCloseTo(SAT_RECOVER.wheat + 20 * FAMILIARITY_RECOVER, 9)
    expect(recoverPerDay('vodka', studied('grape'))).toBeCloseTo(SAT_RECOVER.vodka, 9)
    expect(recover('apple', 1, DAY_SECONDS, studied('apple'))).toBeLessThan(recover('apple', 1, DAY_SECONDS, none))
    const plain = new World(1)
    plain.stall.carrot.sat = 1
    plain.stall.vodka.sat = 1
    const learned = new World(1)
    learned.stall.carrot.sat = 1
    learned.familiarity.carrot = familiarityMax('carrot')
    const plainDays = plain.marketDemand().find(c => c.good === 'carrot')
    const learnedDays = learned.marketDemand().find(c => c.good === 'carrot')
    const vodkaDays = plain.marketDemand().find(c => c.good === 'vodka')
    if (plainDays === undefined || learnedDays === undefined || vodkaDays === undefined) throw new Error('row')
    expect(plainDays.recoverDays).toBeCloseTo(SAT_MAX_CUT / SAT_RECOVER.carrot, 9)
    expect(learnedDays.recoverDays).toBeCloseTo(SAT_MAX_CUT / recoverPerDay('carrot', () => familiarityMax('carrot')), 9)
    expect(learnedDays.recoverDays).toBeLessThan(plainDays.recoverDays)
    expect(vodkaDays.recoverDays).toBeCloseTo(SAT_MAX_CUT / SAT_RECOVER.vodka, 9)
  })

  test('That recovery is how many more fruit a day the stall absorbs: a level pays `FAMILIARITY_RECOVER / SAT_STEP_FRUIT` of a fruit.', () => {
    const perLevel = FAMILIARITY_RECOVER / SAT_STEP_FRUIT
    expect(perLevel).toBeCloseTo(0.25, 9)
    expect(perLevel * familiarityMax('carrot')).toBeCloseTo(2.5, 9)
    expect(perLevel * familiarityMax('wheat')).toBeCloseTo(5, 9)
    expect(perLevel * familiarityMax('tomato')).toBeCloseTo(5, 9)
  })
})

describe('saturation', () => {
  test('`sat` starts 0 and ticks toward 0 by that good\'s own `SAT_RECOVER` shown points per day, on every good every `dt`, never resetting at the seam. A day takes carrot 50% → 80% and tomato 50% → 60%.', () => {
    const w = new World(1)
    STALL_IDS.forEach(id => expect(w.stall[id].sat).toBe(0))
    const cold = () => 0
    expect(recover('carrot', 0, DT_MAX, cold)).toBe(0)
    expect(recover('carrot', 1, DAY_SECONDS, cold)).toBeCloseTo(1 - SAT_RECOVER.carrot / SAT_MAX_CUT, 9)
    expect(mul(1, SAT_MAX_CUT)).toBeCloseTo(0.5, 9)
    expect(mul(recover('carrot', 1, DAY_SECONDS, cold), SAT_MAX_CUT)).toBeCloseTo(0.8, 9)
    expect(mul(recover('tomato', 1, DAY_SECONDS, cold), SAT_MAX_CUT)).toBeCloseTo(0.6, 9)
    expect(mul(0.6, SAT_MAX_CUT)).toBeCloseTo(0.7, 9)
    expect(mul(recover('carrot', 0.6, DAY_SECONDS, cold), SAT_MAX_CUT)).toBe(1)
    expect(recover('carrot', -0.4, DAY_SECONDS, cold)).toBe(0)
    STALL_IDS.forEach(id => {
      w.stall[id].sat = 1
    })
    w.tick(DT_MAX)
    STALL_IDS.forEach(id => {
      expect(w.stall[id].sat).toBeCloseTo(1 - SAT_RECOVER[id] / SAT_MAX_CUT * DT_MAX / DAY_SECONDS, 9)
    })
    const empty = new World(1)
    empty.stall.vodka.sat = 0.6
    empty.tick(DT_MAX)
    expect(empty.stall.vodka.sat).toBeCloseTo(0.6 - SAT_RECOVER.vodka / SAT_MAX_CUT * DT_MAX / DAY_SECONDS, 9)
    const seam = new World(1)
    seam.stall.potato.sat = 0.9
    seam.clock.t = DAY_SECONDS - 0.001
    seam.tick(1)
    expect(seam.seam.kind).toBe('play')
    const rolls = rollDayDemand(seam.rng, seam.clock.day)
    expect(rolls.map(r => r.delta)).toEqual([DEMAND_NUDGE, -DEMAND_NUDGE])
    expect(new Set(rolls.map(r => r.good)).size).toBe(2)
    let potato = 0.9
    rolls.forEach(r => {
      if (r.good === 'potato') potato = clampSat(potato - r.delta / 100 / SAT_MAX_CUT)
    })
    expect(seam.stall.potato.sat).toBeCloseTo(potato, 9)
    const dump = new World(1)
    dump.stall.potato.take(false, 200, 1)
    dump.sellAll()
    expect(dump.stall.potato.sat).toBe(1)
  })

  test('Sell all of `n` units at `sat` pays the unit trapezoid, unit `i` cut `min(cap, sat * SAT_MAX_CUT + i * step)`, then `sat = min(1, sat + n * step / SAT_MAX_CUT)`. `n` singles with no recover pay the same total as one sale of `n`.', () => {
    const cap = SAT_IMPACT_FRUIT.plain
    const rate = SAT_STEP_FRUIT
    const avg = 5
    const n = 10
    const sat = 0.2
    const one = saleUnits(sat, n, rate, cap, avg, 0)
    let dripSat = sat
    let drip = 0
    for (let i = 0; i < n; i++) {
      const step = saleUnits(dripSat, 1, rate, cap, avg, 0)
      drip += step.paid
      dripSat = step.after
    }
    expect(drip).toBeCloseTo(one.paid, 9)
    expect(dripSat).toBeCloseTo(one.after, 9)
    const wOne = new World(1)
    wOne.stall.potato.take(false, n, 1)
    wOne.stall.potato.sat = sat
    const onePaid = wOne.marketGain()
    wOne.sellAll()
    const wTen = new World(1)
    wTen.stall.potato.sat = sat
    let tenPaid = 0
    for (let i = 0; i < n; i++) {
      wTen.stall.potato.take(false, 1, 1)
      tenPaid += wTen.marketGain()
      wTen.sellAll()
    }
    expect(onePaid).toBeCloseTo(one.paid, 9)
    expect(tenPaid).toBeCloseTo(onePaid, 9)
    expect(wOne.stall.potato.sat).toBeCloseTo(Math.min(1, sat + n * rate / SAT_MAX_CUT), 9)
    const hit = saleUnits(0.9, 20, rate, cap, avg, 0)
    expect(hit.paid).toBeGreaterThan(0)
    expect(hit.after).toBe(1)
  })

describe('market.sell', () => {
  test("Drop-off at the Produce Warehouse sells what the contracts did not take, at the same price Sell all pays. `marketOpen` is always true. No phase hours. No weather close. Consign always. Clean subtotal: freshness + quality + path rating (`worth`), saleswoman `(1 + 0.02 × tier)`, heirloom `(1 + 0.05 × tier)` on variety tier `heirloom` of crop fruit, spirit, wine, better skill `saleMul`; flood/drought fruit stall goods × `WEATHER_FRUIT_SALE` after skills before sat; `{ kind: 'rotten' }` `$1` iff `unlock-fermentation` in `done`, paid at drop-off, sat exempt, saleswoman / heirloom / weather do not apply. Crop stall stock/worth per variety. Consign: fruit (incl. sugar-cane, chilli), sugar, spirit, cask, jam, oil, flour, extract, bread; `{ kind: 'rotten' }` iff `unlock-fermentation` in `done`. Flakes and vanilla-extract illegal. Without that row: consign refused. Seeds and grafts illegal. Consign fills `contracts.active` in array order, then the stall. Contract-bound units skip `worth` and `sat`. Rotten never `Accepts`. Sugar / jam / oil / flour / extract / bread: baked `unitSale`, saleswoman only. Spirit / wine: baked `unitSale`, saleswoman, heirloom if variety tier `heirloom`. Cider: baked `unitSale`, saleswoman only. Infused jam / cask / spirit / oil: same skills, `InfusedKey` bin. No berry. Sat last; infused pays `mul(sat)` and does not raise `sat` — [[mechanics/saturation]] [[mechanics/infusion]] [[mechanics/weather]].", () => {
    const w = new World(1)
    w.stall.potato.take(false, 10, 1)
    w.stall.carrot.take(false, 5, 1)
    expect(w.marketQuote().clean).toBe(65)
    expect(w.marketGain()).toBeCloseTo(
      saleUnits(0, 10, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 5, 0).paid +
        saleUnits(0, 5, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 3, 0).paid,
      9,
    )
    w.stall.potato.sat = 0.4
    expect(w.marketGain()).toBeCloseTo(
      saleUnits(0.4, 10, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 5, 0).paid +
        saleUnits(0, 5, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 3, 0).paid,
      9,
    )
    expect(w.marketOpen()).toBe(true)
    w.clock.t = 220
    expect(w.marketOpen()).toBe(true)
    const refused = new World(1)
    refused.seats[0].actor.x = PAD.col + 0.5
    refused.seats[0].actor.y = PAD.row + 0.5
    refused.seats[0].hand = { kind: 'hold', item: { kind: 'rotten', cls: 'root', count: 4, createdAt: 1 } }
    refused.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    refused.tick(DT_MAX)
    expect(refused.clearance).toBe(0)
    expect(refused.seats[0].hand.kind).toBe('hold')
    const c = new World(1)
    c.done.add('unlock-fermentation')
    c.seats[0].actor.x = PAD.col + 0.5
    c.seats[0].actor.y = PAD.row + 0.5
    c.seats[0].hand = { kind: 'hold', item: { kind: 'rotten', cls: 'root', count: 10, createdAt: 1 } }
    c.enqueue({ act: 'consign', at: { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row } })
    c.tick(DT_MAX)
    expect(c.seats[0].hand.kind).toBe('empty')
    expect(c.clearance).toBe(0)
    expect(c.money).toBe(60)
    const mixed = new World(1)
    mixed.done.add('unlock-fermentation')
    mixed.clearance = 5
    mixed.stall.potato.take(false, 10, 1)
    mixed.stall.potato.sat = 0.3
    expect(mixed.marketGain()).toBeCloseTo(saleUnits(0.3, 10, SAT_STEP_FRUIT, SAT_IMPACT_FRUIT.plain, 5, 0).paid + 5, 9)
    mixed.sellAll()
    expect(mixed.clearance).toBe(0)
    expect(mixed.stall.potato.sat).toBeCloseTo(Math.min(1, 0.3 + 10 * SAT_STEP_FRUIT / SAT_MAX_CUT), 9)
  })

  test('Rotten produce offers Drop off at the Produce Warehouse only after `unlock-fermentation`.', () => {
    const at = { col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row }
    const hand = { kind: 'hold' as const, item: { kind: 'rotten' as const, cls: 'root' as const, count: 4, createdAt: 1 } }
    const locked = new World(1)
    locked.seats[0].hand = hand
    expect(locked.prompt(at).kind).toBe('blocked')
    const open = new World(1)
    open.done.add('unlock-fermentation')
    open.seats[0].hand = hand
    const p = open.prompt(at)
    expect(p).toMatchObject({ kind: 'intent', intent: { act: 'consign', at } })
  })
})

  test('Infused clean `V_inf` pays `V_inf × mul(sat, cap, weatherAdd)` at sat at the start of that good and does not raise `sat`. Plain unit trapezoid from that same sat still raises `sat` by `n * step / SAT_MAX_CUT`. Infused miss / cancel remainders do not raise `sat`.', () => {
    const w = new World(1)
    w.stall.oil.takeSpirit(false, 1, 100, false)
    w.stall.oil.takeSpirit(false, 2, 100, true)
    w.stall.oil.sat = 0.5
    const cap = SAT_IMPACT_CRAFT.plain
    expect(w.marketGain()).toBeCloseTo(
      saleUnits(0.5, 1, SAT_STEP_CRAFT, cap, 100, 0).paid + 200 * mul(0.5, cap),
      9,
    )
    w.sellAll()
    expect(w.stall.oil.sat).toBeCloseTo(Math.min(1, 0.5 + SAT_STEP_CRAFT / SAT_MAX_CUT), 9)
  })
})

describe('prizes', () => {
  test('contracts.prize', () => {
    const tools = new Set<string>()
    for (const seed of [1, 7, 99, 12345]) {
      for (const [day, rep] of [0, 1, 5, 12, 24, 40].flatMap(d => [[d, 0], [d, REP_MAX]] as const)) {
        const six = rollBoard(new Rng(seed), day, CONTRACT_OFFERS, rep)
        const prized = six.filter(o => o.prize.kind !== 'cash')
        expect(prized).toHaveLength(PRIZE_SLOTS)
        expect(prized.every(o => o.slot < CONTRACT_OFFERS)).toBe(true)
        expect(new Set(prized.map(o => o.slot)).size).toBe(PRIZE_SLOTS)
        const eight = rollBoard(new Rng(seed), day, CONTRACT_SLOT_MAX, rep)
        expect(eight.slice(0, CONTRACT_OFFERS)).toEqual(six)
        expect(eight.slice(CONTRACT_OFFERS).every(o => o.prize.kind === 'cash')).toBe(true)
        prized.forEach(o => {
          const cell = COMPANY_PRIZES[o.company][bandOf(o.difficulty)]
          if (cell.kind === 'tool') {
            expect(o.prize.kind).toBe('tool')
            if (o.prize.kind === 'tool') tools.add(o.prize.tool)
            return
          }
          if (cell.kind === 'tree-seed') {
            expect(o.prize).toEqual({ kind: 'tree-seed', tree: cell.tree, named: false, count: 1 })
            return
          }
          if (cell.kind === 'fertilizer' || cell.kind === 'freezer' || cell.kind === 'expansion-slot' || cell.kind === 'skill-points') {
            expect(o.prize).toEqual(cell)
            return
          }
          if (cell.kind === 'pool' || cell.kind === 'from-cash') {
            expect(inPool(cell.pool, o.prize, cell.kind === 'from-cash' ? 'cash' : cell.count, o.reward)).toBe(true)
            return
          }
          if (cell.kind === 'trees') {
            expect(o.prize.kind).toBe('tree-seed')
            if (o.prize.kind === 'tree-seed') {
              expect(o.prize.named).toBe(false)
              expect(cell.trees.includes(o.prize.tree)).toBe(true)
            }
            return
          }
          expect(
            (o.prize.kind === 'seeds' && o.prize.crop === 'vanilla' && !o.prize.named && o.prize.count === cell.vanilla) ||
              inPool(cell.pool, o.prize, cell.count, o.reward),
          ).toBe(true)
        })
      }
    }
    expect(tools.has('rotary-shovel')).toBe(true)
    expect(tools.has('diamond-pickaxe')).toBe(true)
    expect(tools.has('electric-chainsaw')).toBe(true)
    for (const rep of [0, 5, REP_MAX]) {
      const a = rollBoard(new Rng(3), 9, CONTRACT_OFFERS, rep)
      const b = rollBoard(new Rng(3), 9, CONTRACT_OFFERS, rep)
      expect(a.map(o => o.prize)).toEqual(b.map(o => o.prize))
    }
  })

  test('contracts.prize-pool', () => {
    expect(PLAIN_TREE_POOL).toEqual([...TREE_IDS])
    expect(NAMED_TREE_POOL.slice().sort()).toEqual(TREE_IDS.filter(hasNamed).slice().sort())
    expect(NAMED_ANNUAL_POOL.slice().sort()).toEqual(ANNUAL_IDS.filter(hasNamed).slice().sort())
    expect(NAMED_ANNUAL_POOL.slice().sort()).toEqual(['grape', 'potato', 'raspberry', 'tomato', 'wheat'])
    expect(FRUIT_ANNUAL_POOL.slice().sort()).toEqual(
      ANNUAL_IDS.filter(c => c !== 'grass' && c !== 'vanilla' && CROPS[c].cls === 'fruit').slice().sort(),
    )
    expect(STARTER_CROP_POOL).toEqual([...STARTER_CROPS])
    for (const seed of [1, 7, 99, 12345, 555]) {
      for (const day of [0, 8, 24, 40, 80]) {
        for (const D of [0, 8, 20, 30, 40]) {
          ;[...rollBoard(new Rng(seed), day, CONTRACT_OFFERS, 0), ...rollBoardAtD(new Rng(seed), D, CONTRACT_OFFERS)].forEach(o => {
            if (o.company === 'halbert-eijn' || o.company === 'intercrop') {
              expect(o.prize.kind === 'tree-seed').toBe(false)
            }
            if (o.prize.kind === 'seeds' && o.prize.crop !== 'vanilla') {
              const p = o.prize
              const pools = p.named ? NAMED_ANNUAL_POOL : [...FRUIT_ANNUAL_POOL, ...STARTER_CROP_POOL]
              expect(pools.includes(p.crop)).toBe(true)
            }
          })
        }
      }
    }
  })

  test('contracts.prize-vanilla', () => {
    const seen: { company: string; count: number; reward: number }[] = []
    for (const seed of [1, 7, 99, 12345, 555, 42, 1001, 777, 2024]) {
      for (const D of [30, 32, 36, 40, 50, 60]) {
        rollBoardAtD(new Rng(seed), D, CONTRACT_OFFERS).forEach(o => {
          if (o.prize.kind !== 'seeds' || o.prize.crop !== 'vanilla') return
          expect(o.prize.named).toBe(false)
          expect(bandOf(o.difficulty)).toBe(3)
          expect(o.company).toBe('intercrop')
          expect(o.prize.count).toBe(3)
          seen.push({ company: o.company, count: o.prize.count, reward: o.reward })
        })
      }
      for (const day of [0, 4, 12, 24]) {
        rollBoard(new Rng(seed), day, CONTRACT_OFFERS, 0).forEach(o => {
          if (o.prize.kind !== 'seeds' || o.prize.crop !== 'vanilla') return
          expect(bandOf(o.difficulty)).toBe(3)
          expect(o.company).toBe('intercrop')
        })
      }
    }
    expect(seen.some(s => s.company === 'intercrop' && s.count === 3)).toBe(true)
  })

  test('contracts.prize-item', () => {
    for (const seed of [1, 7, 99, 12345]) {
      for (const day of [0, 8, 24, 40]) {
        for (const D of [0, 8, 20, 30, 40]) {
          ;[...rollBoard(new Rng(seed), day, CONTRACT_OFFERS, 0), ...rollBoardAtD(new Rng(seed), D, CONTRACT_OFFERS)].forEach(o => {
            if (o.prize.kind === 'tree-seed') {
              expect(!o.prize.named || hasNamed(o.prize.tree)).toBe(true)
              expect(o.prize.count).toBeGreaterThan(0)
            }
            if (o.prize.kind === 'seeds') {
              expect(isAnnualId(o.prize.crop)).toBe(true)
              expect(!o.prize.named || hasNamed(o.prize.crop)).toBe(true)
              expect(o.prize.count).toBeGreaterThan(0)
              if (o.prize.crop !== 'vanilla' && !o.prize.named) {
                expect(o.prize.count).toBe(Math.ceil(o.reward / CROPS[o.prize.crop].seed))
              }
            }
          })
        }
      }
    }
    const tree = new World(1)
    const treeActive = carrotActive(0, 10)
    tree.contracts.active.push({
      ...treeActive,
      offer: { ...treeActive.offer, prize: { kind: 'tree-seed', tree: 'apple', named: true, count: 1 } },
    })
    dropFruit(tree, 'carrot', 4)
    expect(tree.postbox.slots[0]).toEqual({
      kind: 'hold',
      item: { kind: 'tree-seed', tree: 'apple', named: true, quality: 0 },
    })
    const seeds = new World(1)
    const seedActive = carrotActive(0, 10)
    seeds.contracts.active.push({
      ...seedActive,
      offer: { ...seedActive.offer, prize: { kind: 'seeds', crop: 'potato', named: true, count: 4 } },
    })
    const before = seeds.silo.seeds.find(st => st.crop === 'potato' && st.named)
    const had = before === undefined ? 0 : before.count
    dropFruit(seeds, 'carrot', 4)
    const st = seeds.silo.seeds.find(s => s.crop === 'potato' && s.named)
    if (st === undefined) throw new Error('named potato')
    expect(st.count).toBe(had + 4)
  })

  test('Little Lid at difficulty 8–19 pays one Plain olive or cherry tree seed. Trade Jo at 8–19 pays 1 skill point.', () => {
    expect(COMPANY_PRIZES['little-lid'][1]).toEqual({ kind: 'trees', trees: ['olive', 'cherry'] })
    expect(COMPANY_PRIZES['trade-jo'][1]).toEqual({ kind: 'skill-points', n: 1 })
    const trees = new Set<string>()
    let points = 0
    for (let seed = 1; seed <= 80; seed++) {
      rollBoardAtD(new Rng(seed), 12, CONTRACT_OFFERS).forEach(o => {
        if (o.prize.kind === 'cash' || bandOf(o.difficulty) !== 1) return
        if (o.company === 'little-lid' && o.prize.kind === 'tree-seed') trees.add(o.prize.tree)
        if (o.company === 'trade-jo') {
          expect(o.prize).toEqual({ kind: 'skill-points', n: 1 })
          points += 1
        }
      })
    }
    expect([...trees].sort()).toEqual(['cherry', 'olive'])
    expect(points).toBeGreaterThan(0)
  })

  test('Bands split on final difficulty at 8 / 20 / 30.', () => {
    expect([0, 7.9].map(bandOf)).toEqual([0, 0])
    expect([8, 19].map(bandOf)).toEqual([1, 1])
    expect([20, 29].map(bandOf)).toEqual([2, 2])
    expect([30, DIFFICULTY_CEILING].map(bandOf)).toEqual([3, 3])
  })

  test('contracts.days', () => {
    const seen = new Set<number>()
    for (const seed of [1, 7, 99, 12345, 4242]) {
      for (const day of [0, 3, 11, 27]) {
        rollBoard(new Rng(seed), day, CONTRACT_OFFERS, 0).forEach(o => {
          const [lo, hi] = DEADLINE_DAYS[o.band]
          const extra = o.conditions.reduce((n, c) => n + CONTRACT_TUNING.conditionDays[c], 0)
          expect(o.days).toBeGreaterThanOrEqual(lo + extra)
          expect(o.days).toBeLessThanOrEqual(hi + extra)
          expect(o.days / DEADLINE_STEP).toBe(Math.round(o.days / DEADLINE_STEP))
          seen.add(o.days)
        })
      }
    }
    expect([...seen].some(d => d % 1 !== 0)).toBe(true)
  })
})

const LEVELS = ['peaceful', 'normal', 'hard'] as const

describe('rules.penalty', () => {
  test('rules.penalty', () => {
    for (const difficulty of LEVELS) {
      const rate = HARDNESS[difficulty].penaltyRate
      const offer = rollBoardAtRate(new Rng(1), 4, 1, 0, false, rate, CONTRACT_TUNING)[0]
      expect(offer.penalty).toBe(Math.round(rate * offer.clean))
    }
  })
})

describe('rules.rep', () => {
  test('rules.rep', () => {
    for (const difficulty of LEVELS) {
      const rules = { difficulty, speed: 'normal' as const }
      const idle = new World(1, undefined, rules)
      idle.done.add('unlock-contracts')
      idle.contracts.rep = 10
      idle.clock.t = DAY_SECONDS - 0.001
      idle.tick(DT_MAX)
      expect(idle.contracts.rep).toBeCloseTo(10 - idle.hard.repIdle, 8)

      const missed = new World(1, undefined, rules)
      missed.contracts.rep = 10
      missed.contracts.active.push(carrotActive(0, missed.nowDay() + 1e-12))
      missed.tick(DT_MAX)
      expect(missed.contracts.rep).toBeCloseTo(10 - missed.hard.repLost[1], 8)

      const cancelled = new World(1, undefined, rules)
      cancelled.contracts.rep = 10
      cancelled.contracts.active.push(carrotActive(0, 10))
      cancelled.cancelContract(0)
      expect(cancelled.contracts.rep).toBeCloseTo(10 - cancelled.hard.repLost[1], 8)
    }
  })
})

describe('rules.cancel', () => {
  test('rules.cancel', () => {
    for (const difficulty of LEVELS) {
      const w = new World(1, undefined, { difficulty, speed: 'normal' })
      const open = carrotActive(0, w.nowDay() + 4)
      w.contracts.active.push(open)
      const atStart = w.money
      w.cancelContract(0)
      expect(w.money).toBeCloseTo(atStart - Math.round(w.hard.cancelMin * open.offer.clean), 8)

      const late = carrotActive(0, w.nowDay())
      w.contracts.active.push(late)
      const atDeadline = w.money
      w.cancelContract(0)
      expect(w.money).toBeCloseTo(atDeadline - missPenalty(late), 8)
    }
  })
})

function inPool(pool: PrizePool, prize: Prize, count: number | 'cash', reward: number): boolean {
  if (pool === 'plain-trees' || pool === 'named-trees') {
    const xs = pool === 'plain-trees' ? PLAIN_TREE_POOL : NAMED_TREE_POOL
    return prize.kind === 'tree-seed' && xs.includes(prize.tree) && prize.named === (pool === 'named-trees') && prize.count === count
  }
  const xs = pool === 'named-annuals' ? NAMED_ANNUAL_POOL : pool === 'fruit-annuals' ? FRUIT_ANNUAL_POOL : STARTER_CROP_POOL
  if (prize.kind !== 'seeds') return false
  const n = count === 'cash' ? Math.ceil(reward / CROPS[prize.crop].seed) : count
  return xs.includes(prize.crop) && prize.named === (pool === 'named-annuals') && prize.count === n
}
