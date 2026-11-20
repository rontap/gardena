import {
  ADDITIVE_CAP_LITERS,
  BARREL_AGE,
  CHEST_SLOTS,
  COMPOST_LITERS,
  COMPOST_NEED,
  COMPOST_SECONDS,
  FERT_BAG_LITERS,
  FREEZER_LARGE_SLOTS,
  FREEZER_SLOTS,
  FURNACE_CAP,
  FUEL_BATCH,
  FUEL_SECONDS,
  FAMILIARITY_GAIN,
  stationSeconds,
  INFUSE_IN,
  INFUSE_REAGENT,
  GRIND_MAX,
  grindMinAt,
  GRIND_WORK,
  HANGAR_H,
  HANGAR_W,
  JAM_BUFFER,
  JAM_IN,
  JAM_SECONDS,
  MILL_H,
  MILL_W,
  WAREHOUSE_H,
  WAREHOUSE_W,
  POSTBOX_SLOTS,
  PRODUCE_SLOTS,
  SILO_FIELD_ADDITIVE_CAP,
  SILO_FIELD_SEED_CAP,
  SILO_H,
  SILO_SEED_CAP,
  SILO_W,
  SORT_LEN,
  SORT_SECONDS,
  STILL_CAP,
  STILL_SECONDS,
  STILL_SPRAY_IN,
  STILL_SPRAY_SECONDS,
  STILL_SPRAY_WATER,
  STILL_WATER,
  SUGAR_SHOP,
  WEED_SPRAY_BAG,
} from '../defs/items.ts'
import { NECRO_H, NECRO_W } from '../defs/necronomicon.ts'
import { byNamed } from '../defs/varieties.ts'
import { JAM_CROPS, SENSOR_CELL_SKUS, SPIRIT_KINDS, STILL_CROPS, type AnnualId, type BarrelFill, type FurnaceRecipe, type GrownCrop, type Infusable, type JamCrop, type MillRecipe, type PageId, type Reagent, type Signal, type SupperId, type SkuId, type StillCrop, type TreeId } from './ids.ts'
import { compostValue, giveSlots, isReagent, makeCompost, mergeUnitSale, organic, roastable, slotsCouldTake, type Item, type Slot } from './item.ts'
import { allSlots, slots, type PadGoods } from './feature-vehicles/pick.ts'
import type { AnimalKind } from '../defs/animals.ts'
import type { Animal } from './animal.ts'
import { houseTakes, tickHouse, unitFeed } from './feature-animals/animals.ts'

const JAM_GOODS = JAM_CROPS.map(c => `jam-${c}` as const)
const MILL_IN = slots('fruit', ['sugar-cane', 'olive', 'wheat', 'vanilla', 'chilli'])
  .concat(slots('compostable', ['grass', 'truffle']))
  .concat(slots('produce', ['roasted-coffee']))
const MILL_OUT = slots('produce', ['sugar', 'oil', 'flour', 'ground-coffee']).concat(slots('other', ['extract', 'vanilla-extract', 'flakes', 'truffle-extract']))
const INFUSE_GOODS = slots('produce', [...JAM_GOODS, 'oil']).concat(allSlots('alcohol'), slots('other', ['extract']))
const INFUSE_REAGENTS_IN = slots('other', ['vanilla-extract', 'flakes', 'truffle-extract']).concat(slots('compostable', ['fly-agaric']))
import {
  addStillFeed,
  barrelMature,
  barrelNeed,
  barrelProduct,
  barrelTop,
  feedUnits,
  feedNamed,
  fruitCount,
  fruitCrop,
  fruitNamed,
  fruitQuality,
  furnaceMul,
  furnaceNeed,
  furnaceProduct,
  furnaceSeconds,
  furnaceUnit,
  fuelUnit,
  grindProduct,
  infusableOf,
  infusedProduct,
  infuseReagent,
  infuserWorking,
  jamCropOf,
  jamSale,
  jamSugar,
  jamWorking,
  meanQuality,
  millDumpUnits,
  infuseSeconds,
  millNeed,
  millProduct,
  millRecipeOf,
  millWork,
  millWorking,
  mixQuality,
  sameInfusable,
  stillCropOf,
  stillFull,
  stillProduct,
  stillUnits,
} from './feature-machines/machine.ts'
import { emitProduct, emitSorted, pullSorted, pullStillWater } from './feature-machines/machines.emit.ts'
import { hiveKinds } from './feature-bees/bees.ts'
import { HONEY_SUGAR, hiveSeconds, honeySeconds } from '../defs/bees.ts'
import type { World } from './world.ts'
import type { Soil } from './soil.ts'
import { Reservoir } from './water.ts'

export type Coord = { col: number; row: number }

export type ChunkId = { cx: number; cy: number }

export type RectBase = { shape: 'rect'; col: number; row: number; w: number; h: number }
export type CircleBase = { shape: 'circle'; cx: number; cy: number; r: number }
export type Base = RectBase | CircleBase

export function originCell(base: Base): Coord {
  if (base.shape === 'rect') return { col: base.col, row: base.row }
  return { col: Math.floor(base.cx - base.r), row: Math.floor(base.cy - base.r) }
}

export const CHUNK = 32

export function chunkOf(at: Coord): ChunkId {
  return { cx: Math.floor(at.col / CHUNK), cy: Math.floor(at.row / CHUNK) }
}

export function chunkRect(id: ChunkId): { col0: number; row0: number; col1: number; row1: number } {
  return {
    col0: id.cx * CHUNK,
    row0: id.cy * CHUNK,
    col1: id.cx * CHUNK + CHUNK,
    row1: id.cy * CHUNK + CHUNK,
  }
}

export function local(at: Coord): Coord {
  return {
    col: ((at.col % CHUNK) + CHUNK) % CHUNK,
    row: ((at.row % CHUNK) + CHUNK) % CHUNK,
  }
}

export function chunkKey(id: ChunkId): string {
  return `${id.cx},${id.cy}`
}

export function inWorld(at: Coord, owned: readonly ChunkId[]): boolean {
  const id = chunkOf(at)
  return owned.some(c => c.cx === id.cx && c.cy === id.cy)
}

export const FADE = 2

export function fadeRect(owned: readonly ChunkId[]): {
  col0: number
  row0: number
  col1: number
  row1: number
} {
  let col0 = Infinity
  let row0 = Infinity
  let col1 = -Infinity
  let row1 = -Infinity
  owned.forEach(id => {
    const r = chunkRect(id)
    if (r.col0 < col0) col0 = r.col0
    if (r.row0 < row0) row0 = r.row0
    if (r.col1 > col1) col1 = r.col1
    if (r.row1 > row1) row1 = r.row1
  })
  return { col0: col0 - FADE, row0: row0 - FADE, col1: col1 + FADE, row1: row1 + FADE }
}

