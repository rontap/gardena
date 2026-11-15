// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import {describe, expect, test} from 'vitest'
import {m} from '../../paraglide/messages.js'
import {CROPS, freshMul, HAPPY_START} from '../defs/crops.ts'
import {ADDITIVE_CAP_LITERS, PRODUCE_SLOTS, SILO_FIELD_ADDITIVE_CAP, SILO_FIELD_SEED_CAP, CONTAINERS, EXTRACT_SOIL_LITERS, FERT_BAG_LITERS, GRIND_MAX, GRIND_MIN, SILO_SEED_CAP, SPRINKLER_TILE_RATE, GRIND_WORK} from '../defs/items.ts'
import {qualityMul, type VarietyId} from '../defs/varieties.ts'
import {RESEARCH, SKUS} from '../defs/research.ts'
import {SKILL_IDS, SKILLS} from '../defs/skills.ts'
import {type AnnualId, type ResearchId, type SkuId} from './ids.ts'
import {Chest, DOOR, Grinder, HOUSE_BASE, PAD, PUMP_BASE, ADDITIVE_BASE, SILO_BASE, WAREHOUSE_BASE, occupiedCells} from './building.ts'
import {SUGAR_BAG, SUGAR_SHOP} from '../defs/items.ts'
import {dump, parse} from './feature-save/save.ts'
import {fruitMoney, itemLine, makePickaxe, makeShovel, skuLabel, type Hand} from './item.ts'
import {Plant} from './plant.ts'
import {aoe, junction, vertexKey, type Edge} from './pipe.ts'
import {Rock, Tree} from './building.ts'
import {Act} from './log.ts'
import {Rng} from './rng.ts'
import {Clock, days} from './clock.ts'
import { GAME_SPEED, HARDNESS, RULES_NORMAL, type Difficulty } from '../defs/rules.ts'
import {BIG_TICK, makeTreeSoil, Soil, SOIL_TILL_WATER, SOIL_WATER_MID, STUNT, TREE_FERT_MAX, TREE_WATER_MID, GRASS_CHANCE, GRASS_RAMP_START, ramped} from './soil.ts'

const WEED_CHANCE = HARDNESS.normal.weedChance
import {bare} from './plot.ts'
import {SOURCE} from './water.ts'
import {goodness} from './noise.ts'
import {dest} from './queue.ts'
import {fillable} from './nets.ts'
import {DT_MAX, stipendOf as stipendBands, World} from './world.ts'

function stipendOf(endedDay: number): number {
    return stipendBands(endedDay, HARDNESS.normal.stipend)
}
import {SHELF_SKUS, SHELVES} from '../defs/shelf.ts'

const HOME = [{cx: 0, cy: 0}]
const AT = {col: 10, row: 12}
const PUMP_WEST = {col: PUMP_BASE.col, row: PUMP_BASE.row}
const PUMP_EAST = {col: PUMP_BASE.col + 1, row: PUMP_BASE.row}
const PUMP_EDGE: Edge = {axis: 'h', col: PUMP_BASE.col, row: PUMP_BASE.row + 1}
const PUMP_VERTEX = {col: PUMP_BASE.col + 1, row: PUMP_BASE.row + 1}
const PUMP_PLOT = {col: PUMP_BASE.col, row: PUMP_BASE.row + 1}
const PUMP_PLOT_EAST = {col: PUMP_BASE.col + 1, row: PUMP_BASE.row + 1}

function bed(water = SOIL_WATER_MID, fertilizer = 1): Soil {
    return new Soil(water, fertilizer, WEED_CHANCE)
}

function readHand(w: World): Hand {
    return w.seats[0].hand
}

function grindWorld(seed: number): World {
    const w = new World(seed)
    w.setCell(AT, new Grinder({shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 1}))
    w.seats[0].actor.x = AT.col + 0.5
    w.seats[0].actor.y = AT.row + 0.5
    return w
}

function sameEdge(a: Edge, b: Edge): boolean {
    return a.axis === b.axis && a.col === b.col && a.row === b.row
}

function sorted(cs: { col: number; row: number }[]): { col: number; row: number }[] {
    return [...cs].sort((a, b) => a.row - b.row || a.col - b.col)
}

function handOf(w: World): Hand {
    return w.seats[0].hand
}

function siloCount(w: World, crop: AnnualId, variety: VarietyId): number {
    const hit = w.silo.seeds.find(st => st.crop === crop && st.variety === variety)
    if (hit === undefined) return 0
    return hit.count
}

function expectPacked(w: World): void {
    const seen = new Set<string>()
    let empty = false
    w.seats[0].inventory.forEach(slot => {
        if (slot.kind === 'empty') {
            empty = true
            return
        }
        expect(empty).toBe(false)
        if (slot.item.kind === 'seeds' || slot.item.kind === 'fruit') {
            const key = `${slot.item.kind}:${slot.item.crop}:${slot.item.variety}`
            expect(seen.has(key)).toBe(false)
            seen.add(key)
        }
    })
}

