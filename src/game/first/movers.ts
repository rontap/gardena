import type { Animal } from '../sim/animal.ts'
import { houses } from '../sim/feature-animals/animals.ts'
import { hitchP, trailerCenter, trailerRear } from '../sim/feature-vehicles/vehicle.ts'
import type { SeatId, World } from '../sim/world.ts'
import type { HAT } from '../view/atlas.ts'
import { turnOf } from './axes.ts'
import type { Crowd } from './crowd.ts'
import { hopHeight } from './hop.ts'
import type { Relief } from './relief.ts'
import { Track, type Pose } from './walker.ts'

const HATS: typeof HAT = { 0: 0xd4a017, 1: 0xff3d8e, 2: 0x2de8ff, 3: 0xb85cff }
const SEAT_UP = 0.1
const STILL = 0.0005

type Leap = { left: number; at: number }

const grounded = (): Leap => ({ left: 0, at: -Infinity })

export class Movers {
  private readonly tracks = new Map<string, Track>()
  private readonly birds = new WeakMap<Animal, Track>()
  private readonly facing = new Map<SeatId, Pose>()
  private readonly leaps: { readonly [K in SeatId]: Leap } = { 0: grounded(), 1: grounded(), 2: grounded(), 3: grounded() }
  private seen = -1

  update(world: World, now: number): void {
    if (world.now === this.seen) return
    this.seen = world.now
    world.vehicles.forEach(v => {
      const id = `v${v.id}`
      if (v.pose.kind !== 'field') this.tracks.delete(id)
      else this.see(id, { x: v.pose.x, y: v.pose.y, heading: v.pose.heading }, now)
    })
    world.trailers.forEach(t => {
      const pull = t.pose
      if (pull.kind === 'attached') this.see(`t${t.id}`, { x: 0, y: 0, heading: pull.heading }, now)
    })
    world.seats.forEach(s => {
      this.see(`s${s.id}`, this.faced(s.id, s.actor.x, s.actor.y), now)
      const leap = this.leaps[s.id]
      if (s.jump > leap.left) leap.at = now
      leap.left = s.jump
    })
    houses(world).forEach(h =>
      h.animals.forEach(a => {
        const pose = { x: a.x, y: a.y, heading: (a.bearing * Math.PI) / 4 }
        const was = this.birds.get(a)
        if (was === undefined) this.birds.set(a, new Track(pose, now))
        else was.see(pose, now)
      }),
    )
  }

  pose(id: string, now: number): Pose {
    const track = this.tracks.get(id)
    if (track === undefined) throw new Error(id)
    return track.pose(now)
  }

  place(world: World, relief: Relief, crowd: Crowd, now: number): void {
    const put = (key: Parameters<Crowd['put']>[0], at: Pose, lift = 0, tint = 0xffffff): void =>
      crowd.put(key, at.x, relief.heightAt(at.x, at.y) + lift, at.y, turnOf(at.heading), tint)
    const person = (id: SeatId, at: Pose, lift: number): void => {
      put('actor:main', at, lift)
      put('actor:hat', at, lift, HATS[id])
    }
    world.vehicles.forEach(v => {
      if (v.pose.kind !== 'field') return
      const at = this.pose(`v${v.id}`, now)
      put(v.kind === 'tractor' ? 'prop-tractor:main' : 'prop-quad:main', at)
      if (v.pose.driver !== 'none' && v.pose.driver !== world.local) person(v.pose.driver, at, SEAT_UP)
      if (v.kind !== 'tractor' || v.hitch === 'none') return
      world.trailers
        .filter(t => t.id === v.hitch && t.pose.kind === 'attached')
        .forEach(t => {
          const { heading } = this.pose(`t${t.id}`, now)
          const hook = hitchP(at.x, at.y, at.heading)
          put(`prop-trailer-${t.kind}:main`, { ...trailerCenter(hook, heading), heading })
          put('prop-trailer-rake:main', { ...trailerRear(hook, heading), heading })
        })
    })
    world.seats
      .filter(s => s.id !== world.local && s.presence === 'in' && world.driverVehicle(s.id) === undefined)
      .forEach(s => person(s.id, this.pose(`s${s.id}`, now), hopHeight((now - this.leaps[s.id].at) / 1000)))
    houses(world).forEach(h =>
      h.animals.forEach(a => {
        const track = this.birds.get(a)
        if (track !== undefined && !a.inside) put('chicken:main', track.pose(now))
      }),
    )
  }

  private see(id: string, pose: Pose, now: number): void {
    const was = this.tracks.get(id)
    if (was === undefined) this.tracks.set(id, new Track(pose, now))
    else was.see(pose, now)
  }

  private faced(id: SeatId, x: number, y: number): Pose {
    const was = this.facing.get(id)
    const still = was !== undefined && Math.hypot(x - was.x, y - was.y) < STILL
    const heading = was === undefined ? Math.PI / 2 : still ? was.heading : Math.atan2(y - was.y, x - was.x)
    const pose = { x, y, heading }
    this.facing.set(id, pose)
    return pose
  }
}
