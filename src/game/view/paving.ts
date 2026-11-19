import type { TileId } from '../sim/ids.ts'
import type { MeadowTile } from './meadow.ts'
import { RING, UNITS, hash, noiseAt, rgb, type Rgb } from './paint.ts'

type Seed = (salt: number) => number

type Palette = { readonly colours: readonly Rgb[]; readonly cum: readonly number[] }

type Style = { readonly lit: number; readonly dark: number; readonly side: boolean; readonly joint: Rgb }

const CAP = 30

const Salt = {
  Break: 300,
  Tone: 301,
  ToneFine: 302,
  Worn: 303,
  Grit: 304,
  Patch: 305,
  Crack: 306,
  CrackJog: 307,
  CrackTurn: 308,
  Crumb: 309,
  CrumbTone: 310,
  Border: 320,
  Field: 321,
  BorderTone: 322,
  FieldTone: 323,
  Fan: 330,
  Edging: 331,
  EdgingTone: 332,
  SettTone: 333,
  SettSpeck: 334,
  SlabBreak: 340,
  Slab: 341,
  SlabTone: 342,
  Bed: 343,
  SlabSpeck: 344,
  JointGrass: 345,
  JointGrassTone: 346,
  Stone: 350,
  StoneTone: 351,
  StoneSpeck: 352,
  ShoreGrass: 353,
} as const

const palette = (hexes: readonly number[], weights: readonly number[]): Palette => {
  const total = weights.reduce((a, b) => a + b, 0)
  return {
    colours: hexes.map(rgb),
    cum: weights.map((_, i) => weights.slice(0, i + 1).reduce((a, b) => a + b, 0) / total),
  }
}

const pick = (p: Palette, r: number): Rgb => p.colours[p.cum.findIndex(c => r < c)]

const eid = (s: number, a: number, b: number, c: number): number => Math.floor(hash(s, a, b, c) * 4294967296)

const JOINT_GRASS = [0x4a7c3f, 0x43703a, 0x3a6232].map(rgb)

const ASPHALT = [0x2a2725, 0x34312e, 0x3e3a37, 0x4c4844].map(rgb)
const GRIT = rgb(0x5a5650)
const CRACK = rgb(0x232120)
const STAMPS = [ASPHALT[0], ASPHALT[1], CRACK]
const CRUMBS = [0x3e3a37, 0x34312e, 0x6a655f].map(rgb)
const ASPHALT_TONE = 36
const ASPHALT_WORN = 30
const BREAK_CELL = 5
const BREAK = 2.6
const PATCH_CELL = 44
const CRACK_CELL = 22

const BRICK = palette([0x7b3026, 0x8b3a2a, 0x9a4231, 0xa64735], [2, 3, 3, 2])
const BRICK_BORDER = palette([0x6e2a22, 0x7b3026], [1, 1])
const BRICK_STYLE: Style = { lit: 1.12, dark: 0.86, side: false, joint: rgb(0x4e2e26) }
const BRICK_ROW = 6
const BRICK_LEN = 12

const SETTS = palette([0x7e858d, 0x878077, 0x9a9389, 0x736d66, 0x8a7a66], [3, 3, 2, 2, 1])
const EDGING = palette([0xa59e93, 0xb0a99e], [1, 1])
const COBBLE_STYLE: Style = { lit: 1.14, dark: 0.84, side: false, joint: rgb(0x3a332b) }
const FAN_R = 40
const FAN_W = 52
const FAN_H = 20
const FAN_RING = 5
const SETT = 5
const EDGING_DEPTH = 4
const EDGING_LEN = 10

const SAND = palette([0xb59c78, 0xc4ab85, 0xd2bb94, 0xbf9f8a, 0xb3a690, 0xa48a68], [3, 3, 2, 1, 1, 1])
const SLAB_STYLE: Style = { lit: 1.08, dark: 0.9, side: true, joint: rgb(0x6b5a45) }
const COURSES = 26
const COURSE_A = 16
const SLAB = 14
const SLAB_JITTER = 9
const GRASS_DEPTH = 8

