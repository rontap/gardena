import { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { PALETTE } from '../defs/shape.ts'
import type { Coord } from '../sim/building.ts'
import { canTurn, turnPlace } from '../sim/feature-place/place.ts'
import { tickSound } from '../sim/feature-sound/sound.ts'
import type { VehicleId } from '../sim/ids.ts'
import type { Prompt, PromptHit } from '../sim/prompt.ts'
import type { Gait } from '../sim/walk.ts'
import type { Place, World } from '../sim/world.ts'
import { clickHit } from '../view/hit.ts'
import { coverFoot, hiveFoot, strokeFoot } from '../view/outline.ts'
import { vfxReduced } from '../view/vfx.ts'
import { aim, type StandingAt } from './aim/aim.ts'
import { SCREEN_CENTRE, screenRay, type ScreenPoint } from './aim/ray.ts'
import { Arm } from './arm.ts'
import { noKeys, strideOf, turnOf, type Held, type Look } from './axes.ts'
import { Crowd } from './crowd.ts'
import { Ghost } from './ghost.ts'
import { Ground } from './ground.ts'
import { Hop } from './hop.ts'
import { Lines, type Loop } from './lines.ts'
import { loadLooks, type Looks } from './looks.ts'
import { Machines } from './machines.ts'
import { Marks } from './marks.ts'
import { Movers } from './movers.ts'
import { buildings, placeStill } from './places.ts'
import { Relief } from './relief.ts'
import { SHADOWS } from './shade.ts'
import { HAND_LAYER, Sky } from './sky.ts'
import { standings } from './standing.ts'
import { Things } from './things.ts'
import { loadSheets, Tiles, type Sheets } from './tiles.ts'
import { Walker } from './walker.ts'
import { Wheel } from './wheel.ts'

export const EYE = 1.6

const FOV = 70
const RUN_FOV = 74
const FOV_EASE = 8
const NEAR = 0.08
const FAR = 130
const SIGHT = 26
const PIXELS = 1.5
const TILT = 1.5
const MOUSE = 0.0022
const STILL_PX = 3
const CHUNK_TILES = 32
const EVERYWHERE = 4096
const GROUND_BUILDS = 2

const NEVER_HELD = ['WrongDocumentError', 'NotSupportedError']

export type Mouse = 'held' | 'freed' | 'cursor'

export type Seen = { hit: PromptHit; tile: Coord; prompt: Prompt }

export type FirstEvents = {
  onSeen: (seen: Seen | undefined) => void
  onClick: (hit: PromptHit, shift: boolean) => void
  onTake: () => void
  onFreed: () => void
  onRefused: () => void
}

export type FirstHook = {
  look: (yaw: number, pitch: number) => void
  click: (shift?: boolean) => void
  rightClick: () => void
  readonly aim: Seen | undefined
  readonly mouse: Mouse
  readonly locked: boolean
  readonly cam: { x: number; y: number; up: number; yaw: number; pitch: number }
  readonly fps: number
  readonly drawn: { calls: number; triangles: number }
}

type Ride = { id: VehicleId; heading: number }

type Drag = { x: number; y: number; moved: boolean }

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement

function loopsOf(world: World, tile: Coord | undefined, place: Place, ok: boolean, highlight: readonly Coord[]): Loop[] {
  const hive = hiveFoot(world, tile, place)
  const watch = tile !== undefined && place.kind === 'none' && world.inWorld(tile) ? world.neighbourWatch(tile) : undefined
  return [
    { cells: highlight.filter(c => world.inWorld(c)), color: PALETTE['tier-3'] },
    { cells: hive.block, color: PALETTE.roof },
    { cells: hive.reach, color: PALETTE.leaf },
    ...(watch === undefined ? [] : [{ cells: watch.reach.filter(c => world.inWorld(c)), color: watch.ok ? PALETTE.leaf : PALETTE.roof }]),
    { cells: coverFoot(world, tile, place), color: PALETTE.ink },
    { cells: strokeFoot(world, tile, place), color: place.kind === 'sku' && !ok ? PALETTE['fruit-red'] : PALETTE.ink },
  ]
}

export class FirstWorld {
  private readonly host: HTMLElement
  readonly world: World
  private readonly on: FirstEvents
  private readonly looks: Looks
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, NEAR, FAR)
  private readonly field = new Group()
  private readonly relief: Relief
  private readonly standingAt: StandingAt
  private readonly ground: Ground
  private readonly tiles: Tiles
  private readonly still: Crowd
  private readonly moving: Crowd
  private readonly machines: Machines
  private movers = new Movers()
  private readonly things = new Things()
  private readonly arm: Arm
  private readonly lines: Lines
  private readonly ghost: Ghost
  private readonly marks: Marks
  private readonly sky: Sky
  private walker: Walker
  private readonly hop = new Hop()
  private readonly wheel = new Wheel()
  private readonly look: Look = { yaw: Math.PI, pitch: -0.12 }
  private off = new AbortController()
  private readonly sizer: ResizeObserver
  private readonly unsub: () => void
  private held: Held = noKeys()
  private ride: Ride | 'none' = 'none'
  private mouse: Mouse = 'freed'
  private cursor: ScreenPoint | 'away' = 'away'
  private drag: Drag | 'none' = 'none'
  private highlight: readonly Coord[] = []
  private seen = ''
  private redraw = true
  private stale = true
  private last = performance.now()
  private fps = 60
  paused: boolean

  private constructor(host: HTMLElement, world: World, on: FirstEvents, looks: Looks, sheets: Sheets, paused: boolean) {
    this.host = host
    this.world = world
    this.on = on
    this.looks = looks
    this.paused = paused
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXELS))
    this.renderer.autoClear = false
    this.renderer.info.autoReset = false
    this.renderer.shadowMap.enabled = SHADOWS
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full'
    host.appendChild(this.renderer.domElement)
    this.scene.add(this.field, this.camera)
    this.camera.rotation.order = 'YXZ'
    this.relief = new Relief(world)
    this.standingAt = standings(world, this.relief)
    this.ground = new Ground(this.field)
    this.tiles = new Tiles(this.field, sheets)
    this.still = new Crowd(this.field, looks, CHUNK_TILES)
    this.moving = new Crowd(this.field, looks, EVERYWHERE)
    this.machines = new Machines(looks)
    this.arm = new Arm(this.camera, this.things)
    this.lines = new Lines(this.field)
    this.ghost = new Ghost(this.field, looks)
    this.marks = new Marks(this.field, looks, sheets.soil)
    this.sky = new Sky(this.scene)
    this.walker = new Walker(world)
    this.unsub = world.on((kind, reasons) => {
      if (kind === 'dirty' && (reasons.has('field') || reasons.has('big') || reasons.has('act'))) this.stale = true
    })
    this.sizer = new ResizeObserver(() => this.resize())
    this.sizer.observe(host)
    this.resize()
  }

  static async mount(host: HTMLElement, world: World, on: FirstEvents, paused: boolean): Promise<FirstWorld> {
    const [looks, sheets] = await Promise.all([loadLooks(), loadSheets()])
    const view = new FirstWorld(host, world, on, looks, sheets, paused)
    await view.warm()
    return view
  }

  show(): void {
    const now = performance.now()
    this.walker = new Walker(this.world)
    this.movers = new Movers()
    this.hop.rest()
    this.seen = ''
    this.stale = true
    this.last = now
    this.off = new AbortController()
    this.listen()
    this.frame(now, Infinity)
    this.renderer.setAnimationLoop(() => this.frame(performance.now(), GROUND_BUILDS))
  }

  hide(): void {
    this.renderer.setAnimationLoop(null)
    this.off.abort()
    this.hold('freed')
    this.cursor = 'away'
    this.drag = 'none'
  }

  hook(): FirstHook {
    const { camera, look, renderer } = this
    const fps = (): number => this.fps
    const seen = (): Seen | undefined => this.seenAt(SCREEN_CENTRE)
    const mouse = (): Mouse => this.mouse
    const locked = (): boolean => this.locked()
    return {
      look: (yaw, pitch) => this.turn(yaw, pitch),
      click: (shift = false) => this.act(SCREEN_CENTRE, shift),
      rightClick: () => this.actRight(SCREEN_CENTRE),
      get aim() {
        return seen()
      },
      get mouse() {
        return mouse()
      },
      get locked() {
        return locked()
      },
      get cam() {
        const p = camera.position
        return { x: p.x, y: p.z, up: p.y, yaw: look.yaw, pitch: look.pitch }
      },
      get fps() {
        return fps()
      },
      get drawn() {
        return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
      },
    }
  }

  hold(mouse: Mouse): void {
    this.mouse = mouse
    if (mouse === 'held') {
      if (!this.locked()) void this.grab()
      return
    }
    this.held = noKeys()
    if (this.locked()) document.exitPointerLock()
  }

  mark(highlight: readonly Coord[]): void {
    this.highlight = highlight
    this.redraw = true
  }

  destroy(): void {
    this.sizer.disconnect()
    this.unsub()
    this.still.dispose()
    this.moving.dispose()
    this.lines.dispose()
    this.ghost.dispose()
    this.things.dispose()
    this.tiles.dispose()
    this.ground.dispose()
    this.marks.dispose()
    this.sky.dispose()
    this.looks.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }

  private locked(): boolean {
    return document.pointerLockElement === this.renderer.domElement
  }

  private async grab(): Promise<void> {
    const got = await this.renderer.domElement.requestPointerLock().then(
      () => 'taken' as const,
      (e: DOMException) => (NEVER_HELD.includes(e.name) ? 'refused' : 'later'),
    )
    if (this.mouse !== 'held') {
      if (got === 'taken') document.exitPointerLock()
      return
    }
    if (got === 'refused') this.on.onRefused()
    if (got === 'later') this.on.onFreed()
  }

  private listen(): void {
    const canvas = this.renderer.domElement
    const { signal } = this.off
    const press = (e: KeyboardEvent, down: boolean): void => {
      const k = e.key.toLowerCase()
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') this.held[k] = down
      this.held.run = e.shiftKey
      if (e.code !== 'Space') return
      this.held.jump = down
      if (!typing(e.target)) e.preventDefault()
    }
    document.addEventListener(
      'mousemove',
      e => {
        if (this.locked()) this.turn(this.look.yaw - e.movementX * MOUSE, this.look.pitch - e.movementY * MOUSE)
      },
      { signal },
    )
    document.addEventListener(
      'pointerlockchange',
      () => {
        if (!this.locked() && this.mouse === 'held') this.on.onFreed()
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerdown',
      e => {
        if (e.button !== 0) return
        if (this.locked()) {
          this.act(SCREEN_CENTRE, e.shiftKey)
          return
        }
        canvas.setPointerCapture(e.pointerId)
        this.drag = { x: e.clientX, y: e.clientY, moved: false }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      e => {
        if (this.locked()) return
        this.cursor = this.pointOf(e)
        const { drag } = this
        if (drag === 'none') return
        drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > STILL_PX
        if (!drag.moved) return
        const perPixel = (FOV * Math.PI) / 180 / this.host.clientHeight
        this.turn(this.look.yaw + e.movementX * perPixel, this.look.pitch + e.movementY * perPixel)
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerup',
      e => {
        const { drag } = this
        this.drag = 'none'
        if (drag === 'none' || drag.moved) return
        if (this.mouse === 'cursor') this.act(this.pointOf(e), e.shiftKey)
        else this.on.onTake()
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.cursor = 'away'
      },
      { signal },
    )
    canvas.addEventListener(
      'contextmenu',
      e => {
        e.preventDefault()
        this.actRight(this.locked() ? SCREEN_CENTRE : this.pointOf(e))
      },
      { signal },
    )
    canvas.addEventListener(
      'wheel',
      e => {
        e.preventDefault()
        const { world } = this
        if (!canTurn(world.seats[world.local].place)) return
        const n = this.wheel.notches(e)
        for (let i = 0; i < Math.abs(n); i++) turnPlace(world, n > 0 ? 1 : 3)
      },
      { signal, passive: false },
    )
    window.addEventListener(
      'keydown',
      e => {
        if (!typing(e.target)) press(e, true)
      },
      { signal },
    )
    window.addEventListener('keyup', e => press(e, false), { signal })
    window.addEventListener(
      'blur',
      () => {
        this.held = noKeys()
      },
      { signal },
    )
  }

  private pointOf(e: MouseEvent): ScreenPoint {
    const box = this.renderer.domElement.getBoundingClientRect()
    return { right: ((e.clientX - box.left) / box.width) * 2 - 1, up: 1 - ((e.clientY - box.top) / box.height) * 2 }
  }

  private turn(yaw: number, pitch: number): void {
    this.look.yaw = yaw % (2 * Math.PI)
    this.look.pitch = Math.max(-TILT, Math.min(TILT, pitch))
  }

  private seenAt(at: ScreenPoint): Seen | undefined {
    const { world, camera, relief } = this
    const eye = { x: this.walker.x, y: this.walker.y, up: this.eyeUp() }
    const aimed = aim(screenRay(eye, this.look, { fovDegrees: camera.fov, aspect: camera.aspect }, at), SIGHT, relief.terrain, this.standingAt)
    if (aimed.kind === 'none') return undefined
    const spot = aimed.kind === 'part' ? { x: aimed.tile.col + 0.5, y: aimed.tile.row + 0.5 } : aimed.point
    const hit = clickHit(world, spot.x, spot.y, 'off')
    if (hit === undefined) return undefined
    return { hit, tile: { col: Math.floor(spot.x), row: Math.floor(spot.y) }, prompt: world.promptHit(hit) }
  }

  private act(at: ScreenPoint, shift: boolean): void {
    const seen = this.seenAt(at)
    if (seen !== undefined) this.on.onClick(seen.hit, shift)
  }

  private actRight(at: ScreenPoint): void {
    const seen = this.seenAt(at)
    if (seen === undefined) this.world.cancelPlace()
    else this.world.rightClick(seen.tile)
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private async warm(): Promise<void> {
    const now = performance.now()
    this.movers.update(this.world, now)
    this.rebuild()
    this.stand(now, 0, Infinity)
    this.sky.update(this.world.clock.t, this.camera, this.look.yaw)
    await this.renderer.compileAsync(this.scene, this.camera)
    this.draw()
  }

  private frame(now: number, builds: number): void {
    const { world, relief, camera } = this
    const dt = (now - this.last) / 1000
    this.last = now
    this.fps = this.fps * 0.95 + 0.05 / Math.max(dt, 0.001)
    tickSound(world)
    this.movers.update(world, now)
    const gait = this.walk(now, dt)
    this.widen(gait, dt)
    if (this.stale) this.rebuild()
    this.stand(now, dt, builds)
    this.see()
    this.arm.update(world.seats[world.local], gait, this.ride !== 'none', dt)
    this.sky.update(world.clock.t, camera, this.look.yaw)
    this.marks.end(world, relief, this.sky.light, camera.position, now)
    this.draw()
  }

  private stand(now: number, dt: number, builds: number): void {
    const { world, relief, camera } = this
    this.ground.update(world, relief, this.walker.x, this.walker.y, builds)
    this.moving.begin()
    this.movers.place(world, relief, this.moving, now)
    this.marks.begin()
    this.machines.place(world, this.moving, camera.position, dt, m => this.marks.machine(world, this.machines, m, camera.position, now))
    this.moving.end()
    camera.position.set(this.walker.x, this.eyeUp(), this.walker.y)
    camera.rotation.set(this.look.pitch, this.look.yaw, 0)
  }

  private draw(): void {
    const { camera, renderer } = this
    renderer.info.reset()
    renderer.clear()
    renderer.shadowMap.needsUpdate = true
    camera.layers.set(0)
    renderer.render(this.scene, camera)
    renderer.clearDepth()
    camera.layers.set(HAND_LAYER)
    renderer.render(this.scene, camera)
  }

  private see(): void {
    const { world } = this
    const at = this.locked() ? SCREEN_CENTRE : this.cursor
    const seen = at === 'away' ? undefined : this.seenAt(at)
    const { place } = world.seats[world.local]
    const key = JSON.stringify([at === 'away', seen, place])
    if (key !== this.seen) this.on.onSeen(seen)
    if (key === this.seen && !this.redraw) return
    this.seen = key
    this.redraw = false
    const ok = seen !== undefined && seen.prompt.kind === 'place'
    this.lines.draw(this.relief, loopsOf(world, seen?.tile, place, ok, this.highlight))
    if (seen === undefined) this.ghost.clear()
    else this.ghost.show(this.relief, place, seen.tile, ok)
  }

  private eyeUp(): number {
    const { x, y } = this.walker
    return this.relief.heightAt(x, y) + EYE + this.hop.up
  }

  private widen(gait: Gait | 'none', dt: number): void {
    const { camera } = this
    const fov = gait === 'run' && !vfxReduced() ? RUN_FOV : FOV
    camera.fov += (fov - camera.fov) * Math.min(1, dt * FOV_EASE)
    camera.updateProjectionMatrix()
  }

  private walk(now: number, dt: number): Gait | 'none' {
    const { world, walker, movers } = this
    const driven = world.driverVehicle(world.local)
    if (driven !== undefined) {
      const at = movers.pose(`v${driven.id}`, now)
      if (this.ride !== 'none' && this.ride.id === driven.id) this.look.yaw += turnOf(at.heading - this.ride.heading)
      this.ride = { id: driven.id, heading: at.heading }
      walker.follow(world, at)
      this.hop.rest()
      return 'none'
    }
    this.ride = 'none'
    const want = strideOf(this.held, this.look.yaw)
    walker.send(world, want, now)
    if (this.paused) return 'none'
    walker.step(world, want, now, dt)
    this.hop.step(world, this.held.jump, dt)
    return want === 'none' ? 'none' : want.gait
  }

  private rebuild(): void {
    this.stale = false
    this.redraw = true
    const { world, relief, still } = this
    const built = buildings(world)
    const moved = relief.update(built.map(b => b.base))
    this.ground.stale(moved)
    this.tiles.update(world, relief, moved)
    still.begin()
    this.machines.rebuild(world, relief, built)
    placeStill(
      world,
      relief,
      still,
      built.filter(b => !this.machines.moves(b)),
    )
    this.things.placeDrops(world, relief, still)
    this.marks.rebuild(world, relief)
    still.end()
  }
}
