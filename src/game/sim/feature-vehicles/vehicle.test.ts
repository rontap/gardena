// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import {
  AUTO_VMAX_MUL,
  BOOM_WORK_MUL,
  BOOM_WORK_SECONDS,
  DISPATCH_DWELL,
  HANGAR_H,
  HANGAR_W,
  HARVEST_SLOTS,
  HEADING_SOUTH,
  QUAD_ACCEL,
  QUAD_EMPTY_MUL,
  QUAD_FUEL_SECONDS,
  QUAD_PRICE,
  QUAD_REFILL,
  FUEL_LITERS,
  QUAD_R,
  QUAD_VMAX,
  QUAD_YAW,
  HITCH_BACK,
  SILO_SEED_PRICE,
  SURFACE_NORMAL,
  MILL_H,
  SURFACE_PAVED,
  SURFACE_SLOW,
  TRACTOR_ACCEL,
  TRACTOR_LEN,
  TRACTOR_PRICE,
  TRACTOR_R,
  TRACTOR_VMAX,
  TRACTOR_WIDE,
  TRAILER_CAP,
  TRAILER_LEN,
  TRAILER_WIDE,
  TRAILER_HARVEST_PRICE,
  TRAILER_SEED_PRICE,
  VEHICLE_SLOTS,
} from '../../defs/items.ts'
import { SKUS } from '../../defs/research.ts'
import { dump, parse } from '../feature-save/save.ts'
import { permit } from '../mp.ts'
import { Act } from '../log.ts'
import { lookText } from '../look.ts'
import { dest } from '../queue.ts'
import { DT_MAX, World } from '../world.ts'
import { WALK } from '../actor.ts'
import { HAPPY_START } from '../../defs/crops.ts'
import { ADDITIVE_BASE, PAD, Refuel, SILO_BASE, Tree, WAREHOUSE_BASE, warehousePads } from '../building.ts'
import { boomHits, dropoffPad, emptyVehicleSlots, hangarPad, hitchP, kindVMax, makeQuad, padCenter, seekSpeed, siloPad, stopXY, surfaceMul, takeupPad, trailerRear, trailerUsed, transferRefuel, transferUnload, type PadCell } from './vehicle.ts'
import { ANY, PICK_TYPES, goodsOf, narrowGood, narrowType, narrowVariety, padGoodsOf, padTypesOf, pickTakes, sampleItem, typeOf, goodOf, namedOptionsOf, type PadGoods } from './pick.ts'
import { namedOptions } from '../../defs/varieties.ts'
import { SPIRIT_KINDS, STILL_CROPS } from '../ids.ts'
import type { Item } from '../item.ts'
import { isSolid } from '../plot.ts'
import { Plant, Weed } from '../plant.ts'
import { HARDNESS } from '../../defs/rules.ts'
import { FERT_PLOT_MAX, makeTreeSoil, Soil, TREE_FERT_MAX, TREE_WATER_MID, WEED_SPRAYED } from '../soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import { CROPS } from '../../defs/crops.ts'

const AT = { col: 10, row: 12 }

function farm(): World {
  const w = new World(1)
  w.unlockAll()
  w.buy('buy-hangar')
  w.confirmPlace(AT)
  return w
}

function goodsAt(w: World, at: { col: number; row: number }): PadGoods {
  const s = w.stopAt(at)
  return s?.kind === 'load' || s?.kind === 'unload' ? w.stopGoods(s) : 'all'
}

function padAt(w: World, at: { col: number; row: number }): PadCell {
  return w.padHits(at)[0].cell
}

function digest(w: World) {
  return {
    money: w.money,
    vehicles: w.vehicles.map(v => ({
      id: v.id,
      kind: v.kind,
      fuel: v.fuel,
      pose: v.pose,
      slots: v.kind === 'quad' ? v.slots : undefined,
      hitch: v.kind === 'tractor' ? v.hitch : undefined,
      boom: v.kind === 'tractor' ? v.boom : undefined,
    })),
    trailers: w.trailers.map(t => ({
      id: t.id,
      kind: t.kind,
      pose: t.pose,
      hopper: t.kind === 'harvest' ? undefined : t.hopper,
      slots: t.kind === 'harvest' ? t.slots : undefined,
    })),
  }
}

