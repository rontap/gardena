import { Vector3, type DirectionalLight } from 'three'

export const SHADOWS = true

const SIDE = 2048
const HALF = 24
const AHEAD = 12
const DEEP = 60
const TEXEL = (2 * HALF) / SIDE
const ROUND = 1.6
const LIFT = 0.035
const BIAS = 0.0003
const UP = new Vector3(0, 1, 0)

const east = new Vector3()
const north = new Vector3()

export function snapped(at: Vector3, toward: Vector3, texel: number): Vector3 {
  east.crossVectors(UP, toward).normalize()
  north.crossVectors(toward, east)
  const x = at.dot(east)
  const y = at.dot(north)
  return at.addScaledVector(east, Math.round(x / texel) * texel - x).addScaledVector(north, Math.round(y / texel) * texel - y)
}

export function castFrom(sun: DirectionalLight): void {
  sun.castShadow = SHADOWS
  sun.shadow.mapSize.set(SIDE, SIDE)
  sun.shadow.radius = ROUND
  sun.shadow.normalBias = LIFT
  sun.shadow.bias = -BIAS
  const { camera } = sun.shadow
  camera.left = -HALF
  camera.right = HALF
  camera.bottom = -HALF
  camera.top = HALF
  camera.near = 1
  camera.far = 2 * DEEP
  camera.updateProjectionMatrix()
}

export function follow(sun: DirectionalLight, eye: Vector3, yaw: number, toward: Vector3): void {
  const { position: centre } = sun.target
  centre.set(eye.x - Math.sin(yaw) * AHEAD, eye.y, eye.z - Math.cos(yaw) * AHEAD)
  snapped(centre, toward, TEXEL)
  sun.position.copy(centre).addScaledVector(toward, DEEP)
}
