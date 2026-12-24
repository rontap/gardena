import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, type Group } from 'three'
import type { ShapeKey } from '../defs/shape.ts'
import type { Looks, Piece } from './looks.ts'

type Pool = { mesh: InstancedMesh; piece: Piece; n: number }

const START = 64

export class Crowd {
  private readonly root: Group
  private readonly looks: Looks
  private readonly span: number
  private readonly pools = new Map<string, Pool>()
  private readonly spot = new Matrix4()
  private readonly full = new Matrix4()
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
    const pieces = this.looks.of.get(key)
    if (pieces === undefined) throw new Error(key)
    this.putPieces(pieces, x, up, y, turn, tint)
  }

  putPieces(pieces: readonly Piece[], x: number, up: number, y: number, turn = 0, tint = 0xffffff): void {
    this.spot.makeRotationY(turn).setPosition(x, up, y)
    const area = `${Math.floor(x / this.span)},${Math.floor(y / this.span)}`
    pieces.forEach(piece => {
      const pool = this.pool(`${area}/${piece.id}`, piece)
      pool.mesh.setMatrixAt(pool.n, this.full.multiplyMatrices(this.spot, piece.local))
      pool.mesh.setColorAt(pool.n, this.shade.setHex(tint).multiply(piece.color))
      pool.n += 1
    })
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
    mesh.setColorAt(0, piece.color)
    if (was !== undefined) {
      for (let i = 0; i < was.n; i++) {
        was.mesh.getMatrixAt(i, this.full)
        mesh.setMatrixAt(i, this.full)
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
