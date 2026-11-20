import { DAY_SECONDS } from '../sim/clock.ts'
import type { AxeId, CaskId, ContainerId, Infusable, JamCrop, PickaxeId, Reagent, ShovelId, SpiritKind } from '../sim/ids.ts'
import type { ByNamed } from './varieties.ts'

export const DIG_HARD_SPAN = 1.25

export const SHOVELS: { readonly [K in ShovelId]: { uses: number; workSeconds: number } } = {
  shovel: { uses: 60, workSeconds: 1 },
  'better-shovel': { uses: 120, workSeconds: 0.7 },
  'rotary-shovel': { uses: 480, workSeconds: 0.3 },
}

export const PICKAXES: { readonly [K in PickaxeId]: { uses: number; workSeconds: number } } = {
  pickaxe: { uses: 25, workSeconds: 4 },
  'better-pickaxe': { uses: 40, workSeconds: 2 },
  'diamond-pickaxe': { uses: 120, workSeconds: 0.4 },
}

export const AXES: { readonly [K in AxeId]: { uses: number; workSeconds: number } } = {
  axe: { uses: 30, workSeconds: 5 },
  chainsaw: { uses: 90, workSeconds: 3 },
  'electric-chainsaw': { uses: 360, workSeconds: 1.5 },
}

export const CONTAINERS: { readonly [K in ContainerId]: { capacityLiters: number } } = {
  bucket: { capacityLiters: 5 },
  'large-bucket': { capacityLiters: 10 },
}

export const STACK_MAX = 10
export const STACK_MAX_CRAFTED = 6
export const BULK_UP_STEP = 5
export const BULK_UP_CRAFTED_STEP = 3
export const CHEST_SLOTS = 9
export const GRIND_WORK = 12
export const GRIND_MIN = 1
export const GRIND_MAX = 3
export const GRAFT_WORK = 5
export const CHOP_GRAFTS = 2
export const NEIGHBOUR_REACH = 2

export function grindMinAt(q: number): number {
  return GRIND_MIN + Math.round((GRIND_MAX - GRIND_MIN) * q)
}

export const SPEECH_S = 2.5
export const SHRUB_GROW = 360
export const GRASS_GROW = DAY_SECONDS / 4
export const GRASS_WATER_PER_SEC = 0.0012
export const GRASS_PACK = 5
export const SPRINKLER_TILE_DAY = 2.5
export const SPRINKLER_TILE_RATE = SPRINKLER_TILE_DAY / DAY_SECONDS
export const SPRINKLER_STEP = 0.05

export function snapFlow(day: number): number {
  const top = Math.round(SPRINKLER_TILE_DAY / SPRINKLER_STEP)
  const steps = Math.min(Math.max(Math.round(day / SPRINKLER_STEP), 0), top)
  return Number((steps * SPRINKLER_STEP).toFixed(2))
}
export const FERT_BAG_LITERS = 7
export const COMPOST_LITERS = 5
export const WEED_SPRAY_BAG = 30
export const SPRAY_WORK = 0.33
export const COMPOST_NEED = 20
export const COMPOST_SECONDS = 90
export const ROTTEN_GROUND_DAYS = 3
export const COMPOST_VALUE = {
  seeds: 1,
  fruit: 7,
  grass: 1,
  weed: 2,
  rotten: 1,
  dead: 1,
  ash: 7,
  wood: 9,
  'fly-agaric': 6,
  truffle: 6,
} as const

export const FURNACE_CAP = 100
export const FURNACE_NEED = 20
export const FURNACE_SECONDS = 220
export const FURNACE_ASH = 5
export const FURNACE_REACH = 3
export const FURNACE_HASTE = 0.25
export const FURNACE_VALUE = {
  green: 1,
  fruit: 3,
  oil: 20,
  spirit: 26,
  wood: 32,
  'fly-agaric': 1,
  truffle: 1,
  bones: FURNACE_NEED,
} as const

