// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { BUTTON_PULSE, COUNTER_MAX, SENSOR_HOLD, SPRINKLER_TILE_RATE } from '../defs/items.ts'
import { PUMP_BASE, Tree } from './building.ts'
import { Act } from './log.ts'
import { digestHex, permit } from './mp.ts'
import { statsOf } from './modifiers.ts'
import { Plant } from './plant.ts'
import { dump, parse } from './feature-save/save.ts'
import { lookText } from './look.ts'
import { counterDial, evalDag, FertSensor, HarvestSensor, isSeqIn, Lamp, Lever, portXY, pourEligible, rawMap, readerRaw, WaterSensor, wouldCycle, type WireEnd } from './sensor.ts'
import { HAPPY_START } from '../defs/crops.ts'
import { HARDNESS } from '../defs/rules.ts'
import { makeTreeSoil, Soil, TREE_FERT_MAX, TREE_WATER_MID } from './soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { DT_MAX, World } from './world.ts'

const A = { col: 10, row: 12 }
const B = { col: 10, row: 13 }
const C = { col: 11, row: 12 }

const PUMP_EDGE = { axis: 'h' as const, col: PUMP_BASE.col, row: PUMP_BASE.row + 1 }
const PUMP_VERTEX = { col: PUMP_BASE.col + 1, row: PUMP_BASE.row + 1 }
const PUMP_PLOT = { col: PUMP_BASE.col, row: PUMP_BASE.row + 1 }

function ready(w: World): void {
  w.done.add('unlock-irrigation')
  w.done.add('unlock-auto-irrigation')
  w.done.add('unlock-adv-irrigation')
  w.done.add('unlock-sensors')
  w.done.add('unlock-advanced-sensors')
  w.done.add('unlock-smart-irrigation')
  w.money = 999
}

function put(
  w: World,
  id:
    | 'buy-lever'
    | 'buy-button'
    | 'buy-lamp'
    | 'buy-not'
    | 'buy-logic'
    | 'buy-pulser'
    | 'buy-counter'
    | 'buy-sensor-water'
    | 'buy-sensor-fert'
    | 'buy-sensor-harvest'
    | 'buy-sensor-day'
    | 'buy-sensor-variety'
    | 'buy-sensor-weather'
    | 'buy-water-system'
    | 'buy-vehicle-detector'
    | 'buy-traffic-light'
    | 'buy-dispatch',
  at: { col: number; row: number },
): void {
  w.buy(id)
  w.confirmPlace(at)
}

function putLogic(w: World, at: { col: number; row: number }, mode: 'or' | 'and' = 'or'): void {
  put(w, 'buy-logic', at)
  if (mode === 'and') w.tuneSensor({ k: 'logic', at, mode: 'and' })
}

function grow(
  w: World,
  at: { col: number; row: number },
  kind: 'growing' | 'ripe',
  water: number,
  fert = 1,
): void {
  w.setCell(at, { kind, soil: new Soil(water, fert, WEED_CHANCE), plant: new Plant('carrot', false, 0) })
}

