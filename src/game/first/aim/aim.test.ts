import { describe, expect, test } from 'vitest'
import type { Form, Part } from '../../defs/shape.ts'
import { aim, type Aim, type Standing, type StandingAt } from './aim.ts'
import { groundHit, type Terrain } from './ground.ts'
import { partHit } from './part.ts'
import { lookRay, pointAt, screenRay, type Ray, type Vec } from './ray.ts'
import { distanceTo } from '../../sim/reach.ts'
import { tilesAlong } from './tiles.ts'

const NODES = 2
const EAST = -Math.PI / 2

const part = (form: Form, x: readonly [number, number], y: readonly [number, number], up: readonly [number, number]): Part => ({
  form,
  color: 'dirt',
  x0: x[0],
  x1: x[1],
  y0: y[0],
  y1: y[1],
  from: up[0],
  to: up[1],
  soft: false,
})

function mesh(node: (i: number, j: number) => number): Terrain {
  const heightAt = (x: number, y: number): number => {
    const i = Math.floor(x * NODES)
    const j = Math.floor(y * NODES)
    const fx = x * NODES - i
    const fy = y * NODES - j
    const ne = node(i + 1, j)
    const sw = node(i, j + 1)
    return fx + fy <= 1
      ? node(i, j) + fx * (ne - node(i, j)) + fy * (sw - node(i, j))
      : node(i + 1, j + 1) + (1 - fx) * (sw - node(i + 1, j + 1)) + (1 - fy) * (ne - node(i + 1, j + 1))
  }
  return { nodesPerTile: NODES, cut: 'north-east to south-west', heightAt }
}

const flat = mesh(() => 0)

const stand = (col: number, row: number, w: number, h: number, parts: readonly Part[], up = 0): Standing => ({
  base: { shape: 'rect', col, row, w, h },
  origin: { x: col, y: row, up },
  parts,
})

const farm =
  (...all: readonly Standing[]): StandingAt =>
  (col, row) => {
    const found = all.find(({ base: b }) => col >= b.col && col < b.col + b.w && row >= b.row && row < b.row + b.h)
    return found === undefined ? 'none' : found
  }

const towards = (from: Vec, to: Vec): Ray => {
  const d = { x: to.x - from.x, y: to.y - from.y, up: to.up - from.up }
  const length = Math.hypot(d.x, d.y, d.up)
  return { from, dir: { x: d.x / length, y: d.y / length, up: d.up / length } }
}

const tileOf = (a: Aim): string => (a.kind === 'part' ? `${a.tile.col},${a.tile.row}` : a.kind)

function* noise(seed: number): Generator<number, never> {
  let s = seed
  for (;;) {
    s = (s * 48271) % 2147483647
    yield s / 2147483647
  }
}

describe('aim.ray', () => {
  test('aim.ray - the top right corner of the screen turned to the south is up, south and west of the eye, at the edge of the field of view', () => {
    const { dir } = screenRay({ x: 0, y: 0, up: 0 }, { yaw: Math.PI, pitch: 0 }, { fovDegrees: 90, aspect: 2 }, { right: 1, up: 1 })
    expect(dir.x / dir.y).toBeCloseTo(-2, 9)
    expect(dir.up / dir.y).toBeCloseTo(1, 9)
    expect(Math.hypot(dir.x, dir.y, dir.up)).toBeCloseTo(1, 12)
  })

  test('aim.ray - looking up 30 degrees, the top edge of a 60 degree field of view is 60 degrees up', () => {
    const eye = { x: 0, y: 0, up: 0 }
    const look = { yaw: EAST, pitch: Math.PI / 6 }
    const top = screenRay(eye, look, { fovDegrees: 60, aspect: 1.5 }, { right: 0, up: 1 }).dir
    expect(Math.atan2(top.up, top.x)).toBeCloseTo(Math.PI / 3, 9)
    expect(Math.atan2(lookRay(eye, look).dir.up, lookRay(eye, look).dir.x)).toBeCloseTo(Math.PI / 6, 9)
  })
})