const RUSTIC = palette([0xcdc8bc, 0xd8c9aa, 0xd4beb0, 0xc2bdb2, 0xe2d5b8], [3, 3, 2, 2, 1])
const STONE = 13
const STONE_OFF = 2
const STONE_JITTER = 9
const STONE_JOINT = 1.6
const STONE_RIM = 3.1
const STONE_REACH = 7.5
const STONE_INNER = 10.5
const STONE_DEEP = 6
const STONE_OUT = 6

class Block {
  readonly data: Uint8ClampedArray
  readonly tiles: readonly MeadowTile[]
  readonly size: number
  readonly x0: number
  readonly y0: number
  private readonly span: number
  private readonly c0: number
  private readonly r0: number

  constructor(data: Uint8ClampedArray, tiles: readonly MeadowTile[], col0: number, row0: number, n: number) {
    this.data = data
    this.tiles = tiles
    this.size = n * UNITS
    this.x0 = col0 * UNITS
    this.y0 = row0 * UNITS
    this.span = n + 2 * RING
    this.c0 = col0 - RING
    this.r0 = row0 - RING
  }

  tileAt(c: number, r: number): MeadowTile {
    return this.tiles[(r - this.r0) * this.span + c - this.c0]
  }

  tile(x: number, y: number): MeadowTile {
    return this.tileAt(Math.floor(x / UNITS), Math.floor(y / UNITS))
  }

  tilesOf(kind: TileId): { c: number; r: number }[] {
    return this.tiles.flatMap((t, k) =>
      t.paving === kind ? [{ c: this.c0 + (k % this.span), r: this.r0 + Math.floor(k / this.span) }] : [],
    )
  }

  shore(x: number, y: number): boolean {
    const c = Math.floor(x / UNITS)
    const r = Math.floor(y / UNITS)
    return this.tileAt(c - 1, r).pond || this.tileAt(c + 1, r).pond || this.tileAt(c, r - 1).pond || this.tileAt(c, r + 1).pond
  }

  bare(x: number, y: number): boolean {
    const t = this.tile(x, y)
    return t.paving === 'none' && !t.pond
  }

  put(x: number, y: number, c: Rgb, f: number): void {
    const k = ((y - this.y0) * this.size + x - this.x0) * 4
    this.data[k] = c[0] * f
    this.data[k + 1] = c[1] * f
    this.data[k + 2] = c[2] * f
  }

  shade(x: number, y: number, f: number): void {
    const k = ((y - this.y0) * this.size + x - this.x0) * 4
    this.data[k] *= f
    this.data[k + 1] *= f
    this.data[k + 2] *= f
  }
}

function chess(mask: Uint8Array, w: number, h: number, inside: number): Uint8Array {
  const d = mask.map(v => (v === inside ? CAP : 0))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (d[i] === 0) continue
      const left = x > 0 ? d[i - 1] + 1 : CAP
      const above = y > 0 ? Math.min(d[i - w], x > 0 ? d[i - w - 1] : CAP, x < w - 1 ? d[i - w + 1] : CAP) + 1 : CAP
      d[i] = Math.min(d[i], left, above)
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (d[i] === 0) continue
      const right = x < w - 1 ? d[i + 1] + 1 : CAP
      const below = y < h - 1 ? Math.min(d[i + w], x < w - 1 ? d[i + w + 1] : CAP, x > 0 ? d[i + w - 1] : CAP) + 1 : CAP
      d[i] = Math.min(d[i], right, below)
    }
  }
  return d
}

function runs(own: Uint8Array, w: number, h: number, step: number): [Uint8Array, Uint8Array] {
  const first = (i: number): boolean => (step === w ? i < w : i % w === 0)
  const last = (i: number): boolean => (step === w ? i >= w * h - w : i % w === w - 1)
  const a = new Uint8Array(w * h)
  const b = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) a[i] = own[i] === 0 ? 0 : first(i) ? CAP : Math.min(CAP, a[i - step] + 1)
  for (let i = w * h - 1; i >= 0; i--) b[i] = own[i] === 0 ? 0 : last(i) ? CAP : Math.min(CAP, b[i + step] + 1)
  return [a, b]
}

