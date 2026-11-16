import { m } from '../../../paraglide/messages.js'
import '../../defs/math.ts'
import {
  BARREL_MATURE,
  BARREL_SOY_IN,
  BARREL_SOY_SECONDS,
  COMPOST_LITERS,
  COMPOST_NEED,
  COMPOST_SECONDS,
  COMPOST_VALUE,
  EXTRACT_BAG_LITERS,
  FURNACE_ASH,
  FURNACE_BREAD_IN,
  FURNACE_NEED,
  FURNACE_ROAST_SECONDS,
  FURNACE_SECONDS,
  FURNACE_VALUE,
  FUEL_BATCH,
  FUEL_SECONDS,
  FUEL_WORTH,
  INFUSE_IN,
  INFUSE_REAGENT,
  INFUSE_REAGENTS,
  INFUSE_EXTRACT_SECONDS,
  INFUSE_SECONDS,
  GRIND_MAX,
  GRIND_MIN,
  GRIND_WORK,
  JAM_IN,
  JAM_SECONDS,
  STILL_CAP,
  STILL_SECONDS,
  STILL_SPRAY_IN,
  STILL_SPRAY_SECONDS,
  STILL_SPRAY_WATER,
  STILL_WATER,
  SOY_SAUCE,
  WEED_SPRAY_BAG,
} from '../../defs/items.ts'
import { HIVE_SECONDS, HONEY_SECONDS } from '../../defs/bees.ts'
import type { FeatureFlag } from '../../defs/rules.ts'
import type { CropClass } from '../../defs/crops.ts'
import { namedOptions } from '../../defs/varieties.ts'
import type { AnnualId, BarrelCrop, CropId, GrownCrop, Infusable, JamCrop, Reagent, SkuId, SpiritKind, StillCrop } from '../ids.ts'
import {
  ANNUAL_IDS,
  BARREL_CROPS,
  CASK_OF,
  GROWN_IDS,
  isAnnualId,
  JAM_CROPS,
  MILL_RECIPES,
  PLANT_CROPS,
  REAGENTS,
  SPIRIT_KINDS,
  STILL_CROPS,
  TREE_IDS,
} from '../ids.ts'
import type { Barrel, CompostBox, Furnace, Grinder, Infuser, JamMachine, Mill, PotStill, Refuel, StillBatch } from '../building.ts'
import { faceName, makeExtract, ROAST_CROP, type Face, type InfusedItem, type Item, type ReagentItem } from '../item.ts'
import {
  bakeBreadSale,
  bakeCaskSale,
  bakeSpiritSale,
  barrelMature,
  barrelNeed,
  barrelWorking,
  feedNamed,
  feedUnits,
  furnaceNeed,
  grindProduct,
  infuserWorking,
  jamSale,
  jamSugar,
  jamWorking,
  millNeed,
  millProduct,
  millWork,
  millWorking,
  spiritKind,
  stillNeed,
  stillReady,
  stillUnits,
  stillWorking,
} from './machine.ts'
import type {
  Amount,
  Craft,
  CraftCell,
  Duration,
  Ingredient,
  MachineId,
  MillPin,
  Pin,
  Recipe,
  Yield,
} from './recipe.h.ts'

export type {
  Amount,
  Craft,
  CraftCell,
  Duration,
  Ingredient,
  MachineId,
  MillPin,
  Pin,
  Recipe,
  Yield,
} from './recipe.h.ts'

export const MACHINE_IDS: readonly MachineId[] = [
  'mill',
  'jam',
  'still',
  'barrel',
  'grinder',
  'compost-box',
  'furnace',
  'infuser',
  'refuel',
]

export function isCraftCell(c: { kind: string }): c is CraftCell {
  return MACHINE_IDS.some(m => m === c.kind)
}

export function machineOfSku(id: SkuId): MachineId | undefined {
  if (id === 'buy-mill') return 'mill'
  if (id === 'buy-jam') return 'jam'
  if (id === 'buy-still') return 'still'
  if (id === 'buy-barrel') return 'barrel'
  if (id === 'buy-grinder') return 'grinder'
  if (id === 'buy-compost-box') return 'compost-box'
  if (id === 'buy-furnace') return 'furnace'
  if (id === 'buy-infuser') return 'infuser'
  if (id === 'buy-refuel') return 'refuel'
  return undefined
}

function amountOf(item: Item): Amount {
  if ('liters' in item) return { kind: 'liters', l: item.liters }
  if ('count' in item) return { kind: 'units', n: item.count }
  return { kind: 'units', n: 1 }
}

function fruitFace(crop: GrownCrop, named: boolean): Face {
  return { kind: 'fruit', crop, named, quality: 0, count: 1, unitSale: 0, freshness: 1, cut: false }
}

function baseFruit(crop: GrownCrop): Face {
  return fruitFace(crop, false)
}

function seedFace(crop: AnnualId, named: boolean): Face {
  return { kind: 'seeds', crop, named, quality: 0, count: 1 }
}

