import { m } from '../../paraglide/messages.js'
import { useEffect, useRef, useState } from 'react'
import actorSvg from '../../assets/actor.svg?raw'
import type { Coord } from '../sim/building.ts'
import type { World } from '../sim/world.ts'
import { HAT } from '../view/map.tsx'
import { hearNotices } from '../sim/feature-sound/sound.ts'
import { ACTOR, COMPANY, EXPAND_LAND, fruitInner, itemInner, researchInner, SKILL_POINT, UI_NOTICE_RAIL, UI_RECAP_NIGHT } from '../view/svgs.ts'
import { STAT_COLOR } from './status.tsx'
import { useCycle } from './cycle.ts'
import { demandItem } from './feature-contracts/contracts.tsx'
import {
  doneRows,
  dropNotice,
  groupNotices,
  noticeBad,
  noticeRows,
  noticeWraps,
  passOf,
  recapRows,
  takeNoticeSlot,
  trackPass,
  visibleRows,
  noticeSlot,
  NOTICE_GROUP_MAX,
  NOTICE_SECONDS,
  type Notice,
  type NoticeBlock,
  type NoticeFace,
  type NoticeGo,
  type NoticeSubject,
  type Pass,
  type Tracked,
} from './notices.ts'

function hatInner(raw: string): string {
  const tag = raw.indexOf('<g id="hat"')
  const start = raw.indexOf('>', tag) + 1
  const end = raw.indexOf('</g>', start)
  return raw.slice(start, end).replace(/var\(--hat, #d4a017\)/g, 'currentColor')
}

const HAT_INNER = hatInner(actorSvg)

function faceInner(face: NoticeFace): string {
  if (face.kind === 'tutorial') return ACTOR
  if (face.kind === 'recap') return UI_RECAP_NIGHT
  if (face.kind === 'grandma') return UI_RECAP_NIGHT
  if (face.kind === 'necronomicon') return itemInner({ kind: 'necronomicon' })
  if (face.kind === 'hat') return HAT_INNER
  if (face.kind === 'company') return COMPANY[face.id]
  if (face.kind === 'oil') return itemInner({ kind: 'oil', quality: 0, count: 1, unitSale: 0, infused: false })
  if (face.kind === 'water') return itemInner({ kind: 'water' })
  if (face.kind === 'fertilizer') return itemInner({ kind: 'fertilizer', liters: 0, capacityLiters: 1 })
  if (face.kind === 'harvest') return itemInner({ kind: 'sensor-harvest' })
  if (face.kind === 'water-system') return itemInner({ kind: 'water-system' })
  if (face.kind === 'dead') return itemInner({ kind: 'dead', cls: face.cls, count: 1 })
  if (face.kind === 'rotten') return itemInner({ kind: 'rotten', cls: face.cls, count: 1, createdAt: 0 })
  if (face.kind === 'research') return itemInner({ kind: 'station' })
  if (face.kind === 'points') return SKILL_POINT
  if (face.kind === 'weed') return itemInner({ kind: 'weed', count: 1 })
  if (face.kind === 'beehive') return itemInner({ kind: 'beehive' })
  return EXPAND_LAND
}

function subjectInner(subject: NoticeSubject): string {
  if (subject.kind === 'crop') return fruitInner(subject.crop)
  if (subject.kind === 'research') return researchInner(subject.id)
  return itemInner(demandItem(subject.demand, 1))
}

function Glyph({ art, tint }: { art: string; tint: string | undefined }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0"
      style={tint === undefined ? undefined : { color: tint }}
      dangerouslySetInnerHTML={{ __html: art }}
    />
  )
}

const RAIL = {
  backgroundImage: `url(${UI_NOTICE_RAIL})`,
  backgroundRepeat: 'repeat-x',
  backgroundSize: '16px 3px',
} as const

function Subject({ subjects }: { subjects: readonly NoticeSubject[] }) {
  const stage = useCycle(subjects.length)
  return <Glyph art={subjectInner(subjects[stage])} tint={undefined} />
}

function NoticeBar({ value, bad }: { value: number; bad: boolean }) {
  const pct = value <= 0 ? 0 : value >= 1 ? 100 : value * 100
  return (
    <div className="mt-1 h-[2px] w-full overflow-hidden bg-ink/25">
      <div
        className="h-full transition-[width] ease-linear motion-reduce:transition-none"
        style={{
          width: `${pct}%`,
          backgroundColor: bad ? STAT_COLOR.red : STAT_COLOR.green,
          transitionDuration: `${NOTICE_SECONDS * 1000}ms`,
        }}
      />
    </div>
  )
}

function Row({ row }: { row: Notice }) {
  const tint = row.face.kind === 'hat' ? HAT[row.face.seat] : undefined
  const wrap = noticeWraps(row.kind)
  return (
    <div className="flex min-w-0 flex-col">
      <div className={`flex min-w-0 gap-1.5 ${wrap ? 'items-start' : 'items-center'}`}>
        <Glyph art={faceInner(row.face)} tint={tint} />
        {row.subjects.length > 0 && <Subject subjects={row.subjects} />}
        <span className={`min-w-0 flex-1 text-base leading-tight ${wrap ? 'break-words' : 'truncate'}`}>{row.text}</span>
      </div>
      {row.bar !== undefined && <NoticeBar value={row.bar} bad={noticeBad(row.kind)} />}
    </div>
  )
}

function Block({
  block,
  pulse,
  onHover,
  onGo,
  onDismiss,
}: {
  block: NoticeBlock
  pulse: boolean
  onHover: (cells: readonly Coord[]) => void
  onGo: (row: Notice) => void
  onDismiss: (row: Notice) => void
}) {
  const shown = block.rows.slice(0, NOTICE_GROUP_MAX)
  const rest = block.rows.length - shown.length
  const cells = block.rows.flatMap(r => r.cells)
  return (
    <div
      className={`pointer-events-auto relative w-full border-x border-ink bg-house ${pulse ? 'animate-pulse' : ''}`}
      onPointerEnter={() => onHover(cells)}
      onPointerLeave={() => onHover([])}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px]" style={RAIL} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]" style={RAIL} />
      <div className="flex min-w-0 flex-col">
        {shown.map(r => (
          <div
            key={r.id}
            className="cursor-pointer px-2 py-1 first:pt-2 last:pb-2 hover:bg-parch"
            onClick={() => onGo(r)}
            onContextMenu={e => {
              e.preventDefault()
              onDismiss(r)
            }}
          >
            <Row row={r} />
          </div>
        ))}
        {rest > 0 && (
          <span className="truncate px-2 pb-2 pt-1 text-sm leading-tight text-ink/60">{m.notices_more({ n: rest })}</span>
        )}
      </div>
    </div>
  )
}

