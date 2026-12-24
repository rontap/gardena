import { Matrix4, Quaternion, Vector3, type AnimationClip, type Interpolant, type KeyframeTrack, type Object3D } from 'three'

type Pose = { at: Vector3; turn: Quaternion; size: Vector3 }

type Joint = {
  name: string
  parent: number
  grows: boolean
  start: Pose
  now: Pose
  tracks: readonly ((t: number, into: Pose) => void)[]
  local: Matrix4
  full: Matrix4
}

const SPECK = 0.001

const poseOf =(o: Object3D): Pose => ({ at: o.position.clone(), turn: o.quaternion.clone(), size: o.scale.clone() })

function reader(track: KeyframeTrack): (t: number, into: Pose) => void {
  const values = (track as KeyframeTrack & { createInterpolant: () => Interpolant }).createInterpolant()
  const path = track.name.slice(track.name.lastIndexOf('.') + 1)
  if (path === 'position') return (t, { at }) => at.fromArray(values.evaluate(t))
  if (path === 'scale') return (t, { size }) => size.fromArray(values.evaluate(t))
  if (path === 'quaternion') return (t, { turn }) => turn.fromArray(values.evaluate(t))
  throw new Error(track.name)
}

export class Clip {
  readonly seconds: number
  readonly nodes: readonly Object3D[]
  private readonly joints: readonly Joint[]
  private readonly grown = new Vector3()

  constructor(root: Object3D, clip: AnimationClip, grows: (node: Object3D) => boolean) {
    const nodes: Object3D[] = []
    root.traverse(o => nodes.push(o))
    this.nodes = nodes
    this.seconds = clip.duration
    this.joints = nodes.map(o => {
      const start = poseOf(o)
      const tracks = clip.tracks.filter(t => t.name.startsWith(`${o.name}.`)).map(reader)
      tracks.forEach(read => read(0, start))
      return {
        name: o.name,
        parent: o === root ? -1 : nodes.indexOf(o.parent!),
        grows: grows(o),
        start,
        now: poseOf(o),
        tracks,
        local: new Matrix4().compose(start.at, start.turn, start.size),
        full: new Matrix4(),
      }
    })
  }

  pose(t: number, weight: number): void {
    this.joints.forEach(j => {
      const { start, now } = j
      if (j.tracks.length > 0 || j.grows) {
        j.tracks.forEach(read => read(t % this.seconds, now))
        now.at.lerpVectors(start.at, now.at, weight)
        now.turn.slerp(start.turn, 1 - weight)
        now.size.lerpVectors(start.size, now.size, weight)
        j.local.compose(now.at, now.turn, now.size)
        if (j.grows) j.local.scale(this.grown.setScalar(Math.max(weight, SPECK)))
      }
      if (j.parent === -1) j.full.copy(j.local)
      else j.full.multiplyMatrices(this.joints[j.parent].full, j.local)
    })
  }

  at(node: number): Matrix4 {
    return this.joints[node].full
  }

  find(name: string): number {
    return this.joints.findIndex(j => j.name === name)
  }
}
