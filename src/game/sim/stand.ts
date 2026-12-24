import { SHAPE, type Part, type ShapeKey } from '../defs/shape.ts'
import { originCell, type Coord, type Facing, type RectBase, type Tree } from './building.ts'
import { furnaceWorking, infuserWorking, stationWorking } from './feature-machines/machine.ts'
import { ritualReady } from './feature-necronomicon/necronomicon.ts'
import type { PlantCrop } from './ids.ts'
import type { Plot, Solid } from './plot.ts'
import { counterDial, type Sensor } from './sensor.ts'
import { tileVariant } from './util.ts'
import type { Point } from './walk.ts'
import type { World } from './world.ts'

export type Quarter = 0 | 1 | 2 | 3

export type Turn = Exclude<Quarter, 0>

export type Stand = { readonly keys: readonly ShapeKey[]; readonly base: RectBase; readonly origin: Point; readonly turn: Quarter }

type NamedCrop = 'potato' | 'tomato' | 'wheat' | 'grape' | 'raspberry'

export const SORTER: { readonly [K in Facing]: ShapeKey } = {
  n: 'prop-sorter-h:n',
  s: 'prop-sorter-h:s',
  e: 'prop-sorter-v:e',
  w: 'prop-sorter-v:w',
}

const FENCE: readonly (readonly [ShapeKey, Quarter])[] = [
  ['fence-post:main', 0],
  ['fence-stub:main', 3],
  ['fence-stub:main', 0],
  ['fence-l:main', 3],
  ['fence-stub:main', 1],
  ['fence-i:main', 1],
  ['fence-l:main', 0],
  ['fence-t:main', 3],
  ['fence-stub:main', 2],
  ['fence-l:main', 2],
  ['fence-i:main', 0],
  ['fence-t:main', 2],
  ['fence-l:main', 1],
  ['fence-t:main', 1],
  ['fence-t:main', 0],
  ['fence-x:main', 0],
]

const turnedShapes = new Map<string, readonly Part[]>()

export function partsOf(key: ShapeKey, turn: Quarter): readonly Part[] {
  if (turn === 0) return SHAPE[key]
  const id = `${key}/${turn}`
  const known = turnedShapes.get(id)
  if (known !== undefined) return known
  const less = turn === 1 ? SHAPE[key] : partsOf(key, turn === 2 ? 1 : 2)
  const made = less.map(p => ({ ...p, x0: -p.y1, x1: -p.y0, y0: p.x0, y1: p.x1 }))
  turnedShapes.set(id, made)
  return made
}

export function turnAt(world: World, at: Coord): Quarter {
  const turn = world.turns.get(`${at.col},${at.row}`)
  return turn === undefined ? 0 : turn
}

export function aroundCentre({ col, row, w, h }: RectBase, { x, y }: Point, by: Quarter): Point {
  const cx = col + w / 2
  const cy = row + h / 2
  const dx = x - cx
  const dy = y - cy
  return [
    { x, y },
    { x: cx - dy, y: cy + dx },
    { x: cx - dx, y: cy - dy },
    { x: cx + dy, y: cy - dx },
  ][by]
}

export function standOn(base: RectBase, keys: readonly ShapeKey[], turn: Quarter): Stand {
  return { keys, base, origin: aroundCentre(base, { x: base.col, y: base.row }, turn), turn }
}

function on(base: RectBase, ...keys: readonly ShapeKey[]): Stand {
  return standOn(base, keys, 0)
}

function treeStage(tree: Tree): 'trunk' | 'grow' | 'unripe' | 'ripe' | 'ripe-named' {
  if (tree.trunk) return 'trunk'
  if (tree.juvenile < 1) return 'grow'
  if (tree.yield.kind !== 'on' && tree.fruit < 1) return 'unripe'
  return tree.named ? 'ripe-named' : 'ripe'
}

function rockStand(base: RectBase): Stand {
  if (base.h === 2) return { keys: ['prop-rock-long:main'], base, origin: { x: base.col + 1, y: base.row }, turn: 1 }
  if (base.w === 2) return on(base, 'prop-rock-long:main')
  return on(base, tileVariant(base.col, base.row, 2) === 0 ? 'prop-rock:main' : 'prop-rock-1:main')
}

export function solidStand(world: World, cell: Solid): Stand {
  const stand = unturned(world, cell)
  const turn = turnAt(world, stand.base)
  return turn === 0 ? stand : standOn(stand.base, stand.keys, turn)
}

export function sensorStand(world: World, cell: Sensor): Stand {
  return standOn(cell.base, [sensorKey(cell)], turnAt(world, cell.base))
}

