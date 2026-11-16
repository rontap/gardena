// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import {
  BARREL_SOY_IN,
  BARREL_SOY_SECONDS,
  FURNACE_CAP,
  FURNACE_ROAST_SECONDS,
  GROUND_COFFEE,
  MILL_COFFEE_IN,
  MILL_COFFEE_WORK,
  MILL_H,
  MILL_W,
  SOY_SAUCE,
} from '../../defs/items.ts'
import { CROPS } from '../../defs/crops.ts'
import { RULES_NORMAL, type FeatureFlag } from '../../defs/rules.ts'
import { qualityMul } from '../../defs/varieties.ts'
import { m } from '../../../paraglide/messages.js'
import { Barrel, Chest, Furnace, Mill, occupiedCells, type Coord } from '../building.ts'
import { BNB_TUNING, CONTRACT_OFF } from '../feature-contracts/market.ts'
import { allSlots, pickShown } from '../feature-vehicles/pick.ts'
import { GROWN_IDS } from '../ids.ts'
import { compostValue, furnaceValue, type Item } from '../item.ts'
import { barrelLook, furnaceLook } from '../prompt.ts'
import { consignUnits } from '../store.ts'
import { DT_MAX, World } from '../world.ts'
import { barrelAccept, barrelNeed, furnaceAccept, furnaceWorking } from './machine.ts'
import { recipesOf, recipesShown, type Recipe } from './recipe.ts'

const AT = { col: 10, row: 24 }
const NONE = new Set<FeatureFlag>()
const BNB = new Set<FeatureFlag>(['DLC_BnB'])

function dlc(): World {
  return new World(1, undefined, RULES_NORMAL, ['DLC_BnB'])
}

function ticks(w: World, seconds: number): void {
  const n = Math.ceil(seconds / DT_MAX) + 1
  for (let i = 0; i < n; i++) w.tick(DT_MAX)
}

function fruit(crop: 'coffee' | 'soybean' | 'carrot', n: number, quality = 0.5): Item {
  return { kind: 'fruit', crop, named: false, quality, count: n, unitSale: CROPS[crop].sale, freshness: 1, cut: false }
}

function putFurnace(w: World, at: Coord): Furnace {
  const f = new Furnace({ shape: 'rect', col: at.col, row: at.row, w: 1, h: 2 })
  w.setCell(at, f)
  w.setCell({ col: at.col, row: at.row + 1 }, f)
  return f
}

function outKind(r: Recipe): string {
  return r.out.kind === 'exact' ? r.out.face.kind : r.out.faces[0].kind
}

describe('machines.furnace-roast', () => {
  test('Coffee fruit does not burn: it sets the Furnace to roast. A roasting Furnace takes up to `FURNACE_CAP` coffee and refuses flour and burnable items; a burning Furnace refuses coffee. Each fruit roasts in `FURNACE_ROAST_SECONDS` into one Roasted coffee beans with its quality, and the Furnace counts as working while it roasts.', () => {
    expect(furnaceValue(fruit('coffee', 3))).toBe(0)
    const w = dlc()
    const f = putFurnace(w, AT)
    expect(furnaceAccept(f, fruit('coffee', FURNACE_CAP + 5))).toBe(FURNACE_CAP)
    f.apply(fruit('coffee', 2, 0.8), 2)
    expect(f.recipe).toBe('roast')
    expect(furnaceAccept(f, { kind: 'flour', quality: 0, count: 1, unitSale: 1 })).toBe(0)
    expect(furnaceAccept(f, { kind: 'wood', count: 1 })).toBe(0)
    expect(furnaceWorking(f)).toBe(true)
    ticks(w, FURNACE_ROAST_SECONDS)
    expect(f.units).toBe(1)
    expect(w.drops.map(d => d.item).filter(i => i.kind === 'roasted-coffee')).toEqual([{ kind: 'roasted-coffee', quality: 0.8, count: 1 }])
    const burning = putFurnace(w, { col: AT.col + 4, row: AT.row })
    burning.apply({ kind: 'wood', count: 1 }, 1)
    expect(furnaceAccept(burning, fruit('coffee', 1))).toBe(0)
  })

  test('Roasted coffee beans do not burn, do not compost and do not sell.', () => {
    const beans: Item = { kind: 'roasted-coffee', quality: 0.5, count: 4 }
    expect(furnaceValue(beans)).toBe(0)
    expect(compostValue(beans)).toBe(0)
    expect(consignUnits(dlc(), beans)).toBe(0)
  })
})

describe('machines.mill-coffee', () => {
  test('`MILL_COFFEE_IN` Roasted coffee beans crush in `MILL_COFFEE_WORK` into one Ground coffee at `GROUND_COFFEE` × `qualityMul`; the Mill is locked to the beans until empty; Ground coffee sells for more than the coffee fruit that made it.', () => {
    const w = dlc()
    const mill = new Mill({ shape: 'rect', col: AT.col, row: AT.row, w: MILL_W, h: MILL_H })
    occupiedCells(mill.base, w.owned).forEach(p => w.setCell(p, mill))
    const beans: Item = { kind: 'roasted-coffee', quality: 0.6, count: MILL_COFFEE_IN }
    expect(mill.accept(beans)).toBe(MILL_COFFEE_IN)
    mill.apply(beans, MILL_COFFEE_IN)
    expect(mill.recipe).toBe('roasted-coffee')
    expect(mill.accept({ kind: 'fruit', crop: 'wheat', named: false, quality: 0, count: 5, unitSale: 1, freshness: 1, cut: false })).toBe(0)
    ticks(w, MILL_COFFEE_WORK)
    expect(mill.units).toBe(0)
    expect(w.drops.map(d => d.item)).toContainEqual({ kind: 'ground-coffee', quality: 0.6, count: 1, unitSale: GROUND_COFFEE * qualityMul(0.6) })
    expect(GROUND_COFFEE).toBeGreaterThan(MILL_COFFEE_IN * CROPS.coffee.sale)
  })
})

