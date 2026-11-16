// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import {
  BARREL_CAP,
  BARREL_MATURE,
  COMPOST_LITERS,
  COMPOST_NEED,
  COMPOST_VALUE,
  GRIND_MAX,
  GRIND_MIN,
  JAM_IN,
  JAM_SUGAR,
  KETCHUP_SUGAR,
  MILL_CHILLI_OUT,
  MILL_VANILLA_IN,
  MILL_VANILLA_OUT,
  STILL_CAP,
  STILL_SECONDS,
  STILL_SPRAY_IN,
  STILL_SPRAY_SECONDS,
  STILL_SPRAY_WATER,
  STILL_WATER,
  SUGAR_BAG,
  WEED_SPRAY_BAG,
} from '../../defs/items.ts'
import { ANNUAL_IDS, BARREL_CROPS, JAM_CROPS, MILL_RECIPES, PLANT_CROPS, STILL_CROPS, TREE_IDS, type GrownCrop, type JamCrop, type MillRecipe } from '../ids.ts'
import { namedOptions } from '../../defs/varieties.ts'
import { barrelNeed, jamSugar, millNeed, millWork } from './machine.ts'
import { Barrel, CompostBox, Grinder, JamMachine, Mill, PotStill } from '../building.ts'
import {
  BARREL_PINS,
  GRIND_PINS,
  GRIND_NAMED_PINS,
  GRIND_PLAIN_PINS,
  JAM_PINS,
  MACHINE_IDS,
  MILL_PINS,
  STILL_PINS,
  clockText,
  craftState,
  recipesOf,
  recipesUsing,
} from './recipe.ts'
import type { Ingredient, Recipe } from './recipe.ts'
import { compostValue, faceName, type Face } from '../item.ts'

const BASE = { shape: 'rect', col: 10, row: 12, w: 1, h: 1 } as const

function litersOf(inputs: readonly Ingredient[]): readonly number[] {
  return inputs.flatMap(i => (i.amount.kind === 'liters' ? [i.amount.l] : []))
}

function unitsOf(input: Ingredient): number {
  return input.amount.kind === 'units' ? input.amount.n : -1
}

function millRecipeOf(r: Recipe): MillRecipe | undefined {
  const input = r.inputs[0]
  const face = input.kind === 'one' ? input.face : input.faces[0]
  if (face.kind === 'grass') return 'grass'
  if (face.kind === 'truffle') return 'truffle'
  if (face.kind === 'roasted-coffee') return 'roasted-coffee'
  return face.kind === 'fruit' ? (face.crop as MillRecipe) : undefined
}

