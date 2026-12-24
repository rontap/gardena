import { describe, expect, test } from 'vitest'
import { TOKEN_GOOD_IDS, TOKEN_MONEY, TOKEN_PRICE, TOKEN_UNLOCK, TOKEN_VANILLA_SEEDS } from '../../defs/tokens.ts'
import { bare } from '../plot.ts'
import { World } from '../world.ts'
import { tokenPrice } from './tokens.ts'

function vanilla(w: World): number {
  return w.silo.seeds.filter(s => s.crop === 'vanilla' && !s.named).reduce((n, s) => n + s.count, 0)
}

describe('tokens.buy', () => {
  test('tokens.buy', () => {
    const w = new World(1)
    TOKEN_GOOD_IDS.forEach(id => {
      const research = TOKEN_UNLOCK[id]
      if (research !== 'start') w.done.add(research)
    })
    w.tokens = 1
    w.buyToken('rotary-shovel')
    expect(w.tokens).toBe(1)
    expect(w.postbox.slots.every(s => s.kind === 'empty')).toBe(true)

    w.tokens = 20
    w.buyToken('freezer-large')
    expect(w.prizeFreezers).toBe(1)
    expect(w.seats[0].place).toEqual({ kind: 'sku', id: 'buy-freezer-large', turn: 0 })
    w.buyToken('electric-chainsaw')
    expect(w.postbox.slots[0]).toMatchObject({ kind: 'hold', item: { kind: 'axe', id: 'electric-chainsaw' } })
    w.buyToken('truffle')
    expect(w.postbox.slots[1]).toMatchObject({ kind: 'hold', item: { kind: 'truffle' } })
    const had = vanilla(w)
    w.buyToken('vanilla')
    expect(vanilla(w)).toBe(had + TOKEN_VANILLA_SEEDS)
    w.purchases = 3
    expect(tokenPrice(w, 'expansion')).toBe(TOKEN_PRICE.expansion + 3)
    w.buyToken('expansion')
    expect(w.prizeSlots).toBe(1)
    const spent = TOKEN_PRICE['freezer-large'] + TOKEN_PRICE['electric-chainsaw'] + TOKEN_PRICE.truffle + TOKEN_PRICE.vanilla + TOKEN_PRICE.expansion + 3
    expect(w.tokens).toBe(20 - spent)
  })
})

describe('tokens.warehouse', () => {
  test('tokens.warehouse - A Produce Warehouse costs tokens and money; placing takes the one bought, demolishing gives it back.', () => {
    const w = new World(1)
    w.done.add('unlock-silos')
    w.tokens = TOKEN_PRICE.warehouse
    w.money = TOKEN_MONEY.warehouse
    w.buyToken('warehouse')
    expect(w.tokens).toBe(0)
    expect(w.money).toBe(0)
    expect(w.prizeWarehouses).toBe(1)
    const at = { col: 10, row: 20 }
    for (let row = -1; row <= 3; row++) {
      for (let col = -1; col <= 3; col++) w.setCell({ col: at.col + col, row: at.row + row }, bare('soft', 0))
    }
    w.confirmPlace(at)
    expect(w.warehouses).toHaveLength(2)
    expect(w.prizeWarehouses).toBe(0)
    w.armDelete()
    w.click(at)
    expect(w.warehouses).toHaveLength(1)
    expect(w.prizeWarehouses).toBe(1)
  })
})

describe('tokens.research', () => {
  test('tokens.research', () => {
    const w = new World(1)
    w.tokens = 20
    w.buyToken('electric-chainsaw')
    expect(w.tokens).toBe(20)
    w.done.add('unlock-hardened-tools')
    w.buyToken('electric-chainsaw')
    expect(w.tokens).toBe(20 - TOKEN_PRICE['electric-chainsaw'])
  })
})
