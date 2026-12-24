import type { AdditiveId, ChunkId } from './building.ts'
import type {
  AnnualId,
  HarvestSlot,
  ResearchId,
  SkillId,
  SkuId,
  TrailerId,
  TrailerKind,
  RouteId,
  VehicleId,
  VehicleKind,
  VehicleSlot,
} from './ids.ts'
import type { ContractId } from './feature-contracts/market.h.ts'
import type { TokenGoodId } from '../defs/tokens.ts'
import type { Edge, Sprinkler, Tune } from './pipe.ts'
import type { WireEnd } from './sensor.ts'
import type { RouteDeploy, RouteStop } from './feature-vehicles/vehicle.ts'
import type { Pick } from './feature-vehicles/pick.ts'
import type { Turn } from './stand.ts'
import type { Stride } from './walk.ts'
import type { Intent, SeatId, SeatView } from './world.ts'

export type XY = [col: number, row: number]

export const Act = {
  click: 'c',
  clickValve: 'v',
  enqueue: 'q',
  buy: 'b',
  buyPacks: 'p',
  placePipe: 'y',
  placeSprinkler: 'n',
  delete: 'd',
  expand: 'x',
  startResearch: 'r',
  pickSkill: 'k',
  sellAll: 's',
  swap: 'w',
  swapChest: 'h',
  takeStore: 'S',
  setRestock: 'I',
  tuneSprinkler: 't',
  openHud: 'j',
  closeHud: 'l',
  armDelete: 'm',
  cancelPlace: 'f',
  rotatePlace: 'g',
  turnPlace: 'tp',
  dismissRecap: 'i',
  ackCue: 'a',
  rightClick: 'z',
  cheat: 'u',
  drive: 'V',
  stride: 'K',
  jump: 'jp',
  setView: 'sv',
  buyVehicle: 'Q',
  buyTrailer: 'T',
  deploy: 'D',
  embark: 'B',
  disembark: 'E',
  dock: 'P',
  swapVehicle: 'H',
  swapTrailer: 'A',
  refill: 'F',
  setBoom: 'W',
  armWire: 'R',
  placeWire: 'N',
  tuneWater: 'C',
  tuneHarvest: 'G',
  tuneCounter: 'M',
  tuneDispatch: 'td',
  resetCounter: 'X',
  tuneDay: 'O',
  tuneSensor: 'e',
  load: 'L',
  unload: 'U',
  acceptContract: 'J',
  cancelContract: 'Y',
  reorderContract: 'Z',
  swapContracts: 'sc',
  route: 'o',
  necronomicon: '0',
  setFuelBuy: 'fb',
  buyAnimal: 'ba',
  buyToken: 'bt',
} as const

export type Act = (typeof Act)[keyof typeof Act]

export type WorkerIn =
  | { kind: 'cmd'; cmd: Cmd }
  | { kind: 'reset'; seed: number }
  | { kind: 'dump' }

