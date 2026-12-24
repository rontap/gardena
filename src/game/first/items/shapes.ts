import type { ShovelId } from '../../sim/ids.ts'
import type { Item } from '../../sim/item.ts'
import { cropInner, graftSpecies, itemInner, ripeGroup, turfInner } from '../../view/svgs.ts'
import { DRAWN, type Box, type Form, type Part } from './body.ts'
import { LOG_END, SEED_BAG, SEED_BAG_SIDE, SEED_LABEL } from './art.ts'
import type { Ink, Layer } from './pixels.ts'

export type Rest = 'lies' | 'stands' | 'askew'
export type Grip = 'haft' | 'spade' | 'saw' | 'sack' | 'sprig' | 'lump' | 'log'
export type Back = { kind: 'as-front' } | { kind: 'no-label'; label: Box }

export type Shape = {
  kind: 'shape'
  key: string
  side: number
  art: () => readonly Layer[]
  ink: Ink
  parts: readonly Part[]
  back: Back
  span: number
  rest: Rest
  grip: Grip
}

export type Sorted = Shape | { kind: 'round' } | { kind: 'irregular' }

const ALL: Box = [0, 0, DRAWN, DRAWN]
const ROUND: Form = { kind: 'swept', across: 'round', down: 'flat' }
const EXTRUDED: Form = { kind: 'swept', across: 'flat', down: 'flat' }
const SACK: Form = { kind: 'swept', across: 'pillow', down: 'pillow' }
const edged = (reach: number): Form => ({ kind: 'edged', reach })

const AS_FRONT: Back = { kind: 'as-front' }

const TOOL = { span: 0.5, back: AS_FRONT, rest: 'lies', ink: 'keeps-detail' } as const
const SPRIG = { span: 0.42, back: AS_FRONT, rest: 'lies', grip: 'sprig', ink: 'goes' } as const

const spade = (knob: number, blade: number, ferrule: readonly Part[]): readonly Part[] => [
  { at: [8, 0, 16, knob], depth: 6, rim: 2, form: edged(1) },
  ...ferrule,
  { at: [9, knob, 15, blade], depth: 5, rim: 1, form: ROUND },
  { at: ALL, depth: 2.5, rim: 1, form: edged(1) },
]

const SPADES: { readonly [K in ShovelId]: readonly Part[] } = {
  shovel: spade(5, 15, []),
  'better-shovel': spade(6, 14, [
    { at: [9, 12, 15, 15], depth: 6, rim: 2, form: ROUND },
    { at: [11, 15, 13, 17], depth: 4, rim: 3, form: edged(1) },
  ]),
  'rotary-shovel': spade(5, 13, [{ at: [9, 16, 15, 22], depth: 6, rim: 4, form: edged(1) }]),
}

const PICK: readonly Part[] = [
  { at: [10, 8, 14, 24], depth: 4, rim: 1, form: ROUND },
  { at: [10, 3, 14, 8], depth: 7, rim: 7, form: edged(1) },
  { at: [19, 3, 24, 9], depth: 5, rim: 3.5, form: edged(1) },
  { at: ALL, depth: 5, rim: 1.5, form: { kind: 'swept', across: 'pillow', down: 'flat' } },
]

const AXE: readonly Part[] = [
  { at: [8, 10, 14, 24], depth: 5, rim: 1, form: ROUND },
  { at: ALL, depth: 6, rim: 1, form: { kind: 'swept', across: 'wedge', down: 'flat' } },
]

const SAW: readonly Part[] = [
  { at: [4, 15, 10, 24], depth: 6, rim: 1.5, form: ROUND },
  { at: [0, 0, 14, 5], depth: 4, rim: 2, form: edged(1) },
  { at: [0, 5, 14, 15], depth: 9, rim: 6, form: edged(1) },
  { at: ALL, depth: 2, rim: 1.5, form: edged(1) },
]

const BAG: readonly Part[] = [
  { at: [0, 0, DRAWN, 5], depth: 3, rim: 2, form: edged(1) },
  { at: [4, 5, 20, 22], depth: 9, rim: 2, form: SACK },
]

const COFFEE_BAG: readonly Part[] = [
  { at: [0, 0, DRAWN, 6], depth: 2.5, rim: 2, form: edged(1) },
  { at: [4, 6, 20, 22], depth: 8, rim: 2.5, form: SACK },
]

const SEED_BAG_PARTS: readonly Part[] = [
  { at: [6, 0, 18, 4], depth: 7, rim: 2, form: { kind: 'swept', across: 'round', down: 'flat' } },
  { at: [9, 4, 15, 5.5], depth: 4, rim: 1.5, form: ROUND },
  { at: [2.5, 5.5, 21.5, 24], depth: 11, rim: 2, form: { kind: 'swept', across: 'pillow', down: 'sag' } },
]

