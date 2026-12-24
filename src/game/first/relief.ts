import type { Coord, RectBase } from '../sim/building.ts'
import { isPond } from '../sim/gen.ts'
import { goodness, hardnessOf } from '../sim/noise.ts'
import type { World } from '../sim/world.ts'
import { clamp01, lerp, smooth } from '../view/paint.ts'
import type { Terrain } from './aim/ground.ts'

export const RELIEF = 2
export const NODES = 2

const HALF = 32768
const BLUR = [1, 2, 3, 2, 1]
const BLUR_SUM = 81
const POND_REACH = 2
const POND_DROP = 0.2
const POND_SLOPE = 1.1
const POND_EDGE = 0.42
const BANK = 0.08
const TERRACE_REACH = 1.5

const keyOf = (a: number, b: number): number => (a + HALF) * 2 * HALF + b + HALF

const past = (v: number, from: number, size: number): number => Math.max(from - v, 0, v - from - size)

function apart(a: RectBase, b: RectBase): number {
  return Math.hypot(Math.max(b.col - a.col - a.w, a.col - b.col - b.w, 0), Math.max(b.row - a.row - a.h, a.row - b.row - b.h, 0))
}

function terraces(rects: readonly RectBase[]): RectBase[][] {
  return rects.reduce<RectBase[][]>((groups, r) => {
    const near = groups.filter(g => g.some(o => apart(o, r) < TERRACE_REACH))
    return [...groups.filter(g => !near.includes(g)), [...near.flat(), r]]
  }, [])
}

function cached<T>(map: Map<number, T>, key: number, make: () => T): T {
  const hit = map.get(key)
  if (hit !== undefined) return hit
  const made = make()
  map.set(key, made)
  return made
}

function spread(x: number, y: number, tile: (col: number, row: number) => number): number {
  const c = Math.floor(x)
  const r = Math.floor(y)
  const fx = x - c - 0.5
  const fy = y - r - 0.5
  const wx = [0.5 * (0.5 - fx) ** 2, 0.75 - fx * fx, 0.5 * (0.5 + fx) ** 2]
  const wy = [0.5 * (0.5 - fy) ** 2, 0.75 - fy * fy, 0.5 * (0.5 + fy) ** 2]
  return wy.reduce((sum, b, j) => sum + b * wx.reduce((line, a, i) => line + a * tile(c + i - 1, r + j - 1), 0), 0)
}

type Shore = { level: number; far: number }

type Laid = { i: number; j: number; up: number }

export type Moved = { has: (area: string) => boolean }

const NOTHING: Moved = { has: () => false }
const EVERYTHING: Moved = { has: () => true }

export const AREA = 16

export const areaOf = (x: number, y: number): string => `${Math.floor(x / AREA)},${Math.floor(y / AREA)}`

export class Relief {
  private readonly world: World
  private readonly raw = new Map<number, number>()
  private readonly soft = new Map<number, number>()
  private readonly wild = new Map<number, boolean>()
  private readonly levels = new Map<number, number>()
  private readonly land = new Map<number, number>()
  private laid = new Map<number, Laid>()
  private rectSig = ''
  private pondSig = ''
  readonly terrain: Terrain = { nodesPerTile: NODES, cut: 'north-east to south-west', heightAt: (x, y) => this.heightAt(x, y) }

  constructor(world: World) {
    this.world = world
  }

  update(rects: readonly RectBase[]): Moved {
    const w = this.world
    const pondSig = `${w.owned.length}|${[...w.ponds.keys()].map(k => (w.paving.has(k) ? `${k}b` : k)).join(';')}`
    const rectSig = rects.map(r => `${r.col},${r.row},${r.w},${r.h}`).join(';')
    const flooded = pondSig !== this.pondSig
    if (!flooded && rectSig === this.rectSig) return NOTHING
    this.pondSig = pondSig
    this.rectSig = rectSig
    if (flooded) {
      this.levels.clear()
      this.land.clear()
    }
    const was = this.laid
    this.laid = this.terrace(rects)
    if (flooded) return EVERYTHING
    const areas = new Set<string>()
    const mark = (from: ReadonlyMap<number, Laid>, to: ReadonlyMap<number, Laid>): void =>
      from.forEach(({ i, j, up }, key) => {
        if (to.get(key)?.up === up) return
        ;[i - 1, i, i + 1].forEach(a => [j - 1, j, j + 1].forEach(b => areas.add(areaOf(a / NODES, b / NODES))))
      })
    mark(was, this.laid)
    mark(this.laid, was)
    return { has: key => areas.has(key) }
  }

  pondAt(col: number, row: number): boolean {
    const at = { col, row }
    if (this.world.inWorld(at)) return this.world.cell(at).kind === 'pond'
    return cached(this.wild, keyOf(col, row), () => isPond(this.world.rng, at))
  }

  waterAt(col: number, row: number): number {
    const key = keyOf(col, row)
    const known = this.levels.get(key)
    if (known !== undefined) return known
    const seen = new Set([key])
    const found: Coord[] = [{ col, row }]
    for (const p of found) {
      const next = [
        { col: p.col + 1, row: p.row },
        { col: p.col - 1, row: p.row },
        { col: p.col, row: p.row + 1 },
        { col: p.col, row: p.row - 1 },
      ].filter(n => !seen.has(keyOf(n.col, n.row)) && this.pondAt(n.col, n.row))
      next.forEach(n => seen.add(keyOf(n.col, n.row)))
      found.push(...next)
    }
    const level = Math.min(...found.map(p => this.natural(p.col + 0.5, p.row + 0.5))) - POND_DROP
    seen.forEach(k => this.levels.set(k, level))
    return level
  }

