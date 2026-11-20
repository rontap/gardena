import { BEEHIVE_PRIZE, COMPANY_IDS, COMPANY_PRIZES, PRIZE_BAND_MIN, prizeBandOf } from '../../defs/companies.ts'
import { HONEY_SALE, HONEY_SUGAR } from '../../defs/bees.ts'
import { EGG_SALE } from '../../defs/animals.ts'
import type { FeatureFlag } from '../../defs/rules.ts'
import { CROPS } from '../../defs/crops.ts'
import { SKUS } from '../../defs/research.ts'
import { EXPERT_CROPS } from '../../defs/skills.ts'
import {
  BARREL_SOY_IN,
  BREAD,
  FERT_BAG_LITERS,
  FLOUR,
  FURNACE_BREAD_IN,
  GROUND_COFFEE,
  JAM_IN,
  JAM_SALE,
  MILL_COFFEE_IN,
  MILL_IN,
  OIL,
  SOY_SAUCE,
  STILL_CAP,
  SUGAR_BAG,
  SUGAR_MILL,
  CASK_SALE,
} from '../../defs/items.ts'
import { DOOR } from '../building.ts'
import { DAY_SECONDS } from '../clock.ts'
import {
  BARREL_CROPS,
  CASK_IDS,
  CASK_OF,
  CROP_OF_CASK,
  JAM_CROPS,
  JAM_IDS,
  PLANT_CROPS,
  SPIRIT_KINDS,
  SPIRIT_OF,
  STILL_CROPS,
  TREE_IDS,
  type CaskId,
  type ExpertId,
  type GrownCrop,
  type JamCrop,
  type JamId,
  type PlantCrop,
  type SpiritKind,
  type StallGoodId,
  type TreeId,
} from '../ids.ts'
import { makeAxe, makePickaxe, makeShovel, type Item } from '../item.ts'
import { bakeSpiritSale, barrelNeed } from '../feature-machines/machine.ts'
import type {
  Active,
  Bins,
  CompanyBook,
  CompanyId,
  Condition,
  ContractId,
  ContractOffer,
  Contracts,
  ContractTuning,
  DeadlineBand,
  DeadlineTuning,
  Delivered,
  Demand,
  GoodTuning,
  GroupId,
  HistoryEntry,
  Lines,
  Need,
  Prize,
  PrizePool,
  PrizeTemplate,
  PrizeTool,
  Range,
  Stars,
  VarietyNeed,
} from './market.h.ts'
import { NamedProduce, OfftypeNamedProduce, SpecialtyAlcohol, SpecialtyProcessed, is } from '../../defs/contracts.ts'
import { isBakedStall, isCropStall, STALL_IDS } from '../stall.ts'
import { WEATHER_FRUIT_IMPACT } from '../../defs/weather.ts'
import { byNamed, FAMILIARITY_RECOVER, hasNamed, type ByNamed } from '../../defs/varieties.ts'
import { boughtSeedQuality } from '../store.ts'
import type { Rng, Spatial } from '../rng.ts'
import type { World } from '../world.ts'

export const SAT_MAX_CUT = 0.5

export const SAT_RECOVER: { readonly [K in StallGoodId]: number } = {
  carrot: 0.3,
  potato: 0.2,
  'sugar-cane': 0.2,
  soybean: 0.2,
  cherry: 0.2,
  wheat: 0.15,
  chilli: 0.15,
  apricot: 0.15,
  olive: 0.15,
  apple: 0.15,
  tomato: 0.1,
  grape: 0.1,
  raspberry: 0.1,
  vanilla: 0.1,
  lavender: 0.1,
  coffee: 0.1,
  vodka: 0.3,
  beer: 0.3,
  brandy: 0.3,
  mixed: 0.3,
  wine: 0.3,
  cider: 0.3,
  'jam-apricot': 0.3,
  'jam-grape': 0.3,
  'jam-raspberry': 0.3,
  'jam-cherry': 0.3,
  'jam-tomato': 0.3,
  oil: 0.3,
  flour: 0.3,
  bread: 0.3,
  sugar: 0.3,
  honey: 0.3,
  'ground-coffee': 0.3,
  'soy-sauce': 0.3,
  egg: 0.3,
}

export const SAT_MIN = -0.8

export const SAT_MAX = 1

export const DEMAND_NUDGE = 33

export const SAT_STEP_FRUIT = 0.02

export const SAT_STEP_CRAFT = 0.06

export const SAT_IMPACT_FRUIT: ByNamed<number> = { plain: 0.5, named: 0.4 }

export const SAT_IMPACT_CRAFT: ByNamed<number> = { plain: 0.35, named: 0.25 }

export function stepOf(good: StallGoodId): number {
  return isCropStall(good) ? SAT_STEP_FRUIT : SAT_STEP_CRAFT
}

export function impactOf(good: StallGoodId, named: boolean): number {
  if (isCropStall(good)) return byNamed(SAT_IMPACT_FRUIT, named)
  if (isBakedStall(good) || good === 'oil') return SAT_IMPACT_CRAFT.plain
  return byNamed(SAT_IMPACT_CRAFT, named)
}

export function clampSat(sat: number): number {
  if (sat < SAT_MIN) return SAT_MIN
  if (sat > SAT_MAX) return SAT_MAX
  return sat
}

export function cutOf(sat: number, cap: number): number {
  const raw = sat * SAT_MAX_CUT
  return raw < cap ? raw : cap
}

export function mul(sat: number, cap: number, weatherAdd = 0): number {
  return 1 - cutOf(sat, cap) + weatherAdd
}

export function saleUnits(
  sat: number,
  n: number,
  rate: number,
  cap: number,
  avg: number,
  weatherAdd: number,
): { paid: number; after: number } {
  if (n <= 0) return { paid: 0, after: sat }
  const start = sat * SAT_MAX_CUT
  const iHit = start >= cap ? 0 : Math.ceil((cap - start) / rate - 1e-12)
  const nLow = iHit < n ? (iHit < 0 ? 0 : iHit) : n
  const nHigh = n - nLow
  const sumCuts = nLow * start + rate * nLow * (nLow - 1) / 2 + nHigh * cap
  const paid = avg * (n * (1 + weatherAdd) - sumCuts)
  const after = clampSat(sat + n * rate / SAT_MAX_CUT)
  return { paid, after }
}

