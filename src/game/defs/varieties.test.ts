import { describe, expect, test } from 'vitest'
import { CROPS, HAPPY_START } from './crops.ts'
import { ANNUAL_IDS, TREE_IDS, type CropId } from '../sim/ids.ts'
import { statsOf } from '../sim/modifiers.ts'
import { Plant } from '../sim/plant.ts'
import { Tree } from '../sim/building.ts'
import { HARDNESS } from './rules.ts'
import { makeTreeSoil, TREE_FERT_MAX, TREE_WATER_MID } from '../sim/soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import {
  canTurnNamed,
  CROSSBREED_VAR_BONUS,
  FAMILIARITY_PER_VARIETY,
  FAMILIARITY_VAR_BONUS,
  familiarityMax,
  hasNamed,
  MAX_QUALITY_VAR_IMPACT,
  NAMED_SALE,
  namedFits,
  namedOf,
  namedOptions,
  purposeMul,
  qualityMul,
  varietyChance,
  type Purpose,
} from './varieties.ts'

const CROPS_ALL = [...ANNUAL_IDS, ...TREE_IDS] as CropId[]

describe('variety.named', () => {
  test('A Plain plant of a crop with a Named Variety can turn Named. A Named plant, and a crop with no Named Variety, cannot.', () => {
    expect(canTurnNamed('potato', false)).toBe(true)
    expect(canTurnNamed('potato', true)).toBe(false)
    expect(canTurnNamed('tomato', false)).toBe(true)
    expect(canTurnNamed('cherry', false)).toBe(true)
    expect(canTurnNamed('carrot', false)).toBe(false)
    expect(canTurnNamed('vanilla', false)).toBe(false)
    expect(canTurnNamed('chilli', false)).toBe(false)
    expect(canTurnNamed('sugar-cane', false)).toBe(false)
    for (const crop of CROPS_ALL) expect(canTurnNamed(crop, false)).toBe(hasNamed(crop))
  })

  test('`varietyChance` is `quality squared x MAX_QUALITY_VAR_IMPACT`, plus `CROSSBREED_VAR_BONUS` when the other of Plain and Named of that crop is in reach, plus `FAMILIARITY_VAR_BONUS` per familiarity level. Nothing else moves it, and no skill does.', () => {
    expect(varietyChance(0, false, 0)).toBe(0)
    expect(varietyChance(1, false, 0)).toBeCloseTo(MAX_QUALITY_VAR_IMPACT, 12)
    expect(varietyChance(0.5, false, 0)).toBeCloseTo(0.25 * MAX_QUALITY_VAR_IMPACT, 12)
    expect(varietyChance(0, true, 0)).toBeCloseTo(CROSSBREED_VAR_BONUS, 12)
    expect(varietyChance(0, false, 20)).toBeCloseTo(20 * FAMILIARITY_VAR_BONUS, 12)
    expect(varietyChance(1, true, 20)).toBeCloseTo(
      MAX_QUALITY_VAR_IMPACT + CROSSBREED_VAR_BONUS + 20 * FAMILIARITY_VAR_BONUS,
      12,
    )
    expect(varietyChance(1, true, 0)).toBeGreaterThan(varietyChance(1, false, 0))
  })

  test('`familiarityMax` is `FAMILIARITY_PER_VARIETY` for Plain and again for Named, so a crop with no Named Variety stops at one band and a crop with one stops at two.', () => {
    expect(familiarityMax('carrot')).toBe(FAMILIARITY_PER_VARIETY)
    expect(familiarityMax('wheat')).toBe(FAMILIARITY_PER_VARIETY * 2)
    expect(familiarityMax('tomato')).toBe(FAMILIARITY_PER_VARIETY * 2)
    expect(familiarityMax('grape')).toBe(FAMILIARITY_PER_VARIETY * 2)
    CROPS_ALL.forEach(c => expect(familiarityMax(c)).toBe(FAMILIARITY_PER_VARIETY * namedOptions(c).length))
  })
})

describe('variety.identity', () => {
  test("`Plant.named`, `Tree.named`, and `named` on seeds, fruit, grafts are a required boolean. Plain is legal on every `CropId`; Named only where `NAMED` has an entry. Set at plant. Graft is the only later change.", () => {
    for (const crop of CROPS_ALL) {
      expect(namedFits(crop, false)).toBe(true)
      expect(namedFits(crop, true)).toBe(hasNamed(crop))
      expect(namedOptions(crop)).toEqual(hasNamed(crop) ? [false, true] : [false])
    }
    expect(CROPS_ALL.filter(hasNamed)).toHaveLength(9)
    const plant = new Plant('potato', true, 0)
    expect(plant.named).toBe(true)
    expect(namedFits(plant.crop, plant.named)).toBe(true)
    const tree = new Tree(
      'apple',
      { shape: 'rect', col: 0, row: 0, w: 1, h: 2 },
      makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE),
      HAPPY_START,
    )
    expect(tree.named).toBe(false)
    tree.named = true
    expect(namedFits(tree.species, tree.named)).toBe(true)
  })
})

describe('quality.sale', () => {
  test('Fruit sale is `CROPS.sale × qualityMul(quality) × purposeMul(crop, named, produce) × Π saleMul`. `qualityMul(0)` matches the Plain sale.', () => {
    expect(qualityMul(0)).toBe(1)
    expect(statsOf('carrot', false, 0, []).sale).toBe(CROPS.carrot.sale)
    expect(statsOf('potato', false, 0, []).sale).toBe(CROPS.potato.sale)
    const mods = [{ id: 'nightshade-expert', source: 'skill' as const, crop: 'potato' as const, saleMul: 1.04, growSpeed: 1, waterUseMul: 1, fertUseMul: 1, rotMul: 1 }]
    expect(statsOf('potato', false, 0, mods).sale).toBe(CROPS.potato.sale * 1.04)
    expect(statsOf('tomato', true, 1, []).sale).toBe(CROPS.tomato.sale * qualityMul(1))
    expect(statsOf('cherry', true, 1, []).sale).toBe(CROPS.cherry.sale * qualityMul(1) * NAMED_SALE)
    expect(statsOf('vanilla', false, 0, []).sale).toBe(CROPS.vanilla.sale)
    expect(statsOf('vanilla', false, 0, []).sale).toBe(CROPS.raspberry.sale)
  })
})

describe('variety.purpose', () => {
  test('Every Named Variety has exactly one `purpose`. `purposeMul` pays `NAMED_SALE` on that purpose and the Plain price on the other two; Plain is 1 everywhere.', () => {
    const paths: Purpose[] = ['produce', 'processed', 'alcohol']
    const named = CROPS_ALL.filter(hasNamed)
    for (const crop of named) {
      const { purpose } = namedOf(crop)
      for (const path of paths) {
        expect(purposeMul(crop, false, path)).toBe(1)
        expect(purposeMul(crop, true, path)).toBe(path === purpose ? NAMED_SALE : 1)
      }
    }
    const count = (p: Purpose) => named.filter(c => namedOf(c).purpose === p).length
    expect([count('produce'), count('processed'), count('alcohol')]).toEqual([2, 4, 3])
  })
})
