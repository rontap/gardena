import { m } from '../../paraglide/messages.js'
import '../defs/math.ts'
import { HIVE_REACH } from '../defs/bees.ts'
import { ANIMALS } from '../defs/animals.ts'
import {
  BARREL_AGE,
  BARREL_MATURE,
  CASK_SALE,
  CHEST_SLOTS,
  COMPOST_LITERS,
  COMPOST_NEED,
  COMPOST_SECONDS,
  COMPOST_VALUE,
  CONTAINERS,
  AXES,
  EXTRACT_BAG_LITERS,
  FERT_BAG_LITERS,
  FURNACE_ASH,
  FURNACE_CAP,
  FURNACE_NEED,
  FURNACE_SECONDS,
  FURNACE_VALUE,
  FUEL_BATCH,
  FREEZER_LARGE_SLOTS,
  FREEZER_SLOTS,
  FREEZER_ROT_MUL,
  GRIND_MAX,
  GRIND_MIN,
  GRASS_PACK,
  GRIND_WORK,
  HANGAR_H,
  HANGAR_W,
  JAM_BUFFER,
  JAM_IN,
  JAM_SECONDS,
  MILL_GRASS,
  MILL_GRASS_WORK,
  MILL_IN,
  MILL_OLIVE_WORK,
  MILL_WHEAT_WORK,
  MILL_WORK,
  PICKAXES,
  PRODUCE_SLOTS,
  SHOVELS,
  SILO_FIELD_ADDITIVE_CAP,
  SILO_FIELD_SEED_CAP,
  SPRINKLER_TILE_DAY,
  STILL_CAP,
  STILL_SECONDS,
  STILL_WATER,
  SUGAR_BAG,
  SUGAR_MILL,
  STATION_SECONDS_BASE,
  INFUSE_EXTRACT_SECONDS,
  INFUSE_REAGENTS,
  INFUSE_SECONDS,
  SUGAR_SHOP,
  WEED_SPRAY_BAG,
} from '../defs/items.ts'
import type { MushroomId } from '../defs/mushroom.ts'
import { DAY_SECONDS } from './clock.ts'
import { CLASS_NAME, CROP_NAME, cropVariety, freshMul, type CropClass } from '../defs/crops.ts'
import { purposeMul, qualityMul } from '../defs/varieties.ts'
import { SOURCE, TAP_RATE } from './water.ts'
import { SOIL_WATER_MID } from './soil.ts'
import { CROP_OF_SPIRIT, INFUSABLE_KINDS, REAGENTS } from './ids.ts'
import type {
  AnnualId,
  AxeId,
  CaskId,
  ContainerId,
  CropId,
  GrownCrop,
  Infusable,
  JamCrop,
  PickaxeId,
  Reagent,
  ShovelId,
  SkuId,
  SpiritKind,
  TileId,
  TreeId,
} from './ids.ts'
import type { Modifier } from './modifiers.ts'
import { never } from './util.ts'

export type FruitStack = {
  crop: GrownCrop
  named: boolean
  quality: number
  count: number
  unitSale: number
  freshness: number
  cut: boolean
}

export type Item =
  | { kind: 'shovel'; id: ShovelId; usesLeft: number; workSeconds: number }
  | { kind: 'pickaxe'; id: PickaxeId; usesLeft: number; workSeconds: number }
  | { kind: 'container'; id: ContainerId; liters: number; capacityLiters: number }
  | { kind: 'fertilizer'; liters: number; capacityLiters: number }
  | { kind: 'compost'; liters: number; capacityLiters: number }
  | { kind: 'seeds'; crop: AnnualId; named: boolean; quality: number; count: number }
  | { kind: 'fruit'; crop: GrownCrop; named: boolean; quality: number; count: number; unitSale: number; freshness: number; cut: boolean }
  | { kind: 'tree-seed'; tree: TreeId; named: boolean; quality: number }
  | { kind: 'graft'; crop: GrownCrop; named: boolean; quality: number; count: number }
  | { kind: 'sugar'; liters: number; capacityLiters: number; unitSale: number; quality: number }
  | { kind: 'spirit'; spirit: SpiritKind; named: boolean; quality: number; count: number; unitSale: number; infused: boolean }
  | { kind: 'cask'; cask: CaskId; named: boolean; quality: number; count: number; unitSale: number; infused: boolean }
  | { kind: 'jam'; crop: JamCrop; named: boolean; quality: number; count: number; unitSale: number; infused: boolean }
  | { kind: 'oil'; quality: number; count: number; unitSale: number; infused: boolean }
  | { kind: 'flour'; quality: number; count: number; unitSale: number }
  | { kind: 'extract'; liters: number; capacityLiters: number; infused: boolean }
  | { kind: 'flakes'; quality: number; count: number }
  | { kind: 'vanilla-extract'; quality: number; count: number }
  | { kind: 'truffle-extract'; count: number }
  | { kind: 'bread'; quality: number; count: number; unitSale: number }
  | { kind: 'honey'; count: number }
  | { kind: 'egg'; count: number; freshness: number }
  | { kind: 'bones'; count: number }
  | { kind: 'roasted-coffee'; quality: number; count: number }
  | { kind: 'ground-coffee'; quality: number; count: number; unitSale: number }
  | { kind: 'soy-sauce'; quality: number; count: number; unitSale: number }
  | { kind: 'rotten'; cls: CropClass; count: number; createdAt: number }
  | { kind: 'dead'; cls: CropClass; count: number }
  | { kind: 'weed'; count: number }
  | { kind: 'grass'; count: number }
  | { kind: 'weed-spray'; liters: number; capacityLiters: number }
  | { kind: 'axe'; id: AxeId; usesLeft: number; workSeconds: number }
  | { kind: 'wood'; count: number }
  | { kind: 'ash'; count: number }
  | { kind: 'fly-agaric'; count: number }
  | { kind: 'truffle'; count: number }
  | { kind: 'treasure'; coins: number }

export type Hand = { kind: 'empty' } | { kind: 'hold'; item: Item }
export type Slot = { kind: 'empty' } | { kind: 'hold'; item: Item }

export type InfusedItem = Extract<Item, { infused: boolean }>

export type ReagentItem = Extract<Item, { kind: Reagent }>

export function isReagent(item: Item): item is ReagentItem {
  return REAGENTS.some(r => r === item.kind)
}

export type Face =
  | Item
  | { kind: 'pumpjack' }
  | { kind: 'chest' }
  | { kind: 'grinder' }
  | { kind: 'compost-box' }
  | { kind: 'well' }
  | { kind: 'pipe' }
  | { kind: 'sprinkler' }
  | { kind: 'sprinkler-vert' }
  | { kind: 'sprinkler-large' }
  | { kind: 'valve' }
  | { kind: 'tap' }
  | { kind: 'water' }
  | { kind: 'fuel' }
  | { kind: 'mill' }
  | { kind: 'jam-machine' }
  | { kind: 'still' }
  | { kind: 'furnace' }
  | { kind: 'refuel' }
  | { kind: 'station' }
  | { kind: 'infuser' }
  | { kind: 'necronomicon' }
  | { kind: 'weather-station' }
  | { kind: 'sorter' }
  | { kind: 'barrel' }
  | { kind: 'freezer'; slots: number }
  | { kind: 'beehive' }
  | { kind: 'chicken-coop' }
  | { kind: 'hangar' }
  | { kind: 'silo-seed' }
  | { kind: 'silo-spray' }
  | { kind: 'silo-produce' }
  | { kind: 'warehouse' }
  | { kind: 'lever' }
  | { kind: 'button' }
  | { kind: 'lamp' }
  | { kind: 'or' }
  | { kind: 'and' }
  | { kind: 'logic' }
  | { kind: 'not' }
  | { kind: 'pulser' }
  | { kind: 'counter' }
  | { kind: 'sensor-water' }
  | { kind: 'sensor-fert' }
  | { kind: 'sensor-harvest' }
  | { kind: 'sensor-day' }
  | { kind: 'sensor-variety' }
  | { kind: 'sensor-weather' }
  | { kind: 'water-system' }
  | { kind: 'vehicle-detector' }
  | { kind: 'traffic-light' }
  | { kind: 'dispatch' }
  | { kind: 'delete' }
  | { kind: 'tile'; tile: TileId }
  | { kind: 'dig-pond' }
  | { kind: 'landfill' }
  | { kind: 'fence' }

