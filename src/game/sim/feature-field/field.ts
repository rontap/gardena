
import { GRASS_GROW, GRASS_WATER_PER_SEC } from '../../defs/items.ts'
import { EXPERT_TREE_CHANCE, expertTier, jamRotMul } from '../../defs/skills.ts'
import { TREES, TREE_OFF_CHANCE, TREE_RATE_HAPPY, TREE_RATE_OFF, TREE_RATE_ON, TREE_YIELD_DAYS } from '../../defs/trees.ts'
import { needsNeighbour } from '../../defs/varieties.ts'
import { CHUNK, chunkRect, type Coord, type Tree } from '../building.ts'
import { DAY_SECONDS } from '../clock.ts'
import { onCell } from '../drop.ts'
import { statsOf } from '../modifiers.ts'
import { GRASS_VARIANTS, WEED_VARIANTS, Weed, type GrassVariant, type WeedVariant } from '../plant.ts'
import { isPlot, recovers, type Cell } from '../plot.ts'
import {
  fertBand,
  GRASS_CHANCE,
  GRASS_RAMP_START,
  happyBand,
  ramped,
  STUNT,
  waterBand,
  WEED_FERT_PER_SEC,
  WEED_GONE_DAYS,
  WEED_GROW,
  WEED_SPRAYED,
  WEED_WATER_PER_SEC,
} from '../soil.ts'
import { weedMul } from '../weather.ts'
import type { World } from '../world.ts'
import {
  age,
  ageTree,
  doomed,
  extractGain,
  grassCount,
  hasNeighbour,
  mood,
  treeCells,
  upgradeVariety,
} from './field.helpers.ts'

export {
  canChop,
  canExtract,
  canFertilize,
  canGraft,
  canHarvest,
  canMine,
  canPlant,
  canShovel,
  canTend,
  canWater,
  canWeedSpray,
  doChop,
  doExtract,
  doFertilize,
  doGraft,
  doHarvest,
  doMine,
  doPlant,
  doShovel,
  doTend,
  doWater,
  doWeedSpray,
  freshSoil,
  grassCount,
  hasNeighbour,
  mood,
  neighbourReach,
  neighbourWatch,
  plotPick,
  pourTarget,
  treeCells,
  upgradeVariety,
  waterable,
} from './field.helpers.ts'

const TREE_DROP_ROWS = [-1, 0, 1, 2]
const TREE_DROP_COLS = [-1, 0, 1]

export function tickField(w: World, dt: number): void {
  let dirty = false
  for (const [k, at] of w.recover) {
    const c = w.cell(at)
    if (!recovers(c) || c.soil.weedChance >= w.hard.weedChance) {
      w.recover.delete(k)
      continue
    }
    const next = c.soil.weedChance + (0.15 * dt) / DAY_SECONDS
    c.soil.weedChance = next > w.hard.weedChance ? w.hard.weedChance : next
    if (c.soil.weedChance >= w.hard.weedChance) w.recover.delete(k)
  }
  for (const at of w.grow.values()) {
    const c = w.cell(at)
    if (c.kind === 'tree') {
      if (tickTree(w, c, dt)) dirty = true
      continue
    }
    if (c.kind === 'turf') {
      const stage0 = c.turf.stage()
      c.soil.drink(GRASS_WATER_PER_SEC * dt)
      c.turf.maturity += dt / GRASS_GROW
      if (c.turf.maturity >= 1) {
        w.setCell(at, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'grass', variant: c.turf.variant } })
        dirty = true
        continue
      }
      if (c.turf.stage() !== stage0) dirty = true
      continue
    }
    if (c.kind === 'weed') {
      const stage0 = c.weed.stage()
      c.soil.drink(WEED_WATER_PER_SEC * dt)
      c.soil.starve(WEED_FERT_PER_SEC * dt)
      const grown = c.weed.maturity + dt / WEED_GROW
      c.weed.maturity = grown > 1 ? 1 : grown
      if (c.weed.maturity === 1 && !c.weed.spread) {
        outbreak(w, at)
        c.weed.spread = true
        c.weed.readyAt = { kind: 'ready', day: w.clock.day }
      }
      if (c.weed.stage() !== stage0) dirty = true
      continue
    }
    if (c.kind !== 'growing' && c.kind !== 'ripe') continue
    const stage0 = c.plant.stage(c.kind)
    const st = w.statsCached(c.plant.crop, c.plant.named)
    const mood0 = mood(c.soil, st)
    if (c.kind === 'growing') {
      c.soil.drink(st.waterUsePerSec * dt)
      c.soil.starve(st.fertUsePerSec * dt)
      c.soil.weedChance = Math.max(WEED_SPRAYED, c.soil.weedChance - st.weedDropPerSec * dt)
      const water = waterBand(c.soil.water, st.waterTolerance, c.soil.mid(st.waterMidMul))
      const fert = fertBand(c.soil.fertilizer, st.fertTolerance, c.soil.fertMax)
      const q = w.bakeQuality(c.plant)
      const harm = age(w, c.plant, c.soil.drowning(st.waterMidMul), water, fert, dt)
      if (harm.kind === 'hurt' && c.plant.happiness <= 0) {
        w.setCell(at, doomed(harm.by, c.soil, c.plant))
        w.tally.died += 1
        dirty = true
        continue
      }
      const stunt = (water === 'red' ? STUNT : 1) * (fert === 'red' ? STUNT : 1)
      const lonely = needsNeighbour(c.plant.crop, c.plant.named) && !hasNeighbour(w, [at], c.plant.crop)
      const gain = extractGain(dt, c.plant)
      if (!lonely) c.plant.maturity += (dt * stunt) / st.growSeconds + gain * stunt
      if (c.plant.maturity >= 1) {
        c.plant.maturity = 1
        c.plant.boost = 0
        c.plant.freshness = 1
        c.plant.quality = q
        upgradeVariety(w, at, c.plant)
        w.setCell(at, { kind: 'ripe', soil: c.soil, plant: c.plant })
        dirty = true
        continue
      }
    }
    if (c.kind === 'ripe') {
      const bar0Fresh = c.plant.freshness < w.hard.freshFull
      c.plant.freshness -= dt / (st.rotSeconds * jamRotMul(w.skillTier('jam'), c.plant.freshness))
      if (c.plant.freshness <= 0) {
        w.setCell(at, { kind: 'rotten', soil: c.soil, crop: c.plant.crop })
        dirty = true
        continue
      }
      if (c.plant.freshness < w.hard.freshFull !== bar0Fresh) dirty = true
    }
    const now = w.cell(at)
    if (now.kind !== 'growing' && now.kind !== 'ripe') continue
    if (now.plant.stage(now.kind) !== stage0 || mood(now.soil, st) !== mood0) dirty = true
  }
  if (dirty) w.pingFor('field')
}