describe('beta-1 invariants', () => {
    test('weed and grass chances ramp from -10% over one day of big ticks', () => {
        expect(ramped(WEED_CHANCE, 0, HARDNESS.normal.weedStart)).toBeLessThan(0)
        expect(ramped(GRASS_CHANCE, 0, GRASS_RAMP_START)).toBeLessThan(0)
        expect(ramped(WEED_CHANCE, 12, HARDNESS.normal.weedStart)).toBeCloseTo((HARDNESS.normal.weedStart + (WEED_CHANCE - HARDNESS.normal.weedStart) * 0.5), 9)
        expect(ramped(WEED_CHANCE, 24, HARDNESS.normal.weedStart)).toBeCloseTo(WEED_CHANCE, 12)
        expect(ramped(GRASS_CHANCE, 24, GRASS_RAMP_START)).toBe(GRASS_CHANCE)
    })

    test('no plant tick across sundown', () => {
        const w = new World()
        w.setCell(AT, {kind: 'growing', soil: bed(), plant: new Plant('carrot', 'base', 0)})
        w.clock.t = 239.999
        const before = (w.cell(AT) as { plant: Plant }).plant.maturity
        w.tick(1)
        const after = (w.cell(AT) as { plant: Plant }).plant.maturity
        expect(w.clock.day).toBe(2)
        expect(after).toBe(before)
    })

    test('growing plant grows; wilted grows stunted', () => {
        const w = new World()
        const p = new Plant('carrot', 'base', 0)
        w.setCell(AT, {kind: 'growing', soil: bed(0.5), plant: p})
        const dry = new Plant('carrot', 'base', 0)
        w.setCell({col: 10, row: 13}, {kind: 'growing', soil: bed(0), plant: dry})
        const dt = 1 / 15
        w.tick(dt)
        expect(p.maturity).toBeCloseTo(dt / CROPS.carrot.growSeconds, 9)
        expect(dry.maturity).toBeCloseTo((dt * STUNT) / CROPS.carrot.growSeconds, 9)
    })

    test('dry starving soil kills growing not ripe', () => {
        const w = new World()
        const g = new Plant('carrot', 'base', 0)
        w.setCell(AT, {kind: 'growing', soil: bed(0, 0), plant: g})
        for (let n = 0; n < 2000 && w.cell(AT).kind === 'growing'; n++) {
            w.tick(1)
        }
        expect(w.cell(AT).kind).toBe('dead')
        const r = new Plant('carrot', 'base', 0)
        r.maturity = 1
        const ripe = {col: 11, row: 12}
        w.setCell(ripe, {kind: 'ripe', soil: bed(0, 0), plant: r})
        for (let n = 0; n < 5; n++) {
            w.tick(1)
        }
        expect(w.cell(ripe).kind).toBe('ripe')
    })

    test('watering tops growing to comfort margin; empty soil to 1L', () => {
        const w = new World()
        w.seats[0].hand = {
            kind: 'hold',
            item: {kind: 'container', id: 'bucket', liters: 2, capacityLiters: 2},
        }
        const s = bed(0.4)
        const p = new Plant('carrot', 'base', 0)
        w.setCell(AT, {kind: 'growing', soil: s, plant: p})
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        for (let n = 0; n < 12 && w.seats[0].queue.length > 0; n++) w.tick(1 / 15)
        const target = SOIL_WATER_MID + p.stats(w.modifiers).waterTolerance
        expect(s.water).toBeCloseTo(target, 2)
        expect(
            w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'container' ? w.seats[0].hand.item.liters : -1,
        ).toBeCloseTo(2 - (target - 0.4), 2)

        const bare2 = {col: 11, row: 12}
        const sb = bed(0.2)
        w.setCell(bare2, {kind: 'empty', soil: sb})
        w.seats[0].hand = {
            kind: 'hold',
            item: {kind: 'container', id: 'bucket', liters: 2, capacityLiters: 2},
        }
        w.seats[0].actor.x = 11.5
        w.seats[0].actor.y = 12.5
        w.click(bare2)
        for (let n = 0; n < 12 && w.seats[0].queue.length > 0; n++) w.tick(1 / 15)
        expect(sb.water).toBeCloseTo(SOIL_WATER_MID, 6)
        expect(
            w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'container' ? w.seats[0].hand.item.liters : -1,
        ).toBeCloseTo(1.2, 6)
    })

    test('effectiveSale', () => {
        const w = new World()
        w.modifiers.push({
            id: 'better-carrot',
            source: 'skill',
            crop: 'carrot',
            saleMul: 1.04,
            growSpeed: 1,
            waterUseMul: 1,
            fertUseMul: 1,
            rotMul: 1,
        })
        const sale = new Plant('carrot', 'base', 0).stats(w.modifiers).sale
        expect(sale).toBe(CROPS.carrot.sale * 1.04)
    })

    test('shovel 0 removes item', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 1, workSeconds: 0}}
        w.setCell(AT, bare('soft', 0))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        w.tick(0.05)
        expect(w.seats[0].hand.kind).toBe('empty')
        expect(w.cell(AT).kind).toBe('empty')
    })

    test('house occupies 12 cells, pump two, pumpjack does not mutate starter', () => {
        expect(occupiedCells(HOUSE_BASE, HOME)).toHaveLength(12)
        expect(occupiedCells(PUMP_BASE, HOME)).toEqual([PUMP_WEST, PUMP_EAST])
        const w = new World()
        w.buy('buy-pumpjack')
        expect(w.pump.water.rate).toBe(SOURCE.pump.rate)
        w.money = 200
        w.done.add('unlock-irrigation')
        w.done.add('unlock-water-storage')
        w.buy('buy-pumpjack')
        expect(w.seats[0].place.kind).toBe('sku')
        expect(w.pump.water.rate).toBe(SOURCE.pump.rate)
        w.setCell(AT, bare('soft', 0))
        w.setCell({col: 11, row: 12}, bare('soft', 0))
        w.confirmPlace(AT)
        expect(w.pumps).toHaveLength(2)
        expect(w.pumps[1].water.rate).toBe(SOURCE.pump.rate)
        expect(w.pump.water.rate).toBe(SOURCE.pump.rate)
        expect(w.cell(AT).kind).toBe('pump')
    })

    test('hand is one item', () => {
        const w = new World()
        expect(w.seats[0].hand.kind).toBe('hold')
    })

    test('tilling mints soil at 0.75 water and noise fertilizer', () => {
        const w = new World()
        w.setCell(AT, bare('soft', 0))
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        for (let n = 0; n < 20 && w.cell(AT).kind !== 'empty'; n++) w.tick(1 / 15)
        expect(w.cell(AT).kind).toBe('empty')
        const soil = (w.cell(AT) as { soil: Soil }).soil
        expect(soil.water).toBe(SOIL_TILL_WATER)
        expect(soil.fertilizer).toBe(goodness(w.rng, AT.col, AT.row))
    })

    test('seed buy merges into the silo, not the house', () => {
        const w = new World()
        expect(siloCount(w, 'carrot', 'base')).toBe(7)
        expect(w.seats[0].inventory.some(s => s.kind === 'hold' && s.item.kind === 'seeds')).toBe(false)
        expect(w.drops).toHaveLength(1)
        expect(w.drops[0].item.kind).toBe('container')
        expect(w.buy('pack-carrot')).toBeUndefined()
        expect(w.money).toBe(47)
        expect(w.seats[0].place.kind).toBe('none')
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind).toBe('shovel')
        expect(siloCount(w, 'carrot', 'base')).toBe(12)
    })

    test('store.buy — a buy lands in the store cell it was made from, and names that store when it is full', () => {
        const w = new World()
        w.unlockAll()
        w.money = 9999
        w.buy('buy-silo-seed')
        const siloAt = {col: 16, row: 12}
        w.confirmPlace(siloAt)
        const silo = w.cell(siloAt)
        expect(silo.kind).toBe('silo-seed')
        if (silo.kind !== 'silo-seed') return

        const house = siloCount(w, 'carrot', 'base')
        expect(w.buyInto(siloAt, 'pack-carrot')).toBeUndefined()
        expect(siloCount(w, 'carrot', 'base')).toBe(house)
        expect(silo.seeds.find(s => s.crop === 'carrot' && s.variety === 'base')?.count).toBe(5)

        expect(w.buy('pack-carrot')).toBeUndefined()
        expect(siloCount(w, 'carrot', 'base')).toBe(house + 5)

        w.buyPacksInto(siloAt, 'pack-wheat')
        expect(silo.seeds.find(s => s.crop === 'wheat' && s.variety === 'base')?.count).toBe(25)

        silo.seeds.length = 0
        silo.seeds.push({crop: 'carrot', variety: 'base', quality: 0, count: silo.cap})
        expect(w.buyInto(siloAt, 'pack-wheat')).toBe('Seeding silo full')
        expect(w.buy('pack-wheat')).toBeUndefined()

        w.buy('buy-silo-spray')
        const sprayAt = {col: 20, row: 12}
        w.confirmPlace(sprayAt)
        const spray = w.cell(sprayAt)
        expect(spray.kind).toBe('silo-spray')
        if (spray.kind !== 'silo-spray') return
        const store = w.additives.litersOf('fertilizer')
        expect(w.buyInto(sprayAt, 'buy-fertilizer')).toBeUndefined()
        expect(spray.litersOf('fertilizer')).toBeGreaterThan(0)
        expect(w.additives.litersOf('fertilizer')).toBe(store)
    })

    test('store.take — the last bag off a field silo leaves the house store alone', () => {
        const w = new World()
        w.unlockAll()
        w.money = 9999
        w.buy('buy-silo-spray')
        const sprayAt = {col: 20, row: 12}
        w.confirmPlace(sprayAt)
        const spray = w.cell(sprayAt)
        if (spray.kind !== 'silo-spray') throw new Error('kind')
        w.putAdditive('fertilizer', 40)
        const houseBags = w.additives.held.length
        const houseLiters = w.additives.litersOf('fertilizer')
        expect(houseBags).toBeGreaterThan(0)
        spray.putAdditive('weed-spray', 1)
        w.seats[0].hand = {kind: 'empty'}
        w.seats[0].actor.x = sprayAt.col + 0.5
        w.seats[0].actor.y = sprayAt.row + 3.5
        w.takeAdditive(sprayAt, 'weed-spray')
        expect(spray.litersOf('weed-spray')).toBe(0)
        expect(spray.held.some(h => h.id === 'weed-spray')).toBe(false)
        expect(w.additives.held).toHaveLength(houseBags)
        expect(w.additives.litersOf('fertilizer')).toBe(houseLiters)
    })

    test('silo take puts the whole stack in hand and refuses past the cap', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'empty'}
        w.takeSilo(SILO_BASE, 'potato', 'base')
        const hand = handOf(w)
        expect(hand.kind === 'hold' && hand.item.kind === 'seeds' && hand.item.count).toBe(2)
        expect(siloCount(w, 'potato', 'base')).toBe(0)
        w.silo.seeds.length = 0
        w.silo.seeds.push({crop: 'carrot', variety: 'base', quality: 0, count: SILO_SEED_CAP})
        w.money = 999
        expect(w.buy('pack-carrot')).toBe('Seed silo full')
    })

    test('walking up to the silo stores every seed you carry', () => {
        const w = new World()
        w.seats[0].hand = {
            kind: 'hold',
            item: {kind: 'seeds', crop: 'wheat', variety: 'red-fife', quality: 0, count: 3}
        }
        w.seats[0].inventory[5] = {
            kind: 'hold',
            item: {kind: 'seeds', crop: 'grape', variety: 'base', quality: 0, count: 4}
        }
        w.click({col: SILO_BASE.col, row: SILO_BASE.row})
        for (let n = 0; n < 60 && w.seats[0].queue.length > 0; n++) w.tick(1 / 15)
        expect(w.seats[0].hand.kind).toBe('empty')
        expect(siloCount(w, 'wheat', 'red-fife')).toBe(8)
        expect(siloCount(w, 'grape', 'base')).toBe(4)
        expect(w.seats[0].cue.kind).toBe('silo')
    })

    test('fertilizer is delivered to the additive store and drawn back as a bag', () => {
        const w = new World()
        w.money = 999
        expect(w.buy('buy-fertilizer')).toBeUndefined()
        expect(w.seats[0].place.kind).toBe('none')
        expect(w.additives.litersOf('fertilizer')).toBe(FERT_BAG_LITERS)
        w.seats[0].hand = {kind: 'empty'}
        w.takeAdditive(ADDITIVE_BASE, 'fertilizer')
        const hand = handOf(w)
        expect(hand.kind === 'hold' && hand.item.kind).toBe('fertilizer')
        expect(hand.kind === 'hold' && hand.item.kind === 'fertilizer' && hand.item.liters).toBe(FERT_BAG_LITERS)
        expect(w.additives.litersOf('fertilizer')).toBe(0)
    })

    test('sugar is delivered to the additive store and drawn back as a bag', () => {
        const w = new World()
        w.money = 999
        w.done.add('unlock-preservatives')
        expect(w.buy('buy-sugar')).toBeUndefined()
        expect(w.seats[0].place.kind).toBe('none')
        expect(w.additives.sugar.liters).toBe(SUGAR_BAG)
        expect(w.seats[0].inventory.some(s => s.kind === 'hold' && s.item.kind === 'sugar')).toBe(false)
        w.seats[0].hand = {kind: 'empty'}
        w.takeSugar(ADDITIVE_BASE)
        const hand = handOf(w)
        expect(hand.kind === 'hold' && hand.item.kind).toBe('sugar')
        expect(hand.kind === 'hold' && hand.item.kind === 'sugar' && hand.item.liters).toBe(SUGAR_BAG)
        expect(hand.kind === 'hold' && hand.item.kind === 'sugar' && hand.item.unitSale).toBe(SUGAR_SHOP)
        expect(w.additives.sugar.liters).toBe(0)
    })

    test('the store mixes sugar sale and quality by liters', () => {
        const w = new World()
        expect(w.putSugar(2, 10, 1)).toBe(2)
        expect(w.putSugar(2, 20, 0)).toBe(2)
        expect(w.additives.sugar.liters).toBe(4)
        expect(w.additives.sugar.unitSale).toBeCloseTo(15, 9)
        expect(w.additives.sugar.quality).toBeCloseTo(0.5, 9)
    })

    test('additive store caps at its liters and refuses the buy past it', () => {
        const w = new World()
        w.money = 999
        w.additives.held.length = 0
        w.additives.held.push({id: 'fertilizer', liters: ADDITIVE_CAP_LITERS})
        expect(w.buy('buy-fertilizer')).toBe('Additive store full')
    })

    test('taking from a store sets down what the store will not keep', () => {
        const w = new World()
        const before = w.drops.length
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind).toBe('shovel')
        w.takeSilo(SILO_BASE, 'carrot', 'base')
        expect(w.drops).toHaveLength(before + 1)
        expect(w.drops[w.drops.length - 1].item.kind).toBe('shovel')
        const hand = handOf(w)
        expect(hand.kind === 'hold' && hand.item.kind === 'seeds' && hand.item.count).toBe(7)
    })
})

