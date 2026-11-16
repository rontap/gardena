import { Texture } from 'pixi.js'
import { HARD_MAX, VERY_HARD_MAX } from '../sim/noise.ts'
import type { Spatial } from '../sim/rng.ts'

export const UNITS = 24
export const RING = 2

export type MeadowTile = { hard: number; pond: boolean; paved: boolean; alpha: number }

type Rgb = readonly [number, number, number]

const MARGIN = 10
const BLUR = 9

const rgb = (hex: number): Rgb => [hex >> 16, (hex >> 8) & 255, hex & 255]

const GREEN = [0x2b4a26, 0x345a2e, 0x3a6232, 0x43703a, 0x4a7c3f, 0x548843, 0x5f944a, 0x6ca052].map(rgb)
const DRY = [0x3e4a26, 0x4b5a2c, 0x596a33, 0x68783b, 0x788643, 0x88924c, 0x999d56, 0xaaa962].map(rgb)
const BARE = [0x3e3428, 0x4b4031, 0x594c3b, 0x675846, 0x756552, 0x83725e, 0x91806b, 0xa08e78].map(rgb)
const RAMPS = [GREEN, DRY, BARE]
const STONE = [0x463e34, 0x685b4b, 0x897861, 0xa79681].map(rgb)
const WATER = [0xa9d0dc, 0x5793b0, 0x3d7ea6, 0x2f6489, 0x28506e].map(rgb)
const BANK = [0x675846, 0x756552, 0x83725e, 0x4b4031].map(rgb)
const PETALS = [0xcfc6b0, 0xd4a017, 0xd4788c, 0x8a5aa8].map(rgb)
const HEART = rgb(0xd4a017)
const HEART_ON_YELLOW = rgb(0xcfc6b0)

const INK: Record<string, Rgb> = {
  P: rgb(0x5f944a),
  p: rgb(0x3a6232),
  f: rgb(0xd4788c),
  h: rgb(0xcfc6b0),
  S: rgb(0x3a6232),
  s: rgb(0x4a7c3f),
  l: rgb(0x6ca052),
  c: rgb(0x6b4423),
}
const STEP: Record<string, number> = { D: -2, d: -1, l: 1, L: 2 }

const TUFTS = [
  ['l.l', 'd.d', '.D.'],
  ['..l..', 'l.d.l', 'd.d.d', '.DDD.'],
  ['.l..l', 'ld.ld', 'd.dd.', '.DD..'],
  ['l...', 'd.l.', 'dld.', '.DD.'],
]
const TALL = [
  ['..L...L..', '.ld..ld.L', '.d.ld.dld', 'ld.d.d.d.', 'd.dd.dd.d', '.dDDdDDd.', '..DDDDD..'],
  ['...L.....', '.L.d..L..', '.d.dl.dl.', 'ld.d.dd.d', 'd.dddd.d.', '.DDDDDDD.'],
]
const CLOVER = ['.l.l.', 'lLlLl', '.lLl.', '..d..']
const PAD = ['.PP..', 'PPP.P', 'PPPPp', '.ppp.']
const PAD_FLOWER = ['.Pf..', 'PfhfP', 'PPfPp', '.ppp.']
const REEDS = [
  ['c....', 'c..c.', 's..c.', 's.ls.', 'sl.s.', 'Sl.sl', 'S.lSl', 'SSSSS'],
  ['...c.', '...c.', '.l.s.', '.l.s.', 'ls.sl', 'lsSsl', 'SsSSs', '.SSS.'],
  ['..l..', 'c.l..', 'c.s.l', 's.s.l', 'sSs.s', 'SSsls', 'SSSSS', '.....'],
]

const TONE_CELL = 168
const TONE_DARK = 0.36
const TONE_LIGHT = 0.63
const EDGE_WOBBLE = 0.12
const DRY_AT = 0.3
const BARE_AT = 0.92
const TUFT_CELL = 72
const TALL_CELL = 96
const BLOOM_CELL = 120
const BLOOM_AT = 0.57
const BLOOM_SOFT = 0.25
const FLOWERS = 0.5
const SINGLES = 0.012
const TUFTS_N = 0.7
const TALL_N = 0.6
const CLOVER_N = 0.6
const STONES_N = 0.5

const Salt = {
  Tone: 1,
  ToneFine: 2,
  Wobble: 3,
  Jitter: 4,
  Meadow: 5,
  Tall: 6,
  Bloom: 7,
  Kind: 8,
  Shore: 9,
  Mottle: 10,
  Reedy: 11,
  Tufts: 12,
  TallTufts: 13,
  Clover: 14,
  Flowers: 15,
  Stones: 16,
  Glints: 17,
  Pads: 18,
  Reeds: 19,
  Octave: 100,
} as const