export function compostValue(item: Item): number {
  if (item.kind === 'seeds') return COMPOST_VALUE.seeds * item.count
  if (item.kind === 'fruit') {
    return COMPOST_VALUE.fruit * item.count
  }
  if (item.kind === 'rotten') return COMPOST_VALUE.rotten * item.count
  if (item.kind === 'dead') return COMPOST_VALUE.dead * item.count
  if (item.kind === 'weed') return COMPOST_VALUE.weed * item.count
  if (item.kind === 'grass') return COMPOST_VALUE.grass * item.count
  if (item.kind === 'ash') return COMPOST_VALUE.ash * item.count
  if (item.kind === 'wood') return COMPOST_VALUE.wood * item.count
  if (item.kind === 'fly-agaric') return COMPOST_VALUE['fly-agaric'] * item.count
  if (item.kind === 'truffle') return COMPOST_VALUE.truffle * item.count
  return 0
}

export function furnaceValue(item: Item): number {
  if (
    item.kind === 'rotten' ||
    item.kind === 'seeds' ||
    item.kind === 'weed' ||
    item.kind === 'grass' ||
    item.kind === 'dead'
  ) {
    return FURNACE_VALUE.green * item.count
  }
  if (item.kind === 'tree-seed') return FURNACE_VALUE.green
  if (item.kind === 'graft') return FURNACE_VALUE.green * item.count
  if (item.kind === 'fruit') return roastable(item) ? 0 : FURNACE_VALUE.fruit * item.count
  if (item.kind === 'sugar') return FURNACE_VALUE.fruit * item.liters
  if (item.kind === 'oil') return FURNACE_VALUE.oil * item.count
  if (item.kind === 'spirit') return FURNACE_VALUE.spirit * item.count
  if (item.kind === 'wood') return FURNACE_VALUE.wood * item.count
  if (item.kind === 'fly-agaric') return FURNACE_VALUE['fly-agaric'] * item.count
  if (item.kind === 'truffle') return FURNACE_VALUE.truffle * item.count
  if (item.kind === 'bones') return FURNACE_VALUE.bones * item.count
  return 0
}

export const ROAST_CROP: GrownCrop = 'coffee'

export function roastable(item: Item): boolean {
  return item.kind === 'fruit' && item.crop === ROAST_CROP
}

export function organic(item: Item): boolean {
  return compostValue(item) > 0
}

export const SHOVEL_NAME: { readonly [K in ShovelId]: () => string } = {
  shovel: () => m.names_shovel_shovel(),
  'better-shovel': () => m.names_shovel_better_shovel(),
  'rotary-shovel': () => m.names_shovel_rotary_shovel(),
}

export const PICKAXE_NAME: { readonly [K in PickaxeId]: () => string } = {
  pickaxe: () => m.names_pickaxe_pickaxe(),
  'better-pickaxe': () => m.names_pickaxe_better_pickaxe(),
  'diamond-pickaxe': () => m.names_pickaxe_diamond_pickaxe(),
}

export const AXE_NAME: { readonly [K in AxeId]: () => string } = {
  axe: () => m.names_item_axe(),
  chainsaw: () => m.names_item_chainsaw(),
  'electric-chainsaw': () => m.names_item_electric_chainsaw(),
}

export const REAGENT_NAME: { readonly [K in Reagent]: () => string } = {
  'vanilla-extract': () => m.names_item_vanilla_extract(),
  flakes: () => m.names_item_flakes(),
  'truffle-extract': () => m.names_item_truffle_extract(),
  'fly-agaric': () => m.names_item_fly_agaric(),
}

export const MUSHROOM_NAME: { readonly [K in MushroomId]: () => string } = {
  'fly-agaric': () => m.names_item_fly_agaric(),
  truffle: () => m.names_item_truffle(),
}

const INFUSE_GOOD_WORDS: { readonly [K in Infusable['kind']]: () => readonly string[] } = {
  jam: () => [m.names_good_jam()],
  cask: () => [m.names_good_wine(), m.names_good_cider()],
  spirit: () => [m.names_good_spirits()],
  oil: () => [m.names_item_oil()],
  extract: () => [m.names_item_extract()],
}

export function infuseGoodsText(kinds: readonly Infusable['kind'][], type: 'conjunction' | 'disjunction'): string {
  return new Intl.ListFormat('en', { type }).format(kinds.flatMap(k => INFUSE_GOOD_WORDS[k]()))
}

export function goodsTaking(r: Reagent): string {
  return infuseGoodsText(
    INFUSABLE_KINDS.filter(k => INFUSE_REAGENTS[k].includes(r)),
    'disjunction',
  )
}

export function mushroomItem(id: MushroomId): Extract<Item, { kind: MushroomId }> {
  return { kind: id, count: 1 }
}

export const CONTAINER_NAME: { readonly [K in ContainerId]: () => string } = {
  bucket: () => m.names_container_bucket(),
  'large-bucket': () => m.names_container_large_bucket(),
}

export function cropName(id: CropId): string {
  return CROP_NAME[id]()
}

export type JamJar = { named: true; name: string } | { named: false; name: string }

export function jamJar(crop: JamCrop, named: boolean): JamJar {
  if (named && crop === 'raspberry') return { named: true, name: m.names_jam_black_raspberry() }
  if (named && crop === 'tomato') return { named: true, name: m.names_jam_san_marzano() }
  if (crop === 'tomato') return { named: true, name: m.names_item_ketchup() }
  return { named: false, name: m.hud_tool_jam({ name: cropName(crop) }) }
}

export function jamJarName(crop: JamCrop, named: boolean): string {
  return jamJar(crop, named).name
}

function infusedName(name: string, infused: boolean): string {
  return infused ? m.names_item_infused({ name }) : name
}

export function spiritName(spirit: SpiritKind, named: boolean): string {
  if (spirit === 'brandy' && named) return m.names_spirit_klosterneuburger()
  return SPIRIT_NAME[spirit]()
}

export function fruitMoney(it: { unitSale: number; count: number; freshness: number }, full: number): number {
  return it.unitSale * it.count * freshMul(it.freshness, full)
}

export function mergeUnitSale(a: { unitSale: number; count: number }, b: { unitSale: number; count: number }): number {
  return (a.unitSale * a.count + b.unitSale * b.count) / (a.count + b.count)
}

export function mergeFreshness(
  a: { freshness: number; count: number },
  b: { freshness: number; count: number },
): number {
  return (a.freshness * a.count + b.freshness * b.count) / (a.count + b.count)
}

export function toolName(hand: Hand): string {
  if (hand.kind === 'empty') return m.names_item_hand()
  const it = hand.item
  if (it.kind === 'shovel') return SHOVEL_NAME[it.id]()
  if (it.kind === 'pickaxe') return PICKAXE_NAME[it.id]()
  if (it.kind === 'container') return CONTAINER_NAME[it.id]()
  if (it.kind === 'fertilizer') return m.names_item_fertilizer()
  if (it.kind === 'compost') return m.names_item_compost()
  if (it.kind === 'seeds') {
    if (it.crop === 'grass') return m.names_item_grass_seed()
    return m.hud_tool_seed({ name: cropName(it.crop) })
  }
  if (it.kind === 'fruit') return cropVariety(it.crop, it.named)
  if (it.kind === 'sugar') return m.names_item_sugar()
  if (it.kind === 'spirit') return infusedName(spiritName(it.spirit, it.named), it.infused)
  if (it.kind === 'cask') return infusedName(caskName(it.cask, it.named), it.infused)
  if (it.kind === 'jam') return infusedName(jamJarName(it.crop, it.named), it.infused)
  if (it.kind === 'oil') return infusedName(m.names_item_oil(), it.infused)
  if (it.kind === 'flour') return m.names_item_flour()
  if (it.kind === 'bread') return m.names_item_bread()
  if (it.kind === 'honey') return m.names_item_honey()
  if (it.kind === 'roasted-coffee') return m.names_item_roasted_coffee()
  if (it.kind === 'ground-coffee') return m.names_item_ground_coffee()
  if (it.kind === 'soy-sauce') return m.names_item_soy_sauce()
  if (it.kind === 'extract') return infusedName(m.names_item_extract(), it.infused)
  if (it.kind === 'flakes') return m.names_item_flakes()
  if (it.kind === 'vanilla-extract') return m.names_item_vanilla_extract()
  if (it.kind === 'truffle-extract') return m.names_item_truffle_extract()
  if (it.kind === 'tree-seed') return m.hud_tool_seed({ name: cropVariety(it.tree, it.named) })
  if (it.kind === 'rotten') return rottenName(it.cls)
  if (it.kind === 'dead') return deadName(it.cls)
  if (it.kind === 'weed') return m.names_item_weed()
  if (it.kind === 'weed-spray') return m.names_item_weed_spray()
  if (it.kind === 'axe') return AXE_NAME[it.id]()
  if (it.kind === 'wood') return m.names_item_wood()
  if (it.kind === 'ash') return m.names_item_ash()
  if (it.kind === 'fly-agaric') return m.names_item_fly_agaric()
  if (it.kind === 'truffle') return m.names_item_truffle()
  if (it.kind === 'graft') return m.names_item_graft({ name: cropVariety(it.crop, it.named) })
  if (it.kind === 'grass') return m.names_item_cut_grass()
  if (it.kind === 'treasure') return m.names_item_treasure()
  if (it.kind === 'egg') return m.names_item_egg()
  if (it.kind === 'bones') return m.names_item_bones()
  return never(it)
}

