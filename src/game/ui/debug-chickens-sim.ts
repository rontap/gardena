import { WALK } from '../sim/actor.ts'
import { turn, type Facing, type Head, type Pose } from './debug-chickens-art.ts'

export const PX = 24
export const WALK_SPEED = 0.8
export const RUN_SPEED = 2.4

export type Vec = { x: number; y: number }
export type Rules = { hold: boolean; turn: boolean; round: boolean; flock: boolean; feed: boolean }
export type Anim = 'peck' | 'eat' | 'scratch' | 'look' | 'preen' | 'sit' | 'flap'
export type Box = { col0: number; row0: number; col1: number; row1: number }

export const TIMES: { readonly [K in Anim]: readonly [number, number] } = {
  peck: [0.9, 1.8],
  eat: [4, 4],
  scratch: [1.5, 1.5],
  look: [1.6, 2.4],
  preen: [1.6, 3],
  sit: [3, 7],
  flap: [0.64, 0.64],
}

const STEP = 4
const RUN_STEP = 7
const HOLD = 2
const TURN = 0.045
const PECK = 0.45
const ROAM = 3
const MATE = 0.9
const GAP = 0.4
const CALL = 4.5
const BESIDE = 0.8
const RUN_FROM = 1.2
const CLEAR = 0.2
const HOP = 0.1
const SAMPLES = 48
const GROW = 5
const GRASS_MAX = 9
const FAR = 1e9

const IDLE: readonly (readonly [Anim, number])[] = [
  ['peck', 30],
  ['scratch', 25],
  ['look', 20],
  ['preen', 10],
  ['sit', 10],
  ['flap', 5],
]

const WALK_LEGS = ['a', 'stand', 'b', 'stand'] as const
const SCRATCH = ['scratch-a', 'scratch-b'] as const

const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y })
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
const mul = (v: Vec, k: number): Vec => ({ x: v.x * k, y: v.y * k })
const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y)
const rand = (a: number, b: number): number => a + Math.random() * (b - a)
const polar = (a: number, r: number): Vec => ({ x: Math.cos(a) * r, y: Math.sin(a) * r })
const key = (col: number, row: number): string => `${col},${row}`
const arc = (a: Facing, b: Facing): number => Math.min((b - a + 8) % 8, (a - b + 8) % 8)

export const unit = (f: Facing): Vec => polar((f * Math.PI) / 4, 1)
export const facingOf = (v: Vec): Facing => turn(0, Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)))

function pick<T>(table: readonly (readonly [T, number])[]): T {
  const r = Math.random() * table.reduce((a, [, w]) => a + w, 0)
  let acc = 0
  for (const [v, w] of table) {
    acc += w
    if (r < acc) return v
  }
  return table[table.length - 1][0]
}

const up = (facing: Facing, dx: number, dy: number): Head => ({ kind: 'up', facing, dx, dy })

export const standPose = (facing: Facing): Pose => ({ facing, head: up(facing, 0, 0), legs: 'stand', wing: 'fold', lift: 0 })

const peckHead = (facing: Facing, p: number): Head =>
  p < 0.07 ? { kind: 'peck', depth: 'mid' } : p < 0.2 ? { kind: 'peck', depth: 'down' } : p < 0.27 ? { kind: 'peck', depth: 'mid' } : up(facing, 0, 0)

const lookAt = (facing: Facing, t: number, side: number): Facing =>
  t < 0.5 ? turn(facing, side) : t < 0.7 ? facing : t < 1.3 ? turn(facing, -2 * side) : facing

export function walkPose(facing: Facing, dir: Vec, stride: number, run: boolean, hold: boolean): Pose {
  const step = run ? RUN_STEP : STEP
  const phase = Math.floor((stride % (step * 2)) / (step / 2))
  const k = (hold ? HOLD - (2 * HOLD * (stride % step)) / step : 0) + (run ? 1 : 0)
  return {
    facing,
    head: up(facing, Math.round(dir.x * k), Math.round(dir.y * k)),
    legs: WALK_LEGS[phase],
    wing: run ? 'half' : 'fold',
    lift: phase % 2 === 1 ? -1 : 0,
  }
}

