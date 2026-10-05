import { EARLY_FRUIT, GRANDMA_DAY, NECRO_GOLD, NECRO_PAGE_POINT, PAGES, PAGE_IDS, pageWant } from '../../defs/necronomicon.ts'
import type { Coord, Necronomicon } from '../building.ts'
import { takeCount } from '../feature-machines/machine.ts'
import { GRANDMA_IDS, isTreeId, type Grandma, type PageId, type SupperId } from '../ids.ts'
import { Alcohol, Apricot, Bread, Grape, is, Keknyelu, Klosterneuburger } from '../../defs/contracts.ts'
import type { Item } from '../item.ts'
import type { World } from '../world.ts'
import type { PageClaim, PageState } from './necronomicon.h.ts'

export function pageFilled(book: Necronomicon, id: PageId): number {
  if (id === 'crop') return book.cropCount
  if (id === 'early-fruit') return book.fruit.length
  if (id === 'ash') return book.ash
  if (id === 'agaric') return book.agaric
  if (id === 'tree-fruit') return book.treeFruit
  if (id === 'jam') return book.jam
  if (id === 'alcohol') return book.alcohol
  if (id === 'tool') return book.tool ? 1 : 0
  if (id === 'ceo') return book.ceo ? 1 : 0
  if (id === 'supper') return book.supper.length
  return book.gold
}

export function pageDone(book: Necronomicon, id: PageId): boolean {
  return book.done.includes(id)
}

export function pageFull(book: Necronomicon, id: PageId): boolean {
  return pageFilled(book, id) >= pageWant(id)
}

export function pageOpen(w: World, book: Necronomicon, id: PageId): boolean {
  const lock = PAGES[id].lock
  return book.done.length >= lock.pages && lock.research.every(r => w.done.has(r))
}

export function pageState(book: Necronomicon, id: PageId): PageState {
  return { id, have: pageFilled(book, id), want: pageWant(id), done: pageDone(book, id), crop: id === 'crop' ? book.crop : 'none' }
}

export function pageStates(w: World, book: Necronomicon): PageState[] {
  return PAGE_IDS.filter(id => pageOpen(w, book, id)).map(id => pageState(book, id))
}

export function pagesHidden(w: World, book: Necronomicon): boolean {
  return PAGE_IDS.some(id => !pageOpen(w, book, id))
}

export function ritualReady(w: World, book: Necronomicon): boolean {
  return PAGE_IDS.some(id => pageOpen(w, book, id) && !pageDone(book, id) && pageFull(book, id))
}

export function supperOf(item: Item): SupperId | undefined {
  if (is(item)(Bread)) return 'bread'
  if (is(item)(Alcohol(Apricot(Klosterneuburger)))) return 'palinka'
  if (is(item)(Alcohol(Grape(Keknyelu)))) return 'wine'
  return undefined
}

function prizeTool(item: Item): boolean {
  return (
    (item.kind === 'shovel' && item.id === 'rotary-shovel') ||
    (item.kind === 'pickaxe' && item.id === 'diamond-pickaxe') ||
    (item.kind === 'axe' && item.id === 'electric-chainsaw')
  )
}

export function pageClaim(book: Necronomicon, item: Item, id: PageId): PageClaim | undefined {
  const room = pageWant(id) - pageFilled(book, id)
  if (pageDone(book, id) || room <= 0) return undefined
  if (id === 'tool') return prizeTool(item) ? { page: 'tool', n: 1 } : undefined
  if (id === 'supper') {
    const good = supperOf(item)
    return good === undefined || book.supper.includes(good) ? undefined : { page: 'supper', n: 1, good }
  }
  if (!('count' in item) || item.count <= 0) return undefined
  const n = Math.min(room, item.count)
  if (id === 'ash') return item.kind === 'ash' ? { page: 'ash', n } : undefined
  if (id === 'agaric') return item.kind === 'fly-agaric' ? { page: 'agaric', n } : undefined
  if (id === 'jam') return item.kind === 'jam' ? { page: 'jam', n } : undefined
  if (id === 'alcohol') return item.kind === 'spirit' || item.kind === 'cask' ? { page: 'alcohol', n } : undefined
  if (item.kind !== 'fruit' || item.cut) return undefined
  if (id === 'early-fruit') {
    return EARLY_FRUIT.includes(item.crop) && !book.fruit.includes(item.crop)
      ? { page: 'early-fruit', n: 1, crop: item.crop }
      : undefined
  }
  if (id === 'tree-fruit') return isTreeId(item.crop) ? { page: 'tree-fruit', n } : undefined
  if (id === 'crop') return book.crop === 'none' || book.crop === item.crop ? { page: 'crop', n, crop: item.crop } : undefined
  return undefined
}

