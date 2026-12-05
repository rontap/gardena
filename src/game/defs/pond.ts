export type PondStep = readonly [number, number]

export type PondTier = {
  readonly perDay: number
  readonly fillMul: number
  readonly steps: readonly PondStep[]
}

export const POND_NEAR: PondTier = {
  perDay: 1.5,
  fillMul: 1.4,
  steps: [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
}

export const POND_FAR: PondTier = {
  perDay: 0.75,
  fillMul: 1.2,
  steps: [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ],
}

export const POND_TIERS: readonly PondTier[] = [POND_NEAR, POND_FAR]

export const POND_SIZE_PAD = 1
export const POND_SIZE_FULL = 8

export const POND_FILL = 2

export function pondSizeMul(tiles: number): number {
  return Math.min(1, (tiles + POND_SIZE_PAD) / (POND_SIZE_FULL + POND_SIZE_PAD))
}
