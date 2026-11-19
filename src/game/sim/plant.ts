import { HAPPY_START } from '../defs/crops.ts'
import type { PlantCrop } from './ids.ts'
import { statsOf, type Modifier, type Stats } from './modifiers.ts'

export type Doom = 'wilt' | 'drown' | 'starve'

export class Plant {
  maturity = 0
  freshness = 1
  happiness = HAPPY_START
  tended = false
  boost = 0
  boosted = false

  readonly crop: PlantCrop
  named: boolean
  quality: number

  constructor(crop: PlantCrop, named: boolean, quality: number) {
    this.crop = crop
    this.named = named
    this.quality = quality
  }

  stats(mods: readonly Modifier[]): Stats {
    return statsOf(this.crop, this.named, this.quality, mods)
  }

  stage(kind: 'growing' | 'ripe' | 'dead'): 'sprout' | 'grow' | 'ripe' | 'dead' {
    if (kind === 'dead') return 'dead'
    if (kind === 'ripe') return 'ripe'
    if (this.maturity < 0.33) return 'sprout'
    return 'grow'
  }
}

export const GRASS_VARIANTS = 6
export type GrassVariant = 0 | 1 | 2 | 3 | 4 | 5

export class Turf {
  maturity = 0

  readonly variant: GrassVariant

  constructor(variant: GrassVariant) {
    this.variant = variant
  }

  stage(): 'sprout' | 'grow' {
    return this.maturity < 0.5 ? 'sprout' : 'grow'
  }
}

export type WeedAge = { kind: 'growing' } | { kind: 'ready'; day: number }

export const WEED_VARIANTS = 3
export type WeedVariant = 0 | 1 | 2

export class Weed {
  maturity = 0
  spread = false
  readyAt: WeedAge = { kind: 'growing' }

  readonly variant: WeedVariant

  constructor(variant: WeedVariant) {
    this.variant = variant
  }

  stage(): 'sprout' | 'grow' {
    return this.maturity < 0.4 ? 'sprout' : 'grow'
  }
}
