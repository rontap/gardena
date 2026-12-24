import { BODY, BOOTS_STEP, JUMP_S, RUN, WALK_BUILDING, WALK_GROUND, WALK_PAVING, WALK_POND } from '../defs/walk.ts'
import { WALK } from './actor.ts'
import { fadeRect, type Coord } from './building.ts'
import type { TileId } from './ids.ts'
import { blocksBody, isPlot, type Cell } from './plot.ts'
import { slide, wallsOf, type Rect } from './slide.ts'
import { partsOf, solidStand } from './stand.ts'
import { clamp } from './util.ts'
import type { SeatView, World } from './world.ts'

export type Point = { x: number; y: number }

export type Leg = { kind: 'walk'; to: Coord; pts: Point[]; length: number }

export type Way = { kind: 'none' } | Leg

const DC = [1, -1, 0, 0, 1, 1, -1, -1]
const DR = [0, 0, 1, -1, 1, -1, 1, -1]
const LEN = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2]
const SLACK = 1e-9

function cellSpeed(c: Cell, tile: TileId | 'none', boots: number): number {
  if (!isPlot(c)) return WALK_BUILDING
  if (tile !== 'none') return WALK_PAVING[tile]
  if (c.kind === 'pond') return WALK_POND
  if (c.kind === 'untilled') return (c.cover.kind === 'grass' ? WALK_GROUND.grass : WALK_GROUND[c.ground]) + boots
  if (c.kind === 'infertile') return WALK_GROUND.infertile + boots
  if (c.kind === 'turf') return WALK_GROUND.grass + boots
  return WALK_GROUND.tilled + boots
}

function bootsOf(w: World): number {
  return BOOTS_STEP * w.skillTier('boots')
}

function groundSpeed(w: World, at: Coord, boots: number): number {
  return w.inWorld(at) ? cellSpeed(w.cell(at), w.pavingAt(at), boots) : WALK_GROUND.soft + boots
}

export function walkSpeed(w: World, at: Coord): number {
  return WALK * groundSpeed(w, at, bootsOf(w))
}

export type Heading = number

export type Gait = 'walk' | 'run'

export type Going = { gait: Gait; dir: Heading }

export type Stride = Going | 'none'

export const sameStride = (a: Stride, b: Stride): boolean =>
  a === 'none' || b === 'none' ? a === b : a.gait === b.gait && a.dir === b.dir

export const HEADINGS = 256
const GRAIN = 4096

const UNIT: readonly Point[] = Array.from({ length: HEADINGS }, (_, h) => ({
  x: Math.round(Math.cos((h * 2 * Math.PI) / HEADINGS) * GRAIN) / GRAIN,
  y: Math.round(Math.sin((h * 2 * Math.PI) / HEADINGS) * GRAIN) / GRAIN,
}))

export function headingOf(x: number, y: number): Heading {
  return (Math.round((Math.atan2(y, x) * HEADINGS) / (2 * Math.PI)) + HEADINGS) % HEADINGS
}

function wallsAround(w: World, from: Point, far: number): Rect[] {
  const seen = new Set<Cell>()
  const walls: Rect[] = []
  for (let row = Math.floor(from.y - far); row <= Math.floor(from.y + far); row++) {
    for (let col = Math.floor(from.x - far); col <= Math.floor(from.x + far); col++) {
      if (!w.inWorld({ col, row })) continue
      const cell = w.cell({ col, row })
      if (seen.has(cell) || !blocksBody(cell)) continue
      seen.add(cell)
      const { keys, origin, turn } = solidStand(w, cell)
      keys.forEach(key => walls.push(...wallsOf(origin, partsOf(key, turn))))
    }
  }
  return walls
}

export function jumpBody(w: World): void {
  const seat = w.act
  if (seat.view === 'map' || seat.jump > 0 || w.driverVehicle(seat.id) !== undefined) return
  seat.jump = JUMP_S
}

export function stepBody(w: World, from: Point, { gait, dir }: Going, dt: number, view: SeatView): Point {
  const far = walkSpeed(w, { col: Math.floor(from.x), row: Math.floor(from.y) }) * (gait === 'run' ? RUN : 1) * dt
  const step = { x: UNIT[dir].x * far, y: UNIT[dir].y * far }
  if (view === 'map') return { x: from.x + step.x, y: from.y + step.y }
  const to = slide(from, step, BODY, wallsAround(w, from, BODY + far))
  const edge = fadeRect(w.owned)
  return { x: clamp(to.x, edge.col0, edge.col1), y: clamp(to.y, edge.row0, edge.row1) }
}

export function legLeft(from: Point, pts: readonly Point[]): number {
  return pts.reduce((sum, p, i) => sum + Math.hypot(p.x - (i === 0 ? from : pts[i - 1]).x, p.y - (i === 0 ? from : pts[i - 1]).y), 0)
}

