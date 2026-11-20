import { m } from '../../paraglide/messages.js'
import '../defs/math.ts'
import { Store, inFade, inWorld, occupiedCells, type Barrel, type Necronomicon } from './building.ts'
import { vehiclesOnRoute } from './feature-vehicles/vehicle.ts'
import {
  NOT_OWNED,
  compostLine,
  cropLabel,
  furnaceLook,
  refuelLook,
  grindLook,
  infuserLook,
  stationLook,
  jamLook,
  millLook,
  sensorName,
  sorterLook,
  stillLook,
  treeLine,
  type PromptHit,
} from './prompt.ts'
import { onCell } from './drop.ts'
import { cropVariety } from '../defs/crops.ts'
import { caskName, heldText, MUSHROOM_NAME, skuLabel, toolName, type Gauge, type Hand } from './item.ts'
import { corners, incident } from './pipe.ts'
import type { Cell } from './plot.ts'
import { barrelMature, barrelNeed, barrelProduct, caskAgeMul, caskAgeTop, feedNamed, feedUnits, meanQuality } from './feature-machines/machine.ts'
import { BARREL_AGE, FURNACE_HASTE } from '../defs/items.ts'
import { DAY_SECONDS } from './clock.ts'
import { isSensor } from './sensor.ts'
import { hiveLook } from './feature-bees/bees.ts'
import { houseLook } from './feature-animals/names.ts'
import { pageStates } from './feature-necronomicon/necronomicon.ts'
import type { Stats } from './modifiers.ts'
import { fertBand, waterBand, type Band, type Soil } from './soil.ts'
import { CASK_OF, type TileId } from './ids.ts'
import type { World } from './world.ts'

const FERT_WORD: { readonly [K in Band]: () => string } = {
  green: m.prompt_fert_fed,
  orange: m.prompt_fert_mediocre,
  red: m.prompt_fert_starving,
}

const TILE_LABEL: { readonly [K in TileId]: () => string } = {
  asphalt: () => m.names_tile_asphalt(),
  paved: m.names_tile_paved,
  brick: m.names_tile_brick,
  cobble: m.names_tile_cobble,
  rustic: m.names_tile_rustic,
}

