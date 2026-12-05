import {
  BURROW_ENTRIES,
  BURROW_SPECIAL_SHARE,
  BURROW_START_N,
  BURROW_START_R,
  BURROW_WEIGHT,
  burrowDayChance,
  type BurrowEntry,
  type BurrowTool,
} from '../../defs/burrow.ts'
import { AXES, PICKAXES, SHOVELS } from '../../defs/items.ts'
import {
  chunkRect,
  DOOR,
  isReserved,
  local,
  type ChunkId,
  type Coord,
} from '../building.ts'
import { onCell } from '../drop.ts'
import {
  FRUIT_ANNUAL_POOL,
  NAMED_ANNUAL_POOL,
  NAMED_TREE_POOL,
  PLAIN_TREE_POOL,
} from '../feature-contracts/market.ts'
import type { PlantCrop, TreeId } from '../ids.ts'
import type { Item } from '../item.ts'
import type { Cell } from '../plot.ts'
import type { Rng } from '../rng.ts'
import { nearSite } from '../store.ts'
import type { World } from '../world.ts'
import type { BurrowFind } from './burrow.h.ts'

export const BURROW_DAY_SALT = 9
export const BURROW_DIG_SALT = 16

export function doorR(col: number, row: number): number {
  return Math.hypot(col + 0.5 - (DOOR.col + 0.5), row + 0.5 - (DOOR.row + 0.5))
}

export function toolItem(tool: BurrowTool, share: number): Item {
  switch (tool.kind) {
    case 'shovel': {
      const d = SHOVELS[tool.id]
      return { kind: 'shovel', id: tool.id, usesLeft: Math.round(d.uses * share), workSeconds: d.workSeconds }
    }
    case 'pickaxe': {
      const d = PICKAXES[tool.id]
      return { kind: 'pickaxe', id: tool.id, usesLeft: Math.round(d.uses * share), workSeconds: d.workSeconds }
    }
    case 'axe': {
      const d = AXES[tool.id]
      return { kind: 'axe', id: tool.id, usesLeft: Math.round(d.uses * share), workSeconds: d.workSeconds }
    }
  }
}

export function entryAt(u: number): BurrowEntry {
  let left = u * BURROW_WEIGHT
  for (const entry of BURROW_ENTRIES) {
    left -= entry.weight
    if (left < 0) return entry
  }
  throw new Error('weight')
}

export function seedPool(named: boolean): readonly PlantCrop[] {
  return named ? NAMED_ANNUAL_POOL : FRUIT_ANNUAL_POOL
}

export function treePool(named: boolean): readonly TreeId[] {
  return named ? NAMED_TREE_POOL : PLAIN_TREE_POOL
}

function pickOf<T>(pool: readonly T[], u: number): T {
  return pool[Math.floor(u * pool.length)]
}

function findOf(entry: BurrowEntry, u: number): BurrowFind {
  switch (entry.kind) {
    case 'treasure':
      return { kind: 'treasure', coins: entry.min + Math.floor(u * (entry.max - entry.min + 1)) }
    case 'seeds':
      return { kind: 'seeds', crop: pickOf(seedPool(entry.named), u), named: entry.named, quality: 0, count: entry.count }
    case 'tree-seed':
      return { kind: 'tree-seed', tree: pickOf(treePool(entry.named), u), named: entry.named, quality: 0 }
    case 'counted':
      return { kind: entry.item, count: entry.count }
    case 'tool':
      return toolItem(entry.tool, BURROW_SPECIAL_SHARE)
    case 'skill-point':
    case 'token':
      return { kind: entry.kind, n: entry.n }
    case 'permit':
      return { kind: 'permit' }
  }
}

export function digBurrow(rng: Rng, at: Coord, day: number): BurrowFind {
  const draw = (i: number) => rng.stream('burrow').at(at.col, at.row, day, BURROW_DIG_SALT + i)
  return findOf(entryAt(draw(0)), draw(1))
}