export type TileSku = 'buy-tile-paved' | 'buy-tile-brick' | 'buy-tile-cobble' | 'buy-tile-asphalt' | 'buy-tile-rustic'

export function isTileSku(id: string): id is TileSku {
  return (
    id === 'buy-tile-paved' ||
    id === 'buy-tile-brick' ||
    id === 'buy-tile-cobble' ||
    id === 'buy-tile-asphalt' ||
    id === 'buy-tile-rustic'
  )
}

export type FloorSku = TileSku | 'buy-dig-pond' | 'buy-landfill'

export function isFloorSku(id: string): id is FloorSku {
  return isTileSku(id) || id === 'buy-dig-pond' || id === 'buy-landfill'
}

export function tileOfSku(id: TileSku): TileId {
  if (id === 'buy-tile-paved') return 'paved'
  if (id === 'buy-tile-brick') return 'brick'
  if (id === 'buy-tile-cobble') return 'cobble'
  if (id === 'buy-tile-rustic') return 'rustic'
  return 'asphalt'
}

export const TILE_NAME: { readonly [K in TileId]: () => string } = {
  asphalt: () => m.names_tile_asphalt(),
  paved: () => m.names_tile_paved(),
  brick: () => m.names_tile_brick(),
  cobble: () => m.names_tile_cobble(),
  rustic: () => m.names_tile_rustic(),
}

const PLACE_NAME = {
  water: () => m.names_face_water(),
  pumpjack: () => m.names_face_pumpjack(),
  chest: () => m.names_building_chest(),
  grinder: () => m.names_building_grinder(),
  'compost-box': () => m.names_building_compost_box(),
  well: () => m.names_building_well(),
  pipe: () => m.names_building_pipe(),
  sprinkler: () => m.names_building_sprinkler(),
  'sprinkler-vert': () => m.names_building_sprinkler_vert(),
  'sprinkler-large': () => m.names_building_sprinkler_large(),
  valve: () => m.names_building_valve(),
  tap: () => m.names_building_tap(),
  mill: () => m.names_building_mill(),
  'jam-machine': () => m.names_building_jam(),
  still: () => m.names_building_still(),
  furnace: () => m.names_building_furnace(),
  station: () => m.names_building_station(),
  infuser: () => m.names_building_infuser(),
  necronomicon: () => m.names_building_necronomicon(),
  sorter: () => m.names_building_sorter(),
  barrel: () => m.names_building_barrel(),
  freezer: () => m.names_building_freezer(),
  beehive: () => m.names_building_beehive(),
  'chicken-coop': () => m.names_building_chicken_coop(),
  hangar: () => m.names_building_hangar(),
  refuel: () => m.names_building_refuel(),
  'silo-seed': () => m.names_building_silo_seed(),
  'silo-spray': () => m.names_building_silo_spray(),
  'silo-produce': () => m.names_building_silo_produce(),
  warehouse: () => m.names_building_warehouse(),
  lever: () => m.names_sensor_lever(),
  button: () => m.names_sensor_button(),
  lamp: () => m.names_sensor_lamp(),
  or: () => m.names_sensor_or(),
  and: () => m.names_sensor_and(),
  logic: () => m.names_sensor_logic(),
  not: () => m.names_sensor_not(),
  pulser: () => m.names_sensor_pulser(),
  counter: () => m.names_sensor_counter(),
  'sensor-water': () => m.names_sensor_water(),
  'sensor-fert': () => m.names_sensor_fert(),
  'sensor-harvest': () => m.names_sensor_harvest(),
  'sensor-day': () => m.names_sensor_day(),
  'sensor-variety': () => m.names_sensor_variety(),
  'sensor-weather': () => m.names_sensor_weather(),
  'water-system': () => m.names_sensor_water_system(),
  'vehicle-detector': () => m.names_sensor_vehicle_detector(),
  'traffic-light': () => m.names_sensor_traffic_light(),
  dispatch: () => m.names_sensor_dispatch(),
  delete: () => m.names_face_demolish(),
  fence: () => m.names_building_fence(),
  'dig-pond': () => m.names_sku_buy_dig_pond(),
  landfill: () => m.names_sku_buy_landfill(),
  'weather-station': () => m.names_building_weather_station(),
} as const

export function namedLabel(named: boolean): string {
  return named ? m.sensors_variant() : m.sensors_base()
}

export function spiritMul(spirit: SpiritKind, named: boolean): number {
  return spirit === 'mixed' ? 1 : purposeMul(CROP_OF_SPIRIT[spirit], named, 'alcohol')
}

export function faceName(face: Face): string {
  switch (face.kind) {
    case 'tile':
      return TILE_NAME[face.tile]()
    case 'fuel':
      return m.names_item_fuel()
    case 'water':
    case 'pumpjack':
    case 'chest':
    case 'grinder':
    case 'compost-box':
    case 'well':
    case 'pipe':
    case 'sprinkler':
    case 'sprinkler-vert':
    case 'sprinkler-large':
    case 'valve':
    case 'tap':
    case 'mill':
    case 'jam-machine':
    case 'still':
    case 'furnace':
    case 'station':
    case 'infuser':
    case 'necronomicon':
    case 'sorter':
    case 'barrel':
    case 'freezer':
    case 'beehive':
    case 'chicken-coop':
    case 'hangar':
    case 'refuel':
    case 'silo-seed':
    case 'silo-spray':
    case 'silo-produce':
    case 'warehouse':
    case 'lever':
    case 'button':
    case 'lamp':
    case 'or':
    case 'and':
    case 'logic':
    case 'not':
    case 'pulser':
    case 'counter':
    case 'sensor-water':
    case 'sensor-fert':
    case 'sensor-harvest':
    case 'sensor-day':
    case 'sensor-variety':
    case 'sensor-weather':
    case 'water-system':
    case 'vehicle-detector':
    case 'traffic-light':
    case 'dispatch':
    case 'delete':
    case 'fence':
    case 'dig-pond':
    case 'landfill':
    case 'weather-station':
      return PLACE_NAME[face.kind]()
    default:
      return toolName({ kind: 'hold', item: face })
  }
}

export function countMul(name: string, mul: number, count: number): string {
  const n = Math.visualRound(mul)
  return n === 1 ? m.hud_line_count({ name, count }) : m.hud_line_count_mul({ name, mul: n, count })
}

export function caskMulOf(item: { cask: CaskId; quality: number; unitSale: number }): number {
  return item.unitSale / (CASK_SALE[item.cask] * qualityMul(item.quality))
}

export const CASK_NAME: { readonly [K in CaskId]: () => string } = {
  wine: () => m.names_cask_wine(),
  cider: () => m.names_cask_cider(),
}

export function caskName(cask: CaskId, named: boolean): string {
  const name = CASK_NAME[cask]()
  return named ? m.names_cask_premium({ name: name.toLowerCase() }) : name
}

