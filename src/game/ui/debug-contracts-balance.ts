import { m } from '../../paraglide/messages.js'
import { CROPS } from '../defs/crops.ts'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import type { Purpose, VarietyId } from '../defs/varieties.ts'
import {
  CONDITIONS,
  CONTRACT_TUNING,
  GROUP_IDS,
  HEIRLOOM_ANNUAL_POOL,
  HEIRLOOM_TREE_POOL,
  NAMED_ANNUAL_POOL,
  NAMED_TREE_POOL,
  priceOf,
  rollBoard,
  sharesAt,
} from '../sim/feature-contracts/market.ts'
import type {
  Condition,
  ContractOffer,
  ContractTuning,
  DeadlineBand,
  Demand,
  GroupId,
  Prize,
  PrizeTool,
  Range,
  Stars,
} from '../sim/feature-contracts/market.h.ts'
import { tierOf, type VarietyTier } from '../defs/varieties.ts'
import { CASK_IDS, SPIRIT_KINDS, type PlantCrop, type StallGoodId, type TreeId } from '../sim/ids.ts'
import { Rng } from '../sim/rng.ts'
import { STALL_IDS, isCropStall } from '../sim/stall.ts'

export type AnyKey = 'any-jam' | 'any-spirit'

export type LineKey = StallGoodId | AnyKey

export type LineKind = 'single' | 'any-jam' | 'any-spirit'

export type RewardKind = 'money' | 'prize'

export type PrizeKind = Exclude<Prize['kind'], 'cash'>

export type ItemPrize = Exclude<Prize, { kind: 'cash' }>

export type RewardRarity = 'common' | 'uncommon' | 'rare' | 'heirloom'

export type FixedCount = { kind: 'fixed'; n: number } | { kind: 'range'; lo: number; hi: number }

export type SeedCount = FixedCount | { kind: 'dyn' }

export type Weighted<T> = readonly { of: T; weight: number }[]

export type TreeChoice = { tree: TreeId; variety: VarietyId }

export type SeedChoice = { crop: PlantCrop; variety: VarietyId }

export type RewardEntry =
  | { kind: 'tree-seed'; choices: Weighted<TreeChoice>; count: FixedCount }
  | { kind: 'seeds'; choices: Weighted<SeedChoice>; count: SeedCount }
  | { kind: 'tool'; choices: Weighted<PrizeTool> }
  | { kind: 'skill-points'; count: FixedCount }
  | { kind: 'freezer' }
  | { kind: 'expansion-slot' }

export type RewardTuning = {
  shares: { readonly [K in RewardRarity]: Range }
  entries: { readonly [K in RewardRarity]: readonly RewardEntry[] }
}

export type Drawn = { kind: 'cash' } | { kind: 'prize'; rarity: RewardRarity; count: number }

export type Offered = { offer: ContractOffer; drawn: Drawn }

export type ScalarKey = { [K in keyof ContractTuning]: ContractTuning[K] extends number ? K : never }[keyof ContractTuning]

export type Spread = { mean: number; median: number; min: number; max: number }

export type Share<K> = { key: K; share: number }

export type GoodStat = { key: LineKey; share: number; amount: number; value: number }

export type VarietyAsked = 'any' | Exclude<VarietyTier, 'base'>

export type Measured = { kind: 'none' } | { kind: 'some'; spread: Spread }

export type Stats = {
  offers: number
  lines: number
  prized: number
  conditionCount: readonly Share<number>[]
  conditions: readonly Share<Condition>[]
  varieties: readonly Share<VarietyAsked>[]
  minQuality: Measured
  minFreshness: Measured
  goodsPerOffer: readonly Share<number>[]
  lineKinds: readonly Share<LineKind>[]
  rewards: readonly Share<RewardKind>[]
  stars: readonly Share<Stars>[]
  deadlines: readonly Share<DeadlineBand>[]
  days: readonly Share<number>[]
  rarities: readonly Share<RewardRarity>[]
  prizeKinds: readonly Share<PrizeKind>[]
  groupLines: readonly Share<Purpose>[]
  groupValue: readonly Share<Purpose>[]
  difficulty: Spread
  reward: Spread
  perDay: Spread
  clean: Spread
  markup: Spread
  penalty: Spread
  goods: readonly { group: Purpose; rows: readonly GoodStat[] }[]
}

