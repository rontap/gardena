import { m } from '../../paraglide/messages.js'
import { Component, memo, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { HARDNESS, type Difficulty } from '../defs/rules.ts'
import type { Purpose } from '../defs/varieties.ts'
import {
  BROKER_MAX_TIER,
  CONDITIONS,
  CONTRACT_ACTIVE,
  CONTRACT_OFFERS,
  CONTRACT_TUNING,
  REP_MAX,
  STARTER_CROPS,
  rollBoard,
  fruitPer,
  slotRange,
} from '../sim/feature-contracts/market.ts'
import type {
  Condition,
  ContractTuning,
  DeadlineBand,
  DeadlineTuning,
  GoodTuning,
  GroupId,
  Range,
} from '../sim/feature-contracts/market.h.ts'
import { cropVariety } from '../defs/crops.ts'
import type { StallGoodId } from '../sim/ids.ts'
import { Rng } from '../sim/rng.ts'
import { stallGoodName } from '../sim/stall.ts'
import { CalloutHover } from './callout-hover.tsx'
import { Cat, Field, Num, Pair, Pct, Table, sticky, td, th } from './debug-balance.tsx'
import {
  ANY_GROUP,
  DEADLINE_KINDS,
  GROUPED_KEYS,
  RANGE_KEYS,
  REWARD_RARITIES,
  REWARD_TUNING,
  countOf,
  isAnyKey,
  isStallKey,
  levelsOf,
  oddsOf,
  rarityOdds,
  rewarded,
  sample,
  statsOf,
  toCsv,
  weightsOf,
  withScalar,
  type AnyKey,
  type FixedCount,
  type LineKey,
  type LineKind,
  type Measured,
  type Odds,
  type PrizeKind,
  type RewardEntry,
  type RewardKind,
  type RewardRarity,
  type RewardTuning,
  type Sample,
  type ScalarKey,
  type SeedCount,
  type Spread,
  type VarietyAsked,
  type Weighted,
} from './debug-contracts-balance.ts'
import { OfferCard, prizeName } from './feature-contracts/contracts.tsx'
import { Btn, Chrome } from './frame.tsx'

type Tip = { title: string; description: ReactNode } | undefined

type Input = { kind: 'num' } | { kind: 'pct'; max: number }

type Row = { label: string; share: number }

type Slice = Row & { color: string }

const NUM: Input = { kind: 'num' }

function pct(max: number): Input {
  return { kind: 'pct', max }
}

const DIFFICULTIES: readonly Difficulty[] = ['peaceful', 'normal', 'hard']

const DIFFICULTY_NAME: { readonly [K in Difficulty]: () => string } = {
  peaceful: m.menu_difficulty_peaceful,
  normal: m.menu_difficulty_normal,
  hard: m.menu_difficulty_hard,
}

const DEADLINE_NAME: { readonly [K in DeadlineBand]: () => string } = {
  short: m.hud_debug_cb_short,
  normal: m.hud_debug_cb_normal,
}

const CONDITION_NAME: { readonly [K in Condition]: () => string } = {
  pair: m.hud_debug_cb_pair,
  freshness: m.hud_debug_cb_c_freshness,
  quality: m.hud_debug_cb_c_quality,
  variety: m.hud_debug_cb_c_variety,
  short: m.hud_debug_cb_c_short,
  large: m.hud_debug_cb_c_large,
}

const VARIETY_NAME: { readonly [K in VarietyAsked]: () => string } = {
  any: m.hud_debug_cb_any_variety,
  variant: m.sensors_variant,
  heirloom: m.sensors_heirloom,
}

const RANGE_NAME: { readonly [K in (typeof RANGE_KEYS)[number]]: () => string } = {
  freshnessRange: m.hud_debug_cb_c_freshness,
  qualityRange: m.hud_debug_cb_c_quality,
  heirloomRange: m.hud_debug_cb_heirloom_chance,
}

const GROUP_NAME: { readonly [K in Purpose]: () => string } = {
  produce: m.names_purpose_produce,
  processed: m.names_purpose_processed,
  alcohol: m.names_purpose_alcohol,
}

const LINE_KIND_NAME: { readonly [K in LineKind]: () => string } = {
  single: m.hud_debug_cb_single,
  'any-jam': m.market_any_jam,
  'any-spirit': m.market_any_spirit,
}

const REWARD_NAME: { readonly [K in RewardKind]: () => string } = {
  money: m.almanac_group_money,
  prize: m.hud_debug_cb_prize_kind,
}

const PRIZE_NAME: { readonly [K in PrizeKind]: () => string } = {
  'tree-seed': m.hud_debug_cb_tree_seed,
  seeds: m.hud_debug_cb_seeds,
  tool: m.almanac_caption_tool,
  'skill-points': m.hud_station_point_name,
  freezer: m.names_sku_buy_freezer_large,
  beehive: m.names_sku_buy_beehive,
  'expansion-slot': m.hud_expansion,
  fertilizer: m.hud_debug_cb_fertilizer,
  ceo: m.market_prize_ceo,
}

const RARITY_NAME: { readonly [K in RewardRarity]: () => string } = {
  common: m.names_rarity_common,
  uncommon: m.names_rarity_uncommon,
  rare: m.names_rarity_rare,
  heirloom: m.names_rarity_heirloom,
}

const RARITY_COLOR: { readonly [K in RewardRarity]: string } = {
  common: '#8f8775',
  uncommon: '#1baf7a',
  rare: '#2a78d6',
  heirloom: '#eda100',
}

type Stack = { levels: readonly number[]; rows: readonly { label: string; color: string; at: readonly number[] }[] }

const PIE: readonly string[] = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7']

const PIE_OTHER = '#8f8775'

type Family = Purpose | 'base'

const BAND_HUE: { readonly [K in Family]: string } = {
  base: '180, 60%',
  produce: '130, 40%',
  processed: '28, 75%',
  alcohol: '275, 40%',
}

const R = 40

const SETTLE_MS = 300

const BROKER_RANKS: readonly number[] = Array.from({ length: BROKER_MAX_TIER + 1 }, (_, i) => i)

const box = 'size-4 accent-dirt'

const groupRow = 'px-1.5 pt-3 pb-1 font-display text-[11px] text-ink/70'

function fmt(n: number, d: number): string {
  return String(Number(n.toFixed(d)))
}

function share(n: number): string {
  return `${fmt(n * 100, 1)}%`
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

function lineName(k: LineKey): string {
  if (k === 'any-jam') return m.market_any_jam()
  if (k === 'any-spirit') return m.market_any_spirit()
  return stallGoodName(k, 'base')
}

function daysName(n: number): string {
  return n === 1 ? m.hud_debug_cb_day_one() : m.hud_debug_cb_days_n({ n })
}

function withWeight<T>(xs: Weighted<T>, i: number, weight: number): Weighted<T> {
  return xs.map((x, j) => (j === i ? { ...x, weight } : x))
}

function parseAmounts(text: string): readonly number[] {
  return text
    .split(/[\s,]+/)
    .map(Number)
    .filter(n => n > 0)
    .sort((a, b) => a - b)
}

function downloadCsv(t: ContractTuning, rt: RewardTuning): void {
  const blob = new Blob([toCsv(t, rt)], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'contract-tuning.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function slicesOf(rows: readonly Row[]): readonly Slice[] {
  if (rows.length <= PIE.length) return rows.map((r, i) => ({ ...r, color: PIE[i] }))
  const head = rows.slice(0, PIE.length - 1).map((r, i) => ({ ...r, color: PIE[i] }))
  const rest = rows.slice(PIE.length - 1).reduce((n, r) => n + r.share, 0)
  return [...head, { label: m.almanac_group_other(), share: rest, color: PIE_OTHER }]
}

function familyOf(r: Odds): Family {
  return (STARTER_CROPS as readonly string[]).includes(r.key) ? 'base' : r.group
}

function bandColor(rows: readonly Odds[], r: Odds): string {
  const family = familyOf(r)
  const kin = rows.filter(x => familyOf(x) === family)
  const i = kin.indexOf(r)
  const l = (i % 2 === 0 ? 30 : 56) + (16 * Math.floor(i / 2)) / Math.ceil(kin.length / 2)
  return `hsl(${BAND_HUE[family]}, ${l}%)`
}

function wedge(a0: number, a1: number): string {
  const at = (a: number) => `${R + R * Math.sin(a)} ${R - R * Math.cos(a)}`
  return `M ${R} ${R} L ${at(a0)} A ${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${at(a1)} Z`
}

function useSettled<T>(value: T): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), SETTLE_MS)
    return () => clearTimeout(id)
  }, [value])
  return settled
}

