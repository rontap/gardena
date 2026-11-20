import { useEffect, useState } from 'react'
import { m } from '../../../paraglide/messages.js'
import { ANIMALS } from '../../defs/animals.ts'
import type { Coord } from '../../sim/building.ts'
import { recommended } from '../../sim/feature-animals/animals.ts'
import { ANIMAL_NAME, animalName, houseCount } from '../../sim/feature-animals/names.ts'
import type { World } from '../../sim/world.ts'
import { Bar, Btn, Coin } from '../frame.tsx'
import { AnimalRows } from '../status.tsx'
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
        <div className="flex flex-col gap-2 overflow-y-auto">
          {cell.animals.map(a => (
            <div key={a.name} className="space-y-2.5 bg-dirt/25 px-3 py-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-ink">{animalName(a)}</span>
                <span className="tabular-nums text-ink/60">{m.hud_animal_days({ d: a.age, life: row.lifeDays })}</span>
              </div>
              <AnimalRows animal={a} />
            </div>
          ))}
        </div>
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
