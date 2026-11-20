import type { Coord } from './building.ts'
import type { Point } from './walk.ts'

export const WALK = 6

export class Actor {
  x: number
  y: number
  work = 0

  constructor(x: number, y: number) {
    this.x = x
    this.y = y
  }

  get cell(): Coord {
    return { col: Math.floor(this.x), row: Math.floor(this.y) }
  }

  inside(at: Coord): boolean {
    return this.x >= at.col && this.x < at.col + 1 && this.y >= at.row && this.y < at.row + 1
  }

  follow(pts: Point[], step: number): void {
    let left = step
    while (pts.length > 0) {
      const p = pts[0]
      const dist = Math.hypot(p.x - this.x, p.y - this.y)
      if (dist > left) {
        this.x += ((p.x - this.x) / dist) * left
        this.y += ((p.y - this.y) / dist) * left
        return
      }
      this.x = p.x
      this.y = p.y
      left -= dist
      pts.shift()
    }
  }
}
