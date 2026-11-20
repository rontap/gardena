import { BURROW_MUL } from '../defs/burrow.ts'
import { TEND_WORK } from '../defs/skills.ts'
import { DIG_HARD_SPAN, EXTRACT_WORK, GRAFT_WORK, SPRAY_WORK } from '../defs/items.ts'
import { m } from '../../paraglide/messages.js'
import { DOOR, occupiedCells, warehousePads, type Base, type Coord, type ChunkId, type Pump, type Tap, type Well } from './building.ts'
import { SOURCE, TAP_RATE } from './water.ts'
import { flipLever, pressButton } from './sensor.ts'
import { type Edge } from './pipe.ts'
import { Fruits, is } from '../defs/contracts.ts'
import { countable, mergeInto, mushroomItem, stackable, type Item } from './item.ts'
import { topIndex } from './drop.ts'
import { POND_FILL } from '../defs/pond.ts'
import { isPlot, type Plot } from './plot.ts'
import { HAND_FULL, NEED_EMPTY_HAND } from './prompt.ts'
import * as field from './feature-field/field.ts'
import * as machines from './feature-machines/machines.tick.ts'
import * as vehicles from './feature-vehicles/vehicle.ts'
import * as store from './store.ts'
import { fillable } from './nets.ts'
import { canSacrifice, doSacrifice } from './feature-necronomicon/necronomicon.ts'
import { doHouse, houseJob } from './feature-animals/animals.ts'
import { markTutorial } from './tutorial.ts'
import { findLeg, legLeft, walkSpeed, type Leg } from './walk.ts'
import type { Intent, TaskName, World } from './world.ts'

type FillSource = Pump | Tap | Well | Extract<Plot, { kind: 'pond' }>

function destOrigin(c: { base: Base }, owned: readonly ChunkId[]): Coord {
  if (c.base.shape === 'circle') return occupiedCells(c.base, owned)[0]
  return { col: c.base.col, row: c.base.row }
}

export function dest(i: Intent, world: World): Coord {
  if (i.act === 'fill' || i.act === 'hangar' || i.act === 'silo' || i.act === 'still' || i.act === 'furnace') {
    const c = world.cell(i.at)
    if ('base' in c) return destOrigin(c, world.owned)
    return { ...i.at }
  }
  if (i.act === 'consign') {
    const c = world.cell(i.at)
    if (c.kind === 'warehouse') return { ...warehousePads(c.base)[0] }
    return { ...i.at }
  }
  if (i.act === 'inventory') return { ...DOOR }
  if (i.act === 'toggle') return i.at
  if (i.act === 'vehicle' || i.act === 'embark') {
    const v = world.vehicles.find(x => x.id === i.id)
    if (v !== undefined && v.pose.kind === 'field') {
      return { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) }
    }
    return { col: Number.POSITIVE_INFINITY, row: Number.POSITIVE_INFINITY }
  }
  return i.at
}

