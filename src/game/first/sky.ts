import {
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Camera,
  type Scene,
} from 'three'
import { DAY_SECONDS } from '../sim/clock.ts'
import { castFrom, follow } from './shade.ts'

export const HAND_LAYER = 1

const FOG_NEAR = 26
const FOG_FAR = 60
const DOME = 110
const SUN_FAR = 95
const SUN_SIZE = 8
const LEAN = 0.45
const SIDEWAYS = 0.5
const SUN_STEP_S = 0.5
const WHITE = new Color(0xffffff)

type Hour = { t: number; az: number; el: number; sun: Color; power: number; zenith: Color; horizon: Color; sky: number }

const hour = (t: number, az: number, el: number, sun: number, power: number, zenith: number, horizon: number, sky: number): Hour => ({
  t,
  az: (az * Math.PI) / 180,
  el: (el * Math.PI) / 180,
  sun: new Color(sun),
  power,
  zenith: new Color(zenith),
  horizon: new Color(horizon),
  sky,
})

const HOURS: readonly Hour[] = [
  hour(0, 10, 12, 0xffbe8a, 3.2, 0x5b7fa6, 0xe9b592, 1.9),
  hour(0.12, 30, 26, 0xffe0b8, 2.9, 0x5793b0, 0xd5d4c4, 2),
  hour(0.25, 55, 42, 0xfff3da, 2.4, 0x4f93bd, 0xa9d0dc, 2.1),
  hour(0.45, 90, 58, 0xfffaf0, 2.4, 0x4a90bf, 0xa9d0dc, 2.1),
  hour(0.65, 125, 40, 0xfff0d2, 2.4, 0x4f93bd, 0xb4d0d4, 2.1),
  hour(0.8, 150, 17, 0xffb066, 3.4, 0x5a779e, 0xe5a06c, 1.8),
  hour(0.9, 168, 5, 0xff8a55, 1.8, 0x3d4d78, 0xa8707a, 1.9),
  hour(0.95, 175, 2, 0xc77a7a, 0, 0x33406a, 0x6f6787, 1.7),
  hour(0.97, 5, 3, 0xd09080, 0, 0x3c4b76, 0x80748c, 1.8),
  hour(1, 10, 12, 0xffbe8a, 3.2, 0x5b7fa6, 0xe9b592, 1.9),
]

function between(t: number): { a: Hour; b: Hour; k: number } {
  const p = t / DAY_SECONDS
  const next = HOURS.findIndex(h => h.t > p)
  const a = HOURS[next - 1]
  const b = HOURS[next]
  return { a, b, k: (p - a.t) / (b.t - a.t) }
}

function sunAt(t: number, into: Vector3): Vector3 {
  const { a, b, k } = between(t)
  const az = a.az + (b.az - a.az) * k
  const el = a.el + (b.el - a.el) * k
  return into.set(Math.cos(az) * Math.cos(el), Math.sin(el), LEAN * Math.cos(el)).normalize()
}

export class Sky {
  private readonly scene: Scene
  private readonly sun = new DirectionalLight()
  private readonly air = new HemisphereLight(0xffffff, 0x8a7a5a)
  private readonly fog = new Fog(0xffffff, FOG_NEAR, FOG_FAR)
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>
  private readonly disc: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly zenith = new Color()
  private readonly horizon = new Color()
  private readonly toward = new Vector3()
  private readonly glare = new Color()
  readonly light = new Color()

  constructor(scene: Scene) {
    this.scene = scene
    this.dome = new Mesh(
      new SphereGeometry(DOME, 24, 12),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: { zenith: { value: this.zenith }, horizon: { value: this.horizon } },
        vertexShader: 'varying float vUp;\nvoid main() { vUp = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform vec3 zenith;\nuniform vec3 horizon;\nvarying float vUp;\nvoid main() { gl_FragColor = vec4(mix(horizon, zenith, smoothstep(0.02, 0.55, vUp)), 1.0);\n#include <colorspace_fragment>\n}',
      }),
    )
    this.disc = new Mesh(new PlaneGeometry(SUN_SIZE, SUN_SIZE), new MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true }))
    this.dome.renderOrder = -2
    this.disc.renderOrder = -1
    this.dome.frustumCulled = false
    scene.fog = this.fog
    this.sun.layers.enable(HAND_LAYER)
    this.air.layers.enable(HAND_LAYER)
    castFrom(this.sun)
    scene.add(this.sun, this.sun.target, this.air, this.dome, this.disc)
  }

  update(t: number, camera: Camera, yaw: number): void {
    const eye = camera.position
    const { a, b, k } = between(t)
    const mix = (from: number, to: number): number => from + (to - from) * k
    this.sun.color.lerpColors(a.sun, b.sun, k)
    this.sun.intensity = mix(a.power, b.power)
    follow(this.sun, eye, yaw, sunAt(Math.floor(t / SUN_STEP_S) * SUN_STEP_S, this.toward))
    sunAt(t, this.toward)
    this.zenith.lerpColors(a.zenith, b.zenith, k)
    this.horizon.lerpColors(a.horizon, b.horizon, k)
    this.fog.color.copy(this.horizon)
    this.air.color.lerpColors(this.horizon, this.zenith, 0.25).lerp(WHITE, 0.45)
    this.air.intensity = mix(a.sky, b.sky)
    this.light
      .copy(this.air.color)
      .multiplyScalar(this.air.intensity / Math.PI)
      .add(this.glare.copy(this.sun.color).multiplyScalar((this.sun.intensity * SIDEWAYS) / Math.PI))
    this.light.setRGB(Math.min(1, this.light.r), Math.min(1, this.light.g), Math.min(1, this.light.b))
    this.dome.position.copy(eye)
    this.disc.material.color.copy(this.sun.color)
    this.disc.material.opacity = Math.min(1, this.sun.intensity)
    this.disc.position.copy(eye).addScaledVector(this.toward, SUN_FAR)
    this.disc.quaternion.copy(camera.quaternion)
  }

  dispose(): void {
    this.scene.remove(this.sun, this.sun.target, this.air, this.dome, this.disc)
    this.dome.geometry.dispose()
    this.dome.material.dispose()
    this.disc.geometry.dispose()
    this.disc.material.dispose()
    this.sun.dispose()
    this.air.dispose()
  }
}
