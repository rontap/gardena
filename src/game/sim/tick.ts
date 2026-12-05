import { FREEZER_ROT_MUL, ROTTEN_GROUND_DAYS } from '../defs/items.ts'
import { EXPERT_IDS, jamRotMul } from '../defs/skills.ts'
import { CROPS } from '../defs/crops.ts'
import { pumpBill } from '../defs/weather.ts'
import { statsOf } from './modifiers.ts'
import { tickButton } from './sensor.ts'
import { BIG_TICK } from './soil.ts'
import { isTilled } from './plot.ts'
import { soakDelta, pumpCostMul } from './weather.ts'
import { pullMachineStores } from './feature-machines/machines.tick.ts'
import * as machines from './feature-machines/machines.tick.ts'
import { sproutWeeds, sproutGrass } from './feature-field/field.ts'
import * as field from './feature-field/field.ts'
import * as burrow from './feature-burrow/burrow.ts'
import { mushroomSeam } from './feature-mushroom/mushroom.ts'
import { animalsSeam } from './feature-animals/animals.ts'
import { EGG_ROT_SECONDS } from '../defs/animals.ts'
import { advanceGrandma } from './feature-necronomicon/necronomicon.ts'
import * as vehicles from './feature-vehicles/vehicle.ts'
import * as queue from './queue.ts'
import { walkSpeed } from './walk.ts'
import * as nets from './nets.ts'
import { tickPond } from './pond.ts'
import { addRep, applyDayDemand, recover, startContracts, tickContracts } from './feature-contracts/market.ts'
import { tutorialTick } from './tutorial.ts'
import { settleLoan } from './loan.ts'
import { STALL_IDS } from './stall.ts'
import type { FruitStack, Item, Slot } from './item.ts'
import { pointsForEndedDay, stipendOf, type World } from './world.ts'

export function tickSpeech(world: World, dt: number): void {
  if (world.speech.kind !== 'say') return
  world.speech.left -= dt
  if (world.speech.left > 0) return
  world.speech = { kind: 'none' }
  world.pingFor('speech')
}

export function tickJob(world: World, dt: number): void {
  if (world.job.kind === 'idle') return
  const cheat = world.cheatFastResearch ? 3 : 1
  world.job.left -= dt * cheat
  if (world.job.left > 0) return
  const id = world.job.id
  world.done.add(id)
  world.tally.research.push(id)
  world.job = { kind: 'idle' }
  if (id === 'unlock-smart-irrigation') world.rebuildWired()
  if (id === 'unlock-contracts') startContracts(world)
  world.ping()
}

export function tickButtons(world: World): void {
  for (const at of world.buttons.values()) {
    const c = world.cell(at)
    if (c.kind === 'button') tickButton(c)
  }
}

export function tickFreshness(world: World, dt: number): void {
  const rot = (f: FruitStack, mul: number) => {
    const next =
      f.freshness -
      (dt * mul) / (statsOf(f.crop, f.named, 0, world.modifiers).rotSeconds * jamRotMul(world.skillTier('jam'), f.freshness))
    f.freshness = next < 0 ? 0 : next
  }
  const spoil = (item: Item, mul: number): Item => {
    if (item.kind === 'egg') {
      item.freshness = Math.max(0, item.freshness - (dt * mul) / EGG_ROT_SECONDS)
      return item.freshness > 0 ? item : { kind: 'rotten', cls: 'fruit', count: item.count, createdAt: world.clock.day }
    }
    if (item.kind !== 'fruit') return item
    rot(item, mul)
    if (item.freshness > 0) return item
    return { kind: 'rotten', cls: CROPS[item.crop].cls, count: item.count, createdAt: world.clock.day }
  }
  const slots = (mul: number) => (s: Slot) => {
    if (s.kind !== 'hold') return
    s.item = spoil(s.item, mul)
  }
  const open = slots(1)
  const chilled = slots(FREEZER_ROT_MUL)
  world.seats.forEach(s => {
    if (s.presence === 'away') return
    open(s.hand)
    s.inventory.forEach(open)
  })
  world.drops.forEach(d => {
    d.item = spoil(d.item, 1)
  })
  for (const at of world.stores.values()) {
    const c = world.cell(at)
    if (c.kind === 'chest') c.slots.forEach(open)
    if (c.kind === 'freezer') c.slots.forEach(chilled)
  }
  world.vehicles.forEach(v => {
    if (v.kind === 'quad') v.slots.forEach(open)
  })
  world.trailers.forEach(t => {
    if (t.kind === 'harvest') t.slots.forEach(open)
  })
}

export function clearOldRotten(world: World): void {
  const keep = world.drops.filter(
    d => d.item.kind !== 'rotten' || world.clock.day - d.item.createdAt < ROTTEN_GROUND_DAYS,
  )
  if (keep.length === world.drops.length) return
  world.drops.length = 0
  keep.forEach(d => world.drops.push(d))
}