describe('1.6 sensors', () => {
  test('Dump wires and valveHold. Empty farm hydrates.', () => {
    const w = new World(1)
    const s = dump(w)
    expect(s.wires).toEqual([])
    expect(s.valveHold).toEqual([])
    expect(parse(JSON.stringify(s)).ok).toBe(true)
  })

  test('New wire that would cycle: no-op.', () => {
    const from = { kind: 'cell' as const, at: A, port: 'out' as const }
    const to = { kind: 'cell' as const, at: B, port: 'in' as const }
    const combo = () => false
    expect(wouldCycle([], from, to, combo)).toBe(false)
    expect(wouldCycle([{ from, to }], to, from, combo)).toBe(true)
    expect(wouldCycle([], from, from, combo)).toBe(true)
    const w = new World(1)
    ready(w)
    put(w, 'buy-not', A)
    put(w, 'buy-not', B)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    expect(w.wires).toHaveLength(1)
    w.armWire({ kind: 'cell', at: B, port: 'out' })
    const place = w.seats[0].place
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    expect(w.wires).toHaveLength(1)
    expect(w.seats[0].place).toEqual(place)
    expect(w.promptHit({ kind: 'port', end: { kind: 'cell', at: A, port: 'in' } })).toEqual({
      kind: 'blocked',
      text: 'Cannot loop',
    })
  })

  test('Sequential cut through lever / pulser / counter in is legal. Combo cycle Cannot loop. Q0→NOT→Q1 next tick.', () => {
    const seqSelf = (end: WireEnd) =>
      isSeqIn(end, new Lever({ shape: 'rect', col: A.col, row: A.row, w: 1, h: 1 }))
    expect(
      wouldCycle(
        [],
        { kind: 'cell', at: A, port: 'out' },
        { kind: 'cell', at: A, port: 'in' },
        seqSelf,
      ),
    ).toBe(false)
    expect(
      wouldCycle(
        [],
        { kind: 'cell', at: A, port: 'out' },
        { kind: 'cell', at: A, port: 'in' },
        () => false,
      ),
    ).toBe(true)
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    putLogic(w, B, 'and')
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in-l' })
    w.armWire({ kind: 'cell', at: B, port: 'out' })
    expect(w.promptHit({ kind: 'port', end: { kind: 'cell', at: A, port: 'in' } })).toEqual({ kind: 'place', text: 'Place' })
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    expect(w.wires).toHaveLength(2)
    const p = new World(1)
    ready(p)
    put(p, 'buy-pulser', A)
    put(p, 'buy-not', B)
    p.armWire({ kind: 'cell', at: A, port: 'out' })
    p.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    p.armWire({ kind: 'cell', at: B, port: 'out' })
    p.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    expect(p.wires).toHaveLength(2)
    const self = new World(1)
    ready(self)
    put(self, 'buy-lever', A)
    self.armWire({ kind: 'cell', at: A, port: 'out' })
    self.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    expect(self.wires).toHaveLength(1)
    const gate = new World(1)
    ready(gate)
    put(gate, 'buy-not', A)
    gate.armWire({ kind: 'cell', at: A, port: 'out' })
    const gPlace = gate.seats[0].place
    gate.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    expect(gate.wires).toHaveLength(0)
    expect(gate.seats[0].place).toEqual(gPlace)
    expect(gate.promptHit({ kind: 'port', end: { kind: 'cell', at: A, port: 'in' } })).toEqual({
      kind: 'blocked',
      text: 'Cannot loop',
    })
    const andOr = new World(1)
    ready(andOr)
    putLogic(andOr, A, 'and')
    put(andOr, 'buy-logic', B)
    andOr.armWire({ kind: 'cell', at: A, port: 'out' })
    andOr.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in-l' })
    andOr.armWire({ kind: 'cell', at: B, port: 'out' })
    const aoPlace = andOr.seats[0].place
    andOr.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in-l' })
    expect(andOr.wires).toHaveLength(1)
    expect(andOr.seats[0].place).toEqual(aoPlace)
    const q0 = { col: 10, row: 10 }
    const nAt = { col: 11, row: 10 }
    const q1 = { col: 12, row: 10 }
    const clk = { col: 10, row: 11 }
    const chain = new World(1)
    ready(chain)
    put(chain, 'buy-lever', q0)
    put(chain, 'buy-not', nAt)
    put(chain, 'buy-lever', q1)
    put(chain, 'buy-lever', clk)
    chain.armWire({ kind: 'cell', at: clk, port: 'out' })
    chain.placeWire({ kind: 'cell', at: clk, port: 'out' }, { kind: 'cell', at: q0, port: 'in' })
    chain.armWire({ kind: 'cell', at: q0, port: 'out' })
    chain.placeWire({ kind: 'cell', at: q0, port: 'out' }, { kind: 'cell', at: nAt, port: 'in' })
    chain.armWire({ kind: 'cell', at: nAt, port: 'out' })
    chain.placeWire({ kind: 'cell', at: nAt, port: 'out' }, { kind: 'cell', at: q1, port: 'in' })
    const Q0 = chain.cell(q0)
    const Q1 = chain.cell(q1)
    const nt = chain.cell(nAt)
    if (Q0.kind !== 'lever' || Q1.kind !== 'lever' || nt.kind !== 'not') throw new Error('chain')
    Q0.on = true
    Q0.out = 1
    chain.tick(DT_MAX)
    expect(nt.out).toBe(0)
    expect(Q1.on).toBe(false)
    chain.enqueue({ act: 'toggle', at: clk })
    chain.seats[0].actor.x = clk.col + 0.5
    chain.seats[0].actor.y = clk.row + 0.5
    chain.tick(DT_MAX)
    expect(Q0.on).toBe(false)
    expect(Q1.on).toBe(false)
    chain.tick(DT_MAX)
    expect(Q1.on).toBe(true)
  })

  test('One clock from 9 (1001) goes to 0 (0000) through sequential feedback.', () => {
    const w = new World(1)
    ready(w)
    const q0 = { col: 10, row: 10 }
    const q1 = { col: 11, row: 10 }
    const q2 = { col: 12, row: 10 }
    const q3 = { col: 13, row: 10 }
    const n1 = { col: 11, row: 11 }
    const n2 = { col: 12, row: 11 }
    const a01 = { col: 10, row: 12 }
    const a23 = { col: 11, row: 12 }
    const is9 = { col: 12, row: 12 }
    const wrap = { col: 13, row: 12 }
    const clk = { col: 10, row: 13 }
    put(w, 'buy-lever', q0)
    put(w, 'buy-lever', q1)
    put(w, 'buy-lever', q2)
    put(w, 'buy-lever', q3)
    put(w, 'buy-lever', clk)
    put(w, 'buy-not', n1)
    put(w, 'buy-not', n2)
    putLogic(w, a01, 'and')
    putLogic(w, a23, 'and')
    putLogic(w, is9, 'and')
    putLogic(w, wrap, 'and')
    const wire = (from: { col: number; row: number }, fp: 'out', to: { col: number; row: number }, tp: 'in' | 'in-l' | 'in-r') => {
      w.armWire({ kind: 'cell', at: from, port: fp })
      w.placeWire({ kind: 'cell', at: from, port: fp }, { kind: 'cell', at: to, port: tp })
    }
    wire(q0, 'out', a01, 'in-l')
    wire(n1, 'out', a01, 'in-r')
    wire(n2, 'out', a23, 'in-l')
    wire(q3, 'out', a23, 'in-r')
    wire(a01, 'out', is9, 'in-l')
    wire(a23, 'out', is9, 'in-r')
    wire(is9, 'out', wrap, 'in-l')
    wire(clk, 'out', wrap, 'in-r')
    wire(q1, 'out', n1, 'in')
    wire(q2, 'out', n2, 'in')
    wire(clk, 'out', q0, 'in')
    wire(wrap, 'out', q3, 'in')
    expect(w.wires).toHaveLength(12)
    const bits = [q0, q1, q2, q3].map(at => {
      const c = w.cell(at)
      if (c.kind !== 'lever') throw new Error('lever')
      return c
    })
    bits[0].on = true
    bits[0].out = 1
    bits[0].prev = 0
    bits[3].on = true
    bits[3].out = 1
    bits[3].prev = 0
    w.tick(DT_MAX)
    expect(bits.map(b => b.on)).toEqual([true, false, false, true])
    w.enqueue({ act: 'toggle', at: clk })
    w.seats[0].actor.x = clk.col + 0.5
    w.seats[0].actor.y = clk.row + 0.5
    w.tick(DT_MAX)
    expect(bits.map(b => b.on)).toEqual([false, false, false, false])
  })

  test('Button: high exactly BUTTON_PULSE ticks.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-button', A)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    const b = w.cell(A)
    if (b.kind !== 'button') throw new Error('button')
    expect(b.out).toBe(1)
    for (let i = 0; i < BUTTON_PULSE - 1; i++) {
      w.tick(DT_MAX)
      const c = w.cell(A)
      if (c.kind !== 'button') throw new Error('button')
      expect(c.out).toBe(1)
    }
    w.tick(DT_MAX)
    const d = w.cell(A)
    if (d.kind !== 'button') throw new Error('button')
    expect(d.out).toBe(0)
  })

  test('evalDag lever to lamp.', () => {
    const lever = new Lever({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    lever.on = true
    lever.out = 1
    const lamp = new Lamp({ shape: 'rect', col: 0, row: 1, w: 1, h: 1 })
    const sensors = new Map<string, typeof lever | typeof lamp>([
      ['0,0', lever],
      ['0,1', lamp],
    ])
    evalDag({
      sensors,
      wires: [
        {
          from: { kind: 'cell', at: { col: 0, row: 0 }, port: 'out' },
          to: { kind: 'cell', at: { col: 0, row: 1 }, port: 'in' },
        },
      ],
      valves: new Map(),
      sprinklers: new Map(),
      raw: rawMap(new Map()),
      machines: new Map(),
      stores: new Map(),
      pumps: new Map(),
    })
    expect(lever.out).toBe(1)
    expect(lamp.inn).toBe(1)
  })

  test('Fan-out: one lever drives two lamps.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-lamp', B)
    put(w, 'buy-lamp', C)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: C, port: 'in' })
    expect(w.wires).toHaveLength(2)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    const l1 = w.cell(B)
    const l2 = w.cell(C)
    if (l1.kind !== 'lamp' || l2.kind !== 'lamp') throw new Error('lamp')
    expect(l1.inn).toBe(1)
    expect(l2.inn).toBe(1)
  })

  test('Guest placeWire permitted; guest placePipe permitted.', () => {
    const from = { kind: 'cell' as const, at: A, port: 'out' as const }
    const to = { kind: 'cell' as const, at: B, port: 'in' as const }
    expect(permit({ a: Act.placeWire, t: 0, p: 1, from, to })).toBe(true)
    expect(permit({ a: Act.armWire, t: 0, p: 1, from })).toBe(true)
    expect(permit({ a: Act.placePipe, t: 0, p: 1, e: { axis: 'h', col: 0, row: 0 } })).toBe(true)
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-lever', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-pipe', c: [0, 0] })).toBe(true)
  })

  test('Fan-in OR: two levers, one lamp, both wires stay; lamp high if either is.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-lever', C)
    put(w, 'buy-lamp', B)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    w.armWire({ kind: 'cell', at: C, port: 'out' })
    w.placeWire({ kind: 'cell', at: C, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    expect(w.wires).toHaveLength(2)
    w.tick(DT_MAX)
    const off = w.cell(B)
    if (off.kind !== 'lamp') throw new Error('lamp')
    expect(off.inn).toBe(0)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    const aOn = w.cell(B)
    if (aOn.kind !== 'lamp') throw new Error('lamp')
    expect(aOn.inn).toBe(1)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    w.enqueue({ act: 'toggle', at: C })
    w.seats[0].actor.x = C.col + 0.5
    w.seats[0].actor.y = C.row + 0.5
    w.tick(DT_MAX)
    const cOn = w.cell(B)
    if (cOn.kind !== 'lamp') throw new Error('lamp')
    expect(cOn.inn).toBe(1)
  })

  test('Toggle A→B: wires length 0.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-lamp', B)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    expect(w.wires).toHaveLength(1)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    expect(w.wires).toHaveLength(0)
  })

  test('Direct path unique on node pair (A→AND in-l then A→AND in-r removes, does not stack).', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    putLogic(w, B, 'and')
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in-l' })
    expect(w.wires).toHaveLength(1)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in-r' })
    expect(w.wires).toHaveLength(0)
  })

  test('Lamp portXY in is top.', () => {
    expect(portXY({ kind: 'cell', at: { col: 4, row: 7 }, port: 'in' }, ['in'])).toEqual({ x: 4.5, y: 7 })
    expect(portXY({ kind: 'cell', at: { col: 4, row: 7 }, port: 'in' }, ['in', 'out'])).toEqual({ x: 4.5, y: 7 })
  })

  test('isolated water-system out stays 0.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-water-system', A)
    w.cancelPlace()
    w.tick(DT_MAX)
    const c = w.cell(A)
    if (c.kind !== 'water-system') throw new Error('water-system')
    expect(c.out).toBe(0)
    expect(lookText(w, { kind: 'cell', at: A }, false).split('\n')[0]).toBe(
      'Water-system sensor - no pipes around sensor!',
    )
  })

  test('Dump wires + sensor cells. Sku.need required.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-lamp', B)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    const s = dump(w)
    expect(s.wires).toHaveLength(1)
    const loaded = parse(JSON.stringify(s))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.world.wires).toHaveLength(1)
    expect(loaded.world.cell(A).kind).toBe('lever')
  })

  test('3×3 does not read plants outside the square; center building is not a plant.', () => {
    const origin = { col: 5, row: 5 }
    const s = new WaterSensor({ shape: 'rect', col: origin.col, row: origin.row, w: 1, h: 1 })
    const cells = new Map([
      [
        '5,5',
        { kind: 'growing' as const, soil: new Soil(0, 1, WEED_CHANCE), plant: new Plant('carrot', false, 0) },
      ],
    ])
    const at = (c: { col: number; row: number }) => cells.get(`${c.col},${c.row}`)
    const around = [
      { col: 4, row: 4 },
      { col: 5, row: 4 },
      { col: 6, row: 4 },
      { col: 4, row: 5 },
      { col: 6, row: 5 },
      { col: 4, row: 6 },
      { col: 5, row: 6 },
      { col: 6, row: 6 },
    ]
    expect(readerRaw(s, around, at, [])).toBe(0)
    cells.set('7,5', { kind: 'growing', soil: new Soil(0, 1, WEED_CHANCE), plant: new Plant('carrot', false, 0) })
    expect(readerRaw(s, around, at, [])).toBe(0)
    const w = new World(1)
    ready(w)
    put(w, 'buy-sensor-water', A)
    grow(w, { col: A.col + 2, row: A.row }, 'growing', 0)
    w.tick(DT_MAX)
    const far = w.cell(A)
    if (far.kind !== 'sensor-water') throw new Error('water')
    expect(far.out).toBe(0)
    grow(w, { col: A.col + 1, row: A.row }, 'growing', 0)
    w.tick(DT_MAX)
    const near = w.cell(A)
    if (near.kind !== 'sensor-water') throw new Error('water')
    expect(near.out).toBe(1)
  })

  test('Water sensor wilt/over boxes.', () => {
    const wilt = new World(1)
    ready(wilt)
    put(wilt, 'buy-sensor-water', A)
    wilt.tuneWater(A, true, false)
    grow(wilt, B, 'growing', 0)
    wilt.tick(DT_MAX)
    const w1 = wilt.cell(A)
    if (w1.kind !== 'sensor-water') throw new Error('water')
    expect(w1.out).toBe(1)
    const over = new World(1)
    ready(over)
    put(over, 'buy-sensor-water', A)
    over.tuneWater(A, true, false)
    grow(over, B, 'growing', 2)
    over.tick(DT_MAX)
    const w2 = over.cell(A)
    if (w2.kind !== 'sensor-water') throw new Error('water')
    expect(w2.out).toBe(0)
    const drown = new World(1)
    ready(drown)
    put(drown, 'buy-sensor-water', A)
    drown.tuneWater(A, false, true)
    grow(drown, B, 'growing', 2)
    drown.tick(DT_MAX)
    const w3 = drown.cell(A)
    if (w3.kind !== 'sensor-water') throw new Error('water')
    expect(w3.out).toBe(1)
    const off = new World(1)
    ready(off)
    put(off, 'buy-sensor-water', A)
    off.tuneWater(A, false, false)
    grow(off, B, 'growing', 0)
    off.tick(DT_MAX)
    const w4 = off.cell(A)
    if (w4.kind !== 'sensor-water') throw new Error('water')
    expect(w4.out).toBe(0)
    const both = new World(1)
    ready(both)
    put(both, 'buy-sensor-water', A)
    grow(both, B, 'growing', 2)
    both.tick(DT_MAX)
    const w5 = both.cell(A)
    if (w5.kind !== 'sensor-water') throw new Error('water')
    expect(w5.out).toBe(1)
    const ripe = new World(1)
    ready(ripe)
    put(ripe, 'buy-sensor-water', A)
    grow(ripe, B, 'ripe', 0)
    ripe.tick(DT_MAX)
    const w6 = ripe.cell(A)
    if (w6.kind !== 'sensor-water') throw new Error('water')
    expect(w6.out).toBe(1)
  })

  test('Harvest any/all.', () => {
    const anyRipe = new World(1)
    ready(anyRipe)
    put(anyRipe, 'buy-sensor-harvest', A)
    grow(anyRipe, B, 'ripe', 1)
    anyRipe.tick(DT_MAX)
    const a1 = anyRipe.cell(A)
    if (a1.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a1.mode).toBe('any')
    expect(a1.out).toBe(1)
    const anyGrow = new World(1)
    ready(anyGrow)
    put(anyGrow, 'buy-sensor-harvest', A)
    grow(anyGrow, B, 'growing', 1)
    anyGrow.tick(DT_MAX)
    const a2 = anyGrow.cell(A)
    if (a2.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a2.out).toBe(0)
    const allRipe = new World(1)
    ready(allRipe)
    put(allRipe, 'buy-sensor-harvest', A)
    allRipe.tuneHarvest(A, 'all')
    grow(allRipe, B, 'ripe', 1)
    allRipe.tick(DT_MAX)
    const a3 = allRipe.cell(A)
    if (a3.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a3.out).toBe(1)
    const allMix = new World(1)
    ready(allMix)
    put(allMix, 'buy-sensor-harvest', A)
    allMix.tuneHarvest(A, 'all')
    grow(allMix, B, 'ripe', 1)
    grow(allMix, C, 'growing', 1)
    allMix.tick(DT_MAX)
    const a4 = allMix.cell(A)
    if (a4.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a4.out).toBe(0)
    const empty = new World(1)
    ready(empty)
    put(empty, 'buy-sensor-harvest', A)
    empty.tuneHarvest(A, 'all')
    empty.tick(DT_MAX)
    const a5 = empty.cell(A)
    if (a5.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a5.out).toBe(0)
    const trees = new World(1)
    ready(trees)
    put(trees, 'buy-sensor-harvest', A)
    trees.setCell(
      B,
      new Tree(
        'apple',
        { shape: 'rect', col: B.col, row: B.row, w: 1, h: 2 },
        makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE),
        HAPPY_START,
        1,
        1,
        { kind: 'on', daysLeft: 1 },
      ),
    )
    trees.tick(DT_MAX)
    const a6 = trees.cell(A)
    if (a6.kind !== 'sensor-harvest') throw new Error('harvest')
    expect(a6.out).toBe(0)
    const s = new HarvestSensor({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    s.mode = 'any'
    expect(readerRaw(s, [], () => undefined, [])).toBe(0)
    const water = new WaterSensor({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    const fert = new FertSensor({ shape: 'rect', col: 0, row: 0, w: 1, h: 1 })
    const dry = new Tree(
      'apple',
      { shape: 'rect', col: B.col, row: B.row, w: 1, h: 2 },
      makeTreeSoil(0, 0, WEED_CHANCE),
      HAPPY_START,
      0,
    )
    const cells = new Map<string, Tree>([
      [`${B.col},${B.row}`, dry],
      [`${B.col},${B.row + 1}`, dry],
    ])
    const at = (c: { col: number; row: number }) => cells.get(`${c.col},${c.row}`)
    const around = [B, { col: B.col, row: B.row + 1 }]
    expect(readerRaw(water, around, at, [])).toBe(1)
    expect(readerRaw(fert, around, at, [])).toBe(1)
  })

  test('Water sensor hold: output edge then hold SENSOR_HOLD ticks.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-sensor-water', A)
    grow(w, B, 'growing', 0)
    w.tick(DT_MAX)
    const on = w.cell(A)
    if (on.kind !== 'sensor-water') throw new Error('water')
    expect(on.out).toBe(1)
    w.setCell(B, { kind: 'empty', soil: new Soil(1, 1, WEED_CHANCE) })
    for (let i = 0; i < SENSOR_HOLD - 1; i++) {
      w.tick(DT_MAX)
      const c = w.cell(A)
      if (c.kind !== 'sensor-water') throw new Error('water')
      expect(c.out).toBe(1)
    }
    w.tick(DT_MAX)
    const off = w.cell(A)
    if (off.kind !== 'sensor-water') throw new Error('water')
    expect(off.out).toBe(0)
  })

  test('pourEligible: unwired on; wired follows inn. Unwired ≠ low.', () => {
    expect(pourEligible(false, 0)).toBe(true)
    expect(pourEligible(false, 1)).toBe(true)
    expect(pourEligible(true, 0)).toBe(false)
    expect(pourEligible(true, 1)).toBe(true)
  })

  test('Water-system joins net like tap. High iff sprinkler want > stored. Taps/stills not in demand. SENSOR_HOLD. Pre-eval pourEligible.', () => {
    const wsAt = { col: 10, row: 18 }
    const v = { col: 10, row: 18 }
    const pipe = { axis: 'h' as const, col: 10, row: 18 }
    const cropAt = { col: 9, row: 17 }
    const tapAt = { col: 11, row: 18 }
    const stillAt = { col: 8, row: 18 }
    const isolated = new World(1)
    ready(isolated)
    isolated.done.add('unlock-auto-irrigation')
    isolated.done.add('unlock-fermentation')
    put(isolated, 'buy-water-system', wsAt)
    isolated.buy('buy-pipe')
    isolated.placePipe(pipe)
    isolated.buy('buy-sprinkler')
    isolated.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    const ws0 = isolated.cell(wsAt)
    if (ws0.kind !== 'water-system') throw new Error('water-system')
    const net0 = isolated.netOfCell(ws0.base)
    expect(net0).toBeDefined()
    expect(net0?.waterSystems).toContain(ws0)
    isolated.tick(DT_MAX)
    const dry = isolated.cell(wsAt)
    if (dry.kind !== 'water-system') throw new Error('water-system')
    expect(dry.out).toBe(0)
    grow(isolated, cropAt, 'growing', 1)
    isolated.tick(DT_MAX)
    const high = isolated.cell(wsAt)
    if (high.kind !== 'water-system') throw new Error('water-system')
    expect(high.out).toBe(1)
    isolated.buy('buy-tap')
    isolated.confirmPlace(tapAt)
    isolated.buy('buy-still')
    isolated.confirmPlace(stillAt)
    const netTap = isolated.netOfCell(ws0.base)
    expect(netTap?.taps).toHaveLength(1)
    expect(netTap?.stills).toHaveLength(1)
    const tapOnly = new World(1)
    ready(tapOnly)
    tapOnly.done.add('unlock-irrigation')
    tapOnly.done.add('unlock-auto-irrigation')
    put(tapOnly, 'buy-water-system', wsAt)
    tapOnly.buy('buy-pipe')
    tapOnly.placePipe(pipe)
    tapOnly.buy('buy-tap')
    tapOnly.confirmPlace(tapAt)
    tapOnly.tick(DT_MAX)
    const t1 = tapOnly.cell(wsAt)
    if (t1.kind !== 'water-system') throw new Error('water-system')
    expect(t1.out).toBe(0)
    isolated.setCell(cropAt, { kind: 'empty', soil: new Soil(1, 1, WEED_CHANCE) })
    for (let i = 0; i < SENSOR_HOLD - 1; i++) {
      isolated.tick(DT_MAX)
      const c = isolated.cell(wsAt)
      if (c.kind !== 'water-system') throw new Error('water-system')
      expect(c.out).toBe(1)
    }
    isolated.tick(DT_MAX)
    const heldOff = isolated.cell(wsAt)
    if (heldOff.kind !== 'water-system') throw new Error('water-system')
    expect(heldOff.out).toBe(0)
    const pre = new World(1)
    ready(pre)
    pre.done.add('unlock-irrigation')
    pre.done.add('unlock-auto-irrigation')
    put(pre, 'buy-water-system', wsAt)
    put(pre, 'buy-lever', A)
    pre.buy('buy-pipe')
    pre.placePipe(pipe)
    pre.buy('buy-sprinkler')
    pre.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    grow(pre, cropAt, 'growing', 1)
    pre.armWire({ kind: 'cell', at: A, port: 'out' })
    pre.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'sprinkler', at: v, port: 'in' })
    pre.tick(DT_MAX)
    const p0 = pre.cell(wsAt)
    if (p0.kind !== 'water-system') throw new Error('water-system')
    expect(p0.out).toBe(0)
    pre.enqueue({ act: 'toggle', at: A })
    pre.seats[0].actor.x = A.col + 0.5
    pre.seats[0].actor.y = A.row + 0.5
    pre.tick(DT_MAX)
    const p1 = pre.cell(wsAt)
    if (p1.kind !== 'water-system') throw new Error('water-system')
    expect(p1.out).toBe(0)
    const spr = pre.sprinklerAt(v)
    if (spr === undefined) throw new Error('sprinkler')
    expect(spr.inn).toBe(1)
    pre.tick(DT_MAX)
    const p2 = pre.cell(wsAt)
    if (p2.kind !== 'water-system') throw new Error('water-system')
    expect(p2.out).toBe(1)
  })

  test('Valve: unwired manual; wired follows the held input; hold; wire drops on delete; guest wires, places, and clicks.', () => {
    const e = PUMP_EDGE
    const v = PUMP_VERTEX
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    w.buy('buy-valve')
    w.placePipe(e)
    expect(w.hasValve(e)).toBe(true)
    expect(w.valveWired(e)).toBe(false)
    expect(w.conducts(e)).toBe(true)
    w.buy('buy-sprinkler')
    w.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    grow(w, PUMP_PLOT, 'growing', 0.5)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'valve', e, port: 'in' })
    expect(w.valveWired(e)).toBe(true)
    expect(w.conducts(e)).toBe(false)
    w.clickValve(e)
    expect(w.seats[0].queue).toEqual([])
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    expect(w.conducts(e)).toBe(true)
    expect(w.rate(v)).toBeGreaterThan(0)
    w.armDelete()
    w.deleteWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'valve', e, port: 'in' })
    expect(w.valveWired(e)).toBe(false)
    expect(w.conducts(e)).toBe(true)
    expect(permit({ a: Act.placePipe, t: 0, p: 1, e })).toBe(true)
    expect(permit({ a: Act.clickValve, t: 0, p: 1, e })).toBe(true)
    const s = dump(w)
    expect(s.valveHold).toHaveLength(0)
    expect(s.segments.some(seg => seg.gate.kind === 'valve')).toBe(true)
  })

  test('Wired valve holds after its wire goes high then low.', () => {
    const e = PUMP_EDGE
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    w.buy('buy-valve')
    w.placePipe(e)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'valve', e, port: 'in' })
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    expect(w.conducts(e)).toBe(true)
    w.enqueue({ act: 'toggle', at: A })
    w.tick(DT_MAX)
    for (let i = 0; i < SENSOR_HOLD - 1; i++) {
      expect(w.conducts(e)).toBe(true)
      w.tick(DT_MAX)
    }
    expect(w.conducts(e)).toBe(false)
  })

  test('Smart irrigation: unwired on; wired held in; digest distinguishes; wire before unlock is a no-op; dial unchanged; pour this tick.', () => {
    const v = PUMP_VERTEX
    const cropAt = PUMP_PLOT
    const unwired = new World(1)
    ready(unwired)
    unwired.done.add('unlock-irrigation')
    unwired.done.add('unlock-auto-irrigation')
    unwired.buy('buy-pipe')
    unwired.placePipe(PUMP_EDGE)
    unwired.buy('buy-sprinkler')
    unwired.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    const soilU = new Soil(0.5, 1, WEED_CHANCE)
    unwired.setCell(cropAt, { kind: 'growing', soil: soilU, plant: new Plant('carrot', false, 0) })
    unwired.tick(DT_MAX)
    expect(soilU.water).toBeGreaterThan(0.5)
    expect(unwired.rate(v)).toBeCloseTo(SPRINKLER_TILE_RATE, 9)
    const locked = new World(1)
    locked.done.add('unlock-sensors')
    locked.done.add('unlock-irrigation')
    locked.done.add('unlock-auto-irrigation')
    locked.money = 999
    put(locked, 'buy-lever', A)
    locked.buy('buy-sprinkler')
    locked.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    locked.armWire({ kind: 'cell', at: A, port: 'out' })
    locked.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'sprinkler', at: v, port: 'in' })
    expect(locked.wires).toHaveLength(0)
    const wired = new World(1)
    ready(wired)
    wired.done.add('unlock-auto-irrigation')
    wired.done.add('unlock-smart-irrigation')
    put(wired, 'buy-lever', A)
    wired.buy('buy-pipe')
    wired.placePipe(PUMP_EDGE)
    wired.buy('buy-sprinkler')
    wired.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    wired.armWire({ kind: 'cell', at: A, port: 'out' })
    wired.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'sprinkler', at: v, port: 'in' })
    expect(wired.wires).toHaveLength(1)
    const soilOff = new Soil(0.5, 1, WEED_CHANCE)
    wired.setCell(cropAt, { kind: 'growing', soil: soilOff, plant: new Plant('carrot', false, 0) })
    wired.tick(DT_MAX)
    expect(soilOff.water).toBeLessThan(0.5)
    expect(wired.rate(v)).toBe(0)
    const sprLow = wired.sprinklerAt(v)
    if (sprLow === undefined) throw new Error('sprinkler')
    expect(sprLow.inn).toBe(0)
    const twin = new World(1)
    ready(twin)
    twin.done.add('unlock-irrigation')
    twin.done.add('unlock-auto-irrigation')
    put(twin, 'buy-lever', A)
    twin.buy('buy-pipe')
    twin.placePipe(PUMP_EDGE)
    twin.buy('buy-sprinkler')
    twin.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    twin.setCell(cropAt, { kind: 'growing', soil: new Soil(0.5, 1, WEED_CHANCE), plant: new Plant('carrot', false, 0) })
    twin.tick(DT_MAX)
    const clone = new World(1)
    ready(clone)
    clone.done.add('unlock-irrigation')
    clone.done.add('unlock-auto-irrigation')
    put(clone, 'buy-lever', A)
    clone.buy('buy-pipe')
    clone.placePipe(PUMP_EDGE)
    clone.buy('buy-sprinkler')
    clone.placeSprinkler({ variant: 'basic', at: v, tune: { kind: 'flat' }, inn: 0, hold: 0 })
    clone.armWire({ kind: 'cell', at: A, port: 'out' })
    clone.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'sprinkler', at: v, port: 'in' })
    clone.setCell(cropAt, { kind: 'growing', soil: new Soil(0.5, 1, WEED_CHANCE), plant: new Plant('carrot', false, 0) })
    clone.tick(DT_MAX)
    expect(clone.sprinklerAt(v)?.inn).toBe(0)
    expect(twin.sprinklerAt(v)?.inn).toBe(0)
    expect(digestHex(clone)).not.toBe(digestHex(twin))
    wired.enqueue({ act: 'toggle', at: A })
    wired.seats[0].actor.x = A.col + 0.5
    wired.seats[0].actor.y = A.row + 0.5
    const before = soilOff.water
    wired.tick(DT_MAX)
    expect(soilOff.water).toBeGreaterThan(before)
    const sprOn = wired.sprinklerAt(v)
    if (sprOn === undefined) throw new Error('sprinkler')
    expect(sprOn.inn).toBe(1)
    wired.tuneSprinkler(v, { kind: 'crop', crop: 'carrot' })
    expect(sprOn.tune).toEqual({ kind: 'crop', crop: 'carrot' })
    expect(wired.demand(sprOn)).toBe(statsOf('carrot', false, 0, wired.modifiers).waterUsePerSec)
    const s = dump(wired)
    expect(s.sprinklers[0].inn).toBe(1)
    expect(s.sprinklers[0].hold).toBe(SENSOR_HOLD)
    const loaded = parse(JSON.stringify(s))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.world.sprinklerAt(v)?.inn).toBe(1)
  })

  test('Vehicle: field Quad or tractor floor(x,y) equals the cell. Stored no. Trailer no. SENSOR_HOLD.', () => {
    const hangar = { col: 10, row: 12 }
    const on = { col: 16, row: 16 }
    const off = { col: 20, row: 20 }
    const field = new World(1)
    ready(field)
    field.done.add('unlock-vehicles')
    field.buy('buy-hangar')
    field.confirmPlace(hangar)
    put(field, 'buy-vehicle-detector', on)
    field.buyVehicle(hangar, 'quad')
    field.deploy(1, hangar, 'none')
    const q = field.vehicles[0]
    if (q.pose.kind !== 'field') throw new Error('field')
    q.pose.x = on.col + 0.5
    q.pose.y = on.row + 0.5
    field.tick(DT_MAX)
    const onCell = field.cell(on)
    if (onCell.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(onCell.out).toBe(1)
    const stored = new World(1)
    ready(stored)
    stored.done.add('unlock-vehicles')
    stored.buy('buy-hangar')
    stored.confirmPlace(hangar)
    put(stored, 'buy-vehicle-detector', on)
    stored.buyVehicle(hangar, 'quad')
    stored.tick(DT_MAX)
    const st = stored.cell(on)
    if (st.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(st.out).toBe(0)
    const trailer = new World(1)
    ready(trailer)
    trailer.done.add('unlock-vehicles')
    trailer.buy('buy-hangar')
    trailer.confirmPlace(hangar)
    put(trailer, 'buy-vehicle-detector', on)
    trailer.buyTrailer(hangar, 'seed')
    trailer.tick(DT_MAX)
    const tr = trailer.cell(on)
    if (tr.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(tr.out).toBe(0)
    const far = new World(1)
    ready(far)
    far.done.add('unlock-vehicles')
    far.buy('buy-hangar')
    far.confirmPlace(hangar)
    put(far, 'buy-vehicle-detector', on)
    far.buyVehicle(hangar, 'quad')
    far.deploy(1, hangar, 'none')
    const f = far.vehicles[0]
    if (f.pose.kind !== 'field') throw new Error('field')
    f.pose.x = off.col + 0.5
    f.pose.y = off.row + 0.5
    far.tick(DT_MAX)
    const away = far.cell(on)
    if (away.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(away.out).toBe(0)
    const tractor = new World(1)
    ready(tractor)
    tractor.done.add('unlock-vehicles')
    tractor.buy('buy-hangar')
    tractor.confirmPlace(hangar)
    put(tractor, 'buy-vehicle-detector', on)
    tractor.buyVehicle(hangar, 'tractor')
    tractor.deploy(1, hangar, 'none')
    const t = tractor.vehicles[0]
    if (t.pose.kind !== 'field') throw new Error('field')
    t.pose.x = on.col + 0.5
    t.pose.y = on.row + 0.5
    tractor.tick(DT_MAX)
    const tOn = tractor.cell(on)
    if (tOn.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(tOn.out).toBe(1)
    q.pose.x = off.col + 0.5
    q.pose.y = off.row + 0.5
    for (let i = 0; i < SENSOR_HOLD - 1; i++) {
      field.tick(DT_MAX)
      const c = field.cell(on)
      if (c.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
      expect(c.out).toBe(1)
    }
    field.tick(DT_MAX)
    const heldOff = field.cell(on)
    if (heldOff.kind !== 'vehicle-detector') throw new Error('vehicle-detector')
    expect(heldOff.out).toBe(0)
  })

  test('buy-valve on a bare edge lays the pipe too and charges both.', () => {
    const e = PUMP_EDGE
    const w = new World(1)
    ready(w)
    w.buy('buy-valve')
    expect(w.promptHit({ kind: 'edge', edge: e })).toEqual({ kind: 'place', text: 'Place Valve' })
    const money = w.money
    w.placePipe(e)
    expect(w.hasPipe(e)).toBe(true)
    expect(w.hasValve(e)).toBe(true)
    expect(w.money).toBe(money - w.skuPrice('buy-valve') - w.skuPrice('buy-pipe'))
  })

  test('buy-valve on a valved edge is Pipe already has a valve.', () => {
    const e = PUMP_EDGE
    const w = new World(1)
    ready(w)
    w.buy('buy-valve')
    w.placePipe(e)
    const money = w.money
    expect(w.promptHit({ kind: 'edge', edge: e })).toEqual({ kind: 'blocked', text: 'Pipe already has a valve' })
    w.placePipe(e)
    expect(w.money).toBe(money)
  })

  test('Unarmed wired-valve hover is Valve - wired.', () => {
    const e = PUMP_EDGE
    const w = new World(1)
    ready(w)
    w.buy('buy-valve')
    w.placePipe(e)
    w.cancelPlace()
    expect(lookText(w, { kind: 'valve', edge: e }, false)).toBe('Close valve')
    put(w, 'buy-lever', A)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'valve', e, port: 'in' })
    w.cancelPlace()
    expect(lookText(w, { kind: 'valve', edge: e }, false)).toBe('Valve - wired')
  })

  test('Unwired mill/jam/still `inn` 0 ticks (enabled).', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-grinder')
    w.buy('buy-mill')
    w.confirmPlace(A)
    const mill = w.cell(A)
    expect(mill.kind).toBe('mill')
    if (mill.kind !== 'mill') return
    expect(mill.inn).toBe(0)
    mill.recipe = 'wheat'
    mill.units = 5
    mill.progress = 0
    w.tick(DT_MAX)
    expect(mill.progress).toBeGreaterThan(0)
  })

  test('Chest no empty slot (`CHEST_SLOTS` 9/9) → `out` 1 after `SENSOR_HOLD`.', () => {
    const w = new World(1)
    ready(w)
    w.buy('buy-chest')
    w.confirmPlace(A)
    const chest = w.cell(A)
    expect(chest.kind).toBe('chest')
    if (chest.kind !== 'chest') return
    expect(chest.out).toBe(0)
    for (let i = 0; i < 9; i++) {
      chest.slots[i] = { kind: 'hold', item: { kind: 'tree-seed', tree: 'apple', named: false, quality: 0 } }
    }
    w.tick(DT_MAX)
    expect(chest.out).toBe(1)
    expect(chest.hold).toBe(SENSOR_HOLD)
    for (let i = 0; i < SENSOR_HOLD - 1; i++) {
      w.tick(DT_MAX)
      expect(chest.out).toBe(1)
    }
    w.tick(DT_MAX)
    expect(chest.hold).toBe(0)
    expect(chest.out).toBe(1)
  })

  test('Seed silo `used >= SILO_SEED_CAP` → `out` 1 after hold. Additive `used >= ADDITIVE_CAP_LITERS` → `out` 1 after hold.', () => {
    const w = new World(1)
    const silo = w.silo
    const add = w.additives
    expect(silo.out).toBe(0)
    expect(add.out).toBe(0)
    silo.seeds.push({ crop: 'carrot', named: false, quality: 0, count: silo.cap - silo.used })
    add.held.push({ id: 'fertilizer', liters: add.cap - add.used })
    w.tick(DT_MAX)
    expect(silo.out).toBe(1)
    expect(add.out).toBe(1)
    expect(silo.hold).toBe(SENSOR_HOLD)
    expect(add.hold).toBe(SENSOR_HOLD)
  })

  test('Button: high exactly `BUTTON_PULSE` ticks. Pulser: `out` 1 exactly 1 tick on `inn` 0→1, else 0; then `prev = inn`.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-pulser', B)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: B, port: 'in' })
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    const p1 = w.cell(B)
    if (p1.kind !== 'pulser') throw new Error('pulser')
    expect(p1.out).toBe(1)
    expect(p1.prev).toBe(1)
    w.tick(DT_MAX)
    const p2 = w.cell(B)
    if (p2.kind !== 'pulser') throw new Error('pulser')
    expect(p2.out).toBe(0)
    expect(p2.prev).toBe(1)
  })

  test('Counter: each tick `inn === 1`, `count += 1`; `count >= n` → `out = 1` `count = 0` else `out = 0`. `n` default 1, min 1, max `COUNTER_MAX` 9999. Tune out of range no-op. Changing `n` keeps `count`. Dial from `pct = count / n` vs 0 / 25% / 50% / 75% / 100% (`s0`…`s4`); this tick `out === 1` → `s4`. Not `floor(4 * count / n)`.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-counter', A)
    const c0 = w.cell(A)
    if (c0.kind !== 'counter') throw new Error('counter')
    expect(c0.n).toBe(1)
    expect(c0.count).toBe(0)
    expect(counterDial(c0)).toBe('s0')
    w.tuneCounter(A, 0)
    expect(c0.n).toBe(1)
    w.tuneCounter(A, COUNTER_MAX + 1)
    expect(c0.n).toBe(1)
    w.tuneCounter(A, 5)
    expect(c0.n).toBe(5)
    put(w, 'buy-lever', B)
    w.armWire({ kind: 'cell', at: B, port: 'out' })
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    w.enqueue({ act: 'toggle', at: B })
    w.seats[0].actor.x = B.col + 0.5
    w.seats[0].actor.y = B.row + 0.5
    w.tick(DT_MAX)
    expect(c0.count).toBe(1)
    expect(c0.out).toBe(0)
    expect(counterDial(c0)).toBe('s1')
    w.tick(DT_MAX)
    expect(c0.count).toBe(2)
    expect(counterDial(c0)).toBe('s2')
    w.tick(DT_MAX)
    expect(c0.count).toBe(3)
    expect(counterDial(c0)).toBe('s3')
    w.tick(DT_MAX)
    expect(c0.count).toBe(4)
    expect(counterDial(c0)).toBe('s4')
    w.tick(DT_MAX)
    expect(c0.out).toBe(1)
    expect(c0.count).toBe(0)
    expect(counterDial(c0)).toBe('s4')
    c0.count = 3
    c0.out = 0
    w.tuneCounter(A, 10)
    expect(c0.n).toBe(10)
    expect(c0.count).toBe(3)
    w.resetCounter(A)
    expect(c0.count).toBe(0)
    expect(c0.n).toBe(10)
    w.resetCounter(B)
    expect(c0.count).toBe(0)
    expect(c0.n).toBe(10)
  })

  test('Day sensor: four flags, default `day` on others off. Raw 1 iff `clock.phase()` is a true flag. All off → raw 0. `SENSOR_HOLD`. No 3×3.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-sensor-day', A)
    const d = w.cell(A)
    if (d.kind !== 'sensor-day') throw new Error('day')
    expect(d.day).toBe(true)
    expect(d.sunrise).toBe(false)
    expect(d.sunset).toBe(false)
    expect(d.twilight).toBe(false)
    w.clock.t = 0
    w.tick(DT_MAX)
    expect(d.out).toBe(0)
    w.clock.t = 60
    w.tick(DT_MAX)
    expect(d.out).toBe(1)
    expect(d.hold).toBe(SENSOR_HOLD)
    w.tuneDay(A, false, false, false, false)
    d.hold = 0
    w.tick(DT_MAX)
    expect(d.out).toBe(0)
  })

  test('Lever Flip always toggles. Wired `in` 0→1 also toggles. Same-tick Flip + rising edge: both apply (net zero). Unwired `inn` 0: no edge.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-lever', A)
    put(w, 'buy-lever', B)
    w.armWire({ kind: 'cell', at: B, port: 'out' })
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    const a = w.cell(A)
    const src = w.cell(B)
    if (a.kind !== 'lever' || src.kind !== 'lever') throw new Error('lever')
    src.on = true
    src.out = 1
    expect(a.on).toBe(false)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    expect(a.on).toBe(false)
    expect(a.inn).toBe(1)
    w.enqueue({ act: 'toggle', at: A })
    w.seats[0].actor.x = A.col + 0.5
    w.seats[0].actor.y = A.row + 0.5
    w.tick(DT_MAX)
    expect(a.on).toBe(true)
    const u = new World(1)
    ready(u)
    put(u, 'buy-lever', A)
    const l = u.cell(A)
    if (l.kind !== 'lever') throw new Error('lever')
    u.tick(DT_MAX)
    expect(l.on).toBe(false)
    expect(l.inn).toBe(0)
  })

  test('AND / OR / NOT require `unlock-advanced-sensors`.', () => {
    const w = new World(1)
    w.done.add('unlock-sensors')
    w.money = 999
    expect(w.skuShown('buy-logic')).toBe(true)
    expect(w.skuShown('buy-not')).toBe(true)
    expect(w.skuShown('buy-and')).toBe(false)
    expect(w.skuShown('buy-or')).toBe(false)
    expect(w.skuOpen('buy-logic')).toBe(false)
    expect(w.skuOpen('buy-not')).toBe(false)
    w.done.add('unlock-advanced-sensors')
    expect(w.skuOpen('buy-logic')).toBe(true)
    expect(w.skuOpen('buy-not')).toBe(true)
  })

  test('`SensorKind` += `pulser` `counter` `sensor-day`. Lever has `in`. Guest `placeWire` permitted; guest `placePipe` permitted.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-pulser', A)
    put(w, 'buy-counter', B)
    put(w, 'buy-sensor-day', C)
    expect(w.cell(A).kind).toBe('pulser')
    expect(w.cell(B).kind).toBe('counter')
    expect(w.cell(C).kind).toBe('sensor-day')
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-pulser', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-counter', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-sensor-day', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.tuneCounter, t: 0, p: 1, c: [B.col, B.row], n: 2 })).toBe(true)
    expect(permit({ a: Act.resetCounter, t: 0, p: 1, c: [B.col, B.row] })).toBe(true)
    expect(permit({ a: Act.tuneDay, t: 0, p: 1, c: [C.col, C.row], sunrise: false, day: true, sunset: false, twilight: false })).toBe(true)
    expect(permit({ a: Act.openHud, t: 0, p: 1, k: 'counter', c: [B.col, B.row] })).toBe(true)
    expect(permit({ a: Act.openHud, t: 0, p: 1, k: 'day', c: [C.col, C.row] })).toBe(true)
    expect(permit({ a: Act.openHud, t: 0, p: 1, k: 'sprinkler', c: [0, 0] })).toBe(true)
  })

  test('Traffic light: 1×1 sunk. Ports `in` top `out` bottom. Unwired `inn` 0 = red = hold. `out` 1 iff a vehicle’s current stop is this cell and it is waiting on it (`running`, wait stop, floor is that cell, `inn === 0`). Path-cross is not a wait. `SENSOR_HOLD` on `out`. Several waiters: all hold on 0, all leave on 1. No collision. Groups off/on from `inn`. Look **Traffic light**. `buy-traffic-light` unlock `unlock-dispatch`. StayArmed. Wait resolve after `evalDag` using this tick’s `inn`.', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-vehicles')
    expect(w.skuShown('buy-traffic-light')).toBe(true)
    expect(w.skuOpen('buy-traffic-light')).toBe(false)
    w.done.add('unlock-dispatch')
    expect(w.skuOpen('buy-traffic-light')).toBe(true)
    put(w, 'buy-traffic-light', A)
    const light = w.cell(A)
    expect(light.kind).toBe('traffic-light')
    if (light.kind !== 'traffic-light') return
    expect(light.inn).toBe(0)
    expect(light.out).toBe(0)
    expect(lookText(w, { kind: 'cell', at: A }, false)).toContain('Traffic light')
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-traffic-light', c: [0, 0] })).toBe(true)
    expect(isSeqIn({ kind: 'cell', at: A, port: 'in' }, light)).toBe(true)
    expect(portXY({ kind: 'cell', at: A, port: 'in' }, light.ports)).toEqual({ x: A.col + 0.5, y: A.row })
    expect(portXY({ kind: 'cell', at: A, port: 'out' }, light.ports)).toEqual({ x: A.col + 0.5, y: A.row + 1 })
    const hangar = { col: 16, row: 16 }
    w.buy('buy-hangar')
    w.confirmPlace(hangar)
    w.addStop(1, { kind: 'wait', at: A })
    w.addStop(1, { kind: 'goto', at: { col: 20, row: 20 } })
    w.buyVehicle(hangar, 'quad')
    const v = w.vehicles[0]
    v.route = 1
    v.pose = { kind: 'field', x: A.col + 0.5, y: A.row + 0.5, heading: 0, speed: 0, driver: 'none' }
    v.running = true
    w.tick(DT_MAX)
    expect(v.cursor).toBe(0)
    const waiting = w.cell(A)
    expect(waiting.kind).toBe('traffic-light')
    if (waiting.kind !== 'traffic-light') return
    expect(waiting.out).toBe(1)
    put(w, 'buy-lever', B)
    w.armWire({ kind: 'cell', at: B, port: 'out' })
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in' })
    const lev = w.cell(B)
    if (lev.kind !== 'lever') return
    lev.on = true
    lev.out = 1
    w.tick(DT_MAX)
    expect(v.cursor).toBe(1)
  })
})