function pins<C extends CropId>(crops: readonly C[]): readonly Pin<C>[] {
  return crops.flatMap(crop => namedOptions(crop).map(named => ({ crop, named })))
}

function units(n: number): Amount {
  return { kind: 'units', n }
}

function water(l: number): Ingredient {
  return { kind: 'one', face: { kind: 'water' }, amount: { kind: 'liters', l } }
}

const WATER = water(STILL_WATER)

export const MILL_PINS: readonly MillPin[] = MILL_RECIPES.flatMap((recipe): MillPin[] =>
  recipe === 'grass' || recipe === 'truffle' || recipe === 'roasted-coffee'
    ? [{ recipe, named: false }]
    : namedOptions(recipe).map(named => ({ recipe, named })),
)

function millFace(pin: MillPin): Face {
  if (pin.recipe === 'grass') return { kind: 'grass', count: 1 }
  if (pin.recipe === 'truffle') return { kind: 'truffle', count: 1 }
  if (pin.recipe === 'roasted-coffee') return { kind: 'roasted-coffee', quality: 0, count: 1 }
  return fruitFace(pin.recipe, pin.named)
}

function millRecipe(pin: MillPin): Recipe {
  const face = millFace(pin)
  const out = millProduct(pin.recipe, pin.named, 0)
  return {
    machine: 'mill',
    inputs: [{ kind: 'one', face, amount: units(millNeed(pin.recipe)) }],
    out: { kind: 'exact', face: out, amount: amountOf(out) },
    duration: { kind: 'work', seconds: millWork(pin.recipe) },
    ...(pin.recipe === 'roasted-coffee' ? { flag: 'DLC_BnB' as const } : {}),
  }
}

function jamRecipe({ crop, named }: Pin<JamCrop>): Recipe {
  const sugar = jamSugar(crop, named)
  return {
    machine: 'jam',
    inputs: [
      { kind: 'one', face: fruitFace(crop, named), amount: units(JAM_IN) },
      ...(sugar === 0
        ? []
        : [
            {
              kind: 'one' as const,
              face: { kind: 'sugar' as const, liters: sugar, capacityLiters: sugar, unitSale: 0, quality: 0 },
              amount: { kind: 'liters' as const, l: sugar },
            },
          ]),
    ],
    out: {
      kind: 'exact',
      face: { kind: 'jam', crop, named, quality: 0, count: 1, unitSale: jamSale(crop, named, 0), infused: false },
      amount: units(1),
    },
    duration: { kind: 'work', seconds: JAM_SECONDS },
  }
}

function spiritFace(spirit: SpiritKind, named: boolean): Extract<Item, { kind: 'spirit' }> {
  return { kind: 'spirit', spirit, named, quality: 0, count: 1, unitSale: bakeSpiritSale(spirit, named, 0), infused: false }
}

function stillRecipe({ crop, named }: Pin<StillCrop>): Recipe {
  const spirit = spiritKind([{ crop, named, count: STILL_CAP }])
  return {
    machine: 'still',
    inputs: [{ kind: 'one', face: fruitFace(crop, named), amount: units(STILL_CAP) }, WATER],
    out: { kind: 'exact', face: spiritFace(spirit, named), amount: units(1) },
    duration: { kind: 'fixed', seconds: STILL_SECONDS },
  }
}

const MIXED_STILL: Recipe = {
  machine: 'still',
  inputs: [{ kind: 'any', faces: STILL_CROPS.map(baseFruit), amount: units(STILL_CAP) }, WATER],
  out: { kind: 'exact', face: spiritFace('mixed', false), amount: units(1) },
  duration: { kind: 'fixed', seconds: STILL_SECONDS },
}

function barrelRecipe({ crop, named }: Pin<BarrelCrop>): Recipe {
  return {
    machine: 'barrel',
    inputs: [{ kind: 'one', face: fruitFace(crop, named), amount: units(barrelNeed(crop)) }],
    out: {
      kind: 'exact',
      face: {
        kind: 'cask',
        cask: CASK_OF[crop],
        named,
        quality: 0,
        count: 1,
        unitSale: bakeCaskSale(CASK_OF[crop], named, 0, BARREL_MATURE),
        infused: false,
      },
      amount: units(1),
    },
    duration: { kind: 'age', seconds: BARREL_MATURE },
  }
}

export const GRIND_PINS: readonly Pin<GrownCrop>[] = pins([...PLANT_CROPS, ...TREE_IDS])

export const GRIND_NAMED_PINS: readonly Pin<GrownCrop>[] = GRIND_PINS.filter(p => isAnnualId(p.crop) && p.named)

export const GRIND_PLAIN_PINS: readonly Pin<GrownCrop>[] = GRIND_PINS.filter(p => !(isAnnualId(p.crop) && p.named))

function grindRow(pins: readonly Pin<GrownCrop>[]): Recipe {
  return {
    machine: 'grinder',
    inputs: [{ kind: 'any', faces: pins.map(p => fruitFace(p.crop, p.named)), amount: units(1) }],
    out: {
      kind: 'range',
      faces: pins.map(p => grindProduct({ crop: p.crop, named: p.named, quality: 0 }, 1)),
      min: GRIND_MIN,
      max: GRIND_MAX,
    },
    duration: { kind: 'work', seconds: GRIND_WORK },
  }
}

