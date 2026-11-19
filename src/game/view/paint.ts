export const UNITS = 24
export const RING = 2

export type Rgb = readonly [number, number, number]

export const rgb = (hex: number): Rgb => [hex >> 16, (hex >> 8) & 255, hex & 255]

export const smooth = (t: number): number => t * t * (3 - 2 * t)
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

const mix = (h: number): number => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return h ^ (h >>> 16)
}

export const hash = (seed: number, a: number, b: number, c: number): number =>
  (mix(mix(mix(seed + Math.imul(a, 374761393)) + Math.imul(b, 668265263)) + Math.imul(c, 951274213)) >>> 0) /
  4294967296

export function noiseAt(seed: number, cell: number, x: number, y: number): number {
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