describe('sensors.fence-place', () => {
  test('fence then sensor and sensor then fence are the same cell: sensor + `hasFence`.', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-landscaping')
    const a = { col: 10, row: 12 }
    const b = { col: 10, row: 14 }
    w.setCell(a, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
    w.setCell(b, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
    w.buy('buy-fence')
    w.confirmPlace(a)
    put(w, 'buy-sensor-water', a)
    expect(w.cell(a).kind).toBe('sensor-water')
    expect(w.hasFence(a)).toBe(true)
    const onFence = w.cell(a)
    if (onFence.kind !== 'sensor-water') throw new Error('water')
    expect(onFence.fenceable).toBe(true)
    put(w, 'buy-sensor-water', b)
    w.buy('buy-fence')
    w.confirmPlace(b)
    expect(w.cell(b).kind).toBe('sensor-water')
    expect(w.hasFence(b)).toBe(true)
  })
})

describe('sensors.fence-delete', () => {
  test('first delete drops the sensor and wires; fence remains.', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-landscaping')
    const a = { col: 10, row: 12 }
    const b = { col: 10, row: 13 }
    w.setCell(a, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
    w.setCell(b, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
    put(w, 'buy-sensor-water', a)
    w.buy('buy-fence')
    w.confirmPlace(a)
    put(w, 'buy-lamp', b)
    w.armWire({ kind: 'cell', at: a, port: 'out' })
    w.placeWire({ kind: 'cell', at: a, port: 'out' }, { kind: 'cell', at: b, port: 'in' })
    expect(w.wires).toHaveLength(1)
    w.armDelete()
    w.deleteBuilding(a)
    expect(w.cell(a).kind).not.toBe('sensor-water')
    expect(w.hasFence(a)).toBe(true)
    expect(w.wires).toHaveLength(0)
    expect(w.cell(b).kind).toBe('lamp')
  })
})

describe('sensors.logic', () => {
  test('mode `or` / `and`. Default `or`. The mode loads back from a save.', () => {
    const orW = new World(1)
    ready(orW)
    put(orW, 'buy-logic', A)
    const g = orW.cell(A)
    expect(g.kind).toBe('logic')
    if (g.kind !== 'logic') return
    expect(g.mode).toBe('or')
    put(orW, 'buy-lever', B)
    put(orW, 'buy-lever', C)
    orW.armWire({ kind: 'cell', at: B, port: 'out' })
    orW.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in-l' })
    orW.armWire({ kind: 'cell', at: C, port: 'out' })
    orW.placeWire({ kind: 'cell', at: C, port: 'out' }, { kind: 'cell', at: A, port: 'in-r' })
    const lb = orW.cell(B)
    const lc = orW.cell(C)
    if (lb.kind !== 'lever' || lc.kind !== 'lever') throw new Error('lever')
    lb.on = true
    lb.out = 1
    orW.tick(DT_MAX)
    expect(g.out).toBe(1)
    const andW = new World(1)
    ready(andW)
    putLogic(andW, A, 'and')
    put(andW, 'buy-lever', B)
    put(andW, 'buy-lever', C)
    andW.armWire({ kind: 'cell', at: B, port: 'out' })
    andW.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: A, port: 'in-l' })
    andW.armWire({ kind: 'cell', at: C, port: 'out' })
    andW.placeWire({ kind: 'cell', at: C, port: 'out' }, { kind: 'cell', at: A, port: 'in-r' })
    const gate = andW.cell(A)
    const aL = andW.cell(B)
    const aR = andW.cell(C)
    if (gate.kind !== 'logic' || aL.kind !== 'lever' || aR.kind !== 'lever') throw new Error('and')
    expect(gate.mode).toBe('and')
    aL.on = true
    aL.out = 1
    andW.tick(DT_MAX)
    expect(gate.out).toBe(0)
    aR.on = true
    aR.out = 1
    andW.tick(DT_MAX)
    expect(gate.out).toBe(1)
    const dumped = dump(orW)
    let found = false
    dumped.chunks.forEach(ch => {
      ch.cells.forEach(row => {
        row.forEach(c => {
          if (c.kind === 'logic') {
            found = true
            expect(c.mode).toBe('or')
          }
        })
      })
    })
    expect(found).toBe(true)
    const loaded = parse(JSON.stringify(dumped))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const parsed = loaded.world.cell(A)
    expect(parsed.kind).toBe('logic')
    if (parsed.kind !== 'logic') return
    expect(parsed.mode).toBe('or')
    expect(permit({ a: Act.tuneSensor, t: 0, p: 1, k: 'logic', c: [A.col, A.row], mode: 'and' })).toBe(true)
    expect(permit({ a: Act.openHud, t: 0, p: 1, k: 'logic', c: [A.col, A.row] })).toBe(true)
    orW.cancelPlace()
    expect(orW.prompt({ col: A.col, row: A.row }).text).toBe('Tune Logic gate')
  })
})

