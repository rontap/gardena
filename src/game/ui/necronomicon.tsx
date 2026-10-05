import { m } from '../../paraglide/messages.js'
import { CROP_NAME } from '../defs/crops.ts'
import { EARLY_FRUIT, NECRO_GOLD, PAGE_IDS, PAGES, SUPPER } from '../defs/necronomicon.ts'
import type { Coord } from '../sim/building.ts'
import { pageOpen, pagesHidden, pageState, pageStates, ritualReady } from '../sim/feature-necronomicon/necronomicon.ts'
import type { PageState } from '../sim/feature-necronomicon/necronomicon.h.ts'
import type { GrownCrop, SupperId } from '../sim/ids.ts'
import type { Item } from '../sim/item.ts'
import type { World } from '../sim/world.ts'
import { fruitInner, itemInner } from '../view/svgs.ts'
import { Bar } from './frame.tsx'
import { Shell } from './store.tsx'

export function NecronomiconUi({
  world,
  at,
  onClose,
}: {
  world: World
  at: Coord
  onClose: () => void
}) {
  const book = world.cell(at)
  if (book.kind !== 'necronomicon') return null
  const pages = pageStates(world, book)
  const shown = world.cheatPages ? PAGE_IDS.map(id => pageState(book, id)) : pages
  const twilight = world.clock.phase() === 'twilight'
  const ready = ritualReady(world, book)
  const reason = !twilight
    ? m.necro_ritual_wait()
    : !ready
      ? m.necro_ritual_nothing()
      : ''
  return (
    <Shell title={m.necro_title()} onClose={onClose} className="h-[min(88vh,48rem)] w-[34rem]">
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="shrink-0 text-sm leading-relaxed text-ink/70">{m.necro_intro()}</div>
        <div className="scroll-pane flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {shown.map(p => (
            <PageRow
              key={p.id}
              page={p}
              shut={!pageOpen(world, book, p.id)}
              book={{ fruit: book.fruit, supper: book.supper }}
            />
          ))}
          {!world.cheatPages && pagesHidden(world, book) && <div className="text-sm text-ink/55">{m.necro_more()}</div>}
        </div>
        <div className="flex shrink-0 flex-col gap-3">
          <GoldRow world={world} have={book.gold} open={pages.some(p => p.id === 'gold')} done={book.done.includes('gold')} />
          {pages.some(p => p.id === 'ceo') && !book.ceo && <CeoRow world={world} />}
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={reason !== ''}
              onClick={() => world.performRitual()}
              className="h-9 flex-1 bg-grape text-sm font-semibold text-house disabled:bg-ink/10 disabled:text-ink/40"
            >
              {m.necro_ritual()}
            </button>
          </div>
          {reason !== '' && <div className="text-sm text-ink/55">{reason}</div>}
          <div className="text-sm text-ink/55">{m.necro_footer()}</div>
        </div>
      </div>
    </Shell>
  )
}

function PageRow({
  page,
  shut,
  book,
}: {
  page: PageState
  shut: boolean
  book: { fruit: readonly GrownCrop[]; supper: readonly SupperId[] }
}) {
  const name =
    page.id === 'crop' && page.crop !== 'none'
      ? m.necro_page_crop_name_locked({ crop: CROP_NAME[page.crop]() })
      : PAGES[page.id].name
  return (
    <div className={`flex flex-col gap-1 px-3 py-2 ${shut ? 'border border-dashed border-ink/30' : 'bg-ink/6'} ${page.done ? 'opacity-55' : ''}`}>
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-ink">{name}</span>
        <span className="shrink-0 text-sm text-ink/55">
          {shut
            ? m.necro_page_shut()
            : page.done
              ? m.necro_page_done()
              : m.necro_progress({ have: page.have, want: page.want })}
        </span>
      </div>
      <div className="text-sm leading-relaxed text-ink/70">{PAGES[page.id].blurb}</div>
      {page.id === 'early-fruit' ? (
        <FruitRow given={book.fruit} />
      ) : page.id === 'supper' ? (
        <SupperRow given={book.supper} />
      ) : (
        <Bar value={page.have / page.want} color="bg-grape" track="bg-ink/20" className="h-1.5" />
      )}
    </div>
  )
}

function FruitRow({ given }: { given: readonly GrownCrop[] }) {
  return (
    <div className="flex items-center gap-1">
      {EARLY_FRUIT.map(crop => (
        <svg
          key={crop}
          className={`h-6 w-6 ${given.includes(crop) ? '' : 'opacity-25 grayscale'}`}
          viewBox="0 0 24 24"
          dangerouslySetInnerHTML={{ __html: fruitInner(crop) }}
        />
      ))}
    </div>
  )
}

const SUPPER_FACE: { readonly [K in SupperId]: Item } = {
  palinka: { kind: 'spirit', spirit: 'brandy', variety: 'klosterneuburger', quality: 0, count: 1, unitSale: 0, infused: false },
  wine: { kind: 'cask', cask: 'wine', variety: 'keknyelu', quality: 0, count: 1, unitSale: 0, infused: false },
  bread: { kind: 'bread', quality: 0, count: 1, unitSale: 0 },
}

function SupperRow({ given }: { given: readonly SupperId[] }) {
  return (
    <div className="flex items-center gap-1">
      {SUPPER.map(good => (
        <svg
          key={good}
          className={`h-6 w-6 ${given.includes(good) ? '' : 'opacity-25 grayscale'}`}
          viewBox="0 0 24 24"
          dangerouslySetInnerHTML={{ __html: itemInner(SUPPER_FACE[good]) }}
        />
      ))}
    </div>
  )
}

function GoldRow({
  world,
  have,
  open,
  done,
}: {
  world: World
  have: number
  open: boolean
  done: boolean
}) {
  if (!open || done || have >= NECRO_GOLD) return null
  const short = world.money < NECRO_GOLD
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={short}
        onClick={() => world.sacrificeGold()}
        className="flex h-9 items-center justify-center gap-2 bg-dirt text-sm font-semibold text-house disabled:bg-ink/10 disabled:text-ink/40"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: itemInner({ kind: 'treasure', coins: NECRO_GOLD }) }} />
        {m.necro_gold_pay({ amount: NECRO_GOLD })}
      </button>
      {short && <div className="text-sm text-ink/55">{m.necro_gold_short()}</div>}
    </div>
  )
}

function CeoRow({ world }: { world: World }) {
  const ready = world.ceo === 'received'
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={!ready}
        onClick={() => world.sacrificeCeo()}
        className="flex h-9 items-center justify-center gap-2 bg-dirt text-sm font-semibold text-house disabled:bg-ink/10 disabled:text-ink/40"
      >
        {m.necro_ceo_pay()}
      </button>
      {!ready && <div className="text-sm text-ink/55">{m.necro_ceo_wait()}</div>}
    </div>
  )
}
