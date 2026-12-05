import { m } from '../../paraglide/messages.js'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { SHELVES, type Shelf, type ShelfId } from '../defs/shelf.ts'
import type { TokenGoodId } from '../defs/tokens.ts'
import type { SkuId } from '../sim/ids.ts'
import type { World } from '../sim/world.ts'
import { Dock, SearchField, tabRailClass, tabRailListClass } from './frame.tsx'
import { locked, matches, SkuCallout, SkuCard } from './sku-card.tsx'
import { TokenCallout, TokenCard, tokenGoods } from './tokens.tsx'

const WIDTH = 'w-[28rem]'

type BuildTab = ShelfId | 'tokens'

type Hot = { kind: 'sku'; id: SkuId } | { kind: 'token'; id: TokenGoodId } | undefined

type BuildProps = {
  world: World
  onClose: () => void
  query: string
  setQuery: (q: string) => void
  onShelf: (id: ShelfId) => void
}

export function Build({ world, onClose, query, setQuery, onShelf }: BuildProps) {
  const [hot, setHot] = useState<Hot>(undefined)
  const open = SHELVES.filter(s => shown(world, s).length > 0)
  const tokens = world.done.has('unlock-contracts')
  const tabs: readonly BuildTab[] = [...open.map(s => s.id), ...(tokens ? (['tokens'] as const) : [])]
  const [tab, setTab] = useState<BuildTab | undefined>(undefined)
  const at = tab !== undefined && tabs.includes(tab) ? tab : tabs[0]
  const hits = query.trim() === '' ? undefined : found(world, query)
  const onShelfRef = useRef(onShelf)
  onShelfRef.current = onShelf
  useEffect(() => {
    if (at !== undefined && at !== 'tokens') onShelfRef.current(at)
  }, [at])
  const onSku = (id: SkuId | undefined) => setHot(id === undefined ? undefined : { kind: 'sku', id })
  const onToken = (id: TokenGoodId | undefined) => setHot(id === undefined ? undefined : { kind: 'token', id })

  return (
    <Dock
      width={WIDTH}
      title={m.hud_build()}
      onClose={onClose}
      aside={
        hot === undefined ? undefined : hot.kind === 'sku' ? (
          <SkuCallout world={world} id={hot.id} />
        ) : (
          <TokenCallout world={world} id={hot.id} />
        )
      }
      footer={
        <div className="text-sm text-ink/55">
          {footer(at, hits)}
          {world.seats[world.local].place.kind === 'sku' && (
            <span className="mt-1 block text-ink/40">{m.hud_shift_keep()}</span>
          )}
        </div>
      }
    >
      <div className="mb-2">
        <SearchField value={query} onChange={setQuery} placeholder={m.hud_build_hint()} />
      </div>
      {at === undefined ? (
        <div className="py-4 text-sm text-ink/50">{m.hud_nothing_here()}</div>
      ) : (
        <Tabs.Root
          value={hits === undefined ? at : ''}
          orientation="vertical"
          className="flex gap-2"
          onValueChange={v => {
            const id = v as BuildTab
            setTab(id)
            setQuery('')
            setHot(undefined)
            if (id !== 'tokens') onShelf(id)
          }}
        >
          <Tabs.List className={tabRailListClass}>
            {open.map(s => (
              <Tabs.Trigger key={s.id} value={s.id} className={tabRailClass}>
                {s.label()}
              </Tabs.Trigger>
            ))}
            {tokens && (
              <Tabs.Trigger value="tokens" className={tabRailClass}>
                {m.hud_shelf_tokens()}
              </Tabs.Trigger>
            )}
          </Tabs.List>
          {hits !== undefined ? (
            <div className="min-w-0 flex-1">
              <Grid>
                {hits.map(id => (
                  <SkuCard key={id} id={id} world={world} onHot={onSku} onAct={id => world.buy(id)} />
                ))}
              </Grid>
            </div>
          ) : (
            <>
              {open.map(s => (
                <Tabs.Content key={s.id} value={s.id} className="min-w-0 flex-1">
                  <Grid>
                    {s.groups.flatMap(g => sorted(world, g.skus)).map(id => (
                      <SkuCard key={id} id={id} world={world} onHot={onSku} onAct={id => world.buy(id)} />
                    ))}
                  </Grid>
                </Tabs.Content>
              ))}
              {tokens && (
                <Tabs.Content value="tokens" className="min-w-0 flex-1">
                  <Grid>
                    {tokenGoods(world).map(id => (
                      <TokenCard key={id} id={id} world={world} onHot={onToken} />
                    ))}
                  </Grid>
                </Tabs.Content>
              )}
            </>
          )}
        </Tabs.Root>
      )}
    </Dock>
  )
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid auto-rows-[6.75rem] grid-cols-3 gap-1">{children}</div>
}

function shown(world: World, shelf: Shelf): SkuId[] {
  return shelf.groups.flatMap(g => g.skus).filter(id => world.skuShown(id))
}

function sorted(world: World, skus: SkuId[]): SkuId[] {
  return skus.filter(id => world.skuShown(id)).sort((a, b) => Number(locked(world, a)) - Number(locked(world, b)))
}

function found(world: World, query: string): SkuId[] {
  const all = SHELVES.flatMap(s => s.groups.flatMap(g => g.skus))
  return all.filter(id => world.skuShown(id) && matches(id, query, world.pace))
}

function footer(at: BuildTab | undefined, hits: SkuId[] | undefined): string {
  if (hits !== undefined) return hits.length === 0 ? m.hud_nothing_matches() : m.hud_found({ n: hits.length })
  if (at === 'tokens') return m.hud_shelf_tokens_line()
  const shelf = SHELVES.find(s => s.id === at)
  return shelf === undefined ? m.hud_research_opens() : shelf.line()
}
