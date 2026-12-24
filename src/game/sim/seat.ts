import { STARTER_FRUIT, STARTER_FRUIT_N, STARTER_TREE_GRAFTS, STARTER_VARIETY_PACKS } from '../defs/varieties.ts'
import { CROPS } from '../defs/crops.ts'
import { JAM_SALE } from '../defs/items.ts'
import { TREE_IDS, type AnnualId } from './ids.ts'
import { Actor } from './actor.ts'
import { DOOR } from './building.ts'
import { makeShovel, type Hand, type Item, type Slot } from './item.ts'
import { statsOf } from './modifiers.ts'
import type { PlayerId, Presence, Seat, SeatId } from './world.h.ts'

const INV = 16

export const STARTER_SEEDS: readonly { crop: AnnualId; named: boolean; quality: number; count: number }[] = [
  { crop: 'carrot', named: false, quality: 0, count: 7 },
  { crop: 'tomato', named: false, quality: 0, count: 2 },
  { crop: 'potato', named: false, quality: 0, count: 2 },
  ...STARTER_VARIETY_PACKS.map(crop => ({ crop, named: true, quality: 0, count: 5 })),
]

function emptyInv(): Slot[] {
  return Array.from({ length: INV }, (): Slot => ({ kind: 'empty' }))
}

export function defaultSeatName(id: SeatId): string {
  return `P${id + 1}`
}

export function dropJobs(s: Seat): void {
  s.queue.length = 0
  s.workLeft = 0
  s.workTotal = 0
  s.filling = false
  s.way = { kind: 'none' }
  s.stride = 'none'
  s.jump = 0
}

function liveSeat(
  id: SeatId,
  playerId: PlayerId,
  name: string,
  actor: Actor,
  hand: Hand,
  inventory: Slot[],
  presence: Presence,
): Seat {
  return {
    id,
    playerId,
    name: name === '' ? defaultSeatName(id) : name,
    actor,
    hand,
    inventory,
    queue: [],
    presence,
    view: 'map',
    napping: false,
    cue: { kind: 'none' },
    place: { kind: 'none' },
    drive: { throttle: 0, steer: 0 },
    stride: 'none',
    jump: 0,
    workLeft: 0,
    workTotal: 0,
    filling: false,
    way: { kind: 'none' },
  }
}

export function joinKit(id: SeatId, playerId: PlayerId, name: string): Seat {
  const x = DOOR.col + 0.5 + id * 0.6
  const y = DOOR.row + 0.5
  return liveSeat(id, playerId, name, new Actor(x, y), { kind: 'hold', item: makeShovel('shovel') }, emptyInv(), 'in')
}

export function treeSuite(): Item[] {
  return [
    ...TREE_IDS.map((tree): Item => ({ kind: 'tree-seed', tree, named: false, quality: 0 })),
    ...STARTER_TREE_GRAFTS.map((crop): Item => ({ kind: 'graft', crop, named: true, quality: 0, count: 1 })),
    ...STARTER_FRUIT.map(
      (crop): Item => ({
        kind: 'fruit',
        crop,
        named: true,
        quality: 0,
        count: STARTER_FRUIT_N,
        unitSale: statsOf(crop, true, 0, []).sale,
        freshness: 1,
        cut: false,
      }),
    ),
  ]
}

export function produceSuite(): Item[] {
  const fruit = (crop: 'carrot' | 'tomato', named: boolean, count: number): Item => ({
    kind: 'fruit',
    crop,
    named,
    quality: 0,
    count,
    unitSale: CROPS[crop].sale,
    freshness: 1,
    cut: false,
  })
  return [
    fruit('carrot', false, 15),
    { kind: 'jam', crop: 'apricot', named: false, quality: 0, count: 10, unitSale: JAM_SALE.apricot, infused: false },
    fruit('tomato', true, 15),
    fruit('tomato', false, 5),
  ]
}

export function soloSeat(playerId: PlayerId, name: string): Seat {
  const x = DOOR.col + 0.5
  const y = DOOR.row + 0.5
  return liveSeat(0, playerId, name, new Actor(x, y), { kind: 'hold', item: makeShovel('shovel') }, emptyInv(), 'in')
}
