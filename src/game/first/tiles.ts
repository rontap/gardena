import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, type CanvasTexture, type Group } from 'three'
import dirt0 from '../../assets/tiles/tile-dirt-0.svg?raw'
import dirt1 from '../../assets/tiles/tile-dirt-1.svg?raw'
import infertile from '../../assets/tiles/tile-infertile.svg?raw'
import type { Coord } from '../sim/building.ts'
import { isTilled } from '../sim/plot.ts'
import { SOIL_WATER_MAX } from '../sim/soil.ts'
import type { World } from '../sim/world.ts'
import type { MeadowTile } from '../view/meadow.ts'
import { RING, UNITS } from '../view/paint.ts'
import { paintPaving } from '../view/paving.ts'
import { canvasOf, sheetOf, svgSheet } from './paint-ground.ts'
import { AREA, areaOf, NODES, type Moved, type Relief } from './relief.ts'

export const SOIL_LIFT = 0.05

const FURROWS = 6
const RIDGE = [0.03, 0.075, 0.03, 0.075, 0.03, 0.075, 0.03]
const EDGE = -0.03
const PER_TILE = (FURROWS + 1) ** 2
const PAVE_LIFT = 0.025
const PATCH_LIFT = 0.012
const WET = [0.45, 0.4, 0.28]

type Cloth = { step: number; lift: (at: Coord, i: number, j: number) => number; uv: (x: number, y: number) => readonly [number, number] }

