import { useEffect, useRef, useState } from 'react'
import { m } from '../../paraglide/messages.js'
import type { Coord } from '../sim/building.ts'
import { onCell } from '../sim/drop.ts'
import type { PromptHit } from '../sim/prompt.ts'
import type { World } from '../sim/world.ts'
import { cursorCss, cursorFor, type CursorKind } from '../view/cursor.ts'
import { FirstWorld, type FirstHook, type Mouse, type Seen } from './first-world.ts'

type Hooked = { __first?: FirstHook }

type Props = {
  world: World
  paused: boolean
  mouse: Mouse
  highlight: readonly Coord[]
  onHover: (hit: PromptHit | undefined) => void
  onClick: (hit: PromptHit, shift: boolean) => void
  onTake: () => void
  onFreed: () => void
  onRefused: () => void
  onReady: () => void
}

const MARK: { readonly [K in CursorKind]: string } = {
  walk: 'bg-house',
  dig: 'bg-tier-3',
  water: 'bg-lens-done',
  gather: 'bg-leaf',
  tune: 'bg-ripe',
  bright: 'bg-ripe',
  wire: 'bg-ripe',
}

function kindOf(world: World, { hit, tile, prompt }: Seen): CursorKind {
  const fruit = onCell(world.drops, tile).at(-1)?.item.kind === 'fruit'
  return cursorFor(hit, prompt, fruit, false, world.hud !== undefined)
}

export function FirstView({ world, paused, mouse, highlight, onHover, onClick, onTake, onFreed, onRefused, onReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<FirstWorld | undefined>(undefined)
  const [seen, setSeen] = useState<Seen | undefined>(undefined)
  const [, setSpoken] = useState(0)
  const on = useRef({ onHover, onClick, onTake, onFreed, onRefused, onReady })
  on.current = { onHover, onClick, onTake, onFreed, onRefused, onReady }

  useEffect(() => {
    let mounted: FirstWorld | undefined
    let dead = false
    on.current.onHover(undefined)
    void FirstWorld.mount(
      hostRef.current as HTMLDivElement,
      world,
      {
        onSeen: next => {
          setSeen(next)
          on.current.onHover(next?.hit)
        },
        onClick: (hit, shift) => on.current.onClick(hit, shift),
        onTake: () => on.current.onTake(),
        onFreed: () => on.current.onFreed(),
        onRefused: () => on.current.onRefused(),
      },
      true,
    ).then(v => {
      if (dead) {
        v.destroy()
        return
      }
      mounted = v
      setView(v)
      on.current.onReady()
      ;(window as unknown as Hooked).__first = v.hook()
    })
    return () => {
      dead = true
      mounted?.destroy()
      on.current.onHover(undefined)
      setView(undefined)
      setSeen(undefined)
      delete (window as unknown as Hooked).__first
    }
  }, [world])

  useEffect(() => {
    if (view !== undefined) view.paused = paused
  }, [view, paused])

  useEffect(() => view?.hold(mouse), [view, mouse])

  useEffect(() => view?.mark(highlight), [view, highlight])

  useEffect(
    () =>
      world.on((kind, reasons) => {
        if (kind === 'dirty' && (reasons.has('speech') || reasons.has('act'))) setSpoken(n => n + 1)
      }),
    [world],
  )

  const placing = world.seats[world.local].place.kind === 'sku'
  const works = seen !== undefined && seen.prompt.kind !== 'blocked'
  const cursor = placing ? (works ? 'pointer' : 'crosshair') : cursorCss(seen === undefined ? 'walk' : kindOf(world, seen))
  const tint = placing ? (works ? 'bg-leaf' : 'bg-roof') : seen === undefined ? 'bg-house' : MARK[kindOf(world, seen)]

  return (
    <div ref={hostRef} className="absolute inset-0 overflow-hidden bg-water" style={{ cursor }}>
      {mouse === 'held' && view !== undefined && (
        <div
          data-aim
          className={`pointer-events-none absolute left-1/2 top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-ink ${tint} ${works ? '' : 'opacity-45'}`}
        />
      )}
      {mouse === 'freed' && view !== undefined && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 bg-ink px-2 py-1 text-base text-house">{m.hud_first_take()}</div>
      )}
      {world.speech.kind === 'say' && (
        <div data-speech className="pointer-events-none absolute inset-x-0 bottom-32 z-10 flex justify-center">
          <div className="bg-house px-2 py-0.5 text-base text-ink">{world.speech.text}</div>
        </div>
      )}
    </div>
  )
}