export const SPIRIT_NAME: { readonly [K in SpiritKind]: () => string } = {
  vodka: () => m.names_spirit_vodka(),
  beer: () => m.names_spirit_beer(),
  brandy: () => m.names_spirit_brandy(),
  mixed: () => m.names_spirit_mixed(),
}

export function rottenName(cls: CropClass): string {
  return m.hud_tool_rotten({ cls: CLASS_NAME[cls]() })
}

export function deadName(cls: CropClass): string {
  return m.hud_tool_dead({ cls: CLASS_NAME[cls]() })
}

export function itemLine(item: Item, _mods: readonly Modifier[]): string {
  if (item.kind === 'shovel') {
    return m.hud_line_uses({ name: SHOVEL_NAME[item.id](), left: item.usesLeft, uses: SHOVELS[item.id].uses })
  }
  if (item.kind === 'pickaxe') {
    return m.hud_line_uses({ name: PICKAXE_NAME[item.id](), left: item.usesLeft, uses: PICKAXES[item.id].uses })
  }
  if (item.kind === 'container') {
    return m.hud_line_liters({
      name: CONTAINER_NAME[item.id](),
      liters: Math.visualRound(item.liters),
      capacity: item.capacityLiters,
    })
  }
  if (item.kind === 'fertilizer') {
    return m.hud_line_liters({
      name: m.names_item_fertilizer(),
      liters: Math.visualRound(item.liters),
      capacity: item.capacityLiters,
    })
  }
  if (item.kind === 'compost') {
    return m.hud_line_liters({
      name: m.names_item_compost(),
      liters: Math.visualRound(item.liters),
      capacity: item.capacityLiters,
    })
  }
  if (item.kind === 'seeds') {
    if (item.crop === 'grass') return m.hud_line_grass_seed({ name: m.names_item_grass_seed(), count: item.count })
    return `${m.hud_line_seed({ name: cropVariety(item.crop, item.named), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'fruit') {
    return `${m.hud_line_fruit({
      name: cropVariety(item.crop, item.named),
      count: item.count,
      pct: Math.floor(item.freshness * 100),
    })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'sugar') {
    return `${m.hud_line_sugar({ name: m.names_item_sugar(), liters: Math.visualRound(item.liters) })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'spirit') {
    const line = countMul(infusedName(spiritName(item.spirit, item.named), item.infused), spiritMul(item.spirit, item.named), item.count)
    return `${line} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'cask') {
    const line = countMul(infusedName(caskName(item.cask, item.named), item.infused), caskMulOf(item), item.count)
    return `${line} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'jam') {
    const line = countMul(infusedName(jamJarName(item.crop, item.named), item.infused), purposeMul(item.crop, item.named, 'processed'), item.count)
    return `${line} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'oil') {
    return `${m.hud_line_count({ name: infusedName(m.names_item_oil(), item.infused), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'flour') {
    return `${m.hud_line_count({ name: m.names_item_flour(), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'bread') {
    return `${m.hud_line_count({ name: m.names_item_bread(), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'honey') return m.hud_line_count({ name: m.names_item_honey(), count: item.count })
  if (item.kind === 'roasted-coffee' || item.kind === 'ground-coffee' || item.kind === 'soy-sauce') {
    return `${m.hud_line_count({ name: toolName({ kind: 'hold', item }), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'extract') {
    return m.hud_line_liters({
      name: infusedName(m.names_item_extract(), item.infused),
      liters: Math.visualRound(item.liters),
      capacity: item.capacityLiters,
    })
  }
  if (item.kind === 'truffle-extract') return m.hud_line_count({ name: m.names_item_truffle_extract(), count: item.count })
  if (item.kind === 'flakes') {
    return `${m.hud_line_count({ name: m.names_item_flakes(), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'vanilla-extract') {
    return `${m.hud_line_count({ name: m.names_item_vanilla_extract(), count: item.count })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'tree-seed') {
    return `${m.hud_line_tree_seed({ name: cropVariety(item.tree, item.named) })} ${m.hud_quality_pct({ n: Math.floor(item.quality * 100) })}`
  }
  if (item.kind === 'graft') {
    return m.hud_held_graft({
      name: cropVariety(item.crop, item.named),
      count: item.count,
      q: Math.floor(item.quality * 100),
    })
  }
  if (item.kind === 'rotten') return m.hud_line_compost({ name: rottenName(item.cls), count: item.count })
  if (item.kind === 'dead') return m.hud_line_compost({ name: deadName(item.cls), count: item.count })
  if (item.kind === 'weed') return m.hud_line_compost({ name: m.names_item_weed(), count: item.count })
  if (item.kind === 'weed-spray') {
    return m.hud_line_liters({
      name: m.names_item_weed_spray(),
      liters: Math.visualRound(item.liters),
      capacity: item.capacityLiters,
    })
  }
  if (item.kind === 'axe') {
    return m.hud_line_uses({ name: AXE_NAME[item.id](), left: item.usesLeft, uses: AXES[item.id].uses })
  }
  if (item.kind === 'wood') return m.hud_line_count({ name: m.names_item_wood(), count: item.count })
  if (item.kind === 'ash') return m.hud_line_compost({ name: m.names_item_ash(), count: item.count })
  if (item.kind === 'fly-agaric') return m.hud_line_compost({ name: m.names_item_fly_agaric(), count: item.count })
  if (item.kind === 'truffle') return m.hud_line_compost({ name: m.names_item_truffle(), count: item.count })
  if (item.kind === 'grass') return m.hud_line_compost({ name: m.names_item_cut_grass(), count: item.count })
  if (item.kind === 'treasure') return m.hud_line_treasure({ coins: item.coins })
  if (item.kind === 'egg') return m.hud_line_count({ name: m.names_item_egg(), count: item.count })
  if (item.kind === 'bones') return m.hud_line_count({ name: m.names_item_bones(), count: item.count })
  return never(item)
}

export type Gauge = { label: string; value: number; max: number }

export function itemGauge(item: Item): Gauge | undefined {
  if (item.kind === 'shovel') {
    return { label: m.hud_durability(), value: item.usesLeft, max: SHOVELS[item.id].uses }
  }
  if (item.kind === 'pickaxe') {
    return { label: m.hud_durability(), value: item.usesLeft, max: PICKAXES[item.id].uses }
  }
  if (item.kind === 'axe') return { label: m.hud_durability(), value: item.usesLeft, max: AXES[item.id].uses }
  if (
    item.kind === 'container' ||
    item.kind === 'fertilizer' ||
    item.kind === 'compost' ||
    item.kind === 'weed-spray' ||
    item.kind === 'extract'
  ) {
    return { label: m.hud_content(), value: item.liters, max: item.capacityLiters }
  }
  return undefined
}

export function heldText(hand: Hand, mods: readonly Modifier[]): string {
  if (hand.kind === 'empty') return m.hud_held_empty()
  return itemLine(hand.item, mods)
}

const SKU_LABEL: { readonly [K in SkuId]: () => string } = {
  'pack-carrot': () => m.names_sku_pack_carrot(),
  'pack-potato': () => m.names_sku_pack_potato(),
  'pack-wheat': () => m.names_sku_pack_wheat(),
  'pack-tomato': () => m.names_sku_pack_tomato(),
  'pack-raspberry': () => m.names_sku_pack_raspberry(),
  'pack-grape': () => m.names_sku_pack_grape(),
  'pack-sugar-cane': () => m.names_sku_pack_sugar_cane(),
  'pack-chilli': () => m.names_sku_pack_chilli(),
  'pack-soybean': () => m.names_sku_pack_soybean(),
  'pack-lavender': () => m.names_sku_pack_lavender(),
  'pack-coffee': () => m.names_sku_pack_coffee(),
  'buy-shovel': () => m.names_sku_buy_shovel(),
  'buy-better-shovel': () => m.names_sku_buy_better_shovel(),
  'buy-pickaxe': () => m.names_sku_buy_pickaxe(),
  'buy-better-pickaxe': () => m.names_sku_buy_better_pickaxe(),
  'buy-bucket': () => m.names_sku_buy_bucket(),
  'buy-bucket-large': () => m.names_sku_buy_bucket_large(),
  'buy-fertilizer': () => m.names_sku_buy_fertilizer(),
  'buy-weed-spray': () => m.names_sku_buy_weed_spray(),
  'buy-compost-box': () => m.names_sku_buy_compost_box(),
  'buy-pumpjack': () => m.names_sku_buy_pumpjack(),
  'buy-chest': () => m.names_sku_buy_chest(),
  'buy-grinder': () => m.names_sku_buy_grinder(),
  'buy-pipe': () => m.names_sku_buy_pipe(),
  'buy-sprinkler': () => m.names_sku_buy_sprinkler(),
  'buy-sprinkler-vert': () => m.names_sku_buy_sprinkler_vert(),
  'buy-sprinkler-large': () => m.names_sku_buy_sprinkler_large(),
  'buy-well': () => m.names_sku_buy_well(),
  'buy-valve': () => m.names_sku_buy_valve(),
  'buy-tap': () => m.names_sku_buy_tap(),
  'buy-tile-paved': () => m.names_sku_buy_tile_paved(),
  'buy-tile-brick': () => m.names_sku_buy_tile_brick(),
  'buy-tile-cobble': () => m.names_sku_buy_tile_cobble(),
  'buy-tile-asphalt': () => m.names_sku_buy_tile_asphalt(),
  'buy-tile-rustic': () => m.names_sku_buy_tile_rustic(),
  'buy-dig-pond': () => m.names_sku_buy_dig_pond(),
  'buy-landfill': () => m.names_sku_buy_landfill(),
  'buy-fence': () => m.names_sku_buy_fence(),
  'pack-grass': () => m.names_sku_pack_grass(),
  'buy-mill': () => m.names_sku_buy_mill(),
  'buy-jam': () => m.names_sku_buy_jam(),
  'buy-still': () => m.names_sku_buy_still(),
  'buy-barrel': () => m.names_sku_buy_barrel(),
  'buy-freezer': () => m.names_sku_buy_freezer(),
  'buy-freezer-large': () => m.names_sku_buy_freezer_large(),
  'buy-beehive': () => m.names_sku_buy_beehive(),
  'buy-chicken-coop': () => m.names_sku_buy_chicken_coop(),
  'buy-sugar': () => m.names_sku_buy_sugar(),
  'buy-hangar': () => m.names_sku_buy_hangar(),
  'buy-refuel': () => m.names_sku_buy_refuel(),
  'buy-silo-seed': () => m.names_sku_buy_silo_seed(),
  'buy-silo-spray': () => m.names_sku_buy_silo_spray(),
  'buy-silo-produce': () => m.names_sku_buy_silo_produce(),
  'buy-warehouse': () => m.names_sku_buy_warehouse(),
  'buy-lever': () => m.names_sku_buy_lever(),
  'buy-button': () => m.names_sku_buy_button(),
  'buy-lamp': () => m.names_sku_buy_lamp(),
  'buy-or': () => m.names_sku_buy_or(),
  'buy-and': () => m.names_sku_buy_and(),
  'buy-logic': () => m.names_sku_buy_logic(),
  'buy-not': () => m.names_sku_buy_not(),
  'buy-pulser': () => m.names_sku_buy_pulser(),
  'buy-counter': () => m.names_sku_buy_counter(),
  'buy-sensor-water': () => m.names_sku_buy_sensor_water(),
  'buy-sensor-fert': () => m.names_sku_buy_sensor_fert(),
  'buy-sensor-harvest': () => m.names_sku_buy_sensor_harvest(),
  'buy-sensor-day': () => m.names_sku_buy_sensor_day(),
  'buy-sensor-variety': () => m.names_sku_buy_sensor_variety(),
  'buy-sensor-weather': () => m.names_sku_buy_sensor_weather(),
  'buy-water-system': () => m.names_sku_buy_water_system(),
  'buy-vehicle-detector': () => m.names_sku_buy_vehicle_detector(),
  'buy-traffic-light': () => m.names_sku_buy_traffic_light(),
  'buy-dispatch': () => m.names_sku_buy_dispatch(),
  'buy-furnace': () => m.names_sku_buy_furnace(),
  'buy-axe': () => m.names_sku_buy_axe(),
  'buy-chainsaw': () => m.names_sku_buy_chainsaw(),
  'buy-research-station': () => m.names_sku_buy_research_station(),
  'buy-infuser': () => m.names_sku_buy_infuser(),
  'buy-necronomicon': () => m.names_sku_buy_necronomicon(),
  'buy-sorter': () => m.names_sku_buy_sorter(),
}

export function skuLabel(id: SkuId): string {
  return SKU_LABEL[id]()
}

const PACK_N = 5
const FREEZER_PCT = (1 - FREEZER_ROT_MUL) * 100

function skuText(pace: number): { readonly [K in SkuId]: () => string } {
  const sec = (n: number) => n / pace
  const work = <T extends { workSeconds: number }>(t: T): T => ({ ...t, workSeconds: sec(t.workSeconds) })
  return {
  'pack-carrot': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('carrot') }),
  'pack-potato': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('potato') }),
  'pack-wheat': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('wheat') }),
  'pack-tomato': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('tomato') }),
  'pack-raspberry': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('raspberry') }),
  'pack-grape': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('grape') }),
  'pack-sugar-cane': () => m.catalog_sku_pack_sugar_cane({ n: PACK_N, name: cropName('sugar-cane') }),
  'pack-chilli': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('chilli') }),
  'pack-soybean': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('soybean') }),
  'pack-lavender': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('lavender') }),
  'pack-coffee': () => m.catalog_sku_pack({ n: PACK_N, name: cropName('coffee') }),
  'buy-shovel': () => m.catalog_shovel(work(SHOVELS.shovel)),
  'buy-better-shovel': () => m.catalog_better_shovel(work(SHOVELS['better-shovel'])),
  'buy-pickaxe': () => m.catalog_pickaxe(work(PICKAXES.pickaxe)),
  'buy-better-pickaxe': () => m.catalog_better_pickaxe(work(PICKAXES['better-pickaxe'])),
  'buy-bucket': () => m.catalog_bucket({ n: CONTAINERS.bucket.capacityLiters, plot: SOIL_WATER_MID }),
  'buy-bucket-large': () => m.catalog_bucket({ n: CONTAINERS['large-bucket'].capacityLiters, plot: SOIL_WATER_MID }),
  'buy-fertilizer': () => m.catalog_sku_buy_fertilizer({ n: FERT_BAG_LITERS }),
  'buy-weed-spray': () => m.catalog_weed_spray({ n: WEED_SPRAY_BAG }),
  'buy-compost-box': () =>
    m.catalog_sku_buy_compost_box({ need: COMPOST_NEED, liters: COMPOST_LITERS, seconds: sec(COMPOST_SECONDS) }),
  'buy-pumpjack': () => m.catalog_pumpjack({ rate: SOURCE.pump.rate * DAY_SECONDS, cap: SOURCE.pump.capacity }),
  'buy-chest': () => m.catalog_chest({ n: CHEST_SLOTS }),
  'buy-grinder': () => m.catalog_grinder({ min: GRIND_MIN, max: GRIND_MAX, workSeconds: sec(GRIND_WORK) }),
  'buy-pipe': () => m.catalog_pipe(),
  'buy-sprinkler': () => m.catalog_sprinkler({ w: 2, h: 2, day: SPRINKLER_TILE_DAY }),
  'buy-sprinkler-vert': () => m.catalog_sprinkler_vert({ w: 4, h: 2, day: SPRINKLER_TILE_DAY }),
  'buy-sprinkler-large': () => m.catalog_sprinkler_large({ w: 4, h: 4, day: SPRINKLER_TILE_DAY }),
  'buy-well': () => m.catalog_well({ rate: SOURCE.well.rate * DAY_SECONDS, cap: SOURCE.well.capacity }),
  'buy-valve': () => m.catalog_valve(),
  'buy-tap': () => m.catalog_tap({ rate: TAP_RATE }),
  'buy-tile-paved': () => m.catalog_sku_buy_tile(),
  'buy-tile-brick': () => m.catalog_sku_buy_tile(),
  'buy-tile-cobble': () => m.catalog_sku_buy_tile(),
  'buy-tile-asphalt': () => m.catalog_sku_buy_tile(),
  'buy-tile-rustic': () => m.catalog_sku_buy_tile(),
  'buy-dig-pond': () => m.catalog_sku_buy_dig_pond(),
  'buy-landfill': () => m.catalog_sku_buy_landfill(),
  'buy-fence': () => m.catalog_sku_buy_fence(),
  'pack-grass': () => m.catalog_sku_pack_grass({ n: GRASS_PACK }),
  'buy-mill': () =>
    m.catalog_sku_buy_mill({
      cane: MILL_IN,
      grass: MILL_GRASS,
      work: sec(MILL_WORK),
      olive: sec(MILL_OLIVE_WORK),
      wheat: sec(MILL_WHEAT_WORK),
      grassWork: sec(MILL_GRASS_WORK),
      bag: SUGAR_BAG,
      sale: SUGAR_MILL,
    }),
  'buy-jam': () => m.catalog_sku_buy_jam({ fruit: JAM_IN, seconds: sec(JAM_SECONDS), buffer: JAM_BUFFER }),
  'buy-still': () => m.catalog_sku_buy_still({ cap: STILL_CAP, water: STILL_WATER, seconds: sec(STILL_SECONDS) }),
  'buy-barrel': () => m.catalog_sku_buy_barrel({ mature: sec(BARREL_MATURE), age: sec(BARREL_AGE) }),
  'buy-freezer': () => m.catalog_sku_buy_freezer({ n: FREEZER_SLOTS, pct: FREEZER_PCT }),
  'buy-freezer-large': () => m.catalog_sku_buy_freezer_large({ n: FREEZER_LARGE_SLOTS, pct: FREEZER_PCT }),
  'buy-beehive': () => m.catalog_sku_buy_beehive({ n: HIVE_REACH * 2 + 1 }),
  'buy-chicken-coop': () => m.catalog_sku_buy_chicken_coop({ n: ANIMALS.chicken.houseCap }),
  'buy-sugar': () => m.catalog_sku_buy_sugar({ bag: SUGAR_BAG, sale: SUGAR_SHOP }),
  'buy-hangar': () => m.catalog_hangar({ w: HANGAR_W, h: HANGAR_H }),
  'buy-refuel': () => m.catalog_refuel({ batch: FUEL_BATCH }),
  'buy-silo-seed': () => m.catalog_silo_seed({ cap: SILO_FIELD_SEED_CAP }),
  'buy-silo-spray': () => m.catalog_silo_spray({ cap: SILO_FIELD_ADDITIVE_CAP }),
  'buy-silo-produce': () => m.catalog_silo_produce({ slots: PRODUCE_SLOTS }),
  'buy-warehouse': () => m.catalog_warehouse(),
  'buy-lever': () => m.catalog_lever(),
  'buy-button': () => m.catalog_button(),
  'buy-lamp': () => m.catalog_lamp(),
  'buy-or': () => m.catalog_or(),
  'buy-and': () => m.catalog_and(),
  'buy-logic': () => m.catalog_logic(),
  'buy-not': () => m.catalog_not(),
  'buy-pulser': () => m.catalog_pulser(),
  'buy-counter': () => m.catalog_counter(),
  'buy-sensor-water': () => m.catalog_sensor_water(),
  'buy-sensor-fert': () => m.catalog_sensor_fert(),
  'buy-sensor-harvest': () => m.catalog_sensor_harvest(),
  'buy-sensor-day': () => m.catalog_sensor_day(),
  'buy-sensor-variety': () => m.catalog_sensor_variety(),
  'buy-sensor-weather': () => m.catalog_sensor_weather(),
  'buy-water-system': () => m.catalog_water_system(),
  'buy-vehicle-detector': () => m.catalog_vehicle_detector(),
  'buy-traffic-light': () => m.catalog_traffic_light(),
  'buy-dispatch': () => m.catalog_dispatch(),
  'buy-furnace': () =>
    m.catalog_sku_buy_furnace({ need: FURNACE_NEED, seconds: sec(FURNACE_SECONDS), ash: FURNACE_ASH, cap: FURNACE_CAP }),
  'buy-axe': () => m.catalog_axe(work(AXES.axe)),
  'buy-chainsaw': () => m.catalog_chainsaw(work(AXES.chainsaw)),
  'buy-research-station': () => m.catalog_sku_buy_research_station({ seconds: sec(STATION_SECONDS_BASE) }),
  'buy-infuser': () =>
    m.catalog_sku_buy_infuser({
      goods: infuseGoodsText(
        INFUSABLE_KINDS.filter(k => k !== 'extract'),
        'disjunction',
      ),
      seconds: sec(INFUSE_SECONDS),
      extract: sec(INFUSE_EXTRACT_SECONDS),
    }),
  'buy-necronomicon': () => m.catalog_sku_buy_necronomicon(),
  'buy-sorter': () => m.catalog_sku_buy_sorter(),
  }
}

