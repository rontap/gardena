import { expect, test } from 'vitest'
import { ANNUAL_IDS } from '../../sim/ids.ts'
import { ItemMeshes } from './item-mesh.ts'

test('the seeds of every field crop are a bag that lies on the ground', () => {
  const meshes = new ItemMeshes()
  ANNUAL_IDS.forEach(crop => {
    const mesh = meshes.of({ kind: 'seeds', crop, named: false, quality: 0, count: 5 })
    if (mesh.kind === 'unmade') throw new Error(crop)
    const lying = mesh.geometry.clone().applyMatrix4(mesh.ground)
    lying.computeBoundingBox()
    expect(lying.boundingBox!.min.y).toBeCloseTo(0)
  })
})