class Lay {
  readonly b: Block
  readonly kind: TileId
  readonly x0: number
  readonly y0: number
  readonly w: number
  readonly h: number
  readonly own: Uint8Array
  readonly din: Uint8Array
  readonly dout: Uint8Array
  private readonly up: Uint8Array
  private readonly dn: Uint8Array
  private readonly lf: Uint8Array
  private readonly rt: Uint8Array

  constructor(b: Block, kind: TileId) {
    this.b = b
    this.kind = kind
    const at = b.tilesOf(kind)
    const cs = at.map(t => t.c)
    const rs = at.map(t => t.r)
    this.x0 = Math.max(b.x0 - UNITS, (Math.min(...cs) - 1) * UNITS)
    this.y0 = Math.max(b.y0 - UNITS, (Math.min(...rs) - 1) * UNITS)
    this.w = Math.min(b.x0 + b.size + UNITS, (Math.max(...cs) + 2) * UNITS) - this.x0
    this.h = Math.min(b.y0 + b.size + UNITS, (Math.max(...rs) + 2) * UNITS) - this.y0
    const { w, h } = this
    this.own = Uint8Array.from({ length: w * h }, (_, i) =>
      b.tile(this.x0 + (i % w), this.y0 + Math.floor(i / w)).paving === kind ? 1 : 0,
    )
    this.din = chess(this.own, w, h, 1)
    this.dout = chess(this.own, w, h, 0)
    ;[this.up, this.dn] = runs(this.own, w, h, w)
    ;[this.lf, this.rt] = runs(this.own, w, h, 1)
  }

  i(x: number, y: number): number {
    return (y - this.y0) * this.w + x - this.x0
  }

  at(i: number): [number, number] {
    return [this.x0 + (i % this.w), this.y0 + Math.floor(i / this.w)]
  }

  inside(x: number, y: number): boolean {
    return x >= this.x0 && y >= this.y0 && x < this.x0 + this.w && y < this.y0 + this.h
  }

  has(x: number, y: number): boolean {
    return this.inside(x, y) && this.own[this.i(x, y)] === 1
  }

  each(visit: (x: number, y: number, i: number) => void): void {
    const b = this.b
    const y1 = Math.min(this.y0 + this.h, b.y0 + b.size)
    const x1 = Math.min(this.x0 + this.w, b.x0 + b.size)
    for (let y = Math.max(this.y0, b.y0); y < y1; y++) {
      for (let x = Math.max(this.x0, b.x0); x < x1; x++) visit(x, y, this.i(x, y))
    }
  }

  shadow(foot: (x: number, y: number) => boolean, bare: (x: number, y: number) => boolean, f: number): void {
    this.each((x, y) => {
      if ((foot(x, y - 1) || foot(x - 1, y)) && bare(x, y)) this.b.shade(x, y, f)
    })
  }

  dv(i: number): number {
    return Math.min(this.up[i], this.dn[i])
  }

  dh(i: number): number {
    return Math.min(this.lf[i], this.rt[i])
  }

  edgeRow(i: number, y: number): number {
    return this.up[i] <= this.dn[i] ? y - this.up[i] + 1 : y + this.dn[i] - 1
  }

  edgeCol(i: number, x: number): number {
    return this.lf[i] <= this.rt[i] ? x - this.lf[i] + 1 : x + this.rt[i] - 1
  }

  near(i: number, depth: number): boolean {
    return this.dv(i) <= depth || this.dh(i) <= depth
  }

  upright(x: number, y: number): boolean {
    const c = Math.floor(x / UNITS)
    const r = Math.floor(y / UNITS)
    const is = (dc: number, dr: number): boolean => this.b.tileAt(c + dc, r + dr).paving === this.kind
    return (is(0, -1) || is(0, 1)) && !is(-1, 0) && !is(1, 0)
  }
}