describe('recipes.table', () => {
  test('every machine enumerates at least one recipe', () => {
    MACHINE_IDS.forEach(m => expect(recipesOf(m).length).toBeGreaterThan(0))
  })

  test('row counts follow the collapsed products, not the variety count', () => {
    expect(recipesOf('mill').length).toBe(MILL_RECIPES.length)
    expect(recipesOf('jam').length).toBe(7)
    expect(recipesOf('still').length).toBe(STILL_CROPS.length + 3)
    expect(recipesOf('barrel').length).toBe(BARREL_CROPS.length * 2 + 1)
    expect(recipesOf('grinder').length).toBe(2)
    expect(recipesOf('compost-box').length).toBe(9)
    expect(recipesOf('furnace').length).toBe(8)
    expect(recipesOf('infuser').length).toBe(5)
    expect(recipesOf('refuel').length).toBe(4)
  })

  const millRow = (recipe: MillRecipe): Recipe => {
    const row = recipesOf('mill').find(r => millRecipeOf(r) === recipe)
    if (row === undefined) throw new Error(recipe)
    return row
  }

  test('mill inputs equal millNeed for every recipe', () => {
    MILL_RECIPES.forEach(recipe => {
      const r = millRow(recipe)
      expect(unitsOf(r.inputs[0])).toBe(millNeed(recipe))
      expect(r.duration).toEqual({ kind: 'work', seconds: millWork(recipe) })
    })
  })

  test('mill yields sugar in liters and flour in units', () => {
    expect(millRow('sugar-cane').out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: SUGAR_BAG } })
    expect(millRow('wheat').out).toMatchObject({ kind: 'exact', amount: { kind: 'units', n: 1 } })
  })

  test('mill vanilla 1 fruit to 4 vanilla-extract', () => {
    const vanilla = millRow('vanilla')
    expect(unitsOf(vanilla.inputs[0])).toBe(MILL_VANILLA_IN)
    expect(vanilla.out).toMatchObject({
      kind: 'exact',
      face: { kind: 'vanilla-extract', count: MILL_VANILLA_OUT },
      amount: { kind: 'units', n: MILL_VANILLA_OUT },
    })
  })

  test('mill chilli 3 fruit to 2 flakes', () => {
    const chilli = millRow('chilli')
    expect(unitsOf(chilli.inputs[0])).toBe(millNeed('chilli'))
    expect(chilli.out).toMatchObject({
      kind: 'exact',
      face: { kind: 'flakes', count: MILL_CHILLI_OUT },
      amount: { kind: 'units', n: MILL_CHILLI_OUT },
    })
  })

  test('jam has no apple', () => {
    expect(JAM_CROPS).not.toContain('apple')
  })

  test('every still recipe carries water and a full charge: fruit rows `STILL_CAP` with `STILL_WATER` in `STILL_SECONDS`; one Weed spray row, `STILL_SPRAY_IN` Rotten produce with `STILL_SPRAY_WATER` in `STILL_SPRAY_SECONDS`', () => {
    const spray = (r: Recipe) => r.out.kind === 'exact' && r.out.face.kind === 'weed-spray'
    recipesOf('still').forEach(r => {
      expect(litersOf(r.inputs)).toEqual([spray(r) ? STILL_SPRAY_WATER : STILL_WATER])
      expect(unitsOf(r.inputs[0])).toBe(spray(r) ? STILL_SPRAY_IN : STILL_CAP)
      expect(r.inputs[1]).toMatchObject({ kind: 'one', face: { kind: 'water' } })
      expect(r.duration).toEqual({ kind: 'fixed', seconds: spray(r) ? STILL_SPRAY_SECONDS : STILL_SECONDS })
    })
    expect(recipesOf('still').filter(spray)).toHaveLength(1)
  })

  test('`machines.jam-sugar` — Sugar is per jar: Named tomato none, Plain tomato twice a jam, everything else `JAM_SUGAR`. A jar at 0 carries no sugar input.', () => {
    expect(jamSugar('grape', true)).toBe(JAM_SUGAR)
    expect(jamSugar('tomato', false)).toBe(KETCHUP_SUGAR)
    expect(KETCHUP_SUGAR).toBe(2 * JAM_SUGAR)
    expect(jamSugar('tomato', true)).toBe(0)
    recipesOf('jam').forEach(r => {
      expect(unitsOf(r.inputs[0])).toBe(JAM_IN)
      const out = r.out
      if (out.kind !== 'exact' || out.face.kind !== 'jam') throw new Error('jam row')
      const sugar = jamSugar(out.face.crop, out.face.named)
      expect(litersOf(r.inputs)).toEqual(sugar === 0 ? [] : [sugar])
    })
  })

  test('grinder yields the seed range in lockstep with every crop, Plain and Named', () => {
    const [plain, named] = recipesOf('grinder')
    expect(plain.out).toMatchObject({ kind: 'range', min: GRIND_MIN, max: GRIND_MAX })
    expect(named.out).toMatchObject({ kind: 'range', min: GRIND_MIN, max: GRIND_MAX })
    const pins = [...PLANT_CROPS, ...TREE_IDS].flatMap(crop => namedOptions(crop).map(n => [crop, n]))
    expect(GRIND_PINS.map(p => [p.crop, p.named])).toEqual(pins)
    expect(GRIND_NAMED_PINS.every(p => ANNUAL_IDS.some(a => a === p.crop) && p.named)).toBe(true)
    expect(GRIND_PLAIN_PINS).toEqual(GRIND_PINS.filter(p => !GRIND_NAMED_PINS.includes(p)))
    const input = plain.inputs[0]
    expect(input.kind).toBe('any')
    expect(plain.out.kind).toBe('range')
    if (input.kind !== 'any' || plain.out.kind !== 'range') return
    expect(input.faces.map(f => (f.kind === 'fruit' ? [f.crop, f.named] : []))).toEqual(
      GRIND_PLAIN_PINS.map(p => [p.crop, p.named]),
    )
    expect(
      plain.out.faces.map(f => (f.kind === 'seeds' ? ['seeds', f.crop, f.named] : f.kind === 'tree-seed' ? ['tree-seed', f.tree, f.named] : [])),
    ).toEqual(
      GRIND_PLAIN_PINS.map(p =>
        ANNUAL_IDS.some(a => a === p.crop)
          ? ['seeds', p.crop, p.named]
          : ['tree-seed', p.crop, false],
      ),
    )
  })

  test("`recipesOf('grinder')` is two rows. Second row is annual Named fruit only, yield Named seeds. First row is every other grind pin: Plain annuals plus tree fruit. Trees never join the second row. Sim `grindProduct` is unchanged.", () => {
    const [plain, named] = recipesOf('grinder')
    const vIn = named.inputs[0]
    const vOut = named.out
    expect(vIn.kind).toBe('any')
    expect(vOut.kind).toBe('range')
    if (vIn.kind !== 'any' || vOut.kind !== 'range') return
    expect(vIn.faces.map(f => (f.kind === 'fruit' ? [f.crop, f.named] : []))).toEqual(
      GRIND_NAMED_PINS.map(p => [p.crop, p.named]),
    )
    expect(vOut.faces.map(f => (f.kind === 'seeds' ? [f.crop, f.named] : []))).toEqual(
      GRIND_NAMED_PINS.map(p => [p.crop, p.named]),
    )
    const pIn = plain.inputs[0]
    if (pIn.kind !== 'any') return
    expect(pIn.faces.some(f => f.kind === 'fruit' && ANNUAL_IDS.some(a => a === f.crop) && f.named)).toBe(false)
    expect(pIn.faces.some(f => f.kind === 'fruit' && TREE_IDS.some(t => t === f.crop))).toBe(true)
  })

  test('Compost rows cover exactly the item kinds `COMPOST_VALUE` takes: the panel shows every item the box accepts and no item it refuses.', () => {
    const kinds = recipesOf('compost-box').flatMap(r => r.inputs.flatMap(i => (i.kind === 'any' ? i.faces : [i.face]).map(f => f.kind)))
    expect([...new Set(kinds)].sort()).toEqual(Object.keys(COMPOST_VALUE).sort())
  })

  test('Compost lists nine recipes. Fruit: any `CropId`. Pulled weed: `one`, amount `COMPOST_NEED / COMPOST_VALUE.weed`. Cut grass: `one`, amount `COMPOST_NEED / COMPOST_VALUE.grass`. Rotten: `CropClass` faces, amount `COMPOST_NEED / COMPOST_VALUE.rotten` (20). Mushroom: Fly agaric, Truffle, amount `COMPOST_NEED / COMPOST_VALUE[\'fly-agaric\']`. Ash, Wood: `one`. Seeds: any annual. Dead plant: `CropClass` faces. Sugar is not compost. Sim still counts `COMPOST_NEED` waste. Empty box cycles all list rows.', () => {
    const [fruit, weed, grass, rotten, mushroom, ash, wood, seeds, dead] = recipesOf('compost-box')
    expect(recipesOf('compost-box').length).toBe(9)
    expect(wood.inputs[0].kind === 'one' && wood.inputs[0].face.kind).toBe('wood')
    expect(unitsOf(wood.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.wood)
    expect(compostValue({ kind: 'sugar', liters: 5, capacityLiters: 5, unitSale: 0, quality: 0 })).toBe(0)
    expect(seeds.inputs[0].kind === 'any' && seeds.inputs[0].faces.map(f => (f.kind === 'seeds' ? f.crop : ''))).toEqual([...ANNUAL_IDS])
    expect(unitsOf(seeds.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.seeds)
    expect(dead.inputs[0].kind === 'any' && dead.inputs[0].faces.map(f => (f.kind === 'dead' ? f.cls : ''))).toEqual(['root', 'grain', 'fruit'])
    expect(unitsOf(dead.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.dead)
    expect(fruit.inputs[0].kind).toBe('any')
    expect(weed.inputs[0].kind === 'one' && weed.inputs[0].face.kind).toBe('weed')
    expect(grass.inputs[0].kind === 'one' && grass.inputs[0].face.kind).toBe('grass')
    expect(rotten.inputs[0].kind).toBe('any')
    expect(mushroom.inputs[0].kind).toBe('any')
    expect(ash.inputs[0].kind).toBe('one')
    if (fruit.inputs[0].kind !== 'any' || rotten.inputs[0].kind !== 'any') return
    if (mushroom.inputs[0].kind !== 'any') return
    expect(fruit.inputs[0].faces.map(f => (f.kind === 'fruit' ? f.crop : ''))).toEqual([...PLANT_CROPS, ...TREE_IDS])
    expect(mushroom.inputs[0].faces.map(f => f.kind)).toEqual(['fly-agaric', 'truffle'])
    expect(unitsOf(mushroom.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE['fly-agaric'])
    expect(rotten.inputs[0].faces.map(f => (f.kind === 'rotten' ? f.cls : ''))).toEqual(['root', 'grain', 'fruit'])
    expect(ash.inputs[0].kind === 'one' && ash.inputs[0].face.kind).toBe('ash')
    expect(unitsOf(fruit.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.fruit)
    expect(unitsOf(weed.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.weed)
    expect(unitsOf(grass.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.grass)
    expect(unitsOf(rotten.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.rotten)
    expect(unitsOf(rotten.inputs[0])).toBe(20)
    expect(unitsOf(ash.inputs[0])).toBe(COMPOST_NEED / COMPOST_VALUE.ash)
    expect(fruit.out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: COMPOST_LITERS } })
    expect(weed.out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: COMPOST_LITERS } })
    expect(grass.out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: COMPOST_LITERS } })
    expect(rotten.out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: COMPOST_LITERS } })
    expect(ash.out).toMatchObject({ kind: 'exact', amount: { kind: 'liters', l: COMPOST_LITERS } })
  })

  test('clockText is seconds', () => {
    expect(clockText(15)).toBe('15 sec')
    expect(clockText(60)).toBe('60 sec')
    expect(clockText(BARREL_MATURE)).toBe(`${BARREL_MATURE} sec`)
  })

  test('barrel ages rather than works', () => {
    expect(recipesOf('barrel')[0].duration).toEqual({ kind: 'age', seconds: BARREL_MATURE })
    expect(recipesOf('barrel').map(r => unitsOf(r.inputs[0]))).toEqual([
      barrelNeed('grape'),
      barrelNeed('grape'),
      barrelNeed('apple'),
      barrelNeed('apple'),
      barrelNeed('soybean'),
    ])
    expect(barrelNeed('apple')).toBe(4)
    expect(barrelNeed('grape')).toBe(5)
  })
})