class Guard extends Component<{ children: ReactNode }, { error: string | undefined }> {
  state: { error: string | undefined } = { error: undefined }

  static getDerivedStateFromError(error: Error): { error: string } {
    return { error: error.message }
  }

  render(): ReactNode {
    if (this.state.error === undefined) return this.props.children
    return <div className="text-sm text-roof">{m.hud_debug_cb_broken({ error: this.state.error })}</div>
  }
}

function Tick({ on, dirty, onChange }: { on: boolean; dirty: boolean; onChange: (v: boolean) => void }) {
  return (
    <input
      type="checkbox"
      checked={on}
      className={`${box} ${dirty ? 'outline-2 outline-ripe' : ''}`}
      onChange={e => onChange(e.target.checked)}
    />
  )
}

function Scalar({
  t,
  k,
  label,
  input,
  onChange,
}: {
  t: ContractTuning
  k: ScalarKey
  label: string
  input: Input
  onChange: (n: number) => void
}) {
  const dirty = t[k] !== CONTRACT_TUNING[k]
  return (
    <Field k={label}>
      {input.kind === 'num' ? (
        <Num wide value={t[k]} dirty={dirty} onChange={onChange} />
      ) : (
        <Pct wide max={input.max} value={t[k]} dirty={dirty} onChange={onChange} />
      )}
    </Field>
  )
}

function CountEdit({ c, d, onChange }: { c: SeedCount; d: SeedCount; onChange: (c: FixedCount) => void }) {
  const dirty = JSON.stringify(c) !== JSON.stringify(d)
  if (c.kind === 'dyn') return <span className="text-ink/60">{m.hud_debug_cb_count_dyn()}</span>
  if (c.kind === 'fixed') return <Num value={c.n} dirty={dirty} min={0} onChange={n => onChange({ kind: 'fixed', n })} />
  return (
    <div className="flex items-center gap-1">
      <Num value={c.lo} dirty={dirty} min={0} onChange={lo => onChange({ ...c, lo })} />
      <span>–</span>
      <Num value={c.hi} dirty={dirty} min={0} onChange={hi => onChange({ ...c, hi })} />
    </div>
  )
}

function choiceNames(e: RewardEntry): readonly string[] {
  if (e.kind === 'tree-seed') return e.choices.map(x => cropVariety(x.of.tree, x.of.variety))
  if (e.kind === 'seeds') return e.choices.map(x => cropVariety(x.of.crop, x.of.variety))
  if (e.kind === 'tool') return e.choices.map(x => prizeName({ kind: 'tool', tool: x.of }))
  return []
}

