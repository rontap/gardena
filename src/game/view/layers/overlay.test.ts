import { describe, expect, test } from 'vitest'
import { m } from '../../../paraglide/messages.js'
import { POND_FAR, POND_NEAR, pondSizeMul } from '../../defs/pond.ts'
import { Plant } from '../../sim/plant.ts'
import { pondLine, pondReachTiles, pondWaterOf } from '../../sim/pond.ts'
import { makeSensor } from '../../sim/sensor.ts'
import { Soil } from '../../sim/soil.ts'
import { World } from '../../sim/world.ts'
import { bare } from '../../sim/plot.ts'
import { dropUnit, sensorWashCells } from './overlay.ts'

const O = { col: 4, row: 18 }

function k(at: { col: number; row: number }): string {
  return `${at.col},${at.row}`
}

function clear(w: World, col0: number, row0: number, n: number): void {
  for (let row = row0; row < row0 + n; row++) {
    for (let col = col0; col < col0 + n; col++) {
      w.setCell({ col, row }, bare('soft', 0))
    }
  }
}

function armFence(w: World): void {
  w.done.add('unlock-landscaping')
  w.money = 999
  w.buy('buy-fence')
}

function lay(w: World, cells: { col: number; row: number }[]): void {
  armFence(w)
  cells.forEach(at => w.confirmPlace(at))
}

function ring3(c: number, r: number): { col: number; row: number }[] {
  return [-1, 0, 1].flatMap(dr =>
    [-1, 0, 1].filter(dc => dc !== 0 || dr !== 0).map(dc => ({ col: c + dc, row: r + dr })),
  )
}

describe('view.overlay', () => {
  test('Fenceable sensor wash is the watched set, not a hardcoded 3×3. On a fence with fenceEnclosures empty: no wash.', () => {
    const hole = { col: O.col + 1, row: O.row + 1 }
    const closed = new World(1)
    clear(closed, O.col, O.row, 3)
    const fences = ring3(hole.col, hole.row)
    lay(closed, fences)
    const on = fences[0]
    closed.setCell(on, makeSensor('sensor-water', { shape: 'rect', col: on.col, row: on.row, w: 1, h: 1 }))
    expect(sensorWashCells(closed, on, false).map(k)).toEqual([k(hole)])
    const open = new World(1)
    clear(open, O.col, O.row, 3)
    const openFences = fences.filter(at => at.col !== hole.col || at.row !== hole.row + 1)
    lay(open, openFences)
    const gapFence = openFences[0]
    open.setCell(gapFence, makeSensor('sensor-water', { shape: 'rect', col: gapFence.col, row: gapFence.row, w: 1, h: 1 }))
    expect(sensorWashCells(open, gapFence, false)).toEqual([])
    const inside = new World(1)
    inside.setCell(hole, makeSensor('sensor-water', { shape: 'rect', col: hole.col, row: hole.row, w: 1, h: 1 }))
    const around = sensorWashCells(inside, hole, false)
    expect(around).toHaveLength(8)
    expect(around.some(c => c.col === hole.col && c.row === hole.row)).toBe(false)
    const plate = new World(1)
    plate.setCell(hole, makeSensor('vehicle-detector', { shape: 'rect', col: hole.col, row: hole.row, w: 1, h: 1 }))
    expect(sensorWashCells(plate, hole, true)).toHaveLength(9)
  })

  test('Unarmed hover of a range-reader uses the watched set.', () => {
    const at = { col: O.col, row: O.row }
    const w = new World(1)
    w.setCell(at, makeSensor('sensor-water', { shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 }))
    expect(sensorWashCells(w, at, false)).toHaveLength(8)
    w.setCell(at, makeSensor('vehicle-detector', { shape: 'rect', col: at.col, row: at.row, w: 1, h: 1 }))
    expect(sensorWashCells(w, at, true)).toHaveLength(9)
  })

  test('The Water need lens marks every tile of a Pond reach where a plot is or could be, tilled or untilled, but not infertile or paved ground, with a drop that grows with the litres per day, and the tooltip line carries that rate.', () => {
    const pond = { col: 16, row: 22 }
    const growing = { col: pond.col + 1, row: pond.row }
    const bareFar = { col: pond.col + 2, row: pond.row }
    const empty = { col: pond.col, row: pond.row + 1 }
    const infertile = { col: pond.col - 1, row: pond.row }
    const paved = { col: pond.col, row: pond.row - 1 }
    const w = new World(1)
    w.setCell(pond, { kind: 'pond' })
    w.setCell(growing, { kind: 'growing', soil: new Soil(1, 1, 0), plant: new Plant('carrot', false, 0) })
    w.setCell(bareFar, bare('soft', 0))
    w.setCell(empty, { kind: 'empty', soil: new Soil(1, 1, 0) })
    w.setCell(infertile, { kind: 'infertile' })
    w.setCell(paved, bare('soft', 0))
    w.paving.set(k(paved), 'cobble')
    const keys = pondReachTiles(w).map(t => k(t.at))
    expect(keys).toEqual(expect.arrayContaining([k(growing), k(bareFar), k(empty)]))
    expect(keys).not.toContain(k(infertile))
    expect(keys).not.toContain(k(paved))
    expect(keys).not.toContain(k(pond))
    const nearRate = POND_NEAR.perDay * pondSizeMul(1)
    const farRate = POND_FAR.perDay * pondSizeMul(1)
    const nearWater = pondWaterOf(w, growing)
    expect(nearWater?.perDay).toBe(nearRate)
    expect(pondWaterOf(w, bareFar)?.perDay).toBe(farRate)
    expect(dropUnit(POND_NEAR.perDay)).toBeGreaterThan(dropUnit(POND_FAR.perDay))
    expect(dropUnit(POND_FAR.perDay)).toBeGreaterThan(dropUnit(farRate))
    expect(dropUnit(farRate)).toBeGreaterThanOrEqual(1)
    expect(nearWater && pondLine(w, nearWater)).toBe(m.hud_pond_water({ n: Math.round(nearRate * 100) / 100 }))
  })
})