export function inFade(at: Coord, owned: readonly ChunkId[]): boolean {
  if (inWorld(at, owned)) return false
  const b = fadeRect(owned)
  return at.col >= b.col0 && at.col < b.col1 && at.row >= b.row0 && at.row < b.row1
}

export function occupiedCells(base: Base, owned: readonly ChunkId[]): Coord[] {
  const box = tileBox(base)
  const out: Coord[] = []
  for (let row = box.row0; row < box.row1; row++) {
    for (let col = box.col0; col < box.col1; col++) {
      if (!inWorld({ col, row }, owned)) continue
      if (areaOverlap(base, col, row) > 0) out.push({ col, row })
    }
  }
  return out
}

const ONE_CELL_SKUS: readonly SkuId[] = [
  'buy-chest',
  'buy-freezer',
  'buy-freezer-large',
  'buy-beehive',
  'buy-grinder',
  'buy-compost-box',
  'buy-jam',
  'buy-barrel',
  'buy-tap',
  'buy-well',
  'buy-refuel',
]

export const SKU_FOOT: { readonly [K in string]?: { w: number; h: number } } = {
  'buy-pumpjack': { w: 2, h: 1 },
  'buy-still': { w: 2, h: 1 },
  'buy-research-station': { w: 2, h: 1 },
  'buy-furnace': { w: 1, h: 2 },
  'buy-mill': { w: MILL_W, h: MILL_H },
  'buy-infuser': { w: MILL_W, h: MILL_H },
  'buy-necronomicon': { w: NECRO_W, h: NECRO_H },
  'buy-hangar': { w: HANGAR_W, h: HANGAR_H },
  'buy-chicken-coop': { w: 2, h: 2 },
  'buy-silo-seed': { w: SILO_W, h: SILO_H },
  'buy-silo-spray': { w: SILO_W, h: SILO_H },
  'buy-silo-produce': { w: SILO_W, h: SILO_H },
  'buy-warehouse': { w: WAREHOUSE_W, h: WAREHOUSE_H },
  ...Object.fromEntries([...ONE_CELL_SKUS, ...SENSOR_CELL_SKUS].map(id => [id, { w: 1, h: 1 }])),
}

export function skuBase(id: SkuId, at: Coord, facing: Facing = 'e'): RectBase | undefined {
  if (id === 'buy-sorter') return sorterBase(at, facing)
  const foot = SKU_FOOT[id]
  return foot === undefined ? undefined : { shape: 'rect', col: at.col, row: at.row, w: foot.w, h: foot.h }
}

export function skuPorts(id: SkuId, base: RectBase, facing: Facing): IoPort[] {
  if (id === 'buy-sorter') return sorterPorts(base, facing)
  if (id === 'buy-refuel') return [{ at: { col: base.col - 1, row: base.row }, role: 'in' }]
  return defaultStorePorts(base)
}

function tileBox(base: Base): { col0: number; row0: number; col1: number; row1: number } {
  if (base.shape === 'rect') {
    return {
      col0: Math.floor(base.col),
      row0: Math.floor(base.row),
      col1: Math.ceil(base.col + base.w),
      row1: Math.ceil(base.row + base.h),
    }
  }
  return {
    col0: Math.floor(base.cx - base.r),
    row0: Math.floor(base.cy - base.r),
    col1: Math.ceil(base.cx + base.r),
    row1: Math.ceil(base.cy + base.r),
  }
}

function areaOverlap(base: Base, col: number, row: number): number {
  const l = col
  const r = col + 1
  const t = row
  const b = row + 1
  if (base.shape === 'rect') {
    const x1 = Math.max(l, base.col)
    const x2 = Math.min(r, base.col + base.w)
    const y1 = Math.max(t, base.row)
    const y2 = Math.min(b, base.row + base.h)
    const w = x2 - x1
    const h = y2 - y1
    if (w <= 0 || h <= 0) return 0
    return w * h
  }
  return circleSquare(base.cx, base.cy, base.r, l, t, r, b)
}

function circleSquare(
  cx: number,
  cy: number,
  rad: number,
  l: number,
  t: number,
  r: number,
  b: number,
): number {
  const nx = clamp(cx, l, r)
  const ny = clamp(cy, t, b)
  const dx = cx - nx
  const dy = cy - ny
  if (dx * dx + dy * dy >= rad * rad) return 0
  const x1 = Math.max(l, cx - rad)
  const x2 = Math.min(r, cx + rad)
  const y1 = Math.max(t, cy - rad)
  const y2 = Math.min(b, cy + rad)
  const w = x2 - x1
  const h = y2 - y1
  if (w <= 0 || h <= 0) return 0
  return w * h
}

function clamp(n: number, a: number, c: number): number {
  return Math.min(c, Math.max(a, n))
}

export const HOUSE_BASE: RectBase = { shape: 'rect', col: 14, row: 6, w: 4, h: 3 }
export const PUMP_BASE: RectBase = { shape: 'rect', col: 17, row: 10, w: 2, h: 1 }
export const DOOR: Coord = { col: 15, row: 9 }
export const WAREHOUSE_BASE: RectBase = { shape: 'rect', col: 10, row: 7, w: 2, h: 2 }
export const POSTBOX_BASE: RectBase = { shape: 'rect', col: 14, row: 10, w: 1, h: 1 }
export const YARD: Coord[] = [
  { col: 12, row: 9 },
  { col: 13, row: 9 },
  { col: 14, row: 9 },
]
export const PAD: Coord = warehousePads(WAREHOUSE_BASE)[0]
export const SILO_BASE: RectBase = { shape: 'rect', col: 19, row: 7, w: 1, h: 2 }
export const ADDITIVE_BASE: RectBase = { shape: 'rect', col: 20, row: 7, w: 1, h: 2 }

const HOME: ChunkId[] = [{ cx: 0, cy: 0 }]

const RESERVED = new Set(
  [
    ...occupiedCells(HOUSE_BASE, HOME),
    ...occupiedCells(PUMP_BASE, HOME),
    DOOR,
    ...occupiedCells(WAREHOUSE_BASE, HOME),
    ...warehousePads(WAREHOUSE_BASE),
    ...occupiedCells(POSTBOX_BASE, HOME),
    ...occupiedCells(SILO_BASE, HOME),
    ...occupiedCells(ADDITIVE_BASE, HOME),
    ...YARD,
  ].map(a => `${a.col},${a.row}`),
)

export function isReserved(at: Coord): boolean {
  return RESERVED.has(`${at.col},${at.row}`)
}

