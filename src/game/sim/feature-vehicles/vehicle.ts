import { CROPS } from '../../defs/crops.ts'
import {
  AUTO_DECEL_MUL,
  DISPATCH_DWELL,
  AUTO_VMAX_MUL,
  BOOM_LONG,
  BOOM_WORK_MUL,
  BOOM_WORK_SECONDS,
  HANGAR_H,
  HANGAR_W,
  HEADING_SOUTH,
  SILO_H,
  SILO_W,
  SUGAR_BAG,
  HARVEST_SLOTS,
  HITCH_BACK,
  QUAD_ACCEL,
  QUAD_EMPTY_MUL,
  QUAD_FUEL_SECONDS,
  QUAD_PRICE,
  QUAD_REFILL,
  FUEL_LITERS,
  QUAD_VMAX,
  QUAD_YAW,
  ROUTE_ALIGN,
  ROUTE_ARRIVE,
  SURFACE_NORMAL,
  SURFACE_PAVED,
  SURFACE_SLOW,
  TRACTOR_ACCEL,
  TRACTOR_PRICE,
  TRACTOR_VMAX,
  TRACTOR_YAW,
  TRAILER_CAP,
  TRAILER_HARVEST_PRICE,
  TRAILER_LEN,
  TRAILER_SEED_PRICE,
  TRAILER_SPRAY_PRICE,
  VEHICLE_SLOTS,
} from '../../defs/items.ts'
import type { HarvestSlot, SkuId, TrailerId, TrailerKind, VehicleId, VehicleKind, VehicleSlot } from '../ids.ts'
import {
  cargoCount,
  compactSlots,
  fruitStack,
  giveSlots,
  insertSlots,
  slotsCouldTake,
  type Item,
  type Slot,
} from '../item.ts'
import {
  ADDITIVE_BAG,
  type AdditiveHolder,
  type AdditiveId,
  type AdditiveStore,
  type Coord,
  type Hangar,
  type RectBase,
  type SeedStore,
  type SugarBin,
} from '../building.ts'
import type { Drop } from '../drop.ts'
import { consignItem, consignUnits } from '../store.ts'
import { restockAdditivesBody, restockSeedsBody } from '../feature-place/place.ts'
import { Act, type Cmd } from '../log.ts'
import { statsOf } from '../modifiers.ts'
import { Plant, Turf } from '../plant.ts'
import { isSolid, isTilled, type Cell } from '../plot.ts'
import { FERT_PLOT_MAX, WEED_SPRAYED } from '../soil.ts'
import { stepHold, type Sensor } from '../sensor.ts'
import type { SeatId, World } from '../world.ts'
import { ANY, pickTakes, type PadGoods, type Pick } from './pick.ts'
import type {
  Cargo,
  Drive,
  PadCell,
  Route,
  RouteId,
  RouteStop,
  Trailer,
  TrailerPose,
  Vehicle,
  VehiclePose,
} from './vehicle.h.ts'

export { cargoCount, compactSlots, insertSlots }

export type {
  Cargo,
  Drive,
  HarvestSlot,
  PadCell,
  Route,
  RouteDeploy,
  RouteEnd,
  RouteId,
  RouteStop,
  SeedHopper,
  SprayHopper,
  Trailer,
  TrailerId,
  TrailerKind,
  TrailerPose,
  Vehicle,
  VehicleId,
  VehicleKind,
  VehiclePose,
  VehicleSlot,
} from './vehicle.h.ts'

export function emptyVehicleSlots(): Slot[] {
  return Array.from({ length: VEHICLE_SLOTS }, (): Slot => ({ kind: 'empty' }))
}

export function emptyHarvestSlots(): Slot[] {
  return Array.from({ length: HARVEST_SLOTS }, (): Slot => ({ kind: 'empty' }))
}

export function makeQuad(id: VehicleId, fuel: number, slots: Slot[], pose: VehiclePose): Extract<Vehicle, { kind: 'quad' }> {
  return { kind: 'quad', id, fuel, slots, pose, route: 'none', cursor: 0, running: false, dwell: 0 }
}

export function makeTractor(
  id: VehicleId,
  fuel: number,
  hitch: TrailerId | 'none',
  boom: 1 | 3,
  pose: VehiclePose,
): Extract<Vehicle, { kind: 'tractor' }> {
  return { kind: 'tractor', id, fuel, hitch, boom, working: 0, pose, route: 'none', cursor: 0, running: false, dwell: 0 }
}

export function hangarPad(base: RectBase): Coord[] {
  const row = base.row + HANGAR_H
  return Array.from({ length: HANGAR_W }, (_, i) => ({ col: base.col + i, row }))
}

export function siloPad(base: RectBase): Coord[] {
  const row = base.row + SILO_H
  return Array.from({ length: SILO_W }, (_, i) => ({ col: base.col + i, row }))
}

export function dropoffPad(base: RectBase): Coord[] {
  return Array.from({ length: base.w }, (_, i) => ({ row: base.row - 1, col: base.col + i }))
}

export function takeupPad(base: RectBase): Coord[] {
  return Array.from({ length: base.w }, (_, i) => ({ row: base.row + base.h, col: base.col + i }))
}

export function onPad(pads: readonly Coord[], at: Coord): boolean {
  return pads.some(p => p.col === at.col && p.row === at.row)
}

export function padCenter(base: RectBase): { x: number; y: number } {
  return { x: base.col + HANGAR_W / 2, y: base.row + HANGAR_H + 0.5 }
}

export function surfaceMul(w: World, at: Coord): number {
  const paving = w.pavingAt(at)
  if (paving === 'paved' || paving === 'asphalt') return SURFACE_PAVED
  const c = w.cell(at)
  if (isTilled(c)) return SURFACE_SLOW
  if (c.kind === 'rock' || isSolid(c)) return SURFACE_SLOW
  return SURFACE_NORMAL
}

export function seekSpeed(speed: number, target: number, accel: number, dt: number): number {
  const step = accel * dt
  const d = target - speed
  if (Math.abs(d) <= step) return target
  return speed + Math.sign(d) * step
}

export function wrapHeading(h: number): number {
  const t = TWO_PI
  const n = h % t
  return n < 0 ? n + t : n
}

export function headingDelta(from: number, to: number): number {
  const d = wrapHeading(to - from)
  return d > Math.PI ? d - TWO_PI : d
}

export function stopXY(s: RouteStop): { x: number; y: number } {
  return { x: s.at.col + 0.5, y: s.at.row + 0.5 }
}

const TWO_PI = Math.PI * 2

export function hitchP(x: number, y: number, heading: number): { x: number; y: number } {
  return { x: x - HITCH_BACK * Math.cos(heading), y: y - HITCH_BACK * Math.sin(heading) }
}

export function trailerCenter(p: { x: number; y: number }, heading: number): { x: number; y: number } {
  return { x: p.x - (TRAILER_LEN / 2) * Math.cos(heading), y: p.y - (TRAILER_LEN / 2) * Math.sin(heading) }
}

export function trailerRear(p: { x: number; y: number }, heading: number): { x: number; y: number } {
  return { x: p.x - TRAILER_LEN * Math.cos(heading), y: p.y - TRAILER_LEN * Math.sin(heading) }
}

export function followHitch(
  pose: Extract<TrailerPose, { kind: 'attached' }>,
  before: { x: number; y: number; heading: number },
  after: { x: number; y: number; heading: number },
): void {
  const p0 = hitchP(before.x, before.y, before.heading)
  const center = trailerCenter(p0, pose.heading)
  const p1 = hitchP(after.x, after.y, after.heading)
  const rear = {
    x: center.x - (TRAILER_LEN / 2) * Math.cos(pose.heading),
    y: center.y - (TRAILER_LEN / 2) * Math.sin(pose.heading),
  }
  pose.heading = wrapHeading(Math.atan2(p1.y - rear.y, p1.x - rear.x))
}

function proj(px: number, py: number, ax: number, ay: number): number {
  return px * ax + py * ay
}

function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
  return a1 >= b0 && b1 >= a0
}

