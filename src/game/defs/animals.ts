export type AnimalKind = 'chicken'

export type AnimalRow = {
  price: number
  houseCap: number
  lifeDays: number
  tilesPer: number
  speed: number
  runSpeed: number
  roam: number
  idleSeconds: number
  eatSeconds: number
  seek: number
  waterPerSec: number
  foodPerSec: number
  waterTol: number
  foodTol: number
  drinkLiters: number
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
    tilesPer: 4,
    speed: 0.8,
    runSpeed: 2.4,
    roam: 3,
    idleSeconds: 3,
    eatSeconds: 4,
    seek: 0.55,
    waterPerSec: 0.006,
    foodPerSec: 0.005,
    waterTol: 0.5,
    foodTol: 0.5,
    drinkLiters: 2,
    gainSeconds: 60,
    sadSeconds: 60,
    laySeconds: 200,
    product: 'egg',
    waterStore: 40,
    feedStore: 10,
  },
}

export const FEED_VALUE = { grass: 0.25, fruit: 0.5, weed: 0.15, seeds: 0.2 } as const

export const HOUSE_PIPE_RATE = 0.5
export const COOP_PRICE = 60
export const EGG_ROT_SECONDS = 1200
export const EGG_SALE = 3
export const DRINK_SECONDS = 2.5
export const OUT_GAP = 0.8
export const CALL_TILES = 4.5
