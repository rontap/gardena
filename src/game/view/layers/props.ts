import { Container, Texture } from 'pixi.js'
import { HOUSE_BASE, type Facing, type RectBase } from '../../sim/building.ts'
import { furnaceWorking, infuserWorking, millWorking, stationWorking } from '../../sim/feature-machines/machine.ts'
import { isCraftCell } from '../../sim/feature-machines/recipe.ts'
import { ritualReady } from '../../sim/feature-necronomicon/necronomicon.ts'
import { isSensor } from '../../sim/sensor.ts'
import type { World } from '../../sim/world.ts'
import { TILE } from '../camera.ts'
import { atlasTex, sensorKey, type AtlasKey } from '../atlas.ts'
import { SpritePool } from '../app.ts'
import { fillingAt } from '../effects.ts'
import { INK, meterOf, TONE } from '../meter.ts'
import { vfxReduced } from '../vfx.ts'

const SORTER_KEY: { readonly [K in Facing]: AtlasKey } = {
  n: 'sorter-n',
  e: 'sorter-e',
  s: 'sorter-s',
  w: 'sorter-w',
}

const PROP = {
  chest: 'chest',
  grinder: 'grinder',
  mill: 'mill-body',
  barrel: 'barrel',
  jam: 'jam',
  freezer: 'freezer',
  beehive: 'beehive',
  still: 'still',
} as const satisfies Record<string, AtlasKey>

const PUMP_STROKE = 1.6
const PUMP_SWING = 0.1
const PUMP_HUB_X = 58 / 96
const PUMP_HUB_Y = 12 / 48

const TAP_PRESS = 0.5
const TAP_FLOW = 0.15
const TAP_HUB_X = 31 / 48
const TAP_HUB_Y = 14 / 48

const SAIL_REST = 45
const SAIL_TURN = 2.4
const SAIL_HUB_X = 24 / 48
const SAIL_HUB_Y = 18 / 48

function drawMeter(pool: SpritePool, base: RectBase, t: number): void {
  const white = Texture.WHITE
  const x = base.col * TILE
  const y = (base.row + base.h) * TILE - 6
  const span = base.w * TILE
  const bg = pool.take(white)
  bg.tint = INK
  bg.position.set(x + 2, y)
  bg.width = span - 4
  bg.height = 4
  const fg = pool.take(white)
  fg.tint = TONE.good
  fg.position.set(x + 3, y + 1)
  fg.width = (span - 6) * t
  fg.height = 2
}

export class PropsLayer {
  readonly root = new Container({ eventMode: 'none', isRenderGroup: true })
  private readonly pool = new SpritePool(this.root)
  private readonly arms = new SpritePool(this.root)
  private readonly meterRoot = new Container({ eventMode: 'none' })
  private readonly meterPool = new SpritePool(this.meterRoot)

  tick(world: World, now: number): void {
    this.arms.begin()
    const still = vfxReduced()
    const swing = still ? 0 : Math.sin(((now / 1000 / PUMP_STROKE) % 1) * 2 * Math.PI) * PUMP_SWING
    world.pumps.forEach(p => {
      const col = p.base.shape === 'rect' ? p.base.col : Math.floor(p.base.cx - p.base.r)
      const row = p.base.shape === 'rect' ? p.base.row : Math.floor(p.base.cy - p.base.r)
      const s = this.arms.take(atlasTex('pump-arm'))
      s.anchor.set(PUMP_HUB_X, PUMP_HUB_Y)
      s.position.set((col + PUMP_HUB_X * 2) * TILE, (row + PUMP_HUB_Y) * TILE)
      s.rotation = fillingAt(world, col, row, 2) ? swing : 0
    })
    const flow = still || Math.floor(now / 1000 / TAP_FLOW) % 2 === 0 ? 'tap-flow-a' : 'tap-flow-b'
    world.taps.forEach(t => {
      const on = fillingAt(world, t.base.col, t.base.row, 1)
      const lever = this.arms.take(atlasTex('tap-lever'))
      lever.anchor.set(TAP_HUB_X, TAP_HUB_Y)
      lever.position.set((t.base.col + TAP_HUB_X) * TILE, (t.base.row + TAP_HUB_Y) * TILE)
      lever.rotation = on ? TAP_PRESS : 0
      if (on) this.arms.take(atlasTex(flow)).position.set(t.base.col * TILE, t.base.row * TILE)
    })
    const turn = vfxReduced() ? 0 : ((now / 1000 / SAIL_TURN) % 1) * 360
    for (const at of world.machines.values()) {
      const cell = world.cell(at)
      if (cell.kind !== 'mill') continue
      if (cell.base.col !== at.col || cell.base.row !== at.row) continue
      const s = this.arms.take(atlasTex('mill-sails'))
      s.anchor.set(SAIL_HUB_X, SAIL_HUB_Y)
      s.position.set((at.col + SAIL_HUB_X * 2) * TILE, (at.row + SAIL_HUB_Y * 2) * TILE)
      s.rotation = ((SAIL_REST + (millWorking(cell) ? turn : 0)) * Math.PI) / 180
    }
    this.arms.end()
    this.paintMeters(world)
  }

