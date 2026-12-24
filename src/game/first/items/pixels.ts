export type Pixels = { side: number; at: readonly string[] }

export type Ink = 'keeps-detail' | 'goes'

export type Layer ={ markup: string; x: number; y: number }

export const EMPTY = ''
const INK = '#1c1710'
const SEARCH = 7
const TOUCHING = 2

const DARKER: Record<string, string> = {
  '#e0d8c4': '#cfc6b0',
  '#cfc6b0': '#b7ae99',
  '#b7ae99': '#9c937e',
  '#a8703f': '#8a5a32',
  '#8a5a32': '#6b4423',
  '#6b4423': '#4f321a',
  '#6bc04a': '#4a7c3f',
  '#4a7c3f': '#3a6232',
  '#3a6232': '#3a6232',
  '#d4a017': '#8a5a32',
  '#c43c3c': '#8b3a2a',
  '#d4788c': '#c43c3c',
  '#8b3a2a': '#6f2d21',
  '#8a9198': '#4c4844',
  '#4c4844': '#2c322c',
  '#2c322c': '#2c322c',
  '#3d7ea6': '#2b5d7e',
  '#8a7040': '#6b4423',
  '#6b5830': '#4f321a',
  '#4a3018': '#4f321a',
}

const field = (tag: string, name: string): string => {
  const found = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)
  if (found === null) throw new Error(`${name}: ${tag}`)
  return found[1]!
}

export function paint(side: number, layers: readonly Layer[]): Pixels {
  const at = new Array<string>(side * side).fill(EMPTY)
  layers.forEach(layer => {
    const shown = layer.markup.replace(/<g [^>]*display="none"[^>]*>[\s\S]*?<\/g>/g, '')
    ;[...shown.matchAll(/<rect[^>]*>/g)].forEach(([tag]) => {
      const x = layer.x + Number(field(tag, 'x'))
      const y = layer.y + Number(field(tag, 'y'))
      const right = Math.min(side, x + Number(field(tag, 'width')))
      const foot = Math.min(side, y + Number(field(tag, 'height')))
      for (let j = Math.max(0, y); j < foot; j++) for (let i = Math.max(0, x); i < right; i++) at[j * side + i] = field(tag, 'fill')
    })
  })
  return { side, at }
}

export const colourAt = (p: Pixels, i: number, j: number): string => (i < 0 || j < 0 || i >= p.side || j >= p.side ? EMPTY : p.at[j * p.side + i]!)

const STEPS = Array.from({ length: 2 * SEARCH + 1 }, (_, n) => n - SEARCH)
const AROUND = STEPS.flatMap(y => STEPS.map(x => ({ x, y, far: Math.hypot(x, y) })))
  .filter(o => o.far > 0 && o.far <= SEARCH)
  .sort((a, b) => a.far - b.far)

export function withoutInk(p: Pixels, ink: Ink, partOf: (i: number, j: number) => number): Pixels {
  return {
    side: p.side,
    at: p.at.map((own, n) => {
      if (own !== INK) return own
      const i = n % p.side
      const j = Math.floor(n / p.side)
      const part = partOf(i, j)
      const near = AROUND.map(o => ({ far: o.far, colour: colourAt(p, i + o.x, j + o.y), beyond: partOf(i + o.x, j + o.y) !== part }))
      if (ink === 'keeps-detail' && !near.some(o => o.far < TOUCHING && (o.beyond || o.colour === EMPTY))) return own
      const inner = near.find(o => !o.beyond && o.colour in DARKER)
      return inner === undefined ? own : DARKER[inner.colour]!
    }),
  }
}