export function recoverPerDay(good: StallGoodId, familiarityOf: (crop: GrownCrop) => number): number {
  return SAT_RECOVER[good] + (isCropStall(good) ? familiarityOf(good) * FAMILIARITY_RECOVER : 0)
}

export function recover(
  good: StallGoodId,
  sat: number,
  dt: number,
  familiarityOf: (crop: GrownCrop) => number,
): number {
  const step = (recoverPerDay(good, familiarityOf) / SAT_MAX_CUT) * dt / DAY_SECONDS
  if (sat > 0) {
    const next = sat - step
    return next < 0 ? 0 : next
  }
  if (sat < 0) {
    const next = sat + step
    return next > 0 ? 0 : next
  }
  return 0
}

export function rollDayDemand(rng: Rng, day: number): readonly { good: StallGoodId; delta: number }[] {
  const crops = STALL_IDS.filter(isCropStall)
  const stream = rng.stream('market-demand')
  const i0 = Math.floor(stream.at(day, 0) * crops.length)
  let i1 = Math.floor(stream.at(day, 1) * (crops.length - 1))
  if (i1 >= i0) i1 += 1
  return [
    { good: crops[i0], delta: DEMAND_NUDGE },
    { good: crops[i1], delta: -DEMAND_NUDGE },
  ]
}

export function applyDayDemand(w: World): void {
  rollDayDemand(w.rng, w.clock.day).forEach(({ good, delta }) => {
    w.stall[good].sat = clampSat(w.stall[good].sat - delta / 100 / SAT_MAX_CUT)
  })
}

export const CONTRACT_OFFERS = 6

export const CONTRACT_ACTIVE = 3

export const BROKER_MAX_TIER = 3

export const CONTRACT_SLOT_MAX = CONTRACT_OFFERS + BROKER_MAX_TIER

export const CONTRACT_HISTORY_MAX = 24

export const DIFFICULTY_MAX = 30

export const DIFFICULTY_START = 8

export const DIFFICULTY_PER_DAY = 0.6

export const DIFFICULTY_CEILING = 60

export const REP_MAX = 30

export const REP_START = 2

export const REP_DONE: { readonly [K in Stars]: number } = { 1: 0.75, 2: 1.25, 3: 1.75, 4: 2.25 }

export const STARTER_CROPS: readonly PlantCrop[] = ['carrot', 'potato', 'wheat']

export const D_STARTER = -1

export const SLOT_BANDS: readonly (readonly [number, number])[] = [
  [6, 12],
  [10, 16],
  [14, 20],
  [17, 23],
  [21, 27],
  [24, 30],
  [19, 25],
  [24, 30],
  [21, 27],
]

export const STAR_MIN: { readonly [K in Stars]: number } = {
  1: 0,
  2: 10,
  3: 20,
  4: 30,
}

export const NICE_AMOUNTS: readonly number[] = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100]

export const MARKUP_BASE = 0.15

export const MARKUP_PER_DIFFICULTY = 0.004

export const MARKUP_BAND: { readonly [K in DeadlineBand]: number } = {
  short: 0.08,
  normal: 0.05,
}

export const ORDER_FRUIT: Range = [5, 35]

export const AMOUNT_MIN = 1

export const PENALTY_FLOOR = 0.25

export const PRIZE_SLOTS = 2

export const CEO_ODDS = 90

export const DEADLINE_DAYS: { readonly [K in DeadlineBand]: Range } = {
  short: [1, 2.25],
  normal: [1.75, 3.25],
}

export const DEADLINE_STEP = 0.25

export const CONDITIONS: readonly Condition[] = ['pair', 'freshness', 'quality', 'variety', 'short', 'large']

export const CONDITIONS_PER_LEVEL = 0.1

export const CONDITIONS_JITTER = 1

export const CONDITIONS_MAX = 5

export const CONDITION_WEIGHT: { readonly [K in Condition]: number } = {
  pair: 1,
  freshness: 1,
  quality: 1,
  variety: 1,
  short: 1,
  large: 1,
}

export const CONDITION_DAYS: { readonly [K in Condition]: number } = {
  pair: 0.25,
  freshness: 0,
  quality: 0,
  variety: 0,
  short: 0,
  large: 0.25,
}

export const FRESHNESS_RANGE: Range = [0.2, 0.8]

export const QUALITY_RANGE: Range = [0, 0.6]

export const LARGE_MUL = 1.5

export const ANY_NEED: Need = { variety: { kind: 'any' }, quality: 0, freshness: 0 }

export const GROUP_IDS: readonly GroupId[] = ['jam', 'spirit']

export const GROUP_SHARES: { readonly [K in GroupId]: Range } = { jam: [0, 60], spirit: [0, 60] }

export const CONTRACT_OFF: readonly StallGoodId[] = ['sugar', 'beer', 'flour', 'ground-coffee', 'soy-sauce', 'egg']

export const BNB_GOODS: readonly StallGoodId[] = ['honey', 'soybean', 'coffee']

export const GOOD_SHARES: { readonly [K in StallGoodId]: Range } = {
  carrot: [90, -5],
  potato: [70, 5],
  wheat: [60, 10],
  tomato: [35, 45],
  raspberry: [15, 50],
  grape: [35, 45],
  vanilla: [-15, 40],
  chilli: [0, 20],
  'sugar-cane': [0, 20],
  soybean: [0, 20],
  lavender: [-10, 25],
  coffee: [-15, 25],
  apple: [2, 50],
  apricot: [-8, 50],
  olive: [-15, 55],
  cherry: [-10, 50],
  sugar: [60, 10],
  vodka: [-5, 55],
  beer: [-10, 50],
  brandy: [-15, 60],
  mixed: [-5, 45],
  wine: [-12, 60],
  cider: [-12, 60],
  'jam-apricot': [-12, 55],
  'jam-grape': [-5, 55],
  'jam-raspberry': [-10, 55],
  'jam-cherry': [-15, 55],
  'jam-tomato': [0, 55],
  oil: [-20, 65],
  flour: [-10, 50],
  bread: [-5, 55],
  honey: [-15, 15],
  'ground-coffee': [0, 0],
  'soy-sauce': [0, 0],
  egg: [0, 0],
}