export class House {
  readonly kind = 'house' as const
  readonly base: RectBase
  readonly door: Coord
  constructor(base: RectBase, door: Coord) {
    this.base = base
    this.door = door
  }
}

export class Pump {
  readonly kind = 'pump' as const
  readonly form: 'starter' | 'jack'
  readonly base: Base
  readonly water: Reservoir
  readonly ports = ['in'] as const
  inn: Signal = 0
  constructor(base: Base, form: 'starter' | 'jack') {
    this.base = base
    this.form = form
    this.water = new Reservoir('pump')
  }
}

export class Tap {
  readonly kind = 'tap' as const
  readonly base: RectBase
  drawn = 0
  constructor(base: RectBase) {
    this.base = base
  }
}

export class Well {
  readonly kind = 'well' as const
  readonly base: RectBase
  readonly water = new Reservoir('well')
  constructor(base: RectBase) {
    this.base = base
  }
}

export class Rock {
  readonly kind = 'rock' as const
  readonly base: RectBase
  constructor(base: RectBase) {
    this.base = base
  }
}

export type TreeYield =
  | { kind: 'pending' }
  | { kind: 'on'; daysLeft: 1 | 2 }
  | { kind: 'off'; chance: number }

export type TreeStage = 'trunk' | 'grow' | 'unripe' | 'ripe'

export class Tree {
  readonly kind = 'tree' as const
  readonly species: TreeId
  readonly base: RectBase
  juvenile: number
  fruit: number
  yield: TreeYield
  tended = false
  boost = 0
  boosted = false
  trunk = false
  named = false
  happiness: number
  soil: Soil
  constructor(
    species: TreeId,
    base: RectBase,
    soil: Soil,
    happiness: number,
    juvenile = 0,
    fruit = 0,
    y: TreeYield = { kind: 'pending' },
  ) {
    this.species = species
    this.base = base
    this.soil = soil
    this.happiness = happiness
    this.juvenile = juvenile
    this.fruit = fruit
    this.yield = y
  }
  stage(): TreeStage {
    if (this.trunk) return 'trunk'
    if (this.juvenile < 1) return 'grow'
    if (this.yield.kind === 'on' || this.fruit >= 1) return 'ripe'
    return 'unripe'
  }
}

export type Facing = 'n' | 'e' | 's' | 'w'

export const FACINGS: readonly Facing[] = ['n', 'e', 's', 'w']

export const STEP: { readonly [K in Facing]: Coord } = {
  n: { col: 0, row: -1 },
  e: { col: 1, row: 0 },
  s: { col: 0, row: 1 },
  w: { col: -1, row: 0 },
}

export type IoPort = { at: Coord; role: 'in' | 'out'; takes?: (item: Item) => boolean }

export function sortable(item: Item): boolean {
  return item.kind === 'seeds' || item.kind === 'fruit' || item.kind === 'tree-seed' || item.kind === 'graft'
}

export function sorterBase(at: Coord, facing: Facing): RectBase {
  const along = facing === 'e' || facing === 'w'
  return along
    ? { shape: 'rect', col: at.col, row: at.row, w: 1, h: SORT_LEN }
    : { shape: 'rect', col: at.col, row: at.row, w: SORT_LEN, h: 1 }
}

export function sorterCells(base: RectBase): Coord[] {
  return Array.from({ length: SORT_LEN }, (_, i) =>
    base.w === 1 ? { col: base.col, row: base.row + i } : { col: base.col + i, row: base.row },
  )
}

export function sorterPorts(base: RectBase, facing: Facing): IoPort[] {
  const d = STEP[facing]
  const mid = sorterCells(base)[1]
  return [{ at: { col: mid.col - d.col, row: mid.row - d.row }, role: 'in' }]
}

export function defaultStorePorts(base: RectBase): IoPort[] {
  const row = base.row + base.h - 1
  return [
    { at: { col: base.col - 1, row }, role: 'in' },
    { at: { col: base.col + base.w, row }, role: 'out' },
  ]
}

export function defaultPadPorts(base: RectBase): IoPort[] {
  const cols = Array.from({ length: base.w }, (_, i) => base.col + i)
  return [
    ...cols.map(col => ({ at: { col, row: base.row - 1 }, role: 'in' as const })),
    ...cols.map(col => ({ at: { col, row: base.row + base.h }, role: 'out' as const })),
  ]
}

export function warehousePads(base: RectBase): Coord[] {
  return Array.from({ length: base.w }, (_, i) => ({ col: base.col + i, row: base.row + base.h }))
}

export class BaseBuilding {
  readonly base: RectBase
  readonly ports: readonly ('out' | 'in' | 'in-l' | 'in-r')[] = []
  readonly pads: 'none' | 'both' = 'none'
  readonly takeAll: boolean = false
  readonly solid: boolean = true
  readonly ticks: boolean = false
  readonly hasted: boolean = false
  constructor(base: RectBase) {
    this.base = base
  }
  storePorts(): IoPort[] {
    return defaultStorePorts(this.base)
  }
  padPorts(): IoPort[] {
    return this.pads === 'none' ? [] : defaultPadPorts(this.base)
  }
  padGoods(_role: 'in' | 'out'): PadGoods {
    return 'all'
  }
  accept(_item: Item): number {
    return 0
  }
  apply(_item: Item, _n: number): void {}
  tick(_w: World, _at: Coord, _dt: number): boolean {
    return false
  }
}

export class Machine extends BaseBuilding {
  inn: Signal = 0
  override readonly pads = 'both'
  override readonly ticks = true
}

export class Chest extends BaseBuilding {
  readonly kind = 'chest' as const
  override readonly pads = 'both'
  override readonly takeAll = true
  override readonly ports = ['out'] as const
  readonly slots: Slot[]
  out: Signal = 0
  hold = 0
  constructor(base: RectBase) {
    super(base)
    this.slots = Array.from({ length: CHEST_SLOTS }, (): Slot => ({ kind: 'empty' }))
  }
  override accept(item: Item): number {
    return slotsCouldTake(this.slots, item, this.slots.length, undefined) ? 1 : 0
  }
  override apply(item: Item, _n: number): void {
    giveSlots(this.slots, item, this.slots.length, undefined)
  }
}

