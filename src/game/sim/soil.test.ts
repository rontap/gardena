// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import {describe, expect, test} from 'vitest'
import {m} from '../../paraglide/messages.js'
import {DIG_HARD_SPAN} from '../defs/items.ts'
import {HAPPY_START} from '../defs/crops.ts'
import {DOOR, HOUSE_BASE, Rock, Tree} from './building.ts'
import { HARDNESS } from '../defs/rules.ts'
import {FERT_PLOT_MAX, makeTreeSoil, SOIL_WATER_MAX, SOIL_WATER_MID, Soil, TREE_FERT_MAX, TREE_WATER_MAX, TREE_WATER_MID} from './soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import {bare, isPavingSite} from './plot.ts'
import {goodness, groundOf, hardnessOf, HARD_MAX} from './noise.ts'
import {World} from './world.ts'
import {sproutGrass} from './feature-field/field.ts'

const AT = {col: 10, row: 12}

describe('soil.tree', () => {
    test('soil.tree', () => {
        const w = new World()
        const below = {col: AT.col, row: AT.row + 1}
        const soil = makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE)
        const tree = new Tree('apple', {shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2}, soil, HAPPY_START, 1)
        w.setCell(AT, tree)
        w.setCell(below, tree)
        const atCell = w.cell(AT)
        const belowCell = w.cell(below)
        expect(atCell).toBe(tree)
        expect(belowCell).toBe(tree)
        expect(atCell.kind === 'tree' && atCell.soil).toBe(soil)
        expect(belowCell.kind === 'tree' && belowCell.soil).toBe(soil)
        expect(soil.waterMax).toBe(TREE_WATER_MAX)
        expect(soil.waterMid).toBe(TREE_WATER_MID)
        expect(soil.fertMax).toBe(TREE_FERT_MAX)
        soil.soak(100)
        expect(soil.water).toBe(TREE_WATER_MAX)
        expect(soil.drowning(1)).toBe(true)
        soil.drink(TREE_WATER_MAX)
        expect(soil.water).toBe(0)
        expect(soil.drowning(1)).toBe(false)
        soil.soak(TREE_WATER_MID + 0.01)
        expect(soil.drowning(1)).toBe(true)
        soil.feed(100)
        expect(soil.fertilizer).toBe(TREE_FERT_MAX)
        const tilled = new Soil(1, 1, WEED_CHANCE)
        expect(tilled.waterMax).toBe(SOIL_WATER_MAX)
        expect(tilled.waterMid).toBe(SOIL_WATER_MID)
        expect(tilled.fertMax).toBe(FERT_PLOT_MAX)
        tilled.soak(100)
        expect(tilled.water).toBe(SOIL_WATER_MAX)
        expect(tilled.drowning(1)).toBe(true)
    })
})

describe('soil.hardness', () => {
    test('soil.hardness - untilled carries a continuous hardness alongside its tier, and the two never disagree: groundOf(1 - hardness) === ground. Generation writes 1 - goodness. Clearing a rock or a tree writes the soft baseline 0.', () => {
        const w = new World(7)
        for (let col = 4; col < 28; col++) {
            for (let row = 4; row < 28; row++) {
                const c = w.cell({col, row})
                if (c.kind !== 'untilled') continue
                expect(groundOf(1 - c.hardness)).toBe(c.ground)
                if (Math.hypot(col - DOOR.col, row - DOOR.row) <= 12) continue
                expect(c.hardness).toBeCloseTo(hardnessOf(goodness(w.rng, col, row)), 10)
            }
        }
        const soft = bare('soft', 0)
        expect(soft.kind === 'untilled' && soft.hardness).toBe(0)
        expect(groundOf(1 - 0)).toBe('soft')
    })

    test('soil.dig - shovel time is workSeconds x (1 + DIG_HARD_SPAN x hardness). No step at a tier boundary: two cells either side of HARD_MAX differ by the noise, not by the tier.', () => {
        const w = new World()
        const dig = (hardness: number) => {
            w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 40, workSeconds: 1}}
            w.setCell(AT, bare(groundOf(1 - hardness), hardness))
            w.seats[0].actor.x = 10.5
            w.seats[0].actor.y = 12.5
            w.click(AT)
            const head = w.seats[0].queue[0]
            expect(head).toBeDefined()
            w.tick(1 / 60)
            const total = w.seats[0].workTotal
            w.seats[0].queue.length = 0
            w.seats[0].workLeft = 0
            w.seats[0].workTotal = 0
            return total
        }
        expect(dig(0)).toBeCloseTo(1, 5)
        expect(dig(0.4)).toBeCloseTo(1 + DIG_HARD_SPAN * 0.4, 5)
        const justSoft = 1 - HARD_MAX - 0.001
        const justHard = 1 - HARD_MAX + 0.001
        expect(Math.abs(dig(justHard) - dig(justSoft))).toBeLessThan(0.01)
    })
})

