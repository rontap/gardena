import type { PlantCrop, TreeId } from '../sim/ids.ts'

export const PALETTE = {
  grass: 0x4a7c3f,
  'grass-dark': 0x3a6232,
  dirt: 0x8a5a32,
  'dirt-dark': 0x6b4423,
  water: 0x3d7ea6,
  leaf: 0x6bc04a,
  ripe: 0xd4a017,
  'fruit-red': 0xc43c3c,
  grape: 0x6b1f8c,
  blush: 0xd4788c,
  ink: 0x1c1710,
  house: 0xcfc6b0,
  slab: 0xb7ae99,
  roof: 0x8b3a2a,
  'roof-lit': 0xb0553b,
  'wall-lit': 0xe0d8c4,
  fire: 0xe04610,
  steel: 0x8a9198,
  iron: 0x4c4844,
  oil: 0x2c322c,
  'stone-lit': 0xa79681,
  stone: 0x897861,
  'stone-mid': 0x685b4b,
  'cobble-lit': 0xd4d0c4,
  'cobble-dark': 0x8a867c,
  'tier-3': 0xe07b18,
  hat: 0xffffff,
} as const

export type Token = keyof typeof PALETTE

export type Form = 'box' | 'drum' | 'ball'

export type Part = {
  readonly form: Form
  readonly color: Token
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly from: number
  readonly to: number
  readonly soft: boolean
}

type Span = readonly [number, number]
type Shape = readonly Part[]

const DRAWN = 24

const part =
  (form: Form) =>
  (color: Token, x: Span, y: Span, up: Span): Part => ({
    form,
    color,
    x0: x[0] / DRAWN,
    y0: y[0] / DRAWN,
    x1: x[1] / DRAWN,
    y1: y[1] / DRAWN,
    from: up[0] / DRAWN,
    to: up[1] / DRAWN,
    soft: false,
  })

const box = part('box')
const drum = part('drum')
const ball = part('ball')

const soft = (parts: Shape): Shape => parts.map(p => ({ ...p, soft: true }))

const around = (at: number, half: number): Span => [at - half, at + half]

export const HEAD = 1.8

type Sway = readonly [x: number, y: number, tall: number]

const blades = (spots: readonly Sway[], w: number): Shape =>
  spots.map(([x, y, tall], i) => box(i % 3 === 0 ? 'grass-dark' : i % 3 === 1 ? 'grass' : 'leaf', around(x, w / 2), around(y, w / 2), [0, tall]))

const clump = (cx: number, cy: number, r: number, tall: number): readonly Sway[] => [
  [cx, cy, tall],
  [cx - r, cy - r * 0.4, tall * 0.7],
  [cx + r, cy - r * 0.5, tall * 0.8],
  [cx - r * 0.5, cy + r, tall * 0.75],
  [cx + r * 0.6, cy + r * 0.9, tall * 0.6],
  [cx + r * 0.1, cy - r, tall * 0.85],
]

const TUFT: { readonly [K in `prop-grass-${0 | 1 | 2 | 3 | 4 | 5}:main`]: Shape } = {
  'prop-grass-0:main': blades(clump(12, 12, 5, 11), 2),
  'prop-grass-1:main': [...blades(clump(8, 8, 4, 13), 2), ...blades(clump(17, 17, 2.5, 8), 1.6)],
  'prop-grass-2:main': [...blades(clump(6, 7, 3, 9), 1.6), ...blades(clump(16, 15, 4, 11), 2)],
  'prop-grass-3:main': blades(clump(13, 13, 4, 14), 2.2),
  'prop-grass-4:main': [
    ...blades(clump(12, 12, 4.5, 12), 2),
    box('blush', [11, 13], [11, 13], [12, 14.5]),
    box('blush', [15.5, 17.5], [9, 11], [10, 12.5]),
  ],
  'prop-grass-5:main': [
    ...blades(clump(12, 12, 6, 8), 2),
    ...([[9, 15], [15, 9], [16, 16]] as const).map(([x, y]) => box('house', around(x, 1), around(y, 1), [6, 8.5])),
  ],
}

const WEED_TIP: { readonly [K in 0 | 1 | 2]: Token } = { 0: 'ripe', 1: 'blush', 2: 'house' }

const weed = (tip: Token, tall: number): Shape => [
  box('grass', [11, 13], [11, 13], [0, tall]),
  box('grass-dark', [5, 12], [11.4, 12.6], [tall * 0.35, tall * 0.35 + 1.6]),
  box('leaf', [12, 19], [11.4, 12.6], [tall * 0.6, tall * 0.6 + 1.6]),
  box('grass', [11.4, 12.6], [5, 19], [tall * 0.48, tall * 0.48 + 1.6]),
  box(tip, [17.5, 20], [10.8, 13.2], [tall * 0.6 + 1, tall * 0.6 + 3]),
  box(tip, [10.8, 13.2], [10.8, 13.2], [tall, tall + 2]),
]

const seedling = (tall: number): Shape => blades(clump(12, 12, 3.6, tall), 2)

const FRUIT_RING = [[4.5, 9], [10, 19.5], [18, 17], [19.5, 8], [12, 4.5], [5.5, 16]] as const

