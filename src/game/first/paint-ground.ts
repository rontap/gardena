import {
  CanvasTexture,
  DataArrayTexture,
  LinearMipmapLinearFilter,
  NearestFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type Texture,
} from 'three'
import { hash, lerp, rgb, smooth, type Rgb } from '../view/paint.ts'

export const TEXELS = 48
export const SHEET = 512

const GREEN = [0x2b4a26, 0x345a2e, 0x3a6232, 0x43703a, 0x4a7c3f, 0x548843, 0x5f944a, 0x6ca052].map(rgb)
const DRY = [0x3e4a26, 0x4b5a2c, 0x596a33, 0x68783b, 0x788643, 0x88924c, 0x999d56, 0xaaa962].map(rgb)
const BARE = [0x3e3428, 0x4b4031, 0x594c3b, 0x675846, 0x756552, 0x83725e, 0x91806b, 0xa08e78].map(rgb)
const BANK = [0x3e3428, 0x4b4031, 0x4b4031, 0x675846, 0x756552, 0x83725e, 0x91806b, 0xa08e78].map(rgb)

const TUFTS = [
  ['l.l', 'd.d', '.D.'],
  ['..l..', 'l.d.l', 'd.d.d', '.DDD.'],
  ['.l..l', 'ld.ld', 'd.dd.', '.DD..'],
  ['l...', 'd.l.', 'dld.', '.DD.'],
  ['.l.l.', 'lLlLl', '.lLl.', '..d..'],
]
const PEBBLES = [
  ['.LL.', 'LLld', 'lldD', '.DD.'],
  ['.Ll.', 'LlldD', '.dDD.'],
  ['Ll', 'dD'],
]
const CRACKS = [
  ['D....', '.DD..', '...D.', '...DD'],
  ['..D', '.D.', 'D..', 'D..'],
]
const STEP: Record<string, number> = { D: -2, d: -1, l: 1, L: 2 }

type Look = { ramp: readonly Rgb[]; stamps: readonly (readonly string[])[]; step: number; share: number }

const LAYERS: readonly Look[] = [
  { ramp: GREEN, stamps: TUFTS, step: 8, share: 0.55 },
  { ramp: DRY, stamps: [...TUFTS.slice(0, 4), PEBBLES[2]], step: 10, share: 0.45 },
  { ramp: BARE, stamps: [...PEBBLES, ...CRACKS], step: 14, share: 0.5 },
  { ramp: BANK, stamps: PEBBLES, step: 16, share: 0.4 },
]

const wrap = (v: number): number => ((v % SHEET) + SHEET) % SHEET

function grid(seed: number, cell: number): Float32Array {
  const n = SHEET / cell
  const at = (i: number, j: number): number => hash(seed, i % n, j % n, 0)
  const out = new Float32Array(SHEET * SHEET)
  for (let y = 0; y < SHEET; y++) {
    const gy = Math.floor(y / cell)
    const fy = smooth((y + 0.5) / cell - gy)
    for (let x = 0; x < SHEET; x++) {
      const gx = Math.floor(x / cell)
      const fx = smooth((x + 0.5) / cell - gx)
      out[y * SHEET + x] = lerp(lerp(at(gx, gy), at(gx + 1, gy), fx), lerp(at(gx, gy + 1), at(gx + 1, gy + 1), fx), fy)
    }
  }
  return out
}

function stamped(seed: number, look: Look): Int8Array {
  const shift = new Int8Array(SHEET * SHEET)
  const n = Math.floor(SHEET / look.step)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (hash(seed, i, j, 0) >= look.share) continue
      const x = Math.floor((i + hash(seed, i, j, 1)) * look.step)
      const y = Math.floor((j + hash(seed, i, j, 2)) * look.step)
      look.stamps[Math.floor(hash(seed, i, j, 3) * look.stamps.length)].forEach((row, dy) =>
        [...row].forEach((c, dx) => {
          if (c in STEP) shift[wrap(y + dy) * SHEET + wrap(x + dx)] = STEP[c]
        }),
      )
    }
  }
  return shift
}

export function groundTexture(): DataArrayTexture {
  const size = SHEET * SHEET
  const data = new Uint8Array(size * 4 * LAYERS.length)
  const jitter = grid(90, 8)
  LAYERS.forEach((look, l) => {
    const tone = grid(l * 7 + 1, 128)
    const fine = grid(l * 7 + 2, 32)
    const speck = grid(l * 7 + 3, 4)
    const shift = stamped(l * 7 + 4, look)
    for (let k = 0; k < size; k++) {
      const t = tone[k] * 0.45 + fine[k] * 0.35 + speck[k] * 0.2
      const c = look.ramp[Math.min(7, Math.max(0, (t < 0.4 ? 3 : t > 0.6 ? 5 : 4) + shift[k]))]
      data.set([c[0], c[1], c[2], jitter[k] * 255], (l * size + k) * 4)
    }
  })
  const tex = new DataArrayTexture(data, SHEET, SHEET, LAYERS.length)
  tex.format = RGBAFormat
  return crisp(tex)
}

function crisp<T extends Texture>(tex: T): T {
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.magFilter = NearestFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export function canvasOf(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.imageSmoothingEnabled = false
  return { canvas, ctx }
}

export function sheetOf(canvas: HTMLCanvasElement): CanvasTexture {
  const tex = crisp(new CanvasTexture(canvas))
  tex.flipY = false
  return tex
}

export async function svgSheet(rows: readonly (readonly string[])[]): Promise<CanvasTexture> {
  const { canvas, ctx } = canvasOf(rows[0].length * TEXELS, rows.length * TEXELS)
  await Promise.all(
    rows.flatMap((row, j) =>
      row.map(async (svg, i) => {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
        const img = new Image()
        img.src = url
        await img.decode()
        ctx.drawImage(img, i * TEXELS, j * TEXELS, TEXELS, TEXELS)
        URL.revokeObjectURL(url)
      }),
    ),
  )
  return sheetOf(canvas)
}

const WATER = [0x28506e, 0x2f6489, 0x3d7ea6, 0x5793b0].map(rgb)
const RIPPLE = 256

export function waterTexture(): CanvasTexture {
  const { canvas, ctx } = canvasOf(RIPPLE, RIPPLE)
  const img = ctx.createImageData(RIPPLE, RIPPLE)
  const tone = grid(60, 64)
  const fine = grid(61, 16)
  for (let y = 0; y < RIPPLE; y++) {
    for (let x = 0; x < RIPPLE; x++) {
      const k = y * SHEET * 2 + x * 2
      const t = tone[k] * 0.6 + fine[k] * 0.4
      const c = WATER[t < 0.36 ? 1 : t > 0.7 ? 3 : 2]
      img.data.set([c[0], c[1], c[2], 255], (y * RIPPLE + x) * 4)
    }
  }
  ctx.putImageData(img, 0, 0)
  return sheetOf(canvas)
}
