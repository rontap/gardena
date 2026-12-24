import type { Look } from '../axes.ts'

export type Vec = { readonly x: number; readonly y: number; readonly up: number }

export type Ray = { readonly from: Vec; readonly dir: Vec }

export type Lens = { readonly fovDegrees: number; readonly aspect: number }

export type ScreenPoint = { readonly right: number; readonly up: number }

export const SCREEN_CENTRE: ScreenPoint = { right: 0, up: 0 }

export function screenRay(eye: Vec, { yaw, pitch }: Look, lens: Lens, at: ScreenPoint): Ray {
  const tall = Math.tan((lens.fovDegrees * Math.PI) / 360)
  const side = at.right * tall * lens.aspect
  const rise = at.up * tall
  const ahead = Math.cos(pitch) - rise * Math.sin(pitch)
  const length = Math.sqrt(1 + side * side + rise * rise)
  return {
    from: eye,
    dir: {
      x: (side * Math.cos(yaw) - ahead * Math.sin(yaw)) / length,
      y: (-side * Math.sin(yaw) - ahead * Math.cos(yaw)) / length,
      up: (Math.sin(pitch) + rise * Math.cos(pitch)) / length,
    },
  }
}

export const lookRay = (eye: Vec, look: Look): Ray => screenRay(eye, look, { fovDegrees: 90, aspect: 1 }, SCREEN_CENTRE)

export const pointAt = ({ from, dir }: Ray, far: number): Vec => ({
  x: from.x + dir.x * far,
  y: from.y + dir.y * far,
  up: from.up + dir.up * far,
})
