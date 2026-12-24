import {
  Color,
  DataTexture,
  Euler,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshLambertMaterial,
  NearestFilter,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
} from 'three'
import type { Item } from '../../sim/item.ts'
import { DRAWN, partOf, solid } from './body.ts'
import { colourAt, EMPTY, paint, withoutInk, type Pixels } from './pixels.ts'
import { shapeOf, type Back, type Grip, type Rest, type Shape } from './shapes.ts'

export type MadeItem = { kind: 'made'; geometry: BufferGeometry; material: MeshLambertMaterial; ground: Matrix4; hand: Matrix4 }
export type ItemMesh = MadeItem | { kind: 'unmade' }

type Hold = { at: readonly [x: number, y: number, z: number]; turn: readonly [x: number, y: number, z: number] }

const HOLD: { readonly [K in Grip]: Hold } = {
  haft: { at: [0.34, -0.2, -0.58], turn: [-0.35, -0.7, 0.25] },
  spade: { at: [0.34, -0.2, -0.58], turn: [-0.5, -0.5, Math.PI + 0.3] },
  saw: { at: [0.32, -0.24, -0.62], turn: [0.1, 2.4, 0.05] },
  sack: { at: [0.34, -0.21, -0.62], turn: [-0.15, -0.35, 0.05] },
  sprig: { at: [0.32, -0.19, -0.58], turn: [-0.2, -0.4, 0.1] },
  lump: { at: [0.34, -0.22, -0.62], turn: [0.3, -0.5, 0] },
  log: { at: [0.36, -0.24, -0.68], turn: [0.2, -0.75, 0.05] },
}

const TURN: { readonly [K in Rest]: Euler } = {
  lies: new Euler(-Math.PI / 2, 0, 0),
  stands: new Euler(0, 0, 0),
  askew: new Euler(0, 1, 0),
}

function posed(geometry: BufferGeometry, span: number, rest: Rest): Matrix4 {
  const turned = new Matrix4().compose(new Vector3(), new Quaternion().setFromEuler(TURN[rest]), new Vector3(span, span, span))
  const at = geometry.clone().applyMatrix4(turned)
  at.computeBoundingBox()
  const { min, max } = at.boundingBox!
  at.dispose()
  return new Matrix4().makeTranslation(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2).multiply(turned)
}

function held(span: number, grip: Grip): Matrix4 {
  const { at, turn } = HOLD[grip]
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn, 'YXZ')), new Vector3(span, span, span))
}

function behind(front: Pixels, back: Back): Pixels {
  if (back.kind === 'as-front') return front
  const px = front.side / DRAWN
  const [x0, y0, x1, y1] = back.label.map(v => v * px) as [number, number, number, number]
  return {
    side: front.side,
    at: front.at.map((colour, n) => {
      const i = n % front.side
      const j = Math.floor(n / front.side)
      return i >= x0 && i < x1 && j >= y0 && j < y1 ? colourAt(front, x0 - 1, j) : colour
    }),
  }
}

const BESIDE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

function texture(front: Pixels, back: Pixels): DataTexture {
  const { side } = front
  const data = new Uint8Array(side * side * 8)
  const colour = new Color()
  const under = front.at.find(c => c !== EMPTY)!
  ;[front, back].forEach((p, half) =>
    p.at.forEach((own, n) => {
      const i = n % side
      const j = Math.floor(n / side)
      const near = own === EMPTY ? BESIDE.map(([x, y]) => colourAt(p, i + x, j + y)).find(c => c !== EMPTY) : own
      const hex = colour.set(near === undefined ? under : near).getHex()
      data.set([hex >> 16, (hex >> 8) & 255, hex & 255, 255], (j * side * 2 + half * side + i) * 4)
    }),
  )
  const map = new DataTexture(data, side * 2, side)
  map.colorSpace = SRGBColorSpace
  map.magFilter = NearestFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

function make(shape: Shape): MadeItem {
  const front = withoutInk(paint(shape.side, shape.art()), shape.ink, (i, j) => partOf(shape.side, shape.parts, i, j))
  const geometry = solid(front, shape.parts)
  return {
    kind: 'made',
    geometry,
    material: new MeshLambertMaterial({ map: texture(front, behind(front, shape.back)) }),
    ground: posed(geometry, shape.span, shape.rest),
    hand: held(shape.span, shape.grip),
  }
}

const UNMADE: ItemMesh = { kind: 'unmade' }

export class ItemMeshes {
  private readonly made = new Map<string, MadeItem>()

  of(item: Item): ItemMesh {
    const shape = shapeOf(item)
    if (shape.kind !== 'shape') return UNMADE
    const was = this.made.get(shape.key)
    if (was !== undefined) return was
    const mesh = make(shape)
    this.made.set(shape.key, mesh)
    return mesh
  }

  dispose(): void {
    this.made.forEach(({ geometry, material }) => {
      geometry.dispose()
      material.map!.dispose()
      material.dispose()
    })
    this.made.clear()
  }
}