describe('beta-2 invariants', () => {
    test('money starts 50 and sundown adds 10 then tax', () => {
        const w = new World()
        w.tick(1 / 15)
        expect(w.money).toBe(50)
        w.clock.t = 239.999
        w.tick(1)
        expect(w.money).toBe(50 + stipendOf(1) - 2)
        expect(w.seam.kind).toBe('play')
        expect(w.recapAt(1).money).toBe(50 + stipendOf(1) - 2)
        expect(w.recapAt(1).tax).toBe(2)
        expect(w.recapAt(1).water).toBe(0)
    })

    test('bucket 5L large-bucket 10L no can ids', () => {
        expect(CONTAINERS.bucket.capacityLiters).toBe(5)
        expect(CONTAINERS['large-bucket'].capacityLiters).toBe(10)
        expect(Object.keys(CONTAINERS).sort()).toEqual(['bucket', 'large-bucket'])
        expect(Object.keys(SKUS).includes('buy-can')).toBe(false)
        expect(Object.keys(SKUS).includes('buy-can-large')).toBe(false)
        expect(Object.keys(RESEARCH).includes('unlock-can')).toBe(false)
        expect(Object.keys(RESEARCH).includes('unlock-large-can')).toBe(false)
    })

    test('drop and inventory enqueue until arrive', () => {
        const w = new World()
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        const hand = w.seats[0].hand
        const drops = w.drops.length
        w.setCell({col: 8, row: 12}, bare('soft', 0))
        w.rightClick({col: 8, row: 12})
        expect(w.seats[0].hand).toEqual(hand)
        expect(w.drops).toHaveLength(drops)
        expect(w.seats[0].queue[0]).toEqual({act: 'drop', at: {col: 8, row: 12}})
        w.click({col: 14, row: 6})
        expect(w.seats[0].queue[1]).toEqual({act: 'inventory'})
        expect(w.seats[0].cue).toEqual({kind: 'none'})
        expect(w.seats[0].hand).toEqual(hand)
    })

    test('compact after buy and swap', () => {
        const w = new World()
        w.buy('pack-carrot')
        expectPacked(w)
        expect(siloCount(w, 'carrot', 'base')).toBe(12)
        w.seats[0].hand = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'carrot',
                variety: 'base',
                quality: 0,
                count: 2,
                unitSale: 4,
                freshness: 1,
                cut: false
            }
        }
        w.swap(1)
        w.seats[0].hand = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'carrot',
                variety: 'base',
                quality: 0,
                count: 3,
                unitSale: 4,
                freshness: 1,
                cut: false
            }
        }
        w.swap(2)
        expectPacked(w)
        const fruits = w.seats[0].inventory.filter(s => s.kind === 'hold' && s.item.kind === 'fruit' && s.item.crop === 'carrot')
        expect(fruits).toHaveLength(1)
        expect(fruits[0].kind === 'hold' && fruits[0].item.kind === 'fruit' && fruits[0].item.count).toBe(5)
    })

    test('unlockAll marks every research done and idles job', () => {
        const w = new World()
        w.startResearch('unlock-multi-crop')
        const money = w.money
        w.unlockAll()
        ;(Object.keys(RESEARCH) as ResearchId[]).forEach(id => {
            expect(w.done.has(id)).toBe(true)
        })
        expect(w.job).toEqual({kind: 'idle'})
        expect(w.money).toBe(money + 999)
    })

    test('cheat money points and research 3×', () => {
        const w = new World()
        const money = w.money
        w.cheatMoney()
        expect(w.money).toBe(money + 200)
        w.cheatPoints()
        expect(w.points).toBe(10)
        w.startResearch('unlock-multi-crop')
        w.toggleCheatResearch()
        expect(w.cheatFastResearch).toBe(true)
        for (let i = 0; i < 15; i++) w.tick(1 / 15)
        expect(w.job.kind === 'run' && w.job.left).toBeCloseTo(RESEARCH['unlock-multi-crop'].seconds - 3, 5)
    })

    test('shovel SKU is 12', () => {
        expect(SKUS['buy-shovel'].price).toBe(12)
    })

    test('dig growing drops seed; dead drops compostable', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        const soil = bed()
        w.setCell(AT, {kind: 'growing', soil, plant: new Plant('carrot', 'base', 0)})
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        w.tick(0.05)
        expect(w.cell(AT).kind).toBe('empty')
        expect((w.cell(AT) as { soil: Soil }).soil).toBe(soil)
        const seed = w.drops.find(d => d.at.col === 10 && d.at.row === 12)
        expect(seed?.item).toEqual({kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 1})
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        const dead = {col: 10, row: 13}
        const deadSoil = bed()
        w.setCell(dead, {kind: 'dead', soil: deadSoil, plant: new Plant('carrot', 'base', 0)})
        const n = w.drops.length
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 13.5
        w.click(dead)
        w.tick(0.05)
        expect(w.cell(dead).kind).toBe('empty')
        expect((w.cell(dead) as { soil: Soil }).soil).toBe(deadSoil)
        expect(w.drops).toHaveLength(n)
        expect(w.drops.some(d => d.at.col === dead.col && d.at.row === dead.row && d.item.kind === 'dead')).toBe(false)
    })

    test('research costs match table', () => {
        expect(RESEARCH['unlock-multi-crop']).toMatchObject({cost: 8, seconds: 30})
        expect(RESEARCH['unlock-raspberry']).toMatchObject({cost: 32, seconds: 45})
        expect(RESEARCH['unlock-heirloom']).toMatchObject({cost: 140, seconds: 120, path: 'unlock-multi-crop'})
        expect(RESEARCH['unlock-better-tools']).toMatchObject({cost: 16, seconds: 40})
        expect(RESEARCH['unlock-irrigation']).toMatchObject({cost: 9, seconds: 30})
        expect(RESEARCH['unlock-water-storage']).toMatchObject({cost: 64, seconds: 70})
        expect(RESEARCH['unlock-expand']).toMatchObject({cost: 32, seconds: 60})
        expect(RESEARCH['expand-land']).toMatchObject({cost: 128, seconds: 90})
        expect(RESEARCH['eminent-domain']).toMatchObject({cost: 420, seconds: 180})
        expect(RESEARCH['unlock-auto-irrigation']).toMatchObject({cost: 12, seconds: 40})
        expect(RESEARCH['unlock-adv-irrigation']).toMatchObject({cost: 84, seconds: 60})
        expect(RESEARCH['unlock-advanced-sensors']).toMatchObject({cost: 60, seconds: 60})
        expect(RESEARCH['unlock-smart-irrigation']).toMatchObject({cost: 180, seconds: 90})
        expect(RESEARCH['unlock-silos']).toMatchObject({cost: 30, seconds: 50})
        expect(RESEARCH['unlock-dispatch']).toMatchObject({cost: 160, seconds: 80, path: 'unlock-irrigation'})
        expect(RESEARCH['unlock-crop-variants']).toMatchObject({cost: 16, seconds: 40, path: 'unlock-multi-crop'})
    })
})