const JAM_MIN = Math.min(...JAM_IDS.map(id => JAM_SALE[jamCrop(id)]))

type Shape =
  | { kind: 'plain'; good: StallGoodId; variety: VarietyNeed }
  | { kind: 'group'; group: 'jam' }
  | { kind: 'group'; group: 'spirit' }

type Roll = StallGoodId | GroupId

type Frame = { band: DeadlineBand; days: number; pair: boolean; solo: number; share: number }

const VARIETY_GROUPS = [NamedProduce, OfftypeNamedProduce, SpecialtyAlcohol, SpecialtyProcessed]

export function lineItem(good: StallGoodId, named: boolean, count: number): Delivered {
  if (good === 'sugar') return { kind: 'sugar', liters: count, capacityLiters: count, unitSale: SUGAR_MILL, quality: 0 }
  if (good === 'flour' || good === 'bread' || good === 'ground-coffee' || good === 'soy-sauce') {
    return { kind: good, quality: 0, count, unitSale: unitOf(good) }
  }
  if (good === 'honey') return { kind: 'honey', count }
  if (good === 'egg') return { kind: 'egg', count, freshness: 1 }
  if (good === 'oil') return { kind: 'oil', quality: 0, count, unitSale: OIL, infused: false }
  if (isCaskClass(good)) return { kind: 'cask', cask: good, named, quality: 0, count, unitSale: CASK_SALE[good], infused: false }
  if (isSpiritClass(good)) return { kind: 'spirit', spirit: good, named, quality: 0, count, unitSale: unitOf(good), infused: false }
  if (isJamClass(good)) {
    return { kind: 'jam', crop: jamCrop(good), named, quality: 0, count, unitSale: JAM_SALE[jamCrop(good)], infused: false }
  }
  return { kind: 'fruit', crop: good, named, quality: 0, cut: false, count, unitSale: CROPS[good].sale, freshness: 1 }
}

function productsOf(crop: GrownCrop): readonly StallGoodId[] {
  const jam = JAM_CROPS.find(c => c === crop)
  const still = STILL_CROPS.find(c => c === crop)
  const barrel = BARREL_CROPS.find(c => c === crop)
  return [
    crop,
    ...(jam === undefined ? [] : [`jam-${jam}` as const]),
    ...(still === undefined ? [] : [SPIRIT_OF[still]]),
    ...(barrel === undefined ? [] : [CASK_OF[barrel]]),
  ]
}

export const VARIETY_GOODS: readonly StallGoodId[] = [...PLANT_CROPS, ...TREE_IDS]
  .filter(hasNamed)
  .flatMap(crop => productsOf(crop).filter(good => is(lineItem(good, true, 1))(VARIETY_GROUPS)))

function isJamClass(g: StallGoodId): g is JamId {
  return (JAM_IDS as readonly string[]).includes(g)
}

function isSpiritClass(g: StallGoodId): g is SpiritKind {
  return (SPIRIT_KINDS as readonly string[]).includes(g)
}

function isCaskClass(g: StallGoodId): g is CaskId {
  return (CASK_IDS as readonly string[]).includes(g)
}

function jamCrop(id: JamId): JamCrop {
  return id.slice(4) as JamCrop
}

function weightedPick<T>(xs: readonly T[], weight: (x: T) => number, u: number): T {
  let acc = u * xs.reduce((n, x) => n + weight(x), 0)
  for (const x of xs) {
    acc -= weight(x)
    if (acc < 0) return x
  }
  return xs[xs.length - 1]
}

function lerp([lo, hi]: Range, x: number): number {
  return lo + (hi - lo) * x
}

function percent(n: number): number {
  return Math.round(n * 100) / 100
}

function starsOf(t: ContractTuning, D: number): Stars {
  if (D >= t.starMin[4]) return 4
  if (D >= t.starMin[3]) return 3
  if (D >= t.starMin[2]) return 2
  return 1
}

function nice(t: ContractTuning, x: number): number {
  return t.niceAmounts.reduceRight((n, a) => (a >= x ? a : n), t.niceAmounts[t.niceAmounts.length - 1])
}

export function fruitPer(r: Roll): number {
  if (r === 'jam') return JAM_IN
  if (r === 'spirit') return STILL_CAP
  if (r === 'sugar') return MILL_IN / SUGAR_BAG
  if (r === 'honey') return (HONEY_SUGAR * MILL_IN) / SUGAR_BAG
  if (r === 'oil' || r === 'flour') return MILL_IN
  if (r === 'bread') return MILL_IN * FURNACE_BREAD_IN
  if (r === 'ground-coffee') return MILL_COFFEE_IN
  if (r === 'soy-sauce') return BARREL_SOY_IN
  if (r === 'egg' || isCropStall(r)) return 1
  if (isJamClass(r)) return JAM_IN
  if (isSpiritClass(r)) return STILL_CAP
  return barrelNeed(CROP_OF_CASK[r])
}

export function cleanUnit(d: Demand): number {
  if (d.kind === 'group') {
    if (d.group === 'jam') return JAM_MIN
    return bakeSpiritSale('vodka', false, 0)
  }
  return unitOf(d.good)
}

export function demandGood(d: Demand): StallGoodId {
  if (d.kind === 'plain') return d.good
  if (d.group === 'jam') return 'jam-cherry'
  return 'vodka'
}

export function unitOf(good: StallGoodId): number {
  if (isJamClass(good)) return JAM_SALE[jamCrop(good)]
  if (good === 'sugar') return SUGAR_MILL
  if (good === 'oil') return OIL
  if (good === 'flour') return FLOUR
  if (good === 'bread') return BREAD
  if (good === 'honey') return HONEY_SALE
  if (good === 'ground-coffee') return GROUND_COFFEE
  if (good === 'soy-sauce') return SOY_SAUCE
  if (good === 'egg') return EGG_SALE
  if (isCaskClass(good)) return CASK_SALE[good]
  if (isSpiritClass(good)) return bakeSpiritSale(good, false, 0)
  return CROPS[good].sale
}

