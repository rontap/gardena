import { CASK_OF, SPIRIT_OF, type GrownCrop, type JamCrop } from '../sim/ids.ts'
import type { Item } from '../sim/item.ts'

export declare const Plain: false
export type Plain = typeof Plain

export declare const Named: true
export type Named = typeof Named

export declare const Mixed: 'mixed'
export type Mixed = typeof Mixed

export type Fruit<C extends GrownCrop, N extends boolean = Plain> = {
  readonly kind: 'fruit'
  readonly crop: C
  readonly named: N
}

export type FruitCtor<C extends GrownCrop> = {
  <N extends boolean>(named: N): Fruit<C, N>
  readonly pattern: 'fruit'
  readonly kind: 'fruit'
  readonly crop: C
  materialize(): Fruit<C, Plain>
}

export declare const Carrot: FruitCtor<'carrot'>
export declare const Potato: FruitCtor<'potato'>
export declare const Wheat: FruitCtor<'wheat'>
export declare const Tomato: FruitCtor<'tomato'>
export declare const Apple: FruitCtor<'apple'>
export declare const Apricot: FruitCtor<'apricot'>
export declare const Cherry: FruitCtor<'cherry'>
export declare const Olive: FruitCtor<'olive'>
export declare const Grape: FruitCtor<'grape'>
export declare const Raspberry: FruitCtor<'raspberry'>
export declare const Vanilla: FruitCtor<'vanilla'>
export declare const SugarCane: FruitCtor<'sugar-cane'>
export declare const Chilli: FruitCtor<'chilli'>
export declare const Soybean: FruitCtor<'soybean'>
export declare const Lavender: FruitCtor<'lavender'>
export declare const Coffee: FruitCtor<'coffee'>

export type Carrot<N extends boolean = Plain> = Fruit<'carrot', N>
export type Potato<N extends boolean = Plain> = Fruit<'potato', N>
export type Wheat<N extends boolean = Plain> = Fruit<'wheat', N>
export type Tomato<N extends boolean = Plain> = Fruit<'tomato', N>
export type Apple<N extends boolean = Plain> = Fruit<'apple', N>
export type Apricot<N extends boolean = Plain> = Fruit<'apricot', N>
export type Cherry<N extends boolean = Plain> = Fruit<'cherry', N>
export type Olive<N extends boolean = Plain> = Fruit<'olive', N>
export type Grape<N extends boolean = Plain> = Fruit<'grape', N>
export type Raspberry<N extends boolean = Plain> = Fruit<'raspberry', N>
export type Vanilla<N extends boolean = Plain> = Fruit<'vanilla', N>
export type SugarCane<N extends boolean = Plain> = Fruit<'sugar-cane', N>
export type Chilli<N extends boolean = Plain> = Fruit<'chilli', N>
export type Soybean<N extends boolean = Plain> = Fruit<'soybean', N>
export type Lavender<N extends boolean = Plain> = Fruit<'lavender', N>
export type Coffee<N extends boolean = Plain> = Fruit<'coffee', N>

export type Distill = {
  readonly potato: { readonly kind: 'spirit'; readonly spirit: (typeof SPIRIT_OF)['potato'] }
  readonly apricot: { readonly kind: 'spirit'; readonly spirit: (typeof SPIRIT_OF)['apricot'] }
  readonly grape: { readonly kind: 'cask'; readonly cask: (typeof CASK_OF)['grape'] }
  readonly apple: { readonly kind: 'cask'; readonly cask: (typeof CASK_OF)['apple'] }
}

export type DistillCrop = keyof Distill

export type Alcohol<C> = C extends Mixed
  ? { readonly kind: 'spirit'; readonly spirit: 'mixed'; readonly named: Plain }
  : C extends Fruit<infer Crop extends DistillCrop, infer N>
    ? Distill[Crop] & { readonly named: N }
    : never

export type Jam<C> = C extends Fruit<infer Crop extends JamCrop, infer N>
  ? { readonly kind: 'jam'; readonly crop: Crop; readonly named: N }
  : never

export type Oil = { readonly kind: 'oil' }
export type Flour = { readonly kind: 'flour' }
export type Bread = { readonly kind: 'bread' }

export declare const Alcohol: ((
  of: { crop: DistillCrop; named?: boolean } | Mixed,
) => Distill[DistillCrop] | Distill[DistillCrop] & { named: boolean } | { kind: 'spirit'; spirit: 'mixed' }) & {
  readonly pattern: 'alcohol'
}

export declare const Jam: ((
  of: { crop: JamCrop; named?: boolean },
) => { kind: 'jam'; crop: JamCrop } | { kind: 'jam'; crop: JamCrop; named: boolean }) & {
  readonly pattern: 'jam'
  readonly kind: 'jam'
}

export declare const Oil: Oil

export declare const Flour: Flour
export declare const Bread: Bread

