import { m } from '../../paraglide/messages.js'
import { POND_NEAR, POND_TIERS, pondSizeMul } from '../defs/pond.ts'
import { WEATHER_NAME } from '../defs/weather.ts'
import { occupiedCells, type Coord, type Tree } from './building.ts'
import { DAY_SECONDS } from './clock.ts'
import { isTilled } from './plot.ts'
import { cellKey } from './sensor.ts'
import { BIG_TICK, type Soil } from './soil.ts'
import { pondMul } from './weather.ts'
import type { World } from './world.ts'

export type PondWater = { readonly at: Coord; readonly perDay: number; readonly fillMul: number }

const SHARE = BIG_TICK / DAY_SECONDS

function groups(ponds: ReadonlyMap<string, Coord>): Coord[][] {
  const seen = new Set<string>()
  const made: Coord[][] = []
  ponds.forEach((start, startKey) => {
    if (seen.has(startKey)) return
    seen.add(startKey)
    const group = [start]
    for (const at of group) {
      POND_NEAR.steps.forEach(([dc, dr]) => {
        const next = { col: at.col + dc, row: at.row + dr }
        const k = cellKey(next)
        if (!ponds.has(k) || seen.has(k)) return
        seen.add(k)
        group.push(next)
      })
    }
    made.push(group)
  })
  return made
}

function stronger(a: PondWater, b: PondWater): PondWater {
  return { at: a.at, perDay: Math.max(a.perDay, b.perDay), fillMul: Math.max(a.fillMul, b.fillMul) }
}

function build(world: World): Map<string, PondWater> {
  const reach = new Map<string, PondWater>()
  groups(world.ponds).forEach(group => {
    const mul = pondSizeMul(group.length)
    group.forEach(pond =>
      POND_TIERS.forEach(tier =>
        tier.steps.forEach(([dc, dr]) => {
          const at = { col: pond.col + dc, row: pond.row + dr }
          const k = cellKey(at)
          if (world.ponds.has(k) || !world.inWorld(at)) return
          const next = { at, perDay: tier.perDay * mul, fillMul: tier.fillMul }
          const held = reach.get(k)
          reach.set(k, held === undefined ? next : stronger(held, next))
        }),
      ),
    )
  })
  return reach
}

export function pondReach(world: World): ReadonlyMap<string, PondWater> {
  if (world.pondReach !== undefined) return world.pondReach
  const made = build(world)
  world.pondReach = made
  return made
}

function treeWater(world: World, tree: Tree): PondWater | undefined {
  const reach = pondReach(world)
  return occupiedCells(tree.base, world.owned).reduce<PondWater | undefined>((best, at) => {
    const here = reach.get(cellKey(at))
    if (here === undefined) return best
    return best === undefined ? here : stronger(best, here)
  }, undefined)
}

export function pondWaterOf(world: World, at: Coord): PondWater | undefined {
  const c = world.cell(at)
  if (c.kind === 'tree') return treeWater(world, c)
  const open = c.kind === 'untilled' ? world.pavingAt(at) === 'none' : isTilled(c)
  return open ? pondReach(world).get(cellKey(at)) : undefined
}

function pondDayMul(world: World): number {
  return pondMul(world.weather(world.clock.day))
}

export function pondRate(world: World, water: PondWater): number {
  return water.perDay * pondDayMul(world)
}

export function pondReachTiles(world: World): { at: Coord; perDay: number }[] {
  const tiles: { at: Coord; perDay: number }[] = []
  pondReach(world).forEach(reach => {
    const water = pondWaterOf(world, reach.at)
    if (water !== undefined) tiles.push({ at: reach.at, perDay: pondRate(world, water) })
  })
  return tiles
}

export function pondLine(world: World, water: PondWater): string {
  const weather = world.weather(world.clock.day)
  const n = Math.round(pondRate(world, water) * 100) / 100
  if (pondMul(weather) === 1) return m.hud_pond_water({ n })
  return m.hud_pond_water_reduced({ n, weather: WEATHER_NAME[weather]().toLowerCase() })
}

function pondCap(soil: Soil, water: PondWater): number {
  return soil.waterMid * water.fillMul
}

export function pondFeeding(soil: Soil, water: PondWater | undefined): boolean {
  return water !== undefined && soil.water < pondCap(soil, water)
}

function feed(soil: Soil, water: PondWater, mul: number): boolean {
  if (!pondFeeding(soil, water)) return false
  soil.soak(Math.min(water.perDay * mul * SHARE, pondCap(soil, water) - soil.water))
  return true
}

export function tickPond(world: World): boolean {
  let fed = false
  const mul = pondDayMul(world)
  const trees = new Map<string, { tree: Tree; water: PondWater }>()
  pondReach(world).forEach(water => {
    const c = world.cell(water.at)
    if (c.kind === 'growing' && feed(c.soil, water, mul)) fed = true
    if (c.kind !== 'tree') return
    const k = cellKey(c.base)
    const held = trees.get(k)
    trees.set(k, { tree: c, water: held === undefined ? water : stronger(held.water, water) })
  })
  trees.forEach(({ tree, water }) => {
    if (feed(tree.soil, water, mul)) fed = true
  })
  return fed
}
