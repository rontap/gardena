import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { snapped } from './shade.ts'

test('while the gardener walks, the shadow map moves by whole texels across the sun direction', () => {
  const texel = 0.02
  const toward = new Vector3(0.5, 0.7, 0.3).normalize()
  const east = new Vector3(0, 1, 0).cross(toward).normalize()
  const from = snapped(new Vector3(10, 1, 20), toward, texel)
  const to = snapped(new Vector3(10.337, 1.1, 20.713), toward, texel)
  const steps = to.sub(from).dot(east) / texel
  expect(steps).toBeCloseTo(Math.round(steps))
})