const GRINDER = grindRow(GRIND_PLAIN_PINS)
const GRINDER_NAMED = grindRow(GRIND_NAMED_PINS)

const COMPOST_OUT: Yield = {
  kind: 'exact',
  face: { kind: 'compost', liters: COMPOST_LITERS, capacityLiters: COMPOST_LITERS },
  amount: { kind: 'liters', l: COMPOST_LITERS },
}

const COMPOST_FRUIT: Recipe = {
  machine: 'compost-box',
  inputs: [
    {
      kind: 'any',
      faces: [...PLANT_CROPS, ...TREE_IDS].map(baseFruit),
      amount: units(COMPOST_NEED / COMPOST_VALUE.fruit),
    },
  ],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_WEED: Recipe = {
  machine: 'compost-box',
  inputs: [{ kind: 'one', face: { kind: 'weed', count: 1 }, amount: units(COMPOST_NEED / COMPOST_VALUE.weed) }],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_GRASS: Recipe = {
  machine: 'compost-box',
  inputs: [{ kind: 'one', face: { kind: 'grass', count: 1 }, amount: units(COMPOST_NEED / COMPOST_VALUE.grass) }],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const CROP_CLASSES: readonly CropClass[] = ['root', 'grain', 'fruit']

const COMPOST_ROTTEN: Recipe = {
  machine: 'compost-box',
  inputs: [
    {
      kind: 'any',
      faces: CROP_CLASSES.map(cls => ({ kind: 'rotten' as const, cls, count: 1, createdAt: 0 })),
      amount: units(COMPOST_NEED / COMPOST_VALUE.rotten),
    },
  ],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_MUSHROOM: Recipe = {
  machine: 'compost-box',
  inputs: [
    {
      kind: 'any',
      faces: [
        { kind: 'fly-agaric', count: 1 },
        { kind: 'truffle', count: 1 },
      ],
      amount: units(COMPOST_NEED / COMPOST_VALUE['fly-agaric']),
    },
  ],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_ASH: Recipe = {
  machine: 'compost-box',
  inputs: [{ kind: 'one', face: { kind: 'ash', count: 1 }, amount: units(COMPOST_NEED / COMPOST_VALUE.ash) }],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_WOOD: Recipe = {
  machine: 'compost-box',
  inputs: [{ kind: 'one', face: { kind: 'wood', count: 1 }, amount: units(COMPOST_NEED / COMPOST_VALUE.wood) }],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_SEEDS: Recipe = {
  machine: 'compost-box',
  inputs: [{ kind: 'any', faces: ANNUAL_IDS.map(crop => seedFace(crop, false)), amount: units(COMPOST_NEED / COMPOST_VALUE.seeds) }],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const COMPOST_DEAD: Recipe = {
  machine: 'compost-box',
  inputs: [
    {
      kind: 'any',
      faces: CROP_CLASSES.map(cls => ({ kind: 'dead' as const, cls, count: 1 })),
      amount: units(COMPOST_NEED / COMPOST_VALUE.dead),
    },
  ],
  out: COMPOST_OUT,
  duration: { kind: 'fixed', seconds: COMPOST_SECONDS },
}

const FURNACE_OUT: Yield = {
  kind: 'exact',
  face: { kind: 'ash', count: FURNACE_ASH },
  amount: units(FURNACE_ASH),
}

const FURNACE_GREEN: Recipe = {
  machine: 'furnace',
  inputs: [
    {
      kind: 'any',
      faces: [
        ...CROP_CLASSES.map(cls => ({ kind: 'rotten' as const, cls, count: 1, createdAt: 0 })),
        ...ANNUAL_IDS.map(c => seedFace(c, false)),
        ...TREE_IDS.map(t => ({ kind: 'tree-seed' as const, tree: t, named: false, quality: 0 })),
        { kind: 'weed', count: 1 },
        { kind: 'grass', count: 1 },
        ...CROP_CLASSES.map(cls => ({ kind: 'dead' as const, cls, count: 1 })),
        ...[...PLANT_CROPS, ...TREE_IDS].map(c => ({ kind: 'graft' as const, crop: c, named: false, quality: 0, count: 1 })),
        { kind: 'fly-agaric', count: 1 },
        { kind: 'truffle', count: 1 },
      ],
      amount: units(FURNACE_NEED / FURNACE_VALUE.green),
    },
  ],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_FRUIT: Recipe = {
  machine: 'furnace',
  inputs: [
    {
      kind: 'any',
      faces: [...PLANT_CROPS, ...TREE_IDS].filter(c => c !== ROAST_CROP).map(baseFruit),
      amount: units(FURNACE_NEED / FURNACE_VALUE.fruit),
    },
  ],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_SUGAR: Recipe = {
  machine: 'furnace',
  inputs: [
    {
      kind: 'one',
      face: { kind: 'sugar', liters: 1, capacityLiters: 1, unitSale: 0, quality: 0 },
      amount: { kind: 'liters', l: FURNACE_NEED / FURNACE_VALUE.fruit },
    },
  ],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_OIL: Recipe = {
  machine: 'furnace',
  inputs: [{ kind: 'one', face: { kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: false }, amount: units(FURNACE_NEED / FURNACE_VALUE.oil) }],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_SPIRIT: Recipe = {
  machine: 'furnace',
  inputs: [
    {
      kind: 'any',
      faces: SPIRIT_KINDS.map(k => spiritFace(k, false)),
      amount: units(FURNACE_NEED / FURNACE_VALUE.spirit),
    },
  ],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_WOOD: Recipe = {
  machine: 'furnace',
  inputs: [{ kind: 'one', face: { kind: 'wood', count: 1 }, amount: units(FURNACE_NEED / FURNACE_VALUE.wood) }],
  out: FURNACE_OUT,
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_BREAD: Recipe = {
  machine: 'furnace',
  inputs: [{ kind: 'one', face: { kind: 'flour', quality: 0, count: 1, unitSale: 0 }, amount: units(FURNACE_BREAD_IN) }],
  out: {
    kind: 'exact',
    face: { kind: 'bread', quality: 0, count: 1, unitSale: bakeBreadSale(0) },
    amount: units(1),
  },
  duration: { kind: 'fixed', seconds: FURNACE_SECONDS },
}

const FURNACE_ROAST: Recipe = {
  machine: 'furnace',
  inputs: [{ kind: 'one', face: baseFruit(ROAST_CROP), amount: units(1) }],
  out: { kind: 'exact', face: { kind: 'roasted-coffee', quality: 0, count: 1 }, amount: units(1) },
  duration: { kind: 'fixed', seconds: FURNACE_ROAST_SECONDS },
  flag: 'DLC_BnB',
}

function reagentFace(r: Reagent): ReagentItem {
  if (r === 'vanilla-extract' || r === 'flakes') return { kind: r, quality: 0, count: 1 }
  return { kind: r, count: 1 }
}

function reagentFor(kind: Infusable['kind']): Ingredient {
  return { kind: 'any', faces: INFUSE_REAGENTS[kind].map(reagentFace), amount: units(INFUSE_REAGENT) }
}

function infuserJam(): Recipe {
  return {
    machine: 'infuser',
    inputs: [
      {
        kind: 'any',
        faces: JAM_PINS.map(p => ({
          kind: 'jam' as const,
          crop: p.crop,
          named: p.named,
          quality: 0,
          count: 1,
          unitSale: jamSale(p.crop, p.named, 0),
          infused: false,
        })),
        amount: units(INFUSE_IN),
      },
      reagentFor('jam'),
    ],
    out: {
      kind: 'exact',
      face: {
        kind: 'jam',
        crop: JAM_PINS[0].crop,
        named: JAM_PINS[0].named,
        quality: 0,
        count: 1,
        unitSale: jamSale(JAM_PINS[0].crop, JAM_PINS[0].named, 0),
        infused: true,
      },
      amount: units(1),
    },
    duration: { kind: 'fixed', seconds: INFUSE_SECONDS },
  }
}

function infuserSpirit(): Recipe {
  const faces = [...STILL_PINS.map(p => spiritFace(spiritKind([{ crop: p.crop, named: p.named, count: STILL_CAP }]), p.named)), spiritFace('mixed', false)]
  return {
    machine: 'infuser',
    inputs: [{ kind: 'any', faces, amount: units(INFUSE_IN) }, reagentFor('spirit')],
    out: { kind: 'exact', face: { ...faces[0], infused: true }, amount: units(1) },
    duration: { kind: 'fixed', seconds: INFUSE_SECONDS },
  }
}

function infuserCask(): Recipe {
  const faces = BARREL_PINS.map(p => ({
    kind: 'cask' as const,
    cask: CASK_OF[p.crop],
    named: p.named,
    quality: 0,
    count: 1,
    unitSale: bakeCaskSale(CASK_OF[p.crop], p.named, 0, BARREL_MATURE),
    infused: false,
  }))
  return {
    machine: 'infuser',
    inputs: [{ kind: 'any', faces, amount: units(INFUSE_IN) }, reagentFor('cask')],
    out: { kind: 'exact', face: { ...faces[0], infused: true }, amount: units(1) },
    duration: { kind: 'fixed', seconds: INFUSE_SECONDS },
  }
}

const INFUSER_OIL: Recipe = {
  machine: 'infuser',
  inputs: [
    { kind: 'one', face: { kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: false }, amount: units(INFUSE_IN) },
    reagentFor('oil'),
  ],
  out: {
    kind: 'exact',
    face: { kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: true },
    amount: units(1),
  },
  duration: { kind: 'fixed', seconds: INFUSE_SECONDS },
}

const INFUSER_EXTRACT: Recipe = {
  machine: 'infuser',
  inputs: [{ kind: 'one', face: makeExtract(false), amount: units(INFUSE_IN) }, reagentFor('extract')],
  out: { kind: 'exact', face: makeExtract(true), amount: units(1) },
  duration: { kind: 'fixed', seconds: INFUSE_EXTRACT_SECONDS },
}

export const JAM_PINS: readonly Pin<JamCrop>[] = pins(JAM_CROPS)
export const STILL_PINS: readonly Pin<StillCrop>[] = pins(STILL_CROPS)
export const BARREL_PINS: readonly Pin<BarrelCrop>[] = pins(BARREL_CROPS)

const MILL_ROWS: readonly Recipe[] = MILL_PINS.map(millRecipe)
const JAM_ROWS: readonly Recipe[] = JAM_PINS.map(jamRecipe)
const STILL_SPRAY: Recipe = {
  machine: 'still',
  inputs: [
    {
      kind: 'any',
      faces: CROP_CLASSES.map(cls => ({ kind: 'rotten' as const, cls, count: 1, createdAt: 0 })),
      amount: units(STILL_SPRAY_IN),
    },
    water(STILL_SPRAY_WATER),
  ],
  out: {
    kind: 'exact',
    face: { kind: 'weed-spray', liters: WEED_SPRAY_BAG, capacityLiters: WEED_SPRAY_BAG },
    amount: { kind: 'liters', l: WEED_SPRAY_BAG },
  },
  duration: { kind: 'fixed', seconds: STILL_SPRAY_SECONDS },
}
const STILL_ROWS: readonly Recipe[] = [...STILL_PINS.map(stillRecipe), MIXED_STILL, STILL_SPRAY]
const BARREL_SOY: Recipe = {
  machine: 'barrel',
  inputs: [{ kind: 'one', face: baseFruit('soybean'), amount: units(BARREL_SOY_IN) }],
  out: { kind: 'exact', face: { kind: 'soy-sauce', quality: 0, count: 1, unitSale: SOY_SAUCE }, amount: units(1) },
  duration: { kind: 'age', seconds: BARREL_SOY_SECONDS },
  flag: 'DLC_BnB',
}
const BARREL_ROWS: readonly Recipe[] = [...BARREL_PINS.map(barrelRecipe), BARREL_SOY]
const FURNACE_ROWS: readonly Recipe[] = [
  FURNACE_GREEN,
  FURNACE_FRUIT,
  FURNACE_SUGAR,
  FURNACE_OIL,
  FURNACE_SPIRIT,
  FURNACE_WOOD,
  FURNACE_BREAD,
  FURNACE_ROAST,
]

const FUEL_OUT: Yield = {
  kind: 'exact',
  face: { kind: 'fuel' },
  amount: { kind: 'liters', l: FUEL_BATCH },
}

function refuelRow(face: Face, worth: number): Recipe {
  return {
    machine: 'refuel',
    inputs: [{ kind: 'one', face, amount: units(1) }],
    out: {
      kind: 'exact',
      face: { kind: 'fuel' },
      amount: { kind: 'liters', l: worth },
    },
    duration: { kind: 'fixed', seconds: (FUEL_SECONDS * worth) / FUEL_BATCH },
  }
}

function caskBase(crop: BarrelCrop): Face {
  return {
    kind: 'cask',
    cask: CASK_OF[crop],
    named: false,
    quality: 0,
    count: 1,
    unitSale: bakeCaskSale(CASK_OF[crop], false, 0, BARREL_MATURE),
    infused: false,
  }
}

const FUEL_FACES: readonly Face[] = [
  { kind: 'wood', count: 1 },
  { kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: false },
  fruitFace('sugar-cane', false),
  ...SPIRIT_KINDS.map(k => spiritFace(k, false)),
  ...BARREL_CROPS.map(caskBase),
]

const REFUEL_ROWS: readonly Recipe[] = [
  refuelRow(FUEL_FACES[0], FUEL_WORTH.wood),
  refuelRow(FUEL_FACES[1], FUEL_WORTH.oil),
  refuelRow(FUEL_FACES[2], FUEL_WORTH.cane),
  {
    machine: 'refuel',
    inputs: [{ kind: 'any', faces: FUEL_FACES.slice(3), amount: units(1) }],
    out: { kind: 'exact', face: { kind: 'fuel' }, amount: { kind: 'liters', l: FUEL_WORTH.alcohol } },
    duration: { kind: 'fixed', seconds: (FUEL_SECONDS * FUEL_WORTH.alcohol) / FUEL_BATCH },
  },
]

const REFUEL_LIVE: Recipe = {
  machine: 'refuel',
  inputs: [{ kind: 'any', faces: FUEL_FACES, amount: units(1) }],
  out: FUEL_OUT,
  duration: { kind: 'fixed', seconds: FUEL_SECONDS },
}
const INFUSER_ROWS: readonly Recipe[] = [infuserJam(), infuserSpirit(), infuserCask(), INFUSER_OIL, INFUSER_EXTRACT]

const NEARBY: Ingredient = { kind: 'any', faces: GROWN_IDS.map(baseFruit), amount: { kind: 'near' } }

export const HIVE_RECIPES: readonly Recipe<'beehive'>[] = [
  {
    machine: 'beehive',
    inputs: [NEARBY],
    out: { kind: 'exact', face: { kind: 'honey', count: 1 }, amount: units(1) },
    duration: { kind: 'fixed', seconds: HONEY_SECONDS },
  },
  {
    machine: 'beehive',
    inputs: [NEARBY],
    out: { kind: 'exact', face: { kind: 'beehive' }, amount: units(1) },
    duration: { kind: 'fixed', seconds: HIVE_SECONDS },
  },
]

export function skuRecipes(id: SkuId): readonly Recipe<string>[] {
  if (id === 'buy-beehive') return HIVE_RECIPES
  const machine = machineOfSku(id)
  return machine === undefined ? [] : recipesOf(machine)
}

function yieldFace(y: Yield): Face {
  return y.kind === 'exact' ? y.face : y.faces[0]
}

function outGroup(face: Face): boolean {
  return (face.kind === 'cask' || face.kind === 'fruit' || face.kind === 'seeds' || face.kind === 'graft') && face.named
}

export function sameProduct(a: Recipe, b: Recipe): boolean {
  const fa = yieldFace(a.out)
  const fb = yieldFace(b.out)
  return fa.kind === fb.kind && faceName(fa) === faceName(fb) && outGroup(fa) === outGroup(fb)
}

function fruitOf(row: Recipe): Face | undefined {
  const input = row.inputs.find(i => i.kind === 'one' && i.face.kind === 'fruit')
  return input?.kind !== 'one' ? undefined : input.face
}

function withFruitFaces(row: Recipe, faces: readonly Face[]): Recipe {
  return {
    ...row,
    inputs: row.inputs.map(i =>
      i.kind === 'one' && i.face.kind === 'fruit' ? { kind: 'any', faces, amount: i.amount } : i,
    ),
  }
}

function collapse(rows: readonly Recipe[]): readonly Recipe[] {
  const groups: { head: Recipe; crop: CropId | 'none'; faces: Face[] }[] = []
  rows.forEach(row => {
    const face = fruitOf(row)
    const crop = face?.kind !== 'fruit' ? 'none' : face.crop
    const hit = crop === 'none' ? undefined : groups.find(g => g.crop === crop && sameProduct(g.head, row))
    if (hit === undefined) {
      groups.push({ head: row, crop, faces: face === undefined ? [] : [face] })
      return
    }
    hit.faces.push(face as Face)
  })
  return groups.map(g => (g.faces.length > 1 ? withFruitFaces(g.head, g.faces) : g.head))
}

const MILL_LIST = collapse(MILL_ROWS)
const JAM_LIST = collapse(JAM_ROWS)
const STILL_LIST = collapse(STILL_ROWS)
const BARREL_LIST = collapse(BARREL_ROWS)

export function recipesOf(m: MachineId): readonly Recipe[] {
  if (m === 'mill') return MILL_LIST
  if (m === 'jam') return JAM_LIST
  if (m === 'still') return STILL_LIST
  if (m === 'barrel') return BARREL_LIST
  if (m === 'grinder') return [GRINDER, GRINDER_NAMED]
  if (m === 'furnace') return FURNACE_ROWS
  if (m === 'infuser') return INFUSER_ROWS
  if (m === 'refuel') return REFUEL_ROWS
  return [
    COMPOST_FRUIT,
    COMPOST_WEED,
    COMPOST_GRASS,
    COMPOST_ROTTEN,
    COMPOST_MUSHROOM,
    COMPOST_ASH,
    COMPOST_WOOD,
    COMPOST_SEEDS,
    COMPOST_DEAD,
  ]
}

function sameIdentity(a: Face, b: Face): boolean {
  if (a.kind === 'fruit' && b.kind === 'fruit') return a.crop === b.crop && a.named === b.named
  if (a.kind === 'jam' && b.kind === 'jam') return a.crop === b.crop && a.named === b.named && a.infused === b.infused
  if (a.kind === 'seeds' && b.kind === 'seeds') return a.crop === b.crop && a.named === b.named
  if (a.kind === 'graft' && b.kind === 'graft') return a.crop === b.crop && a.named === b.named
  if (a.kind === 'spirit' && b.kind === 'spirit') {
    return a.spirit === b.spirit && (a.spirit === 'mixed' || a.named === b.named) && a.infused === b.infused
  }
  if (a.kind === 'cask' && b.kind === 'cask') return a.cask === b.cask && a.named === b.named && a.infused === b.infused
  if (a.kind === 'oil' && b.kind === 'oil') return a.infused === b.infused
  if (a.kind === 'extract' && b.kind === 'extract') return a.infused === b.infused
  return a.kind === b.kind
}

function oneCrop(faces: readonly Face[]): boolean {
  const first = faces[0]
  if (first.kind !== 'fruit') return false
  return faces.every(f => f.kind === 'fruit' && f.crop === first.crop)
}

function reagentAny(faces: readonly Face[]): boolean {
  return faces.length > 0 && faces.every(f => REAGENTS.some(r => r === f.kind))
}

function takes(input: Ingredient, face: Face): boolean {
  if (input.kind === 'one') return sameIdentity(input.face, face)
  if (reagentAny(input.faces)) return input.faces.some(f => f.kind === face.kind)
  return oneCrop(input.faces) && input.faces.some(f => sameIdentity(f, face))
}

export function recipesShown<M extends string>(rows: readonly Recipe<M>[], flags: ReadonlySet<FeatureFlag>): readonly Recipe<M>[] {
  return rows.filter(r => r.flag === undefined || flags.has(r.flag))
}

export function recipesUsing(face: Face): readonly Recipe[] {
  return MACHINE_IDS.flatMap(id => recipesOf(id).filter(r => r.inputs.some(input => takes(input, face))))
}

export function recipesMaking(face: Face): readonly Recipe[] {
  return MACHINE_IDS.flatMap(id => recipesOf(id).filter(r => sameIdentity(yieldFace(r.out), face)))
}

export function clockText(seconds: number): string {
  return m.hud_clock_sec({ secs: Math.visualRound(seconds) })
}

function recipeSeconds(d: Duration, mul: number, haste: number): number {
  if (d.kind === 'work') return d.seconds / (mul * haste)
  if (d.kind === 'fixed') return d.seconds / haste
  return d.seconds
}

function stage(recipe: Recipe, progress: number, mul: number, haste: number): Craft {
  if (progress >= 1) return { kind: 'ready', recipe }
  return { kind: 'working', recipe, progress, left: (1 - progress) * recipeSeconds(recipe.duration, mul, haste) }
}

function millCraft(c: Mill, mul: number, haste: number): Craft {
  if (c.recipe === 'none') return { kind: 'idle', machine: 'mill' }
  const recipe = MILL_ROWS[MILL_PINS.findIndex(p => p.recipe === c.recipe && p.named === c.named)]
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (millWorking(c)) return stage(recipe, c.progress, mul, haste)
  return { kind: 'filling', recipe, at: 0, have: c.units, need: millNeed(c.recipe) }
}

function jamCraft(c: JamMachine, mul: number, haste: number): Craft {
  if (c.crop === 'none') return { kind: 'idle', machine: 'jam' }
  const recipe = JAM_ROWS[JAM_PINS.findIndex(p => p.crop === c.crop && p.named === c.named)]
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (jamWorking(c)) return stage(recipe, c.progress, mul, haste)
  if (c.fruit < JAM_IN) return { kind: 'filling', recipe, at: 0, have: c.fruit, need: JAM_IN }
  return { kind: 'filling', recipe, at: 1, have: c.sugar, need: jamSugar(c.crop, c.named) }
}

function stillRow(load: StillBatch): Recipe {
  if (load.kind === 'spray') return STILL_SPRAY
  if (spiritKind(load.feed) === 'mixed') return MIXED_STILL
  return STILL_ROWS[STILL_PINS.findIndex(p => p.crop === load.feed[0].crop && p.named === load.feed[0].named)]
}

function stillCraft(c: PotStill, mul: number, haste: number): Craft {
  const load = c.load
  if (load.kind === 'empty') return { kind: 'idle', machine: 'still' }
  const recipe = stillRow(load)
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (stillWorking(c)) return stage(recipe, c.progress, mul, haste)
  if (stillReady(c)) return { kind: 'thirsty', recipe }
  return { kind: 'filling', recipe, at: 0, have: stillUnits(load), need: stillNeed(load) }
}

function barrelCraft(c: Barrel): Craft {
  if (c.crop === 'none') return { kind: 'idle', machine: 'barrel' }
  const named = feedNamed(c.feed)
  const recipe = c.crop === 'soybean' ? BARREL_SOY : BARREL_ROWS[BARREL_PINS.findIndex(p => p.crop === c.crop && p.named === named)]
  const n = feedUnits(c.feed)
  const need = barrelNeed(c.crop)
  const mature = barrelMature(c.crop)
  if (n < need) return { kind: 'filling', recipe, at: 0, have: n, need }
  if (!barrelWorking(c) || c.age >= mature) return { kind: 'ready', recipe }
  return { kind: 'working', recipe, progress: c.age / mature, left: mature - c.age }
}

function grinderCraft(c: Grinder, mul: number, haste: number): Craft {
  if (c.crop === 'none') return { kind: 'idle', machine: 'grinder' }
  const recipe: Recipe = {
    ...GRINDER,
    inputs: [{ kind: 'one', face: fruitFace(c.crop, c.named), amount: units(1) }],
    out: {
      kind: 'range',
      faces: [grindProduct(c, 1)],
      min: GRIND_MIN,
      max: GRIND_MAX,
    },
  }
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (c.units < 1) return { kind: 'filling', recipe, at: 0, have: c.units, need: 1 }
  return stage(recipe, c.progress, mul, haste)
}

function compostCraft(c: CompostBox, mul: number, haste: number): Craft {
  if (c.units === 0) return { kind: 'idle', machine: 'compost-box' }
  if (c.units < COMPOST_NEED) return { kind: 'filling', recipe: COMPOST_FRUIT, at: 0, have: c.units, need: COMPOST_NEED }
  return stage(COMPOST_FRUIT, c.progress, mul, haste)
}

function furnaceCraft(c: Furnace, mul: number, haste: number): Craft {
  if (c.units === 0 || c.recipe === 'none') return { kind: 'idle', machine: 'furnace' }
  const recipe = c.recipe === 'bread' ? FURNACE_BREAD : c.recipe === 'roast' ? FURNACE_ROAST : FURNACE_ROWS[0]
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (c.progress >= 1) return { kind: 'ready', recipe }
  const need = furnaceNeed(c.recipe)
  if (c.units < need) return { kind: 'filling', recipe, at: 0, have: c.units, need }
  return stage(recipe, c.progress, mul, haste)
}

function infuserGoodFace(c: Infuser): InfusedItem {
  const lock = c.lock
  if (lock === 'none') throw new Error('infuse')
  if (lock.kind === 'jam') {
    return {
      kind: 'jam',
      crop: lock.crop,
      named: lock.named,
      quality: c.quality,
      count: 1,
      unitSale: c.unitSale,
      infused: false,
    }
  }
  if (lock.kind === 'cask') {
    return {
      kind: 'cask',
      cask: lock.cask,
      named: lock.named,
      quality: c.quality,
      count: 1,
      unitSale: c.unitSale,
      infused: false,
    }
  }
  if (lock.kind === 'oil') return { kind: 'oil', quality: c.quality, count: 1, unitSale: c.unitSale, infused: false }
  if (lock.kind === 'extract') return { kind: 'extract', liters: EXTRACT_BAG_LITERS, capacityLiters: EXTRACT_BAG_LITERS, infused: false }
  if (lock.spirit === 'mixed') {
    return { kind: 'spirit', spirit: 'mixed', named: false, quality: c.quality, count: 1, unitSale: c.unitSale, infused: false }
  }
  return {
    kind: 'spirit',
    spirit: lock.spirit,
    named: lock.named,
    quality: c.quality,
    count: 1,
    unitSale: c.unitSale,
    infused: false,
  }
}

const INFUSER_ROW: { readonly [K in Infusable['kind']]: Recipe } = {
  jam: INFUSER_ROWS[0],
  spirit: INFUSER_ROWS[1],
  cask: INFUSER_ROWS[2],
  oil: INFUSER_ROWS[3],
  extract: INFUSER_ROWS[4],
}

function infuserLive(c: Infuser): Recipe {
  const lock = c.lock
  if (lock === 'none') return INFUSER_ROWS[0]
  const good = infuserGoodFace(c)
  return {
    ...INFUSER_ROW[lock.kind],
    inputs: [{ kind: 'one', face: good, amount: units(INFUSE_IN) }, reagentFor(lock.kind)],
    out: { kind: 'exact', face: { ...good, infused: true }, amount: units(1) },
  }
}

function infuserCraft(c: Infuser, haste: number): Craft {
  const lock = c.lock
  if (lock === 'none') return { kind: 'idle', machine: 'infuser' }
  const recipe = infuserLive(c)
  if (c.inn === 1) return { kind: 'paused', recipe }
  if (c.progress >= 1) return { kind: 'ready', recipe }
  if (infuserWorking(c)) return stage(recipe, c.progress, 1, haste)
  if (c.units < INFUSE_IN) return { kind: 'filling', recipe, at: 0, have: c.units, need: INFUSE_IN }
  const have = INFUSE_REAGENTS[lock.kind].reduce((n, r) => n + c.reagents[r], 0)
  return { kind: 'filling', recipe, at: 1, have, need: INFUSE_REAGENT }
}

function refuelCraft(c: Refuel, haste: number): Craft {
  if (c.timerOn()) return stage(REFUEL_LIVE, c.progress, 1, haste)
  if (c.units === 0) return { kind: 'idle', machine: 'refuel' }
  return { kind: 'filling', recipe: REFUEL_LIVE, at: 0, have: c.units, need: FUEL_BATCH }
}

export function craftState(cell: CraftCell, mul: number, haste = 1): Craft {
  if (cell.kind === 'mill') return millCraft(cell, mul, haste)
  if (cell.kind === 'jam') return jamCraft(cell, mul, haste)
  if (cell.kind === 'still') return stillCraft(cell, mul, haste)
  if (cell.kind === 'barrel') return barrelCraft(cell)
  if (cell.kind === 'grinder') return grinderCraft(cell, mul, haste)
  if (cell.kind === 'furnace') return furnaceCraft(cell, mul, haste)
  if (cell.kind === 'infuser') return infuserCraft(cell, haste)
  if (cell.kind === 'refuel') return refuelCraft(cell, haste)
  return compostCraft(cell, mul, haste)
}

export function craftMachine(craft: Craft): MachineId {
  return craft.kind === 'idle' ? craft.machine : craft.recipe.machine
}
