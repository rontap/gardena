import { ANIMALS, CALL_TILES, DRINK_SECONDS, FEED_VALUE, HOUSE_PIPE_RATE, NAMED_FEED, OUT_GAP, type AnimalRow } from '../../defs/animals.ts'
import { DAY_SECONDS } from '../clock.ts'
import { HAPPY_MAX } from '../../defs/crops.ts'
import { Animal, BEARINGS, type Anim, type Bearing, type Spot, type Step } from '../animal.ts'
import { frontOfBase, type AnimalHouse, type Coord } from '../building.ts'
import type { Enclosure } from '../feature-enclosure/enclosure.ts'
import { onCell, type Drop } from '../drop.ts'
import { dropSpot } from '../feature-machines/machines.emit.ts'
import type { Item } from '../item.ts'
import { takeCount } from '../feature-machines/machine.ts'
import { netOfCell } from '../nets.ts'
import { isPlot, type Cell } from '../plot.ts'
import type { World } from '../world.ts'

const TURN = 0.045
const STEP_CLEAR = 0.2
const GAP = 0.4
const MATE = 0.9
const BESIDE = 0.8
const RUN_FROM = 1.2
const HOP = 0.1
const SAMPLES = 40
const LAY_SIT = 2.2
const FAR = 1e9

const IDLE: readonly (readonly [Anim, number])[] = [
  ['peck', 30],
  ['scratch', 25],
  ['look', 20],
  ['preen', 10],
  ['sit', 10],
  ['flap', 5],
]

const TIMES: { readonly [K in Anim]: readonly [number, number] } = {
  peck: [0.9, 1.8],
  eat: [0, 0],
  scratch: [1.5, 1.5],
  look: [1.6, 2.4],
  preen: [1.6, 3],
  sit: [3, 7],
  flap: [0.64, 0.64],
}

type Ground = { walk: (col: number, row: number) => boolean; box: { col0: number; row0: number; col1: number; row1: number } }

const key = (col: number, row: number): string => `${col},${row}`
const dist = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)
const add = (a: Spot, b: Spot): Spot => ({ x: a.x + b.x, y: a.y + b.y })
const mul = (v: Spot, k: number): Spot => ({ x: v.x * k, y: v.y * k })
const centre = (at: Coord): Spot => ({ x: at.col + 0.5, y: at.row + 0.5 })
const tileOf = (p: Spot): Coord => ({ col: Math.floor(p.x), row: Math.floor(p.y) })
const arc = (a: Bearing, b: Bearing): number => Math.min((b - a + 8) % 8, (a - b + 8) % 8)

export const turnBearing = (b: Bearing, n: number): Bearing => BEARINGS[(((b + n) % 8) + 8) % 8]
export const unitOf = (b: Bearing): Spot => ({ x: Math.cos((b * Math.PI) / 4), y: Math.sin((b * Math.PI) / 4) })
export const bearingOf = (v: Spot): Bearing => turnBearing(0, Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)))

const namedFeed = (named: boolean): number => (named ? NAMED_FEED : 0)

export function unitFeed(item: Item): number {
  if (item.kind === 'fruit') return FEED_VALUE.fruit + namedFeed(item.named)
  if (item.kind === 'seeds') return (item.crop === 'grass' ? FEED_VALUE.grassSeeds : FEED_VALUE.seeds) + namedFeed(item.named)
  if (item.kind === 'tree-seed') return FEED_VALUE.seeds + namedFeed(item.named)
  if (item.kind === 'grass') return FEED_VALUE.grass
  return 0
}

export function feedCount(item: Item): number {
  if (item.kind === 'fruit' || item.kind === 'seeds' || item.kind === 'grass') return item.count
  return item.kind === 'tree-seed' ? 1 : 0
}

export function houseTakes(h: AnimalHouse, item: Item): number {
  const unit = unitFeed(item)
  if (unit === 0) return 0
  const room = Math.floor((ANIMALS[h.animal].feedStore - h.feed) / unit + 1e-9)
  return Math.max(0, Math.min(feedCount(item), room))
}

