import { expect, test } from 'vitest'
import { m } from '../../paraglide/messages.js'
import { bare } from './plot.ts'
import { makeShovel } from './item.ts'
import { TOO_FAR } from './prompt.ts'
import { World } from './world.ts'

test('in 3D the hover line names the distance for a tile that could be dug from nearer, and nothing to do for one that has no job', () => {
  const w = new World(1)
  for (let col = 6; col < 18; col++) w.setCell({ col, row: 18 }, bare('soft', 0))
  w.setView('first')
  const { actor } = w.seats[0]
  actor.x = 8.5
  actor.y = 18.5
  w.seats[0].hand = { kind: 'hold', item: makeShovel('shovel') }
  const far = { col: 14, row: 18 }
  expect(w.prompt(far)).toEqual({ kind: 'blocked', text: TOO_FAR })
  w.seats[0].hand = { kind: 'empty' }
  expect(w.prompt(far)).toEqual({ kind: 'blocked', text: m.prompt_nothing_here() })
})