export function Notices({
  world,
  off,
  roster,
  onHighlight,
  onGo,
  onDismiss,
}: {
  world: World
  off: boolean
  roster: readonly Notice[]
  onHighlight: (cells: readonly Coord[]) => void
  onGo: (go: NoticeGo) => void
  onDismiss: (row: Notice) => void
}) {
  const tracked = useRef(new Map<string, Tracked>())
  const once = useRef<Notice[]>([])
  const before = useRef<Pass>(passOf(world))
  const signature = useRef(new Map<string, string>())
  const changed = useRef(new Map<string, number>())
  const counter = useRef(0)
  const slotId = useRef<string | undefined>(undefined)
  const [farm, setFarm] = useState(world)
  const [passN, setPassN] = useState(0)
  const [rows, setRows] = useState<readonly Notice[]>([])
  const [hidden, setHidden] = useState(false)
  if (farm !== world) {
    setFarm(world)
    setRows([])
    setPassN(0)
    tracked.current = new Map()
    once.current = []
    before.current = passOf(world)
    signature.current = new Map()
    changed.current = new Map()
    counter.current = 0
    slotId.current = undefined
  }

  useEffect(() => {
    const run = (): void => {
      const minted = doneRows(world, before.current)
      before.current = passOf(world)
      const newDones = minted.filter(r => noticeSlot(r.kind))
      once.current = [...once.current, ...minted.filter(r => !noticeSlot(r.kind))]
      const taken = takeNoticeSlot(slotId.current, recapRows(world), once.current, newDones)
      slotId.current = taken.slotId
      taken.recapDays.forEach(day => world.seeRecap(day))
      once.current = taken.once
      const now = noticeRows(world)
      tracked.current = trackPass(tracked.current, now)
      const visible = visibleRows(tracked.current, once.current)
      const n = counter.current + 1
      counter.current = n
      groupNotices(visible).forEach(g => {
        const sig = g.rows.map(r => r.id).join(',')
        if (signature.current.get(g.kind) === sig) return
        signature.current.set(g.kind, sig)
        changed.current.set(g.kind, n)
      })
      setRows(visible)
      setPassN(n)
    }
    run()
    const t = window.setInterval(run, NOTICE_SECONDS * 1000)
    return () => window.clearInterval(t)
  }, [world])

  const blocks = groupNotices([...recapRows(world), ...roster, ...rows.filter(r => r.kind !== 'recap')])
  const freshKey = noticeRows(world).map(r => r.id).join('\n')
  useEffect(() => {
    hearNotices(world)
  }, [world, freshKey])

  if (off) return undefined

  return (
    <>
      <div
        className={`pointer-events-none absolute top-20 right-4 z-20 flex w-72 flex-col gap-1 transition-transform duration-300 motion-reduce:transition-none ${
          hidden ? 'translate-x-[120%]' : 'translate-x-0'
        }`}
      >
        <div className="flex w-full items-center gap-1">
          <div className="pointer-events-none relative min-w-0 flex-1 border-x border-ink bg-house px-2 py-0.5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px]" style={RAIL} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]" style={RAIL} />
            <span className="truncate text-sm leading-none text-ink">{m.notices_title()}</span>
          </div>
          <button
            type="button"
            aria-label={m.notices_hide()}
            className="pointer-events-auto relative shrink-0 cursor-pointer border-x border-ink bg-house px-2 py-0.5 text-sm leading-none text-ink/60 hover:text-ink"
            onClick={() => {
              onHighlight([])
              setHidden(true)
            }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px]" style={RAIL} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]" style={RAIL} />
            {'›'}
          </button>
        </div>
        {blocks.map(block => (
          <Block
            key={block.kind}
            block={block}
            pulse={changed.current.get(block.kind) === passN}
            onHover={onHighlight}
            onGo={row => {
              const next = dropNotice(tracked.current, once.current, row.id)
              if (row.kind === 'contract-done' || row.kind === 'research-done') {
                tracked.current = next.tracked
                once.current = next.once
                setRows(visibleRows(tracked.current, once.current))
              }
              onGo(row.go)
            }}
            onDismiss={row => {
              if (row.kind === 'tutorial') return
              const next = dropNotice(tracked.current, once.current, row.id)
              tracked.current = next.tracked
              once.current = next.once
              setRows(visibleRows(tracked.current, once.current))
              onDismiss(row)
            }}
          />
        ))}
      </div>
      {hidden && (
        <button
          type="button"
          aria-label={m.notices_show()}
          className="pointer-events-auto absolute top-20 right-0 z-20 cursor-pointer border border-r-0 border-ink bg-house px-2 py-4 text-sm leading-none text-ink/70 hover:bg-parch"
          onClick={() => setHidden(false)}
        >
          {'‹'}
        </button>
      )}
    </>
  )
}
