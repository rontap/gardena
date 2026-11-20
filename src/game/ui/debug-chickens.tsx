import { useEffect, useRef, useState } from 'react'
import { Container, Sprite, Texture, type Application } from 'pixi.js'
import { groundLook } from '../sim/noise.ts'
import { Rng } from '../sim/rng.ts'
import { createApp, destroyApp, SpritePool } from '../view/app.ts'
import { atlasReady, atlasTex, fenceFit, HAT } from '../view/atlas.ts'
import { TILE } from '../view/camera.ts'
import { paintMeadow, type MeadowTile } from '../view/meadow.ts'
import { RING, UNITS } from '../view/paint.ts'
import { chickenCanvas, FACINGS, GX, GY, SIZE, type Facing, type Feathers, type Pose } from '../view/chicken-art.ts'
import { animPose, standPose, walkPose } from '../view/chicken-pose.ts'
import { PX, RUN_SPEED, TIMES, unit, WALK_SPEED, Yard, type Anim, type Rules, type Vec } from './debug-chickens-sim.ts'
import { Btn, Chrome } from './frame.tsx'

type Opts = { zoom: number; feathers: Feathers; speed: number; count: number; rules: Rules }

const MEADOW = 16
const BOX = { col0: 3, row0: 4, col1: 13, row1: 12 }
const ROCKS: ReadonlySet<string> = new Set(['9,7'])
const START: Vec = { x: 8, y: 13.6 }
const CENTER: Vec = { x: 8, y: 8.6 }
const CELL = SIZE * 3
const LOOP = 0.6
const GRASS = '#4a7c3f'
const GRASS_DARK = '#3a6232'
const TUFTS = ['tuft-0', 'tuft-1', 'tuft-2', 'tuft-3', 'tuft-4', 'tuft-5'] as const

const COLUMNS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
const ANIMS: readonly (readonly [Anim, string])[] = [
  ['peck', 'Peck'],
  ['eat', 'Eat'],
  ['scratch', 'Scratch'],
  ['look', 'Look around'],
  ['preen', 'Preen'],
  ['sit', 'Sit'],
  ['flap', 'Flap'],
]
const ROWS: readonly { label: string; pose: (f: Facing, t: number, hold: boolean) => Pose }[] = [
  { label: 'Stand', pose: f => standPose(f) },
  { label: 'Walk', pose: (f, t, hold) => walkPose(f, unit(f), t * WALK_SPEED * PX, false, hold) },
  { label: 'Run', pose: (f, t, hold) => walkPose(f, unit(f), t * RUN_SPEED * PX, true, hold) },
  ...ANIMS.map(([a, label]) => ({ label, pose: (f: Facing, t: number) => animPose(a, f, t % (TIMES[a][1] + LOOP), 1) })),
]

const TOGGLES: readonly (readonly [keyof Rules, string])[] = [
  ['feed', 'Gardener holds Feed'],
  ['hold', 'Head stays still while walking'],
  ['turn', 'Turn through the views between'],
  ['round', 'Round to drawing pixels'],
  ['flock', 'Keep near each other'],
]

const onRing = (col: number, row: number): boolean =>
  col >= BOX.col0 - 1 &&
  col <= BOX.col1 &&
  row >= BOX.row0 - 1 &&
  row <= BOX.row1 &&
  (col === BOX.col0 - 1 || col === BOX.col1 || row === BOX.row0 - 1 || row === BOX.row1)

class Scene {
  private readonly app: Application
  private readonly yard: Yard
  private readonly opts: { readonly current: Opts }
  private readonly sheet: CanvasRenderingContext2D
  private readonly world = new Container()
  private readonly tufts: SpritePool
  private readonly actors: SpritePool
  private readonly textures = new Map<HTMLCanvasElement, Texture>()
  private t = 0

