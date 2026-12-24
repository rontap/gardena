import { Color, Group, Mesh } from 'three'
import { PALETTE, type ShapeKey } from '../defs/shape.ts'
import { skuBase, type Coord } from '../sim/building.ts'
import { SORTER, standOn } from '../sim/stand.ts'
import type { Place } from '../sim/world.ts'
import { QUARTER } from './axes.ts'
import type { Looks, Matte } from './looks.ts'
import type { Relief } from './relief.ts'

const SHEER = 0.65
const REFUSED = new Color(PALETTE['fruit-red'])
const REDDEN = 0.75

const GHOST: { readonly [K in string]?: readonly ShapeKey[] } = {
  'buy-chest': ['prop-chest:main'],
  'buy-freezer': ['prop-freezer:main'],
  'buy-freezer-large': ['prop-freezer:main'],
  'buy-beehive': ['prop-beehive:main'],
  'buy-grinder': ['prop-grinder:main'],
  'buy-compost-box': ['prop-compost-box:main'],
  'buy-jam': ['prop-jam:main'],
  'buy-barrel': ['prop-barrel:main'],
  'buy-tap': ['prop-tap:body', 'prop-tap:lever'],
  'buy-well': ['prop-well:main'],
  'buy-refuel': ['prop-refuel:off'],
  'buy-pumpjack': ['prop-pump:body', 'prop-pump:arm'],
  'buy-still': ['prop-still:main'],
  'buy-research-station': ['prop-research-station:off'],
  'buy-furnace': ['prop-furnace:off'],
  'buy-mill': ['prop-mill:body', 'prop-mill:sails'],
  'buy-infuser': ['prop-infuser:off'],
  'buy-necronomicon': ['prop-necronomicon:off'],
  'buy-hangar': ['prop-hangar:main'],
  'buy-chicken-coop': ['prop-chicken-coop:main'],
  'buy-silo-seed': ['prop-silo-seed:main'],
  'buy-silo-spray': ['prop-silo-spray:main'],
  'buy-silo-produce': ['prop-silo-produce:main'],
  'buy-warehouse': ['prop-produce-warehouse:main'],
  'buy-lever': ['prop-lever:off'],
  'buy-button': ['prop-button:off'],
  'buy-lamp': ['prop-lamp:off'],
  'buy-logic': ['prop-logic:or'],
  'buy-not': ['prop-not:main'],
  'buy-pulser': ['prop-pulser:off'],
  'buy-counter': ['prop-counter:s0'],
  'buy-sensor-water': ['prop-sensor-water:blue'],
  'buy-sensor-fert': ['prop-sensor-fert:ok'],
  'buy-sensor-harvest': ['prop-sensor-harvest:off'],
  'buy-sensor-day': ['prop-sensor-day:off'],
  'buy-sensor-variety': ['prop-sensor-variety:off'],
  'buy-sensor-weather': ['prop-sensor-weather:off'],
  'buy-water-system': ['prop-water-system:off'],
  'buy-vehicle-detector': ['prop-vehicle-detector:off'],
  'buy-traffic-light': ['prop-traffic-light:off'],
  'buy-dispatch': ['prop-dispatch:off'],
}

export class Ghost {
  private readonly root = new Group()
  private readonly field: Group
  private readonly looks: Looks

  constructor(field: Group, looks: Looks) {
    this.field = field
    this.looks = looks
    field.add(this.root)
  }

  show(relief: Relief, place: Place, at: Coord, ok: boolean): void {
    this.clear()
    if (place.kind !== 'sku') return
    const facing = place.id === 'buy-sorter' ? place.facing : undefined
    const base = skuBase(place.id, at, facing)
    const keys = facing === undefined ? GHOST[place.id] : [SORTER[facing]]
    if (base === undefined || keys === undefined) return
    const { origin, turn } = standOn(base, keys, 'turn' in place ? place.turn : 0)
    this.root.position.set(origin.x, relief.heightAt(base.col + base.w / 2, base.row + base.h / 2), origin.y)
    this.root.rotation.y = -turn * QUARTER
    keys
      .flatMap(key => this.looks.of.get(key)!.pieces)
      .forEach(piece => {
        const material = piece.material.clone()
        material.transparent = true
        material.opacity = SHEER
        material.color.multiply(piece.color)
        if (!ok) material.color.lerp(REFUSED, REDDEN)
        const mesh = new Mesh(piece.geometry, material)
        mesh.matrixAutoUpdate = false
        mesh.matrix.copy(piece.local)
        this.root.add(mesh)
      })
  }

  clear(): void {
    this.root.children.forEach(o => ((o as Mesh).material as Matte).dispose())
    this.root.clear()
  }

  dispose(): void {
    this.clear()
    this.field.remove(this.root)
  }
}