export function skuDesc(id: SkuId, pace: number): string {
  return skuText(pace)[id]()
}

export function itemTip(item: Item): string {
  if (item.kind === 'graft') return `${itemLine(item, [])}
${m.catalog_graft()}`
  return itemLine(item, [])
}

export function makeShovel(id: ShovelId): Item {
  const d = SHOVELS[id]
  return { kind: 'shovel', id, usesLeft: d.uses, workSeconds: d.workSeconds }
}

export function makePickaxe(id: PickaxeId): Item {
  const d = PICKAXES[id]
  return { kind: 'pickaxe', id, usesLeft: d.uses, workSeconds: d.workSeconds }
}

export function makeAxe(id: AxeId): Item {
  const d = AXES[id]
  return { kind: 'axe', id, usesLeft: d.uses, workSeconds: d.workSeconds }
}

export function makeContainer(id: ContainerId, liters: number): Item {
  return { kind: 'container', id, liters, capacityLiters: CONTAINERS[id].capacityLiters }
}

export function makeFertilizer(): Item {
  return { kind: 'fertilizer', liters: FERT_BAG_LITERS, capacityLiters: FERT_BAG_LITERS }
}

export function makeCompost(): Item {
  return { kind: 'compost', liters: COMPOST_LITERS, capacityLiters: COMPOST_LITERS }
}