describe('beta-3 invariants', () => {
    test('starter 32x32 house door pump', () => {
        const w = new World()
        const b = w.bounds()
        expect(b).toEqual({col0: 0, row0: 0, col1: 32, row1: 32})
        expect(w.cell({col: 14, row: 6}).kind).toBe('house')
        expect(w.cell({col: 17, row: 8}).kind).toBe('house')
        expect(w.cell({col: 15, row: 9}).kind).not.toBe('house')
        expect(w.cell(PUMP_WEST).kind).toBe('pump')
        expect(w.cell(PUMP_EAST).kind).toBe('pump')
        expect(w.cell(PUMP_EAST)).toBe(w.cell(PUMP_WEST))
        expect(w.pump.water.rate).toBe(SOURCE.pump.rate)
        expect(w.pump.water.capacity).toBe(SOURCE.pump.capacity)
    })

    test('expand price tax seam may go negative', () => {
        const w = new World()
        expect(w.expandPrice()).toBe(40)
        expect(w.tax()).toBe(2)
        w.done.add('unlock-expand')
        w.money = 40
        w.expand({cx: 0, cy: -1})
        expect(w.owned).toHaveLength(2)
        expect(w.expandPrice()).toBe(55)
        expect(w.tax()).toBe(8)
        expect(w.money).toBe(0)
        w.clock.t = 239.999
        w.tick(1)
        expect(w.money).toBe(stipendOf(1) - 8)
        w.money = -5
        w.seam = {kind: 'play'}
        w.clock.t = 239.999
        w.tick(1)
        expect(w.money).toBeLessThan(0)
    })

    test('expand no-op if locked poor owned not neighbor', () => {
        const w = new World()
        const money = w.money
        w.expand({cx: 0, cy: -1})
        expect(w.owned).toHaveLength(1)
        w.done.add('unlock-expand')
        w.money = 10
        w.expand({cx: 0, cy: -1})
        expect(w.owned).toHaveLength(1)
        w.money = 200
        w.expand({cx: 2, cy: 2})
        expect(w.owned).toHaveLength(1)
        w.expand({cx: 0, cy: 0})
        expect(w.owned).toHaveLength(1)
        expect(w.money).toBe(200)
        w.expand({cx: 1, cy: 0})
        expect(w.owned).toHaveLength(2)
        expect(money).toBe(50)
    })

    test('hard shovel 2 uses 2x time; poor uses no-op', () => {
        const w = new World()
        w.seats[0].hand = makeShovel('shovel') as never
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 5, workSeconds: 1}}
        w.setCell(AT, bare('hard', 0.7))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.seats[0].actor.x = 4.5
        w.seats[0].actor.y = 4.5
        w.click(AT)
        expect(w.taskName(w.seats[0].queue[0])).toBe('Move here and dig')
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        for (let i = 0; i < 20; i++) w.tick(1 / 15)
        expect(w.cell(AT).kind).toBe('untilled')
        for (let i = 0; i < 20; i++) w.tick(1 / 15)
        expect(w.cell(AT).kind).toBe('empty')
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'shovel' && w.seats[0].hand.item.usesLeft).toBe(3)
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 1, workSeconds: 1}}
        const hard = {col: 10, row: 14}
        w.setCell(hard, bare('hard', 0.7))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 14.5
        w.click(hard)
        expect(w.seats[0].queue).toHaveLength(0)
        expect(w.cell(hard).kind).toBe('untilled')
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'shovel' && w.seats[0].hand.item.usesLeft).toBe(1)
    })

    test('very-hard and rock refuse shovel', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        w.setCell(AT, bare('very-hard', 0.9))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        expect(w.seats[0].queue).toHaveLength(0)
        expect(w.cell(AT).kind).toBe('untilled')
        w.setCell(AT, new Rock({shape: 'rect', col: 10, row: 12, w: 1, h: 1}))
        w.click(AT)
        expect(w.seats[0].queue).toHaveLength(0)
        expect(w.cell(AT).kind).toBe('rock')
    })

    test('pickaxe turns very-hard into infertile', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'hold', item: makePickaxe('pickaxe')}
        w.setCell(AT, bare('very-hard', 0.9))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        for (let i = 0; i < 70; i++) w.tick(1 / 15)
        expect(w.cell(AT).kind).toBe('infertile')
        w.seats[0].hand = {kind: 'hold', item: {kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 1}}
        w.click(AT)
        expect(w.seats[0].queue).toHaveLength(0)
        expect(w.cell(AT).kind).toBe('infertile')
    })

    test('pickaxe mines 1x1 and 1x2', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'hold', item: makePickaxe('pickaxe')}
        w.setCell(AT, new Rock({shape: 'rect', col: 10, row: 12, w: 1, h: 1}))
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        for (let i = 0; i < 130; i++) w.tick(1 / 15)
        expect(w.cell(AT)).toEqual(bare('soft', 0))
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'pickaxe' && w.seats[0].hand.item.usesLeft).toBe(24)
        const a = {col: 10, row: 16}
        const b = {col: 10, row: 17}
        const rock = new Rock({shape: 'rect', col: 10, row: 16, w: 1, h: 2})
        w.setCell(a, rock)
        w.setCell(b, rock)
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 16.5
        w.click(a)
        for (let i = 0; i < 250; i++) w.tick(1 / 15)
        expect(w.cell(a)).toEqual(bare('soft', 0))
        expect(w.cell(b)).toEqual(bare('soft', 0))
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind === 'pickaxe' && w.seats[0].hand.item.usesLeft).toBe(22)
    })

    test('same seed same map; no shrub', () => {
        const a = new World(2)
        const b = new World(2)
        const cellsA: string[] = []
        const cellsB: string[] = []
        a.forEachCell((at, c) => {
            cellsA.push(`${at.col},${at.row}:${c.kind}`)

        })
        b.forEachCell((at, c) => {
            cellsB.push(`${at.col},${at.row}:${c.kind}`)
        })
        expect(cellsA).toEqual(cellsB)
        const c = new World(3)
        const cellsC: string[] = []
        c.forEachCell((at, cell) => {
            cellsC.push(`${at.col},${at.row}:${cell.kind}`)
        })
        expect(cellsC).not.toEqual(cellsA)
    })

    test('no specials within 8 of door', () => {
        const w = new World(2)
        w.forEachCell((at, c) => {
            if (Math.hypot(at.col + 0.5 - 15.5, at.row + 0.5 - 9.5) >= 8) return
            expect(c.kind).not.toBe('rock')
            if (c.kind === 'untilled') expect(c.ground).toBe('soft')
        })
    })

    test('shovel tree drops tree-seed; cells stay tree until dug', () => {
        const w = new World()
        const below = {col: AT.col, row: AT.row + 1}
        const tree = new Tree(
            'apricot',
            {shape: 'rect', col: AT.col, row: AT.row, w: 1, h: 2},
            makeTreeSoil(TREE_WATER_MID, TREE_FERT_MAX, WEED_CHANCE),
            HAPPY_START,
            1,
            0,
            {
                kind: 'on',
                daysLeft: 2,
            },
        )
        w.setCell(AT, tree)
        w.setCell(below, tree)
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        w.seats[0].actor.x = 10.5
        w.seats[0].actor.y = 12.5
        w.click(AT)
        w.tick(0.05)
        expect(w.cell(AT)).toEqual(bare('soft', 0))
        expect(w.cell(below)).toEqual(bare('soft', 0))
        expect(w.drops.some(d => d.item.kind === 'tree-seed' && d.item.kind === 'tree-seed' && d.item.tree === 'apricot')).toBe(true)
    })

    test('planting a tree seed puts the clicked cell at the foot of the tree', () => {
        const w = new World()
        const above = {col: AT.col, row: AT.row - 1}
        w.setCell(AT, bare('soft', 0))
        w.setCell(above, bare('soft', 0))
        w.setCell({col: AT.col, row: AT.row + 1}, bare('soft', 0))
        w.seats[0].hand = {kind: 'hold', item: {kind: 'tree-seed', tree: 'cherry', variety: 'base', quality: 0}}
        w.seats[0].actor.x = AT.col + 0.5
        w.seats[0].actor.y = AT.row + 2.5
        w.click(AT)
        while (w.seats[0].queue.length > 0) w.tick(DT_MAX)
        const foot = w.cell(AT)
        const head = w.cell(above)
        expect(foot.kind).toBe('tree')
        expect(head).toBe(foot)
        expect(foot.kind === 'tree' && foot.base.row).toBe(above.row)
        expect(w.cell({col: AT.col, row: AT.row + 1})).toEqual(bare('soft', 0))
    })

    test('pickaxe sku 20 gated on unlock-better-tools; rarity table', () => {
        expect(SKUS['buy-pickaxe'].price).toBe(18)
        expect(SKUS['buy-pickaxe'].unlock).toBe('unlock-better-tools')
        expect(SKUS['buy-better-pickaxe'].unlock).toBe('unlock-hardened-tools')
        expect(qualityMul(0)).toBe(1)
        expect(qualityMul(1)).toBe(3.5)
        expect(RESEARCH['unlock-raspberry'].parent).toBe('unlock-advanced-plants')
    })

    test('walk onto rock is legal', () => {
        const w = new World()
        w.setCell(AT, new Rock({shape: 'rect', col: 10, row: 12, w: 1, h: 1}))
        w.seats[0].hand = {kind: 'empty'}
        w.seats[0].actor.x = 4.5
        w.seats[0].actor.y = 4.5
        w.click(AT)
        expect(w.seats[0].queue[0]).toEqual({act: 'walk', at: AT})
        for (let i = 0; i < 40; i++) w.tick(1 / 15)
        expect(w.seats[0].actor.inside(AT)).toBe(true)
    })
})

describe('beta-4 invariants', () => {
    test("`inventory.slots` — a new seat starts with an empty inventory of 16 slots. The hand holds a shovel.", () => {
        const w = new World()
        expect(w.seats[0].inventory).toHaveLength(16)
        expect(w.seats[0].inventory.every(s => s.kind === 'empty')).toBe(true)
        expect(w.seats[0].hand.kind === 'hold' && w.seats[0].hand.item.kind).toBe('shovel')
    })

    test('buy-chest place 1x1 own slots', () => {
        expect(SKUS['buy-chest'].price).toBe(12)
        expect(SKUS['buy-chest'].unlock).toBe('start')
        const w = new World()
        const a = {col: 10, row: 12}
        const b = {col: 11, row: 12}
        w.setCell(a, {kind: 'empty', soil: bed()})
        w.setCell(b, {kind: 'empty', soil: bed()})
        w.buy('buy-chest')
        w.confirmPlace(a)
        w.buy('buy-chest')
        w.confirmPlace(b)
        const ca = w.cell(a)
        const cb = w.cell(b)
        expect(ca.kind).toBe('chest')
        expect(cb.kind).toBe('chest')
        expect(ca).toBeInstanceOf(Chest)
        expect(cb).toBeInstanceOf(Chest)
        if (ca.kind !== 'chest' || cb.kind !== 'chest') return
        expect(ca.base).toEqual({shape: 'rect', col: 10, row: 12, w: 1, h: 1})
        expect(ca.slots).toHaveLength(9)
        expect(cb.slots).toHaveLength(9)
        expect(ca.slots.every(s => s.kind === 'empty')).toBe(true)
        expect(ca.slots).not.toBe(cb.slots)
        ca.slots[0] = {kind: 'hold', item: {kind: 'tree-seed', tree: 'olive', variety: 'base', quality: 0}}
        expect(cb.slots[0].kind).toBe('empty')
    })

    test('Grinder is a hopper. `GRIND_WORK` 12 — preference. Mill-like tick. Not actor work. Seeds do not merge into house.', () => {
        expect(GRIND_WORK).toBe(12)
        const w = grindWorld(7)
        w.seats[0].inventory.forEach((_, i) => {
            w.seats[0].inventory[i] = {
                kind: 'hold',
                item: {kind: 'tree-seed', tree: 'olive', variety: 'base', quality: 0}
            }
        })
        w.seats[0].hand = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'wheat',
                variety: 'red-fife',
                quality: 0,
                count: 1,
                unitSale: 28,
                freshness: 1,
                cut: false
            },
        }
        w.click(AT)
        w.tick(DT_MAX)
        expect(w.seats[0].workTotal).toBe(0.4)
        for (let i = 0; i < 10; i++) w.tick(DT_MAX)
        const g = w.cell(AT)
        expect(g.kind).toBe('grinder')
        if (g.kind !== 'grinder') return
        expect(g.crop).toBe('wheat')
        expect(g.variety).toBe('red-fife')
        expect(g.units).toBe(1)
        const loaded = parse(JSON.stringify(dump(w)))
        expect(loaded.ok).toBe(true)
        if (loaded.ok) {
            const lg = loaded.world.cell(AT)
            expect(lg.kind === 'grinder' && lg.crop).toBe('wheat')
            expect(lg.kind === 'grinder' && lg.units).toBe(1)
        }
        expect(w.seats[0].hand.kind).toBe('empty')
        expect(w.seats[0].inventory.every(s => s.kind === 'hold' && s.item.kind === 'tree-seed')).toBe(true)
        for (let i = 0; i < Math.ceil(GRIND_WORK / DT_MAX) + 20; i++) w.tick(DT_MAX)
        const u = new Rng(7).stream('grind').at(AT.col, AT.row, 1, 0)
        const expectCount = GRIND_MIN + Math.floor(u * (GRIND_MAX - GRIND_MIN + 1))
        const dropped = w.drops.filter(d => d.item.kind === 'seeds')
        expect(dropped).toHaveLength(1)
        expect(dropped[0].item.kind === 'seeds' && dropped[0].item.crop).toBe('wheat')
        expect(dropped[0].item.kind === 'seeds' && dropped[0].item.variety).toBe('red-fife')
        expect(dropped[0].item.kind === 'seeds' && dropped[0].item.count).toBe(expectCount)
        expect(w.seats[0].inventory.every(s => s.kind === 'hold' && s.item.kind === 'tree-seed')).toBe(true)
        expect(g.crop).toBe('none')
    })

    test('fruit stack N hopper dump hand empty overflow drops', () => {
        const n = 3
        const w = grindWorld(11)
        w.seats[0].inventory.forEach((_, i) => {
            w.seats[0].inventory[i] = {
                kind: 'hold',
                item: {kind: 'tree-seed', tree: 'olive', variety: 'base', quality: 0}
            }
        })
        w.seats[0].hand = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'tomato',
                variety: 'green-zebra',
                quality: 0,
                count: n,
                unitSale: 22.5,
                freshness: 1,
                cut: false
            },
        }
        w.click(AT)
        w.tick(DT_MAX)
        expect(w.seats[0].workTotal).toBe(0.4)
        for (let i = 0; i < 10; i++) w.tick(DT_MAX)
        expect(w.seats[0].hand.kind).toBe('empty')
        const g = w.cell(AT)
        expect(g.kind === 'grinder' && g.units).toBe(n)
        for (let i = 0; i < Math.ceil((n * GRIND_WORK) / DT_MAX) + 20; i++) w.tick(DT_MAX)
        let expectCount = 0
        for (let i = 0; i < n; i++) {
            const u = new Rng(11).stream('grind').at(AT.col, AT.row, 1, i)
            expectCount += GRIND_MIN + Math.floor(u * (GRIND_MAX - GRIND_MIN + 1))
        }
        const dropped = w.drops.filter(d => d.item.kind === 'seeds' && d.item.crop === 'tomato' && d.item.variety === 'green-zebra')
        const got = dropped.reduce((s, d) => s + (d.item.kind === 'seeds' ? d.item.count : 0), 0)
        expect(got).toBe(expectCount)
        expect(w.seats[0].inventory.every(s => s.kind === 'hold' && s.item.kind === 'tree-seed')).toBe(true)
    })

    test('unlock-grinder automation buy-grinder 28', () => {
        expect(RESEARCH['unlock-grinder'].cost).toBe(10)
        expect(RESEARCH['unlock-grinder'].path).toBe('unlock-grinder')
        expect(SKUS['buy-grinder'].price).toBe(28)
        expect(SKUS['buy-grinder'].unlock).toBe('unlock-grinder')
    })

    test('research names and unlock-expand path', () => {
        expect(RESEARCH['unlock-multi-crop'].name).toBe(m.research_unlock_multi_crop_name())
        expect(RESEARCH['unlock-raspberry'].name).toBe('Raspberry seeds')
        expect(RESEARCH['unlock-heirloom'].name).toBe('Heirloom crops')
        expect(RESEARCH['unlock-better-tools'].name).toBe('Gardening tools')
        expect(RESEARCH['unlock-irrigation'].name).toBe('Irrigation')
        expect(RESEARCH['unlock-water-storage'].name).toBe('Water storage')
        expect(RESEARCH['unlock-silos'].name).toBe('Field silos')
        expect(RESEARCH['unlock-expand'].name).toBe('Expansion')
        expect(RESEARCH['unlock-grinder'].name).toBe(m.research_unlock_grinder_name())
        expect(RESEARCH['unlock-expand'].path).toBe('unlock-grinder')
    })

    test('itemLine fruit shows freshness; berry has no money clause', () => {
        const w = new World()
        expect(
            itemLine({
                kind: 'fruit',
                crop: 'carrot',
                variety: 'base',
                quality: 0,
                count: 3,
                unitSale: 4,
                freshness: 1,
                cut: false
            }, w.modifiers),
        ).toBe(`Carrot - 3, freshness 100% ${m.hud_quality_pct({n: 0})}`)
        expect(itemLine({kind: 'sugar', liters: 2, capacityLiters: 2, unitSale: 5, quality: 0}, w.modifiers)).toBe(
            `Sugar - 2L ${m.hud_quality_pct({n: 0})}`,
        )
    })

    test('infertile prompt names Extract', () => {
        const w = new World()
        w.setCell(AT, {kind: 'infertile'})
        const p = w.prompt(AT)
        expect(p.kind).toBe('blocked')
        expect(p.text).toBe(m.prompt_need_extract({n: EXTRACT_SOIL_LITERS}))
    })

    test('warehouse empty hand speaks no produce', () => {
        const w = new World()
        w.click(WAREHOUSE_BASE)
        expect(w.speech?.text).toBe(m.prompt_warehouse_no_produce())
    })

    test('pump empty hand speaks need a bucket', () => {
        const w = new World()
        w.click(PUMP_WEST)
        expect(w.speech?.text).toBe(m.prompt_fill_need_bucket({name: m.names_building_pump()}))
    })

    test('seeds on untilled need Dig', () => {
        const w = new World()
        w.setCell(AT, bare('soft', 0))
        w.seats[0].hand = {kind: 'hold', item: {kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 1}}
        const p = w.prompt(AT)
        expect(p.kind).toBe('blocked')
        expect(p.text).toBe(m.prompt_need_dig())
    })

    test('pickaxe on ripe does not queue and speaks', () => {
        const w = new World()
        w.setCell(AT, {kind: 'ripe', soil: bed(), plant: new Plant('carrot', 'base', 0)})
        w.seats[0].hand = {kind: 'hold', item: makePickaxe('pickaxe')}
        const q = [...w.seats[0].queue]
        w.click(AT)
        expect(w.seats[0].queue).toEqual(q)
        expect(w.speech).toEqual({
            kind: 'say',
            text: m.prompt_cannot_use({tool: m.names_pickaxe_pickaxe(), action: m.prompt_harvest()}),
            left: 2.5,
        })
    })

    test('better pickaxe shown after pickaxe research', () => {
        const w = new World()
        expect(w.skuShown('buy-pickaxe')).toBe(true)
        expect(w.skuOpen('buy-pickaxe')).toBe(false)
        expect(w.skuShown('buy-better-pickaxe')).toBe(false)
        w.done.add('unlock-better-tools')
        expect(w.skuOpen('buy-pickaxe')).toBe(true)
        expect(w.skuShown('buy-better-pickaxe')).toBe(false)
        expect(w.skuOpen('buy-better-pickaxe')).toBe(false)
        w.done.add('unlock-hardened-tools')
        expect(w.skuShown('buy-better-pickaxe')).toBe(true)
        expect(w.skuOpen('buy-better-pickaxe')).toBe(true)
    })
})

