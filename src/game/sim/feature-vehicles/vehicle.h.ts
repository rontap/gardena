import type { HarvestSlot, RouteId, TrailerId, TrailerKind, VehicleId, VehicleKind, VehicleSlot } from '../ids.ts'
import type { Item, Slot } from '../item.ts'
import type { BaseBuilding, Coord } from '../building.ts'
import type { Cell } from '../plot.ts'
import type { SeatId } from '../world.ts'
import type { Pick } from './pick.ts'

export type { HarvestSlot, RouteId, TrailerId, TrailerKind, VehicleId, VehicleKind, VehicleSlot }

export type Drive = { throttle: -1 | 0 | 1; steer: -1 | 0 | 1 }

export type RouteStop =
  | { kind: 'goto'; at: Coord }
  | { kind: 'unload'; at: Coord; building: Coord; pick: Pick }
  | { kind: 'load'; at: Coord; building: Coord; pick: Pick }
  | { kind: 'wait'; at: Coord }
  | { kind: 'refuel'; at: Coord; building: Coord; wait: boolean }

export type PadStop = Extract<RouteStop, { building: Coord }>

export type PadSide = 'dropoff' | 'takeup' | 'refuel'

export type PadHit = { cell: PadCell; side: PadSide }

export type RouteDeploy =
  | { kind: 'quad' }
  | { kind: 'tractor'; trailer: TrailerKind | 'none'; boom: 1 | 3 }

export type RouteEnd = 'loop' | 'hangar'

export type Route = { id: RouteId; name: string; stops: RouteStop[]; deploy: RouteDeploy; end: RouteEnd }

export type VehiclePose =
  | { kind: 'stored'; hangar: Coord }
  | { kind: 'field'; x: number; y: number; heading: number; speed: number; driver: SeatId | 'none' }

export type TrailerPose =
  | { kind: 'stored'; hangar: Coord }
  | { kind: 'attached'; vehicle: VehicleId; heading: number }

export type SeedHopper = { kind: 'empty' } | { kind: 'hold'; item: Extract<Item, { kind: 'seeds' }> }
export type SprayHopper =
  | { kind: 'empty' }
  | { kind: 'hold'; item: Extract<Item, { kind: 'fertilizer' | 'compost' | 'weed-spray' }> }

export type Vehicle =
  | {
      kind: 'quad'
      id: VehicleId
      fuel: number
      slots: Slot[]
      pose: VehiclePose
      route: RouteId | 'none'
      cursor: number
      running: boolean
      dwell: number
    }
  | {
      kind: 'tractor'
      id: VehicleId
      fuel: number
      hitch: TrailerId | 'none'
      boom: 1 | 3
      working: number
      pose: VehiclePose
      route: RouteId | 'none'
      cursor: number
      running: boolean
      dwell: number
    }

export type Trailer =
  | { kind: 'seed'; id: TrailerId; pose: TrailerPose; hopper: SeedHopper }
  | { kind: 'spray'; id: TrailerId; pose: TrailerPose; hopper: SprayHopper }
  | { kind: 'harvest'; id: TrailerId; pose: TrailerPose; slots: Slot[] }

export type PadCell = Extract<Cell, BaseBuilding> & { readonly pads: 'both' }

export type Cargo =
  | { kind: 'quad'; slots: Slot[] }
  | { kind: 'harvest'; slots: Slot[] }
  | { kind: 'seed'; trailer: Extract<Trailer, { kind: 'seed' }> }
  | { kind: 'spray'; trailer: Extract<Trailer, { kind: 'spray' }> }