function laid(
  L: Lay,
  id: (x: number, y: number, i: number) => number,
  colour: (e: number, i: number) => Rgb,
  s: Style,
): { E: (x: number, y: number) => number; joint: (x: number, y: number) => boolean } {
  const ids = Float64Array.from(L.own, (v, i) => (v === 1 ? id(...L.at(i), i) : -1))
  const E = (x: number, y: number): number => (L.inside(x, y) ? ids[L.i(x, y)] : -1)
  const joint = (x: number, y: number): boolean => E(x + 1, y) !== E(x, y) || E(x, y + 1) !== E(x, y)
  L.each((x, y, i) => {
    if (L.own[i] === 0) return
    if (joint(x, y)) return L.b.put(x, y, s.joint, 1)
    const e = ids[i]
    const top = E(x, y - 1) !== e
    const left = E(x - 1, y) !== e
    const f = (top ? s.lit : joint(x, y + 1) ? s.dark : 1) * (!s.side ? 1 : left ? (s.lit + 1) / 2 : joint(x + 1, y) ? (s.dark + 1) / 2 : 1)
    L.b.put(x, y, colour(e, i), f)
  })
  return { E, joint }
}

function asphalt(L: Lay, seed: Seed): void {
  const b = L.b
  const { w, h } = L
  const sBreak = seed(Salt.Break)
  const solid = Uint8Array.from(L.own, (_, i) => {
    const t = b.tile(...L.at(i))
    return t.paving !== 'none' || t.pond ? 1 : 0
  })
  const land = chess(solid, w, h, 1)
  const keep = L.own.map((v, i) => {
    if (v === 0) return 0
    const [x, y] = L.at(i)
    return b.shore(x, y) || land[i] > Math.floor(noiseAt(sBreak, BREAK_CELL, x, y) * BREAK) ? 1 : 0
  })
  const rim = chess(
    keep.map((v, i) => (v === 1 || b.tile(...L.at(i)).pond ? 1 : 0)),
    w,
    h,
    1,
  )
  const kept = (x: number, y: number): boolean => L.inside(x, y) && keep[L.i(x, y)] === 1
  const stamps = new Int8Array(w * h).fill(-1)
  const stamp = (x: number, y: number, c: number): void => {
    if (kept(x, y) && rim[L.i(x, y)] >= 2) stamps[L.i(x, y)] = c
  }
  const rect = (x: number, y: number, rw: number, rh: number, c: number): void => {
    for (let j = 0; j < rh; j++) for (let k = 0; k < rw; k++) stamp(x + k, y + j, c)
  }
  const cells = (cell: number, reach: number, visit: (cx: number, cy: number) => void): void => {
    for (let cy = Math.floor((L.y0 - reach) / cell); cy * cell < L.y0 + h; cy++) {
      for (let cx = Math.floor((L.x0 - reach) / cell); cx * cell < L.x0 + w; cx++) visit(cx, cy)
    }
  }
  const sPatch = seed(Salt.Patch)
  cells(PATCH_CELL, PATCH_CELL, (cx, cy) => {
    const q = (k: number): number => hash(sPatch, cx, cy, k)
    if (q(0) > 0.5) return
    const x = cx * PATCH_CELL + Math.floor(q(1) * 22)
    const y = cy * PATCH_CELL + Math.floor(q(2) * 22)
    const rw = 10 + Math.floor(q(3) * 10)
    const rh = 6 + Math.floor(q(4) * 7)
    rect(x, y, rw, rh, 0)
    rect(x + 1, y + 1, rw - 2, rh - 2, 1)
  })
  const sCrack = seed(Salt.Crack)
  const sJog = seed(Salt.CrackJog)
  const sTurn = seed(Salt.CrackTurn)
  cells(CRACK_CELL, CRACK_CELL * 2, (cx, cy) => {
    const q = (k: number): number => hash(sCrack, cx, cy, k)
    if (q(0) > 0.6) return
    const horiz = q(3) < 0.5
    const n = 8 + Math.floor(q(4) * 10)
    let x = cx * CRACK_CELL + Math.floor(q(1) * CRACK_CELL)
    let y = cy * CRACK_CELL + Math.floor(q(2) * CRACK_CELL)
    let sign = q(5) < 0.5 ? 1 : -1
    for (let k = 0; k < n; k++) {
      stamp(x, y, 2)
      const jog = hash(sJog, cx, cy, k) < 0.4 ? sign : 0
      x += horiz ? 1 : jog
      y += horiz ? jog : 1
      if (hash(sTurn, cx, cy, k) < 0.15) sign = -sign
    }
  })
  const sTone = seed(Salt.Tone)
  const sFine = seed(Salt.ToneFine)
  const sWorn = seed(Salt.Worn)
  const sGrit = seed(Salt.Grit)
  L.each((x, y, i) => {
    if (keep[i] === 0) return
    if (stamps[i] >= 0) return b.put(x, y, STAMPS[stamps[i]], 1)
    if (rim[i] === 1) return b.put(x, y, ASPHALT[1], 1)
    const r = hash(sGrit, x, y, 0)
    if (r < 0.035) return b.put(x, y, GRIT, 1)
    if (r < 0.06) return b.put(x, y, ASPHALT[0], 1)
    const t = noiseAt(sTone, ASPHALT_TONE, x, y) * 0.66 + noiseAt(sFine, ASPHALT_TONE / 2, x, y) * 0.34
    const worn = noiseAt(sWorn, ASPHALT_WORN, x, y) > 0.64
    b.put(x, y, ASPHALT[worn ? 3 : t < 0.4 ? 1 : t > 0.62 ? 3 : 2], 1)
  })
  L.shadow(kept, (x, y) => b.bare(x, y) || (L.has(x, y) && !kept(x, y)), 0.75)
  const sCrumb = seed(Salt.Crumb)
  const sCrumbTone = seed(Salt.CrumbTone)
  L.each((x, y, i) => {
    const d = L.dout[i]
    if (d === 0 || d > 2 || !b.bare(x, y) || hash(sCrumb, x, y, 0) >= (d === 1 ? 0.2 : 0.08)) return
    b.put(x, y, CRUMBS[Math.floor(hash(sCrumbTone, x, y, 0) * CRUMBS.length)], 1)
  })
}