const bush = (w: number, tall: number, fruit: Token | 'none'): Shape => [
  ball('grass-dark', around(12, w / 2), around(12, w / 2), [0, tall * 0.8]),
  ball('leaf', around(12.5, w * 0.34), around(11.5, w * 0.34), [tall * 0.3, tall]),
  ...(fruit === 'none' ? [] : FRUIT_RING.map(([x, y], i) => ball(fruit, around(x, 2), around(y, 2), [tall * (0.22 + (i % 3) * 0.14), tall * (0.22 + (i % 3) * 0.14) + 4]))),
]

const STALKS = [[5, 6], [12, 4.5], [19, 7], [8, 12.5], [16, 12], [5, 19], [12, 18.5], [19, 18]] as const

const stalks = (tall: number, head: Token | 'none'): Shape =>
  STALKS.flatMap(([x, y], i) => {
    const top = tall * (1 - (i % 3) * 0.1)
    return head === 'none'
      ? [box(i % 2 === 0 ? 'leaf' : 'grass', around(x, 1.3), around(y, 1.3), [0, top])]
      : [box('ripe', around(x, 0.8), around(y, 0.8), [0, top - 6]), box(head, around(x, 1.7), around(y, 1.7), [top - 8, top])]
  })

const root = (tall: number, fruit: Token | 'none'): Shape => [
  ...blades(clump(12, 12, 5.5, tall), 2.6),
  ...blades(clump(12, 12, 3, tall * 0.8), 2.2),
  ...(fruit === 'none' ? [] : [ball(fruit, [8, 16], [8, 16], [-4, 5])]),
]

const vine = (tall: number, fruit: Token | 'none'): Shape => [
  box('dirt-dark', [11, 13], [11, 13], [0, 22]),
  box('dirt', [0, 24], [11.2, 12.8], [20, 22]),
  ball('grass', [2, 22], [7, 17], [tall * 0.5, tall]),
  ball('leaf', [6, 17], [6.5, 16], [tall * 0.62, tall + 1]),
  ...(fruit === 'none' ? [] : ([[6, 8], [18, 9], [8, 16], [17, 15.5]] as const).map(([x, y]) => ball(fruit, around(x, 2.2), around(y, 2.2), [7, 14]))),
]

const cane = (tall: number, color: Token): Shape =>
  ([[5, 7], [12, 11], [19, 7], [7, 18], [17, 18]] as const).flatMap(([x, y], i) => [
    drum(color, around(x, 1.7), around(y, 1.7), [0, tall - (i % 2) * 2]),
    ball('leaf', around(x, 4), around(y, 4), [tall - 4 - (i % 2) * 2, tall + 1]),
  ])

const spikes = (tall: number, tip: Token | 'none'): Shape => [
  ball('grass-dark', [1, 23], [1, 23], [-6, 7]),
  ...STALKS.flatMap(([x, y], i) => [
    box('grass', around(x, 0.7), around(y, 0.7), [2, tall - (i % 3) * 2]),
    ...(tip === 'none' ? [] : [box(tip, around(x, 1.5), around(y, 1.5), [tall - 8 - (i % 3) * 2, tall - (i % 3) * 2])]),
  ]),
]

const withered: Shape = [
  box('dirt-dark', [11, 13], [11, 13], [0, 9]),
  box('dirt', [6, 12], [9, 11], [0, 3]),
  box('dirt-dark', [13, 19], [13, 15], [0, 4]),
]

type NamedCrop = Extract<PlantCrop, 'potato' | 'tomato' | 'wheat' | 'grape' | 'raspberry'>
type Grown = { readonly sprout: Shape; readonly grow: Shape; readonly ripe: Shape }

const CROP: { readonly [K in PlantCrop]: Grown } = {
  carrot: { sprout: seedling(13), grow: root(21, 'none'), ripe: root(20, 'ripe') },
  potato: { sprout: seedling(12), grow: bush(22, 20, 'none'), ripe: [...bush(19, 16, 'none'), ...tubers('dirt')] },
  wheat: { sprout: stalks(10, 'none'), grow: stalks(18, 'none'), ripe: stalks(21, 'ripe') },
  tomato: { sprout: seedling(15), grow: bush(20, 19, 'none'), ripe: bush(20, 20, 'fruit-red') },
  raspberry: { sprout: seedling(15), grow: bush(22, 17, 'none'), ripe: bush(22, 19, 'fruit-red') },
  grape: { sprout: vine(12, 'none'), grow: vine(20, 'none'), ripe: vine(20, 'grape') },
  vanilla: { sprout: seedling(13), grow: bush(16, 21, 'none'), ripe: bush(18, 21, 'ripe') },
  chilli: { sprout: seedling(16), grow: bush(20, 20, 'none'), ripe: bush(20, 22, 'roof') },
  'sugar-cane': { sprout: seedling(15), grow: cane(20, 'grass'), ripe: cane(22, 'ripe') },
  soybean: { sprout: seedling(13), grow: bush(22, 20, 'none'), ripe: bush(22, 22, 'ripe') },
  lavender: { sprout: spikes(8, 'none'), grow: spikes(16, 'none'), ripe: spikes(21, 'grape') },
  coffee: { sprout: seedling(14), grow: bush(22, 20, 'none'), ripe: bush(22, 20, 'fruit-red') },
}

