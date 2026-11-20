export type Facing = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Legs = 'stand' | 'a' | 'b' | 'scratch-a' | 'scratch-b' | 'tuck'
export type Wing = 'fold' | 'half' | 'up' | 'down'
export type Head =
  | { kind: 'up'; facing: Facing; dx: number; dy: number }
  | { kind: 'peck'; depth: 'mid' | 'down' }
  | { kind: 'preen'; wiggle: number }
export type Pose = { facing: Facing; head: Head; legs: Legs; wing: Wing; lift: number }
export type Feathers = 'white' | 'brown'

export const FACINGS: readonly Facing[] = [0, 1, 2, 3, 4, 5, 6, 7]
export const SIZE = 24
export const GX = 12
export const GY = 22

export const turn = (f: Facing, n: number): Facing => FACINGS[(((f + n) % 8) + 8) % 8]

type Pt = readonly [number, number]
type Grid = { readonly at: Pt; readonly rows: readonly string[] }
type View = 'e' | 'se' | 's' | 'ne' | 'n'
type Art = {
  readonly body: Grid
  readonly neck: Pt
  readonly head: Grid
  readonly down: Grid
  readonly mid: Pt
  readonly bow: Grid
  readonly bowNeck: Pt
  readonly peck: Pt
  readonly preen: Pt
  readonly preenTurn: number
  readonly hips: Pt
  readonly toes: Pt
  readonly axis: 'x' | 'lift'
  readonly behind: boolean
  readonly wings: { readonly [K in Exclude<Wing, 'fold'>]: Grid }
}

