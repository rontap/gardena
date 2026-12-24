import { STATION_PRICE_STEP, SUGAR_BAG } from '../../defs/items.ts'
import { SKUS } from '../../defs/research.ts'
import {
  ADDITIVE_BAG,
  CHUNK,
  chunkKey,
  chunkRect,
  FACINGS,
  inFade,
  inWorld,
  type AdditiveLevel,
  type ChunkId,
  type Coord,
  ROW_SKU,
  type SeedLevel,
  SKU_FOOT,
} from '../building.ts'
import { generateChunk } from '../gen.ts'
import { packSku, type SkuId } from '../ids.ts'
import { boughtSeedQuality } from '../store.ts'
import { skuItem } from '../item.ts'
import { Act } from '../log.ts'
import { aoe, edgeKey, vertexKey, vertsOf, type Edge, type Sprinkler, type Vertex } from '../pipe.ts'
import { isPlot } from '../plot.ts'
import { maybeSay, NOT_OWNED, readPrompt, TOO_FAR, valvePrompt } from '../prompt.ts'
import { atJob } from '../reach.ts'
import { hitsEdge, hitsVertex } from '../sensor.ts'
import { additiveStoreAt, seedStoreAt } from '../store.ts'
import type { Quarter, Turn } from '../stand.ts'
import type { BuyFail, ExpandFace, Place, World } from '../world.ts'
import { confirmPlace, deleteBuildingBody, pruneVert } from './place.helpers.ts'

export { confirmPlace, deleteBuildingBody }

export function faces(w: World): ExpandFace[] {
  if (!w.done.has('unlock-expand')) return []
  const have = new Set(w.owned.map(chunkKey))
  const seen = new Set<string>()
  const price = w.expandPrice()
  const out: ExpandFace[] = []
  const dirs = [
    { dir: 'n' as const, dcx: 0, dcy: -1 },
    { dir: 'e' as const, dcx: 1, dcy: 0 },
    { dir: 's' as const, dcx: 0, dcy: 1 },
    { dir: 'w' as const, dcx: -1, dcy: 0 },
  ]
  w.owned.forEach(o => {
    const rect = chunkRect(o)
    dirs.forEach(d => {
      const id = { cx: o.cx + d.dcx, cy: o.cy + d.dcy }
      const key = chunkKey(id)
      if (have.has(key) || seen.has(key)) return
      seen.add(key)
      const at =
        d.dir === 'n'
          ? { col: rect.col0 + CHUNK / 2, row: rect.row0 - 1 }
          : d.dir === 'e'
            ? { col: rect.col1, row: rect.row0 + CHUNK / 2 }
            : d.dir === 's'
              ? { col: rect.col0 + CHUNK / 2, row: rect.row1 }
              : { col: rect.col0 - 1, row: rect.row0 + CHUNK / 2 }
      out.push({ id, dir: d.dir, at, price })
    })
  })
  return out
}

export function expandBody(w: World, id: ChunkId): void {
  if (!w.done.has('unlock-expand')) return
  if (w.expandLeft() <= 0) return
  if (w.owned.some(c => c.cx === id.cx && c.cy === id.cy)) return
  if (!w.owned.some(c => Math.abs(c.cx - id.cx) + Math.abs(c.cy - id.cy) === 1)) return
  const price = w.expandPrice()
  if (w.money < price) return
  w.money -= price
  w.owned.push(id)
  w.purchases += 1
  w.dirtyNets()
  w.sprinklerTargetCache.clear()
  w.chunks.set(
    chunkKey(id),
    generateChunk(w.rng, id, w.house, w.pump, w.warehouse, w.postbox, w.silo, w.additives, w.hard.weedChance),
  )
  w.indexAll()
  w.ping()
}

export function placePipeBody(w: World, e: Edge): void {
  if (w.act.place.kind !== 'sku') return
  const id = w.act.place.id
  if (id !== 'buy-pipe' && id !== 'buy-valve') return
  if (w.money < w.skuPrice(id)) return
  if (!w.edgeOwned(e)) return
  if (id === 'buy-pipe') {
    if (w.hasPipe(e)) return
    w.segments.set(edgeKey(e), { at: e, gate: { kind: 'bare' } })
    vertsOf(e).forEach(v => w.netVerts.add(vertexKey(v)))
  } else if (id === 'buy-valve') {
    const seg = w.segmentAt(e)
    if (seg === undefined) {
      const total = w.skuPrice('buy-pipe') + w.skuPrice('buy-valve')
      if (w.money < total) return
      w.segments.set(edgeKey(e), { at: e, gate: { kind: 'valve', open: true } })
      vertsOf(e).forEach(v => w.netVerts.add(vertexKey(v)))
      w.money -= total
      w.dirtyNets()
      w.ping()
      return
    }
    if (seg.gate.kind !== 'bare') return
    seg.gate = { kind: 'valve', open: true }
  }
  w.money -= w.skuPrice(id)
  w.dirtyNets()
  w.ping()
}