export type Sample = { day: number; rep: number; slots: number; difficulty: Difficulty; boards: number }

export type Odds = { key: LineKey; group: Purpose; at: readonly number[] }

export type RarityOdds = { rarity: RewardRarity; at: readonly number[] }

export const ANY_GROUP: { readonly [K in AnyKey]: GroupId } = { 'any-jam': 'jam', 'any-spirit': 'spirit' }

export const DEADLINE_KINDS: readonly DeadlineBand[] = ['short', 'normal']

const VARIETY_ASKED: readonly VarietyAsked[] = ['any', 'variant', 'heirloom']

export const RANGE_KEYS: readonly ('freshnessRange' | 'qualityRange' | 'heirloomRange')[] = ['freshnessRange', 'qualityRange', 'heirloomRange']

export const STAR_LIST: readonly Stars[] = [1, 2, 3, 4]

export const GROUPS: readonly Purpose[] = ['produce', 'processed', 'alcohol']

export const REWARD_RARITIES: readonly RewardRarity[] = ['common', 'uncommon', 'rare', 'heirloom']

const LINE_KINDS: readonly LineKind[] = ['single', 'any-jam', 'any-spirit']

const REWARD_KINDS: readonly RewardKind[] = ['money', 'prize']

const PRIZE_KINDS: readonly PrizeKind[] = ['tree-seed', 'seeds', 'tool', 'skill-points', 'freezer', 'expansion-slot']

const LINE_KEYS: readonly LineKey[] = [...STALL_IDS, 'any-jam', 'any-spirit']

const ONE: FixedCount = { kind: 'fixed', n: 1 }

const DYN: SeedCount = { kind: 'dyn' }

const K_RARITY = 50

const K_ENTRY = 51

const K_CHOICE = 52

const K_COUNT = 53

function evenly<T>(xs: readonly T[]): Weighted<T> {
  return xs.map(of => ({ of, weight: 1 }))
}

function plainTrees(xs: readonly (readonly [TreeId, number])[]): Weighted<TreeChoice> {
  return xs.map(([tree, weight]) => ({ of: { tree, variety: 'base' }, weight }))
}

function plainSeeds(xs: readonly (readonly [PlantCrop, number])[]): Weighted<SeedChoice> {
  return xs.map(([crop, weight]) => ({ of: { crop, variety: 'base' }, weight }))
}

export const REWARD_TUNING: RewardTuning = {
  shares: { common: [60, -30], uncommon: [20, 30], rare: [5, 40], heirloom: [-10, 60] },
  entries: {
    common: [
      { kind: 'tree-seed', choices: plainTrees([['apple', 2], ['cherry', 1], ['apricot', 1]]), count: ONE },
      {
        kind: 'seeds',
        choices: plainSeeds([['carrot', 3], ['potato', 3], ['wheat', 3], ['tomato', 2], ['raspberry', 2], ['grape', 2]]),
        count: DYN,
      },
    ],
    uncommon: [
      { kind: 'seeds', choices: evenly(NAMED_ANNUAL_POOL), count: { kind: 'fixed', n: 2 } },
      { kind: 'tree-seed', choices: plainTrees([['apple', 1], ['apricot', 2], ['cherry', 2], ['olive', 1]]), count: ONE },
      {
        kind: 'seeds',
        choices: plainSeeds([
          ['carrot', 1],
          ['potato', 1],
          ['wheat', 1],
          ['tomato', 2],
          ['raspberry', 2],
          ['grape', 2],
          ['chilli', 1],
          ['sugar-cane', 1],
        ]),
        count: DYN,
      },
      { kind: 'skill-points', count: ONE },
    ],
    rare: [
      { kind: 'freezer' },
      { kind: 'tree-seed', choices: evenly(NAMED_TREE_POOL), count: ONE },
      { kind: 'seeds', choices: evenly(NAMED_ANNUAL_POOL), count: { kind: 'range', lo: 1, hi: 4 } },
      { kind: 'tool', choices: evenly<PrizeTool>(['electric-chainsaw', 'diamond-pickaxe', 'rotary-shovel']) },
    ],
    heirloom: [
      { kind: 'expansion-slot' },
      { kind: 'seeds', choices: evenly(HEIRLOOM_ANNUAL_POOL), count: { kind: 'range', lo: 1, hi: 2 } },
      { kind: 'tree-seed', choices: evenly(HEIRLOOM_TREE_POOL), count: { kind: 'range', lo: 1, hi: 2 } },
      { kind: 'seeds', choices: plainSeeds([['vanilla', 1]]), count: { kind: 'fixed', n: 2 } },
    ],
  },
}

