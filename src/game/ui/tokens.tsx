import { m } from '../../paraglide/messages.js'
import { catalogEntries } from '../defs/catalog.ts'
import { CROPS, cropVariety } from '../defs/crops.ts'
import { RESEARCH } from '../defs/research.ts'
import { TOKEN_GOOD_IDS, TOKEN_MONEY, TOKEN_TRUFFLES, TOKEN_UNLOCK, TOKEN_VANILLA_SEEDS, type TokenGoodId } from '../defs/tokens.ts'
import { prizeTool } from '../sim/feature-contracts/market.ts'
import { tokenFail, tokenGoodShown, tokenPrice, type TokenFail } from '../sim/feature-tokens/tokens.ts'
import type { ResearchId } from '../sim/ids.ts'
import { skuDesc } from '../sim/item.ts'
import type { World } from '../sim/world.ts'
import { EXPAND_LAND, itemInner, skuInner } from '../view/svgs.ts'
import { CalloutHover } from './callout-hover.tsx'
import { Coin, Token } from './frame.tsx'

function failText(fail: TokenFail): string {
  if (fail.kind === 'research') return m.hud_needs_research({ name: RESEARCH[fail.id].name })
  if (fail.kind === 'tokens') return m.hud_not_enough_tokens()
  if (fail.kind === 'money') return m.hud_not_enough_money_short()
  return m.hud_silo_full()
}

export function tokenGoods(world: World): readonly TokenGoodId[] {
  return TOKEN_GOOD_IDS.filter(id => tokenGoodShown(world, id))
}

export function researchTokenGoods(world: World, research: ResearchId): readonly TokenGoodId[] {
  return tokenGoods(world).filter(id => TOKEN_UNLOCK[id] === research)
}

export function tokenName(id: TokenGoodId): string {
  if (id === 'freezer-large') return m.names_sku_buy_freezer_large()
  if (id === 'warehouse') return m.names_sku_buy_warehouse()
  if (id === 'beehive') return m.names_sku_buy_beehive()
  if (id === 'necronomicon') return m.names_sku_buy_necronomicon()
  if (id === 'rotary-shovel') return m.names_shovel_rotary_shovel()
  if (id === 'diamond-pickaxe') return m.names_pickaxe_diamond_pickaxe()
  if (id === 'electric-chainsaw') return m.names_item_electric_chainsaw()
  if (id === 'expansion') return m.hud_expansion()
  if (id === 'vanilla') return m.market_crop_seeds({ crop: cropVariety('vanilla', false) })
  return m.names_item_truffle()
}

function blurb(pace: number, id: string): string {
  const entry = catalogEntries(pace).find(e => e.id === id)
  if (entry === undefined) throw new Error(id)
  return entry.blurb
}

function tokenDesc(id: TokenGoodId, pace: number): string {
  if (id === 'freezer-large') return `${skuDesc('buy-freezer-large', pace)}\n${m.hud_token_place()}`
  if (id === 'warehouse') return `${skuDesc('buy-warehouse', pace)}\n${m.hud_token_place()}`
  if (id === 'beehive') return `${skuDesc('buy-beehive', pace)}\n${m.hud_token_place()}`
  if (id === 'necronomicon') return `${skuDesc('buy-necronomicon', pace)}\n${m.hud_token_place()}`
  if (id === 'expansion') return m.hud_token_expansion()
  if (id === 'vanilla') return `${CROPS.vanilla.desc()}\n${m.hud_token_silo({ n: TOKEN_VANILLA_SEEDS })}`
  return `${blurb(pace, id)}\n${m.hud_token_postbox()}`
}

export function tokenFace(id: TokenGoodId): string {
  if (id === 'freezer-large') return skuInner('buy-freezer-large')
  if (id === 'warehouse') return skuInner('buy-warehouse')
  if (id === 'beehive') return skuInner('buy-beehive')
  if (id === 'necronomicon') return skuInner('buy-necronomicon')
  if (id === 'expansion') return EXPAND_LAND
  if (id === 'vanilla') return itemInner({ kind: 'seeds', crop: 'vanilla', named: false, quality: 0, count: TOKEN_VANILLA_SEEDS })
  if (id === 'truffle') return itemInner({ kind: 'truffle', count: TOKEN_TRUFFLES })
  return itemInner(prizeTool(id))
}

export function TokenCallout({ world, id }: { world: World; id: TokenGoodId }) {
  const fail = tokenFail(world, id)
  return (
    <CalloutHover
      title={tokenName(id)}
      description={
        <>
          <span className="mb-2 block text-xs opacity-60">{m.hud_shelf_tokens()}</span>
          <span>{tokenDesc(id, world.pace)}</span>
          {fail !== undefined && <span className="mt-2 block font-bold text-roof">{failText(fail)}</span>}
        </>
      }
    />
  )
}

export function TokenCard({
  id,
  world,
  onHot,
}: {
  id: TokenGoodId
  world: World
  onHot: (id: TokenGoodId | undefined) => void
}) {
  const off = tokenFail(world, id) !== undefined
  const face = off ? 'cursor-default bg-ink/6 text-ink/35' : 'cursor-pointer bg-dirt text-house hover:bg-dirt-dark'
  return (
    <button
      type="button"
      aria-disabled={off}
      data-token-good={id}
      onPointerEnter={() => onHot(id)}
      onPointerLeave={() => onHot(undefined)}
      onFocus={() => onHot(id)}
      onClick={() => {
        if (off) return
        world.buyToken(id)
      }}
      className={`flex h-full w-full flex-col items-center justify-center gap-0.5 overflow-hidden px-1 py-1.5 text-center ${face}`}
    >
      <svg
        className={`h-10 w-10 shrink-0 ${off ? 'opacity-40' : ''}`}
        viewBox="0 0 24 24"
        dangerouslySetInnerHTML={{ __html: tokenFace(id) }}
      />
      <span className="line-clamp-2 min-h-8 text-sm leading-tight font-semibold">{tokenName(id)}</span>
      <span className="flex gap-2 text-sm tabular-nums">
        <Token n={tokenPrice(world, id)} />
        {TOKEN_MONEY[id] > 0 && <Coin n={TOKEN_MONEY[id]} />}
      </span>
    </button>
  )
}
