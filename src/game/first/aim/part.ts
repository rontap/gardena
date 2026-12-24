import type { Part } from '../../defs/shape.ts'
import type { Ray, Vec } from './ray.ts'

type Span = readonly [enter: number, leave: number]

const MISSED: Span = [Infinity, -Infinity]
const ENDLESS: Span = [-Infinity, Infinity]

const both = (a: Span, b: Span): Span => [Math.max(a[0], b[0]), Math.min(a[1], b[1])]

function between(from: number, rate: number, lo: number, hi: number): Span {
  if (rate === 0) return from < lo || from > hi ? MISSED : ENDLESS
  const a = (lo - from) / rate
  const b = (hi - from) / rate
  return a < b ? [a, b] : [b, a]
}

function inUnit(from: readonly number[], rate: readonly number[]): Span {
  const a = rate.reduce((sum, r) => sum + r * r, 0)
  const b = rate.reduce((sum, r, i) => sum + r * from[i], 0)
  const c = from.reduce((sum, f) => sum + f * f, -1)
  if (a === 0) return c > 0 ? MISSED : ENDLESS
  const root = b * b - a * c
  if (root < 0) return MISSED
  return [(-b - Math.sqrt(root)) / a, (-b + Math.sqrt(root)) / a]
}

function spanIn({ from, dir }: Ray, origin: Vec, part: Part): Span {
  const x = from.x - origin.x
  const y = from.y - origin.y
  const up = from.up - origin.up
  const rx = (part.x1 - part.x0) / 2
  const ry = (part.y1 - part.y0) / 2
  const ru = (part.to - part.from) / 2
  const cx = (x - part.x0) / rx - 1
  const cy = (y - part.y0) / ry - 1
  switch (part.form) {
    case 'box':
      return both(both(between(x, dir.x, part.x0, part.x1), between(y, dir.y, part.y0, part.y1)), between(up, dir.up, part.from, part.to))
    case 'drum':
      return both(inUnit([cx, cy], [dir.x / rx, dir.y / ry]), between(up, dir.up, part.from, part.to))
    case 'ball':
      return inUnit([cx, cy, (up - part.from) / ru - 1], [dir.x / rx, dir.y / ry, dir.up / ru])
  }
}

export function partHit(ray: Ray, origin: Vec, part: Part): number {
  const [enter, leave] = spanIn(ray, origin, part)
  return enter >= 0 && enter <= leave ? enter : Infinity
}
