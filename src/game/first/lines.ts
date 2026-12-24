import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, type Group } from 'three'
import type { Coord } from '../sim/building.ts'
import { NODES, type Relief } from './relief.ts'

const HALF = 0.022
const LIFT = 0.09

export type Loop = { cells: readonly Coord[]; color: number }

type Side = readonly [x: number, y: number, dx: number, dy: number, col: number, row: number]

const SIDES: readonly Side[] = [
  [0, 0, 1, 0, 0, -1],
  [0, 1, 1, 0, 0, 1],
  [0, 0, 0, 1, -1, 0],
  [1, 0, 0, 1, 1, 0],
]

export class Lines {
  private readonly root: Group
  private readonly material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
  private readonly mesh = new Mesh(new BufferGeometry(), this.material)
  private readonly shade = new Color()

  constructor(root: Group) {
    this.root = root
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    root.add(this.mesh)
  }

  draw(relief: Relief, loops: readonly Loop[]): void {
    const pos: number[] = []
    const tint: number[] = []
    loops.forEach(({ cells, color }) => {
      const { r, g, b } = this.shade.setHex(color)
      const inside = new Set(cells.map(c => `${c.col},${c.row}`))
      cells.forEach(({ col, row }) =>
        SIDES.filter(([, , , , dc, dr]) => !inside.has(`${col + dc},${row + dr}`)).forEach(([x, y, dx, dy]) => {
          for (let i = 0; i < NODES; i++) {
            const from = i / NODES - (i === 0 ? HALF : 0)
            const to = (i + 1) / NODES + (i === NODES - 1 ? HALF : 0)
            ;([[from, -HALF], [to, -HALF], [from, HALF], [from, HALF], [to, -HALF], [to, HALF]] as const).forEach(([along, across]) => {
              const px = col + x + dx * along + dy * across
              const py = row + y + dy * along + dx * across
              pos.push(px, relief.heightAt(px, py) + LIFT, py)
              tint.push(r, g, b)
            })
          }
        }),
      )
    })
    this.mesh.geometry.dispose()
    this.mesh.geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      .setAttribute('color', new BufferAttribute(new Float32Array(tint), 3))
    this.mesh.visible = pos.length > 0
  }

  dispose(): void {
    this.root.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