export function makeExtract(infused: boolean): Extract<Item, { kind: 'extract' }> {
  return { kind: 'extract', liters: EXTRACT_BAG_LITERS, capacityLiters: EXTRACT_BAG_LITERS, infused }
}

export function makeSugar(liters: number, capacityLiters: number, unitSale: number, quality = 0): Item {
  return { kind: 'sugar', liters, capacityLiters, unitSale, quality }
}

export function skuItem(id: SkuId): Face {
  switch (id) {
    case 'pack-carrot':
      return { kind: 'seeds', crop: 'carrot', named: false, quality: 0, count: 5 }
    case 'pack-potato':
      return { kind: 'seeds', crop: 'potato', named: false, quality: 0, count: 5 }
    case 'pack-wheat':
      return { kind: 'seeds', crop: 'wheat', named: false, quality: 0, count: 5 }
    case 'pack-tomato':
      return { kind: 'seeds', crop: 'tomato', named: false, quality: 0, count: 5 }
    case 'pack-raspberry':
      return { kind: 'seeds', crop: 'raspberry', named: false, quality: 0, count: 5 }
    case 'pack-grape':
      return { kind: 'seeds', crop: 'grape', named: false, quality: 0, count: 5 }
    case 'pack-sugar-cane':
      return { kind: 'seeds', crop: 'sugar-cane', named: false, quality: 0, count: 5 }
    case 'pack-chilli':
      return { kind: 'seeds', crop: 'chilli', named: false, quality: 0, count: 5 }
    case 'pack-soybean':
      return { kind: 'seeds', crop: 'soybean', named: false, quality: 0, count: 5 }
    case 'pack-lavender':
      return { kind: 'seeds', crop: 'lavender', named: false, quality: 0, count: 5 }
    case 'pack-coffee':
      return { kind: 'seeds', crop: 'coffee', named: false, quality: 0, count: 5 }
    case 'buy-shovel':
      return makeShovel('shovel')
    case 'buy-better-shovel':
      return makeShovel('better-shovel')
    case 'buy-pickaxe':
      return makePickaxe('pickaxe')
    case 'buy-better-pickaxe':
      return makePickaxe('better-pickaxe')
    case 'buy-axe':
      return makeAxe('axe')
    case 'buy-chainsaw':
      return makeAxe('chainsaw')
    case 'buy-bucket':
      return makeContainer('bucket', CONTAINERS.bucket.capacityLiters)
    case 'buy-bucket-large':
      return makeContainer('large-bucket', CONTAINERS['large-bucket'].capacityLiters)
    case 'buy-fertilizer':
      return makeFertilizer()
    case 'buy-weed-spray':
      return { kind: 'weed-spray', liters: WEED_SPRAY_BAG, capacityLiters: WEED_SPRAY_BAG }
    case 'buy-compost-box':
      return { kind: 'compost-box' }
    case 'buy-pumpjack':
      return { kind: 'pumpjack' }
    case 'buy-chest':
      return { kind: 'chest' }
    case 'buy-grinder':
      return { kind: 'grinder' }
    case 'buy-pipe':
      return { kind: 'pipe' }
    case 'buy-sprinkler':
      return { kind: 'sprinkler' }
    case 'buy-sprinkler-vert':
      return { kind: 'sprinkler-vert' }
    case 'buy-sprinkler-large':
      return { kind: 'sprinkler-large' }
    case 'buy-well':
      return { kind: 'well' }
    case 'buy-valve':
      return { kind: 'valve' }
    case 'buy-tap':
      return { kind: 'tap' }
    case 'buy-tile-paved':
      return { kind: 'tile', tile: 'paved' }
    case 'buy-tile-brick':
      return { kind: 'tile', tile: 'brick' }
    case 'buy-tile-cobble':
      return { kind: 'tile', tile: 'cobble' }
    case 'buy-tile-asphalt':
      return { kind: 'tile', tile: 'asphalt' }
    case 'buy-tile-rustic':
      return { kind: 'tile', tile: 'rustic' }
    case 'buy-dig-pond':
      return { kind: 'dig-pond' }
    case 'buy-landfill':
      return { kind: 'landfill' }
    case 'buy-fence':
      return { kind: 'fence' }
    case 'pack-grass':
      return { kind: 'seeds', crop: 'grass', named: false, quality: 0, count: GRASS_PACK }
    case 'buy-mill':
      return { kind: 'mill' }
    case 'buy-jam':
      return { kind: 'jam-machine' }
    case 'buy-still':
      return { kind: 'still' }
    case 'buy-furnace':
      return { kind: 'furnace' }
    case 'buy-research-station':
      return { kind: 'station' }
    case 'buy-infuser':
      return { kind: 'infuser' }
    case 'buy-necronomicon':
      return { kind: 'necronomicon' }
    case 'buy-sorter':
      return { kind: 'sorter' }
    case 'buy-barrel':
      return { kind: 'barrel' }
    case 'buy-freezer':
      return { kind: 'freezer', slots: FREEZER_SLOTS }
    case 'buy-freezer-large':
      return { kind: 'freezer', slots: FREEZER_LARGE_SLOTS }
    case 'buy-beehive':
      return { kind: 'beehive' }
    case 'buy-chicken-coop':
      return { kind: 'chicken-coop' }
    case 'buy-sugar':
      return makeSugar(SUGAR_BAG, SUGAR_BAG, SUGAR_SHOP)
    case 'buy-hangar':
      return { kind: 'hangar' }
    case 'buy-refuel':
      return { kind: 'refuel' }
    case 'buy-silo-seed':
      return { kind: 'silo-seed' }
    case 'buy-silo-spray':
      return { kind: 'silo-spray' }
    case 'buy-silo-produce':
      return { kind: 'silo-produce' }
    case 'buy-warehouse':
      return { kind: 'warehouse' }
    case 'buy-lever':
      return { kind: 'lever' }
    case 'buy-button':
      return { kind: 'button' }
    case 'buy-lamp':
      return { kind: 'lamp' }
    case 'buy-or':
      return { kind: 'or' }
    case 'buy-and':
      return { kind: 'and' }
    case 'buy-logic':
      return { kind: 'logic' }
    case 'buy-not':
      return { kind: 'not' }
    case 'buy-pulser':
      return { kind: 'pulser' }
    case 'buy-counter':
      return { kind: 'counter' }
    case 'buy-sensor-water':
      return { kind: 'sensor-water' }
    case 'buy-sensor-fert':
      return { kind: 'sensor-fert' }
    case 'buy-sensor-harvest':
      return { kind: 'sensor-harvest' }
    case 'buy-sensor-day':
      return { kind: 'sensor-day' }
    case 'buy-sensor-variety':
      return { kind: 'sensor-variety' }
    case 'buy-sensor-weather':
      return { kind: 'sensor-weather' }
    case 'buy-water-system':
      return { kind: 'water-system' }
    case 'buy-vehicle-detector':
      return { kind: 'vehicle-detector' }
    case 'buy-traffic-light':
      return { kind: 'traffic-light' }
    case 'buy-dispatch':
      return { kind: 'dispatch' }
  }
}