function atCell(cells: Cell[][], at: Coord): Cell {
  const loc = local(at)
  return cells[loc.row][loc.col]
}

function put(cells: Cell[][], at: Coord, cell: Cell): void {
  const loc = local(at)
  cells[loc.row][loc.col] = cell
}

function pickSites(rng: Rng, cx: number, cy: number, day: number, n: number, list: Coord[]): Coord[] {
  const left = list.slice()
  const out: Coord[] = []
  for (let k = 0; k < Math.min(n, left.length); k++) {
    const ix = Math.floor(rng.stream('burrow').at(cx, cy, day, k) * left.length)
    out.push(left.splice(ix, 1)[0])
  }
  return out
}

function eligibleGrid(cells: Cell[][], id: ChunkId): Coord[] {
  const { col0, row0, col1, row1 } = chunkRect(id)
  const out: Coord[] = []
  for (let row = row0; row < row1; row++) {
    for (let col = col0; col < col1; col++) {
      const at = { col, row }
      if (isReserved(at)) continue
      if (doorR(col, row) <= BURROW_START_R) continue
      const c = atCell(cells, at)
      if (c.kind !== 'untilled') continue
      if (c.ground === 'very-hard') continue
      out.push(at)
    }
  }
  return out
}

function eligibleSeam(w: World, id: ChunkId): Coord[] {
  const { col0, row0, col1, row1 } = chunkRect(id)
  const out: Coord[] = []
  for (let row = row0; row < row1; row++) {
    for (let col = col0; col < col1; col++) {
      const at = { col, row }
      if (isReserved(at)) continue
      if (onCell(w.drops, at).length > 0) continue
      if (w.pavingAt(at) !== 'none') continue
      const c = w.cell(at)
      if (c.kind !== 'untilled') continue
      if (c.ground === 'very-hard') continue
      if (c.cover.kind !== 'bare' && c.cover.kind !== 'grass') continue
      out.push(at)
    }
  }
  return out
}

function burrowOn(c: Cell): Cell {
  if (c.kind !== 'untilled') throw new Error('untilled')
  return { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: { kind: 'burrow' } }
}

export function mintStart(cells: Cell[][], rng: Rng): void {
  const id = { cx: 0, cy: 0 }
  pickSites(rng, 0, 0, 1, BURROW_START_N, eligibleGrid(cells, id)).forEach(at => put(cells, at, burrowOn(atCell(cells, at))))
}

export function mintSeam(w: World): void {
  const day = w.clock.day
  const rank = w.skillTier('mycologist')
  w.owned.forEach(id => {
    const chance = burrowDayChance(id.cx === 0 && id.cy === 0 ? 'start' : 'other', rank)
    if (w.rng.stream('burrow').at(id.cx, id.cy, day, BURROW_DAY_SALT) >= chance) return
    pickSites(w.rng, id.cx, id.cy, day, 1, eligibleSeam(w, id)).forEach(at => w.setCell(at, burrowOn(w.cell(at))))
  })
}

export function extractBurrow(w: World, at: Coord): void {
  const c = w.cell(at)
  if (c.kind !== 'untilled' || c.cover.kind !== 'burrow') throw new Error('burrow')
  const s = w.act.hand
  if (s.kind !== 'hold' || s.item.kind !== 'shovel') throw new Error('shovel')
  const find = digBurrow(w.rng, at, w.clock.day)
  s.item.usesLeft -= 1
  if (s.item.usesLeft <= 0) w.act.hand = { kind: 'empty' }
  w.setCell(at, { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: { kind: 'bare' } })
  if (find.kind === 'permit') w.prizeSlots += 1
  else if (find.kind === 'skill-point') w.grantPoints(find.n)
  else if (find.kind === 'token') w.tokens += find.n
  else w.drops.push({ at: nearSite(w, at), item: find })
}