export function taskName(world: World, i: Intent): TaskName {
  world.act = world.seats[world.local]
  if (!world.act.actor.inside(dest(i, world))) {
    if (i.act === 'shovel') return m.prompt_move_here_and_dig()
    if (i.act === 'consign') return m.prompt_drop_off()
    return m.prompt_move_here()
  }
  switch (i.act) {
    case 'walk':
      return m.prompt_move_here()
    case 'shovel':
      return m.prompt_dig()
    case 'mine':
      return m.prompt_mine()
    case 'plant':
      return m.prompt_plant_bare()
    case 'water':
      return m.names_face_water()
    case 'fertilize':
      return m.prompt_fertilize()
    case 'compost':
      return m.names_item_compost()
    case 'harvest':
      return m.prompt_harvest()
    case 'fill':
      return m.prompt_fill()
    case 'consign':
      return m.prompt_drop_off()
    case 'pickup':
      return m.prompt_pick_up()
    case 'drop':
      return m.prompt_drop()
    case 'inventory':
      return m.prompt_inventory()
    case 'chest':
      return m.names_building_chest()
    case 'silo':
      return m.names_building_seed_silo()
    case 'additives':
      return m.prompt_additives()
    case 'grind':
      return m.prompt_grind()
    case 'mill':
      return m.names_building_mill()
    case 'still':
      return m.names_building_still()
    case 'furnace':
      return m.names_building_furnace()
    case 'refuel':
      return m.names_building_refuel()
    case 'station':
      return m.names_building_station()
    case 'coop':
      return m.names_building_chicken_coop()
    case 'barrel':
      return m.names_building_barrel()
    case 'jam':
      return m.names_building_jam()
    case 'hangar':
      return m.names_building_hangar()
    case 'vehicle': {
      const v = world.vehicles.find(x => x.id === i.id)
      if (v === undefined) throw new Error('vehicle')
      return v.kind === 'tractor' ? m.names_vehicle_tractor() : m.names_vehicle_quad()
    }
    case 'embark':
      return m.vehicles_embark()
    case 'valve':
      return m.names_building_valve()
    case 'toggle': {
      const c = world.cell(i.at)
      return c.kind === 'button' ? m.prompt_press_bare() : m.prompt_flip_bare()
    }
    case 'tend':
      return m.prompt_tend()
    case 'weed-spray':
      return m.prompt_spray()
    case 'extract':
      return m.prompt_pour_extract()
    case 'chop':
      return m.prompt_chop()
    case 'graft':
      return m.prompt_graft()
    case 'infuse':
      return m.names_building_infuser()
    case 'necronomicon':
      return m.names_building_necronomicon()
  }
}

export function taskProgress(world: World): number {
  world.act = world.seats[world.local]
  const head = world.act.queue[0]
  if (head === undefined) return 0
  if (world.act.workLeft > 0 && world.act.workTotal > 0) return 1 - world.act.workLeft / world.act.workTotal
  if (world.act.filling && world.act.hand.kind === 'hold' && world.act.hand.item.kind === 'container') {
    return world.act.hand.item.liters / world.act.hand.item.capacityLiters
  }
  if (world.act.actor.inside(dest(head, world))) return 1
  const way = world.act.way
  if (way.kind === 'none') return 0
  return 1 - legLeft(world.act.actor, way.pts) / way.length
}

function legTo(world: World, at: Coord): Leg {
  const way = world.act.way
  if (way.kind === 'walk' && way.to.col === at.col && way.to.row === at.row) return way
  const leg = findLeg(world, world.act.actor, at)
  world.act.way = leg
  return leg
}

export function tickQueue(world: World, dt: number): void {
  if (world.act.workLeft > 0) {
    world.act.workLeft -= dt
    if (world.act.workLeft > 0) return
    finishWork(world)
    return
  }
  if (world.act.filling) {
    tickFill(world, dt)
    return
  }
  const next = world.act.queue[0]
  if (next === undefined) return
  if (next.act === 'vehicle' || next.act === 'embark') {
    const v = world.vehicles.find(x => x.id === next.id)
    if (v?.pose.kind !== 'field') {
      shiftHead(world)
      return
    }
  }
  const at = dest(next, world)
  if (!world.act.actor.inside(at)) {
    world.act.actor.follow(legTo(world, at).pts, walkSpeed(world, world.act.actor.cell) * dt)
    return
  }
  begin(world, next)
}