describe('vehicles I', () => {
  test('Dump `vehicles` + `trailers` + hangar/silo cells. Save `Soil.weedChance`, `Weed.spread`, tractor `boom`, `Item` `weed-spray`, wires, sensors. Digest includes every vehicle `id` `kind` `fuel` `pose` and quad `slots` / tractor `hitch` `boom`, every trailer `id` `kind` `pose` hopper or `slots`.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    const s = dump(w)
    expect(s.vehicles).toHaveLength(1)
    expect(s.nextVehicleId).toBe(2)
    expect(s.trailers).toHaveLength(0)
    expect(s.nextTrailerId).toBe(1)
    expect(s.routes).toEqual([{ id: 1, name: 'Route 1', stops: [], deploy: { kind: 'quad' }, end: 'loop' }])
    expect(s.nextRouteId).toBe(2)
    expect(s.vehicles[0].route).toBe('none')
    expect(s.vehicles[0].cursor).toBe(0)
    expect(s.vehicles[0].running).toBe(false)
    expect(s.chunks[0].cells[AT.row][AT.col].kind).toBe('hangar')
    const loaded = parse(JSON.stringify(s))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(digest(loaded.world)).toEqual(digest(w))
  })

  test("`VehicleKind` is `'quad' | 'tractor'`. Quad `slots.length === VEHICLE_SLOTS`. Fuel is `0..1` on the vehicle, not an Item.", () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    const v = w.vehicles[0]
    expect(v.kind).toBe('quad')
    if (v.kind !== 'quad') return
    expect(v.slots.length).toBe(VEHICLE_SLOTS)
    expect(v.fuel).toBe(1)
    expect(v.slots.every(s => s.kind === 'empty')).toBe(true)
  })

  test('Unlimited quads, tractors, trailers. `Act.buyVehicle` pays `QUAD_PRICE` / `TRACTOR_PRICE`, not `skuPrice`. Tractor buy `boom` 3. `Act.buyTrailer` pays `TRAILER_*_PRICE`. Hangar-buys not `skuPrice`. `buy-hangar` and three silo SKUs automation `skuPrice`.', () => {
    const w = farm()
    const before = w.money
    w.buyVehicle(AT, 'quad')
    w.buyVehicle(AT, 'quad')
    expect(w.vehicles).toHaveLength(2)
    expect(w.money).toBe(before - QUAD_PRICE - QUAD_PRICE)
    expect(SKUS['buy-hangar'].price).toBe(80)
    expect(SKUS['buy-hangar'].tab).toBe('automation')
    expect(w.skuPrice('buy-hangar')).toBe(80)
    expect(QUAD_PRICE).toBe(75)
    w.buyVehicle(AT, 'tractor')
    const t = w.vehicles[2]
    expect(t.kind).toBe('tractor')
    if (t.kind !== 'tractor') return
    expect(t.boom).toBe(3)
  })

  test('Guests: hangar cue HUD, buy hangar, buy Quad, refill, `swapVehicle`, embark, disembark, dock, drive, delete empty hangar. Guest `swapChest`.', () => {
    expect(permit({ a: Act.buy, t: 0, p: 1, s: 'buy-hangar', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.buyVehicle, t: 0, p: 1, c: [0, 0], k: 'quad' })).toBe(true)
    expect(permit({ a: Act.refill, t: 0, p: 1, c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.swapVehicle, t: 0, p: 1, v: 1, i: 0 })).toBe(true)
    expect(permit({ a: Act.embark, t: 0, p: 1, v: 1 })).toBe(true)
    expect(permit({ a: Act.disembark, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.dock, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.drive, t: 0, p: 1, throttle: 1, steer: 0 })).toBe(true)
    expect(permit({ a: Act.setBoom, t: 0, p: 1, w: 3 })).toBe(true)
    expect(permit({ a: Act.load, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.unload, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.delete, t: 0, p: 1, k: 'building', c: [0, 0] })).toBe(true)
    expect(permit({ a: Act.swapChest, t: 0, p: 1, c: [0, 0], i: 0 })).toBe(true)
  })

  test('Surface mul applies to the cap, not accel. Paved `SURFACE_PAVED`. Tilled (empty weed growing ripe dead rotten turf) / rock / `isSolid` `SURFACE_SLOW`. Grass, untilled bare, cobble, brick, fence `SURFACE_NORMAL`. After integrate, `floor(x,y)` not owned → reject the step. No fade driving. Walk speed unchanged.', () => {
    expect(SURFACE_PAVED).toBe(1.3)
    expect(SURFACE_SLOW).toBe(0.4)
    expect(SURFACE_NORMAL).toBe(1.0)
    const s = farm()
    const bare = { col: 9, row: 20 }
    const tilled = { col: 9, row: 21 }
    const grass = { col: 10, row: 20 }
    s.setCell(bare, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'bare' } })
    s.setCell(tilled, { kind: 'empty', soil: new Soil(1, 1, 0.03) })
    s.setCell(grass, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'grass', variant: 0 } })
    s.paving.set(`${bare.col},${bare.row}`, 'paved')
    expect(surfaceMul(s, bare)).toBe(SURFACE_PAVED)
    s.paving.set(`${bare.col},${bare.row}`, 'asphalt')
    expect(surfaceMul(s, bare)).toBe(SURFACE_PAVED)
    s.paving.set(`${bare.col},${bare.row}`, 'cobble')
    expect(surfaceMul(s, bare)).toBe(SURFACE_NORMAL)
    s.paving.delete(`${bare.col},${bare.row}`)
    expect(surfaceMul(s, bare)).toBe(SURFACE_NORMAL)
    expect(surfaceMul(s, tilled)).toBe(SURFACE_SLOW)
    expect(surfaceMul(s, grass)).toBe(SURFACE_NORMAL)
    const w = farm()
    expect(isSolid(w.cell(AT))).toBe(true)
    expect(surfaceMul(w, AT)).toBe(SURFACE_SLOW)
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    v.pose.x = 0.1
    v.pose.y = 0.5
    v.pose.heading = Math.PI
    v.pose.speed = QUAD_VMAX
    w.drive(1, 0)
    w.tick(DT_MAX)
    if (w.vehicles[0].pose.kind !== 'field') throw new Error('field')
    expect(w.vehicles[0].pose.x).toBe(0.1)
    expect(WALK).toBe(6)
  })

  test('Empty fuel cap `QUAD_EMPTY_MUL × vMax × surfaceMul` (`vMax` already includes driving-classes). No auto-dismount. Can still `Act.embark`. Burn `dt / QUAD_FUEL_SECONDS × (1 − 0.05 × driving-classes tier)` while driver and (`throttle ≠ 0` || `steer ≠ 0`). `QUAD_VMAX` 8. `QUAD_R` 3. Tractor `TRACTOR_VMAX = QUAD_VMAX × 0.67`, `TRACTOR_ACCEL = QUAD_ACCEL × 0.5`, `TRACTOR_R` 3, `TRACTOR_YAW = TRACTOR_VMAX / TRACTOR_R`.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    v.fuel = 0
    w.drive(1, 0)
    const y0 = v.pose.kind === 'field' ? v.pose.y : 0
    w.tick(DT_MAX)
    expect(v.fuel).toBe(0)
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe(0)
    expect(Math.abs(v.pose.speed)).toBeLessThanOrEqual(QUAD_EMPTY_MUL * QUAD_VMAX * SURFACE_NORMAL + 1e-9)
    expect(v.pose.y).not.toBe(y0)
    expect(v.pose.driver).toBe(0)
    w.disembark()
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe('none')
    w.seats[0].actor.x = v.pose.x
    w.seats[0].actor.y = v.pose.y
    w.embark(1)
    expect(v.pose.driver).toBe(0)
    const fuel = 1
    v.fuel = fuel
    w.drive(1, 0)
    w.tick(DT_MAX)
    expect(v.fuel).toBeCloseTo(fuel - DT_MAX / QUAD_FUEL_SECONDS, 8)
    w.disembark()
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 14 } })
    v.route = 1
    v.running = true
    v.fuel = 0
    const cur = v.cursor
    const x0 = v.pose.kind === 'field' ? v.pose.x : 0
    w.tick(DT_MAX)
    expect(v.running).toBe(true)
    expect(v.cursor).toBe(cur)
    if (v.pose.kind !== 'field') return
    expect(Math.abs(v.pose.x - x0)).toBeLessThan(0.02)
  })

  test('Refill all: cost `sum((1 - fuel) × QUAD_REFILL)` over `World.vehicles`. Poor no-op. Success: every tank `1`. Shared `World.money`.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.buyVehicle(AT, 'quad')
    w.vehicles[0].fuel = 0.5
    w.vehicles[1].fuel = 0
    const cost = 0.5 * QUAD_REFILL + QUAD_REFILL
    expect(w.refillCost()).toBe(cost)
    w.money = cost - 1
    w.refill(AT)
    expect(w.vehicles[0].fuel).toBe(0.5)
    w.money = cost
    w.refill(AT)
    expect(w.vehicles[0].fuel).toBe(1)
    expect(w.vehicles[1].fuel).toBe(1)
    expect(w.money).toBe(0)
  })

  test('Tank-steer: `Drive` `-1 | 0 | 1`. W forward S reverse A/D yaw. Kind yaw same at speed 0. Latest `Act.drive` same `t` wins. Brake: `speed ≠ 0` and `sign(throttle) === −sign(speed)` → seek at `accel × 2`. Coast `throttle === 0` stays `1×`. Reverse-from-stop unchanged. driving-classes: burn `× (1 − 0.05 × tier)`, vMax and accel `× (1 + 0.05 × tier)`. Additive ranks. Yaw not. Boots not. Husband machinery not on vMax/accel.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    const h0 = v.pose.heading
    w.drive(0, 1)
    w.tick(DT_MAX)
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.heading).toBeCloseTo(h0 + QUAD_YAW * DT_MAX, 8)
    expect(v.pose.speed).toBe(0)
    w.apply({ a: Act.drive, t: w.now, p: 0, throttle: 1, steer: 0 })
    w.apply({ a: Act.drive, t: w.now, p: 0, throttle: 0, steer: -1 })
    expect(w.seats[0].drive).toEqual({ throttle: 0, steer: -1 })
    expect(w.machineMul()).toBe(1)
    w.family.owned.set('machinery', 2)
    expect(w.machineMul()).toBe(1.1)
    expect(QUAD_VMAX).toBe(8)
    expect(QUAD_R).toBe(3)
    expect(TRACTOR_R).toBe(3)
    expect(QUAD_ACCEL).toBe(QUAD_VMAX / 1.5)
    w.family.owned.set('driving-classes', 2)
    w.drive(1, 0)
    const fuel0 = v.fuel
    w.tick(DT_MAX)
    expect(v.fuel).toBeCloseTo(fuel0 - (DT_MAX / QUAD_FUEL_SECONDS) * (1 - 0.1), 8)
  })

  test('Hangar `HANGAR_W × HANGAR_H`, door south, no rotate. Pad `row = base.row + 2`, `col .. col + HANGAR_W - 1`, stay plots. Store is `Act.dock` while driver and `floor(x,y)` is a pad cell; that hangar. Not on tick. Buy from A stores at A. Deploy from B of stored-at-A spawns on B pad, heading `HEADING_SOUTH`, seats immediately. Cannot delete a hangar that stores a vehicle. Field vehicles do not block delete.', () => {
    const w = farm()
    expect(HANGAR_W).toBe(3)
    expect(HANGAR_H).toBe(2)
    const cell = w.cell(AT)
    expect(cell.kind).toBe('hangar')
    if (cell.kind !== 'hangar') return
    expect(hangarPad(cell.base)).toEqual([
      { col: 10, row: 14 },
      { col: 11, row: 14 },
      { col: 12, row: 14 },
    ])
    expect(w.cell({ col: 10, row: 14 }).kind).not.toBe('hangar')
    const B = { col: 16, row: 12 }
    w.buy('buy-hangar')
    w.confirmPlace(B)
    w.buyVehicle(AT, 'quad')
    expect(w.vehicles[0].pose).toEqual({ kind: 'stored', hangar: AT })
    w.armDelete()
    w.deleteBuilding(AT)
    expect(w.cell(AT).kind).toBe('hangar')
    w.cancelPlace()
    w.deploy(1, B, 'none')
    expect(w.vehicles[0].pose.kind).toBe('field')
    if (w.vehicles[0].pose.kind !== 'field') return
    expect(w.vehicles[0].pose.heading).toBe(Math.PI / 2)
    expect(w.vehicles[0].pose.driver).toBe(0)
    const bCell = w.cell(B)
    expect(bCell.kind).toBe('hangar')
    if (bCell.kind !== 'hangar') return
    const padB = padCenter(bCell.base)
    expect(w.vehicles[0].pose.x).toBe(padB.x)
    expect(w.vehicles[0].pose.y).toBe(padB.y)
    expect(w.seats[0].actor.x).toBe(padB.x)
    for (let i = 0; i < 20; i++) w.tick(DT_MAX)
    expect(w.vehicles[0].pose.kind).toBe('field')
    w.dock()
    expect(w.vehicles[0].pose).toEqual({ kind: 'stored', hangar: B })
    w.deploy(1, AT, 'none')
    w.drive(1, 0)
    for (let i = 0; i < 40; i++) w.tick(DT_MAX)
    expect(w.vehicles[0].pose.kind).toBe('field')
    w.armDelete()
    w.deleteBuilding(AT)
    expect(w.cell(AT).kind).not.toBe('hangar')
  })

  test("Seated `Act.click` field acts no-op. No coast-walk. `Act.disembark` while driver: speed 0, `driver 'none'`, actor at vehicle `x,y`, drive `{0,0}`, queue `[]`. Always legal while driving. `Act.dock` else no-op. Guest may disembark and dock.", () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    v.pose.speed = 4
    w.drive(1, 0)
    w.click({ col: 8, row: 8 })
    expect(w.seats[0].drive).toEqual({ throttle: 1, steer: 0 })
    expect(v.pose.driver).toBe(0)
    expect(w.seats[0].queue).toEqual([])
    w.tick(DT_MAX)
    expect(v.pose.driver).toBe(0)
    w.disembark()
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.speed).toBe(0)
    expect(v.pose.driver).toBe('none')
    expect(w.seats[0].actor.x).toBe(v.pose.x)
    expect(w.seats[0].actor.y).toBe(v.pose.y)
    expect(w.seats[0].drive).toEqual({ throttle: 0, steer: 0 })
    expect(w.seats[0].queue).toEqual([])
    w.seats[0].actor.x = v.pose.x
    w.seats[0].actor.y = v.pose.y
    w.embark(1)
    expect(v.pose.driver).toBe(0)
    v.pose.x = 8.5
    v.pose.y = 8.5
    w.dock()
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe(0)
    v.pose.x = 11.5
    v.pose.y = 14.5
    w.dock()
    expect(v.pose).toEqual({ kind: 'stored', hangar: AT })
    expect(permit({ a: Act.disembark, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.dock, t: 0, p: 1 })).toBe(true)
  })

  test("Vehicle slots: any Item, chest swap + compact, `tickFreshness` (not freezer). `Act.swapVehicle` legal iff parked (`field` && `driver === 'none'`). Stored: no-op. Driven: no-op. Guests may swap. Hangar HUD has no 6-slot. Parked HUD is `Cue` `{ kind: 'vehicle'; id }` (6 slots + Embark).", () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    const fruit = {
      kind: 'fruit' as const,
      crop: 'carrot' as const,
      named: false as const, quality: 0 as const,
      count: 1,
      unitSale: 4,
      freshness: 1,
      cut: false,
    }
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.swapVehicle(1, 0)
    expect(w.vehicles[0].kind === 'quad' && w.vehicles[0].slots[0].kind === 'empty').toBe(true)
    w.deploy(1, AT, 'none')
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.swapVehicle(1, 0)
    expect(w.vehicles[0].kind === 'quad' && w.vehicles[0].slots[0].kind === 'empty').toBe(true)
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    v.pose.driver = 'none'
    w.seats[0].queue.length = 0
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.swapVehicle(1, 0)
    expect(w.vehicles[0].kind === 'quad' && w.vehicles[0].slots[0]).toEqual({ kind: 'hold', item: fruit })
    w.tick(1)
    const slot = w.vehicles[0].kind === 'quad' ? w.vehicles[0].slots[0] : { kind: 'empty' as const }
    expect(slot.kind === 'hold' && slot.item.kind === 'fruit' && slot.item.freshness).toBeLessThan(1)
  })

  test("Away while driving: `driver = 'none'`, field pose kept, speed coasts to 0. Recap freezes vehicle integrate. Actor pose tracks vehicle while driver. Hide gardener / hat / camera follow are view, not sim.", () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    v.pose.speed = 6
    w.away(0)
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe('none')
    const y0 = v.pose.y
    w.tick(DT_MAX)
    expect(v.pose.y).not.toBe(y0)
    expect(Math.abs(v.pose.speed)).toBeLessThan(6)
    w.seats[0].presence = 'in'
    if (v.pose.kind !== 'field') return
    v.pose.driver = 0
    w.clock.t = 239.999
    const pose = { ...v.pose }
    w.tick(1)
    expect(w.seam.kind).toBe('play')
    expect(w.recaps).toHaveLength(1)
    expect(w.vehicles[0].pose).toEqual(pose)
  })

  test("Two drivers on one vehicle, seated + walk/work queue, stored + driver, `HudTarget` hangar, `HudTarget` vehicle, `slots.length ≠ VEHICLE_SLOTS`, Quad attachments: unrepresentable. Hangar HUD is `Cue` `{ kind: 'hangar'; at }`. Parked HUD is `Cue` `{ kind: 'vehicle'; id }`.", () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.enqueue({ act: 'hangar', at: AT })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(w.seats[0].cue).toEqual({ kind: 'hangar', at: AT })
    w.ackCue()
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    v.pose.driver = 'none'
    w.seats[0].actor.x = v.pose.x
    w.seats[0].actor.y = v.pose.y
    w.enqueue({ act: 'vehicle', id: 1 })
    while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
    expect(w.seats[0].cue).toEqual({ kind: 'vehicle', id: 1 })
    expect(seekSpeed(10, 0, QUAD_ACCEL, DT_MAX)).toBeLessThan(10)
  })

  test('dest vehicle/embark stored or missing is not hangar or actor cell. Dock actor stays on pad.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    const x0 = w.seats[0].actor.x
    const y0 = w.seats[0].actor.y
    w.enqueue({ act: 'vehicle', id: 1 })
    w.tick(DT_MAX)
    expect(w.seats[0].queue).toEqual([])
    expect(w.seats[0].actor.x).toBe(x0)
    expect(w.seats[0].actor.y).toBe(y0)
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    expect(w.seats[0].actor.inside(dest({ act: 'vehicle', id: 1 }, w))).toBe(false)
    expect(w.seats[0].actor.inside(dest({ act: 'embark', id: 1 }, w))).toBe(false)
    expect(w.seats[0].actor.inside(dest({ act: 'vehicle', id: 99 }, w))).toBe(false)
    w.enqueue({ act: 'embark', id: 1 })
    const ax = w.seats[0].actor.x
    const ay = w.seats[0].actor.y
    w.tick(DT_MAX)
    expect(w.seats[0].queue).toEqual([])
    expect(w.seats[0].actor.x).toBe(ax)
    expect(w.seats[0].actor.y).toBe(ay)
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') throw new Error('field')
    const px = v.pose.x
    const py = v.pose.y
    w.dock()
    expect(w.vehicles[0].pose).toEqual({ kind: 'stored', hangar: AT })
    expect(w.seats[0].actor.x).toBe(px)
    expect(w.seats[0].actor.y).toBe(py)
  })
})