const TUCK = 2
const LONG = 1
const INKED = new Set(['w', 's', 'r', 'k'])
const N4: readonly Pt[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
const BRUSH: readonly Pt[] = [-1, 0, 1].flatMap(x => [0, 1].map((y): Pt => [x, y]))

const INK = 0x1c1710
const HOUSE = 0xcfc6b0
const SLAB = 0xb7ae99
const DIRT = 0x8a5a32
const DIRT_DARK = 0x6b4423
const RED = 0xc43c3c
const RIPE = 0xd4a017

const COLORS: { readonly [K in Feathers]: Readonly<Record<string, number>> } = {
  white: { w: HOUSE, s: SLAB, r: RED, k: INK, y: RIPE },
  brown: { w: DIRT, s: DIRT_DARK, r: RED, k: INK, y: RIPE },
}

const FEET_X: { readonly [K in Exclude<Legs, 'tuck'>]: readonly [Pt, Pt] } = {
  stand: [
    [0, 0],
    [0, 0],
  ],
  a: [
    [-1, 0],
    [1, 0],
  ],
  b: [
    [1, 0],
    [-1, 0],
  ],
  'scratch-a': [
    [0, 0],
    [-2, -1],
  ],
  'scratch-b': [
    [0, 0],
    [-3, 0],
  ],
}

const FEET_LIFT: { readonly [K in Exclude<Legs, 'tuck'>]: readonly [Pt, Pt] } = {
  stand: [
    [0, 0],
    [0, 0],
  ],
  a: [
    [0, 0],
    [0, -1],
  ],
  b: [
    [0, -1],
    [0, 0],
  ],
  'scratch-a': [
    [0, 0],
    [0, -1],
  ],
  'scratch-b': [
    [0, 0],
    [0, 0],
  ],
}

const SIDE_WINGS: Art['wings'] = {
  half: { at: [-5, -8], rows: ['..www.', '.swwww', 'ss....'] },
  up: { at: [-6, -13], rows: ['..s...', '.sws..', 'swwws.', '.swwws', '..swww', '...sww'] },
  down: { at: [-6, -5], rows: ['.wwwww', 'swwwws', 'sswwws', '.ssws.', '..ss..'] },
}

const FRONT_WINGS: Art['wings'] = {
  half: { at: [-6, -6], rows: ['s..........s', 'ss........ss'] },
  up: {
    at: [-8, -12],
    rows: ['s..............s', 'ss............ss', 'sws..........sws', '.sws........sws.', '..sws......sws..', '...ss......ss...'],
  },
  down: { at: [-8, -7], rows: ['...ww......ww...', '.swww......wwws.', 'ssww........wwss', 'ss............ss'] },
}

const SIDE_DOWN: Grid = { at: [-1, 0], rows: ['.ww.', 'wwwr', 'wkwr', 'rww.', '.y..'] }

const SIDE_BOW: Grid = {
  at: [-6, -11],
  rows: ['w..........', 'sw.........', 'wsw........', 'wwsww......', 'swwwwwww...', '.wswssswww.', '..wwwwwwwww', '..wwwwwwww.', '...ssssss..'],
}

const ART: { readonly [K in View]: Art } = {
  e: {
    body: {
      at: [-7, -10],
      rows: [
        '.w...........',
        'wsw..........',
        'wwsw.........',
        'wwwwwwwwwwww.',
        'swwswwwwwwwww',
        '.wwwsssssswww',
        '.wwwwwwwwwww.',
        '...sssssss...',
      ],
    },
    neck: [2, -7],
    head: { at: [-1, -5], rows: ['.rrr..', '.www..', 'wwwkwy', 'wwwwr.', 'wwwwr.', 'wwww..'] },
    down: SIDE_DOWN,
    mid: [2, 2],
    bow: {
      at: [-7, -12],
      rows: [
        'w............',
        'sw...........',
        'wsw..........',
        'wwsww........',
        'swwwwww......',
        '.wswwwwww....',
        '.wwwsssswwww.',
        '..wwwwwwwwwww',
        '...wwwwwwwww.',
        '....ssssss...',
      ],
    },
    bowNeck: [4, -5],
    peck: [2, 1],
    preen: [-4, 1],
    preenTurn: 3,
    hips: [-2, 1],
    toes: [1, 1],
    axis: 'x',
    behind: false,
    wings: SIDE_WINGS,
  },
  se: {
    body: {
      at: [-6, -9],
      rows: ['.w.........', 'wsw........', 'wwswwwwww..', 'swwwwwwwwww', '.wwssssswww', '.wwwwwwwww.', '..sssssss..'],
    },
    neck: [1, -7],
    head: { at: [-1, -5], rows: ['.rrr.', '.www.', 'wwkww', 'wwwwy', 'wwwr.', 'www..'] },
    down: SIDE_DOWN,
    mid: [2, 2],
    bow: SIDE_BOW,
    bowNeck: [3, -5],
    peck: [2, 1],
    preen: [-4, 1],
    preenTurn: 3,
    hips: [-2, 1],
    toes: [1, 1],
    axis: 'x',
    behind: false,
    wings: SIDE_WINGS,
  },
  s: {
    body: {
      at: [-5, -8],
      rows: ['.swwwwwws.', 'swwwwwwwws', 'swwwwwwwws', 'swwwwwwwws', '.swwwwwws.', '..ssssss..'],
    },
    neck: [0, -8],
    head: { at: [-2, -4], rows: ['.rr.', 'wwww', 'kwwk', 'wyyw', 'wrrw'] },
    down: { at: [-2, 0], rows: ['.rr.', 'wrrw', 'wwww', '.yy.'] },
    mid: [0, 2],
    bow: {
      at: [-5, -10],
      rows: ['...ssss...', '..swwwws..', '.swwwwwws.', 'swwwwwwwws', 'swwwwwwwws', 'swwwwwwwws', '.swwwwwws.', '..ssssss..'],
    },
    bowNeck: [0, -6],
    peck: [0, 3],
    preen: [2, 1],
    preenTurn: -2,
    hips: [-2, 1],
    toes: [-1, 1],
    axis: 'lift',
    behind: false,
    wings: FRONT_WINGS,
  },
  ne: {
    body: {
      at: [-6, -9],
      rows: ['.ww........', 'wsww.......', 'wswwwwwwww.', 'swwwwwwwwww', '.wwwwwwwwws', '.swwwwwwws.', '..sssssss..'],
    },
    neck: [1, -7],
    head: { at: [-1, -5], rows: ['..rr.', '.wwww', 'wwwww', 'swwww', '.www.', '.ww..'] },
    down: { at: [-1, 0], rows: ['.rr.', 'wwww', 'wwww'] },
    mid: [2, 2],
    bow: SIDE_BOW,
    bowNeck: [3, -5],
    peck: [2, 1],
    preen: [-4, 1],
    preenTurn: -3,
    hips: [-2, 1],
    toes: [1, 1],
    axis: 'x',
    behind: true,
    wings: SIDE_WINGS,
  },
  n: {
    body: {
      at: [-5, -9],
      rows: ['....ss....', '...swws...', '.wwwwwwww.', 'swwwwwwwws', 'swwwwwwwws', '.swwwwwws.', '..ssssss..'],
    },
    neck: [0, -8],
    head: { at: [-2, -4], rows: ['.rr.', 'wwww', 'wwww', 'wwww', 'wwww'] },
    down: { at: [-2, 0], rows: ['.rr.', 'wwww', 'wwww'] },
    mid: [0, 2],
    bow: {
      at: [-5, -11],
      rows: ['....ss....', '...swws...', '...swws...', '.wwwwwwww.', 'swwwwwwwws', 'swwwwwwwws', 'swwwwwwwws', '.swwwwwws.', '..ssssss..'],
    },
    bowNeck: [0, -6],
    peck: [0, 2],
    preen: [2, 1],
    preenTurn: 2,
    hips: [-2, 1],
    toes: [0, 0],
    axis: 'lift',
    behind: true,
    wings: FRONT_WINGS,
  },
}

const DRAWN: readonly { readonly view: View; readonly flip: boolean }[] = [
  { view: 'e', flip: false },
  { view: 'se', flip: false },
  { view: 's', flip: false },
  { view: 'se', flip: true },
  { view: 'e', flip: true },
  { view: 'ne', flip: true },
  { view: 'n', flip: false },
  { view: 'ne', flip: false },
]

const VIEW_FACING: { readonly [K in View]: Facing } = { e: 0, se: 1, s: 2, ne: 7, n: 6 }

const mirrorFacing = (f: Facing): Facing => turn(0, 4 - f)
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]

