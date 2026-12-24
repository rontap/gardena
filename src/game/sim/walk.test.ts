import { describe, expect, test } from 'vitest'
import { BOOTS_STEP, WALK_BUILDING, WALK_GROUND, WALK_PAVING, WALK_POND } from '../defs/walk.ts'
import { WALK } from './actor.ts'
import { HOUSE_BASE } from './building.ts'
import { dump } from './feature-save/save.ts'
import { Act } from './log.ts'
import { bare } from './plot.ts'
import { findLeg, walkSpeed, type Point } from './walk.ts'
import { DT_MAX, World } from './world.ts'

const AT = { col: 20, row: 24 }

function open(w: World): void {
  for (let row = 16; row < 32; row++) for (let col = 0; col < 32; col++) w.setCell({ col, row }, bare('soft', 0))
}

describe('walk.speed', () => {
  test('walk.speed - `WALK` × the ground factor; Boots adds `BOOTS_STEP` per rank on untilled ground, Tilled soil and grass, not on paving, a Pond or a building.', () => {
    const w = new World(1)
    w.setCell(AT, bare('hard', 0.5))
    expect(walkSpeed(w, AT)).toBeCloseTo(WALK * WALK_GROUND.hard, 9)
    w.family.owned.set('boots', 3)
    expect(walkSpeed(w, AT)).toBeCloseTo(WALK * (WALK_GROUND.hard + 3 * BOOTS_STEP), 9)
    w.setCell(AT, { kind: 'pond' })
    expect(walkSpeed(w, AT)).toBeCloseTo(WALK * WALK_POND, 9)
    w.setCell(AT, bare('soft', 0))
    w.paving.set(`${AT.col},${AT.row}`, 'asphalt')
    expect(walkSpeed(w, AT)).toBeCloseTo(WALK * WALK_PAVING.asphalt, 9)
    expect(walkSpeed(w, { col: HOUSE_BASE.col, row: HOUSE_BASE.row })).toBeCloseTo(WALK * WALK_BUILDING, 9)
  })
})

describe('walk.leg', () => {
  test('walk.leg - on ground of one kind the leg is one straight line to the centre of the target; a Pond across that line is walked around.', () => {
    const w = new World(1)
    open(w)
    const from = { x: 2.5, y: 24.5 }
    expect(findLeg(w, from, { col: 28, row: 27 }).pts).toEqual([{ x: 28.5, y: 27.5 }])
    for (let row = 18; row < 31; row++) for (let col = 13; col < 16; col++) w.setCell({ col, row }, { kind: 'pond' })
    const leg = findLeg(w, from, { col: 28, row: 24 })
    expect(leg.pts.at(-1)).toEqual({ x: 28.5, y: 24.5 })
    const line: Point[] = [from, ...leg.pts]
    const wet = line.slice(1).reduce((sum, b, i) => {
      const a = line[i]
      const step = Math.hypot(b.x - a.x, b.y - a.y) / 1000
      return (
        sum +
        Array.from({ length: 1000 }, (_, k) => w.cell({ col: Math.floor(a.x + ((b.x - a.x) * (k + 0.5)) / 1000), row: Math.floor(a.y + ((b.y - a.y) * (k + 0.5)) / 1000) }))
          .filter(c => c.kind === 'pond').length * step
      )
    }, 0)
    expect(wet).toBeLessThan(0.5)
  })
})

describe('walk.stride', () => {
  test('`Seat.stride`. Not driver, `presence === \'in\'`, not recap: if `stride` is a `Heading` clear queue+work, `actor += dir * walkSpeed() * dt` for any `Heading`, 32 to an eighth of a turn. Surfaces not. Ignored while driver. Not in Save. `Act.stride` logged; integrate not.', () => {
    const w = new World(1)
    const x0 = w.seats[0].actor.x
    const y0 = w.seats[0].actor.y
    const v0 = walkSpeed(w, w.seats[0].actor.cell)
    w.stride({ gait: 'walk', dir: 0 })
    expect(w.log.some(c => c.a === Act.stride)).toBe(true)
    w.tick(DT_MAX)
    expect(w.seats[0].actor.x).toBeCloseTo(x0 + v0 * DT_MAX, 8)
    expect(w.seats[0].actor.y).toBe(y0)
    const s = dump(w)
    expect('stride' in s.seats[0]).toBe(false)
    w.stride({ gait: 'walk', dir: 32 })
    const x1 = w.seats[0].actor.x
    const y1 = w.seats[0].actor.y
    const v1 = walkSpeed(w, w.seats[0].actor.cell)
    w.tick(DT_MAX)
    const step = (v1 * DT_MAX) / Math.hypot(1, 1)
    expect(w.seats[0].actor.x).toBeCloseTo(x1 + step, 4)
    expect(w.seats[0].actor.y).toBeCloseTo(y1 + step, 4)
  })
})