export function clearRipeWeeds(w: World): void {
  const gone: Coord[] = []
  for (const at of w.tilled.values()) {
    const c = w.cell(at)
    if (c.kind !== 'weed' || c.weed.readyAt.kind !== 'ready') continue
    if (w.clock.day - c.weed.readyAt.day < WEED_GONE_DAYS) continue
    gone.push(at)
  }
  const grass = w.rng.stream('grass')
  gone.forEach(at => {
    const variant = Math.floor(grass.at(at.col, at.row, w.clock.day) * GRASS_VARIANTS) as GrassVariant
    w.setCell(at, { kind: 'untilled', ground: 'soft', hardness: 0, cover: { kind: 'grass', variant } })
  })
}

export function tickTreesSeam(w: World): void {
  for (const at of w.grow.values()) {
    const c = w.cell(at)
    if (c.kind !== 'tree') continue
    if (c.juvenile < 1) continue
    if (needsNeighbour(c.species, c.named) && !hasNeighbour(w, treeCells(c), c.species)) continue
    advanceYield(w, c)
  }
}

export function advanceYield(w: World, t: Tree): void {
  if (t.yield.kind === 'pending') {
    t.yield = { kind: 'on', daysLeft: TREE_YIELD_DAYS }
    return
  }
  if (t.yield.kind === 'on') {
    const left = (t.yield.daysLeft - 1) as 0 | 1
    if (left === 0) {
      t.tended = false
      t.boosted = false
      t.yield = { kind: 'off', chance: -0.25 + t.happiness * 0.1 }
    } else {
      t.yield = { kind: 'on', daysLeft: left }
    }
    return
  }
  const chance =
    t.yield.chance + TREE_OFF_CHANCE[happyBand(t.happiness)] + EXPERT_TREE_CHANCE * expertTier(t.species, id => w.skillTier(id))
  const u = w.rng.stream('tree').at(t.base.col, t.base.row, w.clock.day)
  t.yield = u < chance ? { kind: 'on', daysLeft: TREE_YIELD_DAYS } : { kind: 'off', chance }
}

export function tickTree(w: World, t: Tree, dt: number): boolean {
  const st = w.statsCached(t.species, t.named)
  t.soil.drink(st.waterUsePerSec * dt)
  t.soil.starve(st.fertUsePerSec * dt)
  const water = waterBand(t.soil.water, st.waterTolerance, t.soil.mid(st.waterMidMul))
  const fert = fertBand(t.soil.fertilizer, st.fertTolerance, t.soil.fertMax)
  ageTree(w, t, t.soil.drowning(st.waterMidMul), water, fert, dt)
  if (t.juvenile < 1) {
    t.juvenile += dt / TREES[t.species].juvenileSeconds + extractGain(dt, t)
    if (t.juvenile < 1) return false
    t.juvenile = 1
    t.boost = 0
    if (t.trunk) {
      t.trunk = false
      t.juvenile = 0
      t.boosted = false
      return true
    }
    t.yield = { kind: 'pending' }
    t.fruit = 0
    return true
  }
  if (t.yield.kind === 'pending') return false
  if (needsNeighbour(t.species, t.named) && !hasNeighbour(w, treeCells(t), t.species)) return false
  const ripe = t.fruit >= 1
  const mul = (t.yield.kind === 'on' ? TREE_RATE_ON : TREE_RATE_OFF) + t.happiness * TREE_RATE_HAPPY
  t.fruit += dt / (TREES[t.species].fruitSeconds / mul)
  if (t.fruit < 1) return false
  if (!dropTreeFruit(w, t)) {
    t.fruit = 1
    return !ripe
  }
  t.fruit = 0
  w.tally.harvests += 1
  return true
}

