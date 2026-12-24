import { Container, Graphics, Sprite } from 'pixi.js'
import type { World } from '../../sim/world.ts'
import { tileVariant } from '../../sim/util.ts'
import { TILE } from '../camera.ts'
import { atlasTex, vfxKey } from '../atlas.ts'
import { SpritePool } from '../app.ts'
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
} from '../effects.ts'
import { VFX } from '../vfx.ts'

export class VfxLayer {
  readonly root = new Container({ eventMode: 'none', isRenderGroup: true })
  readonly ground = new Container({ eventMode: 'none' })
  private readonly pool = new SpritePool(this.root)
  private readonly digs: { sprite: Sprite; mask: Graphics }[] = []
  private bursts: LiveBurst[] = []
  private world: World | undefined
  mounts: VfxMount[] = []

  private digPatch(world: World): void {
    const now = digs(world)
    now.forEach(({ at, done }, n) => {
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
      const side = TILE * done
      d.mask.clear()
      d.mask
        .rect(at.col * TILE + (TILE - side) / 2, at.row * TILE + (TILE - side) / 2, side, side)
        .fill(0xffffff)
    })
    for (let i = now.length; i < this.digs.length; i++) this.digs[i].sprite.visible = false
  }

  bind(world: World): void {
    if (this.world !== world) {
      this.world = world
      this.bursts = []
    }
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
    this.bursts = keepBursts(this.bursts, world, now)
    this.mounts = []
    this.pool.begin()
    const loop = (m: VfxMount): void => this.draw(m, stateShot(m.id, now))
    world.machines.forEach(at => machineMounts(world.cell(at), at).forEach(loop))
    sprayMounts(world).forEach(loop)
    exhaustMounts(world).forEach(loop)
    this.bursts.forEach(b => this.draw(burstMount(b), burstShot(b, now)))
    this.digPatch(world)
    jobMounts(world).forEach(loop)
    this.pool.end()
  }

  private draw(mount: VfxMount, shot: Shot): void {
    this.mounts.push(mount)
    if (shot.kind === 'rest') return
    const s = this.pool.take(atlasTex(vfxKey(mount.id, shot.frame)))
    if (VFX[mount.id].anchor === 'vertex') s.anchor.set(0.5)
    s.position.set(mount.col * TILE, mount.row * TILE)
    s.rotation = (mount.rot * Math.PI) / 180
    s.alpha = shot.alpha
  }
}
