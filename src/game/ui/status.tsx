import { m } from '../../paraglide/messages.js'
import '../defs/math.ts'
import { useEffect, type ReactNode } from 'react'
import { heldText, itemGauge, toolName, type Gauge, type Hand } from '../sim/item.ts'
import { statsOf, type Modifier } from '../sim/modifiers.ts'
import { cellGauge, lookText } from '../sim/look.ts'
import { onCell } from '../sim/drop.ts'
import { canTurn } from '../sim/feature-place/place.ts'
import type { Prompt, PromptHit } from '../sim/prompt.ts'
import type { Intent, World } from '../sim/world.ts'
import { Chrome } from './frame.tsx'
import { DashFace, ItemLineView } from './held.tsx'
import { faceGfx } from '../view/svgs.ts'
import { FERT_PLOT_MAX, SOIL_WATER_MAX, WEED_SPRAYED } from '../sim/soil.ts'
import { isPlot } from '../sim/plot.ts'
import { pondFeeding, pondLine, pondWaterOf, type PondWater } from '../sim/pond.ts'
import { HAPPY_START } from '../defs/crops.ts'
import { craftState, isCraftCell } from '../sim/feature-machines/recipe.ts'
import { caskAgeMul, meanQuality } from '../sim/feature-machines/machine.ts'
import { BARREL_AGE, BARREL_MATURE } from '../defs/items.ts'
import { bindCraft } from '../view/motion.ts'
import { ANIMALS } from '../defs/animals.ts'
import type { Animal } from '../sim/animal.ts'
import { animalAt } from '../sim/feature-animals/animals.ts'
import { animalName } from '../sim/feature-animals/names.ts'
import { Recipes } from './recipe.tsx'
import { useRefresh } from './cycle.ts'

type Segment = { from: number; to: number; color: 'green' | 'orange' | 'red' }

export const STAT_COLOR: Record<'green' | 'orange' | 'red', string> = {
  green: '#4f9d69',
  orange: '#d69a3a',
  red: '#c9574b',
}

const GROWTH_BLUE = '#4b91c2'
const GROWTH_EMPTY = '#8b887d'

const BAR_BOX = 'min-w-0 flex-1 overflow-hidden rounded-sm border border-ink/50 bg-ink/20'
const BAR = `h-4 ${BAR_BOX}`

function segmentAt(segments: readonly Segment[], value: number): Segment {
  const segment = segments.findLast(s => s.from <= value)
  if (segment === undefined) throw new Error('segment')
  return segment
}

function SweepBand({ slow }: { slow?: boolean }) {
  return (
    <div
      className={`bar-sweep ${slow ? 'bar-sweep-slow' : ''} absolute inset-y-0 left-0 w-2/5 bg-linear-to-r from-transparent via-house/80 to-transparent`}
    />
  )
}

