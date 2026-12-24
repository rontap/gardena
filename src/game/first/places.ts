import type { ShapeKey } from '../defs/shape.ts'
import { originCell, type Coord } from '../sim/building.ts'
import type { Sprinkler } from '../sim/pipe.ts'
import { blocksBody } from '../sim/plot.ts'
import { isSensor } from '../sim/sensor.ts'
import { fenceStand, plantKey, sensorStand, solidStand, type Quarter, type Stand } from '../sim/stand.ts'
import { tileVariant } from '../sim/util.ts'
import type { Point } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { QUARTER } from './axes.ts'
import type { Crowd } from './crowd.ts'
import type { Relief } from './relief.ts'
import { SOIL_LIFT } from './tiles.ts'

const AROUND_CENTRE: { readonly [K in Quarter]: Point } = {
  0: { x: 0, y: 0 },
  1: { x: 1, y: 0 },
  2: { x: 1, y: 1 },
  3: { x: 0, y: 1 },
}

const SPRINKLER: { readonly [K in Sprinkler['variant']]: ShapeKey } = {
  basic: 'prop-sprinkler:main',
  vert: 'prop-sprinkler-vert:main',
  large: 'prop-sprinkler-large:main',
}

const TURN_SALT = 5

export function buildings(world: World): Stand[] {
  const found = new Map<string, Stand>()
  const see = (at: Coord): void => {
    const cell = world.cell(at)
    if (!blocksBody(cell) || cell.kind === 'tree' || cell.kind === 'rock') return
    const { col, row } = originCell(cell.base)
    found.set(`${col},${row}`, solidStand(world, cell))
  }
  ;[
    world.house,
    world.postbox,
    world.silo,
    world.additives,
    ...world.warehouses,
    ...world.wells,
    ...world.hangars,
    ...world.seedSilos,
    ...world.spraySilos,
    ...world.produceSilos,
    ...world.taps,
    ...world.pumps,
  ].forEach(b => see(originCell(b.base)))
  world.machines.forEach(see)
  world.stores.forEach(see)
  world.forEachCell((at, cell) => {
    if (cell.kind === 'weather-station') see(at)
  })
  return [...found.values()]
}

const turnOfPlant = ({ col, row }: Coord): Quarter => tileVariant(col, row, 4, TURN_SALT) as Quarter

export function placeStill(world: World, relief: Relief, crowd: Crowd, built: readonly Stand[]): void {
  const stand = ({ keys, base, origin, turn }: Stand): void => {
    const up = relief.heightAt(base.col + base.w / 2, base.row + base.h / 2)
    keys.forEach(key => crowd.put(key, origin.x, up, origin.y, -turn * QUARTER))
  }
  const plant = (at: Coord): void => {
    const cell = world.cell(at)
    if (cell.kind === 'tree') return stand(solidStand(world, cell))
    if (blocksBody(cell) || isSensor(cell)) return
    const key = plantKey(at, cell)
    if (key === 'none') return
    const turn = turnOfPlant(at)
    const { x, y } = AROUND_CENTRE[turn]
    const lift = cell.kind === 'untilled' ? 0 : SOIL_LIFT
    crowd.put(key, at.col + x, relief.heightAt(at.col + 0.5, at.row + 0.5) + lift, at.row + y, -turn * QUARTER)
  }
  built.forEach(stand)
  world.grow.forEach(plant)
  world.tufts.forEach(plant)
  world.burrows.forEach(plant)
  world.mushrooms.forEach(plant)
  world.rocks.forEach(at => {
    const cell = world.cell(at)
    if (cell.kind === 'rock') stand(solidStand(world, cell))
  })
  world.sensors.forEach(at => {
    const cell = world.cell(at)
    if (isSensor(cell)) stand(sensorStand(world, cell))
  })
  world.sprinklers.forEach(s => {
    const { col, row } = s.at
    crowd.put(SPRINKLER[s.variant], col, relief.heightAt(col, row), row, s.variant === 'vert' && s.facing === 'ns' ? QUARTER : 0)
  })
  world.fences.forEach(k => {
    const [col, row] = k.split(',').map(Number)
    stand(fenceStand(world, { col, row }))
  })
}