function reweighed(e: RewardEntry, i: number, w: number): RewardEntry {
  if (e.kind === 'tree-seed') return { ...e, choices: withWeight(e.choices, i, w) }
  if (e.kind === 'seeds') return { ...e, choices: withWeight(e.choices, i, w) }
  if (e.kind === 'tool') return { ...e, choices: withWeight(e.choices, i, w) }
  return e
}

function recounted(e: RewardEntry, count: FixedCount): RewardEntry {
  if (e.kind === 'tree-seed' || e.kind === 'seeds' || e.kind === 'skill-points') return { ...e, count }
  return e
}

function EntryRow({ e, d, onChange }: { e: RewardEntry; d: RewardEntry; onChange: (e: RewardEntry) => void }) {
  const weights = weightsOf(e)
  const origin = weightsOf(d)
  const total = weights.reduce((n, w) => n + w, 0)
  return (
    <tr className="border-t border-ink/10 align-top">
      <td className={td}>{PRIZE_NAME[e.kind]()}</td>
      <td className={td}>
        <CountEdit c={countOf(e)} d={countOf(d)} onChange={c => onChange(recounted(e, c))} />
      </td>
      <td className={td}>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {choiceNames(e).map((name, i) => (
            <span key={name} className="flex items-center gap-1 whitespace-nowrap">
              <span>{name}</span>
              <Num value={weights[i]} dirty={weights[i] !== origin[i]} min={0} onChange={w => onChange(reweighed(e, i, w))} />
              <span className="font-mono text-ink/45 tabular-nums">{share(total === 0 ? 0 : weights[i] / total)}</span>
            </span>
          ))}
        </div>
      </td>
    </tr>
  )
}

