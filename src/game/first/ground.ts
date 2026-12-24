import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, type Group } from 'three'
import { HARD_MAX, VERY_HARD_MAX } from '../sim/noise.ts'
import type { World } from '../sim/world.ts'
import { clamp01, noiseAt } from '../view/paint.ts'
import { groundTexture, SHEET, TEXELS, waterTexture } from './paint-ground.ts'
import { AREA, NODES, type Moved, type Relief } from './relief.ts'

const N = AREA * NODES
const ROW = N + 1
const SIGHT = 64
const DRY_AT = 0.3
const BARE_AT = 0.92
const OUTSIDE = 0.62
const TONE_CELL = 7
const RIPPLE_TILES = 5
const SHORE = 2.4
const AROUND = [-1, 0, 1]

type Chunk = { land: Mesh<BufferGeometry, MeshLambertMaterial>; water: Mesh<BufferGeometry, MeshLambertMaterial> | 'none'; stale: boolean }

function landMaterial(): { material: MeshLambertMaterial; dispose: () => void } {
  const sheet = groundTexture()
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = shader => {
    shader.uniforms.uGround = { value: sheet }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 look;\nvarying vec3 vLook;\nvarying vec2 vTile;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look;\nvTile = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uGround;\nvarying vec3 vLook;\nvarying vec2 vTile;')
      .replace(
        '#include <map_fragment>',
        `vec2 sheet = vTile * ${(TEXELS / SHEET).toFixed(6)};
        vec4 green = texture(uGround, vec3(sheet, 0.0));
        float soft = max(0.01, fwidth(sheet.x) * 12.0);
        float dry = vLook.x + (green.a - 0.5) * 0.5;
        float bank = vLook.z + (green.a - 0.5) * 0.5;
        vec3 land = mix(green.rgb, texture(uGround, vec3(sheet, 1.0)).rgb, smoothstep(${DRY_AT} - soft, ${DRY_AT} + soft, dry));
        land = mix(land, texture(uGround, vec3(sheet, 2.0)).rgb, smoothstep(${BARE_AT} - soft, ${BARE_AT} + soft, dry));
        land = mix(land, texture(uGround, vec3(sheet, 3.0)).rgb, smoothstep(0.5 - soft, 0.5 + soft, bank));
        diffuseColor.rgb *= land * vLook.y;`,
      )
  }
  return {
    material,
    dispose: () => {
      material.dispose()
      sheet.dispose()
    },
  }
}

export class Ground {
  private readonly root: Group
  private readonly land = landMaterial()
  private readonly ripple = waterTexture()
  private readonly wet = new MeshLambertMaterial({ map: this.ripple, transparent: true, opacity: 0.86 })
  private readonly chunks = new Map<string, Chunk>()
  private readonly index: BufferAttribute