describe('tiles.paving', () => {
    test('tiles.paving - Paving is `World.paving`, not a `Cover`. It survives under a building and is deleted only once nothing stands on the cell: fence, then building, then paving.', () => {
        const w = new World(1)
        w.unlockAll()
        const at = {col: 10, row: 20}
        w.setCell(at, bare('soft', 0))
        w.money = 999
        w.buy('buy-tile-paved')
        w.confirmPlace(at)
        expect(w.pavingAt(at)).toBe('paved')
        expect(w.cell(at).kind).toBe('untilled')

        w.money = 999
        w.buy('buy-chest')
        w.confirmPlace(at)
        expect(w.cell(at).kind).toBe('chest')
        expect(w.pavingAt(at)).toBe('paved')

        w.armDelete()
        w.confirmPlace(at)
        expect(w.cell(at).kind).toBe('untilled')
        expect(w.pavingAt(at)).toBe('paved')

        w.click(at)
        expect(w.pavingAt(at)).toBe('none')
    })

    test('tiles.paving-grass - placing paving on grass cover sets that cover to bare', () => {
        const w = new World(1)
        w.unlockAll()
        const at = {col: 10, row: 22}
        w.setCell(at, {kind: 'untilled', ground: 'soft', hardness: 0, cover: {kind: 'grass', variant: 0}})
        w.money = 999
        w.buy('buy-tile-paved')
        w.confirmPlace(at)
        expect(w.pavingAt(at)).toBe('paved')
        expect(w.cell(at)).toEqual({kind: 'untilled', ground: 'soft', hardness: 0, cover: {kind: 'bare'}})
    })

    test('tiles.paving-site - Paving lays on untilled ground that is not Very hard, or under a solid building, never on tilled soil, a burrow, a rock, a tree, or Very hard soil. Paving over paving replaces it.', () => {
        const w = new World(1)
        w.unlockAll()
        const soft = {col: 10, row: 21}
        const tilled = {col: 11, row: 21}
        const hard = {col: 12, row: 21}
        w.setCell(soft, bare('soft', 0))
        w.setCell(tilled, {kind: 'empty', soil: new Soil(1, 1, 0.03)})
        w.setCell(hard, bare('very-hard', 0.9))
        expect(isPavingSite(w.cell(soft))).toBe(true)
        expect(isPavingSite(w.cell(tilled))).toBe(false)
        expect(isPavingSite(w.cell(hard))).toBe(false)
        expect(isPavingSite(w.cell({col: HOUSE_BASE.col, row: HOUSE_BASE.row}))).toBe(true)
        expect(isPavingSite(new Rock({shape: 'rect', col: 0, row: 0, w: 1, h: 1}))).toBe(false)
        w.money = 999
        w.buy('buy-tile-cobble')
        w.confirmPlace(soft)
        expect(w.pavingAt(soft)).toBe('cobble')
        w.money = 999
        w.buy('buy-tile-asphalt')
        w.confirmPlace(soft)
        expect(w.pavingAt(soft)).toBe('asphalt')
        w.money = 999
        w.buy('buy-tile-paved')
        w.confirmPlace(tilled)
        expect(w.pavingAt(tilled)).toBe('none')
        w.money = 999
        w.buy('buy-tile-paved')
        expect(w.prompt(hard).text).toBe(m.prompt_paving_very_hard())
        w.confirmPlace(hard)
        expect(w.pavingAt(hard)).toBe('none')
    })

    test('weeds.grass-pave - wild grass does not sprout on a paved tile', () => {
        const w = new World(1)
        w.forEachCell((at, c) => {
            if (c.kind !== 'untilled') return
            w.setCell(at, {kind: 'untilled', ground: 'soft', hardness: 0, cover: {kind: 'bare'}})
            w.paving.set(`${at.col},${at.row}`, 'paved')
        })
        for (let i = 0; i < 200; i++) {
            w.bigTicks = 50 + i
            sproutGrass(w)
        }
        let grass = 0
        w.forEachCell((_at, c) => {
            if (c.kind === 'untilled' && c.cover.kind === 'grass') grass += 1
        })
        expect(grass).toBe(0)
    })
})