export function boomHits(p: { x: number; y: number }, heading: number, wide: number, inWorld: (at: Coord) => boolean): Coord[] {
  const cos = Math.cos(heading)
  const sin = Math.sin(heading)
  const px = -sin
  const py = cos
  const ha = BOOM_LONG / 2
  const hp = wide / 2
  const corners = [
    { x: p.x + cos * ha + px * hp, y: p.y + sin * ha + py * hp },
    { x: p.x + cos * ha - px * hp, y: p.y + sin * ha - py * hp },
    { x: p.x - cos * ha + px * hp, y: p.y - sin * ha + py * hp },
    { x: p.x - cos * ha - px * hp, y: p.y - sin * ha - py * hp },
  ]
  let minX = corners[0].x
  let maxX = corners[0].x
  let minY = corners[0].y
  let maxY = corners[0].y
  corners.forEach(c => {
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minY) minY = c.y
    if (c.y > maxY) maxY = c.y
  })
  const axes = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: cos, y: sin },
    { x: px, y: py },
  ]
  const hits: Coord[] = []
  const col0 = Math.floor(minX)
  const col1 = Math.floor(maxX)
  const row0 = Math.floor(minY)
  const row1 = Math.floor(maxY)
  for (let row = row0; row <= row1; row++) {
    for (let col = col0; col <= col1; col++) {
      const at = { col, row }
      if (!inWorld(at)) continue
      const tile = [
        { x: col, y: row },
        { x: col + 1, y: row },
        { x: col, y: row + 1 },
        { x: col + 1, y: row + 1 },
      ]
      const hit = axes.every(axis => {
        const t = tile.map(c => proj(c.x, c.y, axis.x, axis.y))
        const b = corners.map(c => proj(c.x, c.y, axis.x, axis.y))
        return overlaps(Math.min(...t), Math.max(...t), Math.min(...b), Math.max(...b))
      })
      if (hit) hits.push(at)
    }
  }
  hits.sort((a, b) => (a.row === b.row ? a.col - b.col : a.row - b.row))
  return hits
}

export function trailerUsed(t: Trailer): number {
  if (t.kind === 'seed') return t.hopper.kind === 'empty' ? 0 : t.hopper.item.count
  if (t.kind === 'spray') return t.hopper.kind === 'empty' ? 0 : Math.floor(t.hopper.item.liters)
  return t.slots.reduce((n, s) => n + (s.kind === 'hold' ? cargoCount(s.item) : 0), 0)
}

export function kindVMax(kind: VehicleKind): number {
  return kind === 'tractor' ? TRACTOR_VMAX : QUAD_VMAX
}

export function kindAccel(kind: VehicleKind): number {
  return kind === 'tractor' ? TRACTOR_ACCEL : QUAD_ACCEL
}

export function kindYaw(kind: VehicleKind): number {
  return kind === 'tractor' ? TRACTOR_YAW : QUAD_YAW
}

export function integrateVehicle(
  pose: Extract<VehiclePose, { kind: 'field' }>,
  drive: Drive,
  dt: number,
  fuel: number,
  surface: number,
  inWorld: (at: Coord) => boolean,
  vMax: number,
  accel: number,
  yaw: number,
): void {
  pose.heading = wrapHeading(pose.heading + drive.steer * yaw * dt)
  const cap = vMax * surface * (fuel > 0 ? 1 : QUAD_EMPTY_MUL)
  const target = drive.throttle === 1 ? cap : drive.throttle === -1 ? -cap : 0
  const braking = pose.speed !== 0 && Math.sign(drive.throttle) === -Math.sign(pose.speed)
  pose.speed = seekSpeed(pose.speed, target, braking ? accel * 2 : accel, dt)
  const nx = pose.x + Math.cos(pose.heading) * pose.speed * dt
  const ny = pose.y + Math.sin(pose.heading) * pose.speed * dt
  if (inWorld({ col: Math.floor(nx), row: Math.floor(ny) })) {
    pose.x = nx
    pose.y = ny
  }
}

export function isPadCell(c: Cell): c is PadCell {
  return 'pads' in c && c.pads === 'both'
}

export function padDropCells(c: PadCell): Coord[] {
  return c.padPorts().flatMap(p => (p.role === 'in' ? [p.at] : []))
}

export function padTakeCells(c: PadCell): Coord[] {
  return c.padPorts().flatMap(p => (p.role === 'out' ? [p.at] : []))
}

export function trailerOf(trailers: readonly Trailer[], id: TrailerId): Trailer {
  const t = trailers.find(x => x.id === id)
  if (t === undefined) throw new Error('hitch')
  return t
}

export function vehicleCargo(v: Vehicle, trailers: readonly Trailer[]): Cargo | undefined {
  if (v.kind === 'quad') return { kind: 'quad', slots: v.slots }
  if (v.hitch === 'none') return undefined
  const t = trailerOf(trailers, v.hitch)
  if (t.kind === 'harvest') return { kind: 'harvest', slots: t.slots }
  if (t.kind === 'seed') return { kind: 'seed', trailer: t }
  return { kind: 'spray', trailer: t }
}

export function dumpAccept(dest: PadCell, item: Item): number {
  return dest.accept(item)
}

function dumpApply(dest: PadCell, item: Item, n: number, take: (n: number) => void): void {
  dest.apply(item, n)
  take(dest.takeAll ? -1 : n)
}

export function canDumpCargo(cargo: Cargo, dest: PadCell, pick: Pick): boolean {
  return cargoSome(cargo, item => pickTakes(pick, item) && dumpAccept(dest, item) > 0)
}

export function dumpCargo(cargo: Cargo, dest: PadCell, pick: Pick): void {
  cargoEach(cargo, (item, take) => {
    if (!pickTakes(pick, item)) return
    const n = dumpAccept(dest, item)
    if (n <= 0) return
    dumpApply(dest, item, n, take)
  })
  compactCargo(cargo)
}

export function canPull(src: PadCell, cargo: Cargo, drops: readonly Drop[], pick: Pick): boolean {
  if (src.kind === 'chest' || src.kind === 'freezer' || src.kind === 'silo-produce') {
    return src.slots.some(s => s.kind === 'hold' && pickTakes(pick, s.item) && cargoCouldTake(cargo, s.item))
  }
  if (src.kind === 'seed-silo' || src.kind === 'silo-seed') {
    return src.seeds.some(st => {
      const item: Item = { kind: 'seeds', crop: st.crop, variety: st.variety, quality: st.quality, count: st.count }
      return st.count > 0 && pickTakes(pick, item) && cargoCouldTake(cargo, item)
    })
  }
  if (src.kind === 'additive-store' || src.kind === 'silo-spray') {
    const bag = sugarBag(src.sugar, src.sugar.liters < SUGAR_BAG ? src.sugar.liters : SUGAR_BAG)
    if (src.sugar.liters > 0 && pickTakes(pick, bag) && cargoCouldTake(cargo, bag)) return true
    return src.held.some(h => {
      if (h.liters <= 0) return false
      const cap = ADDITIVE_BAG[h.id]
      const liters = cap < h.liters ? cap : h.liters
      const item: Item = { kind: h.id, liters, capacityLiters: cap }
      return pickTakes(pick, item) && cargoCouldTake(cargo, item)
    })
  }
  return padTakeCells(src).some(p =>
    drops.some(d => d.at.col === p.col && d.at.row === p.row && pickTakes(pick, d.item) && cargoCouldTake(cargo, d.item)),
  )
}

export function pullFrom(src: PadCell, cargo: Cargo, drops: Drop[], pick: Pick): void {
  if (src.kind === 'chest' || src.kind === 'freezer' || src.kind === 'silo-produce') pullSlots(src.slots, cargo, pick)
  else if (src.kind === 'seed-silo' || src.kind === 'silo-seed') pullSilo(src, cargo, pick)
  else if (src.kind === 'additive-store' || src.kind === 'silo-spray') {
    pullSugar(src, cargo, pick)
    pullAdditive(src, cargo, pick)
  }
  else pullDrops(padTakeCells(src), cargo, drops, pick)
}

function pullSlots(slots: Slot[], cargo: Cargo, pick: Pick): void {
  slots.forEach((s, i) => {
    if (s.kind !== 'hold') return
    if (!pickTakes(pick, s.item)) return
    if (giveCargo(cargo, s.item)) slots[i] = { kind: 'empty' }
  })
  compactSlots(slots)
}

