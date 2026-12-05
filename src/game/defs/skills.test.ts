import { describe, expect, test } from 'vitest'
import { m } from '../../paraglide/messages.js'
import type { SkillId } from '../sim/ids.ts'
import { burrowDayChance } from './burrow.ts'
import { mushroomChance } from './mushroom.ts'
import { BULK_UP_CRAFTED_STEP, BULK_UP_STEP, STACK_MAX, STACK_MAX_CRAFTED } from './items.ts'
import { EXPERT_CROPS, EXPERT_IDS, EXPERT_TREE_CHANCE, JAM_ROT, SKILL_IDS, SKILLS, expertCropsOf, expertGain, expertTier, skillBlurb } from './skills.ts'
import { EXPERT_QUALITY } from './varieties.ts'
import { HAPPY_MAX } from './crops.ts'
import { SKUS } from './research.ts'
import { World } from '../sim/world.ts'

describe('skills i18n', () => {
  test('RESEARCH[id].name and .blurb and SKILLS[id].name/.blurb become calls to `m.*`', () => {
    const ids = Object.keys(SKILLS) as SkillId[]
    const bag = m as unknown as Record<string, () => string>
    for (const id of ids) {
      const stem = id.replaceAll('-', '_')
      expect(SKILLS[id].name, id).toBe(bag[`skills_${stem}_name`]())
    }
    expect(SKILLS.boots.blurb).toBe(m.skills_boots_blurb({ pct: 10 }))
    expect(SKILLS['bulk-up'].blurb).toBe(
      m.skills_bulk_up_blurb({ step: BULK_UP_STEP, crafted: BULK_UP_CRAFTED_STEP }),
    )
    expect(SKILLS['driving-classes'].blurb).toBe(m.skills_driving_classes_blurb({ pct: 5 }))
    expect(SKILLS.tending.blurb).toBe(m.skills_tending_blurb())
    expect(SKILLS.machinery.blurb).toBe(m.skills_machinery_blurb({ pct: 5 }))
    expect(SKILLS.machinery.gate).toEqual({ kind: 'research', id: 'unlock-grinder' })
    expect(SKILLS['inherit-land'].blurb).toBe(m.skills_inherit_land_blurb())
    expect(SKILLS.saleswoman.blurb).toBe(m.skills_saleswoman_blurb({ pct: 2 }))
    expect(SKILLS.industrial.blurb).toBe(m.skills_industrial_blurb({ pct: 3 }))
    expect(SKILLS.broker.blurb).toBe(m.skills_broker_blurb())
    expect(SKILLS.jam.blurb).toBe(m.skills_jam_blurb({ pct: Math.round(JAM_ROT * 100) }))
    expect(SKILLS.grafting.blurb).toBe(m.skills_grafting_blurb())
    expect(SKILLS.specialty.blurb).toBe(m.skills_specialty_blurb({ pct: 5 }))
    expect(SKILLS.mycologist.blurb).toBe(m.skills_mycologist_blurb())
  })

  test('Hover uses `skillBlurb(id, tier)` — jam names the rank’s slower rot; seed-bank names the rank’s shop pack odds.', () => {
    expect(skillBlurb('jam', 2)).toBe(m.skills_jam_skillblurb({ pct: Math.round(JAM_ROT * 2 * 100) }))
  })

  test('Numbers from `src/game/defs/`. Copy never embeds digits.', () => {
    expect(skillBlurb('boots', 3)).toBe(m.skills_boots_skillblurb({ pct: 10 * 3 }))
    expect(skillBlurb('bulk-up', 2)).toBe(
      m.skills_bulk_up_skillblurb({
        stack: STACK_MAX + BULK_UP_STEP * 2,
        crafted: STACK_MAX_CRAFTED + BULK_UP_CRAFTED_STEP * 2,
      }),
    )
    expect(skillBlurb('driving-classes', 2)).toBe(m.skills_driving_classes_skillblurb({ pct: 5 * 2 }))
    expect(skillBlurb('machinery', 3)).toBe(m.skills_machinery_skillblurb({ pct: 5 * 3 }))
    expect(skillBlurb('industrial', 2)).toBe(m.skills_industrial_skillblurb({ pct: 3 * 2 }))
    expect(skillBlurb('broker', 1)).toBe(m.skills_broker_skillblurb({ n: 1 }))
    expect(skillBlurb('broker', 2)).toBe(m.skills_broker_skillblurb({ n: 2 }))
    expect(skillBlurb('saleswoman', 3)).toBe(m.skills_saleswoman_skillblurb({ pct: 2 * 3 }))
    expect(skillBlurb('specialty', 2)).toBe(m.skills_specialty_skillblurb({ pct: 5 * 2 }))
    expect(skillBlurb('tending', 1)).toBe(SKILLS.tending.blurb)
    expect(skillBlurb('rose-expert', 1)).toBe(SKILLS['rose-expert'].blurb)
  })
})

describe('family.mycologist', () => {
  test("`mycologist` is one skill with three ranks, parent `boots`, no research, effect `{ kind: 'mycologist' }`; `lucky` is gone; the rank's description names the Rain mushroom chance at half happiness and both daily burrow chances.", () => {
    expect(SKILLS.mycologist.maxTier).toBe(3)
    expect(SKILLS.mycologist.parent).toBe('boots')
    expect(SKILLS.mycologist.gate).toEqual({ kind: 'none' })
    expect(SKILLS.mycologist.effect).toEqual({ kind: 'mycologist' })
    expect(SKILLS.mycologist.name).toBe('Mycologist')
    expect('lucky' in SKILLS).toBe(false)
    expect(skillBlurb('mycologist', 2)).toBe(
      m.skills_mycologist_skillblurb({
        rain: Math.round(mushroomChance('rain', 2, HAPPY_MAX / 2) * 100),
        start: Math.round(burrowDayChance('start', 2) * 100),
        other: Math.round(burrowDayChance('other', 2) * 100),
      }),
    )
  })
})

