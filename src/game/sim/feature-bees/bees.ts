import { m } from '../../../paraglide/messages.js'
import { HIVE_REACH, honeySeconds } from '../../defs/bees.ts'
import type { Coord } from '../building.ts'
import type { Cell } from '../plot.ts'
import type { World } from '../world.ts'

export function hiveSquare(at: Coord, reach: number): Coord[] {
  const side = reach * 2 + 1
  return Array.from({ length: side * side }, (_, i) => ({
    col: at.col - reach + (i % side),
    row: at.row - reach + Math.floor(i / side),
  }))
}

function kindOf(c: Cell): string | undefined {
  if (c.kind === 'growing' || c.kind === 'ripe') return `${c.plant.crop}:${c.plant.variety}`
  if (c.kind === 'tree' && c.juvenile >= 1 && !c.trunk) return `${c.species}:${c.variety}`
  return undefined
}

export function hiveKinds(w: World, at: Coord): number {
  const kinds = hiveSquare(at, HIVE_REACH)
    .filter(p => w.inWorld(p))
    .map(p => kindOf(w.cell(p)))
    .filter(k => k !== undefined)
  return new Set(kinds).size
}

function hiveWithin(w: World, at: Coord, reach: number): boolean {
  return hiveSquare(at, reach).some(p => w.inWorld(p) && w.cell(p).kind === 'beehive')
}

export function nearHive(w: World, at: Coord): boolean {
  return hiveWithin(w, at, HIVE_REACH)
}

export function hiveRoom(w: World, at: Coord): boolean {
  return !hiveWithin(w, at, HIVE_REACH * 2)
}

export function hiveLook(w: World, at: Coord): string {
  const n = hiveKinds(w, at)
  return [
    m.names_building_beehive(),
    m.prompt_hive_kinds({ n }),
    m.prompt_hive_honey({ s: Math.round(honeySeconds(n) / w.pace) }),
  ].join('\n')
}