export class Grinder extends Machine {
  readonly kind = 'grinder' as const
  override readonly ports = ['in'] as const
  override readonly hasted = true
  crop: GrownCrop | 'none' = 'none'
  named = false
  quality = 0
  units = 0
  progress = 0
  n = 0
  constructor(base: RectBase) {
    super(base)
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    return role === 'in' ? allSlots('fruit') : allSlots('seed')
  }
  override accept(item: Item): number {
    const crop = fruitCrop(item)
    if (crop === undefined) return 0
    if (this.crop !== 'none' && (this.crop !== crop || this.named !== fruitNamed(item))) return 0
    const n = fruitCount(item)
    if (n <= 0) return 0
    return n
  }
  override apply(item: Item, n: number): void {
    const crop = fruitCrop(item)
    if (crop === undefined) return
    this.applyTake(crop, fruitNamed(item), fruitQuality(item), n)
  }
  applyTake(crop: GrownCrop, named: boolean, quality: number, n: number): void {
    if (this.crop === 'none') {
      this.crop = crop
      this.named = named
      this.quality = quality
      this.units = n
      return
    }
    this.quality = mixQuality(this.quality, this.units, quality, n)
    this.units += n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.inn === 1) return false
    if (this.crop === 'none' || this.units < 1) return false
    this.progress += (dt * w.machineMul() * furnaceMul(w.furnaceSnap, this.base)) / GRIND_WORK
    if (this.progress < 1) return false
    const u = w.rng.stream('grind').at(at.col, at.row, w.clock.day, this.n)
    const floor = grindMinAt(this.quality)
    const count = floor + Math.floor(u * (GRIND_MAX - floor + 1))
    if (!emitProduct(w, this.base, grindProduct(this, count))) return false
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'grinder' })
    this.units -= 1
    this.n += 1
    if (this.units === 0) this.crop = 'none'
    w.track(at, this)
    return true
  }
}

export class CompostBox extends BaseBuilding {
  readonly kind = 'compost-box' as const
  override readonly pads = 'both'
  override readonly takeAll = true
  override readonly ticks = true
  override readonly hasted = true
  units = 0
  progress = 0
  constructor(base: RectBase) {
    super(base)
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    if (role === 'out') return slots('other', ['compost'])
    return [...allSlots('compostable'), ...allSlots('seed'), ...allSlots('fruit')]
  }
  override accept(item: Item): number {
    return organic(item) ? 1 : 0
  }
  override apply(item: Item, _n: number): void {
    this.units += compostValue(item)
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.units < COMPOST_NEED) return false
    this.progress += (dt * furnaceMul(w.furnaceSnap, this.base)) / COMPOST_SECONDS
    if (this.progress < 1) return false
    if (!emitProduct(w, this.base, makeCompost())) return false
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'compost-box' })
    this.units -= COMPOST_NEED
    w.track(at, this)
    return true
  }
}

export class Warehouse extends BaseBuilding {
  readonly kind = 'warehouse' as const
  override readonly pads = 'both'
  constructor(base: RectBase) {
    super(base)
  }
  override padPorts(): IoPort[] {
    return warehousePads(this.base).map(at => ({ at, role: 'in' as const }))
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return [...allSlots('fruit'), ...allSlots('produce'), ...allSlots('alcohol')]
  }
}

export class Postbox extends BaseBuilding {
  readonly kind = 'postbox' as const
  readonly slots: Slot[]
  constructor(base: RectBase) {
    super(base)
    this.slots = Array.from({ length: POSTBOX_SLOTS }, (): Slot => ({ kind: 'empty' }))
  }
}

export class Mill extends Machine {
  readonly kind = 'mill' as const
  override readonly ports = ['in'] as const
  override readonly hasted = true
  recipe: MillRecipe | 'none' = 'none'
  named = false
  quality = 0
  units = 0
  progress = 0
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: MILL_W, h: MILL_H })
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    return role === 'in' ? MILL_IN : MILL_OUT
  }
  override accept(item: Item): number {
    const recipe = millRecipeOf(item)
    if (recipe === undefined) return 0
    if (this.recipe !== 'none' && (this.recipe !== recipe || this.named !== fruitNamed(item))) return 0
    const n = millDumpUnits(item, recipe)
    if (n <= 0) return 0
    return n
  }
  override apply(item: Item, n: number): void {
    const recipe = millRecipeOf(item)
    if (recipe === undefined || n <= 0) return
    const q = item.kind === 'fruit' || item.kind === 'roasted-coffee' ? item.quality : 0
    if (this.recipe === 'none') {
      this.recipe = recipe
      this.named = fruitNamed(item)
      this.quality = q
      this.units = n
      return
    }
    this.quality = mixQuality(this.quality, this.units, q, n)
    this.units += n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (!millWorking(this)) return false
    const need = millNeed(this.recipe)
    this.progress += (dt * w.machineMul() * furnaceMul(w.furnaceSnap, this.base)) / millWork(this.recipe)
    if (this.progress < 1) return false
    if (!emitProduct(w, this.base, millProduct(this.recipe, this.named, this.quality))) return false
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'mill' })
    this.units -= need
    if (this.units === 0) {
      const mill: Mill = this
      mill.recipe = 'none'
    }
    w.track(at, this)
    return true
  }
}

export class JamMachine extends Machine {
  readonly kind = 'jam' as const
  override readonly ports = ['in'] as const
  override readonly hasted = true
  crop: JamCrop | 'none' = 'none'
  named = false
  quality = 0
  fruit = 0
  sugar = 0
  progress = 0
  constructor(base: RectBase) {
    super(base)
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    if (role === 'out') return slots('produce', JAM_GOODS)
    return [...slots('fruit', JAM_CROPS), ...slots('produce', ['sugar', 'honey'])]
  }
  override accept(item: Item): number {
    if (item.kind === 'sugar') return this.acceptSugar(item)
    if (item.kind === 'honey') return this.acceptHoney(item.count)
    return this.acceptFruit(item)
  }
  override apply(item: Item, n: number): void {
    if (item.kind === 'sugar') {
      this.applySugar(n)
      return
    }
    if (item.kind === 'honey') {
      this.applySugar(n * HONEY_SUGAR)
      return
    }
    this.applyFruit(item, n)
  }
  acceptHoney(count: number): number {
    const room = Math.floor((JAM_BUFFER - this.sugar) / HONEY_SUGAR)
    return count < room ? count : room
  }
  acceptFruit(item: Item): number {
    const crop = jamCropOf(item)
    if (crop === undefined) return 0
    if (this.crop !== 'none' && (this.crop !== crop || this.named !== fruitNamed(item))) return 0
    return fruitCount(item)
  }
  applyFruit(item: Item, n: number): void {
    if (item.kind !== 'fruit') return
    const crop = jamCropOf(item)
    if (crop === undefined || n <= 0) return
    if (this.crop === 'none') {
      this.crop = crop
      this.named = item.named
      this.quality = item.quality
      this.fruit = n
      return
    }
    this.quality = mixQuality(this.quality, this.fruit, item.quality, n)
    this.fruit += n
  }
  acceptSugar(item: Item): number {
    if (item.kind !== 'sugar') return 0
    const room = JAM_BUFFER - this.sugar
    if (room <= 0 || item.liters <= 0) return 0
    return item.liters < room ? item.liters : room
  }
  applySugar(n: number): void {
    this.sugar += n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (!jamWorking(this)) return false
    this.progress += (dt * w.machineMul() * furnaceMul(w.furnaceSnap, this.base)) / JAM_SECONDS
    if (this.progress < 1) return false
    if (
      !emitProduct(w, this.base, {
        kind: 'jam',
        crop: this.crop,
        named: this.named,
        quality: this.quality,
        count: 1,
        unitSale: jamSale(this.crop, this.named, this.quality),
        infused: false,
      })
    ) {
      return false
    }
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'jam' })
    this.fruit -= JAM_IN
    this.sugar -= jamSugar(this.crop, this.named)
    if (this.fruit === 0) {
      const jam: JamMachine = this
      jam.crop = 'none'
    }
    w.track(at, this)
    return true
  }
}