export const FUEL_STORE = 10
export const FUEL_BATCH = 10
export const FUEL_SECONDS = 60
export const FUEL_LITERS = 25
export const FUEL_WORTH = {
  wood: 10,
  oil: 20,
  cane: 3,
  alcohol: 15,
} as const

export const STATION_SECONDS_BASE = 30
export const STATION_SECONDS_STEP = 3
export const STATION_PRICE_STEP = 15
export const FAMILIARITY_GAIN: ByNamed<number> = { plain: 1, named: 2 }

export function stationSeconds(level: number): number {
  return STATION_SECONDS_BASE + STATION_SECONDS_STEP * level
}

export const SORT_SECONDS = 0.5

export const FREEZER_SLOTS = 6
export const FREEZER_ROT_MUL = 0.2

export const FREEZER_LARGE_SLOTS = 9
export const SILO_SEED_CAP = 100
export const ADDITIVE_CAP_LITERS = 200
export const SUGAR_BAG = 2
export const SUGAR_MILL = 15
export const SUGAR_SHOP = 8
export const MILL_IN = 5
export const MILL_GRASS = 10
export const MILL_VANILLA_IN = 1
export const MILL_VANILLA_OUT = 4
export const MILL_CHILLI_IN = 3
export const MILL_CHILLI_OUT = 2
export const MILL_TRUFFLE_IN = 1
export const MILL_TRUFFLE_OUT = 5
export const MILL_WORK = 10
export const MILL_OLIVE_WORK = 30
export const MILL_WHEAT_WORK = 20
export const MILL_GRASS_WORK = 20
export const MILL_COFFEE_IN = 6
export const MILL_COFFEE_WORK = 40
export const GROUND_COFFEE = 75
export const FURNACE_ROAST_SECONDS = 6
export const BARREL_SOY_IN = 3
export const BARREL_SOY_SECONDS = 180
export const SOY_SAUCE = 40
export const INFUSE_IN = 1
export const INFUSE_REAGENT = 1
export const INFUSE_SECONDS = 70
export const INFUSE_EXTRACT_SECONDS = 30
export const INFUSE_REAGENTS: { readonly [K in Infusable['kind']]: readonly [Reagent, Reagent] } = {
  jam: ['vanilla-extract', 'flakes'],
  cask: ['vanilla-extract', 'flakes'],
  spirit: ['vanilla-extract', 'truffle-extract'],
  oil: ['flakes', 'truffle-extract'],
  extract: ['fly-agaric', 'truffle-extract'],
}
export const EXTRACT_BAG_LITERS = 5
export const EXTRACT_POUR = 1
export const EXTRACT_SOIL_LITERS = 2
export const EXTRACT_WORK = 0.6
export const EXTRACT_GROWTH = 0.2
export const EXTRACT_SECONDS = 40
export const EXTRACT_INFUSED_SECONDS = 80
export const EXTRACT_SEASON = 0.2
export const JAM_IN = 5
export const JAM_SUGAR = 0.4
export const KETCHUP_SUGAR = 0.8
export const JAM_SECONDS = 40
export const JAM_BUFFER = 8
export const STILL_CAP = 10
export const STILL_WATER = 5
export const STILL_SECONDS = 160
export const STILL_SPRAY_IN = 6
export const STILL_SPRAY_WATER = 20
export const STILL_SPRAY_SECONDS = 60
export const BARREL_CAP = 5
export const BARREL_MATURE = DAY_SECONDS
export const BARREL_AGE = 3 * DAY_SECONDS
export const OIL = 72
export const FLOUR = 54
export const BREAD = 108
export const FURNACE_BREAD_IN = 1
export const MIXED_MUL = 0.7
export const CASK_SALE: { readonly [K in CaskId]: number } = {
  wine: 140,
  cider: 60,
}
export const SPIRIT_SALE: { readonly [K in Exclude<SpiritKind, 'mixed'>]: number } = {
  vodka: 66,
  beer: 120,
  brandy: 78,
}
export const CASK_AGE_MIN = 1.5
export const CASK_AGE_MAX = 2.5
export const JAM_SALE: { readonly [K in JamCrop]: number } = {
  apricot: 40,
  grape: 118,
  raspberry: 158,
  cherry: 30,
  tomato: 94,
}