function deadlineOf(band: DeadlineBand): DeadlineTuning {
  const [lo, hi] = DEADLINE_DAYS[band]
  return { lo, hi, markup: MARKUP_BAND[band] }
}

function goodOf(good: StallGoodId): GoodTuning {
  return {
    on: !CONTRACT_OFF.includes(good) && !BNB_GOODS.includes(good),
    price: unitOf(good),
    starter: (STARTER_CROPS as readonly string[]).includes(good),
    shares: GOOD_SHARES[good],
  }
}

export const CONTRACT_TUNING: ContractTuning = {
  difficultyStart: DIFFICULTY_START,
  difficultyPerDay: DIFFICULTY_PER_DAY,
  difficultyMax: DIFFICULTY_MAX,
  difficultyCeiling: DIFFICULTY_CEILING,
  slotBands: SLOT_BANDS,
  starMin: STAR_MIN,
  dStarter: D_STARTER,
  deadlineStep: DEADLINE_STEP,
  deadlines: { short: deadlineOf('short'), normal: deadlineOf('normal') },
  groupShares: GROUP_SHARES,
  orderFruit: ORDER_FRUIT,
  amountMin: AMOUNT_MIN,
  niceAmounts: NICE_AMOUNTS,
  markupBase: MARKUP_BASE,
  markupPerDifficulty: MARKUP_PER_DIFFICULTY,
  prizeSlots: PRIZE_SLOTS,
  prizeBandMin: PRIZE_BAND_MIN,
  ceoOdds: CEO_ODDS,
  conditionsPerLevel: CONDITIONS_PER_LEVEL,
  conditionsJitter: CONDITIONS_JITTER,
  conditionsMax: CONDITIONS_MAX,
  conditionWeight: CONDITION_WEIGHT,
  conditionDays: CONDITION_DAYS,
  freshnessRange: FRESHNESS_RANGE,
  qualityRange: QUALITY_RANGE,
  largeMul: LARGE_MUL,
  beehivePrize: false,
  goods: Object.fromEntries(STALL_IDS.map(g => [g, goodOf(g)])) as { readonly [K in StallGoodId]: GoodTuning },
}

export const BNB_TUNING: ContractTuning = {
  ...CONTRACT_TUNING,
  beehivePrize: true,
  goods: {
    ...CONTRACT_TUNING.goods,
    ...Object.fromEntries(BNB_GOODS.map(g => [g, { ...CONTRACT_TUNING.goods[g], on: true }])),
  },
}

export const EXPERT_CROP_SHARE = 10

export const EXPERT_PRODUCT_SHARE = 5

const MILLED: { readonly [K in GrownCrop]?: StallGoodId } = { olive: 'oil', wheat: 'bread' }

export function derivedOf(crop: GrownCrop): readonly StallGoodId[] {
  const milled = MILLED[crop]
  return [...productsOf(crop).filter(good => good !== crop), ...(milled === undefined ? [] : [milled])]
}

function expertShares(experts: readonly ExpertId[]): ReadonlyMap<StallGoodId, number> {
  const shares = new Map<StallGoodId, number>()
  const add = (good: StallGoodId, n: number) => shares.set(good, (shares.get(good) ?? 0) + n)
  experts.forEach(id =>
    EXPERT_CROPS[id].forEach(crop => {
      add(crop, EXPERT_CROP_SHARE)
      derivedOf(crop).forEach(good => add(good, EXPERT_PRODUCT_SHARE))
    }),
  )
  return shares
}

function raised(g: GoodTuning, n: number): GoodTuning {
  return { ...g, shares: [g.shares[0] + n, g.shares[1] + n] }
}

export function tuningOf(flags: ReadonlySet<FeatureFlag>, experts: readonly ExpertId[]): ContractTuning {
  const base = flags.has('DLC_BnB') ? BNB_TUNING : CONTRACT_TUNING
  const bonus = expertShares(experts)
  return {
    ...base,
    goods: Object.fromEntries(STALL_IDS.map(g => [g, raised(base.goods[g], bonus.get(g) ?? 0)])) as {
      readonly [K in StallGoodId]: GoodTuning
    },
  }
}

export function contractGoods(t: ContractTuning): readonly StallGoodId[] {
  return STALL_IDS.filter(g => t.goods[g].on)
}

function rollPrice(t: ContractTuning, r: Roll): number {
  if (r === 'jam') return Math.min(...JAM_IDS.map(id => t.goods[id].price))
  if (r === 'spirit') return t.goods.vodka.price
  return t.goods[r].price
}

export function priceOf(t: ContractTuning, d: Demand): number {
  return rollPrice(t, d.kind === 'plain' ? d.good : d.group)
}

function demandOf(shape: Shape, amount: number, need: Need): Demand {
  if (shape.kind === 'plain') return { kind: 'plain', good: shape.good, amount, need }
  if (shape.group === 'jam') return { kind: 'group', group: 'jam', amount, need }
  return { kind: 'group', group: 'spirit', amount, need }
}

const GROUP_GOOD: { readonly [K in GroupId]: StallGoodId } = { jam: 'jam-cherry', spirit: 'vodka' }

function isGroup(r: Roll): r is GroupId {
  return r === 'jam' || r === 'spirit'
}

function rollOf(shape: Shape): Roll {
  return shape.kind === 'plain' ? shape.good : shape.group
}

function shapeGood(shape: Shape): StallGoodId {
  return shape.kind === 'plain' ? shape.good : GROUP_GOOD[shape.group]
}

export function sharesAt(t: ContractTuning, r: Roll, D: number): number {
  const [start, final] = isGroup(r) ? t.groupShares[r] : t.goods[r].shares
  const n = start + ((final - start) * D) / t.difficultyCeiling
  return n < 0 ? 0 : n
}

function lineAmount(t: ContractTuning, shape: Shape, target: number): number {
  return nice(t, target / fruitPer(rollOf(shape)))
}

function familyOf(r: Roll): Roll {
  if (isGroup(r)) return r
  if (isJamClass(r)) return 'jam'
  if (isSpiritClass(r)) return 'spirit'
  return r
}