function unturned(world: World, cell: Solid): Stand {
  switch (cell.kind) {
    case 'house':
    case 'chest':
    case 'freezer':
    case 'grinder':
    case 'barrel':
    case 'jam':
    case 'beehive':
    case 'still':
    case 'compost-box':
    case 'chicken-coop':
    case 'weather-station':
    case 'seed-silo':
    case 'additive-store':
    case 'well':
    case 'hangar':
    case 'silo-seed':
    case 'silo-spray':
    case 'silo-produce':
      return on(cell.base, `prop-${cell.kind}:main`)
    case 'warehouse':
      return on(cell.base, 'prop-produce-warehouse:main')
    case 'postbox':
      return on(cell.base, cell.slots.some(s => s.kind === 'hold') ? 'prop-postbox:on' : 'prop-postbox:off')
    case 'mill':
      return on(cell.base, 'prop-mill:body', 'prop-mill:sails')
    case 'station':
      return on(cell.base, stationWorking(cell) ? 'prop-research-station:on' : 'prop-research-station:off')
    case 'furnace':
      return on(cell.base, furnaceWorking(cell) ? 'prop-furnace:on' : 'prop-furnace:off')
    case 'refuel':
      return on(cell.base, cell.timerOn() ? 'prop-refuel:on' : 'prop-refuel:off')
    case 'infuser':
      return on(cell.base, infuserWorking(cell) ? 'prop-infuser:on' : 'prop-infuser:off')
    case 'necronomicon':
      return on(cell.base, ritualReady(world, cell) ? 'prop-necronomicon:on' : 'prop-necronomicon:off')
    case 'sorter':
      return on(cell.base, SORTER[cell.facing])
    case 'tap':
      return on(cell.base, 'prop-tap:body', 'prop-tap:lever')
    case 'pump':
      return on({ shape: 'rect', ...originCell(cell.base), w: 2, h: 1 }, 'prop-pump:body', 'prop-pump:arm')
    case 'rock':
      return rockStand(cell.base)
    case 'tree':
      return on(cell.base, `prop-${cell.species}-tree:${treeStage(cell)}`)
  }
}

export function sensorKey(cell: Sensor): ShapeKey {
  switch (cell.kind) {
    case 'lever':
      return cell.on ? 'prop-lever:on' : 'prop-lever:off'
    case 'lamp':
    case 'traffic-light':
      return cell.inn === 1 ? `prop-${cell.kind}:on` : `prop-${cell.kind}:off`
    case 'logic':
      return cell.mode === 'and' ? 'prop-logic:and' : 'prop-logic:or'
    case 'not':
      return 'prop-not:main'
    case 'counter':
      return `prop-counter:${counterDial(cell)}`
    case 'sensor-water':
      return cell.out === 1 ? 'prop-sensor-water:blue' : 'prop-sensor-water:red'
    case 'sensor-fert':
      return cell.out === 1 ? 'prop-sensor-fert:ok' : 'prop-sensor-fert:red'
    default:
      return cell.out === 1 ? `prop-${cell.kind}:on` : `prop-${cell.kind}:off`
  }
}

export function fenceStand(world: World, { col, row }: Coord): Stand {
  const arms = world.fenceArms({ col, row })
  const [key, turn] = FENCE[Number(arms.n) + 2 * Number(arms.e) + 4 * Number(arms.s) + 8 * Number(arms.w)]
  return { keys: [key], base: { shape: 'rect', col, row, w: 1, h: 1 }, origin: { x: col + 0.5, y: row + 0.5 }, turn }
}

function ripeKey(crop: PlantCrop, named: boolean): ShapeKey {
  return named ? `crop-${crop as NamedCrop}:ripe-named` : `crop-${crop}:ripe`
}

export function plantKey({ col, row }: Coord, cell: Plot): ShapeKey | 'none' {
  switch (cell.kind) {
    case 'rotten':
      return 'crop-rotten:main'
    case 'turf':
      return `crop-grass:${cell.turf.stage()}`
    case 'weed':
      return `crop-weed-${cell.weed.variant}:${cell.weed.stage()}`
    case 'growing':
      return `crop-${cell.plant.crop}:${cell.plant.maturity < 0.33 ? 'sprout' : 'grow'}`
    case 'ripe':
      return ripeKey(cell.plant.crop, cell.plant.named)
    case 'dead':
      return `crop-${cell.plant.crop}:dead`
    case 'untilled':
      switch (cell.cover.kind) {
        case 'grass':
          return `prop-grass-${cell.cover.variant}:main`
        case 'mushroom':
          return `prop-${cell.cover.id}:main`
        case 'burrow':
          return tileVariant(col, row, 2) === 0 ? 'prop-burrow:main' : 'prop-burrow-1:main'
        case 'bare':
          return 'none'
      }
    case 'empty':
    case 'infertile':
    case 'pond':
      return 'none'
  }
}