export const QUAD_VMAX = 8
export const QUAD_SHOW_MUL = 4
export const QUAD_ACCEL_SECONDS = 1.5
export const QUAD_ACCEL = QUAD_VMAX / QUAD_ACCEL_SECONDS
export const QUAD_R = 3
export const QUAD_YAW = QUAD_VMAX / QUAD_R
export const QUAD_FUEL_SECONDS = 360
export const QUAD_REFILL = 25
export const QUAD_PRICE = 75
export const QUAD_EMPTY_MUL = 0.1
export const VEHICLE_SLOTS = 6
export const HANGAR_W = 3
export const HANGAR_H = 2
export const SILO_FIELD_SEED_CAP = 300
export const SILO_FIELD_ADDITIVE_CAP = 600
export const PRODUCE_SLOTS = 16
export const POSTBOX_SLOTS = 4

export const MILL_W = 2
export const MILL_H = 2

export const SORT_LEN = 3

export const SILO_W = 2
export const SILO_H = 3
export const SURFACE_PAVED = 1.3
export const SURFACE_SLOW = 0.4
export const SURFACE_NORMAL = 1.0
export const HEADING_EAST = 0
export const HEADING_SOUTH = Math.PI / 2
export const TRACTOR_VMAX = QUAD_VMAX * 0.67
export const TRACTOR_ACCEL = QUAD_ACCEL * 0.5
export const TRACTOR_R = 3
export const TRACTOR_YAW = TRACTOR_VMAX / TRACTOR_R
export const TRACTOR_PRICE = 125
export const TRACTOR_LEN = 1
export const TRACTOR_WIDE = 1
export const HITCH_BACK = TRACTOR_LEN / 2
export const TRAILER_LEN = 1
export const TRAILER_WIDE = 1
export const TRAILER_CAP = 100
export const TRAILER_SEED_PRICE = 50
export const TRAILER_SPRAY_PRICE = 40
export const TRAILER_HARVEST_PRICE = 75
export const HARVEST_SLOTS = 8
export const BOOM_LONG = 1
export const BOOM_WORK_SECONDS = 3
export const BOOM_WORK_MUL = 0.5
export const SILO_SEED_PRICE = 40
export const SILO_SPRAY_PRICE = 40
export const SILO_PRODUCE_PRICE = 40
export const WAREHOUSE_PRICE = 65
export const WAREHOUSE_W = 2
export const WAREHOUSE_H = 2

export const LEVER_PRICE = 3
export const BUTTON_PRICE = 3
export const LAMP_PRICE = 3
export const OR_PRICE = 8
export const AND_PRICE = 8
export const LOGIC_PRICE = 8
export const NOT_PRICE = 8
export const PULSER_PRICE = 10
export const COUNTER_PRICE = 10
export const SENSOR_WATER_PRICE = 6
export const SENSOR_FERT_PRICE = 6
export const SENSOR_HARVEST_PRICE = 6
export const SENSOR_DAY_PRICE = 12
export const SENSOR_VARIETY_PRICE = 6
export const SENSOR_WEATHER_PRICE = 12
export const WATER_SYSTEM_PRICE = 12
export const SMART_VALVE_PRICE = 6
export const VEHICLE_DETECTOR_PRICE = 10
export const TRAFFIC_LIGHT_PRICE = 10
export const DISPATCH_PRICE = 10
export const ROUTE_ARRIVE = 0.35
export const ROUTE_ALIGN = 0.1
export const DISPATCH_DWELL = 3
export const AUTO_VMAX_MUL = 0.75
export const AUTO_DECEL_MUL = 1.5
export const BUTTON_PULSE = 4
export const SENSOR_HOLD = 8
export const COUNTER_MAX = 9999
export const VERTEX_HIT = 0.3
