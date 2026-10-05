import { useState, type ReactNode } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { m } from '../../paraglide/messages.js'
import {
  QUAD_PRICE,
  TRACTOR_PRICE,
  TRAILER_CAP,
  TRAILER_HARVEST_PRICE,
  TRAILER_SEED_PRICE,
  TRAILER_SPRAY_PRICE,
  VEHICLE_SLOTS,
} from '../defs/items.ts'
import type { Coord } from '../sim/building.ts'
import type { TrailerId, TrailerKind, VehicleId, VehicleKind } from '../sim/ids.ts'
import { trailerUsed, type Trailer, type Vehicle } from '../sim/feature-vehicles/vehicle.ts'
import type { World } from '../sim/world.ts'
import { ITEM_TRAILER_HARVEST, ITEM_TRAILER_SEED, ITEM_TRAILER_SPRAY, ITEM_TRACTOR, QUAD } from '../view/svgs.ts'
import { CalloutHover } from './callout-hover.tsx'
import { Bar, Coin, Label, tabSelectClass, tabSelectListClass } from './frame.tsx'
import { Shell } from './store.tsx'

type Tip = { title: string; body: string; why: string | undefined }

const ROW = 'flex w-full items-center gap-3 px-3 py-2 text-left'
const ON = 'cursor-pointer bg-dirt text-house hover:bg-dirt-dark'
const PICKED = 'bg-ink text-house'
const OFF = 'cursor-default bg-ink/6 text-ink/35'

const VEHICLE_ART: { readonly [K in VehicleKind]: string } = { quad: QUAD, tractor: ITEM_TRACTOR }

const TRAILER_ART: { readonly [K in TrailerKind]: string } = {
  seed: ITEM_TRAILER_SEED,
  spray: ITEM_TRAILER_SPRAY,
  harvest: ITEM_TRAILER_HARVEST,
}

function vehicleName(k: VehicleKind): string {
  return k === 'tractor' ? m.names_vehicle_tractor() : m.names_vehicle_quad()
}

function trailerName(k: TrailerKind): string {
  if (k === 'seed') return m.vehicles_seeder()
  if (k === 'spray') return m.vehicles_sprayer()
  return m.vehicles_harvester()
}

function status(v: Vehicle): string {
  if (v.pose.kind === 'stored') return m.vehicles_stored()
  if (v.pose.driver !== 'none') return m.vehicles_driven()
  if (v.running) return m.vehicles_automated()
  return m.vehicles_deployed()
}

function outWhy(v: Vehicle): string {
  if (v.pose.kind === 'field' && v.pose.driver !== 'none') return m.vehicles_why_driven()
  if (v.running) return m.vehicles_why_automated()
  return m.vehicles_why_parked()
}

type Sale = { art: string; name: string; body: string; price: number; buy: () => void }

function sales(world: World, at: Coord): Sale[] {
  return [
    {
      art: QUAD,
      name: m.names_vehicle_quad(),
      body: m.vehicles_sale_quad({ n: VEHICLE_SLOTS }),
      price: QUAD_PRICE,
      buy: () => world.buyVehicle(at, 'quad'),
    },
    {
      art: ITEM_TRACTOR,
      name: m.names_vehicle_tractor(),
      body: m.vehicles_sale_tractor(),
      price: TRACTOR_PRICE,
      buy: () => world.buyVehicle(at, 'tractor'),
    },
    {
      art: ITEM_TRAILER_SEED,
      name: m.vehicles_seeder(),
      body: m.vehicles_sale_seeder({ n: TRAILER_CAP }),
      price: TRAILER_SEED_PRICE,
      buy: () => world.buyTrailer(at, 'seed'),
    },
    {
      art: ITEM_TRAILER_SPRAY,
      name: m.vehicles_sprayer(),
      body: m.vehicles_sale_sprayer({ n: TRAILER_CAP }),
      price: TRAILER_SPRAY_PRICE,
      buy: () => world.buyTrailer(at, 'spray'),
    },
    {
      art: ITEM_TRAILER_HARVEST,
      name: m.vehicles_harvester(),
      body: m.vehicles_sale_harvester(),
      price: TRAILER_HARVEST_PRICE,
      buy: () => world.buyTrailer(at, 'harvest'),
    },
  ]
}

function Art({ svg }: { svg: string }) {
  return <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" dangerouslySetInnerHTML={{ __html: svg }} />
}