export const SCALAR_KEYS: readonly ScalarKey[] = [
  'difficultyStart',
  'difficultyPerDay',
  'difficultyMax',
  'difficultyCeiling',
  'dStarter',
  'deadlineStep',
  'amountMin',
  'markupBase',
  'markupPerDifficulty',
  'prizeSlots',
  'conditionsPerLevel',
  'conditionsJitter',
  'conditionsMax',
  'largeMul',
]

export function withScalar(t: ContractTuning, k: ScalarKey, n: number): ContractTuning {
  return { ...t, [k]: n }
}

export function lineKey(d: Demand): LineKey {
  if (d.kind === 'plain') return d.good
  return d.group === 'jam' ? 'any-jam' : 'any-spirit'
}

function lineKind(d: Demand): LineKind {
  if (d.kind === 'plain') return 'single'
  return d.group === 'jam' ? 'any-jam' : 'any-spirit'
}

export function groupOf(k: LineKey): Purpose {
  if (k === 'any-jam') return 'processed'
  if (k === 'any-spirit') return 'alcohol'
  if (isCropStall(k)) return 'produce'
  if ((SPIRIT_KINDS as readonly string[]).includes(k) || (CASK_IDS as readonly string[]).includes(k)) return 'alcohol'
  return 'processed'
}

export const GROUPED_KEYS: readonly { group: Purpose; keys: readonly LineKey[] }[] = GROUPS.map(group => ({
  group,
  keys: LINE_KEYS.filter(k => groupOf(k) === group),
}))

export function isStallKey(k: LineKey): k is StallGoodId {
  return k !== 'any-jam' && k !== 'any-spirit'
}

export function isAnyKey(k: LineKey): k is AnyKey {
  return k === 'any-jam' || k === 'any-spirit'
}

export function levelsOf(t: ContractTuning): readonly number[] {
  return Array.from({ length: Math.floor(t.difficultyCeiling) + 1 }, (_, D) => D)
}

export function oddsOf(t: ContractTuning): readonly Odds[] {
  const rolled = GROUPED_KEYS.flatMap(({ group, keys }) =>
    keys.filter(k => !isStallKey(k) || t.goods[k].on).map(key => ({ key, group })),
  )
  const levels = levelsOf(t)
  const shares = rolled.map(({ key }) => levels.map(D => sharesAt(t, isStallKey(key) ? key : ANY_GROUP[key], D)))
  const totals = levels.map((_, i) => shares.reduce((n, s) => n + s[i], 0))
  return rolled.map((r, j) => ({ ...r, at: shares[j].map((s, i) => (totals[i] === 0 ? 0 : s / totals[i])) }))
}

export function rarityShare(rt: RewardTuning, t: ContractTuning, rarity: RewardRarity, D: number): number {
  const [start, final] = rt.shares[rarity]
  const n = start + ((final - start) * D) / t.difficultyCeiling
  return n < 0 ? 0 : n
}