describe('recipes.state', () => {
  test('a fresh machine is idle', () => {
    expect(craftState(new Mill(BASE), 1).kind).toBe('idle')
    expect(craftState(new JamMachine(BASE), 1).kind).toBe('idle')
    expect(craftState(new PotStill(BASE), 1).kind).toBe('idle')
  })

  test('a part-filled mill reports the shortfall', () => {
    const mill = new Mill(BASE)
    mill.recipe = 'wheat'
    mill.units = 2
    const craft = craftState(mill, 1)
    expect(craft).toMatchObject({ kind: 'filling', at: 0, have: 2, need: millNeed('wheat') })
  })

  test('a fed mill works', () => {
    const mill = new Mill(BASE)
    mill.recipe = 'wheat'
    mill.units = millNeed('wheat')
    expect(craftState(mill, 1).kind).toBe('working')
  })

  test('inn freezes the mill', () => {
    const mill = new Mill(BASE)
    mill.recipe = 'wheat'
    mill.units = millNeed('wheat')
    mill.inn = 1
    expect(craftState(mill, 1).kind).toBe('paused')
  })

  test('a full still with no progress is thirsty', () => {
    const still = new PotStill(BASE)
    still.load = { kind: 'spirit', feed: [{ crop: 'potato', named: false, quality: 0, count: STILL_CAP }] }
    expect(craftState(still, 1).kind).toBe('thirsty')
  })

  test('a running still pins to its spirit', () => {
    const still = new PotStill(BASE)
    still.load = { kind: 'spirit', feed: [{ crop: 'potato', named: false, quality: 0, count: STILL_CAP }] }
    still.progress = 0.5
    const craft = craftState(still, 1)
    expect(craft.kind).toBe('working')
    expect(craft.kind === 'working' && craft.recipe.out).toMatchObject({
      kind: 'exact',
      face: { kind: 'spirit', spirit: 'vodka' },
    })
  })

  test('a mixed still pins to the mixed row', () => {
    const still = new PotStill(BASE)
    still.load = {
      kind: 'spirit',
      feed: [
        { crop: 'potato', named: false, quality: 0, count: 5 },
        { crop: 'wheat', named: false, quality: 0, count: 5 },
      ],
    }
    still.progress = 0.5
    const craft = craftState(still, 1)
    expect(craft.kind === 'working' && craft.recipe.out).toMatchObject({
      kind: 'exact',
      face: { kind: 'spirit', spirit: 'mixed' },
    })
  })

  test('a still of Rotten produce pins to the Weed spray row and fills to `STILL_SPRAY_IN`', () => {
    const still = new PotStill(BASE)
    still.load = { kind: 'spray', count: 2 }
    expect(craftState(still, 1)).toMatchObject({ kind: 'filling', have: 2, need: STILL_SPRAY_IN })
    still.load = { kind: 'spray', count: STILL_SPRAY_IN }
    still.progress = 0.5
    const craft = craftState(still, 1)
    expect(craft.kind === 'working' && craft.recipe.out).toMatchObject({
      kind: 'exact',
      face: { kind: 'weed-spray', liters: WEED_SPRAY_BAG },
    })
    expect(craft.kind === 'working' && craft.left).toBeCloseTo(STILL_SPRAY_SECONDS * 0.5)
  })

  test('jam short on sugar points at the sugar input; Passata never waits on sugar', () => {
    const jam = new JamMachine(BASE)
    jam.crop = 'grape'
    jam.fruit = JAM_IN
    jam.sugar = 0
    expect(craftState(jam, 1)).toMatchObject({ kind: 'filling', at: 1, have: 0, need: JAM_SUGAR })
    const passata = new JamMachine(BASE)
    passata.crop = 'tomato'
    passata.named = true
    passata.fruit = JAM_IN
    passata.sugar = 0
    expect(craftState(passata, 1).kind).toBe('working')
  })

  test('a barrel counts down to maturity', () => {
    const barrel = new Barrel(BASE)
    barrel.crop = 'grape'
    barrel.feed = [{ named: false, quality: 0, count: BARREL_CAP }]
    const craft = craftState(barrel, 1)
    expect(craft).toMatchObject({ kind: 'working', progress: 0, left: BARREL_MATURE })
  })

  test('an empty compost box is idle', () => {
    expect(craftState(new CompostBox(BASE), 1).kind).toBe('idle')
  })

  test('a part-filled compost box reports waste', () => {
    const box = new CompostBox(BASE)
    box.units = 3
    expect(craftState(box, 1)).toMatchObject({ kind: 'filling', have: 3, need: COMPOST_NEED })
  })

  test('a grinder pins to its locked crop', () => {
    const g = new Grinder(BASE)
    g.crop = 'potato'
    g.units = 1
    const craft = craftState(g, 1)
    expect(craft.kind === 'working' && craft.recipe.out.kind === 'range' && craft.recipe.out.faces[0]).toMatchObject({
      kind: 'seeds',
      crop: 'potato',
    })
  })
})