  constructor(root: Group) {
    this.root = root
    const index = new Uint32Array(N * N * 6)
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = j * ROW + i
        index.set([k, k + ROW, k + 1, k + 1, k + ROW, k + ROW + 1], (j * N + i) * 6)
      }
    }
    this.index = new BufferAttribute(index, 1)
  }

  stale(moved: Moved): void {
    this.chunks.forEach((c, key) => {
      if (moved.has(key)) c.stale = true
    })
  }

  update(world: World, relief: Relief, x: number, y: number, builds: number): void {
    const reach = Math.ceil(SIGHT / AREA)
    const mx = Math.floor(x / AREA)
    const my = Math.floor(y / AREA)
    const live = new Set<string>()
    const want: { cx: number; cy: number; far: number }[] = []
    for (let cy = my - reach; cy <= my + reach; cy++) {
      for (let cx = mx - reach; cx <= mx + reach; cx++) {
        const far = Math.hypot((cx + 0.5) * AREA - x, (cy + 0.5) * AREA - y)
        if (far > SIGHT + AREA * 0.7) continue
        const key = `${cx},${cy}`
        live.add(key)
        if (this.chunks.get(key)?.stale !== false) want.push({ cx, cy, far })
      }
    }
    this.chunks.forEach((c, key) => {
      if (live.has(key)) return
      this.drop(c)
      this.chunks.delete(key)
    })
    want
      .sort((a, b) => a.far - b.far)
      .slice(0, builds)
      .forEach(({ cx, cy }) => this.build(world, relief, cx, cy))
  }

  dispose(): void {
    this.chunks.forEach(c => this.drop(c))
    this.chunks.clear()
    this.land.dispose()
    this.wet.dispose()
    this.ripple.dispose()
  }

  private drop(c: Chunk): void {
    this.root.remove(c.land)
    c.land.geometry.dispose()
    if (c.water === 'none') return
    this.root.remove(c.water)
    c.water.geometry.dispose()
  }

  private build(world: World, relief: Relief, cx: number, cy: number): void {
    const key = `${cx},${cy}`
    const was = this.chunks.get(key)
    if (was !== undefined) this.drop(was)
    const land = new Mesh(this.landOf(world, relief, cx, cy), this.land.material)
    const water = this.waterOf(relief, cx * AREA, cy * AREA)
    land.receiveShadow = true
    this.root.add(land)
    if (water !== 'none') {
      water.receiveShadow = true
      this.root.add(water)
    }
    this.chunks.set(key, { land, water, stale: false })
  }

  private landOf(world: World, relief: Relief, cx: number, cy: number): BufferGeometry {
    const pos = new Float32Array(ROW * ROW * 3)
    const normal = new Float32Array(ROW * ROW * 3)
    const look = new Float32Array(ROW * ROW * 3)
    const i0 = cx * N
    const j0 = cy * N
    for (let j = 0; j < ROW; j++) {
      for (let i = 0; i < ROW; i++) {
        const k = (j * ROW + i) * 3
        const a = i0 + i
        const b = j0 + j
        const x = a / NODES
        const y = b / NODES
        pos.set([x, relief.node(a, b), y], k)
        const nx = relief.node(a - 1, b) - relief.node(a + 1, b)
        const nz = relief.node(a, b - 1) - relief.node(a, b + 1)
        const ny = 2 / NODES
        const len = Math.hypot(nx, ny, nz)
        normal.set([nx / len, ny / len, nz / len], k)
        const dry = clamp01((HARD_MAX - (1 - relief.hardAt(x, y))) / (HARD_MAX - VERY_HARD_MAX * 0.4) + 0.25)
        const tone = 0.9 + 0.2 * noiseAt(world.seed, TONE_CELL, x, y)
        look.set([dry, tone * (world.inWorld({ col: Math.floor(x), row: Math.floor(y) }) ? 1 : OUTSIDE), relief.wetAt(x, y) * SHORE], k)
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(pos, 3))
    geometry.setAttribute('normal', new BufferAttribute(normal, 3))
    geometry.setAttribute('look', new BufferAttribute(look, 3))
    geometry.setIndex(this.index)
    geometry.computeBoundingSphere()
    return geometry
  }

  private waterOf(relief: Relief, col0: number, row0: number): Mesh<BufferGeometry, MeshLambertMaterial> | 'none' {
    const pos: number[] = []
    const uv: number[] = []
    for (let row = row0; row < row0 + AREA; row++) {
      for (let col = col0; col < col0 + AREA; col++) {
        const pond = AROUND.flatMap(dy => AROUND.map(dx => ({ col: col + dx, row: row + dy }))).find(p => relief.pondAt(p.col, p.row))
        if (pond === undefined) continue
        const up = relief.waterAt(pond.col, pond.row)
        ;([[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]] as const).forEach(([i, j]) => {
          pos.push(col + i, up, row + j)
          uv.push((col + i) / RIPPLE_TILES, (row + j) / RIPPLE_TILES)
        })
      }
    }
    if (pos.length === 0) return 'none'
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return new Mesh(geometry, this.wet)
  }
}