export function findLeg(w: World, from: Point, to: Coord): Leg {
  const boots = bootsOf(w)
  const b = w.bounds()
  const sc = Math.floor(from.x)
  const sr = Math.floor(from.y)
  const col0 = Math.min(b.col0, sc)
  const row0 = Math.min(b.row0, sr)
  const cols = Math.max(b.col1, sc + 1) - col0
  const rows = Math.max(b.row1, sr + 1) - row0
  const n = cols * rows
  const base = 1 / (WALK_GROUND.soft + boots)
  const time = new Float64Array(n)
  const g = new Float64Array(n).fill(Infinity)
  const prev = new Int32Array(n).fill(-1)
  const shut = new Uint8Array(n)
  const timeAt = (i: number): number => {
    if (time[i] === 0) time[i] = 1 / groundSpeed(w, { col: col0 + (i % cols), row: row0 + Math.floor(i / cols) }, boots)
    return time[i]
  }
  const gc = to.col - col0
  const gr = to.row - row0
  const guess = (c: number, r: number): number => {
    const dc = Math.abs(c - gc)
    const dr = Math.abs(r - gr)
    return (Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr)) * base
  }

  const hi: number[] = []
  const hf: number[] = []
  const hg: number[] = []
  const before = (a: number, b: number): boolean => hf[a] < hf[b] || (hf[a] === hf[b] && hg[a] > hg[b])
  const swap = (a: number, b: number): void => {
    const i = hi[a]
    const f = hf[a]
    const gi = hg[a]
    hi[a] = hi[b]
    hf[a] = hf[b]
    hg[a] = hg[b]
    hi[b] = i
    hf[b] = f
    hg[b] = gi
  }
  const push = (i: number, f: number, gi: number): void => {
    hi.push(i)
    hf.push(f)
    hg.push(gi)
    let k = hi.length - 1
    while (k > 0 && before(k, (k - 1) >> 1)) {
      swap(k, (k - 1) >> 1)
      k = (k - 1) >> 1
    }
  }
  const pop = (): number => {
    const top = hi[0]
    const last = hi.length - 1
    swap(0, last)
    hi.pop()
    hf.pop()
    hg.pop()
    let k = 0
    for (;;) {
      const l = 2 * k + 1
      const m = l + 1 < hi.length && before(l + 1, l) ? l + 1 : l
      if (l >= hi.length || !before(m, k)) return top
      swap(k, m)
      k = m
    }
  }

  const start = (sr - row0) * cols + (sc - col0)
  const goal = gr * cols + gc
  g[start] = 0
  push(start, guess(sc - col0, sr - row0), 0)
  while (shut[goal] === 0) {
    const i = pop()
    if (shut[i] === 1) continue
    shut[i] = 1
    const c = i % cols
    const r = (i - c) / cols
    const ti = timeAt(i)
    for (let k = 0; k < 8; k++) {
      const nc = c + DC[k]
      const nr = r + DR[k]
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue
      const j = nr * cols + nc
      if (shut[j] === 1) continue
      const gj = g[i] + (LEN[k] * (ti + timeAt(j))) / 2
      if (gj >= g[j]) continue
      g[j] = gj
      prev[j] = i
      push(j, gj + guess(nc, nr), gj)
    }
  }

  const chain: number[] = []
  for (let i = goal; i !== start; i = prev[i]) chain.push(i)
  const pts: Point[] = [
    from,
    ...chain.reverse().map(i => ({ x: col0 + (i % cols) + 0.5, y: row0 + Math.floor(i / cols) + 0.5 })),
  ]

  const lineTime = (p: Point, q: Point): number => {
    const dx = q.x - p.x
    const dy = q.y - p.y
    let c = Math.floor(p.x)
    let r = Math.floor(p.y)
    const sx = dx > 0 ? 1 : -1
    const sy = dy > 0 ? 1 : -1
    const tdx = dx === 0 ? Infinity : Math.abs(1 / dx)
    const tdy = dy === 0 ? Infinity : Math.abs(1 / dy)
    let tx = dx === 0 ? Infinity : (dx > 0 ? c + 1 - p.x : p.x - c) * tdx
    let ty = dy === 0 ? Infinity : (dy > 0 ? r + 1 - p.y : p.y - r) * tdy
    let t = 0
    let sum = 0
    while (t < 1) {
      const next = Math.min(tx, ty, 1)
      if (next > t) sum += (next - t) * timeAt((r - row0) * cols + (c - col0))
      t = next
      if (tx <= ty) {
        tx += tdx
        c += sx
      } else {
        ty += tdy
        r += sy
      }
    }
    return sum * Math.sqrt(dx * dx + dy * dy)
  }

  const upTo = [0]
  for (let k = 1; k < pts.length; k++) upTo.push(upTo[k - 1] + lineTime(pts[k - 1], pts[k]))
  const out: Point[] = []
  const last = pts.length - 1
  for (let a = 0; a < last; ) {
    let j = a + 1
    while (j < last && lineTime(pts[a], pts[j + 1]) <= upTo[j + 1] - upTo[a] + SLACK) j++
    out.push(pts[j])
    a = j
  }
  return { kind: 'walk', to: { col: to.col, row: to.row }, pts: out, length: legLeft(from, out) }
}
