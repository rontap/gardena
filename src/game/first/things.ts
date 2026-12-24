import { Color, CylinderGeometry, IcosahedronGeometry, Matrix4, MeshLambertMaterial, type BufferGeometry } from 'three'
import { PALETTE, type Token } from '../defs/shape.ts'
import type { GrownCrop } from '../sim/ids.ts'
import type { Item } from '../sim/item.ts'
import { tileVariant } from '../sim/util.ts'
import type { World } from '../sim/world.ts'
import { dropRect } from '../view/hit.ts'
import type { Crowd } from './crowd.ts'
import { ItemMeshes, type MadeItem } from './items/item-mesh.ts'
import type { Piece } from './looks.ts'
import type { Relief } from './relief.ts'

export type Thing = { piece: Piece; hand: Matrix4 }

const DROP_LIFT = 0.08
const WHITE = new Color(0xffffff)

const FRUIT: { readonly [K in GrownCrop]: Token } = {
  carrot: 'tier-3',
  potato: 'dirt',
  wheat: 'ripe',
  tomato: 'fruit-red',
  raspberry: 'blush',
  grape: 'grape',
  vanilla: 'dirt-dark',
  chilli: 'roof',
  'sugar-cane': 'leaf',
  soybean: 'grass',
  lavender: 'grape',
  coffee: 'roof',
  apple: 'fruit-red',
  apricot: 'ripe',
  olive: 'grass-dark',
  cherry: 'roof',
}

type Plain = { form: 'jar' | 'lump'; color: Token }

const jar = (color: Token): Plain => ({ form: 'jar', color })
const lump = (color: Token): Plain => ({ form: 'lump', color })

function plainOf(item: Item): Plain {
  switch (item.kind) {
    case 'container':
      return jar(item.liters > 0 ? 'water' : 'steel')
    case 'fruit':
      return lump(FRUIT[item.crop])
    case 'jam':
      return jar(FRUIT[item.crop])
    case 'honey':
    case 'oil':
      return jar('ripe')
    case 'spirit':
      return jar('wall-lit')
    case 'cask':
      return jar('grape')
    case 'extract':
    case 'weed-spray':
      return jar('leaf')
    case 'vanilla-extract':
    case 'truffle-extract':
    case 'soy-sauce':
    case 'roasted-coffee':
      return jar('dirt-dark')
    case 'flakes':
      return jar('roof')
    case 'egg':
    case 'bones':
      return lump('wall-lit')
    case 'fly-agaric':
      return lump('fruit-red')
    case 'ash':
      return lump('cobble-dark')
    case 'treasure':
      return lump('ripe')
    case 'tree-seed':
      return lump('dirt')
    default:
      return lump('dirt-dark')
  }
}

const GEOMETRY: { readonly [K in Plain['form']]: () => BufferGeometry } = {
  jar: () => new CylinderGeometry(0.11, 0.09, 0.22, 12).translate(0, 0.11, 0),
  lump: () => new IcosahedronGeometry(0.11, 1).translate(0, 0.1, 0),
}

const IN_HAND = new Matrix4().makeTranslation(0.34, -0.28, -0.62)

export class Things {
  private readonly meshes = new ItemMeshes()
  private readonly made = new Map<MadeItem, Thing>()
  private readonly plain = new Map<string, Thing>()

  of(item: Item): Thing {
    const mesh = this.meshes.of(item)
    if (mesh.kind === 'unmade') return this.plainThing(plainOf(item))
    const known = this.made.get(mesh)
    if (known !== undefined) return known
    const { geometry, material, ground, hand } = mesh
    const thing = { piece: { id: `item-${this.made.size}`, geometry, material, local: ground, color: WHITE, casts: true }, hand }
    this.made.set(mesh, thing)
    return thing
  }

  placeDrops(world: World, relief: Relief, crowd: Crowd): void {
    const stacked = new Map<string, number>()
    world.drops.forEach(({ at, item }) => {
      const key = `${at.col},${at.row}`
      const n = stacked.has(key) ? stacked.get(key)! : 0
      stacked.set(key, n + 1)
      const spot = dropRect(at, n)
      const x = spot.x + spot.w / 2
      const y = spot.y + spot.h / 2
      crowd.putPieces([this.of(item).piece], x, relief.heightAt(x, y) + DROP_LIFT, y, (tileVariant(at.col, at.row, 16, n) * Math.PI) / 8)
    })
  }

  dispose(): void {
    this.meshes.dispose()
    this.plain.forEach(({ piece }) => {
      piece.geometry.dispose()
      piece.material.dispose()
    })
  }

  private plainThing({ form, color }: Plain): Thing {
    const id = `${form}-${color}`
    const known = this.plain.get(id)
    if (known !== undefined) return known
    const material = new MeshLambertMaterial({ color: PALETTE[color] })
    const thing = { piece: { id, geometry: GEOMETRY[form](), material, local: new Matrix4(), color: WHITE, casts: true }, hand: IN_HAND }
    this.plain.set(id, thing)
    return thing
  }
}