export function treeArea(t: Tree): Coord[] {
  return TREE_DROP_ROWS.flatMap(dr => TREE_DROP_COLS.map(dc => ({ col: t.base.col + dc, row: t.base.row + dr }))).filter(
    p => p.col !== t.base.col || (p.row !== t.base.row && p.row !== t.base.row + 1),
  )
}

export function dropTreeFruit(w: World, t: Tree): boolean {
  const open = treeArea(t).filter(p => w.inWorld(p) && isPlot(w.cell(p)))
  if (open.length === 0) return false
  const fruit = w.rng.stream('fruit')
  const hit = open[Math.floor(fruit.next() * open.length)]
  const sale = statsOf(t.species, t.named, 0, w.modifiers).sale
  w.drops.push({
    at: { ...hit },
    item: {
      kind: 'fruit',
      crop: t.species,
      named: t.named,
      quality: 0,
      count: 1,
      unitSale: sale,
      freshness: 1,
      cut: false,
    },
  })
  return true
}

export function sproutWeeds(w: World): boolean {
  const mul = weedMul(w.weather(w.clock.day))
  if (mul === 0) return false
  let grew = false
  for (const at of w.empty.values()) {
    const c = w.cell(at)
    if (c.kind !== 'empty') continue
    if (w.rng.stream('weed').at(at.col, at.row, w.bigTicks) >= ramped(c.soil.weedChance, w.bigTicks, w.hard.weedStart) * mul) continue
    const variant = Math.floor(w.rng.stream('weed').at(at.col, at.row, w.bigTicks, 1) * WEED_VARIANTS) as WeedVariant
    w.setCell(at, { kind: 'weed', soil: c.soil, weed: new Weed(variant) })
    grew = true
  }
  return grew
}

export function outbreak(w: World, at: Coord): void {
  ;[
    { col: at.col - 1, row: at.row },
    { col: at.col + 1, row: at.row },
    { col: at.col, row: at.row - 1 },
    { col: at.col, row: at.row + 1 },
  ].forEach(n => {
    if (!w.inWorld(n)) return
    const c = w.cell(n)
    if (c.kind !== 'empty') return
    c.soil.weedChance += w.hard.weedNeighbour
    w.track(n, c)
  })
}

export function sproutGrass(w: World): boolean {
  const mul = weedMul(w.weather(w.clock.day))
  if (mul === 0) return false
  const grass = w.rng.stream('grass')
  const ownedCellCount = w.owned.length * CHUNK * CHUNK
  if (!(Math.min(1, ramped(GRASS_CHANCE, w.bigTicks, GRASS_RAMP_START) * ownedCellCount) * mul > grass.at(w.bigTicks))) return false
  if (grassCount(w) >= CHUNK * w.owned.length) {
    const spots = [...w.enclosures.values()]
      .filter(e => e.house !== 'none')
      .flatMap(e => e.interior)
      .flatMap(at => {
        const c = grassSpot(w, at)
        return c === undefined ? [] : [{ at, c }]
      })
    if (spots.length === 0) return false
    const spot = spots[Math.floor(grass.at(w.bigTicks, PEN_GRASS_SALT, 1) * spots.length)]
    growGrass(w, spot.at, spot.c)
    return true
  }
  const per = CHUNK * CHUNK
  for (let i = 0; i < 24; i++) {
    const u = grass.at(w.bigTicks, i, 0)
    let index = Math.floor(u * ownedCellCount)
    if (index >= ownedCellCount) index = ownedCellCount - 1
    const id = w.owned[Math.floor(index / per)]
    const localIx = index % per
    const { col0, row0 } = chunkRect(id)
    const at = { col: col0 + (localIx % CHUNK), row: row0 + Math.floor(localIx / CHUNK) }
    const c = grassSpot(w, at)
    if (c === undefined) continue
    growGrass(w, at, c)
    return true
  }
  return false
}

const PEN_GRASS_SALT = 1000

type Untilled = Extract<Cell, { kind: 'untilled' }>

function grassSpot(w: World, at: Coord): Untilled | undefined {
  const c = w.cell(at)
  const open = c.kind === 'untilled' && c.ground !== 'very-hard' && c.cover.kind === 'bare'
  return open && w.pavingAt(at) === 'none' && onCell(w.drops, at).length === 0 ? c : undefined
}

function growGrass(w: World, at: Coord, c: Untilled): void {
  const variant = Math.floor(w.rng.stream('grass').at(at.col, at.row, w.bigTicks) * GRASS_VARIANTS) as GrassVariant
  w.setCell(at, { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: { kind: 'grass', variant } })
}
