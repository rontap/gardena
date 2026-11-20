import { m } from '../../paraglide/messages.js'
import { isTreeId, type CropId, type ExpertId, type GrownCrop, type ResearchId, type SkillId } from '../sim/ids.ts'
import {BULK_UP_CRAFTED_STEP, BULK_UP_STEP, STACK_MAX, STACK_MAX_CRAFTED} from './items.ts'
import {EXPERT_QUALITY} from './varieties.ts'
import {HAPPY_MAX} from './crops.ts'
import {mushroomChance} from './mushroom.ts'
import {burrowDayChance} from './burrow.ts'
import {BOOTS_STEP} from './walk.ts'

export const TEND_WORK = 0.7

export const SEED_BANK_QUALITY = 0.1

export function seedBankQuality(tier: number): number {
    return SEED_BANK_QUALITY * tier
}

export const SKILL_IDS: readonly SkillId[] = [
    'boots',
    'tending',
    'grafting',
    'seed-bank',
    'rose-expert',
    'tropical-expert',
    'nightshade-expert',
    'dry-warm-expert',
    'careless-expert',
    'mycologist',
    'bulk-up',
    'machinery',
    'inherit-land',
    'expert-brewer',
    'market-research',
    'broker',
    'industrial',
    'export-contracts',
    'saleswoman',
    'specialty',
    'jam',
]

export const DEPRECATED_SKILL_IDS: readonly SkillId[] = ['driving-classes']

export const EXPERT_IDS: readonly ExpertId[] = [
    'rose-expert',
    'tropical-expert',
    'nightshade-expert',
    'dry-warm-expert',
    'careless-expert',
]

export const EXPERT_CROPS: { readonly [K in ExpertId]: readonly GrownCrop[] } = {
    'rose-expert': ['raspberry', 'apple', 'cherry'],
    'tropical-expert': ['coffee', 'vanilla', 'sugar-cane'],
    'nightshade-expert': ['tomato', 'chilli', 'potato'],
    'dry-warm-expert': ['grape', 'olive', 'apricot'],
    'careless-expert': ['wheat', 'soybean', 'lavender'],
}

export const EXPERT_TREE_CHANCE = 0.05

export function expertCropsOf(id: SkillId): readonly GrownCrop[] {
    const expert = EXPERT_IDS.find(e => e === id)
    return expert === undefined ? [] : EXPERT_CROPS[expert]
}

export function expertTier(crop: CropId, tierOf: (id: SkillId) => number): number {
    const id = EXPERT_IDS.find(e => EXPERT_CROPS[e].some(c => c === crop))
    return id === undefined ? 0 : tierOf(id)
}

export function expertGain(crop: CropId, h: number, tierOf: (id: SkillId) => number): number {
    return EXPERT_QUALITY * expertTier(crop, tierOf) * (h / HAPPY_MAX)
}

export const JAM_ROT = 0.15
export const JAM_ROT_FRESH = 0.5

export function jamRotMul(tier: number, freshness: number): number {
    if (tier <= 0 || freshness >= JAM_ROT_FRESH) return 1
    return 1 + JAM_ROT * tier
}

export type SkillGate =
    | { kind: 'none' }
    | { kind: 'research'; id: ResearchId }

export type SkillEffect =
    | { kind: 'walk' }
    | { kind: 'bulk-up' }
    | { kind: 'driving-classes' }
    | { kind: 'machine'; mul: 1.05 }
    | { kind: 'tend' }
    | { kind: 'broker' }
    | { kind: 'industrial' }
    | { kind: 'inherit-land' }
    | { kind: 'saleswoman'; mul: 1.02 }
    | { kind: 'specialty'; mul: 1.05 }
    | { kind: 'expert' }
    | { kind: 'jam' }
    | { kind: 'grafting' }
    | { kind: 'mycologist' }
    | { kind: 'seed-bank' }
    | { kind: 'market-research' }
    | { kind: 'export-contracts' }
    | { kind: 'expert-brewer' }

