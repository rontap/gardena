export type Camera = { x: number; y: number; scale: number }

export const TILE = 48
export const EDGE_PAD = 4
export const DROP_FACE = 33
export const DROP_INSET = 4
export const DROP_STEP = 6

export function clampCam(
  c: Camera,
  b: { col0: number; row0: number; col1: number; row1: number },
): Camera {
  const scale = Math.min(3, Math.max(0.5, c.scale))
  return {
    x: Math.min(b.col1, Math.max(b.col0, c.x)),
    y: Math.min(b.row1, Math.max(b.row0, c.y)),
    scale,
  }
}
