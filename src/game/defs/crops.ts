import { m } from '../../paraglide/messages.js'
import { NAMED_TOL, TOL_MIN } from './varieties.ts'
import type { CropId, GrownCrop } from '../sim/ids.ts'

export type CropClass = 'root' | 'grain' | 'fruit'

export type CropDef = {
  id: GrownCrop
  cls: CropClass
  desc: () => string
  growSeconds: number
  waterUsePerSec: number
  waterTolerance: number
  waterMidMul: number
  fertTolerance: number
  fertUseMul: number
  weedDropPerDay: number
  sale: number
  seed: number
  rotSeconds: number
  saleMul?: number
}

export const CROPS: { readonly [K in GrownCrop]: CropDef } = {
  carrot: {
    id: 'carrot',
    cls: 'root',
    desc: () => m.catalog_crop_carrot(),
    growSeconds: 90,
    waterUsePerSec: 0.0041667,
    waterTolerance: 0.9,
    waterMidMul: 1,
    fertTolerance: 0.9,
    fertUseMul: 1,
    weedDropPerDay: 0,
    sale: 3,
    seed: 1,
    rotSeconds: 420,
  },
  potato: {
    id: 'potato',
    cls: 'root',
    desc: () => m.catalog_crop_potato(),
    growSeconds: 120,
    waterUsePerSec: 0.0035417,
    waterTolerance: 0.85,
    waterMidMul: 1,
    fertTolerance: 0.85,
    fertUseMul: 1.33,
    weedDropPerDay: 0,
    sale: 5,
    seed: 2,
    rotSeconds: 600,
  },
  wheat: {
    id: 'wheat',
    cls: 'grain',
    desc: () => m.catalog_crop_wheat(),
    growSeconds: 180,
    waterUsePerSec: 0.0041667,
    waterTolerance: 0.75,
    waterMidMul: 1,
    fertTolerance: 0.7,
    fertUseMul: 1.33,
    weedDropPerDay: 0,
    sale: 9,
    seed: 2,
    rotSeconds: 420,
  },
  tomato: {
    id: 'tomato',
    cls: 'fruit',
    desc: () => m.catalog_crop_tomato(),
    growSeconds: 220,
    waterUsePerSec: 0.005625,
    waterTolerance: 0.65,
    waterMidMul: 1,
    fertTolerance: 0.6,
    fertUseMul: 1.33,
    weedDropPerDay: 0,
    sale: 14,
    seed: 3,
    rotSeconds: 300,
  },
  raspberry: {
    id: 'raspberry',
    cls: 'fruit',
    desc: () => m.catalog_crop_raspberry(),
    growSeconds: 300,
    waterUsePerSec: 0.0052083,
    waterTolerance: 0.6,
    waterMidMul: 0.75,
    fertTolerance: 0.55,
    fertUseMul: 1,
    weedDropPerDay: 0,
    sale: 24,
    seed: 4,
    rotSeconds: 160,
  },
  apple: {
    id: 'apple',
    cls: 'fruit',
    desc: () => m.catalog_crop_apple(),
    growSeconds: 600,
    waterUsePerSec: 0.00375,
    waterTolerance: 2.2,
    waterMidMul: 1,
    fertTolerance: 1.35,
    fertUseMul: 0.88,
    weedDropPerDay: 0,
    sale: 8,
    seed: 4,
    rotSeconds: 660,
  },
  grape: {
    id: 'grape',
    cls: 'fruit',
    desc: () => m.catalog_crop_grape(),
    growSeconds: 260,
    waterUsePerSec: 0.0047917,
    waterTolerance: 0.62,
    waterMidMul: 0.75,
    fertTolerance: 0.58,
    fertUseMul: 1,
    weedDropPerDay: 0,
    sale: 18,
    seed: 3,
    rotSeconds: 220,
  },
  vanilla: {
    id: 'vanilla',
    cls: 'fruit',
    desc: () => m.catalog_crop_vanilla(),
    growSeconds: 360,
    waterUsePerSec: 0.00625,
    waterTolerance: 0.42,
    waterMidMul: 0.9,
    fertTolerance: 0.38,
    fertUseMul: 0.75,
    weedDropPerDay: 0,
    sale: 24,
    seed: 8,
    rotSeconds: 600,
    saleMul: 1,
  },
  chilli: {
    id: 'chilli',
    cls: 'fruit',
    desc: () => m.catalog_crop_chilli(),
    growSeconds: 190,
    waterUsePerSec: 0.0027083,
    waterTolerance: 0.58,
    waterMidMul: 1,
    fertTolerance: 0.52,
    fertUseMul: 1.66,
    weedDropPerDay: 0,
    sale: 12,
    seed: 3,
    rotSeconds: 720,
  },
  'sugar-cane': {
    id: 'sugar-cane',
    cls: 'grain',
    desc: () => m.catalog_crop_sugar_cane(),
    growSeconds: 150,
    waterUsePerSec: 0.0091667,
    waterTolerance: 0.55,
    waterMidMul: 1,
    fertTolerance: 0.65,
    fertUseMul: 1.5,
    weedDropPerDay: 0,
    sale: 5,
    seed: 1,
    rotSeconds: 360,
  },
  soybean: {
    id: 'soybean',
    cls: 'grain',
    desc: () => m.catalog_crop_soybean(),
    growSeconds: 240,
    waterUsePerSec: 0.0045,
    waterTolerance: 0.7,
    waterMidMul: 1,
    fertTolerance: 0.8,
    fertUseMul: -0.5,
    weedDropPerDay: 0,
    sale: 6,
    seed: 2,
    rotSeconds: 420,
  },
  lavender: {
    id: 'lavender',
    cls: 'fruit',
    desc: () => m.catalog_crop_lavender(),
    growSeconds: 280,
    waterUsePerSec: 0.0025,
    waterTolerance: 0.45,
    waterMidMul: 0.5,
    fertTolerance: 0.6,
    fertUseMul: 0.5,
    weedDropPerDay: 0,
    sale: 14,
    seed: 4,
    rotSeconds: 500,
  },
  coffee: {
    id: 'coffee',
    cls: 'fruit',
    desc: () => m.catalog_crop_coffee(),
    growSeconds: 400,
    waterUsePerSec: 0.005,
    waterTolerance: 0.6,
    waterMidMul: 0.75,
    fertTolerance: 0.6,
    fertUseMul: 1,
    weedDropPerDay: 0.2,
    sale: 8,
    seed: 6,
    rotSeconds: 400,
  },
  apricot: {
    id: 'apricot',
    cls: 'fruit',
    desc: () => m.catalog_crop_apricot(),
    growSeconds: 480,
    waterUsePerSec: 0.002333,
    waterTolerance: 3.6,
    waterMidMul: 0.65,
    fertTolerance: 1.7,
    fertUseMul: 0.66,
    weedDropPerDay: 0,
    sale: 5,
    seed: 0,
    rotSeconds: 340,
  },
  olive: {
    id: 'olive',
    cls: 'fruit',
    desc: () => m.catalog_crop_olive(),
    growSeconds: 480,
    waterUsePerSec: 0.0015,
    waterTolerance: 1.2,
    waterMidMul: 0.85,
    fertTolerance: 1,
    fertUseMul: 0.5,
    weedDropPerDay: 0,
    sale: 10,
    seed: 0,
    rotSeconds: 540,
  },
  cherry: {
    id: 'cherry',
    cls: 'fruit',
    desc: () => m.catalog_crop_cherry(),
    growSeconds: 480,
    waterUsePerSec: 0.003167,
    waterTolerance: 2.2,
    waterMidMul: 0.8,
    fertTolerance: 1.35,
    fertUseMul: 0.81,
    weedDropPerDay: 0,
    sale: 4,
    seed: 0,
    rotSeconds: 180,
  },
}