function brick(L: Lay, seed: Seed): void {
  const sBorder = seed(Salt.Border)
  const sField = seed(Salt.Field)
  const sBorderTone = seed(Salt.BorderTone)
  const sFieldTone = seed(Salt.FieldTone)
  const border = (i: number): boolean => L.near(i, BRICK_ROW)
  laid(
    L,
    (x, y, i) => {
      if (L.dv(i) <= BRICK_ROW && L.dh(i) <= BRICK_ROW) return eid(sBorder, 0, L.edgeRow(i, y), L.edgeCol(i, x))
      if (border(i) && L.dv(i) <= L.dh(i)) return eid(sBorder, 1, Math.floor(x / BRICK_ROW), L.edgeRow(i, y))
      if (border(i)) return eid(sBorder, 2, Math.floor(y / BRICK_ROW), L.edgeCol(i, x))
      if (L.upright(x, y)) {
        const cx = Math.floor(x / BRICK_ROW)
        return eid(sField, 1, Math.floor((y + (cx & 1) * BRICK_ROW) / BRICK_LEN), cx)
      }
      const cy = Math.floor(y / BRICK_ROW)
      return eid(sField, 0, Math.floor((x + (cy & 1) * BRICK_ROW) / BRICK_LEN), cy)
    },
    (e, i) => (border(i) ? pick(BRICK_BORDER, hash(sBorderTone, e, 0, 0)) : pick(BRICK, hash(sFieldTone, e, 0, 0))),
    BRICK_STYLE,
  )
  L.shadow((x, y) => L.has(x, y), (x, y) => L.b.bare(x, y), 0.66)
}

function fanSett(s: number, x: number, y: number): number {
  const ux = x + 0.5
  const uy = y + 0.5
  const j0 = Math.floor(uy / FAN_H)
  const sett = (j: number): { d: number; id: number } => {
    const o = ((j & 1) * FAN_W) / 2
    const i = Math.round((ux - o) / FAN_W)
    const dx = ux - i * FAN_W - o
    const dy = uy - j * FAN_H
    const d = Math.sqrt(dx * dx + dy * dy)
    const ring = Math.floor((FAN_R - d) / FAN_RING)
    const along = (Math.atan2(dy, dx) + Math.PI) * Math.max(FAN_R - (ring + 0.5) * FAN_RING, 2)
    return { d, id: eid(s, i, j * 16 + ring, Math.floor(along / SETT + (ring & 1) * 0.5)) }
  }
  for (let j = j0 + 2; j > j0 - 2; j--) {
    const c = sett(j)
    if (c.d < FAN_R) return c.id
  }
  return sett(j0 - 2).id
}