export function rarityOdds(rt: RewardTuning, t: ContractTuning): readonly RarityOdds[] {
  const levels = levelsOf(t)
  const shares = REWARD_RARITIES.map(r => levels.map(D => rarityShare(rt, t, r, D)))
  const totals = levels.map((_, i) => shares.reduce((n, s) => n + s[i], 0))
  return REWARD_RARITIES.map((rarity, j) => ({ rarity, at: shares[j].map((s, i) => (totals[i] === 0 ? 0 : s / totals[i])) }))
}

function pick<T>(xs: Weighted<T>, u: number): T {
  const total = xs.reduce((n, x) => n + x.weight, 0)
  if (total <= 0) throw new Error(m.hud_debug_cb_no_weight())
  const ends = xs.reduce<readonly number[]>((acc, x) => [...acc, acc[acc.length - 1] + x.weight], [0]).slice(1)
  return xs[ends.findIndex(e => u * total < e)].of
}

function fixedCount(c: FixedCount, u: number): number {
  return c.kind === 'fixed' ? c.n : c.lo + Math.floor(u * (c.hi - c.lo + 1))
}

function drawEntry(e: RewardEntry, u: number, v: number, reward: number): { prize: ItemPrize; count: number } {
  if (e.kind === 'tree-seed') return { prize: { kind: 'tree-seed', ...pick(e.choices, u) }, count: fixedCount(e.count, v) }
  if (e.kind === 'seeds') {
    const c = pick(e.choices, u)
    const n = e.count.kind === 'dyn' ? Math.ceil(reward / CROPS[c.crop].seed) : fixedCount(e.count, v)
    return { prize: { kind: 'seeds', ...c, count: n }, count: n }
  }
  if (e.kind === 'tool') return { prize: { kind: 'tool', tool: pick(e.choices, u) }, count: 1 }
  if (e.kind === 'skill-points') {
    const n = fixedCount(e.count, v)
    return { prize: { kind: 'skill-points', n }, count: n }
  }
  if (e.kind === 'freezer') return { prize: { kind: 'freezer' }, count: 1 }
  return { prize: { kind: 'expansion-slot' }, count: 1 }
}

export function rewarded(rt: RewardTuning, t: ContractTuning, rng: Rng, day: number, offers: readonly ContractOffer[]): readonly Offered[] {
  const stream = rng.stream('contract')
  return offers.map(offer => {
    if (offer.prize.kind === 'cash') return { offer, drawn: { kind: 'cash' } }
    const at = (k: number) => stream.at(day, offer.slot, k)
    const rarity = pick(
      REWARD_RARITIES.map(of => ({ of, weight: rarityShare(rt, t, of, offer.difficulty) })),
      at(K_RARITY),
    )
    const entries = rt.entries[rarity]
    const { prize, count } = drawEntry(entries[Math.floor(at(K_ENTRY) * entries.length)], at(K_CHOICE), at(K_COUNT), offer.reward)
    return { offer: { ...offer, prize }, drawn: { kind: 'prize', rarity, count } }
  })
}

export function sample(t: ContractTuning, rt: RewardTuning, s: Sample): readonly Offered[] {
  const rate = HARDNESS[s.difficulty].penaltyRate
  return Array.from({ length: s.boards }, (_, i) => {
    const rng = new Rng(i + 1)
    return rewarded(rt, t, rng, s.day, rollBoard(rng, s.day, s.slots, s.rep, false, rate, t))
  }).flat()
}

function spread(xs: readonly number[]): Spread {
  const s = [...xs].sort((a, b) => a - b)
  return { mean: s.reduce((n, x) => n + x, 0) / s.length, median: s[Math.floor(s.length / 2)], min: s[0], max: s[s.length - 1] }
}

function weigh<T, J, K extends J>(keys: readonly K[], items: readonly T[], keyOf: (x: T) => J, weight: (x: T) => number): readonly Share<K>[] {
  const total = items.reduce((n, x) => n + weight(x), 0)
  return keys.map(key => ({
    key,
    share: total === 0 ? 0 : items.filter(x => keyOf(x) === key).reduce((n, x) => n + weight(x), 0) / total,
  }))
}