export function penOf(w: World, h: AnimalHouse): Enclosure | undefined {
  const ids = w.plotEnclosures.get(key(h.base.col, h.base.row))
  if (ids === undefined) return undefined
  return ids.map(id => w.enclosures.get(id)).find(e => e !== undefined && e.house === h)
}

export function walkableTiles(w: World, pen: Enclosure): Coord[] {
  return pen.interior.filter(at => open(w.cell(at)))
}

export function recommended(w: World, h: AnimalHouse): number {
  const pen = penOf(w, h)
  return pen === undefined ? 0 : Math.floor(walkableTiles(w, pen).length / ANIMALS[h.animal].tilesPer)
}

function open(c: Cell): boolean {
  return isPlot(c) && c.kind !== 'pond'
}

const PEN_GROUND = new WeakMap<Enclosure, Set<string>>()

function groundOf(w: World, pen: Enclosure | undefined): Ground {
  if (pen === undefined) {
    const b = w.bounds()
    return {
      walk: (col, row) => w.inWorld({ col, row }) && !w.hasFence({ col, row }) && open(w.cell({ col, row })),
      box: b,
    }
  }
  let inside = PEN_GROUND.get(pen)
  if (inside === undefined) {
    inside = new Set(pen.interior.map(at => key(at.col, at.row)))
    PEN_GROUND.set(pen, inside)
  }
  const set = inside
  const cols = pen.interior.map(at => at.col)
  const rows = pen.interior.map(at => at.row)
  return {
    walk: (col, row) => set.has(key(col, row)) && open(w.cell({ col, row })),
    box: { col0: Math.min(...cols), row0: Math.min(...rows), col1: Math.max(...cols) + 1, row1: Math.max(...rows) + 1 },
  }
}

function walkable(g: Ground, p: Spot): boolean {
  return g.walk(Math.floor(p.x), Math.floor(p.y))
}

function roomy(g: Ground, p: Spot): boolean {
  return [p, add(p, { x: STEP_CLEAR, y: 0 }), add(p, { x: -STEP_CLEAR, y: 0 }), add(p, { x: 0, y: STEP_CLEAR }), add(p, { x: 0, y: -STEP_CLEAR })].every(q =>
    walkable(g, q),
  )
}

function clear(g: Ground, a: Spot, b: Spot): boolean {
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.1))
  return Array.from({ length: n + 1 }, (_, i) => add(a, mul({ x: b.x - a.x, y: b.y - a.y }, i / n))).every(p => roomy(g, p))
}

function tiles(g: Ground, a: Spot, b: Spot): Spot[] {
  const goal = key(Math.floor(b.x), Math.floor(b.y))
  const nodes = [{ t: tileOf(a), from: -1 }]
  const seen = new Set([key(nodes[0].t.col, nodes[0].t.row)])
  for (let i = 0; i < nodes.length; i++) {
    const { t } = nodes[i]
    if (key(t.col, t.row) === goal) {
      const out: Spot[] = []
      for (let j = i; j > 0; j = nodes[j].from) out.unshift(centre(nodes[j].t))
      return out
    }
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const n = { col: t.col + dc, row: t.row + dr }
        if (seen.has(key(n.col, n.row)) || !g.walk(n.col, n.row) || !g.walk(t.col + dc, t.row) || !g.walk(t.col, t.row + dr)) continue
        seen.add(key(n.col, n.row))
        nodes.push({ t: n, from: i })
      }
  }
  return []
}

function path(g: Ground, a: Spot, b: Spot): Spot[] {
  if (clear(g, a, b)) return [b]
  const pts = [...tiles(g, a, b), b]
  const out: Spot[] = []
  let from = a
  let i = 0
  while (i < pts.length) {
    let j = pts.length - 1
    while (j > i && !clear(g, from, pts[j])) j -= 1
    out.push(pts[j])
    from = pts[j]
    i = j + 1
  }
  return out
}

type Ctx = {
  w: World
  h: AnimalHouse
  row: AnimalRow
  g: Ground
  i: number
  a: Animal
}

