import { BufferGeometry, Float32BufferAttribute } from 'three'
import { colourAt, EMPTY, type Pixels } from './pixels.ts'

export type Curve = 'flat' | 'round' | 'pillow' | 'sag' | 'dome' | 'wedge'

export type Box = readonly [x0: number, y0: number, x1: number, y1: number]

export type Form = { kind: 'swept'; across: Curve; down: Curve } | { kind: 'edged'; reach: number }

export type Part = { at: Box; depth: number; rim: number; form: Form }

export const DRAWN = 24

type Corners = readonly [nw: number, ne: number, sw: number, se: number]
type Rect = { i0: number; j0: number; i1: number; j1: number; h: Corners }
type Side = { a0: number; a1: number; b0: number; b1: number }
type Run = Side & { from: number; to: number }
type Point = readonly [x: number, y: number, z: number]
type Quad = { at: readonly [Point, Point, Point, Point]; uv: readonly (readonly [number, number])[] }

const CURVE: { readonly [K in Curve]: (t: number) => number } = {
  flat: () => 1,
  round: t => Math.sqrt(1 - (2 * t - 1) ** 2),
  pillow: t => Math.sqrt(1 - (2 * t - 1) ** 4),
  sag: t => Math.sqrt(1 - (2 * t ** 1.6 - 1) ** 4),
  dome: t => Math.sqrt(1 - (1 - t) ** 2),
  wedge: t => t,
}

const BENDS = [0, 0.07, 0.15, 0.28, 0.5, 0.72, 0.85, 0.93, 1]
const NEAR = 1e-6
const same = (a: number, b: number): boolean => Math.abs(a - b) < NEAR

function sampled(curve: Curve, length: number): (at: number) => number {
  const stops = curve === 'flat' || curve === 'wedge' ? [0, length] : [...new Set(BENDS.map(t => Math.round(t * length)))]
  return at => {
    const n = Math.min(stops.length - 1, Math.max(1, stops.findIndex(s => s >= at)))
    const lo = stops[n - 1]!
    const hi = stops[n]!
    const part = (at - lo) / (hi - lo)
    return CURVE[curve](lo / length) * (1 - part) + CURVE[curve](hi / length) * part
  }
}

function toEdge(p: Pixels, x: number, y: number, reach: number): number {
  let best = reach
  for (let j = Math.floor(y - reach); j < y + reach; j++) {
    for (let i = Math.floor(x - reach); i < x + reach; i++) {
      if (colourAt(p, i, j) !== EMPTY) continue
      best = Math.min(best, Math.hypot(Math.max(i - x, 0, x - i - 1), Math.max(j - y, 0, y - j - 1)))
    }
  }
  return best
}

function heightOf(p: Pixels, part: Part): (x: number, y: number) => number {
  const px = p.side / DRAWN
  const [x0, y0, x1, y1] = part.at
  const rim = (part.rim * px) / 2
  const rise = (part.depth * px) / 2 - rim
  if (part.form.kind === 'edged') {
    const reach = part.form.reach * px
    return (x, y) => rim + rise * CURVE.dome(toEdge(p, x, y, reach) / reach)
  }
  const across = sampled(part.form.across, (x1 - x0) * px)
  const down = sampled(part.form.down, (y1 - y0) * px)
  return (x, y) => rim + rise * across(x - x0 * px) * down(y - y0 * px)
}

export function partOf(side: number, parts: readonly Part[], i: number, j: number): number {
  const px = side / DRAWN
  return parts.findIndex(({ at: [x0, y0, x1, y1] }) => i >= x0 * px && i < x1 * px && j >= y0 * px && j < y1 * px)
}

function heights(p: Pixels, parts: readonly Part[]): (Corners | null)[] {
  const rise = parts.map(part => heightOf(p, part))
  return p.at.map((colour, n) => {
    if (colour === EMPTY) return null
    const i = n % p.side
    const j = Math.floor(n / p.side)
    const h = rise[partOf(p.side, parts, i, j)]!
    return [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)]
  })
}

function faces(side: number, at: readonly (Corners | null)[]): Rect[] {
  const done: Rect[] = []
  const open = new Map<number, Rect>()
  for (let j = 0; j < side; j++) {
    const rows: Rect[] = []
    for (let i = 0; i < side; i++) {
      const h = at[j * side + i]!
      if (h === null) continue
      const last = rows.at(-1)
      const wide = last === undefined ? 0 : last.i1 - last.i0
      const joins =
        last !== undefined &&
        last.i1 === i &&
        same(last.h[1], h[0]) &&
        same(last.h[3], h[2]) &&
        same((last.h[1] - last.h[0]) / wide, h[1] - h[0]) &&
        same((last.h[3] - last.h[2]) / wide, h[3] - h[2])
      if (joins) rows.splice(-1, 1, { ...last, i1: i + 1, h: [last.h[0], h[1], last.h[2], h[3]] })
      else rows.push({ i0: i, j0: j, i1: i + 1, j1: j + 1, h })
    }
    const next = rows.map(r => {
      const above = open.get(r.i0)
      const tall = above === undefined ? 0 : above.j1 - above.j0
      const joins =
        above !== undefined &&
        above.i1 === r.i1 &&
        same(above.h[2], r.h[0]) &&
        same(above.h[3], r.h[1]) &&
        same((above.h[2] - above.h[0]) / tall, r.h[2] - r.h[0]) &&
        same((above.h[3] - above.h[1]) / tall, r.h[3] - r.h[1])
      if (!joins) return r
      open.delete(r.i0)
      return { ...above, j1: r.j1, h: [above.h[0], above.h[1], r.h[2], r.h[3]] as const }
    })
    done.push(...open.values())
    open.clear()
    next.forEach(r => open.set(r.i0, r))
  }
  return [...done, ...open.values()]
}

