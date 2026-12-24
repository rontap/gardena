import { describe, expect, test } from 'vitest'
import { JAM_IN, SUGAR_SHOP } from '../defs/items.ts'
import { BODY } from '../defs/walk.ts'
import type { Coord } from './building.ts'
import { turnPlace } from './feature-place/place.ts'
import { dump, parse } from './feature-save/save.ts'
import type { SkuId } from './ids.ts'
import { statsOf } from './modifiers.ts'
import { bare } from './plot.ts'
import { BIG_TICK } from './soil.ts'
import { turnAt, type Turn } from './stand.ts'
import { headingOf } from './walk.ts'
import { DT_MAX, World } from './world.ts'

const AT = { col: 10, row: 16 }
const WEST = headingOf(-1, 0)

function field(): World {
  const w = new World(1)
  for (let row = 12; row < 22; row++) for (let col = 4; col < 20; col++) w.setCell({ col, row }, bare('soft', 0))
  w.drops.length = 0
  w.unlockAll()
  w.money = 1e6
  w.setView('first')
  return w
}

function put(w: World, id: SkuId, at: Coord, steps: readonly Turn[]): void {
  w.buy(id)
  steps.forEach(by => turnPlace(w, by))
  w.act.actor.x = at.col + 0.5
  w.act.actor.y = at.row + 2
  expect(w.click(at)).toBe('placed')
}

function stopFrom(w: World): number {
  const { actor } = w.seats[0]
  actor.x = AT.col + 2
  actor.y = AT.row + 0.5
  w.stride({ gait: 'walk', dir: WEST })
  for (let i = 0; i < 20; i++) w.tick(DT_MAX)
  w.stride('none')
  return actor.x
}

describe('first.turn', () => {
  test('first.turn - turned buildings save and load with their turn, and one built where a turned one was demolished stands unturned', () => {
    const w = field()
    put(w, 'buy-jam', AT, [3])
    put(w, 'buy-still', { col: 14, row: 16 }, [1])
    const loaded = parse(JSON.stringify(dump(w)))
    if (!loaded.ok) throw new Error(loaded.reason)
    expect([turnAt(loaded.world, AT), turnAt(loaded.world, { col: 14, row: 16 })]).toEqual([3, 2])
    w.armDelete()
    w.click(AT)
    put(w, 'buy-jam', AT, [])
    expect(turnAt(w, AT)).toBe(0)
  })

  test('first.turn - a Freezer turned a quarter stops the gardener at its turned side', () => {
    const plain = field()
    put(plain, 'buy-freezer', AT, [])
    expect(stopFrom(plain)).toBeCloseTo(AT.col + 23 / 24 + BODY, 3)
    const turned = field()
    put(turned, 'buy-freezer', AT, [1])
    expect(stopFrom(turned)).toBeCloseTo(AT.col + 20 / 24 + BODY, 3)
  })

  test('first.turn - a Jam machine turned half way round still takes fruit and sugar from the chest on its left', () => {
    const w = field()
    const left = { col: AT.col - 1, row: AT.row }
    put(w, 'buy-chest', left, [])
    put(w, 'buy-jam', AT, [1, 1])
    const chest = w.cell(left)
    const jam = w.cell(AT)
    if (chest.kind !== 'chest' || jam.kind !== 'jam') throw new Error('site')
    const unitSale = statsOf('apricot', false, 0, []).sale
    chest.slots[0] = { kind: 'hold', item: { kind: 'fruit', crop: 'apricot', named: false, quality: 0, count: JAM_IN, unitSale, freshness: 1, cut: false } }
    chest.slots[1] = { kind: 'hold', item: { kind: 'sugar', liters: 10, capacityLiters: 10, unitSale: SUGAR_SHOP, quality: 0 } }
    for (let i = 0; i < BIG_TICK * 16; i++) w.tick(DT_MAX)
    expect([turnAt(w, AT), jam.crop]).toEqual([2, 'apricot'])
  })
})
