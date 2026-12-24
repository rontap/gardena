import { REACH } from '../defs/walk.ts'
import type { Base, RectBase } from './building.ts'
import { dest } from './queue.ts'
import type { Point } from './walk.ts'
import type { Intent, Seat, World } from './world.ts'

export function distanceTo(from: Point, { col, row, w, h }: RectBase): number {
  const x = Math.max(col - from.x, 0, from.x - col - w)
  const y = Math.max(row - from.y, 0, from.y - row - h)
  return Math.sqrt(x * x + y * y)
}

const boxOf = (base: Base): RectBase =>
  base.shape === 'rect' ? base : { shape: 'rect', col: base.cx - base.r, row: base.cy - base.r, w: 2 * base.r, h: 2 * base.r }

function siteOf(world: World, i: Intent): RectBase {
  if (i.act === 'inventory') return world.house.base
  if (i.act === 'vehicle' || i.act === 'embark') {
    const { pose } = world.vehicles.find(v => v.id === i.id)!
    return pose.kind === 'field'
      ? { shape: 'rect', col: pose.x, row: pose.y, w: 0, h: 0 }
      : { shape: 'rect', col: Infinity, row: Infinity, w: 0, h: 0 }
  }
  const cell = world.cell(i.at)
  return 'base' in cell ? boxOf(cell.base) : { shape: 'rect', ...i.at, w: 1, h: 1 }
}

export function atJob(world: World, seat: Seat, i: Intent): boolean {
  switch (seat.view) {
    case 'map':
      return seat.actor.inside(dest(i, world))
    case 'first':
      return distanceTo(seat.actor, siteOf(world, i)) <= REACH
  }
}
