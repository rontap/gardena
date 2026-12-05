import type { PrizeTool } from '../sim/feature-contracts/market.h.ts'
import type { ResearchId } from '../sim/ids.ts'

export type TokenGoodId = 'freezer-large' | 'warehouse' | 'beehive' | 'necronomicon' | PrizeTool | 'expansion' | 'vanilla' | 'truffle'

export const TOKEN_GOOD_IDS: readonly TokenGoodId[] = [
  'freezer-large',
  'warehouse',
  'beehive',
  'necronomicon',
  'rotary-shovel',
  'diamond-pickaxe',
  'electric-chainsaw',
  'expansion',
  'vanilla',
  'truffle',
]

export const TOKEN_PRICE: { readonly [K in TokenGoodId]: number } = {
  'freezer-large': 1,
  warehouse: 3,
  beehive: 2,
  necronomicon: 6,
  'rotary-shovel': 2,
  'diamond-pickaxe': 2,
  'electric-chainsaw': 2,
  expansion: 2,
  vanilla: 1,
  truffle: 1,
}

export const TOKEN_MONEY: { readonly [K in TokenGoodId]: number } = {
  'freezer-large': 0,
  warehouse: 80,
  beehive: 20,
  necronomicon: 66,
  'rotary-shovel': 0,
  'diamond-pickaxe': 0,
  'electric-chainsaw': 0,
  expansion: 0,
  vanilla: 0,
  truffle: 0,
}

export const TOKEN_UNLOCK: { readonly [K in TokenGoodId]: 'start' | ResearchId } = {
  'freezer-large': 'unlock-preservatives',
  warehouse: 'unlock-silos',
  beehive: 'start',
  necronomicon: 'start',
  'rotary-shovel': 'unlock-hardened-tools',
  'diamond-pickaxe': 'unlock-hardened-tools',
  'electric-chainsaw': 'unlock-hardened-tools',
  expansion: 'eminent-domain',
  vanilla: 'unlock-infusion',
  truffle: 'start',
}

export const TOKEN_VANILLA_SEEDS = 3

export const TOKEN_TRUFFLES = 1