  private paintMeters(world: World): void {
    this.meterPool.begin()
    for (const at of world.machines.values()) {
      const cell = world.cell(at)
      if (!isCraftCell(cell)) continue
      if (cell.base.col !== at.col || cell.base.row !== at.row) continue
      const meter = meterOf(cell, world.machineMul(), world.furnaceMulFor(cell.base))
      if (!meter.show) continue
      drawMeter(this.meterPool, cell.base, meter.t)
    }
    this.meterPool.end()
    this.root.addChild(this.meterRoot)
  }

  patch(world: World): void {
    this.pool.begin()
    const put = (key: AtlasKey, col: number, row: number) => {
      const s = this.pool.take(atlasTex(key))
      s.position.set(col * TILE, row * TILE)
    }
    world.pumps.forEach(p => {
      const col = p.base.shape === 'rect' ? p.base.col : Math.floor(p.base.cx - p.base.r)
      const row = p.base.shape === 'rect' ? p.base.row : Math.floor(p.base.cy - p.base.r)
      put('pump-body', col, row)
    })
    world.taps.forEach(t => put('tap-body', t.base.col, t.base.row))
    world.wells.forEach(w => put('well', w.base.col, w.base.row))
    world.hangars.forEach(h => put('hangar', h.base.col, h.base.row))
    world.seedSilos.forEach(h => put('silo-seed', h.base.col, h.base.row))
    world.spraySilos.forEach(h => put('silo-spray', h.base.col, h.base.row))
    world.produceSilos.forEach(h => put('silo-produce', h.base.col, h.base.row))
    put('seed-silo', world.silo.base.col, world.silo.base.row)
    put('additive-store', world.additives.base.col, world.additives.base.row)
    world.warehouses.forEach(h => put('warehouse', h.base.col, h.base.row))
    put(
      world.postbox.slots.some(s => s.kind === 'hold') ? 'postbox-on' : 'postbox-off',
      world.postbox.base.col,
      world.postbox.base.row,
    )
    put('house', HOUSE_BASE.col, HOUSE_BASE.row)
    world.machineLinks().forEach(l => {
      const s = this.pool.take(atlasTex(l.side === 'in' ? 'link-in' : 'link-out'))
      s.anchor.set(0.5)
      s.rotation = l.turn
      s.position.set((l.x + 0.5) * TILE, (l.y + 0.5) * TILE)
    })
    for (const at of world.machines.values()) {
      const cell = world.cell(at)
      if (cell.kind === 'compost-box') {
        put('compost-box', at.col, at.row)
        continue
      }
      if (cell.kind === 'station') {
        put(stationWorking(cell) ? 'station-on' : 'station-off', at.col, at.row)
        continue
      }
      if (cell.kind === 'furnace') {
        put(furnaceWorking(cell) ? 'furnace-on' : 'furnace-off', at.col, at.row)
        continue
      }
      if (cell.kind === 'refuel') {
        put(cell.timerOn() ? 'refuel-on' : 'refuel-off', at.col, at.row)
        continue
      }
      if (cell.kind === 'infuser') {
        put(infuserWorking(cell) ? 'infuser-on' : 'infuser-off', at.col, at.row)
        continue
      }
      if (cell.kind === 'necronomicon') {
        put(ritualReady(world, cell) ? 'necronomicon-on' : 'necronomicon-off', at.col, at.row)
        continue
      }
      if (cell.kind === 'sorter') {
        put(SORTER_KEY[cell.facing], at.col, at.row)
        continue
      }
      if (cell.kind === 'chicken-coop') {
        put('chicken-coop', at.col, at.row)
        continue
      }
      if (
        cell.kind === 'chest' ||
        cell.kind === 'grinder' ||
        cell.kind === 'mill' ||
        cell.kind === 'barrel' ||
        cell.kind === 'jam' ||
        cell.kind === 'freezer' ||
        cell.kind === 'beehive' ||
        cell.kind === 'still'
      ) {
        put(PROP[cell.kind], at.col, at.row)
      }
    }
    for (const at of world.stores.values()) {
      const cell = world.cell(at)
      if (
        cell.kind === 'chest' ||
        cell.kind === 'grinder' ||
        cell.kind === 'mill' ||
        cell.kind === 'barrel' ||
        cell.kind === 'jam' ||
        cell.kind === 'freezer' ||
        cell.kind === 'still'
      ) {
        put(PROP[cell.kind], at.col, at.row)
      }
    }
    world.forEachCell((at, cell) => {
      if (cell.kind !== 'weather-station') return
      if (cell.base.col !== at.col || cell.base.row !== at.row) return
      put('weather-station', at.col, at.row)
    })
    for (const at of world.sensors.values()) {
      const cell = world.cell(at)
      if (!isSensor(cell) || cell.kind === 'button') continue
      put(sensorKey(cell), at.col, at.row)
    }
    for (const at of world.buttons.values()) {
      const cell = world.cell(at)
      if (cell.kind !== 'button') continue
      put(sensorKey(cell), at.col, at.row)
    }
    this.pool.end()
    this.root.addChild(this.meterRoot)
  }
}