describe('machines.barrel-soy', () => {
  test('A Barrel takes up to `BARREL_SOY_IN` soybeans and locks to them.', () => {
    const barrel = new Barrel({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
    expect(barrelNeed('soybean')).toBe(BARREL_SOY_IN)
    expect(barrelAccept(barrel, fruit('soybean', BARREL_SOY_IN + 2))).toMatchObject({ crop: 'soybean', n: BARREL_SOY_IN })
    barrel.crop = 'soybean'
    barrel.feed = [{ named: false, quality: 0, count: 1 }]
    expect(barrelAccept(barrel, { kind: 'fruit', crop: 'grape', named: false, quality: 0, count: 1, unitSale: 1, freshness: 1, cut: false })).toBeUndefined()
  })

  test('At `BARREL_SOY_SECONDS` a full Barrel puts out one Soy sauce at `SOY_SAUCE` × `qualityMul` and empties, with or without `expert-brewer`; Soy sauce sells for more than the soybeans that made it.', () => {
    ;[false, true].forEach(brewer => {
      const w = dlc()
      if (brewer) w.family.owned.set('expert-brewer', 1)
      const barrel = new Barrel({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
      w.setCell(AT, barrel)
      const east = { col: AT.col + 1, row: AT.row }
      const chest = new Chest({ shape: 'rect', col: east.col, row: east.row, w: 1, h: 1 })
      w.setCell(east, chest)
      barrel.crop = 'soybean'
      barrel.feed = [{ named: false, quality: 0.5, count: BARREL_SOY_IN }]
      barrel.age = BARREL_SOY_SECONDS - DT_MAX / 2
      w.tick(DT_MAX)
      expect(barrel.crop).toBe('none')
      expect(chest.slots.flatMap(s => (s.kind === 'hold' ? [s.item] : []))).toEqual([
        { kind: 'soy-sauce', quality: 0.5, count: 1, unitSale: SOY_SAUCE * qualityMul(0.5) },
      ])
    })
    expect(SOY_SAUCE).toBeGreaterThan(BARREL_SOY_IN * CROPS.soybean.sale)
  })
})

describe('market.bnb-products', () => {
  test('Ground coffee and Soy sauce sell at the Market; contracts never ask for them, with or without `DLC_BnB`.', () => {
    const w = dlc()
    expect(consignUnits(w, { kind: 'ground-coffee', quality: 0, count: 2, unitSale: GROUND_COFFEE })).toBe(2)
    expect(consignUnits(w, { kind: 'soy-sauce', quality: 0, count: 3, unitSale: SOY_SAUCE })).toBe(3)
    expect(CONTRACT_OFF).toEqual(expect.arrayContaining(['ground-coffee', 'soy-sauce']))
    expect(BNB_TUNING.goods['ground-coffee'].on).toBe(false)
    expect(BNB_TUNING.goods['soy-sauce'].on).toBe(false)
  })
})

describe('recipes.flag', () => {
  test('The roast, Ground coffee and Soy sauce rows carry `DLC_BnB`: `recipesShown` hides them without the flag and shows them with it. The Furnace burn rows never list coffee.', () => {
    const rows = [...recipesOf('furnace'), ...recipesOf('mill'), ...recipesOf('barrel')]
    expect(rows.filter(r => r.flag === 'DLC_BnB').map(outKind)).toEqual(['roasted-coffee', 'ground-coffee', 'soy-sauce'])
    expect(recipesShown(rows, NONE)).toEqual(rows.filter(r => r.flag === undefined))
    expect(recipesShown(rows, BNB)).toEqual(rows)
    const burn = recipesOf('furnace').filter(r => outKind(r) === 'ash')
    const faces = burn.flatMap(r => r.inputs.flatMap(i => (i.kind === 'one' ? [i.face] : i.faces)))
    expect(faces.some(f => f.kind === 'fruit' && f.crop === 'coffee')).toBe(false)
  })

  test('Every grown crop is a vehicle fruit good. Soybean, Coffee and the three products are vehicle goods only with `DLC_BnB`; Lavender is a base-game good.', () => {
    expect(allSlots('fruit').map(s => s.good)).toEqual([...GROWN_IDS])
    expect(allSlots('produce').map(s => s.good)).toEqual(expect.arrayContaining(['roasted-coffee', 'ground-coffee', 'soy-sauce']))
    ;(['soybean', 'coffee', 'roasted-coffee', 'ground-coffee', 'soy-sauce'] as const).forEach(g => {
      expect(pickShown(g, NONE)).toBe(false)
      expect(pickShown(g, BNB)).toBe(true)
    })
    expect(pickShown('lavender', NONE)).toBe(true)
  })
})

describe('machines.bnb-look', () => {
  test('A roasting Furnace names Roasted coffee beans when it refuses an item. A Barrel names the crops it takes: Soybean only with `DLC_BnB`.', () => {
    const f = new Furnace({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2 })
    f.apply(fruit('coffee', 1), 1)
    expect(furnaceLook(f, { kind: 'hold', item: { kind: 'wood', count: 1 } })).toContain(m.names_item_roasted_coffee())
    const barrel = new Barrel({ shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1 })
    const carrot = { kind: 'hold', item: fruit('carrot', 1) } as const
    expect(barrelLook(barrel, carrot, false, NONE)).not.toContain(m.names_crop_soybean())
    expect(barrelLook(barrel, carrot, false, NONE)).toContain(m.names_crop_grape())
    expect(barrelLook(barrel, carrot, false, BNB)).toContain(m.names_crop_soybean())
  })
})
