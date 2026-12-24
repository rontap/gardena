import { Container, Graphics, Sprite } from 'pixi.js'
import { vertexKey } from '../../sim/pipe.ts'
import {
  millWorking,
  jamWorking,
  stillWorking,
  barrelWorking,
  furnaceWorking,
  furnaceStateVfx,
  millDustAt,
  grinderWorking,
  stationWorking,
  stationStateVfx,
  compostWorking,
  compostStateVfx,
} from '../../sim/feature-machines/machine.ts'
import { BARREL_MATURE } from '../../defs/items.ts'
import type { Cell } from '../../sim/plot.ts'
import type { Burst, World } from '../../sim/world.ts'
import { VFX_FRAMES, type VfxId } from '../../sim/ids.ts'
import { tileVariant } from '../../sim/util.ts'
import { TILE } from '../camera.ts'
import { atlasTex, vfxKey } from '../atlas.ts'
import { SpritePool } from '../app.ts'
import { VFX, vfxReduced } from '../vfx.ts'

const SMOKE_SPEED = 0.15
const SMOKE_BACK = 0.45

export type VfxMount = { id: VfxId; col: number; row: number; rot: number; burst: boolean; seq?: number }

type LiveBurst = Burst & { t0: number }

function sprayId(variant: 'basic' | 'large' | 'vert'): VfxId {
  if (variant === 'basic') return 'sprinkler-spray'
  if (variant === 'large') return 'sprinkler-spray-large'
  return 'sprinkler-spray-vert'
}

function busyVfx(cell: Cell, at: { col: number; row: number }): VfxId | undefined {
  if (cell.kind !== 'jam' && cell.kind !== 'still' && cell.kind !== 'barrel' && cell.kind !== 'grinder') {
    return undefined
  }
  if (cell.base.col !== at.col || cell.base.row !== at.row) return undefined
  if (cell.kind === 'jam') return jamWorking(cell) ? 'dust' : undefined
  if (cell.kind === 'still') return stillWorking(cell) ? 'steam' : undefined
  if (cell.kind === 'grinder') return grinderWorking(cell) ? 'grind' : undefined
  if (!barrelWorking(cell)) return undefined
  return cell.age >= BARREL_MATURE ? 'age' : 'brew'
}

export class VfxLayer {
  readonly root = new Container({ eventMode: 'none', isRenderGroup: true })
  readonly ground = new Container({ eventMode: 'none' })
  private readonly pool = new SpritePool(this.root)
  private readonly digs: { sprite: Sprite; mask: Graphics }[] = []
  private bursts: LiveBurst[] = []
  private world: World | undefined
  mounts: VfxMount[] = []

  private graftPuff(world: World, now: number): void {
    world.seats.forEach(seat => {
      const head = seat.queue[0]
      if (head?.act !== 'graft') return
      if (seat.workLeft <= 0 || seat.workTotal <= 0) return
      this.draw('graft', head.at.col, head.at.row, 0, false, now, undefined)
    })
  }

  private digPatch(world: World, now: number): void {
    let n = 0
    world.seats.forEach(seat => {
      const head = seat.queue[0]
      if (head?.act !== 'shovel') return
      if (seat.workLeft <= 0 || seat.workTotal <= 0) return
      const p = 1 - seat.workLeft / seat.workTotal
      const at = head.at
      this.draw('dig', at.col, at.row, 0, false, now, undefined)
      if (this.digs[n] === undefined) {
        const sprite = new Sprite()
        const mask = new Graphics()
        sprite.mask = mask
        this.ground.addChild(sprite, mask)
        this.digs[n] = { sprite, mask }
      }
      const d = this.digs[n]
      d.sprite.texture = atlasTex(tileVariant(at.col, at.row, 2) === 0 ? 'dirt-0' : 'dirt-1')
      d.sprite.position.set(at.col * TILE, at.row * TILE)
      d.sprite.visible = true
      const side = TILE * p
      d.mask.clear()
      d.mask
        .rect(at.col * TILE + (TILE - side) / 2, at.row * TILE + (TILE - side) / 2, side, side)
        .fill(0xffffff)
      n += 1
    })
    for (let i = n; i < this.digs.length; i++) this.digs[i].sprite.visible = false
  }

  bind(world: World): void {
    if (this.world !== world) {
      this.world = world
      this.bursts = []
    }
  }

  ingest(world: World, now: number): void {
    const got = world.drainBursts()
    if (got.length === 0) return
    if (vfxReduced()) return
    this.bursts.push(...got.map(b => ({ ...b, t0: now })))
  }