describe('beta-5 invariants', () => {
    test('buy-pipe 2; two adjacent owned edges join one net', () => {
        expect(SKUS['buy-pipe'].price).toBe(2)
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 50
        w.buy('buy-pipe')
        expect(w.seats[0].place).toEqual({kind: 'sku', id: 'buy-pipe'})
        const e1: Edge = {axis: 'h', col: 10, row: 12}
        const e2: Edge = {axis: 'h', col: 11, row: 12}
        w.placePipe(e1)
        w.placePipe(e2)
        expect(w.seats[0].place).toEqual({kind: 'sku', id: 'buy-pipe'})
        expect(w.hasPipe(e1)).toBe(true)
        expect(w.hasPipe(e2)).toBe(true)
        expect(w.money).toBe(46)
        const netA = w.netOfVertex({col: 10, row: 12})
        const netB = w.netOfVertex({col: 12, row: 12})
        expect(netA).toBeDefined()
        expect(netA).toBe(netB)
    })

    test('junction classification', () => {
        const v = {col: 10, row: 12}
        const hL: Edge = {axis: 'h', col: 9, row: 12}
        const hR: Edge = {axis: 'h', col: 10, row: 12}
        const vD: Edge = {axis: 'v', col: 10, row: 12}
        expect(junction(v, e => sameEdge(e, hL))).toBe('stub')
        expect(junction(v, e => sameEdge(e, hL) || sameEdge(e, hR))).toBe('I')
        expect(junction(v, e => sameEdge(e, hL) || sameEdge(e, vD))).toBe('L')
        expect(junction(v, e => sameEdge(e, hL) || sameEdge(e, hR) || sameEdge(e, vD))).toBe('T')
        expect(junction(v, () => true)).toBe('X')
    })

    test('prices outputs starter reservoirs', () => {
        expect(SKUS['buy-pumpjack'].price).toBe(75)
        expect(SKUS['buy-well'].price).toBe(50)
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.done.add('unlock-adv-irrigation')
        w.done.add('unlock-water-storage')
        w.money = 200
        w.buy('buy-pipe')
        const e1: Edge = {axis: 'h', col: 10, row: 12}
        w.placePipe(e1)
        const wellAt = {col: 20, row: 12}
        w.setCell(wellAt, bare('soft', 0))
        w.buy('buy-well')
        w.confirmPlace(wellAt)
        const well = w.cell(wellAt)
        expect(well.kind).toBe('well')
        if (well.kind !== 'well') return
        expect(well.water.rate).toBe(SOURCE.well.rate)
        expect(well.water.capacity).toBe(SOURCE.well.capacity)
        expect(well.water.stored).toBe(SOURCE.well.start)
        expect(w.wells).toHaveLength(1)
        const net = w.netOfVertex(PUMP_VERTEX)
        expect(net).toBeDefined()
        expect(net?.sources).toHaveLength(1)
        const wellNet = w.netOfVertex(wellAt)
        expect(wellNet).toBeDefined()
        expect(wellNet?.sources).toHaveLength(1)
        expect(wellNet).not.toBe(net)
    })

    test('well is a 1x1 source cell: joins its four corners into one net, fills a bucket, deletes like a building', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.done.add('unlock-adv-irrigation')
        w.done.add('unlock-water-storage')
        w.money = 200
        const at = {col: 10, row: 12}
        w.setCell(at, bare('soft', 0))
        w.buy('buy-well')
        w.confirmPlace(at)
        expect(w.cell(at).kind).toBe('well')
        const a = w.netOfVertex({col: 10, row: 12})
        const b = w.netOfVertex({col: 11, row: 13})
        expect(a).toBeDefined()
        expect(a).toBe(b)
        expect(fillable(w, at)).toBe(true)
        w.armDelete()
        w.deleteBuilding(at)
        expect(w.cell(at).kind).toBe('untilled')
        expect(w.wells).toHaveLength(0)
    })

    test('one jack + five sprinklers share the source and water growing tiles', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.done.add('unlock-water-storage')
        w.money = 500
        w.buy('buy-pumpjack')
        const at = {col: 5, row: 20}
        w.setCell(at, bare('soft', 0))
        w.setCell({col: 6, row: 20}, bare('soft', 0))
        w.confirmPlace(at)
        expect(w.cell(at).kind).toBe('pump')
        const jack = w.pumps[1]
        const before = jack.water.stored
        w.buy('buy-pipe')
        ;[5, 6, 7, 8, 9].forEach(col => {
            w.placePipe({axis: 'h', col, row: 20})
        })
        w.buy('buy-sprinkler')
        ;[5, 6, 7, 8, 9].forEach(col => {
            w.placeSprinkler({variant: 'basic', at: {col, row: 20}, tune: {kind: 'flat'}, inn: 0, hold: 0})
        })
        const soils: Soil[] = []
        ;[5, 6, 7, 8, 9].forEach(col => {
            const s = bed(0.2)
            soils.push(s)
            const p = new Plant('carrot', 'base', 0)
            w.setCell({col, row: 19}, {kind: 'growing', soil: s, plant: p})
        })
        for (let n = 0; n < 10; n++) w.tick(1 / 15)
        soils.forEach((s, i) => {
            expect(s.water).toBeGreaterThan(0.2)
            void i
        })
        expect(jack.water.stored).toBeLessThan(before)
        expect(jack.water.drawn).toBeGreaterThan(0)
    })

    test('sprinkler vfx flips on the tick the pour changes, not on the big tick', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.done.add('unlock-water-storage')
        w.money = 500
        w.buy('buy-pumpjack')
        const at = {col: 5, row: 20}
        w.setCell(at, bare('soft', 0))
        w.setCell({col: 6, row: 20}, bare('soft', 0))
        w.confirmPlace(at)
        w.buy('buy-pipe')
        w.placePipe({axis: 'h', col: 5, row: 20})
        w.buy('buy-sprinkler')
        const v = {col: 5, row: 20}
        w.placeSprinkler({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        w.setCell({col: 5, row: 19}, {kind: 'growing', soil: bed(0.2), plant: new Plant('carrot', 'base', 0)})

        w.tick(DT_MAX)
        expect(w.vfx.get(vertexKey(v))).toBe(true)

        w.setCell({col: 5, row: 19}, bare('soft', 0))
        w.tick(DT_MAX)
        expect(w.vfx.get(vertexKey(v))).toBe(false)
        expect(w.now * DT_MAX).toBeLessThan(BIG_TICK)
    })

    test('pipes no source rate 0', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 100
        w.buy('buy-pipe')
        const e: Edge = {axis: 'h', col: 10, row: 20}
        w.placePipe(e)
        w.buy('buy-sprinkler')
        w.placeSprinkler({variant: 'basic', at: {col: 10, row: 20}, tune: {kind: 'flat'}, inn: 0, hold: 0})
        expect(w.rate({col: 10, row: 20})).toBe(0)
    })

    test('research names parent path', () => {
        expect(RESEARCH['unlock-advanced-plants']).toMatchObject({
            path: 'unlock-multi-crop',
            parent: 'unlock-multi-crop',
        })
        expect(RESEARCH['unlock-irrigation']).toMatchObject({
            name: 'Irrigation',
            path: 'unlock-irrigation',
            parent: null,
        })
        expect(RESEARCH['unlock-heirloom']).toMatchObject({
            name: 'Heirloom crops',
            path: 'unlock-multi-crop',
            parent: 'unlock-crop-variants',
        })
        expect(RESEARCH['unlock-auto-irrigation']).toMatchObject({
            name: 'Automated irrigation',
            path: 'unlock-irrigation',
            parent: 'unlock-irrigation',
        })
        expect(RESEARCH['unlock-adv-irrigation']).toMatchObject({
            name: 'Advanced irrigation',
            path: 'unlock-irrigation',
            parent: 'unlock-auto-irrigation',
        })
        expect(RESEARCH['unlock-smart-irrigation']).toMatchObject({
            parent: 'unlock-advanced-sensors',
        })
        expect(RESEARCH['unlock-silos'].parent).toBe('unlock-vehicles')
        expect(RESEARCH['unlock-dispatch']).toMatchObject({
            name: 'Automated dispatch',
            path: 'unlock-irrigation',
            parent: 'unlock-silos',
            grants: [m.research_grant_automate()],
            effect: {kind: 'feature'},
        })
        expect(Object.keys(RESEARCH).includes('unlock-pumpjack')).toBe(false)
        const w = new World()
        w.done.add('unlock-irrigation')
        expect(w.skuShown('buy-sprinkler')).toBe(true)
        expect(w.skuOpen('buy-sprinkler')).toBe(false)
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        expect(w.skuOpen('buy-sprinkler')).toBe(true)
    })

    test('`unlock-dispatch` parent `unlock-silos`, `unlock-silos` parent `unlock-vehicles`, `effect` `feature`, grants Automate chrome. Card **Automated dispatch**. Cost 160, seconds 80 preference. Automate chrome iff that row is in `done`. `buy-traffic-light` unlock `unlock-dispatch`. `Act.route` no-op unless `unlock-dispatch` in `done`.', () => {
        expect(RESEARCH['unlock-silos'].parent).toBe('unlock-vehicles')
        expect(RESEARCH['unlock-dispatch']).toMatchObject({
            parent: 'unlock-silos',
            effect: {kind: 'feature'},
            grants: [m.research_grant_automate()],
            name: 'Automated dispatch',
            cost: 160,
            seconds: 80,
        })
        expect(SKUS['buy-traffic-light'].unlock).toBe('unlock-dispatch')
        const w = new World(1)
        expect(w.routes).toHaveLength(1)
        w.createRoute()
        expect(w.routes).toHaveLength(1)
        w.done.add('unlock-dispatch')
        w.createRoute()
        expect(w.routes).toHaveLength(2)
    })

    test('delete no money change; pumpjack remains', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.done.add('unlock-water-storage')
        w.done.add('unlock-grinder')
        w.money = 200
        w.buy('buy-pumpjack')
        const at = {col: 10, row: 12}
        w.setCell(at, {kind: 'empty', soil: bed()})
        w.setCell({col: 11, row: 12}, {kind: 'empty', soil: bed()})
        w.confirmPlace(at)
        expect(w.cell(at).kind).toBe('pump')
        w.buy('buy-pipe')
        const e: Edge = {axis: 'h', col: 10, row: 12}
        w.placePipe(e)
        w.buy('buy-sprinkler')
        const v = {col: 10, row: 12}
        w.placeSprinkler({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        w.buy('buy-grinder')
        const g = {col: 8, row: 12}
        w.setCell(g, {kind: 'empty', soil: bed()})
        w.confirmPlace(g)
        w.armDelete()
        const money = w.money
        w.deletePipe(e)
        expect(w.money).toBe(money)
        expect(w.hasPipe(e)).toBe(false)
        w.deleteSprinkler(v)
        expect(w.money).toBe(money)
        expect(w.sprinklerAt(v)).toBeUndefined()
        w.deleteBuilding(g)
        expect(w.money).toBe(money)
        expect(w.cell(g).kind).toBe('untilled')
        expect(w.cell(at).kind).toBe('pump')
        expect(w.pumps).toHaveLength(2)
    })

    test('aoe formulas', () => {
        const v = {col: 10, row: 12}
        expect(sorted(aoe({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0}))).toEqual(
            sorted([
                {col: 9, row: 11},
                {col: 10, row: 11},
                {col: 9, row: 12},
                {col: 10, row: 12},
            ]),
        )
        expect(sorted(aoe({variant: 'large', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0}))).toEqual(
            sorted(
                [-2, -1, 0, 1].flatMap(dr => [-2, -1, 0, 1].map(dc => ({col: 10 + dc, row: 12 + dr}))),
            ),
        )
        expect(sorted(aoe({variant: 'vert', at: v, facing: 'ns', tune: {kind: 'flat'}, inn: 0, hold: 0}))).toEqual(
            sorted(
                [-2, -1, 0, 1].flatMap(dr => [-1, 0].map(dc => ({col: 10 + dc, row: 12 + dr}))),
            ),
        )
        expect(sorted(aoe({variant: 'vert', at: v, facing: 'ew', tune: {kind: 'flat'}, inn: 0, hold: 0}))).toEqual(
            sorted(
                [-1, 0].flatMap(dr => [-2, -1, 0, 1].map(dc => ({col: 10 + dc, row: 12 + dr}))),
            ),
        )
    })

    test('sprinkler waters growing soil only; ripe untouched', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 100
        w.buy('buy-pipe')
        w.placePipe(PUMP_EDGE)
        w.buy('buy-sprinkler')
        w.placeSprinkler({variant: 'basic', at: PUMP_VERTEX, tune: {kind: 'flat'}, inn: 0, hold: 0})
        const gs = bed(0.5)
        const g = new Plant('carrot', 'base', 0)
        w.setCell(PUMP_PLOT, {kind: 'growing', soil: gs, plant: g})
        const rs = bed(0.5)
        const r = new Plant('carrot', 'base', 0)
        r.maturity = 1
        w.setCell(PUMP_PLOT_EAST, {kind: 'ripe', soil: rs, plant: r})
        w.tick(1 / 15)
        expect(gs.water).toBeGreaterThan(0.5)
        expect(rs.water).toBe(0.5)
    })

    test('place basic, no incident pipe, succeeds, rate 0', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 100
        w.buy('buy-sprinkler')
        const v = {col: 10, row: 12}
        w.placeSprinkler({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        expect(w.sprinklerAt(v)).toEqual({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        expect(w.rate(v)).toBe(0)
    })

    test('isolated sprinkler then source-touching pipe at vertex', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 100
        w.buy('buy-sprinkler')
        const v = PUMP_VERTEX
        w.placeSprinkler({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        const g = new Plant('carrot', 'base', 0)
        w.setCell(PUMP_PLOT, {kind: 'growing', soil: bed(0.5), plant: g})
        expect(w.rate(v)).toBe(0)
        w.buy('buy-pipe')
        w.placePipe(PUMP_EDGE)
        expect(w.rate(v)).toBeCloseTo(SPRINKLER_TILE_RATE, 9)
    })

    test('growing in AoE R>0 soil not below dry trajectory', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-auto-irrigation')
        w.money = 100
        w.buy('buy-pipe')
        w.placePipe(PUMP_EDGE)
        w.buy('buy-sprinkler')
        const v = PUMP_VERTEX
        w.placeSprinkler({variant: 'basic', at: v, tune: {kind: 'flat'}, inn: 0, hold: 0})
        const s = bed(0.5)
        const g = new Plant('carrot', 'base', 0)
        w.setCell(PUMP_PLOT, {kind: 'growing', soil: s, plant: g})
        const r = w.rate(v)
        expect(r).toBeGreaterThan(0)
        const dt = 1 / 15
        const dry = 0.5 - g.stats(w.modifiers).waterUsePerSec * dt
        w.tick(dt)
        expect(s.water).toBeGreaterThanOrEqual(dry)
        expect(s.water).toBeGreaterThan(0.5)
    })
})

describe('beta-6 invariants', () => {
    test('pack prices and CROPS match the table', () => {
        expect(CROPS.carrot).toMatchObject({
            growSeconds: 90,
            waterUsePerSec: 0.0041667,
            sale: 3,
            seed: 1,
            rotSeconds: 420,
        })
        expect(CROPS.potato).toMatchObject({
            growSeconds: 120,
            waterUsePerSec: 0.0035417,
            sale: 5,
            seed: 2,
            rotSeconds: 600,
        })
        expect(CROPS.wheat).toMatchObject({
            growSeconds: 180,
            waterUsePerSec: 0.0041667,
            sale: 9,
            seed: 2,
            rotSeconds: 420,
        })
        expect(CROPS.tomato).toMatchObject({
            growSeconds: 220,
            waterUsePerSec: 0.005625,
            sale: 14,
            seed: 3,
            rotSeconds: 300,
        })
        expect(CROPS.raspberry).toMatchObject({
            growSeconds: 300,
            waterUsePerSec: 0.0052083,
            sale: 24,
            seed: 4,
            rotSeconds: 160,
        })
        expect(SKUS['pack-carrot'].price).toBe(3)
        expect(SKUS['pack-potato'].price).toBe(6)
        expect(SKUS['pack-wheat'].price).toBe(10)
        expect(SKUS['pack-tomato'].price).toBe(15)
        expect(SKUS['pack-raspberry'].price).toBe(20)
    })

    test('ripe plant freshness starts 1 then rots', () => {
        const w = new World()
        const p = new Plant('raspberry', 'base', 0)
        w.setCell(AT, {kind: 'ripe', soil: bed(), plant: p})
        expect(p.freshness).toBe(1)
        const rot = CROPS.raspberry.rotSeconds
        for (let t = 0; t < rot && w.cell(AT).kind === 'ripe'; t += 1 / 15) {
            w.tick(1 / 15)
        }
        expect(w.cell(AT).kind).toBe('rotten')
    })

    test('harvest bakes unitSale from freshness', () => {
        const w = new World()
        w.seats[0].hand = {kind: 'empty'}
        w.seats[0].actor.x = AT.col + 0.5
        w.seats[0].actor.y = AT.row + 0.5
        const sale = new Plant('carrot', 'base', 0).stats(w.modifiers).sale
        const a = new Plant('carrot', 'base', 0)
        a.freshness = 1
        w.setCell(AT, {kind: 'ripe', soil: bed(), plant: a})
        w.click(AT)
        for (let i = 0; i < 20; i++) w.tick(1 / 15)
        {
            const h = readHand(w)
            expect(h.kind).toBe('hold')
            expect(h.kind === 'hold' && h.item.kind === 'fruit' ? h.item.unitSale : undefined).toBe(sale)
            expect(h.kind === 'hold' && h.item.kind === 'fruit' ? h.item.freshness : undefined).toBeCloseTo(1, 2)
        }
        expect(freshMul(0.8, 0.8)).toBe(1)
        expect(freshMul(0.4, 0.8)).toBe(0.5)
        w.seats[0].hand = {kind: 'empty'}
        const b = new Plant('carrot', 'base', 0)
        b.freshness = 0.4
        w.setCell(AT, {kind: 'ripe', soil: bed(), plant: b})
        w.click(AT)
        for (let i = 0; i < 20; i++) {
            const cell = w.cell(AT)
            if (cell.kind === 'ripe') cell.plant.freshness = 0.4
            w.tick(1 / 15)
        }
        {
            const h = readHand(w)
            expect(h.kind).toBe('hold')
            expect(h.kind === 'hold' && h.item.kind === 'fruit' ? h.item.unitSale : undefined).toBe(sale)
            expect(h.kind === 'hold' && h.item.kind === 'fruit' ? h.item.freshness : undefined).toBeCloseTo(0.4, 2)
        }
    })

    test('fruit merge weighted unitSale and freshness', () => {
        const w = new World()
        w.seats[0].inventory[0] = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'carrot',
                variety: 'base',
                quality: 0,
                count: 1,
                unitSale: 4,
                freshness: 1,
                cut: false
            },
        }
        w.seats[0].inventory[1] = {
            kind: 'hold',
            item: {
                kind: 'fruit',
                crop: 'carrot',
                variety: 'base',
                quality: 0,
                count: 1,
                unitSale: 6,
                freshness: 1,
                cut: false
            },
        }
        w.compactInventory()
        const slot = w.seats[0].inventory[0]
        expect(slot.kind === 'hold' && slot.item.kind === 'fruit' && slot.item.unitSale).toBe(5)
        expect(slot.kind === 'hold' && slot.item.kind === 'fruit' && slot.item.count).toBe(2)
        if (slot.kind === 'hold' && slot.item.kind === 'fruit') expect(fruitMoney(slot.item, HARDNESS.normal.freshFull)).toBe(10)
    })

    test('buy-delete is not a SkuId; the build shelf has no Delete', () => {
        expect((Object.keys(SKUS) as string[]).includes('buy-delete')).toBe(false)
        expect(SHELF_SKUS.includes('buy-delete' as SkuId)).toBe(false)
        expect(SHELF_SKUS.some((id: SkuId) => skuLabel(id) === 'Delete')).toBe(false)
    })

    test('every sku sits in exactly one Build shelf group, or is sold at a store, or is hidden', () => {
        const hidden: readonly SkuId[] = ['buy-and', 'buy-or', 'buy-water-system']
        const store: readonly SkuId[] = [
            'pack-carrot',
            'pack-potato',
            'pack-wheat',
            'pack-tomato',
            'pack-grape',
            'pack-raspberry',
            'pack-sugar-cane',
            'pack-chilli',
            'pack-grass',
            'buy-fertilizer',
            'buy-weed-spray',
            'buy-sugar',
        ]
        const shelved = SHELVES.flatMap(s => s.groups.flatMap(g => g.skus))
        expect(shelved.filter(id => hidden.includes(id))).toEqual([])
        expect(shelved.filter(id => store.includes(id))).toEqual([])
        expect([...shelved].sort()).toEqual(
            (Object.keys(SKUS) as SkuId[]).filter(id => !hidden.includes(id) && !store.includes(id)).sort(),
        )
        expect(SHELF_SKUS.length + store.length + hidden.length).toBe(Object.keys(SKUS).length)
    })

    test('pack-grass is not on Build; seed packs sit at the Seed silo', () => {
        expect(SHELF_SKUS.filter((id: SkuId) => SKUS[id].tab === 'seeds')).toEqual([])
        expect(SHELVES.find(s => s.id === 'land')?.groups.some(g => g.skus.includes('pack-grass'))).toBe(false)
        expect(SHELVES.find(s => s.groups.some(g => g.skus.includes('buy-sorter')))?.id).toBe('storage')
        expect(SHELVES.find(s => s.groups.some(g => g.skus.includes('buy-fence')))?.id).toBe('logic')
        expect(SHELVES.find(s => s.id === 'land')?.label()).toBe('Decorative')
        expect(SHELVES.find(s => s.id === 'land')?.groups.some(g => g.skus.includes('buy-fence'))).toBe(false)
        expect(SHELF_SKUS.includes('pack-grass')).toBe(false)
    })

    test('delete pumpjack money unchanged both empty starter remains', () => {
        const w = new World()
        w.done.add('unlock-irrigation')
        w.done.add('unlock-water-storage')
        w.money = 200
        w.buy('buy-pumpjack')
        w.setCell(AT, {kind: 'empty', soil: bed()})
        w.setCell({col: 11, row: 12}, {kind: 'empty', soil: bed()})
        w.confirmPlace(AT)
        expect(w.cell(AT).kind).toBe('pump')
        expect(w.cell({col: 11, row: 12}).kind).toBe('pump')
        const starter = PUMP_WEST
        expect(w.cell(starter).kind).toBe('pump')
        w.armDelete()
        const money = w.money
        w.deleteBuilding(AT)
        expect(w.money).toBe(money)
        expect(w.cell(AT).kind).toBe('untilled')
        expect(w.cell({col: 11, row: 12}).kind).toBe('untilled')
        expect(w.cell(starter).kind).toBe('pump')
        expect(w.pumps).toHaveLength(1)
        expect(w.pumps[0].form).toBe('starter')
    })

    test('delete chest drops items; house delete is no-op', () => {
        const w = new World()
        w.money = 200
        w.buy('buy-chest')
        w.setCell(AT, {kind: 'empty', soil: bed()})
        w.confirmPlace(AT)
        const chest = w.cell(AT)
        expect(chest.kind).toBe('chest')
        if (chest.kind !== 'chest') return
        chest.slots[0] = {kind: 'hold', item: {kind: 'tree-seed', tree: 'olive', variety: 'base', quality: 0}}
        chest.slots[1] = {kind: 'hold', item: {kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 2}}
        w.armDelete()
        const n = w.drops.length
        w.deleteBuilding(AT)
        expect(w.cell(AT).kind).toBe('untilled')
        expect(w.drops).toHaveLength(n + 2)
        expect(w.drops.some(d => d.at.col === AT.col && d.at.row === AT.row && d.item.kind === 'tree-seed')).toBe(true)
        const house = {col: 14, row: 6}
        expect(w.cell(house).kind).toBe('house')
        w.deleteBuilding(house)
        expect(w.cell(house).kind).toBe('house')
        w.click(house)
        expect(w.cell(house).kind).toBe('house')
    })

    test('rotten shovel empties with compostable drop; pickaxe and empty hand do not', () => {
        const w = new World()
        w.setCell(AT, {kind: 'rotten', soil: bed(), crop: 'carrot'})
        w.seats[0].hand = {kind: 'hold', item: makePickaxe('pickaxe')}
        w.seats[0].actor.x = AT.col + 0.5
        w.seats[0].actor.y = AT.row + 0.5
        const drops = w.drops.length
        w.click(AT)
        expect(w.cell(AT).kind).toBe('rotten')
        w.seats[0].hand = {kind: 'empty'}
        w.click(AT)
        expect(w.cell(AT).kind).toBe('rotten')
        while (w.seats[0].queue.length > 0) w.tick(1 / 15)
        w.seats[0].hand = {kind: 'hold', item: {kind: 'shovel', id: 'shovel', usesLeft: 10, workSeconds: 0}}
        w.click(AT)
        w.tick(0.05)
        expect(w.cell(AT).kind).toBe('empty')
        expect(w.drops).toHaveLength(drops)
        expect(w.drops.some(d => d.at.col === AT.col && d.at.row === AT.row && d.item.kind === 'rotten')).toBe(false)
    })

    test('different rarity seeds do not merge', () => {
        const w = new World()
        w.seats[0].inventory[0] = {
            kind: 'hold',
            item: {kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 2}
        }
        w.seats[0].inventory[1] = {
            kind: 'hold',
            item: {kind: 'seeds', crop: 'potato', variety: 'bintje', quality: 0, count: 3}
        }
        w.compactInventory()
        const a = w.seats[0].inventory[0]
        const b = w.seats[0].inventory[1]
        expect(a.kind === 'hold' && a.item.kind === 'seeds' && a.item.variety).toBe('base')
        expect(a.kind === 'hold' && a.item.kind === 'seeds' && a.item.count).toBe(2)
        expect(b.kind === 'hold' && b.item.kind === 'seeds' && b.item.variety).toBe('bintje')
        expect(b.kind === 'hold' && b.item.kind === 'seeds' && b.item.count).toBe(3)
    })

    test('phase at t=0/60/156/216', () => {
        const c = new Clock()
        expect(c.phase()).toBe('sunrise')
        c.t = 60
        expect(c.phase()).toBe('day')
        c.t = 156
        expect(c.phase()).toBe('sunset')
        c.t = 216
        expect(c.phase()).toBe('twilight')
    })

    test('days display', () => {
        expect(days(90).toFixed(2)).toBe('0.38')
        expect(Number(days(360).toFixed(2))).toBe(1.5)
    })

    test('wilted plant stunts; growing wet plant still grows and both drink', () => {
        const w = new World()
        const drySoil = bed(0)
        const wilt = new Plant('carrot', 'base', 0)
        w.setCell(AT, {kind: 'growing', soil: drySoil, plant: wilt})
        const wetAt = {col: 11, row: 12}
        const wetSoil = bed(1)
        const wet = new Plant('carrot', 'base', 0)
        w.setCell(wetAt, {kind: 'growing', soil: wetSoil, plant: wet})
        const use = wilt.stats(w.modifiers).waterUsePerSec
        const dt = 1 / 15
        w.tick(dt)
        expect(drySoil.water).toBe(0)
        expect(wetSoil.water).toBeCloseTo(1 - use * dt, 9)
        expect(wilt.maturity).toBeCloseTo((dt * STUNT) / CROPS.carrot.growSeconds, 9)
        expect(wet.maturity).toBeCloseTo(dt / CROPS.carrot.growSeconds, 9)
    })

    test("shop packs are `'base'` quality 0. `heirloom` skill gated on `unlock-heirloom`.", () => {
        expect(SKILLS.heirloom.gate).toEqual({kind: 'research', id: 'unlock-heirloom'})
        const w = new World(1)
        w.done.add('unlock-multi-crop')
        expect(w.buy('pack-wheat')).toBeUndefined()
        expect(w.silo.seeds.find(st => st.crop === 'wheat' && st.variety === 'base')).toEqual({
            crop: 'wheat',
            variety: 'base',
            quality: 0,
            count: 5,
        })
    })

    test('wilt drains happiness', () => {
        const w = new World()
        const p = new Plant('carrot', 'base', 0)
        w.setCell(AT, {kind: 'growing', soil: bed(0), plant: p})
        w.tick(1 / 15)
        expect(p.happiness).toBeLessThan(HAPPY_START)
        expect(p.happiness).toBeGreaterThan(0)
    })
})

