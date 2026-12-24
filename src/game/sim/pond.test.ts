import { describe, expect, test } from 'vitest'
import { m } from '../../paraglide/messages.js'
import { DOOR, isReserved, type Coord } from './building.ts'
import { canShovel } from './feature-field/field.helpers.ts'
import { dump, parse } from './feature-save/save.ts'
import { CLEAR, GEN, isPond } from './gen.ts'
import { makeShovel } from './item.ts'
import { goodness, HARD_MAX } from './noise.ts'
import { bare, isFenceSite, isPavingSite } from './plot.ts'
import { placeSolidOk, readPrompt } from './prompt.ts'
import { SKUS } from '../defs/research.ts'
import { World } from './world.ts'

GEN.noPond = false

const AT = { col: 16, row: 22 }
const key = (at: Coord): string => `${at.col},${at.row}`

describe('pond.bridge', () => {
  test('pond.bridge - Paving lays on a pond only where every paved pond tile keeps paved pond neighbours on one axis; demolishing it leaves the pond.', () => {
    const w = new World(3)
    w.money = 1000
    const east = { col: AT.col + 1, row: AT.row }
    const north = { col: AT.col + 1, row: AT.row - 1 }
    ;[AT, east, north].forEach(at => w.setCell(at, { kind: 'pond' }))
    w.act.place = { kind: 'sku', id: 'buy-tile-cobble', turn: 0 }
    w.confirmPlace(AT)
    w.confirmPlace(east)
    expect(w.pavingAt(AT)).toBe('cobble')
    expect(w.pavingAt(east)).toBe('cobble')
    expect(readPrompt(w, north).text).toBe(m.prompt_bridge_straight())
    w.confirmPlace(north)
    expect(w.pavingAt(north)).toBe('none')
    w.act.place = { kind: 'delete' }
    w.confirmPlace(AT)
    expect(w.pavingAt(AT)).toBe('none')
    expect(w.cell(AT).kind).toBe('pond')
  })
})

describe('pond.tools', () => {
  test('pond.tools - Dig pond turns untilled ground with no paving into a Pond and refuses other ground; Landfill turns a Pond into soft untilled bare ground; each takes its price.', () => {
    const w = new World(3)
    w.money = 1000
    const next = { col: AT.col + 1, row: AT.row }
    w.setCell(AT, bare('very-hard', 0.9))
    w.setCell(next, bare('soft', 0))
    w.paving.set(key(next), 'cobble')
    w.act.place = { kind: 'sku', id: 'buy-dig-pond', turn: 0 }
    w.confirmPlace(AT)
    expect(w.cell(AT).kind).toBe('pond')
    expect(w.money).toBe(1000 - SKUS['buy-dig-pond'].price)
    w.confirmPlace(next)
    expect(w.cell(next).kind).toBe('untilled')
    w.setCell(next, { kind: 'infertile' })
    expect(readPrompt(w, next).text).toBe(m.prompt_ponds_need_untilled())
    w.act.place = { kind: 'sku', id: 'buy-landfill', turn: 0 }
    expect(readPrompt(w, next).text).toBe(m.prompt_landfill_need_pond())
    w.confirmPlace(AT)
    expect(w.cell(AT)).toEqual(bare('soft', 0))
    expect(w.money).toBe(1000 - SKUS['buy-dig-pond'].price - SKUS['buy-landfill'].price)
  })
})

describe('pond.gen', () => {
  test('Ponds come in groups of at least four tiles, on soft ground, clear of the door, and the starting land holds exactly those tiles.', () => {
    const w = new World(3)
    const found: Coord[] = []
    for (let row = -40; row < 72; row++) for (let col = -40; col < 72; col++) if (isPond(w.rng, { col, row })) found.push({ col, row })
    expect(found.length).toBeGreaterThan(0)
    found.forEach(at => {
      expect(goodness(w.rng, at.col, at.row)).toBeGreaterThan(HARD_MAX)
      expect(Math.hypot(at.col - DOOR.col, at.row - DOOR.row)).toBeGreaterThanOrEqual(CLEAR)
      const group = [at]
      const seen = new Set([key(at)])
      for (const p of group) {
        ;[
          { col: p.col + 1, row: p.row },
          { col: p.col - 1, row: p.row },
          { col: p.col, row: p.row + 1 },
          { col: p.col, row: p.row - 1 },
        ]
          .filter(n => !seen.has(key(n)) && isPond(w.rng, n))
          .forEach(n => {
            seen.add(key(n))
            group.push(n)
          })
      }
      expect(group.length).toBeGreaterThanOrEqual(4)
    })
    for (let row = 0; row < 32; row++) {
      for (let col = 0; col < 32; col++) {
        if (isReserved({ col, row })) continue
        expect(w.cell({ col, row }).kind === 'pond').toBe(isPond(w.rng, { col, row }))
      }
    }
  })
})

describe('pond.block', () => {
  test('A pond refuses planting, building and fencing, takes paving only as `pond.bridge` allows, says so in the prompt, and is saved.', () => {
    const w = new World(3)
    w.setCell(AT, { kind: 'pond' })
    const c = w.cell(AT)
    expect(placeSolidOk(w, AT)).toBe(false)
    expect(isPavingSite(c)).toBe(false)
    expect(isFenceSite(c)).toBe(false)
    w.act = w.seats[0]
    w.seats[0].hand = { kind: 'hold', item: makeShovel('shovel') }
    expect(canShovel(w, AT)).toBe(false)
    expect(readPrompt(w, AT)).toEqual({ kind: 'blocked', text: m.prompt_pond_dig() })
    w.seats[0].hand = { kind: 'hold', item: { kind: 'seeds', crop: 'carrot', named: false, quality: 0, count: 5 } }
    expect(readPrompt(w, AT)).toEqual({ kind: 'blocked', text: m.prompt_pond_dig() })
    w.money = 100000
    w.act.place = { kind: 'sku', id: 'buy-chest', turn: 0 }
    expect(readPrompt(w, AT)).toEqual({ kind: 'blocked', text: m.prompt_pond_place() })
    const round = parse(JSON.stringify(dump(w)))
    expect(round.ok).toBe(true)
    if (!round.ok) return
    expect(round.world.cell(AT).kind).toBe('pond')
  })
})
