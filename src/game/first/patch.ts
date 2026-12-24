import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, type Group, type Texture } from 'three'
import type { Dig } from '../view/effects.ts'
import type { Relief } from './relief.ts'

const LIFT = 0.03
const STEPS = 4
const CORNERS = [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]] as const
const POINTS = STEPS * STEPS * CORNERS.length

export class Patch {
  private readonly root: Group
  private readonly mesh: Mesh<BufferGeometry, MeshLambertMaterial>

  constructor(root: Group, soil: Texture) {
    this.root = root
    this.mesh = new Mesh(new BufferGeometry(), new MeshLambertMaterial({ map: soil }))
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    root.add(this.mesh)
  }

  draw(relief: Relief, digs: readonly Dig[]): void {
    this.mesh.visible = digs.length > 0
    if (digs.length === 0) return
    const pos = new Float32Array(digs.length * POINTS * 3)
    const uv = new Float32Array(digs.length * POINTS * 2)
    digs.forEach(({ at, done }, d) => {
      for (let n = 0; n < POINTS; n++) {
        const square = Math.floor(n / CORNERS.length)
        const [i, j] = CORNERS[n % CORNERS.length]
        const x = at.col + 0.5 + (((square % STEPS) + i) / STEPS - 0.5) * done
        const y = at.row + 0.5 + ((Math.floor(square / STEPS) + j) / STEPS - 0.5) * done
        const k = d * POINTS + n
        pos.set([x, relief.heightAt(x, y) + LIFT, y], k * 3)
        uv.set([x / 2, y / 2], k * 2)
      }
    })
    this.mesh.geometry.dispose()
    this.mesh.geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3)).setAttribute('uv', new BufferAttribute(uv, 2))
    this.mesh.geometry.computeVertexNormals()
  }

  dispose(): void {
    this.root.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