function fieldTractor(w: World) {
  const v = w.vehicles[0]
  if (v.kind !== 'tractor') throw new Error('tractor')
  const { pose } = v
  if (pose.kind !== 'field') throw new Error('field')
  return { ...v, pose }
}

function attachedTrailer(w: World) {
  const t = w.trailers[0]
  const { pose } = t
  if (pose.kind !== 'attached') throw new Error('attached')
  return { ...t, pose }
}

function parkSwap(w: World) {
  w.disembark()
  const v = fieldTractor(w)
  w.seats[0].actor.x = v.pose.x
  w.seats[0].actor.y = v.pose.y
}

function aimBoom(w: World, at: { col: number; row: number }) {
  const v = fieldTractor(w)
  const south = Math.PI / 2
  const hitch = hitchP(11.5, 16.5, south)
  const rear = trailerRear(hitch, south)
  v.pose.heading = south
  v.pose.x = 11.5 + hitch.x - rear.x
  v.pose.y = 16.5 + hitch.y - rear.y
  v.pose.speed = TRACTOR_VMAX
  const t = attachedTrailer(w)
  t.pose.heading = south
  const p = trailerRear(hitchP(v.pose.x, v.pose.y, v.pose.heading), t.pose.heading)
  const hits = boomHits(p, t.pose.heading, v.boom, c => w.inWorld(c))
  if (!hits.some(h => h.col === at.col && h.row === at.row)) throw new Error('boom cell')
  w.drive(1, 0)
}

