import { Fragment, useEffect, useState } from 'react'
import { m } from '../../../paraglide/messages.js'
import { ANIMALS } from '../../defs/animals.ts'
import type { Coord } from '../../sim/building.ts'
import { recommended } from '../../sim/feature-animals/animals.ts'
import { ANIMAL_NAME, animalName, houseCount } from '../../sim/feature-animals/names.ts'
import type { World } from '../../sim/world.ts'
import { Bar, Btn, Coin } from '../frame.tsx'
import { animalStats, SegmentBar } from '../status.tsx'
import { Shell } from '../store.tsx'

function useFrame(): void {
  const [, bump] = useState(0)
  useEffect(() => {
    let raf = 0
    const step = () => {
      bump(n => n + 1)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])
}

function StoreRow({ label, value, text }: { label: string; value: number; text: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-16 shrink-0 font-semibold text-ink/70">{label}</span>
      <Bar value={value} color="bg-water" track="bg-ink/20" className="h-3 flex-1" />
      <span className="w-14 shrink-0 text-right tabular-nums">{text}</span>
    </div>
  )
}

export function HouseUi({ world, at, onClose }: { world: World; at: Coord; onClose: () => void }) {
  useFrame()
  const cell = world.cell(at)
  if (cell.kind !== 'chicken-coop') return null
  const row = ANIMALS[cell.animal]
  const names = ANIMAL_NAME[cell.animal]
  const full = cell.animals.length >= row.houseCap
  const short = world.money < row.price
  const why = full ? m.hud_house_full({ name: names.house() }) : short ? m.prompt_cannot_afford() : undefined
  return (
    <Shell title={names.house()} onClose={onClose} className="w-[34rem] min-w-[24rem] max-w-[92vw]">
      <div className="flex max-h-[76vh] flex-col gap-3">
        <StoreRow label={m.hud_feed()} value={cell.feed / row.feedStore} text={`${Math.floor((cell.feed / row.feedStore) * 100)}%`} />
        <StoreRow label={m.hud_water()} value={cell.water / row.waterStore} text={`${Math.visualRound(cell.water)}L`} />
        <div className="flex items-center justify-between text-sm text-ink">
          <span className="font-semibold">{houseCount(cell)}</span>
          <span className="text-ink/70">{m.hud_animals_recommended({ n: recommended(world, cell) })}</span>
        </div>
        {cell.animals.length > 0 && (
          <div className="grid grid-cols-[auto_auto_1fr_1fr_1fr] items-center gap-x-3 gap-y-3 overflow-y-auto bg-dirt/25 px-3 py-2.5 text-sm">
            <span className="col-span-2" />
            {animalStats(cell.animals[0]).map(s => (
              <span key={s.label} className="text-xs font-semibold text-ink/60">
                {s.label}
              </span>
            ))}
            {cell.animals.map(a => (
              <Fragment key={a.name}>
                <span className="font-semibold text-ink">{animalName(a)}</span>
                <span className="tabular-nums text-ink/60">{m.hud_animal_days({ d: a.age, life: a.life })}</span>
                {animalStats(a).map(s => (
                  <SegmentBar key={s.label} value={s.value} segments={s.segments} slim />
                ))}
              </Fragment>
            ))}
          </div>
        )}
        <Btn disabled={why !== undefined} onClick={() => world.buyAnimal(at)} className="flex items-center justify-center gap-2">
          {why === undefined ? (
            <>
              <span>{m.hud_buy_animal({ animal: names.one() })}</span>
              <Coin n={row.price} />
            </>
          ) : (
            <span>{why}</span>
          )}
        </Btn>
      </div>
    </Shell>
  )
}
