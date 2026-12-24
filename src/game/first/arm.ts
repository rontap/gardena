import { Group, Mesh, Vector3, type PerspectiveCamera } from 'three'
import type { Gait } from '../sim/walk.ts'
import type { Seat } from '../sim/world.ts'
import { vfxReduced } from '../view/vfx.ts'
import { HAND_LAYER } from './sky.ts'
import type { Things } from './things.ts'

const SIZE = new Vector3(0.55, 0.55, 0.55)
const ASIDE = -0.08
const LOW = -0.03
const PACE = 9
const RUN_PACE = 12
const SWAY_OF: { readonly [K in Gait | 'none']: number } = { none: 0, walk: 0.012, run: 0.019 }
const EASE = 8
const SWING_S = 0.4
const SWING = 0.7
const DIP = 0.12

export class Arm {
  private readonly root = new Group()
  private readonly mesh = new Mesh()
  private readonly things: Things
  private phase = 0
  private going = 0
  private swung = 0

  constructor(camera: PerspectiveCamera, things: Things) {
    this.things = things
    this.mesh.matrixAutoUpdate = false
    this.mesh.layers.set(HAND_LAYER)
    this.mesh.frustumCulled = false
    this.root.add(this.mesh)
    camera.add(this.root)
  }

  update({ hand, workLeft }: Seat, gait: Gait | 'none', driving: boolean, dt: number): void {
    this.root.visible = hand.kind === 'hold' && !driving
    if (hand.kind === 'empty') return
    const { piece, hand: pose } = this.things.of(hand.item)
    this.mesh.geometry = piece.geometry
    this.mesh.material = piece.material
    this.mesh.matrix.copy(pose).scale(SIZE)
    this.mesh.matrixWorldNeedsUpdate = true
    if (vfxReduced()) {
      this.root.position.set(ASIDE, -LOW, 0)
      this.root.rotation.set(0, 0, 0)
      return
    }
    this.going += (SWAY_OF[gait] - this.going) * Math.min(1, dt * EASE)
    this.phase += dt * (gait === 'run' ? RUN_PACE : PACE)
    this.swung = workLeft > 0 || this.swung > 0 ? this.swung + dt : 0
    if (this.swung >= SWING_S) this.swung = workLeft > 0 ? this.swung - SWING_S : 0
    const chop = Math.sin((this.swung / SWING_S) * Math.PI)
    const step = this.going
    this.root.position.set(ASIDE + Math.cos(this.phase) * step, Math.abs(Math.sin(this.phase)) * step - LOW - chop * DIP, -chop * DIP)
    this.root.rotation.set(-chop * SWING, 0, 0)
  }
}