describe('vehicles II', () => {
  test('Tractor hitch follow. Deploy hitch optional. Stored tractor hitch is none.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'seed')
    const stored = w.vehicles[0]
    if (stored.kind !== 'tractor') throw new Error('tractor')
    expect(stored.hitch).toBe('none')
    w.deploy(1, AT, 'none')
    expect(fieldTractor(w).hitch).toBe('none')
    w.dock()
    w.deploy(1, AT, 1)
    expect(fieldTractor(w).hitch).toBe(1)
    expect(w.trailers[0].pose).toEqual({ kind: 'attached', vehicle: 1, heading: Math.PI / 2 })
    w.drive(1, 0)
    const t0 = attachedTrailer(w).pose.heading
    w.tick(DT_MAX)
    expect(attachedTrailer(w).pose.heading).toBeCloseTo(t0, 5)
    w.drive(0, 1)
    w.tick(DT_MAX)
    expect(attachedTrailer(w).pose.heading).not.toBe(t0)
  })

  test('Boom seed band. Fires iff driven tractor, hitch, steer 0, speed > 0.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'seed')
    w.deploy(1, AT, 1)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'seeds', crop: 'carrot', named: false, quality: 0, count: 20 } }
    w.swapTrailer(1, 0)
    const south = { col: 11, row: 16 }
    w.setCell(south, { kind: 'empty', soil: new Soil(1, 1, 0.03) })
    w.seats[0].actor.x = fieldTractor(w).pose.x
    w.seats[0].actor.y = fieldTractor(w).pose.y
    w.embark(1)
    aimBoom(w, south)
    w.tick(DT_MAX)
    const bed = w.cell(south)
    expect(bed.kind).toBe('growing')
    if (bed.kind !== 'growing') throw new Error('growing')
    expect(bed.plant.crop).toBe('carrot')
    expect(bed.plant.named).toBe(false)
  })

  describe('vehicles.seeder', () => {
  test("Seeder hopper is one `{ kind: 'seeds' }` stack, `crop: 'grass'` legal. Boom on empty tilled: grass sows turf; every other annual plants as hand. Consume 1/plot.", () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'seed')
    w.deploy(1, AT, 1)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'seeds', crop: 'grass', named: false, quality: 0, count: 8 } }
    w.swapTrailer(1, 0)
    const t = w.trailers[0]
    expect(t.kind).toBe('seed')
    if (t.kind !== 'seed') throw new Error('seed')
    expect(t.hopper).toEqual({ kind: 'hold', item: { kind: 'seeds', crop: 'grass', named: false, quality: 0, count: 8 } })
    const south = { col: 11, row: 16 }
    w.setCell(south, { kind: 'empty', soil: new Soil(1, 1, 0.03) })
    w.seats[0].actor.x = fieldTractor(w).pose.x
    w.seats[0].actor.y = fieldTractor(w).pose.y
    w.embark(1)
    aimBoom(w, south)
    w.tick(DT_MAX)
    const bed = w.cell(south)
    expect(bed.kind).toBe('turf')
    if (t.hopper.kind !== 'hold') throw new Error('hopper')
    expect(t.hopper.item.count).toBe(7)
  })
  })

  test('Boom spray band. Full plot skip. TRAILER_CAP floor(liters).', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'spray')
    w.deploy(1, AT, 1)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'fertilizer', liters: 5, capacityLiters: 5 } }
    w.swapTrailer(1, 0)
    expect(trailerUsed(w.trailers[0])).toBe(5)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'fertilizer', liters: 101, capacityLiters: 101 } }
    w.swapTrailer(1, 0)
    expect(trailerUsed(w.trailers[0])).toBe(5)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'fertilizer', liters: 100.4, capacityLiters: 101 } }
    w.swapTrailer(1, 0)
    expect(trailerUsed(w.trailers[0])).toBe(100)
    expect(TRAILER_CAP).toBe(100)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'fertilizer', liters: 5, capacityLiters: 5 } }
    w.swapTrailer(1, 0)
    const at = { col: 11, row: 16 }
    w.setCell(at, { kind: 'empty', soil: new Soil(1, 0, 0.03) })
    w.seats[0].actor.x = fieldTractor(w).pose.x
    w.seats[0].actor.y = fieldTractor(w).pose.y
    w.embark(1)
    aimBoom(w, at)
    w.tick(DT_MAX)
    const c = w.cell(at)
    expect(c.kind).toBe('empty')
    if (c.kind !== 'empty') throw new Error('empty')
    expect(c.soil.fertilizer).toBe(FERT_PLOT_MAX)
  })

  test('Boom spray a tree cell feeds the origin once, up to TREE_FERT_MAX.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'spray')
    w.deploy(1, AT, 1)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'fertilizer', liters: 5, capacityLiters: 5 } }
    w.swapTrailer(1, 0)
    const origin = { col: 11, row: 16 }
    const foot = { col: 11, row: 17 }
    const tree = new Tree(
      'apple',
      { shape: 'rect', col: origin.col, row: origin.row, w: 1, h: 2 },
      makeTreeSoil(TREE_WATER_MID, 0, WEED_CHANCE),
      HAPPY_START,
      1,
    )
    w.setCell(origin, tree)
    w.setCell(foot, tree)
    w.seats[0].actor.x = fieldTractor(w).pose.x
    w.seats[0].actor.y = fieldTractor(w).pose.y
    w.embark(1)
    aimBoom(w, origin)
    w.tick(DT_MAX)
    expect(tree.soil.fertilizer).toBeCloseTo(TREE_FERT_MAX, 3)
    const t = w.trailers[0]
    if (t.kind !== 'spray' || t.hopper.kind !== 'hold') throw new Error('spray')
    expect(t.hopper.item.liters).toBe(5 - TREE_FERT_MAX)
  })

  test('Boom Weed spray: a weed, or a tilled plot with weed chance 0 or above, takes 1 L and is set to `WEED_SPRAYED` with the weed removed; a plot below 0 with no weed is skipped; fertilizer is unchanged.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'spray')
    w.deploy(1, AT, 1)
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { kind: 'weed-spray', liters: 5, capacityLiters: 30 } }
    w.swapTrailer(1, 0)
    expect(trailerUsed(w.trailers[0])).toBe(5)
    const at = { col: 11, row: 16 }
    w.setCell(at, { kind: 'weed', soil: new Soil(1, 0, 0.03), weed: new Weed(0) })
    w.seats[0].actor.x = fieldTractor(w).pose.x
    w.seats[0].actor.y = fieldTractor(w).pose.y
    w.embark(1)
    aimBoom(w, at)
    w.tick(DT_MAX)
    const c = w.cell(at)
    expect(c.kind).toBe('empty')
    if (c.kind !== 'empty') throw new Error('empty')
    expect(c.soil.weedChance).toBeCloseTo(WEED_SPRAYED, 3)
    expect(c.soil.fertilizer).toBe(0)
    expect(trailerUsed(w.trailers[0])).toBe(4)
    aimBoom(w, at)
    w.tick(DT_MAX)
    expect(trailerUsed(w.trailers[0])).toBe(4)
  })

  test('Boom harvest bands. ripe fruit, growing seed/destroy/late fruit, dead, rotten, weed.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'harvest')
    if (w.trailers[0].kind !== 'harvest') throw new Error('harvest')
    expect(w.trailers[0].slots.length).toBe(HARVEST_SLOTS)
    w.deploy(1, AT, 1)
    const soil = () => new Soil(1, 1, 0.03)
    const ripe = { col: 10, row: 16 }
    const young = { col: 11, row: 16 }
    const mid = { col: 12, row: 16 }
    const late = { col: 10, row: 15 }
    const dead = { col: 11, row: 15 }
    const rotten = { col: 12, row: 15 }
    const weed = { col: 13, row: 16 }
    const ripePlant = new Plant('carrot', false, 0)
    ripePlant.freshness = 0.9
    const youngPlant = new Plant('wheat', false, 0)
    youngPlant.maturity = 0.1
    const midPlant = new Plant('tomato', false, 0)
    midPlant.maturity = 0.5
    const latePlant = new Plant('potato', false, 0)
    latePlant.maturity = 0.9
    const deadPlant = new Plant('raspberry', false, 0)
    w.setCell(ripe, { kind: 'ripe', soil: soil(), plant: ripePlant })
    w.setCell(young, { kind: 'growing', soil: soil(), plant: youngPlant })
    w.setCell(mid, { kind: 'growing', soil: soil(), plant: midPlant })
    w.setCell(late, { kind: 'growing', soil: soil(), plant: latePlant })
    w.setCell(dead, { kind: 'dead', soil: soil(), plant: deadPlant })
    w.setCell(rotten, { kind: 'rotten', soil: soil(), crop: 'grape' })
    w.setCell(weed, { kind: 'weed', soil: soil(), weed: new Weed(0) })
    aimBoom(w, ripe)
    ;[young, mid, late, dead, rotten, weed].forEach(cell => aimBoom(w, cell))
    w.tick(DT_MAX)
    expect(w.cell(ripe).kind).toBe('empty')
    expect(w.cell(young).kind).toBe('empty')
    expect(w.cell(mid).kind).toBe('empty')
    expect(w.cell(late).kind).toBe('empty')
    expect(w.cell(dead).kind).toBe('empty')
    expect(w.cell(rotten).kind).toBe('empty')
    expect(w.cell(weed).kind).toBe('empty')
    expect(w.tally.harvests).toBe(1)
    if (w.trailers[0].kind !== 'harvest') throw new Error('harvest')
    const items = w.trailers[0].slots.flatMap(s => (s.kind === 'hold' ? [s.item] : []))
    const fruitCarrot = items.find(it => it.kind === 'fruit' && it.crop === 'carrot')
    const seedWheat = items.find(it => it.kind === 'seeds' && it.crop === 'wheat')
    const fruitPotato = items.find(it => it.kind === 'fruit' && it.crop === 'potato')
    const deadItem = items.find(it => it.kind === 'dead')
    const rottenItem = items.find(it => it.kind === 'rotten')
    const weedItem = items.find(it => it.kind === 'weed')
    if (fruitCarrot?.kind !== 'fruit') throw new Error('ripe fruit')
    expect(fruitCarrot.freshness).toBeCloseTo(0.9, 2)
    expect(fruitCarrot.unitSale).toBe(ripePlant.stats(w.modifiers).sale)
    if (seedWheat?.kind !== 'seeds') throw new Error('young seed')
    expect(seedWheat.count).toBe(1)
    if (fruitPotato?.kind !== 'fruit') throw new Error('late fruit')
    expect(fruitPotato.freshness).toBeCloseTo(0.9, 2)
    expect(fruitPotato.unitSale).toBe(latePlant.stats(w.modifiers).sale)
    if (deadItem?.kind !== 'dead') throw new Error('dead')
    expect(deadItem.cls).toBe(CROPS.raspberry.cls)
    if (rottenItem?.kind !== 'rotten') throw new Error('rotten')
    expect(rottenItem.cls).toBe(CROPS.grape.cls)
    if (weedItem?.kind !== 'weed') throw new Error('weed')
    expect(weedItem.count).toBe(1)
    expect(items.some(it => it.kind === 'fruit' && it.crop === 'tomato')).toBe(false)
  })

  test('Parked-only swap. Persist cargo across dock.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'harvest')
    w.deploy(1, AT, 1)
    const fruit = {
      kind: 'fruit' as const,
      crop: 'carrot' as const,
      named: false as const, quality: 0 as const,
      count: 1,
      unitSale: 4,
      freshness: 1,
      cut: false,
    }
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.swapTrailer(1, 0)
    if (w.trailers[0].kind !== 'harvest') throw new Error('harvest')
    expect(w.trailers[0].slots[0].kind).toBe('empty')
    parkSwap(w)
    w.seats[0].hand = { kind: 'hold', item: { ...fruit } }
    w.swapTrailer(1, 0)
    if (w.trailers[0].kind !== 'harvest') throw new Error('harvest')
    expect(w.trailers[0].slots[0]).toEqual({ kind: 'hold', item: fruit })
    const v = fieldTractor(w)
    v.pose.x = 11.5
    v.pose.y = 14.5
    w.seats[0].actor.x = v.pose.x
    w.seats[0].actor.y = v.pose.y
    w.embark(1)
    w.dock()
    expect(w.vehicles[0].pose).toEqual({ kind: 'stored', hangar: AT })
    if (w.vehicles[0].kind !== 'tractor') throw new Error('tractor')
    expect(w.vehicles[0].hitch).toBe('none')
    expect(w.trailers[0].pose).toEqual({ kind: 'stored', hangar: AT })
    if (w.trailers[0].kind !== 'harvest') throw new Error('harvest')
    expect(w.trailers[0].slots[0]).toEqual({ kind: 'hold', item: fruit })
  })

  test('Field silos are walk-up stores. Cannot delete hangar storing trailer. Hangar-buys not skuPrice.', () => {
    const w = farm()
    const before = w.money
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'seed')
    expect(w.money).toBe(before - TRACTOR_PRICE - TRAILER_SEED_PRICE)
    expect(SKUS['buy-silo-seed'].price).toBe(SILO_SEED_PRICE)
    expect(w.skuPrice('buy-silo-seed')).toBe(SILO_SEED_PRICE)
    expect(TRACTOR_PRICE).toBe(125)
    expect(TRAILER_HARVEST_PRICE).toBe(75)
    w.armDelete()
    w.deleteBuilding(AT)
    expect(w.cell(AT).kind).toBe('hangar')
    w.cancelPlace()
    w.buy('buy-silo-seed')
    const siloAt = { col: 16, row: 12 }
    w.confirmPlace(siloAt)
    expect(w.cell(siloAt).kind).toBe('silo-seed')
    expect(w.cell({ col: 17, row: 14 }).kind).toBe('silo-seed')
    expect(w.cell({ col: 18, row: 12 }).kind).not.toBe('silo-seed')
    expect(isSolid(w.cell(siloAt))).toBe(true)
    expect(isSolid(w.cell({ col: 17, row: 14 }))).toBe(true)
    const silo = w.cell(siloAt)
    expect(silo.kind).toBe('silo-seed')
    if (silo.kind !== 'silo-seed') return
    expect(silo.base.w).toBe(2)
    expect(silo.base.h).toBe(3)
    expect(siloPad(silo.base)).toHaveLength(2)
    expect(siloPad(silo.base)).toEqual([
      { col: 16, row: 15 },
      { col: 17, row: 15 },
    ])
    expect(TRACTOR_LEN).toBe(1)
    expect(TRACTOR_WIDE).toBe(1)
    expect(TRAILER_LEN).toBe(1)
    expect(TRAILER_WIDE).toBe(1)
    expect(HITCH_BACK).toBe(0.5)
    expect(w.prompt(siloAt).text).toBe('Seeding silo')
    expect(lookText(w, { kind: 'cell', at: siloAt }, false)).toBe('Seeding silo')
    expect(TRACTOR_VMAX).toBeCloseTo(QUAD_VMAX * 0.67)
    expect(TRACTOR_ACCEL).toBe(QUAD_ACCEL * 0.5)
    expect(FERT_PLOT_MAX).toBe(1)
  })

  test('`Act.setBoom { w: 1 | 3 }` legal while this seat drives that tractor (hitch optional). Latest same `t` wins. Guest may. `boomHits` takes width. Tractor boom default 3.', () => {
    const w = farm()
    w.buyVehicle(AT, 'tractor')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    expect(v.kind).toBe('tractor')
    if (v.kind !== 'tractor') return
    expect(v.boom).toBe(3)
    w.setBoom(1)
    expect(v.boom).toBe(1)
    w.apply({ a: Act.setBoom, t: w.now, p: 0, w: 3 })
    w.apply({ a: Act.setBoom, t: w.now, p: 0, w: 1 })
    expect(v.boom).toBe(1)
    w.disembark()
    w.setBoom(3)
    expect(v.boom).toBe(1)
  })

  test('Enter: if this seat is a driver → `Act.disembark`. Else closest field vehicle with `driver === \'none\'`, Euclidean actor→pose ≤ 1.5 → `Act.embark { id }`. Several: min dist, then `World.vehicles` order. Stored / driven: skip. `enter()` does not write `actor.x`/`actor.y`. Snap and 1.5-tile reach live in `embarkBody`, so click-to-board uses the same reach. Running auto: pause, board, speed 0, cursor stays. Dash Disembark / parked Embark stay. No walk-to-embark on Enter. Seated `Act.click` field acts no-op. No coast-walk. `Act.disembark` while driver: speed 0, `driver \'none\'`, actor at vehicle `x,y`, drive `{0,0}`, queue `[]`, hitch stays. Always legal while driving. `Act.dock` else no-op. Guest may disembark and dock.', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.deploy(1, AT, 'none')
    const v = w.vehicles[0]
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe(0)
    w.enter()
    expect(v.pose.driver).toBe('none')
    expect(v.pose.speed).toBe(0)
    expect(w.seats[0].drive).toEqual({ throttle: 0, steer: 0 })
    expect(w.seats[0].queue).toEqual([])
    w.seats[0].actor.x = v.pose.x + 1
    w.seats[0].actor.y = v.pose.y
    w.embark(1)
    expect(v.pose.driver).toBe(0)
    expect(w.seats[0].actor.x).toBe(v.pose.x)
    expect(w.seats[0].actor.y).toBe(v.pose.y)
    w.disembark()
    w.seats[0].actor.x = v.pose.x + 3
    w.seats[0].actor.y = v.pose.y
    w.embark(1)
    expect(v.pose.driver).toBe('none')
    expect(w.seats[0].queue).toEqual([{ act: 'embark', id: 1 }])
    w.seats[0].queue.length = 0
    w.enter()
    expect(v.pose.driver).toBe('none')
    expect(w.seats[0].queue).toEqual([])
    w.seats[0].actor.x = v.pose.x + 1
    w.seats[0].actor.y = v.pose.y
    w.enter()
    expect(v.pose.driver).toBe(0)
    expect(w.seats[0].actor.x).toBe(v.pose.x)
    w.disembark()
    w.addStop(1, { kind: 'goto', at: { col: 11, row: 20 } })
    v.route = 1
    v.running = true
    v.cursor = 0
    v.pose.speed = 3
    const cursor = v.cursor
    w.seats[0].actor.x = v.pose.x + 1
    w.seats[0].actor.y = v.pose.y
    w.enter()
    expect(v.running).toBe(false)
    expect(v.pose.driver).toBe(0)
    expect(v.pose.speed).toBe(0)
    expect(v.cursor).toBe(cursor)
    expect(permit({ a: Act.disembark, t: 0, p: 1 })).toBe(true)
    expect(permit({ a: Act.dock, t: 0, p: 1 })).toBe(true)
  })

  test('vehicles.starter-pads - Every pad the home chunk lays out stands on ground a vehicle can drive onto.', () => {
    const w = new World(1)
    const pads = [
      ...dropoffPad(SILO_BASE),
      ...takeupPad(SILO_BASE),
      ...dropoffPad(ADDITIVE_BASE),
      ...takeupPad(ADDITIVE_BASE),
      ...warehousePads(WAREHOUSE_BASE),
    ]
    expect(pads).toHaveLength(6)
    pads.forEach(at => {
      expect([at, w.inWorld(at)]).toEqual([at, true])
      expect([at, isSolid(w.cell(at))]).toEqual([at, false])
      expect([at, surfaceMul(w, at)]).toEqual([at, 1])
    })
    expect(PAD).toEqual(warehousePads(WAREHOUSE_BASE)[0])
  })

  test('vehicles.silo-pads - Each field silo unloads on its north row and loads on its south pad, offering what its starter twin offers.', () => {
    const w = farm()
    const sites = { 'buy-silo-seed': { col: 16, row: 12 }, 'buy-silo-spray': { col: 20, row: 12 }, 'buy-silo-produce': { col: 24, row: 12 } } as const
    ;(Object.keys(sites) as (keyof typeof sites)[]).forEach(sku => {
      w.buy(sku)
      w.confirmPlace(sites[sku])
    })
    const silos = [...w.seedSilos, ...w.spraySilos, ...w.produceSilos]
    expect(silos).toHaveLength(3)
    silos.forEach(s => {
      expect([s.kind, s.pads]).toEqual([s.kind, 'both'])
      expect([s.kind, s.ports]).toEqual([s.kind, []])
      expect([s.kind, siloPad(s.base)]).toEqual([s.kind, takeupPad(s.base)])
      dropoffPad(s.base).forEach(at => {
        expect([s.kind, at, w.stopAt(at)?.kind]).toEqual([s.kind, at, 'unload'])
      })
      takeupPad(s.base).forEach(at => {
        expect([s.kind, at, w.stopAt(at)?.kind]).toEqual([s.kind, at, 'load'])
      })
      expect([s.kind, w.stopAt({ col: s.base.col, row: s.base.row })?.kind]).toEqual([s.kind, 'goto'])
    })
    const labels = (pad: PadGoods): string[] | 'all' =>
      pad === 'all' ? 'all' : pad.map(g => `${g.type}:${g.good}`).sort()
    const goods = (at: { col: number; row: number }) => labels(goodsAt(w,at))
    const seed = w.seedSilos[0]
    const spray = w.spraySilos[0]
    const produce = w.produceSilos[0]
    expect(goods(dropoffPad(seed.base)[0])).toEqual(goods(takeupPad(seed.base)[0]))
    expect(goods(dropoffPad(seed.base)[0])).toEqual(labels(w.silo.padGoods('in')))
    expect(goods(dropoffPad(spray.base)[0])).toEqual(labels(w.additives.padGoods('in')))
    expect(goods(dropoffPad(produce.base)[0])).toEqual(
      [...goodsOf('fruit').map(c => `fruit:${c}`), 'compostable:grass', 'compostable:weed'].sort(),
    )
  })

  test('Quad on mill dropoff: Unload cane into mill.', () => {
    const w = farm()
    const millAt = { col: 16, row: 12 }
    w.buy('buy-mill')
    w.confirmPlace(millAt)
    w.buyVehicle(AT, 'quad')
    const v = w.vehicles[0]
    expect(v.kind).toBe('quad')
    if (v.kind !== 'quad') return
    v.pose = { kind: 'field', x: 16.5, y: 11.5, heading: 0, speed: 0, driver: 0 }
    v.slots[0] = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'sugar-cane', named: false, quality: 0, count: 5, unitSale: 5, freshness: 1, cut: false },
    }
    w.unload()
    const mill = w.cell(millAt)
    expect(mill.kind).toBe('mill')
    if (mill.kind !== 'mill') return
    expect(mill.units).toBe(5)
    expect(mill.recipe).toBe('sugar-cane')
    expect(v.slots[0].kind).toBe('empty')
  })

  test('Tractor harvest on mill takeup: Load sugar drop.', () => {
    const w = farm()
    const millAt = { col: 16, row: 12 }
    w.buy('buy-mill')
    w.confirmPlace(millAt)
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'harvest')
    w.deploy(1, AT, 1)
    const v = w.vehicles[0]
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    v.pose.x = 16.5
    v.pose.y = millAt.row + MILL_H + 0.5
    w.drops.push({
      at: { col: 16, row: millAt.row + MILL_H },
      item: { kind: 'sugar', liters: 2, capacityLiters: 2, unitSale: 5, quality: 0 },
    })
    w.load()
    const t = w.trailers[0]
    expect(t.kind).toBe('harvest')
    if (t.kind !== 'harvest') return
    expect(t.slots.some(s => s.kind === 'hold' && s.item.kind === 'sugar')).toBe(true)
    expect(w.drops.some(d => d.item.kind === 'sugar')).toBe(false)
  })

  test('Route is a World object. Vehicle holds `RouteId | \'none\'`, cursor `i`, `running`. Loop `i = (i + 1) % n`. Zero stops: Deploy / hangar Automate no-op. Create names `Route {n}`. Delete route no-op while assigned. Goto arrive dist ≤ `ROUTE_ARRIVE`. Load/unload/wait arrive `floor` is that pad/cell and `speed === 0`. Load/unload then `DISPATCH_DWELL` then one transfer then next. Wait holds while light `inn === 0`; on `1`, next. Seated Load/Unload no-op unless `speed === 0`. Deploy: `n ≥ 1` and a hangar stores what `Route.deploy` names → spawn that pad, driver `\'none\'`, route assigned, `i = 0`, `running` true. Recall: field and driver `\'none\'` → store at the nearest hangar, `running` false, route kept. Hangar Automate: spawn pad, driver `\'none\'`, `i = 0`, `running` true. Dock: keep route, `running` false. Embark / Enter on running: pause, board, speed 0, cursor stays. Two-phase: motion in `tickVehicles`; after `evalDag`, `tickDispatch` wait / load / unload. No dock-stop. Guest Deploy / Recall / hangar Automate / route edit. `Act.route` `\'o\'`.', () => {
    expect(Act.route).toBe('o')
    expect(permit({ a: Act.route, t: 0, p: 1, k: 'create' })).toBe(true)
    expect(permit({ a: Act.route, t: 0, p: 1, k: 'deploy', r: 1 })).toBe(true)
    expect(permit({ a: Act.route, t: 0, p: 1, k: 'recall', v: 1 })).toBe(true)
    expect(permit({ a: Act.route, t: 0, p: 1, k: 'automate', v: 1, c: [10, 12], r: 1, hitch: 'none' })).toBe(true)
    const locked = new World(1)
    locked.buy('buy-hangar')
    locked.confirmPlace(AT)
    locked.createRoute()
    expect(locked.routes).toHaveLength(1)
    const w = farm()
    expect(w.routes).toHaveLength(1)
    expect(w.routes[0]).toMatchObject({ id: 1, name: 'Route 1', stops: [], deploy: { kind: 'quad' } })
    expect(w.nextRouteId).toBe(2)
    w.createRoute()
    expect(w.routes).toHaveLength(2)
    expect(w.routes[1]).toMatchObject({ id: 2, name: 'Route 2', stops: [] })
    w.deleteRoute(2)
    expect(w.routes).toHaveLength(1)
    w.buyVehicle(AT, 'quad')
    w.deployRoute(1)
    expect(w.vehicles[0].pose.kind).toBe('stored')
    expect(w.vehicles[0].running).toBe(false)
    w.addStop(1, { kind: 'goto', at: { col: 11, row: 16 } })
    w.addStop(1, { kind: 'goto', at: { col: 11, row: 20 } })
    w.deployRoute(1)
    const auto = w.vehicles[0]
    expect(auto.pose.kind).toBe('field')
    if (auto.pose.kind !== 'field') return
    expect(auto.pose.driver).toBe('none')
    expect(auto.route).toBe(1)
    expect(auto.cursor).toBe(0)
    expect(auto.running).toBe(true)
    expect(auto.pose.heading).toBe(HEADING_SOUTH)
    w.seats[0].actor.x = auto.pose.x
    w.seats[0].actor.y = auto.pose.y
    w.embark(1)
    expect(auto.running).toBe(false)
    expect(auto.pose.kind).toBe('field')
    if (auto.pose.kind !== 'field') return
    expect(auto.pose.driver).toBe(0)
    expect(auto.pose.speed).toBe(0)
    expect(auto.cursor).toBe(0)
    w.disembark()
    w.recallVehicle(1)
    expect(auto.pose.kind).toBe('stored')
    expect(auto.running).toBe(false)
    expect(auto.route).toBe(1)
    w.automate(1, AT, 1, 'none')
    expect(auto.pose.kind).toBe('field')
    expect(auto.running).toBe(true)
    expect(auto.cursor).toBe(0)
    if (auto.pose.kind !== 'field') return
    for (let i = 0; i < 80; i++) w.tick(DT_MAX)
    expect(auto.cursor).toBeGreaterThanOrEqual(1)
    auto.pose.x = 11.5
    auto.pose.y = 14.5
    w.seats[0].actor.x = 11.5
    w.seats[0].actor.y = 14.5
    w.embark(1)
    w.dock()
    expect(auto.pose.kind).toBe('stored')
    expect(auto.running).toBe(false)
    expect(auto.route).toBe(1)
  })

  test('`Route.deploy` is `{ kind: \'quad\' }` or `{ kind: \'tractor\'; trailer: TrailerKind | \'none\'; boom: 1 | 3 }`. A new route starts `{ kind: \'quad\' }`. Deploy takes the first hangar in `World.hangars` order that stores that vehicle and, when a trailer is named, that trailer too. The deployed tractor takes the route\'s `boom`. A route with no stops is not deployable.', () => {
    const w = farm()
    const route = w.routes[0]
    expect(route.deploy).toEqual({ kind: 'quad' })
    expect(w.routeDeployable(route)).toBe(false)
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 14 } })
    expect(w.routeDeployable(route)).toBe(false)
    w.setRouteDeploy(1, { kind: 'tractor', trailer: 'harvest', boom: 3 })
    w.buyVehicle(AT, 'tractor')
    expect(w.routeDeployable(route)).toBe(false)
    w.buyTrailer(AT, 'seed')
    expect(w.routeDeployable(route)).toBe(false)
    w.buyTrailer(AT, 'harvest')
    expect(w.routeDeployable(route)).toBe(true)
    w.deployRoute(1)
    const t = w.vehicles[0]
    expect(t.kind).toBe('tractor')
    if (t.kind !== 'tractor') return
    expect(t.pose.kind).toBe('field')
    expect(t.boom).toBe(3)
    expect(t.hitch).toBe(2)
    expect(w.trailers[1].pose).toEqual({ kind: 'attached', vehicle: t.id, heading: HEADING_SOUTH })
    expect(w.trailers[0].pose.kind).toBe('stored')
    expect(t.route).toBe(1)
    expect(t.running).toBe(true)
    expect(w.routeDeployable(route)).toBe(false)
    w.recallVehicle(t.id)
    expect(t.pose.kind).toBe('stored')
    expect(t.hitch).toBe('none')
    expect(w.trailers[1].pose.kind).toBe('stored')
    expect(w.routeDeployable(route)).toBe(true)
  })

  test('A Load or Unload stop carries a `Pick` that narrows what moves: `any`, then a `PickType`, then a `PickGood`, then a variety by tier or by name. Each step must match for the item to move. A new stop is `any`. The pick only narrows — the building\'s `accept` still decides. The building declares the types each pad side handles.', () => {
    const carrot: Item = { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false }
    const marzano: Item = { kind: 'fruit', crop: 'tomato', named: true, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false }
    const tomato: Item = { kind: 'fruit', crop: 'tomato', named: false, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false }
    const palinka: Item = { kind: 'spirit', spirit: 'brandy', named: true, quality: 0, count: 1, unitSale: 9, infused: false }
    const wood: Item = { kind: 'wood', count: 3 }
    expect(typeOf(carrot)).toBe('fruit')
    expect(typeOf(palinka)).toBe('alcohol')
    expect(typeOf(wood)).toBe('compostable')
    expect(typeOf({ kind: 'flakes', quality: 0, count: 1 })).toBe('other')
    expect(typeOf({ kind: 'axe', id: 'axe', usesLeft: 1, workSeconds: 1 })).toBe('tool')
    expect(goodOf(marzano)).toBe('tomato')
    expect(goodOf(palinka)).toBe('brandy')
    ;[carrot, marzano, palinka, wood].forEach(i => expect(pickTakes(ANY, i)).toBe(true))
    expect(pickTakes(narrowType('fruit'), carrot)).toBe(true)
    expect(pickTakes(narrowType('fruit'), palinka)).toBe(false)
    expect(pickTakes(narrowGood('fruit', 'tomato'), marzano)).toBe(true)
    expect(pickTakes(narrowGood('fruit', 'tomato'), carrot)).toBe(false)
    const named = narrowVariety('fruit', 'tomato', true)
    expect(pickTakes(named, marzano)).toBe(true)
    expect(pickTakes(named, tomato)).toBe(false)
    const basic = narrowVariety('fruit', 'tomato', false)
    expect(pickTakes(basic, tomato)).toBe(true)
    expect(pickTakes(basic, marzano)).toBe(false)
    expect(pickTakes(narrowVariety('alcohol', 'brandy', true), palinka)).toBe(true)
    expect(pickTakes(narrowVariety('compostable', 'wood', false), wood)).toBe(false)
    PICK_TYPES.forEach(t => goodsOf(t).forEach(g => expect(typeOf(sampleItem(t, g, false))).toBe(t)))
    expect(namedOptionsOf('alcohol', 'brandy')).toEqual(namedOptions('apricot'))
    expect(namedOptionsOf('alcohol', 'vodka')).toEqual(namedOptions('potato'))
    expect(namedOptionsOf('alcohol', 'beer')).toEqual(namedOptions('wheat'))
    expect(namedOptionsOf('alcohol', 'wine')).toEqual(namedOptions('grape'))
    expect(namedOptionsOf('alcohol', 'cider')).toEqual(namedOptions('apple'))
    expect(namedOptionsOf('alcohol', 'mixed')).toEqual([])
    expect(namedOptionsOf('fruit', 'tomato')).toEqual(namedOptions('tomato'))
    expect(namedOptionsOf('produce', 'jam-cherry')).toEqual(namedOptions('cherry'))
    expect(namedOptionsOf('produce', 'flour')).toEqual([])
    expect(namedOptionsOf('tool', 'axe')).toEqual([])
    expect(namedOptionsOf('compostable', 'wood')).toEqual([])
    const w = farm()
    expect(w.stopAt({ col: 11, row: 16 })).toEqual({ kind: 'goto', at: { col: 11, row: 16 } })
    w.buy('buy-chest')
    const chestAt = { col: 16, row: 12 }
    w.confirmPlace(chestAt)
    const drop = { col: 16, row: 11 }
    expect(w.stopAt(drop)).toEqual({ kind: 'unload', at: drop, building: chestAt, pick: ANY })
    expect(goodsAt(w,drop)).toBe('all')
    expect(padTypesOf(goodsAt(w,{ col: SILO_BASE.col, row: SILO_BASE.row - 1 }))).toEqual(['seed'])
    const stillAt = { col: 20, row: 18 }
    w.buy('buy-still')
    w.confirmPlace(stillAt)
    const stillOut = goodsAt(w,{ col: 20, row: 19 })
    expect(padTypesOf(stillOut)).toEqual(['alcohol', 'other'])
    expect(padGoodsOf(stillOut, 'alcohol')).toEqual(SPIRIT_KINDS)
    expect(padGoodsOf(stillOut, 'other')).toEqual(['weed-spray'])
    expect(padTypesOf(goodsAt(w,{ col: 20, row: 17 }))).toEqual(['fruit', 'compostable'])
    expect(padGoodsOf(goodsAt(w,{ col: 20, row: 17 }), 'fruit')).toEqual(STILL_CROPS)
    expect(padGoodsOf(goodsAt(w,{ col: 20, row: 17 }), 'compostable')).toEqual(['rotten'])
    w.buyVehicle(AT, 'quad')
    const v = w.vehicles[0]
    if (v.kind !== 'quad') return
    v.slots[0] = { kind: 'hold', item: { ...marzano } }
    v.slots[1] = { kind: 'hold', item: { ...carrot } }
    v.pose = { kind: 'field', x: drop.col + 0.5, y: drop.row + 0.5, heading: 0, speed: 0, driver: 'none' }
    transferUnload(w, v, padAt(w, drop), narrowGood('fruit', 'tomato'))
    const chest = w.cell(chestAt)
    expect(chest.kind).toBe('chest')
    if (chest.kind !== 'chest') return
    expect(chest.slots.filter(s => s.kind === 'hold')).toHaveLength(1)
    expect(v.slots.filter(s => s.kind === 'hold')).toHaveLength(1)
    const left = v.slots[0]
    expect(left.kind === 'hold' && left.item.kind === 'fruit' && left.item.crop).toBe('carrot')
  })

  test('A tick whose boom changed at least one cell sets tractor `working` to `BOOM_WORK_SECONDS`. `working` counts down by `dt` each tick. While `working > 0` the speed cap is `× BOOM_WORK_MUL`. The cap only, not accel, not yaw, not the burn.', () => {
    const w = farm()
    const row = 18
    for (let col = 9; col <= 16; col++) w.setCell({ col, row }, { kind: 'empty', soil: new Soil(1, 1, 0.03) })
    w.buyVehicle(AT, 'tractor')
    w.buyTrailer(AT, 'seed')
    const t = w.vehicles[0]
    const trailer = w.trailers[0]
    if (t.kind !== 'tractor' || trailer.kind !== 'seed') return
    w.deploy(t.id, AT, trailer.id)
    w.disembark()
    t.working = 0
    t.pose = { kind: 'field', x: 9.5, y: row + 0.5, heading: 0, speed: 0, driver: 'none' }
    const bare = kindVMax('tractor') * AUTO_VMAX_MUL * SURFACE_SLOW
    w.addStop(1, { kind: 'goto', at: { col: 16, row } })
    expect(w.routes[0].stops).toHaveLength(1)
    t.route = 1
    t.cursor = 0
    t.running = true
    for (let i = 0; i < 30; i++) w.tick(DT_MAX)
    expect(t.working).toBe(0)
    if (t.pose.kind !== 'field') return
    expect(t.pose.speed).toBeCloseTo(bare, 2)
    trailer.hopper = { kind: 'hold', item: { kind: 'seeds', crop: 'carrot', named: false, quality: 0.5, count: 200 } }
    t.pose.x = 9.5
    for (let i = 0; i < 30; i++) w.tick(DT_MAX)
    expect(t.working).toBeGreaterThan(0)
    expect(t.working).toBeLessThanOrEqual(BOOM_WORK_SECONDS)
    expect(t.pose.speed).toBeCloseTo(bare * BOOM_WORK_MUL, 2)
    trailer.hopper = { kind: 'empty' }
    const left = t.working
    w.tick(DT_MAX)
    expect(t.working).toBeCloseTo(left - DT_MAX, 6)
    t.pose.x = 9.5
    for (let i = 0; i < 50; i++) w.tick(DT_MAX)
    expect(t.working).toBe(0)
    expect(t.pose.speed).toBeCloseTo(bare, 2)
  })

  test('Auto running synthesizes Drive inside `tickVehicles` (not `Act.drive`, not `Seat.drive`). Always forward. Yaw in place until `|Δ| ≤ ROUTE_ALIGN`, then throttle 1. No auto reverse. vMax `× AUTO_VMAX_MUL`. Decel only `× AUTO_DECEL_MUL` (throttle 0). Burn when synthesized throttle or steer, same seated formula. Empty fuel: Drive `{0,0}`, seek 0, no crawl, no advance, `running` true. Hitch follows. Boom: seated or auto running, hitch, steer 0, speed > 0.', () => {
    const w = farm()
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 14 } })
    w.buyVehicle(AT, 'quad')
    w.deployRoute(1)
    const v = w.vehicles[0]
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(v.pose.driver).toBe('none')
    expect(w.seats[0].drive).toEqual({ throttle: 0, steer: 0 })
    const fuel0 = v.fuel
    w.tick(DT_MAX)
    expect(v.fuel).toBeLessThan(fuel0)
    expect(v.running).toBe(true)
    v.fuel = 0
    v.pose.speed = 2
    const cur = v.cursor
    const y0 = v.pose.y
    w.tick(DT_MAX)
    expect(v.running).toBe(true)
    expect(v.cursor).toBe(cur)
    expect(v.pose.kind).toBe('field')
    if (v.pose.kind !== 'field') return
    expect(Math.abs(v.pose.speed)).toBeLessThan(2)
    expect(Math.abs(v.pose.y - y0)).toBeLessThan(Math.abs(2 * DT_MAX))
  })

  test('`World.routes` `World.nextRouteId`. Every stop is a cell `Coord`; `stopXY` is that cell\'s centre. Add appends. Move replaces stop `i` with the stop that cell yields. Cursor follows the current stop on remove/reorder. `n === 0` → cursor 0, `running` false. Quad load/unload uses quad slots; tractor needs hitch (`vehicleCargo()`). Auto tick chest/freezer legal.', () => {
    const w = farm()
    expect(w.nextRouteId).toBe(2)
    expect(w.routes).toHaveLength(1)
    w.addStop(1, { kind: 'goto', at: { col: 11, row: 16 } })
    w.addStop(1, { kind: 'goto', at: { col: 12, row: 16 } })
    expect(w.routes[0].stops).toHaveLength(2)
    expect(stopXY(w.routes[0].stops[0])).toEqual({ x: 11.5, y: 16.5 })
    w.moveStop(1, 1, { kind: 'goto', at: { col: 13, row: 16 } })
    expect(w.routes[0].stops[1]).toEqual({ kind: 'goto', at: { col: 13, row: 16 } })
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 16 } })
    w.reorderStop(1, 2, 0)
    expect(w.routes[0].stops.map(s => s.at.col)).toEqual([14, 11, 13])
    w.reorderStop(1, 0, 2)
    expect(w.routes[0].stops.map(s => s.at.col)).toEqual([11, 13, 14])
    w.removeStop(1, 2)
    w.buyVehicle(AT, 'quad')
    w.deployRoute(1)
    const v = w.vehicles[0]
    v.cursor = 1
    w.reorderStop(1, 0, 1)
    expect(v.cursor).toBe(0)
    v.running = true
    w.removeStop(1, 0)
    w.removeStop(1, 0)
    expect(w.routes[0].stops).toHaveLength(0)
    expect(v.cursor).toBe(0)
    expect(v.running).toBe(false)
    const millAt = { col: 16, row: 12 }
    w.buy('buy-chest')
    w.confirmPlace(millAt)
    w.createRoute()
    w.addStop(2, { kind: 'unload', at: { col: 16, row: 11 }, building: millAt, pick: ANY })
    v.route = 2
    v.cursor = 0
    if (v.kind !== 'quad') return
    v.slots[0] = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false },
    }
    v.pose = { kind: 'field', x: 16.5, y: 11.5, heading: 0, speed: 0, driver: 'none' }
    v.running = true
    w.tick(DT_MAX)
    expect(v.dwell).toBe(DISPATCH_DWELL)
    for (let i = 0; i < DISPATCH_DWELL / DT_MAX; i++) w.tick(DT_MAX)
    const chest = w.cell(millAt)
    expect(chest.kind).toBe('chest')
    if (chest.kind !== 'chest') return
    expect(chest.slots.some(s => s.kind === 'hold')).toBe(true)
    expect(v.cursor).toBe(0)
  })
})

