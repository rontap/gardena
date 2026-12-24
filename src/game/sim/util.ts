export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function tileVariant(col: number, row: number, n: number, salt = 0): number {
  let h = (Math.imul(col, 374761393) + Math.imul(row, 668265263) + Math.imul(salt, 951274213)) >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 2246822519)
  h ^= h >>> 13
  h = Math.imul(h, 3266489917)
  h ^= h >>> 16
  return (h >>> 0) % n
}

export function never(x: never): never {
  throw new Error(JSON.stringify(x))
}

export function originOrder(a: { row: number; col: number }, b: { row: number; col: number }): number {
  return a.row === b.row ? a.col - b.col : a.row - b.row
}