export function tickBig(world: World, dt: number): void {
  world.bigAcc += dt
  if (world.bigAcc < BIG_TICK) return
  world.bigAcc -= BIG_TICK
  world.bigTicks += 1
  pullMachineStores(world)
  const d = soakDelta(world.weather(world.clock.day))
  if (d !== 0) {
    for (const at of world.tilled.values()) {
      const c = world.cell(at)
      if (!isTilled(c)) continue
      if (d > 0) c.soil.soak(d)
      else c.soil.drink(-d)
    }
    for (const at of world.grow.values()) {
      const c = world.cell(at)
      if (c.kind !== 'tree') continue
      if (d > 0) c.soil.soak(d)
      else c.soil.drink(-d)
    }
  }
  const fed = tickPond(world)
  const weeds = sproutWeeds(world)
  const grass = sproutGrass(world)
  if (weeds || grass || fed || d !== 0) world.pingFor('big')
}

export function tickVfx(world: World, pouring: ReadonlySet<string>): boolean {
  let changed = false
  world.vfx.forEach((_on, k) => {
    if (!world.sprinklers.has(k)) {
      world.vfx.delete(k)
      changed = true
    }
  })
  world.sprinklers.forEach((_s, k) => {
    const now = pouring.has(k)
    if (world.vfx.get(k) !== now) {
      world.vfx.set(k, now)
      changed = true
    }
  })
  return changed
}

export function tickWorld(world: World, dt: number): void {
  const seam = world.clock.advance(dt, world.pace) === 'seam'
  if (seam) {
    world.seats.forEach(s => {
      s.workLeft = 0
      s.workTotal = 0
      s.filling = false
    })
    tickContracts(world, world.nowDay())
    const stipend = stipendOf(world.clock.day - 1, world.hard.stipend)
    world.money += stipend
    const tax = world.tax()
    world.money -= tax
    const bill = pumpBill(world.pumpLiters, pumpCostMul(world.weather(world.clock.day - 1)))
    world.money -= bill
    world.pumpLiters = 0
    clearOldRotten(world)
    field.clearRipeWeeds(world)
    burrow.mintSeam(world)
    mushroomSeam(world)
    animalsSeam(world)
    field.tickTreesSeam(world)
    advanceGrandma(world, world.clock.day - 1)
    const { loan, payback } = settleLoan(world)
    const recap = {
      day: world.clock.day - 1,
      money: world.money,
      stipend,
      died: world.tally.died,
      harvests: world.tally.harvests,
      research: world.tally.research,
      tax,
      water: bill,
      loan,
      payback,
      loanDays: world.loanDays,
      contracts: world.tally.contracts,
    }
    world.recaps.push(recap)
    world.recapUnseen.push(recap.day)
    world.grantPoints(pointsForEndedDay(world.clock.day - 1))
    world.clock.banner = 4
    world.cue({ kind: 'day' })
    world.seam = { kind: 'play' }
    world.tally = { died: 0, harvests: 0, research: [], contracts: [] }
    if (world.done.has('unlock-contracts') && world.contracts.takenToday.length === 0) addRep(world, -world.hard.repIdle)
    world.contracts.takenToday = []
    world.contracts.swappedToday = false
    world.contracts.repDay = world.contracts.rep
    world.contracts.ceoDay = world.ceo === 'unlocked'
    world.contracts.expertDay = EXPERT_IDS.filter(id => world.skillTier(id) > 0)
    applyDayDemand(world)
    world.ping()
    return
  }
  tickSpeech(world, dt / world.pace)
  tickJob(world, dt)
  tickButtons(world)
  world.seats.forEach(s => {
    if (s.presence !== 'in') return
    if (world.driverVehicle(s.id) !== undefined) return
    world.act = s
    if (s.stride.x !== 0 || s.stride.y !== 0) {
      s.queue.length = 0
      s.workLeft = 0
      s.workTotal = 0
      s.filling = false
      const hypot = Math.hypot(s.stride.x, s.stride.y)
      const step = walkSpeed(world, s.actor.cell) * dt
      s.actor.x += (s.stride.x / hypot) * step
      s.actor.y += (s.stride.y / hypot) * step
      return
    }
    queue.tickQueue(world, dt)
  })
  world.act = world.seats[0]
  vehicles.tickVehicles(world, dt)
  field.tickField(world, dt)
  nets.gatherWater(world, dt)
  nets.evalSensors(world, dt)
  vehicles.tickDispatch(world, dt)
  machines.tickMachines(world, dt)
  nets.tickWater(world, dt)
  tickFreshness(world, dt)
  tickBig(world, dt)
  tickContracts(world, world.nowDay())
  STALL_IDS.forEach(id => {
    world.stall[id].sat = recover(id, world.stall[id].sat, dt, crop => world.familiarity[crop])
  })
  tutorialTick(world)
}