export function fruitStack(
  crop: GrownCrop,
  named: boolean,
  quality: number,
  count: number,
  unitSale: number,
  freshness: number,
  cut: boolean,
): FruitStack {
  return { crop, named, quality, count, unitSale, freshness, cut }
}

export function mergeQuality(
  a: { quality: number; count: number },
  b: { quality: number; count: number },
): number {
  return (a.quality * a.count + b.quality * b.count) / (a.count + b.count)
}

export type Countable = Extract<Item, { count: number }>

export function countable(item: Item): item is Countable {
  return 'count' in item
}

export function crafted(item: Countable): boolean {
  return (
    item.kind === 'spirit' ||
    item.kind === 'cask' ||
    item.kind === 'jam' ||
    item.kind === 'oil' ||
    item.kind === 'flour' ||
    item.kind === 'flakes' ||
    item.kind === 'vanilla-extract' ||
    item.kind === 'truffle-extract' ||
    item.kind === 'bread' ||
    item.kind === 'honey' ||
    item.kind === 'roasted-coffee' ||
    item.kind === 'ground-coffee' ||
    item.kind === 'soy-sauce'
  )
}

export function stackable(a: Countable, b: Countable): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'seeds' || a.kind === 'fruit') {
    const o = b as Extract<Countable, { crop: CropId | AnnualId; named: boolean }>
    return a.crop === o.crop && a.named === o.named
  }
  if (a.kind === 'spirit') {
    return a.spirit === (b as typeof a).spirit && a.named === (b as typeof a).named && a.infused === (b as typeof a).infused
  }
  if (a.kind === 'cask') {
    return a.cask === (b as typeof a).cask && a.named === (b as typeof a).named && a.infused === (b as typeof a).infused
  }
  if (a.kind === 'jam') {
    return a.crop === (b as typeof a).crop && a.named === (b as typeof a).named && a.infused === (b as typeof a).infused
  }
  if (a.kind === 'oil') return a.infused === (b as typeof a).infused
  if (a.kind === 'graft') return a.crop === (b as typeof a).crop && a.named === (b as typeof a).named
  if (a.kind === 'rotten' || a.kind === 'dead') return a.cls === (b as typeof a).cls
  return true
}

export function mergeInto(a: Countable, b: Countable, n: number): void {
  if (a.kind === 'rotten' && b.kind === 'rotten') {
    a.createdAt = a.createdAt < b.createdAt ? a.createdAt : b.createdAt
  }
  if (a.kind === 'fruit' && b.kind === 'fruit') {
    const part = { ...b, count: n }
    a.unitSale = mergeUnitSale(a, part)
    a.freshness = mergeFreshness(a, part)
    a.quality = mergeQuality(a, part)
    a.cut = a.cut || b.cut
  } else if ('unitSale' in a && 'unitSale' in b) {
    a.unitSale = mergeUnitSale(a, { ...b, count: n })
    if ('quality' in a && 'quality' in b) a.quality = mergeQuality(a, { ...b, count: n })
  } else if ('quality' in a && 'quality' in b) {
    a.quality = mergeQuality(a, { ...b, count: n })
  }
  a.count += n
}

export function cargoCount(item: Item): number {
  if (item.kind === 'seeds' || item.kind === 'fruit' || item.kind === 'dead' || item.kind === 'rotten' || item.kind === 'weed') {
    return item.count
  }
  return 0
}