function cobble(L: Lay, seed: Seed): void {
  const sFan = seed(Salt.Fan)
  const sEdging = seed(Salt.Edging)
  const sEdgingTone = seed(Salt.EdgingTone)
  const sSettTone = seed(Salt.SettTone)
  const sSpeck = seed(Salt.SettSpeck)
  const edging = (i: number): boolean => L.near(i, EDGING_DEPTH)
  laid(
    L,
    (x, y, i) => {
      if (!edging(i)) return fanSett(sFan, x, y)
      if (L.dv(i) <= L.dh(i)) return eid(sEdging, 1, Math.floor(x / EDGING_LEN), L.edgeRow(i, y))
      return eid(sEdging, 2, Math.floor(y / EDGING_LEN), L.edgeCol(i, x))
    },
    (e, i) => (edging(i) ? pick(EDGING, hash(sEdgingTone, e, 0, 0)) : pick(SETTS, hash(sSettTone, e, 0, 0))),
    COBBLE_STYLE,
  )
  L.each((x, y, i) => {
    if (L.own[i] === 0) return
    const r = hash(sSpeck, x, y, 0)
    if (r < 0.06) L.b.shade(x, y, 0.88)
    else if (r < 0.1) L.b.shade(x, y, 1.1)
  })
  L.shadow((x, y) => L.has(x, y), (x, y) => L.b.bare(x, y), 0.66)
}

function slab(L: Lay, seed: Seed): void {
  const b = L.b
  const sBreak = seed(Salt.SlabBreak)
  const sSlab = seed(Salt.Slab)
  const sTone = seed(Salt.SlabTone)
  const sBed = seed(Salt.Bed)
  const sSpeck = seed(Salt.SlabSpeck)
  const sGrass = seed(Salt.JointGrass)
  const sGrassTone = seed(Salt.JointGrassTone)
  const at = (x: number, y: number): { course: number; k: number; lx: number; ly: number } => {
    const q = Math.floor(y / COURSES)
    const r = y - q * COURSES
    const course = 2 * q + (r >= COURSE_A ? 1 : 0)
    const brk = (k: number): number => SLAB * k + Math.floor(hash(sBreak, course, k, 0) * SLAB_JITTER) - 4
    const k0 = Math.floor(x / SLAB)
    const k = x < brk(k0) ? k0 - 1 : x >= brk(k0 + 1) ? k0 + 1 : k0
    return { course, k, lx: x - brk(k), ly: r >= COURSE_A ? r - COURSE_A : r }
  }
  const { joint } = laid(
    L,
    (x, y) => {
      const s = at(x, y)
      return eid(sSlab, s.course, s.k, 0)
    },
    e => pick(SAND, hash(sTone, e, 0, 0)),
    SLAB_STYLE,
  )
  L.each((x, y, i) => {
    if (L.own[i] === 0) return
    if (joint(x, y)) {
      if (L.din[i] <= GRASS_DEPTH && noiseAt(sGrass, 6, x, y) > 0.45)
        b.put(x, y, JOINT_GRASS[Math.floor(hash(sGrassTone, x, y, 0) * JOINT_GRASS.length)], 1)
      return
    }
    const s = at(x, y)
    const e = eid(sSlab, s.course, s.k, 0)
    const a = 1 + Math.floor(hash(sBed, e, 1, 0) * 4)
    const bed =
      hash(sBed, e, 0, 0) < 0.35 &&
      s.ly === 2 + Math.floor(hash(sBed, e, 2, 0) * 6) &&
      s.lx >= a &&
      s.lx < a + 3 + Math.floor(hash(sBed, e, 3, 0) * 6)
    const r = hash(sSpeck, x, y, 0)
    b.shade(x, y, (bed ? 0.92 : 1) * (r < 0.05 ? 0.92 : r < 0.08 ? 1.06 : 1))
  })
  L.shadow((x, y) => L.has(x, y), (x, y) => b.bare(x, y), 0.66)
}