export function SegmentBar({ value, segments, sweep, slim }: { value: number; segments: readonly Segment[]; sweep?: boolean; slim?: boolean }) {
  return (
    <div className="relative flex min-w-0 flex-1">
      <div className={`flex ${slim ? `h-2.5 ${BAR_BOX}` : BAR}`}>
        {segments.map(segment => (
          <div
            key={`${segment.from}-${segment.to}`}
            className="h-full"
            style={{ width: `${(segment.to - segment.from) * 100}%`, backgroundColor: STAT_COLOR[segment.color] }}
          />
        ))}
      </div>
      {sweep && (
        <div className="pointer-events-none absolute inset-y-px left-px overflow-hidden" style={{ width: `${value * 100}%` }}>
          <SweepBand slow />
        </div>
      )}
      <svg className="absolute bottom-full h-2 w-3 -translate-x-1/2" style={{ left: `${value * 100}%` }} viewBox="0 0 12 8">
        <path d="M1 1H11L6 7Z" fill={STAT_COLOR[segmentAt(segments, value).color]} className="stroke-ink" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

function FillBar({ value, sweep }: { value: number; sweep?: boolean }) {
  return (
    <div className={`relative ${BAR}`}>
      <div className="relative h-full overflow-hidden" style={{ width: `${value * 100}%`, backgroundColor: GROWTH_BLUE }}>
        {sweep && <SweepBand />}
      </div>
      <div className="absolute inset-y-0 right-0" style={{ width: `${(1 - value) * 100}%`, backgroundColor: GROWTH_EMPTY }} />
    </div>
  )
}

function Rows({ children }: { children: ReactNode }) {
  return <div className="space-y-2.5 bg-dirt/25 px-3 py-2.5">{children}</div>
}

function Row({ label, bar, text }: { label: string; bar: ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-28 shrink-0 font-semibold text-ink/70">{label}</span>
      {bar}
      <span className="w-12 shrink-0 text-right tabular-nums">{text}</span>
    </div>
  )
}

function FillRow({ label, value, text, sweep }: { label: string; value: number; text: string; sweep?: boolean }) {
  return <Row label={label} bar={<FillBar value={value} sweep={sweep} />} text={text} />
}

function StatRow({
  label,
  value,
  text,
  segments,
  sweep,
}: {
  label: string
  value: number
  text: string
  segments: readonly Segment[]
  sweep?: boolean
}) {
  return <Row label={label} bar={<SegmentBar value={value} segments={segments} sweep={sweep} />} text={text} />
}

function GaugeRow({ gauge }: { gauge: Gauge }) {
  return <FillRow label={gauge.label} value={gauge.value / gauge.max} text={String(Math.visualRound(gauge.value))} />
}

function pct(n: number): string {
  return `${Math.floor(n * 100)}%`
}

function liters(n: number): string {
  return `${Math.visualRound(n)}L`
}

const FRESH_SEGMENTS: readonly Segment[] = [
  { from: 0, to: 0.8, color: 'red' },
  { from: 0.8, to: 1, color: 'green' },
]

const HAPPY_SEGMENTS: readonly Segment[] = [
  { from: 0, to: HAPPY_START / 2, color: 'red' },
  { from: HAPPY_START / 2, to: HAPPY_START, color: 'orange' },
  { from: HAPPY_START, to: 1, color: 'green' },
]

function fertSegments(floor: number, max: number): Segment[] {
  return [
    { from: 0, to: floor / 2 / max, color: 'red' },
    { from: floor / 2 / max, to: floor / max, color: 'orange' },
    { from: floor / max, to: 1, color: 'green' },
  ]
}

function waterSegments(mid: number, max: number, tol: number): Segment[] {
  const redDist = Math.max((mid + tol) / 2, tol)
  const at = (litres: number): number => Math.min(1, Math.max(0, litres / max))
  return [
    { from: 0, to: at(mid - redDist), color: 'red' },
    { from: at(mid - redDist), to: at(mid - tol), color: 'orange' },
    { from: at(mid - tol), to: at(mid + tol), color: 'green' },
    { from: at(mid + tol), to: at(mid + redDist), color: 'orange' },
    { from: at(mid + redDist), to: 1, color: 'red' },
  ]
}

function FruitStats({ quality, freshness }: { quality: number; freshness: number }) {
  return (
    <Rows>
      <FillRow label={m.hud_quality()} value={quality} text={pct(quality)} />
      <StatRow label={m.hud_freshness()} value={freshness} text={pct(freshness)} segments={FRESH_SEGMENTS} />
    </Rows>
  )
}

function CellGauge({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const gauge = cellGauge(world.cell(hover.at))
  if (gauge === undefined) return null
  return (
    <Rows>
      <GaugeRow gauge={gauge} />
    </Rows>
  )
}

function DropStats({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const item = onCell(world.drops, hover.at).at(-1)?.item
  if (item === undefined) return null
  if (item.kind === 'fruit') return <FruitStats quality={item.quality} freshness={item.freshness} />
  const gauge = itemGauge(item)
  if (gauge === undefined) return null
  return (
    <Rows>
      <GaugeRow gauge={gauge} />
    </Rows>
  )
}

function SoilRows({ fertilizer, water }: { fertilizer: number; water: number }) {
  return (
    <>
      <FillRow label={m.hud_fertilizer()} value={fertilizer / FERT_PLOT_MAX} text={pct(fertilizer)} />
      <FillRow label={m.names_face_water()} value={water / SOIL_WATER_MAX} text={liters(water)} />
    </>
  )
}

function PlantStats({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const cell = world.cell(hover.at)
  if (cell.kind === 'tree') {
    const value = cell.juvenile < 1 ? cell.juvenile : cell.fruit
    const stats = statsOf(cell.species, cell.named, 0, world.modifiers)
    const fertFloor = cell.soil.fertMax - stats.fertTolerance
    const pond = pondWaterOf(world, hover.at)
    return (
      <Rows>
        <FillRow label={m.hud_growth()} value={value} text={pct(value)} sweep={cell.boost > 0} />
        <StatRow label={m.hud_happiness()} value={cell.happiness} text={pct(cell.happiness)} segments={HAPPY_SEGMENTS} />
        <StatRow
          label={m.hud_fertilizer()}
          value={cell.soil.fertilizer / cell.soil.fertMax}
          text={liters(cell.soil.fertilizer)}
          segments={fertSegments(fertFloor, cell.soil.fertMax)}
        />
        <StatRow
          label={m.names_face_water()}
          value={cell.soil.water / cell.soil.waterMax}
          text={liters(cell.soil.water)}
          segments={waterSegments(cell.soil.mid(stats.waterMidMul), cell.soil.waterMax, stats.waterTolerance)}
          sweep={pondFeeding(cell.soil, pond)}
        />
        {pond !== undefined && <PondNote world={world} water={pond} />}
      </Rows>
    )
  }
  if (!isPlot(cell)) return null
  if (cell.kind === 'growing') {
    const stats = cell.plant.stats(world.modifiers)
    const fertFloor = FERT_PLOT_MAX - stats.fertTolerance
    const pond = pondWaterOf(world, hover.at)
    return (
      <Rows>
        <FillRow label={m.hud_growth()} value={cell.plant.maturity} text={pct(cell.plant.maturity)} sweep={cell.plant.boost > 0} />
        <StatRow label={m.hud_happiness()} value={cell.plant.happiness} text={pct(cell.plant.happiness)} segments={HAPPY_SEGMENTS} />
        <StatRow
          label={m.hud_fertilizer()}
          value={cell.soil.fertilizer}
          text={pct(cell.soil.fertilizer)}
          segments={fertSegments(fertFloor, FERT_PLOT_MAX)}
          sweep={stats.fertUsePerSec < 0 && cell.soil.fertilizer < cell.soil.fertMax}
        />
        <StatRow
          label={m.names_face_water()}
          value={cell.soil.water / SOIL_WATER_MAX}
          text={liters(cell.soil.water)}
          segments={waterSegments(cell.soil.mid(stats.waterMidMul), SOIL_WATER_MAX, stats.waterTolerance)}
          sweep={pondFeeding(cell.soil, pond)}
        />
        {pond !== undefined && <PondNote world={world} water={pond} />}
        {stats.weedDropPerSec > 0 && <WeedResistance weedChance={cell.soil.weedChance} sweep={cell.soil.weedChance > WEED_SPRAYED} />}
      </Rows>
    )
  }
  if (cell.kind === 'weed') {
    return (
      <Rows>
        <FillRow label={m.hud_growth()} value={cell.weed.maturity} text={pct(cell.weed.maturity)} />
        <SoilRows fertilizer={cell.soil.fertilizer} water={cell.soil.water} />
      </Rows>
    )
  }
  if (cell.kind === 'ripe') {
    return <FruitStats quality={cell.plant.quality} freshness={cell.plant.freshness} />
  }
  if (cell.kind === 'empty') {
    return (
      <Rows>
        <SoilRows fertilizer={cell.soil.fertilizer} water={cell.soil.water} />
        <WeedResistance weedChance={cell.soil.weedChance} />
      </Rows>
    )
  }
  return null
}

function PondNote({ world, water }: { world: World; water: PondWater }) {
  return <div className="text-sm leading-snug text-ink/70">{pondLine(world, water)}</div>
}

function WeedResistance({ weedChance, sweep }: { weedChance: number; sweep?: boolean }) {
  const resist = Math.min(1, Math.max(0, (1 - weedChance) / 2))
  return (
    <StatRow
      label={m.hud_weed_resistance()}
      value={resist}
      text={pct(resist)}
      sweep={sweep}
      segments={[
        { from: 0, to: 0.5, color: 'red' },
        { from: 0.5, to: 1, color: 'green' },
      ]}
    />
  )
}

function StoreContents({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const cell = world.cell(hover.at)
  if (cell.kind !== 'chest' && cell.kind !== 'freezer') return null
  if (!cell.slots.some(s => s.kind === 'hold')) return null
  return (
    <div className="flex flex-wrap gap-1.5 bg-dirt/25 px-3 py-2.5">
      {cell.slots.map((s, i) => (s.kind === 'hold' ? <DashFace key={i} item={s.item} /> : null))}
    </div>
  )
}

function BarrelAge({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const cell = world.cell(hover.at)
  if (cell.kind !== 'barrel' || cell.crop === 'none' || cell.crop === 'soybean' || cell.age < BARREL_MATURE) return null
  const mul = caskAgeMul(cell.age, meanQuality(cell.feed))
  return (
    <Rows>
      <FillRow
        label={m.hud_aging()}
        value={Math.min(1, (cell.age - BARREL_MATURE) / BARREL_AGE)}
        text={`×${Math.visualRound(mul)}`}
      />
    </Rows>
  )
}

function HiveBars({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const cell = world.cell(hover.at)
  if (cell.kind !== 'beehive') return null
  return (
    <Rows>
      <FillRow label={m.hud_honey()} value={cell.honey} text={pct(cell.honey)} />
      <FillRow label={m.hud_new_hive()} value={cell.swarm} text={pct(cell.swarm)} />
    </Rows>
  )
}

function HouseBars({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const cell = world.cell(hover.at)
  if (cell.kind !== 'chicken-coop') return null
  const row = ANIMALS[cell.animal]
  return (
    <Rows>
      <FillRow label={m.hud_feed()} value={cell.feed / row.feedStore} text={pct(cell.feed / row.feedStore)} />
      <FillRow label={m.hud_water()} value={cell.water / row.waterStore} text={liters(cell.water)} />
    </Rows>
  )
}

export function animalStats(animal: Animal): readonly { label: string; value: number; segments: readonly Segment[] }[] {
  const row = ANIMALS[animal.kind]
  return [
    { label: m.hud_happiness(), value: animal.happy, segments: HAPPY_SEGMENTS },
    { label: m.hud_water(), value: animal.water, segments: fertSegments(1 - row.waterTol, 1) },
    { label: m.hud_food(), value: animal.food, segments: fertSegments(1 - row.foodTol, 1) },
  ]
}

function AnimalRows({ animal }: { animal: Animal }) {
  return animalStats(animal).map(s => <StatRow key={s.label} label={s.label} value={s.value} text={pct(s.value)} segments={s.segments} />)
}

function AnimalBars({ world, hover }: { world: World; hover: PromptHit }) {
  if (hover.kind !== 'cell' || !world.inWorld(hover.at)) return null
  const animal = animalAt(world, hover.at)
  if (animal === undefined) return null
  return (
    <Rows>
      <div className="text-sm font-semibold text-ink">{animalName(animal)}</div>
      <AnimalRows animal={animal} />
    </Rows>
  )
}

function MachineCraft({ world, hover }: { world: World; hover: PromptHit }) {
  const cell = hover.kind === 'cell' && world.inWorld(hover.at) ? world.cell(hover.at) : undefined
  const machine = cell !== undefined && isCraftCell(cell) ? cell : undefined
  useEffect(() => {
    bindCraft(machine)
    return () => bindCraft(undefined)
  }, [machine])
  if (machine === undefined) return null
  return (
    <div className="bg-dirt/25 px-3 py-2.5">
      <Recipes view={{ kind: 'live', craft: craftState(machine, world.machineMul(), world.furnaceMulFor(machine.base)) }} size="md" world={world} />
    </div>
  )
}

function LookBlock({ body, armed }: { body: string; armed: boolean }) {
  return (
    <div
      data-look
      className={`relative px-3 py-3 leading-snug ${
        armed ? 'bg-roof/20 text-sm text-roof' : 'bg-dirt/25 text-sm text-ink/80'
      }`}
    >
      {body.split('\n').map((line, i) => (
        <div
          key={i}
          className={`truncate font-display text-sm leading-tight whitespace-nowrap ${i > 0 ? 'mt-1' : ''}`}
        >
          {line}
        </div>
      ))}
    </div>
  )
}

const OPEN_ACTS: readonly Intent['act'][] = ['inventory', 'chest', 'silo', 'additives', 'hangar', 'vehicle']

export function actionText(world: World, prompt: Prompt): string | undefined {
  if (prompt.kind === 'blocked') return undefined
  if (prompt.kind === 'place') return prompt.text
  const act = prompt.intent.act
  if (act === 'station') {
    if (world.canStation(prompt.intent.at)) return prompt.text
    return m.prompt_open({ name: m.prompt_station() })
  }
  if (act === 'coop' && prompt.text === m.names_building_chicken_coop()) return m.prompt_open({ name: prompt.text })
  if (OPEN_ACTS.includes(act)) return m.prompt_open({ name: prompt.text })
  return prompt.text
}

function ActionBand({ action, turns }: { action: string | undefined; turns: boolean }) {
  return (
    <div data-action className="bg-dirt/45 px-3 py-2.5 text-sm">
      {action === undefined ? (
        <span className="text-ink/45">{m.prompt_emdash()}</span>
      ) : (
        <span className="font-semibold text-ink">{m.prompt_click_to({ action })}</span>
      )}
      {turns && (
        <div data-turn className="text-ink/70">
          {m.prompt_turn()}
        </div>
      )}
    </div>
  )
}

function HandBlock({ hand, mods }: { hand: Hand; mods: readonly Modifier[] }) {
  return (
    <div data-hand className="relative flex h-20 items-center gap-3 px-3">
      {hand.kind === 'hold' ? (
        <svg viewBox="0 0 24 24" className="h-12 w-12 shrink-0" dangerouslySetInnerHTML={{ __html: faceGfx(hand.item) }} />
      ) : (
        <div className="h-12 w-12 shrink-0 bg-dirt-dark" />
      )}
      <div className="min-w-0 flex-1">
        <HandLine hand={hand} mods={mods} />
      </div>
    </div>
  )
}

function HandName({ children }: { children: ReactNode }) {
  return <div className="truncate font-display text-sm leading-tight whitespace-nowrap">{children}</div>
}

function HandLine({ hand, mods }: { hand: Hand; mods: readonly Modifier[] }) {
  const gauge = hand.kind === 'hold' ? itemGauge(hand.item) : undefined
  if (gauge !== undefined) {
    return (
      <div className="space-y-1.5">
        <HandName>{toolName(hand)}</HandName>
        <GaugeRow gauge={gauge} />
      </div>
    )
  }
  if (
    hand.kind === 'hold' &&
    (hand.item.kind === 'fruit' || hand.item.kind === 'sugar' || hand.item.kind === 'treasure')
  ) {
    return (
      <HandName>
        <ItemLineView item={hand.item} />
      </HandName>
    )
  }
  return <HandName>{heldText(hand, mods)}</HandName>
}

export function Status({
  world,
  hover,
  addHint,
}: {
  world: World
  hover: PromptHit | undefined
  addHint?: string
}) {
  useRefresh()
  const seat = world.seats[world.local]
  const prompt = world.promptHit(hover)
  const action = actionText(world, prompt)
  const look = lookText(world, hover, false)
  const info = action !== undefined || look === prompt.text ? look : `${look}\n${prompt.text}`
  const body = addHint === undefined ? info : `${addHint}\n${info}`
  return (
    <Chrome className="relative w-full">
      <LookBlock body={body} armed={seat.place.kind !== 'none'} />
      {hover !== undefined && <CellGauge world={world} hover={hover} />}
      {hover !== undefined && <PlantStats world={world} hover={hover} />}
      {hover !== undefined && <DropStats world={world} hover={hover} />}
      {hover !== undefined && <StoreContents world={world} hover={hover} />}
      {hover !== undefined && <MachineCraft world={world} hover={hover} />}
      {hover !== undefined && <BarrelAge world={world} hover={hover} />}
      {hover !== undefined && <HiveBars world={world} hover={hover} />}
      {hover !== undefined && <HouseBars world={world} hover={hover} />}
      {hover !== undefined && <AnimalBars world={world} hover={hover} />}
      <ActionBand action={action} turns={seat.view === 'first' && canTurn(seat.place)} />
      <HandBlock hand={seat.hand} mods={world.modifiers} />
    </Chrome>
  )
}