function pullSilo(silo: SeedStore, cargo: Cargo, pick: Pick): void {
  for (let i = 0; i < silo.seeds.length; ) {
    const st = silo.seeds[i]
    const item: Item = { kind: 'seeds', crop: st.crop, variety: st.variety, quality: st.quality, count: st.count }
    if (!pickTakes(pick, item)) {
      i += 1
      continue
    }
    giveCargo(cargo, item)
    st.count = item.count
    if (st.count <= 0) silo.seeds.splice(i, 1)
    else i += 1
  }
}

function sugarBag(bin: SugarBin, liters: number): Extract<Item, { kind: 'sugar' }> {
  return { kind: 'sugar', liters, capacityLiters: SUGAR_BAG, unitSale: bin.unitSale, quality: bin.quality }
}

export function putSugarInto(store: AdditiveStore, liters: number, unitSale: number, quality: number): number {
  return store.putSugar(liters, unitSale, quality)
}

function pullSugar(store: AdditiveHolder, cargo: Cargo, pick: Pick): void {
  while (store.sugar.liters > 0) {
    const liters = store.sugar.liters < SUGAR_BAG ? store.sugar.liters : SUGAR_BAG
    const item = sugarBag(store.sugar, liters)
    if (!pickTakes(pick, item)) return
    giveCargo(cargo, item)
    const taken = liters - item.liters
    if (taken <= 0) return
    store.sugar.liters -= taken
  }
}

function pullAdditive(store: AdditiveHolder, cargo: Cargo, pick: Pick): void {
  for (let i = 0; i < store.held.length; ) {
    const h = store.held[i]
    const bag = ADDITIVE_BAG[h.id]
    while (h.liters > 0) {
      const liters = bag < h.liters ? bag : h.liters
      const item: Extract<Item, { kind: AdditiveId }> = { kind: h.id, liters, capacityLiters: bag }
      if (!pickTakes(pick, item)) break
      const before = item.liters
      giveCargo(cargo, item)
      const taken = before - item.liters
      if (taken <= 0) break
      h.liters -= taken
    }
    if (h.liters <= 0) store.held.splice(i, 1)
    else i += 1
  }
}

function pullDrops(pads: Coord[], cargo: Cargo, drops: Drop[], pick: Pick): void {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]
    if (!onPad(pads, d.at)) continue
    if (!pickTakes(pick, d.item)) continue
    if (giveCargo(cargo, d.item)) drops.splice(i, 1)
  }
}

function cargoSome(cargo: Cargo, fn: (item: Item) => boolean): boolean {
  if (cargo.kind === 'quad' || cargo.kind === 'harvest') {
    return cargo.slots.some(s => s.kind === 'hold' && fn(s.item))
  }
  if (cargo.kind === 'seed') return cargo.trailer.hopper.kind === 'hold' && fn(cargo.trailer.hopper.item)
  return cargo.trailer.hopper.kind === 'hold' && fn(cargo.trailer.hopper.item)
}

function cargoEach(cargo: Cargo, fn: (item: Item, take: (n: number) => void) => void): void {
  if (cargo.kind === 'quad' || cargo.kind === 'harvest') {
    cargo.slots.forEach((s, i) => {
      if (s.kind !== 'hold') return
      fn(s.item, n => {
        if (n < 0 || takeItemCount(s.item, n)) cargo.slots[i] = { kind: 'empty' }
      })
    })
    return
  }
  if (cargo.trailer.hopper.kind !== 'hold') return
  const held = cargo.trailer.hopper.item
  fn(held, n => {
    if (n < 0 || takeItemCount(held, n)) cargo.trailer.hopper = { kind: 'empty' }
  })
}

function compactCargo(cargo: Cargo): void {
  if (cargo.kind === 'quad' || cargo.kind === 'harvest') compactSlots(cargo.slots)
}

function sprayBag(item: Item): item is Extract<Item, { kind: 'fertilizer' | 'compost' | 'weed-spray' }> {
  return item.kind === 'fertilizer' || item.kind === 'compost' || item.kind === 'weed-spray'
}

function cargoCouldTake(cargo: Cargo, item: Item): boolean {
  if (cargo.kind === 'quad') return slotsCouldTake(cargo.slots, item, VEHICLE_SLOTS, undefined)
  if (cargo.kind === 'harvest') return slotsCouldTake(cargo.slots, item, HARVEST_SLOTS, TRAILER_CAP)
  if (cargo.kind === 'seed') {
    if (item.kind !== 'seeds') return false
    if (cargo.trailer.hopper.kind === 'empty') return item.count > 0
    const h = cargo.trailer.hopper.item
    if (h.crop !== item.crop || h.variety !== item.variety) return false
    return h.count < TRAILER_CAP
  }
  if (!sprayBag(item)) return false
  if (cargo.trailer.hopper.kind === 'empty') return item.liters > 0
  if (cargo.trailer.hopper.item.kind !== item.kind) return false
  return Math.floor(cargo.trailer.hopper.item.liters) < TRAILER_CAP
}

function giveCargo(cargo: Cargo, item: Item): boolean {
  if (cargo.kind === 'quad') return giveSlots(cargo.slots, item, VEHICLE_SLOTS, undefined)
  if (cargo.kind === 'harvest') return giveSlots(cargo.slots, item, HARVEST_SLOTS, TRAILER_CAP)
  if (cargo.kind === 'seed') {
    if (item.kind !== 'seeds') return false
    const have = cargo.trailer.hopper.kind === 'empty' ? 0 : cargo.trailer.hopper.item.count
    if (cargo.trailer.hopper.kind === 'hold') {
      const h = cargo.trailer.hopper.item
      if (h.crop !== item.crop || h.variety !== item.variety) return false
    }
    const n = item.count < TRAILER_CAP - have ? item.count : TRAILER_CAP - have
    if (n <= 0) return false
    if (cargo.trailer.hopper.kind === 'empty') {
      cargo.trailer.hopper = { kind: 'hold', item: { kind: 'seeds', crop: item.crop, variety: item.variety, quality: item.quality, count: n } }
    } else {
      cargo.trailer.hopper.item.quality =
        (cargo.trailer.hopper.item.quality * cargo.trailer.hopper.item.count + item.quality * n) /
        (cargo.trailer.hopper.item.count + n)
      cargo.trailer.hopper.item.count += n
    }
    item.count -= n
    return item.count <= 0
  }
  if (!sprayBag(item)) return false
  const have = cargo.trailer.hopper.kind === 'empty' ? 0 : cargo.trailer.hopper.item.liters
  if (cargo.trailer.hopper.kind === 'hold' && cargo.trailer.hopper.item.kind !== item.kind) return false
  const room = TRAILER_CAP - Math.floor(have)
  const n = item.liters < room ? item.liters : room
  if (n <= 0) return false
  if (cargo.trailer.hopper.kind === 'empty') {
    cargo.trailer.hopper = { kind: 'hold', item: { kind: item.kind, liters: n, capacityLiters: item.capacityLiters } }
  } else cargo.trailer.hopper.item.liters += n
  item.liters -= n
  return item.liters <= 0
}

function takeItemCount(item: Item, n: number): boolean {
  if ('count' in item) {
    item.count -= n
    return item.count <= 0
  }
  if ('liters' in item) {
    item.liters -= n
    return item.liters <= 0
  }
  return true
}

export function storedHere(p: VehiclePose | TrailerPose, origin: Coord): boolean {
  return p.kind === 'stored' && p.hangar.col === origin.col && p.hangar.row === origin.row
}

function harvestInsert(slots: Slot[], item: Item): boolean {
  return insertSlots(slots, item, HARVEST_SLOTS, TRAILER_CAP)
}

export function driverVehicle(w: World, id: SeatId): Vehicle | undefined {
  return w.vehicles.find(v => v.pose.kind === 'field' && v.pose.driver === id)
}

export function cargo(w: World): Cargo | undefined {
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field') return undefined
  return vehicleCargo(v, w.trailers)
}

export const PAD_SKUS: readonly SkuId[] = [
  'buy-chest',
  'buy-freezer',
  'buy-freezer-large',
  'buy-compost-box',
  'buy-grinder',
  'buy-mill',
  'buy-infuser',
  'buy-jam',
  'buy-still',
  'buy-furnace',
  'buy-research-station',
  'buy-refuel',
  'buy-sorter',
  'buy-silo-seed',
  'buy-silo-spray',
  'buy-silo-produce',
  'buy-warehouse',
]

