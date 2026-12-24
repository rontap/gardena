import { CHUNK, chunkRect, occupiedCells, type ChunkId, type Coord } from '../building.ts'
import type { Cell } from '../plot.ts'
import type { Contracts } from '../feature-contracts/market.h.ts'
import type { Plant } from '../plant.ts'
import type { Soil } from '../soil.ts'
import { STALL_IDS, type StallGood } from '../stall.ts'
import { GAME_VERSION } from '../version.ts'
import type { World } from '../world.ts'
import type { RouteStop, Trailer, Vehicle } from '../feature-vehicles/vehicle.h.ts'
import { copyStillLoad } from '../feature-machines/machine.ts'
import type {
  Save,
  SaveCell,
  SaveContracts,
  SavePlant,
  SaveSoil,
  SaveStallGood,
  SaveTrailer,
  SaveVehicle,
} from './save.h.ts'

export const SLOT_KEY = 'gardena-save-slot-1'
export const DOWNLOAD_NAME = 'gardena.json'

export type {
  LoadFailReason,
  LoadResult,
  Save,
  SaveCell,
  SaveContracts,
  SaveSkill,
  SavePlant,
  SaveRecap,
  SaveRng,
  SaveSeat,
  SaveSoil,
  SaveStallGood,
  SaveTrailer,
  SaveTurf,
  SaveVehicle,
  SaveWeed,
} from './save.h.ts'

export function dump(world: World): Save {
  return {
    game: 'gardena',
    version: GAME_VERSION,
    rules: world.rules,
    flags: [...world.flags],
    savedAt: new Date().toISOString(),
    rng: { seed: world.rng.seed, fruit: world.rng.consumed('fruit') },
    clock: { day: world.clock.day, t: world.clock.t },
    money: world.money,
    rep: world.contracts.rep,
    repDay: world.contracts.repDay,
    contracts: dumpContracts(world.contracts),
    purchases: world.purchases,
    prizeSlots: world.prizeSlots,
    prizeFreezers: world.prizeFreezers,
    prizeHives: world.prizeHives,
    prizeBooks: world.prizeBooks,
    prizeWarehouses: world.prizeWarehouses,
    tokens: world.tokens,
    points: world.points,
    clearance: world.clearance,
    loanDays: world.loanDays,
    bigTicks: world.bigTicks,
    seats: world.seats.map(s => ({
      playerId: s.playerId,
      name: s.name,
      presence: s.presence,
      view: s.view,
      actor: { x: s.actor.x, y: s.actor.y },
      hand: s.hand,
      inventory: s.inventory.slice(),
    })),
    vehicles: world.vehicles.map(dumpVehicle),
    nextVehicleId: world.nextVehicleId,
    trailers: world.trailers.map(dumpTrailer),
    nextTrailerId: world.nextTrailerId,
    routes: world.routes.map(r => ({
      id: r.id,
      name: r.name,
      stops: r.stops.map(dumpStop),
      deploy: { ...r.deploy },
      end: r.end,
    })),
    nextRouteId: world.nextRouteId,
    done: [...world.done],
    job: world.job,
    family: {
      owned: [...world.family.owned.entries()].map(([id, tier]) => ({ id, tier })),
    },
    stall: Object.fromEntries(STALL_IDS.map(id => [id, dumpStall(world.stall[id])])) as Save['stall'],
    tally: {
      died: world.tally.died,
      harvests: world.tally.harvests,
      research: world.tally.research.slice(),
      contracts: world.tally.contracts.slice(),
    },
    recaps: world.recaps.map(r => ({
      day: r.day,
      money: r.money,
      stipend: r.stipend,
      died: r.died,
      harvests: r.harvests,
      research: r.research.slice(),
      tax: r.tax,
      water: r.water,
      loan: r.loan,
      payback: r.payback,
      loanDays: r.loanDays,
      contracts: r.contracts.slice(),
    })),
    recapUnseen: world.recapUnseen.slice(),
    grandma: world.grandma,
    grandmaUnseen: world.grandmaUnseen.slice(),
    ceo: world.ceo,
    tutorial: world.tutorial,
    delivered: world.delivered,
    familiarity: { ...world.familiarity },
    chunks: world.owned.map(id => {
      const { col0, row0 } = chunkRect(id)
      const cells: SaveCell[][] = []
      for (let row = 0; row < CHUNK; row++) {
        const line: SaveCell[] = []
        for (let col = 0; col < CHUNK; col++) {
          line.push(dumpCell(world.cell({ col: col0 + col, row: row0 + row }), { col: col0 + col, row: row0 + row }, world.owned))
        }
        cells.push(line)
      }
      return { id: { cx: id.cx, cy: id.cy }, cells }
    }),
    segments: [...world.segments.values()],
    sprinklers: [...world.sprinklers.values()],
    wires: world.wires.map(w => ({ from: w.from, to: w.to })),
    valveHold: [...world.valveHold.values()].map(h => ({ e: h.e, level: h.level, hold: h.hold })),
    fences: [...world.fences].map(k => {
      const i = k.indexOf(',')
      return { col: Number(k.slice(0, i)), row: Number(k.slice(i + 1)) }
    }),
    paving: [...world.paving].map(([k, tile]) => {
      const i = k.indexOf(',')
      return { col: Number(k.slice(0, i)), row: Number(k.slice(i + 1)), tile }
    }),
    turns: [...world.turns].map(([k, turn]) => {
      const i = k.indexOf(',')
      return { col: Number(k.slice(0, i)), row: Number(k.slice(i + 1)), turn }
    }),
    drops: world.drops.map(d => ({ at: { col: d.at.col, row: d.at.row }, item: d.item })),
  }
}

