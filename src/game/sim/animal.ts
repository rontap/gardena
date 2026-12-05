import { HAPPY_START } from '../defs/crops.ts'
import type { AnimalKind } from '../defs/animals.ts'

export type Bearing = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export const BEARINGS: readonly Bearing[] = [0, 1, 2, 3, 4, 5, 6, 7]

export type Anim = 'peck' | 'eat' | 'scratch' | 'look' | 'preen' | 'sit' | 'flap'

export type Doing = { kind: 'stand' } | { kind: 'walk'; run: boolean } | { kind: 'play'; anim: Anim; t: number; side: number }

export type Spot = { x: number; y: number }

export type Goal =
  | { kind: 'wander' }
  | { kind: 'graze'; tile: string }
  | { kind: 'come' }
  | { kind: 'drink' }
  | { kind: 'feed' }
  | { kind: 'lay' }
  | { kind: 'home' }

export type Step =
  | { kind: 'walk'; path: Spot[]; run: boolean }
  | { kind: 'face'; to: Spot }
  | { kind: 'play'; anim: Anim; t: number; dur: number; side: number }
  | { kind: 'enter' }
  | { kind: 'stay'; left: number }
  | { kind: 'exit' }

export class Animal {
  readonly kind: AnimalKind
  readonly name: number
  readonly life: number
  named = false
  age = 0
  happy = HAPPY_START
  water = 1
  food = 1
  lay = 0
  x: number
  y: number
  inside = true
  bearing: Bearing = 2
  want: Bearing = 2
  turning = 0
  stride = 0
  dir: Spot = { x: 0, y: 1 }
  doing: Doing = { kind: 'stand' }
  goal: Goal = { kind: 'wander' }
  dest: Spot
  steps: Step[] = []

  constructor(kind: AnimalKind, name: number, life: number, at: Spot) {
    this.kind = kind
    this.name = name
    this.life = life
    this.x = at.x
    this.y = at.y
    this.dest = at
  }

  get at(): Spot {
    return { x: this.x, y: this.y }
  }

  forget(): void {
    this.steps = []
    this.goal = { kind: 'wander' }
    this.doing = { kind: 'stand' }
    this.dest = this.at
    this.want = this.bearing
    this.turning = 0
  }
}
