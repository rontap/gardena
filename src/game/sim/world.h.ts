import type { Actor } from './actor.ts'
import type { Stride, Way } from './walk.ts'
import type { Tutorial } from './tutorial.ts'
import type {
  AdditiveStore,
  ChunkId,
  Coord,
  Facing,
  Hangar,
  House,
  PotStill,
  Pump,
  Necronomicon,
  SeedSilo,
  SiloProduce,
  SiloSeed,
  SiloSpray,
  Tap,
  Warehouse,
  Postbox,
  Well,
} from './building.ts'
import type { Drop } from './drop.ts'
import type {
  Ceo,
  Grandma,
  GrownCrop,
  ResearchId,
  RouteId,
  SkillId,
  SkuId,
  TileId,
  TrailerId,
  VehicleId,
  VfxId,
} from './ids.ts'
import type { Hand, Slot } from './item.ts'
import type { LogSink } from './log.ts'
import type { Contracts, HistoryEntry } from './feature-contracts/market.h.ts'
import type { Cell } from './plot.ts'
import type { Edge, Segment, Sprinkler, Vertex } from './pipe.ts'
import type { Rng } from './rng.ts'
import type { Reservoir } from './water.ts'
import type { Drive, Route, Trailer, Vehicle } from './feature-vehicles/vehicle.h.ts'
import type { StallMap } from './stall.ts'
import type { Quarter } from './stand.ts'
import type { ValveHold, WaterSystem, Wire, WireEnd } from './sensor.ts'
import type { Enclosure, EnclosureId } from './feature-enclosure/enclosure.h.ts'

export type { Enclosure, EnclosureId }

export type Intent =
  | { act: 'walk'; at: Coord }
  | { act: 'shovel'; at: Coord }
  | { act: 'mine'; at: Coord }
  | { act: 'plant'; at: Coord }
  | { act: 'water'; at: Coord }
  | { act: 'fertilize'; at: Coord }
  | { act: 'compost'; at: Coord }
  | { act: 'harvest'; at: Coord }
  | { act: 'fill'; at: Coord }
  | { act: 'consign'; at: Coord }
  | { act: 'pickup'; at: Coord }
  | { act: 'drop'; at: Coord }
  | { act: 'inventory' }
  | { act: 'chest'; at: Coord }
  | { act: 'silo'; at: Coord }
  | { act: 'additives'; at: Coord }
  | { act: 'grind'; at: Coord }
  | { act: 'still'; at: Coord }
  | { act: 'furnace'; at: Coord }
  | { act: 'refuel'; at: Coord }
  | { act: 'station'; at: Coord }
  | { act: 'coop'; at: Coord }
  | { act: 'infuse'; at: Coord }
  | { act: 'necronomicon'; at: Coord }
  | { act: 'barrel'; at: Coord }
  | { act: 'jam'; at: Coord }
  | { act: 'mill'; at: Coord }
  | { act: 'hangar'; at: Coord }
  | { act: 'vehicle'; id: VehicleId }
  | { act: 'embark'; id: VehicleId }
  | { act: 'valve'; at: Coord; edge: Edge }
  | { act: 'toggle'; at: Coord }
  | { act: 'tend'; at: Coord }
  | { act: 'weed-spray'; at: Coord }
  | { act: 'extract'; at: Coord }
  | { act: 'chop'; at: Coord }
  | { act: 'graft'; at: Coord }

export type TaskName = string

export type Cue =
  | { kind: 'none' }
  | { kind: 'inventory' }
  | { kind: 'chest'; at: Coord }
  | { kind: 'silo'; at: Coord }
  | { kind: 'additives'; at: Coord }
  | { kind: 'hangar'; at: Coord }
  | { kind: 'station'; at: Coord }
  | { kind: 'coop'; at: Coord }
  | { kind: 'necronomicon'; at: Coord }
  | { kind: 'vehicle'; id: VehicleId }

export type Speech = { kind: 'none' } | { kind: 'say'; text: string; left: number }

export type Place =
  | { kind: 'none' }
  | { kind: 'sku'; id: Exclude<SkuId, 'buy-sprinkler-vert' | 'buy-sorter'>; turn: Quarter }
  | { kind: 'sku'; id: 'buy-sprinkler-vert'; facing: 'ns' | 'ew' }
  | { kind: 'sku'; id: 'buy-sorter'; facing: Facing }
  | { kind: 'wire'; from: WireEnd }
  | { kind: 'delete' }

