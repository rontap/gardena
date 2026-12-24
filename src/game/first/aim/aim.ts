import type { Part } from '../../defs/shape.ts'
import type { Coord, RectBase } from '../../sim/building.ts'
import { groundHit, type Terrain } from './ground.ts'
import { partHit } from './part.ts'
import { pointAt, type Ray, type Vec } from './ray.ts'
import { tilesAlong } from './tiles.ts'

export type Standing = { readonly base: RectBase; readonly origin: Vec; readonly parts: readonly Part[] }

export type StandingAt = (col: number, row: number) => Standing | 'none'

export type Aim =
  | { kind: 'part'; tile: Coord; point: Vec; far: number }
  | { kind: 'ground'; point: Vec; far: number }
  | { kind: 'none' }

export const OVERHANG = 1

const HALF = 32768

const keyOf = (col: number, row: number): number => (col + HALF) * 2 * HALF + row + HALF

const clamp = (v: number, from: number, size: number): number => Math.min(Math.max(Math.floor(v), from), from + size - 1)

function* standingsAlong(ray: Ray, far: number, standingAt: StandingAt): Generator<{ standing: Standing; enter: number }> {
  const asked = new Set<number>()
  const found = new Set<number>()
  for (const { col, row, enter } of tilesAlong(ray, far)) {
    for (let r = row - OVERHANG; r <= row + OVERHANG; r++) {
      for (let c = col - OVERHANG; c <= col + OVERHANG; c++) {
        const tile = keyOf(c, r)
        if (asked.has(tile)) continue
        asked.add(tile)
        const standing = standingAt(c, r)
        if (standing === 'none') continue
        const owner = keyOf(standing.base.col, standing.base.row)
        if (found.has(owner)) continue
        found.add(owner)
        yield { standing, enter }
      }
    }
  }
}

export function aim(ray: Ray, far: number, terrain: Terrain, standingAt: StandingAt): Aim {
  const ground = groundHit(ray, terrain, far)
  let nearest = Math.min(ground, far)
  let hit: Standing | 'none' = 'none'
  for (const { standing, enter } of standingsAlong(ray, nearest, standingAt)) {
    if (enter > nearest) break
    for (const part of standing.parts) {
      const at = partHit(ray, standing.origin, part)
      if (at > nearest) continue
      nearest = at
      hit = standing
    }
  }
  const point = pointAt(ray, nearest)
  if (hit !== 'none') {
    const { col, row, w, h } = hit.base
    return { kind: 'part', tile: { col: clamp(point.x, col, w), row: clamp(point.y, row, h) }, point, far: nearest }
  }
  return ground <= far ? { kind: 'ground', point, far: ground } : { kind: 'none' }
}
