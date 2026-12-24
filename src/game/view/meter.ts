import { CROPS, tolerance } from '../defs/crops.ts'
import { craftState, type CraftCell, type MachineId } from '../sim/feature-machines/recipe.ts'
import type { Cell } from '../sim/plot.ts'
import { fertBand, waterBand } from '../sim/soil.ts'

export const INK = 0x1c1710
export const TONE = { good: 0x2fd15a, mid: 0xd4a017, bad: 0xe23b2e } as const

const FRESH = 0.8

export const METERED: readonly MachineId[] = ['mill', 'jam', 'still', 'grinder', 'compost-box', 'furnace', 'infuser']

export type Meter = { show: false } | { show: true; t: number }

export type Bar = { line: 'water' | 'fertilizer'; tone: 'bad' | 'mid'; part: number }

const water = (tone: Bar['tone'], part: number): Bar => ({ line: 'water', tone, part })
const fertilizer = (tone: Bar['tone'], part: number): Bar => ({ line: 'fertilizer', tone, part })
const TONE_OF = { red: 'bad', orange: 'mid' } as const

export function meterOf(cell: CraftCell, mul: number, haste: number): Meter {
  if (!METERED.some(id => id === cell.kind)) return { show: false }
  const craft = craftState(cell, mul, haste)
  if (craft.kind !== 'working') return { show: false }
  return { show: true, t: craft.progress }
}

export function barsOf(cell: Cell): Bar[] {
  if (cell.kind === 'ripe') return cell.plant.freshness < FRESH ? [water('bad', cell.plant.freshness)] : []
  if (cell.kind !== 'growing' && cell.kind !== 'tree') return []
  const { soil } = cell
  const { crop, named } = cell.kind === 'tree' ? { crop: cell.species, named: cell.named } : cell.plant
  const { waterTolerance, waterMidMul, fertTolerance } = CROPS[crop]
  const wet = waterBand(soil.water, tolerance(waterTolerance, named), soil.mid(waterMidMul))
  const fed = fertBand(soil.fertilizer, tolerance(fertTolerance, named), soil.fertMax)
  return [
    ...(wet === 'green' ? [] : [water(TONE_OF[wet], soil.water / soil.waterMax)]),
    ...(fed === 'green' ? [] : [fertilizer(TONE_OF[fed], soil.fertilizer / soil.fertMax)]),
  ]
}
