import { BARREL_MATURE } from '../defs/items.ts'
import type { Coord } from '../sim/building.ts'
import {
  barrelWorking,
  compostStateVfx,
  compostWorking,
  furnaceStateVfx,
  furnaceWorking,
  grinderWorking,
  infuserWorking,
  jamWorking,
  millDustAt,
  millWorking,
  stationStateVfx,
  stationWorking,
  stillWorking,
} from '../sim/feature-machines/machine.ts'
import { VFX_FRAMES, type VfxFrame, type VfxId } from '../sim/ids.ts'
import { vertexKey, type Sprinkler } from '../sim/pipe.ts'
import type { Cell } from '../sim/plot.ts'
import type { Burst, World } from '../sim/world.ts'
import { VFX, vfxReduced } from './vfx.ts'

const SMOKE_SPEED = 0.15
const SMOKE_BACK = 0.45
const BURST_FADE = 0.3

export type VfxMount = { id: VfxId; col: number; row: number; rot: number; burst: boolean; seq?: number }

export type LiveBurst = Burst & { t0: number }

export type Shot = { kind: 'rest' } | { kind: 'frame'; frame: VfxFrame; alpha: number }

export type Dig = { at: Coord; done: number }

const REST: Shot = { kind: 'rest' }

const SPRAY: { readonly [K in Sprinkler['variant']]: VfxId } = {
  basic: 'sprinkler-spray',
  large: 'sprinkler-spray-large',
  vert: 'sprinkler-spray-vert',
}

const state = (id: VfxId, { col, row }: Coord, rot = 0): VfxMount => ({ id, col, row, rot, burst: false, seq: undefined })

export function fillingAt(world: World, col: number, row: number, w: number): boolean {
  return world.seats.some(seat => {
    const head = seat.queue[0]
    return seat.filling && head?.act === 'fill' && head.at.col >= col && head.at.col < col + w && head.at.row === row
  })
}

export function atWork(world: World, { col, row }: Coord): boolean {
  const cell = world.cell({ col, row })
  switch (cell.kind) {
    case 'mill':
      return millWorking(cell)
    case 'jam':
      return jamWorking(cell)
    case 'still':
      return stillWorking(cell)
    case 'barrel':
      return barrelWorking(cell)
    case 'grinder':
      return grinderWorking(cell)
    case 'furnace':
      return furnaceWorking(cell)
    case 'infuser':
      return infuserWorking(cell)
    case 'station':
      return stationWorking(cell)
    case 'compost-box':
      return compostWorking(cell)
    case 'beehive':
      return true
    case 'refuel':
      return cell.timerOn()
    case 'pump':
      return fillingAt(world, col, row, 2)
    case 'tap':
    case 'well':
      return fillingAt(world, col, row, 1)
    default:
      return false
  }
}

export function machineMounts(cell: Cell, at: Coord): VfxMount[] {
  switch (cell.kind) {
    case 'furnace':
      return furnaceWorking(cell) ? furnaceStateVfx(at).map(m => state(m.id, m)) : []
    case 'mill':
      return millWorking(cell) ? [state('dust', millDustAt(at))] : []
    case 'station':
      return stationWorking(cell) ? stationStateVfx(at).map(m => state(m.id, m)) : []
    case 'compost-box':
      return compostWorking(cell) ? [state('compost', compostStateVfx(at))] : []
    case 'beehive':
      return [state('bees', at)]
    case 'jam':
      return jamWorking(cell) ? [state('dust', at)] : []
    case 'still':
      return stillWorking(cell) ? [state('steam', at)] : []
    case 'grinder':
      return grinderWorking(cell) ? [state('grind', at)] : []
    case 'barrel':
      return barrelWorking(cell) ? [state(cell.age >= BARREL_MATURE ? 'age' : 'brew', at)] : []
    default:
      return []
  }
}

export function sprayMounts(world: World): VfxMount[] {
  return [...world.sprinklers.values()]
    .filter(s => world.vfx.get(vertexKey(s.at)) === true)
    .map(s => state(SPRAY[s.variant], s.at, s.variant === 'vert' && s.facing === 'ns' ? 90 : 0))
}

export function exhaustMounts(world: World): VfxMount[] {
  return world.vehicles.flatMap(v => {
    if (v.kind !== 'tractor' || v.pose.kind !== 'field' || Math.abs(v.pose.speed) < SMOKE_SPEED) return []
    const { x, y, heading } = v.pose
    return [state('exhaust', { col: x - Math.cos(heading) * SMOKE_BACK, row: y - Math.sin(heading) * SMOKE_BACK })]
  })
}

export function digs(world: World): Dig[] {
  return world.seats.flatMap(({ queue: [head], workLeft, workTotal }) =>
    head?.act === 'shovel' && workLeft > 0 && workTotal > 0 ? [{ at: head.at, done: 1 - workLeft / workTotal }] : [],
  )
}

export function jobMounts(world: World): VfxMount[] {
  return [
    ...digs(world).map(d => state('dig', d.at)),
    ...world.seats.flatMap(({ queue: [head], workLeft, workTotal }) =>
      head?.act === 'graft' && workLeft > 0 && workTotal > 0 ? [state('graft', head.at)] : [],
    ),
  ]
}

export function keepBursts(live: readonly LiveBurst[], world: World, now: number): LiveBurst[] {
  const got = world.drainBursts()
  return [...live, ...(vfxReduced() ? [] : got.map(b => ({ ...b, t0: now })))].filter(b => now - b.t0 < VFX[b.id].dur * 1000)
}

export const burstMount = ({ id, at, seq }: LiveBurst): VfxMount => ({ id, col: at.col, row: at.row, rot: 0, burst: true, seq })

export function stateShot(id: VfxId, now: number): Shot {
  if (vfxReduced()) return { kind: 'frame', frame: 0, alpha: 1 }
  const { dur, slots, frames } = VFX[id]
  const slot = Math.floor(((now / 1000 / dur) % 1) * slots)
  return slot < frames ? { kind: 'frame', frame: VFX_FRAMES[slot], alpha: 1 } : REST
}

export function burstShot({ id, t0 }: LiveBurst, now: number): Shot {
  const { dur, slots, frames } = VFX[id]
  const part = (now - t0) / 1000 / dur
  const slot = Math.floor(part * slots)
  return slot < frames ? { kind: 'frame', frame: VFX_FRAMES[slot], alpha: Math.min(1, (1 - part) / BURST_FADE) } : REST
}