function Row({
  state,
  onPick,
  onTip,
  children,
}: {
  state: 'on' | 'picked' | 'off'
  onPick: () => void
  onTip: (on: boolean) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-disabled={state === 'off'}
      aria-pressed={state === 'picked'}
      onClick={() => {
        if (state === 'on') onPick()
      }}
      onPointerEnter={() => onTip(true)}
      onPointerLeave={() => onTip(false)}
      className={`${ROW} ${state === 'on' ? ON : state === 'picked' ? PICKED : OFF}`}
    >
      {children}
    </button>
  )
}

export function HangarUi({
  world,
  at,
  selected,
  selectedTrailer,
  onSelect,
  onSelectTrailer,
  onClose,
}: {
  world: World
  at: Coord
  selected: VehicleId | undefined
  selectedTrailer: TrailerId | undefined
  onSelect: (id: VehicleId) => void
  onSelectTrailer: (id: TrailerId | undefined) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState('vehicles')
  const [tip, setTip] = useState<Tip | undefined>(undefined)
  const cell = world.cell(at)
  if (cell.kind !== 'hangar') return null
  const picked = world.vehicles.find(v => v.id === selected && v.pose.kind === 'stored')
  const tractor = picked?.kind === 'tractor'
  const hitched = tractor ? world.trailers.find(t => t.id === selectedTrailer && t.pose.kind === 'stored') : undefined
  const hitch = hitched === undefined ? 'none' : hitched.id
  const routes = world.done.has('unlock-dispatch') ? world.routes.filter(r => r.stops.length > 0) : []
  const driving = world.driverVehicle(world.local) !== undefined
  const deployWhy = picked === undefined ? m.vehicles_why_pick() : driving ? m.vehicles_why_driving() : undefined
  const autoWhy =
    picked === undefined ? m.vehicles_why_pick() : routes.length === 0 ? m.vehicles_why_no_route() : undefined
  const rig =
    picked === undefined
      ? m.vehicles_rig_none()
      : hitched === undefined
        ? vehicleName(picked.kind)
        : m.vehicles_rig({ vehicle: vehicleName(picked.kind), trailer: trailerName(hitched.kind) })
  const show = (t: Tip) => (on: boolean) => setTip(on ? t : undefined)
  const cost = world.refillCost()
  return (
    <Shell
      title={m.names_building_hangar()}
      onClose={onClose}
      className="w-[32rem]"
      aside={
        tip === undefined ? undefined : (
          <CalloutHover
            title={tip.title}
            description={
              <>
                {tip.body}
                {tip.why !== undefined && <span className="mt-2 block font-bold text-roof">{tip.why}</span>}
              </>
            }
          />
        )
      }
    >
      <Tabs.Root value={tab} onValueChange={setTab} className="flex flex-col gap-2">
        <Tabs.List aria-label={m.names_building_hangar()} className={`w-full ${tabSelectListClass}`}>
          <Tabs.Trigger value="vehicles" className={`flex-1 ${tabSelectClass}`}>
            {m.vehicles_tab_vehicles()}
          </Tabs.Trigger>
          <Tabs.Trigger value="buy" className={`flex-1 ${tabSelectClass}`}>
            {m.vehicles_tab_buy()}
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="vehicles" className="flex flex-col">
          <Label>{m.vehicles_vehicle_title()}</Label>
          {world.vehicles.length === 0 && <p className="text-sm text-ink/60">{m.vehicles_none()}</p>}
          <div className="flex flex-col gap-1.5">
            {world.vehicles.map(v => (
              <Row
                key={v.id}
                state={v.pose.kind !== 'stored' ? 'off' : v.id === picked?.id ? 'picked' : 'on'}
                onPick={() => onSelect(v.id)}
                onTip={show({
                  title: vehicleName(v.kind),
                  body: status(v),
                  why: v.pose.kind === 'stored' ? undefined : outWhy(v),
                })}
              >
                <Art svg={VEHICLE_ART[v.kind]} />
                <span className="min-w-0 flex-1 truncate text-base font-semibold">{vehicleName(v.kind)}</span>
                <Bar value={v.fuel} color="bg-ripe" className="h-1.5 w-20" />
                <span className="w-20 shrink-0 text-right text-sm">{status(v)}</span>
              </Row>
            ))}
          </div>
          <Label>{m.vehicles_trailer_title()}</Label>
          <div className="flex flex-col gap-1.5">
            <Row
              state={!tractor ? 'off' : hitched === undefined ? 'picked' : 'on'}
              onPick={() => onSelectTrailer(undefined)}
              onTip={show({ title: m.vehicles_no_trailer(), body: m.vehicles_tip_no_trailer(), why: tractor ? undefined : m.vehicles_why_tractor() })}
            >
              <Art svg={ITEM_TRACTOR} />
              <span className="min-w-0 flex-1 truncate text-base font-semibold">{m.vehicles_no_trailer()}</span>
            </Row>
            {world.trailers.map(t => (
              <Row
                key={t.id}
                state={!tractor || t.pose.kind !== 'stored' ? 'off' : t.id === hitched?.id ? 'picked' : 'on'}
                onPick={() => onSelectTrailer(t.id)}
                onTip={show({
                  title: trailerName(t.kind),
                  body: trailerStatus(t),
                  why: t.pose.kind !== 'stored' ? m.vehicles_why_attached() : tractor ? undefined : m.vehicles_why_tractor(),
                })}
              >
                <Art svg={TRAILER_ART[t.kind]} />
                <span className="min-w-0 flex-1 truncate text-base font-semibold">{trailerName(t.kind)}</span>
                <span className="shrink-0 text-sm tabular-nums">
                  {trailerUsed(t)}/{TRAILER_CAP}
                </span>
                <span className="w-20 shrink-0 text-right text-sm">{trailerStatus(t)}</span>
              </Row>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-ink/15 pt-3">
            {picked !== undefined && <Art svg={VEHICLE_ART[picked.kind]} />}
            {hitched !== undefined && <Art svg={TRAILER_ART[hitched.kind]} />}
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{rig}</span>
            <button
              type="button"
              aria-disabled={deployWhy !== undefined}
              onClick={() => {
                if (deployWhy === undefined && picked !== undefined) world.deploy(picked.id, at, hitch)
              }}
              onPointerEnter={() => setTip({ title: m.vehicles_deploy(), body: m.vehicles_tip_deploy(), why: deployWhy })}
              onPointerLeave={() => setTip(undefined)}
              className={`px-3 py-2 text-base font-semibold ${deployWhy === undefined ? ON : OFF}`}
            >
              {m.vehicles_deploy()}
            </button>
            <Automate
              off={autoWhy !== undefined}
              routes={routes.map(r => ({ id: r.id, name: r.name }))}
              onPick={r => {
                if (picked !== undefined) world.automate(picked.id, at, r, hitch)
              }}
              onTip={on => setTip(on ? { title: m.vehicles_automate(), body: m.vehicles_tip_automate(), why: autoWhy } : undefined)}
            />
          </div>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => world.refill(at)}
              className={`flex items-center gap-2 px-3 py-2 text-base font-semibold ${ON}`}
            >
              {m.vehicles_refill_all()}
              <Coin n={cost} />
            </button>
          </div>
        </Tabs.Content>
        <Tabs.Content value="buy" className="grid grid-cols-2 gap-1.5">
          {sales(world, at).map(s => {
            const short = world.money < s.price
            return (
              <button
                key={s.name}
                type="button"
                aria-disabled={short}
                onClick={() => {
                  if (!short) s.buy()
                }}
                onPointerEnter={() => setTip({ title: s.name, body: s.body, why: short ? m.vehicles_why_money() : undefined })}
                onPointerLeave={() => setTip(undefined)}
                className={`flex items-center gap-3 px-3 py-3 text-left ${short ? OFF : ON}`}
              >
                <Art svg={s.art} />
                <span className="min-w-0 flex-1 truncate text-base font-semibold">{s.name}</span>
                <Coin n={s.price} />
              </button>
            )
          })}
        </Tabs.Content>
      </Tabs.Root>
    </Shell>
  )
}

function trailerStatus(t: Trailer): string {
  return t.pose.kind === 'stored' ? m.vehicles_stored() : m.vehicles_attached()
}

function Automate({
  off,
  routes,
  onPick,
  onTip,
}: {
  off: boolean
  routes: { id: number; name: string }[]
  onPick: (r: number) => void
  onTip: (on: boolean) => void
}) {
  const face = (
    <span className={`flex items-center gap-1 px-3 py-2 text-base font-semibold ${off ? OFF : ON}`}>
      {m.vehicles_automate()}
      {!off && <span aria-hidden>▾</span>}
    </span>
  )
  if (off) {
    return (
      <button type="button" aria-disabled onPointerEnter={() => onTip(true)} onPointerLeave={() => onTip(false)}>
        {face}
      </button>
    )
  }
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" onPointerEnter={() => onTip(true)} onPointerLeave={() => onTip(false)}>
          {face}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={2}
          className="scroll-pane z-50 max-h-72 min-w-40 overflow-y-auto border-2 border-ink bg-parch py-1 shadow-[3px_3px_0_0_rgba(28,23,16,0.35)]"
        >
          {routes.map(r => (
            <Menu.Item
              key={r.id}
              className="cursor-pointer px-3 py-1 text-sm outline-none select-none data-[highlighted]:bg-ink data-[highlighted]:text-house"
              onSelect={() => onPick(r.id)}
            >
              {r.name}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
