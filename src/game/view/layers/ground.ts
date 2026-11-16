import { Container, Rectangle, type Texture } from 'pixi.js'
import { FADE, chunkKey, chunkOf } from '../../sim/building.ts'
import { isPond } from '../../sim/gen.ts'
import { goodness, groundLook, hardnessOf } from '../../sim/noise.ts'
import type { World } from '../../sim/world.ts'
import { TILE } from '../camera.ts'
import { atlasTex } from '../atlas.ts'
import { SpritePool } from '../app.ts'
import { paintMeadow, RING, UNITS, type MeadowTile } from '../meadow.ts'

const GROUND_CHUNK = 16

const SIDES: readonly { dc: number; dr: number; rot: number }[] = [
  { dc: 0, dr: -1, rot: 180 },
  { dc: 1, dr: 0, rot: -90 },
  { dc: 0, dr: 1, rot: 0 },
  { dc: -1, dr: 0, rot: 90 },
]

type Chunk = { sig: string; root: Container; pool: SpritePool; meadow: Texture }

export class GroundLayer {
  readonly root = new Container({ eventMode: 'none', isRenderGroup: true })
  private readonly chunks = new Map<string, Chunk>()
  private readonly good = new Map<string, number>()
  private readonly ponds = new Map<string, boolean>()
  private world: World | undefined
  pending = false

  rebuild(world: World, repaints: number): void {
    let left = repaints
    this.pending = false
    if (this.world !== world) {
      this.chunks.forEach(c => this.drop(c))
      this.chunks.clear()
      this.good.clear()
      this.ponds.clear()
      this.world = world
    }
    const b = world.bounds()
    const keys = new Set(world.owned.map(chunkKey))
    const live = new Set<string>()
    const cyEnd = Math.floor((b.row1 + FADE - 1) / GROUND_CHUNK)
    const cxEnd = Math.floor((b.col1 + FADE - 1) / GROUND_CHUNK)
    for (let cy = Math.floor((b.row0 - FADE) / GROUND_CHUNK); cy <= cyEnd; cy++) {
      for (let cx = Math.floor((b.col0 - FADE) / GROUND_CHUNK); cx <= cxEnd; cx++) {
        const key = `${cx},${cy}`
        live.add(key)
        const tiles = this.tiles(world, cx, cy, keys, b)
        const sig = this.sig(world, cx, cy, keys, tiles)
        const was = this.chunks.get(key)
        if (was !== undefined && was.sig === sig) continue
        if (was !== undefined && left <= 0) {
          this.pending = true
          continue
        }
        if (was !== undefined) left -= 1
        const meadow = paintMeadow(world.rng.stream('meadow'), cx * GROUND_CHUNK, cy * GROUND_CHUNK, GROUND_CHUNK, tiles)
        if (was !== undefined) was.meadow.destroy(true)
        const ch = was === undefined ? this.make(cx, cy, sig, meadow) : { ...was, sig, meadow }
        this.chunks.set(key, ch)
        this.paint(ch, world, cx, cy, keys)
      }
    }
    this.chunks.forEach((ch, key) => {
      if (live.has(key)) return
      this.drop(ch)
      this.chunks.delete(key)
    })
  }

  private make(cx: number, cy: number, sig: string, meadow: Texture): Chunk {
    const root = new Container({ eventMode: 'none' })
    root.cullable = true
    root.cullArea = new Rectangle(cx * GROUND_CHUNK * TILE, cy * GROUND_CHUNK * TILE, GROUND_CHUNK * TILE, GROUND_CHUNK * TILE)
    this.root.addChild(root)
    return { sig, root, pool: new SpritePool(root), meadow }
  }

  private drop(ch: Chunk): void {
    this.root.removeChild(ch.root)
    ch.root.destroy({ children: true })
    ch.meadow.destroy(true)
  }

  private goodAt(world: World, col: number, row: number): number {
    const key = `${col},${row}`
    const known = this.good.get(key)
    if (known !== undefined) return known
    const g = goodness(world.rng, col, row)
    this.good.set(key, g)
    return g
  }

