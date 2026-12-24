import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { m } from './paraglide/messages.js'
import * as Tooltip from '@radix-ui/react-tooltip'
import type { Peer } from 'peerjs'
import { installPlay } from './game/sim/play.ts'
import { DT_MAX, localPlayerId, localPlayerName, setLocalPlayerName, World, type SeatId } from './game/sim/world.ts'
import { Almanac } from './game/ui/feature-almanac/almanac.tsx'
import { ChestUi } from './game/ui/chest.tsx'
import { HangarUi } from './game/ui/hangar.tsx'
import { VehicleUi } from './game/ui/vehicle.tsx'
import { AdditivesUi, SiloUi } from './game/ui/store.tsx'
import { StationUi } from './game/ui/station.tsx'
import { HouseUi } from './game/ui/feature-animals/house.tsx'
import { NecronomiconUi } from './game/ui/necronomicon.tsx'
import { Hud } from './game/ui/hud.tsx'
import { Status } from './game/ui/status.tsx'
import { Inventory } from './game/ui/inventory.tsx'
import { ObjectHud } from './game/ui/objecthud.tsx'
import { Market } from './game/ui/market.tsx'
import { Contracts } from './game/ui/feature-contracts/contracts.tsx'
import { Queue } from './game/ui/queue.tsx'
import { Recap } from './game/ui/recap.tsx'
import { Story } from './game/ui/story.tsx'
import { Research } from './game/ui/research.tsx'
import { warmTrees } from './game/ui/tree-panel.tsx'
import { Cheat } from './game/ui/cheat.tsx'
import { Build } from './game/ui/build.tsx'
import { Family } from './game/ui/family.tsx'
import { LensPanel } from './game/ui/lens.tsx'
import { Menu } from './game/ui/menu.tsx'
import { GuestDialog, HostDialog, type MpFail } from './game/ui/multiplayer.tsx'
import { arming, cued, type Panel } from './game/ui/panel.ts'
import { Notices } from './game/ui/notices.tsx'
import { rosterNotices, type Notice, type NoticeGo } from './game/ui/notices.ts'
import { RULES_NORMAL, type FeatureFlag, type Rules } from './game/defs/rules.ts'
import type { ShelfId } from './game/defs/shelf.ts'
import type { PromptHit } from './game/sim/prompt.ts'
import type { Coord } from './game/sim/building.ts'
import type { Camera } from './game/view/camera.ts'
import { turnPlace } from './game/sim/feature-place/place.ts'
import { headingOf } from './game/sim/walk.ts'
import { MapView, type Lens, type MapClick } from './game/view/map.tsx'
import { Turn } from './game/ui/turn.tsx'
import { isMapTool, PIPE_PLACE } from './game/view/hit.ts'
import type { Mouse } from './game/first/first-world.ts'
import { bindDash, bindHud, paintMotion } from './game/view/motion.ts'
import { armSound, bindSound, holdSound, unbindSound, volumeSound } from './game/sim/feature-sound/sound.ts'
import { BARREL_AGE, BARREL_CAP, QUAD_SHOW_MUL, STILL_CAP, TRAILER_CAP } from './game/defs/items.ts'
import { STATION, STILL, UI_DASH_QUAD, UI_DASH_TRACTOR, symHref } from './game/view/svgs.ts'
import { Plant } from './game/sim/plant.ts'
import { Soil } from './game/sim/soil.ts'
import { lookText } from './game/sim/look.ts'
import { aoe } from './game/sim/pipe.ts'
import { bare } from './game/sim/plot.ts'
import { sensorWashCells } from './game/view/layers/overlay.ts'
import { SENSOR_LENS_SKUS, type Grandma, type RouteId, type TrailerId, type VehicleId } from './game/sim/ids.ts'
import type { Item } from './game/sim/item.ts'
import { trailerUsed } from './game/sim/feature-vehicles/vehicle.ts'
import { Automation } from './game/ui/feature-vehicles/automation.tsx'
import { DashFace } from './game/ui/held.tsx'
import { type WorkerSink } from './game/sim/log.ts'
import { MpGuest, MpHost, RETRY_MAX, rosterOf, type RosterSeat } from './game/sim/mp.ts'
import { dial, listen, openPeer } from './game/net/peer.ts'
import { DOWNLOAD_NAME, dump, parse, readSlot, slotExists, writeSlot, type LoadFailReason } from './game/sim/feature-save/save.ts'
import { startTutorial } from './game/sim/tutorial.ts'
import { saveSettings, settings, type Settings } from './game/sim/settings.ts'

const FirstView = lazy(() => import('./game/first/first-view.tsx').then(v => ({ default: v.FirstView })))

const HASH = window.location.hash
const START = new URLSearchParams(window.location.search).get('start')
const START_NOW =
  HASH === '#start_now' || HASH === '#unlockall' || START === 'now' || START === 'unlock'
const UNLOCK_ALL = HASH === '#unlockall' || START === 'unlock'

function bootCheat(w: World): void {
  if (new URLSearchParams(window.location.search).get('speed') === '3') w.setCheatSpeed(3)
}

type FarmView = { world: World; first: boolean }

const BOOT_CAM: Camera = { x: 15.5, y: 9.5, scale: 1 }
const NO_CELLS: readonly Coord[] = []
const DIAL_TIMEOUT_MS = 20000
const RECONNECT_DELAY_MS = 1500
const TREE_WARM_GRACE = 1200
const TREE_WARM_TIMEOUT = 4000

function inField(t: EventTarget | null): boolean {
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement
}

function ignoreHover(_h: PromptHit | undefined): void {}
function ignoreCam(_c: Camera): void {}
function ignoreClick(_h: MapClick, _shift: boolean): void {}