export type StillFeed = { crop: StillCrop; named: boolean; quality: number; count: number }
export type StillLoad = { kind: 'empty' } | { kind: 'spirit'; feed: StillFeed[] } | { kind: 'spray'; count: number }
export type StillBatch = Exclude<StillLoad, { kind: 'empty' }>

export class PotStill extends Machine {
  readonly kind = 'still' as const
  override readonly ports = ['in'] as const
  override readonly hasted = true
  load: StillLoad = { kind: 'empty' }
  progress = 0
  n = 0
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: 2, h: 1 })
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    return role === 'in'
      ? slots('fruit', STILL_CROPS).concat(slots('compostable', ['rotten']))
      : slots('alcohol', SPIRIT_KINDS).concat(slots('other', ['weed-spray']))
  }
  override accept(item: Item): number {
    if (item.kind === 'rotten') {
      if (this.load.kind === 'spirit') return 0
      const room = STILL_SPRAY_IN - stillUnits(this.load)
      if (room <= 0 || item.count <= 0) return 0
      return item.count < room ? item.count : room
    }
    if (stillCropOf(item) === undefined || this.load.kind === 'spray') return 0
    const room = STILL_CAP - stillUnits(this.load)
    const n = fruitCount(item)
    if (room <= 0 || n <= 0) return 0
    return n < room ? n : room
  }
  override apply(item: Item, n: number): void {
    if (item.kind === 'rotten') {
      this.load = { kind: 'spray', count: stillUnits(this.load) + n }
      return
    }
    const crop = stillCropOf(item)
    if (crop === undefined || n <= 0) return
    const load = this.load.kind === 'spirit' ? this.load : { kind: 'spirit' as const, feed: [] }
    addStillFeed(load.feed, crop, fruitNamed(item), fruitQuality(item), n)
    this.load = load
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    const load = this.load
    if (this.inn === 1 || !stillFull(load)) return false
    const spray = load.kind === 'spray'
    let dirty = false
    if (this.progress === 0) {
      if (!pullStillWater(w, this, spray ? STILL_SPRAY_WATER : STILL_WATER)) return false
      dirty = true
    }
    this.progress += (dt * furnaceMul(w.furnaceSnap, this.base)) / (spray ? STILL_SPRAY_SECONDS : STILL_SECONDS)
    if (this.progress < 1) return dirty
    if (!emitProduct(w, this.base, stillProduct(load))) return dirty
    this.load = { kind: 'empty' }
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'still' })
    this.n += 1
    w.track(at, this)
    return true
  }
}

export class Furnace extends Machine {
  readonly kind = 'furnace' as const
  override readonly ports = ['in', 'out'] as const
  override readonly hasted = true
  recipe: FurnaceRecipe = 'none'
  quality = 0
  units = 0
  progress = 0
  out: Signal = 0
  hold = 0
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: 1, h: 2 })
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    if (role === 'out') return [...slots('compostable', ['ash']), ...slots('produce', ['bread', 'roasted-coffee'])]
    return [
      ...allSlots('seed'),
      ...allSlots('fruit'),
      ...slots('produce', ['sugar', 'oil', 'flour']),
      ...slots('alcohol', SPIRIT_KINDS),
      ...slots('compostable', ['wood', 'weed', 'grass', 'dead', 'rotten', 'fly-agaric']),
    ]
  }
  override accept(item: Item): number {
    if (item.kind === 'flour' || (item.kind === 'fruit' && roastable(item))) {
      if (this.recipe !== 'none' && this.recipe !== (item.kind === 'flour' ? 'bread' : 'roast')) return 0
      const room = FURNACE_CAP - this.units
      if (room <= 0 || item.count <= 0) return 0
      return item.count < room ? item.count : room
    }
    const unit = furnaceUnit(item)
    if (unit <= 0) return 0
    if (this.recipe !== 'none' && this.recipe !== 'ash') return 0
    const room = FURNACE_CAP - this.units
    if (room <= 0) return 0
    if (item.kind === 'tree-seed') return unit <= room ? 1 : 0
    if (item.kind === 'sugar') {
      const maxL = room / unit
      return item.liters < maxL ? item.liters : maxL
    }
    if ('count' in item) {
      const maxN = Math.floor(room / unit)
      if (maxN <= 0) return 0
      return item.count < maxN ? item.count : maxN
    }
    return 0
  }
  override apply(item: Item, n: number): void {
    if (n <= 0) return
    if (item.kind === 'flour' || (item.kind === 'fruit' && roastable(item))) {
      if (this.recipe === 'none') {
        this.recipe = item.kind === 'flour' ? 'bread' : 'roast'
        this.quality = item.quality
        this.units = n
        return
      }
      this.quality = mixQuality(this.quality, this.units, item.quality, n)
      this.units += n
      return
    }
    if (this.recipe === 'none') this.recipe = 'ash'
    this.units += furnaceUnit(item) * n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.inn === 1) return false
    if (this.recipe === 'none') return false
    const need = furnaceNeed(this.recipe)
    if (this.units < need) return false
    if (this.progress < 1) this.progress += (dt * furnaceMul(w.furnaceSnap, this.base)) / furnaceSeconds(this.recipe)
    if (this.progress < 1) return false
    if (!emitProduct(w, this.base, furnaceProduct(this.recipe, this.quality))) return false
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'furnace' })
    this.units -= need
    if (this.units === 0) {
      this.recipe = 'none'
      this.quality = 0
    }
    w.track(at, this)
    return true
  }
}

