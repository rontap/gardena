import { describe, expect, test } from 'vitest'
import {
  AdvProduce,
  Alcohol,
  Apple,
  Apricot,
  Bread,
  Cherry,
  Fruits,
  get,
  Infused,
  is,
  Jam,
  matching,
  MidProduce,
  Named,
  NamedProduce,
  OfftypeNamedProduce,
  Oil,
  Olive,
  Plain,
  Processed,
  Produce,
} from './contracts.ts'

const olive = { kind: 'fruit', crop: 'olive', named: Plain } as const
const pinkLady = { kind: 'fruit', crop: 'apple', named: Named } as const
const oil = { kind: 'oil' } as const
const brandy = { kind: 'spirit', spirit: 'brandy', named: Plain } as const
const kloster = { kind: 'spirit', spirit: 'brandy', named: Named } as const
const jam = { kind: 'jam', crop: 'cherry', named: Plain, infused: false } as const
const jamInfused = { kind: 'jam', crop: 'cherry', named: Plain, infused: true } as const

describe('contracts.is', () => {
  test('crop root matches Plain and Named; applied pins it', () => {
    expect(is(olive)(Olive)).toBe(true)
    expect(is(olive)(Olive(Plain))).toBe(true)
    expect(is(olive)(Olive(Named))).toBe(false)
    expect(is(olive)(Oil)).toBe(false)
    expect(is(pinkLady)(Apple)).toBe(true)
    expect(is(pinkLady)(Apple(Plain))).toBe(false)
    expect(is(pinkLady)(Apple(Named))).toBe(true)
    expect(is(pinkLady)(MidProduce)).toBe(true)
    expect(is(olive)(AdvProduce)).toBe(true)
    expect(is(olive)(MidProduce)).toBe(false)
  })

  test('Oil is kind-only', () => {
    expect(is(oil)(Oil)).toBe(true)
    expect(is(oil)(Processed)).toBe(true)
    expect(is({ kind: 'bread' })(Bread)).toBe(true)
    expect(is({ kind: 'bread' })(Processed)).toBe(true)
    expect(is(olive)(Oil)).toBe(false)
    expect(is(olive)(Olive(Named))).toBe(false)
    expect(is(olive)(Fruits.olive)).toBe(true)
  })

  test('Alcohol root matches every alcohol; Alcohol(Apricot) is brandy, Plain or Named', () => {
    expect(is(brandy)(Alcohol)).toBe(true)
    expect(is(kloster)(Alcohol)).toBe(true)
    expect(is(brandy)(Alcohol(Apricot))).toBe(true)
    expect(is(kloster)(Alcohol(Apricot))).toBe(true)
    expect(is(kloster)(Alcohol(Apricot(Plain)))).toBe(false)
    expect(is(kloster)(Alcohol(Apricot(Named)))).toBe(true)
    expect(is(olive)(Alcohol)).toBe(false)
    expect(is(brandy)(Jam)).toBe(false)
  })

  test('Infused pins infused; Jam still matches both', () => {
    expect(is(jam)(Jam)).toBe(true)
    expect(is(jamInfused)(Jam)).toBe(true)
    expect(is(jam)(Infused)).toBe(false)
    expect(is(jamInfused)(Infused)).toBe(true)
    expect(is(jamInfused)(Infused(Jam))).toBe(true)
    expect(is(jamInfused)(Infused(Jam(Cherry)))).toBe(true)
    expect(is(jam)(Infused(Jam))).toBe(false)
  })

  test('matching is is flipped for filter', () => {
    expect([olive, pinkLady].filter(matching(Olive))).toEqual([olive])
  })

  test('OfftypeNamedProduce is Produce; NamedProduce is produce-purpose', () => {
    const bintje = { kind: 'fruit', crop: 'potato', named: Named } as const
    const arbequina = { kind: 'fruit', crop: 'olive', named: Named } as const
    expect(is(bintje)(OfftypeNamedProduce)).toBe(true)
    expect(is(bintje)(Produce)).toBe(true)
    expect(is(bintje)(NamedProduce)).toBe(false)
    expect(is(arbequina)(OfftypeNamedProduce)).toBe(true)
    expect(is(pinkLady)(NamedProduce)).toBe(true)
    expect(is(pinkLady)(OfftypeNamedProduce)).toBe(false)
  })
})

describe('contracts.get', () => {
  test('get pins an omitted `named` to Plain; applied identity is unchanged', () => {
    expect(get(Alcohol(Apricot))).toEqual({ kind: 'spirit', spirit: 'brandy', named: Plain })
    expect(get(Apricot(Named))).toEqual({
      kind: 'fruit',
      crop: 'apricot',
      named: Named,
    })
    expect(get(Apple)).toEqual({ kind: 'fruit', crop: 'apple', named: Plain })
    expect(get(MidProduce)).toEqual([
      { kind: 'fruit', crop: 'tomato', named: Plain },
      { kind: 'fruit', crop: 'apple', named: Plain },
      { kind: 'fruit', crop: 'apricot', named: Plain },
    ])
    expect(get(Oil)).toEqual({ kind: 'oil' })
    expect(get(Bread)).toEqual({ kind: 'bread' })
  })
})
