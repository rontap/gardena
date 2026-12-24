import type { NamedKey } from '../../defs/varieties.ts'
import type {
  AdditiveHold,
  Base,
  ChunkId,
  Coord,
  Facing,
  RectBase,
  SiloStack,
  StillLoad,
  SugarBin,
  TreeYield,
} from '../building.ts'
import type { GrassVariant, WeedAge, WeedVariant } from '../plant.ts'
import type { Cover, Ground } from '../plot.ts'
import type {
  PlantCrop,
  BarrelFill,
  GrownCrop,
  Grandma,
  Ceo,
  ExpertId,
  FurnaceRecipe,
  Infusable,
  Reagent,
  JamCrop,
  MillRecipe,
  PageId,
  ResearchId,
  RouteId,
  SkillId,
  StallGoodId,
  SupperId,
  TrailerId,
  TreeId,
  VehicleId,
} from '../ids.ts'
import type { Hand, Item, Slot } from '../item.ts'
import type { CompanyBook, ContractId, ContractOffer, Demand, HistoryEntry } from '../feature-contracts/market.h.ts'
import type { Edge, Segment, Sprinkler } from '../pipe.ts'
import type { Wire } from '../sensor.ts'
import type { Presence, SeatId, World } from '../world.ts'
import type { Tutorial } from '../tutorial.ts'
import type { AnimalKind } from '../../defs/animals.ts'
import type { Bearing } from '../animal.ts'

export type SaveAnimal = {
  kind: AnimalKind
  name: number
  life: number
  named: boolean
  age: number
  happy: number
  water: number
  food: number
  lay: number
  x: number
  y: number
  bearing: Bearing
  inside: boolean
}
import type { PavedCell, SeatView, TurnedCell } from '../world.h.ts'
import type { Route, SeedHopper, SprayHopper, TrailerPose } from '../feature-vehicles/vehicle.h.ts'

export type LoadFailReason = 'unknown-format' | 'not-gardena' | 'version' | 'unusable'

export type LoadResult = { ok: true; world: World } | { ok: false; reason: LoadFailReason }

export type SaveRng = { seed: number; fruit: number }

export type SaveSkill = { id: SkillId; tier: number }

export type SaveStallGood = {
  sat: number
  stock: { [K in NamedKey]: { plain: number; infused: number } }
  worth: { [K in NamedKey]: { plain: number; infused: number } }
}

export type SaveSoil = { water: number; fertilizer: number; weedChance: number }

export type SavePlant = {
  crop: PlantCrop
  named: boolean
  quality: number
  maturity: number
  freshness: number
  happiness: number
  tended: boolean
  boost: number
  boosted: boolean
}

export type SaveWeed = { variant: WeedVariant; maturity: number; spread: boolean; readyAt: WeedAge }
export type SaveTurf = { variant: GrassVariant; maturity: number }

