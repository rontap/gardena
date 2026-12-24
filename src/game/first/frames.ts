import { CanvasTexture, NearestFilter, SRGBColorSpace, Vector4 } from 'three'
import { VFX_FRAMES, type VfxFrame, type VfxId } from '../sim/ids.ts'
import { VFX } from '../view/vfx.ts'
import { canvasOf } from './paint-ground.ts'

const RAW: Record<string, string> = import.meta.glob('../../assets/vfx/*.svg', { eager: true, query: '?raw', import: 'default' })

const WIDE = 512
const TALL = 1024
const PAD = 2
const BLANK = 4
const DENSE = 2

export type Ink = { left: number; right: number; top: number; bottom: number }

export type Frames = {
  texture: CanvasTexture
  blank: Vector4
  uv: (id: VfxId, frame: VfxFrame) => Vector4
  ink: (id: VfxId) => Ink
}

type Strip = { ink: Ink; uv: readonly Vector4[] }

const fileOf = (id: VfxId): string => `../../assets/vfx/vfx-${id.replace('sprinkler-', '')}.svg`

const numberIn = (tag: string, name: string): number => Number(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)![1])

const box = (x: number, y: number, w: number, h: number): Vector4 => new Vector4(x / WIDE, y / TALL, (x + w) / WIDE, (y + h) / TALL)

export function paintFrames(): Frames {
  const { canvas, ctx } = canvasOf(WIDE, TALL)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, BLANK, BLANK)
  const strips = new Map<VfxId, Strip>()
  let y = BLANK + PAD
  ;(Object.keys(VFX) as VfxId[]).forEach(id => {
    const { frames, span, tall } = VFX[id]
    const ink = { left: span, right: 0, top: tall, bottom: 0 }
    const uv = VFX_FRAMES.slice(0, frames).map(i => {
      const x = i * (span + PAD)
      const group = new RegExp(`<g id="f${i}">([\\s\\S]*?)</g>`).exec(RAW[fileOf(id)])![1]
      ;[...group.matchAll(/<rect[^>]*>/g)].forEach(([tag]) => {
        const [left, top, w, h] = ['x', 'y', 'width', 'height'].map(n => numberIn(tag, n))
        ctx.fillStyle = /\sfill="([^"]*)"/.exec(tag)![1]
        ctx.globalAlpha = tag.includes('fill-opacity') ? Math.min(1, numberIn(tag, 'fill-opacity') * (id.startsWith('sprinkler') ? DENSE : 1)) : 1
        ctx.fillRect(x + left, y + top, w, h)
        ink.left = Math.min(ink.left, left)
        ink.right = Math.max(ink.right, left + w)
        ink.top = Math.min(ink.top, top)
        ink.bottom = Math.max(ink.bottom, top + h)
      })
      return box(x, y, span, tall)
    })
    strips.set(id, { ink, uv })
    y += tall + PAD
  })
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  return {
    texture,
    blank: box(1, 1, BLANK - 2, BLANK - 2),
    uv: (id, frame) => strips.get(id)!.uv[frame],
    ink: id => strips.get(id)!.ink,
  }
}