function draw(c: Ctx, k: number): number {
  return c.w.rng.stream('animals').at(c.h.base.col, c.h.base.row, c.i, c.w.clock.day, Math.floor(c.w.clock.t * 1000), k)
}

function pick(c: Ctx, k: number, table: readonly (readonly [Anim, number])[]): Anim {
  const r = draw(c, k) * table.reduce((s, [, n]) => s + n, 0)
  let acc = 0
  for (const [v, n] of table) {
    acc += n
    if (r < acc) return v
  }
  return table[table.length - 1][0]
}

function play(c: Ctx, k: number, anim: Anim, dur: number): Step {
  return { kind: 'play', anim, t: 0, dur, side: draw(c, k) < 0.5 ? 1 : -1 }
}

function idle(c: Ctx, k: number): Step {
  const anim = pick(c, k, IDLE)
  const [lo, hi] = TIMES[anim]
  return play(c, k + 1, anim, lo + draw(c, k + 2) * (hi - lo))
}

function free(c: Ctx, p: Spot): boolean {
  return roomy(c.g, p) && c.h.animals.every(m => m === c.a || m.inside || (dist(m.at, p) >= GAP && dist(m.dest, p) >= GAP))
}

function best(c: Ctx, sample: (n: number) => Spot, score: (p: Spot, n: number) => number): Spot {
  const opts = [c.a.at, ...Array.from({ length: SAMPLES }, (_, n) => sample(n)).filter(p => free(c, p))]
  return opts.map((p, n) => ({ p, s: score(p, n) })).reduce((x, y) => (y.s < x.s ? y : x)).p
}

function anywhere(c: Ctx, k: number): (n: number) => Spot {
  const b = c.g.box
  return n => ({ x: b.col0 + draw(c, k + 2 * n) * (b.col1 - b.col0), y: b.row0 + draw(c, k + 2 * n + 1) * (b.row1 - b.row0) })
}

function wanderTo(c: Ctx, flock: boolean): Spot {
  const mates = c.h.animals.filter(m => m !== c.a && !m.inside)
  return best(c, anywhere(c, 100), (p, n) => {
    const d = dist(p, c.a.at)
    if (d < 0.8 || d > c.row.roam) return FAR
    const near = mates.reduce((m, o) => Math.min(m, dist(o.dest, p)), FAR)
    return (flock && mates.length > 0 ? Math.abs(near - MATE) : 0) + draw(c, 300 + n)
  })
}

function besideOf(c: Ctx, at: Spot): Spot {
  return best(c, anywhere(c, 400), p => Math.abs(dist(p, at) - BESIDE) + 0.15 * dist(p, c.a.at))
}

function inTile(c: Ctx, tile: string): Spot {
  const [col, row] = tile.split(',').map(Number)
  return best(
    c,
    n => ({ x: col + 0.25 + draw(c, 500 + 2 * n) * 0.5, y: row + 0.25 + draw(c, 501 + 2 * n) * 0.5 }),
    p => (Math.floor(p.x) === col && Math.floor(p.y) === row ? 0 : FAR),
  )
}

export function doorOf(h: AnimalHouse): Spot {
  return { x: h.base.col + h.base.w / 2, y: h.base.row + h.base.h - 0.1 }
}

export function rampOf(h: AnimalHouse): Spot {
  return { x: h.base.col + h.base.w / 2, y: h.base.row + h.base.h + 0.4 }
}

function entryOf(h: AnimalHouse, g: Ground): Spot {
  const ramp = rampOf(h)
  if (roomy(g, ramp)) return ramp
  const side = frontOfBase(h.base).find(at => g.walk(at.col, at.row))
  return side === undefined ? ramp : centre(side)
}

function fits(value: number, room: number): boolean {
  return value > 0 && value <= room
}

function groundFood(w: World, at: Coord, room: number): Drop | undefined {
  return onCell(w.drops, at).find(d => fits(unitFeed(d.item), room))
}