const smooth = (t: number): number => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

const mix = (h: number): number => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return h ^ (h >>> 16)
}

const hash = (seed: number, a: number, b: number, c: number): number =>
  (mix(mix(mix(seed + Math.imul(a, 374761393)) + Math.imul(b, 668265263)) + Math.imul(c, 951274213)) >>> 0) /
  4294967296

function noiseAt(seed: number, cell: number, x: number, y: number): number {
  const gx = (x + 0.5) / cell
  const gy = (y + 0.5) / cell
  const ix = Math.floor(gx)
  const iy = Math.floor(gy)
  const fx = smooth(gx - ix)
  const fy = smooth(gy - iy)
  return lerp(
    lerp(hash(seed, ix, iy, 0), hash(seed, ix + 1, iy, 0), fx),
    lerp(hash(seed, ix, iy + 1, 0), hash(seed, ix + 1, iy + 1, 0), fx),
    fy,
  )
}

type Mark = readonly [number, number, number]

const marks = (rows: readonly string[]): readonly Mark[] =>
  rows.flatMap((row, j) =>
    [...row].flatMap((c, i): Mark[] => (c in STEP ? [[i - Math.floor(row.length / 2), j - rows.length + 1, STEP[c]]] : [])),
  )

const TUFT_MARKS = TUFTS.map(marks)
const TALL_MARKS = TALL.map(marks)
const CLOVER_MARKS = marks(CLOVER)

function noiseGrid(seed: number, cell: number, x0: number, y0: number, w: number, h: number): Float32Array {
  const lx = Math.floor((x0 + 0.5) / cell)
  const ly = Math.floor((y0 + 0.5) / cell)
  const lw = Math.floor((x0 + w + 0.5) / cell) - lx + 2
  const lh = Math.floor((y0 + h + 0.5) / cell) - ly + 2
  const lat = new Float32Array(lw * lh)
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) lat[j * lw + i] = hash(seed, lx + i, ly + j, 0)
  const ix = new Int32Array(w)
  const fx = new Float32Array(w)
  for (let i = 0; i < w; i++) {
    const g = (x0 + i + 0.5) / cell
    ix[i] = Math.floor(g) - lx
    fx[i] = smooth(g - Math.floor(g))
  }
  const out = new Float32Array(w * h)
  for (let j = 0; j < h; j++) {
    const g = (y0 + j + 0.5) / cell
    const r = (Math.floor(g) - ly) * lw
    const fy = smooth(g - Math.floor(g))
    for (let i = 0; i < w; i++) {
      const k = r + ix[i]
      out[j * w + i] = lerp(lerp(lat[k], lat[k + 1], fx[i]), lerp(lat[k + lw], lat[k + lw + 1], fx[i]), fy)
    }
  }
  return out
}

function boxBlur(a: Float32Array, w: number, h: number, r: number): Float32Array {
  const n = 2 * r + 1
  const at = (v: number, max: number): number => (v < 0 ? 0 : v > max ? max : v)
  const mid = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    let acc = 0
    for (let x = -r; x <= r; x++) acc += a[y * w + at(x, w - 1)]
    for (let x = 0; x < w; x++) {
      mid[y * w + x] = acc / n
      acc += a[y * w + at(x + r + 1, w - 1)] - a[y * w + at(x - r, w - 1)]
    }
  }
  const out = new Float32Array(w * h)
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += mid[at(y, h - 1) * w + x]
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n
      acc += mid[at(y + r + 1, h - 1) * w + x] - mid[at(y - r, h - 1) * w + x]
    }
  }
  return out
}

function scatter(
  seed: number,
  step: number,
  xa: number,
  ya: number,
  xb: number,
  yb: number,
  visit: (x: number, y: number, roll: (k: number) => number) => void,
): void {
  for (let cy = Math.floor(ya / step); cy * step < yb; cy++) {
    for (let cx = Math.floor(xa / step); cx * step < xb; cx++) {
      const roll = (k: number): number => hash(seed, cx, cy, k)
      visit(cx * step + Math.floor(roll(0) * step), cy * step + Math.floor(roll(1) * step), roll)
    }
  }
}