export const HANGAR_PAD_SKUS: readonly SkuId[] = ['buy-hangar']

export const SILO_PAD_SKUS: readonly SkuId[] = ['buy-silo-seed', 'buy-silo-spray', 'buy-silo-produce']

export function padBuildings(w: World): PadCell[] {
  const out: PadCell[] = []
  for (const at of w.machines.values()) {
    const c = w.cell(at)
    if (isPadCell(c)) out.push(c)
  }
  for (const at of w.stores.values()) {
    const c = w.cell(at)
    if (c.kind === 'chest' || c.kind === 'freezer') out.push(c)
  }
  out.push(w.silo, w.additives, ...w.warehouses)
  out.push(...w.seedSilos, ...w.spraySilos, ...w.produceSilos)
  return out
}

export function padHit(w: World, at: Coord): { cell: PadCell; side: 'dropoff' | 'takeup' | 'refuel' } | undefined {
  for (const cell of padBuildings(w)) {
    if (onPad(padDropCells(cell), at)) return { cell, side: 'dropoff' }
    if (onPad(padTakeCells(cell), at)) {
      if (cell.kind === 'refuel') return { cell, side: 'refuel' }
      return { cell, side: 'takeup' }
    }
  }
  return undefined
}

export function padGoodsAt(w: World, at: Coord): PadGoods {
  const hit = padHit(w, at)
  if (hit === undefined) return 'all'
  if (hit.side === 'refuel') return 'all'
  return hit.cell.padGoods(hit.side === 'dropoff' ? 'in' : 'out')
}

export function stopAt(w: World, at: Coord): RouteStop | undefined {
  if (!w.inWorld(at)) return undefined
  const hit = padHit(w, at)
  if (hit !== undefined && hit.side === 'dropoff') return { kind: 'unload', at: { col: at.col, row: at.row }, pick: ANY }
  if (hit !== undefined && hit.side === 'takeup') return { kind: 'load', at: { col: at.col, row: at.row }, pick: ANY }
  if (hit !== undefined && hit.side === 'refuel') return { kind: 'refuel', at: { col: at.col, row: at.row }, wait: false }
  if (w.cell(at).kind === 'traffic-light') return { kind: 'wait', at: { col: at.col, row: at.row } }
  if (w.cell(at).kind === 'refuel') return undefined
  return { kind: 'goto', at: { col: at.col, row: at.row } }
}

export function enterBody(w: World): void {
  if (driverVehicle(w, w.local) !== undefined) {
    w.disembark()
    return
  }
  const actor = w.seats[w.local].actor
  let best: Vehicle | undefined
  let bestD = Infinity
  w.vehicles.forEach(v => {
    if (v.pose.kind !== 'field' || v.pose.driver !== 'none') return
    const d = Math.hypot(actor.x - v.pose.x, actor.y - v.pose.y)
    if (d > 1.5) return
    if (best === undefined || d < bestD) {
      best = v
      bestD = d
    }
  })
  if (best === undefined) return
  w.embark(best.id)
}

export function parkedAt(w: World, at: Coord): Vehicle | undefined {
  return w.vehicles.find(
    v =>
      v.pose.kind === 'field' &&
      v.pose.driver === 'none' &&
      Math.floor(v.pose.x) === at.col &&
      Math.floor(v.pose.y) === at.row,
  )
}

export function hangarOrigin(w: World, at: Coord): Coord | undefined {
  if (!w.inWorld(at)) return undefined
  const c = w.cell(at)
  if (c.kind !== 'hangar') return undefined
  return { col: c.base.col, row: c.base.row }
}

export function hangarStores(w: World, origin: Coord): boolean {
  return w.vehicles.some(v => storedHere(v.pose, origin)) || w.trailers.some(t => storedHere(t.pose, origin))
}

export function hangarAtPad(w: World, at: Coord): Hangar | undefined {
  return w.hangars.find(h => hangarPad(h.base).some(p => p.col === at.col && p.row === at.row))
}

export function hasCargo(w: World): boolean {
  const v = driverVehicle(w, w.local)
  if (v?.pose.kind !== 'field') return false
  if (v.kind === 'tractor' && v.hitch === 'none') return false
  return true
}

function padSideOfLocal(w: World): 'dropoff' | 'takeup' | undefined {
  const v = driverVehicle(w, w.local)
  if (v?.pose.kind !== 'field') return undefined
  const side = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })?.side
  return side === 'refuel' ? undefined : side
}

export function onDropoffPad(w: World): boolean {
  return padSideOfLocal(w) === 'dropoff'
}

export function onTakeupPad(w: World): boolean {
  return padSideOfLocal(w) === 'takeup'
}

export function machinePads(w: World): { col: number; row: number; side: 'dropoff' | 'takeup' | 'refuel'; legal: boolean }[] {
  w.act = w.seats[w.local]
  const v = driverVehicle(w, w.local)
  const floor =
    v !== undefined && v.pose.kind === 'field' ? { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) } : undefined
  const out: { col: number; row: number; side: 'dropoff' | 'takeup' | 'refuel'; legal: boolean }[] = []
  padBuildings(w).forEach(b => {
    padDropCells(b).forEach(p => {
      const on = floor !== undefined && p.col === floor.col && p.row === floor.row
      out.push({ col: p.col, row: p.row, side: 'dropoff', legal: on && unloadWould(w) })
    })
    padTakeCells(b).forEach(p => {
      const on = floor !== undefined && p.col === floor.col && p.row === floor.row
      if (b.kind === 'refuel') out.push({ col: p.col, row: p.row, side: 'refuel', legal: false })
      else out.push({ col: p.col, row: p.row, side: 'takeup', legal: on && loadWould(w) })
    })
  })
  return out
}

export function driveBody(w: World, throttle: -1 | 0 | 1, steer: -1 | 0 | 1): void {
  if (driverVehicle(w, w.act.id) === undefined) return
  w.act.drive = { throttle, steer }
  w.ping()
}

export function buyVehicleBody(w: World, at: Coord, k: VehicleKind): void {
  if (!w.done.has('unlock-vehicles')) return
  const price = k === 'quad' ? QUAD_PRICE : TRACTOR_PRICE
  if (w.money < price) return
  const origin = hangarOrigin(w, at)
  if (origin === undefined) return
  w.money -= price
  const id = w.nextVehicleId
  w.nextVehicleId += 1
  const pose = { kind: 'stored' as const, hangar: { ...origin } }
  w.vehicles.push(k === 'quad' ? makeQuad(id, 1, emptyVehicleSlots(), pose) : makeTractor(id, 1, 'none', 3, pose))
  w.ping()
}

export function buyTrailerBody(w: World, at: Coord, k: TrailerKind): void {
  if (!w.done.has('unlock-vehicles')) return
  const price = k === 'seed' ? TRAILER_SEED_PRICE : k === 'spray' ? TRAILER_SPRAY_PRICE : TRAILER_HARVEST_PRICE
  if (w.money < price) return
  const origin = hangarOrigin(w, at)
  if (origin === undefined) return
  w.money -= price
  const id = w.nextTrailerId
  w.nextTrailerId += 1
  const pose = { kind: 'stored' as const, hangar: { ...origin } }
  const trailer: Trailer =
    k === 'seed'
      ? { kind: 'seed', id, pose, hopper: { kind: 'empty' } }
      : k === 'spray'
        ? { kind: 'spray', id, pose, hopper: { kind: 'empty' } }
        : { kind: 'harvest', id, pose, slots: emptyHarvestSlots() }
  w.trailers.push(trailer)
  w.ping()
}