export function animPose(anim: Anim, facing: Facing, t: number, side: number): Pose {
  const base = standPose(facing)
  switch (anim) {
    case 'peck':
      return { ...base, head: peckHead(facing, t % PECK) }
    case 'eat':
      return { ...base, head: Math.floor(t / PECK) % 5 === 4 ? up(facing, 0, -1) : peckHead(facing, t % PECK) }
    case 'scratch':
      if (t < 0.5) return { ...base, legs: SCRATCH[Math.floor(t / 0.125) % 2], head: up(facing, 0, 1) }
      return t < 0.65 ? base : { ...base, head: peckHead(facing, (t - 0.65) % PECK) }
    case 'look':
      return { ...base, head: up(lookAt(facing, t, side), 0, -1) }
    case 'preen':
      return { ...base, head: { kind: 'preen', wiggle: Math.floor(t / 0.22) % 2 } }
    case 'sit':
      return { ...base, legs: 'tuck', head: up(facing, 0, t > 1.2 ? 1 : 0) }
    case 'flap':
      return t < 0.56 ? { ...base, lift: -1, wing: Math.floor(t / 0.08) % 2 === 0 ? 'up' : 'down', head: up(facing, 0, -1) } : base
  }
}

type Goal = { kind: 'wander' } | { kind: 'graze'; tile: string } | { kind: 'come' }
type Step =
  | { kind: 'walk'; path: Vec[]; run: boolean }
  | { kind: 'face' }
  | { kind: 'play'; anim: Anim; t: number; dur: number; side: number }

const play = (anim: Anim): Step => ({ kind: 'play', anim, t: 0, dur: rand(...TIMES[anim]), side: Math.random() < 0.5 ? 1 : -1 })

export class Chicken {
  pos: Vec
  dest: Vec
  facing: Facing
  shown: Pose
  goal: Goal = { kind: 'wander' }
  private want: Facing
  private turning = 0
  private stride = 0
  private dir: Vec
  private steps: Step[] = []

  constructor(pos: Vec, facing: Facing) {
    this.pos = pos
    this.dest = pos
    this.facing = facing
    this.want = facing
    this.dir = unit(facing)
    this.shown = standPose(facing)
  }

  tick(dt: number, yard: Yard, rules: Rules): void {
    const called = rules.feed && dist(yard.gardener.pos, this.pos) < CALL
    if (called !== (this.goal.kind === 'come')) this.steps = []
    if (this.steps.length === 0) this.plan(yard, rules, called)
    this.turnStep(dt, rules.turn)
    this.shown = this.run(this.steps[0], dt, yard, rules)
  }

  private walk(yard: Yard, to: Vec, run: boolean): Step {
    this.dest = to
    return { kind: 'walk', path: yard.path(this.pos, to), run }
  }

  private plan(yard: Yard, rules: Rules, called: boolean): void {
    this.dest = this.pos
    if (called) {
      const to = yard.beside(this)
      const d = dist(to, this.pos)
      this.goal = { kind: 'come' }
      this.steps = [...(d > 0.1 ? [this.walk(yard, to, d > RUN_FROM)] : []), { kind: 'face' }, play(Math.random() < 0.6 ? 'peck' : 'look')]
      return
    }
    const r = Math.random()
    const grass = r < 0.3 ? yard.freeGrass(this) : undefined
    if (grass !== undefined) {
      this.goal = { kind: 'graze', tile: grass }
      this.steps = [this.walk(yard, yard.inTile(this, grass), false), play('eat')]
      return
    }
    this.goal = { kind: 'wander' }
    const to = r < 0.7 ? yard.wander(this, rules.flock) : this.pos
    this.steps = [...(to === this.pos ? [] : [this.walk(yard, to, false)]), play(pick(IDLE))]
  }

  private turnStep(dt: number, rule: boolean): void {
    if (!rule) {
      this.facing = this.want
      return
    }
    if (this.facing === this.want) {
      this.turning = 0
      return
    }
    this.turning += dt
    while (this.turning >= TURN && this.facing !== this.want) {
      this.turning -= TURN
      this.facing = turn(this.facing, (this.want - this.facing + 8) % 8 <= 4 ? 1 : -1)
    }
  }

