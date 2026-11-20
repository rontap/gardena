import type { Anim, Doing, Spot } from '../sim/animal.ts'
import { turn, type Facing, type Head, type Pose } from './chicken-art.ts'

const STEP = 4
const RUN_STEP = 7
const HOLD = 2
const PECK = 0.45
const WALK_LEGS = ['a', 'stand', 'b', 'stand'] as const
const SCRATCH = ['scratch-a', 'scratch-b'] as const

const up = (facing: Facing, dx: number, dy: number): Head => ({ kind: 'up', facing, dx, dy })

export const standPose = (facing: Facing): Pose => ({ facing, head: up(facing, 0, 0), legs: 'stand', wing: 'fold', lift: 0 })

const peckHead = (facing: Facing, p: number): Head =>
  p < 0.07 ? { kind: 'peck', depth: 'mid' } : p < 0.2 ? { kind: 'peck', depth: 'down' } : p < 0.27 ? { kind: 'peck', depth: 'mid' } : up(facing, 0, 0)

const lookAt = (facing: Facing, t: number, side: number): Facing =>
  t < 0.5 ? turn(facing, side) : t < 0.7 ? facing : t < 1.3 ? turn(facing, -2 * side) : facing

export function walkPose(facing: Facing, dir: Spot, stride: number, run: boolean, hold: boolean): Pose {
  const step = run ? RUN_STEP : STEP
  const phase = Math.floor((stride % (step * 2)) / (step / 2))
  const k = (hold ? HOLD - (2 * HOLD * (stride % step)) / step : 0) + (run ? 1 : 0)
  return {
    facing,
    head: up(facing, Math.round(dir.x * k), Math.round(dir.y * k)),
    legs: WALK_LEGS[phase],
    wing: run ? 'half' : 'fold',
    lift: phase % 2 === 1 ? -1 : 0,
  }
}

export function animPose(anim: Anim, facing: Facing, t: number, side: number): Pose {
  const base = standPose(facing)
  switch (anim) {
    case 'peck':
      return { ...base, head: peckHead(facing, t % PECK) }
    case 'eat':
      return { ...base, head: Math.floor(t / PECK) % 5 === 4 ? up(facing, 0, -1) : peckHead(facing, t % PECK) }
    case 'scratch':
      if (t < 0.5) return { ...base, legs: SCRATCH[Math.floor(t / 0.125) % 2], head: up(facing, 0, 1) }
      return t < 0.65 ? base : { ...base, head: peckHead(facing, (t - 0.65) % PECK) }
    case 'look':
      return { ...base, head: up(lookAt(facing, t, side), 0, -1) }
    case 'preen':
      return { ...base, head: { kind: 'preen', wiggle: Math.floor(t / 0.22) % 2 } }
    case 'sit':
      return { ...base, legs: 'tuck', head: up(facing, 0, t > 1.2 ? 1 : 0) }
    case 'flap':
      return t < 0.56 ? { ...base, lift: -1, wing: Math.floor(t / 0.08) % 2 === 0 ? 'up' : 'down', head: up(facing, 0, -1) } : base
  }
}

export function doingPose(doing: Doing, facing: Facing, dir: Spot, stride: number): Pose {
  if (doing.kind === 'walk') return walkPose(facing, dir, stride, doing.run, true)
  if (doing.kind === 'play') return animPose(doing.anim, facing, doing.t, doing.side)
  return standPose(facing)
}