export function deletePipeBody(w: World, e: Edge): void {
  if (w.act.place.kind !== 'delete') return
  const seg = w.segmentAt(e)
  if (!w.edgeOwned(e) || seg === undefined) return
  if (seg.gate.kind === 'valve') {
    seg.gate = { kind: 'bare' }
    w.dropWires(wire => hitsEdge(wire.from, e) || hitsEdge(wire.to, e))
  } else {
    w.segments.delete(edgeKey(e))
    pruneVert(w, e)
  }
  w.dirtyNets()
  w.ping()
}

export function placeSprinklerBody(w: World, s: Sprinkler): void {
  const id = sprinklerSku(s)
  if (w.act.place.kind !== 'sku' || w.act.place.id !== id) return
  if (w.money < w.skuPrice(id)) return
  if (!w.vertexOwned(s.at)) return
  if (w.sprinklerAt(s.at) !== undefined) return
  const placed: Sprinkler =
    w.act.place.id === 'buy-sprinkler-vert'
      ? { variant: 'vert', at: s.at, facing: w.act.place.facing, tune: { kind: 'flat' }, inn: 0, hold: 0 }
      : { ...s, inn: 0, hold: 0 }
  if (!aoe(placed).every(c => w.inWorld(c))) return
  w.money -= w.skuPrice(id)
  w.sprinklers.set(vertexKey(placed.at), placed)
  w.sprinklerTargetCache.delete(vertexKey(placed.at))
  w.netVerts.add(vertexKey(placed.at))
  w.dirtyNets()
  w.ping()
}

export function deleteSprinklerBody(w: World, v: Vertex): void {
  if (w.act.place.kind !== 'delete') return
  if (w.sprinklerAt(v) === undefined) return
  w.sprinklers.delete(vertexKey(v))
  w.sprinklerTargetCache.delete(vertexKey(v))
  w.dropWires(wire => hitsVertex(wire.from, v) || hitsVertex(wire.to, v))
  pruneVert(w, v)
  w.dirtyNets()
  w.ping()
}

export function armDeleteBody(w: World): void {
  w.act.place = { kind: 'delete' }
  w.ping()
}

export function rotatePlaceBody(w: World): void {
  if (w.act.place.kind !== 'sku') return
  if (w.act.place.id === 'buy-sprinkler-vert') {
    w.act.place = {
      kind: 'sku',
      id: 'buy-sprinkler-vert',
      facing: w.act.place.facing === 'ns' ? 'ew' : 'ns',
    }
    w.ping()
    return
  }
  if (w.act.place.id === 'buy-sorter') {
    const next = FACINGS[(FACINGS.indexOf(w.act.place.facing) + 1) % FACINGS.length]
    w.act.place = { kind: 'sku', id: 'buy-sorter', facing: next }
    w.ping()
  }
}

export function canTurn(place: Place): boolean {
  return 'turn' in place && SKU_FOOT[place.id] !== undefined
}

export function turnPlace(w: World, by: Turn): void {
  w.commit({ a: Act.turnPlace, t: w.now, p: w.local, by })
}

export function turnPlaceBody(w: World, by: Turn): void {
  const { place } = w.act
  if (!('turn' in place)) return
  const foot = SKU_FOOT[place.id]
  if (foot === undefined) return
  w.act.place = { ...place, turn: ((place.turn + (foot.w === foot.h ? by : 2)) % 4) as Quarter }
  w.ping()
}

export function clickBody(w: World, at: Coord): 'queued' | 'placed' | 'blocked' | 'noop' {
  if (w.driverVehicle(w.act.id) !== undefined) return 'noop'
  if (!inWorld(at, w.owned)) {
    if (inFade(at, w.owned) && w.act.place.kind === 'none') w.say(NOT_OWNED)
    return 'noop'
  }
  const p = readPrompt(w, at)
  if (p.kind === 'intent') {
    w.enqueueOn(w.act, p.intent)
    return 'queued'
  }
  if (p.kind === 'place') {
    confirmPlace(w, at)
    return 'placed'
  }
  if (w.act.place.kind === 'none' && inWorld(at, w.owned)) maybeSay(w, at, p.text)
  return 'blocked'
}

export function clickValveBody(w: World, e: Edge): void {
  const p = valvePrompt(w, e)
  if (p.kind !== 'intent') return
  w.enqueueOn(w.act, p.intent)
}