export function deployBody(w: World, id: VehicleId, at: Coord, hitch: TrailerId | 'none'): void {
  const v = w.vehicles.find(x => x.id === id)
  if (v?.pose.kind !== 'stored') return
  if (driverVehicle(w, w.act.id) !== undefined) return
  const origin = hangarOrigin(w, at)
  if (origin === undefined) return
  const hangar = w.cell(origin)
  if (hangar.kind !== 'hangar') return
  const pad = padCenter(hangar.base)
  if (!w.inWorld({ col: Math.floor(pad.x), row: Math.floor(pad.y) })) return
  if (v.kind === 'quad' && hitch !== 'none') return
  let trailer: Trailer | undefined
  if (v.kind === 'tractor') {
    if (hitch !== 'none') {
      trailer = w.trailers.find(x => x.id === hitch)
      if (trailer?.pose.kind !== 'stored') return
    }
    v.hitch = hitch
  }
  v.pose = {
    kind: 'field',
    x: pad.x,
    y: pad.y,
    heading: HEADING_SOUTH,
    speed: 0,
    driver: w.act.id,
  }
  if (trailer !== undefined) {
    trailer.pose = { kind: 'attached', vehicle: id, heading: HEADING_SOUTH }
  }
  w.act.drive = { throttle: 0, steer: 0 }
  w.act.queue.length = 0
  w.act.workLeft = 0
  w.act.workTotal = 0
  w.act.filling = false
  w.act.cue = { kind: 'none' }
  w.act.actor.x = pad.x
  w.act.actor.y = pad.y
  w.ping()
}

export function board(w: World, v: Vehicle): void {
  if (v.pose.kind !== 'field') return
  v.pose.driver = w.act.id
  w.act.drive = { throttle: 0, steer: 0 }
  w.act.queue.length = 0
  w.act.workLeft = 0
  w.act.workTotal = 0
  w.act.filling = false
  w.act.cue = { kind: 'none' }
  w.act.actor.x = v.pose.x
  w.act.actor.y = v.pose.y
}

export function embarkBody(w: World, id: VehicleId): void {
  const v = w.vehicles.find(x => x.id === id)
  if (v?.pose.kind !== 'field' || v.pose.driver !== 'none') return
  if (driverVehicle(w, w.act.id) !== undefined) return
  if (v.running) {
    v.running = false
    v.pose.speed = 0
  }
  const reach = Math.hypot(w.act.actor.x - v.pose.x, w.act.actor.y - v.pose.y)
  if (reach <= 1.5) {
    board(w, v)
    w.ping()
    return
  }
  w.enqueueOn(w.act, { act: 'embark', id })
}

export function disembarkBody(w: World): void {
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field') return
  v.pose.speed = 0
  v.pose.driver = 'none'
  w.act.actor.x = v.pose.x
  w.act.actor.y = v.pose.y
  w.act.drive = { throttle: 0, steer: 0 }
  w.act.queue.length = 0
  w.ping()
}

