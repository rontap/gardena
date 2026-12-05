import { Container, Graphics, Text } from 'pixi.js'
import { FADE, chunkKey, chunkOf, occupiedCells, skuBase, skuPorts, warehousePads, type Coord, type Facing, type Pump } from '../../sim/building.ts'
import {
  boomHits,
  trailerRear,
  dropoffPad,
  hangarPad,
  siloPad,
  stopXY,
  takeupPad,
  HANGAR_PAD_SKUS,
  PAD_SKUS,
  SILO_PAD_SKUS,
  type Route,
} from '../../sim/feature-vehicles/vehicle.ts'
import { CHUTE_SKUS } from '../../sim/feature-machines/machine.ts'
import { isTilled, type Cell } from '../../sim/plot.ts'
import { aoe, corners, edgeKey, incident, vertexKey, vertsOf, type Edge, type Vertex } from '../../sim/pipe.ts'
import { lookup } from '../../sim/feature-enclosure/enclosure.ts'
import { drivesOut, isSensor, ownsPort, portXY, sameEnd, watchedCoords, wireControls, type PortId, type WireEnd } from '../../sim/sensor.ts'
import { CROPS, tolerance } from '../../defs/crops.ts'
import { POND_NEAR } from '../../defs/pond.ts'
import { pondReachTiles } from '../../sim/pond.ts'
import { fertBand, waterBand, SOIL_WATER_MID, type Band, type Soil } from '../../sim/soil.ts'
import { goodness } from '../../sim/noise.ts'
import { RANGE_SENSOR_SKUS, type GrownCrop, type SkuId } from '../../sim/ids.ts'
import { byNamed, type ByNamed } from '../../defs/varieties.ts'
import type { Place, World } from '../../sim/world.ts'
import { TILE } from '../camera.ts'
import { atlasTex, tileKey, type AtlasKey } from '../atlas.ts'
import { isFloorSku, tileOfSku, type FloorSku } from '../../sim/item.ts'
import { SpritePool } from '../app.ts'
import { AOE_WASH, PIPE_PLACE, PORT_HIT, pipesOverlay, wireEndXY, wireSignal, type Lens, type RouteEdit } from '../hit.ts'
import type { Sprinkler } from '../../sim/pipe.ts'

const ROOF = 0x8b3a2a
const LEAF = 0x6bc04a
const WATER = 0x3d7ea6
const GRAPE = 0x6b1f8c
const RIPE = 0xd4a017
const INK = 0x1c1710
const LATTICE_ALPHA = 0.16
const GHOST_IO_ALPHA = 0.7
const FLOW_DASH = 1.1
const DASH = 7
const WASH = 0xcfc6b0
const LENS_BAD = 0xe23b2e
const LENS_MID = 0xd4a017
const LENS_GOOD = 0x2fd15a

function floorKey(id: FloorSku): AtlasKey {
  if (id === 'buy-dig-pond') return 'dig-pond'
  if (id === 'buy-landfill') return 'landfill'
  return tileKey(tileOfSku(id))
}
const LENS_DONE = 0x1e9be6
const FRUIT_RED = 0xc43c3c
const GROUND_CHUNK = 16
const SWATH_STEP = 0.5
const SWATH_ALPHA = 0.35
const STOP_R = 10
const STOP_R_PORT = 15

const BAND_TINT: { readonly [K in Band]: number } = {
  green: LENS_GOOD,
  orange: LENS_MID,
  red: LENS_BAD,
}

const DROP_ALPHA = 0.92
const DROP_UNITS = 3
const DROP_MASK = [
  '...o...',
  '..obo..',
  '..obo..',
  '.obbbo.',
  '.obbbo.',
  'obhbbbo',
  'obhbbbo',
  'obbbbbo',
  '.obbbo.',
  '..ooo..',
]
const DROP_COLORS: readonly { readonly key: string; readonly color: number }[] = [
  { key: 'o', color: INK },
  { key: 'b', color: WATER },
  { key: 'h', color: WASH },
]
const DROP_W = DROP_MASK[0].length
const DROP_H = DROP_MASK.length

type DropRun = { readonly x: number; readonly y: number; readonly w: number }

