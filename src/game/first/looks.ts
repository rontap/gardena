import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NearestFilter,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { PALETTE, SHAPE, SHAPE_KEYS, type Part, type ShapeKey } from '../defs/shape.ts'

export type Matte = MeshLambertMaterial | MeshBasicMaterial

export type Piece = { id: string; geometry: BufferGeometry; material: Matte; local: Matrix4; color: Color }

export type Looks = { of: ReadonlyMap<ShapeKey, readonly Piece[]>; dispose: () => void }

const URLS: Record<string, string> = import.meta.glob('../../assets/models/*.glb', { eager: true, query: '?url', import: 'default' })

const WHITE = new Color(0xffffff)
const SMALL = 0.25

const fileOf = (key: ShapeKey): string => key.slice(0, key.indexOf(':'))
const groupOf = (key: ShapeKey): string => key.slice(key.indexOf(':') + 1)
const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1, -'.glb'.length)

type Solids = { box: BufferGeometry; drum: BufferGeometry; ball: BufferGeometry; pip: BufferGeometry; material: Matte }

function solidPiece(solids: Solids, p: Part): Piece {
  const w = p.x1 - p.x0
  const form = p.form === 'ball' && w < SMALL ? 'pip' : p.form
  return {
    id: form,
    geometry: solids[form],
    material: solids.material,
    local: new Matrix4().compose(
      new Vector3((p.x0 + p.x1) / 2, (p.from + p.to) / 2, (p.y0 + p.y1) / 2),
      new Quaternion(),
      new Vector3(w, p.to - p.from, p.y1 - p.y0),
    ),
    color: new Color(PALETTE[p.color]),
  }
}

function plain(from: MeshStandardMaterial | MeshBasicMaterial): Matte {
  if (from.map !== null) {
    from.map.magFilter = NearestFilter
    from.map.minFilter = LinearMipmapLinearFilter
    from.map.generateMipmaps = true
    from.map.needsUpdate = true
  }
  const { map, color, alphaTest, side } = from
  return from instanceof MeshBasicMaterial ? new MeshBasicMaterial({ map, color, alphaTest, side }) : new MeshLambertMaterial({ map, color, alphaTest, side })
}

function modelPieces(scene: Object3D, key: ShapeKey): Piece[] {
  const node = scene.children.find(o => o.name === groupOf(key))
  if (node === undefined) throw new Error(key)
  const pieces: Piece[] = []
  node.traverse(o => {
    if (!(o instanceof Mesh)) return
    pieces.push({ id: `${key}/${pieces.length}`, geometry: o.geometry, material: plain(o.material), local: o.matrixWorld.clone(), color: WHITE })
  })
  return pieces
}

export async function loadLooks(): Promise<Looks> {
  const loader = new GLTFLoader()
  const scenes = new Map(
    await Promise.all(
      Object.entries(URLS).map(async ([path, url]) => {
        const { scene } = await loader.loadAsync(url)
        scene.updateMatrixWorld(true)
        return [baseOf(path), scene] as const
      }),
    ),
  )
  const solids: Solids = {
    box: new BoxGeometry(1, 1, 1),
    drum: new CylinderGeometry(0.5, 0.5, 1, 10),
    ball: new IcosahedronGeometry(0.5, 1),
    pip: new IcosahedronGeometry(0.5, 0),
    material: new MeshLambertMaterial({ flatShading: true }),
  }
  const of = new Map(
    SHAPE_KEYS.map(key => {
      const scene = scenes.get(fileOf(key))
      return [key, scene === undefined ? SHAPE[key].map(p => solidPiece(solids, p)) : modelPieces(scene, key)] as const
    }),
  )
  return {
    of,
    dispose: () =>
      of.forEach(pieces =>
        pieces.forEach(p => {
          p.geometry.dispose()
          p.material.map?.dispose()
          p.material.dispose()
        }),
      ),
  }
}