const NAMED: { readonly [K in `crop-${NamedCrop}:ripe-named`]: Shape } = {
  'crop-potato:ripe-named': [...bush(19, 16, 'none'), ...tubers('water')],
  'crop-tomato:ripe-named': bush(20, 21, 'roof-lit'),
  'crop-wheat:ripe-named': stalks(19, 'roof'),
  'crop-grape:ripe-named': vine(20, 'leaf'),
  'crop-raspberry:ripe-named': bush(22, 19, 'grape'),
}

function tubers(color: Token): Shape {
  return ([[5, 17], [12, 20], [19, 16]] as const).map(([x, y]) => ball(color, around(x, 2.6), around(y, 2.2), [-1, 4]))
}

type CropKey = `crop-${PlantCrop}:${'sprout' | 'grow' | 'ripe' | 'dead'}`

const crops = Object.fromEntries(
  Object.entries(CROP).flatMap(([id, c]) => [
    [`crop-${id}:sprout`, c.sprout],
    [`crop-${id}:grow`, c.grow],
    [`crop-${id}:ripe`, c.ripe],
    [`crop-${id}:dead`, withered],
  ]),
) as { readonly [K in CropKey]: Shape }

const TRUNK = 3.6
const CROWN = HEAD * DRAWN

const bole = (color: Token, tall: number): Part => box(color, around(12, TRUNK), around(24, TRUNK), [0, tall])

const FRUIT_AT = [
  [0.9, 0.2, 0.3],
  [-0.75, 0.55, 0.25],
  [0.3, 0.9, 0.1],
  [-0.2, -0.9, 0.35],
  [0.65, -0.65, -0.1],
  [-0.92, -0.2, -0.15],
  [0.55, 0.6, 0.6],
  [-0.4, 0.25, 0.88],
  [0.1, 0.85, -0.45],
] as const

const fruits = (color: Token, w: number, top: number): Shape => {
  const mid = (CROWN + top) / 2
  return FRUIT_AT.map(([x, y, z]) => {
    const up = mid + (z * (top - CROWN)) / 2
    return ball(color, around(12 + (x * w) / 2, 1.8), around(24 + (y * w) / 2, 1.8), [up - 1.8, up + 1.8])
  })
}

type TreeLook = {
  readonly wood: Token
  readonly w: number
  readonly top: number
  readonly fruit: Token
  readonly named: Token
}

const TREE: { readonly [K in TreeId]: TreeLook } = {
  apple: { wood: 'dirt', w: 23, top: 81.5, fruit: 'fruit-red', named: 'blush' },
  apricot: { wood: 'dirt', w: 22, top: 64, fruit: 'ripe', named: 'blush' },
  olive: { wood: 'dirt-dark', w: 18, top: 68, fruit: 'dirt-dark', named: 'ripe' },
  cherry: { wood: 'dirt-dark', w: 24, top: 62, fruit: 'fruit-red', named: 'roof' },
}

const crown = (t: TreeLook): Shape => [
  bole(t.wood, CROWN + 4),
  ball('grass-dark', around(12, t.w / 2), around(24, t.w / 2), [CROWN, t.top]),
  ball('grass', around(11, t.w * 0.36), around(23, t.w * 0.36), [CROWN + (t.top - CROWN) * 0.4, t.top + 1.5]),
]

type TreeKey = `prop-${TreeId}-tree:${'trunk' | 'grow' | 'unripe' | 'ripe' | 'ripe-named'}`

const trees = Object.fromEntries(
  Object.entries(TREE).flatMap(([id, t]) => [
    [`prop-${id}-tree:trunk`, [bole(t.wood, 16), box('dirt', around(12, 3), around(24, 3), [16, 17])]],
    [`prop-${id}-tree:grow`, [bole(t.wood, 20), ...soft([ball('grass-dark', [2, 22], [15, 33], [12, 30]), ball('leaf', [6, 18], [18, 30], [20, 34])])]],
    [`prop-${id}-tree:unripe`, crown(t)],
    [`prop-${id}-tree:ripe`, [...crown(t), ...fruits(t.fruit, t.w, t.top)]],
    [`prop-${id}-tree:ripe-named`, [...crown(t), ...fruits(t.named, t.w, t.top)]],
  ]),
) as { readonly [K in TreeKey]: Shape }

const sensor = (light: Token): Shape => [
  box('dirt-dark', [3, 21], [7, 17], [0, 2]),
  box('oil', [6, 18], [8, 16], [2, 8]),
  drum(light, [9, 15], [9, 15], [8, 10]),
]

const still: Shape = [
  box('oil', [6, 42], [4, 20], [0, 4]),
  drum('steel', [7, 23], [4, 20], [4, 17]),
  ball('steel', [9, 21], [6, 18], [12, 24]),
  box('iron', [15, 34], [11, 13], [20, 22]),
  box('water', [29, 41], [6, 18], [4, 20]),
  box('steel', [28, 42], [5, 19], [20, 22]),
]

