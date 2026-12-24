import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, type Group, type Texture } from 'three'
import type { VfxId } from '../sim/ids.ts'
import { stateShot, type VfxMount } from '../view/effects.ts'
import { VFX } from '../view/vfx.ts'
import type { Frames } from './frames.ts'
import { NODES, type Relief } from './relief.ts'

const LIFT = 0.16
const HEAD_UP = 0.65
const UNITS = 24

type Sheet = { mesh: Mesh<BufferGeometry, MeshBasicMaterial>; map: Texture; sig: string }

function drape(relief: Relief, mounts: readonly VfxMount[]): BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  mounts.forEach(({ id, col, row, rot }) => {
    const w = VFX[id].span / UNITS
    const h = VFX[id].tall / UNITS
    const turned = rot === 90
    const put = (head: number, i: number, j: number): void => {
      const x = i / NODES - w / 2
      const y = j / NODES - h / 2
      const px = col + (turned ? -y : x)
      const py = row + (turned ? x : y)
      const out = Math.min(1, Math.max(Math.abs(x) / (w / 2), Math.abs(y) / (h / 2)))
      pos.push(px, relief.heightAt(px, py) + LIFT + head * (1 - out ** 2), py)
      uv.push(i / NODES / w, j / NODES / h)
    }
    ;[0, HEAD_UP].forEach(head => {
      for (let j = 0; j < h * NODES; j++) {
        for (let i = 0; i < w * NODES; i++) {
          ;([[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]] as const).forEach(([a, b]) => put(head, i + a, j + b))
        }
      }
    })
  })
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
}

export class Sprays {
  private readonly root: Group
  private readonly frames: Frames
  private readonly sheets = new Map<VfxId, Sheet>()

  constructor(root: Group, frames: Frames) {
    this.root = root
    this.frames = frames
  }

  update(relief: Relief, mounts: readonly VfxMount[], light: Color, now: number): void {
    const wanted = Map.groupBy(mounts, m => m.id)
    this.sheets.forEach((sheet, id) => {
      sheet.mesh.visible = wanted.has(id)
    })
    wanted.forEach((list, id) => {
      const sheet = this.sheet(id)
      const sig = list.map(m => `${m.col},${m.row},${m.rot},${relief.heightAt(m.col, m.row).toFixed(3)}`).join(';')
      if (sig !== sheet.sig) {
        sheet.sig = sig
        sheet.mesh.geometry.dispose()
        sheet.mesh.geometry = drape(relief, list)
      }
      const shot = stateShot(id, now)
      if (shot.kind === 'rest') return
      const { x, y, z, w } = this.frames.uv(id, shot.frame)
      sheet.map.offset.set(x, y)
      sheet.map.repeat.set(z - x, w - y)
      sheet.mesh.material.color.copy(light)
    })
  }

  dispose(): void {
    this.sheets.forEach(({ mesh, map }) => {
      this.root.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
      map.dispose()
    })
  }

  private sheet(id: VfxId): Sheet {
    const known = this.sheets.get(id)
    if (known !== undefined) return known
    const map = this.frames.texture.clone()
    const mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide }))
    mesh.frustumCulled = false
    mesh.renderOrder = 1
    this.root.add(mesh)
    const made = { mesh, map, sig: '' }
    this.sheets.set(id, made)
    return made
  }
}