  constructor(app: Application, opts: { readonly current: Opts }, sheet: HTMLCanvasElement) {
    this.app = app
    this.yard = new Yard(BOX, ROCKS, START)
    this.opts = opts
    this.sheet = sheet.getContext('2d') as CanvasRenderingContext2D
    const ground = new Container()
    const tufts = new Container()
    const actors = new Container()
    this.world.addChild(ground, tufts, actors)
    app.stage.addChild(this.world)
    this.tufts = new SpritePool(tufts)
    this.actors = new SpritePool(actors)
    const tiles = Array.from({ length: (MEADOW + 2 * RING) ** 2 }, (): MeadowTile => ({ hard: groundLook(0), pond: false, paving: 'none', alpha: 1 }))
    const meadow = new Sprite(paintMeadow(new Rng(7).stream('meadow'), 0, 0, MEADOW, tiles))
    meadow.scale.set(TILE / UNITS)
    ground.addChild(meadow)
    for (let row = 0; row < MEADOW; row++)
      for (let col = 0; col < MEADOW; col++) {
        if (!onRing(col, row)) continue
        const fit = fenceFit(onRing(col, row - 1), onRing(col + 1, row), onRing(col, row + 1), onRing(col - 1, row))
        const s = new Sprite(atlasTex(fit.key))
        s.anchor.set(0.5)
        s.position.set(col * TILE + TILE / 2, row * TILE + TILE / 2)
        s.rotation = (fit.rot * Math.PI) / 180
        ground.addChild(s)
      }
    ROCKS.forEach(k => {
      const [col, row] = k.split(',').map(Number)
      const s = new Sprite(atlasTex('rock'))
      s.position.set(col * TILE, row * TILE)
      ground.addChild(s)
    })
    app.canvas.addEventListener('pointerdown', e => this.click(e))
    app.ticker.add(tk => this.frame(tk.deltaMS / 1000))
  }

  destroy(): void {
    destroyApp(this.app)
  }

  private texture(c: HTMLCanvasElement): Texture {
    const known = this.textures.get(c)
    if (known !== undefined) return known
    const made = Texture.from(c)
    made.source.scaleMode = 'nearest'
    this.textures.set(c, made)
    return made
  }

  private click(e: PointerEvent): void {
    const r = this.app.canvas.getBoundingClientRect()
    const z = this.opts.current.zoom * TILE
    this.yard.gardener.to = { x: (e.clientX - r.left - this.world.x) / z, y: (e.clientY - r.top - this.world.y) / z }
  }

  private frame(dt: number): void {
    const o = this.opts.current
    const step = Math.min(dt, 0.05) * o.speed
    this.t += step
    this.yard.fit(o.count)
    this.yard.tick(step, o.rules)
    this.world.scale.set(o.zoom)
    this.world.position.set(
      Math.round(this.app.screen.width / 2 - CENTER.x * TILE * o.zoom),
      Math.round(this.app.screen.height / 2 - CENTER.y * TILE * o.zoom),
    )
    this.tufts.begin()
    this.yard.grass.forEach((variant, k) => {
      const [col, row] = k.split(',').map(Number)
      this.tufts.take(atlasTex(TUFTS[variant])).position.set(col * TILE, row * TILE)
    })
    this.tufts.end()
    const g = this.yard.gardener.pos
    const draws = [
      { y: g.y + 0.42, draw: () => this.gardener(g) },
      ...this.yard.chickens.map(c => ({ y: c.pos.y, draw: () => this.chicken(c.pos, c.shown, o) })),
    ]
    this.actors.begin()
    draws.sort((a, b) => a.y - b.y).forEach(d => d.draw())
    this.actors.end()
    this.drawSheet(o)
  }

  private gardener(p: Vec): void {
    this.actors.take(atlasTex('actor-body')).position.set((p.x - 0.5) * TILE, (p.y - 0.5) * TILE)
    const hat = this.actors.take(atlasTex('actor-hat'))
    hat.position.set((p.x - 0.5) * TILE, (p.y - 0.5) * TILE)
    hat.tint = HAT[0]
  }

  private chicken(pos: Vec, pose: Pose, o: Opts): void {
    const x = o.rules.round ? Math.round(pos.x * PX) : pos.x * PX
    const y = o.rules.round ? Math.round(pos.y * PX) : pos.y * PX
    const s = this.actors.take(this.texture(chickenCanvas(pose, o.feathers)))
    s.scale.set(TILE / PX)
    s.position.set(((x - GX) * TILE) / PX, ((y - GY) * TILE) / PX)
  }