export class Refuel extends BaseBuilding {
  readonly kind = 'refuel' as const
  override readonly pads = 'both' as const
  override readonly ticks = true
  override readonly hasted = true
  buy = true
  store = 0
  units = 0
  progress = 0
  constructor(base: RectBase) {
    super(base)
  }
  override storePorts(): IoPort[] {
    return [{ at: { col: this.base.col - 1, row: this.base.row }, role: 'in' }]
  }
  override padGoods(role: 'in' | 'out'): PadGoods {
    if (role === 'out') return []
    return [
      ...slots('compostable', ['wood']),
      ...slots('produce', ['oil']),
      ...slots('fruit', ['sugar-cane']),
      ...allSlots('alcohol'),
    ]
  }
  timerOn(): boolean {
    return this.units >= FUEL_BATCH && this.store === 0
  }
  override accept(item: Item): number {
    const unit = fuelUnit(item)
    if (unit <= 0 || !('count' in item) || item.count <= 0) return 0
    const room = FURNACE_CAP - this.units
    if (room <= 0) return 0
    const maxN = Math.floor(room / unit)
    if (maxN <= 0) return 0
    return item.count < maxN ? item.count : maxN
  }
  override apply(item: Item, n: number): void {
    if (n <= 0) return
    this.units += fuelUnit(item) * n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (!this.timerOn()) return false
    this.progress += (dt * furnaceMul(w.furnaceSnap, this.base)) / FUEL_SECONDS
    if (this.progress < 1 || this.store !== 0) return false
    this.units -= FUEL_BATCH
    this.store += FUEL_BATCH
    this.progress = 0
    w.track(at, this)
    w.ping()
    return true
  }
}

export class Infuser extends Machine {
  readonly kind = 'infuser' as const
  override readonly ports = ['in'] as const
  override readonly hasted = true
  lock: Infusable | 'none' = 'none'
  quality = 0
  unitSale = 0
  units = 0
  reagents: { [K in Reagent]: number } = { 'vanilla-extract': 0, flakes: 0, 'truffle-extract': 0, 'fly-agaric': 0 }
  progress = 0
  override padGoods(role: 'in' | 'out'): PadGoods {
    if (role === 'out') return INFUSE_GOODS
    return [...INFUSE_GOODS, ...INFUSE_REAGENTS_IN]
  }
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: MILL_W, h: MILL_H })
  }
  override accept(item: Item): number {
    if (isReagent(item)) return item.count
    const lock = infusableOf(item)
    if (lock === undefined) return 0
    if (this.lock !== 'none' && !sameInfusable(this.lock, lock)) return 0
    if (item.kind === 'extract') return item.liters
    if (item.kind !== 'jam' && item.kind !== 'cask' && item.kind !== 'spirit' && item.kind !== 'oil') return 0
    return item.count
  }
  override apply(item: Item, n: number): void {
    if (n <= 0) return
    if (isReagent(item)) {
      this.reagents[item.kind] += n
      return
    }
    const lock = infusableOf(item)
    if (lock === undefined) return
    if (item.kind === 'extract') {
      this.lock = lock
      this.units += 1
      return
    }
    if (item.kind !== 'jam' && item.kind !== 'cask' && item.kind !== 'spirit' && item.kind !== 'oil') return
    if (this.lock === 'none') {
      this.lock = lock
      this.quality = item.quality
      this.unitSale = item.unitSale
      this.units = n
      return
    }
    this.quality = mixQuality(this.quality, this.units, item.quality, n)
    this.unitSale = mergeUnitSale({ unitSale: this.unitSale, count: this.units }, { unitSale: item.unitSale, count: n })
    this.units += n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (!infuserWorking(this)) return false
    if (this.progress < 1) this.progress += (dt * furnaceMul(w.furnaceSnap, this.base)) / infuseSeconds(this.lock.kind)
    if (this.progress < 1) return false
    const reagent = infuseReagent(this)
    if (reagent === undefined) throw new Error('reagent')
    if (!emitProduct(w, this.base, infusedProduct(this))) return false
    this.progress = 0
    w.cue({ kind: 'machine', machine: 'infuser' })
    this.units -= INFUSE_IN
    this.reagents[reagent] -= INFUSE_REAGENT
    if (this.units === 0) {
      const infuser: Infuser = this
      infuser.lock = 'none'
      infuser.quality = 0
      infuser.unitSale = 0
    }
    w.track(at, this)
    return true
  }
}

export class ResearchStation extends Machine {
  readonly kind = 'station' as const
  override readonly ports = ['in'] as const
  crop: GrownCrop | 'none' = 'none'
  named = false
  quality = 0
  units = 0
  progress = 0
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: 2, h: 1 })
  }
  override accept(item: Item): number {
    if (item.kind !== 'fruit' || item.count <= 0) return 0
    if (this.crop !== 'none' && (this.crop !== item.crop || this.named !== item.named)) return 0
    return item.count
  }
  override apply(item: Item, n: number): void {
    if (item.kind !== 'fruit') return
    this.applyTake(item.crop, item.named, item.quality, n)
  }
  applyTake(crop: GrownCrop, named: boolean, quality: number, n: number): void {
    if (n <= 0) return
    if (this.crop === 'none') {
      this.crop = crop
      this.named = named
      this.quality = quality
      this.units = n
      return
    }
    this.quality = mixQuality(this.quality, this.units, quality, n)
    this.units += n
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.inn === 1) return false
    if (this.crop === 'none' || this.units < 1) return false
    if (this.progress < 1) this.progress += dt / stationSeconds(w.familiarity[this.crop])
    if (this.progress < 1) return false
    w.learn(this.crop, byNamed(FAMILIARITY_GAIN, this.named))
    this.progress = 0
    this.units -= 1
    if (this.units === 0) this.crop = 'none'
    w.track(at, this)
    return true
  }
}

export class WeatherStation extends BaseBuilding {
  readonly kind = 'weather-station' as const
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: 1, h: 2 })
  }
}

export class Necronomicon extends BaseBuilding {
  readonly kind = 'necronomicon' as const
  override readonly ticks = true
  crop: GrownCrop | 'none' = 'none'
  cropCount = 0
  fruit: GrownCrop[] = []
  ash = 0
  gold = 0
  agaric = 0
  treeFruit = 0
  jam = 0
  alcohol = 0
  tool = false
  ceo = false
  supper: SupperId[] = []
  done: PageId[] = []
  constructor(base: RectBase) {
    super({ shape: 'rect', col: base.col, row: base.row, w: NECRO_W, h: NECRO_H })
  }
}