function copyItem(item: Item): Item {
  switch (item.kind) {
    case 'shovel':
    case 'pickaxe':
    case 'container':
    case 'fertilizer':
    case 'compost':
    case 'seeds':
    case 'fruit':
    case 'tree-seed':
    case 'graft':
    case 'sugar':
    case 'spirit':
    case 'cask':
    case 'jam':
    case 'oil':
    case 'flour':
    case 'extract':
    case 'flakes':
    case 'vanilla-extract':
    case 'truffle-extract':
    case 'bread':
    case 'honey':
    case 'roasted-coffee':
    case 'ground-coffee':
    case 'soy-sauce':
    case 'egg':
    case 'bones':
    case 'rotten':
    case 'dead':
    case 'weed':
    case 'grass':
    case 'weed-spray':
    case 'axe':
    case 'wood':
    case 'ash':
    case 'fly-agaric':
    case 'truffle':
    case 'treasure':
      return { ...item }
  }
}

export function slotsCouldTake(slots: Slot[], item: Item, maxSlots: number, maxUsed: number | undefined): boolean {
  const add = cargoCount(item)
  const used = slots.reduce((n, s) => n + (s.kind === 'hold' ? cargoCount(s.item) : 0), 0)
  if (maxUsed !== undefined && add > 0 && used >= maxUsed) return false
  const copy: Slot[] = slots.map(s => (s.kind === 'empty' ? { kind: 'empty' } : { kind: 'hold', item: copyItem(s.item) }))
  const piece =
    add > 0 && maxUsed !== undefined && (item.kind === 'seeds' || item.kind === 'fruit' || item.kind === 'dead' || item.kind === 'rotten' || item.kind === 'weed')
      ? { ...item, count: add < maxUsed - used ? add : maxUsed - used }
      : copyItem(item)
  const empty = copy.findIndex(s => s.kind === 'empty')
  if (empty >= 0) copy[empty] = { kind: 'hold', item: piece }
  else copy.push({ kind: 'hold', item: piece })
  compactSlots(copy)
  return copy.filter(s => s.kind === 'hold').length <= maxSlots
}

export function giveSlots(slots: Slot[], item: Item, maxSlots: number, maxUsed: number | undefined): boolean {
  const used = slots.reduce((n, s) => n + (s.kind === 'hold' ? cargoCount(s.item) : 0), 0)
  if (
    item.kind === 'fruit' ||
    item.kind === 'seeds' ||
    item.kind === 'dead' ||
    item.kind === 'rotten' ||
    item.kind === 'weed' ||
    item.kind === 'grass'
  ) {
    const room = maxUsed === undefined ? item.count : maxUsed - used
    const n = item.count < room ? item.count : room
    if (n <= 0) return false
    const piece = { ...item, count: n }
    if (!insertSlots(slots, piece, maxSlots, maxUsed)) return false
    item.count -= n
    return item.count <= 0
  }
  if (
    item.kind === 'sugar' ||
    item.kind === 'fertilizer' ||
    item.kind === 'compost' ||
    item.kind === 'weed-spray' ||
    item.kind === 'extract'
  ) {
    const piece = { ...item }
    if (!insertSlots(slots, piece, maxSlots, undefined)) return false
    item.liters = 0
    return true
  }
  if (!insertSlots(slots, item, maxSlots, undefined)) return false
  return true
}

export function insertSlots(slots: Slot[], item: Item, maxSlots: number, maxUsed: number | undefined): boolean {
  const n = cargoCount(item)
  const used = slots.reduce((s, x) => s + (x.kind === 'hold' ? cargoCount(x.item) : 0), 0)
  if (maxUsed !== undefined && used + n > maxUsed) return false
  const copy: Slot[] = slots.map(s => (s.kind === 'empty' ? { kind: 'empty' as const } : { kind: 'hold' as const, item: s.item }))
  const empty = copy.findIndex(s => s.kind === 'empty')
  if (empty >= 0) copy[empty] = { kind: 'hold', item }
  else copy.push({ kind: 'hold', item })
  compactSlots(copy)
  const kept = copy.filter(s => s.kind === 'hold')
  if (kept.length > maxSlots) return false
  for (let i = 0; i < maxSlots; i++) {
    slots[i] = i < kept.length ? kept[i] : { kind: 'empty' }
  }
  return true
}

export function compactSlots(slots: Slot[]): void {
  const kept: Slot[] = []
  slots.forEach(slot => {
    if (slot.kind === 'empty') return
    if (slot.item.kind === 'seeds' || slot.item.kind === 'fruit') {
      const kind = slot.item.kind
      const crop = slot.item.crop
      const named = slot.item.named
      const hit = kept.find(
        s =>
          s.kind === 'hold' &&
          s.item.kind === kind &&
          (s.item.kind === 'seeds' || s.item.kind === 'fruit') &&
          s.item.crop === crop &&
          s.item.named === named,
      )
      if (hit !== undefined && hit.kind === 'hold' && (hit.item.kind === 'seeds' || hit.item.kind === 'fruit')) {
        mergeInto(hit.item, slot.item, slot.item.count)
        return
      }
    }
    if (slot.item.kind === 'sugar') {
      const hit = kept.find(s => s.kind === 'hold' && s.item.kind === 'sugar')
      if (hit !== undefined && hit.kind === 'hold' && hit.item.kind === 'sugar') {
        const liters = hit.item.liters + slot.item.liters
        hit.item.capacityLiters = hit.item.capacityLiters + slot.item.capacityLiters
        hit.item.unitSale = (hit.item.unitSale * hit.item.liters + slot.item.unitSale * slot.item.liters) / liters
        hit.item.quality =
          liters <= 0 ? 0 : (hit.item.quality * hit.item.liters + slot.item.quality * slot.item.liters) / liters
        hit.item.liters = liters
        return
      }
    }
    if (
      slot.item.kind === 'spirit' ||
      slot.item.kind === 'cask' ||
      slot.item.kind === 'jam' ||
      slot.item.kind === 'oil' ||
      slot.item.kind === 'flour' ||
      slot.item.kind === 'flakes' ||
      slot.item.kind === 'vanilla-extract' ||
      slot.item.kind === 'truffle-extract' ||
      slot.item.kind === 'bread' ||
      slot.item.kind === 'honey' ||
      slot.item.kind === 'roasted-coffee' ||
      slot.item.kind === 'ground-coffee' ||
      slot.item.kind === 'soy-sauce'
    ) {
      const it = slot.item
      const hit = kept.find(
        s =>
          s.kind === 'hold' &&
          s.item.kind === it.kind &&
          (it.kind !== 'spirit' ||
            (s.item.kind === 'spirit' &&
              s.item.spirit === it.spirit &&
              s.item.named === it.named &&
              s.item.infused === it.infused)) &&
          (it.kind !== 'cask' ||
            (s.item.kind === 'cask' && s.item.cask === it.cask && s.item.named === it.named && s.item.infused === it.infused)) &&
          (it.kind !== 'jam' ||
            (s.item.kind === 'jam' && s.item.crop === it.crop && s.item.named === it.named && s.item.infused === it.infused)) &&
          (it.kind !== 'oil' || (s.item.kind === 'oil' && s.item.infused === it.infused)),
      )
      if (hit !== undefined && hit.kind === 'hold' && countable(hit.item) && countable(it) && stackable(hit.item, it)) {
        mergeInto(hit.item, it, it.count)
        return
      }
    }
    if (slot.item.kind === 'rotten' || slot.item.kind === 'dead') {
      const kind = slot.item.kind
      const cls = slot.item.cls
      const hit = kept.find(
        s =>
          s.kind === 'hold' &&
          s.item.kind === kind &&
          (s.item.kind === 'rotten' || s.item.kind === 'dead') &&
          s.item.cls === cls,
      )
      if (hit !== undefined && hit.kind === 'hold' && (hit.item.kind === 'rotten' || hit.item.kind === 'dead')) {
        hit.item.count += slot.item.count
        return
      }
    }
    if (slot.item.kind === 'weed' || slot.item.kind === 'grass') {
      const kind = slot.item.kind
      const hit = kept.find(s => s.kind === 'hold' && s.item.kind === kind)
      if (hit !== undefined && hit.kind === 'hold' && (hit.item.kind === 'weed' || hit.item.kind === 'grass')) {
        hit.item.count += slot.item.count
        return
      }
    }
    kept.push(slot)
  })
  kept.forEach((s, i) => {
    slots[i] = s
  })
  for (let i = kept.length; i < slots.length; i++) slots[i] = { kind: 'empty' }
}
