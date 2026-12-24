import { describe, expect, test } from 'vitest'
import type { Part } from '../defs/shape.ts'
import { slide, wallsOf, type Rect } from './slide.ts'
import type { Point } from './walk.ts'

const HALF = 0.25

const post = (x0: number, y0: number, x1: number, y1: number, from = 0): Part => ({ form: 'box', color: 'dirt', x0, y0, x1, y1, from, to: from + 1, soft: false })

const TRUNK = post(0.35, 0.85, 0.65, 1.15)
const CROWN = post(0, 0.5, 1, 1.5, 1.8)

function walk(from: Point, step: Point, times: number, walls: readonly Rect[]): Point[] {
  const path = [from]
  for (let i = 0; i < times; i++) path.push(slide(path[i], step, HALF, walls))
  return path
}

const inWall = (at: Point, w: Rect): boolean => at.x + HALF > w.x0 + 1e-9 && at.x - HALF < w.x1 - 1e-9 && at.y + HALF > w.y0 + 1e-9 && at.y - HALF < w.y1 - 1e-9

describe('first.orchard', () => {
  const walls = [4, 5].flatMap(col => wallsOf({ x: col, y: 6 }, [TRUNK, CROWN]))

  test('first.orchard - the gardener walks between two trees side by side and is stopped by a trunk walked into', () => {
    expect(walk({ x: 5, y: 9 }, { x: 0, y: -0.1 }, 50, walls)[50].y).toBeCloseTo(4, 9)
    expect(walk({ x: 4.5, y: 9 }, { x: 0, y: -0.1 }, 50, walls)[50].y).toBeCloseTo(7.15 + HALF, 3)
  })

  test('first.orchard - one step longer than the trunk is deep stops at the trunk', () => {
    expect(slide({ x: 4.5, y: 8 }, { x: 0, y: -3 }, HALF, walls).y).toBeCloseTo(7.15 + HALF, 3)
    expect(slide({ x: 5, y: 8 }, { x: 0, y: -3 }, HALF, walls).y).toBe(5)
  })
})

describe('first.block', () => {
  const flush = [
    ...wallsOf({ x: 3, y: 2 }, [post(0, 29 / 24, 1, 2)]),
    ...wallsOf({ x: 4, y: 3 }, [post(0, 5 / 24, 1, 1)]),
    ...wallsOf({ x: 5, y: 1 }, [post(0, 53 / 24, 1, 3)]),
  ]

  test('first.block - pushed at an angle along three buildings in a row the gardener keeps the whole sideways step, then walks off and away', () => {
    const path = walk({ x: 3, y: 2.7 }, { x: 0.0137, y: 0.0211 }, 250, flush)
    path.slice(1).forEach((p, i) => expect(p.x - path[i].x).toBeCloseTo(0.0137, 9))
    expect(path[200].y).toBeCloseTo(3 + 5 / 24 - HALF, 3)
    expect(slide(path[200], { x: 0, y: -0.1 }, HALF, flush).y).toBeCloseTo(path[200].y - 0.1, 9)
    expect(walk(path[250], { x: 0.0137, y: 0.0211 }, 50, flush)[50].y).toBeGreaterThan(3.5)
  })

  test('first.block - pushed into an inner corner for a thousand steps the gardener stays outside both walls and can leave', () => {
    const corner = [...wallsOf({ x: 7, y: 0 }, [post(0.1, 0, 0.2, 5)]), ...wallsOf({ x: 0, y: 5 }, [post(0, -0.1, 7.2, 0)])]
    const path = walk({ x: 5.123, y: 3.456 }, { x: 0.0317, y: 0.0171 }, 1000, corner)
    path.forEach(p => expect(corner.some(w => inWall(p, w))).toBe(false))
    expect(path[1000]).toEqual({ x: corner[0].x0 - HALF, y: corner[1].y0 - HALF })
    expect(walk(path[1000], { x: -0.03, y: -0.02 }, 10, corner)[10].x).toBeCloseTo(path[1000].x - 0.3, 9)
  })

  test('first.block - steps in every direction among scattered walls never leave the gardener inside one', () => {
    const walls = Array.from({ length: 40 }, (_, i) => wallsOf({ x: (i * 7) % 11, y: (i * 5) % 13 }, [post(0.1, 0.2, 0.1 + ((i * 3) % 8) / 10 + 0.05, 0.9)])).flat()
    let at: Point = { x: -1, y: -1 }
    let stopped = 0
    for (let i = 0; i < 20000; i++) {
      const turn = Math.floor(i / 40) * 2.399
      const step = { x: Math.cos(turn) * 0.17 + (5 - at.x) * 0.004, y: Math.sin(turn) * 0.17 + (6 - at.y) * 0.004 }
      const next = slide(at, step, HALF, walls)
      if (next.x !== at.x + step.x || next.y !== at.y + step.y) stopped++
      at = next
      expect(walls.some(w => inWall(at, w))).toBe(false)
    }
    expect(stopped).toBeGreaterThan(1000)
  })
})

describe('first.leave', () => {
  const house = wallsOf({ x: 2, y: 2 }, [post(0, 0, 3, 2)])

  test('first.leave - a gardener inside a building walks out, and is stopped on the way back in', () => {
    const out = walk({ x: 4.5, y: 3 }, { x: 0.1, y: 0 }, 20, house)[20]
    expect(out.x).toBeCloseTo(6.5, 9)
    expect(walk(out, { x: -0.1, y: 0 }, 20, house)[20].x).toBeCloseTo(5 + HALF, 9)
  })

  test('first.leave - a gardener put down with a shoulder in the wall of a row walks along it and away from it, not into it', () => {
    const row = [2, 3, 4].flatMap(col => wallsOf({ x: col, y: 2 }, [post(0, 0, 1, 1)]))
    const at = { x: 2.5, y: 1.9 }
    expect(walk(at, { x: 0.05, y: 0.05 }, 30, row)[30]).toEqual({ x: expect.closeTo(4, 9), y: 1.9 })
    expect(slide(at, { x: 0, y: -0.05 }, HALF, row).y).toBeCloseTo(1.85, 9)
  })
})