describe('aim.tiles', () => {
  const crossed = (from: Vec, dir: Vec, far: number): string[] => [...tilesAlong({ from, dir }, far)].map(t => `${t.col},${t.row}`)
  const d = Math.SQRT1_2

  test('aim.tiles - along an axis, west from a border, through corners and straight down', () => {
    expect(crossed({ x: 0.5, y: 3, up: 0 }, { x: 1, y: 0, up: 0 }, 2)).toEqual(['0,3', '1,3', '2,3'])
    expect(crossed({ x: 3, y: 3.5, up: 0 }, { x: -1, y: 0, up: 0 }, 1.5)).toEqual(['2,3', '1,3'])
    expect(crossed({ x: 0.5, y: 0.5, up: 0 }, { x: d, y: -d, up: 0 }, 2)).toEqual(['0,0', '1,-1'])
    expect(crossed({ x: 0.5, y: 0.25, up: 0 }, { x: d, y: d, up: 0 }, 2)).toEqual(['0,0', '1,0', '1,1'])
    expect(crossed({ x: 2, y: 2.5, up: 9 }, { x: 0, y: 0, up: -1 }, 9)).toEqual(['2,2'])
  })
})

describe('aim.part', () => {
  const origin = { x: 0, y: 0, up: 1 }
  const span = [0, 1] as const
  const [box, drum, ball] = (['box', 'drum', 'ball'] as const).map(form => part(form, [0, 2], span, span))

  test('aim.part - near a corner a ray enters a box and passes a drum and a ball; through the middle it enters all three', () => {
    const near = { from: { x: 0.05, y: -1, up: 1.5 }, dir: { x: 0, y: 1, up: 0 } }
    const middle = { from: { x: 1, y: -1, up: 1.5 }, dir: { x: 0, y: 1, up: 0 } }
    expect(partHit(near, origin, box)).toBeCloseTo(1, 9)
    expect(partHit(near, origin, drum)).toBeCloseTo(1.5 - Math.sqrt(1 - 0.95 ** 2) / 2, 9)
    expect([box, drum, ball].map(p => partHit(middle, origin, p))).toEqual([1, 1, 1])
    const high = { from: { x: 0.2, y: -1, up: 1.95 }, dir: { x: 0, y: 1, up: 0 } }
    expect([box, drum, ball].map(p => partHit(high, origin, p) < Infinity)).toEqual([true, true, false])
  })

  test('aim.part - from above a ray enters the top; from inside, the part does not count', () => {
    const down = { x: 0, y: 0, up: -1 }
    const above = [box, drum, ball].map(p => partHit({ from: { x: 1, y: 0.5, up: 5 }, dir: down }, origin, p))
    const inside = [box, drum, ball].map(p => partHit({ from: { x: 1, y: 0.5, up: 1.5 }, dir: down }, origin, p))
    expect(above).toEqual([3, 3, 3])
    expect(inside).toEqual([Infinity, Infinity, Infinity])
  })
})

describe('aim.ground', () => {
  test('aim.ground - a ray over a ridge one node wide hits the ridge, and a lower ridge lets it through to the valley behind', () => {
    const ray = towards({ x: 0.3, y: 0.3, up: 1.6 }, { x: 8.3, y: 1.3, up: 0 })
    const ridge = (height: number): number => pointAt(ray, groundHit(ray, mesh(i => (i === 9 ? height : 0)), 20)).x
    expect(ridge(1)).toBeGreaterThan(4)
    expect(ridge(1)).toBeLessThan(4.5)
    expect(ridge(0.7)).toBeCloseTo(8.3, 9)
  })

  test('aim.ground - over random land and random rays the hit lies on the ground and no sampled point before it is under the ground', () => {
    const random = noise(20261224)
    const next = (lo: number, hi: number): number => lo + random.next().value * (hi - lo)
    const heights = Array.from({ length: 64 * 64 }, () => next(0, 1.5))
    const land = mesh((i, j) => heights[(i & 63) * 64 + (j & 63)])
    const STEP = 0.004
    const FAR = 12
    let sampledHits = 0
    for (let n = 0; n < 400; n++) {
      const eye = { x: next(-8, 8), y: next(-8, 8) }
      const ray = lookRay({ ...eye, up: land.heightAt(eye.x, eye.y) + next(0.3, 1.6) }, { yaw: next(-4, 4), pitch: next(-1.2, 0.1) })
      const gap = (t: number): number => {
        const p = pointAt(ray, t)
        return p.up - land.heightAt(p.x, p.y)
      }
      const hit = groundHit(ray, land, FAR)
      let sampled = 0
      while (sampled < FAR && gap(sampled) > 0) sampled += STEP
      if (sampled < FAR) {
        sampledHits++
        expect(hit).toBeLessThanOrEqual(sampled + 1e-9)
      }
      if (hit < Infinity) {
        expect(gap(hit)).toBeCloseTo(0, 9)
        expect(sampled).toBeGreaterThanOrEqual(hit - 1e-9)
      }
    }
    expect(sampledHits).toBeGreaterThan(200)
  })
})