export class Barrel extends BaseBuilding {
  readonly kind = 'barrel' as const
  override readonly ticks = true
  crop: BarrelFill | 'none' = 'none'
  feed: { named: boolean; quality: number; count: number }[] = []
  age = 0
  n = 0
  constructor(base: RectBase) {
    super(base)
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.crop === 'none' || feedUnits(this.feed) !== barrelNeed(this.crop)) return false
    const was = this.age
    this.age += dt
    const mature = barrelMature(this.crop)
    if (was < mature && this.age >= mature) {
      this.feed = [{ named: feedNamed(this.feed), quality: meanQuality(this.feed), count: barrelNeed(this.crop) }]
      this.n += 1
      w.cue({ kind: 'machine', machine: 'barrel' })
    }
    const top = barrelTop(this.crop, w.hasSkill('expert-brewer'))
    if (this.age >= top && emitProduct(w, this.base, barrelProduct(this.crop, this.feed, top))) {
      this.empty()
      w.track(at, this)
      return true
    }
    w.track(at, this)
    return was < BARREL_AGE && this.age >= BARREL_AGE
  }
  empty(): void {
    this.feed = []
    this.age = 0
    this.crop = 'none'
  }
}

export class Beehive extends BaseBuilding {
  readonly kind = 'beehive' as const
  override readonly ticks = true
  honey = 0
  swarm = 0
  constructor(base: RectBase) {
    super(base)
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    const kinds = hiveKinds(w, at)
    const grown = this.honey + dt / honeySeconds(kinds)
    this.honey = grown < 1 ? grown : 1
    this.swarm += dt / hiveSeconds(kinds)
    let dirty = false
    if (this.swarm >= 1) {
      this.swarm = 0
      w.prizeHives += 1
      w.ping()
      dirty = true
    }
    if (this.honey === 1 && emitProduct(w, this.base, { kind: 'honey', count: 1 })) {
      this.honey = 0
      w.cue({ kind: 'machine', machine: 'jam' })
      dirty = true
    }
    return dirty
  }
}

export class AnimalHouse extends BaseBuilding {
  override readonly ticks = true
  override readonly pads = 'both'
  readonly animal: AnimalKind
  animals: Animal[] = []
  feed = 0
  water = 0
  waiting = false
  twilight = false
  gap = 0
  constructor(base: RectBase, animal: AnimalKind) {
    super(base)
    this.animal = animal
  }
  override storePorts(): IoPort[] {
    return defaultStorePorts(this.base).filter(p => p.role === 'in')
  }
  override padPorts(): IoPort[] {
    return defaultPadPorts(this.base).filter(p => p.role === 'in')
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return [...allSlots('fruit'), ...allSlots('seed'), ...slots('compostable', ['grass'])]
  }
  override accept(item: Item): number {
    return houseTakes(this, item)
  }
  override apply(item: Item, n: number): void {
    this.feed += unitFeed(item) * n
  }
  override tick(w: World, _at: Coord, dt: number): boolean {
    return tickHouse(w, this, dt)
  }
  forget(): void {
    this.animals.forEach(a => a.forget())
    this.gap = 0
    this.waiting = false
    this.twilight = false
  }
}

export class ChickenCoop extends AnimalHouse {
  readonly kind = 'chicken-coop' as const
  constructor(base: RectBase) {
    super(base, 'chicken')
  }
}

export class Freezer extends BaseBuilding {
  readonly kind = 'freezer' as const
  override readonly pads = 'both'
  override readonly takeAll = true
  override readonly ports = ['out'] as const
  readonly slots: Slot[]
  out: Signal = 0
  hold = 0
  constructor(base: RectBase, n: number = FREEZER_SLOTS) {
    super(base)
    this.slots = Array.from({ length: n }, (): Slot => ({ kind: 'empty' }))
  }
  get large(): boolean {
    return this.slots.length === FREEZER_LARGE_SLOTS
  }
  override accept(item: Item): number {
    return slotsCouldTake(this.slots, item, this.slots.length, undefined) ? 1 : 0
  }
  override apply(item: Item, _n: number): void {
    giveSlots(this.slots, item, this.slots.length, undefined)
  }
}

export class Sorter extends BaseBuilding {
  readonly kind = 'sorter' as const
  readonly facing: Facing
  override readonly pads = 'both'
  override readonly takeAll = true
  override readonly ticks = true
  held: Item | 'none' = 'none'
  progress = 0
  constructor(base: RectBase, facing: Facing) {
    super(base)
    this.facing = facing
  }
  override storePorts(): IoPort[] {
    return sorterPorts(this.base, this.facing)
  }
  override padPorts(): IoPort[] {
    return sorterPorts(this.base, this.facing)
  }
  override accept(item: Item): number {
    if (this.held !== 'none') return 0
    return sortable(item) ? 1 : 0
  }
  override apply(item: Item, _n: number): void {
    this.held = { ...item }
  }
  override tick(w: World, at: Coord, dt: number): boolean {
    if (this.held === 'none') {
      const taken = pullSorted(w, this)
      if (taken === undefined) return false
      this.held = taken
      this.progress = 0
      w.track(at, this)
      return true
    }
    this.progress += dt / SORT_SECONDS
    if (this.progress < 1) return false
    if (!emitSorted(w, this, this.held)) return false
    this.held = 'none'
    this.progress = 0
    w.track(at, this)
    return true
  }
}

export class Hangar {
  readonly kind = 'hangar' as const
  readonly base: RectBase
  constructor(base: RectBase) {
    this.base = base
  }
}


export abstract class Store extends BaseBuilding {
  readonly cap: number
  useDefault: boolean
  override readonly pads: 'none' | 'both' = 'both'
  override readonly ports: readonly ('out' | 'in' | 'in-l' | 'in-r')[] = ['out']
  constructor(base: RectBase, cap: number, useDefault = true) {
    super(base)
    this.cap = cap
    this.useDefault = useDefault
  }
  abstract get used(): number
  get free(): number {
    const n = this.cap - this.used
    return n < 0 ? 0 : n
  }
}

export type SiloStack = { crop: AnnualId; named: boolean; quality: number; count: number }

export type SeedLevel = readonly [AnnualId, number]

export abstract class SeedStore extends Store {
  readonly seeds: SiloStack[] = []
  get used(): number {
    return this.seeds.reduce((n, s) => n + s.count, 0)
  }
  levels(): SeedLevel[] {
    return this.seeds.filter(st => !st.named).map(st => [st.crop, st.count] as const)
  }
  baseCount(crop: AnnualId): number {
    const st = this.seeds.find(s => s.crop === crop && !s.named)
    return st === undefined ? 0 : st.count
  }
  override accept(item: Item): number {
    if (item.kind !== 'seeds') return 0
    const n = this.free < item.count ? this.free : item.count
    return n > 0 ? n : 0
  }
  override apply(item: Item, n: number): void {
    if (item.kind !== 'seeds') return
    this.put(item.crop, item.named, item.quality, n)
  }
  put(crop: AnnualId, named: boolean, quality: number, count: number): number {
    const n = Math.min(count, this.free)
    if (n <= 0) return 0
    const hit = this.seeds.find(st => st.crop === crop && st.named === named)
    if (hit !== undefined) {
      hit.quality = (hit.quality * hit.count + quality * n) / (hit.count + n)
      hit.count += n
    } else this.seeds.push({ crop, named, quality, count: n })
    return n
  }
}