export type SkillDef = {
    id: SkillId
    name: string
    blurb: string
    maxTier: number
    parent: SkillId | null
    gate: SkillGate
    effect: SkillEffect
}

function row(
    id: SkillId,
    name: string,
    blurb: string,
    maxTier: number,
    parent: SkillId | null,
    effect: SkillEffect,
    gate: SkillGate = {kind: 'none'},
): SkillDef {
    return {id, name, blurb, maxTier, parent, gate, effect}
}

function expertBlurb(id: ExpertId): string {
    return [
        m.skills_expert_quality(),
        ...(EXPERT_CROPS[id].some(c => isTreeId(c))
            ? [m.skills_expert_season({pct: Math.round(EXPERT_TREE_CHANCE * 100)})]
            : []),
        m.skills_expert_contracts(),
    ].join(' ')
}

function expert(id: ExpertId, name: string): SkillDef {
    return row(id, name, expertBlurb(id), 1, 'seed-bank', {kind: 'expert'}, {kind: 'research', id: 'unlock-advanced-plants'})
}

const WALK_PCT = Math.round(BOOTS_STEP * 100)
const DRIVE_PCT = 5
const MACHINE_PCT = 5
const SALE_PCT = 2
const SPECIALTY_PCT = 5
const INDUSTRIAL_PCT = 3
const JAM_PCT = Math.round(JAM_ROT * 100)

