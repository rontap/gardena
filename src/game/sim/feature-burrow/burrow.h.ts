import type { Item } from '../item.ts'

export type BurrowFind = Item | { kind: 'permit' } | { kind: 'skill-point'; n: number } | { kind: 'token'; n: number }