export function lookText(world: World, hit: PromptHit | undefined, plantStats: boolean): string {
  const seat = world.seats[world.local]
  const place = seat.place
  const hand = seat.hand
  if (place.kind === 'delete') return world.promptHit(hit).text
  if (
    hit !== undefined &&
    (hit.kind === 'valve' ||
      hit.kind === 'sprinkler-hud' ||
      hit.kind === 'port' ||
      hit.kind === 'delete-wire' ||
      hit.kind === 'water-hud' ||
      hit.kind === 'harvest-hud' ||
      hit.kind === 'counter-hud' ||
      hit.kind === 'day-hud' ||
      hit.kind === 'logic-hud' ||
      hit.kind === 'variety-hud' ||
      hit.kind === 'weather-hud' ||
      hit.kind === 'pressure-hud' ||
      hit.kind === 'dispatch-hud')
  ) {
    return world.promptHit(hit).text
  }
  if (place.kind === 'wire') return world.promptHit(hit).text
  if (
    place.kind === 'sku' &&
    (place.id === 'buy-pipe' ||
      place.id === 'buy-valve' ||
      place.id === 'buy-sprinkler' ||
      place.id === 'buy-sprinkler-vert' ||
      place.id === 'buy-sprinkler-large')
  ) {
    return world.promptHit(hit).text
  }
  const at = hit !== undefined && hit.kind === 'cell' ? hit.at : undefined
  if (at !== undefined) {
    const face = world.faces().find(f => f.at.col === at.col && f.at.row === at.row)
    if (face !== undefined) {
      if (world.money < face.price) return m.prompt_cannot_afford()
      return m.prompt_expand({ price: face.price })
    }
  }
  if (at === undefined) {
    if (place.kind === 'sku') return m.prompt_place({ name: skuLabel(place.id) })
    return m.prompt_emdash()
  }
  if (!inWorld(at, world.owned)) {
    if (inFade(at, world.owned)) return NOT_OWNED
    if (place.kind === 'sku') {
      return m.prompt_place({ name: skuLabel(place.id) })
    }
    return m.prompt_emdash()
  }
  const cell = world.cell(at)
  const lines: string[] = []
  const parked = world.parkedAt(at)
  if (cell.kind === 'hangar') lines.push(m.names_building_hangar())
  else if (parked !== undefined) lines.push(parked.kind === 'tractor' ? m.names_vehicle_tractor() : m.names_vehicle_quad())
  else if (cell.kind === 'silo-seed') lines.push(m.names_building_silo_seed())
  else if (cell.kind === 'silo-spray') lines.push(m.names_building_silo_spray())
  else if (cell.kind === 'silo-produce') lines.push(m.names_building_silo_produce())
  else if (cell.kind === 'house') lines.push(m.names_building_house())
  else if (cell.kind === 'warehouse') lines.push(m.names_building_warehouse())
  else if (cell.kind === 'postbox') lines.push(m.names_building_postbox())
  else if (cell.kind === 'pump') lines.push(m.names_building_pump())
  else if (cell.kind === 'tap') lines.push(m.names_building_tap())
  else if (cell.kind === 'well') lines.push(m.names_building_well())
  else if (cell.kind === 'rock') lines.push(m.names_building_rock())
  else if (cell.kind === 'seed-silo') lines.push(m.names_building_seed_silo())
  else if (cell.kind === 'additive-store') lines.push(m.names_building_additive_store())
  else if (cell.kind === 'chest') lines.push(m.names_building_chest())
  else if (cell.kind === 'freezer') lines.push(m.names_building_freezer())
  else if (cell.kind === 'grinder') lines.push(grindLook(cell, hand))
  else if (cell.kind === 'compost-box') lines.push(compostLine(cell.units, cell.progress))
  else if (cell.kind === 'mill') lines.push(millLook(cell, hand))
  else if (cell.kind === 'still') lines.push(stillLook(cell, hand))
  else if (cell.kind === 'furnace') lines.push(furnaceLook(cell, hand))
  else if (cell.kind === 'refuel') lines.push(refuelLook(cell))
  else if (cell.kind === 'weather-station') lines.push(m.names_building_weather_station())
  else if (cell.kind === 'infuser') lines.push(infuserLook(cell, hand))
  else if (cell.kind === 'station') lines.push(stationLook(cell, hand, crop => world.familiarity[crop]))
  else if (cell.kind === 'necronomicon') lines.push(necronomiconLook(world, cell))
  else if (cell.kind === 'sorter') lines.push(sorterLook(cell))
  else if (cell.kind === 'barrel') lines.push(barrelLine(cell, world.hasSkill('expert-brewer')))
  else if (cell.kind === 'beehive') lines.push(hiveLook(world, at))
  else if (cell.kind === 'chicken-coop') lines.push(...houseLook(cell))
  else if (cell.kind === 'jam') lines.push(jamLook(cell, hand))
  else if (cell.kind === 'tree') lines.push(treeLine(cell))
  else if (cell.kind === 'untilled') {
    const paving = world.pavingAt(at)
    if (cell.cover.kind === 'burrow') lines.push(m.names_ground_burrow())
    else if (cell.cover.kind === 'mushroom') lines.push(MUSHROOM_NAME[cell.cover.id]())
    else if (paving !== 'none') lines.push(TILE_LABEL[paving]())
    else if (cell.ground === 'soft') lines.push(m.names_ground_grass())
    else if (cell.ground === 'hard') lines.push(m.names_ground_hard())
    else lines.push(m.names_ground_very_hard())
  } else if (cell.kind === 'infertile') lines.push(m.names_ground_infertile())
  else if (cell.kind === 'pond') {
    const paving = world.pavingAt(at)
    lines.push(paving === 'none' ? m.names_ground_pond() : TILE_LABEL[paving]())
  }
  else if (cell.kind === 'empty') lines.push(m.names_ground_tilled())
  else if (cell.kind === 'weed') lines.push(m.names_ground_weed())
  else if (cell.kind === 'turf') {
    lines.push(labeled(m.names_ground_grass(), m.prompt_rooting_pct({ n: Math.floor(cell.turf.maturity * 100) })))
  } else if (cell.kind === 'growing') {
    const st = cell.plant.stats(world.modifiers)
    lines.push(m.prompt_growing_variety({ name: cropVariety(cell.plant.crop, cell.plant.named) }))
    if (plantStats) {
      lines.push(m.prompt_happiness({ n: Math.floor(cell.plant.happiness * 100) }))
      lines.push(
        m.prompt_water_stat({
          stored: liters(cell.soil.water),
          mid: liters(cell.soil.mid(st.waterMidMul)),
          word: waterWord(cell.soil, st),
        }),
      )
      lines.push(
        m.prompt_fert_stat({
          n: Math.floor(cell.soil.fertilizer * 100),
          word: FERT_WORD[fertBand(cell.soil.fertilizer, st.fertTolerance, cell.soil.fertMax)](),
        }),
      )
    }
  } else if (cell.kind === 'ripe') {
    lines.push(m.prompt_ripe_variety({ name: cropVariety(cell.plant.crop, cell.plant.named) }))
  } else if (cell.kind === 'rotten') {
    lines.push(m.prompt_rotten({ name: cropLabel(cell.crop), soil: soilLine(cell.soil) }))
  } else if (isSensor(cell)) {
    if (cell.kind === 'water-system') {
      const around = corners(occupiedCells(cell.base, world.owned)).some(v =>
        incident(v).some(e => world.hasPipe(e)),
      )
      if (!around) lines.push(labeled(m.names_sensor_water_system(), m.prompt_no_pipes()))
      else lines.push(labeled(m.names_sensor_water_system(), cell.out === 1 ? m.prompt_on() : m.prompt_off()))
    } else if (cell.kind === 'dispatch') {
      const n = cell.route === 'none' ? 0 : vehiclesOnRoute(world, cell.route)
      lines.push(labeled(m.names_sensor_dispatch(), m.sensors_out_count({ n })))
    } else if (cell.fenceable && world.hasFence(at) && world.fenceEnclosures.get(`${at.col},${at.row}`) === undefined) {
      lines.push(labeled(sensorName(cell.kind), m.prompt_not_enclosed()))
    } else {
      const on =
        cell.kind === 'lever'
          ? cell.on
          : cell.kind === 'lamp' || cell.kind === 'traffic-light'
            ? cell.inn === 1
            : cell.out === 1
      lines.push(labeled(sensorName(cell.kind), on ? m.prompt_on() : m.prompt_off()))
    }
  } else {
    lines.push(labeled(cropLabel(cell.plant.crop), m.prompt_dead()))
  }
  if ('hasted' in cell && cell.hasted) {
    const n = Math.round((world.furnaceMulFor(cell.base) - 1) / FURNACE_HASTE)
    if (n > 0) lines.push(m.prompt_furnace_haste({ n, pct: FURNACE_HASTE * n * 100 }))
  }
  const watch = world.neighbourWatch(at)
  if (watch !== undefined && !watch.ok) {
    const name = cropLabel(watch.crop)
    lines.push(watch.tree ? m.prompt_neighbour_wait_tree({ name }) : m.prompt_neighbour_wait({ name }))
  }
  if (world.hasFence(at)) lines.push(m.names_building_fence())
  const drop = onCell(world.drops, at).at(-1)
  if (drop !== undefined) {
    const held: Hand = { kind: 'hold', item: drop.item }
    lines.push(
      drop.item.kind === 'fruit'
        ? m.hud_line_count({ name: cropVariety(drop.item.crop, drop.item.named), count: drop.item.count })
        : heldText(held, world.modifiers),
    )
  }
  return lines.join('\n')
}