export function readSlot(): string | undefined {
  const v = localStorage.getItem(SLOT_KEY)
  if (v === null) return undefined
  return v
}

export function writeSlot(save: Save): void {
  localStorage.setItem(SLOT_KEY, JSON.stringify(save))
}

export function slotExists(): boolean {
  return localStorage.getItem(SLOT_KEY) !== null
}

export function slotStamp(): string | undefined {
  const text = readSlot()
  if (text === undefined) return undefined
  try {
    const rec = JSON.parse(text) as { savedAt: string }
    const t = Date.parse(rec.savedAt)
    if (Number.isNaN(t)) return undefined
    const d = new Date(t)
    const p = (n: number) => (n < 10 ? `0${n}` : String(n))
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  } catch {
    return undefined
  }
}

function dumpStall(g: StallGood): SaveStallGood {
  return {
    sat: g.sat,
    stock: { plain: { ...g.stock.plain }, named: { ...g.stock.named } },
    worth: { plain: { ...g.worth.plain }, named: { ...g.worth.named } },
  }
}

export function originOf(c: Cell, owned: readonly ChunkId[]): Coord | undefined {
  if (c.kind === 'pump' && c.base.shape === 'circle') {
    const cells = occupiedCells(c.base, owned)
    if (cells.length === 0) return undefined
    return cells[0]
  }
  if (
    c.kind === 'house' ||
    c.kind === 'pump' ||
    c.kind === 'tap' ||
    c.kind === 'well' ||
    c.kind === 'rock' ||
    c.kind === 'tree' ||
    c.kind === 'chest' ||
    c.kind === 'grinder' ||
    c.kind === 'compost-box' ||
    c.kind === 'mill' ||
    c.kind === 'jam' ||
    c.kind === 'still' ||
    c.kind === 'furnace' ||
    c.kind === 'refuel' ||
    c.kind === 'infuser' ||
    c.kind === 'necronomicon' ||
    c.kind === 'weather-station' ||
    c.kind === 'station' ||
    c.kind === 'sorter' ||
    c.kind === 'barrel' ||
    c.kind === 'beehive' ||
    c.kind === 'chicken-coop' ||
    c.kind === 'freezer' ||
    c.kind === 'hangar' ||
    c.kind === 'silo-seed' ||
    c.kind === 'silo-spray' ||
    c.kind === 'silo-produce' ||
    c.kind === 'seed-silo' ||
    c.kind === 'additive-store' ||
    c.kind === 'warehouse' ||
    c.kind === 'postbox'
  ) {
    if (c.base.shape === 'rect') return { col: c.base.col, row: c.base.row }
  }
  return undefined
}