export const CLASS_NAME: { readonly [K in CropClass]: () => string } = {
  root: () => m.names_class_root(),
  grain: () => m.names_class_grain(),
  fruit: () => m.names_class_fruit(),
}

export const CROP_NAME: { readonly [K in CropId]: () => string } = {
  carrot: () => m.names_crop_carrot(),
  potato: () => m.names_crop_potato(),
  wheat: () => m.names_crop_wheat(),
  tomato: () => m.names_crop_tomato(),
  raspberry: () => m.names_crop_raspberry(),
  grape: () => m.names_crop_grape(),
  vanilla: () => m.names_crop_vanilla(),
  chilli: () => m.names_crop_chilli(),
  'sugar-cane': () => m.names_crop_sugar_cane(),
  soybean: () => m.names_crop_soybean(),
  lavender: () => m.names_crop_lavender(),
  coffee: () => m.names_crop_coffee(),
  grass: () => m.names_sku_pack_grass(),
  apple: () => m.names_crop_apple(),
  apricot: () => m.names_crop_apricot(),
  olive: () => m.names_crop_olive(),
  cherry: () => m.names_crop_cherry(),
}

export const HAPPY_START = 0.5
export const HAPPY_MAX = 1

export function tolerance(base: number, named: boolean): number {
  const t = named ? base * NAMED_TOL : base
  return t < TOL_MIN ? TOL_MIN : t
}

const NAMED_NAME: { readonly [K in CropId]: (() => string) | undefined } = {
  carrot: undefined,
  potato: () => m.names_variety_bintje(),
  wheat: () => m.names_variety_red_fife(),
  tomato: () => m.names_variety_san_marzano(),
  raspberry: () => m.names_variety_black_raspberry(),
  grape: () => m.names_variety_keknyelu(),
  vanilla: undefined,
  chilli: undefined,
  'sugar-cane': undefined,
  soybean: undefined,
  lavender: undefined,
  coffee: undefined,
  grass: undefined,
  apple: () => m.names_variety_pink_lady(),
  apricot: () => m.names_variety_klosterneuburger(),
  olive: () => m.names_variety_arbequina(),
  cherry: () => m.names_variety_bing(),
}

export function varietyName(crop: CropId): string {
  const name = NAMED_NAME[crop]
  if (name === undefined) throw new Error(crop)
  return name()
}

export function cropVariety(id: CropId, named: boolean): string {
  if (!named) return CROP_NAME[id]()
  return m.names_variety_pair({ crop: CROP_NAME[id](), variety: varietyName(id) })
}

export function freshMul(f: number, full: number): number {
  return f >= full ? 1 : f / full
}