export type StayArmed =
  | 'buy-pipe'
  | 'buy-sprinkler'
  | 'buy-sprinkler-vert'
  | 'buy-sprinkler-large'
  | 'buy-lever'
  | 'buy-button'
  | 'buy-lamp'
  | 'buy-logic'
  | 'buy-not'
  | 'buy-pulser'
  | 'buy-counter'
  | 'buy-sensor-water'
  | 'buy-sensor-fert'
  | 'buy-sensor-harvest'
  | 'buy-sensor-day'
  | 'buy-sensor-variety'
  | 'buy-sensor-weather'
  | 'buy-water-system'
  | 'buy-vehicle-detector'
  | 'buy-traffic-light'
  | 'delete'

export type SeatId = 0 | 1 | 2 | 3
export type Presence = 'in' | 'away'
export type PlayerId = string
export type SeatView = 'map' | 'first'

export type Seat = {
  id: SeatId
  playerId: PlayerId
  name: string
  view: SeatView
  actor: Actor
  hand: Hand
  inventory: Slot[]
  queue: Intent[]
  presence: Presence
  napping: boolean
  cue: Cue
  place: Place
  drive: Drive
  stride: Stride
  jump: number
  workLeft: number
  workTotal: number
  filling: boolean
  way: Way
}

export type Burst = { id: VfxId; at: Coord; seq: number }

export type PavedCell = { col: number; row: number; tile: TileId }

export type TurnedCell = { col: number; row: number; turn: Quarter }

export type BuyFail =
  | 'Cannot afford'
  | 'Inventory full'
  | 'Seed silo full'
  | 'Additive store full'
  | 'Seeding silo full'
  | 'Additive silo full'

export type Net = {
  sources: Reservoir[]
  sprinklers: Sprinkler[]
  taps: Tap[]
  stills: PotStill[]
  waterSystems: WaterSystem[]
}

export type HudTarget =
  | { kind: 'sprinkler'; at: Vertex }
  | { kind: 'water'; at: Coord }
  | { kind: 'harvest'; at: Coord }
  | { kind: 'counter'; at: Coord }
  | { kind: 'day'; at: Coord }
  | { kind: 'logic'; at: Coord }
  | { kind: 'variety'; at: Coord }
  | { kind: 'weather'; at: Coord }
  | { kind: 'pressure'; at: Coord }
  | { kind: 'refuel'; at: Coord }
  | { kind: 'dispatch'; at: Coord }

export type DayTally = { died: number; harvests: number; research: ResearchId[]; contracts: HistoryEntry[] }

export type Recap = {
  day: number
  money: number
  stipend: number
  died: number
  harvests: number
  research: ResearchId[]
  tax: number
  water: number
  loan: number
  payback: number
  loanDays: number
  contracts: HistoryEntry[]
}

export type Seam = { kind: 'play' }

export type SkillRef = { id: SkillId; tier: number }

export type Family = {
  owned: Map<SkillId, number>
}

export type ExpandFace = { id: ChunkId; dir: 'n' | 'e' | 's' | 'w'; at: Coord; price: number }

export type Job = { kind: 'idle' } | { kind: 'run'; id: ResearchId; left: number }

export type Hydrate = {
  rules: import('../defs/rules.ts').Rules
  flags: readonly import('../defs/rules.ts').FeatureFlag[]
  rng: Rng
  sink: LogSink
  house: House
  warehouse: Warehouse
  postbox: Postbox
  silo: SeedSilo
  additives: AdditiveStore
  pumps: Pump[]
  taps: Tap[]
  stills: PotStill[]
  necronomicon: Necronomicon | 'none'
  familiarity: { [K in GrownCrop]: number }
  waterSystems: WaterSystem[]
  wires: Wire[]
  valveHold: ValveHold[]
  hangars: Hangar[]
  warehouses: Warehouse[]
  seedSilos: SiloSeed[]
  spraySilos: SiloSpray[]
  produceSilos: SiloProduce[]
  vehicles: Vehicle[]
  nextVehicleId: VehicleId
  trailers: Trailer[]
  nextTrailerId: TrailerId
  routes: Route[]
  nextRouteId: RouteId
  stall: StallMap
  family: Family
  points: number
  seats: Seat[]
  owned: ChunkId[]
  chunks: Map<string, Cell[][]>
  clock: { day: number; t: number }
  money: number
  rep: number
  repDay: number
  contracts: Contracts
  purchases: number
  prizeSlots: number
  prizeFreezers: number
  prizeHives: number
  prizeBooks: number
  prizeWarehouses: number
  tokens: number
  bigTicks: number
  done: ResearchId[]
  job: Job
  tally: DayTally
  seam: Seam
  recaps: Recap[]
  recapUnseen: number[]
  grandma: Grandma
  grandmaUnseen: Grandma[]
  ceo: Ceo
  tutorial: Tutorial
  delivered: number
  segments: Segment[]
  wells: Well[]
  sprinklers: Sprinkler[]
  fences: Coord[]
  paving: PavedCell[]
  turns: TurnedCell[]
  drops: Drop[]
  clearance: number
  loanDays: number
}