  private pondAt(world: World, col: number, row: number): boolean {
    const key = `${col},${row}`
    const known = this.ponds.get(key)
    if (known !== undefined) return known
    const p = isPond(world.rng, { col, row })
    this.ponds.set(key, p)
    return p
  }

  private tiles(world: World, cx: number, cy: number, keys: Set<string>, b: ReturnType<World['bounds']>): MeadowTile[] {
    const span = GROUND_CHUNK + 2 * RING
    const c0 = cx * GROUND_CHUNK - RING
    const r0 = cy * GROUND_CHUNK - RING
    return Array.from({ length: span * span }, (_, i) => {
      const col = c0 + (i % span)
      const row = r0 + Math.floor(i / span)
      const soil = groundLook(hardnessOf(this.goodAt(world, col, row)))
      if (keys.has(chunkKey(chunkOf({ col, row })))) {
        const cell = world.cell({ col, row })
        const paved = world.pavingAt({ col, row }) !== 'none'
        if (cell.kind === 'untilled') return { hard: groundLook(cell.hardness), pond: false, paved, alpha: 1 }
        return { hard: soil, pond: cell.kind === 'pond', paved, alpha: 1 }
      }
      const d = Math.max(b.col0 - col, col - (b.col1 - 1), b.row0 - row, row - (b.row1 - 1), 0)
      const alpha = d > FADE ? 0 : d <= 1 ? 0.65 : 0.35
      return { hard: soil, pond: this.pondAt(world, col, row), paved: false, alpha }
    })
  }

  private sig(world: World, cx: number, cy: number, keys: Set<string>, tiles: readonly MeadowTile[]): string {
    let sig = tiles.map(t => `${t.hard}:${t.pond ? 1 : 0}${t.paved ? 1 : 0}:${t.alpha}`).join(';')
    for (let row = cy * GROUND_CHUNK; row < (cy + 1) * GROUND_CHUNK; row++) {
      for (let col = cx * GROUND_CHUNK; col < (cx + 1) * GROUND_CHUNK; col++) {
        if (!keys.has(chunkKey(chunkOf({ col, row })))) continue
        sig += `|${world.cell({ col, row }).kind === 'infertile' ? 'i' : ''}${world.pavingAt({ col, row })}`
        sig += SIDES.map(d => world.pavingAt({ col: col + d.dc, row: row + d.dr })).join(',')
      }
    }
    return sig
  }

  private paint(ch: Chunk, world: World, cx: number, cy: number, keys: Set<string>): void {
    ch.pool.begin()
    const c0 = cx * GROUND_CHUNK
    const r0 = cy * GROUND_CHUNK
    const meadow = ch.pool.take(ch.meadow)
    meadow.position.set(c0 * TILE, r0 * TILE)
    meadow.scale.set(TILE / UNITS)
    const owned: { col: number; row: number }[] = []
    for (let row = r0; row < r0 + GROUND_CHUNK; row++) {
      for (let col = c0; col < c0 + GROUND_CHUNK; col++) {
        if (keys.has(chunkKey(chunkOf({ col, row })))) owned.push({ col, row })
      }
    }
    owned
      .filter(at => world.cell(at).kind === 'infertile')
      .forEach(at => ch.pool.take(atlasTex('infertile')).position.set(at.col * TILE, at.row * TILE))
    owned.forEach(at => {
      const tile = world.pavingAt(at)
      if (tile === 'none') return
      ch.pool.take(atlasTex(`tile-${tile}`)).position.set(at.col * TILE, at.row * TILE)
    })
    owned.forEach(at => {
      const tile = world.pavingAt(at)
      if (tile === 'none') return
      SIDES.forEach(d => {
        if (world.pavingAt({ col: at.col + d.dc, row: at.row + d.dr }) === tile) return
        const sprite = ch.pool.take(atlasTex('tile-kerb'))
        sprite.anchor.set(0.5)
        sprite.position.set(at.col * TILE + TILE / 2, at.row * TILE + TILE / 2)
        sprite.rotation = (d.rot * Math.PI) / 180
      })
    })
    ch.pool.end()
  }
}