function dropRuns(key: string): DropRun[] {
  const runs: DropRun[] = []
  DROP_MASK.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== key) continue
      const last = runs[runs.length - 1]
      if (last !== undefined && last.y === y && last.x + last.w === x) runs[runs.length - 1] = { x: last.x, y, w: last.w + 1 }
      else runs.push({ x, y, w: 1 })
    }
  })
  return runs
}

const DROP_RUNS = DROP_COLORS.map(({ key, color }) => ({ color, runs: dropRuns(key) }))

export function dropUnit(perDay: number): number {
  return Math.max(1, Math.round(DROP_UNITS * Math.min(1, perDay / POND_NEAR.perDay)))
}

const PORTS: readonly PortId[] = ['out', 'in', 'in-l', 'in-r']

function plantBands(crop: GrownCrop, named: boolean, soil: Soil): { water: Band; fert: Band } {
  return {
    water: waterBand(soil.water, tolerance(CROPS[crop].waterTolerance, named), soil.mid(CROPS[crop].waterMidMul)),
    fert: fertBand(soil.fertilizer, tolerance(CROPS[crop].fertTolerance, named), soil.fertMax),
  }
}

const NAMED_WASH: ByNamed<{ fill: number; op: number }> = {
  plain: { fill: WASH, op: 0.35 },
  named: { fill: RIPE, op: 0.45 },
}

function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255
  const ag = (a >> 8) & 255
  const ab = a & 255
  const br = (b >> 16) & 255
  const bg = (b >> 8) & 255
  const bb = b & 255
  const r = Math.round(ar + (br - ar) * t)
  const g = Math.round(ag + (bg - ag) * t)
  const bl = Math.round(ab + (bb - ab) * t)
  return (r << 16) | (g << 8) | bl
}

function scaleTint(t: number): number {
  if (t < 0.5) return mix(LENS_BAD, LENS_MID, t * 2)
  return mix(LENS_MID, LENS_GOOD, (t - 0.5) * 2)
}

function lensHit(lens: Lens, cell: Cell, g: number): number | undefined {
  if (lens === 'water') {
    if (cell.kind === 'tree') {
      return BAND_TINT[plantBands(cell.species, cell.named, cell.soil).water]
    }
    if (!isTilled(cell)) return undefined
    if (cell.kind === 'growing' || cell.kind === 'ripe') {
      return BAND_TINT[plantBands(cell.plant.crop, cell.plant.named, cell.soil).water]
    }
    if (cell.soil.water >= SOIL_WATER_MID) return LENS_DONE
    return scaleTint(cell.soil.water / SOIL_WATER_MID)
  }
  if (lens === 'land') {
    if (cell.kind === 'tree') {
      return BAND_TINT[plantBands(cell.species, cell.named, cell.soil).fert]
    }
    if (!isTilled(cell)) {
      if (cell.kind === 'infertile') return LENS_BAD
      if (cell.kind === 'untilled') return scaleTint(g)
      return undefined
    }
    if (cell.kind === 'growing' || cell.kind === 'ripe') {
      return BAND_TINT[plantBands(cell.plant.crop, cell.plant.named, cell.soil).fert]
    }
    if (cell.soil.fertilizer >= 1) return LENS_DONE
    return scaleTint(cell.soil.fertilizer)
  }
  if (lens === 'ripe') {
    if (cell.kind === 'growing') return scaleTint(cell.plant.maturity)
    if (cell.kind === 'ripe') return LENS_DONE
    if (cell.kind === 'dead') return LENS_BAD
    return undefined
  }
  if (
    cell.kind === 'growing' ||
    cell.kind === 'ripe' ||
    cell.kind === 'dead' ||
    cell.kind === 'weed' ||
    cell.kind === 'tree'
  ) {
    return LEAF
  }
  if (
    cell.kind === 'pump' ||
    cell.kind === 'well' ||
    cell.kind === 'chest' ||
    cell.kind === 'grinder' ||
    cell.kind === 'compost-box' ||
    cell.kind === 'mill' ||
    cell.kind === 'jam' ||
    cell.kind === 'still' ||
    cell.kind === 'furnace' ||
    cell.kind === 'weather-station' ||
    cell.kind === 'station' ||
    cell.kind === 'barrel' ||
    cell.kind === 'beehive' ||
    cell.kind === 'freezer' ||
    cell.kind === 'hangar' ||
    cell.kind === 'silo-seed' ||
    cell.kind === 'silo-spray' ||
    cell.kind === 'silo-produce' ||
    cell.kind === 'seed-silo' ||
    cell.kind === 'additive-store'
  ) {
    return WATER
  }
  if (cell.kind === 'rock') return INK
  if (cell.kind === 'house') return ROOF
  return undefined
}