function count<T, J, K extends J>(keys: readonly K[], items: readonly T[], keyOf: (x: T) => J): readonly Share<K>[] {
  return weigh(keys, items, keyOf, () => 1)
}

function valueOf(t: ContractTuning, d: Demand): number {
  return d.amount * priceOf(t, d)
}

function mean(xs: readonly number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((n, x) => n + x, 0) / xs.length
}

function measured(xs: readonly number[]): Measured {
  return xs.length === 0 ? { kind: 'none' } : { kind: 'some', spread: spread(xs) }
}

function varietyAsked(d: Demand): VarietyAsked {
  if (d.need.variety.kind === 'any') return 'any'
  return tierOf(d.need.variety.variety) === 'heirloom' ? 'heirloom' : 'variant'
}

export function statsOf(t: ContractTuning, offered: readonly Offered[]): Stats {
  const offers = offered.map(x => x.offer)
  const lines = offers.flatMap(o => o.lines)
  const prized = offers.filter(o => o.prize.kind !== 'cash')
  const drawn = offered.flatMap(x => (x.drawn.kind === 'prize' ? [x.drawn] : []))
  const days = [...new Set(offers.map(o => o.days))].sort((a, b) => a - b)
  return {
    offers: offers.length,
    lines: lines.length,
    prized: prized.length,
    conditionCount: count(
      Array.from({ length: CONDITIONS.length + 1 }, (_, i) => i),
      offers,
      o => o.conditions.length,
    ),
    conditions: CONDITIONS.map(key => ({ key, share: offers.filter(o => o.conditions.includes(key)).length / offers.length })),
    varieties: count(VARIETY_ASKED, offers, o => varietyAsked(o.lines[0])),
    minQuality: measured(offers.filter(o => o.conditions.includes('quality')).map(o => o.lines[0].need.quality)),
    minFreshness: measured(offers.filter(o => o.conditions.includes('freshness')).map(o => o.lines[0].need.freshness)),
    goodsPerOffer: count([1, 2], offers, o => o.lines.length),
    lineKinds: count(LINE_KINDS, lines, lineKind),
    rewards: count(REWARD_KINDS, offers, o => (o.prize.kind === 'cash' ? 'money' : 'prize')),
    stars: count(STAR_LIST, offers, o => o.stars),
    deadlines: count(DEADLINE_KINDS, offers, o => o.band),
    days: count(days, offers, o => o.days),
    rarities: count(REWARD_RARITIES, drawn, d => d.rarity),
    prizeKinds: count(PRIZE_KINDS, prized, o => o.prize.kind),
    groupLines: count(GROUPS, lines, d => groupOf(lineKey(d))),
    groupValue: weigh(GROUPS, lines, d => groupOf(lineKey(d)), d => valueOf(t, d)),
    difficulty: spread(offers.map(o => o.difficulty)),
    reward: spread(offers.map(o => o.reward)),
    perDay: spread(offers.map(o => o.reward / o.days)),
    clean: spread(offers.map(o => o.clean)),
    markup: spread(offers.map(o => o.markup)),
    penalty: spread(offers.map(o => o.penalty)),
    goods: GROUPED_KEYS.map(({ group, keys }) => ({
      group,
      rows: keys.map(key => {
        const ls = lines.filter(d => lineKey(d) === key)
        return {
          key,
          share: offers.filter(o => o.lines.some(d => lineKey(d) === key)).length / offers.length,
          amount: mean(ls.map(d => d.amount)),
          value: mean(ls.map(d => valueOf(t, d))),
        }
      }),
    })),
  }
}

export function countOf(e: RewardEntry): SeedCount {
  if (e.kind === 'tree-seed' || e.kind === 'seeds' || e.kind === 'skill-points') return e.count
  return ONE
}

