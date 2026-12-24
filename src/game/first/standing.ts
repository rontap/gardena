import { SHAPE, type Part, type ShapeKey } from '../defs/shape.ts'
import type { RectBase } from '../sim/building.ts'
import type { VehicleKind } from '../sim/ids.ts'
import { blocksBody } from '../sim/plot.ts'
import { isSensor } from '../sim/sensor.ts'
import { fenceStand, partsOf, plantKey, sensorKey, solidStand, type Stand } from '../sim/stand.ts'
import type { World } from '../sim/world.ts'
import type { Standing, StandingAt } from './aim/aim.ts'
import type { Relief } from './relief.ts'

const LOW = 0.4
const MARGIN = 0.1

const topOf = (key: ShapeKey): number => Math.max(...SHAPE[key].map(p => p.to))

const block = (to: number): Part => ({ form: 'box', color: 'grass', x0: MARGIN, y0: MARGIN, x1: 1 - MARGIN, y1: 1 - MARGIN, from: 0, to, soft: true })

const VEHICLE: { readonly [K in VehicleKind]: readonly Part[] } = {
  quad: [block(topOf('prop-quad:main'))],
  tractor: [block(topOf('prop-tractor:main'))],
}

const plants = new Map<ShapeKey, readonly Part[]>()

function plantParts(key: ShapeKey): readonly Part[] {
  const known = plants.get(key)
  if (known !== undefined) return known
  const made = [block(Math.min(LOW, topOf(key)))]
  plants.set(key, made)
  return made
}

export function standings(world: World, relief: Relief): StandingAt {
  const upon = (base: RectBase, x: number, y: number, parts: readonly Part[]): Standing => ({
    base,
    origin: { x, y, up: relief.heightAt(base.col + base.w / 2, base.row + base.h / 2) },
    parts,
  })
  const shaped = ({ keys, base, origin, turn }: Stand): Standing =>
    upon(
      base,
      origin.x,
      origin.y,
      keys.flatMap(key => partsOf(key, turn)),
    )
  return (col, row) => {
    const at = { col, row }
    if (!world.inWorld(at)) return 'none'
    const tile: RectBase = { shape: 'rect', col, row, w: 1, h: 1 }
    const vehicle = world.parkedAt(at)
    if (vehicle !== undefined) return upon(tile, col, row, VEHICLE[vehicle.kind])
    const cell = world.cell(at)
    if (isSensor(cell)) return upon(tile, col, row, SHAPE[sensorKey(cell)])
    if (blocksBody(cell)) return shaped(solidStand(world, cell))
    if (world.hasFence(at)) return shaped(fenceStand(world, at))
    const key = plantKey(at, cell)
    return key === 'none' ? 'none' : upon(tile, col, row, plantParts(key))
  }
}
