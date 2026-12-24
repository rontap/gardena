import { expect, test } from 'vitest'
import { HOUSE_BASE } from '../sim/building.ts'
import { World } from '../sim/world.ts'
import { Relief } from './relief.ts'

test('first.height - `heightAt` is continuous across the terrain and level under a building', () => {
  const relief = new Relief(new World(3))
  relief.update([HOUSE_BASE])
  const line = Array.from({ length: 4000 }, (_, i) => relief.heightAt(-20 + i / 50, 12.3 + i / 90))
  expect(Math.max(...line) - Math.min(...line)).toBeGreaterThan(0.5)
  line.slice(1).forEach((h, i) => expect(Math.abs(h - line[i])).toBeLessThan(0.05))
  const house = [0.1, 1.7, 3.9].flatMap(x => [0.2, 2.8].map(y => relief.heightAt(HOUSE_BASE.col + x, HOUSE_BASE.row + y)))
  house.forEach(h => expect(h).toBeCloseTo(house[0], 9))
})
