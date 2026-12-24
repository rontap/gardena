import { pointAt, type Ray } from './ray.ts'
import { lines } from './tiles.ts'

export type Terrain = {
  readonly nodesPerTile: number
  readonly cut: 'north-east to south-west'
  readonly heightAt: (x: number, y: number) => number
}

export function groundHit(ray: Ray, { nodesPerTile, heightAt }: Terrain, far: number): number {
  const { from, dir } = ray
  const nextX = lines(from.x, dir.x, nodesPerTile)
  const nextY = lines(from.y, dir.y, nodesPerTile)
  const nextCut = lines(from.x + from.y, dir.x + dir.y, nodesPerTile)
  const aboveGround = (t: number): number => {
    const p = pointAt(ray, t)
    return p.up - heightAt(p.x, p.y)
  }
  let x = nextX()
  let y = nextY()
  let cut = nextCut()
  let start = 0
  let above = aboveGround(0)
  while (start < far) {
    const end = Math.min(x, y, cut, far)
    const then = aboveGround(end)
    if (above > 0 && then <= 0) return start + ((end - start) * above) / (above - then)
    if (x === end) x = nextX()
    if (y === end) y = nextY()
    if (cut === end) cut = nextCut()
    start = end
    above = then
  }
  return Infinity
}