export type SaveCell =
  | { kind: 'untilled'; ground: Ground; hardness: number; cover: Cover }
  | { kind: 'empty'; soil: SaveSoil }
  | { kind: 'infertile' }
  | { kind: 'pond' }
  | { kind: 'weed'; soil: SaveSoil; weed: SaveWeed }
  | { kind: 'turf'; soil: SaveSoil; turf: SaveTurf }
  | { kind: 'growing'; soil: SaveSoil; plant: SavePlant }
  | { kind: 'ripe'; soil: SaveSoil; plant: SavePlant }
  | { kind: 'dead'; soil: SaveSoil; plant: SavePlant }
  | { kind: 'rotten'; soil: SaveSoil; crop: GrownCrop }
  | { kind: 'house'; base: RectBase }
  | { kind: 'pump'; form: 'starter' | 'jack'; base: Base; stored: number }
  | { kind: 'tap'; base: RectBase }
  | { kind: 'well'; base: RectBase; stored: number }
  | { kind: 'rock'; base: RectBase }
  | { kind: 'tree'; species: TreeId; base: RectBase; juvenile: number; fruit: number; yield: TreeYield; tended: boolean; boost: number; boosted: boolean; trunk: boolean; named: boolean; happiness: number; soil: SaveSoil }
  | { kind: 'chest'; base: RectBase; slots: Slot[]; out: 0 | 1; hold: number }
  | { kind: 'grinder'; base: RectBase; crop: GrownCrop | 'none'; named: boolean; quality: number; units: number; progress: number; n: number }
  | { kind: 'compost-box'; base: RectBase; units: number; progress: number }
  | { kind: 'mill'; base: RectBase; recipe: MillRecipe | 'none'; named: boolean; quality: number; units: number; progress: number; inn: 0 | 1 }
  | { kind: 'jam'; base: RectBase; crop: JamCrop | 'none'; named: boolean; quality: number; fruit: number; sugar: number; progress: number; inn: 0 | 1 }
  | { kind: 'still'; base: RectBase; load: StillLoad; progress: number; n: number; inn: 0 | 1 }
  | { kind: 'furnace'; base: RectBase; recipe: FurnaceRecipe; quality: number; units: number; progress: number; inn: 0 | 1; out: 0 | 1; hold: number }
  | { kind: 'refuel'; base: RectBase; buy: boolean; store: number; units: number; progress: number }
  | { kind: 'infuser'; base: RectBase; lock: Infusable | 'none'; quality: number; unitSale: number; units: number; reagents: { [K in Reagent]: number }; progress: number; inn: 0 | 1 }
  | { kind: 'necronomicon'; base: RectBase; crop: GrownCrop | 'none'; cropCount: number; fruit: GrownCrop[]; ash: number; gold: number; agaric: number; treeFruit: number; jam: number; alcohol: number; tool: boolean; ceo: boolean; supper: SupperId[]; pages: PageId[] }
  | { kind: 'weather-station'; base: RectBase }
  | { kind: 'station'; base: RectBase; crop: GrownCrop | 'none'; named: boolean; quality: number; units: number; progress: number; inn: 0 | 1 }
  | { kind: 'sorter'; base: RectBase; facing: Facing; held: Slot; progress: number }
  | { kind: 'barrel'; base: RectBase; crop: BarrelFill | 'none'; feed: { named: boolean; quality: number; count: number }[]; age: number; n: number }
  | { kind: 'beehive'; base: RectBase; honey: number; swarm: number }
  | { kind: 'chicken-coop'; base: RectBase; feed: number; water: number; animals: SaveAnimal[] }
  | { kind: 'freezer'; base: RectBase; slots: Slot[]; out: 0 | 1; hold: number }
  | { kind: 'hangar'; base: RectBase }
  | { kind: 'silo-seed'; base: RectBase; restock: boolean; seeds: SiloStack[] }
  | { kind: 'silo-spray'; base: RectBase; restock: boolean; held: AdditiveHold[]; sugar: SugarBin }
  | { kind: 'silo-produce'; base: RectBase; slots: Slot[] }
  | { kind: 'seed-silo'; base: RectBase; useDefault: boolean; seeds: SiloStack[]; out: 0 | 1; hold: number }
  | { kind: 'additive-store'; base: RectBase; useDefault: boolean; held: AdditiveHold[]; sugar: SugarBin; out: 0 | 1; hold: number }
  | { kind: 'warehouse'; base: RectBase }
  | { kind: 'postbox'; base: RectBase; slots: Slot[] }
  | { kind: 'lever'; base: RectBase; on: boolean; inn: 0 | 1; prev: 0 | 1; out: 0 | 1 }
  | { kind: 'button'; base: RectBase; left: number; out: 0 | 1 }
  | { kind: 'lamp'; base: RectBase; inn: 0 | 1 }
  | { kind: 'logic'; base: RectBase; mode: 'or' | 'and'; out: 0 | 1 }
  | { kind: 'not'; base: RectBase; out: 0 | 1 }
  | { kind: 'pulser'; base: RectBase; inn: 0 | 1; prev: 0 | 1; out: 0 | 1 }
  | { kind: 'counter'; base: RectBase; inn: 0 | 1; n: number; count: number; out: 0 | 1 }
  | { kind: 'sensor-water'; base: RectBase; wilt: boolean; over: boolean; out: 0 | 1; hold: number }
  | { kind: 'sensor-fert'; base: RectBase; out: 0 | 1; hold: number }
  | { kind: 'sensor-harvest'; base: RectBase; mode: 'any' | 'all'; out: 0 | 1; hold: number }
  | { kind: 'sensor-day'; base: RectBase; sunrise: boolean; day: boolean; sunset: boolean; twilight: boolean; out: 0 | 1; hold: number }
  | { kind: 'sensor-variety'; base: RectBase; baseOn: boolean; named: boolean; out: 0 | 1; hold: number }
  | {
      kind: 'sensor-weather'
      base: RectBase
      clear: boolean
      rain: boolean
      dry: boolean
      flood: boolean
      drought: boolean
      out: 0 | 1
      hold: number
    }
  | { kind: 'water-system'; base: RectBase; out: 0 | 1; hold: number }
  | { kind: 'vehicle-detector'; base: RectBase; vehicle: boolean; player: boolean; item: boolean; out: 0 | 1; hold: number }
  | { kind: 'traffic-light'; base: RectBase; inn: 0 | 1; out: 0 | 1; hold: number }
  | { kind: 'dispatch'; base: RectBase; inn: 0 | 1; prev: 0 | 1; out: 0 | 1; route: RouteId | 'none'; n: number }
  | { kind: 'occ'; of: Coord }