describe('sensors.pressure', () => {
  test('flags; 3×3 includes origin; all off → 0.', () => {
    const hangar = { col: 10, row: 12 }
    const on = { col: 16, row: 16 }
    const w = new World(1)
    ready(w)
    w.done.add('unlock-vehicles')
    w.buy('buy-hangar')
    w.confirmPlace(hangar)
    put(w, 'buy-vehicle-detector', on)
    const plate = w.cell(on)
    expect(plate.kind).toBe('vehicle-detector')
    if (plate.kind !== 'vehicle-detector') return
    expect(plate.fenceable).toBe(true)
    expect(plate.vehicle).toBe(true)
    expect(plate.player).toBe(false)
    expect(plate.item).toBe(false)
    w.buyVehicle(hangar, 'quad')
    w.deploy(1, hangar, 'none')
    const q = w.vehicles[0]
    if (q.pose.kind !== 'field') throw new Error('field')
    q.pose.x = on.col + 0.5
    q.pose.y = on.row + 0.5
    w.tick(DT_MAX)
    expect(plate.out).toBe(1)
    w.tuneSensor({ k: 'pressure', at: on, vehicle: false, player: false, item: false })
    plate.hold = 0
    w.tick(DT_MAX)
    expect(plate.out).toBe(0)
    w.tuneSensor({ k: 'pressure', at: on, vehicle: false, player: true, item: false })
    w.seats[0].actor.x = on.col + 1.5
    w.seats[0].actor.y = on.row + 0.5
    plate.hold = 0
    w.tick(DT_MAX)
    expect(plate.out).toBe(1)
    expect(permit({ a: Act.openHud, t: 0, p: 1, k: 'pressure', c: [on.col, on.row] })).toBe(true)
  })
})

