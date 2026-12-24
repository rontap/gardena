import { Color, Vector3, type Group, type Texture } from 'three'
import type { VfxId } from '../sim/ids.ts'
import { isCraftCell } from '../sim/feature-machines/recipe.ts'
import { isTilled } from '../sim/plot.ts'
import { aroundCentre, plantKey } from '../sim/stand.ts'
import type { World } from '../sim/world.ts'
import {
  burstMount,
  burstShot,
  digs,
  exhaustMounts,
  jobMounts,
  keepBursts,
  machineMounts,
  sprayMounts,
  stateShot,
  type LiveBurst,
  type Shot,
  type VfxMount,
} from '../view/effects.ts'
import { barsOf, INK, meterOf, TONE, type Bar } from '../view/meter.ts'
import { VFX } from '../view/vfx.ts'
import { paintFrames, type Frames } from './frames.ts'
import type { Looks } from './looks.ts'
import type { Machine, Machines } from './machines.ts'
import { Patch } from './patch.ts'
import type { Relief } from './relief.ts'
import { Signs } from './signs.ts'
import { Sprays } from './sprays.ts'
import { SOIL_LIFT } from './tiles.ts'

const UNITS = 24
const NEAR = 8
const GONE = 10
const FAR = 60
const RISE = 0.12
const WIDE = 0.6
const TALL = 0.11
const RIM = 0.025
const TREE_UP = 1.45
const TREE_NEAR = 0.45
const PLOT_NEAR = 0.3
const FRONT_NEAR = 0.75
const PIPE_UP = 1.15

type Outlet = { kind: 'node'; names: readonly string[] } | { kind: 'clip' } | { kind: 'above' }

const OUTLET: { readonly [K in VfxId]?: Outlet } = {
  'furnace-smoke': { kind: 'node', names: ['fx-smoke'] },
  dust: { kind: 'node', names: ['fx-dust', 'fx-steam'] },
  grind: { kind: 'node', names: ['fx-dust'] },
  furnace: { kind: 'clip' },
  steam: { kind: 'clip' },
  brew: { kind: 'clip' },
  age: { kind: 'above' },
  compost: { kind: 'node', names: ['fx-steam'] },
  bees: { kind: 'clip' },
  station: { kind: 'clip' },
  'station-lights': { kind: 'clip' },
}

const GLOWS: readonly VfxId[] = ['furnace', 'station', 'station-lights', 'burrow-pop']

const WHITE = new Color(0xffffff)
const BACK = new Color(INK)
const FILL = { good: new Color(TONE.good), mid: new Color(TONE.mid), bad: new Color(TONE.bad) }

type Rack = { at: Vector3; near: number; bars: readonly Bar[] }

const fade = (far: number): number => Math.min(1, Math.max(0, (GONE - far) / (GONE - NEAR)))

export class Marks {
  private readonly frames: Frames
  private readonly signs: Signs
  private readonly sprays: Sprays
  private readonly patch: Patch
  private readonly looks: Looks
  private bursts: LiveBurst[] = []
  private racks: readonly Rack[] = []
  private readonly spot = new Vector3()

  constructor(root: Group, looks: Looks, soil: Texture) {
    this.looks = looks
    this.patch = new Patch(root, soil)
    this.frames = paintFrames()
    this.signs = new Signs(root, this.frames.texture)
    this.sprays = new Sprays(root, this.frames)
  }

  rebuild(world: World, relief: Relief): void {
    this.racks = [...world.grow.values()].flatMap(at => {
      const cell = world.cell(at)
      const bars = barsOf(cell)
      if (bars.length === 0) return []
      if (cell.kind === 'tree') {
        const x = at.col + 0.5
        const y = at.row + 1
        return [{ at: new Vector3(x, relief.heightAt(x, y) + TREE_UP, y), near: TREE_NEAR, bars }]
      }
      const key = isTilled(cell) ? plantKey(at, cell) : 'none'
      if (key === 'none') return []
      const up = relief.heightAt(at.col + 0.5, at.row + 0.5) + SOIL_LIFT + this.looks.of.get(key)!.tall
      return [{ at: new Vector3(at.col + 0.5, up + RISE, at.row + 0.5), near: 0, bars }]
    })
  }

  begin(): void {
    this.signs.begin()
  }