export function dockBody(w: World): void {
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field') return
  const hangar = hangarAtPad(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  if (hangar === undefined) return
  const x = v.pose.x
  const y = v.pose.y
  const origin = { col: hangar.base.col, row: hangar.base.row }
  if (v.kind === 'tractor' && v.hitch !== 'none') {
    const t = w.trailers.find(x => x.id === v.hitch)
    if (t !== undefined) t.pose = { kind: 'stored', hangar: origin }
    v.hitch = 'none'
  }
  v.pose = { kind: 'stored', hangar: origin }
  v.running = false
  w.act.actor.x = x
  w.act.actor.y = y
  w.act.drive = { throttle: 0, steer: 0 }
  w.act.queue.length = 0
  w.ping()
}

export function swapVehicleBody(w: World, id: VehicleId, i: VehicleSlot): void {
  const v = w.vehicles.find(x => x.id === id)
  if (v?.kind !== 'quad' || v.pose.kind !== 'field' || v.pose.driver !== 'none' || v.running) return
  const held = w.act.hand
  w.act.hand = v.slots[i]
  v.slots[i] = held
  compactSlots(v.slots)
  w.ping()
}

export function swapTrailerBody(w: World, u: TrailerId, i: HarvestSlot): void {
  const t = w.trailers.find(x => x.id === u)
  if (t?.pose.kind !== 'attached') return
  const hitch = t.pose.vehicle
  const v = w.vehicles.find(x => x.id === hitch)
  if (v?.kind !== 'tractor' || v.pose.kind !== 'field' || v.pose.driver !== 'none' || v.running) return
  if (t.kind === 'seed') {
    if (i !== 0) return
    const hand = w.act.hand
    if (hand.kind === 'hold') {
      if (hand.item.kind !== 'seeds') return
      if (hand.item.count > TRAILER_CAP) return
      w.act.hand = t.hopper.kind === 'empty' ? { kind: 'empty' } : { kind: 'hold', item: t.hopper.item }
      t.hopper = { kind: 'hold', item: hand.item }
    } else {
      w.act.hand = t.hopper.kind === 'empty' ? { kind: 'empty' } : { kind: 'hold', item: t.hopper.item }
      t.hopper = { kind: 'empty' }
    }
    w.ping()
    return
  }
  if (t.kind === 'spray') {
    if (i !== 0) return
    const hand = w.act.hand
    if (hand.kind === 'hold') {
      if (!sprayBag(hand.item)) return
      if (Math.floor(hand.item.liters) > TRAILER_CAP) return
      w.act.hand = t.hopper.kind === 'empty' ? { kind: 'empty' } : { kind: 'hold', item: t.hopper.item }
      t.hopper = { kind: 'hold', item: hand.item }
    } else {
      w.act.hand = t.hopper.kind === 'empty' ? { kind: 'empty' } : { kind: 'hold', item: t.hopper.item }
      t.hopper = { kind: 'empty' }
    }
    w.ping()
    return
  }
  const slot = t.slots[i]
  const incoming = w.act.hand.kind === 'hold' ? cargoCount(w.act.hand.item) : 0
  const outgoing = slot.kind === 'hold' ? cargoCount(slot.item) : 0
  if (trailerUsed(t) - outgoing + incoming > TRAILER_CAP) return
  const held = w.act.hand
  w.act.hand = slot
  t.slots[i] = held
  compactSlots(t.slots)
  w.ping()
}

export function refillBody(w: World, at: Coord): void {
  if (hangarOrigin(w, at) === undefined) return
  const cost = w.vehicles.reduce((n, v) => n + (1 - v.fuel) * QUAD_REFILL, 0)
  if (w.money < cost) return
  w.money -= cost
  w.vehicles.forEach(v => {
    v.fuel = 1
  })
  w.ping()
}

export function setBoomBody(w: World, width: 1 | 3): void {
  const v = driverVehicle(w, w.act.id)
  if (v?.kind !== 'tractor') return
  v.boom = width
  w.ping()
}

export function stopLegal(w: World, s: RouteStop): boolean {
  if (!w.inWorld(s.at)) return false
  if (s.kind === 'goto') return w.cell(s.at).kind !== 'refuel'
  if (s.kind === 'wait') return w.cell(s.at).kind === 'traffic-light'
  if (s.kind === 'refuel') return padHit(w, s.at)?.side === 'refuel'
  const hit = padHit(w, s.at)
  if (hit === undefined) return false
  if (s.kind === 'unload') return hit.side === 'dropoff'
  return hit.side === 'takeup'
}

export function stripRouteStops(w: World, route: Route, drop: (s: RouteStop, i: number) => boolean): void {
  const map: number[] = []
  const kept: RouteStop[] = []
  route.stops.forEach((s, i) => {
    if (drop(s, i)) map[i] = -1
    else {
      map[i] = kept.length
      kept.push(s)
    }
  })
  route.stops = kept
  w.vehicles.forEach(v => {
    if (v.route !== route.id) return
    if (kept.length === 0) {
      v.cursor = 0
      v.running = false
      return
    }
    if (map[v.cursor] >= 0) {
      v.cursor = map[v.cursor]
      return
    }
    let j = v.cursor + 1
    while (j < map.length && map[j] < 0) j += 1
    v.cursor = j < map.length ? map[j] : 0
  })
}

export function stripStops(w: World, drop: (s: RouteStop) => boolean): void {
  w.routes.forEach(r => stripRouteStops(w, r, s => drop(s)))
}

export function stripPadStops(w: World, cell: PadCell): void {
  const pads = [...padDropCells(cell), ...padTakeCells(cell)]
  stripStops(
    w,
    s =>
      (s.kind === 'load' || s.kind === 'unload' || s.kind === 'refuel') &&
      pads.some(p => p.col === s.at.col && p.row === s.at.row),
  )
}

export type Deployable =
  | { kind: 'quad'; hangar: RectBase; vehicle: Extract<Vehicle, { kind: 'quad' }> }
  | {
      kind: 'tractor'
      hangar: RectBase
      vehicle: Extract<Vehicle, { kind: 'tractor' }>
      trailer: Trailer | undefined
      boom: 1 | 3
    }

export function vehiclesOnRoute(w: World, id: RouteId): number {
  return w.vehicles.filter(v => v.pose.kind === 'field' && v.route === id).length
}

export function deployRoute(w: World, id: RouteId): void {
  if (!w.done.has('unlock-dispatch')) return
  const route = w.routeById(id)
  if (route === undefined) return
  const pick = routeDeployable(w, route)
  if (pick === undefined) return
  const pad = padCenter(pick.hangar)
  const v: Vehicle = pick.vehicle
  if (pick.kind === 'tractor') {
    pick.vehicle.hitch = pick.trailer === undefined ? 'none' : pick.trailer.id
    pick.vehicle.boom = pick.boom
    if (pick.trailer !== undefined) {
      pick.trailer.pose = { kind: 'attached', vehicle: v.id, heading: HEADING_SOUTH }
    }
  }
  v.pose = { kind: 'field', x: pad.x, y: pad.y, heading: HEADING_SOUTH, speed: 0, driver: 'none' }
  v.route = route.id
  v.cursor = 0
  v.running = true
  v.dwell = 0
  w.ping()
}

export function routeDeployable(w: World, route: Route): Deployable | undefined {
  if (route.stops.length === 0) return undefined
  const deploy = route.deploy
  for (const h of w.hangars) {
    const origin = { col: h.base.col, row: h.base.row }
    const pad = padCenter(h.base)
    if (!w.inWorld({ col: Math.floor(pad.x), row: Math.floor(pad.y) })) continue
    if (deploy.kind === 'quad') {
      const vehicle = w.vehicles.find(v => v.kind === 'quad' && storedHere(v.pose, origin))
      if (vehicle?.kind === 'quad') return { kind: 'quad', hangar: h.base, vehicle }
      continue
    }
    const vehicle = w.vehicles.find(v => v.kind === 'tractor' && storedHere(v.pose, origin))
    if (vehicle?.kind !== 'tractor') continue
    if (deploy.trailer === 'none') {
      return { kind: 'tractor', hangar: h.base, vehicle, trailer: undefined, boom: deploy.boom }
    }
    const want = deploy.trailer
    const trailer = w.trailers.find(t => t.kind === want && storedHere(t.pose, origin))
    if (trailer === undefined) continue
    return { kind: 'tractor', hangar: h.base, vehicle, trailer, boom: deploy.boom }
  }
  return undefined
}

export function shiftCursor(cursor: number, from: number, to: number): number {
  if (cursor === from) return to
  if (from < cursor && cursor <= to) return cursor - 1
  if (to <= cursor && cursor < from) return cursor + 1
  return cursor
}

export function nearestHangar(w: World, at: { x: number; y: number }): Coord | undefined {
  let best: Coord | undefined
  let bestD = Infinity
  w.hangars.forEach(h => {
    const pad = padCenter(h.base)
    const d = Math.hypot(pad.x - at.x, pad.y - at.y)
    if (d >= bestD) return
    bestD = d
    best = { col: h.base.col, row: h.base.row }
  })
  return best
}

export function routeBody(w: World, cmd: Extract<Cmd, { a: typeof Act.route }>): void {
  if (!w.done.has('unlock-dispatch')) return
  if (cmd.k === 'create') {
    const id = w.nextRouteId
    w.nextRouteId += 1
    w.routes.push({ id, name: `Route ${id}`, stops: [], deploy: { kind: 'quad' }, end: 'loop' })
    w.ping()
    return
  }
  if (cmd.k === 'delete') {
    if (w.vehicles.some(v => v.route === cmd.r && v.pose.kind === 'field')) return
    const i = w.routes.findIndex(r => r.id === cmd.r)
    if (i < 0) return
    w.vehicles.forEach(v => {
      if (v.route !== cmd.r) return
      v.route = 'none'
      v.cursor = 0
      v.running = false
    })
    w.routes.splice(i, 1)
    w.ping()
    return
  }
  if (cmd.k === 'setEnd') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    route.end = cmd.end
    w.ping()
    return
  }
  if (cmd.k === 'setDeploy') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    route.deploy = cmd.d
    w.ping()
    return
  }
  if (cmd.k === 'add') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    if (!stopLegal(w, cmd.s)) return
    route.stops.push(cmd.s)
    w.ping()
    return
  }
  if (cmd.k === 'remove') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    if (cmd.i < 0 || cmd.i >= route.stops.length) return
    stripRouteStops(w, route, (_s, i) => i === cmd.i)
    w.ping()
    return
  }
  if (cmd.k === 'move') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    if (cmd.i < 0 || cmd.i >= route.stops.length) return
    if (!stopLegal(w, cmd.s)) return
    route.stops[cmd.i] = cmd.s
    w.ping()
    return
  }
  if (cmd.k === 'pick') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    if (cmd.i < 0 || cmd.i >= route.stops.length) return
    const stop = route.stops[cmd.i]
    if (stop.kind !== 'load' && stop.kind !== 'unload') return
    stop.pick = cmd.q
    w.ping()
    return
  }
  if (cmd.k === 'setWait') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    if (cmd.i < 0 || cmd.i >= route.stops.length) return
    const stop = route.stops[cmd.i]
    if (stop.kind !== 'refuel') return
    stop.wait = cmd.on
    w.ping()
    return
  }
  if (cmd.k === 'reorder') {
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    const n = route.stops.length
    if (cmd.i < 0 || cmd.i >= n || cmd.to < 0 || cmd.to >= n || cmd.i === cmd.to) return
    const moved = route.stops.splice(cmd.i, 1)[0]
    route.stops.splice(cmd.to, 0, moved)
    w.vehicles.forEach(v => {
      if (v.route !== route.id) return
      v.cursor = shiftCursor(v.cursor, cmd.i, cmd.to)
    })
    w.ping()
    return
  }
  if (cmd.k === 'rename') {
    if (cmd.n === '') return
    const route = w.routeById(cmd.r)
    if (route === undefined) return
    route.name = cmd.n
    w.ping()
    return
  }
  if (cmd.k === 'deploy') {
    deployRoute(w, cmd.r)
    return
  }
  if (cmd.k === 'recall') {
    const v = w.vehicles.find(x => x.id === cmd.v)
    if (v === undefined) return
    storeHome(w, v)
    return
  }
  if (cmd.k === 'automate') {
    const v = w.vehicles.find(x => x.id === cmd.v)
    if (v?.pose.kind !== 'stored' || v.route === 'none') return
    const route = w.routeById(v.route)
    if (!(route?.stops.length)) return
    const origin = hangarOrigin(w, { col: cmd.c[0], row: cmd.c[1] })
    if (origin === undefined) return
    const hangar = w.cell(origin)
    if (hangar.kind !== 'hangar') return
    const pad = padCenter(hangar.base)
    if (!w.inWorld({ col: Math.floor(pad.x), row: Math.floor(pad.y) })) return
    v.pose = {
      kind: 'field',
      x: pad.x,
      y: pad.y,
      heading: HEADING_SOUTH,
      speed: 0,
      driver: 'none',
    }
    v.cursor = 0
    v.running = true
    v.dwell = 0
    w.ping()
  }
}

export function stopArrived(pose: Extract<VehiclePose, { kind: 'field' }>, stop: RouteStop): boolean {
  const p = stopXY(stop)
  if (stop.kind === 'goto') return Math.hypot(pose.x - p.x, pose.y - p.y) <= ROUTE_ARRIVE
  if (Math.floor(pose.x) !== stop.at.col || Math.floor(pose.y) !== stop.at.row) return false
  return pose.speed === 0
}

function storeHome(w: World, v: Vehicle): boolean {
  if (v.pose.kind !== 'field' || v.pose.driver !== 'none') return false
  const origin = nearestHangar(w, v.pose)
  if (origin === undefined) return false
  if (v.kind === 'tractor' && v.hitch !== 'none') {
    trailerOf(w.trailers, v.hitch).pose = { kind: 'stored', hangar: origin }
    v.hitch = 'none'
  }
  v.pose = { kind: 'stored', hangar: origin }
  v.running = false
  w.ping()
  return true
}