const furnace = (mouth: Token): Shape => [
  box('steel', [1, 23], [10, 38], [0, 3]),
  box('oil', [2, 22], [11, 37], [3, 20]),
  box('roof', [1.5, 22.5], [10.5, 37.5], [20, 23]),
  box('oil', [5, 19], [14, 32], [23, 27]),
  drum('steel', [9, 15], [16, 22], [27, 34]),
  drum('iron', [8, 16], [15, 23], [34, 36]),
  box('steel', [5, 19], [37, 38], [5, 16]),
  box(mouth, [7, 17], [38, 38.6], [6, 14]),
]

const refuel = (globe: Token): Shape => [
  box('dirt-dark', [4, 20], [5, 19], [0, 3]),
  box('house', [6, 18], [7, 17], [3, 10]),
  box('roof', [5, 19], [6, 18], [10, 12]),
  ball(globe, [6, 18], [6, 18], [12, 23]),
]

const station = (lamp: Token, sprouts: Shape): Shape => [
  box('house', [2, 22], [5, 19], [0, 13]),
  box('dirt-dark', [1, 23], [4, 20], [13, 15]),
  box('dirt', [4, 20], [19, 19.6], [4, 6]),
  box('dirt', [4, 20], [19, 19.6], [8, 10]),
  box(lamp, [16, 20], [10, 14], [15, 20]),
  box('dirt', [23, 47], [6, 18], [8, 10]),
  box('ink', [24, 26], [7, 17], [0, 8]),
  box('ink', [44, 46], [7, 17], [0, 8]),
  ...[29, 36, 43].map(x => drum('dirt-dark', around(x, 2), around(12, 2), [10, 13])),
  ...sprouts,
]

const infuser = (left: Token, right: Token): Shape => [
  box('oil', [8, 40], [14, 34], [1, 7]),
  box('iron', [6, 42], [12, 36], [7, 10]),
  drum(left, [10, 19], [19, 29], [10, 36]),
  drum(right, [29, 38], [19, 29], [10, 36]),
  box('iron', [22, 26], [22, 26], [10, 36]),
  box('roof', [14, 34], [22, 26], [36, 40]),
]

const tome = (glow: Token): Shape => [
  box('ink', [4, 44], [20, 27], [0, 28]),
  box('cobble-dark', [6, 23], [27, 30], [5, 25]),
  box('slab', [25, 42], [27, 30], [5, 25]),
  box(glow, [5, 43], [19, 27.5], [27, 29.5]),
  box('roof', [22, 26], [18, 20], [2, 34]),
]

const conveyor = (long: 'x' | 'y', front: 'near' | 'far'): Shape => {
  const lay = (color: Token, along: Span, across: Span, up: Span): Part =>
    long === 'x' ? box(color, along, across, up) : box(color, across, along, up)
  const face: Span = front === 'far' ? [21, 22] : [2, 3]
  const back: Span = front === 'far' ? [0, 3] : [21, 24]
  return [
    lay('cobble-lit', [2, 70], [3, 21], [0, 12]),
    lay('slab', [4, 68], [5, 19], [12, 14]),
    lay('leaf', [8, 20], face, [2, 10]),
    lay('water', [30, 42], face, [2, 10]),
    lay('tier-3', [52, 64], face, [2, 10]),
    lay('iron', [29, 43], back, [1, 11]),
  ]
}

const fieldSilo = (band: Token): Shape => [
  ...([[8, 19], [37, 19], [8, 50], [37, 50]] as const).map(([x, y]) => box('iron', [x, x + 3], [y, y + 3], [0, 8])),
  drum('steel', [7, 41], [19, 53], [5, 60]),
  drum(band, [6.6, 41.4], [18.6, 53.4], [48, 53]),
  drum('iron', [9, 39], [21, 51], [60, 63]),
  drum('steel', [14, 34], [26, 46], [63, 68]),
  box('iron', [16, 32], [51, 54], [3, 22]),
]

const postbox = (flag: Part): Shape => [
  box('dirt-dark', [8, 12], [10, 14], [0, 9]),
  box('steel', [2, 18], [7, 17], [8, 16]),
  box('iron', [1.5, 18.5], [6.5, 17.5], [16, 18]),
  flag,
]

const roofSteps = [0, 1, 2, 3, 4, 5].map(i =>
  box(i % 2 === 0 ? 'roof' : 'roof-lit', [0, 96], [i * 5.8, 72 - i * 5.8], [54 + i * 5.9, 59.9 + i * 5.9]),
)

const rail = (end: 'n' | 'e' | 's' | 'w'): Shape =>
  ([[5, 7.5], [11, 13.5]] as const).map(up =>
    end === 'e'
      ? box('dirt-dark', [0, 12], [-1, 1], up)
      : end === 'w'
        ? box('dirt-dark', [-12, 0], [-1, 1], up)
        : end === 's'
          ? box('dirt-dark', [-1, 1], [0, 12], up)
          : box('dirt-dark', [-1, 1], [-12, 0], up),
  )

const post = box('dirt', [-2.5, 2.5], [-2.5, 2.5], [-4, 16])