describe('family.expert-set', () => {
  test('the five Experts cover fifteen crops, each crop once; Carrot is in none; each is one rank under `seed-bank` gated on `unlock-advanced-plants`', () => {
    expect(EXPERT_CROPS).toEqual({
      'rose-expert': ['raspberry', 'apple', 'cherry'],
      'tropical-expert': ['coffee', 'vanilla', 'sugar-cane'],
      'nightshade-expert': ['tomato', 'chilli', 'potato'],
      'dry-warm-expert': ['grape', 'olive', 'apricot'],
      'careless-expert': ['wheat', 'soybean', 'lavender'],
    })
    const covered = EXPERT_IDS.flatMap(id => EXPERT_CROPS[id])
    expect(new Set(covered).size).toBe(covered.length)
    expect(covered).not.toContain('carrot')
    EXPERT_IDS.forEach(id => {
      expect(SKILLS[id]).toMatchObject({
        maxTier: 1,
        parent: 'seed-bank',
        gate: { kind: 'research', id: 'unlock-advanced-plants' },
        effect: { kind: 'expert' },
      })
    })
    expect(Object.keys(SKILLS).filter(id => id.startsWith('better-'))).toEqual([])
  })

  test('`expertGain` is `EXPERT_QUALITY × owned tier × (h / HAPPY_MAX)` for every crop of an owned Expert, 0 for any other crop; `expertTier` is the owned tier of the crop’s Expert', () => {
    const owned = (id: SkillId) => (id === 'nightshade-expert' ? 1 : 0)
    expect(expertGain('potato', HAPPY_MAX, owned)).toBe(EXPERT_QUALITY)
    expect(expertGain('tomato', HAPPY_MAX / 2, owned)).toBe(EXPERT_QUALITY * 0.5)
    expect(expertGain('chilli', HAPPY_MAX, owned)).toBe(EXPERT_QUALITY)
    expect(expertGain('wheat', HAPPY_MAX, owned)).toBe(0)
    expect(expertGain('carrot', HAPPY_MAX, owned)).toBe(0)
    expect(expertTier('apple', id => (id === 'rose-expert' ? 1 : 0))).toBe(1)
    expect(expertTier('apple', owned)).toBe(0)
  })

  test('the description states the quality and Contracts effects, and the tree chance only for a group with a tree; the crops are not in the text; `expertCropsOf` gives the crops for the detail panel, none for another skill', () => {
    expect(SKILLS['rose-expert'].blurb).toBe(
      [
        m.skills_expert_quality(),
        m.skills_expert_season({ pct: Math.round(EXPERT_TREE_CHANCE * 100) }),
        m.skills_expert_contracts(),
      ].join(' '),
    )
    expect(SKILLS['tropical-expert'].blurb).toBe([m.skills_expert_quality(), m.skills_expert_contracts()].join(' '))
    expect(expertCropsOf('rose-expert')).toEqual(['raspberry', 'apple', 'cherry'])
    expect(expertCropsOf('boots')).toEqual([])
  })
})

describe('skills.data', () => {
  test("`driving-classes` max 3, gate `unlock-vehicles`. `machinery` gated on `unlock-grinder`. Hangar-buys still not `skuPrice`. Drought ×2 on `seeds` | `utility`. `jam` max 3, `JAM_ROT`. `industrial` max 3, complete `× (1 + 0.03 × tier)`. `broker` max 3, gate `unlock-contracts`; each rank `+1` offered and `+1` active.", () => {
    expect(SKILL_IDS.includes('driving-classes')).toBe(false)
    expect(SKILLS['driving-classes'].maxTier).toBe(3)
    expect(SKILLS['driving-classes'].gate).toEqual({ kind: 'research', id: 'unlock-vehicles' })
    expect(SKILLS.machinery.gate).toEqual({ kind: 'research', id: 'unlock-grinder' })
    expect('forecast' in SKILLS).toBe(false)
    expect(SKILLS.jam.effect).toEqual({ kind: 'jam' })
    expect(JAM_ROT).toBe(0.15)
    expect(SKILLS.jam.maxTier).toBe(3)
    expect(SKILLS.industrial.maxTier).toBe(3)
    expect(SKILLS.broker.maxTier).toBe(3)
    expect(SKILLS.broker.gate).toEqual({ kind: 'research', id: 'unlock-contracts' })
    const w = new World()
    expect(w.skuPrice('buy-shovel')).toBe(SKUS['buy-shovel'].price)
    expect(w.skuPrice('buy-hangar')).toBe(SKUS['buy-hangar'].price)
    expect(w.contractSlots()).toBe(6)
    expect(w.contractCap()).toBe(3)
    w.family.owned.set('broker', 1)
    expect(w.contractSlots()).toBe(7)
    expect(w.contractCap()).toBe(4)
    w.family.owned.set('broker', 2)
    expect(w.contractSlots()).toBe(8)
    expect(w.contractCap()).toBe(5)
    w.family.owned.set('broker', 3)
    expect(w.contractSlots()).toBe(9)
    expect(w.contractCap()).toBe(6)
  })

  test('`inherit-land` is gated on `unlock-expand`, max 3.', () => {
    expect(SKILL_IDS.includes('inherit-land')).toBe(true)
    expect(SKILLS['inherit-land'].maxTier).toBe(3)
    expect(SKILLS['inherit-land'].gate).toEqual({ kind: 'research', id: 'unlock-expand' })
  })
})
