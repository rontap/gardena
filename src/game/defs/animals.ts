export type AnimalKind = 'chicken'

export type AnimalRow = {
  price: number
  houseCap: number
  lifeDays: number
  lifeSpread: number
  tilesPer: number
  speed: number
  runSpeed: number
  roam: number
  idleSeconds: number
  eatSeconds: number
  seekWater: number
  seekFood: number
  waterPerSec: number
  foodPerSec: number
  waterTol: number
  foodTol: number
  dayLiters: number
  gainSeconds: number
  sadSeconds: number
  laySeconds: number
  product: 'egg'
  waterStore: number
  feedStore: number
}

export const ANIMALS: { readonly [K in AnimalKind]: AnimalRow } = {
  chicken: {
    price: 30,
    houseCap: 10,
    lifeDays: 12,
    lifeSpread: 2,
    tilesPer: 4,
    speed: 0.8,
    runSpeed: 2.4,
    roam: 3,
    idleSeconds: 3,
    eatSeconds: 4,
    seekWater: 0.55,
    seekFood: 0.5,
    waterPerSec: 0.0048,
    foodPerSec: 0.004,
    waterTol: 0.5,
    foodTol: 0.5,
    dayLiters: 1,
    gainSeconds: 240,
    sadSeconds: 240,
    laySeconds: 200,
    product: 'egg',
    waterStore: 40,
    feedStore: 10,
  },
}

export const FEED_VALUE = { grass: 0.25, fruit: 0.6, weed: 0.2, seeds: 0.15, grassSeeds: 0.05 } as const
export const NAMED_FEED = 0.2

export const HOUSE_PIPE_RATE = 0.5
export const COOP_PRICE = 60
export const EGG_ROT_SECONDS = 1200
export const EGG_SALE = 15
export const DRINK_SECONDS = 2.5
export const OUT_GAP = 0.8
export const CALL_TILES = 4.5