describe('world.dest', () => {
    test('dest(hangar | silo | still | fill) is the origin of that instance, not the interior cell clicked. dest(inventory) is DOOR. dest(consign) is PAD.', () => {
        const w = new World(1)
        w.unlockAll()
        w.money = 999
        w.buy('buy-hangar')
        w.confirmPlace(AT)
        expect(dest({act: 'hangar', at: {col: AT.col + 1, row: AT.row + 1}}, w)).toEqual(AT)
        expect(dest({act: 'silo', at: {col: SILO_BASE.col, row: SILO_BASE.row + 1}}, w)).toEqual({
            col: SILO_BASE.col,
            row: SILO_BASE.row,
        })
        const stillAt = {col: 10, row: 16}
        w.buy('buy-still')
        w.confirmPlace(stillAt)
        expect(dest({act: 'still', at: {col: stillAt.col + 1, row: stillAt.row}}, w)).toEqual(stillAt)
        expect(dest({act: 'fill', at: PUMP_WEST}, w)).toEqual(PUMP_WEST)
        expect(dest({act: 'fill', at: PUMP_EAST}, w)).toEqual(PUMP_WEST)
        w.buy('buy-pumpjack')
        const jack = {col: 8, row: 16}
        w.confirmPlace(jack)
        expect(dest({act: 'fill', at: {col: jack.col + 1, row: jack.row}}, w)).toEqual(jack)
        expect(dest({act: 'inventory'}, w)).toEqual(DOOR)
        expect(dest({act: 'consign', at: {col: WAREHOUSE_BASE.col, row: WAREHOUSE_BASE.row}}, w)).toEqual(PAD)
        const additiveSouth = {col: ADDITIVE_BASE.col, row: ADDITIVE_BASE.row + 1}
        expect(dest({act: 'additives', at: additiveSouth}, w)).toEqual(additiveSouth)
    })
})

