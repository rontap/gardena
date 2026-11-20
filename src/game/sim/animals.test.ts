import { describe, expect, test } from 'vitest'
import { DAY_SECONDS } from './clock.ts'
import { RULES_NORMAL } from '../defs/rules.ts'
import { buyAnimal, penOf } from './feature-animals/animals.ts'
import { dump, parse } from './feature-save/save.ts'
import { bare } from './plot.ts'
import { DT_MAX, World } from './world.ts'

const C0 = 20
const R0 = 14
const N = 8
const COOP = { col: 22, row: 16 }

function pen(): World {
  const w = new World(1, undefined, RULES_NORMAL, ['DLC_BnB'])
  for (let row = R0; row < R0 + N; row++) for (let col = C0; col < C0 + N; col++) w.setCell({ col, row }, bare('soft', 0))
  w.done.add('unlock-landscaping')
  w.money = 9999
  w.buy('buy-fence')
  for (let row = R0; row < R0 + N; row++)
    for (let col = C0; col < C0 + N; col++) {
      if (row === R0 || row === R0 + N - 1 || col === C0 || col === C0 + N - 1) w.confirmPlace({ col, row })
    }
  w.buy('buy-chicken-coop')
  w.confirmPlace(COOP)
  return w
}

describe('animals smoke', () => {
  test('a Chicken coop in a closed fence keeps its chickens in the pen, they lay eggs, and the save loads back', () => {
    const w = pen()
    const coop = w.cell(COOP)
    expect(coop.kind).toBe('chicken-coop')
    if (coop.kind !== 'chicken-coop') return
    expect(penOf(w, coop)).toBeDefined()
    for (let i = 0; i < 3; i++) expect(buyAnimal(w, coop)).toBe(true)
    coop.water = 40
    coop.feed = 10
    for (let s = 0; s < (DAY_SECONDS * 2) / DT_MAX; s++) w.tick(DT_MAX)
    coop.animals.forEach(a => {
      if (a.inside) return
      expect(a.x >= C0 + 1 && a.x < C0 + N - 1 && a.y >= R0 + 1 && a.y < R0 + N - 1).toBe(true)
    })
    expect(w.drops.filter(d => d.item.kind === 'egg').length).toBeGreaterThan(0)
    const loaded = parse(JSON.stringify(dump(w)))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const again = loaded.world.cell(COOP)
    expect(again.kind === 'chicken-coop' && again.animals.length).toBe(coop.animals.length)
  })
})