function rustic(L: Lay, seed: Seed): void {
  const b = L.b
  const sStone = seed(Salt.Stone)
  const sTone = seed(Salt.StoneTone)
  const sSpeck = seed(Salt.StoneSpeck)
  const sShore = seed(Salt.ShoreGrass)
  const cx0 = Math.floor(L.x0 / STONE) - 2
  const cy0 = Math.floor(L.y0 / STONE) - 2
  const cw = Math.floor((L.x0 + L.w) / STONE) + 3 - cx0
  const ch = Math.floor((L.y0 + L.h) / STONE) + 3 - cy0
  const centres = Array.from({ length: cw * ch }, (_, k) => {
    const ci = cx0 + (k % cw)
    const cj = cy0 + Math.floor(k / cw)
    const px = ci * STONE + STONE_OFF + hash(sStone, ci, cj, 0) * STONE_JITTER
    const py = cj * STONE + STONE_OFF + hash(sStone, ci, cj, 1) * STONE_JITTER
    return { px, py, id: eid(sStone, ci, cj, 2), on: L.has(Math.floor(px), Math.floor(py)) }
  })
  const ids = new Float64Array(L.w * L.h).fill(-1)
  const lit = new Float32Array(L.w * L.h)
  const y1 = Math.min(L.y0 + L.h, b.y0 + b.size)
  const x1 = Math.min(L.x0 + L.w, b.x0 + b.size)
  for (let y = Math.max(L.y0, b.y0 - 1); y < y1; y++) {
    for (let x = Math.max(L.x0, b.x0 - 1); x < x1; x++) {
      const i = L.i(x, y)
      const t = b.tile(x, y)
      if (t.pond || L.dout[i] > STONE_OUT || (t.paving !== 'none' && t.paving !== L.kind)) continue
      const ux = x + 0.5
      const uy = y + 0.5
      const cx = Math.floor(x / STONE) - cx0
      const cy = Math.floor(y / STONE) - cy0
      let d1 = Infinity
      let d2 = Infinity
      let best = 0
      for (let dj = -2; dj <= 2; dj++) {
        for (let di = -2; di <= 2; di++) {
          const k = (cy + dj) * cw + cx + di
          const c = centres[k]
          if (!c.on) continue
          const d = Math.sqrt((ux - c.px) ** 2 + (uy - c.py) ** 2)
          if (d < d1) {
            d2 = d1
            d1 = d
            best = k
          } else if (d < d2) d2 = d
        }
      }
      const inward = L.own[i] === 1 ? L.din[i] : 1 - L.dout[i]
      if (d2 - d1 < STONE_JOINT || d1 >= (inward >= STONE_DEEP ? STONE_INNER : STONE_REACH)) continue
      const c = centres[best]
      const s = ux - c.px + uy - c.py
      const rim = d2 - d1 < STONE_RIM
      const r = hash(sSpeck, x, y, 0)
      ids[i] = c.id
      lit[i] = (rim && s < -2 ? 1.06 : rim && s > 2 ? 0.9 : 1) * (r < 0.05 ? 0.93 : r < 0.08 ? 1.05 : 1)
    }
  }
  const stone = (x: number, y: number): boolean => L.inside(x, y) && ids[L.i(x, y)] >= 0
  L.shadow(stone, (x, y) => !stone(x, y) && (b.bare(x, y) || L.has(x, y)), 0.76)
  L.each((x, y, i) => {
    if (ids[i] >= 0) return b.put(x, y, pick(RUSTIC, hash(sTone, ids[i], 0, 0)), lit[i])
    if (L.own[i] === 1 && b.shore(x, y)) b.put(x, y, JOINT_GRASS[Math.floor(hash(sShore, x, y, 0) * JOINT_GRASS.length)], 1)
  })
}

const PAINTERS: { readonly [K in TileId]: (L: Lay, seed: Seed) => void } = {
  asphalt,
  brick,
  cobble,
  paved: slab,
  rustic,
}

export function paintPaving(
  seed: Seed,
  data: Uint8ClampedArray,
  col0: number,
  row0: number,
  n: number,
  tiles: readonly MeadowTile[],
): void {
  const b = new Block(data, tiles, col0, row0, n)
  ;[...new Set(tiles.flatMap(t => (t.paving === 'none' ? [] : [t.paving])))]
    .sort()
    .forEach(kind => PAINTERS[kind](new Lay(b, kind), seed))
}
