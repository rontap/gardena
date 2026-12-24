import { describe, expect, test } from 'vitest'
import { BODY, JUMP_S, REACH, RUN } from '../defs/walk.ts'
import { hopHeight } from '../first/hop.ts'
import { Hangar, HOUSE_BASE, Rock, Tree, type RectBase } from './building.ts'
import { makeShovel } from './item.ts'
import { Act } from './log.ts'
import { digestDiff, loopback, MpGuest, MpHost } from './mp.ts'
import { bare, type Cell } from './plot.ts'
import { Soil, SOIL_WATER_MID } from './soil.ts'
import { headingOf, type Gait } from './walk.ts'
import { DT_MAX, World, type SeatView } from './world.ts'

const SOUTH = headingOf(0, 1)
const NORTH = headingOf(0, -1)
const EAST = headingOf(1, 0)

const rect = (col: number, row: number, w: number, h: number): RectBase => ({ shape: 'rect', col, row, w, h })

function field(view: SeatView): World {
  const w = new World(1)
  for (let row = 12; row < 26; row++) for (let col = 2; col < 28; col++) w.setCell({ col, row }, bare('soft', 0))
  w.drops.length = 0
  w.setView(view)
  return w
}

function put(w: World, base: RectBase, cell: Cell): void {
  for (let row = base.row; row < base.row + base.h; row++) for (let col = base.col; col < base.col + base.w; col++) w.setCell({ col, row }, cell)
}

function plantTree(w: World, col: number, row: number, juvenile: number): void {
  const base = rect(col, row, 1, 2)
  put(w, base, new Tree('apple', base, new Soil(SOIL_WATER_MID, 1, 0), 1, juvenile))
}

function walk(w: World, x: number, y: number, dir: number, ticks = 30, gait: Gait = 'walk'): { x: number; y: number } {
  const { actor } = w.seats[0]
  actor.x = x
  actor.y = y
  w.stride({ gait, dir })
  for (let i = 0; i < ticks; i++) w.tick(DT_MAX)
  w.stride('none')
  return { x: actor.x, y: actor.y }
}

describe('first.block', () => {
  test('first.block - in 3D the house stops the gardener at its wall and lets them slide along it; on the map the same walk goes through', () => {
    const { col, row, h } = HOUSE_BASE
    const stopped = walk(field('first'), col + 0.8, row + h + 1.4, NORTH)
    expect(stopped.y).toBeGreaterThan(row + h - 0.2 + BODY)
    expect(stopped.y).toBeLessThan(row + h + BODY)
    expect(walk(field('first'), col - 1, row + 1, headingOf(1, 1), 12).y).toBeGreaterThan(row + 2)
    expect(walk(field('map'), col + 0.8, row + h + 1.4, NORTH).y).toBeLessThan(row)
  })

  test('first.block - a rock that stands north to south stops the gardener along its whole length', () => {
    const w = field('first')
    put(w, rect(8, 15, 1, 2), new Rock(rect(8, 15, 1, 2)))
    ;[15.5, 16.5].forEach(y => expect(walk(w, 6, y, EAST).x).toBeLessThan(8.2))
  })

  test('first.block - walking stops at the outer edge of the faded land', () => {
    const w = field('first')
    expect(walk(w, w.bounds().col1, 20, EAST, 60).x).toBe(w.bounds().col1 + 2)
  })
})

describe('first.orchard', () => {
  test.each([0, 1])('first.orchard - the gardener walks between two trees side by side and is stopped by a trunk walked into, juvenile %d', juvenile => {
    const w = field('first')
    plantTree(w, 6, 16, juvenile)
    plantTree(w, 7, 16, juvenile)
    expect(walk(w, 7, 14, SOUTH, 40).y).toBeGreaterThan(20)
    expect(walk(w, 6.5, 14, SOUTH, 40).y).toBeCloseTo(16.85 - BODY, 3)
  })
})

describe('first.leave', () => {
  test('first.leave - a gardener standing in the house when 3D starts walks out', () => {
    const { col, row, w, h } = HOUSE_BASE
    expect(walk(field('first'), col + w / 2, row + h / 2, EAST).x).toBeGreaterThan(col + w)
  })
})