function lensFill(
  lens: Lens,
  cell: Cell,
  aoeOn: boolean,
  g: number,
): { fill: number; op: number; hard: boolean } | undefined {
  if (lens === 'off' || lens === 'vehicles' || lens === 'expand') return undefined
  if (lens === 'variety') {
    if (cell.kind === 'growing' || cell.kind === 'ripe' || cell.kind === 'dead') {
      const w = byNamed(NAMED_WASH, cell.plant.named)
      return { fill: w.fill, op: w.op, hard: false }
    }
    if (cell.kind === 'tree') {
      const w = byNamed(NAMED_WASH, cell.named)
      return { fill: w.fill, op: w.op, hard: false }
    }
    return undefined
  }
  if (lens === 'pipes') {
    if (cell.kind === 'pump' || cell.kind === 'tap' || cell.kind === 'well') {
      return { fill: WATER, op: 0.72, hard: true }
    }
    if (aoeOn) return undefined
    return { fill: WASH, op: 0.35, hard: false }
  }
  if (lens === 'sensors' && isSensor(cell)) return undefined
  const hit = lensHit(lens, cell, g)
  if (hit === undefined) return { fill: WASH, op: 0.35, hard: false }
  return { fill: hit, op: 0.72, hard: true }
}

function pumpOrigin(p: Pump): { col: number; row: number } {
  const b = p.base
  if (b.shape === 'rect') return { col: b.col, row: b.row }
  return { col: Math.floor(b.cx - b.r), row: Math.floor(b.cy - b.r) }
}

export function sensorWashCells(world: World, at: { col: number; row: number }, includeOrigin: boolean): { col: number; row: number }[] {
  const onFence = world.hasFence(at)
  const interiors = onFence ? lookup(world, at) : []
  const watched = watchedCoords(at, onFence, interiors, includeOrigin)
  if (watched === undefined) return []
  return watched.filter(c => world.inWorld(c))
}

function addReaderWash(
  world: World,
  at: { col: number; row: number },
  includeOrigin: boolean,
  into: Set<string>,
): void {
  sensorWashCells(world, at, includeOrigin).forEach(c => {
    into.add(`${c.col},${c.row}`)
  })
}

function portHigh(world: World, end: WireEnd, cell: Cell | undefined): boolean {
  if (end.kind === 'sprinkler') {
    const s = world.sprinklerAt(end.at)
    return s !== undefined && s.inn === 1
  }
  if (end.kind === 'valve') {
    const h = world.valveHold.get(edgeKey(end.e))
    return h !== undefined && h.level === 1
  }
  if (end.port === 'out') {
    if (cell === undefined) return false
    return drivesOut(cell) && cell.out === 1
  }
  return world.wires.some(w => sameEnd(w.to, end) && wireSignal(world, w.from))
}