export function cellGauge(cell: Cell): Gauge | undefined {
  if (cell.kind === 'pump' || cell.kind === 'well') {
    return { label: m.hud_content(), value: cell.water.stored, max: cell.water.capacity }
  }
  if (cell instanceof Store) return { label: m.hud_content(), value: cell.used, max: cell.cap }
  return undefined
}

function barrelLine(c: Barrel, brewer: boolean): string {
  const name = m.names_building_barrel()
  if (c.crop === 'none') return labeled(name, m.prompt_empty())
  const need = barrelNeed(c.crop)
  const n = feedUnits(c.feed)
  if (n < need) {
    return labeled(name, m.prompt_n_cap_crop({ n, cap: need, crop: cropVariety(c.crop, feedNamed(c.feed)) }))
  }
  const mature = barrelMature(c.crop)
  if (c.age < mature) return labeled(name, m.prompt_maturing_pct({ n: Math.floor((c.age / mature) * 100) }))
  if (c.crop === 'soybean' || !brewer) {
    return labeled(name, m.prompt_collect({ name: toolName({ kind: 'hold', item: barrelProduct(c.crop, c.feed, c.age) }).toLowerCase() }))
  }
  const quality = meanQuality(c.feed)
  const mul = caskAgeMul(c.age, quality)
  const line = labeled(name, m.prompt_aging_sells({ n: Math.floor(c.age / DAY_SECONDS), mul: Math.visualRound(mul) }))
  const top = m.prompt_aging_max({
    cask: caskName(CASK_OF[c.crop], feedNamed(c.feed)),
    name: cropVariety(c.crop, feedNamed(c.feed)),
    days: Math.round(BARREL_AGE / DAY_SECONDS),
    mul: Math.visualRound(caskAgeTop(quality)),
  })
  return `${line}\n${top}`
}


function soilLine(soil: Soil): string {
  const water = liters(soil.water)
  const n = Math.floor(soil.fertilizer * 100)
  return m.prompt_soil({ water, n })
}

function liters(n: number): string {
  return m.prompt_liters({ n: Math.visualRound(n) })
}

function waterWord(soil: Soil, st: Stats): string {
  const band = waterBand(soil.water, st.waterTolerance, soil.mid(st.waterMidMul))
  const wet = soil.drowning(st.waterMidMul)
  if (band === 'green') return m.prompt_water_happy()
  if (band === 'orange') return wet ? m.prompt_water_too_wet() : m.prompt_water_thirsty()
  return wet ? m.prompt_water_drowning() : m.prompt_water_wilting()
}

function labeled(name: string, detail: string): string {
  return m.prompt_labeled({ name, detail })
}

function necronomiconLook(world: World, book: Necronomicon): string {
  const open = pageStates(world, book)
  if (open.length === 0) return m.names_building_necronomicon()
  const done = open.filter(p => p.done).length
  return labeled(m.names_building_necronomicon(), m.necro_look_pages({ done, open: open.length }))
}
