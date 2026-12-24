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

export const HAND_LAYER = 1

const FOG_NEAR = 26
const FOG_FAR = 60
const DOME = 110
const SUN_FAR = 95
const SUN_SIZE = 8
const LEAN = 0.45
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
  hour(0, 10, 12, 0xffbe8a, 2.2, 0x5b7fa6, 0xe9b592, 2.1),
  hour(0.12, 30, 26, 0xffe0b8, 2.4, 0x5793b0, 0xd5d4c4, 2.1),
  hour(0.25, 55, 42, 0xfff3da, 2.4, 0x4f93bd, 0xa9d0dc, 2.1),
  hour(0.45, 90, 58, 0xfffaf0, 2.4, 0x4a90bf, 0xa9d0dc, 2.1),
  hour(0.65, 125, 40, 0xfff0d2, 2.4, 0x4f93bd, 0xb4d0d4, 2.1),
  hour(0.8, 150, 17, 0xffb066, 2.3, 0x5a779e, 0xe5a06c, 2),
  hour(0.9, 168, 5, 0xff8a55, 1.2, 0x3d4d78, 0xa8707a, 1.9),
  hour(0.95, 175, 2, 0xc77a7a, 0, 0x33406a, 0x6f6787, 1.7),
  hour(0.97, 5, 3, 0xd09080, 0, 0x3c4b76, 0x80748c, 1.8),
  hour(1, 10, 12, 0xffbe8a, 2.2, 0x5b7fa6, 0xe9b592, 2.1),
]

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
    scene.add(this.sun, this.sun.target, this.air, this.dome, this.disc)
  }

  update(t: number, camera: Camera): void {
    const eye = camera.position
    const p = t / DAY_SECONDS
    const next = HOURS.findIndex(h => h.t > p)
    const a = HOURS[next - 1]
    const b = HOURS[next]
    const k = (p - a.t) / (b.t - a.t)
    const mix = (from: number, to: number): number => from + (to - from) * k
    const az = mix(a.az, b.az)
    const el = mix(a.el, b.el)
    this.toward.set(Math.cos(az) * Math.cos(el), Math.sin(el), LEAN * Math.cos(el)).normalize()
    this.sun.color.lerpColors(a.sun, b.sun, k)
    this.sun.intensity = mix(a.power, b.power)
    this.sun.target.position.copy(eye)
    this.sun.position.copy(eye).addScaledVector(this.toward, 10)
    this.zenith.lerpColors(a.zenith, b.zenith, k)
    this.horizon.lerpColors(a.horizon, b.horizon, k)
    this.fog.color.copy(this.horizon)
    this.air.color.lerpColors(this.horizon, this.zenith, 0.25).lerp(WHITE, 0.45)
    this.air.intensity = mix(a.sky, b.sky)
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