const wheels = (x: number, y: number, r: number): Shape =>
  ([[-x, -y], [x, -y], [-x, y], [x, y]] as const).map(([cx, cy]) => box('ink', around(cx, r), around(cy, 1.8), [0, r * 2]))

const bed = (load: Shape): Shape => [...wheels(5, 9.5, 3), box('iron', [6, 12], [-1, 1], [5, 7]), ...load]

const FIXED = {
  ...TUFT,
  ...NAMED,
  'crop-rotten:main': [ball('dirt-dark', [4, 14], [8, 18], [-2, 6]), ball('dirt', [11, 21], [6, 15], [-2, 5])],
  'crop-grass:sprout': blades([[5, 6, 3], [15, 4, 2.5], [10, 13, 3], [19, 15, 3], [5, 19, 2.5], [14, 20, 3]], 1.6),
  'crop-grass:grow': blades(
    [[4, 4, 6], [12, 6, 5], [19, 4, 6], [7, 11, 5], [16, 12, 6.5], [21, 18, 5], [4, 18, 6], [11, 20, 5.5], [17, 21, 4.5], [10, 15, 6]],
    1.8,
  ),
  'crop-weed-0:sprout': weed(WEED_TIP[0], 5),
  'crop-weed-0:grow': weed(WEED_TIP[0], 13),
  'crop-weed-1:sprout': weed(WEED_TIP[1], 5),
  'crop-weed-1:grow': weed(WEED_TIP[1], 14),
  'crop-weed-2:sprout': weed(WEED_TIP[2], 4),
  'crop-weed-2:grow': weed(WEED_TIP[2], 11),
  'prop-rock:main': [ball('stone', [3, 21], [4, 20], [-7, 14]), ball('stone-lit', [5, 15], [6, 15], [2, 15])],
  'prop-rock-1:main': [ball('stone', [4, 22], [6, 19], [-6, 10]), ball('stone-mid', [3, 13], [9, 20], [-4, 7])],
  'prop-rock-long:main': [ball('stone', [6, 28], [4, 20], [-7, 12]), ball('stone-mid', [22, 45], [5, 21], [-7, 13]), ball('stone-lit', [12, 24], [7, 15], [3, 13])],
  'prop-burrow:main': [ball('dirt', [3, 21], [3, 21], [-5, 3]), drum('ink', [8, 16], [8, 16], [2, 3.2])],
  'prop-burrow-1:main': [ball('dirt-dark', [4, 22], [4, 20], [-5, 3]), drum('ink', [10, 17], [8, 15], [2, 3.2])],
  'prop-fly-agaric:main': [drum('house', [9, 15], [9, 15], [0, 10]), ball('fruit-red', [4, 20], [4, 20], [6, 17])],
  'prop-truffle:main': [ball('dirt-dark', [3, 21], [3, 21], [-6, 5]), ball('dirt', [6, 18], [6, 18], [2, 13])],
  'prop-house:main': [
    box('stone-mid', [2.5, 93.5], [2.5, 69.5], [-4, 9]),
    box('wall-lit', [3, 93], [3, 69], [9, 54]),
    ...roofSteps,
    box('roof-lit', [12, 24], [26, 38], [60, 88]),
    box('house', [11, 25], [25, 39], [88, 90.5]),
    box('dirt', [29, 45], [68, 70.5], [0, 47]),
    box('water', [9, 22], [68.5, 70], [23.5, 40.5]),
    box('water', [74, 87], [68.5, 70], [23.5, 40.5]),
  ],
  'prop-chest:main': [
    box('dirt', [2, 22], [5, 19], [0, 11]),
    box('dirt-dark', [2, 22], [5, 19], [11, 17]),
    box('ink', [10, 14], [19, 20], [8, 12]),
  ],
  'prop-freezer:main': [
    box('oil', [3, 21], [6, 18], [0, 2]),
    box('steel', [2, 22], [5, 19], [2, 11]),
    box('house', [1, 23], [4, 20], [11, 15]),
  ],
  'prop-grinder:main': [
    box('dirt-dark', [1, 23], [6, 18], [0, 8]),
    drum('steel', [3, 13], [7, 17], [8, 17]),
    box('iron', [13, 22], [8, 16], [8, 15]),
    box('dirt', [5, 11], [9, 15], [17, 20]),
  ],
  'prop-compost-box:main': [
    box('dirt-dark', [2, 22], [3, 21], [0, 15]),
    box('dirt', [1.5, 22.5], [2.5, 21.5], [6, 8]),
    box('grass-dark', [4, 20], [5, 19], [15, 18]),
  ],
  'prop-barrel:main': [
    drum('dirt', [4, 20], [4, 20], [0, 19]),
    drum('iron', [3.6, 20.4], [3.6, 20.4], [4, 6]),
    drum('iron', [3.6, 20.4], [3.6, 20.4], [13, 15]),
  ],
  'prop-beehive:main': [
    box('dirt-dark', [4, 20], [6, 18], [0, 3]),
    box('ripe', [3, 21], [4, 20], [3, 17]),
    box('roof', [2, 22], [3, 21], [17, 21]),
    box('ink', [9, 15], [20, 20.6], [5, 7]),
  ],
  'prop-jam:main': [
    box('house', [3, 21], [5, 19], [0, 5]),
    drum('fruit-red', [5, 19], [5, 19], [5, 15]),
    box('dirt-dark', [4, 20], [4, 20], [15, 18]),
  ],
  'prop-still:main': still,
  'prop-furnace:off': furnace('iron'),
  'prop-furnace:on': furnace('fire'),
  'prop-refuel:off': refuel('water'),
  'prop-refuel:on': refuel('ink'),
  'prop-infuser:off': infuser('water', 'water'),
  'prop-infuser:on': infuser('fruit-red', 'ripe'),
  'prop-necronomicon:off': tome('ink'),
  'prop-necronomicon:on': tome('grape'),
  'prop-research-station:off': station('iron', []),
  'prop-research-station:on': station('fruit-red', [29, 36, 43].map(x => ball('leaf', around(x, 2.6), around(12, 2.6), [13, 19]))),
  'prop-weather-station:main': [
    box('iron', [4, 20], [16, 32], [0, 4]),
    box('steel', [5, 19], [17, 31], [4, 30]),
    box('water', [9, 15], [31, 31.6], [18, 22]),
    drum('steel', [10, 14], [22, 26], [30, 44]),
    box('iron', [4, 20], [23, 25], [42, 44]),
    ball('steel', [3, 9], [21, 27], [41, 47]),
    ball('steel', [15, 21], [21, 27], [41, 47]),
  ],
  'prop-sorter-h:n': conveyor('x', 'near'),
  'prop-sorter-h:s': conveyor('x', 'far'),
  'prop-sorter-v:e': conveyor('y', 'far'),
  'prop-sorter-v:w': conveyor('y', 'near'),
  'prop-chicken-coop:main': [
    ...([[8, 11], [37, 11], [8, 34], [37, 34]] as const).map(([x, y]) => box('dirt-dark', [x, x + 3], [y, y + 3], [0, 14])),
    box('dirt', [6, 42], [9, 39], [14, 16]),
    box('dirt', [8, 40], [11, 37], [16, 29]),
    box('dirt-dark', [40, 46], [18, 30], [16, 24]),
    box('dirt-dark', [4, 44], [7, 41], [29, 33]),
    box('dirt', [10, 38], [12, 36], [33, 38]),
    box('dirt-dark', [16, 32], [17, 31], [38, 43]),
    box('ink', [20, 28], [37, 37.6], [16, 25]),
    box('dirt', [19, 29], [38, 43], [0, 10]),
    box('dirt', [19, 29], [43, 47], [0, 5]),
  ],
  'prop-produce-warehouse:main': [
    box('house', [2, 46], [4, 44], [0, 30]),
    box('roof', [0, 48], [2, 46], [30, 36]),
    box('dirt-dark', [6, 42], [8, 40], [36, 40]),
    box('dirt-dark', [14, 34], [44, 45], [0, 14]),
    box('steel', [12, 36], [44, 47], [14, 16]),
    box('dirt', [17, 31], [44, 45], [18, 28]),
    box('fruit-red', [20, 28], [45, 45.6], [20, 26]),
  ],
  'prop-postbox:off': postbox(box('fruit-red', [18, 20], [11, 13], [9, 12])),
  'prop-postbox:on': postbox(box('water', [18, 20], [11, 13], [13, 21])),
  'prop-seed-silo:main': [
    box('dirt-dark', [2, 22], [13, 35], [0, 3]),
    drum('house', [3, 21], [15, 33], [3, 40]),
    drum('dirt', [2.6, 21.4], [14.6, 33.4], [13, 15]),
    drum('dirt', [2.6, 21.4], [14.6, 33.4], [26, 28]),
    drum('dirt', [6, 18], [18, 30], [40, 42]),
    drum('house', [8, 16], [20, 28], [42, 46]),
    box('dirt-dark', [8, 16], [31, 34], [3, 11]),
  ],
  'prop-additive-store:main': [
    box('dirt-dark', [2, 22], [13, 35], [0, 3]),
    box('dirt', [6, 18], [18, 30], [3, 14]),
    box('house', [3, 21], [15, 33], [14, 38]),
    box('dirt', [5, 19], [17, 31], [38, 40]),
    box('house', [7, 17], [19, 29], [40, 43]),
    box('grass-dark', [6, 18], [33, 33.6], [28, 34]),
    box('ripe', [6, 16], [33, 33.6], [20, 22]),
  ],
  'prop-silo-seed:main': fieldSilo('leaf'),
  'prop-silo-spray:main': fieldSilo('water'),
  'prop-silo-produce:main': fieldSilo('fruit-red'),
  'prop-hangar:main': [
    box('steel', [2, 70], [4, 44], [0, 32]),
    box('oil', [1, 71], [3, 45], [32, 35]),
    box('steel', [3, 69], [7, 41], [35, 42]),
    box('iron', [20, 52], [44, 45], [0, 27]),
    box('iron', [52, 62], [20, 28], [42, 47]),
  ],
  'prop-mill:body': [
    drum('dirt-dark', [7, 41], [7, 41], [0, 3]),
    drum('house', [11, 37], [11, 37], [3, 14]),
    drum('house', [13, 35], [13, 35], [14, 22]),
    drum('house', [15, 33], [15, 33], [22, 30]),
    drum('house', [16, 32], [16, 32], [30, 36]),
    drum('roof', [14, 34], [14, 34], [36, 40]),
    drum('roof', [19, 29], [19, 29], [40, 42]),
    box('dirt', [20, 28], [35, 38], [3, 11]),
  ],
  'prop-mill:sails': [
    box('dirt-dark', [19, 29], [38, 41], [25, 35]),
    box('iron', [22, 26], [30, 42], [28, 32]),
    box('house', [22, 26], [39, 40], [12, 48]),
    box('house', [4, 44], [39, 40], [28, 32]),
  ],
  'prop-pump:body': [
    box('iron', [0, 48], [4, 20], [0, 1]),
    drum('steel', [1, 16], [5, 20], [1, 20]),
    box('dirt', [22, 25], [6, 9], [0, 17]),
    box('dirt', [33, 36], [6, 9], [0, 17]),
    box('dirt', [22, 25], [15, 18], [0, 17]),
    box('dirt', [33, 36], [15, 18], [0, 17]),
    box('dirt', [22, 36], [6, 18], [15, 17]),
    box('steel', [40, 47], [7, 17], [1, 10]),
  ],
  'prop-pump:arm': [box('oil', [15, 46], [10.5, 13.5], [17, 20]), box('steel', [43, 46], [10, 14], [9, 21])],
  'prop-tap:body': [
    box('stone-mid', [4, 20], [7, 17], [0, 3]),
    drum('grass-dark', [9, 15], [9, 15], [3, 20]),
    box('grass', [5, 10], [11, 13], [13, 16]),
  ],
  'prop-tap:lever': [box('steel', [14, 22], [11, 13], [17, 19])],
  'prop-well:main': [
    drum('house', [2, 22], [2, 22], [0, 10]),
    drum('water', [5, 19], [5, 19], [10, 10.4]),
    box('dirt-dark', [3, 5], [11, 13], [10, 18]),
    box('dirt-dark', [19, 21], [11, 13], [10, 18]),
    box('roof', [1, 23], [5, 19], [18, 21]),
    box('roof', [4, 20], [9, 15], [21, 23]),
  ],
  'prop-lever:off': sensor('fruit-red'),
  'prop-lever:on': sensor('water'),
  'prop-button:off': sensor('steel'),
  'prop-button:on': sensor('water'),
  'prop-lamp:off': [box('oil', [7, 17], [7, 17], [0, 5]), box('oil', [4, 20], [6, 18], [5, 19]), box('fruit-red', [9, 15], [18, 18.6], [10, 15])],
  'prop-lamp:on': [box('oil', [7, 17], [7, 17], [0, 5]), box('ripe', [4, 20], [6, 18], [5, 19]), box('house', [9, 15], [18, 18.6], [10, 15])],
  'prop-logic:or': sensor('iron'),
  'prop-logic:and': sensor('steel'),
  'prop-not:main': sensor('oil'),
  'prop-pulser:off': sensor('fruit-red'),
  'prop-pulser:on': sensor('water'),
  'prop-counter:s0': sensor('oil'),
  'prop-counter:s1': sensor('oil'),
  'prop-counter:s2': sensor('dirt'),
  'prop-counter:s3': sensor('dirt'),
  'prop-counter:s4': sensor('ripe'),
  'prop-sensor-water:red': sensor('fruit-red'),
  'prop-sensor-water:blue': sensor('water'),
  'prop-sensor-fert:red': sensor('fruit-red'),
  'prop-sensor-fert:ok': sensor('leaf'),
  'prop-sensor-harvest:off': sensor('dirt'),
  'prop-sensor-harvest:on': sensor('ripe'),
  'prop-sensor-day:off': sensor('oil'),
  'prop-sensor-day:on': sensor('ripe'),
  'prop-sensor-variety:off': sensor('iron'),
  'prop-sensor-variety:on': sensor('leaf'),
  'prop-sensor-weather:off': sensor('iron'),
  'prop-sensor-weather:on': sensor('ripe'),
  'prop-water-system:off': sensor('fruit-red'),
  'prop-water-system:on': sensor('water'),
  'prop-traffic-light:off': [box('dirt-dark', [3, 21], [7, 17], [0, 2]), box('oil', [6, 18], [9, 15], [2, 20]), box('fruit-red', [8, 16], [15, 15.6], [13, 18])],
  'prop-traffic-light:on': [box('dirt-dark', [3, 21], [7, 17], [0, 2]), box('oil', [6, 18], [9, 15], [2, 20]), box('leaf', [8, 16], [15, 15.6], [4, 9])],
  'prop-dispatch:off': [box('dirt-dark', [3, 21], [7, 17], [0, 3]), box('house', [4, 20], [9, 15], [3, 18]), box('roof', [3, 21], [8, 16], [18, 21])],
  'prop-dispatch:on': [
    box('dirt-dark', [3, 21], [7, 17], [0, 3]),
    box('house', [4, 20], [9, 15], [3, 18]),
    box('roof', [3, 21], [8, 16], [18, 21]),
    box('ripe', [9, 15], [15, 15.6], [8, 14]),
  ],
  'prop-vehicle-detector:off': [box('dirt-dark', [0.5, 23.5], [0.5, 23.5], [-2, 1]), box('iron', [3, 21], [3, 21], [1, 1.6])],
  'prop-vehicle-detector:on': [box('dirt-dark', [0.5, 23.5], [0.5, 23.5], [-2, 1]), box('steel', [3, 21], [3, 21], [1, 1.6])],
  'fence-post:main': [post],
  'fence-stub:main': [post, ...rail('e')],
  'fence-i:main': [post, ...rail('e'), ...rail('w')],
  'fence-l:main': [post, ...rail('e'), ...rail('s')],
  'fence-t:main': [post, ...rail('e'), ...rail('s'), ...rail('w')],
  'fence-x:main': [post, ...rail('n'), ...rail('e'), ...rail('s'), ...rail('w')],
  'actor:main': [
    box('dirt-dark', [-3, 3], [-4, -0.5], [0, 3]),
    box('dirt-dark', [-3, 3], [0.5, 4], [0, 3]),
    box('water', [-2, 2], [-4, -0.5], [3, 17]),
    box('water', [-2, 2], [0.5, 4], [3, 17]),
    box('water', [-2.5, 2.5], [-4.5, 4.5], [15, 28]),
    box('roof', [-2, 2], [-6, 6], [21, 29]),
    box('house', [-1.5, 1.5], [-7, -5], [14, 22]),
    box('house', [-1.5, 1.5], [5, 7], [14, 22]),
    box('house', [-3.5, 3.5], [-3.5, 3.5], [29, 37]),
  ],
  'actor:hat': [drum('hat', [-7, 7], [-7, 7], [36, 37.5]), drum('hat', [-4, 4], [-4, 4], [37.5, 42])],
  'prop-quad:main': [
    ...wheels(7.5, 7, 3.6),
    box('iron', [-9, 9], [-4, 4], [5, 9]),
    box('steel', [2, 9], [-5, 5], [9, 13]),
    box('ink', [-7, 2], [-3, 3], [9, 13]),
    box('iron', [3, 5], [-7, 7], [16, 18]),
    box('iron', [3, 5], [-1, 1], [13, 16]),
  ],
  'prop-tractor:main': [
    ...wheels(-6, 9, 6),
    ...wheels(8, 7, 3.6).slice(1, 2),
    ...wheels(8, 7, 3.6).slice(3, 4),
    box('iron', [-10, 11], [-4, 4], [7, 11]),
    box('fruit-red', [0, 12], [-4.5, 4.5], [11, 20]),
    box('steel', [11.5, 12.5], [-3.5, 3.5], [12, 19]),
    box('ink', [-8, -2], [-3.5, 3.5], [11, 15]),
    box('fruit-red', [-10, -8], [-5, 5], [11, 22]),
    drum('iron', [6, 8], [-1, 1], [20, 28]),
  ],
  'prop-trailer-harvest:main': bed([box('dirt', [-10, 8], [-7, 7], [6, 8]), box('dirt-dark', [-10, 8], [-7.5, -6.5], [6, 14]), box('dirt-dark', [-10, 8], [6.5, 7.5], [6, 14]), box('dirt-dark', [-10.5, -9.5], [-7, 7], [6, 14]), box('dirt-dark', [7.5, 8.5], [-7, 7], [6, 14])]),
  'prop-trailer-seed:main': bed([box('steel', [-10, 8], [-7, 7], [6, 15]), box('leaf', [-10.3, 8.3], [-7.3, 7.3], [15, 17])]),
  'prop-trailer-spray:main': bed([ball('steel', [-11, 9], [-7, 7], [5, 19]), box('water', [-9, 7], [-1.5, 1.5], [17, 20])]),
  'prop-trailer-rake:main': [box('iron', [-1.5, 1.5], [-36, 36], [4, 7]), ...Array.from({ length: 12 }, (_, i) => box('steel', [-0.8, 0.8], around(-33 + i * 6, 0.8), [0, 5]))],
  'chicken:main': [
    box('ripe', [-0.5, 0.5], [-2, -1], [0, 3]),
    box('ripe', [-0.5, 0.5], [1, 2], [0, 3]),
    ball('wall-lit', [-5, 4], [-3.5, 3.5], [2, 9]),
    box('wall-lit', [2, 5], [-1.5, 1.5], [7, 12]),
    box('ripe', [5, 6.5], [-0.7, 0.7], [9, 10.2]),
    box('fruit-red', [2.4, 4.6], [-0.5, 0.5], [12, 13.5]),
  ],
} as const satisfies { readonly [K: string]: Shape }

export type ShapeKey = keyof typeof FIXED | CropKey | TreeKey

export const SHAPE: { readonly [K in ShapeKey]: Shape } = { ...FIXED, ...crops, ...trees }

export const SHAPE_KEYS = Object.keys(SHAPE) as readonly ShapeKey[]