describe('recipes.haste', () => {
  test('`work` durations divide by `machineMul`; `fixed` and `age` do not. `furnaceMul` multiplies mill, jam, grinder, infuser, still, compost-box, furnace progress; not barrel, not station. Infuser is `fixed`, not `work`. Catalog `clockText` stays nominal.', () => {
    const mill = new Mill(BASE)
    mill.recipe = 'wheat'
    mill.units = millNeed('wheat')
    const milled = craftState(mill, 1.1)
    expect(milled.kind === 'working' && milled.left).toBeCloseTo(millWork('wheat') / 1.1)
    const hasted = craftState(mill, 1.1, 1.2)
    expect(hasted.kind === 'working' && hasted.left).toBeCloseTo(millWork('wheat') / (1.1 * 1.2))

    const still = new PotStill(BASE)
    still.load = { kind: 'spirit', feed: [{ crop: 'potato', named: false, quality: 0, count: STILL_CAP }] }
    still.progress = 0.5
    const distilled = craftState(still, 1.1)
    expect(distilled.kind === 'working' && distilled.left).toBeCloseTo(STILL_SECONDS * 0.5)
    const stillHaste = craftState(still, 1.1, 1.2)
    expect(stillHaste.kind === 'working' && stillHaste.left).toBeCloseTo((STILL_SECONDS * 0.5) / 1.2)

    const barrel = new Barrel(BASE)
    barrel.crop = 'grape'
    barrel.feed = [{ named: false, quality: 0, count: 5 }]
    const aged = craftState(barrel, 1.1, 1.2)
    expect(aged.kind === 'working' && aged.left).toBe(BARREL_MATURE)

    expect(clockText(STILL_SECONDS)).toBe(`${STILL_SECONDS} sec`)
  })
})

