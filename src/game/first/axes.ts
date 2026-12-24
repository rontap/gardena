import { headingOf, type Stride } from '../sim/walk.ts'

export type Look = { yaw: number; pitch: number }

export type Held = { w: boolean; a: boolean; s: boolean; d: boolean }

export const noKeys = (): Held => ({ w: false, a: false, s: false, d: false })

export const QUARTER = Math.PI / 2

export const turnOf =(heading: number): number => -heading

export function strideOf(held: Held, yaw: number): Stride {
  const ahead = Number(held.w) - Number(held.s)
  const side = Number(held.d) - Number(held.a)
  if (ahead === 0 && side === 0) return 'none'
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return headingOf(side * cos - ahead * sin, -side * sin - ahead * cos)
}
