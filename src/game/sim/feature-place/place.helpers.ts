import { FREEZER_LARGE_SLOTS, HANGAR_H, HANGAR_W, MILL_H, MILL_W, SILO_H, SILO_W, WAREHOUSE_H, WAREHOUSE_W } from '../../defs/items.ts'
import { NECRO_H, NECRO_W } from '../../defs/necronomicon.ts'
import { hiveRoom } from '../feature-bees/bees.ts'
import { houseSite } from '../feature-animals/animals.ts'
import {
  Barrel,
  Beehive,
  Chest,
  ChickenCoop,
  CompostBox,
  Freezer,
  Furnace,
  Refuel,
  Grinder,
  Hangar,
  Infuser,
  Necronomicon,
  inWorld,
  JamMachine,
  Mill,
  occupiedCells,
  PotStill,
  Pump,
  ResearchStation,
  SiloProduce,
  SiloSeed,
  SiloSpray,
  Sorter,
  sorterBase,
  sorterCells,
  Tap,
  Warehouse,
  Well,
  type Coord,
} from '../building.ts'
import { SENSOR_CELL_SKUS } from '../ids.ts'
import { isTileSku, skuItem, tileOfSku } from '../item.ts'
import { edgeKey, incident, vertexKey, vertsOf, type Edge, type Vertex } from '../pipe.ts'
import { bare, isFenceSite, isPlot } from '../plot.ts'
import {
  hangarSiteOk,
  landfillSiteOk,
  pavingSiteOk,
  placeSolidOk,
  pondSiteOk,
  siloSiteOk,
  sorterSiteOk,
  squareSiteOk,
  tallSiteOk,
  warehouseSiteOk,
  wideSiteOk,
} from '../prompt.ts'
import { hitsCell, isSensor, makeSensor, skuKind, type Sensor } from '../sensor.ts'
import { stripPadStops, stripStops } from '../feature-vehicles/vehicle.ts'
import { rebuild } from '../feature-enclosure/enclosure.ts'
import type { World } from '../world.ts'

function deleteSensorAt(w: World, at: Coord, c: Sensor): void {
  if (c.kind === 'traffic-light') {
    stripStops(w, s => s.kind === 'wait' && s.at.col === at.col && s.at.row === at.row)
  }
  w.dropWires(wire => hitsCell(wire.from, at) || hitsCell(wire.to, at))
  if (c.kind === 'water-system') w.waterSystems.splice(w.waterSystems.indexOf(c), 1)
  w.setCell(at, bare('soft', 0))
  if (c.kind === 'water-system') w.dirtyNets()
  w.ping()
}

export function pruneVert(w: World, e: Edge | Vertex): void {
  const verts = 'axis' in e ? vertsOf(e) : [e]
  verts.forEach(v => {
    const keep = incident(v).some(x => w.segments.has(edgeKey(x))) || w.sprinklers.has(vertexKey(v))
    if (!keep) w.netVerts.delete(vertexKey(v))
  })
}