  machine(world: World, machines: Machines, m: Machine, eye: Vector3, now: number): void {
    const { base } = m.stand
    const cell = world.cell(m.at)
    const ground = m.spot.elements[13]
    const back = base.row + base.h / 2
    machineMounts(cell, m.at).forEach(mount => {
      const { id } = mount
      const shot = stateShot(id, now)
      const outlet = OUTLET[id]!
      if (outlet.kind === 'clip' && m.motion !== 'none') return
      if (outlet.kind === 'node' && outlet.names.some(name => machines.outlet(m, name, this.spot))) {
        this.picture(id, shot, 'ink', 0)
        return
      }
      const { x, y } = aroundCentre(base, { x: mount.col + VFX[id].span / UNITS / 2, y: back }, m.stand.turn)
      const front = outlet.kind === 'clip'
      this.spot.set(x, ground + (front ? 0 : m.tall), y)
      this.picture(id, shot, front ? 'cell' : 'ink', front ? FRONT_NEAR : 0)
    })
    if (!isCraftCell(cell)) return
    const meter = meterOf(cell, world.machineMul(), world.furnaceMulFor(cell.base))
    if (!meter.show) return
    this.spot.set(base.col + base.w / 2, ground + m.tall + RISE, back)
    this.bar(this.spot, 0, 'good', meter.t, 0, fade(Math.hypot(this.spot.x - eye.x, this.spot.z - eye.z)))
  }

  end(world: World, relief: Relief, light: Color, eye: Vector3, now: number): void {
    this.bursts = keepBursts(this.bursts, world, now)
    this.bursts.forEach(b => this.onPlot(relief, burstMount(b), burstShot(b, now)))
    this.patch.draw(relief, digs(world))
    jobMounts(world).forEach(m => this.onPlot(relief, m, stateShot(m.id, now)))
    exhaustMounts(world).forEach(m => {
      this.spot.set(m.col, relief.heightAt(m.col, m.row) + PIPE_UP, m.row)
      this.picture(m.id, stateShot(m.id, now), 'ink', 0)
    })
    this.racks.forEach(({ at, near, bars }) => {
      const alpha = fade(Math.hypot(at.x - eye.x, at.z - eye.z))
      if (alpha === 0) return
      bars.forEach(({ tone, part }, i) => this.bar(at, i * (TALL + RIM), tone, part, near, alpha))
    })
    this.sprays.update(
      relief,
      sprayMounts(world).filter(m => Math.hypot(m.col - eye.x, m.row - eye.z) < FAR),
      light,
      now,
    )
    this.signs.end(light)
  }

  dispose(): void {
    this.signs.dispose()
    this.sprays.dispose()
    this.patch.dispose()
    this.frames.texture.dispose()
  }

  private onPlot(relief: Relief, { id, col, row }: VfxMount, shot: Shot): void {
    this.spot.set(col + 0.5, relief.heightAt(col + 0.5, row + 0.5) + SOIL_LIFT, row + 0.5)
    this.picture(id, shot, 'ink', PLOT_NEAR)
  }

  private picture(id: VfxId, shot: Shot, foot: 'ink' | 'cell', near: number): void {
    if (shot.kind === 'rest') return
    const { span, tall } = VFX[id]
    const ink = this.frames.ink(id)
    const middle = foot === 'ink' ? (ink.left + ink.right) / 2 : span / 2
    const bottom = foot === 'ink' ? ink.bottom : tall
    this.signs.add({
      at: this.spot,
      left: -middle / UNITS,
      right: (span - middle) / UNITS,
      bottom: (bottom - tall) / UNITS,
      top: bottom / UNITS,
      uv: this.frames.uv(id, shot.frame),
      color: WHITE,
      alpha: shot.alpha,
      near,
      faces: 'yaw',
      glows: GLOWS.includes(id),
    })
  }

  private bar(at: Vector3, rise: number, tone: keyof typeof FILL, part: number, near: number, alpha: number): void {
    const left = -WIDE / 2
    const inner = WIDE - 2 * RIM
    const common = { at, uv: this.frames.blank, alpha, near, faces: 'camera', glows: true } as const
    this.signs.add({ ...common, left, right: -left, bottom: rise, top: rise + TALL, color: BACK })
    this.signs.add({
      ...common,
      left: left + RIM,
      right: left + RIM + inner * Math.min(1, part),
      bottom: rise + RIM,
      top: rise + TALL - RIM,
      color: FILL[tone],
    })
  }
}