describe('aim.nearest', () => {
  const trunk = part('box', [0.35, 0.65], [0.85, 1.15], [0, 2])
  const crown = part('ball', [-0.4, 1.4], [0.1, 1.9], [1.8, 3])
  const tree = stand(4, 4, 1, 2, [trunk, crown])
  const chest = stand(7, 4, 1, 1, [part('box', [0.1, 0.9], [0.1, 0.9], [0, 0.8])])
  const eye = { x: 1.5, y: 4.5, up: 1.6 }

  test('aim.nearest - a ray beside a trunk hits what is behind it, a ray at the trunk hits the tree', () => {
    expect(tileOf(aim(towards(eye, { x: 7.5, y: 4.5, up: 0.5 }), 20, flat, farm(tree, chest)))).toBe('7,4')
    expect(tileOf(aim(towards(eye, { x: 4.5, y: 5.1, up: 0.5 }), 20, flat, farm(tree, chest)))).toBe('4,5')
  })

  test('aim.nearest - a crown is hit over the next tile, where the tree does not stand, and names a tile of the tree', () => {
    const under = { x: 3.75, y: 4.9, up: 1 }
    expect(tileOf(aim({ from: under, dir: { x: 0, y: 0, up: 1 } }, 20, flat, farm(tree)))).toBe('4,4')
    expect(tileOf(aim({ from: { ...under, x: 3.2 }, dir: { x: 0, y: 0, up: 1 } }, 20, flat, farm(tree)))).toBe('none')
  })

  test('aim.nearest - straight down hits the ground under the eye', () => {
    const land = mesh((i, j) => (i + j) / 10)
    const hit = aim(lookRay({ x: 2.2, y: 3.3, up: 4 }, { yaw: 0.7, pitch: -Math.PI / 2 }), 20, land, farm(tree, chest))
    expect(hit).toEqual({
      kind: 'ground',
      far: expect.closeTo(2.9, 9),
      point: { x: expect.closeTo(2.2, 9), y: expect.closeTo(3.3, 9), up: expect.closeTo(1.1, 9) },
    })
  })

  test('aim.nearest - a hill in front of a chest is hit instead of the chest; on level ground the chest is hit', () => {
    const ray = towards(eye, { x: 7.5, y: 4.5, up: 0.5 })
    expect(tileOf(aim(ray, 20, mesh(i => (i === 8 ? 2 : 0)), farm(chest)))).toBe('ground')
    expect(tileOf(aim(ray, 20, flat, farm(chest)))).toBe('7,4')
  })

  test('aim.nearest - a building of several tiles is tested once and hit at the tile the ray enters', () => {
    let tests = 0
    const wall = part('box', [0, 4], [0, 3], [0, 2])
    const house: Standing = {
      ...stand(4, 3, 4, 3, []),
      get parts() {
        tests++
        return [wall]
      },
    }
    expect(tileOf(aim(towards(eye, { x: 7.5, y: 5.5, up: 0.5 }), 20, flat, farm(house)))).toBe('4,4')
    expect(tests).toBe(1)
  })
})

describe('first.reach', () => {
  test('first.reach - the distance to a building is to its nearest edge or corner, and zero inside it', () => {
    const house = { shape: 'rect', col: 4, row: 3, w: 4, h: 3 } as const
    expect([{ x: 10, y: 4 }, { x: 1, y: 10 }, { x: 5, y: 5 }].map(p => distanceTo(p, house))).toEqual([2, 5, 0])
  })
})
