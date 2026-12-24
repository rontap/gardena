import { JUMP_S } from '../defs/walk.ts'
import { Act } from '../sim/log.ts'
import type { World } from '../sim/world.ts'
import { vfxReduced } from '../view/vfx.ts'

const TALL = 0.55
const LAND_S = 0.12
const DIP = 0.05
const WHOLE_S = JUMP_S + LAND_S

export const hopHeight = (t: number): number => (t < JUMP_S ? (4 * TALL * t * (JUMP_S - t)) / JUMP_S ** 2 : 0)

const dipAt = (t: number): number => (t < JUMP_S || t > WHOLE_S || vfxReduced() ? 0 : DIP * Math.sin(((t - JUMP_S) / LAND_S) * Math.PI))

export class Hop {
  private t = WHOLE_S

  get up(): number {
    return hopHeight(this.t) - dipAt(this.t)
  }

  step(world: World, want: boolean, dt: number): void {
    this.t += dt
    if (!want || this.t < WHOLE_S) return
    world.commit({ a: Act.jump, t: world.now, p: world.local })
    this.t = 0
  }

  rest(): void {
    this.t = WHOLE_S
  }
}