export function paintMeadow(rand: Spatial, col0: number, row0: number, n: number, tiles: readonly MeadowTile[]): Texture {
  const seed = (salt: number): number => Math.floor(rand.at(salt) * 4294967296)
  const size = n * UNITS
  const x0 = col0 * UNITS
  const y0 = row0 * UNITS
  const span = n + 2 * RING
  const pw = size + 2 * MARGIN
  const px0 = x0 - MARGIN
  const py0 = y0 - MARGIN
  const at = (x: number, y: number): number => (y - py0) * pw + x - px0

  const dry = new Float32Array(pw * pw)
  for (let j = 0; j < pw; j++) {
    const ty = (py0 + j + 0.5) / UNITS - 0.5 - (row0 - RING)
    const tj = Math.min(span - 2, Math.max(0, Math.floor(ty)))
    const fy = clamp01(ty - tj)
    for (let i = 0; i < pw; i++) {
      const tx = (px0 + i + 0.5) / UNITS - 0.5 - (col0 - RING)
      const ti = Math.min(span - 2, Math.max(0, Math.floor(tx)))
      const fx = clamp01(tx - ti)
      const hard = lerp(
        lerp(tiles[tj * span + ti].hard, tiles[tj * span + ti + 1].hard, fx),
        lerp(tiles[(tj + 1) * span + ti].hard, tiles[(tj + 1) * span + ti + 1].hard, fx),
        fy,
      )
      dry[j * pw + i] = clamp01((HARD_MAX - (1 - hard)) / (HARD_MAX - VERY_HARD_MAX * 0.4))
    }
  }
  const fbm = (salt: number, cell: number): ((x: number, y: number) => number) => {
    const a = seed(salt)
    const b = seed(salt + Salt.Octave)
    return (x, y) => (noiseAt(a, cell, x, y) + 0.5 * noiseAt(b, cell / 2, x, y)) / 1.5
  }
  const meadow = fbm(Salt.Meadow, TUFT_CELL)
  const tall = fbm(Salt.Tall, TALL_CELL)
  const bloom = fbm(Salt.Bloom, BLOOM_CELL)
  const kindSeed = seed(Salt.Kind)
  const fillTile = (mask: Float32Array, w: number, ox: number, oy: number, k: number): void => {
    const left = (col0 - RING + (k % span)) * UNITS - ox
    const top = (row0 - RING + Math.floor(k / span)) * UNITS - oy
    for (let j = Math.max(0, top); j < Math.min(w, top + UNITS); j++) {
      mask.fill(1, j * w + Math.max(0, left), j * w + Math.min(w, left + UNITS))
    }
  }
  const pondNext = (k: number): boolean => {
    const i = k % span
    const j = Math.floor(k / span)
    return (
      (i > 0 && tiles[k - 1].pond) ||
      (i < span - 1 && tiles[k + 1].pond) ||
      (j > 0 && tiles[k - span].pond) ||
      (j < span - 1 && tiles[k + span].pond)
    )
  }
  const pond = new Float32Array(pw * pw)
  const wet = new Uint8Array(pw * pw)
  if (tiles.some(t => t.pond)) {
    const bx0 = px0 - 2 * BLUR
    const by0 = py0 - 2 * BLUR
    const bw = pw + 4 * BLUR
    const mask = new Float32Array(bw * bw)
    tiles.forEach((t, k) => {
      if (t.pond || (t.paved && pondNext(k))) fillTile(mask, bw, bx0, by0, k)
    })
    const blurred = boxBlur(boxBlur(mask, bw, bw, BLUR), bw, bw, BLUR)
    const shore = noiseGrid(seed(Salt.Shore), 6, px0, py0, pw, pw)
    for (let j = 0; j < pw; j++) {
      for (let i = 0; i < pw; i++) {
        const s = blurred[(j + 2 * BLUR) * bw + i + 2 * BLUR] + (shore[j * pw + i] - 0.5) * 0.16
        pond[j * pw + i] = s
        wet[j * pw + i] = s > 0.6 ? 2 : s > 0.4 ? 1 : 0
      }
    }
  }
  const water = (x: number, y: number): boolean => wet[at(x, y)] === 2
  const bank = (x: number, y: number): boolean => wet[at(x, y)] === 1
  const edge = (x: number, y: number): boolean =>
    bank(x, y) && (water(x + 1, y) || water(x - 1, y) || water(x, y + 1) || water(x, y - 1))
  const shaded = (x: number, y: number): boolean => !(water(x, y - 1) && water(x, y - 2))

  const shift = new Int8Array(size * size)
  const over = new Int32Array(size * size).fill(-1)
  const inside = (x: number, y: number): boolean => x >= x0 && y >= y0 && x < x0 + size && y < y0 + size
  const putShift = (x: number, y: number, s: number): void => {
    if (inside(x, y)) shift[(y - y0) * size + x - x0] = s
  }
  const put = (x: number, y: number, c: Rgb): void => {
    if (inside(x, y)) over[(y - y0) * size + x - x0] = (c[0] << 16) | (c[1] << 8) | c[2]
  }
  const stamp = (x: number, y: number, list: readonly Mark[]): void => list.forEach(([dx, dy, s]) => putShift(x + dx, y + dy, s))
  const pick = <T,>(list: readonly T[], roll: number): T => list[Math.min(list.length - 1, Math.floor(roll * list.length))]
  const open = (x: number, y: number): boolean => pond[at(x, y)] < 0.36

  const xa = px0
  const ya = py0
  const xb = x0 + size + MARGIN
  const yb = y0 + size + MARGIN
  scatter(seed(Salt.Tufts), 6, xa, ya, xb, yb, (x, y, roll) => {
    if (!open(x, y) || roll(2) >= TUFTS_N * Math.max(0, meadow(x, y) - 0.3) * 1.6) return
    stamp(x, y, pick(TUFT_MARKS, roll(3)))
  })
  scatter(seed(Salt.TallTufts), 8, xa, ya, xb, yb, (x, y, roll) => {
    if (!open(x, y) || roll(2) >= TALL_N * Math.max(0, (tall(x, y) - 0.55) * 4) * (1 - dry[at(x, y)])) return
    stamp(x, y, pick(TALL_MARKS, roll(3)))
  })
  scatter(seed(Salt.Clover), 4, xa, ya, xb, yb, (x, y, roll) => {
    if (!open(x, y) || roll(2) >= CLOVER_N * Math.max(0, (meadow(x, y) - 0.62) * 5) * (1 - dry[at(x, y)])) return
    stamp(x, y, CLOVER_MARKS)
  })
  scatter(seed(Salt.Flowers), 6, xa, ya, xb, yb, (x, y, roll) => {
    const k = clamp01((bloom(x, y) - BLOOM_AT) / BLOOM_SOFT) ** 1.5
    if (!open(x, y) || roll(2) >= (FLOWERS * k + SINGLES) * (1 - dry[at(x, y)])) return
    const own = pick(PETALS, noiseAt(kindSeed, BLOOM_CELL * 1.3, x, y))
    const petal = roll(3) < 0.85 ? own : pick(PETALS, roll(4))
    const bud = roll(5) < 0.15 + 0.6 * k ? 2 : roll(6) < 0.5 ? 1 : 0
    if (bud === 0) {
      put(x, y, petal)
      putShift(x, y + 1, -1)
    } else if (bud === 1) {
      put(x, y, petal)
      put(x + 1, y, petal)
      putShift(x, y + 1, -1)
      putShift(x + 1, y + 1, -2)
    } else {
      put(x, y - 1, petal)
      put(x - 1, y, petal)
      put(x + 1, y, petal)
      put(x, y + 1, petal)
      put(x, y, petal === PETALS[1] ? HEART_ON_YELLOW : HEART)
      putShift(x + 1, y + 2, -2)
    }
  })
  scatter(seed(Salt.Stones), 8, xa, ya, xb, yb, (x, y, roll) => {
    if (!open(x, y) || roll(2) >= STONES_N * Math.max(0, dry[at(x, y)] - 0.4) * 2.5) return
    const w = 4 + Math.floor(roll(3) * 4)
    const h = 3 + Math.floor(roll(4) * 2)
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue
        const lit = i + j < (w + h) / 2 - 1
        const c = (i === 1 || j === 0) && lit ? 3 : lit ? 2 : 1
        put(x + i, y + j, STONE[j === h - 1 || i === w - 1 ? Math.min(c, 1) : c])
      }
    }
    for (let i = 1; i < w; i++) putShift(x + i, y + h, -2)
  })
  const tone = noiseGrid(seed(Salt.Tone), TONE_CELL, x0, y0, size, size)
  const fine = noiseGrid(seed(Salt.ToneFine), TONE_CELL / 2, x0, y0, size, size)
  const wobble = noiseGrid(seed(Salt.Wobble), 5, x0, y0, size, size)
  const jitter = noiseGrid(seed(Salt.Jitter), 4, x0, y0, size, size)
  const mottle = noiseGrid(seed(Salt.Mottle), 2.5, x0, y0, size, size)
  const reedy = noiseGrid(seed(Salt.Reedy), 30, xa, ya, pw, pw)
  const quay = (x: number, y: number): number => {
    const tc = Math.floor(x / UNITS)
    const tr = Math.floor(y / UNITS)
    const k = (tr - row0 + RING) * span + tc - col0 + RING
    if (!tiles[k].pond) return UNITS
    const lx = x - tc * UNITS
    const ly = y - tr * UNITS
    return Math.min(
      tiles[k - 1].paved ? lx : UNITS,
      tiles[k + 1].paved ? UNITS - 1 - lx : UNITS,
      tiles[k - span].paved ? ly : UNITS,
      tiles[k + span].paved ? UNITS - 1 - ly : UNITS,
    )
  }
  const data = new Uint8ClampedArray(size * size * 4)
  const write = (k: number, c: Rgb): void => {
    data[k * 4] = c[0]
    data[k * 4 + 1] = c[1]
    data[k * 4 + 2] = c[2]
  }
  for (let j = 0; j < size; j++) {
    const y = y0 + j
    const trow = ((j / UNITS) | 0) + RING
    for (let i = 0; i < size; i++) {
      const k = j * size + i
      const x = x0 + i
      const p = at(x, y)
      const s = pond[p]
      const q = wet[p] === 0 ? UNITS : quay(x, y)
      if (q < 4) {
        const face = (x + y) % 7 === 0 ? STONE[1] : STONE[2]
        write(k, q === 0 ? STONE[3] : q === 1 ? face : q === 2 ? STONE[1] : wet[p] === 2 ? WATER[4] : BANK[3])
      } else if (wet[p] === 2) {
        write(k, shaded(x, y) ? WATER[4] : s > 0.92 ? WATER[3] : s > 0.75 ? WATER[2] : WATER[1])
      } else if (wet[p] === 1) {
        const m = mottle[k]
        write(k, edge(x, y) ? BANK[3] : s < 0.47 ? DRY[3] : m > 0.6 ? BANK[2] : m < 0.35 ? BANK[0] : BANK[1])
      } else if (over[k] >= 0) {
        write(k, rgb(over[k]))
      } else {
        const t = (tone[k] + 0.5 * fine[k]) / 1.5 + (wobble[k] - 0.5) * EDGE_WOBBLE
        const d = dry[p] + (jitter[k] - 0.5) * 0.3
        const ramp = RAMPS[d > BARE_AT ? 2 : d > DRY_AT ? 1 : 0]
        write(k, ramp[Math.min(7, Math.max(0, (t < TONE_DARK ? 3 : t > TONE_LIGHT ? 5 : 4) + shift[k]))])
      }
      data[k * 4 + 3] = Math.round(tiles[trow * span + ((i / UNITS) | 0) + RING].alpha * 255)
    }
  }
  const putFinal = (x: number, y: number, c: Rgb): void => {
    if (inside(x, y)) write((y - y0) * size + x - x0, c)
  }
  const pasteFinal = (x: number, y: number, rows: readonly string[]): void =>
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c in INK) putFinal(x + i, y + j, INK[c])
      }),
    )
  const deep = (x: number, y: number): boolean => water(x, y) && pond[at(x, y)] > 0.72
  scatter(seed(Salt.Glints), 13, xa, ya, xb - 4, yb, (x, y, roll) => {
    if (!deep(x, y)) return
    const len = 2 + Math.floor(roll(2) * 3)
    for (let k = 0; k < len; k++) if (water(x + k, y) && !shaded(x + k, y)) putFinal(x + k, y, WATER[0])
  })
  scatter(seed(Salt.Pads), 16, xa, ya, xb, yb, (x, y, roll) => {
    if (deep(x, y)) pasteFinal(x - 2, y - 2, roll(2) < 0.7 ? PAD : PAD_FLOWER)
  })
  const reeds = seed(Salt.Reeds)
  for (let y = y0 - 1; y < y0 + size + 8; y++) {
    for (let x = x0 - 3; x < x0 + size + 3; x++) {
      if (!edge(x, y) || reedy[at(x, y)] <= 0.45 || hash(reeds, x, y, 0) >= 0.25) continue
      pasteFinal(x - 2, y - 7, pick(REEDS, hash(reeds, x, y, 1)))
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.putImageData(new ImageData(data, size, size), 0, 0)
  const tex = Texture.from(canvas)
  tex.source.scaleMode = 'nearest'
  tex.source.autoGenerateMipmaps = false
  return tex
}