function candidates(t: ContractTuning, taken: Roll | undefined, target: number, D: number): readonly Roll[] {
  return [...contractGoods(t), ...GROUP_IDS].filter(
    r =>
      (taken === undefined || familyOf(taken) !== familyOf(r)) &&
      sharesAt(t, r, D) > 0 &&
      fruitPer(r) * t.amountMin <= target,
  )
}

function shapeD(t: ContractTuning, shape: Shape): number {
  return t.goods[shapeGood(shape)].starter ? t.dStarter : 0
}

function askedVariety(good: StallGoodId): VarietyNeed {
  return VARIETY_GOODS.includes(good) ? { kind: 'named' } : ANY_NEED.variety
}

function frameOf(t: ContractTuning, stream: Spatial, day: number, slot: number, D: number, cs: readonly Condition[]): Frame {
  const band: DeadlineBand = cs.includes('short') ? 'short' : 'normal'
  const deadline = t.deadlines[band]
  const steps = Math.round((deadline.hi - deadline.lo) / t.deadlineStep) + 1
  const days = deadline.lo + t.deadlineStep * Math.floor(stream.at(day, slot, 6) * steps)
  const x = D < 0 ? 0 : D > t.difficultyCeiling ? 1 : D / t.difficultyCeiling
  const pair = cs.includes('pair')
  const solo = lerp(t.orderFruit, x) * (cs.includes('large') ? t.largeMul : 1)
  return { band, days, pair, solo, share: pair ? solo / 2 : solo }
}

function conditionsOf(t: ContractTuning, stream: Spatial, day: number, slot: number, D: number): readonly Condition[] {
  const jitter = (stream.at(day, slot, 40) * 2 - 1) * t.conditionsJitter
  const wanted = Math.round(D * t.conditionsPerLevel + jitter)
  const n = wanted < 0 ? 0 : wanted > t.conditionsMax ? t.conditionsMax : wanted
  let chosen: readonly Condition[] = []
  let left = CONDITIONS.filter(c => t.conditionWeight[c] > 0)
  for (let k = 0; chosen.length < n && left.length > 0; k++) {
    const c = weightedPick(left, w => t.conditionWeight[w], stream.at(day, slot, 41 + k))
    left = left.filter(w => w !== c)
    const next = [...chosen, c]
    const frame = frameOf(t, stream, day, slot, D, next)
    if (candidates(t, undefined, frame.share, D).length > 0) chosen = next
  }
  return chosen
}

function spendLine(
  t: ContractTuning,
  stream: Spatial,
  day: number,
  slot: number,
  kGood: number,
  rolls: readonly Roll[],
  D: number,
  variety: (good: StallGoodId) => VarietyNeed,
): Shape {
  const r = weightedPick(rolls, x => sharesAt(t, x, D), stream.at(day, slot, kGood))
  if (isGroup(r)) return { kind: 'group', group: r }
  return { kind: 'plain', good: r, variety: variety(r) }
}

function shuffled(stream: Spatial, day: number, n: number): readonly CompanyId[] {
  const xs = [...COMPANY_IDS]
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(stream.at(day, 0, 20 + i) * (i + 1))
    const t = xs[i]
    xs[i] = xs[j]
    xs[j] = t
  }
  return Array.from({ length: n }, (_, i) => xs[i % xs.length])
}

function offerAt(
  t: ContractTuning,
  stream: Spatial,
  day: number,
  slot: number,
  D: number,
  company: CompanyId,
  penaltyRate: number,
): ContractOffer {
  const x = D < 0 ? 0 : D > t.difficultyCeiling ? 1 : D / t.difficultyCeiling
  const drawn = conditionsOf(t, stream, day, slot, D)
  const f = frameOf(t, stream, day, slot, D, drawn)
  const variety = (good: StallGoodId): VarietyNeed => (drawn.includes('variety') ? askedVariety(good) : ANY_NEED.variety)
  const line1 = spendLine(t, stream, day, slot, 2, candidates(t, undefined, f.share, D), D, variety)
  const pool2 = f.pair ? candidates(t, rollOf(line1), f.share, D) : []
  const line2 = pool2.length === 0 ? undefined : spendLine(t, stream, day, slot, 7, pool2, D, () => ANY_NEED.variety)
  const isFruit = line1.kind === 'plain' && isCropStall(line1.good)
  const exact = line1.kind === 'plain' && line1.variety.kind === 'named'
  const graded = line1.kind === 'group' || line1.good !== 'honey'
  const conditions = drawn.filter(
    c =>
      (c !== 'pair' || line2 !== undefined) &&
      (c !== 'freshness' || isFruit) &&
      (c !== 'variety' || exact) &&
      (c !== 'quality' || graded),
  )
  const bump = shapeD(t, line1) + (line2 === undefined ? 0 : shapeD(t, line2))
  const raw = D + bump
  const eff = raw < 0 ? 0 : raw > t.difficultyCeiling ? t.difficultyCeiling : raw
  const target = line2 === undefined ? f.solo : f.solo / 2
  const need: Need = {
    variety: line1.kind === 'plain' ? line1.variety : ANY_NEED.variety,
    quality: conditions.includes('quality') ? percent(lerp(t.qualityRange, x)) : 0,
    freshness: conditions.includes('freshness') ? percent(lerp(t.freshnessRange, x)) : 0,
  }
  const first = demandOf(line1, lineAmount(t, line1, target), need)
  const lines: Lines = line2 === undefined ? [first] : [first, demandOf(line2, lineAmount(t, line2, target), ANY_NEED)]
  const clean = Math.round(lines.reduce((n, d) => n + d.amount * priceOf(t, d), 0))
  const markup = Math.round((t.markupBase + t.markupPerDifficulty * eff + t.deadlines[f.band].markup) * 100) / 100
  return {
    id: day * CONTRACT_SLOT_MAX + slot,
    slot,
    company,
    difficulty: eff,
    stars: starsOf(t, eff),
    band: f.band,
    days: f.days + conditions.reduce((n, c) => n + t.conditionDays[c], 0),
    conditions,
    lines,
    prize: { kind: 'cash' },
    clean,
    markup,
    reward: Math.round(clean * (1 + markup)),
    penalty: Math.round(penaltyRate * clean),
  }
}

