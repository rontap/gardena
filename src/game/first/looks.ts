import {
  Box3,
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
  type AnimationClip,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { PALETTE, SHAPE, SHAPE_KEYS, type Part, type ShapeKey } from '../defs/shape.ts'
import { Clip } from './clip.ts'

export type Matte = MeshLambertMaterial | MeshBasicMaterial

export type Piece = { id: string; geometry: BufferGeometry; material: Matte; local: Matrix4; color: Color; casts: boolean }

export type Motion = { file: string; clip: Clip; pieces: readonly { node: number; piece: Piece }[] }

export type Look = { pieces: readonly Piece[]; hub: Vector3; tall: number }

export type Looks = {
  of: ReadonlyMap<ShapeKey, Look>
  motions: ReadonlyMap<string, Motion>
  dispose: () => void
}

type Model = { scene: Object3D; clip: AnimationClip | undefined }
type Dress = (from: MeshStandardMaterial | MeshBasicMaterial, file: string) => Matte

const URLS: Record<string, string> = import.meta.glob('../../assets/models/*.glb', { eager: true, query: '?url', import: 'default' })

const WHITE = new Color(0xffffff)
const SMALL = 0.25
const LEAF_NEAR = 0.35
const LEAFY = /^(crop|prop-grass)-/
const GRASS = /^(crop|prop)-grass/

const HUB: { readonly [K in ShapeKey]?: readonly [x: number, up: number, y: number] } = {
  'prop-tap:lever': [0.6, 0.75, 0.5],
}

export const fileOf = (key: ShapeKey): string => key.slice(0, key.indexOf(':'))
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
    casts: true,
  }
}

function solidLook(solids: Solids, key: ShapeKey): Look {
  const hub = HUB[key]
  return {
    pieces: SHAPE[key].map(p => solidPiece(solids, p)),
    hub: hub === undefined ? new Vector3() : new Vector3(...hub),
    tall: Math.max(...SHAPE[key].map(p => p.to)),
  }
}

function clearOfEye(material: MeshLambertMaterial): MeshLambertMaterial {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `if (dot(vViewPosition, vViewPosition) < ${(LEAF_NEAR ** 2).toFixed(4)}) discard;\n#include <map_fragment>`,
    )
  }
  return material
}

function matte({ map, color, alphaTest, side }: MeshStandardMaterial | MeshBasicMaterial, lit: boolean, file: string): Matte {
  if (map !== null) {
    map.magFilter = NearestFilter
    map.minFilter = LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.needsUpdate = true
  }
  const look = { map, color, alphaTest, side }
  if (!lit) return new MeshBasicMaterial(look)
  return LEAFY.test(file) ? clearOfEye(new MeshLambertMaterial(look)) : new MeshLambertMaterial(look)
}

function dresser(): Dress {
  const made = new Map<string, Matte>()
  return (from, file) => {
    const known = made.get(from.uuid)
    if (known !== undefined) return known
    const next = matte(from, !(from instanceof MeshBasicMaterial), file)
    made.set(from.uuid, next)
    return next
  }
}

const burns = (o: Object3D): boolean => o instanceof Mesh && o.material instanceof MeshBasicMaterial

function modelLook({ scene }: Model, key: ShapeKey, dress: Dress): Look {
  const node = scene.children.find(o => o.name === groupOf(key))
  if (node === undefined) throw new Error(key)
  const pieces: Piece[] = []
  node.traverse(o => {
    if (!(o instanceof Mesh)) return
    const material = dress(o.material, fileOf(key))
    const casts = !burns(o) && !GRASS.test(key)
    pieces.push({ id: `${key}/${pieces.length}`, geometry: o.geometry, material, local: o.matrixWorld.clone(), color: WHITE, casts })
  })
  return { pieces, hub: node.position.clone(), tall: new Box3().setFromObject(node).max.y }
}

function motionOf(file: string, scene: Object3D, track: AnimationClip, dress: Dress): Motion {
  const root = scene.children.find(o => o.name === track.name)
  if (root === undefined) throw new Error(`${file}:${track.name}`)
  const clip = new Clip(root, track, burns)
  const pieces = clip.nodes.flatMap((o, node) => {
    if (!(o instanceof Mesh)) return []
    const geometry: BufferGeometry = o.geometry
    const material = dress(o.material, file)
    return [{ node, piece: { id: `${file}~${node}`, geometry, material, local: new Matrix4(), color: WHITE, casts: !burns(o) } }]
  })
  return { file, clip, pieces }
}

export async function loadLooks(): Promise<Looks> {
  const loader = new GLTFLoader()
  const models = new Map<string, Model>(
    await Promise.all(
      Object.entries(URLS).map(async ([path, url]) => {
        const { scene, animations } = await loader.loadAsync(url)
        scene.updateMatrixWorld(true)
        return [baseOf(path), { scene, clip: animations.at(0) }] as const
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
  const dress = dresser()
  const of = new Map(
    SHAPE_KEYS.map(key => {
      const model = models.get(fileOf(key))
      return [key, model === undefined ? solidLook(solids, key) : modelLook(model, key, dress)] as const
    }),
  )
  const motions = new Map(
    [...models].flatMap(([file, { scene, clip }]) => (clip === undefined ? [] : [[file, motionOf(file, scene, clip, dress)] as const])),
  )
  return {
    of,
    motions,
    dispose: () =>
      [...[...of.values()].flatMap(l => l.pieces), ...[...motions.values()].flatMap(m => m.pieces.map(p => p.piece))].forEach(p => {
        p.geometry.dispose()
        p.material.map?.dispose()
        p.material.dispose()
      }),
  }
}
