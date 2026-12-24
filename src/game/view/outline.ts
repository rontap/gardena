import { HIVE_REACH } from '../defs/bees.ts'
import { occupiedCells, skuBase, type Coord } from '../sim/building.ts'
import { hiveSquare } from '../sim/feature-bees/bees.ts'
import { furnaceCoveringCells } from '../sim/feature-machines/machine.ts'
import type { Place, World } from '../sim/world.ts'
import { TILE } from './camera.ts'

export type Outline = { d: string; x: number; y: number; w: number; h: number }

export function strokeFoot(world: World, stroke: Coord | undefined, place: Place): Coord[] {
  if (stroke === undefined) return []
  if (place.kind === 'none') {
    if (!world.inWorld(stroke)) return [stroke]
    const cell = world.cell(stroke)
    if ('base' in cell) return occupiedCells(cell.base, world.owned)
    return [stroke]
  }
  if (place.kind !== 'sku') return [stroke]
  const base = skuBase(place.id, stroke, place.id === 'buy-sorter' ? place.facing : undefined)
  if (base === undefined) return [stroke]
  return Array.from({ length: base.h }, (_, row) =>
    Array.from({ length: base.w }, (_, col) => ({ col: base.col + col, row: base.row + row })),
  ).flat()
}

export function coverFoot(world: World, stroke: Coord | undefined, place: Place): Coord[] {
  if (stroke === undefined) return []
  if (place.kind === 'sku' && place.id === 'buy-furnace') {
    return furnaceCoveringCells({ shape: 'rect', col: stroke.col, row: stroke.row, w: 1, h: 2 }).filter(c => world.inWorld(c))
  }
  if (place.kind !== 'none') return []
  if (!world.inWorld(stroke)) return []
  const cell = world.cell(stroke)
  if (cell.kind !== 'furnace') return []
  return furnaceCoveringCells(cell.base).filter(c => world.inWorld(c))
}

export function hiveFoot(world: World, stroke: Coord | undefined, place: Place): { reach: Coord[]; block: Coord[] } {
  if (stroke === undefined || !world.inWorld(stroke)) return { reach: [], block: [] }
  const placing = place.kind === 'sku' && place.id === 'buy-beehive'
  const hovering = place.kind === 'none' && world.cell(stroke).kind === 'beehive'
  if (!placing && !hovering) return { reach: [], block: [] }
  return {
    reach: hiveSquare(stroke, HIVE_REACH).filter(c => world.inWorld(c)),
    block: hiveSquare(stroke, HIVE_REACH * 2).filter(c => world.inWorld(c)),
  }
}

const STROKE = 2
const PAD = STROKE / 2

function key(a: string, b: string): string {
  return `${a}>${b}`
}

function ends(e: string): [string, string] {
  const i = e.indexOf('>')
  return [e.slice(0, i), e.slice(i + 1)]
}

export function footOutline(cells: readonly { col: number; row: number }[]): Outline | undefined {
  if (cells.length === 0) return undefined
  const cols = cells.map(c => c.col)
  const rows = cells.map(c => c.row)
  const minCol = Math.min(...cols)
  const minRow = Math.min(...rows)
  const edges = new Set<string>()
  cells.forEach(c => {
    const x = c.col - minCol
    const y = c.row - minRow
    ;(
      [
        [`${x},${y}`, `${x + 1},${y}`],
        [`${x + 1},${y}`, `${x + 1},${y + 1}`],
        [`${x + 1},${y + 1}`, `${x},${y + 1}`],
        [`${x},${y + 1}`, `${x},${y}`],
      ] as const
    ).forEach(([a, b]) => {
      const rev = key(b, a)
      if (edges.has(rev)) edges.delete(rev)
      else edges.add(key(a, b))
    })
  })
  const next = new Map<string, string[]>()
  edges.forEach(e => {
    const [a, b] = ends(e)
    const list = next.get(a)
    if (list === undefined) next.set(a, [b])
    else list.push(b)
  })
  const px = (k: string): string => {
    const i = k.indexOf(',')
    return `${Number(k.slice(0, i)) * TILE + PAD} ${Number(k.slice(i + 1)) * TILE + PAD}`
  }
  const parts: string[] = []
  for (;;) {
    const it = next.keys().next()
    if (it.done) break
    const start = it.value
    const loop = [start]
    let at = start
    for (;;) {
      const outs = next.get(at)
      const to = outs?.pop()
      if (to === undefined || outs === undefined) throw new Error('outline')
      if (outs.length === 0) next.delete(at)
      if (to === start) break
      loop.push(to)
      at = to
    }
    parts.push(`M ${loop.map(px).join(' L ')} Z`)
  }
  return {
    d: parts.join(' '),
    x: minCol * TILE - PAD,
    y: minRow * TILE - PAD,
    w: (Math.max(...cols) + 1 - minCol) * TILE + STROKE,
    h: (Math.max(...rows) + 1 - minRow) * TILE + STROKE,
  }
}