const BREAD: readonly Part[] = [{ at: [3, 5, 21, 21], depth: 13, rim: 4, form: { kind: 'swept', across: 'pillow', down: 'dome' } }]

const LOG: readonly Part[] = [{ at: ALL, depth: 24, rim: 24, form: EXTRUDED }]

const sprig = (depth: number, reach: number): readonly Part[] => [{ at: ALL, depth, rim: 1, form: edged(reach) }]

const whole = (markup: () => string) => (): readonly Layer[] => [{ markup: markup(), x: 0, y: 0 }]

const bag = (item: Item, parts: readonly Part[], label: Box): Shape => ({
  kind: 'shape',
  key: item.kind,
  side: DRAWN,
  art: whole(() => itemInner(item)),
  ink: 'keeps-detail',
  parts,
  back: { kind: 'no-label', label },
  span: 0.4,
  rest: 'lies',
  grip: 'sack',
})

const ROUND_BODY: Sorted = { kind: 'round' }
const IRREGULAR: Sorted = { kind: 'irregular' }

export function shapeOf(item: Item): Sorted {
  const drawn = { kind: 'shape', side: DRAWN, art: whole(() => itemInner(item)), ink: 'keeps-detail' } as const
  switch (item.kind) {
    case 'shovel':
      return { ...drawn, ...TOOL, key: item.id, parts: SPADES[item.id], grip: 'spade' }
    case 'pickaxe':
      return { ...drawn, ...TOOL, key: item.id, ink: 'goes', parts: PICK, grip: 'haft' }
    case 'axe':
      return item.id === 'axe'
        ? { ...drawn, ...TOOL, key: item.id, parts: AXE, grip: 'haft' }
        : { ...drawn, ...TOOL, key: item.id, parts: SAW, grip: 'saw' }
    case 'flour':
      return bag(item, BAG, [6, 9, 18, 17])
    case 'fertilizer':
      return bag(item, BAG, [6, 10, 18, 18])
    case 'sugar':
      return bag(item, BAG, [6, 10, 18, 17])
    case 'compost':
      return bag(item, BAG, [7, 10, 17, 16])
    case 'ground-coffee':
      return bag(item, COFFEE_BAG, [7, 9, 17, 17])
    case 'seeds':
      return {
        kind: 'shape',
        key: `seeds-${item.crop}-${item.named}`,
        side: SEED_BAG_SIDE,
        art: () => [
          { markup: SEED_BAG, x: 0, y: 0 },
          { markup: item.crop === 'grass' ? turfInner('grow') : cropInner(item.crop, ripeGroup(item.named)), ...SEED_LABEL },
        ],
        ink: 'keeps-detail',
        parts: SEED_BAG_PARTS,
        back: { kind: 'no-label', label: [5.5, 9.5, 18.5, 22.5] },
        span: 0.4,
        rest: 'lies',
        grip: 'sack',
      }
    case 'bread':
      return { ...drawn, key: 'bread', parts: BREAD, back: AS_FRONT, span: 0.4, rest: 'stands', grip: 'lump' }
    case 'wood':
      return { ...drawn, key: 'wood', art: whole(() => LOG_END), parts: LOG, back: AS_FRONT, span: 0.4, rest: 'askew', grip: 'log' }
    case 'grass':
      return { ...drawn, ...SPRIG, key: 'grass', parts: sprig(5, 3) }
    case 'weed':
      return { ...drawn, ...SPRIG, key: 'weed', parts: [{ at: [7, 13, 17, 19], depth: 8, rim: 2, form: { kind: 'swept', across: 'round', down: 'round' } }, ...sprig(2.5, 1.5)] }
    case 'graft':
      return { ...drawn, ...SPRIG, key: `graft-${graftSpecies(item.crop)}-${item.named}`, parts: sprig(4, 2) }
    case 'dead':
      return { ...drawn, ...SPRIG, key: `dead-${item.cls}`, parts: sprig(3, 1.5) }
    case 'container':
    case 'spirit':
    case 'cask':
    case 'jam':
    case 'oil':
    case 'extract':
    case 'flakes':
    case 'vanilla-extract':
    case 'truffle-extract':
    case 'honey':
    case 'soy-sauce':
    case 'weed-spray':
    case 'egg':
    case 'fly-agaric':
    case 'tree-seed':
      return ROUND_BODY
    case 'fruit':
    case 'bones':
    case 'roasted-coffee':
    case 'rotten':
    case 'ash':
    case 'truffle':
    case 'treasure':
      return IRREGULAR
  }
}