export const SKILLS: { readonly [K in SkillId]: SkillDef } = {
    boots: row('boots', m.skills_boots_name(), m.skills_boots_blurb({pct: WALK_PCT}), 3, null, {kind: 'walk'}),
    tending: row('tending', m.skills_tending_name(), m.skills_tending_blurb(), 1, 'boots', {kind: 'tend'}),
    'seed-bank': row(
        'seed-bank',
        m.skills_seed_bank_name(),
        m.skills_seed_bank_blurb({pct: Math.round(SEED_BANK_QUALITY * 100)}),
        1,
        'boots',
        {kind: 'seed-bank'},
    ),
    'rose-expert': expert('rose-expert', m.skills_rose_expert_name()),
    'tropical-expert': expert('tropical-expert', m.skills_tropical_expert_name()),
    'nightshade-expert': expert('nightshade-expert', m.skills_nightshade_expert_name()),
    'dry-warm-expert': expert('dry-warm-expert', m.skills_dry_warm_expert_name()),
    'careless-expert': expert('careless-expert', m.skills_careless_expert_name()),
    grafting: row('grafting', m.skills_grafting_name(), m.skills_grafting_blurb(), 1, 'boots', {kind: 'grafting'}),
    mycologist: row('mycologist', m.skills_mycologist_name(), m.skills_mycologist_blurb(), 3, 'boots', {kind: 'mycologist'}),
    'bulk-up': row(
        'bulk-up',
        m.skills_bulk_up_name(),
        m.skills_bulk_up_blurb({step: BULK_UP_STEP, crafted: BULK_UP_CRAFTED_STEP}),
        3,
        null,
        {kind: 'bulk-up'},
    ),
    'driving-classes': row(
        'driving-classes',
        m.skills_driving_classes_name(),
        m.skills_driving_classes_blurb({pct: DRIVE_PCT}),
        3,
        'machinery',
        {kind: 'driving-classes'},
        {kind: 'research', id: 'unlock-vehicles'},
    ),
    machinery: row(
        'machinery',
        m.skills_machinery_name(),
        m.skills_machinery_blurb({pct: MACHINE_PCT}),
        3,
        'bulk-up',
        {kind: 'machine', mul: 1.05},
        {kind: 'research', id: 'unlock-grinder'},
    ),
    industrial: row(
        'industrial',
        m.skills_industrial_name(),
        m.skills_industrial_blurb({pct: INDUSTRIAL_PCT}),
        3,
        'broker',
        {kind: 'industrial'},
        {kind: 'research', id: 'unlock-contracts'},
    ),
    'inherit-land': row(
        'inherit-land',
        m.skills_inherit_land_name(),
        m.skills_inherit_land_blurb(),
        3,
        'bulk-up',
        {kind: 'inherit-land'},
        {kind: 'research', id: 'unlock-expand'},
    ),
    saleswoman: row(
        'saleswoman',
        m.skills_saleswoman_name(),
        m.skills_saleswoman_blurb({pct: SALE_PCT}),
        3,
        'market-research',
        {kind: 'saleswoman', mul: 1.02},
    ),
    jam: row(
        'jam',
        m.skills_jam_name(),
        m.skills_jam_blurb({pct: JAM_PCT}),
        3,
        'market-research',
        {kind: 'jam'},
    ),
    specialty: row(
        'specialty',
        m.skills_specialty_name(),
        m.skills_specialty_blurb({pct: SPECIALTY_PCT}),
        3,
        'saleswoman',
        {kind: 'specialty', mul: 1.05},
        {kind: 'research', id: 'unlock-preservatives'},
    ),
    broker: row(
        'broker',
        m.skills_broker_name(),
        m.skills_broker_blurb(),
        3,
        'market-research',
        {kind: 'broker'},
        {kind: 'research', id: 'unlock-contracts'},
    ),
    'market-research': row(
        'market-research',
        m.skills_market_research_name(),
        m.skills_market_research_blurb(),
        1,
        null,
        {kind: 'market-research'},
    ),
    'export-contracts': row(
        'export-contracts',
        m.skills_export_contracts_name(),
        m.skills_export_contracts_blurb(),
        1,
        'broker',
        {kind: 'export-contracts'},
        {kind: 'research', id: 'unlock-contracts'},
    ),
    'expert-brewer': row(
        'expert-brewer',
        m.skills_expert_brewer_name(),
        m.skills_expert_brewer_blurb(),
        1,
        'bulk-up',
        {kind: 'expert-brewer'},
        {kind: 'research', id: 'unlock-fermentation'},
    ),
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const

export function roman(tier: number): string {
    return ROMAN[tier - 1]
}

export function skillLabel(id: SkillId, tier: number): string {
    const def = SKILLS[id]
    if (def.maxTier === 1) return def.name
    return `${def.name} ${roman(tier)}`
}

export function skillBlurb(id: SkillId, tier: number): string {
    switch (id) {
        case 'boots':
            return m.skills_boots_skillblurb({pct: WALK_PCT * tier})
        case 'bulk-up':
            return m.skills_bulk_up_skillblurb({
                stack: STACK_MAX + BULK_UP_STEP * tier,
                crafted: STACK_MAX_CRAFTED + BULK_UP_CRAFTED_STEP * tier,
            })
        case 'driving-classes':
            return m.skills_driving_classes_skillblurb({pct: DRIVE_PCT * tier})
        case 'machinery':
            return m.skills_machinery_skillblurb({pct: MACHINE_PCT * tier})
        case 'industrial':
            return m.skills_industrial_skillblurb({pct: INDUSTRIAL_PCT * tier})
        case 'broker':
            return m.skills_broker_skillblurb({n: tier})
        case 'saleswoman':
            return m.skills_saleswoman_skillblurb({pct: SALE_PCT * tier})
        case 'specialty':
            return m.skills_specialty_skillblurb({pct: SPECIALTY_PCT * tier})
        case 'seed-bank':
            return m.skills_seed_bank_skillblurb({pct: Math.round(seedBankQuality(tier) * 100)})
        case 'jam':
            return m.skills_jam_skillblurb({pct: JAM_PCT * tier})
        case 'mycologist':
            return m.skills_mycologist_skillblurb({
                rain: Math.round(mushroomChance('rain', tier, HAPPY_MAX / 2) * 100),
                start: Math.round(burrowDayChance('start', tier) * 100),
                other: Math.round(burrowDayChance('other', tier) * 100),
            })
        default:
            return SKILLS[id].blurb
    }
}