  private run(s: Step, dt: number, yard: Yard, rules: Rules): Pose {
    switch (s.kind) {
      case 'walk': {
        const next = s.path[0]
        const d = dist(next, this.pos)
        if (d < 1e-6) {
          this.advance(s)
          return standPose(this.facing)
        }
        this.dir = mul(sub(next, this.pos), 1 / d)
        this.want = facingOf(this.dir)
        if (rules.turn && arc(this.facing, this.want) > 1) return standPose(this.facing)
        const moved = Math.min((s.run ? RUN_SPEED : WALK_SPEED) * dt, d)
        this.pos = add(this.pos, mul(this.dir, moved))
        this.stride += moved * PX
        if (moved === d) this.advance(s)
        return walkPose(this.facing, this.dir, this.stride, s.run, rules.hold)
      }
      case 'face':
        this.want = facingOf(sub(yard.gardener.pos, this.pos))
        if (this.facing === this.want || !rules.turn) this.steps.shift()
        return standPose(this.facing)
      case 'play': {
        const was = s.t
        s.t += dt
        if (s.anim === 'scratch' && was < 0.5 && s.t >= 0.5) {
          const back = add(this.pos, mul(unit(this.facing), -HOP))
          if (yard.walkable(back)) this.pos = back
        }
        if (s.t >= s.dur) {
          if (s.anim === 'eat' && this.goal.kind === 'graze') yard.grass.delete(this.goal.tile)
          this.steps.shift()
        }
        return animPose(s.anim, this.facing, s.t, s.side)
      }
    }
  }

  private advance(s: Extract<Step, { kind: 'walk' }>): void {
    s.path.shift()
    if (s.path.length === 0) this.steps.shift()
  }
}

export class Yard {
  readonly chickens: Chicken[] = []
  readonly grass = new Map<string, number>()
  readonly gardener: { pos: Vec; to: Vec }
  readonly box: Box
  readonly rocks: ReadonlySet<string>
  private growing = GROW

  constructor(box: Box, rocks: ReadonlySet<string>, gardener: Vec) {
    this.box = box
    this.rocks = rocks
    this.gardener = { pos: gardener, to: gardener }
    for (let i = 0; i < 6; i++) this.grow()
  }

  walkable(p: Vec): boolean {
    const col = Math.floor(p.x)
    const row = Math.floor(p.y)
    const b = this.box
    return col >= b.col0 && col < b.col1 && row >= b.row0 && row < b.row1 && !this.rocks.has(key(col, row))
  }

  private roomy(p: Vec): boolean {
    return [p, add(p, { x: CLEAR, y: 0 }), add(p, { x: -CLEAR, y: 0 }), add(p, { x: 0, y: CLEAR }), add(p, { x: 0, y: -CLEAR })].every(q =>
      this.walkable(q),
    )
  }

  private clear(a: Vec, b: Vec): boolean {
    const n = Math.max(1, Math.ceil(dist(a, b) / 0.1))
    return Array.from({ length: n + 1 }, (_, i) => add(a, mul(sub(b, a), i / n))).every(p => this.roomy(p))
  }

  path(a: Vec, b: Vec): Vec[] {
    if (this.clear(a, b)) return [b]
    const pts = [...this.tiles(a, b).map(t => ({ x: t.x + 0.5, y: t.y + 0.5 })), b]
    const out: Vec[] = []
    let from = a
    let i = 0
    while (i < pts.length) {
      let j = pts.length - 1
      while (j > i && !this.clear(from, pts[j])) j -= 1
      out.push(pts[j])
      from = pts[j]
      i = j + 1
    }
    return out
  }