function cellFeed(c: Cell): number {
  if (c.kind === 'untilled' && c.cover.kind === 'grass') return FEED_VALUE.grass
  if (c.kind === 'ripe') return FEED_VALUE.fruit + namedFeed(c.plant.named)
  if (c.kind === 'weed') return FEED_VALUE.weed
  return 0
}

function edible(w: World, at: Coord, room: number): boolean {
  return groundFood(w, at, room) !== undefined || fits(cellFeed(w.cell(at)), room)
}

function eatTile(w: World, at: Coord, room: number): number {
  const d = groundFood(w, at, room)
  if (d !== undefined) {
    const got = unitFeed(d.item)
    if (takeCount(d.item, 1)) w.drops.splice(w.drops.indexOf(d), 1)
    return got
  }
  const c = w.cell(at)
  const got = cellFeed(c)
  if (!fits(got, room)) return 0
  if (c.kind === 'untilled') w.setCell(at, { kind: 'untilled', ground: c.ground, hardness: c.hardness, cover: { kind: 'bare' } })
  else if (c.kind === 'ripe' || c.kind === 'weed') w.setCell(at, { kind: 'empty', soil: c.soil })
  return got
}

function foodTile(c: Ctx, pen: Enclosure): string | undefined {
  const taken = new Set(c.h.animals.flatMap(m => (m !== c.a && m.goal.kind === 'graze' ? [m.goal.tile] : [])))
  const room = 1 - c.a.food
  const hits = pen.interior.filter(at => !taken.has(key(at.col, at.row)) && c.g.walk(at.col, at.row) && edible(c.w, at, room))
  if (hits.length === 0) return undefined
  const near = hits.reduce((x, y) => (dist(centre(y), c.a.at) < dist(centre(x), c.a.at) ? y : x))
  return key(near.col, near.row)
}

function caller(w: World, a: Animal): Spot | undefined {
  const near = w.seats
    .filter(s => s.presence === 'in' && w.driverVehicle(s.id) === undefined && s.hand.kind === 'hold' && unitFeed(s.hand.item) > 0)
    .map(s => ({ x: s.actor.x, y: s.actor.y }))
    .filter(p => dist(p, a.at) < CALL_TILES)
  return near.length === 0 ? undefined : near.reduce((x, y) => (dist(y, a.at) < dist(x, a.at) ? y : x))
}

function fromStores(h: AnimalHouse, a: Animal, row: AnimalRow): void {
  if (a.water < row.seekWater && h.water > 0) {
    const perLevel = row.dayLiters / (row.waterPerSec * DAY_SECONDS)
    const got = Math.min((1 - a.water) * perLevel, h.water)
    h.water -= got
    a.water += got / perLevel
  }
  if (a.food < row.seekFood && h.feed > 0) {
    const got = Math.min(1 - a.food, h.feed)
    h.feed -= got
    a.food += got
  }
}

function plan(c: Ctx, pen: Enclosure | undefined, twilight: boolean, called: Spot | undefined, flock: boolean): void {
  const { a, h, row, g } = c
  a.dest = a.at
  const goHome = (then: Step[]): Step[] => {
    const entry = entryOf(h, g)
    a.dest = entry
    return [{ kind: 'walk', path: path(g, a.at, entry), run: false }, { kind: 'enter' }, ...then]
  }
  if (twilight || pen === undefined) {
    a.goal = { kind: 'home' }
    a.steps = goHome([{ kind: 'stay', left: FAR }])
    return
  }
  if (a.water < row.seekWater && h.water > 0) {
    a.goal = { kind: 'drink' }
    a.steps = goHome([{ kind: 'stay', left: DRINK_SECONDS }, { kind: 'exit' }])
    return
  }
  if (a.food < row.seekFood) {
    const tile = foodTile(c, pen)
    if (tile !== undefined) {
      const to = inTile(c, tile)
      a.goal = { kind: 'graze', tile }
      a.dest = to
      a.steps = [{ kind: 'walk', path: path(g, a.at, to), run: false }, play(c, 10, 'eat', row.eatSeconds)]
      return
    }
    if (h.feed > 0) {
      a.goal = { kind: 'feed' }
      a.steps = goHome([{ kind: 'stay', left: DRINK_SECONDS }, { kind: 'exit' }])
      return
    }
  }
  if (called !== undefined) {
    const to = besideOf(c, called)
    const d = dist(to, a.at)
    a.goal = { kind: 'come' }
    a.dest = to
    a.steps = [
      ...(d > 0.1 ? [{ kind: 'walk', path: path(g, a.at, to), run: d > RUN_FROM } as const] : []),
      { kind: 'face', to: called },
      play(c, 20, draw(c, 21) < 0.6 ? 'peck' : 'look', 1.2),
    ]
    return
  }
  if (a.lay >= 1) {
    a.goal = { kind: 'lay' }
    a.steps = [play(c, 30, 'sit', LAY_SIT)]
    return
  }
  a.goal = { kind: 'wander' }
  const to = draw(c, 40) < 0.7 ? wanderTo(c, flock) : a.at
  a.dest = to
  a.steps = [...(to === a.at ? [] : [{ kind: 'walk', path: path(g, a.at, to), run: false } as const]), idle(c, 50)]
}