export declare const BaseProduce: readonly [typeof Carrot, typeof Potato, typeof Wheat]
export declare const MidProduce: readonly [typeof Tomato, typeof Apple, typeof Apricot]
export declare const AdvProduce: readonly [typeof Cherry, typeof Olive, typeof Grape, typeof Raspberry]
export declare const NamedProduce: readonly [Fruit<'apple', Named>, Fruit<'cherry', Named>]
export declare const OfftypeNamedProduce: readonly [
  Fruit<'potato', Named>,
  Fruit<'wheat', Named>,
  Fruit<'tomato', Named>,
  Fruit<'raspberry', Named>,
  Fruit<'grape', Named>,
  Fruit<'apricot', Named>,
  Fruit<'olive', Named>,
]
export declare const Produce: readonly [
  ...typeof BaseProduce,
  ...typeof MidProduce,
  ...typeof AdvProduce,
  ...typeof OfftypeNamedProduce,
]
export declare const Alcohols: readonly [
  Distill['potato'],
  Distill['apricot'],
  Distill['grape'],
  Distill['apple'],
  { readonly kind: 'spirit'; readonly spirit: 'mixed' },
]
export declare const SpecialtyAlcohol: readonly [
  Distill['apricot'] & { readonly named: Named },
  Distill['grape'] & { readonly named: Named },
]
export declare const Processed: readonly [
  Jam<Cherry>,
  Jam<Raspberry>,
  Jam<Tomato>,
  Jam<Apricot>,
  Jam<Grape>,
  Oil,
  Bread,
]
export declare const SpecialtyProcessed: readonly [Jam<Raspberry<Named>>, Jam<Tomato<Named>>]
export declare const Utility: readonly [typeof Vanilla, typeof SugarCane, typeof Chilli, typeof Soybean, typeof Lavender, typeof Coffee]

type Pin<P> = P extends { readonly named: boolean } | { readonly kind: 'flour' } | { readonly kind: 'oil' } | { readonly kind: 'bread' }
  ? P
  : P & { readonly named: Plain }

type Keys = 'kind' | 'crop' | 'named' | 'spirit' | 'cask' | 'infused'
type Fields<P> = Pick<P, Extract<keyof P, Keys>>

export type Infer<P> = P extends readonly (infer U)[]
  ? Infer<U>
  : P extends FruitCtor<infer C>
    ? Extract<Item, { kind: 'fruit'; crop: C }>
    : P extends { readonly pattern: 'alcohol' }
      ? Extract<Item, { kind: 'spirit' } | { kind: 'cask' }>
      : P extends { readonly pattern: 'jam' }
        ? Extract<Item, { kind: 'jam' }>
        : P extends { readonly infused: true }
          ? Extract<Item, Fields<P> & { infused: true }>
          : Extract<Item, Fields<P>>

export type Get<P> = P extends readonly unknown[]
  ? { readonly [I in keyof P]: Get<P[I]> }
  : P extends { materialize: () => infer R }
    ? R
    : P extends { readonly pattern: 'alcohol' }
      ? Get<typeof Alcohols>
      : Pin<P>

export type BaseProduce = Get<(typeof BaseProduce)[number]>
export type MidProduce = Get<(typeof MidProduce)[number]>
export type AdvProduce = Get<(typeof AdvProduce)[number]>
export type NamedProduce = (typeof NamedProduce)[number]
export type OfftypeNamedProduce = (typeof OfftypeNamedProduce)[number]
export type Produce = Get<(typeof Produce)[number]>
export type Alcohols = Pin<(typeof Alcohols)[number]>
export type SpecialtyAlcohol = (typeof SpecialtyAlcohol)[number]
export type Processed = (typeof Processed)[number]
export type SpecialtyProcessed = (typeof SpecialtyProcessed)[number]
export type Utility = Get<(typeof Utility)[number]>

export type GoodGroup =
  | Produce
  | NamedProduce
  | Alcohols
  | SpecialtyAlcohol
  | Processed
  | SpecialtyProcessed
  | Utility

export type Line<G extends GoodGroup = GoodGroup> = G & { readonly amount: number }

export declare const Fruits: {
  readonly carrot: typeof Carrot
  readonly potato: typeof Potato
  readonly wheat: typeof Wheat
  readonly tomato: typeof Tomato
  readonly apple: typeof Apple
  readonly apricot: typeof Apricot
  readonly cherry: typeof Cherry
  readonly olive: typeof Olive
  readonly grape: typeof Grape
  readonly raspberry: typeof Raspberry
  readonly vanilla: typeof Vanilla
  readonly 'sugar-cane': typeof SugarCane
  readonly chilli: typeof Chilli
  readonly soybean: typeof Soybean
  readonly lavender: typeof Lavender
  readonly coffee: typeof Coffee
}

export declare const Infused: ((inner: object) => object) & { readonly infused: true }

export declare function get<P>(pattern: P): Get<P>
export declare function is(value: Item | GoodGroup): <P>(pattern: P) => boolean
export declare function matching<P>(pattern: P): (value: Item | GoodGroup) => value is Infer<P>