describe('sensors.variety', () => {
  test('default base only; trees counted; all off → 0.', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-crop-variants')
    put(w, 'buy-sensor-variety', A)
    const s = w.cell(A)
    expect(s.kind).toBe('sensor-variety')
    if (s.kind !== 'sensor-variety') return
    expect(s.fenceable).toBe(true)
    expect(s.baseOn).toBe(true)
    expect(s.named).toBe(false)
    w.setCell(
      B,
      new Tree(
        'apple',
        { shape: 'rect', col: B.col, row: B.row, w: 1, h: 2 },
        makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE),
        HAPPY_START,
        1,
        1,
        { kind: 'on', daysLeft: 1 },
      ),
    )
    w.tick(DT_MAX)
    expect(s.out).toBe(1)
    w.tuneSensor({ k: 'variety', at: A, base: false, named: false })
    s.hold = 0
    w.tick(DT_MAX)
    expect(s.out).toBe(0)
    const v = new World(1)
    ready(v)
    v.done.add('unlock-crop-variants')
    put(v, 'buy-sensor-variety', A)
    v.setCell(B, { kind: 'growing', soil: new Soil(1, 1, WEED_CHANCE), plant: new Plant('potato', true, 0) })
    v.tuneSensor({ k: 'variety', at: A, base: false, named: true })
    v.tick(DT_MAX)
    const vs = v.cell(A)
    if (vs.kind !== 'sensor-variety') throw new Error('variety')
    expect(vs.out).toBe(1)
  })
})

