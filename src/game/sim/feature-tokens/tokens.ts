import { TOKEN_MONEY, TOKEN_PRICE, TOKEN_TRUFFLES, TOKEN_UNLOCK, TOKEN_VANILLA_SEEDS, type TokenGoodId } from '../../defs/tokens.ts'
import { post, prizeTool } from '../feature-contracts/market.ts'
import type { ResearchId } from '../ids.ts'
import { boughtSeedQuality } from '../store.ts'
import type { World } from '../world.ts'

export type TokenFail = { kind: 'research'; id: ResearchId } | { kind: 'tokens' } | { kind: 'money' } | { kind: 'silo' }

export function tokenPrice(w: World, id: TokenGoodId): number {
  return id === 'expansion' ? TOKEN_PRICE.expansion + w.purchases : TOKEN_PRICE[id]
}

export function tokenGoodShown(w: World, id: TokenGoodId): boolean {
  if (id === 'beehive') return w.flags.has('DLC_BnB')
  if (id === 'necronomicon') return w.grandma === 'told' && w.necronomicon === 'none' && w.prizeBooks === 0
  return true
}

export function tokenFail(w: World, id: TokenGoodId): TokenFail | undefined {
  const research = TOKEN_UNLOCK[id]
  if (research !== 'start' && !w.done.has(research)) return { kind: 'research', id: research }
  if (w.tokens < tokenPrice(w, id)) return { kind: 'tokens' }
  if (w.money < TOKEN_MONEY[id]) return { kind: 'money' }
  if (id === 'vanilla' && w.silo.free < TOKEN_VANILLA_SEEDS) return { kind: 'silo' }
  return undefined
}

export function buyTokenBody(w: World, id: TokenGoodId): void {
  if (!tokenGoodShown(w, id) || tokenFail(w, id) !== undefined) return
  w.tokens -= tokenPrice(w, id)
  w.money -= TOKEN_MONEY[id]
  deliver(w, id)
  w.ping()
}

function deliver(w: World, id: TokenGoodId): void {
  if (id === 'freezer-large') {
    w.prizeFreezers += 1
    w.act.place = { kind: 'sku', id: 'buy-freezer-large', turn: 0 }
    return
  }
  if (id === 'warehouse') {
    w.prizeWarehouses += 1
    w.act.place = { kind: 'sku', id: 'buy-warehouse', turn: 0 }
    return
  }
  if (id === 'beehive') {
    w.prizeHives += 1
    w.act.place = { kind: 'sku', id: 'buy-beehive', turn: 0 }
    return
  }
  if (id === 'necronomicon') {
    w.prizeBooks += 1
    w.act.place = { kind: 'sku', id: 'buy-necronomicon', turn: 0 }
    return
  }
  if (id === 'expansion') {
    w.prizeSlots += 1
    return
  }
  if (id === 'vanilla') {
    w.putSilo('vanilla', false, boughtSeedQuality(w, 'vanilla'), TOKEN_VANILLA_SEEDS)
    return
  }
  if (id === 'truffle') {
    post(w, { kind: 'truffle', count: TOKEN_TRUFFLES })
    return
  }
  post(w, prizeTool(id))
}