export function slotRange(t: ContractTuning, day: number, slot: number): readonly [number, number] {
  const capped = t.difficultyStart + t.difficultyPerDay * day
  const cap = capped < t.difficultyMax ? capped : t.difficultyMax
  const f = cap / t.difficultyMax
  const [lo, hi] = t.slotBands[slot]
  return [Math.round(lo * f), Math.round(hi * f)]
}

function slotD(t: ContractTuning, stream: Spatial, day: number, slot: number, rep: number): number {
  const [l, h] = slotRange(t, day, slot)
  const rolled = l + Math.floor(stream.at(day, slot, 0) * (h - l + 1)) + rep
  return rolled > t.difficultyCeiling ? t.difficultyCeiling : rolled
}

export const PLAIN_TREE_POOL: readonly TreeId[] = TREE_IDS

export const NAMED_TREE_POOL: readonly TreeId[] = TREE_IDS.filter(hasNamed)

export const NAMED_ANNUAL_POOL: readonly PlantCrop[] = PLANT_CROPS.filter(hasNamed)

export const FRUIT_ANNUAL_POOL: readonly PlantCrop[] = PLANT_CROPS.filter(c => c !== 'vanilla' && CROPS[c].cls === 'fruit')

export const STARTER_CROP_POOL: readonly PlantCrop[] = STARTER_CROPS

const TREE_POOLS = {
  'plain-trees': { named: false, pool: PLAIN_TREE_POOL },
  'named-trees': { named: true, pool: NAMED_TREE_POOL },
} as const

const ANNUAL_POOLS = {
  'named-annuals': { named: true, pool: NAMED_ANNUAL_POOL },
  'fruit-annuals': { named: false, pool: FRUIT_ANNUAL_POOL },
  'starter-crops': { named: false, pool: STARTER_CROP_POOL },
} as const

function isTreePool(pool: PrizePool): pool is keyof typeof TREE_POOLS {
  return pool === 'plain-trees' || pool === 'named-trees'
}

function takeAt(pool: PrizePool, i: number, count: number | 'cash', reward: number): Prize {
  if (isTreePool(pool)) {
    const p = TREE_POOLS[pool]
    return { kind: 'tree-seed', tree: p.pool[i], named: p.named, count: count === 'cash' ? 1 : count }
  }
  const p = ANNUAL_POOLS[pool]
  const crop = p.pool[i]
  return { kind: 'seeds', crop, named: p.named, count: count === 'cash' ? Math.ceil(reward / CROPS[crop].seed) : count }
}

function takePool(pool: PrizePool, u: number, count: number | 'cash', reward: number): Prize {
  return takeAt(pool, Math.floor(u * poolSize(pool)), count, reward)
}

const PRIZE_K: readonly number[] = [30, 31, 33, 34, 35, 36]

function prizeSlots(t: ContractTuning, stream: Spatial, day: number): readonly number[] {
  return PRIZE_K.slice(0, t.prizeSlots).reduce<{ left: readonly number[]; picked: readonly number[] }>(
    ({ left, picked }, k) => {
      const i = Math.floor(stream.at(day, 0, k) * left.length)
      return { left: left.filter((_, j) => j !== i), picked: [...picked, left[i]] }
    },
    { left: Array.from({ length: CONTRACT_OFFERS }, (_, i) => i), picked: [] },
  ).picked
}

export const PRIZE_TOOLS: readonly PrizeTool[] = ['rotary-shovel', 'diamond-pickaxe', 'electric-chainsaw']

export function prizeTool(tool: PrizeTool): Item {
  if (tool === 'rotary-shovel') return makeShovel(tool)
  if (tool === 'diamond-pickaxe') return makePickaxe(tool)
  return makeAxe(tool)
}

function poolSize(pool: PrizePool): number {
  return isTreePool(pool) ? TREE_POOLS[pool].pool.length : ANNUAL_POOLS[pool].pool.length
}

function choices(cell: PrizeTemplate): number {
  if (cell.kind === 'tool') return PRIZE_TOOLS.length
  if (cell.kind === 'pool' || cell.kind === 'from-cash') return poolSize(cell.pool)
  if (cell.kind === 'pool-or-vanilla') return poolSize(cell.pool) + 1
  if (cell.kind === 'trees') return cell.trees.length
  return 1
}

function prizeFrom(cell: PrizeTemplate, u: number, reward: number): Prize {
  if (cell.kind === 'tool') return { kind: 'tool', tool: PRIZE_TOOLS[Math.floor(u * PRIZE_TOOLS.length)] }
  if (cell.kind === 'pool') return takePool(cell.pool, u, cell.count, reward)
  if (cell.kind === 'from-cash') return takePool(cell.pool, u, 'cash', reward)
  if (cell.kind === 'pool-or-vanilla') {
    const n = poolSize(cell.pool)
    const i = Math.floor(u * (n + 1))
    if (i === n) return { kind: 'seeds', crop: 'vanilla', named: false, count: cell.vanilla }
    return takeAt(cell.pool, i, cell.count, reward)
  }
  if (cell.kind === 'trees') {
    return { kind: 'tree-seed', tree: cell.trees[Math.floor(u * cell.trees.length)], named: false, count: 1 }
  }
  if (cell.kind === 'tree-seed') return { kind: 'tree-seed', tree: cell.tree, named: false, count: 1 }
  return cell
}

function prizeFor(t: ContractTuning, stream: Spatial, day: number, o: ContractOffer): Prize {
  const band = prizeBandOf(t.prizeBandMin, o.difficulty)
  const cell = COMPANY_PRIZES[o.company][band]
  const u = stream.at(day, o.slot, 32)
  const hive = t.beehivePrize && o.company === BEEHIVE_PRIZE.company && BEEHIVE_PRIZE.bands.includes(band)
  if (!hive) return prizeFrom(cell, u, o.reward)
  const n = choices(cell)
  return u * (n + 1) >= n ? { kind: 'beehive' } : prizeFrom(cell, (u * (n + 1)) / n, o.reward)
}