export default function App({ sink }: { sink: WorkerSink }) {
  const root = useRef<HTMLDivElement>(null)
  const prevDay = useRef<number | undefined>(undefined)
  const [hudN, setHudN] = useState(0)
  const [backdrop] = useState(() => (START_NOW ? undefined : new World()))
  const [menuCanvasIn, setMenuCanvasIn] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const [world, setWorld] = useState<World | undefined>(() => {
    if (!START_NOW) return undefined
    const w = new World(undefined, sink, RULES_NORMAL, UNLOCK_ALL ? ['DLC_BnB'] : [])
    if (UNLOCK_ALL) w.unlockAll()
    bootCheat(w)
    return w
  })
  const [fail, setFail] = useState<LoadFailReason | undefined>(undefined)
  const [mpFail, setMpFail] = useState<MpFail | undefined>(undefined)
  const [joining, setJoining] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [name, setName] = useState(() => localPlayerName())
  const [retry, setRetry] = useState(0)
  const [catching, setCatching] = useState(false)
  const [roomKey, setRoomKey] = useState('')
  const [panel, setPanelState] = useState<Panel>({ kind: 'none' })
  const panelRef = useRef(panel)
  panelRef.current = panel
  const [query, setQuery] = useState('')
  const first = world !== undefined && world.seats[world.local].view === 'first'
  const [asked, setAsked] = useState<readonly FarmView[]>([])
  const [drawn, setDrawn] = useState<readonly FarmView[]>([])
  const views = asked.filter(v => v.world === world)
  if (world !== undefined && !views.some(v => v.first === first)) setAsked([...views, { world, first }])
  const mapAsked = views.some(v => !v.first)
  const firstAsked = views.some(v => v.first)
  const drawnHere = drawn.filter(v => v.world === world)
  const onScreen = drawnHere.at(-1)
  const firstSeen = onScreen === undefined ? first : onScreen.first
  const [freed, setFreed] = useState(false)
  const [refused, setRefused] = useState(false)
  const [cam, setCam] = useState<Camera>(BOOT_CAM)
  const [hangarPick, setHangarPick] = useState<VehicleId | undefined>(undefined)
  const [hangarTrailer, setHangarTrailer] = useState<TrailerId | undefined>(undefined)
  const [hover, setHover] = useState<PromptHit | undefined>(undefined)
  const [lens, setLens] = useState<Lens>('off')
  const [lensLock, setLensLock] = useState(false)
  const peekLens = useRef<Lens | undefined>(undefined)
  const toolLens = world === undefined ? undefined : toolLensOf(world)
  const [editRoute, setEditRoute] = useState<RouteId | 'none'>('none')
  const [noticeCells, setNoticeCells] = useState<readonly Coord[]>(NO_CELLS)
  const [rosterRows, setRosterRows] = useState<readonly Notice[]>([])
  const rosterPrev = useRef<RosterSeat[]>([])
  const rosterSeq = useRef(0)
  const localRef = useRef<SeatId>(0)
  const [recapDay, setRecapDay] = useState<number | undefined>(undefined)
  const recapDayRef = useRef<number | undefined>(undefined)
  recapDayRef.current = recapDay
  const [storyBeat, setStoryBeat] = useState<Exclude<Grandma, 'well'> | undefined>(undefined)
  const storyBeatRef = useRef<Exclude<Grandma, 'well'> | undefined>(undefined)
  storyBeatRef.current = storyBeat
  const editorLens = useRef<Lens>('off')
  const [paused, setPaused] = useState(false)
  const [prefs, setPrefs] = useState<Settings>(() => settings())
  const pausedRef = useRef(false)
  const [away, setAway] = useState(false)
  const aiHoldRef = useRef(false)
  pausedRef.current = paused
  const catchingRef = useRef(false)
  catchingRef.current = catching
  const accRef = useRef(0)
  const hostRef = useRef<MpHost | undefined>(undefined)
  const guestRef = useRef<MpGuest | undefined>(undefined)
  const peerRef = useRef<Peer | undefined>(undefined)
  const resumeRef = useRef(false)
  const mpOpenRef = useRef(false)
  const roomRef = useRef('')
  const closeMpRef = useRef(() => {})
  const retryRef = useRef(0)
  const reconnectRef = useRef(0)
  const worldRef = useRef(world)
  worldRef.current = world
  const [role, setRole] = useState<'off' | 'host' | 'guest'>('off')
  const connected = role !== 'off'
  const guest = role === 'guest'

  useEffect(() => {
    if (world === undefined || editRoute === 'none') return
    if (world.routeById(editRoute) === undefined) setEditRoute('none')
  }, [hudN, world, editRoute])

  useEffect(() => {
    if (world === undefined) return
    if (lens === 'water' && !world.done.has('unlock-auto-irrigation')) setLens('off')
    if ((lens === 'land' || lens === 'expand') && !world.done.has('unlock-expand')) setLens('off')
    if (lens === 'sensors' && !world.done.has('unlock-sensors')) setLens('off')
    if (lens === 'vehicles' && !world.done.has('unlock-vehicles')) setLens('off')
  }, [hudN, lens, world])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-reduced-motion', prefs.reducedMotion)
    volumeSound(prefs.music, prefs.effects)
  }, [prefs])

  useEffect(() => {
    ;(window as unknown as { __world?: World }).__world = world
    const e2e = {
      Plant,
      Soil,
      lookText,
      aoe,
      bare,
      sensorWashCells,
      BARREL_AGE,
      BARREL_CAP,
      STILL_CAP,
      STATION,
      STILL,
      symHref,
    }
    ;(window as unknown as { __e2e?: typeof e2e }).__e2e = e2e
    return () => {
      delete (window as unknown as { __world?: World }).__world
      delete (window as unknown as { __e2e?: typeof e2e }).__e2e
    }
  }, [world])

  useEffect(() => {
    if (world === undefined) return
    return installPlay(world, aiHoldRef)
  }, [world])

  useEffect(() => {
    if (world === undefined) return
    return world.on((kind, reasons) => {
      if (kind === 'sold') {
        setHudN(x => x + 1)
        return
      }
      if (kind !== 'dirty') return
      if (reasons.has('act')) setHudN(x => x + 1)
    })
  }, [world])

  useEffect(() => {
    if (world === undefined) return
    // The cue belongs to one seat: without this every client popped open the host's inventory.
    if (world.seats[world.local].cue.kind !== 'inventory') return
    setPanel({ kind: 'inventory' })
    world.ackCue()
  }, [hudN, world])

  useEffect(() => {
    if (world === undefined) return
    const cue = world.seats[world.local].cue
    if (cue.kind === 'none') {
      updatePanel(p => (p.kind === 'hangar' || p.kind === 'vehicle' ? { kind: 'none' } : p))
      return
    }
    if (cue.kind === 'hangar') {
      setHangarPick(undefined)
      updatePanel(p => (p.kind === 'hangar' && p.at.col === cue.at.col && p.at.row === cue.at.row ? p : { kind: 'hangar', at: cue.at }))
      return
    }
    if (cue.kind === 'vehicle') {
      updatePanel(p => (p.kind === 'vehicle' && p.id === cue.id ? p : { kind: 'vehicle', id: cue.id }))
      return
    }
    if (cue.kind !== 'chest' && cue.kind !== 'silo' && cue.kind !== 'additives' && cue.kind !== 'station' && cue.kind !== 'coop' && cue.kind !== 'necronomicon') return
    const at = cue.at
    updatePanel(p => (p.kind === cue.kind && p.at.col === at.col && p.at.row === at.row ? p : { kind: cue.kind, at }))
  }, [hudN, world])

  useEffect(() => {
    if (!mapReady) return
    const grace = setTimeout(() => {
      requestIdleCallback(
        () => {
          void warmTrees('research').then(() => warmTrees('skill'))
        },
        { timeout: TREE_WARM_TIMEOUT },
      )
    }, TREE_WARM_GRACE)
    return () => clearTimeout(grace)
  }, [mapReady])

  useEffect(() => {
    if (world === undefined) return
    if (prevDay.current === undefined) {
      prevDay.current = world.clock.day
      return
    }
    if (prevDay.current === world.clock.day) return
    prevDay.current = world.clock.day
    if (world.local === 0) writeSlot(dump(world))
  }, [hudN, world])

  useEffect(() => {
    if (!prefs.pauseWhenHidden) return
    const leave = () => setAway(true)
    const back = () => setAway(false)
    const onVisibility = () => setAway(document.hidden)
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', onVisibility)
      setAway(false)
    }
  }, [prefs.pauseWhenHidden])

  useEffect(() => {
    if (world === undefined || !away || pausedRef.current) return
    soloPause(true)
    return () => soloPause(false)
  }, [world, away])

  useEffect(() => {
    holdSound(away)
  }, [away])

  const heard = world === undefined ? backdrop : world

  useEffect(() => {
    if (heard === undefined) return
    bindSound(heard)
    return () => unbindSound(heard)
  }, [heard])

  useEffect(() => {
    if (world === undefined) return
    let last = performance.now()
    let fpsEma = 0
    let tickMs = 0
    accRef.current = 0
    let id = 0
    const loop = (now: number) => {
      const frameDt = (now - last) / 1000
      const dt = Math.min(frameDt * world.cheatSpeed * world.pace, DT_MAX * 2)
      last = now
      const inst = 1 / frameDt
      fpsEma = fpsEma === 0 ? inst : fpsEma * 0.9 + inst * 0.1
      const host = hostRef.current
      const g = guestRef.current
      let spent = 0
      let ran = 0
      if (g !== undefined) {
        g.pumpGap(now)
      } else if (host !== undefined) {
        accRef.current += dt
        let n = 0
        while (accRef.current >= DT_MAX && n < 2) {
          const t0 = performance.now()
          host.pump()
          spent += performance.now() - t0
          accRef.current -= DT_MAX
          n += 1
        }
        ran = n
      } else {
        accRef.current += dt
        let n = 0
        while (accRef.current >= DT_MAX && n < 2) {
          if (!pausedRef.current && !aiHoldRef.current) {
            const t0 = performance.now()
            world.tick(DT_MAX)
            spent += performance.now() - t0
            ran += 1
          }
          accRef.current -= DT_MAX
          n += 1
        }
      }
      if (ran > 0) tickMs = spent
      if (root.current !== null) paintMotion(root.current, world, fpsEma, tickMs)
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [world])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (catchingRef.current) return
      if (world === undefined) {
        setJoining(false)
        return
      }
      closeOpen(world)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [world])

  const busy =
    catching || panel.kind !== 'none' || recapDay !== undefined || storyBeat !== undefined || (world !== undefined && world.hud !== undefined)
  const mouse: Mouse = busy || refused ? 'cursor' : freed ? 'freed' : 'held'

  const busyRef = useRef(busy)
  busyRef.current = busy

  useEffect(() => {
    if (world === undefined) return
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.repeat || e.altKey || inField(e.target)) return
      if (world.seats[world.local].view === 'map') return
      e.preventDefault()
      if (catchingRef.current) return
      if (!busyRef.current) {
        setFreed(on => !on)
        return
      }
      setFreed(false)
      if (storyBeatRef.current !== undefined) {
        world.seeGrandma(storyBeatRef.current)
        closeStory()
        return
      }
      closeOpen(world)
    }
    window.addEventListener('keydown', onTab)
    return () => window.removeEventListener('keydown', onTab)
  }, [world])

  useEffect(() => {
    if (world !== undefined && first && isMapTool(world.seats[world.local].place)) toMap()
  }, [hudN, first, world])

  useEffect(() => {
    const held = { w: false, a: false, s: false, d: false }
    let wasDriver = world !== undefined && world.driverVehicle(world.local) !== undefined
    const send = () => {
      const w = worldRef.current
      if (w === undefined) return
      const throttle: -1 | 0 | 1 = held.w === held.s ? 0 : held.w ? 1 : -1
      const steer: -1 | 0 | 1 = held.a === held.d ? 0 : held.a ? -1 : 1
      if (w.driverVehicle(w.local) !== undefined) {
        w.drive(throttle, steer)
        return
      }
      if (w.seats[w.local].view === 'map') w.stride(steer === 0 && throttle === 0 ? 'none' : { gait: 'walk', dir: headingOf(steer, -throttle) })
    }
    const onPing = () => {
      const w = worldRef.current
      if (w === undefined) return
      const now = w.driverVehicle(w.local) !== undefined
      if (wasDriver !== now) send()
      wasDriver = now
    }
    const off = world === undefined ? undefined : world.on(onPing)
    const onDown = (e: KeyboardEvent) => {
      if (inField(e.target)) return
      const k = e.key.toLowerCase()
      if (e.key === 'Enter') {
        const w = worldRef.current
        if (w === undefined) return
        w.enter()
        return
      }
      if (k === 'v' && !e.repeat && !e.ctrlKey && !e.metaKey) {
        const w = worldRef.current
        if (w === undefined) return
        halt()
        if (w.seats[w.local].view === 'first') {
          toMap()
          return
        }
        setFreed(false)
        w.setView('first')
        return
      }
      if (k !== 'w' && k !== 'a' && k !== 's' && k !== 'd') return
      if (held[k]) return
      held[k] = true
      send()
    }
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k !== 'w' && k !== 'a' && k !== 's' && k !== 'd') return
      held[k] = false
      send()
    }
    const halt = () => {
      held.w = false
      held.a = false
      held.s = false
      held.d = false
      const w = worldRef.current
      if (w === undefined) return
      if (w.driverVehicle(w.local) !== undefined) w.drive(0, 0)
      else w.stride('none')
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', halt)
    return () => {
      if (off !== undefined) off()
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', halt)
    }
  }, [world])

  useEffect(() => {
    const onPageHide = () => {
      // Close the guest link deliberately so the host frees the seat now, not on a WebRTC timeout.
      const g = guestRef.current
      if (g !== undefined) g.leave()
      if (hostRef.current === undefined) return
      toStartup(undefined, true)
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [])

  function show(next: FarmView): void {
    setDrawn(all => [...all.filter(v => v.world === next.world && v.first !== next.first), next])
  }

  function toMap(): void {
    const w = worldRef.current
    if (w?.seats[w.local].view !== 'first') return
    const { x, y } = w.seats[w.local].actor
    setCam(c => ({ ...c, x, y }))
    w.setView('map')
  }

  function closeOpen(w: World): void {
    w.cancelPlace()
    w.closeHud()
    setQuery('')
    if (recapDayRef.current !== undefined) {
      w.seeRecap(recapDayRef.current)
      closeRecap()
      return
    }
    updatePanel(p => {
      if (cued(p.kind)) w.ackCue()
      if (p.kind === 'multiplayer') closeMpRef.current()
      return { kind: 'none' }
    })
  }

  function session(next: World): void {
    prevDay.current = next.clock.day
    recapDayRef.current = undefined
    setRecapDay(undefined)
    const from = localRef.current
    localRef.current = next.local
    if (from === 0 || next.local === 0) {
      rosterPrev.current = rosterOf(next)
      rosterSeq.current = 0
    }
    setRosterRows([])
    if (next.local === 0) bootCheat(next)
    setWorld(next)
    setFail(undefined)
    setPanel({ kind: 'none' })
    setCam(BOOT_CAM)
    setHover(undefined)
    setLens('off')
    setLensLock(false)
    setPaused(false)
  }

  function killPeer(): void {
    const peer = peerRef.current
    peerRef.current = undefined
    if (peer !== undefined) peer.destroy()
  }

  function toStartup(line: MpFail | undefined, saveHost: boolean): void {
    const host = hostRef.current
    const g = guestRef.current
    const w = worldRef.current
    if (host !== undefined) {
      if (saveHost && w !== undefined) writeSlot(dump(w))
      host.leave()
      hostRef.current = undefined
    }
    if (g !== undefined) {
      g.leave()
      guestRef.current = undefined
    }
    killPeer()
    setRole('off')
    localRef.current = 0
    rosterPrev.current = []
    rosterSeq.current = 0
    setRosterRows([])
    setRoomKey('')
    setCatching(false)
    setJoining(false)
    setConnecting(false)
    setRetry(0)
    retryRef.current = 0
    roomRef.current = ''
    window.clearTimeout(reconnectRef.current)
    setPaused(false)
    setPanel({ kind: 'none' })
    setWorld(undefined)
    setAsked([])
    setDrawn([])
    setFail(undefined)
    setMpFail(line)
  }

  function renameLocal(v: string): void {
    setName(v)
    setLocalPlayerName(v)
    const w = worldRef.current
    if (w === undefined) return
    w.seats[w.local].name = localPlayerName()
    const host = hostRef.current
    if (host !== undefined) host.pushRoster()
    setHudN(x => x + 1)
  }

  function playNew(rules: Rules, flags: readonly FeatureFlag[]): void {
    armSound()
    const next = new World(undefined, sink, rules, flags)
    next.tutorial = startTutorial('new', slotExists())
    session(next)
  }

  function playLoad(): void {
    armSound()
    const text = readSlot()
    if (text === undefined) return
    const r = parse(text, sink)
    if (!r.ok) {
      setFail(r.reason)
      return
    }
    session(r.world)
  }

  function playUpload(text: string): void {
    armSound()
    const r = parse(text, sink)
    if (!r.ok) {
      setFail(r.reason)
      return
    }
    writeSlot(dump(r.world))
    session(r.world)
  }

  function saveGame(): void {
    if (world === undefined) return
    writeSlot(dump(world))
    setPanel({ kind: 'none' })
  }

  function downloadSave(): void {
    if (world === undefined) return
    const save = dump(world)
    writeSlot(save)
    const blob = new Blob([JSON.stringify(save)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = DOWNLOAD_NAME
    a.click()
    URL.revokeObjectURL(url)
  }

  function endPeek(): void {
    if (lensLock) {
      peekLens.current = undefined
      return
    }
    const saved = peekLens.current
    if (saved === undefined) return
    peekLens.current = undefined
    setLens(saved)
  }

  function applyShelfLens(id: ShelfId): void {
    if (lensLock) return
    const want = BUILD_LENS[id]
    if (want !== undefined) {
      if (peekLens.current === undefined) peekLens.current = lens
      setLens(want)
      return
    }
    endPeek()
  }

  function leaveBuild(): void {
    if (world === undefined) return
    world.cancelPlace()
    setQuery('')
    endPeek()
  }

  function closeLens(): void {
    if (!lensLock) setLens('off')
    setPanel({ kind: 'none' })
  }

  function pickLens(next: Lens): void {
    if (next !== 'off') toMap()
    setLens(next)
    if (next === 'off') setLensLock(false)
  }

  function clearLens(): void {
    setLensLock(false)
    setLens('off')
  }

  function open(next: Panel): void {
    if (world === undefined) return
    if (recapDayRef.current !== undefined) return
    updatePanel(p => {
      const to = p.kind === next.kind ? { kind: 'none' as const } : next
      if (p.kind === 'lens' && to.kind !== 'lens' && !lensLock) setLens('off')
      if (arming(p.kind) && !arming(to.kind)) leaveBuild()
      if (cued(p.kind)) world.ackCue()
      if (p.kind === 'multiplayer') setMpPanel(false)
      return to
    })
  }

  function goNotice(go: NoticeGo): void {
    if (go.kind === 'none') return
    if (go.kind === 'lens') {
      toMap()
      setLens(go.lens)
      setLensLock(true)
      return
    }
    if (go.kind === 'popup') {
      if (go.popup.kind === 'recap') openRecap(go.popup.day)
      else if (go.popup.beat !== 'well') openStory(go.popup.beat)
      return
    }
    open({ kind: go.panel })
  }

  function stampRoster(seats: RosterSeat[]): void {
    const sessionOn = hostRef.current !== undefined || guestRef.current !== undefined
    const { rows, n } = rosterNotices(rosterPrev.current, seats, localRef.current, sessionOn, rosterSeq.current)
    rosterSeq.current = n
    rosterPrev.current = seats
    if (rows.length > 0) setRosterRows(cur => [...cur, ...rows])
    setHudN(x => x + 1)
  }

  function dismissNotice(row: Notice): void {
    if (row.kind === 'joined' || row.kind === 'quit' || row.kind === 'desynced') {
      setRosterRows(rs => rs.filter(r => r.id !== row.id))
      return
    }
    if (world === undefined) return
    if (row.kind === 'tutorial-end') {
      world.seeTutorial()
      return
    }
    if (row.go.kind !== 'popup') return
    if (row.go.popup.kind === 'grandma') {
      world.seeGrandma(row.go.popup.beat)
      if (storyBeatRef.current === row.go.popup.beat) closeStory()
      return
    }
    world.seeRecap(row.go.popup.day)
    if (recapDayRef.current === row.go.popup.day) closeRecap()
  }

  function closeMp(): void {
    setMpPanel(false)
    setPanel({ kind: 'none' })
  }

  closeMpRef.current = closeMp

  function toggleMenu(): void {
    if (world === undefined) return
    if (recapDayRef.current !== undefined) return
    updatePanel(p => {
      if (arming(p.kind)) leaveBuild()
      if (cued(p.kind)) world.ackCue()
      if (p.kind === 'multiplayer') setMpPanel(false)
      return p.kind === 'menu' ? { kind: 'none' } : { kind: 'menu' }
    })
  }

  function startHost(): void {
    const w = worldRef.current
    if (w === undefined) return
    if (hostRef.current !== undefined || peerRef.current !== undefined) return
    void openPeer()
      .then(peer => {
        if (worldRef.current !== w) {
          peer.destroy()
          return
        }
        peerRef.current = peer
        setRoomKey(peer.id)
        setRole('host')
        const host = new MpHost(w)
        hostRef.current = host
        host.onPause = on => setPaused(on)
        host.onCatching = on => setCatching(on)
        host.onDesync = names => {
          console.log(names)
        }
        host.onRoster = stampRoster
        // startHost resolves after the lobby opened, so re-apply the hold the panel asked for.
        if (mpOpenRef.current) host.setPaused(true)
        const endHost = () => {
          if (hostRef.current === undefined) return
          toStartup(undefined, true)
        }
        peer.on('close', endHost)
        listen(peer, (wire, conn) => {
          host.attach(wire)
          conn.on('close', () => host.drop(wire, 'drop'))
          conn.on('error', () => host.drop(wire, 'drop'))
        })
      })
      .catch(() => {
        setMpFail('ice')
      })
  }

  function overlayHold(kind: Panel['kind'], recap: number | undefined): boolean {
    return recap !== undefined || kind === 'contracts' || kind === 'almanac' || kind === 'menu'
  }

  function overlayPause(from: boolean, to: boolean): void {
    if (role !== 'off') return
    if (!from && to) {
      resumeRef.current = !pausedRef.current
      pausedRef.current = true
      setPaused(true)
      return
    }
    if (from && !to) {
      if (!resumeRef.current) return
      resumeRef.current = false
      pausedRef.current = false
      setPaused(false)
    }
  }

  function setPanel(next: Panel): void {
    const from = overlayHold(panelRef.current.kind, recapDayRef.current)
    const was = panelRef.current.kind === 'automation'
    const now = next.kind === 'automation'
    if (!was && now) {
      toMap()
      editorLens.current = lens
      setEditRoute(world !== undefined && world.routes.length > 0 ? world.routes[0].id : 'none')
    }
    if (was !== now) setLens(now ? 'vehicles' : editorLens.current)
    if (was && !now) setEditRoute('none')
    panelRef.current = next
    setPanelState(next)
    overlayPause(from, overlayHold(next.kind, recapDayRef.current))
  }

  function openRecap(day: number): void {
    const from = overlayHold(panelRef.current.kind, recapDayRef.current)
    recapDayRef.current = day
    setRecapDay(day)
    overlayPause(from, overlayHold(panelRef.current.kind, day))
  }

  function closeRecap(): void {
    const from = overlayHold(panelRef.current.kind, recapDayRef.current)
    recapDayRef.current = undefined
    setRecapDay(undefined)
    overlayPause(from, overlayHold(panelRef.current.kind, undefined))
  }

  function openStory(beat: Exclude<Grandma, 'well'>): void {
    storyBeatRef.current = beat
    setStoryBeat(beat)
  }

  function closeStory(): void {
    storyBeatRef.current = undefined
    setStoryBeat(undefined)
  }

  function updatePanel(fn: (p: Panel) => Panel): void {
    setPanel(fn(panelRef.current))
  }

  function setMpPanel(open: boolean): void {
    mpOpenRef.current = open
    // Only the host's dialog holds the farm.
    if (guestRef.current !== undefined) return
    const host = hostRef.current
    if (open) {
      resumeRef.current = host === undefined ? !pausedRef.current : !host.held
      pausedRef.current = true
      if (host !== undefined) host.setPaused(true)
      else setPaused(true)
      return
    }
    if (!resumeRef.current) return
    resumeRef.current = false
    pausedRef.current = false
    if (host !== undefined) host.setPaused(false)
    else setPaused(false)
  }

  function toggleMp(): void {
    if (world === undefined) return
    if (recapDayRef.current !== undefined) return
    if (role === 'off') startHost()
    let open = false
    updatePanel(p => {
      if (arming(p.kind)) leaveBuild()
      if (cued(p.kind)) world.ackCue()
      open = p.kind !== 'multiplayer'
      return open ? { kind: 'multiplayer' } : { kind: 'none' }
    })
    setMpPanel(open)
  }

  /** Wires one MpGuest. Used for the first join and for every reconnect after a dropped link. */
  function bindGuest(g: MpGuest, stop: () => void, resume: boolean): void {
    guestRef.current = g
    g.onWorld = (next, seat) => {
      stop()
      next.local = seat
      setRole('guest')
      setJoining(false)
      setConnecting(false)
      setRetry(0)
      retryRef.current = 0
      if (resume) return
      setCatching(true)
      session(next)
    }
    g.onCatching = on => setCatching(on)
    g.onRetry = n => {
      retryRef.current = n
      setRetry(n)
    }
    g.onPause = on => setPaused(on)
    g.onRoster = stampRoster
    g.onReject = reason => {
      stop()
      setConnecting(false)
      setMpFail(reason)
      g.leave()
      guestRef.current = undefined
      killPeer()
    }
    g.onBye = why => {
      stop()
      if (why === 'lost' && roomRef.current !== '') {
        reconnect()
        return
      }
      toStartup(why === 'kicked' ? 'desync' : 'host-left', false)
    }
  }

  /** A dropped transport is retried in place; only a spent budget ends the session. */
  function reconnect(): void {
    const n = retryRef.current + 1
    retryRef.current = n
    setRetry(n)
    const old = guestRef.current
    guestRef.current = undefined
    if (old !== undefined) old.leave()
    killPeer()
    if (n > RETRY_MAX) {
      toStartup('lost', false)
      return
    }
    setCatching(true)
    const key = roomRef.current
    reconnectRef.current = window.setTimeout(() => {
      void openPeer()
        .then(peer => {
          peerRef.current = peer
          return dial(peer, key).then(wire => {
            const g = new MpGuest(wire, localPlayerId(), localPlayerName())
            bindGuest(g, () => {}, true)
            g.hello()
          })
        })
        .catch(() => {
          reconnect()
        })
    }, RECONNECT_DELAY_MS)
  }

  function onJoin(key: string): void {
    armSound()
    setMpFail(undefined)
    setConnecting(true)
    roomRef.current = key
    retryRef.current = 0
    setRetry(0)
    // PeerJS can sit on a dead room key forever; give up rather than spin with no word.
    let settled = false
    const bail = window.setTimeout(() => {
      if (settled) return
      settled = true
      const g = guestRef.current
      if (g !== undefined) g.leave()
      guestRef.current = undefined
      killPeer()
      setConnecting(false)
      roomRef.current = ''
      setMpFail('ice')
    }, DIAL_TIMEOUT_MS)
    const stop = () => {
      settled = true
      window.clearTimeout(bail)
    }
    void openPeer()
      .then(peer => {
        peerRef.current = peer
        return dial(peer, key).then(wire => {
          const g = new MpGuest(wire, localPlayerId(), localPlayerName())
          bindGuest(g, stop, false)
          g.hello()
        })
      })
      .catch(() => {
        stop()
        killPeer()
        guestRef.current = undefined
        setConnecting(false)
        roomRef.current = ''
        setMpFail('ice')
      })
  }

  function soloPause(on: boolean): void {
    if (hostRef.current !== undefined || guestRef.current !== undefined) return
    pausedRef.current = on
    setPaused(on)
  }

  function applySettings(next: Settings): void {
    saveSettings(next)
    setPrefs(next)
  }

  function toMainMenu(): void {
    const w = worldRef.current
    if (w !== undefined && guestRef.current === undefined) writeSlot(dump(w))
    toStartup(undefined, false)
  }

  function onPause(): void {
    const host = hostRef.current
    const g = guestRef.current
    if (g !== undefined) {
      g.togglePause()
      setPaused(g.paused)
      return
    }
    if (host !== undefined) {
      host.setPaused(!host.paused)
      return
    }
    setPaused(p => !p)
  }

  function clickFarm(w: World, hit: MapClick, shift: boolean): void {
    if (hit.kind === 'cell' && sensorArmed(w)) {
      setLens('sensors')
      setLensLock(true)
    }
    if (
      hit.kind !== 'sprinkler-hud' &&
      hit.kind !== 'water-hud' &&
      hit.kind !== 'harvest-hud' &&
      hit.kind !== 'counter-hud' &&
      hit.kind !== 'day-hud' &&
      hit.kind !== 'logic-hud' &&
      hit.kind !== 'variety-hud' &&
      hit.kind !== 'weather-hud' &&
      hit.kind !== 'pressure-hud' &&
      hit.kind !== 'dispatch-hud'
    ) {
      w.closeHud()
    }
    if (panel.kind === 'inventory' || cued(panel.kind)) {
      if (cued(panel.kind)) w.ackCue()
      setPanel({ kind: 'none' })
      return
    }
    if (hit.kind === 'cell' && w.seats[w.local].place.kind === 'none' && w.cell(hit.at).kind === 'refuel') {
      if (editRoute !== 'none') {
        w.openHud({ kind: 'refuel', at: hit.at })
        return
      }
      const prompted = w.prompt(hit.at)
      if (prompted.kind !== 'intent' || prompted.intent.act !== 'refuel') {
        w.openHud({ kind: 'refuel', at: hit.at })
        return
      }
    }
    if (editRoute !== 'none' && w.seats[w.local].place.kind === 'none' && hit.kind === 'cell') {
      const s = w.stopAt(hit.at)
      if (s !== undefined) w.addStop(editRoute, s)
      return
    }
    dispatchClick(w, hit, shift)
  }

  const netLine =
    retry > 0
      ? `Reconnecting ${Math.min(retry, RETRY_MAX)} of ${RETRY_MAX}`
      : catching
        ? 'Catching up'
        : undefined

  if (world === undefined) {
    return (
      <Tooltip.Provider delayDuration={200}>
        <div className="relative h-full min-h-0 overflow-hidden">
          {backdrop !== undefined && (
            <div className="pointer-events-none absolute inset-0 bg-grass">
              <div className={`${menuCanvasIn ? 'menu-canvas-in' : 'menu-canvas-wait'} absolute inset-0`}>
                <MapView
                  world={backdrop}
                  shown
                  cam={BOOT_CAM}
                  lens="off"
                  route="none"
                  hover={undefined}
                  onHover={ignoreHover}
                  onCam={ignoreCam}
                  onClick={ignoreClick}
                  onReady={() => setMenuCanvasIn(true)}
                  loading
                  highlight={NO_CELLS}
                />
              </div>
            </div>
          )}
          <Menu
            mode="boot"
            fail={fail}
            mpFail={mpFail}
            joining={joining}
            connecting={connecting}
            name={name}
            onName={renameLocal}
            onNew={playNew}
            onLoad={playLoad}
            onUpload={playUpload}
            onJoinOpen={() => {
              setJoining(true)
              setMpFail(undefined)
            }}
            onJoin={onJoin}
            onJoinClose={() => setJoining(false)}
            settings={prefs}
            onSettings={applySettings}
            onVolume={volumeSound}
          />
        </div>
      </Tooltip.Provider>
    )
  }

  return (
    <Tooltip.Provider delayDuration={200}>
      <div ref={root} className="relative h-full min-h-0 overflow-hidden">
        <div className={catching ? 'pointer-events-none' : undefined}>
          {mapAsked && (
            <div className={firstSeen ? 'invisible' : first ? 'pointer-events-none' : undefined}>
              <MapView
                world={world}
                shown={!first}
                cam={cam}
                lens={toolLens ?? lens}
                route={editRoute}
                hover={hover}
                onHover={setHover}
                onReady={() => {
                  setMapReady(true)
                  show({ world, first: false })
                }}
                onCam={setCam}
                onClick={(hit, shift) => clickFarm(world, hit, shift)}
                loading={!firstAsked}
                highlight={noticeCells}
              />
            </div>
          )}
          {firstAsked && (
            <div className={!firstSeen ? 'invisible' : first ? undefined : 'pointer-events-none'}>
              <Suspense fallback={undefined}>
                <FirstView
                  world={world}
                  shown={first}
                  paused={paused || catching}
                  mouse={mouse}
                  highlight={noticeCells}
                  onHover={setHover}
                  onClick={(hit, shift) => clickFarm(world, hit, shift)}
                  onTake={() => setFreed(false)}
                  onFreed={() => setFreed(true)}
                  onRefused={() => setRefused(true)}
                  onReady={() => {
                    setMapReady(true)
                    show({ world, first: true })
                  }}
                />
              </Suspense>
            </div>
          )}
          <Turn on={firstAsked && !drawnHere.some(v => v.first === first)} />
        </div>
          <Hud
            world={world}
            panel={panel.kind}
            lens={lens}
            onFamily={() => open({ kind: 'family' })}
            onBuild={() => open({ kind: 'build' })}
            onResearch={() => open({ kind: 'research' })}
            onMarket={() => open({ kind: 'market' })}
            onContracts={() => open({ kind: 'contracts' })}
            onAutomation={() => open({ kind: 'automation' })}
            onAlmanac={() => open({ kind: 'almanac' })}
            onLens={() => open({ kind: 'lens' })}
            onLensClear={clearLens}
            lensLock={lensLock}
            onCheat={() => open({ kind: 'cheat' })}
            onGear={toggleMenu}
            onMultiplayer={toggleMp}
            paused={paused}
            onPause={onPause}
            net={netLine}
          />
          <Notices
            world={world}
            off={false}
            roster={rosterRows}
            onHighlight={setNoticeCells}
            onGo={goNotice}
            onDismiss={dismissNotice}
          />
          <div className="pointer-events-none absolute right-4 bottom-4 z-20 flex w-80 flex-col gap-3">
            <Queue world={world} />
            <Status world={world} hover={hover} addHint={addStopHint(world, editRoute, hover)} />
          </div>
          {panel.kind === 'family' && <Family world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'lens' && (
            <LensPanel world={world} lens={lens} lock={lensLock} onPick={pickLens} onLock={setLensLock} onClose={closeLens} />
          )}
          {panel.kind === 'build' && (
            <Build
              world={world}
              query={query}
              setQuery={setQuery}
              onShelf={applyShelfLens}
              onClose={() => {
                leaveBuild()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'research' && <Research world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'cheat' && <Cheat world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'market' && <Market world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'contracts' && <Contracts world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'automation' && (
            <Automation
              world={world}
              picked={editRoute}
              onPick={setEditRoute}
              onClose={() => setPanel({ kind: 'none' })}
            />
          )}
          {panel.kind === 'inventory' && <Inventory world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'almanac' && <Almanac world={world} onClose={() => setPanel({ kind: 'none' })} />}
          {panel.kind === 'chest' && (
            <ChestUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'silo' && (
            <SiloUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'station' && (
            <StationUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'coop' && (
            <HouseUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'necronomicon' && (
            <NecronomiconUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'additives' && (
            <AdditivesUi
              world={world}
              at={panel.at}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'hangar' && (
            <HangarUi
              world={world}
              at={panel.at}
              selected={hangarPick}
              selectedTrailer={hangarTrailer}
              onSelect={id => {
                setHangarPick(id)
                setHangarTrailer(undefined)
              }}
              onSelectTrailer={setHangarTrailer}
              onClose={() => {
                world.ackCue()
                setHangarPick(undefined)
                setHangarTrailer(undefined)
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {panel.kind === 'vehicle' && (
            <VehicleUi
              world={world}
              id={panel.id}
              onClose={() => {
                world.ackCue()
                setPanel({ kind: 'none' })
              }}
            />
          )}
          {world.driverVehicle(world.local) !== undefined && <Dash world={world} />}
          {panel.kind === 'menu' && recapDay === undefined && (
            <Menu
              mode="play"
              fail={fail}
              connected={connected}
              guest={guest}
              onLoad={playLoad}
              onUpload={playUpload}
              onSave={saveGame}
              onDownload={downloadSave}
              onMainMenu={toMainMenu}
              settings={prefs}
              onSettings={applySettings}
              onVolume={volumeSound}
              onClose={() => setPanel({ kind: 'none' })}
            />
          )}
          {panel.kind === 'multiplayer' && recapDay === undefined && !guest && (
            <HostDialog
              roomKey={roomKey}
              world={world}
              local={world.local}
              name={name}
              onName={renameLocal}
              onCopy={() => navigator.clipboard.writeText(roomKey).then(() => true, () => false)}
              onClose={closeMp}
            />
          )}
          {panel.kind === 'multiplayer' && recapDay === undefined && guest && (
            <GuestDialog
              world={world}
              local={world.local}
              name={name}
              onName={renameLocal}
              onLeave={() => toStartup(undefined, false)}
              onClose={() => setPanel({ kind: 'none' })}
            />
          )}
          <ObjectHud world={world} cam={first ? 'beside-centre' : cam} onClose={() => world.closeHud()} />
          {storyBeat !== undefined && (
            <Story
              beat={storyBeat}
              onDismiss={() => {
                world.seeGrandma(storyBeat)
                closeStory()
              }}
            />
          )}
          {recapDay !== undefined && (
            <Recap
              recap={world.recapAt(recapDay)}
              showContracts={world.done.has('unlock-contracts')}
              onDismiss={() => {
                world.seeRecap(recapDay)
                closeRecap()
              }}
            />
          )}
          <div
            key={world.clock.day}
            ref={el => bindHud('banner', el)}
            data-banner
            className={`pointer-events-none absolute inset-0 flex items-start justify-center pt-24 font-display text-4xl leading-[1.2] text-white ${
              world.clock.banner > 0 ? 'farm-banner' : 'opacity-0'
            }`}
          >
            {m.hud_day({ day: world.clock.day })}
          </div>
      </div>
    </Tooltip.Provider>
  )
}

function trailerOf(world: World, id: number) {
  const t = world.trailers.find(x => x.id === id)
  if (t === undefined) throw new Error('hitch')
  return t
}

function dashCargo(world: World, driven: NonNullable<ReturnType<World['driverVehicle']>>): Item[] {
  if (driven.kind === 'quad') {
    return driven.slots.flatMap(s => (s.kind === 'hold' ? [s.item] : []))
  }
  if (driven.hitch === 'none') return []
  const hitch = trailerOf(world, driven.hitch)
  if (hitch.kind === 'harvest') return hitch.slots.flatMap(s => (s.kind === 'hold' ? [s.item] : []))
  if (hitch.hopper.kind === 'empty') return []
  return [hitch.hopper.item]
}

function Dash({ world }: { world: World }) {
  const driven = world.driverVehicle(world.local)
  if (driven?.pose.kind !== 'field') return null
  const onPad = world.hangarAtPad({ col: Math.floor(driven.pose.x), row: Math.floor(driven.pose.y) }) !== undefined
  const hitch =
    driven.kind === 'tractor' && driven.hitch !== 'none' ? trailerOf(world, driven.hitch) : undefined
  const cargo = dashCargo(world, driven)
  return (
    <div
      ref={el => bindDash(el)}
      className="absolute bottom-4 left-1/2 z-20 w-[30rem] -translate-x-1/2"
    >
      {cargo.length > 0 && (
        <div
          className={`pointer-events-none mb-1 flex flex-wrap items-center gap-0.5 ${
            driven.kind === 'tractor' ? 'justify-end' : 'justify-center'
          }`}
        >
          {cargo.map((item, i) => (
            <DashFace key={i} item={item} />
          ))}
        </div>
      )}
      <div className="relative">
        <div
          className="pointer-events-none w-full [&_svg]:block [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: driven.kind === 'tractor' ? UI_DASH_TRACTOR : UI_DASH_QUAD }}
        />
        <div className="pointer-events-none absolute inset-0">
          <div
            data-dash-fuel
            className="absolute flex items-center justify-center font-display text-xs tabular-nums text-ink"
            style={{
              left: `${(13 / 240) * 100}%`,
              top: `${(38 / 64) * 100}%`,
              width: `${(70 / 240) * 100}%`,
              height: `${(14 / 64) * 100}%`,
            }}
          >
            {`F: ${Math.floor(driven.fuel * 100)}%`}
          </div>
          <div
            data-dash-speed
            className="absolute flex items-center justify-center font-display text-xs tabular-nums text-ink"
            style={{
              left: `${(85 / 240) * 100}%`,
              top: `${(38 / 64) * 100}%`,
              width: `${(70 / 240) * 100}%`,
              height: `${(14 / 64) * 100}%`,
            }}
          >
            {`V: ${Math.floor(Math.abs(driven.pose.speed) * QUAD_SHOW_MUL)} km/h`}
          </div>
          {hitch !== undefined && (
            <div
              data-dash-used
              className="absolute flex items-center justify-center font-display text-xs tabular-nums text-ink"
              style={{
                left: `${(208 / 240) * 100}%`,
                top: `${(38 / 64) * 100}%`,
                width: `${(30 / 240) * 100}%`,
                height: `${(14 / 64) * 100}%`,
              }}
            >
              {`${trailerUsed(hitch)}/${TRAILER_CAP}`}
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex justify-center gap-2">
        <button
          type="button"
          className="pointer-events-auto cursor-pointer bg-dirt px-3 py-2 text-base text-house hover:bg-dirt-dark"
          onClick={() => world.disembark()}
        >
          Disembark
        </button>
        <button
          type="button"
          aria-disabled={!onPad}
          title={onPad ? undefined : 'Dock at the hangar arrows.'}
          className={`pointer-events-auto px-3 py-2 text-base ${
            onPad
              ? 'cursor-pointer bg-dirt text-house hover:bg-dirt-dark'
              : 'cursor-default bg-ink/6 text-ink/35'
          }`}
          onClick={() => {
            if (!onPad) return
            world.dock()
          }}
        >
          Dock
        </button>
        {world.vehicleCargo() && world.onDropoffPad() && (
          <button
            type="button"
            aria-disabled={!world.canUnload()}
            className={`pointer-events-auto px-3 py-2 text-base ${
              world.canUnload()
                ? 'cursor-pointer bg-dirt text-house hover:bg-dirt-dark'
                : 'cursor-default bg-ink/6 text-ink/35'
            }`}
            onClick={() => {
              if (!world.canUnload()) return
              world.unload()
            }}
          >
            Unload
          </button>
        )}
        {world.vehicleCargo() && world.onTakeupPad() && (
          <button
            type="button"
            aria-disabled={!world.canLoad()}
            className={`pointer-events-auto px-3 py-2 text-base ${
              world.canLoad()
                ? 'cursor-pointer bg-dirt text-house hover:bg-dirt-dark'
                : 'cursor-default bg-ink/6 text-ink/35'
            }`}
            onClick={() => {
              if (!world.canLoad()) return
              world.load()
            }}
          >
            Load
          </button>
        )}
        {driven.kind === 'tractor' && (
          <button
            type="button"
            className="pointer-events-auto cursor-pointer bg-dirt px-3 py-2 text-base text-house hover:bg-dirt-dark"
            onClick={() => world.setBoom(driven.boom === 3 ? 1 : 3)}
          >
            {driven.boom === 1 ? 'Boom 1' : 'Boom 3'}
          </button>
        )}
      </div>
    </div>
  )
}

const BUILD_LENS: Partial<Record<ShelfId, Lens>> = {
  water: 'pipes',
  logic: 'sensors',
  vehicles: 'vehicles',
}

function sensorArmed(world: World): boolean {
  const p = world.seats[world.local].place
  return p.kind === 'sku' && (SENSOR_LENS_SKUS as readonly string[]).includes(p.id)
}

function toolLensOf(world: World): Lens | undefined {
  const p = world.seats[world.local].place
  if (sensorArmed(world)) return 'sensors'
  if (p.kind === 'delete') return 'pipes'
  if (p.kind === 'sku' && (PIPE_PLACE as readonly string[]).includes(p.id)) return 'pipes'
  return undefined
}

function dispatchClick(world: World, hit: MapClick, shift: boolean): void {
  if (hit.kind === 'edge') {
    world.placePipe(hit.edge)
    return
  }
  if (hit.kind === 'port') {
    const place = world.seats[world.local].place
    if (place.kind === 'wire') {
      world.placeWire(place.from, hit.end)
      return
    }
    world.armWire(hit.end)
    return
  }
  if (hit.kind === 'delete-wire') {
    world.deleteWire(hit.from, hit.to)
    return
  }
  if (hit.kind === 'water-hud') {
    world.openHud({ kind: 'water', at: hit.at })
    return
  }
  if (hit.kind === 'harvest-hud') {
    world.openHud({ kind: 'harvest', at: hit.at })
    return
  }
  if (hit.kind === 'counter-hud') {
    world.openHud({ kind: 'counter', at: hit.at })
    return
  }
  if (hit.kind === 'day-hud') {
    world.openHud({ kind: 'day', at: hit.at })
    return
  }
  if (hit.kind === 'logic-hud') {
    world.openHud({ kind: 'logic', at: hit.at })
    return
  }
  if (hit.kind === 'variety-hud') {
    world.openHud({ kind: 'variety', at: hit.at })
    return
  }
  if (hit.kind === 'weather-hud') {
    world.openHud({ kind: 'weather', at: hit.at })
    return
  }
  if (hit.kind === 'pressure-hud') {
    world.openHud({ kind: 'pressure', at: hit.at })
    return
  }
  if (hit.kind === 'dispatch-hud') {
    world.openHud({ kind: 'dispatch', at: hit.at })
    return
  }
  if (hit.kind === 'sprinkler') {
    world.placeSprinkler(hit.sprinkler)
    return
  }
  if (hit.kind === 'delete-pipe') {
    world.deletePipe(hit.edge)
    return
  }
  if (hit.kind === 'delete-sprinkler') {
    world.deleteSprinkler(hit.at)
    return
  }
  if (hit.kind === 'valve') {
    world.clickValve(hit.edge)
    return
  }
  if (hit.kind === 'sprinkler-hud') {
    world.openHud({ kind: 'sprinkler', at: hit.at })
    return
  }
  const armed = world.seats[world.local].place
  world.click(hit.at)
  if (!shift || armed.kind !== 'sku' || world.seats[world.local].place.kind !== 'none') return
  world.buy(armed.id)
  if ('turn' in armed && armed.turn !== 0) turnPlace(world, armed.turn)
}

function addStopHint(world: World, route: RouteId | 'none', hover: PromptHit | undefined): string | undefined {
  if (route === 'none') return undefined
  if (hover?.kind !== 'cell') return undefined
  const s = world.stopAt(hover.at)
  if (s === undefined) return undefined
  if (s.kind === 'goto') return m.vehicles_hint_go()
  if (s.kind === 'load') return m.vehicles_hint_load()
  if (s.kind === 'unload') return m.vehicles_hint_unload()
  if (s.kind === 'refuel') return m.vehicles_hint_refuel()
  return m.vehicles_hint_wait()
}