  hardAt(x: number, y: number): number {
    return this.natural(x, y) / RELIEF
  }

  wetAt(x: number, y: number): number {
    return spread(x, y, (col, row) => (this.pondAt(col, row) ? 1 : 0))
  }

  private shoreAt(x: number, y: number): Shore {
    const c = Math.floor(x)
    const r = Math.floor(y)
    let best: Shore = { level: 0, far: Infinity }
    for (let row = r - POND_REACH; row <= r + POND_REACH; row++) {
      for (let col = c - POND_REACH; col <= c + POND_REACH; col++) {
        if (!this.pondAt(col, row)) continue
        const far = Math.hypot(past(x, col, 1), past(y, row, 1))
        if (far < best.far) best = { level: this.waterAt(col, row), far }
      }
    }
    return best
  }

  node(i: number, j: number): number {
    const key = keyOf(i, j)
    const laid = this.laid.get(key)
    return laid === undefined ? this.landAt(i, j) : laid.up
  }

  heightAt(x: number, y: number): number {
    const i = Math.floor(x * NODES)
    const j = Math.floor(y * NODES)
    const fx = x * NODES - i
    const fy = y * NODES - j
    const ne = this.node(i + 1, j)
    const sw = this.node(i, j + 1)
    if (fx + fy <= 1) {
      const nw = this.node(i, j)
      return nw + fx * (ne - nw) + fy * (sw - nw)
    }
    const se = this.node(i + 1, j + 1)
    return se + (1 - fx) * (sw - se) + (1 - fy) * (ne - se)
  }

  private rawAt(col: number, row: number): number {
    return cached(this.raw, keyOf(col, row), () => hardnessOf(goodness(this.world.rng, col, row)) * RELIEF)
  }

  private softAt(col: number, row: number): number {
    return cached(this.soft, keyOf(col, row), () =>
      BLUR.reduce((sum, wy, j) => sum + BLUR.reduce((line, wx, i) => line + wx * wy * this.rawAt(col + i - 2, row + j - 2), 0), 0) / BLUR_SUM,
    )
  }

  private natural(x: number, y: number): number {
    return spread(x, y, (col, row) => this.softAt(col, row))
  }

  private bridged(i: number, j: number): boolean {
    const cols = i % NODES === 0 ? [i / NODES - 1, i / NODES] : [Math.floor(i / NODES)]
    const rows = j % NODES === 0 ? [j / NODES - 1, j / NODES] : [Math.floor(j / NODES)]
    return rows.some(row => cols.some(col => this.pondAt(col, row) && this.world.paving.has(`${col},${row}`)))
  }

  private landAt(i: number, j: number): number {
    return cached(this.land, keyOf(i, j), () => {
      const x = i / NODES
      const y = j / NODES
      const h = this.natural(x, y)
      const shore = this.shoreAt(x, y)
      if (shore.far >= POND_REACH) return h
      const rim = shore.level + BANK
      if (this.bridged(i, j)) return rim
      const wet = this.wetAt(x, y)
      const dry = lerp(Math.max(h, rim), h, smooth(clamp01(shore.far - 1)))
      return lerp(dry, shore.level - (wet - POND_EDGE) * POND_SLOPE, smooth(clamp01(wet / POND_EDGE)))
    })
  }

  private terrace(rects: readonly RectBase[]): Map<number, Laid> {
    const pull = new Map<number, { i: number; j: number; sum: number; weight: number; most: number }>()
    const reach = Math.ceil(TERRACE_REACH)
    terraces(rects).forEach(group => {
      const level =
        group.reduce((sum, r) => sum + this.landAt(Math.round((r.col + r.w / 2) * NODES), Math.round((r.row + r.h / 2) * NODES)), 0) /
        group.length
      const near = new Map<number, { i: number; j: number; far: number }>()
      group.forEach(r => {
        for (let j = (r.row - reach) * NODES; j <= (r.row + r.h + reach) * NODES; j++) {
          for (let i = (r.col - reach) * NODES; i <= (r.col + r.w + reach) * NODES; i++) {
            const far = Math.hypot(past(i / NODES, r.col, r.w), past(j / NODES, r.row, r.h))
            const key = keyOf(i, j)
            const was = near.get(key)?.far
            if (was === undefined || was > far) near.set(key, { i, j, far })
          }
        }
      })
      near.forEach(({ i, j, far }, key) => {
        if (far >= TERRACE_REACH || (far > 0 && this.wetAt(i / NODES, j / NODES) > 0)) return
        const weight = 1 - smooth(far / TERRACE_REACH)
        const was = pull.get(key)
        pull.set(
          key,
          was === undefined
            ? { i, j, sum: weight * level, weight, most: weight }
            : { i, j, sum: was.sum + weight * level, weight: was.weight + weight, most: Math.max(was.most, weight) },
        )
      })
    })
    return new Map([...pull].map(([key, { i, j, sum, weight, most }]) => [key, { i, j, up: lerp(this.landAt(i, j), sum / weight, most) }]))
  }
}
