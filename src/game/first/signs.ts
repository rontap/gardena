import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type Group,
  type Texture,
  type Vector3,
  type Vector4,
} from 'three'

export type Sign = {
  at: Vector3
  left: number
  right: number
  bottom: number
  top: number
  uv: Vector4
  color: Color
  alpha: number
  near: number
  faces: 'yaw' | 'camera'
  glows: boolean
}

const START = 256
const FIELDS = [
  ['aAt', 3],
  ['aBox', 4],
  ['aUv', 4],
  ['aTint', 4],
  ['aMode', 3],
] as const
const STRIDE = FIELDS.reduce((sum, [, n]) => sum + n, 0)

const VERTEX = `
attribute vec3 aAt;
attribute vec4 aBox;
attribute vec4 aUv;
attribute vec4 aTint;
attribute vec3 aMode;
varying vec2 vUv;
varying vec4 vTint;
varying float vGlow;
#include <fog_pars_vertex>
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), aMode.y);
  vec3 spot = aAt + right * mix(aBox.x, aBox.y, position.x) + up * mix(aBox.z, aBox.w, position.y) + normalize(cameraPosition - aAt) * aMode.x;
  vUv = vec2(mix(aUv.x, aUv.z, position.x), mix(aUv.w, aUv.y, position.y));
  vTint = aTint;
  vGlow = aMode.z;
  vec4 mvPosition = viewMatrix * vec4(spot, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const FRAGMENT = `
uniform sampler2D map;
uniform vec3 light;
varying vec2 vUv;
varying vec4 vTint;
varying float vGlow;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = texture2D(map, vUv) * vTint;
  if (gl_FragColor.a < 0.02) discard;
  gl_FragColor.rgb *= mix(light, vec3(1.0), vGlow);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export class Signs {
  private readonly root: Group
  private readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>
  private data = new InstancedInterleavedBuffer(new Float32Array(START * STRIDE), STRIDE)
  private n = 0

  constructor(root: Group, map: Texture) {
    this.root = root
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3))
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: { ...UniformsUtils.clone(UniformsLib.fog), map: { value: map }, light: { value: new Color() } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.bind()
    root.add(this.mesh)
  }

  begin(): void {
    this.n = 0
  }

  add(s: Sign): void {
    if (this.n === this.data.count) this.grow()
    const lean = s.faces === 'camera' ? 1 : 0
    const { at, uv, color } = s
    const at0 = this.n * STRIDE
    const { array } = this.data
    at.toArray(array, at0)
    array.set([s.left, s.right, s.bottom, s.top], at0 + 3)
    uv.toArray(array, at0 + 7)
    color.toArray(array, at0 + 11)
    array.set([s.alpha, s.near, lean, Number(s.glows)], at0 + 14)
    this.n += 1
  }

  end(light: Color): void {
    this.mesh.visible = this.n > 0
    this.mesh.geometry.instanceCount = this.n
    this.mesh.material.uniforms.light.value.copy(light)
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.n * STRIDE)
    this.data.needsUpdate = true
  }

  dispose(): void {
    this.root.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  private grow(): void {
    const more = new Float32Array(this.data.array.length * 2)
    more.set(this.data.array)
    this.mesh.geometry.dispose()
    this.data = new InstancedInterleavedBuffer(more, STRIDE)
    this.bind()
  }

  private bind(): void {
    this.data.setUsage(DynamicDrawUsage)
    let offset = 0
    FIELDS.forEach(([name, size]) => {
      this.mesh.geometry.setAttribute(name, new InterleavedBufferAttribute(this.data, size, offset))
      offset += size
    })
  }
}