function dumpCell(c: Cell, at: Coord, owned: readonly ChunkId[]): SaveCell {
  const origin = originOf(c, owned)
  if (origin !== undefined && (origin.col !== at.col || origin.row !== at.row)) {
    return { kind: 'occ', of: { col: origin.col, row: origin.row } }
  }
  switch (c.kind) {
    case 'untilled':
      return { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: c.cover }
    case 'empty':
      return { kind: 'empty', soil: dumpSoil(c.soil) }
    case 'infertile':
      return { kind: 'infertile' }
    case 'pond':
      return { kind: 'pond' }
    case 'weed':
      return {
        kind: 'weed',
        soil: dumpSoil(c.soil),
        weed: { variant: c.weed.variant, maturity: c.weed.maturity, spread: c.weed.spread, readyAt: c.weed.readyAt },
      }
    case 'turf':
      return { kind: 'turf', soil: dumpSoil(c.soil), turf: { variant: c.turf.variant, maturity: c.turf.maturity } }
    case 'growing':
      return { kind: 'growing', soil: dumpSoil(c.soil), plant: dumpPlant(c.plant) }
    case 'ripe':
      return { kind: 'ripe', soil: dumpSoil(c.soil), plant: dumpPlant(c.plant) }
    case 'dead':
      return { kind: 'dead', soil: dumpSoil(c.soil), plant: dumpPlant(c.plant) }
    case 'rotten':
      return { kind: 'rotten', soil: dumpSoil(c.soil), crop: c.crop }
    case 'house':
      return { kind: 'house', base: c.base }
    case 'pump':
      return { kind: 'pump', form: c.form, base: c.base, stored: c.water.stored }
    case 'tap':
      return { kind: 'tap', base: c.base }
    case 'well':
      return { kind: 'well', base: c.base, stored: c.water.stored }
    case 'rock':
      return { kind: 'rock', base: c.base }
    case 'tree':
      return {
        kind: 'tree',
        species: c.species,
        base: c.base,
        juvenile: c.juvenile,
        fruit: c.fruit,
        yield: c.yield,
        tended: c.tended,
        boost: c.boost,
        boosted: c.boosted,
        trunk: c.trunk,
        named: c.named,
        happiness: c.happiness,
        soil: dumpSoil(c.soil),
      }
    case 'chest':
      return { kind: 'chest', base: c.base, slots: c.slots.slice(), out: c.out, hold: c.hold }
    case 'seed-silo':
      return {
        kind: 'seed-silo',
        base: c.base,
        useDefault: c.useDefault,
        seeds: c.seeds.map(st => ({ ...st })),
        out: c.out,
        hold: c.hold,
      }
    case 'additive-store':
      return {
        kind: 'additive-store',
        base: c.base,
        useDefault: c.useDefault,
        held: c.held.map(h => ({ ...h })),
        sugar: { ...c.sugar },
        out: c.out,
        hold: c.hold,
      }
    case 'grinder':
      return {
        kind: 'grinder',
        base: c.base,
        crop: c.crop,
        named: c.named,
        quality: c.quality,
        units: c.units,
        progress: c.progress,
        n: c.n,
      }
    case 'compost-box':
      return { kind: 'compost-box', base: c.base, units: c.units, progress: c.progress }
    case 'mill':
      return { kind: 'mill', base: c.base, recipe: c.recipe, named: c.named, quality: c.quality, units: c.units, progress: c.progress, inn: c.inn }
    case 'jam':
      return { kind: 'jam', base: c.base, crop: c.crop, named: c.named, quality: c.quality, fruit: c.fruit, sugar: c.sugar, progress: c.progress, inn: c.inn }
    case 'still':
      return { kind: 'still', base: c.base, load: copyStillLoad(c.load), progress: c.progress, n: c.n, inn: c.inn }
    case 'furnace':
      return {
        kind: 'furnace',
        base: c.base,
        recipe: c.recipe,
        quality: c.quality,
        units: c.units,
        progress: c.progress,
        inn: c.inn,
        out: c.out,
        hold: c.hold,
      }
    case 'refuel':
      return { kind: 'refuel', base: c.base, buy: c.buy, store: c.store, units: c.units, progress: c.progress }
    case 'necronomicon':
      return {
        kind: 'necronomicon',
        base: c.base,
        crop: c.crop,
        cropCount: c.cropCount,
        fruit: c.fruit.slice(),
        ash: c.ash,
        gold: c.gold,
        agaric: c.agaric,
        treeFruit: c.treeFruit,
        jam: c.jam,
        alcohol: c.alcohol,
        tool: c.tool,
        ceo: c.ceo,
        supper: c.supper.slice(),
        pages: c.done.slice(),
      }
    case 'weather-station':
      return { kind: 'weather-station', base: c.base }
    case 'infuser':
      return {
        kind: 'infuser',
        base: c.base,
        lock: c.lock,
        quality: c.quality,
        unitSale: c.unitSale,
        units: c.units,
        reagents: { ...c.reagents },
        progress: c.progress,
        inn: c.inn,
      }
    case 'station':
      return {
        kind: 'station',
        base: c.base,
        crop: c.crop,
        named: c.named,
        quality: c.quality,
        units: c.units,
        progress: c.progress,
        inn: c.inn,
      }
    case 'sorter':
      return {
        kind: 'sorter',
        base: c.base,
        facing: c.facing,
        held: c.held === 'none' ? { kind: 'empty' } : { kind: 'hold', item: c.held },
        progress: c.progress,
      }
    case 'barrel':
      return { kind: 'barrel', base: c.base, crop: c.crop, feed: c.feed.map(f => ({ ...f })), age: c.age, n: c.n }
    case 'beehive':
      return { kind: 'beehive', base: c.base, honey: c.honey, swarm: c.swarm }
    case 'chicken-coop':
      return {
        kind: 'chicken-coop',
        base: c.base,
        feed: c.feed,
        water: c.water,
        animals: c.animals.map(a => ({
          kind: a.kind,
          name: a.name,
          life: a.life,
          named: a.named,
          age: a.age,
          happy: a.happy,
          water: a.water,
          food: a.food,
          lay: a.lay,
          x: a.x,
          y: a.y,
          bearing: a.bearing,
          inside: a.inside,
        })),
      }
    case 'freezer':
      return { kind: 'freezer', base: c.base, slots: c.slots.slice(), out: c.out, hold: c.hold }
    case 'hangar':
      return { kind: 'hangar', base: c.base }
    case 'silo-seed':
      return { kind: 'silo-seed', base: c.base, restock: c.restock, seeds: c.seeds.map(st => ({ ...st })) }
    case 'silo-spray':
      return { kind: 'silo-spray', base: c.base, restock: c.restock, held: c.held.map(h => ({ ...h })), sugar: { ...c.sugar } }
    case 'silo-produce':
      return { kind: 'silo-produce', base: c.base, slots: c.slots.slice() }
    case 'warehouse':
      return { kind: 'warehouse', base: c.base }
    case 'postbox':
      return { kind: 'postbox', base: c.base, slots: c.slots.slice() }
    case 'lever':
      return { kind: 'lever', base: c.base, on: c.on, inn: c.inn, prev: c.prev, out: c.out }
    case 'button':
      return { kind: 'button', base: c.base, left: c.left, out: c.out }
    case 'lamp':
      return { kind: 'lamp', base: c.base, inn: c.inn }
    case 'logic':
      return { kind: 'logic', base: c.base, mode: c.mode, out: c.out }
    case 'not':
      return { kind: 'not', base: c.base, out: c.out }
    case 'pulser':
      return { kind: 'pulser', base: c.base, inn: c.inn, prev: c.prev, out: c.out }
    case 'counter':
      return { kind: 'counter', base: c.base, inn: c.inn, n: c.n, count: c.count, out: c.out }
    case 'sensor-water':
      return { kind: 'sensor-water', base: c.base, wilt: c.wilt, over: c.over, out: c.out, hold: c.hold }
    case 'sensor-fert':
      return { kind: 'sensor-fert', base: c.base, out: c.out, hold: c.hold }
    case 'sensor-harvest':
      return { kind: 'sensor-harvest', base: c.base, mode: c.mode, out: c.out, hold: c.hold }
    case 'sensor-day':
      return {
        kind: 'sensor-day',
        base: c.base,
        sunrise: c.sunrise,
        day: c.day,
        sunset: c.sunset,
        twilight: c.twilight,
        out: c.out,
        hold: c.hold,
      }
    case 'sensor-variety':
      return {
        kind: 'sensor-variety',
        base: c.base,
        baseOn: c.baseOn,
        named: c.named,
        out: c.out,
        hold: c.hold,
      }
    case 'sensor-weather':
      return {
        kind: 'sensor-weather',
        base: c.base,
        clear: c.clear,
        rain: c.rain,
        dry: c.dry,
        flood: c.flood,
        drought: c.drought,
        out: c.out,
        hold: c.hold,
      }
    case 'water-system':
      return { kind: 'water-system', base: c.base, out: c.out, hold: c.hold }
    case 'vehicle-detector':
      return {
        kind: 'vehicle-detector',
        base: c.base,
        vehicle: c.vehicle,
        player: c.player,
        item: c.item,
        out: c.out,
        hold: c.hold,
      }
    case 'traffic-light':
      return { kind: 'traffic-light', base: c.base, inn: c.inn, out: c.out, hold: c.hold }
    case 'dispatch':
      return { kind: 'dispatch', base: c.base, inn: c.inn, prev: c.prev, out: c.out, route: c.route, n: c.n }
  }
}