function cubicAt(a: number, b: number, c: number, d: number, t: number): number {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

function cubicXY(
  a: { x: number; y: number },
  c1: { x: number; y: number },
  c2: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  return { x: cubicAt(a.x, c1.x, c2.x, b.x, t), y: cubicAt(a.y, c1.y, c2.y, b.y, t) }
}

export class OverlayLayer {
  readonly root = new Container({ eventMode: 'none', isRenderGroup: true })
  private readonly gfx = new Graphics({ eventMode: 'none' })
  private readonly flow = new Graphics({ eventMode: 'none' })
  private dist = new Map<string, number>()
  private flowLens: Lens = 'off'
  private flowPipes = false
  private readonly sprites = new SpritePool(this.root)
  private readonly labels: Text[] = []
  private nLabel = 0

  constructor() {
    this.root.addChild(this.gfx, this.flow)
  }

  private sourceDist(world: World): void {
    this.dist = new Map<string, number>()
    const q: Vertex[] = []
    const seed = (v: Vertex): void => {
      const k = vertexKey(v)
      if (this.dist.has(k)) return
      this.dist.set(k, 0)
      q.push(v)
    }
    world.sources().forEach(src => corners(occupiedCells(src.base, world.owned)).forEach(seed))
    for (let i = 0; i < q.length; i++) {
      const v = q[i]
      const d = this.dist.get(vertexKey(v)) as number
      incident(v).forEach(e => {
        if (!world.conducts(e)) return
        vertsOf(e).forEach(n => {
          const k = vertexKey(n)
          if (this.dist.has(k)) return
          this.dist.set(k, d + 1)
          q.push(n)
        })
      })
    }
  }

  private pipeDashes(world: World, now: number): void {
    if (!this.flowPipes) return
    const t = ((now / 1000 / FLOW_DASH) % 1) * DASH * 2
    let wet = false
    world.segments.forEach(seg => {
      if (!world.conducts(seg.at)) return
      const [a, b] = vertsOf(seg.at)
      const da = this.dist.get(vertexKey(a))
      const db = this.dist.get(vertexKey(b))
      if (da === undefined || db === undefined) return
      const from = da <= db ? a : b
      const to = da <= db ? b : a
      const dx = (to.col - from.col) * TILE
      const dy = (to.row - from.row) * TILE
      const len = Math.hypot(dx, dy)
      const ux = dx / len
      const uy = dy / len
      for (let o = t - DASH * 2; o < len; o += DASH * 2) {
        const s0 = Math.max(0, o)
        const s1 = Math.min(len, o + DASH)
        if (s1 <= s0) continue
        this.flow.moveTo(from.col * TILE + ux * s0, from.row * TILE + uy * s0)
        this.flow.lineTo(from.col * TILE + ux * s1, from.row * TILE + uy * s1)
        wet = true
      }
    })
    if (wet) this.flow.stroke({ color: WATER, width: 2, cap: 'round' })
  }

  private wireBeads(world: World, now: number): void {
    if (this.flowLens !== 'sensors') return
    let beads = false
    world.wires.forEach(w => {
      if (!wireSignal(world, w.from)) return
      const a = wireEndXY(world, w.from)
      const b = wireEndXY(world, w.to)
      const { c1, c2 } = wireControls(a, b)
      const base = (now / 1000 / FLOW_DASH) % 1
      for (let i = 0; i < 3; i++) {
        const u = (base + i / 3) % 1
        const p = cubicXY(a, c1, c2, b, u)
        this.flow.circle(p.x * TILE, p.y * TILE, 2)
        beads = true
      }
    })
    if (beads) this.flow.fill({ color: WATER })
  }

  flowTick(world: World, now: number): void {
    this.flow.clear()
    this.pipeDashes(world, now)
    this.wireBeads(world, now)
  }

  patch(
    world: World,
    lens: Lens,
    edit: RouteEdit,
    place: Place,
    hoverAoe: Sprinkler | undefined,
    ptr: { x: number; y: number } | undefined,
    pendingPave: readonly Coord[],
  ): void {
    this.gfx.clear()
    this.flowLens = lens
    this.flowPipes = pipesOverlay(lens, place)
    this.sourceDist(world)
    this.sprites.begin()
    this.nLabel = 0
    const washAoe =
      lens === 'pipes' ||
      place.kind === 'delete' ||
      (place.kind === 'sku' && AOE_WASH.includes(place.id))
    const aoeWash = new Set<string>()
    if (washAoe) {
      world.sprinklers.forEach(s => {
        aoe(s).forEach(at => {
          if (world.inWorld(at)) aoeWash.add(`${at.col},${at.row}`)
        })
      })
    }
    if (hoverAoe !== undefined && place.kind === 'none') {
      aoe(hoverAoe).forEach(at => {
        if (world.inWorld(at)) aoeWash.add(`${at.col},${at.row}`)
      })
    }
    const sensorWash = new Set<string>()
    const hud = world.hud
    if (hud !== undefined && (hud.kind === 'water' || hud.kind === 'harvest' || hud.kind === 'variety' || hud.kind === 'pressure')) {
      addReaderWash(world, hud.at, hud.kind === 'pressure', sensorWash)
    }
    if (lens === 'sensors') {
      for (const at of world.sensors.values()) {
        const cell = world.cell(at)
        if (isSensor(cell) && cell.fenceable) {
          addReaderWash(world, at, cell.kind === 'vehicle-detector', sensorWash)
        }
      }
    }
    if (ptr !== undefined) {
      const hoverAt = { col: Math.floor(ptr.x), row: Math.floor(ptr.y) }
      if (world.inWorld(hoverAt)) {
        if (place.kind === 'none') {
          const cell = world.cell(hoverAt)
          if (isSensor(cell) && cell.fenceable) {
            addReaderWash(world, hoverAt, cell.kind === 'vehicle-detector', sensorWash)
          }
        } else if (place.kind === 'sku' && RANGE_SENSOR_SKUS.includes(place.id)) {
          addReaderWash(world, hoverAt, place.id === 'buy-vehicle-detector', sensorWash)
        }
      }
    }
    if (place.kind === 'sku' && PIPE_PLACE.includes(place.id)) this.lattice(world)
    const keys = new Set(world.owned.map(chunkKey))
    const b = world.bounds()
    const cyEnd = Math.floor((b.row1 + FADE - 1) / GROUND_CHUNK)
    const cxBnd = Math.floor((b.col1 + FADE - 1) / GROUND_CHUNK)
    for (let cy = Math.floor((b.row0 - FADE) / GROUND_CHUNK); cy <= cyEnd; cy++) {
      for (let cx = Math.floor((b.col0 - FADE) / GROUND_CHUNK); cx <= cxBnd; cx++) {
        const c0 = cx * GROUND_CHUNK
        const r0 = cy * GROUND_CHUNK
        for (let row = r0; row < r0 + GROUND_CHUNK; row++) {
          for (let col = c0; col < c0 + GROUND_CHUNK; col++) {
            const at = { col, row }
            if (!keys.has(chunkKey(chunkOf(at)))) continue
            if (lens === 'off' || lens === 'vehicles' || lens === 'expand') continue
            const key = `${col},${row}`
            const cell = world.cell(at)
            const g = lens === 'land' ? goodness(world.rng, col, row) : 0
            const tint = lensFill(lens, cell, aoeWash.has(key), g)
            if (tint === undefined) continue
            this.gfx.rect(col * TILE, row * TILE, TILE, TILE)
            this.gfx.fill({ color: tint.fill, alpha: tint.op })
          }
        }
      }
    }
    const hoverFill = hoverAoe !== undefined && place.kind === 'none' ? 0.35 : 0.2
    aoeWash.forEach(k => {
      const comma = k.indexOf(',')
      const col = Number(k.slice(0, comma))
      const row = Number(k.slice(comma + 1))
      const under = world.cell({ col, row }).kind
      if (under === 'pump' || under === 'tap' || under === 'well') return
      this.gfx.rect(col * TILE, row * TILE, TILE, TILE)
      this.gfx.fill({ color: WATER, alpha: hoverFill })
    })
    sensorWash.forEach(k => {
      const comma = k.indexOf(',')
      const col = Number(k.slice(0, comma))
      const row = Number(k.slice(comma + 1))
      this.gfx.rect(col * TILE, row * TILE, TILE, TILE)
      this.gfx.fill({ color: WATER, alpha: 0.35 })
    })
    if (lens === 'water') this.pondDrops(world)
    this.gfx.circle((world.house.door.col + 0.5) * TILE, (world.house.door.row + 0.5) * TILE, 3)
    this.gfx.fill({ color: ROOF })
    if (world.driverVehicle(world.local) !== undefined || lens === 'vehicles') {
      world.hangars.forEach(h => {
        hangarPad(h.base).forEach(p => {
          const s = this.sprites.take(atlasTex('hangar-return'))
          s.position.set(p.col * TILE, p.row * TILE)
        })
      })
      ;[...world.seedSilos, ...world.spraySilos, ...world.produceSilos].forEach(h => {
        siloPad(h.base).forEach(p => {
          const s = this.sprites.take(atlasTex('hangar-return'))
          s.position.set(p.col * TILE, p.row * TILE)
        })
      })
      world.machinePads().forEach(p => {
        const key = p.side === 'dropoff' ? 'pad-drop' : p.side === 'refuel' ? 'pad-refuel' : 'pad-take'
        const s = this.sprites.take(atlasTex(key))
        s.position.set(p.col * TILE, p.row * TILE)
        s.alpha = p.legal ? 1 : 0.5
      })
    }
    if (place.kind === 'sku' && ptr !== undefined) {
      this.ghostIo(world, place.id, { col: Math.floor(ptr.x), row: Math.floor(ptr.y) }, place.id === 'buy-sorter' ? place.facing : 'e')
    }
    if (place.kind === 'sku' && isFloorSku(place.id)) {
      const key = floorKey(place.id)
      pendingPave.forEach(at => {
        const s = this.sprites.take(atlasTex(key))
        s.position.set(at.col * TILE, at.row * TILE)
        s.alpha = GHOST_IO_ALPHA
      })
    }
    if (lens === 'sensors' || place.kind === 'wire') this.wires(world)
    if (place.kind === 'wire' && ptr !== undefined) this.pendingWire(world, place.from, ptr.x, ptr.y)
    this.routes(world, lens, edit, ptr)
    this.sprites.end()
    for (let i = this.nLabel; i < this.labels.length; i++) this.labels[i].visible = false
  }

  private pondDrops(world: World): void {
    const tiles = pondReachTiles(world).map(({ at, perDay }) => {
      const u = dropUnit(perDay)
      return {
        u,
        x: at.col * TILE + Math.floor((TILE - DROP_W * u) / 2),
        y: at.row * TILE + Math.floor((TILE - DROP_H * u) / 2),
      }
    })
    DROP_RUNS.forEach(({ color, runs }) => {
      tiles.forEach(({ u, x, y }) => runs.forEach(r => this.gfx.rect(x + r.x * u, y + r.y * u, r.w * u, u)))
      this.gfx.fill({ color, alpha: DROP_ALPHA })
    })
  }

  private ghostIo(world: World, id: SkuId, at: Coord, facing: Facing): void {
    const base = skuBase(id, at, facing)
    if (base === undefined) return
    const put = (key: AtlasKey, x: number, y: number) => {
      const s = this.sprites.take(atlasTex(key))
      s.position.set(x * TILE, y * TILE)
      s.alpha = GHOST_IO_ALPHA
    }
    if (CHUTE_SKUS.includes(id)) {
      skuPorts(id, base, facing).forEach(port => {
        if (!world.inWorld(port.at)) return
        const dx = port.at.col < base.col ? 0.5 : port.at.col >= base.col + base.w ? -0.5 : 0
        const dy = port.at.row < base.row ? 0.5 : port.at.row >= base.row + base.h ? -0.5 : 0
        put(port.role === 'in' ? 'link-in' : 'link-out', port.at.col + dx, port.at.row + dy)
      })
    }
    if (!world.done.has('unlock-vehicles')) return
    if (PAD_SKUS.includes(id)) {
      if (id === 'buy-sorter') {
        skuPorts(id, base, facing).forEach(port => {
          if (world.inWorld(port.at)) put(port.role === 'in' ? 'pad-drop' : 'pad-take', port.at.col, port.at.row)
        })
      } else if (id === 'buy-warehouse') {
        warehousePads(base).forEach(p => {
          if (world.inWorld(p)) put('pad-drop', p.col, p.row)
        })
      } else if (id === 'buy-chicken-coop') {
        dropoffPad(base).forEach(p => {
          if (world.inWorld(p)) put('pad-drop', p.col, p.row)
        })
      } else {
        dropoffPad(base).forEach(p => {
          if (world.inWorld(p)) put('pad-drop', p.col, p.row)
        })
        takeupPad(base).forEach(p => {
          if (world.inWorld(p)) put(id === 'buy-refuel' ? 'pad-refuel' : 'pad-take', p.col, p.row)
        })
      }
    }
    const ret = HANGAR_PAD_SKUS.includes(id) ? hangarPad(base) : SILO_PAD_SKUS.includes(id) ? siloPad(base) : []
    ret.forEach(p => {
      if (world.inWorld(p)) put('hangar-return', p.col, p.row)
    })
  }

  private takeLabel(): Text {
    let t = this.labels[this.nLabel]
    if (t === undefined) {
      t = new Text({ text: '', style: { fontFamily: 'Nunito, sans-serif', fontSize: 14, fill: INK, fontWeight: '700' }, eventMode: 'none' })
      t.anchor.set(0.5)
      this.root.addChild(t)
      this.labels.push(t)
    }
    t.visible = true
    this.nLabel += 1
    return t
  }

  private wires(world: World): void {
    world.wires.forEach(w => {
      const a = wireEndXY(world, w.from)
      const b = wireEndXY(world, w.to)
      const on = wireSignal(world, w.from)
      this.bezier(a, b, on ? WATER : FRUIT_RED)
    })
    const marks: { x: number; y: number; out: boolean; high: boolean }[] = []
    const pushCell = (at: { col: number; row: number }, c: Cell) => {
      PORTS.forEach(port => {
        if (!ownsPort(c, at, port)) return
        const end: WireEnd = { kind: 'cell', at, port }
        const p = portXY(end, 'ports' in c ? c.ports : undefined)
        marks.push({ x: p.x, y: p.y, out: port === 'out', high: portHigh(world, end, c) })
      })
    }
    for (const at of world.sensors.values()) pushCell(at, world.cell(at))
    for (const at of world.machines.values()) pushCell(at, world.cell(at))
    for (const at of world.stores.values()) pushCell(at, world.cell(at))
    pushCell({ col: world.silo.base.col, row: world.silo.base.row }, world.silo)
    pushCell({ col: world.additives.base.col, row: world.additives.base.row }, world.additives)
    world.pumps.forEach(p => {
      const at = pumpOrigin(p)
      pushCell(at, p)
    })
    if (world.done.has('unlock-smart-irrigation')) {
      world.sprinklers.forEach(s => {
        const end: WireEnd = { kind: 'sprinkler', at: s.at, port: 'in' }
        const p = portXY(end)
        marks.push({ x: p.x, y: p.y, out: false, high: s.inn === 1 })
      })
    }
    if (world.done.has('unlock-smart-irrigation')) {
      world.segments.forEach(seg => {
        if (seg.gate.kind !== 'valve') return
        const end: WireEnd = { kind: 'valve', e: seg.at, port: 'in' }
        const p = portXY(end)
        marks.push({ x: p.x, y: p.y, out: false, high: world.conducts(seg.at) })
      })
    }
    const r = PORT_HIT * TILE
    marks.forEach(m => {
      const col = m.high ? WATER : FRUIT_RED
      const x = m.x * TILE
      const y = m.y * TILE
      if (m.out) {
        this.gfx.circle(x, y, r)
        this.gfx.fill({ color: col, alpha: 0.3 })
        this.gfx.circle(x, y, 3)
        this.gfx.fill({ color: col })
        this.gfx.stroke({ color: INK, width: 1 })
      } else {
        this.gfx.rect(x - r, y - r, r * 2, r * 2)
        this.gfx.fill({ color: col, alpha: 0.3 })
        this.gfx.rect(x - 3, y - 3, 6, 6)
        this.gfx.fill({ color: col })
        this.gfx.stroke({ color: INK, width: 1 })
      }
    })
  }

  private lattice(world: World): void {
    const b = world.bounds()
    let any = false
    const line = (e: Edge): void => {
      if (!world.edgeOwned(e) || world.hasPipe(e)) return
      const [a, c] = vertsOf(e)
      this.gfx.moveTo(a.col * TILE, a.row * TILE)
      this.gfx.lineTo(c.col * TILE, c.row * TILE)
      any = true
    }
    for (let row = b.row0; row <= b.row1 + 1; row++) {
      for (let col = b.col0; col <= b.col1 + 1; col++) {
        line({ axis: 'h', col, row })
        line({ axis: 'v', col, row })
      }
    }
    if (any) this.gfx.stroke({ color: INK, width: 1, alpha: LATTICE_ALPHA })
  }

  pendingWire(world: World, from: WireEnd, x: number, y: number): void {
    const a = wireEndXY(world, from)
    this.bezier(a, { x, y }, FRUIT_RED)
  }

  private bezier(from: { x: number; y: number }, to: { x: number; y: number }, color: number): void {
    const { c1, c2 } = wireControls(from, to)
    this.gfx.moveTo(from.x * TILE, from.y * TILE)
    this.gfx.bezierCurveTo(c1.x * TILE, c1.y * TILE, c2.x * TILE, c2.y * TILE, to.x * TILE, to.y * TILE)
    this.gfx.stroke({ color: INK, width: 4.5, cap: 'round' })
    this.gfx.moveTo(from.x * TILE, from.y * TILE)
    this.gfx.bezierCurveTo(c1.x * TILE, c1.y * TILE, c2.x * TILE, c2.y * TILE, to.x * TILE, to.y * TILE)
    this.gfx.stroke({ color, width: 2.5, cap: 'round' })
  }

  private line(from: { x: number; y: number }, to: { x: number; y: number }, color: number): void {
    this.gfx.moveTo(from.x * TILE, from.y * TILE)
    this.gfx.lineTo(to.x * TILE, to.y * TILE)
    this.gfx.stroke({ color: INK, width: 4.5, cap: 'round' })
    this.gfx.moveTo(from.x * TILE, from.y * TILE)
    this.gfx.lineTo(to.x * TILE, to.y * TILE)
    this.gfx.stroke({ color, width: 2.5, cap: 'round' })
  }

  private swath(world: World, route: Route): void {
    if (route.deploy.kind !== 'tractor' || route.deploy.trailer === 'none') return
    const pts = route.stops.map(stopXY)
    const n = pts.length
    if (n < 2) return
    const wide = route.deploy.boom
    const cells = new Set<string>()
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % n]
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len === 0) return
      const heading = Math.atan2(b.y - a.y, b.x - a.x)
      const steps = Math.ceil(len / SWATH_STEP)
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
        boomHits(trailerRear(p, heading), heading, wide, at => world.inWorld(at)).forEach(at => cells.add(`${at.col},${at.row}`))
      }
    })
    cells.forEach(k => {
      const comma = k.indexOf(',')
      const col = Number(k.slice(0, comma))
      const row = Number(k.slice(comma + 1))
      if (!isTilled(world.cell({ col, row }))) return
      this.gfx.rect(col * TILE, row * TILE, TILE, TILE)
      this.gfx.fill({ color: WATER, alpha: SWATH_ALPHA })
    })
  }

  private routes(world: World, lens: Lens, edit: RouteEdit, ptr: { x: number; y: number } | undefined): void {
    const picked = edit.route === 'none' ? undefined : world.routeById(edit.route)
    const assigned = new Set(world.vehicles.filter(v => v.route !== 'none').map(v => v.route))
    const routes =
      picked !== undefined ? [picked] : lens === 'vehicles' ? world.routes.filter(r => assigned.has(r.id)) : []
    if (routes.length === 0) return
    if (picked !== undefined) this.swath(world, picked)
    const dragAt =
      picked !== undefined && edit.drag !== 'none' && ptr !== undefined
        ? { x: Math.floor(ptr.x) + 0.5, y: Math.floor(ptr.y) + 0.5 }
        : undefined
    routes.forEach(route => {
      if (route.stops.length === 0) return
      const pts = route.stops.map((s, i) => (dragAt !== undefined && edit.drag === i ? dragAt : stopXY(s)))
      const n = pts.length
      if (n > 1) pts.forEach((p, i) => this.line(p, pts[(i + 1) % n], GRAPE))
      world.vehicles.forEach(v => {
        if (v.route !== route.id || v.pose.kind !== 'field' || !v.running) return
        this.line({ x: v.pose.x, y: v.pose.y }, pts[v.cursor], FRUIT_RED)
      })
      if (picked === undefined) return
      pts.forEach((p, i) => {
        const kind = route.stops[i].kind
        const port = kind === 'load' || kind === 'unload' || kind === 'refuel'
        const r = port ? STOP_R_PORT : STOP_R
        this.gfx.circle(p.x * TILE, p.y * TILE, r)
        this.gfx.fill({ color: edit.drag === i ? RIPE : WASH })
        this.gfx.circle(p.x * TILE, p.y * TILE, r)
        this.gfx.stroke({ color: INK, width: port ? 3 : 2 })
        const lab = this.takeLabel()
        lab.text = String(i + 1)
        lab.style.fontSize = port ? 18 : 14
        lab.position.set(p.x * TILE, p.y * TILE)
      })
    })
  }
}
