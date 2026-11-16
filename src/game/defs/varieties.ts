import type { AnnualId, CropId, PlantCrop, TreeId } from '../sim/ids.ts'

export type Purpose = 'produce' | 'processed' | 'alcohol'

export type NamedDef = { purpose: Purpose; neighbour: boolean }

export const NAMED: { readonly [K in CropId]: NamedDef | undefined } = {
  carrot: undefined,
  potato: { purpose: 'alcohol', neighbour: false },
  wheat: { purpose: 'processed', neighbour: false },
  tomato: { purpose: 'processed', neighbour: false },
  raspberry: { purpose: 'processed', neighbour: false },
  grape: { purpose: 'alcohol', neighbour: true },
  vanilla: undefined,
  chilli: undefined,
  'sugar-cane': undefined,
  soybean: undefined,
  lavender: undefined,
  coffee: undefined,
  grass: undefined,
  apple: { purpose: 'produce', neighbour: true },
  apricot: { purpose: 'alcohol', neighbour: false },
  olive: { purpose: 'processed', neighbour: false },
  cherry: { purpose: 'produce', neighbour: true },
}

export type NamedKey = 'plain' | 'named'

export const NAMED_KEYS: readonly NamedKey[] = ['plain', 'named']

export function namedKey(named: boolean): NamedKey {
  return named ? 'named' : 'plain'
}

export type ByNamed<T> = { readonly [K in NamedKey]: T }

export function byNamed<T>(table: ByNamed<T>, named: boolean): T {
  return table[namedKey(named)]
}

export const NAMED_SALE = 1.5
export const NAMED_GROW = 0.93
export const NAMED_TOL = 0.75
export const NAMED_ROT = (1 + 1 / 1.1) / 2

export const QUALITY_TOP = 2
export const QUALITY_STEP = 0.25
export const EXPERT_QUALITY = 0.04
export const TOL_MIN = 0.25

export const MAX_QUALITY_VAR_IMPACT = 0.015
export const CROSSBREED_VAR_BONUS = 0.01
export const CROSSBREED_REACH = 1
export const FAMILIARITY_VAR_BONUS = 0.001
export const FAMILIARITY_PER_VARIETY = 10
export const FAMILIARITY_RECOVER = 0.005
export const FAMILIARITY_SEED_QUALITY = 0.02
export const FAMILIARITY_POINT = 1

export type AlmanacEntry = 'grow' | 'water' | 'fert' | 'fresh'

export const ALMANAC_AT: readonly { level: number; entry: AlmanacEntry }[] = [
  { level: 2, entry: 'grow' },
  { level: 4, entry: 'water' },
  { level: 6, entry: 'fert' },
  { level: 8, entry: 'fresh' },
]

export const NAMED_AT = 10
export const NAMED_PURPOSE_AT = 12
export const NAMED_PLACE_AT = 16

export function almanacEntries(n: number): readonly AlmanacEntry[] {
  return ALMANAC_AT.filter(a => n >= a.level).map(a => a.entry)
}

export function hasNamed(crop: CropId): boolean {
  return NAMED[crop] !== undefined
}

export function namedOptions(crop: CropId): readonly boolean[] {
  return hasNamed(crop) ? [false, true] : [false]
}

export function namedOf(crop: CropId): NamedDef {
  const named = NAMED[crop]
  if (named === undefined) throw new Error(crop)
  return named
}

export const STARTER_VARIETY_PACKS: readonly AnnualId[] = ['potato', 'wheat', 'tomato', 'raspberry', 'grape']

export const STARTER_FRUIT: readonly PlantCrop[] = ['grape', 'tomato']

export const STARTER_FRUIT_N = 5

export const STARTER_TREE_GRAFTS: readonly TreeId[] = ['apple', 'apricot', 'olive', 'cherry']

export function needsNeighbour(crop: CropId, named: boolean): boolean {
  return named && namedOf(crop).neighbour
}

export function qualityMul(q: number): number {
  return 1 + (QUALITY_TOP - 1) * q
}

export function qualityGain(h: number, happyStart: number, happyMax: number): number {
  if (h >= happyStart) return (QUALITY_STEP * (h - happyStart)) / (happyMax - happyStart)
  return (-QUALITY_STEP * (happyStart - h)) / happyStart
}

export function canTurnNamed(crop: CropId, named: boolean): boolean {
  return !named && hasNamed(crop)
}

export function varietyChance(quality: number, crossbred: boolean, familiarity: number): number {
  return (
    quality * quality * MAX_QUALITY_VAR_IMPACT +
    (crossbred ? CROSSBREED_VAR_BONUS : 0) +
    familiarity * FAMILIARITY_VAR_BONUS
  )
}

export function familiarityMax(crop: CropId): number {
  return FAMILIARITY_PER_VARIETY * (hasNamed(crop) ? 2 : 1)
}

export function purposeOf(crop: CropId, named: boolean): Purpose | undefined {
  return named ? namedOf(crop).purpose : undefined
}

export function purposeMul(crop: CropId, named: boolean, path: Purpose): number {
  return named && namedOf(crop).purpose === path ? NAMED_SALE : 1
}

export function namedFits(crop: CropId, named: boolean): boolean {
  return !named || hasNamed(crop)
}