function fruit(crop: GrownCrop): Face {
  return { kind: 'fruit', crop, named: false, quality: 0, count: 1, unitSale: 0, freshness: 0.2, cut: false }
}

function outKind(r: Recipe): string {
  if (r.out.kind !== 'exact') return r.out.kind
  return r.out.face.kind === 'spirit' ? r.out.face.spirit : r.out.face.kind === 'cask' ? r.out.face.cask : r.out.face.kind
}

describe('machines.recipes-using', () => {
  test('`recipesUsing(face)` matches `one` inputs by kind+identity. Skip `any` (mixed still, grinder, compost). Still / jam fruit `one` matches even when water / sugar is a second `one`. Almanac Ingredients is this list, gated by machine unlock in `done`. No hardcoded crop→product plates on the fruit row.', () => {
    expect(recipesUsing(fruit('wheat')).map(r => [r.machine, outKind(r)])).toEqual([
      ['mill', 'flour'],
      ['still', 'beer'],
    ])
    expect(recipesUsing(fruit('apricot')).map(r => [r.machine, outKind(r)])).toEqual([
      ['jam', 'jam'],
      ['still', 'brandy'],
    ])
    expect(recipesUsing(fruit('vanilla')).map(r => [r.machine, outKind(r)])).toEqual([['mill', 'vanilla-extract']])
    expect(recipesUsing(fruit('chilli')).map(r => [r.machine, outKind(r)])).toEqual([['mill', 'flakes']])
    expect(recipesUsing(fruit('sugar-cane')).map(r => [r.machine, outKind(r)])).toEqual([
      ['mill', 'sugar'],
      ['refuel', 'fuel'],
    ])
    expect(recipesUsing(fruit('apple')).map(r => [r.machine, outKind(r)])).toEqual([['barrel', 'cider']])
    expect(recipesUsing(fruit('olive')).map(r => [r.machine, outKind(r)])).toEqual([['mill', 'oil']])
    expect(recipesUsing(fruit('grape')).map(r => [r.machine, outKind(r)])).toEqual([
      ['jam', 'jam'],
      ['barrel', 'wine'],
    ])
    expect(recipesUsing(fruit('carrot'))).toEqual([])
    expect(recipesUsing(fruit('potato')).map(r => [r.machine, outKind(r)])).toEqual([['still', 'vodka']])
    expect(recipesUsing({ kind: 'grass', count: 1 }).map(r => r.machine)).toEqual(['mill', 'compost-box'])
    expect(recipesUsing({ kind: 'weed', count: 1 }).map(r => r.machine)).toEqual(['compost-box'])
    expect(recipesUsing({ kind: 'water' })).toEqual(recipesOf('still'))
    const sugarJams = recipesOf('jam').filter(r => litersOf(r.inputs).length > 0)
    expect(sugarJams.length).toBe(recipesOf('jam').length - 1)
    expect(recipesUsing({ kind: 'sugar', liters: 1, capacityLiters: 1, unitSale: 0, quality: 0 }).map(r => r.machine)).toEqual([
      ...sugarJams.map(() => 'jam'),
      'furnace',
    ])
    expect(recipesUsing({ kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: false }).map(r => r.machine)).toEqual([
      'furnace',
      'infuser',
      'refuel',
    ])
    expect(recipesUsing({ kind: 'flour', quality: 0, count: 1, unitSale: 0 }).map(r => r.machine)).toEqual(['furnace'])
    expect(recipesUsing({ kind: 'flakes', quality: 0, count: 1 }).every(r => r.machine === 'infuser')).toBe(true)
    expect(recipesUsing({ kind: 'vanilla-extract', quality: 0, count: 1 }).every(r => r.machine === 'infuser')).toBe(true)
    expect(recipesUsing({ kind: 'wood', count: 1 }).map(r => r.machine)).toEqual(['compost-box', 'furnace', 'refuel'])
    expect(recipesUsing({ kind: 'ash', count: 1 }).map(r => r.machine)).toEqual(['compost-box'])
  })
})