describe('sensors.weather', () => {
  test('current day kind; default Clear on; all off → 0.', () => {
    const w = new World(1)
    ready(w)
    put(w, 'buy-sensor-weather', A)
    const s = w.cell(A)
    expect(s.kind).toBe('sensor-weather')
    if (s.kind !== 'sensor-weather') return
    expect(s.fenceable).toBe(false)
    expect(s.clear).toBe(true)
    expect(s.rain).toBe(false)
    expect(s.dry).toBe(false)
    expect(s.flood).toBe(false)
    expect(s.drought).toBe(false)
    const kind = w.weather(w.clock.day)
    w.tick(DT_MAX)
    expect(s.out).toBe(kind === 'clear' ? 1 : 0)
    w.tuneSensor({
      k: 'weather',
      at: A,
      clear: true,
      rain: true,
      dry: true,
      flood: true,
      drought: true,
    })
    s.hold = 0
    w.tick(DT_MAX)
    expect(s.out).toBe(1)
    w.tuneSensor({
      k: 'weather',
      at: A,
      clear: false,
      rain: false,
      dry: false,
      flood: false,
      drought: false,
    })
    s.hold = 0
    w.tick(DT_MAX)
    expect(s.out).toBe(0)
  })

  test('Vehicle dispatcher: rising input deploys one vehicle on its route; out is 1 while at least n vehicles are out on that route', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-vehicles')
    w.done.add('unlock-dispatch')
    w.buy('buy-hangar')
    w.confirmPlace(A)
    w.buyVehicle(A, 'quad')
    w.buyVehicle(A, 'quad')
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 16 } })
    put(w, 'buy-lever', B)
    put(w, 'buy-dispatch', C)
    w.placeWire({ kind: 'cell', at: B, port: 'out' }, { kind: 'cell', at: C, port: 'in' })
    w.tuneDispatch(C, 1, 1)
    const sensor = w.cell(C)
    if (sensor.kind !== 'dispatch') return
    const lever = w.cell(B)
    if (lever.kind !== 'lever') return
    w.tick(DT_MAX)
    expect(sensor.out).toBe(0)
    expect(w.vehicles.filter(v => v.pose.kind === 'field')).toHaveLength(0)
    lever.on = true
    w.tick(DT_MAX)
    expect(w.vehicles.filter(v => v.pose.kind === 'field' && v.route === 1)).toHaveLength(1)
    expect(sensor.out).toBe(1)
    w.tick(DT_MAX)
    expect(w.vehicles.filter(v => v.pose.kind === 'field' && v.route === 1)).toHaveLength(1)
    lever.on = false
    w.tick(DT_MAX)
    w.recallVehicle(w.vehicles.find(v => v.pose.kind === 'field')!.id)
    w.tick(DT_MAX)
    expect(sensor.out).toBe(0)
    lever.on = true
    w.tick(DT_MAX)
    expect(w.vehicles.filter(v => v.pose.kind === 'field' && v.route === 1)).toHaveLength(1)
    expect(sensor.out).toBe(1)
  })

  test('Vehicle dispatcher: n steps by 1 and takes both 1 and COUNTER_MAX, the ends of the panel stepper', () => {
    const w = new World(1)
    ready(w)
    w.done.add('unlock-dispatch')
    put(w, 'buy-dispatch', C)
    const sensor = w.cell(C)
    if (sensor.kind !== 'dispatch') throw new Error('dispatch')
    w.tuneDispatch(C, 'none', sensor.n + 1)
    expect(sensor.n).toBe(2)
    w.tuneDispatch(C, 'none', COUNTER_MAX)
    expect(sensor.n).toBe(COUNTER_MAX)
    w.tuneDispatch(C, 'none', 1)
    expect(sensor.n).toBe(1)
  })
})

