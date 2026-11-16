// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, test } from 'vitest'
import { SORT_LEN } from '../../defs/items.ts'
import { Sorter, sorterBase, sorterCells, type Coord, type Facing } from '../building.ts'
import { padDropCells, padTakeCells } from '../feature-vehicles/vehicle.ts'
import { bare } from '../plot.ts'
import { World } from '../world.ts'
import type { Item } from '../item.ts'
import { dump, parse } from '../feature-save/save.ts'

const AT = { col: 10, row: 20 }

function ready(): World {
  const w = new World(1)
  w.unlockAll()
  w.money = 9999
  for (let row = -3; row <= 5; row++) {
    for (let col = -3; col <= 5; col++) w.setCell({ col: AT.col + col, row: AT.row + row }, bare('soft', 0))
  }
  w.drops.length = 0
  return w
}

function build(w: World, facing: Facing): Sorter {
  const c = new Sorter(sorterBase(AT, facing), facing)
  sorterCells(c.base).forEach(p => w.setCell(p, c))
  return c
}

function seeds(named: boolean, count = 4): Item {
  return { kind: 'seeds', crop: 'tomato', named, quality: 0, count }
}

function outCells(c: Sorter): Coord[] {
  return c.storePorts().flatMap(p => (p.role === 'out' ? [p.at] : []))
}

function inCell(c: Sorter): Coord {
  const at = c.storePorts().find(p => p.role === 'in')?.at
  if (at === undefined) throw new Error('in')
  return at
}

describe('sorter.foot', () => {
  test('sorter.foot - The Variety sorter is one cell wide and SORT_LEN long, rotates through four facings, and carries the same instance on every cell. Facing turns the long side: e and w stand it upright, n and s lay it flat.', () => {
    const upright = sorterBase(AT, 'e')
    expect([upright.w, upright.h]).toEqual([1, SORT_LEN])
    const flat = sorterBase(AT, 'n')
    expect([flat.w, flat.h]).toEqual([SORT_LEN, 1])
    const w = ready()
    const c = build(w, 's')
    expect(c.facing).toBe('s')
    expect(sorterCells(c.base)).toHaveLength(SORT_LEN)
    sorterCells(c.base).forEach(p => {
      expect(w.cell(p)).toBe(c)
    })
  })
})

describe('sorter.ports', () => {
  test('sorter.ports - One input port sits beside the middle cell and there is no output port. The vehicle drop pad is that input cell.', () => {
    const w = ready()
    const c = build(w, 'e')
    expect(inCell(c)).toEqual({ col: AT.col - 1, row: AT.row + 1 })
    expect(outCells(c)).toEqual([])
    expect(padDropCells(c)).toEqual([inCell(c)])
    expect(padTakeCells(c)).toEqual([])
  })
})

describe('sorter.takes', () => {
  test('sorter.takes - Seeds, tree seeds, fruit and grafts carry a Variety and sort. Everything else is refused at the input, and a busy sorter refuses a second item.', () => {
    const w = ready()
    const c = build(w, 'e')
    expect(c.accept(seeds(false))).toBe(1)
    expect(c.accept({ kind: 'tree-seed', tree: 'apple', named: false, quality: 0 })).toBe(1)
    expect(c.accept({ kind: 'graft', crop: 'apple', named: true, quality: 0, count: 1 })).toBe(1)
    expect(c.accept({ kind: 'wood', count: 1 })).toBe(0)
    expect(c.accept({ kind: 'flour', quality: 0, count: 1, unitSale: 1 })).toBe(0)
    c.apply(seeds(false), 1)
    expect(c.accept(seeds(false))).toBe(0)
  })
})

describe('sorter.save', () => {
  test('sorter.save - A save keeps the footprint, the facing, the item mid-sort and the progress. Reloading puts the same instance back on all three cells.', () => {
    const w = ready()
    const c = build(w, 'w')
    c.held = seeds(true)
    c.progress = 0.5
    const loaded = parse(JSON.stringify(dump(w)))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const back = loaded.world.cell(AT)
    if (back.kind !== 'sorter') throw new Error('sorter')
    expect(back.facing).toBe('w')
    expect(back.progress).toBe(0.5)
    expect(back.held !== 'none' && back.held.kind === 'seeds' && back.held.named).toBe(true)
    sorterCells(back.base).forEach(p => {
      expect(loaded.world.cell(p)).toBe(back)
    })
  })
})

describe('sorter.demolish', () => {
  test('sorter.demolish - Demolishing clears every cell of the footprint back to bare ground and drops what the machine was holding at the origin.', () => {
    const w = ready()
    const c = build(w, 'e')
    c.held = seeds(false)
    const cells = sorterCells(c.base)
    w.armDelete()
    w.click(AT)
    cells.forEach(p => {
      expect(w.cell(p).kind).toBe('untilled')
    })
    expect(w.drops).toHaveLength(1)
    expect(w.drops[0].item.kind).toBe('seeds')
  })
})