describe('vehicles.stop-building', () => {
  test('vehicles.stop-building', () => {
    const w = farm()
    const north = { col: 16, row: 12 }
    const south = { col: 16, row: 14 }
    const tile = { col: 16, row: 13 }
    w.buy('buy-chest')
    w.confirmPlace(north)
    w.buy('buy-chest')
    w.confirmPlace(south)
    expect(w.padHits(tile).map(h => [h.cell.base.row, h.side])).toEqual([[12, 'takeup'], [14, 'dropoff']])
    expect(w.stopAt(tile)).toEqual({ kind: 'load', at: tile, building: north, pick: ANY })
    w.addStop(1, { kind: 'unload', at: tile, building: south, pick: ANY })
    w.buyVehicle(AT, 'quad')
    const v = w.vehicles[0]
    if (v.kind !== 'quad') throw new Error('quad')
    v.slots[0] = {
      kind: 'hold',
      item: { kind: 'fruit', crop: 'carrot', named: false, quality: 0, count: 1, unitSale: 4, freshness: 1, cut: false },
    }
    v.pose = { kind: 'field', x: tile.col + 0.5, y: tile.row + 0.5, heading: 0, speed: 0, driver: 'none' }
    v.route = 1
    v.cursor = 0
    v.running = true
    for (let i = 0; i <= DISPATCH_DWELL / DT_MAX + 1; i++) w.tick(DT_MAX)
    const n = w.cell(north)
    const s = w.cell(south)
    if (n.kind !== 'chest' || s.kind !== 'chest') throw new Error('chest')
    expect(n.slots.some(x => x.kind === 'hold')).toBe(false)
    expect(s.slots.some(x => x.kind === 'hold')).toBe(true)
    w.armDelete()
    w.deleteBuilding(north)
    expect(w.routes[0].stops).toHaveLength(1)
    w.armDelete()
    w.deleteBuilding(south)
    expect(w.routes[0].stops).toHaveLength(0)
  })
})

