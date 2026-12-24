import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, type Group } from 'three'
import type { ShapeKey } from '../defs/shape.ts'
import type { Looks, Piece } from './looks.ts'

type Pool = { mesh: InstancedMesh; piece: Piece; n: number }

const START = 64
const WHITE = 0xffffff

export class Crowd {
  private readonly root: Group
  private readonly looks: Looks
  private readonly span: number
  private readonly pools = new Map<string, Pool>()
  private readonly spot = new Matrix4()
  private readonly full = new Matrix4()
  private readonly moved = new Matrix4()
  private readonly shade = new Color()

  constructor(root: Group, looks: Looks, span: number) {
    this.root = root
    this.looks = looks
    this.span = span
  }

  begin(): void {
    this.pools.forEach(p => {
      p.n = 0
    })
  }

  put(key: ShapeKey, x: number, up: number, y: number, turn = 0, tint = 0xffffff): void {
    this.putPieces(this.looks.of.get(key)!.pieces, x, up, y, turn, tint)
  }

  set(piece: Piece, x: number, y: number, matrix: Matrix4): void {
    this.add(piece, `${Math.floor(x / this.span)},${Math.floor(y / this.span)}`, matrix, WHITE)
  }

  putPieces(pieces: readonly Piece[], x: number, up: number, y: number, turn = 0, tint = 0xffffff): void {
    this.spot.makeRotationY(turn).setPosition(x, up, y)
    const area = `${Math.floor(x / this.span)},${Math.floor(y / this.span)}`
    pieces.forEach(piece => this.add(piece, area, this.full.multiplyMatrices(this.spot, piece.local), tint))
  }

  end(): void {
    this.pools.forEach(({ mesh, n }) => {
      mesh.count = n
      mesh.visible = n > 0
      if (n === 0) return
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }

  dispose(): void {
    this.pools.forEach(p => this.drop(p.mesh))
    this.pools.clear()
  }

  private add(piece: Piece, area: string, matrix: Matrix4, tint: number): void {
    const pool = this.pool(`${area}/${piece.id}`, piece)
    pool.mesh.setMatrixAt(pool.n, matrix)
    pool.mesh.setColorAt(pool.n, this.shade.setHex(tint).multiply(piece.color))
    pool.n += 1
  }

  private drop(mesh: InstancedMesh): void {
    this.root.remove(mesh)
    mesh.dispose()
  }

  private pool(id: string, piece: Piece): Pool {
    const was = this.pools.get(id)
    if (was !== undefined && was.n < was.mesh.instanceMatrix.count) return was
    const mesh = new InstancedMesh(piece.geometry, piece.material, was === undefined ? START : was.n * 2)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.matrixAutoUpdate = false
    mesh.receiveShadow = true
    mesh.castShadow = piece.casts
    mesh.setColorAt(0, piece.color)
    if (was !== undefined) {
      for (let i = 0; i < was.n; i++) {
        was.mesh.getMatrixAt(i, this.moved)
        mesh.setMatrixAt(i, this.moved)
        was.mesh.getColorAt(i, this.shade)
        mesh.setColorAt(i, this.shade)
      }
      this.drop(was.mesh)
    }
    this.root.add(mesh)
    const pool = { mesh, piece, n: was === undefined ? 0 : was.n }
    this.pools.set(id, pool)
    return pool
  }
}