const CEO_K = 37

function prizeOf(t: ContractTuning, stream: Spatial, day: number, ceo: boolean, o: ContractOffer): Prize {
  if (ceo && stream.at(day, o.slot, CEO_K) < o.difficulty / t.ceoOdds) return { kind: 'ceo' }
  return prizeFor(t, stream, day, o)
}

function withPrizes(
  t: ContractTuning,
  stream: Spatial,
  day: number,
  ceo: boolean,
  offers: readonly ContractOffer[],
): readonly ContractOffer[] {
  const picked = prizeSlots(t, stream, day)
  return offers.map((o, i) => (picked.includes(i) ? { ...o, prize: prizeOf(t, stream, day, ceo, o) } : o))
}

export function rollBoard(
  rng: Rng,
  day: number,
  slots: number,
  rep: number,
  ceo: boolean,
  penaltyRate: number,
  t: ContractTuning,
): readonly ContractOffer[] {
  const stream = rng.stream('contract')
  const firms = shuffled(stream, day, slots)
  const base = Array.from({ length: slots }, (_, slot) =>
    offerAt(t, stream, day, slot, slotD(t, stream, day, slot, rep), firms[slot], penaltyRate),
  )
  return withPrizes(t, stream, day, ceo, base)
}

export function rollBoardAtD(rng: Rng, D: number, slots: number, penaltyRate: number, t: ContractTuning): readonly ContractOffer[] {
  const stream = rng.stream('contract')
  const firms = shuffled(stream, D, slots)
  const base = Array.from({ length: slots }, (_, slot) => offerAt(t, stream, D, slot, D, firms[slot], penaltyRate))
  return withPrizes(t, stream, D, false, base)
}

export function namedOfItem(item: Delivered): boolean {
  return (item.kind === 'fruit' || item.kind === 'jam' || item.kind === 'spirit' || item.kind === 'cask') && item.named
}

export function meets(need: Need, item: Delivered): boolean {
  return (
    (item.kind === 'honey' || item.kind === 'egg' || item.quality >= need.quality) &&
    ((item.kind !== 'fruit' && item.kind !== 'egg') || item.freshness >= need.freshness) &&
    (need.variety.kind === 'any' || namedOfItem(item))
  )
}

export function Accepts(d: Demand, good: StallGoodId, item: Delivered): boolean {
  if (!meets(d.need, item)) return false
  if (d.kind === 'plain') return good === d.good
  if (d.group === 'jam') return (JAM_IDS as readonly string[]).includes(good)
  return (SPIRIT_KINDS as readonly string[]).includes(good)
}

export function missPenalty(a: Active): number {
  const need = a.bins.reduce((n, b) => n + b.demand.amount, 0)
  const filled = a.bins.reduce((n, b) => n + b.filled, 0)
  const frac = 1 - filled / need
  const m = frac < PENALTY_FLOOR ? PENALTY_FLOOR : frac
  return Math.round(a.offer.penalty * m)
}

export function cancelFee(a: Active, nowDay: number, cancelMin: number): number {
  const elapsed = nowDay - (a.dueDay - a.offer.days)
  const t = elapsed / a.offer.days
  const u = t < 0 ? 0 : t > 1 ? 1 : t
  return Math.round((1 - u) * cancelMin * a.offer.clean + u * missPenalty(a))
}

export function needOf(a: Active): number {
  return a.bins.reduce((n, b) => n + b.demand.amount, 0)
}

export function filledOf(a: Active): number {
  return a.bins.reduce((n, b) => n + b.filled, 0)
}

export function emptyBook(): CompanyBook {
  return {
    'whole-cart': { done: 0, missed: 0 },
    'trade-jo': { done: 0, missed: 0 },
    'halbert-eijn': { done: 0, missed: 0 },
    'little-lid': { done: 0, missed: 0 },
    mercanova: { done: 0, missed: 0 },
    intercrop: { done: 0, missed: 0 },
  }
}

export function emptyContracts(): Contracts {
  return { active: [], takenToday: [], history: [], book: emptyBook(), rep: 0, repDay: 0, ceoDay: false, expertDay: [] }
}

export function startContracts(w: World): void {
  w.contracts.rep = REP_START
  w.contracts.repDay = REP_START
}

export function addRep(w: World, n: number): number {
  const was = w.contracts.rep
  const next = was + n
  w.contracts.rep = next < 0 ? 0 : next > REP_MAX ? REP_MAX : next
  return w.contracts.rep - was
}

function dropActive(w: World, a: Active): void {
  w.contracts.active = w.contracts.active.filter(x => x.offer.id !== a.offer.id)
}

function pushHistory(w: World, e: HistoryEntry): void {
  w.contracts.history.push(e)
  if (w.contracts.history.length > CONTRACT_HISTORY_MAX) w.contracts.history.shift()
  w.tally.contracts.push(e)
}

function addN(map: Map<StallGoodId, number>, good: StallGoodId, n: number): void {
  const cur = map.get(good)
  map.set(good, cur === undefined ? n : cur + n)
}

function dumpFilled(w: World, a: Active): number {
  const plainAdd = new Map<StallGoodId, number>()
  const infAdd = new Map<StallGoodId, number>()
  const unitOf = new Map<StallGoodId, number>()
  a.bins.forEach(bin => {
    if (bin.filled <= 0) return
    const good = demandGood(bin.demand)
    const unit = cleanUnit(bin.demand)
    unitOf.set(good, unit)
    const infN = bin.infusedFilled
    const plainN = bin.filled - infN
    if (plainN > 0) addN(plainAdd, good, plainN)
    if (infN > 0) addN(infAdd, good, infN)
  })
  const goods = new Set<StallGoodId>([...plainAdd.keys(), ...infAdd.keys()])
  const kind = w.weather(w.clock.day)
  let sold = 0
  goods.forEach(good => {
    const p = plainAdd.get(good)
    const i = infAdd.get(good)
    const plainN = p === undefined ? 0 : p
    const infN = i === undefined ? 0 : i
    const unit = unitOf.get(good)
    if (unit === undefined) return
    const sat = w.stall[good].sat
    const cap = impactOf(good, false)
    const wx = isCropStall(good) && (kind === 'flood' || kind === 'drought') ? WEATHER_FRUIT_IMPACT : 0
    const sale = saleUnits(sat, plainN, stepOf(good), cap, unit, wx)
    sold += sale.paid + infN * unit * mul(sat, cap, wx)
    w.stall[good].sat = sale.after
  })
  return sold
}

