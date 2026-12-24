import type { TileId } from '../sim/ids.ts'
import type { Ground } from '../sim/plot.ts'

export const WALK_GROUND: { readonly [K in Ground | 'infertile' | 'tilled' | 'grass']: number } = {
  soft: 1,
  hard: 0.85,
  'very-hard': 0.75,
  infertile: 1,
  tilled: 0.85,
  grass: 0.9,
}

export const WALK_PAVING: { readonly [K in TileId]: number } = {
  cobble: 1.25,
  rustic: 1.25,
  asphalt: 1.35,
  brick: 1.35,
  paved: 1.35,
}

export const WALK_BUILDING = 0.75
export const WALK_POND = 0.15
export const BOOTS_STEP = 0.1
export const RUN = 1.33
export const JUMP_S = 0.55

export const BODY = 0.25
export const REACH = 2.5