function turnStep(a: Animal, dt: number): void {
  if (a.bearing === a.want) {
    a.turning = 0
    return
  }
  a.turning += dt
  while (a.turning >= TURN && a.bearing !== a.want) {
    a.turning -= TURN
    a.bearing = turnBearing(a.bearing, (a.want - a.bearing + 8) % 8 <= 4 ? 1 : -1)
  }
}

function walkTo(c: Ctx, to: Spot, run: boolean, dt: number): boolean {
  const { a, row } = c
  const d = dist(to, a.at)
  if (d < 1e-6) return true
  a.dir = mul({ x: to.x - a.x, y: to.y - a.y }, 1 / d)
  a.want = bearingOf(a.dir)
  if (arc(a.bearing, a.want) > 1) {
    a.doing = { kind: 'stand' }
    return false
  }
  const moved = Math.min((run ? row.runSpeed : row.speed) * dt, d)
  a.x += a.dir.x * moved
  a.y += a.dir.y * moved
  a.stride += moved * 24
  a.doing = { kind: 'walk', run }
  return moved === d
}

function lay(w: World, h: AnimalHouse, a: Animal): void {
  const at = a.inside ? dropSpot(w, h.base) : tileOf(a.at)
  a.lay = 0
  if (at === undefined) return
  w.drops.push({ at, item: { kind: ANIMALS[h.animal].product, count: 1, freshness: 1 } })
}

function run(c: Ctx, dt: number): boolean {
  const { a, h, w } = c
  const s = a.steps[0]
  switch (s.kind) {
    case 'walk': {
      if (walkTo(c, s.path[0], s.run, dt)) {
        s.path.shift()
        if (s.path.length === 0) a.steps.shift()
      }
      return false
    }
    case 'face':
      a.want = bearingOf({ x: s.to.x - a.x, y: s.to.y - a.y })
      a.doing = { kind: 'stand' }
      if (a.bearing === a.want) a.steps.shift()
      return false
    case 'play': {
      const was = s.t
      s.t += dt
      a.doing = { kind: 'play', anim: s.anim, t: s.t, side: s.side }
      if (s.anim === 'scratch' && was < 0.5 && s.t >= 0.5) {
        const back = add(a.at, mul(unitOf(a.bearing), -HOP))
        if (walkable(c.g, back)) {
          a.x = back.x
          a.y = back.y
        }
      }
      if (s.t < s.dur) return false
      a.steps.shift()
      if (a.goal.kind === 'lay') {
        lay(w, h, a)
        return true
      }
      if (s.anim !== 'eat' || a.goal.kind !== 'graze') return false
      const [col, row] = a.goal.tile.split(',').map(Number)
      const got = eatTile(w, { col, row }, 1 - a.food)
      a.food += got
      return got > 0
    }
    case 'enter': {
      if (!walkTo(c, doorOf(h), false, dt)) return false
      a.inside = true
      a.doing = { kind: 'stand' }
      fromStores(h, a, c.row)
      a.steps.shift()
      return false
    }
    case 'stay':
      s.left -= dt
      if (s.left <= 0) a.steps.shift()
      return false
    case 'exit': {
      if (a.inside) {
        const door = doorOf(h)
        a.inside = false
        a.x = door.x
        a.y = door.y
        a.bearing = 2
      }
      if (walkTo(c, entryOf(h, c.g), false, dt)) a.steps.shift()
      return false
    }
  }
}