export function begin(world: World, i: Intent): void {
  switch (i.act) {
    case 'walk':
      shiftHead(world)
      return
    case 'shovel':
      if (!field.canShovel(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, shovelTime(world, i.at))
      return
    case 'mine':
      if (!field.canMine(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, mineTime(world, i.at))
      return
    case 'plant':
      if (!field.canPlant(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.5)
      return
    case 'water':
      if (!field.canWater(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'fertilize':
      if (!field.canFertilize(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.6)
      return
    case 'compost':
      if (!machines.canCompost(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'harvest':
      if (!field.canHarvest(world, i.at)) {
        sayHarvestRefused(world, i.at)
        shiftHead(world)
        return
      }
      arm(world, 0.5)
      return
    case 'pickup':
      doPickup(world, i.at)
      shiftHead(world)
      return
    case 'consign':
      store.doConsign(world)
      shiftHead(world)
      return
    case 'fill':
      if (!canFill(world, i.at)) {
        shiftHead(world)
        return
      }
      world.act.filling = true
      return
    case 'drop': {
      const held = world.act.hand
      const bucket = held.kind === 'hold' && held.item.kind === 'container'
      doDrop(world, i.at)
      if (bucket && world.act.hand.kind === 'empty') markTutorial(world, 'placed')
      shiftHead(world)
      return
    }
    case 'inventory':
      world.act.cue = { kind: 'inventory' }
      shiftHead(world)
      return
    case 'silo': {
      const c = world.cell(i.at)
      if (c.kind !== 'seed-silo' && c.kind !== 'silo-seed') {
        shiftHead(world)
        return
      }
      store.depositSilo(world, i.at)
      world.act.cue = { kind: 'silo', at: { ...i.at } }
      world.cue({ kind: 'open', building: c.kind })
      shiftHead(world)
      return
    }
    case 'additives': {
      const c = world.cell(i.at)
      if (c.kind !== 'additive-store' && c.kind !== 'silo-spray') {
        shiftHead(world)
        return
      }
      store.depositAdditives(world, i.at)
      world.act.cue = { kind: 'additives', at: { ...i.at } }
      world.cue({ kind: 'open', building: c.kind })
      shiftHead(world)
      return
    }
    case 'chest': {
      const c = world.cell(i.at)
      if (c.kind !== 'chest' && c.kind !== 'freezer' && c.kind !== 'silo-produce' && c.kind !== 'postbox') {
        shiftHead(world)
        return
      }
      world.act.cue = { kind: 'chest', at: { ...i.at } }
      world.cue({ kind: 'open', building: c.kind })
      shiftHead(world)
      return
    }
    case 'grind':
      if (!machines.canGrind(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'mill':
      if (!machines.canMill(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'still':
      if (!machines.canStill(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'furnace':
      if (!machines.canFurnace(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'refuel':
      if (!machines.canRefuel(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'station': {
      if (world.cell(i.at).kind !== 'station') {
        shiftHead(world)
        return
      }
      if (machines.canStation(world, i.at)) {
        arm(world, 0.4)
        return
      }
      world.act.cue = { kind: 'station', at: { ...i.at } }
      shiftHead(world)
      return
    }
    case 'coop': {
      const c = world.cell(i.at)
      if (c.kind !== 'chicken-coop') {
        shiftHead(world)
        return
      }
      if (houseJob(world, c) !== 'open') {
        arm(world, 0.4)
        return
      }
      world.act.cue = { kind: 'coop', at: { ...i.at } }
      shiftHead(world)
      return
    }
    case 'barrel':
      if (!machines.canBarrel(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'jam':
      if (!machines.canJam(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'hangar': {
      if (world.cell(i.at).kind !== 'hangar') {
        shiftHead(world)
        return
      }
      world.act.cue = { kind: 'hangar', at: { ...i.at } }
      shiftHead(world)
      return
    }
    case 'vehicle': {
      const v = world.vehicles.find(x => x.id === i.id)
      if (v?.pose.kind !== 'field' || v.pose.driver !== 'none') {
        shiftHead(world)
        return
      }
      world.act.cue = { kind: 'vehicle', id: i.id }
      shiftHead(world)
      return
    }
    case 'embark': {
      const v = world.vehicles.find(x => x.id === i.id)
      if (
        v?.pose.kind !== 'field' ||
        v.pose.driver !== 'none' ||
        world.driverVehicle(world.act.id) !== undefined
      ) {
        shiftHead(world)
        return
      }
      const floor = { col: Math.floor(v.pose.x), row: Math.floor(v.pose.y) }
      if (!world.act.actor.inside(floor)) {
        shiftHead(world)
        return
      }
      vehicles.board(world, v)
      shiftHead(world)
      return
    }
    case 'valve':
      arm(world, 0.3 / world.machineMul())
      return
    case 'toggle':
      arm(world, 0)
      return
    case 'tend':
      if (!field.canTend(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, TEND_WORK)
      return
    case 'weed-spray':
      if (!field.canWeedSpray(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, SPRAY_WORK)
      return
    case 'extract':
      if (!field.canExtract(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, EXTRACT_WORK)
      return
    case 'chop':
      if (!field.canChop(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, (world.act.hand as { item: Extract<Item, { kind: 'axe' }> }).item.workSeconds)
      return
    case 'graft':
      if (!field.canGraft(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, GRAFT_WORK)
      return
    case 'infuse':
      if (!machines.canInfuse(world, i.at)) {
        shiftHead(world)
        return
      }
      arm(world, 0.4)
      return
    case 'necronomicon': {
      if (world.cell(i.at).kind !== 'necronomicon') {
        shiftHead(world)
        return
      }
      if (canSacrifice(world, i.at)) {
        arm(world, 0.4)
        return
      }
      world.act.cue = { kind: 'necronomicon', at: { ...i.at } }
      shiftHead(world)
      return
    }
  }
}

// Closing the panel a `chest`, `silo` or `additives` walk-up opened: the sound of that building shutting.
export function cueClose(world: World): void {
  const cue = world.act.cue
  if (cue.kind !== 'chest' && cue.kind !== 'silo' && cue.kind !== 'additives') return
  const c = world.cell(cue.at)
  if (
    c.kind !== 'chest' &&
    c.kind !== 'freezer' &&
    c.kind !== 'silo-produce' &&
    c.kind !== 'postbox' &&
    c.kind !== 'seed-silo' &&
    c.kind !== 'silo-seed' &&
    c.kind !== 'additive-store' &&
    c.kind !== 'silo-spray'
  ) {
    return
  }
  world.cue({ kind: 'close', building: c.kind })
}

export function arm(world: World, seconds: number): void {
  if (seconds <= 0) {
    finishWork(world)
    return
  }
  world.act.workLeft = seconds
  world.act.workTotal = seconds
}

export function shiftHead(world: World): void {
  world.act.queue.shift()
  world.act.workLeft = 0
  world.act.workTotal = 0
  world.act.way = { kind: 'none' }
  world.ping()
}

export function finishWork(world: World): void {
  const i = world.act.queue[0]
  if (i === undefined) return
  if (i.act === 'shovel') {
    field.doShovel(world, i.at)
    world.cue({ kind: 'act', act: 'shovel' })
  }
  if (i.act === 'mine') {
    field.doMine(world, i.at)
    world.cue({ kind: 'act', act: 'mine' })
  }
  if (i.act === 'plant') {
    field.doPlant(world, i.at)
    world.cue({ kind: 'act', act: 'plant' })
  }
  if (i.act === 'water') {
    if (field.doWater(world, i.at)) {
      world.burst('pour', i.at)
      markTutorial(world, 'poured')
    }
    world.cue({ kind: 'act', act: 'water' })
  }
  if (i.act === 'fertilize') {
    if (field.doFertilize(world, i.at)) markTutorial(world, 'fertilized')
    world.cue({ kind: 'act', act: 'fertilize' })
  }
  if (i.act === 'compost') {
    machines.doCompost(world, i.at)
    world.cue({ kind: 'act', act: 'compost' })
  }
  if (i.act === 'harvest') {
    field.doHarvest(world, i.at)
    world.cue({ kind: 'act', act: 'harvest' })
  }
  if (i.act === 'grind') {
    machines.doGrind(world, i.at)
    world.cue({ kind: 'act', act: 'grind' })
  }
  if (i.act === 'mill') {
    machines.doMill(world, i.at)
    world.cue({ kind: 'act', act: 'mill' })
  }
  if (i.act === 'still') {
    machines.doStill(world, i.at)
    world.cue({ kind: 'act', act: 'still' })
  }
  if (i.act === 'furnace') {
    machines.doFurnace(world, i.at)
    world.cue({ kind: 'act', act: 'furnace' })
  }
  if (i.act === 'refuel') {
    machines.doRefuel(world, i.at)
    world.cue({ kind: 'act', act: 'refuel' })
  }
  if (i.act === 'station') {
    machines.doStation(world, i.at)
    world.cue({ kind: 'act', act: 'station' })
  }
  if (i.act === 'coop') {
    doHouse(world, i.at)
    world.cue({ kind: 'act', act: 'coop' })
  }
  if (i.act === 'barrel') {
    machines.doBarrel(world, i.at)
    world.cue({ kind: 'act', act: 'barrel' })
  }
  if (i.act === 'jam') {
    machines.doJam(world, i.at)
    world.cue({ kind: 'act', act: 'jam' })
  }
  if (i.act === 'valve') {
    doValve(world, i.edge)
    world.cue({ kind: 'act', act: 'valve' })
  }
  if (i.act === 'toggle') {
    doToggle(world, i.at)
    world.cue({ kind: 'act', act: 'toggle' })
  }
  if (i.act === 'tend') {
    field.doTend(world, i.at)
    world.burst('tend', i.at)
    world.cue({ kind: 'act', act: 'tend' })
  }
  if (i.act === 'weed-spray') {
    field.doWeedSpray(world, i.at)
    world.burst('pour-green', i.at)
    world.cue({ kind: 'act', act: 'weed-spray' })
  }
  if (i.act === 'extract') {
    field.doExtract(world, i.at)
    world.burst('pour-green', i.at)
    world.cue({ kind: 'act', act: 'extract' })
  }
  if (i.act === 'chop') {
    field.doChop(world, i.at)
    world.cue({ kind: 'act', act: 'chop' })
  }
  if (i.act === 'graft') {
    field.doGraft(world, i.at)
    world.cue({ kind: 'act', act: 'graft' })
  }
  if (i.act === 'infuse') {
    machines.doInfuse(world, i.at)
    world.cue({ kind: 'act', act: 'infuse' })
  }
  if (i.act === 'necronomicon') {
    doSacrifice(world, i.at)
    world.cue({ kind: 'act', act: 'necronomicon' })
  }
  shiftHead(world)
}

export function tickFill(world: World, dt: number): void {
  const head = world.act.queue[0]
  if (head?.act !== 'fill') {
    world.act.filling = false
    shiftHead(world)
    return
  }
  if (world.act.hand.kind !== 'hold' || world.act.hand.item.kind !== 'container') {
    world.act.filling = false
    shiftHead(world)
    return
  }
  const c0 = world.cell(head.at)
  const source: FillSource | undefined =
    c0.kind === 'pump' || c0.kind === 'tap' || c0.kind === 'well' || c0.kind === 'pond' ? c0 : undefined
  if (source === undefined) {
    world.act.filling = false
    shiftHead(world)
    return
  }
  const c = world.act.hand.item
  const miss = c.capacityLiters - c.liters
  if (miss <= 0) {
    world.act.filling = false
      shiftHead(world)
    return
  }
  const add = fillDraw(world, source, dt)
  c.liters = add >= miss ? c.capacityLiters : c.liters + add
  if (c.liters === c.capacityLiters) {
    markTutorial(world, 'filled')
    world.act.filling = false
      shiftHead(world)
  }
}

export function fillDraw(world: World, source: FillSource, dt: number): number {
  if (source.kind === 'pond') return POND_FILL * dt
  if (source.kind === 'tap') {
    const net = world.netOfCell(source.base)
    if (net === undefined) return 0
    const got = world.pullWater(net.sources, TAP_RATE * dt)
    source.drawn += got
    return got
  }
  const got = source.water.take(SOURCE[source.kind].fill * dt)
  if (source.kind === 'pump') world.pumpLiters += got
  return got
}

export function doToggle(world: World, at: Coord): void {
  const c = world.cell(at)
  if (c.kind === 'lever') {
    flipLever(c)

    world.ping()
    return
  }
  if (c.kind === 'button') {
    pressButton(c)

    world.ping()
  }
}

function sayHarvestRefused(world: World, at: Coord): void {
  const c = world.cell(at)
  if (c.kind !== 'ripe' || world.act.hand.kind !== 'hold') return
  const it = world.act.hand.item
  if (is(it)(Fruits[c.plant.crop](c.plant.named))) {
    world.say(HAND_FULL)
    return
  }
  world.say(NEED_EMPTY_HAND)
}

export function doPickup(world: World, at: Coord): void {
  const i = topIndex(world.drops, at)
  if (i < 0) {
    const c = world.cell(at)
    const gained =
      c.kind === 'weed'
        ? { kind: 'weed' as const, count: 1 }
        : c.kind === 'untilled' && c.cover.kind === 'grass'
          ? { kind: 'grass' as const, count: 1 }
          : c.kind === 'untilled' && c.cover.kind === 'mushroom'
            ? mushroomItem(c.cover.id)
            : field.plotPick(c, world.clock.day)
    if (gained === undefined) return
    const held = world.act.hand
    if (held.kind === 'hold') {
      if (!countable(held.item) || !stackable(held.item, gained)) {
        world.say(NEED_EMPTY_HAND)
        return
      }
      if (held.item.count >= world.stackMax(held.item)) {
        world.say(HAND_FULL)
        return
      }
      mergeInto(held.item, gained, 1)
    }
    if (c.kind === 'weed') {
      c.soil.weedChance = world.hard.weedPulled
      world.setCell(at, { kind: 'empty', soil: c.soil })
    } else if (c.kind === 'untilled') {
      world.setCell(at, { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: { kind: 'bare' } })
    } else if (c.kind === 'dead' || c.kind === 'rotten') {
      world.setCell(at, { kind: 'empty', soil: c.soil })
    }
    if (held.kind === 'empty') world.act.hand = { kind: 'hold', item: gained }
      return
  }
  const taken = world.drops[i].item
  if (taken.kind === 'treasure') {
    world.drops.splice(i, 1)
    world.money += taken.coins
    return
  }
  const held = world.act.hand
  if (held.kind === 'hold' && countable(held.item) && countable(taken) && stackable(held.item, taken)) {
    const room = world.stackMax(held.item) - held.item.count
    if (room <= 0) {
      world.say(HAND_FULL)
      return
    }
    const n = taken.count < room ? taken.count : room
    mergeInto(held.item, taken, n)
    if (n === taken.count) world.drops.splice(i, 1)
    else taken.count -= n
      return
  }
  world.drops.splice(i, 1)
  if (held.kind === 'empty') {
    world.act.hand = { kind: 'hold', item: taken }
      return
  }
  world.drops.push({ at: { ...at }, item: held.item })
  world.act.hand = { kind: 'hold', item: taken }
}

export function doDrop(world: World, at: Coord): void {
  if (world.act.hand.kind !== 'hold') return
  if (!isPlot(world.cell(at))) return
  world.drops.push({ at: { ...at }, item: world.act.hand.item })
  world.act.hand = { kind: 'empty' }
  world.cue({ kind: 'act', act: 'drop' })
}

export function canFill(world: World, at: Coord): boolean {
  if (world.act.hand.kind !== 'hold' || world.act.hand.item.kind !== 'container') return false
  return fillable(world, at)
}

export function doValve(world: World, edge: Edge): void {
  world.toggleValve(edge)
}

function shovelTime(world: World, at: Coord): number {
  const s = (world.act.hand as { item: Extract<Item, { kind: 'shovel' }> }).item
  const c = world.cell(at)
  if (c.kind === 'untilled' && c.cover.kind === 'burrow') return s.workSeconds * BURROW_MUL
  if (c.kind !== 'untilled') return s.workSeconds
  return s.workSeconds * (1 + DIG_HARD_SPAN * c.hardness)
}

function mineTime(world: World, at: Coord): number {
  const p = (world.act.hand as { item: Extract<Item, { kind: 'pickaxe' }> }).item
  const c = world.cell(at)
  if (c.kind !== 'rock') return p.workSeconds
  const n = occupiedCells(c.base, world.owned).length
  return n === 1 ? p.workSeconds : p.workSeconds * 2
}