describe('sensors.pump', () => {
  test('unwired gather; wired on skips gather; stored still fills.', () => {
    const w = new World(1)
    ready(w)
    const p = w.pumps[0]
    const origin = { col: PUMP_BASE.col, row: PUMP_BASE.row }
    p.water.stored = 10
    w.tick(DT_MAX)
    expect(p.water.stored).toBeGreaterThan(10)
    const held = p.water.stored
    expect(p.water.take(1)).toBe(1)
    expect(p.water.stored).toBe(held - 1)
    put(w, 'buy-lever', A)
    w.armWire({ kind: 'cell', at: A, port: 'out' })
    w.placeWire({ kind: 'cell', at: A, port: 'out' }, { kind: 'cell', at: origin, port: 'in' })
    expect(w.wires).toHaveLength(1)
    const lev = w.cell(A)
    if (lev.kind !== 'lever') throw new Error('lever')
    lev.on = true
    lev.out = 1
    w.tick(DT_MAX)
    expect(p.inn).toBe(1)
    p.water.stored = 10
    w.tick(DT_MAX)
    expect(p.water.stored).toBe(10)
    expect(p.water.take(2)).toBe(2)
    expect(p.water.stored).toBe(8)
  })
})

describe('sensors.fence-range', () => {
  test('fenceable on a closed ring reads interiors, not `area3`. On an open fence: raw 0. Inside a ring but not on a fence: `area3`.', () => {
    const col0 = 8
    const row0 = 16
    function clear(world: World): void {
      for (let row = row0 - 1; row < row0 + 6; row++) {
        for (let col = col0 - 1; col < col0 + 6; col++) {
          world.setCell({ col, row }, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
        }
      }
    }
    function ring(world: World, skip?: { col: number; row: number }): void {
      world.done.add('unlock-landscaping')
      world.buy('buy-fence')
      for (let c = 0; c < 5; c++) {
        const n = { col: col0 + c, row: row0 }
        const s = { col: col0 + c, row: row0 + 4 }
        if (skip?.col !== n.col || skip?.row !== n.row) world.confirmPlace(n)
        world.buy('buy-fence')
        if (skip?.col !== s.col || skip?.row !== s.row) world.confirmPlace(s)
        world.buy('buy-fence')
      }
      for (let r = 1; r < 4; r++) {
        const west = { col: col0, row: row0 + r }
        const east = { col: col0 + 4, row: row0 + r }
        if (skip?.col !== west.col || skip?.row !== west.row) world.confirmPlace(west)
        world.buy('buy-fence')
        if (skip?.col !== east.col || skip?.row !== east.row) world.confirmPlace(east)
        world.buy('buy-fence')
      }
    }
    const west = { col: col0, row: row0 + 2 }
    const far = { col: col0 + 3, row: row0 + 2 }
    const outside = { col: col0 - 1, row: row0 + 2 }
    const closed = new World(1)
    ready(closed)
    clear(closed)
    ring(closed)
    put(closed, 'buy-sensor-water', west)
    grow(closed, far, 'growing', 0)
    closed.tick(DT_MAX)
    const onRing = closed.cell(west)
    if (onRing.kind !== 'sensor-water') throw new Error('water')
    expect(onRing.out).toBe(1)
    closed.setCell(far, { kind: 'empty', soil: new Soil(1, 1, WEED_CHANCE) })
    grow(closed, outside, 'growing', 0)
    onRing.hold = 0
    closed.tick(DT_MAX)
    expect(onRing.out).toBe(0)
    const open = new World(1)
    ready(open)
    clear(open)
    ring(open, { col: col0 + 2, row: row0 + 4 })
    put(open, 'buy-sensor-water', west)
    grow(open, far, 'growing', 0)
    open.tick(DT_MAX)
    const leaked = open.cell(west)
    if (leaked.kind !== 'sensor-water') throw new Error('water')
    expect(leaked.out).toBe(0)
    const inside = new World(1)
    ready(inside)
    clear(inside)
    ring(inside)
    const mid = { col: col0 + 1, row: row0 + 1 }
    put(inside, 'buy-sensor-water', mid)
    grow(inside, far, 'growing', 0)
    inside.tick(DT_MAX)
    const inner = inside.cell(mid)
    if (inner.kind !== 'sensor-water') throw new Error('water')
    expect(inner.out).toBe(0)
    grow(inside, { col: col0 + 2, row: row0 + 1 }, 'growing', 0)
    inner.hold = 0
    inside.tick(DT_MAX)
    expect(inner.out).toBe(1)
  })
})