export function weightsOf(e: RewardEntry): readonly number[] {
  if (e.kind === 'tree-seed' || e.kind === 'seeds' || e.kind === 'tool') return e.choices.map(x => x.weight)
  return []
}

function choiceKeys(e: RewardEntry): readonly string[] {
  if (e.kind === 'tree-seed') return e.choices.map(x => `${x.of.tree} ${x.of.variety}`)
  if (e.kind === 'seeds') return e.choices.map(x => `${x.of.crop} ${x.of.variety}`)
  if (e.kind === 'tool') return e.choices.map(x => x.of)
  return []
}

function countText(c: SeedCount): string {
  if (c.kind === 'fixed') return String(c.n)
  if (c.kind === 'range') return `${c.lo}-${c.hi}`
  return 'dyn'
}

function row(section: string, key: string, field: string, value: number | string | boolean, origin: number | string | boolean): string {
  return [section, key, field, String(value), String(origin)].join(',')
}

export function toCsv(t: ContractTuning, rt: RewardTuning): string {
  const o = CONTRACT_TUNING
  const ro = REWARD_TUNING
  return [
    'section,key,field,value,default',
    ...SCALAR_KEYS.map(k => row('setting', k, '', t[k], o[k])),
    ...([2, 3, 4] as const).map(s => row('setting', 'starMin', String(s), t.starMin[s], o.starMin[s])),
    row('setting', 'orderFruit', 'start', t.orderFruit[0], o.orderFruit[0]),
    row('setting', 'orderFruit', 'final', t.orderFruit[1], o.orderFruit[1]),
    row('setting', 'niceAmounts', '', t.niceAmounts.join(' '), o.niceAmounts.join(' ')),
    ...CONDITIONS.map(c => row('setting', 'conditionWeight', c, t.conditionWeight[c], o.conditionWeight[c])),
    ...CONDITIONS.map(c => row('setting', 'conditionDays', c, t.conditionDays[c], o.conditionDays[c])),
    ...RANGE_KEYS.flatMap(k => [row('setting', k, 'lo', t[k][0], o[k][0]), row('setting', k, 'hi', t[k][1], o[k][1])]),
    ...STALL_IDS.flatMap(g => [
      ...(['on', 'price', 'starter'] as const).map(f => row('good', g, f, t.goods[g][f], o.goods[g][f])),
      row('good', g, 'sharesStart', t.goods[g].shares[0], o.goods[g].shares[0]),
      row('good', g, 'sharesFinal', t.goods[g].shares[1], o.goods[g].shares[1]),
    ]),
    ...GROUP_IDS.flatMap(g => [
      row('group', g, 'sharesStart', t.groupShares[g][0], o.groupShares[g][0]),
      row('group', g, 'sharesFinal', t.groupShares[g][1], o.groupShares[g][1]),
    ]),
    ...DEADLINE_KINDS.flatMap(b =>
      (['lo', 'hi', 'markup'] as const).map(f => row('deadline', b, f, t.deadlines[b][f], o.deadlines[b][f])),
    ),
    ...t.slotBands.flatMap((band, i) => [
      row('position', String(i), 'lo', band[0], o.slotBands[i][0]),
      row('position', String(i), 'hi', band[1], o.slotBands[i][1]),
    ]),
    ...REWARD_RARITIES.flatMap(r => [
      row('rarity', r, 'sharesStart', rt.shares[r][0], ro.shares[r][0]),
      row('rarity', r, 'sharesFinal', rt.shares[r][1], ro.shares[r][1]),
    ]),
    ...REWARD_RARITIES.flatMap(r =>
      rt.entries[r].flatMap((e, i) => {
        const d = ro.entries[r][i]
        const key = `${r} ${i + 1} ${e.kind}`
        const dw = weightsOf(d)
        return [
          row('entry', key, 'count', countText(countOf(e)), countText(countOf(d))),
          ...choiceKeys(e).map((c, j) => row('entry', key, c, weightsOf(e)[j], dw[j])),
        ]
      }),
    ),
  ].join('\n')
}