export function DebugContractsBalance() {
  const [t, setT] = useState<ContractTuning>(CONTRACT_TUNING)
  const [rt, setRt] = useState<RewardTuning>(REWARD_TUNING)
  const [day, setDay] = useState(20)
  const [rep, setRep] = useState(0)
  const [seed, setSeed] = useState(1)
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [broker, setBroker] = useState(0)
  const [boards, setBoards] = useState(500)
  const [tip, setTip] = useState<Tip>(undefined)
  const slots = CONTRACT_OFFERS + broker
  const s = useMemo<Sample>(() => ({ day, rep, slots, difficulty, boards }), [day, rep, slots, difficulty, boards])
  const shownT = useSettled(t)
  const shownRt = useSettled(rt)
  const shownS = useSettled(s)
  const pristine = JSON.stringify(t) === JSON.stringify(CONTRACT_TUNING) && JSON.stringify(rt) === JSON.stringify(REWARD_TUNING)
  const o = CONTRACT_TUNING

  const scalar = (k: ScalarKey, label: string, input: Input) => (
    <Scalar key={k} t={t} k={k} label={label} input={input} onChange={n => setT(x => withScalar(x, k, n))} />
  )
  const setGood = (g: StallGoodId, patch: Partial<GoodTuning>) =>
    setT(x => ({ ...x, goods: { ...x.goods, [g]: { ...x.goods[g], ...patch } } }))
  const setGroupShares = (g: GroupId, shares: Range) => setT(x => ({ ...x, groupShares: { ...x.groupShares, [g]: shares } }))
  const anyRow = (k: AnyKey) => {
    const g = ANY_GROUP[k]
    const v = t.groupShares[g]
    const d = o.groupShares[g]
    return (
      <tr key={k} className="border-t border-ink/10">
        <td className={`${td} ${sticky}`}>{lineName(k)}</td>
        <td className={td} />
        <td className={td}>
          <Num value={v[0]} dirty={v[0] !== d[0]} onChange={n => setGroupShares(g, [n, v[1]])} />
        </td>
        <td className={td}>
          <Num value={v[1]} dirty={v[1] !== d[1]} onChange={n => setGroupShares(g, [v[0], n])} />
        </td>
        <td className={`${td} font-mono tabular-nums`}>{fmt(fruitPer(g), 1)}</td>
        <td className={td} colSpan={2} />
      </tr>
    )
  }
  const setDeadline = (b: DeadlineBand, patch: Partial<DeadlineTuning>) =>
    setT(x => ({ ...x, deadlines: { ...x.deadlines, [b]: { ...x.deadlines[b], ...patch } } }))
  const setSlot = (i: number, lo: number, hi: number) =>
    setT(x => ({ ...x, slotBands: x.slotBands.map((b, j) => (j === i ? ([lo, hi] as const) : b)) }))
  const setWeight = (c: Condition, v: number) => setT(x => ({ ...x, conditionWeight: { ...x.conditionWeight, [c]: v } }))
  const setRange = (k: (typeof RANGE_KEYS)[number], i: 0 | 1, v: number) =>
    setT(x => ({ ...x, [k]: i === 0 ? ([v, x[k][1]] as const) : ([x[k][0], v] as const) }))
  const totalWeight = CONDITIONS.reduce((n, c) => n + t.conditionWeight[c], 0)
  const setRarityShares = (r: RewardRarity, shares: Range) => setRt(x => ({ ...x, shares: { ...x.shares, [r]: shares } }))
  const setEntry = (r: RewardRarity, i: number, e: RewardEntry) =>
    setRt(x => ({ ...x, entries: { ...x.entries, [r]: x.entries[r].map((y, j) => (j === i ? e : y)) } }))

  return (
    <div className="h-screen overflow-hidden bg-ink p-4">
      <Chrome className="relative flex h-full flex-col px-4 py-3">
        <div className="relative z-20 flex min-h-0 flex-1 gap-4">
          <aside className="scroll-pane flex w-[22rem] shrink-0 flex-col gap-3 overflow-y-auto border-r border-ink/15 pr-3">
            <div className="font-display text-lg">{m.hud_debug_cb_title()}</div>
            <div className="flex flex-wrap gap-2">
              <Btn
                onClick={() => {
                  setT(CONTRACT_TUNING)
                  setRt(REWARD_TUNING)
                }}
              >
                {m.menu_revert_default()}
              </Btn>
              <Btn onClick={() => downloadCsv(t, rt)}>{m.hud_debug_cb_csv()}</Btn>
            </div>
            <span className="text-xs text-ink/45">{pristine ? m.hud_debug_cb_live() : m.hud_debug_cb_edited()}</span>

            <Cat title={m.hud_debug_cb_cat_game()}>
              <Field k={m.hud_debug_cb_game_difficulty()}>
                <div className="flex gap-1">
                  {DIFFICULTIES.map(d => (
                    <Btn key={d} selected={difficulty === d} onClick={() => setDifficulty(d)} className="text-xs">
                      {DIFFICULTY_NAME[d]()}
                    </Btn>
                  ))}
                </div>
              </Field>
              <Field k={m.hud_debug_cb_broker()}>
                <div className="flex gap-1">
                  {BROKER_RANKS.map(r => (
                    <Btn key={r} selected={broker === r} onClick={() => setBroker(r)} className="text-xs">
                      {r}
                    </Btn>
                  ))}
                </div>
              </Field>
              <Field k={m.hud_debug_cb_boards()}>
                <Num wide value={boards} min={1} onChange={n => setBoards(Math.round(n))} />
              </Field>
            </Cat>

            <Cat title={m.hud_debug_cb_cat_conditions()}>
              <Pair>
                {scalar('conditionsPerLevel', m.hud_debug_cb_per_level(), NUM)}
                {scalar('conditionsJitter', m.hud_debug_cb_jitter(), NUM)}
              </Pair>
              <Pair>
                {scalar('conditionsMax', m.hud_debug_cb_max(), NUM)}
                {scalar('largeMul', m.hud_debug_cb_large_mul(), NUM)}
              </Pair>
            </Cat>

            <Cat title={m.hud_debug_cb_cat_difficulty()}>
              <Pair>
                {scalar('difficultyStart', m.hud_debug_cb_difficulty_start(), NUM)}
                {scalar('difficultyPerDay', m.hud_debug_cb_difficulty_per_day(), NUM)}
              </Pair>
              <Pair>
                {scalar('difficultyMax', m.hud_debug_cb_difficulty_max(), NUM)}
                {scalar('difficultyCeiling', m.hud_debug_cb_difficulty_ceiling(), NUM)}
              </Pair>
              {scalar('dStarter', m.hud_debug_cb_d_starter(), NUM)}
              <div className="grid grid-cols-3 gap-2">
                {([2, 3, 4] as const).map(n => (
                  <Field key={n} k={m.hud_debug_cb_star_from({ n })}>
                    <Num
                      wide
                      value={t.starMin[n]}
                      dirty={t.starMin[n] !== o.starMin[n]}
                      onChange={v => setT(x => ({ ...x, starMin: { ...x.starMin, [n]: v } }))}
                    />
                  </Field>
                ))}
              </div>
            </Cat>

            <Cat title={m.hud_debug_cb_cat_order()}>
              <Pair>
                {([0, 1] as const).map(i => (
                  <Field key={i} k={i === 0 ? m.hud_debug_cb_at_low() : m.hud_debug_cb_at_high({ n: t.difficultyCeiling })}>
                    <Num
                      wide
                      value={t.orderFruit[i]}
                      dirty={t.orderFruit[i] !== o.orderFruit[i]}
                      min={0}
                      onChange={v =>
                        setT(x => ({ ...x, orderFruit: i === 0 ? ([v, x.orderFruit[1]] as const) : ([x.orderFruit[0], v] as const) }))
                      }
                    />
                  </Field>
                ))}
              </Pair>
            </Cat>

            <Cat title={m.hud_debug_cb_cat_amounts()}>
              {scalar('amountMin', m.hud_debug_cb_amount_min(), NUM)}
              <Field k={m.hud_debug_cb_nice()}>
                <input
                  key={t.niceAmounts.join(' ')}
                  defaultValue={t.niceAmounts.join(' ')}
                  className={`w-full border-2 bg-parch px-1 py-0.5 font-mono text-xs ${
                    t.niceAmounts.join(' ') === o.niceAmounts.join(' ') ? 'border-ink/30' : 'border-ripe'
                  }`}
                  onBlur={e => {
                    const xs = parseAmounts(e.target.value)
                    if (xs.length > 0) setT(x => ({ ...x, niceAmounts: xs }))
                  }}
                />
              </Field>
            </Cat>

            <Cat title={m.hud_debug_cb_cat_pay()}>
              {scalar('markupBase', m.hud_debug_cb_markup_base(), pct(100))}
              {scalar('markupPerDifficulty', m.hud_debug_cb_markup_per(), pct(5))}
            </Cat>

            <Cat title={m.hud_debug_cb_cat_deadline()}>{scalar('deadlineStep', m.hud_debug_cb_deadline_step(), NUM)}</Cat>

            <Cat title={m.hud_debug_cb_cat_prizes()}>{scalar('prizeSlots', m.hud_debug_cb_prize_slots(), NUM)}</Cat>
          </aside>

          <main className="flex min-w-0 flex-1 gap-4">
            <section className="scroll-pane flex min-w-0 flex-1 flex-col gap-6 overflow-auto pr-1">
              <Table title={m.hud_debug_cb_rarities()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_rarity()}</th>
                    <th className={th}>{m.hud_debug_cb_shares_start()}</th>
                    <th className={th}>{m.hud_debug_cb_shares_final()}</th>
                  </tr>
                </thead>
                <tbody>
                  {REWARD_RARITIES.map(r => {
                    const v = rt.shares[r]
                    const d = REWARD_TUNING.shares[r]
                    return (
                      <tr key={r} className="border-t border-ink/10">
                        <td className={td}>{RARITY_NAME[r]()}</td>
                        <td className={td}>
                          <Num value={v[0]} dirty={v[0] !== d[0]} onChange={n => setRarityShares(r, [n, v[1]])} />
                        </td>
                        <td className={td}>
                          <Num value={v[1]} dirty={v[1] !== d[1]} onChange={n => setRarityShares(r, [v[0], n])} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>

              <Table title={m.hud_debug_cb_entries()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_entry()}</th>
                    <th className={th}>{m.hud_debug_cb_count()}</th>
                    <th className={th}>{m.hud_debug_cb_choices()}</th>
                  </tr>
                </thead>
                {REWARD_RARITIES.map(r => (
                  <tbody key={r}>
                    <tr>
                      <td colSpan={3} className={groupRow}>
                        {m.hud_debug_cb_rarity_entries({ rarity: RARITY_NAME[r](), n: rt.entries[r].length })}
                      </td>
                    </tr>
                    {rt.entries[r].map((e, i) => (
                      <EntryRow key={i} e={e} d={REWARD_TUNING.entries[r][i]} onChange={x => setEntry(r, i, x)} />
                    ))}
                  </tbody>
                ))}
              </Table>

              <Table title={m.hud_debug_cb_goods()}>
                <thead>
                  <tr>
                    <th className={`${th} ${sticky}`}>{m.hud_debug_cb_good()}</th>
                    <th className={th}>{m.hud_debug_cb_offered()}</th>
                    <th className={th}>{m.hud_debug_cb_shares_start()}</th>
                    <th className={th}>{m.hud_debug_cb_shares_final()}</th>
                    <th className={th}>{m.hud_debug_cb_fruit_per()}</th>
                    <th className={th}>{m.hud_debug_cb_price()}</th>
                    <th className={th}>{m.hud_debug_cb_lowers({ n: signed(t.dStarter) })}</th>
                  </tr>
                </thead>
                {GROUPED_KEYS.map(({ group, keys }) => (
                  <tbody key={group}>
                    <tr>
                      <td colSpan={7} className={`${groupRow} ${sticky}`}>
                        {GROUP_NAME[group]()}
                      </td>
                    </tr>
                    {keys.filter(isStallKey).map(g => {
                      const v = t.goods[g]
                      const d = o.goods[g]
                      return (
                        <tr key={g} className="border-t border-ink/10">
                          <td className={`${td} ${sticky}`}>{stallGoodName(g, 'base')}</td>
                          <td className={td}>
                            <Tick on={v.on} dirty={v.on !== d.on} onChange={on => setGood(g, { on })} />
                          </td>
                          <td className={td}>
                            <Num
                              value={v.shares[0]}
                              dirty={v.shares[0] !== d.shares[0]}
                              onChange={n => setGood(g, { shares: [n, v.shares[1]] })}
                            />
                          </td>
                          <td className={td}>
                            <Num
                              value={v.shares[1]}
                              dirty={v.shares[1] !== d.shares[1]}
                              onChange={n => setGood(g, { shares: [v.shares[0], n] })}
                            />
                          </td>
                          <td className={`${td} font-mono tabular-nums`}>{fmt(fruitPer(g), 1)}</td>
                          <td className={td}>
                            <Num value={v.price} dirty={v.price !== d.price} min={0} onChange={price => setGood(g, { price })} />
                          </td>
                          <td className={td}>
                            <Tick on={v.starter} dirty={v.starter !== d.starter} onChange={starter => setGood(g, { starter })} />
                          </td>
                        </tr>
                      )
                    })}
                    {keys.filter(isAnyKey).map(anyRow)}
                  </tbody>
                ))}
              </Table>

              <Table title={m.hud_debug_cb_cat_conditions()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_condition()}</th>
                    <th className={th}>{m.hud_debug_cb_weight()}</th>
                    <th className={th}>{m.hud_debug_cb_chance()}</th>
                    <th className={th}>{m.hud_debug_cb_extra_days()}</th>
                  </tr>
                </thead>
                <tbody>
                  {CONDITIONS.map(c => (
                    <tr key={c} className="border-t border-ink/10">
                      <td className={td}>{CONDITION_NAME[c]()}</td>
                      <td className={td}>
                        <Num
                          value={t.conditionWeight[c]}
                          dirty={t.conditionWeight[c] !== o.conditionWeight[c]}
                          min={0}
                          onChange={v => setWeight(c, v)}
                        />
                      </td>
                      <td className={`${td} font-mono tabular-nums`}>{share(t.conditionWeight[c] / totalWeight)}</td>
                      <td className={td}>
                        <Num
                          value={t.conditionDays[c]}
                          dirty={t.conditionDays[c] !== o.conditionDays[c]}
                          min={0}
                          onChange={v => setT(x => ({ ...x, conditionDays: { ...x.conditionDays, [c]: v } }))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              <Table title={m.hud_debug_cb_strength()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_condition()}</th>
                    <th className={th}>{m.hud_debug_cb_at_low()}</th>
                    <th className={th}>{m.hud_debug_cb_at_high({ n: t.difficultyCeiling })}</th>
                  </tr>
                </thead>
                <tbody>
                  {RANGE_KEYS.map(k => (
                    <tr key={k} className="border-t border-ink/10">
                      <td className={td}>{RANGE_NAME[k]()}</td>
                      {([0, 1] as const).map(i => (
                        <td key={i} className={td}>
                          <Pct value={t[k][i]} max={100} dirty={t[k][i] !== o[k][i]} onChange={v => setRange(k, i, v)} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Table>

              <Table title={m.hud_debug_cb_deadlines()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_kind()}</th>
                    <th className={th}>{m.hud_debug_cb_shortest()}</th>
                    <th className={th}>{m.hud_debug_cb_longest()}</th>
                    <th className={th}>{m.hud_debug_cb_markup()}</th>
                  </tr>
                </thead>
                <tbody>
                  {DEADLINE_KINDS.map(b => {
                    const v = t.deadlines[b]
                    const d = o.deadlines[b]
                    return (
                      <tr key={b} className="border-t border-ink/10">
                        <td className={td}>{DEADLINE_NAME[b]()}</td>
                        <td className={td}>
                          <Num value={v.lo} dirty={v.lo !== d.lo} min={0} onChange={lo => setDeadline(b, { lo })} />
                        </td>
                        <td className={td}>
                          <Num value={v.hi} dirty={v.hi !== d.hi} min={0} onChange={hi => setDeadline(b, { hi })} />
                        </td>
                        <td className={td}>
                          <Pct value={v.markup} max={50} dirty={v.markup !== d.markup} onChange={markup => setDeadline(b, { markup })} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>

              <Table title={m.hud_debug_cb_positions()}>
                <thead>
                  <tr>
                    <th className={th}>{m.hud_debug_cb_position()}</th>
                    <th className={th}>{m.hud_debug_cb_lowest()}</th>
                    <th className={th}>{m.hud_debug_cb_highest()}</th>
                    <th className={th}>{m.hud_debug_cb_on_day({ day, rep })}</th>
                  </tr>
                </thead>
                <tbody>
                  {t.slotBands.map(([lo, hi], i) => {
                    const [l, h] = slotRange(t, day, i)
                    const top = (n: number) => Math.min(n + rep, t.difficultyCeiling)
                    return (
                      <tr key={i} className="border-t border-ink/10">
                        <td className={td}>{i < CONTRACT_OFFERS ? i + 1 : m.hud_debug_cb_position_broker({ n: i + 1 })}</td>
                        <td className={td}>
                          <Num value={lo} dirty={lo !== o.slotBands[i][0]} onChange={n => setSlot(i, n, hi)} />
                        </td>
                        <td className={td}>
                          <Num value={hi} dirty={hi !== o.slotBands[i][1]} onChange={n => setSlot(i, lo, n)} />
                        </td>
                        <td className={`${td} font-mono tabular-nums`}>
                          {fmt(top(l), 1)}–{fmt(top(h), 1)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </section>

            <section className="scroll-pane flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
              <div className="flex flex-col gap-2">
                <Field k={m.hud_debug_cb_day({ n: day })}>
                  <input type="range" min={0} max={80} step={1} value={day} className="w-full accent-dirt" onChange={e => setDay(Number(e.target.value))} />
                </Field>
                <Field k={m.hud_debug_cb_rep({ n: rep })}>
                  <input
                    type="range"
                    min={0}
                    max={REP_MAX}
                    step={0.5}
                    value={rep}
                    className="w-full accent-dirt"
                    onChange={e => setRep(Number(e.target.value))}
                  />
                </Field>
                <div className="flex items-center gap-3">
                  <Btn onClick={() => setSeed(n => n + 1)}>{m.hud_debug_reroll()}</Btn>
                  <span className="text-sm text-ink/45">{m.hud_debug_seed({ n: seed })}</span>
                </div>
              </div>
              <Guard key={JSON.stringify([shownT, shownRt, shownS, seed])}>
                <div className="relative">
                  <Cards t={shownT} rt={shownRt} s={shownS} seed={seed} onTip={setTip} />
                  {tip !== undefined ? <CalloutHover title={tip.title} description={tip.description} placement="below" /> : undefined}
                </div>
                <Results t={shownT} rt={shownRt} s={shownS} />
              </Guard>
              <RarityChart t={shownT} rt={shownRt} />
              <ShareChart t={shownT} />
            </section>
          </main>
        </div>
      </Chrome>
    </div>
  )
}

const ShareChart = memo(function ShareChart({ t }: { t: ContractTuning }) {
  const stack = useMemo<Stack>(() => {
    const odds = oddsOf(t)
    return { levels: levelsOf(t), rows: odds.map(r => ({ label: lineName(r.key), color: bandColor(odds, r), at: r.at })) }
  }, [t])
  return (
    <StackChart
      title={m.hud_debug_cb_shares_chart()}
      note={m.hud_debug_cb_shares_note({ n: t.difficultyCeiling })}
      stack={stack}
      height="h-[40rem]"
    />
  )
})

const RarityChart = memo(function RarityChart({ t, rt }: { t: ContractTuning; rt: RewardTuning }) {
  const stack = useMemo<Stack>(
    () => ({
      levels: levelsOf(t),
      rows: rarityOdds(rt, t).map(r => ({ label: RARITY_NAME[r.rarity](), color: RARITY_COLOR[r.rarity], at: r.at })),
    }),
    [t, rt],
  )
  return (
    <StackChart
      title={m.hud_debug_cb_rarity_chart()}
      note={m.hud_debug_cb_rarity_note({ n: t.difficultyCeiling })}
      stack={stack}
      height="h-[20rem]"
    />
  )
})

function StackChart({ title, note, stack, height }: { title: string; note: string; stack: Stack; height: string }) {
  const canvas: RefObject<HTMLCanvasElement | null> = useRef(null)
  useEffect(() => {
    const el = canvas.current
    if (el === null) return
    let chart: { destroy: () => void } | null = null
    let dead = false
    void import('chart.js/auto').then(mod => {
      if (dead) return
      const rows = stack.rows
      chart = new mod.default(el, {
        type: 'line',
        data: {
          labels: [...stack.levels],
          datasets: rows.map((r, i) => ({
            label: r.label,
            data: r.at.map(x => x * 100),
            backgroundColor: r.color,
            borderColor: 'rgba(255, 255, 255, 0.6)',
            borderWidth: 1,
            pointRadius: 0,
            fill: i === 0 ? 'origin' : '-1',
          })),
        },
        options: {
          animation: false,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'right', reverse: true, labels: { boxWidth: 12, boxHeight: 12, padding: 6 } },
            tooltip: {
              itemSort: (a, b) => b.datasetIndex - a.datasetIndex,
              filter: item => rows[item.datasetIndex].at[item.dataIndex] > 0,
              callbacks: { label: item => `${item.dataset.label}: ${share(rows[item.datasetIndex].at[item.dataIndex])}` },
            },
          },
          scales: {
            x: { title: { display: true, text: m.hud_debug_cb_difficulty() } },
            y: { stacked: true, min: 0, max: 100, title: { display: true, text: m.hud_debug_cb_chance() } },
          },
        },
      })
    })
    return () => {
      dead = true
      chart?.destroy()
    }
  }, [stack])
  return (
    <section className="flex flex-col gap-2">
      <div className="font-display text-sm">{title}</div>
      <div className="text-xs text-ink/45">{note}</div>
      <div className={height}>
        <canvas ref={canvas} />
      </div>
    </section>
  )
}

const Cards = memo(function Cards({
  t,
  rt,
  s,
  seed,
  onTip,
}: {
  t: ContractTuning
  rt: RewardTuning
  s: Sample
  seed: number
  onTip: (tip: Tip) => void
}) {
  const rng = new Rng(seed)
  const offered = rewarded(rt, t, rng, s.day, rollBoard(rng, s.day, s.slots, s.rep, false, HARDNESS[s.difficulty].penaltyRate, t))
  return (
    <div className="grid grid-cols-3 gap-2">
      {offered.map(({ offer, drawn }) => (
        <div key={offer.id} className="flex flex-col gap-1">
          <OfferCard
            offer={offer}
            atCap={false}
            cap={CONTRACT_ACTIVE + s.slots - CONTRACT_OFFERS}
            cancelMin={HARDNESS[s.difficulty].cancelMin}
            onTip={onTip}
            onAccept={() => {}}
          />
          {drawn.kind === 'prize' ? (
            <span className="text-[11px] text-ink/60">
              {m.hud_debug_cb_drawn({ rarity: RARITY_NAME[drawn.rarity](), n: drawn.count })}
            </span>
          ) : undefined}
        </div>
      ))}
    </div>
  )
})

function Pie({ title, base, rows }: { title: string; base: string; rows: readonly Row[] }) {
  const slices = slicesOf(rows)
  const ends = slices.reduce<readonly number[]>((acc, x) => [...acc, acc[acc.length - 1] + x.share * 2 * Math.PI], [0])
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex items-baseline gap-2">
        <span className="font-display text-xs">{title}</span>
        <span className="text-[11px] text-ink/45">{base}</span>
      </figcaption>
      <div className="flex flex-wrap items-center gap-3">
        <svg viewBox={`0 0 ${2 * R} ${2 * R}`} className="size-20 shrink-0" role="img" aria-label={title}>
          <circle cx={R} cy={R} r={R} fill="var(--color-parch)" />
          {slices.map((x, i) =>
            x.share <= 0 ? undefined : x.share >= 0.9999 ? (
              <circle key={x.label} cx={R} cy={R} r={R} fill={x.color}>
                <title>{`${x.label}: ${share(x.share)}`}</title>
              </circle>
            ) : (
              <path key={x.label} d={wedge(ends[i], ends[i + 1])} fill={x.color} stroke="var(--color-house)" strokeWidth={2} strokeLinejoin="round">
                <title>{`${x.label}: ${share(x.share)}`}</title>
              </path>
            ),
          )}
        </svg>
        <ul className="flex min-w-[10rem] flex-1 flex-col gap-0.5 text-xs">
          {slices.map(x => (
            <li key={x.label} className={`flex items-center gap-1.5 whitespace-nowrap ${x.share > 0 ? '' : 'text-ink/35'}`}>
              <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: x.color }} />
              <span>{x.label}</span>
              <span className="ml-auto pl-2 font-mono tabular-nums">{share(x.share)}</span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  )
}

function SpreadRow({ label, n, d, percent }: { label: string; n: Spread; d: number; percent: boolean }) {
  const f = (x: number) => (percent ? share(x) : fmt(x, d))
  return (
    <tr className="border-t border-ink/10">
      <td className={td}>{label}</td>
      <td className={`${td} font-mono tabular-nums`}>{f(n.mean)}</td>
      <td className={`${td} font-mono tabular-nums`}>{f(n.median)}</td>
      <td className={`${td} font-mono tabular-nums`}>{f(n.min)}</td>
      <td className={`${td} font-mono tabular-nums`}>{f(n.max)}</td>
    </tr>
  )
}

function MeasuredRow({ label, n }: { label: string; n: Measured }) {
  if (n.kind === 'some') return <SpreadRow label={label} n={n.spread} d={0} percent />
  return (
    <tr className="border-t border-ink/10 text-ink/35">
      <td className={td}>{label}</td>
      <td className={td} colSpan={4}>
        —
      </td>
    </tr>
  )
}

const Results = memo(function Results({ t, rt, s }: { t: ContractTuning; rt: RewardTuning; s: Sample }) {
  const stats = useMemo(() => statsOf(t, sample(t, rt, s)), [t, rt, s])
  const offers = m.hud_debug_cb_of_offers({ n: stats.offers })
  const lines = m.hud_debug_cb_of_lines({ n: stats.lines })
  const prized = m.hud_debug_cb_of_prized({ n: stats.prized })
  return (
    <div className="flex flex-col gap-5">
      <div className="text-xs text-ink/60">
        {m.hud_debug_cb_sampled({ n: stats.offers, day: s.day, rep: s.rep })}
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-6 gap-y-4">
        <Pie title={m.hud_debug_cb_pie_count()} base={offers} rows={stats.conditionCount.map(x => ({ label: String(x.key), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_variety()} base={offers} rows={stats.varieties.map(x => ({ label: VARIETY_NAME[x.key](), share: x.share }))} />
        <Pie
          title={m.hud_debug_cb_pie_goods()}
          base={offers}
          rows={stats.goodsPerOffer.map(x => ({ label: x.key === 1 ? m.hud_debug_cb_one_good() : m.hud_debug_cb_pair(), share: x.share }))}
        />
        <Pie title={m.hud_debug_cb_pie_reward()} base={offers} rows={stats.rewards.map(x => ({ label: REWARD_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_stars()} base={offers} rows={stats.stars.map(x => ({ label: m.hud_debug_cb_star_n({ n: x.key }), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_deadline()} base={offers} rows={stats.deadlines.map(x => ({ label: DEADLINE_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_days()} base={offers} rows={stats.days.map(x => ({ label: daysName(x.key), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_lines()} base={lines} rows={stats.lineKinds.map(x => ({ label: LINE_KIND_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_group_lines()} base={lines} rows={stats.groupLines.map(x => ({ label: GROUP_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_group_value()} base={lines} rows={stats.groupValue.map(x => ({ label: GROUP_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_rarity()} base={prized} rows={stats.rarities.map(x => ({ label: RARITY_NAME[x.key](), share: x.share }))} />
        <Pie title={m.hud_debug_cb_pie_prize()} base={prized} rows={stats.prizeKinds.map(x => ({ label: PRIZE_NAME[x.key](), share: x.share }))} />
      </div>

      <Table title={m.hud_debug_cb_numbers()}>
        <thead>
          <tr>
            <th className={th} />
            <th className={th}>{m.hud_debug_cb_mean()}</th>
            <th className={th}>{m.hud_debug_cb_median()}</th>
            <th className={th}>{m.hud_debug_cb_lowest()}</th>
            <th className={th}>{m.hud_debug_cb_highest()}</th>
          </tr>
        </thead>
        <tbody>
          <SpreadRow label={m.hud_debug_cb_difficulty()} n={stats.difficulty} d={1} percent={false} />
          <SpreadRow label={m.hud_debug_cb_reward()} n={stats.reward} d={0} percent={false} />
          <SpreadRow label={m.hud_debug_cb_reward_day()} n={stats.perDay} d={1} percent={false} />
          <SpreadRow label={m.hud_debug_cb_clean()} n={stats.clean} d={0} percent={false} />
          <SpreadRow label={m.hud_debug_cb_markup()} n={stats.markup} d={0} percent />
          <SpreadRow label={m.hud_debug_cb_penalty()} n={stats.penalty} d={0} percent={false} />
          <MeasuredRow label={m.hud_debug_cb_c_quality()} n={stats.minQuality} />
          <MeasuredRow label={m.hud_debug_cb_c_freshness()} n={stats.minFreshness} />
        </tbody>
      </Table>

      <Table title={m.hud_debug_cb_cat_conditions()}>
        <thead>
          <tr>
            <th className={th}>{m.hud_debug_cb_condition()}</th>
            <th className={th}>{m.hud_debug_cb_in_offers()}</th>
          </tr>
        </thead>
        <tbody>
          {stats.conditions.map(c => (
            <tr key={c.key} className="border-t border-ink/10">
              <td className={td}>{CONDITION_NAME[c.key]()}</td>
              <td className={`${td} font-mono tabular-nums`}>{share(c.share)}</td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Table title={m.hud_debug_cb_on_offer()}>
        <thead>
          <tr>
            <th className={th}>{m.hud_debug_cb_good()}</th>
            <th className={th}>{m.hud_debug_cb_in_offers()}</th>
            <th className={th}>{m.hud_debug_cb_units()}</th>
            <th className={th}>{m.hud_debug_cb_value()}</th>
          </tr>
        </thead>
        {stats.goods.map(({ group, rows }) => (
          <tbody key={group}>
            <tr>
              <td colSpan={4} className={groupRow}>
                {GROUP_NAME[group]()}
              </td>
            </tr>
            {rows.map(g => (
              <tr key={g.key} className={`border-t border-ink/10 ${g.share > 0 ? '' : 'text-ink/35'}`}>
                <td className={td}>{lineName(g.key)}</td>
                <td className={`${td} font-mono tabular-nums`}>{share(g.share)}</td>
                <td className={`${td} font-mono tabular-nums`}>{fmt(g.amount, 1)}</td>
                <td className={`${td} font-mono tabular-nums`}>{fmt(g.value, 0)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </Table>
    </div>
  )
})