export function buyBody(w: World, id: SkuId, at: Coord): BuyFail | undefined {
  if (!w.skuOpen(id)) return undefined
  const made = skuItem(id)
  const field = isFieldSilo(w, at)
  if (made.kind === 'sugar') {
    const price = w.skuPrice(id)
    const store = additiveStoreAt(w, at)
    if (w.money < price) return 'Cannot afford'
    if (store.free < made.liters) return field ? 'Additive silo full' : 'Additive store full'
    w.money -= price
    store.putSugar(made.liters, made.unitSale, made.quality)
    w.ping()
    return undefined
  }
  if (made.kind === 'seeds') {
    const price = w.skuPrice(id)
    const silo = seedStoreAt(w, at)
    if (w.money < price) return 'Cannot afford'
    if (silo.free < made.count) return field ? 'Seeding silo full' : 'Seed silo full'
    w.money -= price
    silo.put(made.crop, false, boughtSeedQuality(w, made.crop), made.count)
    w.ping()
    return undefined
  }
  if (made.kind === 'fertilizer' || made.kind === 'weed-spray') {
    const price = w.skuPrice(id)
    const store = additiveStoreAt(w, at)
    if (w.money < price) return 'Cannot afford'
    if (store.free < made.liters) return field ? 'Additive silo full' : 'Additive store full'
    w.money -= price
    store.putAdditive(made.kind, made.liters)
    w.ping()
    return undefined
  }
  if (id === 'buy-sprinkler-vert') w.act.place = { kind: 'sku', id: 'buy-sprinkler-vert', facing: 'ns' }
  else if (id === 'buy-sorter') w.act.place = { kind: 'sku', id: 'buy-sorter', facing: 'e' }
  else w.act.place = { kind: 'sku', id, turn: 0 }
  w.ping()
  return undefined
}

/**
 * Buys back what left a store, up to the level it held before, one pack or bag at a time. Stops on
 * the first buy that fails, so an empty purse and a full store both end it the same way. A named
 * Variety restocks nothing — no shelf sells one.
 */
export function restockSeedsBody(w: World, at: Coord, before: readonly SeedLevel[]): void {
  const silo = w.cell(at)
  if (silo.kind !== 'silo-seed' || !silo.restock) return
  before.forEach(([crop, was]) => {
    const sku = packSku(crop)
    if (sku === undefined || !w.skuOpen(sku)) return
    const made = skuItem(sku)
    if (made.kind !== 'seeds') return
    for (let i = packsFor(was - silo.baseCount(crop), made.count); i > 0; i--) {
      if (buyBody(w, sku, at) !== undefined) return
    }
  })
}

export function restockAdditivesBody(w: World, at: Coord, before: readonly AdditiveLevel[]): void {
  const store = w.cell(at)
  if (store.kind !== 'silo-spray' || !store.restock) return
  before.forEach(([id, was]) => {
    const sku = ROW_SKU[id]
    if (sku === 'none' || !w.skuOpen(sku)) return
    const bag = id === 'sugar' ? SUGAR_BAG : ADDITIVE_BAG[id]
    for (let i = packsFor(was - store.rowLiters(id), bag); i > 0; i--) {
      if (buyBody(w, sku, at) !== undefined) return
    }
  })
}

function packsFor(missing: number, per: number): number {
  return missing <= 0 ? 0 : Math.ceil(missing / per)
}

export function cancelPlaceBody(w: World): void {
  if (w.act.place.kind === 'none') return
  w.act.place = { kind: 'none' }
  w.ping()
}

export function rightClickBody(w: World, at: Coord): void {
  if (w.act.place.kind !== 'none') {
    cancelPlaceBody(w)
    return
  }
  if (!inWorld(at, w.owned)) return
  if (!isPlot(w.cell(at))) return
  if (w.act.hand.kind !== 'hold') return
  const drop = { act: 'drop' as const, at: { ...at } }
  if (w.act.view === 'first' && !atJob(w, w.act, drop)) {
    w.say(TOO_FAR)
    return
  }
  w.enqueueOn(w.act, drop)
}

export function buyPacksBody(w: World, id: SkuId, at: Coord): void {
  if (buyPacksFail(w, id, at) !== undefined) return
  const made = skuItem(id)
  if (made.kind !== 'seeds') return
  w.money -= packsPrice(w, id)
  seedStoreAt(w, at).put(made.crop, false, boughtSeedQuality(w, made.crop), 5 * made.count)
  w.ping()
}

export function skuPrice(w: World, id: SkuId): number {
  const { price, tab } = SKUS[id]
  const stations = id === 'buy-research-station' ? [...w.machines.values()].filter(at => w.cell(at).kind === 'station').length : 0
  const p = price + STATION_PRICE_STEP * stations
  return w.weather(w.clock.day) === 'drought' && (tab === 'seeds' || tab === 'utility') ? p * 2 : p
}

export function packsPrice(w: World, id: SkuId): number {
  return 5 * w.skuPrice(id) * 0.95
}

export function buyPacksFail(w: World, id: SkuId, at: Coord): BuyFail | 'Locked' | undefined {
  if (!w.skuOpen(id)) return 'Locked'
  const made = skuItem(id)
  if (made.kind !== 'seeds') return 'Locked'
  if (w.money < packsPrice(w, id)) return 'Cannot afford'
  if (seedStoreAt(w, at).free < 5 * made.count) return isFieldSilo(w, at) ? 'Seeding silo full' : 'Seed silo full'
  return undefined
}

function isFieldSilo(w: World, at: Coord): boolean {
  const c = w.cell(at)
  return c.kind === 'silo-seed' || c.kind === 'silo-spray'
}

function sprinklerSku(s: Sprinkler): SkuId {
  if (s.variant === 'basic') return 'buy-sprinkler'
  if (s.variant === 'vert') return 'buy-sprinkler-vert'
  return 'buy-sprinkler-large'
}


