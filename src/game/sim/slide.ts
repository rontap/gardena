import { HEAD, type Part } from '../defs/shape.ts'
import type { Point } from './walk.ts'

export type Rect = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }

type Span = readonly [lo: number, hi: number]

export const blocks = (part: Part): boolean => !part.soft && part.from < HEAD

const GRAIN = 4096

const snap = (v: number): number => Math.floor(v * GRAIN + 0.5) / GRAIN

export const wallsOf = (origin: Point, parts: readonly Part[]): Rect[] =>
  parts.filter(blocks).map(p => ({
    x0: snap(origin.x + p.x0),
    y0: snap(origin.y + p.y0),
    x1: snap(origin.x + p.x1),
    y1: snap(origin.y + p.y1),
  }))

const grow = (w: Rect, by: number): Rect => ({ x0: w.x0 - by, y0: w.y0 - by, x1: w.x1 + by, y1: w.y1 + by })

const within = (v: number, lo: number, hi: number): boolean => v > lo && v < hi

const overlaps = (w: Rect, at: Point): boolean => within(at.x, w.x0, w.x1) && within(at.y, w.y0, w.y1)

const outside = (w: Rect, at: Point): number => Math.max(w.x0 - at.x, at.x - w.x1, w.y0 - at.y, at.y - w.y1)

const advance = (at: number, step: number, spans: readonly Span[]): number =>
  step > 0
    ? Math.min(at + step, ...spans.filter(([lo]) => at <= lo).map(([lo]) => lo))
    : Math.max(at + step, ...spans.filter(([, hi]) => at >= hi).map(([, hi]) => hi))

export function slide(from: Point, step: Point, half: number, walls: readonly Rect[]): Point {
  if (walls.some(w => outside(w, from) <= 0)) return { x: from.x + step.x, y: from.y + step.y }
  const fit = Math.min(half, ...walls.filter(w => overlaps(grow(w, half), from)).map(w => outside(w, from)))
  const grown = walls.map(w => grow(w, fit))
  const x = advance(from.x, step.x, grown.filter(w => within(from.y, w.y0, w.y1)).map(w => [w.x0, w.x1]))
  const y = advance(from.y, step.y, grown.filter(w => within(x, w.x0, w.x1)).map(w => [w.y0, w.y1]))
  return { x, y }
}