function needs(a: Animal, row: AnimalRow, dt: number): void {
  a.water = Math.max(0, a.water - row.waterPerSec * dt)
  a.food = Math.max(0, a.food - row.foodPerSec * dt)
  const floorW = 1 - row.waterTol
  const floorF = 1 - row.foodTol
  const red = a.water <= floorW / 2 || a.food <= floorF / 2
  const green = (a.water >= floorW ? 1 : 0) + (a.food >= floorF ? 1 : 0)
  const next = red ? a.happy - dt / row.sadSeconds : a.happy + (green * dt) / row.gainSeconds
  a.happy = Math.min(HAPPY_MAX, Math.max(0, next))
  a.lay = Math.min(1, a.lay + (a.happy / HAPPY_MAX / row.laySeconds) * dt)
}

function dies(w: World, h: AnimalHouse, a: Animal): void {
  const at = a.inside ? dropSpot(w, h.base) : tileOf(a.at)
  if (at !== undefined) w.drops.push({ at, item: { kind: 'bones', count: 1 } })
}

export function tickHouse(w: World, h: AnimalHouse, dt: number): boolean {
  const row = ANIMALS[h.animal]
  const net = netOfCell(w, h.base)
  if (net !== undefined && h.water < row.waterStore) h.water += w.pullWater(net.sources, Math.min(HOUSE_PIPE_RATE * dt, row.waterStore - h.water))
  const pen = penOf(w, h)
  const g = groundOf(w, pen)
  const twilight = w.clock.phase() === 'twilight'
  const waiting = pen === undefined
  if (waiting !== h.waiting || twilight !== h.twilight) {
    h.animals.forEach(a => a.forget())
    h.waiting = waiting
    h.twilight = twilight
  }
  let dirty = false
  h.gap = Math.max(0, h.gap - dt)
  h.animals.forEach((a, i) => {
    const c: Ctx = { w, h, row, g, i, a }
    if (!waiting) needs(a, row, dt)
    turnStep(a, dt)
    if (a.inside) {
      if (twilight || waiting) fromStores(h, a, row)
      if (!waiting && a.lay >= 1) {
        lay(w, h, a)
        dirty = true
      }
      if (a.steps.length > 0 && a.steps[0].kind !== 'exit') {
        dirty = run(c, dt) || dirty
        return
      }
      if (a.steps.length === 0 && (twilight || waiting || h.gap > 0)) return
      if (a.steps.length === 0) {
        a.goal = { kind: 'wander' }
        a.steps = [{ kind: 'exit' }]
        h.gap = OUT_GAP
      }
      dirty = run(c, dt) || dirty
      return
    }
    const called = waiting || twilight ? undefined : caller(w, a)
    if ((called !== undefined) !== (a.goal.kind === 'come') && (a.goal.kind === 'wander' || a.goal.kind === 'come' || a.goal.kind === 'lay')) a.steps = []
    if (a.goal.kind === 'graze' && !edible(w, tileFromKey(a.goal.tile), 1 - a.food)) a.steps = []
    if (a.steps.length === 0) plan(c, pen, twilight, called, true)
    dirty = run(c, dt) || dirty
  })
  const dead = h.animals.filter(a => a.happy === 0 && (a.water === 0 || a.food === 0))
  dead.forEach(a => dies(w, h, a))
  if (dead.length > 0) {
    h.animals = h.animals.filter(a => !dead.includes(a))
    dirty = true
  }
  return dirty
}

