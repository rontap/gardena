import { m } from '../../paraglide/messages.js'
import type { CompanyId, PrizeBand, PrizeBandMin, PrizeTemplate } from '../sim/feature-contracts/market.h.ts'

export type Company = {
  id: CompanyId
  name: string
  riff: string
  region: 'US' | 'NL' | 'DE' | 'ES' | 'HU'
}

export const COMPANY_IDS: readonly CompanyId[] = [
  'whole-cart',
  'trade-jo',
  'halbert-eijn',
  'little-lid',
  'mercanova',
  'intercrop',
]

export const COMPANIES: { readonly [K in CompanyId]: Company } = {
  'whole-cart': { id: 'whole-cart', name: m.names_company_whole_cart(), riff: 'Walmart', region: 'US' },
  'trade-jo': { id: 'trade-jo', name: m.names_company_trade_jo(), riff: "Trader Joe's", region: 'US' },
  'halbert-eijn': { id: 'halbert-eijn', name: m.names_company_halbert_eijn(), riff: 'Albert Heijn', region: 'NL' },
  'little-lid': { id: 'little-lid', name: m.names_company_little_lid(), riff: 'Lidl', region: 'DE' },
  mercanova: { id: 'mercanova', name: m.names_company_mercanova(), riff: 'Mercadona', region: 'ES' },
  intercrop: { id: 'intercrop', name: m.names_company_intercrop(), riff: 'Interspar HU', region: 'HU' },
}

export const PRIZE_BAND_MIN: PrizeBandMin = [0, 8, 20, 30]

export function prizeBandOf(min: PrizeBandMin, difficulty: number): PrizeBand {
  if (difficulty >= min[3]) return 3
  if (difficulty >= min[2]) return 2
  if (difficulty >= min[1]) return 1
  return 0
}

type PrizeRow = readonly [PrizeTemplate, PrizeTemplate, PrizeTemplate, PrizeTemplate]

const TREE_ROW: PrizeRow = [
  { kind: 'trees', trees: ['cherry', 'apple'], named: false },
  { kind: 'trees', trees: ['apricot', 'cherry', 'apple'], named: false },
  { kind: 'trees', trees: ['apricot', 'cherry', 'apple'], named: true },
  { kind: 'pool', pool: 'named-trees', count: 1 },
]

const SKILL_ROW: PrizeRow = [
  { kind: 'trees', trees: ['apple'], named: false },
  { kind: 'pool', pool: 'plain-trees', count: 1 },
  { kind: 'skill-points', n: 1 },
  { kind: 'skill-points', n: 1 },
]

const SEED_ROW: PrizeRow = [
  { kind: 'from-cash', pool: 'fruit-annuals' },
  { kind: 'pool', pool: 'named-annuals', count: 1 },
  { kind: 'tokens', n: 1 },
  { kind: 'tokens', n: 2 },
]

export const COMPANY_PRIZES: { readonly [K in CompanyId]: PrizeRow } = {
  'whole-cart': TREE_ROW,
  'little-lid': TREE_ROW,
  'trade-jo': SKILL_ROW,
  mercanova: SKILL_ROW,
  'halbert-eijn': SEED_ROW,
  intercrop: SEED_ROW,
}