  private drawSheet(o: Opts): void {
    const ctx = this.sheet
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = GRASS_DARK
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ROWS.forEach((row, j) =>
      FACINGS.forEach((f, i) => {
        ctx.fillStyle = GRASS
        ctx.fillRect(i * CELL + 1, j * CELL + 1, CELL - 2, CELL - 2)
        ctx.drawImage(chickenCanvas(row.pose(f, this.t, o.rules.hold), o.feathers), i * CELL, j * CELL, CELL, CELL)
      }),
    )
  }
}

function Choice<T>({ label, value, options, set }: { label: string; value: T; options: readonly (readonly [T, string])[]; set: (v: T) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-sm text-ink/60">{label}</span>
      {options.map(([v, text]) => (
        <Btn key={text} selected={v === value} onClick={() => set(v)} className="text-xs">
          {text}
        </Btn>
      ))}
    </div>
  )
}

export function DebugChickens() {
  const host = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(2)
  const [feathers, setFeathers] = useState<Feathers>('white')
  const [speed, setSpeed] = useState(1)
  const [count, setCount] = useState(6)
  const [rules, setRules] = useState<Rules>({ hold: true, turn: true, round: true, flock: true, feed: false })
  const opts = useRef<Opts>({ zoom, feathers, speed, count, rules })

  useEffect(() => {
    opts.current = { zoom, feathers, speed, count, rules }
  }, [zoom, feathers, speed, count, rules])

  useEffect(() => {
    const el = host.current!
    const canvas = sheet.current!
    let gone = false
    let scene: Scene | undefined
    void Promise.all([createApp(el), atlasReady()]).then(([app]) => {
      if (gone) destroyApp(app)
      else scene = new Scene(app, opts, canvas)
    })
    return () => {
      gone = true
      if (scene !== undefined) scene.destroy()
    }
  }, [])

  return (
    <div className="h-full overflow-y-auto scroll-pane bg-ink p-4">
      <div className="relative mx-auto w-full max-w-[72rem]">
        <Chrome className="relative px-4 py-3">
          <div className="relative z-20 flex flex-col gap-3">
            <div className="font-display text-lg">Chickens</div>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <Choice
                label="Zoom"
                value={zoom}
                options={[
                  [1, '1'],
                  [2, '2'],
                  [3, '3'],
                ]}
                set={setZoom}
              />
              <Choice
                label="Feathers"
                value={feathers}
                options={[
                  ['white', 'White'],
                  ['brown', 'Brown'],
                ]}
                set={setFeathers}
              />
              <Choice
                label="Time"
                value={speed}
                options={[
                  [0.25, '0.25×'],
                  [0.5, '0.5×'],
                  [1, '1×'],
                ]}
                set={setSpeed}
              />
              <div className="flex items-center gap-2">
                <span className="w-20 text-sm text-ink/60">Chickens</span>
                <Btn onClick={() => setCount(n => Math.max(1, n - 1))} className="text-xs">
                  −
                </Btn>
                <span className="w-6 text-center text-sm tabular-nums">{count}</span>
                <Btn onClick={() => setCount(n => Math.min(10, n + 1))} className="text-xs">
                  +
                </Btn>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {TOGGLES.map(([k, text]) => (
                <Btn key={k} selected={rules[k]} onClick={() => setRules(r => ({ ...r, [k]: !r[k] }))} className="text-xs">
                  {text}
                </Btn>
              ))}
            </div>
            <div className="text-sm text-ink/60">Click the map: the gardener walks there.</div>
            <div ref={host} className="h-[36rem] w-full" />
            <div className="flex gap-2">
              <div className="flex flex-col pt-6">
                {ROWS.map(r => (
                  <div key={r.label} className="flex items-center justify-end pr-2 text-sm" style={{ height: CELL }}>
                    {r.label}
                  </div>
                ))}
              </div>
              <div className="flex flex-col">
                <div className="flex h-6">
                  {COLUMNS.map(c => (
                    <div key={c} className="text-center text-sm" style={{ width: CELL }}>
                      {c}
                    </div>
                  ))}
                </div>
                <canvas ref={sheet} width={CELL * COLUMNS.length} height={CELL * ROWS.length} />
              </div>
            </div>
          </div>
        </Chrome>
      </div>
    </div>
  )
}
