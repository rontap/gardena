import { Matrix4, Vector3 } from 'three'
import type { ShapeKey } from '../defs/shape.ts'
import type { Coord } from '../sim/building.ts'
import type { Stand } from '../sim/stand.ts'
import type { World } from '../sim/world.ts'
import { atWork } from '../view/effects.ts'
import { hash } from '../view/paint.ts'
import { vfxReduced } from '../view/vfx.ts'
import { QUARTER } from './axes.ts'
import type { Crowd } from './crowd.ts'
import { fileOf, type Look, type Looks, type Motion } from './looks.ts'
import type { Relief } from './relief.ts'

const EASE_S = 0.6
const SEEN = 64
const APART_S = 60
const LEVER_PRESS = 0.5

const TURNING: { readonly [K in ShapeKey]?: (weight: number) => number } = {
  'prop-tap:lever': weight => -LEVER_PRESS * weight,
}

export type Machine = {
  readonly at: Coord
  readonly stand: Stand
  readonly tall: number
  readonly motion: Motion | 'none'
  readonly spot: Matrix4
  weight: number
  turned: number
}

const ease = (w: number): number => w * w * (3 - 2 * w)

export class Machines {
  private readonly looks: Looks
  private known = new Map<string, Machine>()
  private readonly full = new Matrix4()
  private readonly swing = new Matrix4()

  constructor(looks: Looks) {
    this.looks = looks
  }

  moves({ keys }: Stand): boolean {
    return this.looks.motions.has(fileOf(keys[0])) || keys.some(key => key in TURNING)
  }

  rebuild(world: World, relief: Relief, built: readonly Stand[]): void {
    const was = this.known
    this.known = new Map(
      built
        .filter(stand => this.moves(stand) || world.machines.has(`${stand.base.col},${stand.base.row}`))
        .map(stand => {
          const { base, keys, origin, turn } = stand
          const file = fileOf(keys[0])
          const id = `${base.col},${base.row},${file}`
          const at = { col: base.col, row: base.row }
          const { weight, turned } = was.has(id)
            ? was.get(id)!
            : { weight: Number(atWork(world, at)), turned: hash(world.seed, base.col, base.row, 0) * APART_S }
          return [
            id,
            {
              at,
              stand,
              tall: Math.max(...keys.map(key => this.look(key).tall)),
              motion: this.looks.motions.has(file) ? this.looks.motions.get(file)! : 'none',
              spot: new Matrix4()
                .makeRotationY(-turn * QUARTER)
                .setPosition(origin.x, relief.heightAt(base.col + base.w / 2, base.row + base.h / 2), origin.y),
              weight,
              turned,
            },
          ]
        }),
    )
  }

  place(world: World, crowd: Crowd, eye: Vector3, dt: number, each: (m: Machine) => void): void {
    const still = vfxReduced()
    this.known.forEach(m => {
      const step = still ? 1 : dt / EASE_S
      m.weight = atWork(world, m.at) ? Math.min(1, m.weight + step) : Math.max(0, m.weight - step)
      if (Math.hypot(m.at.col - eye.x, m.at.row - eye.z) > SEEN) return
      if (!still) m.turned += m.motion === 'none' ? dt * ease(m.weight) : dt
      this.draw(crowd, m)
      each(m)
    })
  }

  outlet({ motion, spot }: Machine, name: string, into: Vector3): boolean {
    if (motion === 'none') return false
    const node = motion.clip.find(name)
    if (node === -1) return false
    into.setFromMatrixPosition(motion.clip.at(node)).applyMatrix4(spot)
    return true
  }

  private look(key: ShapeKey): Look {
    return this.looks.of.get(key)!
  }

  private draw(crowd: Crowd, m: Machine): void {
    const { motion, stand, spot } = m
    if (!this.moves(stand)) return
    if (motion === 'none' || m.weight === 0) {
      stand.keys.forEach(key => this.rest(crowd, m, key))
      return
    }
    motion.clip.pose(m.turned, ease(m.weight))
    motion.pieces.forEach(({ node, piece }) =>
      crowd.set(piece, stand.origin.x, stand.origin.y, this.full.multiplyMatrices(spot, motion.clip.at(node))),
    )
  }

  private rest(crowd: Crowd, { stand, spot, motion, weight }: Machine, key: ShapeKey): void {
    const { pieces, hub } = this.look(key)
    const turn = TURNING[key]
    this.swing.copy(spot)
    if (turn !== undefined && motion === 'none') {
      this.swing
        .multiply(this.full.makeTranslation(hub))
        .multiply(this.full.makeRotationZ(turn(ease(weight))))
        .multiply(this.full.makeTranslation(-hub.x, -hub.y, -hub.z))
    }
    pieces.forEach(piece => crowd.set(piece, stand.origin.x, stand.origin.y, this.full.multiplyMatrices(this.swing, piece.local)))
  }
}