function drape(relief: Relief, tiles: readonly Coord[], cloth: Cloth): BufferGeometry {
  const n = cloth.step
  const row = n + 1
  const pos = new Float32Array(tiles.length * row * row * 3)
  const uv = new Float32Array(tiles.length * row * row * 2)
  const index = new Uint32Array(tiles.length * n * n * 6)
  tiles.forEach((at, t) => {
    const first = t * row * row
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const k = first + j * row + i
        const x = at.col + i / n
        const y = at.row + j / n
        pos.set([x, relief.heightAt(x, y) + cloth.lift(at, i, j), y], k * 3)
        uv.set(cloth.uv(x, y), k * 2)
        if (i === n || j === n) continue
        index.set([k, k + row, k + 1, k + 1, k + row, k + row + 1], (t * n * n + j * n + i) * 6)
      }
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setIndex(new BufferAttribute(index, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

export type Sheets = { soil: CanvasTexture; infertile: CanvasTexture }

export async function loadSheets(): Promise<Sheets> {
  const [soil, bad] = await Promise.all([svgSheet([[dirt0, dirt1], [dirt1, dirt0]]), svgSheet([[infertile]])])
  return { soil, infertile: bad }
}

type Sheet = Mesh<BufferGeometry, MeshLambertMaterial>
type Patch = { mesh: Sheet; sig: string; tiles: readonly Coord[] }

class Layer {
  readonly patches = new Map<string, Patch>()
  private readonly root: Group
  private readonly drop: (mesh: Sheet) => void

  constructor(root: Group, drop: (mesh: Sheet) => void) {
    this.root = root
    this.drop = drop
  }

  update(tiles: Iterable<Coord>, moved: Moved, sigOf: (at: Coord) => string, make: (tiles: readonly Coord[], area: string) => Sheet): void {
    const areas = Map.groupBy(tiles, at => areaOf(at.col, at.row))
    this.patches.forEach((_p, area) => {
      if (!areas.has(area)) this.strip(area)
    })
    areas.forEach((list, area) => {
      const sig = list.map(at => `${at.col},${at.row}${sigOf(at)}`).join(';')
      if (this.patches.get(area)?.sig === sig && !moved.has(area)) return
      this.strip(area)
      const mesh = make(list, area)
      mesh.receiveShadow = true
      this.root.add(mesh)
      this.patches.set(area, { mesh, sig, tiles: list })
    })
  }

  dispose(): void {
    this.patches.forEach((_p, area) => this.strip(area))
  }

  private strip(area: string): void {
    const patch = this.patches.get(area)
    if (patch === undefined) return
    this.root.remove(patch.mesh)
    patch.mesh.geometry.dispose()
    this.drop(patch.mesh)
    this.patches.delete(area)
  }
}

export class Tiles {
  private readonly sheets: Sheets
  private readonly earth: MeshLambertMaterial
  private readonly waste: MeshLambertMaterial
  private readonly soil: Layer
  private readonly barren: Layer
  private readonly paving: Layer

  constructor(root: Group, sheets: Sheets) {
    this.sheets = sheets
    this.earth = new MeshLambertMaterial({ map: sheets.soil, vertexColors: true })
    this.waste = new MeshLambertMaterial({ map: sheets.infertile, alphaTest: 0.5 })
    this.soil = new Layer(root, () => {})
    this.barren = new Layer(root, () => {})
    this.paving = new Layer(root, mesh => {
      mesh.material.map?.dispose()
      mesh.material.dispose()
    })
  }

  update(world: World, relief: Relief, moved: Moved): void {
    this.soil.update(world.tilled.values(), moved, at => world.plotEdges(at.col, at.row), tiles => this.tilled(world, relief, tiles))
    this.wet(world)
    const waste: Coord[] = []
    world.forEachCell((at, cell) => {
      if (cell.kind === 'infertile') waste.push(at)
    })
    this.barren.update(waste, moved, () => '', tiles =>
      new Mesh(drape(relief, tiles, { step: NODES, lift: () => PATCH_LIFT, uv: (x, y) => [x, y] }), this.waste),
    )
    const paved = [...world.paving.keys()].map(k => {
      const [col, row] = k.split(',').map(Number)
      return { col, row }
    })
    this.paving.update(paved, moved, at => world.pavingAt(at), (tiles, area) => this.paved(world, relief, tiles, area))
  }

  dispose(): void {
    this.soil.dispose()
    this.barren.dispose()
    this.paving.dispose()
    this.earth.dispose()
    this.waste.dispose()
    this.sheets.soil.dispose()
    this.sheets.infertile.dispose()
  }

  private tilled(world: World, relief: Relief, tiles: readonly Coord[]): Sheet {
    const open = (col: number, row: number): boolean => world.inWorld({ col, row }) && isTilled(world.cell({ col, row }))
    const geometry = drape(relief, tiles, {
      step: FURROWS,
      lift: ({ col, row }, i, j) => {
        const dx = i === 0 ? -1 : i === FURROWS ? 1 : 0
        const dy = j === 0 ? -1 : j === FURROWS ? 1 : 0
        return open(col + dx, row) && open(col, row + dy) && open(col + dx, row + dy) ? RIDGE[j] : EDGE
      },
      uv: (x, y) => [x / 2, y / 2],
    })
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(tiles.length * PER_TILE * 3), 3))
    return new Mesh(geometry, this.earth)
  }

  private wet(world: World): void {
    this.soil.patches.forEach(({ mesh, tiles }) => {
      const color = mesh.geometry.getAttribute('color')
      tiles.forEach((at, t) => {
        const cell = world.cell(at)
        if (!isTilled(cell)) return
        const w = Math.min(1, cell.soil.water / SOIL_WATER_MAX)
        const [r, g, b] = WET.map(k => 1 - k * w)
        for (let k = t * PER_TILE; k < (t + 1) * PER_TILE; k++) color.setXYZ(k, r, g, b)
      })
      color.needsUpdate = true
    })
  }

  private paved(world: World, relief: Relief, tiles: readonly Coord[], area: string): Sheet {
    const [col0, row0] = area.split(',').map(n => Number(n) * AREA)
    const span = AREA + 2 * RING
    const around: MeadowTile[] = Array.from({ length: span * span }, (_, i) => ({
      hard: 0,
      pond: false,
      paving: world.pavingAt({ col: col0 - RING + (i % span), row: row0 - RING + Math.floor(i / span) }),
      alpha: 1,
    }))
    const size = AREA * UNITS
    const { canvas, ctx } = canvasOf(size, size)
    const img = ctx.createImageData(size, size)
    const rand = world.rng.stream('meadow')
    paintPaving(salt => Math.floor(rand.at(salt) * 4294967296), img.data, col0, row0, AREA, around)
    for (let k = 3; k < img.data.length; k += 4) img.data[k] = img.data[k - 1] + img.data[k - 2] + img.data[k - 3] > 0 ? 255 : 0
    ctx.putImageData(img, 0, 0)
    const geometry = drape(relief, tiles, { step: NODES, lift: () => PAVE_LIFT, uv: (x, y) => [(x - col0) / AREA, (y - row0) / AREA] })
    return new Mesh(geometry, new MeshLambertMaterial({ map: sheetOf(canvas), alphaTest: 0.5 }))
  }
}