export type SaveSeat = {
  playerId: string
  name: string
  presence: Presence
  view: SeatView
  actor: { x: number; y: number }
  hand: Hand
  inventory: Slot[]
}

export type SaveVehicle =
  | {
      kind: 'quad'
      id: VehicleId
      fuel: number
      slots: Slot[]
      pose:
        | { kind: 'stored'; hangar: Coord }
        | { kind: 'field'; x: number; y: number; heading: number; speed: number; driver: SeatId | 'none' }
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
      pose:
        | { kind: 'stored'; hangar: Coord }
        | { kind: 'field'; x: number; y: number; heading: number; speed: number; driver: SeatId | 'none' }
      route: RouteId | 'none'
      cursor: number
      running: boolean
      dwell: number
    }

export type SaveTrailer =
  | {
      kind: 'seed'
      id: TrailerId
      pose: TrailerPose
      hopper: SeedHopper
    }
  | {
      kind: 'spray'
      id: TrailerId
      pose: TrailerPose
      hopper: SprayHopper
    }
  | {
      kind: 'harvest'
      id: TrailerId
      pose: TrailerPose
      slots: Slot[]
    }

export type SaveRecap = {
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

export type SaveContracts = {
  active: { offer: ContractOffer; dueDay: number; bins: { demand: Demand; filled: number; infusedFilled: number }[] }[]
  takenToday: ContractId[]
  swappedToday: boolean
  history: HistoryEntry[]
  book: CompanyBook
  ceoDay: boolean
  expertDay: ExpertId[]
}

export type Save = {
  game: 'gardena'
  version: typeof import('../version.ts').GAME_VERSION
  rules: import('../../defs/rules.ts').Rules
  flags: import('../../defs/rules.ts').FeatureFlag[]
  savedAt: string
  rng: SaveRng
  clock: { day: number; t: number }
  money: number
  rep: number
  repDay: number
  purchases: number
  prizeSlots: number
  prizeFreezers: number
  prizeHives: number
  prizeBooks: number
  prizeWarehouses: number
  tokens: number
  points: number
  clearance: number
  loanDays: number
  bigTicks: number
  seats: SaveSeat[]
  vehicles: SaveVehicle[]
  nextVehicleId: VehicleId
  trailers: SaveTrailer[]
  nextTrailerId: TrailerId
  routes: Route[]
  nextRouteId: RouteId
  done: ResearchId[]
  job: { kind: 'idle' } | { kind: 'run'; id: ResearchId; left: number }
  family: {
    owned: SaveSkill[]
  }
  stall: { [K in StallGoodId]: SaveStallGood }
  tally: { died: number; harvests: number; research: ResearchId[]; contracts: HistoryEntry[] }
  recaps: SaveRecap[]
  recapUnseen: number[]
  grandma: Grandma
  grandmaUnseen: Grandma[]
  ceo: Ceo
  tutorial: Tutorial
  delivered: number
  familiarity: { [K in GrownCrop]: number }
  chunks: { id: ChunkId; cells: SaveCell[][] }[]
  segments: Segment[]
  sprinklers: Sprinkler[]
  wires: Wire[]
  valveHold: { e: Edge; level: 0 | 1; hold: number }[]
  fences: Coord[]
  paving: PavedCell[]
  turns: TurnedCell[]
  drops: { at: Coord; item: Item }[]
  contracts: SaveContracts
}