export type Cmd =
  | { a: typeof Act.click; t: number; p: SeatId; c: XY }
  | { a: typeof Act.clickValve; t: number; p: SeatId; e: Edge }
  | { a: typeof Act.enqueue; t: number; p: SeatId; i: Intent }
  | { a: typeof Act.buy; t: number; p: SeatId; s: SkuId; c: XY }
  | { a: typeof Act.buyPacks; t: number; p: SeatId; s: SkuId; c: XY }
  | { a: typeof Act.placePipe; t: number; p: SeatId; e: Edge }
  | { a: typeof Act.placeSprinkler; t: number; p: SeatId; s: Sprinkler }
  | { a: typeof Act.delete; t: number; p: SeatId; k: 'pipe'; e: Edge }
  | { a: typeof Act.delete; t: number; p: SeatId; k: 'sprinkler'; c: XY }
  | { a: typeof Act.delete; t: number; p: SeatId; k: 'building'; c: XY }
  | { a: typeof Act.delete; t: number; p: SeatId; k: 'wire'; from: WireEnd; to: WireEnd }
  | { a: typeof Act.expand; t: number; p: SeatId; k: ChunkId }
  | { a: typeof Act.startResearch; t: number; p: SeatId; r: ResearchId }
  | { a: typeof Act.pickSkill; t: number; p: SeatId; id: SkillId }
  | { a: typeof Act.sellAll; t: number; p: SeatId }
  | { a: typeof Act.swap; t: number; p: SeatId; i: number }
  | { a: typeof Act.swapChest; t: number; p: SeatId; c: XY; i: number }
  | { a: typeof Act.takeStore; t: number; p: SeatId; k: 'silo'; s: XY; c: AnnualId; r: boolean }
  | { a: typeof Act.takeStore; t: number; p: SeatId; k: 'additive'; s: XY; d: AdditiveId }
  | { a: typeof Act.takeStore; t: number; p: SeatId; k: 'sugar'; s: XY; d: 'sugar' }
  | { a: typeof Act.setRestock; t: number; p: SeatId; c: XY; on: boolean }
  | { a: typeof Act.buyAnimal; t: number; p: SeatId; c: XY }
  | { a: typeof Act.buyToken; t: number; p: SeatId; g: TokenGoodId }
  | { a: typeof Act.tuneSprinkler; t: number; p: SeatId; c: XY; u: Tune }
  | {
      a: typeof Act.openHud
      t: number
      p: SeatId
      k: 'sprinkler' | 'water' | 'harvest' | 'counter' | 'day' | 'logic' | 'variety' | 'weather' | 'pressure' | 'refuel' | 'dispatch'
      c: XY
    }
  | { a: typeof Act.closeHud; t: number; p: SeatId }
  | { a: typeof Act.armDelete; t: number; p: SeatId }
  | { a: typeof Act.cancelPlace; t: number; p: SeatId }
  | { a: typeof Act.rotatePlace; t: number; p: SeatId }
  | { a: typeof Act.turnPlace; t: number; p: SeatId; by: Turn }
  | { a: typeof Act.dismissRecap; t: number; p: SeatId }
  | { a: typeof Act.ackCue; t: number; p: SeatId }
  | { a: typeof Act.rightClick; t: number; p: SeatId; c: XY }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'all' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'money' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'points' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'tokens' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'research' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'speed'; n: 1 | 3 }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'day' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'skills' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'produce' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'study' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'trees' }
  | { a: typeof Act.cheat; t: number; p: SeatId; k: 'contract-items' }
  | { a: typeof Act.drive; t: number; p: SeatId; throttle: -1 | 0 | 1; steer: -1 | 0 | 1 }
  | { a: typeof Act.stride; t: number; p: SeatId; stride: Stride }
  | { a: typeof Act.jump; t: number; p: SeatId }
  | { a: typeof Act.setView; t: number; p: SeatId; view: SeatView }
  | { a: typeof Act.buyVehicle; t: number; p: SeatId; c: XY; k: VehicleKind }
  | { a: typeof Act.buyTrailer; t: number; p: SeatId; c: XY; k: TrailerKind }
  | { a: typeof Act.deploy; t: number; p: SeatId; v: VehicleId; c: XY; hitch: TrailerId | 'none' }
  | { a: typeof Act.embark; t: number; p: SeatId; v: VehicleId }
  | { a: typeof Act.disembark; t: number; p: SeatId }
  | { a: typeof Act.dock; t: number; p: SeatId }
  | { a: typeof Act.swapVehicle; t: number; p: SeatId; v: VehicleId; i: VehicleSlot }
  | { a: typeof Act.swapTrailer; t: number; p: SeatId; u: TrailerId; i: HarvestSlot }
  | { a: typeof Act.refill; t: number; p: SeatId; c: XY }
  | { a: typeof Act.setBoom; t: number; p: SeatId; w: 1 | 3 }
  | { a: typeof Act.armWire; t: number; p: SeatId; from: WireEnd }
  | { a: typeof Act.placeWire; t: number; p: SeatId; from: WireEnd; to: WireEnd }
  | { a: typeof Act.tuneWater; t: number; p: SeatId; c: XY; wilt: boolean; over: boolean }
  | { a: typeof Act.tuneHarvest; t: number; p: SeatId; c: XY; mode: 'any' | 'all' }
  | { a: typeof Act.tuneCounter; t: number; p: SeatId; c: XY; n: number }
  | { a: typeof Act.tuneDispatch; t: number; p: SeatId; c: XY; r: RouteId | 'none'; n: number }
  | { a: typeof Act.resetCounter; t: number; p: SeatId; c: XY }
  | { a: typeof Act.tuneDay; t: number; p: SeatId; c: XY; sunrise: boolean; day: boolean; sunset: boolean; twilight: boolean }
  | { a: typeof Act.tuneSensor; t: number; p: SeatId; k: 'logic'; c: XY; mode: 'or' | 'and' }
  | { a: typeof Act.tuneSensor; t: number; p: SeatId; k: 'variety'; c: XY; base: boolean; named: boolean }
  | {
      a: typeof Act.tuneSensor
      t: number
      p: SeatId
      k: 'weather'
      c: XY
      clear: boolean
      rain: boolean
      dry: boolean
      flood: boolean
      drought: boolean
    }
  | { a: typeof Act.tuneSensor; t: number; p: SeatId; k: 'pressure'; c: XY; vehicle: boolean; player: boolean; item: boolean }
  | { a: typeof Act.load; t: number; p: SeatId }
  | { a: typeof Act.unload; t: number; p: SeatId }
  | { a: typeof Act.acceptContract; t: number; p: SeatId; c: ContractId }
  | { a: typeof Act.cancelContract; t: number; p: SeatId; c: ContractId }
  | { a: typeof Act.reorderContract; t: number; p: SeatId; c: ContractId; d: 1 | -1 }
  | { a: typeof Act.swapContracts; t: number; p: SeatId }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'create' }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'delete'; r: RouteId }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'add'; r: RouteId; s: RouteStop }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'remove'; r: RouteId; i: number }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'move'; r: RouteId; i: number; s: RouteStop }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'pick'; r: RouteId; i: number; q: Pick }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'reorder'; r: RouteId; i: number; to: number }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'rename'; r: RouteId; n: string }
  | { a: typeof Act.necronomicon; t: number; p: SeatId; k: 'gold' | 'ceo' | 'ritual' }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'setDeploy'; r: RouteId; d: RouteDeploy }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'setEnd'; r: RouteId; end: 'loop' | 'hangar' }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'deploy'; r: RouteId }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'recall'; v: VehicleId }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'automate'; v: VehicleId; c: XY; r: RouteId; hitch: TrailerId | 'none' }
  | { a: typeof Act.route; t: number; p: SeatId; k: 'setWait'; r: RouteId; i: number; on: boolean }
  | { a: typeof Act.setFuelBuy; t: number; p: SeatId; c: XY; on: boolean }

export type LogSink = { push(cmd: Cmd): void; reset(seed: number): void }

export class MemorySink implements LogSink {
  cmds: Cmd[] = []
  push(cmd: Cmd): void {
    this.cmds.push(cmd)
  }
  reset(_seed: number): void {
    this.cmds.length = 0
  }
}

export class WorkerSink implements LogSink {
  private readonly worker: Worker
  constructor(worker: Worker) {
    this.worker = worker
  }
  push(cmd: Cmd): void {
    const msg: WorkerIn = { kind: 'cmd', cmd }
    this.worker.postMessage(msg)
  }
  reset(seed: number): void {
    const msg: WorkerIn = { kind: 'reset', seed }
    this.worker.postMessage(msg)
  }
  terminate(): void {
    this.worker.terminate()
  }
}