describe('world.pulse', () => {
    test('World has no pulse field. Last-action highlight gone. Not a cmd. Not Save.', () => {
        const w = new World(1)
        expect('pulse' in w).toBe(false)
        w.buy('buy-pipe')
        w.placePipe(PUMP_EDGE)
        expect('pulse' in w).toBe(false)
    })
})

describe('family.unlockSkills', () => {
    test('`unlockAllSkills`: every `SKILLS` id at `maxTier` on the one pool; ignores gates; rebuilds skill modifiers from owned `better-*` whose `saleMul` is not 1 at that tier; `unlockAll` still does not grant skills.', () => {
        const w = new World(1)
        w.grantPoints(1)
        const points = w.points
        const done = w.done.size
        w.unlockAllSkills()
        SKILL_IDS.forEach(id => {
            expect(w.skillTier(id)).toBe(SKILLS[id].maxTier)
        })
        expect(w.done.has('unlock-advanced-plants')).toBe(false)
        expect(w.skillTier('better-grape')).toBe(SKILLS['better-grape'].maxTier)
        expect(w.points).toBe(points)
        expect(w.done.size).toBe(done)
        expect(w.modifiers.filter(mod => mod.source === 'skill')).toEqual([])
        expect(w.skuPrice('buy-shovel')).toBe(SKUS['buy-shovel'].price)
        expect(w.log).toEqual([{a: Act.cheat, t: 0, p: 0, k: 'skills'}])

        const u = new World(1)
        const owned = u.family.owned.size
        u.unlockAll()
        expect(u.family.owned.size).toBe(owned)
    })
})