  private tiles(a: Vec, b: Vec): Vec[] {
    const goal = key(Math.floor(b.x), Math.floor(b.y))
    const nodes = [{ t: { x: Math.floor(a.x), y: Math.floor(a.y) }, from: -1 }]
    const seen = new Set([key(nodes[0].t.x, nodes[0].t.y)])
    const open = (x: number, y: number): boolean => this.walkable({ x: x + 0.5, y: y + 0.5 })
    for (let i = 0; i < nodes.length; i++) {
      const { t } = nodes[i]
      if (key(t.x, t.y) === goal) {
        const out: Vec[] = []
        for (let j = i; j > 0; j = nodes[j].from) out.unshift(nodes[j].t)
        return out
      }
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const n = { x: t.x + dx, y: t.y + dy }
          if (seen.has(key(n.x, n.y)) || !open(n.x, n.y) || !open(t.x + dx, t.y) || !open(t.x, t.y + dy)) continue
          seen.add(key(n.x, n.y))
          nodes.push({ t: n, from: i })
        }
    }
    return []
  }

  private free(p: Vec, self: Chicken): boolean {
    return this.roomy(p) && this.chickens.every(c => c === self || (dist(c.pos, p) >= GAP && dist(c.dest, p) >= GAP))
  }

  private best(self: Chicken, sample: () => Vec, score: (p: Vec) => number): Vec {
    const opts = [self.pos, ...Array.from({ length: SAMPLES }, sample).filter(p => this.free(p, self))]
    return opts.map(p => ({ p, s: score(p) })).reduce((a, b) => (b.s < a.s ? b : a)).p
  }

  private anywhere(): Vec {
    return { x: rand(this.box.col0, this.box.col1), y: rand(this.box.row0, this.box.row1) }
  }

  wander(self: Chicken, flock: boolean): Vec {
    const mates = this.chickens.filter(c => c !== self)
    return this.best(self, () => this.anywhere(), p => {
      const d = dist(p, self.pos)
      if (d < 0.8 || d > ROAM) return FAR
      const mate = mates.reduce((m, c) => Math.min(m, dist(c.dest, p)), FAR)
      return (flock && mates.length > 0 ? Math.abs(mate - MATE) : 0) + Math.random()
    })
  }

  beside(self: Chicken): Vec {
    const g = this.gardener.pos
    return this.best(self, () => this.anywhere(), p => Math.abs(dist(p, g) - BESIDE) + 0.15 * dist(p, self.pos))
  }

  inTile(self: Chicken, tile: string): Vec {
    const [col, row] = tile.split(',').map(Number)
    return this.best(
      self,
      () => ({ x: col + rand(0.25, 0.75), y: row + rand(0.25, 0.75) }),
      p => (Math.floor(p.x) === col && Math.floor(p.y) === row ? 0 : FAR),
    )
  }

  freeGrass(self: Chicken): string | undefined {
    const taken = new Set(this.chickens.flatMap(c => (c !== self && c.goal.kind === 'graze' ? [c.goal.tile] : [])))
    const open = [...this.grass.keys()].filter(k => !taken.has(k))
    const near = (k: string): number => {
      const [col, row] = k.split(',').map(Number)
      return dist({ x: col + 0.5, y: row + 0.5 }, self.pos)
    }
    return open.sort((a, b) => near(a) - near(b))[0]
  }

  private grow(): void {
    const col = Math.floor(rand(this.box.col0, this.box.col1))
    const row = Math.floor(rand(this.box.row0, this.box.row1))
    if (this.walkable({ x: col + 0.5, y: row + 0.5 }) && !this.grass.has(key(col, row))) this.grass.set(key(col, row), Math.floor(rand(0, 6)))
  }

  fit(n: number): void {
    while (this.chickens.length > n) this.chickens.pop()
    while (this.chickens.length < n) {
      const at = this.anywhere()
      if (this.roomy(at)) this.chickens.push(new Chicken(at, turn(0, Math.floor(rand(0, 8)))))
    }
  }

  tick(dt: number, rules: Rules): void {
    const g = this.gardener
    const gap = dist(g.to, g.pos)
    g.pos = gap <= WALK * dt ? g.to : add(g.pos, mul(sub(g.to, g.pos), (WALK * dt) / gap))
    this.growing -= dt
    if (this.growing <= 0) {
      this.growing = GROW
      if (this.grass.size < GRASS_MAX) this.grow()
    }
    this.chickens.forEach(c => c.tick(dt, this, rules))
  }
}