export function applyClaim(book: Necronomicon, claim: PageClaim, n: number): void {
  if (claim.page === 'ash') {
    book.ash += n
    return
  }
  if (claim.page === 'agaric') {
    book.agaric += n
    return
  }
  if (claim.page === 'tree-fruit') {
    book.treeFruit += n
    return
  }
  if (claim.page === 'jam') {
    book.jam += n
    return
  }
  if (claim.page === 'alcohol') {
    book.alcohol += n
    return
  }
  if (claim.page === 'tool') {
    book.tool = true
    return
  }
  if (claim.page === 'supper') {
    book.supper.push(claim.good)
    return
  }
  if (claim.page === 'early-fruit') {
    book.fruit.push(claim.crop)
    return
  }
  book.crop = claim.crop
  book.cropCount += n
}

export function openClaim(w: World, book: Necronomicon, item: Item): PageClaim | undefined {
  return PAGE_IDS.filter(id => pageOpen(w, book, id))
    .map(id => pageClaim(book, item, id))
    .find(claim => claim !== undefined)
}

export function feedBook(w: World, book: Necronomicon, item: Item): number {
  const claim = openClaim(w, book, item)
  if (claim === undefined) return 0
  applyClaim(book, claim, claim.n)
  return claim.n
}

export function bookOf(w: World): Necronomicon | undefined {
  return w.necronomicon === 'none' ? undefined : w.necronomicon
}

export function canSacrifice(w: World, at: Coord): boolean {
  if (w.act.hand.kind !== 'hold') return false
  const c = w.cell(at)
  if (c.kind !== 'necronomicon') return false
  return openClaim(w, c, w.act.hand.item) !== undefined
}

export function doSacrifice(w: World, at: Coord): void {
  if (w.act.hand.kind !== 'hold') return
  const book = w.cell(at)
  if (book.kind !== 'necronomicon') return
  const claim = openClaim(w, book, w.act.hand.item)
  if (claim === undefined) return
  applyClaim(book, claim, claim.n)
  if (takeCount(w.act.hand.item, claim.n)) w.act.hand = { kind: 'empty' }
  w.track(at, book)
}

export function sacrificeGoldBody(w: World): void {
  const book = bookOf(w)
  if (book === undefined) return
  if (!pageOpen(w, book, 'gold') || book.done.includes('gold')) return
  if (book.gold >= NECRO_GOLD || w.money < NECRO_GOLD) return
  w.money -= NECRO_GOLD
  book.gold = NECRO_GOLD
  w.ping()
}

export function sacrificeCeoBody(w: World): void {
  const book = bookOf(w)
  if (book === undefined) return
  if (w.ceo !== 'received' || book.ceo) return
  book.ceo = true
  w.contracts.rep = 0
  w.ping()
}

export function ritualBody(w: World): void {
  const book = bookOf(w)
  if (book === undefined) return
  if (w.clock.phase() !== 'twilight') return
  const ready = PAGE_IDS.filter(id => pageOpen(w, book, id) && !pageDone(book, id) && pageFull(book, id))
  if (ready.length === 0) return
  ready.forEach(id => book.done.push(id))
  if (w.ceo === 'locked' && pageOpen(w, book, 'ceo')) w.ceo = 'unlocked'
  w.grantPoints(NECRO_PAGE_POINT * ready.length)
  w.ping()
}

export function grandmaAt(day: number): Grandma {
  return GRANDMA_IDS.reduce((best, beat) => (day >= GRANDMA_DAY[beat] ? beat : best), 'well' as Grandma)
}

export function advanceGrandma(w: World, endedDay: number): void {
  const next = grandmaAt(endedDay)
  if (GRANDMA_IDS.indexOf(next) <= GRANDMA_IDS.indexOf(w.grandma)) return
  const beats = GRANDMA_IDS.slice(GRANDMA_IDS.indexOf(w.grandma) + 1, GRANDMA_IDS.indexOf(next) + 1)
  w.grandma = next
  beats.forEach(b => w.grandmaUnseen.push(b))
}