export function advanceRoute(w: World, v: Vehicle, route: Route): void {
  const done = v.cursor + 1 >= route.stops.length
  if (done && route.end === 'hangar' && storeHome(w, v)) return
  v.cursor = (v.cursor + 1) % route.stops.length
  v.dwell = 0
}

function arriveGoto(w: World, v: Vehicle, pose: Extract<VehiclePose, { kind: 'field' }>): void {
  if (v.route === 'none') return
  const route = w.routeById(v.route)
  if (!(route?.stops.length)) return
  const stop = route.stops[v.cursor]
  if (stop.kind !== 'goto') return
  const p = stopXY(stop)
  if (Math.hypot(pose.x - p.x, pose.y - p.y) > ROUTE_ARRIVE) return
  advanceRoute(w, v, route)
}

function autoDrive(w: World, v: Vehicle, pose: Extract<VehiclePose, { kind: 'field' }>): Drive {
  const zero: Drive = { throttle: 0, steer: 0 }
  if (v.fuel === 0) return zero
  if (v.dwell !== 0) return zero
  if (v.route === 'none') return zero
  const route = w.routeById(v.route)
  if (!(route?.stops.length)) return zero
  const stop = route.stops[v.cursor]
  if (stopArrived(pose, stop)) return zero
  if (stop.kind !== 'goto' && Math.floor(pose.x) === stop.at.col && Math.floor(pose.y) === stop.at.row) return zero
  const target = stopXY(stop)
  const want = Math.atan2(target.y - pose.y, target.x - pose.x)
  const d = headingDelta(pose.heading, want)
  if (Math.abs(d) > ROUTE_ALIGN) return { throttle: 0, steer: d > 0 ? 1 : -1 }
  if (stop.kind !== 'goto') {
    const dist = Math.hypot(target.x - pose.x, target.y - pose.y)
    const decel = kindAccel(v.kind) * AUTO_DECEL_MUL
    const stopDist = (pose.speed * pose.speed) / (2 * decel) + 0.2
    if (dist <= stopDist) return zero
  }
  return { throttle: 1, steer: 0 }
}

function harvestItem(w: World, c: Cell): Item | undefined {
  if (c.kind === 'ripe') {
    const p = c.plant
    return { kind: 'fruit', ...fruitStack(p.crop, p.variety, p.quality, 1, p.stats(w.modifiers).sale, p.freshness, false) }
  }
  if (c.kind === 'growing') {
    const m = c.plant.maturity
    if (m < 0.2) return { kind: 'seeds', crop: c.plant.crop, variety: c.plant.variety, quality: c.plant.quality, count: 1 }
    if (m > 0.8) {
      const p = c.plant
      const q = w.bakeQuality(p)
      return { kind: 'fruit', ...fruitStack(p.crop, p.variety, q, 1, statsOf(p.crop, p.variety, q, w.modifiers).sale, m, false) }
    }
    return undefined
  }
  if (c.kind === 'dead') return { kind: 'dead', cls: CROPS[c.plant.crop].cls, count: 1 }
  if (c.kind === 'rotten') return { kind: 'rotten', cls: CROPS[c.crop].cls, count: 1, createdAt: w.clock.day }
  if (c.kind === 'weed') return { kind: 'weed', count: 1 }
  return undefined
}

function boomCell(w: World, t: Trailer, at: Coord): boolean {
  const c = w.cell(at)
  if (t.kind === 'seed') {
    if (t.hopper.kind === 'empty') return false
    if (c.kind !== 'empty') return false
    const seeds = t.hopper.item
    if (seeds.crop === 'grass') {
      const variant = Math.floor(w.rng.stream('gen').at(3, at.col, at.row) * 3) as 0 | 1 | 2
      w.setCell(at, { kind: 'turf', soil: c.soil, turf: new Turf(variant) })
    } else {
      w.setCell(at, { kind: 'growing', soil: c.soil, plant: new Plant(seeds.crop, seeds.variety, seeds.quality) })
    }
    seeds.count -= 1
    if (seeds.count === 0) t.hopper = { kind: 'empty' }
    return true
  }
  if (t.kind === 'spray') {
    if (t.hopper.kind === 'empty') return false
    const bag = t.hopper.item
    if (bag.kind === 'weed-spray') {
      if (!isTilled(c) || (c.kind !== 'weed' && c.soil.weedChance < 0)) return false
      c.soil.weedChance = WEED_SPRAYED
      if (c.kind === 'weed') w.setCell(at, { kind: 'empty', soil: c.soil })
      else w.track(at, c)
      bag.liters -= 1
      if (bag.liters < 1) t.hopper = { kind: 'empty' }
      return true
    }
    if (c.kind === 'tree') {
      if (c.soil.fertilizer >= c.soil.fertMax) return false
      const need = c.soil.fertMax - c.soil.fertilizer
      const use = need > bag.liters ? bag.liters : need
      c.soil.feed(use)
      bag.liters -= use
      if (bag.liters <= 0) t.hopper = { kind: 'empty' }
      return true
    }
    if (!isTilled(c) || c.soil.fertilizer >= FERT_PLOT_MAX) return false
    const need = FERT_PLOT_MAX - c.soil.fertilizer
    const use = need > bag.liters ? bag.liters : need
    c.soil.feed(use)
    bag.liters -= use
    if (bag.liters <= 0) t.hopper = { kind: 'empty' }
    return true
  }
  if (c.kind === 'tree' || c.kind === 'turf') return false
  const item = harvestItem(w, c)
  if (item === undefined) {
    if (c.kind === 'growing' && c.plant.maturity >= 0.2 && c.plant.maturity <= 0.8) {
      w.setCell(at, { kind: 'empty', soil: c.soil })
      return true
    }
    return false
  }
  if (!harvestInsert(t.slots, item)) return false
  if (c.kind === 'ripe') w.tally.harvests += 1
  if (isTilled(c)) w.setCell(at, { kind: 'empty', soil: c.soil })
  return true
}

function boom(
  w: World,
  v: Extract<Vehicle, { kind: 'tractor' }>,
  t: Trailer,
  active: boolean,
  steer: number,
  heading: number,
): void {
  if (v.pose.kind !== 'field') return
  if (!active) return
  if (steer !== 0) return
  if (v.pose.speed <= 0) return
  const p = trailerRear(hitchP(v.pose.x, v.pose.y, v.pose.heading), heading)
  const seen = new Set<string>()
  const worked = boomHits(p, heading, v.boom, at => w.inWorld(at)).map(at => {
    const c = w.cell(at)
    if (c.kind === 'tree') {
      const k = `${c.base.col},${c.base.row}`
      if (seen.has(k)) return false
      seen.add(k)
      return boomCell(w, t, { col: c.base.col, row: c.base.row })
    }
    return boomCell(w, t, at)
  })
  if (worked.some(Boolean)) v.working = BOOM_WORK_SECONDS
}

