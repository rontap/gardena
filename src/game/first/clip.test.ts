import { AnimationClip, Object3D, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three'
import { expect, test } from 'vitest'
import { Clip } from './clip.ts'

test('a clip holds its first pose at weight 0, its own pose at weight 1, and ends where it starts', () => {
  const root = new Object3D()
  root.name = 'work'
  const crank = new Object3D()
  crank.name = 'crank'
  const knob = new Object3D()
  knob.position.set(1, 0, 0)
  crank.add(knob)
  root.add(crank)
  const clip = new Clip(
    root,
    new AnimationClip('work', 2, [
      new VectorKeyframeTrack('crank.position', [0, 1, 2], [0, 1, 0, 0, 3, 0, 0, 1, 0]),
      new QuaternionKeyframeTrack('crank.quaternion', [0, 1, 2], [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, -1]),
    ]),
    () => false,
  )
  const at = (t: number, weight: number): number[] => {
    clip.pose(t, weight)
    return new Vector3().applyMatrix4(clip.at(2)).toArray()
  }
  const close = (got: number[], want: number[]): void => got.forEach((v, i) => expect(v).toBeCloseTo(want[i]))
  close(at(1, 0), [1, 1, 0])
  close(at(1, 1), [-1, 3, 0])
  close(at(1.99999, 1), at(0, 1))
})