describe('vehicles.refuel', () => {
  test('vehicles.refuel', () => {
    const w = new World(1)
    w.unlockAll()
    const at = { col: 20, row: 16 }
    const south = { col: at.col, row: at.row + 1 }
    const station = new Refuel({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, station)
    expect(w.stopAt(at)).toBeUndefined()
    expect(w.stopAt(south)).toEqual({ kind: 'refuel', at: south, building: at, wait: false })
    w.addStop(1, { kind: 'goto', at })
    expect(w.routes[0].stops).toHaveLength(0)
    const far = { col: 24, row: 16 }
    w.addStop(1, { kind: 'goto', at: far })
    w.moveStop(1, 0, w.stopAt(south)!)
    expect(w.routes[0].stops[0]).toEqual({ kind: 'refuel', at: south, building: at, wait: false })
    w.addStop(1, { kind: 'goto', at: far })
    const pose = { kind: 'field' as const, x: south.col + 0.5, y: south.row + 0.5, heading: 0, speed: 0, driver: 'none' as const }
    const first = makeQuad(1, 0, emptyVehicleSlots(), pose)
    const second = makeQuad(2, 0, emptyVehicleSlots(), { ...pose })
    w.vehicles.push(first, second)
    first.route = 1
    second.route = 1
    first.cursor = 0
    second.cursor = 0
    first.running = true
    second.running = true
    station.store = 10
    station.buy = false
    w.money = 0
    w.tick(DT_MAX)
    expect(station.store).toBe(10)
    expect(first.dwell).toBe(DISPATCH_DWELL)
    for (let i = 0; i < DISPATCH_DWELL / DT_MAX; i++) w.tick(DT_MAX)
    expect(station.store).toBe(0)
    expect(first.fuel).toBeCloseTo(10 / FUEL_LITERS)
    expect(second.fuel).toBe(0)
    expect(first.cursor).toBe(1)
    expect(second.cursor).toBe(1)
    expect(w.money).toBe(0)
    first.cursor = 0
    first.running = true
    first.dwell = 0
    first.fuel = 0.2
    first.pose = { kind: 'field', x: south.col + 0.5, y: south.row + 0.5, heading: 0, speed: 0, driver: 'none' }
    second.running = false
    station.store = 0
    station.buy = false
    w.routes[0].stops[0] = { kind: 'refuel', at: south, building: at, wait: true }
    w.tick(DT_MAX)
    for (let i = 0; i < DISPATCH_DWELL / DT_MAX; i++) w.tick(DT_MAX)
    expect(first.fuel).toBeCloseTo(0.2)
    expect(first.dwell).toBe(-1)
    expect(first.cursor).toBe(0)
    w.tick(DT_MAX)
    expect(first.dwell).toBe(-1)
    station.store = FUEL_LITERS
    w.tick(DT_MAX)
    expect(first.fuel).toBe(1)
    expect(first.cursor).toBe(1)
    expect(first.dwell).toBe(0)
    const parked = makeQuad(3, 0, emptyVehicleSlots(), {
      kind: 'field',
      x: 30.5,
      y: 16.5,
      heading: 0,
      speed: 0,
      driver: 'none',
    })
    parked.route = 1
    parked.cursor = 0
    parked.running = true
    w.routes[0].stops[0] = { kind: 'refuel', at: south, building: at, wait: false }
    w.vehicles.push(parked)
    const x = parked.pose.kind === 'field' ? parked.pose.x : 0
    for (let i = 0; i < 20; i++) w.tick(DT_MAX)
    expect(parked.pose.kind === 'field' && parked.pose.x).toBe(x)
    expect(parked.cursor).toBe(0)
  })
})

describe('vehicles.liters', () => {
  test('vehicles.liters', () => {
    expect(FUEL_LITERS).toBe(25)
    const perLiter = QUAD_REFILL / FUEL_LITERS
    const w = farm()
    w.buyVehicle(AT, 'quad')
    const tank = w.vehicles[0]
    tank.fuel = 0
    expect(w.refillCost()).toBe(QUAD_REFILL)
    const purse = w.money
    w.refill(AT)
    expect(tank.fuel).toBe(1)
    expect(w.money).toBe(purse - QUAD_REFILL)
    const at = { col: 20, row: 16 }
    const south = { col: at.col, row: at.row + 1 }
    const station = new Refuel({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 })
    w.setCell(at, station)
    station.buy = true
    station.store = 10
    tank.fuel = 0
    tank.pose = { kind: 'field', x: south.col + 0.5, y: south.row + 0.5, heading: 0, speed: 0, driver: 'none' }
    const before = w.money
    transferRefuel(w, tank, station)
    const bought = FUEL_LITERS - 10
    expect(w.money).toBeCloseTo(before - bought * perLiter)
    expect(tank.fuel).toBe(1)
    expect(station.store).toBe(0)
    tank.fuel = 1 - 10 / FUEL_LITERS
    station.store = 0
    station.buy = true
    w.money = 10 * perLiter - 0.01
    transferRefuel(w, tank, station)
    expect(tank.fuel).toBeCloseTo(1 - 10 / FUEL_LITERS)
    expect(w.money).toBeCloseTo(10 * perLiter - 0.01)
    w.money = 10 * perLiter
    transferRefuel(w, tank, station)
    expect(tank.fuel).toBe(1)
    expect(w.money).toBeCloseTo(0)
  })
})

describe('vehicles.route end', () => {
  test('`end` loop wraps after the last stop; `end` hangar stores at the nearest hangar and does not wrap', () => {
    const w = farm()
    w.buyVehicle(AT, 'quad')
    w.addStop(1, { kind: 'goto', at: { col: 12, row: 14 } })
    w.addStop(1, { kind: 'goto', at: { col: 14, row: 14 } })
    w.deployRoute(1)
    const v = w.vehicles[0]
    if (v.pose.kind !== 'field') return
    v.cursor = 1
    v.pose.x = 14.5
    v.pose.y = 14.5
    v.pose.speed = 0
    w.tick(DT_MAX)
    expect(v.pose.kind).toBe('field')
    expect(v.cursor).toBe(0)
    expect(v.running).toBe(true)
    w.setRouteEnd(1, 'hangar')
    v.cursor = 1
    if (v.pose.kind !== 'field') return
    v.pose.x = 14.5
    v.pose.y = 14.5
    v.pose.speed = 0
    w.tick(DT_MAX)
    expect(v.pose.kind).toBe('stored')
    expect(v.running).toBe(false)
    expect(v.route).toBe(1)
    expect(v.cursor).toBe(1)
  })
})