export function tickVehicles(w: World, dt: number): void {
  w.vehicles.forEach(v => {
    if (v.pose.kind !== 'field') return
    const pose = v.pose
    const before = { x: pose.x, y: pose.y, heading: pose.heading }
    const driver = pose.driver === 'none' ? undefined : w.seats[pose.driver]
    const accel = kindAccel(v.kind)
    const auto = driver === undefined && v.running
    if (v.kind === 'tractor' && v.working > 0) v.working = Math.max(0, v.working - dt)
    const workMul = v.kind === 'tractor' && v.working > 0 ? BOOM_WORK_MUL : 1
    let steer = 0
    if (auto) {
      const drive = autoDrive(w, v, pose)
      steer = drive.steer
      const driving = w.skillTier('driving-classes')
      if (drive.throttle !== 0 || drive.steer !== 0) {
        const next = v.fuel - (dt / QUAD_FUEL_SECONDS) * (1 - 0.05 * driving)
        v.fuel = next < 0 ? 0 : next
      }
      const at = { col: Math.floor(pose.x), row: Math.floor(pose.y) }
      const surface = surfaceMul(w, at)
      const drivingMul = 1 + 0.05 * driving
      const braking = drive.throttle === 0 && pose.speed !== 0
      integrateVehicle(
        pose,
        drive,
        dt,
        v.fuel,
        surface,
        p => w.inWorld(p),
        kindVMax(v.kind) * drivingMul * AUTO_VMAX_MUL * workMul,
        accel * drivingMul * (braking ? AUTO_DECEL_MUL : 1),
        kindYaw(v.kind),
      )
      if (v.fuel > 0) arriveGoto(w, v, pose)
    } else if (driver === undefined) {
      pose.speed = seekSpeed(pose.speed, 0, accel, dt)
      const nx = pose.x + Math.cos(pose.heading) * pose.speed * dt
      const ny = pose.y + Math.sin(pose.heading) * pose.speed * dt
      if (w.inWorld({ col: Math.floor(nx), row: Math.floor(ny) })) {
        pose.x = nx
        pose.y = ny
      }
    } else {
      steer = driver.drive.steer
      const driving = w.skillTier('driving-classes')
      if (driver.drive.throttle !== 0 || driver.drive.steer !== 0) {
        const next = v.fuel - (dt / QUAD_FUEL_SECONDS) * (1 - 0.05 * driving)
        v.fuel = next < 0 ? 0 : next
      }
      const at = { col: Math.floor(pose.x), row: Math.floor(pose.y) }
      const surface = surfaceMul(w, at)
      const drivingMul = 1 + 0.05 * driving
      integrateVehicle(
        pose,
        driver.drive,
        dt,
        v.fuel,
        surface,
        p => w.inWorld(p),
        kindVMax(v.kind) * drivingMul * workMul,
        accel * drivingMul,
        kindYaw(v.kind),
      )
      driver.actor.x = pose.x
      driver.actor.y = pose.y
    }
    if (v.kind === 'tractor' && v.hitch !== 'none') {
      const t = w.trailers.find(x => x.id === v.hitch)
      if (t !== undefined && t.pose.kind === 'attached') {
        followHitch(t.pose, before, pose)
        boom(w, v, t, driver !== undefined || auto, steer, t.pose.heading)
      }
    }
  })
}

export function transferLoad(w: World, v: Vehicle, pick: Pick): void {
  if (v.pose.kind !== 'field') return
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  const load = vehicleCargo(v, w.trailers)
  if (hit?.side !== 'takeup' || load === undefined) return
  const src = hit.cell
  const at = { col: src.base.col, row: src.base.row }
  const seeds = src.kind === 'silo-seed' ? src.levels() : []
  const additives = src.kind === 'silo-spray' ? src.levels() : []
  pullFrom(src, load, w.drops, pick)
  restockSeedsBody(w, at, seeds)
  restockAdditivesBody(w, at, additives)
}

export function transferUnload(w: World, v: Vehicle, pick: Pick): void {
  if (v.pose.kind !== 'field') return
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  const load = vehicleCargo(v, w.trailers)
  if (hit?.side !== 'dropoff' || load === undefined) return
  if (hit.cell.kind === 'warehouse') sellCargo(w, load, pick)
  else dumpCargo(load, hit.cell, pick)
}

function sellCargo(w: World, cargo: Cargo, pick: Pick): void {
  cargoEach(cargo, (item, take) => {
    if (!pickTakes(pick, item)) return
    if (!consignItem(w, item)) return
    take(-1)
  })
  compactCargo(cargo)
}

export function loadBody(w: World): void {
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field' || v.pose.speed !== 0) return
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  const load = cargo(w)
  if (hit?.side !== 'takeup' || load === undefined) return
  transferLoad(w, v, ANY)
  w.ping()
}

export function unloadBody(w: World): void {
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field' || v.pose.speed !== 0) return
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  const load = cargo(w)
  if (hit?.side !== 'dropoff' || load === undefined) return
  transferUnload(w, v, ANY)
  w.ping()
}

export function loadWould(w: World): boolean {
  const load = cargo(w)
  if (load === undefined) return false
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field') return false
  if (v.pose.speed !== 0) return false
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  if (hit?.side !== 'takeup') return false
  return canPull(hit.cell, load, w.drops, ANY)
}

export function unloadWould(w: World): boolean {
  const load = cargo(w)
  if (load === undefined) return false
  const v = driverVehicle(w, w.act.id)
  if (v?.pose.kind !== 'field') return false
  if (v.pose.speed !== 0) return false
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  if (hit?.side !== 'dropoff') return false
  if (hit.cell.kind === 'warehouse') return cargoSome(load, item => consignUnits(w, item) > 0)
  return canDumpCargo(load, hit.cell, ANY)
}

export function transferRefuel(w: World, v: Vehicle): void {
  if (v.pose.kind !== 'field') return
  const hit = padHit(w, { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) })
  if (hit?.side !== 'refuel' || hit.cell.kind !== 'refuel') return
  const station = hit.cell
  const room = (1 - v.fuel) * FUEL_LITERS
  const take = station.store < room ? station.store : room
  if (take > 0) {
    station.store -= take
    v.fuel = take === room ? 1 : v.fuel + take / FUEL_LITERS
  }
  const rest = room - take
  const cost = (rest / FUEL_LITERS) * QUAD_REFILL
  const bought = station.buy && rest > 0 && w.money >= cost
  if (bought) {
    w.money -= cost
    v.fuel = 1
  }
  if (take > 0 || bought) w.ping()
}

export function tickDispatch(w: World, dt: number): void {
  w.vehicles.forEach(v => {
    if (v.pose.kind !== 'field' || !v.running || v.route === 'none') return
    const route = w.routeById(v.route)
    if (!(route?.stops.length)) return
    const stop = route.stops[v.cursor]
    if (stop.kind === 'goto') return
    if (!stopArrived(v.pose, stop)) return
    if (stop.kind === 'wait') {
      if (v.fuel === 0) return
      if (!w.inWorld(stop.at)) return
      const light = w.cell(stop.at)
      if (light.kind !== 'traffic-light') return
      if (light.inn === 1) advanceRoute(w, v, route)
      return
    }
    if (v.fuel === 0 && stop.kind !== 'refuel') return
    if (stop.kind === 'refuel') {
      if (v.dwell > 0) {
        v.dwell -= dt
        if (v.dwell > 0) return
      } else if (v.dwell === 0) {
        v.dwell = DISPATCH_DWELL
        return
      }
      transferRefuel(w, v)
      if (!stop.wait || v.fuel === 1) advanceRoute(w, v, route)
      else v.dwell = -1
      return
    }
    if (v.dwell <= 0) {
      v.dwell = DISPATCH_DWELL
      return
    }
    v.dwell -= dt
    if (v.dwell > 0) return
    v.dwell = 0
    if (stop.kind === 'load') transferLoad(w, v, stop.pick)
    else transferUnload(w, v, stop.pick)
    advanceRoute(w, v, route)
  })
  for (const at of w.sensors.values()) {
    const c = w.cell(at)
    if (c.kind !== 'traffic-light') continue
    const raw: 0 | 1 = lightWaiter(w, c) ? 1 : 0
    const next = stepHold(c.out, c.hold, raw)
    c.out = next.out
    c.hold = next.hold
  }
  for (const at of w.sensors.values()) {
    const c = w.cell(at)
    if (c.kind !== 'dispatch') continue
    const rise = c.prev === 0 && c.inn === 1
    c.prev = c.inn
    if (rise && c.route !== 'none') deployRoute(w, c.route)
    const count = c.route === 'none' ? 0 : vehiclesOnRoute(w, c.route)
    c.out = count >= c.n ? 1 : 0
  }
}

export function lightWaiter(w: World, light: Extract<Sensor, { kind: 'traffic-light' }>): boolean {
  const at = { col: light.base.col, row: light.base.row }
  return w.vehicles.some(v => {
    if (v.pose.kind !== 'field' || !v.running || v.route === 'none') return false
    const route = w.routeById(v.route)
    if (!(route?.stops.length)) return false
    const stop = route.stops[v.cursor]
    if (stop.kind !== 'wait') return false
    if (stop.at.col !== at.col || stop.at.row !== at.row) return false
    if (Math.floor(v.pose.x) !== at.col || Math.floor(v.pose.y) !== at.row) return false
    return light.inn === 0
  })
}