function tileFromKey(k: string): Coord {
  const [col, row] = k.split(',').map(Number)
  return { col, row }
}

export function houses(w: World): AnimalHouse[] {
  return [...w.machines.values()].map(at => w.cell(at)).filter(c => c.kind === 'chicken-coop')
}

export function animalAt(w: World, at: Coord): Animal | undefined {
  const here = houses(w).flatMap(h => h.animals.filter(a => !a.inside && Math.floor(a.x) === at.col && Math.floor(a.y) === at.row))
  return here.length === 0 ? undefined : here.reduce((x, y) => (dist(y.at, centre(at)) < dist(x.at, centre(at)) ? y : x))
}

export function animalsSeam(w: World): void {
  houses(w).forEach(h => ageHouse(w, h))
}

export function ageHouse(w: World, h: AnimalHouse): void {
  h.animals.forEach(a => {
    a.age += 1
  })
  const old = h.animals.filter(a => a.age >= a.life)
  old.forEach(a => dies(w, h, a))
  h.animals = h.animals.filter(a => a.age < a.life)
}

export function buyAnimal(w: World, h: AnimalHouse): boolean {
  const row = ANIMALS[h.animal]
  if (h.animals.length >= row.houseCap || w.money < row.price) return false
  const used = new Set(h.animals.map(a => a.name))
  const names = Array.from({ length: NAME_COUNT }, (_, n) => n).filter(n => !used.has(n))
  const roll = (salt: number): number =>
    w.rng.stream('animals').at(h.base.col, h.base.row, w.clock.day, Math.floor(w.clock.t * 1000), h.animals.length, salt)
  const name = names[Math.floor(roll(7) * names.length)]
  const life = row.lifeDays - row.lifeSpread + Math.floor(roll(8) * (2 * row.lifeSpread + 1))
  w.money -= row.price
  h.animals.push(new Animal(h.animal, name, life, doorOf(h)))
  return true
}

export const NAME_COUNT = 40

export type HouseJob = 'feed' | 'water' | 'open'

export function houseJob(w: World, h: AnimalHouse): HouseJob {
  const hand = w.act.hand
  if (hand.kind !== 'hold') return 'open'
  if (houseTakes(h, hand.item) > 0) return 'feed'
  if (hand.item.kind === 'container' && hand.item.liters > 0 && h.water < ANIMALS[h.animal].waterStore) return 'water'
  return 'open'
}

export function doHouse(w: World, at: Coord): void {
  const h = w.cell(at)
  if (h.kind !== 'chicken-coop' || w.act.hand.kind !== 'hold') return
  const item = w.act.hand.item
  const job = houseJob(w, h)
  if (job === 'feed') {
    const n = houseTakes(h, item)
    h.apply(item, n)
    if (takeCount(item, n)) w.act.hand = { kind: 'empty' }
  }
  if (job === 'water' && item.kind === 'container') {
    const poured = Math.min(item.liters, ANIMALS[h.animal].waterStore - h.water)
    h.water += poured
    item.liters -= poured
  }
  w.track(at, h)
}

export type HouseSite = 'ok' | 'fence' | 'taken' | 'door'

export function houseSite(w: World, at: Coord): HouseSite {
  const foot = [0, 1].flatMap(dr => [0, 1].map(dc => ({ col: at.col + dc, row: at.row + dr })))
  const door = [0, 1].map(dc => ({ col: at.col + dc, row: at.row + 2 }))
  const ids = foot.map(p => w.plotEnclosures.get(key(p.col, p.row)))
  const first = ids[0]
  if (first === undefined) return 'fence'
  const id = first.find(n => ids.every(list => list !== undefined && list.includes(n)))
  const pen = id === undefined ? undefined : w.enclosures.get(id)
  if (pen === undefined) return 'fence'
  if (pen.interior.some(p => w.cell(p).kind === 'chicken-coop')) return 'taken'
  const inside = new Set(pen.interior.map(p => key(p.col, p.row)))
  return door.every(p => inside.has(key(p.col, p.row)) && open(w.cell(p))) ? 'ok' : 'door'
}