describe('vehicles.silo-store', () => {
    test('vehicles.silo-store - The three field silos hold what their name says and open the walk-up panel their starter twin uses. Seeding silo SILO_FIELD_SEED_CAP seeds, Additive silo SILO_FIELD_ADDITIVE_CAP liters, Produce silo PRODUCE_SLOTS slots of fruit, weed and grass only.', () => {
        const w = new World(1)
        w.unlockAll()
        const put = (sku: SkuId, at: {col: number; row: number}) => {
            w.money = 99999
            w.buy(sku)
            w.confirmPlace(at)
            return w.cell(at)
        }
        const seed = put('buy-silo-seed', {col: 6, row: 20})
        const spray = put('buy-silo-spray', {col: 10, row: 20})
        const produce = put('buy-silo-produce', {col: 14, row: 20})
        if (seed.kind !== 'silo-seed' || spray.kind !== 'silo-spray' || produce.kind !== 'silo-produce') throw new Error('kind')

        expect(seed.cap).toBe(SILO_FIELD_SEED_CAP)
        expect(spray.cap).toBe(SILO_FIELD_ADDITIVE_CAP)
        expect(produce.cap).toBe(PRODUCE_SLOTS)
        expect(produce.slots).toHaveLength(PRODUCE_SLOTS)

        expect(seed.put('carrot', 'base', 0.5, 40)).toBe(40)
        expect(seed.put('grass', 'base', 0, 5)).toBe(5)
        expect(seed.used).toBe(45)
        expect(spray.putAdditive('fertilizer', 90)).toBe(90)
        expect(spray.used).toBe(90)

        const fruit = {kind: 'fruit', crop: 'carrot', variety: 'base', quality: 0.5, count: 2, unitSale: 3, freshness: 1, cut: false} as const
        expect(produce.accept(fruit)).toBe(1)
        expect(produce.accept({kind: 'weed', count: 1})).toBe(1)
        expect(produce.accept({kind: 'grass', count: 1})).toBe(1)
        expect(produce.accept({kind: 'seeds', crop: 'carrot', variety: 'base', quality: 0, count: 1})).toBe(0)
        expect(produce.accept({kind: 'wood', count: 1})).toBe(0)
        expect(produce.accept(makeShovel('shovel'))).toBe(0)

        const walk = (at: {col: number; row: number}) => {
            w.ackCue()
            w.seats[0].actor.x = at.col + 0.5
            w.seats[0].actor.y = at.row + 3.5
            w.click(at)
            for (let i = 0; i < 200; i++) w.tick(1 / 15)
            return w.seats[0].cue.kind
        }
        expect(walk({col: 6, row: 20})).toBe('silo')
        expect(walk({col: 10, row: 20})).toBe('additives')
        expect(walk({col: 14, row: 20})).toBe('chest')
    })
})

const LEVELS: readonly Difficulty[] = ['peaceful', 'normal', 'hard']

describe('rules.new', () => {
    test('rules.new', () => {
        const rules = {difficulty: 'hard' as const, speed: 'fast' as const}
        const w = new World(1, undefined, rules)
        expect(w.rules).toEqual(rules)
        expect(w.pace).toBe(GAME_SPEED.fast)
        let apple = false
        w.forEachCell((_at, c) => {
            if (c.kind !== 'tree' || c.species !== 'apple') return
            expect(c.soil.weedChance).toBe(w.hard.weedChance)
            apple = true
        })
        expect(apple).toBe(true)

        const plain = new World(1)
        expect(plain.rules).toEqual({difficulty: 'normal', speed: 'normal'})
        expect(plain.pace).toBe(GAME_SPEED.normal)
        expect(plain.hard).toBe(HARDNESS.normal)
    })
})

describe('world.flags', () => {
    test('world.flags', () => {
        expect([...new World(1).flags]).toEqual([])
        expect([...new World(1, undefined, RULES_NORMAL, ['DLC_BnB']).flags]).toEqual(['DLC_BnB'])

        const w = new World(1)
        w.featureFlag('DLC_BnB')
        expect(w.flags.has('DLC_BnB')).toBe(true)
        const loaded = parse(JSON.stringify(dump(w)))
        expect(loaded.ok).toBe(true)
        if (!loaded.ok) return
        expect([...loaded.world.flags]).toEqual(['DLC_BnB'])
    })
})

describe('rules.fresh', () => {
    test('rules.fresh', () => {
        for (const difficulty of LEVELS) {
            const full = HARDNESS[difficulty].freshFull
            expect(freshMul(full, full)).toBe(1)
            expect(freshMul(1, full)).toBe(1)
            expect(freshMul(full / 2, full)).toBe(0.5)
            expect(freshMul(0, full)).toBe(0)
        }
    })
})