function payPrize(w: World, prize: Exclude<Prize, { kind: 'cash' }>, cash: number): void {
  if (prize.kind === 'ceo') {
    w.ceo = 'received'
    return
  }
  if (prize.kind === 'skill-points') {
    w.grantPoints(prize.n)
    return
  }
  if (prize.kind === 'expansion-slot') {
    w.prizeSlots += 1
    return
  }
  if (prize.kind === 'freezer') {
    w.prizeFreezers += 1
    return
  }
  if (prize.kind === 'beehive') {
    w.prizeHives += 1
    return
  }
  if (prize.kind === 'seeds') {
    w.putSilo(prize.crop, prize.named, boughtSeedQuality(w, prize.crop), prize.count)
    return
  }
  if (prize.kind === 'fertilizer') {
    const bags = Math.max(1, Math.round(cash / SKUS['buy-fertilizer'].price))
    w.putAdditive('fertilizer', bags * FERT_BAG_LITERS)
    return
  }
  if (prize.kind === 'tree-seed') {
    Array.from({ length: prize.count }, (): Item => ({ kind: 'tree-seed', tree: prize.tree, named: prize.named, quality: 0 })).forEach(
      item => post(w, item),
    )
    return
  }
  post(w, prizeTool(prize.tool))
}

export function post(w: World, item: Item): void {
  const free = w.postbox.slots.findIndex(s => s.kind === 'empty')
  if (free < 0) {
    w.drops.push({ at: { ...DOOR }, item })
    return
  }
  w.postbox.slots[free] = { kind: 'hold', item }
}

function resolveDone(w: World, a: Active): void {
  const prize = a.offer.prize
  const paidN = prize.kind === 'cash' ? a.offer.reward * (1 + 0.03 * w.skillTier('industrial')) : 0
  if (prize.kind === 'cash') w.money += paidN
  else payPrize(w, prize, a.offer.reward)
  w.contracts.book[a.offer.company].done += 1
  const need = a.bins.reduce((n, b) => n + b.demand.amount, 0)
  const infused = a.bins.reduce((n, b) => n + b.infusedFilled, 0)
  const rep = addRep(w, REP_DONE[a.offer.stars] * (1 + 0.25 * infused / need))
  dropActive(w, a)
  pushHistory(w, {
    id: a.offer.id,
    company: a.offer.company,
    stars: a.offer.stars,
    day: w.clock.day,
    rep,
    lines: a.offer.lines,
    outcome: { kind: 'done', paid: paidN, prize },
  })
  w.ping()
}

function resolveMiss(w: World, a: Active): void {
  const sold = dumpFilled(w, a)
  const penalty = missPenalty(a)
  w.money += sold - penalty
  w.contracts.book[a.offer.company].missed += 1
  const rep = addRep(w, -w.hard.repLost[a.offer.stars])
  dropActive(w, a)
  pushHistory(w, {
    id: a.offer.id,
    company: a.offer.company,
    stars: a.offer.stars,
    day: w.clock.day,
    rep,
    lines: a.offer.lines,
    outcome: { kind: 'missed', sold, penalty },
  })
  w.cue({ kind: 'contract-missed' })
  w.ping()
}

export function finishFull(w: World): void {
  w.contracts.active
    .filter(a => a.bins.every(b => b.filled === b.demand.amount))
    .slice()
    .forEach(a => resolveDone(w, a))
}

export function tickContracts(w: World, after: number): void {
  w.contracts.active
    .filter(a => after >= a.dueDay)
    .slice()
    .forEach(a => {
      if (a.bins.every(b => b.filled === b.demand.amount)) resolveDone(w, a)
      else resolveMiss(w, a)
    })
}

export function acceptContractBody(w: World, c: ContractId): void {
  if (!w.done.has('unlock-contracts')) return
  if (w.contracts.active.length >= w.contractCap()) return
  if (w.contracts.takenToday.includes(c)) return
  const offer = rollBoard(
    w.rng,
    w.clock.day,
    w.contractSlots(),
    w.contracts.repDay,
    w.contracts.ceoDay,
    w.hard.penaltyRate,
    tuningOf(w.flags, w.contracts.expertDay),
  ).find(o => o.id === c)
  if (offer === undefined) return
  const bins: Bins =
    offer.lines.length === 1
      ? [{ demand: offer.lines[0], filled: 0, infusedFilled: 0 }]
      : [
          { demand: offer.lines[0], filled: 0, infusedFilled: 0 },
          { demand: offer.lines[1], filled: 0, infusedFilled: 0 },
        ]
  w.contracts.active.push({ offer, dueDay: w.nowDay() + offer.days, bins })
  w.contracts.takenToday.push(c)
  w.ping()
}

export function cancelContractBody(w: World, c: ContractId): void {
  const a = w.contracts.active.find(x => x.offer.id === c)
  if (a === undefined) return
  const sold = dumpFilled(w, a)
  const fee = cancelFee(a, w.nowDay(), w.hard.cancelMin)
  w.money += sold - fee
  const rep = addRep(w, -w.hard.repLost[a.offer.stars])
  dropActive(w, a)
  pushHistory(w, {
    id: a.offer.id,
    company: a.offer.company,
    stars: a.offer.stars,
    day: w.clock.day,
    rep,
    lines: a.offer.lines,
    outcome: { kind: 'cancelled', sold, fee },
  })
  w.ping()
}

export function reorderContractBody(w: World, c: ContractId, d: 1 | -1): void {
  const i = w.contracts.active.findIndex(x => x.offer.id === c)
  if (i < 0) return
  const j = i + d
  if (j < 0 || j >= w.contracts.active.length) return
  const cur = w.contracts.active[i]
  w.contracts.active[i] = w.contracts.active[j]
  w.contracts.active[j] = cur
  w.ping()
}