function dumpSoil(s: Soil): SaveSoil {
  return { water: s.water, fertilizer: s.fertilizer, weedChance: s.weedChance }
}

function dumpPlant(p: Plant): SavePlant {
  return {
    crop: p.crop,
    named: p.named,
    quality: p.quality,
    maturity: p.maturity,
    freshness: p.freshness,
    happiness: p.happiness,
    tended: p.tended,
    boost: p.boost,
    boosted: p.boosted,
  }
}

function dumpPose(pose: Vehicle['pose']): SaveVehicle['pose'] {
  return pose.kind === 'stored'
    ? { kind: 'stored', hangar: { col: pose.hangar.col, row: pose.hangar.row } }
    : {
        kind: 'field',
        x: pose.x,
        y: pose.y,
        heading: pose.heading,
        speed: pose.speed,
        driver: pose.driver,
      }
}

function dumpStop(s: RouteStop): RouteStop {
  const at = { col: s.at.col, row: s.at.row }
  if (s.kind === 'load' || s.kind === 'unload') return { kind: s.kind, at, building: { ...s.building }, pick: { ...s.pick } }
  if (s.kind === 'refuel') return { kind: 'refuel', at, building: { ...s.building }, wait: s.wait }
  return { kind: s.kind, at }
}

function dumpVehicle(v: Vehicle): SaveVehicle {
  if (v.kind === 'quad') {
    return { kind: 'quad', id: v.id, fuel: v.fuel, slots: v.slots.slice(), pose: dumpPose(v.pose), route: v.route, cursor: v.cursor, running: v.running, dwell: v.dwell }
  }
  return { kind: 'tractor', id: v.id, fuel: v.fuel, hitch: v.hitch, boom: v.boom, working: v.working, pose: dumpPose(v.pose), route: v.route, cursor: v.cursor, running: v.running, dwell: v.dwell }
}

function dumpTrailer(t: Trailer): SaveTrailer {
  const pose = t.pose.kind === 'stored'
    ? { kind: 'stored' as const, hangar: { col: t.pose.hangar.col, row: t.pose.hangar.row } }
    : { kind: 'attached' as const, vehicle: t.pose.vehicle, heading: t.pose.heading }
  if (t.kind === 'seed') return { kind: 'seed', id: t.id, pose, hopper: t.hopper }
  if (t.kind === 'spray') return { kind: 'spray', id: t.id, pose, hopper: t.hopper }
  return { kind: 'harvest', id: t.id, pose, slots: t.slots.slice() }
}

function dumpContracts(c: Contracts): SaveContracts {
  return {
    active: c.active.map(a => ({
      offer: a.offer,
      dueDay: a.dueDay,
      bins: a.bins.map(b => ({ demand: b.demand, filled: b.filled, infusedFilled: b.infusedFilled })),
    })),
    takenToday: c.takenToday.slice(),
    swappedToday: c.swappedToday,
    history: c.history.slice(),
    book: { ...c.book },
    ceoDay: c.ceoDay,
    expertDay: c.expertDay.slice(),
  }
}

export { parse } from './save.parse.ts'