describe('first.reach', () => {
  test('first.reach - a plot within reach is dug without a step; a plot beyond it adds no job', () => {
    const w = field('first')
    const seat = w.seats[0]
    seat.hand = { kind: 'hold', item: makeShovel('shovel') }
    seat.actor.x = 10.5
    seat.actor.y = 18.5
    const near = { col: 12, row: 18 }
    const far = { col: Math.ceil(10 + REACH + 1), row: 18 }
    expect(w.click(far)).toBe('blocked')
    expect(seat.queue).toEqual([])
    expect(w.click(near)).toBe('queued')
    for (let i = 0; i < 60; i++) w.tick(DT_MAX)
    expect(w.cell(near).kind).toBe('empty')
    expect({ x: seat.actor.x, y: seat.actor.y }).toEqual({ x: 10.5, y: 18.5 })
  })
})

describe('first.far-side', () => {
  test.each([
    [9.5, 14],
    [9.5, 19],
    [6.8, 16.5],
    [12.2, 16.5],
  ])('first.far-side - the hangar opens in 3D from (%d, %d)', (x, y) => {
    const w = field('first')
    const base = rect(8, 15, 3, 3)
    const hangar = new Hangar(base)
    put(w, base, hangar)
    w.hangars.push(hangar)
    w.seats[0].hand = { kind: 'empty' }
    w.seats[0].actor.x = x
    w.seats[0].actor.y = y
    w.click({ col: 9, row: 16 })
    w.tick(DT_MAX)
    expect(w.seats[0].cue.kind).toBe('hangar')
  })
})

describe('first.mixed', () => {
  test('first.mixed - a map player and a 3D player on one farm give equal digests, and a third player joining leaves the views as they are', () => {
    const w = new World(1)
    const host = new MpHost(w)
    const join = (id: string): MpGuest => {
      const [a, b] = loopback()
      host.attach(a)
      const guest = new MpGuest(b, id)
      guest.hello()
      return guest
    }
    const guest = join('g1')
    const farm = guest.world as World
    farm.setView('first')
    farm.stride({ gait: 'walk', dir: NORTH + 8 })
    w.stride({ gait: 'walk', dir: NORTH + 8 })
    for (let i = 0; i < 60; i++) host.pump()
    expect(w.seats[1].actor.y).toBeGreaterThan(HOUSE_BASE.row + HOUSE_BASE.h)
    expect(w.seats[0].actor.y).toBeLessThan(HOUSE_BASE.row)
    expect(digestDiff(guest.world as World, w)).toEqual([])
    const third = join('g2')
    expect((guest.world as World).seats.map(s => s.view)).toEqual(['map', 'first', 'map'])
    host.pump()
    expect(digestDiff(third.world as World, w)).toEqual([])
  })
})

test('changing the view clears the job list, the work and the walking', () => {
  const w = field('map')
  const seat = w.seats[0]
  w.enqueue({ act: 'drop', at: { col: 10, row: 18 } })
  w.stride({ gait: 'walk', dir: EAST })
  seat.workLeft = 1
  w.dispatch({ a: Act.setView, t: w.now, p: 0, view: 'first' })
  expect([seat.view, seat.queue, seat.workLeft, seat.stride]).toEqual(['first', [], 0, 'none'])
})

describe('first.run', () => {
  test('first.run - running covers 1.33 times the ground of walking in the same time', () => {
    const w = field('first')
    const walked = walk(w, 4.5, 20.5, EAST, 10).x - 4.5
    expect(walk(w, 4.5, 20.5, EAST, 10, 'run').x - 4.5).toBeCloseTo(walked * RUN, 6)
  })

  test('first.run - running over the fastest paving into a trunk stops at the trunk', () => {
    const w = field('first')
    plantTree(w, 6, 16, 1)
    for (let row = 12; row < 26; row++) w.paving.set(`6,${row}`, 'paved')
    expect(walk(w, 6.5, 13, SOUTH, 40, 'run').y).toBeCloseTo(16.85 - BODY, 3)
  })
})

describe('first.jump', () => {
  test('first.jump - a jump runs its time and ends, and the gardener stays where they stand', () => {
    const w = field('first')
    const seat = w.seats[0]
    const { x, y } = seat.actor
    w.dispatch({ a: Act.jump, t: w.now, p: 0 })
    w.tick(DT_MAX)
    expect(hopHeight(JUMP_S - seat.jump)).toBeGreaterThan(0.1)
    for (let i = 0; i < 10; i++) w.tick(DT_MAX)
    expect([seat.jump, seat.actor.x, seat.actor.y]).toEqual([0, x, y])
  })
})