function line([x0, y0]: Pt, [x1, y1]: Pt): Pt[] {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  return Array.from({ length: n + 1 }, (_, i): Pt => [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)])
}

type Placed = { grid: Grid; mirror: boolean; at: Pt; behind: boolean }

function headOf(pose: Pose, view: View, flip: boolean, neck: Pt): Placed {
  const art = ART[view]
  const h = pose.head
  if (h.kind === 'peck') {
    const down = h.depth === 'down'
    return { grid: down ? art.down : art.head, mirror: false, at: add(neck, down ? art.peck : art.mid), behind: art.behind }
  }
  if (h.kind === 'preen') {
    const look = DRAWN[turn(VIEW_FACING[view], art.preenTurn)]
    return { grid: ART[look.view].head, mirror: look.flip, at: add(neck, [art.preen[0] + h.wiggle, art.preen[1]]), behind: false }
  }
  const look = DRAWN[flip ? mirrorFacing(h.facing) : h.facing]
  return { grid: ART[look.view].head, mirror: look.flip, at: add(neck, [flip ? -h.dx : h.dx, h.dy]), behind: ART[look.view].behind }
}

function compose(pose: Pose): string[][] {
  const { view, flip } = DRAWN[pose.facing]
  const art = ART[view]
  const buf = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => '.'))
  const put = ([x, y]: Pt, c: string): void => {
    buf[GY + y][GX + x] = c
  }
  const blit = (g: Grid, [ox, oy]: Pt, mirror: boolean): void =>
    g.rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== '.') put([ox + (mirror ? -1 - (g.at[0] + i) : g.at[0] + i), oy + g.at[1] + j], c)
      }),
    )
  const lift = pose.legs === 'tuck' ? TUCK : pose.lift - LONG
  if (pose.legs !== 'tuck') {
    const feet = (art.axis === 'x' ? FEET_X : FEET_LIFT)[pose.legs]
    feet.forEach(([fx, fy], i) => {
      const foot: Pt = [art.hips[i] + fx, fy - 1]
      line([art.hips[i], lift - 2], foot).forEach(p => put(p, 'y'))
      if (art.toes[i] !== 0) put([foot[0] + art.toes[i], foot[1]], 'y')
    })
  }
  const bowed = pose.head.kind === 'peck' && pose.head.depth === 'down'
  const neck = add(bowed ? art.bowNeck : art.neck, [0, lift])
  const head = headOf(pose, view, flip, neck)
  const drawHead = (): void => {
    line(neck, head.at).forEach(p => BRUSH.forEach(b => put(add(p, b), 'w')))
    blit(head.grid, head.at, head.mirror)
  }
  if (head.behind) drawHead()
  blit(bowed ? art.bow : art.body, [0, lift], false)
  if (pose.wing !== 'fold') blit(art.wings[pose.wing], [0, lift], false)
  if (!head.behind) drawHead()
  const lined = buf.map((row, y) =>
    row.map((c, x) =>
      c === '.' && y > 0 && y < SIZE - 1 && x > 0 && x < SIZE - 1 && N4.some(([dx, dy]) => INKED.has(buf[y + dy][x + dx])) ? 'k' : c,
    ),
  )
  return flip ? lined.map(row => row.toReversed()) : lined
}

function paint(rows: readonly string[][], feathers: Feathers): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const img = ctx.createImageData(SIZE, SIZE)
  rows.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === '.') return
      const rgb = COLORS[feathers][c]
      img.data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * SIZE + x) * 4)
    }),
  )
  ctx.putImageData(img, 0, 0)
  return canvas
}

const CACHE = new Map<string, HTMLCanvasElement>()

export function chickenCanvas(pose: Pose, feathers: Feathers): HTMLCanvasElement {
  const key = `${feathers}${JSON.stringify(pose)}`
  const known = CACHE.get(key)
  if (known !== undefined) return known
  const made = paint(compose(pose), feathers)
  CACHE.set(key, made)
  return made
}