export class SeedSilo extends SeedStore {
  readonly kind = 'seed-silo' as const
  override readonly pads = 'both' as const
  out: Signal = 0
  hold = 0
  constructor(base: RectBase, useDefault = true) {
    super(base, SILO_SEED_CAP, useDefault)
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return allSlots('seed')
  }
}

export class SiloSeed extends SeedStore {
  readonly kind = 'silo-seed' as const
  restock = false
  override readonly ports = []
  override readonly pads = 'both' as const
  constructor(base: RectBase) {
    super(base, SILO_FIELD_SEED_CAP)
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return allSlots('seed')
  }
}

export const ADDITIVE_IDS = ['fertilizer', 'compost', 'weed-spray'] as const
export type AdditiveId = (typeof ADDITIVE_IDS)[number]

export const ADDITIVE_BAG: { readonly [K in AdditiveId]: number } = {
  fertilizer: FERT_BAG_LITERS,
  compost: COMPOST_LITERS,
  'weed-spray': WEED_SPRAY_BAG,
}

export type AdditiveHold = { id: AdditiveId; liters: number }

export type SugarBin = { liters: number; unitSale: number; quality: number }

export type StoreRowId = AdditiveId | 'sugar'

export const STORE_ROW_IDS: readonly StoreRowId[] = [...ADDITIVE_IDS, 'sugar']

export type AdditiveLevel = readonly [StoreRowId, number]

/** The sku each Additive store row is refilled from. Compost has none: it is made, not sold. */
export const ROW_SKU: { readonly [K in StoreRowId]: SkuId | 'none' } = {
  fertilizer: 'buy-fertilizer',
  compost: 'none',
  'weed-spray': 'buy-weed-spray',
  sugar: 'buy-sugar',
}

export abstract class AdditiveHolder extends Store {
  readonly held: AdditiveHold[] = []
  sugar: SugarBin = { liters: 0, unitSale: SUGAR_SHOP, quality: 0 }
  get used(): number {
    return this.held.reduce((n, h) => n + h.liters, this.sugar.liters)
  }
  litersOf(id: AdditiveId): number {
    return this.held.find(h => h.id === id)?.liters ?? 0
  }
  rowLiters(id: StoreRowId): number {
    return id === 'sugar' ? this.sugar.liters : this.litersOf(id)
  }
  /** Liters per row, to compare against after something is taken out. */
  levels(): AdditiveLevel[] {
    return STORE_ROW_IDS.map(id => [id, this.rowLiters(id)] as const)
  }
  override accept(item: Item): number {
    if (item.kind === 'sugar') {
      const room = this.free < item.liters ? this.free : item.liters
      return room > 0 ? room : 0
    }
    if (item.kind !== 'fertilizer' && item.kind !== 'compost' && item.kind !== 'weed-spray') return 0
    const n = this.free < item.liters ? this.free : item.liters
    return n > 0 ? n : 0
  }
  override apply(item: Item, n: number): void {
    if (item.kind === 'sugar') {
      this.putSugar(item.liters < n ? item.liters : n, item.unitSale, item.quality)
      return
    }
    if (item.kind === 'fertilizer' || item.kind === 'compost' || item.kind === 'weed-spray') {
      this.putAdditive(item.kind, n)
    }
  }
  putSugar(liters: number, unitSale: number, quality: number): number {
    const n = Math.min(liters, this.free)
    if (n <= 0) return 0
    const bin = this.sugar
    const total = bin.liters + n
    bin.unitSale = (bin.unitSale * bin.liters + unitSale * n) / total
    bin.quality = (bin.quality * bin.liters + quality * n) / total
    bin.liters = total
    return n
  }
  putAdditive(id: AdditiveId, liters: number): number {
    const n = Math.min(liters, this.free)
    if (n <= 0) return 0
    const hit = this.held.find(h => h.id === id)
    if (hit !== undefined) hit.liters += n
    else this.held.push({ id, liters: n })
    return n
  }
}

export class AdditiveStore extends AdditiveHolder {
  readonly kind = 'additive-store' as const
  override readonly pads = 'both' as const
  out: Signal = 0
  hold = 0
  constructor(base: RectBase, useDefault = true) {
    super(base, ADDITIVE_CAP_LITERS, useDefault)
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return [...slots('produce', ['sugar']), ...slots('other', ['fertilizer', 'compost'])]
  }
}

export class SiloSpray extends AdditiveHolder {
  readonly kind = 'silo-spray' as const
  restock = false
  override readonly ports = []
  override readonly pads = 'both' as const
  constructor(base: RectBase) {
    super(base, SILO_FIELD_ADDITIVE_CAP)
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return [...slots('produce', ['sugar']), ...slots('other', ['fertilizer', 'compost'])]
  }
}

export class SiloProduce extends Store {
  readonly kind = 'silo-produce' as const
  readonly slots: Slot[] = Array.from({ length: PRODUCE_SLOTS }, () => ({ kind: 'empty' as const }))
  override readonly ports = []
  override readonly pads = 'both' as const
  override readonly takeAll: boolean = true
  constructor(base: RectBase) {
    super(base, PRODUCE_SLOTS)
  }
  get used(): number {
    return this.slots.filter(s => s.kind === 'hold').length
  }
  override padGoods(_role: 'in' | 'out'): PadGoods {
    return [...allSlots('fruit'), ...slots('compostable', ['weed', 'grass'])]
  }
  override accept(item: Item): number {
    if (item.kind !== 'fruit' && item.kind !== 'weed' && item.kind !== 'grass') return 0
    return slotsCouldTake(this.slots, item, this.slots.length, undefined) ? 1 : 0
  }
  override apply(item: Item, _n: number): void {
    giveSlots(this.slots, item, this.slots.length, undefined)
  }
}

export function frontOf(at: Coord): Coord[] {
  return [
    { col: at.col, row: at.row + 1 },
    { col: at.col - 1, row: at.row },
    { col: at.col + 1, row: at.row },
    { col: at.col, row: at.row - 1 },
  ]
}

export function frontOfBase(base: RectBase): Coord[] {
  const cols = Array.from({ length: base.w }, (_, i) => base.col + i)
  const rows = Array.from({ length: base.h }, (_, i) => base.row + i)
  return [
    ...cols.map(col => ({ col, row: base.row + base.h })),
    ...rows.map(row => ({ col: base.col - 1, row })),
    ...rows.map(row => ({ col: base.col + base.w, row })),
    ...cols.map(col => ({ col, row: base.row - 1 })),
  ]
}

export type Building = House | Pump
