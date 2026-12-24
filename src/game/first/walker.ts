import { headingDelta } from '../sim/feature-vehicles/vehicle.ts'
import { sameStride, stepBody, type Point, type Stride } from '../sim/walk.ts'
import { DT_MAX, type World } from '../sim/world.ts'

const STEP_MS = DT_MAX * 1000
const KEEP_MS = 1000
const RESEND_MS = 1000
const SETTLE = 0.2
const JUMP = 1

export type Pose = Point & { heading: number }

export class Track {
  private from: Pose
  private to: Pose
  private at: number
  private gap = STEP_MS

  constructor(first: Pose, now: number) {
    this.from = first
    this.to = first
    this.at = now
  }

  see(next: Pose, now: number): void {
    const here = this.pose(now)
    this.from = Math.hypot(next.x - here.x, next.y - here.y) > JUMP ? next : here
    this.to = next
    this.gap = Math.min(STEP_MS * 3, Math.max(1, now - this.at))
    this.at = now
  }

  pose(now: number): Pose {
    const k = Math.min(1, (now - this.at) / this.gap)
    return {
      x: this.from.x + (this.to.x - this.from.x) * k,
      y: this.from.y + (this.to.y - this.from.y) * k,
      heading: this.from.heading + headingDelta(this.from.heading, this.to.heading) * k,
    }
  }
}

export class Walker {
  x: number
  y: number
  private past: (Point & { at: number })[] = []
  private readonly off: Point = { x: 0, y: 0 }
  private sent: Stride = 'none'
  private sentAt = -Infinity
  private lag = 0
  private waiting = false
  private seen: number

  constructor(world: World) {
    const { actor } = world.seats[world.local]
    this.x = actor.x
    this.y = actor.y
    this.seen = world.now
  }

  send(world: World, want: Stride, now: number): void {
    const { stride } = world.seats[world.local]
    if (this.waiting && sameStride(stride, this.sent)) {
      this.lag = now - this.sentAt
      this.waiting = false
    }
    if (sameStride(want, stride) && !this.waiting) return
    const wait = sameStride(want, this.sent) ? RESEND_MS : STEP_MS
    if (now - this.sentAt < wait) return
    world.stride(want)
    this.sent = want
    this.sentAt = now
    this.waiting = true
  }

  follow(world: World, at: Point): void {
    this.x = at.x
    this.y = at.y
    this.past = []
    this.off.x = 0
    this.off.y = 0
    this.seen = world.now
  }

  step(world: World, want: Stride, now: number, dt: number): void {
    if (want !== 'none') {
      const next = stepBody(world, this, want, Math.min(dt * world.cheatSpeed * world.pace, DT_MAX * 2), 'first')
      this.x = next.x
      this.y = next.y
    }
    this.past.push({ x: this.x, y: this.y, at: now })
    while (this.past[0].at < now - KEEP_MS) this.past.shift()
    if (world.now !== this.seen) this.check(world, now)
    const k = Math.min(1, dt / SETTLE)
    const dx = this.off.x * k
    const dy = this.off.y * k
    this.off.x -= dx
    this.off.y -= dy
    this.x += dx
    this.y += dy
    this.past.forEach(p => {
      p.x += dx
      p.y += dy
    })
  }

  private check(world: World, now: number): void {
    this.seen = world.now
    const { actor } = world.seats[world.local]
    const later = this.past.findIndex(p => p.at >= now - this.lag)
    const was = this.past[later]
    const dx = actor.x - was.x
    const dy = actor.y - was.y
    if (Math.hypot(dx, dy) > JUMP) {
      this.follow(world, actor)
      return
    }
    this.off.x = dx
    this.off.y = dy
  }
}