function runs(length: number, sideAt: (n: number) => Side | null): Run[] {
  const out: Run[] = []
  for (let n = 0; n < length; n++) {
    const s = sideAt(n)
    if (s === null) continue
    const last = out.at(-1)
    const long = last === undefined ? 0 : last.to - last.from
    const joins =
      last !== undefined &&
      last.to === n &&
      same(last.a1, s.a0) &&
      same(last.b1, s.b0) &&
      same((last.a1 - last.a0) / long, s.a1 - s.a0) &&
      same((last.b1 - last.b0) / long, s.b1 - s.b0)
    if (joins) out.splice(-1, 1, { ...last, to: n + 1, a1: s.a1, b1: s.b1 })
    else out.push({ ...s, from: n, to: n + 1 })
  }
  return out
}

const uncrossed = (r: Run): Run[] => {
  const d0 = r.a0 - r.b0
  const d1 = r.a1 - r.b1
  if (d0 * d1 >= -NEAR) return [r]
  const share = d0 / (d0 - d1)
  const mid = r.a0 + (r.a1 - r.a0) * share
  const at = r.from + (r.to - r.from) * share
  return [
    { ...r, to: at, a1: mid, b1: mid },
    { ...r, from: at, a0: mid, b0: mid },
  ]
}

const OUTSIDE = -1
const BACK_HALF = 1

function walls(side: number, at: readonly (Corners | null)[]): Quad[] {
  const cell = (i: number, j: number): Corners | null => (i < 0 || j < 0 || i >= side || j >= side ? null : at[j * side + i]!)
  const between = (line: number, standing: boolean): Run[] =>
    runs(side, n => {
      const a = standing ? cell(line - 1, n) : cell(n, line - 1)
      const b = standing ? cell(line, n) : cell(n, line)
      if (a === null && b === null) return null
      const [a0, a1] = a === null ? [OUTSIDE, OUTSIDE] : standing ? [a[1], a[3]] : [a[2], a[3]]
      const [b0, b1] = b === null ? [OUTSIDE, OUTSIDE] : standing ? [b[0], b[2]] : [b[0], b[1]]
      return same(a0, b0) && same(a1, b1) ? null : { a0, a1, b0, b1 }
    }).flatMap(uncrossed)
  const quads = (line: number, standing: boolean) => (r: Run): Quad[] => {
    const first = r.a0 + r.a1 > r.b0 + r.b1
    const [h0, h1, l0, l1] = first ? [r.a0, r.a1, r.b0, r.b1] : [r.b0, r.b1, r.a0, r.a1]
    const from: Point = standing ? [line, r.from, 0] : [r.from, line, 0]
    const to: Point = standing ? [line, r.to, 0] : [r.to, line, 0]
    const ink = (first ? line - 0.5 : line + 0.5) / side
    const uv0 = standing ? ([ink, r.from / side] as const) : ([r.from / side, ink] as const)
    const uv1 = standing ? ([ink, r.to / side] as const) : ([r.to / side, ink] as const)
    const strip = (z0: number, z1: number, y0: number, y1: number): Quad => {
      const quad: Quad = {
        at: [
          [from[0], from[1], z0],
          [to[0], to[1], z1],
          [to[0], to[1], y1],
          [from[0], from[1], y0],
        ],
        uv: [uv0, uv1, uv1, uv0],
      }
      return first === standing ? quad : { at: [quad.at[3], quad.at[2], quad.at[1], quad.at[0]], uv: [uv0, uv1, uv1, uv0] }
    }
    if (l0 === OUTSIDE) return h0 + h1 < NEAR ? [] : [strip(h0, h1, -h0, -h1)]
    return [strip(h0, h1, l0, l1), strip(-l0, -l1, -h0, -h1)]
  }
  return Array.from({ length: side + 1 }, (_, line) => [
    ...between(line, true).flatMap(quads(line, true)),
    ...between(line, false).flatMap(quads(line, false)),
  ]).flat()
}

function facing(side: number, r: Rect): Quad[] {
  const uv = [
    [r.i0 / side, r.j0 / side],
    [r.i0 / side, r.j1 / side],
    [r.i1 / side, r.j1 / side],
    [r.i1 / side, r.j0 / side],
  ] as const
  const [nw, ne, sw, se] = r.h
  const front: Quad = {
    at: [
      [r.i0, r.j0, nw],
      [r.i0, r.j1, sw],
      [r.i1, r.j1, se],
      [r.i1, r.j0, ne],
    ],
    uv,
  }
  const [a, b, c, d] = front.at.map(([x, y, z]) => [x, y, -z] as const)
  const [ua, ub, uc, ud] = uv.map(([u, v]) => [u + BACK_HALF, v] as const)
  return [front, { at: [d!, c!, b!, a!], uv: [ud!, uc!, ub!, ua!] }]
}

export function solid(p: Pixels, parts: readonly Part[]): BufferGeometry {
  const at = heights(p, parts)
  const quads = [...faces(p.side, at).flatMap(r => facing(p.side, r)), ...walls(p.side, at)]
  const geometry = new BufferGeometry()
  const middle = p.side / 2
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      quads.flatMap(q => q.at.flatMap(([x, y, z]) => [(x - middle) / p.side, (middle - y) / p.side, z / p.side])),
      3,
    ),
  )
  geometry.setAttribute('uv', new Float32BufferAttribute(quads.flatMap(q => q.uv.flatMap(([u, v]) => [u / 2, v])), 2))
  geometry.setIndex(quads.flatMap((_, n) => [0, 1, 2, 0, 2, 3].map(k => n * 4 + k)))
  geometry.computeVertexNormals()
  return geometry
}