  get vfxN(): number {
    let n = 0
    this.root.children.forEach(c => {
      if (c.visible) n += 1
    })
    this.digs.forEach(d => {
      if (d.sprite.visible) n += 1
    })
    return n
  }

  tick(world: World, now: number): void {
    this.ingest(world, now)
    this.bursts = this.bursts.filter(b => now - b.t0 < VFX[b.id].dur * 1000)
    this.mounts = []
    this.pool.begin()
    for (const at of world.machines.values()) {
      const cell = world.cell(at)
      if (cell.kind === 'furnace') {
        if (furnaceWorking(cell)) {
          furnaceStateVfx(at).forEach(m => this.draw(m.id, m.col, m.row, 0, false, now, undefined))
        }
        continue
      }
      if (cell.kind === 'mill') {
        if (millWorking(cell) && cell.base.col === at.col && cell.base.row === at.row) {
          const dust = millDustAt(at)
          this.draw('dust', dust.col, dust.row, 0, false, now, undefined)
        }
        continue
      }
      if (cell.kind === 'station') {
        if (stationWorking(cell)) {
          stationStateVfx(at).forEach(m => this.draw(m.id, m.col, m.row, 0, false, now, undefined))
        }
        continue
      }
      if (cell.kind === 'compost-box') {
        if (compostWorking(cell)) {
          const m = compostStateVfx(at)
          this.draw(m.id, m.col, m.row, 0, false, now, undefined)
        }
        continue
      }
      if (cell.kind === 'beehive') {
        this.draw('bees', at.col, at.row, 0, false, now, undefined)
        continue
      }
      const id = busyVfx(cell, at)
      if (id === undefined) continue
      this.draw(id, at.col, at.row, 0, false, now, undefined)
    }
    world.sprinklers.forEach(s => {
      if (world.vfx.get(vertexKey(s.at)) !== true) return
      const rot = s.variant === 'vert' && s.facing === 'ns' ? 90 : 0
      this.draw(sprayId(s.variant), s.at.col, s.at.row, rot, false, now, undefined)
    })
    world.vehicles.forEach(v => {
      if (v.kind !== 'tractor') return
      if (v.pose.kind !== 'field') return
      if (Math.abs(v.pose.speed) < SMOKE_SPEED) return
      const back = { x: v.pose.x - Math.cos(v.pose.heading) * SMOKE_BACK, y: v.pose.y - Math.sin(v.pose.heading) * SMOKE_BACK }
      this.draw('exhaust', back.x, back.y, 0, false, now, undefined)
    })
    this.bursts.forEach(b => {
      this.draw(b.id, b.at.col, b.at.row, 0, true, now, b.t0, b.seq)
    })
    this.digPatch(world, now)
    this.graftPuff(world, now)
    this.pool.end()
  }

  private draw(
    id: VfxId,
    col: number,
    row: number,
    rot: number,
    burst: boolean,
    now: number,
    t0: number | undefined,
    seq?: number,
  ): void {
    const def = VFX[id]
    this.mounts.push({ id, col, row, rot, burst, seq })
    const x = col * TILE
    const y = row * TILE
    const rad = (rot * Math.PI) / 180
    if (vfxReduced() && !burst) {
      const s = this.pool.take(atlasTex(vfxKey(id, 0)))
      if (def.anchor === 'vertex') s.anchor.set(0.5)
      s.position.set(x, y)
      s.rotation = rad
      return
    }
    const t = now / 1000
    let wrap = 1
    let p = (t / def.dur) % 1
    if (burst && t0 !== undefined) {
      const age = (now - t0) / 1000
      if (age >= def.dur) return
      p = age / def.dur
      wrap = age / def.dur < 0.7 ? 1 : Math.max(0, 1 - (age / def.dur - 0.7) / 0.3)
    }
    for (const i of VFX_FRAMES) {
      if (i >= def.frames) break
      const delay = burst ? i / def.slots : i / def.slots - 1
      const local = burst ? p - delay : (((p - delay) % 1) + 1) % 1
      const on = burst ? local >= 0 && local < 1 / def.slots && p < 1 : local < 1 / def.slots
      if (!on) continue
      const s = this.pool.take(atlasTex(vfxKey(id, i)))
      if (def.anchor === 'vertex') s.anchor.set(0.5)
      s.position.set(x, y)
      s.rotation = rad
      s.alpha = wrap
    }
  }
}