export function deleteBuildingBody(w: World, at: Coord): void {
  if (w.act.place.kind !== 'delete') return
  if (!inWorld(at, w.owned)) return
  const c = w.cell(at)
  if (isSensor(c) && c.fenceable && w.hasFence(at)) {
    deleteSensorAt(w, at, c)
    return
  }
  if (w.hasFence(at)) {
    w.fences.delete(`${at.col},${at.row}`)
    rebuild(w)
    w.ping()
    return
  }
  if (c.kind === 'pump') {
    if (c.form === 'starter') return
    occupiedCells(c.base, w.owned).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    w.pumps.splice(w.pumps.indexOf(c), 1)
    w.dirtyNets()
    w.ping()
    return
  }
  if (c.kind === 'tap') {
    w.setCell(at, bare('soft', 0))
    w.taps.splice(w.taps.indexOf(c), 1)
    w.dirtyNets()
    w.ping()
    return
  }
  if (c.kind === 'well') {
    w.setCell(at, bare('soft', 0))
    w.wells.splice(w.wells.indexOf(c), 1)
    w.dirtyNets()
    w.ping()
    return
  }
  if (c.kind === 'chest') {
    stripPadStops(w, c)
    w.dropWires(wire => hitsCell(wire.from, at) || hitsCell(wire.to, at))
    c.slots.forEach(s => {
      if (s.kind === 'hold') w.drops.push({ at: { ...at }, item: s.item })
    })
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'compost-box') {
    stripPadStops(w, c)
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'refuel') {
    stripPadStops(w, c)
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'sorter') {
    stripPadStops(w, c)
    if (c.held !== 'none') w.drops.push({ at: { ...at }, item: c.held })
    sorterCells(c.base).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    w.ping()
    return
  }
  if (c.kind === 'mill' || c.kind === 'infuser') {
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => {
      w.dropWires(wire => hitsCell(wire.from, p) || hitsCell(wire.to, p))
      w.setCell(p, bare('soft', 0))
    })
    w.ping()
    return
  }
  if (c.kind === 'jam') {
    stripPadStops(w, c)
    w.dropWires(wire => hitsCell(wire.from, at) || hitsCell(wire.to, at))
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'still') {
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => {
      w.dropWires(wire => hitsCell(wire.from, p) || hitsCell(wire.to, p))
      w.setCell(p, bare('soft', 0))
    })
    w.stills.splice(w.stills.indexOf(c), 1)
    w.dirtyNets()
    w.ping()
    return
  }
  if (c.kind === 'furnace') {
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => {
      w.dropWires(wire => hitsCell(wire.from, p) || hitsCell(wire.to, p))
      w.setCell(p, bare('soft', 0))
    })
    w.ping()
    return
  }
  if (c.kind === 'weather-station') {
    occupiedCells(c.base, w.owned).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    w.ping()
    return
  }
  if (c.kind === 'station') {
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => {
      w.dropWires(wire => hitsCell(wire.from, p) || hitsCell(wire.to, p))
      w.setCell(p, bare('soft', 0))
    })
    w.ping()
    return
  }
  if (c.kind === 'barrel') {
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'beehive') {
    w.prizeHives += 1
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'chicken-coop') {
    if (c.animals.length > 0) return
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => w.setCell(p, bare('soft', 0)))
    rebuild(w)
    w.ping()
    return
  }
  if (c.kind === 'freezer') {
    stripPadStops(w, c)
    w.dropWires(wire => hitsCell(wire.from, at) || hitsCell(wire.to, at))
    c.slots.forEach(s => {
      if (s.kind === 'hold') w.drops.push({ at: { ...at }, item: s.item })
    })
    if (c.large) w.prizeFreezers += 1
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (c.kind === 'hangar') {
    const origin = { col: c.base.col, row: c.base.row }
    if (w.hangarStores(origin)) return
    occupiedCells(c.base, w.owned).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    w.hangars.splice(w.hangars.indexOf(c), 1)
    w.ping()
    return
  }
  if (c.kind === 'warehouse') {
    if (c === w.warehouse) return
    stripPadStops(w, c)
    occupiedCells(c.base, w.owned).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    w.warehouses.splice(w.warehouses.indexOf(c), 1)
    w.prizeWarehouses += 1
    w.ping()
    return
  }
  if (c.kind === 'silo-seed' || c.kind === 'silo-spray' || c.kind === 'silo-produce') {
    occupiedCells(c.base, w.owned).forEach(p => {
      w.setCell(p, bare('soft', 0))
    })
    if (c.kind === 'silo-seed') w.seedSilos.splice(w.seedSilos.indexOf(c), 1)
    else if (c.kind === 'silo-spray') w.spraySilos.splice(w.spraySilos.indexOf(c), 1)
    else w.produceSilos.splice(w.produceSilos.indexOf(c), 1)
    w.ping()
    return
  }
  if (isSensor(c)) {
    deleteSensorAt(w, at, c)
    return
  }
  if (c.kind === 'grinder') {
    stripPadStops(w, c)
    w.dropWires(wire => hitsCell(wire.from, at) || hitsCell(wire.to, at))
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (!isPlot(c)) return
  if (w.pavingAt(at) === 'none') return
  w.paving.delete(`${at.col},${at.row}`)
  w.bumpGround()
  w.ping()
}

export function confirmPlace(w: World, at: Coord): void {
  if (!inWorld(at, w.owned)) return
  const { place } = w.act
  const was = w.cell(at)
  build(w, at)
  if ('turn' in place && place.turn !== 0 && w.cell(at) !== was) w.turns.set(`${at.col},${at.row}`, place.turn)
}

function build(w: World, at: Coord): void {
  if (w.act.place.kind === 'delete') {
    deleteBuildingBody(w, at)
    return
  }
  if (w.act.place.kind !== 'sku') return
  if (
    w.act.place.id === 'buy-pipe' ||
    w.act.place.id === 'buy-valve' ||
    w.act.place.id === 'buy-sprinkler' ||
    w.act.place.id === 'buy-sprinkler-vert' ||
    w.act.place.id === 'buy-sprinkler-large'
  ) {
    return
  }
  const price = w.skuPrice(w.act.place.id)
  if (w.money < price) return
  if (isTileSku(w.act.place.id)) {
    if (!inWorld(at, w.owned)) return
    const site = w.cell(at)
    if (!pavingSiteOk(w, at, [])) return
    if (site.kind === 'untilled' && site.cover.kind === 'grass') {
      w.setCell(at, { kind: 'untilled', ground: site.ground, hardness: site.hardness, cover: { kind: 'bare' } })
    }
    w.money -= price
    w.paving.set(`${at.col},${at.row}`, tileOfSku(w.act.place.id))
    w.bumpGround()
    w.ping()
    return
  }
  if (w.act.place.id === 'buy-dig-pond') {
    if (!pondSiteOk(w, at)) return
    w.money -= price
    w.setCell(at, { kind: 'pond' })
    w.ping()
    return
  }
  if (w.act.place.id === 'buy-landfill') {
    if (!landfillSiteOk(w, at)) return
    w.money -= price
    w.setCell(at, bare('soft', 0))
    w.ping()
    return
  }
  if (w.act.place.id === 'buy-fence') {
    if (!inWorld(at, w.owned)) return
    if (!isFenceSite(w.cell(at))) return
    if (w.hasFence(at)) return
    w.money -= price
    w.fences.add(`${at.col},${at.row}`)
    rebuild(w)
    w.ping()
    return
  }
  if (w.act.place.id === 'buy-furnace') {
    if (!tallSiteOk(w, at)) return
    w.money -= price
    const furnace = new Furnace({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 2 })
    w.setCell(at, furnace)
    w.setCell({ col: at.col, row: at.row + 1 }, furnace)
    w.act.place = { kind: 'none' }
    w.ping()
    return
  }
  if (
    w.act.place.id === 'buy-pumpjack' ||
    w.act.place.id === 'buy-still' ||
    w.act.place.id === 'buy-research-station'
  ) {
    if (!wideSiteOk(w, at)) return
    w.money -= price
    const base = { shape: 'rect' as const, col: at.col, row: at.row, w: 2, h: 1 }
    if (w.act.place.id === 'buy-research-station') {
      const station = new ResearchStation(base)
      w.setCell(at, station)
      w.setCell({ col: at.col + 1, row: at.row }, station)
    } else if (w.act.place.id === 'buy-still') {
      const still = new PotStill(base)
      w.stills.push(still)
      w.setCell(at, still)
      w.setCell({ col: at.col + 1, row: at.row }, still)
      w.dirtyNets()
    } else {
      const made = new Pump(base, 'jack')
      w.pumps.push(made)
      w.setCell(at, made)
      w.setCell({ col: at.col + 1, row: at.row }, made)
      w.dirtyNets()
    }
    w.act.place = { kind: 'none' }
    w.ping()
    return
  }
  if (
    w.act.place.id === 'buy-chest' ||
    w.act.place.id === 'buy-grinder' ||
    w.act.place.id === 'buy-compost-box' ||
    w.act.place.id === 'buy-tap' ||
    w.act.place.id === 'buy-well' ||
    w.act.place.id === 'buy-mill' ||
    w.act.place.id === 'buy-infuser' ||
    w.act.place.id === 'buy-warehouse' ||
    w.act.place.id === 'buy-necronomicon' ||
    w.act.place.id === 'buy-sorter' ||
    w.act.place.id === 'buy-jam' ||
    w.act.place.id === 'buy-barrel' ||
    w.act.place.id === 'buy-freezer' ||
    w.act.place.id === 'buy-freezer-large' ||
    w.act.place.id === 'buy-beehive' ||
    w.act.place.id === 'buy-chicken-coop' ||
    w.act.place.id === 'buy-hangar' ||
    w.act.place.id === 'buy-refuel' ||
    w.act.place.id === 'buy-silo-seed' ||
    w.act.place.id === 'buy-silo-spray' ||
    w.act.place.id === 'buy-silo-produce' ||
    (SENSOR_CELL_SKUS as readonly string[]).includes(w.act.place.id)
  ) {
    if (w.act.place.id === 'buy-hangar') {
      if (!hangarSiteOk(w, at)) return
      w.money -= price
      const base = { shape: 'rect' as const, col: at.col, row: at.row, w: HANGAR_W, h: HANGAR_H }
      const made = new Hangar(base)
      w.hangars.push(made)
      for (let row = 0; row < HANGAR_H; row++) {
        for (let col = 0; col < HANGAR_W; col++) {
          w.setCell({ col: at.col + col, row: at.row + row }, made)
        }
      }
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (w.act.place.id === 'buy-sorter') {
      const facing = w.act.place.facing
      if (!sorterSiteOk(w, at, facing)) return
      w.money -= price
      const made = new Sorter(sorterBase(at, facing), facing)
      sorterCells(made.base).forEach(p => w.setCell(p, made))
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (w.act.place.id === 'buy-necronomicon') {
      if (w.necronomicon !== 'none') return
      if (!squareSiteOk(w, at)) return
      w.prizeBooks -= 1
      const made = new Necronomicon({ shape: 'rect', col: at.col, row: at.row, w: NECRO_W, h: NECRO_H })
      occupiedCells(made.base, w.owned).forEach(p => w.setCell(p, made))
      w.necronomicon = made
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (w.act.place.id === 'buy-chicken-coop') {
      if (!squareSiteOk(w, at) || houseSite(w, at) !== 'ok') return
      w.money -= price
      const made = new ChickenCoop({ shape: 'rect', col: at.col, row: at.row, w: 2, h: 2 })
      occupiedCells(made.base, w.owned).forEach(p => w.setCell(p, made))
      rebuild(w)
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (w.act.place.id === 'buy-mill' || w.act.place.id === 'buy-infuser') {
      if (!squareSiteOk(w, at)) return
      w.money -= price
      const made =
        w.act.place.id === 'buy-mill'
          ? new Mill({ shape: 'rect', col: at.col, row: at.row, w: MILL_W, h: MILL_H })
          : new Infuser({ shape: 'rect', col: at.col, row: at.row, w: MILL_W, h: MILL_H })
      occupiedCells(made.base, w.owned).forEach(p => w.setCell(p, made))
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (w.act.place.id === 'buy-warehouse') {
      if (!warehouseSiteOk(w, at)) return
      w.money -= price
      w.prizeWarehouses -= 1
      const made = new Warehouse({ shape: 'rect', col: at.col, row: at.row, w: WAREHOUSE_W, h: WAREHOUSE_H })
      w.warehouses.push(made)
      occupiedCells(made.base, w.owned).forEach(p => w.setCell(p, made))
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    if (
      w.act.place.id === 'buy-silo-seed' ||
      w.act.place.id === 'buy-silo-spray' ||
      w.act.place.id === 'buy-silo-produce'
    ) {
      if (!siloSiteOk(w, at)) return
      w.money -= price
      const base = { shape: 'rect' as const, col: at.col, row: at.row, w: SILO_W, h: SILO_H }
      const sku = w.act.place.id
      const made =
        sku === 'buy-silo-seed' ? new SiloSeed(base) : sku === 'buy-silo-spray' ? new SiloSpray(base) : new SiloProduce(base)
      if (made.kind === 'silo-seed') w.seedSilos.push(made)
      else if (made.kind === 'silo-spray') w.spraySilos.push(made)
      else w.produceSilos.push(made)
      for (let row = 0; row < SILO_H; row++) {
        for (let col = 0; col < SILO_W; col++) {
          w.setCell({ col: at.col + col, row: at.row + row }, made)
        }
      }
      w.act.place = { kind: 'none' }
      w.ping()
      return
    }
    const kind = skuKind(w.act.place.id)
    if (kind !== undefined) {
      if (!placeSolidOk(w, at)) return
      const base = { shape: 'rect' as const, col: at.col, row: at.row, w: 1, h: 1 }
      const made = makeSensor(kind, base)
      if (w.hasFence(at) && !made.fenceable) return
      w.money -= price
      w.setCell(at, made)
      if (made.kind === 'water-system') {
        w.waterSystems.push(made)
        w.dirtyNets()
      }
      w.ping()
      return
    }
    if (!placeSolidOk(w, at)) return
    if (w.act.place.id === 'buy-beehive' && !hiveRoom(w, at)) return
    w.money -= price
    const base = { shape: 'rect' as const, col: at.col, row: at.row, w: 1, h: 1 }
    if (w.act.place.id === 'buy-chest') w.setCell(at, new Chest(base))
    else if (w.act.place.id === 'buy-grinder') w.setCell(at, new Grinder(base))
    else if (w.act.place.id === 'buy-compost-box') w.setCell(at, new CompostBox(base))
    else if (w.act.place.id === 'buy-refuel') w.setCell(at, new Refuel(base))
    else if (w.act.place.id === 'buy-jam') w.setCell(at, new JamMachine(base))
    else if (w.act.place.id === 'buy-barrel') w.setCell(at, new Barrel(base))
    else if (w.act.place.id === 'buy-freezer') w.setCell(at, new Freezer(base))
    else if (w.act.place.id === 'buy-freezer-large') {
      w.prizeFreezers -= 1
      w.setCell(at, new Freezer(base, FREEZER_LARGE_SLOTS))
    } else if (w.act.place.id === 'buy-beehive') {
      w.prizeHives -= 1
      w.setCell(at, new Beehive(base))
    } else if (w.act.place.id === 'buy-well') {
      const well = new Well(base)
      w.wells.push(well)
      w.setCell(at, well)
      w.dirtyNets()
    } else {
      const tap = new Tap(base)
      w.taps.push(tap)
      w.setCell(at, tap)
      w.dirtyNets()
    }
    w.act.place = { kind: 'none' }
    w.ping()
    return
  }
  if (!inWorld(at, w.owned) || !isPlot(w.cell(at))) return
  const made = skuItem(w.act.place.id)
  if (
    made.kind === 'pumpjack' ||
    made.kind === 'seeds' ||
    made.kind === 'chest' ||
    made.kind === 'grinder' ||
    made.kind === 'compost-box' ||
    made.kind === 'refuel' ||
    made.kind === 'well' ||
    made.kind === 'valve' ||
    made.kind === 'tap' ||
    made.kind === 'pipe' ||
    made.kind === 'sprinkler' ||
    made.kind === 'sprinkler-vert' ||
    made.kind === 'sprinkler-large' ||
    made.kind === 'delete' ||
    made.kind === 'tile' ||
    made.kind === 'dig-pond' ||
    made.kind === 'landfill' ||
    made.kind === 'fence' ||
    made.kind === 'mill' ||
    made.kind === 'jam-machine' ||
    made.kind === 'still' ||
    made.kind === 'furnace' ||
    made.kind === 'weather-station' ||
    made.kind === 'station' ||
    made.kind === 'infuser' ||
    made.kind === 'necronomicon' ||
    made.kind === 'sorter' ||
    made.kind === 'barrel' ||
    made.kind === 'freezer' ||
    made.kind === 'beehive' ||
    made.kind === 'chicken-coop' ||
    made.kind === 'hangar' ||
    made.kind === 'silo-seed' ||
    made.kind === 'silo-spray' ||
    made.kind === 'silo-produce' ||
    made.kind === 'warehouse' ||
    made.kind === 'sugar' ||
    made.kind === 'lever' ||
    made.kind === 'button' ||
    made.kind === 'lamp' ||
    made.kind === 'or' ||
    made.kind === 'and' ||
    made.kind === 'logic' ||
    made.kind === 'not' ||
    made.kind === 'pulser' ||
    made.kind === 'counter' ||
    made.kind === 'sensor-water' ||
    made.kind === 'sensor-fert' ||
    made.kind === 'sensor-harvest' ||
    made.kind === 'sensor-day' ||
    made.kind === 'sensor-variety' ||
    made.kind === 'sensor-weather' ||
    made.kind === 'water-system' ||
    made.kind === 'vehicle-detector' ||
    made.kind === 'traffic-light' ||
    made.kind === 'dispatch' ||
    made.kind === 'water' ||
    made.kind === 'fuel'
  ) {
    return
  }
  w.money -= price
  w.drops.push({ at: { ...at }, item: made })
  w.act.place = { kind: 'none' }
  w.ping()
}
