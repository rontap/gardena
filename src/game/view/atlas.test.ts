import { expect, test } from 'vitest'
import { atlasVb, faceKey, treeAtlasStage } from './atlas.ts'
import { faceInfused, graftSpecies, itemInner, jamArt, OVERLAY_INFUSED, ripeGroup, spiritArt, varietyGroup } from './svgs.ts'
import { CONCEPT_IDS } from '../ui/feature-almanac/almanac.tsx'
import { catalogEntries } from '../defs/catalog.ts'
import { namedOptions } from '../defs/varieties.ts'
import { PLANT_CROPS, CASK_IDS, JAM_CROPS, SPIRIT_KINDS, TREE_IDS, type GrownCrop } from '../sim/ids.ts'

const ASSETS = import.meta.glob('../../assets/**/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

test('view.edge — dirt-edge / dirt-inset pad to 32; dirt-0 stays 24', () => {
  expect(atlasVb('dirt-edge')).toEqual({ w: 32, h: 32 })
  expect(atlasVb('dirt-inset')).toEqual({ w: 32, h: 32 })
  expect(atlasVb('dirt-0')).toEqual({ w: 24, h: 24 })
})

test("view.variety — Plant ripe, fruit, cask, tree ripe, and graft faces select Plain or Named as their `<g id>` group: `base` / `named`, `ripe` / `ripe-named`. Unripe trees carry no Variety. HUD chrome uses the same selector in `svgs.ts`.", () => {
  expect(varietyGroup(false)).toBe('base')
  expect(varietyGroup(true)).toBe('named')
  expect(ripeGroup(false)).toBe('ripe')
  expect(ripeGroup(true)).toBe('ripe-named')
  expect(treeAtlasStage('unripe', true)).toBe('unripe')
  expect(treeAtlasStage('ripe', true)).toBe('ripe-named')
  expect(treeAtlasStage('ripe', false)).toBe('ripe')
})

test('view.named-face — `jamArt` and `spiritArt` are the only statement of which face a named product draws. A Named Variety that renames a jar or a bottle draws its own file; every other jar or bottle falls back to the crop face. Every face they can name has a file.', () => {
  expect(jamArt('raspberry', true)).toBe('jam-black-raspberry')
  expect(jamArt('tomato', true)).toBe('passata')
  expect(jamArt('tomato', false)).toBe('ketchup')
  expect(jamArt('apricot', true)).toBe('jam-apricot')
  expect(spiritArt('brandy', true)).toBe('spirit-palinka')
  expect(spiritArt('brandy', false)).toBe('spirit-brandy')
  SPIRIT_KINDS.forEach(k => expect(spiritArt(k, false)).toBe(`spirit-${k}`))
  const files = [
    ...JAM_CROPS.flatMap(crop => namedOptions(crop).map(n => jamArt(crop, n))),
    ...SPIRIT_KINDS.flatMap(k => [false, true].map(n => spiritArt(k, n))),
  ]
  files.forEach(id => expect(ASSETS[`../../assets/items/item-${id}.svg`]).toBeDefined())
})

function groupIds(file: string): string[] {
  return [...ASSETS[`../../assets/${file}`].matchAll(/<g id="([^"]+)"/g)].map(mm => mm[1])
}

test('view.groups — every `<g id>` the atlas asks for exists in the file it reads, and the file carries no group the atlas never asks for. Missing group is a permanent atlas boot failure; a spare one is art nobody can reach.', () => {
  for (const crop of [...PLANT_CROPS, ...TREE_IDS] as GrownCrop[]) {
    expect(groupIds(`fruits/fruit-${crop}.svg`)).toEqual(namedOptions(crop).map(varietyGroup))
  }
  for (const crop of PLANT_CROPS) {
    expect(groupIds(`crops/crop-${crop}.svg`)).toEqual(['sprout', 'grow', ...namedOptions(crop).map(ripeGroup), 'dead'])
  }
  for (const tree of TREE_IDS) {
    expect(groupIds(`props/prop-${tree}-tree.svg`)).toEqual([
      'trunk',
      'grow',
      'unripe',
      ...namedOptions(tree).map(n => treeAtlasStage('ripe', n)),
    ])
    const served = ([...PLANT_CROPS, ...TREE_IDS] as GrownCrop[]).filter(c => graftSpecies(c) === tree)
    const want = (['base', 'named'] as const).filter(g => served.some(c => namedOptions(c).map(varietyGroup).includes(g)))
    expect(groupIds(`items/item-graft-${tree}.svg`)).toEqual(want)
  }
  for (const cask of CASK_IDS) expect(groupIds(`items/item-${cask}.svg`)).toEqual(['base', 'named'])
  expect(groupIds('props/prop-burrow.svg')).toEqual([])
  expect(groupIds('items/item-treasure.svg')).toEqual([])
  expect(groupIds('props/prop-logic.svg')).toEqual(['or', 'and'])
  expect(groupIds('items/item-logic.svg')).toEqual(['or', 'and'])
  expect(groupIds('props/prop-sensor-variety.svg')).toEqual(['off', 'on'])
  expect(groupIds('items/item-sensor-variety.svg')).toEqual(['off', 'on'])
  expect(groupIds('props/prop-sensor-weather.svg')).toEqual(['off', 'on'])
  expect(groupIds('items/item-sensor-weather.svg')).toEqual(['off', 'on'])
  expect(groupIds('props/prop-vehicle-detector.svg')).toEqual(['off', 'on'])
  expect(groupIds('props/prop-infuser.svg')).toEqual(['off', 'on'])
  expect(groupIds('items/item-infuser.svg')).toEqual(['off', 'on'])
  expect(groupIds('overlay-infused.svg')).toEqual([])
  expect(faceKey({ kind: 'treasure', coins: 1 })).toBe('treasure')
  expect(faceKey({ kind: 'flakes', quality: 0, count: 1 })).toBe('flakes')
  expect(faceKey({ kind: 'vanilla-extract', quality: 0, count: 1 })).toBe('vanilla-extract')
  expect(faceKey({ kind: 'bread', quality: 0, count: 1, unitSale: 1 })).toBe('bread')
})

test('view.infused-overlay — Infused face is the plain face plus one `overlay-infused.svg`. HUD `itemInner`, drop, recipe yield, Stall row. Not a lens. Not Pixi wash. Not a pane per infused good.', () => {
  const oil = { kind: 'oil' as const, quality: 0, count: 1, unitSale: 1, infused: false }
  const plain = itemInner(oil)
  const infused = itemInner({ ...oil, infused: true })
  expect(faceInfused(oil)).toBe(false)
  expect(faceInfused({ ...oil, infused: true })).toBe(true)
  expect(infused).toBe(`${plain}${OVERLAY_INFUSED}`)
  expect(Object.keys(ASSETS).filter(f => f.includes('infused'))).toEqual(['../../assets/overlay-infused.svg'])
  expect(catalogEntries(1).some(e => e.id === 'infusion')).toBe(false)
  expect(CONCEPT_IDS).toContain('infusion')
})
