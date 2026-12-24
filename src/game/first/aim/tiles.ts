import type { Coord } from '../../sim/building.ts'
import type { Ray } from './ray.ts'

export type Crossed = Coord & { readonly enter: number }

export function lines(from: number, rate: number, perTile: number): () => number {
  if (rate === 0) return () => Infinity
  const step = Math.sign(rate)
  let line = rate > 0 ? Math.floor(from * perTile) : Math.ceil(from * perTile)
  return () => {
    line += step
    return (line / perTile - from) / rate
  }
}

const first = (from: number, rate: number): number => (rate < 0 ? Math.ceil(from) - 1 : Math.floor(from))

export function* tilesAlong({ from, dir }: Ray, far: number): Generator<Crossed> {
  const nextX = lines(from.x, dir.x, 1)
  const nextY = lines(from.y, dir.y, 1)
  let col = first(from.x, dir.x)
  let row = first(from.y, dir.y)
  let x = nextX()
  let y = nextY()
  let enter = 0
  while (enter < far) {
    yield { col, row, enter }
    enter = Math.min(x, y)
    if (x === enter) {
      col += Math.sign(dir.x)
      x = nextX()
    }
    if (y === enter) {
      row += Math.sign(dir.y)
      y = nextY()
    }
  }
}
