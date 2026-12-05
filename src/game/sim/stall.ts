import { m } from '../../paraglide/messages.js'
import { CROPS, cropVariety } from '../defs/crops.ts'
import { NAMED_KEYS, namedKey, type NamedKey } from '../defs/varieties.ts'
import { YARD, type Coord } from './building.ts'
import { caskName, jamJarName, SPIRIT_NAME } from './item.ts'
import {
  CASK_IDS,
  JAM_IDS,
  PLANT_CROPS,
  SPIRIT_KINDS,
  TREE_IDS,
  type GrownCrop,
  type JamCrop,
  type StallGoodId,
} from './ids.ts'
import type { InfusedKey } from './feature-contracts/market.h.ts'
import type { Modifier } from './modifiers.ts'
import type { Rng } from './rng.ts'

export const STALL_IDS: StallGoodId[] = [
  ...PLANT_CROPS,
  ...TREE_IDS,
  'sugar',
  ...SPIRIT_KINDS,
  ...CASK_IDS,
  ...JAM_IDS,
  'oil',
  'flour',
  'bread',
  'honey',
  'ground-coffee',
  'soy-sauce',
  'egg',
]

export const INFUSED_KEYS: readonly InfusedKey[] = ['plain', 'infused']

export function infusedKey(infused: boolean): InfusedKey {
  return infused ? 'infused' : 'plain'
}

export function isCropStall(id: StallGoodId): id is GrownCrop {
  return (PLANT_CROPS as readonly string[]).includes(id) || (TREE_IDS as readonly string[]).includes(id)
}

export function isBakedStall(id: StallGoodId): boolean {
  return id === 'sugar' || id === 'flour' || id === 'bread' || id === 'ground-coffee' || id === 'soy-sauce'
}

export function isInfusedStall(id: StallGoodId): boolean {
  return id === 'oil' || id.startsWith('jam-') || isSpiritStall(id)
}

export function isSpiritStall(id: StallGoodId): boolean {
  return (SPIRIT_KINDS as readonly string[]).includes(id) || (CASK_IDS as readonly string[]).includes(id)
}

export function stallGoodName(id: StallGoodId, named: boolean): string {
  if (id === 'sugar') return m.names_item_sugar()
  if (id === 'wine' || id === 'cider') return caskName(id, named)
  if (id === 'oil') return m.names_item_oil()
  if (id === 'flour') return m.names_item_flour()
  if (id === 'bread') return m.names_item_bread()
  if (id === 'honey') return m.names_item_honey()
  if (id === 'ground-coffee') return m.names_item_ground_coffee()
  if (id === 'soy-sauce') return m.names_item_soy_sauce()
  if (id === 'egg') return m.names_item_egg()
  if (id === 'vodka' || id === 'beer' || id === 'brandy' || id === 'mixed') return SPIRIT_NAME[id]()
  if (id.startsWith('jam-')) return jamJarName(id.slice(4) as JamCrop, named)
  if (!isCropStall(id)) throw new Error(`stallGoodName: ${id}`)
  return cropVariety(id, named)
}

export type InfusedBins = { [K in InfusedKey]: number }

export function goodIx(id: StallGoodId): number {
  return STALL_IDS.indexOf(id)
}

function saleMul(id: GrownCrop, mods: readonly Modifier[]): number {
  return mods.filter(m => m.crop === undefined || m.crop === id).reduce((a, m) => a * m.saleMul, 1)
}

export function stallX(id: StallGoodId, mods: readonly Modifier[]): number {
  if (!isCropStall(id)) return 1
  return CROPS[id].sale * saleMul(id, mods)
}

function emptyBins(): { [K in NamedKey]: InfusedBins } {
  return { plain: { plain: 0, infused: 0 }, named: { plain: 0, infused: 0 } }
}

export class StallGood {
  readonly id: StallGoodId
  sat: number
  readonly stock: { [K in NamedKey]: InfusedBins }
  readonly worth: { [K in NamedKey]: InfusedBins }

  constructor(id: StallGoodId) {
    this.id = id
    this.sat = 0
    this.stock = emptyBins()
    this.worth = emptyBins()
  }

  take(named: boolean, count: number, unitWorth: number): void {
    this.stock[namedKey(named)].plain += count
    this.worth[namedKey(named)].plain += count * unitWorth
  }

  takeSugar(liters: number, unitSale: number): void {
    this.stock.plain.plain += liters
    this.worth.plain.plain += liters * unitSale
  }

  takeBaked(count: number, unitSale: number): void {
    this.stock.plain.plain += count
    this.worth.plain.plain += count * unitSale
  }

  takeSpirit(named: boolean, count: number, unitSale: number, infused: boolean): void {
    const k = infusedKey(infused)
    this.stock[namedKey(named)][k] += count
    this.worth[namedKey(named)][k] += count * unitSale
  }
}

export function binCount(g: StallGood): number {
  return NAMED_KEYS.reduce((n, k) => n + g.stock[k].plain + g.stock[k].infused, 0)
}

export type StallMap = { [K in StallGoodId]: StallGood }

export function makeStall(id: StallGoodId): StallGood {
  return new StallGood(id)
}

export function crateCells(rng: Rng, stall: StallMap): { id: StallGoodId; at: Coord }[] {
  const used = new Set<string>()
  const out: { id: StallGoodId; at: Coord }[] = []
  STALL_IDS.forEach(id => {
    const g = stall[id]
    const n = binCount(g)
    if (n <= 0) return
    const start = Math.floor(rng.stream('gen').at(5, goodIx(id)) * YARD.length)
    const at = YARD.map((_, i) => YARD[(start + i) % YARD.length]).find(c => !used.has(`${c.col},${c.row}`))
    if (at === undefined) return
    used.add(`${at.col},${at.row}`)
    out.push({ id, at })
  })
  return out
}