describe('machines.recipe-source', () => {
  test('Mill, jam, still and barrel pin Plain and, where the crop has one, Named (grass: one). Named jam titles on raspberry and tomato; Plain tomato is Ketchup.', () => {
    expect(MILL_PINS.filter(p => p.recipe === 'grass').length).toBe(1)
    expect(MILL_PINS.filter(p => p.recipe === 'wheat').map(p => p.named)).toEqual([...namedOptions('wheat')])
    expect(JAM_PINS.filter(p => p.crop === 'tomato').map(p => p.named)).toEqual([...namedOptions('tomato')])
    expect(STILL_PINS.filter(p => p.crop === 'apricot').map(p => p.named)).toEqual([...namedOptions('apricot')])
    expect(BARREL_PINS.filter(p => p.crop === 'grape').map(p => p.named)).toEqual([...namedOptions('grape')])
    expect(recipesOf('still')[recipesOf('still').length - 1].inputs[0].kind).toBe('any')

    const jamName = (crop: JamCrop, named: boolean): string =>
      faceName({ kind: 'jam', crop, named, quality: 0, count: 1, unitSale: 0, infused: false })
    expect(jamName('raspberry', true)).toBe('Black raspberry jam')
    expect(jamName('tomato', true)).toBe('Passata')
    expect(jamName('tomato', false)).toBe('Ketchup')
    expect(jamName('apricot', true)).toContain('jam')
    expect(jamName('cherry', true)).toContain('jam')
  })

  test('recipe.collapse -- rows of one machine and one crop whose product reads and draws the same merge into one row cycling the varieties. A product the player can tell apart keeps its own row.', () => {
    const wine = recipesOf('barrel').filter(r => r.out.kind === 'exact' && r.out.face.kind === 'cask' && r.out.face.cask === 'wine')
    expect(wine).toHaveLength(2)
    const plain = wine[0].inputs[0]
    expect(plain.kind === 'one' && plain.face.kind === 'fruit' && plain.face.named).toBe(false)
    const alone = wine[1].inputs[0]
    expect(alone.kind === 'one' && alone.face.kind === 'fruit' && alone.face.named).toBe(true)

    const apricotJam = recipesOf('jam')[0].inputs[0]
    expect(apricotJam.kind === 'any' && apricotJam.faces.map(f => (f.kind === 'fruit' ? f.named : ''))).toEqual([false, true])
    const brandy = recipesOf('still').filter(
      r => r.out.kind === 'exact' && r.out.face.kind === 'spirit' && r.out.face.spirit === 'brandy',
    )
    expect(brandy).toHaveLength(2)
  })

  test('`recipesUsing` matches a `one` input on crop + `named`, and a collapsed `any` input whose faces are all one crop. It never matches the grinder, furnace or mixed-still rows, which take many crops.', () => {
    const fruit = (crop: GrownCrop, named: boolean) =>
      ({ kind: 'fruit', crop, named, quality: 0, count: 1, unitSale: 0, freshness: 1, cut: false }) as const
    expect(recipesUsing(fruit('wheat', true)).map(r => r.machine)).toEqual(['mill', 'still'])
    const marzano = recipesUsing(fruit('tomato', true))
    expect(marzano.map(r => r.machine)).toEqual(['jam'])
    expect(marzano[0].out.kind === 'exact' && marzano[0].out.face.kind === 'jam' && marzano[0].out.face.named).toBe(true)
    expect(recipesUsing(fruit('tomato', false)).map(r => r.machine)).toEqual(['jam'])
  })
})
