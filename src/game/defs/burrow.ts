import type { AxeId, PickaxeId, ShovelId } from '../sim/ids.ts'

export const BURROW_MUL = 3
export const BURROW_START_N = 3
export const BURROW_START_R = 8

export type BurrowLand = 'start' | 'other'

export const BURROW_DAY_CHANCE: { readonly [K in BurrowLand]: number } = { start: 0.66, other: 0.33 }
export const BURROW_DAY_MYCOLOGIST: { readonly [K in BurrowLand]: number } = { start: 0.03, other: 0.11 }

export function burrowDayChance(land: BurrowLand, rank: number): number {
  return BURROW_DAY_CHANCE[land] + BURROW_DAY_MYCOLOGIST[land] * rank
}

export const BURROW_SPECIAL_SHARE = 0.2

type BurrowGood = 'weed' | 'bones' | 'fly-agaric' | 'truffle'
export type BurrowTool = { kind: 'shovel'; id: ShovelId } | { kind: 'pickaxe'; id: PickaxeId } | { kind: 'axe'; id: AxeId }

export type BurrowEntry = { weight: number } & (
  | { kind: 'treasure'; min: number; max: number }
  | { kind: 'seeds'; count: number; named: boolean }
  | { kind: 'tree-seed'; named: boolean }
  | { kind: 'counted'; item: BurrowGood; count: number }
  | { kind: 'tool'; tool: BurrowTool }
  | { kind: 'skill-point'; n: number }
  | { kind: 'token'; n: number }
  | { kind: 'permit' }
)

export const BURROW_ENTRIES: readonly BurrowEntry[] = [
  { weight: 4, kind: 'counted', item: 'weed', count: 1 },
  { weight: 4, kind: 'counted', item: 'bones', count: 1 },
  { weight: 4, kind: 'treasure', min: 20, max: 60 },
  { weight: 4, kind: 'seeds', count: 2, named: false },
  { weight: 3, kind: 'tree-seed', named: false },
  { weight: 3, kind: 'counted', item: 'fly-agaric', count: 1 },
  { weight: 3, kind: 'token', n: 1 },
  { weight: 2, kind: 'treasure', min: 50, max: 100 },
  { weight: 2, kind: 'counted', item: 'truffle', count: 1 },
  { weight: 2, kind: 'seeds', count: 1, named: true },
  { weight: 1, kind: 'tree-seed', named: true },
  { weight: 1, kind: 'tool', tool: { kind: 'shovel', id: 'rotary-shovel' } },
  { weight: 1, kind: 'tool', tool: { kind: 'pickaxe', id: 'diamond-pickaxe' } },
  { weight: 1, kind: 'tool', tool: { kind: 'axe', id: 'electric-chainsaw' } },
  { weight: 1, kind: 'permit' },
  { weight: 1, kind: 'skill-point', n: 1 },
]

export const BURROW_WEIGHT = BURROW_ENTRIES.reduce((sum, e) => sum + e.weight, 0)
