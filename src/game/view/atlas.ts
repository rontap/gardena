import { Texture } from 'pixi.js'
import type {
  AxeId,
  ContainerId,
  CropId,
  CaskId,
  PickaxeId,
  ShovelId,
  TileId,
  TrailerKind,
  TreeId,
  VfxFrame,
  VfxId,
} from '../sim/ids.ts'
import type { SeatId } from '../sim/world.ts'
import type { Sensor } from '../sim/sensor.ts'
import type { GrassVariant, WeedVariant } from '../sim/plant.ts'
import { PLANT_CROPS, TREE_IDS, VFX_FRAMES, type GrownCrop } from '../sim/ids.ts'
import { ripeGroup, jamArt, spiritArt, varietyGroup, graftSpecies, type JamArt, type SpiritArt, type VarietyGroup } from './svgs.ts'
import { EDGE_PAD } from './camera.ts'
import type { Item } from '../sim/item.ts'
import type { CropClass } from '../defs/crops.ts'
import type { MushroomId } from '../defs/mushroom.ts'
import { namedOptions } from '../defs/varieties.ts'
import { counterDial } from '../sim/sensor.ts'

import dirt0 from '../../assets/tiles/tile-dirt-0.svg?raw'
import dirt1 from '../../assets/tiles/tile-dirt-1.svg?raw'
import dirtEdge from '../../assets/tiles/tile-dirt-edge.svg?raw'
import dirtInset from '../../assets/tiles/tile-dirt-inset.svg?raw'
import infertile from '../../assets/tiles/tile-infertile.svg?raw'
import tilePaved from '../../assets/tiles/tile-paved.svg?raw'
import tileAsphalt from '../../assets/tiles/tile-asphalt.svg?raw'
import tileBrick from '../../assets/tiles/tile-brick.svg?raw'
import tileCobble from '../../assets/tiles/tile-cobble.svg?raw'
import tileRustic from '../../assets/tiles/tile-rustic.svg?raw'
import itemDigPond from '../../assets/items/item-dig-pond.svg?raw'
import itemLandfill from '../../assets/items/item-landfill.svg?raw'
import carrot from '../../assets/crops/crop-carrot.svg?raw'
import potato from '../../assets/crops/crop-potato.svg?raw'
import wheat from '../../assets/crops/crop-wheat.svg?raw'
import tomato from '../../assets/crops/crop-tomato.svg?raw'
import raspberry from '../../assets/crops/crop-raspberry.svg?raw'
import apple from '../../assets/crops/crop-apple.svg?raw'
import grape from '../../assets/crops/crop-grape.svg?raw'
import vanilla from '../../assets/crops/crop-vanilla.svg?raw'
import chilli from '../../assets/crops/crop-chilli.svg?raw'
import sugarCane from '../../assets/crops/crop-sugar-cane.svg?raw'
import soybean from '../../assets/crops/crop-soybean.svg?raw'
import lavender from '../../assets/crops/crop-lavender.svg?raw'
import coffee from '../../assets/crops/crop-coffee.svg?raw'
import cropRotten from '../../assets/crops/crop-rotten.svg?raw'
import cropGrass from '../../assets/crops/crop-grass.svg?raw'
import weed0 from '../../assets/crops/crop-weed-0.svg?raw'
import weed1 from '../../assets/crops/crop-weed-1.svg?raw'
import weed2 from '../../assets/crops/crop-weed-2.svg?raw'
import fruitCarrot from '../../assets/fruits/fruit-carrot.svg?raw'
import fruitPotato from '../../assets/fruits/fruit-potato.svg?raw'
import fruitWheat from '../../assets/fruits/fruit-wheat.svg?raw'
import fruitTomato from '../../assets/fruits/fruit-tomato.svg?raw'
import fruitRaspberry from '../../assets/fruits/fruit-raspberry.svg?raw'
import fruitApple from '../../assets/fruits/fruit-apple.svg?raw'
import fruitOlive from '../../assets/fruits/fruit-olive.svg?raw'
import fruitGrape from '../../assets/fruits/fruit-grape.svg?raw'
import fruitVanilla from '../../assets/fruits/fruit-vanilla.svg?raw'
import fruitChilli from '../../assets/fruits/fruit-chilli.svg?raw'
import fruitApricot from '../../assets/fruits/fruit-apricot.svg?raw'
import fruitCherry from '../../assets/fruits/fruit-cherry.svg?raw'
import fruitSugarCane from '../../assets/fruits/fruit-sugar-cane.svg?raw'
import fruitSoybean from '../../assets/fruits/fruit-soybean.svg?raw'
import fruitLavender from '../../assets/fruits/fruit-lavender.svg?raw'
import fruitCoffee from '../../assets/fruits/fruit-coffee.svg?raw'
import itemSeedApple from '../../assets/items/item-seed-apple.svg?raw'
import itemSeedApricot from '../../assets/items/item-seed-apricot.svg?raw'
import itemSeedOlive from '../../assets/items/item-seed-olive.svg?raw'
import itemSeedCherry from '../../assets/items/item-seed-cherry.svg?raw'
import itemGraftApple from '../../assets/items/item-graft-apple.svg?raw'
import itemGraftApricot from '../../assets/items/item-graft-apricot.svg?raw'
import itemGraftOlive from '../../assets/items/item-graft-olive.svg?raw'
import itemGraftCherry from '../../assets/items/item-graft-cherry.svg?raw'
import appleTree from '../../assets/props/prop-apple-tree.svg?raw'
import apricotTree from '../../assets/props/prop-apricot-tree.svg?raw'
import oliveTree from '../../assets/props/prop-olive-tree.svg?raw'
import cherryTree from '../../assets/props/prop-cherry-tree.svg?raw'
import house from '../../assets/props/prop-house.svg?raw'
import pump from '../../assets/props/prop-pump.svg?raw'
import chest from '../../assets/props/prop-chest.svg?raw'
import grinder from '../../assets/props/prop-grinder.svg?raw'
import propLinkIn from '../../assets/props/prop-link-in.svg?raw'
import propLinkOut from '../../assets/props/prop-link-out.svg?raw'
import propWell from '../../assets/props/prop-well.svg?raw'
import propWarehouse from '../../assets/props/prop-produce-warehouse.svg?raw'
import propPostbox from '../../assets/props/prop-postbox.svg?raw'
import propTap from '../../assets/props/prop-tap.svg?raw'
import propSprinkler from '../../assets/props/prop-sprinkler.svg?raw'
import propSprinklerVert from '../../assets/props/prop-sprinkler-vert.svg?raw'
import propSprinklerLarge from '../../assets/props/prop-sprinkler-large.svg?raw'
import propMill from '../../assets/props/prop-mill.svg?raw'
import propStill from '../../assets/props/prop-still.svg?raw'
import propBarrel from '../../assets/props/prop-barrel.svg?raw'
import propJam from '../../assets/props/prop-jam.svg?raw'
import propFreezer from '../../assets/props/prop-freezer.svg?raw'
import propBeehive from '../../assets/props/prop-beehive.svg?raw'
import propFurnace from '../../assets/props/prop-furnace.svg?raw'
import propRefuel from '../../assets/props/prop-refuel.svg?raw'
import propWeatherStation from '../../assets/props/prop-weather-station.svg?raw'
import propInfuser from '../../assets/props/prop-infuser.svg?raw'
import propNecronomicon from '../../assets/props/prop-necronomicon.svg?raw'
import propSorterV from '../../assets/props/prop-sorter-v.svg?raw'
import propSorterH from '../../assets/props/prop-sorter-h.svg?raw'
import propStation from '../../assets/props/prop-research-station.svg?raw'
import propHangar from '../../assets/props/prop-hangar.svg?raw'
import propQuad from '../../assets/props/prop-quad.svg?raw'
import propTractor from '../../assets/props/prop-tractor.svg?raw'
import propTrailerSeed from '../../assets/props/prop-trailer-seed.svg?raw'
import propTrailerSpray from '../../assets/props/prop-trailer-spray.svg?raw'
import propTrailerHarvest from '../../assets/props/prop-trailer-harvest.svg?raw'
import propTrailerRake from '../../assets/props/prop-trailer-rake.svg?raw'
import propSiloSeed from '../../assets/props/prop-silo-seed.svg?raw'
import propSiloSpray from '../../assets/props/prop-silo-spray.svg?raw'
import propSiloProduce from '../../assets/props/prop-silo-produce.svg?raw'
import propSeedSilo from '../../assets/props/prop-seed-silo.svg?raw'
import propAdditiveStore from '../../assets/props/prop-additive-store.svg?raw'
import propCompostBox from '../../assets/props/prop-compost-box.svg?raw'
import rock from '../../assets/props/prop-rock.svg?raw'
import rock1 from '../../assets/props/prop-rock-1.svg?raw'
import rockLong from '../../assets/props/prop-rock-long.svg?raw'
import propGrass0 from '../../assets/props/prop-grass-0.svg?raw'
import propGrass1 from '../../assets/props/prop-grass-1.svg?raw'
import propGrass2 from '../../assets/props/prop-grass-2.svg?raw'
import propGrass3 from '../../assets/props/prop-grass-3.svg?raw'
import propGrass4 from '../../assets/props/prop-grass-4.svg?raw'
import propGrass5 from '../../assets/props/prop-grass-5.svg?raw'
import pipeStub from '../../assets/joints/pipe-stub.svg?raw'
import pipeI from '../../assets/joints/pipe-i.svg?raw'
import pipeL from '../../assets/joints/pipe-l.svg?raw'
import pipeT from '../../assets/joints/pipe-t.svg?raw'
import pipeX from '../../assets/joints/pipe-x.svg?raw'
import pipeSource from '../../assets/joints/pipe-source.svg?raw'
import pipeValve from '../../assets/joints/pipe-valve.svg?raw'
import pipeValveJack from '../../assets/joints/pipe-valve-jack.svg?raw'
import fencePost from '../../assets/joints/fence-post.svg?raw'
import fenceStub from '../../assets/joints/fence-stub.svg?raw'
import fenceI from '../../assets/joints/fence-i.svg?raw'
import fenceL from '../../assets/joints/fence-l.svg?raw'
import fenceT from '../../assets/joints/fence-t.svg?raw'
import fenceX from '../../assets/joints/fence-x.svg?raw'
import actor from '../../assets/actor.svg?raw'
import propLever from '../../assets/props/prop-lever.svg?raw'
import propButton from '../../assets/props/prop-button.svg?raw'
import propLamp from '../../assets/props/prop-lamp.svg?raw'
import propLogic from '../../assets/props/prop-logic.svg?raw'
import propNot from '../../assets/props/prop-not.svg?raw'
import propPulser from '../../assets/props/prop-pulser.svg?raw'
import propCounter from '../../assets/props/prop-counter.svg?raw'
import propSensorWater from '../../assets/props/prop-sensor-water.svg?raw'
import propSensorFert from '../../assets/props/prop-sensor-fert.svg?raw'
import propSensorHarvest from '../../assets/props/prop-sensor-harvest.svg?raw'
import propSensorVariety from '../../assets/props/prop-sensor-variety.svg?raw'
import propSensorWeather from '../../assets/props/prop-sensor-weather.svg?raw'
import propSensorDay from '../../assets/props/prop-sensor-day.svg?raw'
import propWaterSystem from '../../assets/props/prop-water-system.svg?raw'
import propVehicleDetector from '../../assets/props/prop-vehicle-detector.svg?raw'
import propTrafficLight from '../../assets/props/prop-traffic-light.svg?raw'
import propDispatch from '../../assets/props/prop-dispatch.svg?raw'
import uiHangarReturn from '../../assets/ui/ui-hangar-return.svg?raw'
import uiPadDrop from '../../assets/ui/ui-pad-drop.svg?raw'
import uiPadTake from '../../assets/ui/ui-pad-take.svg?raw'
import uiPadRefuel from '../../assets/ui/ui-pad-refuel.svg?raw'
import shovel from '../../assets/items/item-shovel.svg?raw'
import better from '../../assets/items/item-better-shovel.svg?raw'
import rotaryShovel from '../../assets/items/item-rotary-shovel.svg?raw'
import pickaxe from '../../assets/items/item-pickaxe.svg?raw'
import betterPickaxe from '../../assets/items/item-better-pickaxe.svg?raw'
import diamondPickaxe from '../../assets/items/item-diamond-pickaxe.svg?raw'
import bucket from '../../assets/items/item-bucket.svg?raw'
import largeBucket from '../../assets/items/item-large-bucket.svg?raw'
import itemFertilizer from '../../assets/items/item-fertilizer.svg?raw'
import itemWeedSpray from '../../assets/items/item-weed-spray.svg?raw'
import itemCompost from '../../assets/items/item-compost.svg?raw'
import itemRotten from '../../assets/items/item-rotten.svg?raw'
import itemDead from '../../assets/items/item-dead.svg?raw'
import itemGrass from '../../assets/items/item-grass.svg?raw'
import itemWeed from '../../assets/items/item-weed.svg?raw'
import itemSugar from '../../assets/items/item-sugar.svg?raw'
import itemSpiritVodka from '../../assets/items/item-spirit-vodka.svg?raw'
import itemSpiritBeer from '../../assets/items/item-spirit-beer.svg?raw'
import itemSpiritBrandy from '../../assets/items/item-spirit-brandy.svg?raw'
import itemSpiritMixed from '../../assets/items/item-spirit-mixed.svg?raw'
import itemCider from '../../assets/items/item-cider.svg?raw'
import itemWine from '../../assets/items/item-wine.svg?raw'
import itemJamApricot from '../../assets/items/item-jam-apricot.svg?raw'
import itemJamGrape from '../../assets/items/item-jam-grape.svg?raw'
import itemJamRaspberry from '../../assets/items/item-jam-raspberry.svg?raw'
import itemJamCherry from '../../assets/items/item-jam-cherry.svg?raw'
import itemKetchup from '../../assets/items/item-ketchup.svg?raw'
import itemJamBlackRaspberry from '../../assets/items/item-jam-black-raspberry.svg?raw'
import itemPassata from '../../assets/items/item-passata.svg?raw'
import itemSpiritPalinka from '../../assets/items/item-spirit-palinka.svg?raw'
import itemOil from '../../assets/items/item-oil.svg?raw'
import itemFlour from '../../assets/items/item-flour.svg?raw'
import itemExtract from '../../assets/items/item-extract.svg?raw'
import itemVanillaExtract from '../../assets/items/item-vanilla-extract.svg?raw'
import itemFlakes from '../../assets/items/item-chilli-flakes.svg?raw'
import itemBread from '../../assets/items/item-bread.svg?raw'
import itemHoney from '../../assets/items/item-honey.svg?raw'
import itemRoastedCoffee from '../../assets/items/item-roasted-coffee.svg?raw'
import itemGroundCoffee from '../../assets/items/item-ground-coffee.svg?raw'
import itemSoySauce from '../../assets/items/item-soy-sauce.svg?raw'
import itemAxe from '../../assets/items/item-axe.svg?raw'
import itemChainsaw from '../../assets/items/item-chainsaw.svg?raw'
import itemElectricChainsaw from '../../assets/items/item-electric-chainsaw.svg?raw'
import itemWood from '../../assets/items/item-wood.svg?raw'
import itemAsh from '../../assets/items/item-ash.svg?raw'
import itemEgg from '../../assets/items/item-egg.svg?raw'
import itemBones from '../../assets/items/item-bones.svg?raw'
import propChickenCoop from '../../assets/props/prop-chicken-coop.svg?raw'
import itemFlyAgaric from '../../assets/items/item-fly-agaric.svg?raw'
import itemTruffle from '../../assets/items/item-truffle.svg?raw'
import itemTruffleExtract from '../../assets/items/item-truffle-extract.svg?raw'
import itemTreasure from '../../assets/items/item-treasure.svg?raw'
import propBurrow from '../../assets/props/prop-burrow.svg?raw'
import propBurrow1 from '../../assets/props/prop-burrow-1.svg?raw'
import propFlyAgaric from '../../assets/props/prop-fly-agaric.svg?raw'
import propTruffle from '../../assets/props/prop-truffle.svg?raw'
import overlayInfused from '../../assets/overlay-infused.svg?raw'
import spray from '../../assets/vfx/vfx-spray.svg?raw'
import sprayLarge from '../../assets/vfx/vfx-spray-large.svg?raw'
import sprayVert from '../../assets/vfx/vfx-spray-vert.svg?raw'
import tend from '../../assets/vfx/vfx-tend.svg?raw'
import pour from '../../assets/vfx/vfx-pour.svg?raw'
import pourGreen from '../../assets/vfx/vfx-pour-green.svg?raw'
import brew from '../../assets/vfx/vfx-brew.svg?raw'
import dust from '../../assets/vfx/vfx-dust.svg?raw'
import steam from '../../assets/vfx/vfx-steam.svg?raw'
import dig from '../../assets/vfx/vfx-dig.svg?raw'
import furnaceVfx from '../../assets/vfx/vfx-furnace.svg?raw'
import furnaceSmokeVfx from '../../assets/vfx/vfx-furnace-smoke.svg?raw'
import graftVfx from '../../assets/vfx/vfx-graft.svg?raw'
import ageVfx from '../../assets/vfx/vfx-age.svg?raw'
import grindVfx from '../../assets/vfx/vfx-grind.svg?raw'
import stationVfx from '../../assets/vfx/vfx-station.svg?raw'
import stationLightsVfx from '../../assets/vfx/vfx-station-lights.svg?raw'
import compostVfx from '../../assets/vfx/vfx-compost.svg?raw'
import beesVfx from '../../assets/vfx/vfx-bees.svg?raw'
import exhaustVfx from '../../assets/vfx/vfx-exhaust.svg?raw'
import burrowPopVfx from '../../assets/vfx/vfx-burrow-pop.svg?raw'

const SCALE = 2

export type CropStage = 'sprout' | 'grow' | 'ripe' | 'ripe-named' | 'dead'

export type TreeAtlasStage = 'trunk' | 'grow' | 'unripe' | 'ripe' | 'ripe-named'

export type AtlasKey =
  | 'dirt-0'
  | 'dirt-1'
  | 'dirt-edge'
  | 'dirt-inset'
  | 'infertile'
  | `tile-${TileId}`
  | 'dig-pond'
  | 'landfill'
  | 'rotten'
  | `tuft-${GrassVariant}`
  | 'burrow'
  | 'burrow-1'
  | `mushroom-${MushroomId}`
  | 'rock'
  | 'rock-1'
  | 'rock-long'
  | 'house'
  | 'pump-body'
  | 'pump-arm'
  | 'warehouse'
  | 'postbox-off'
  | 'postbox-on'
  | 'chest'
  | 'grinder'
  | 'link-in'
  | 'link-out'
  | 'well'
  | 'tap-body'
  | 'tap-lever'
  | 'tap-flow-a'
  | 'tap-flow-b'
  | 'sprinkler'
  | 'sprinkler-vert'
  | 'sprinkler-large'
  | 'mill-body'
  | 'mill-sails'
  | 'still'
  | 'barrel'
  | 'jam'
  | 'freezer'
  | 'beehive'
  | 'furnace-off'
  | 'furnace-on'
  | 'refuel-off'
  | 'refuel-on'
  | 'weather-station'
  | 'station-off'
  | 'station-on'
  | 'infuser-off'
  | 'infuser-on'
  | 'necronomicon-off'
  | 'necronomicon-on'
  | 'sorter-n'
  | 'sorter-e'
  | 'sorter-s'
  | 'sorter-w'
  | 'overlay-infused'
  | 'hangar'
  | 'quad'
  | 'tractor'
  | `trailer-${TrailerKind | 'rake'}`
  | 'silo-seed'
  | 'silo-spray'
  | 'silo-produce'
  | 'seed-silo'
  | 'additive-store'
  | 'compost-box'
  | 'pipe-source'
  | 'hangar-return'
  | 'pad-drop'
  | 'pad-take'
  | 'pad-refuel'
  | 'or'
  | 'and'
  | 'not'
  | 'variety-on'
  | 'variety-off'
  | 'weather-on'
  | 'weather-off'
  | 'pipe-stub'
  | 'pipe-i'
  | 'pipe-l'
  | 'pipe-t'
  | 'pipe-x'
  | 'pipe-stub-dry'
  | 'pipe-i-dry'
  | 'pipe-l-dry'
  | 'pipe-t-dry'
  | 'pipe-x-dry'
  | 'valve-open'
  | 'valve-closed'
  | 'valve-jack'
  | 'fence-post'
  | 'fence-stub'
  | 'fence-i'
  | 'fence-l'
  | 'fence-t'
  | 'fence-x'
  | 'lever-on'
  | 'lever-off'
  | 'button-on'
  | 'button-off'
  | 'lamp-on'
  | 'lamp-off'
  | 'pulser-on'
  | 'pulser-off'
  | `counter-${'s0' | 's1' | 's2' | 's3' | 's4'}`
  | 'water-blue'
  | 'water-red'
  | 'fert-ok'
  | 'fert-red'
  | 'harvest-on'
  | 'harvest-off'
  | 'day-on'
  | 'day-off'
  | 'water-system-on'
  | 'water-system-off'
  | 'vehicle-detector-on'
  | 'vehicle-detector-off'
  | 'traffic-on'
  | 'traffic-off'
  | 'dispatch-on'
  | 'dispatch-off'
  | 'turf-sprout'
  | 'turf-grow'
  | `weed-${WeedVariant}-${'sprout' | 'grow'}`
  | `crop-${CropId}:${CropStage}`
  | `fruit-${CropId}:${VarietyGroup}`
  | `tree-${TreeId}:${TreeAtlasStage}`
  | `tree-seed-${TreeId}`
  | `graft-${TreeId}:${VarietyGroup}`
  | 'actor-hat'
  | 'actor-body'
  | ShovelId
  | PickaxeId
  | AxeId
  | 'wood'
  | 'ash'
  | 'egg'
  | 'bones'
  | 'chicken-coop'
  | 'fly-agaric'
  | 'truffle'
  | 'treasure'
  | ContainerId
  | 'fertilizer'
  | 'weed-spray'
  | 'compost'
  | `item-rotten-${CropClass}`
  | `item-dead-${CropClass}`
  | 'item-grass'
  | 'item-weed'
  | 'sugar'
  | SpiritArt
  | `cask-${CaskId}-${VarietyGroup}`
  | JamArt
  | 'oil'
  | 'flour'
  | 'extract'
  | 'vanilla-extract'
  | 'flakes'
  | 'truffle-extract'
  | 'bread'
  | 'honey'
  | 'roasted-coffee'
  | 'ground-coffee'
  | 'soy-sauce'
  | `vfx-${VfxId}:f${VfxFrame}`

type PipeFitKey = 'pipe-stub' | 'pipe-i' | 'pipe-l' | 'pipe-t' | 'pipe-x'
type FenceFitKey = 'fence-post' | 'fence-stub' | 'fence-i' | 'fence-l' | 'fence-t' | 'fence-x'

const tex = new Map<AtlasKey, Texture>()
const html = new Map<AtlasKey, string>()
const dim = new Map<AtlasKey, { w: number; h: number }>()

let boot: Promise<void> | undefined

function vb(raw: string): { w: number; h: number } {
  const m = raw.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/)
  if (m === null) throw new Error('viewBox')
  return { w: Number(m[1]), h: Number(m[2]) }
}

function innerOf(raw: string): string {
  return raw.replace(/^[\s\S]*?<svg[^>]*>/i, '').replace(/<\/svg>[\s\S]*$/i, '')
}

function groupOf(raw: string, id: string): string {
  const needle = `id="${id}"`
  let from = 0
  while (from < raw.length) {
    const idAt = raw.indexOf(needle, from)
    if (idAt < 0) break
    const after = raw[idAt + needle.length]
    if (after !== ' ' && after !== '>' && after !== '/') {
      from = idAt + needle.length
      continue
    }
    const open = raw.lastIndexOf('<g', idAt)
    if (open < 0) break
    const gt = raw.indexOf('>', idAt)
    if (gt < 0) break
    const start = gt + 1
    const end = raw.indexOf('</g>', start)
    if (end < 0) break
    return raw.slice(start, end)
  }
  throw new Error(id)
}

function wrap(inner: string, w: number, h: number, box: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}" fill="none" shape-rendering="crispEdges">${inner}</svg>`
}

function dryOf(body: string): string {
  return body.replace(/<rect fill="#3d7ea6"[^/]*\/>/g, '')
}

async function raster(svg: string, w: number, h: number): Promise<Texture> {
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w * SCALE
  canvas.height = h * SCALE
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(url)
  const t = Texture.from(canvas)
  t.source.scaleMode = 'nearest'
  t.source.autoGenerateMipmaps = false
  return t
}

const PADDED: readonly AtlasKey[] = [
  'dirt-edge',
  'dirt-inset',
]

export function atlasVb(key: AtlasKey): { w: number; h: number } {
  if (PADDED.includes(key)) return { w: 24 + EDGE_PAD * 2, h: 24 + EDGE_PAD * 2 }
  return { w: 24, h: 24 }
}

async function add(key: AtlasKey, raw: string, group?: string, mutate?: (s: string) => string): Promise<void> {
  const sliced = group === undefined ? innerOf(raw) : groupOf(raw, group)
  const body = mutate === undefined ? sliced : mutate(sliced)
  const pad = PADDED.includes(key)
  const size = pad || key === 'dirt-0' ? atlasVb(key) : vb(raw)
  const box = pad ? `${-EDGE_PAD} ${-EDGE_PAD} ${size.w} ${size.h}` : `0 0 ${size.w} ${size.h}`
  html.set(key, body)
  dim.set(key, size)
  try {
    tex.set(key, await raster(wrap(body, size.w, size.h, box), size.w, size.h))
  } catch {
    throw new Error(key)
  }
}

const CROP: { readonly [K in GrownCrop]: string } = {
  carrot,
  potato,
  wheat,
  tomato,
  raspberry,
  apple,
  grape,
  vanilla,
  chilli,
  'sugar-cane': sugarCane,
  soybean,
  lavender,
  coffee,
  apricot: apple,
  olive: apple,
  cherry: apple,
}

const FRUIT: { readonly [K in GrownCrop]: string } = {
  carrot: fruitCarrot,
  potato: fruitPotato,
  wheat: fruitWheat,
  tomato: fruitTomato,
  raspberry: fruitRaspberry,
  apple: fruitApple,
  grape: fruitGrape,
  vanilla: fruitVanilla,
  chilli: fruitChilli,
  'sugar-cane': fruitSugarCane,
  soybean: fruitSoybean,
  lavender: fruitLavender,
  coffee: fruitCoffee,
  apricot: fruitApricot,
  olive: fruitOlive,
  cherry: fruitCherry,
}

const TREE_SEED: { readonly [K in TreeId]: string } = {
  apple: itemSeedApple,
  apricot: itemSeedApricot,
  olive: itemSeedOlive,
  cherry: itemSeedCherry,
}

const GRAFT: { readonly [K in TreeId]: string } = {
  apple: itemGraftApple,
  apricot: itemGraftApricot,
  olive: itemGraftOlive,
  cherry: itemGraftCherry,
}

const TREE: { readonly [K in TreeId]: string } = {
  apple: appleTree,
  apricot: apricotTree,
  olive: oliveTree,
  cherry: cherryTree,
}

const CROP_STAGES = ['sprout', 'grow', 'dead'] as const
const CASK_GROUPS: readonly VarietyGroup[] = ['base', 'named']
function groupsOf(crop: GrownCrop): readonly VarietyGroup[] {
  return namedOptions(crop).map(varietyGroup)
}

function graftGroups(species: TreeId): readonly VarietyGroup[] {
  const crops = ([...PLANT_CROPS, ...TREE_IDS] as GrownCrop[]).filter(c => graftSpecies(c) === species)
  return (['base', 'named'] as const).filter(g => crops.some(c => groupsOf(c).includes(g)))
}

async function load(): Promise<void> {
  const jobs: (() => Promise<void>)[] = []
  const put = (key: AtlasKey, raw: string, group?: string, mutate?: (s: string) => string) => {
    jobs.push(() => add(key, raw, group, mutate))
  }
  put('dirt-0', dirt0)
  put('dirt-1', dirt1)
  put('dirt-edge', dirtEdge)
  put('dirt-inset', dirtInset)
  put('infertile', infertile)
  put('tile-paved', tilePaved)
  put('tile-asphalt', tileAsphalt)
  put('tile-brick', tileBrick)
  put('tile-cobble', tileCobble)
  put('tile-rustic', tileRustic)
  put('dig-pond', itemDigPond)
  put('landfill', itemLandfill)
  put('rotten', cropRotten)
  put('tuft-0', propGrass0)
  put('tuft-1', propGrass1)
  put('tuft-2', propGrass2)
  put('tuft-3', propGrass3)
  put('tuft-4', propGrass4)
  put('tuft-5', propGrass5)
  put('burrow', propBurrow)
  put('burrow-1', propBurrow1)
  put('mushroom-fly-agaric', propFlyAgaric)
  put('mushroom-truffle', propTruffle)
  put('rock', rock)
  put('rock-1', rock1)
  put('rock-long', rockLong)
  put('house', house)
  put('pump-body', pump, 'body')
  put('pump-arm', pump, 'arm')
  put('warehouse', propWarehouse)
  put('postbox-off', propPostbox, 'off')
  put('postbox-on', propPostbox, 'on')
  put('chest', chest)
  put('grinder', grinder)
  put('link-in', propLinkIn)
  put('link-out', propLinkOut)
  put('well', propWell)
  put('tap-body', propTap, 'body')
  put('tap-lever', propTap, 'lever')
  put('tap-flow-a', propTap, 'flow-a')
  put('tap-flow-b', propTap, 'flow-b')
  put('sprinkler', propSprinkler)
  put('sprinkler-vert', propSprinklerVert)
  put('sprinkler-large', propSprinklerLarge)
  put('mill-body', propMill, 'body')
  put('mill-sails', propMill, 'sails')
  put('still', propStill)
  put('barrel', propBarrel)
  put('jam', propJam)
  put('freezer', propFreezer)
  put('beehive', propBeehive)
  put('furnace-off', propFurnace, 'off')
  put('furnace-on', propFurnace, 'on')
  put('refuel-off', propRefuel, 'off')
  put('refuel-on', propRefuel, 'on')
  put('weather-station', propWeatherStation)
  put('station-off', propStation, 'off')
  put('station-on', propStation, 'on')
  put('infuser-off', propInfuser, 'off')
  put('infuser-on', propInfuser, 'on')
  put('necronomicon-off', propNecronomicon, 'off')
  put('necronomicon-on', propNecronomicon, 'on')
  put('sorter-e', propSorterV, 'e')
  put('sorter-w', propSorterV, 'w')
  put('sorter-n', propSorterH, 'n')
  put('sorter-s', propSorterH, 's')
  put('overlay-infused', overlayInfused)
  put('hangar', propHangar)
  put('quad', propQuad)
  put('tractor', propTractor)
  put('trailer-seed', propTrailerSeed)
  put('trailer-spray', propTrailerSpray)
  put('trailer-harvest', propTrailerHarvest)
  put('trailer-rake', propTrailerRake)
  put('silo-seed', propSiloSeed)
  put('silo-spray', propSiloSpray)
  put('silo-produce', propSiloProduce)
  put('seed-silo', propSeedSilo)
  put('additive-store', propAdditiveStore)
  put('compost-box', propCompostBox)
  put('pipe-source', pipeSource)
  put('hangar-return', uiHangarReturn)
  put('pad-drop', uiPadDrop)
  put('pad-take', uiPadTake)
  put('pad-refuel', uiPadRefuel)
  put('or', propLogic, 'or')
  put('and', propLogic, 'and')
  put('not', propNot)
  const pipes = [
    ['pipe-stub', pipeStub],
    ['pipe-i', pipeI],
    ['pipe-l', pipeL],
    ['pipe-t', pipeT],
    ['pipe-x', pipeX],
  ] as const
  pipes.forEach(([k, r]) => {
    put(k, r)
    put(`${k}-dry`, r, undefined, dryOf)
  })
  put('valve-open', pipeValve, 'open')
  put('valve-closed', pipeValve, 'closed')
  put('valve-jack', pipeValveJack, 'jack')
  put('fence-post', fencePost)
  put('fence-stub', fenceStub)
  put('fence-i', fenceI)
  put('fence-l', fenceL)
  put('fence-t', fenceT)
  put('fence-x', fenceX)
  put('lever-on', propLever, 'on')
  put('lever-off', propLever, 'off')
  put('button-on', propButton, 'on')
  put('button-off', propButton, 'off')
  put('lamp-on', propLamp, 'on')
  put('lamp-off', propLamp, 'off')
  put('pulser-on', propPulser, 'on')
  put('pulser-off', propPulser, 'off')
  ;(['s0', 's1', 's2', 's3', 's4'] as const).forEach(g => put(`counter-${g}`, propCounter, g))
  put('water-blue', propSensorWater, 'blue')
  put('water-red', propSensorWater, 'red')
  put('fert-ok', propSensorFert, 'ok')
  put('fert-red', propSensorFert, 'red')
  put('harvest-on', propSensorHarvest, 'on')
  put('harvest-off', propSensorHarvest, 'off')
  put('variety-on', propSensorVariety, 'on')
  put('variety-off', propSensorVariety, 'off')
  put('weather-on', propSensorWeather, 'on')
  put('weather-off', propSensorWeather, 'off')
  put('day-on', propSensorDay, 'on')
  put('day-off', propSensorDay, 'off')
  put('water-system-on', propWaterSystem, 'on')
  put('water-system-off', propWaterSystem, 'off')
  put('vehicle-detector-on', propVehicleDetector, 'on')
  put('vehicle-detector-off', propVehicleDetector, 'off')
  put('traffic-on', propTrafficLight, 'on')
  put('traffic-off', propTrafficLight, 'off')
  put('dispatch-on', propDispatch, 'on')
  put('dispatch-off', propDispatch, 'off')
  put('turf-sprout', cropGrass, 'sprout')
  put('turf-grow', cropGrass, 'grow')
  put('weed-0-sprout', weed0, 'sprout')
  put('weed-0-grow', weed0, 'grow')
  put('weed-1-sprout', weed1, 'sprout')
  put('weed-1-grow', weed1, 'grow')
  put('weed-2-sprout', weed2, 'sprout')
  put('weed-2-grow', weed2, 'grow')
  PLANT_CROPS.forEach(id => {
    CROP_STAGES.forEach(st => put(`crop-${id}:${st}`, CROP[id], st))
    namedOptions(id).forEach(n => {
      const st = ripeStage(n)
      put(`crop-${id}:${st}`, CROP[id], st)
    })
  })
  ;[...PLANT_CROPS, ...TREE_IDS].forEach(id => {
    groupsOf(id).forEach(g => put(`fruit-${id}:${g}`, FRUIT[id], g))
  })
  ;(TREE_IDS as TreeId[]).forEach(id => {
    put(`tree-${id}:trunk`, TREE[id], 'trunk')
    put(`tree-${id}:grow`, TREE[id], 'grow')
    put(`tree-${id}:unripe`, TREE[id], 'unripe')
    namedOptions(id).forEach(n => {
      const st = treeAtlasStage('ripe', n)
      put(`tree-${id}:${st}`, TREE[id], st)
    })
    put(`tree-seed-${id}`, TREE_SEED[id])
    graftGroups(id).forEach(g => put(`graft-${id}:${g}`, GRAFT[id], g))
  })
  const hat = groupOf(actor, 'hat').replace(/var\(--hat, #d4a017\)/g, '#ffffff')
  const body = innerOf(actor).replace(/<g id="hat"[^>]*>[\s\S]*?<\/g>/, '')
  put('actor-hat', actor, undefined, () => hat)
  put('actor-body', actor, undefined, () => body)
  put('shovel', shovel)
  put('better-shovel', better)
  put('rotary-shovel', rotaryShovel)
  put('pickaxe', pickaxe)
  put('better-pickaxe', betterPickaxe)
  put('diamond-pickaxe', diamondPickaxe)
  put('bucket', bucket)
  put('large-bucket', largeBucket)
  put('fertilizer', itemFertilizer)
  put('weed-spray', itemWeedSpray)
  put('compost', itemCompost)
  put('item-rotten-root', itemRotten, 'root')
  put('item-rotten-grain', itemRotten, 'grain')
  put('item-rotten-fruit', itemRotten, 'fruit')
  put('item-dead-root', itemDead, 'root')
  put('item-dead-grain', itemDead, 'grain')
  put('item-dead-fruit', itemDead, 'fruit')
  put('item-grass', itemGrass)
  put('item-weed', itemWeed)
  put('sugar', itemSugar)
  put('spirit-vodka', itemSpiritVodka)
  put('spirit-beer', itemSpiritBeer)
  put('spirit-brandy', itemSpiritBrandy)
  put('spirit-mixed', itemSpiritMixed)
  put('spirit-palinka', itemSpiritPalinka)
  CASK_GROUPS.forEach(g => {
    put(`cask-wine-${g}`, itemWine, g)
    put(`cask-cider-${g}`, itemCider, g)
  })
  put('jam-apricot', itemJamApricot)
  put('jam-grape', itemJamGrape)
  put('jam-raspberry', itemJamRaspberry)
  put('jam-cherry', itemJamCherry)
  put('ketchup', itemKetchup)
  put('jam-black-raspberry', itemJamBlackRaspberry)
  put('passata', itemPassata)
  put('oil', itemOil)
  put('flour', itemFlour)
  put('extract', itemExtract)
  put('vanilla-extract', itemVanillaExtract)
  put('flakes', itemFlakes)
  put('truffle-extract', itemTruffleExtract)
  put('bread', itemBread)
  put('honey', itemHoney)
  put('roasted-coffee', itemRoastedCoffee)
  put('ground-coffee', itemGroundCoffee)
  put('soy-sauce', itemSoySauce)
  put('axe', itemAxe)
  put('chainsaw', itemChainsaw)
  put('electric-chainsaw', itemElectricChainsaw)
  put('wood', itemWood)
  put('ash', itemAsh)
  put('egg', itemEgg)
  put('bones', itemBones)
  put('chicken-coop', propChickenCoop)
  put('fly-agaric', itemFlyAgaric)
  put('truffle', itemTruffle)
  put('treasure', itemTreasure)
  ;([
    ['sprinkler-spray', spray, 4],
    ['sprinkler-spray-large', sprayLarge, 4],
    ['sprinkler-spray-vert', sprayVert, 2],
    ['tend', tend, 2],
    ['pour', pour, 2],
    ['pour-green', pourGreen, 2],
    ['brew', brew, 4],
    ['dust', dust, 2],
    ['steam', steam, 4],
    ['dig', dig, 4],
    ['furnace', furnaceVfx, 4],
    ['furnace-smoke', furnaceSmokeVfx, 4],
    ['graft', graftVfx, 4],
    ['age', ageVfx, 4],
    ['grind', grindVfx, 4],
    ['station', stationVfx, 4],
    ['station-lights', stationLightsVfx, 6],
    ['compost', compostVfx, 6],
    ['bees', beesVfx, 4],
    ['exhaust', exhaustVfx, 4],
    ['burrow-pop', burrowPopVfx, 3],
  ] as const).forEach(([id, raw, n]) => {
    for (const i of VFX_FRAMES) {
      if (i >= n) break
      put(`vfx-${id}:f${i}`, raw, `f${i}`)
    }
  })
  const batch = 8
  for (let i = 0; i < jobs.length; i += batch) {
    await Promise.all(jobs.slice(i, i + batch).map(fn => fn()))
  }
}

export function atlasReady(): Promise<void> {
  if (boot === undefined) boot = load()
  return boot
}

export function atlasTex(key: AtlasKey): Texture {
  const t = tex.get(key)
  if (t === undefined) throw new Error(key)
  return t
}

export function atlasHtml(key: AtlasKey): string {
  const h = html.get(key)
  if (h === undefined) throw new Error(key)
  return h
}

export function atlasSize(key: AtlasKey): { w: number; h: number } {
  const d = dim.get(key)
  if (d === undefined) throw new Error(key)
  return d
}

export function vfxKey(id: VfxId, frame: VfxFrame): AtlasKey {
  return `vfx-${id}:f${frame}`
}

export function pipeFit(n: boolean, e: boolean, s: boolean, w: boolean): { key: PipeFitKey; rot: number } | undefined {
  const d = Number(n) + Number(e) + Number(s) + Number(w)
  if (d === 0) return undefined
  if (d === 4) return { key: 'pipe-x', rot: 0 }
  if (d === 3) {
    if (!n) return { key: 'pipe-t', rot: 0 }
    if (!e) return { key: 'pipe-t', rot: 90 }
    if (!s) return { key: 'pipe-t', rot: 180 }
    return { key: 'pipe-t', rot: 270 }
  }
  if (d === 1) {
    if (e) return { key: 'pipe-stub', rot: 0 }
    if (s) return { key: 'pipe-stub', rot: 90 }
    if (w) return { key: 'pipe-stub', rot: 180 }
    return { key: 'pipe-stub', rot: 270 }
  }
  if (e && w) return { key: 'pipe-i', rot: 0 }
  if (n && s) return { key: 'pipe-i', rot: 90 }
  if (e && s) return { key: 'pipe-l', rot: 0 }
  if (s && w) return { key: 'pipe-l', rot: 90 }
  if (w && n) return { key: 'pipe-l', rot: 180 }
  return { key: 'pipe-l', rot: 270 }
}

export function fenceFit(n: boolean, e: boolean, s: boolean, w: boolean): { key: FenceFitKey; rot: number } {
  const d = Number(n) + Number(e) + Number(s) + Number(w)
  if (d === 0) return { key: 'fence-post', rot: 0 }
  if (d === 4) return { key: 'fence-x', rot: 0 }
  if (d === 3) {
    if (!n) return { key: 'fence-t', rot: 0 }
    if (!e) return { key: 'fence-t', rot: 90 }
    if (!s) return { key: 'fence-t', rot: 180 }
    return { key: 'fence-t', rot: 270 }
  }
  if (d === 1) {
    if (e) return { key: 'fence-stub', rot: 0 }
    if (s) return { key: 'fence-stub', rot: 90 }
    if (w) return { key: 'fence-stub', rot: 180 }
    return { key: 'fence-stub', rot: 270 }
  }
  if (e && w) return { key: 'fence-i', rot: 0 }
  if (n && s) return { key: 'fence-i', rot: 90 }
  if (e && s) return { key: 'fence-l', rot: 0 }
  if (s && w) return { key: 'fence-l', rot: 90 }
  if (w && n) return { key: 'fence-l', rot: 180 }
  return { key: 'fence-l', rot: 270 }
}

export function cropKey(id: GrownCrop, stage: CropStage): AtlasKey {
  return `crop-${id}:${stage}`
}

export function tileKey(id: TileId): AtlasKey {
  return `tile-${id}`
}

export function sensorKey(cell: Sensor): AtlasKey {
  if (cell.kind === 'lever') return cell.on ? 'lever-on' : 'lever-off'
  if (cell.kind === 'button') return cell.out === 1 ? 'button-on' : 'button-off'
  if (cell.kind === 'lamp') return cell.inn === 1 ? 'lamp-on' : 'lamp-off'
  if (cell.kind === 'logic') return cell.mode === 'and' ? 'and' : 'or'
  if (cell.kind === 'not') return 'not'
  if (cell.kind === 'pulser') return cell.out === 1 ? 'pulser-on' : 'pulser-off'
  if (cell.kind === 'counter') return `counter-${counterDial(cell)}`
  if (cell.kind === 'sensor-water') return cell.out === 1 ? 'water-blue' : 'water-red'
  if (cell.kind === 'sensor-fert') return cell.out === 0 ? 'fert-red' : 'fert-ok'
  if (cell.kind === 'sensor-harvest') return cell.out === 1 ? 'harvest-on' : 'harvest-off'
  if (cell.kind === 'sensor-day') return cell.out === 1 ? 'day-on' : 'day-off'
  if (cell.kind === 'sensor-variety') return cell.out === 1 ? 'variety-on' : 'variety-off'
  if (cell.kind === 'sensor-weather') return cell.out === 1 ? 'weather-on' : 'weather-off'
  if (cell.kind === 'water-system') return cell.out === 1 ? 'water-system-on' : 'water-system-off'
  if (cell.kind === 'traffic-light') return cell.inn === 1 ? 'traffic-on' : 'traffic-off'
  if (cell.kind === 'dispatch') return cell.out === 1 ? 'dispatch-on' : 'dispatch-off'
  if (cell.kind === 'vehicle-detector') return cell.out === 1 ? 'vehicle-detector-on' : 'vehicle-detector-off'
  const _: never = cell
  throw new Error(String(_))
}

export const HAT: { readonly [K in SeatId]: number } = {
  0: 0xd4a017,
  1: 0xff3d8e,
  2: 0x2de8ff,
  3: 0xb85cff,
}

export function faceKey(item: Item): AtlasKey {
  if (item.kind === 'seeds') return item.crop === 'grass' ? 'turf-grow' : cropKey(item.crop, ripeGroup(item.named))
  if (item.kind === 'fruit') return `fruit-${item.crop}:${varietyGroup(item.named)}`
  if (item.kind === 'tree-seed') return `tree-seed-${item.tree}`
  if (item.kind === 'graft') return `graft-${graftSpecies(item.crop)}:${varietyGroup(item.named)}`
  if (item.kind === 'shovel') return item.id
  if (item.kind === 'pickaxe') return item.id
  if (item.kind === 'container') return item.id
  if (item.kind === 'fertilizer') return 'fertilizer'
  if (item.kind === 'weed-spray') return 'weed-spray'
  if (item.kind === 'compost') return 'compost'
  if (item.kind === 'grass') return 'item-grass'
  if (item.kind === 'weed') return 'item-weed'
  if (item.kind === 'rotten') return `item-rotten-${item.cls}`
  if (item.kind === 'dead') return `item-dead-${item.cls}`
  if (item.kind === 'sugar') return 'sugar'
  if (item.kind === 'spirit') return spiritArt(item.spirit, item.named)
  if (item.kind === 'cask') return `cask-${item.cask}-${varietyGroup(item.named)}`
  if (item.kind === 'jam') return jamArt(item.crop, item.named)
  if (item.kind === 'oil') return 'oil'
  if (item.kind === 'flour') return 'flour'
  if (item.kind === 'bread') return 'bread'
  if (item.kind === 'honey') return 'honey'
  if (item.kind === 'roasted-coffee' || item.kind === 'ground-coffee' || item.kind === 'soy-sauce') return item.kind
  if (item.kind === 'extract') return 'extract'
  if (item.kind === 'flakes') return 'flakes'
  if (item.kind === 'vanilla-extract') return 'vanilla-extract'
  if (item.kind === 'truffle-extract') return 'truffle-extract'
  if (item.kind === 'axe') return item.id
  if (item.kind === 'wood') return 'wood'
  if (item.kind === 'ash') return 'ash'
  if (item.kind === 'fly-agaric') return 'fly-agaric'
  if (item.kind === 'truffle') return 'truffle'
  if (item.kind === 'treasure') return 'treasure'
  if (item.kind === 'egg') return 'egg'
  if (item.kind === 'bones') return 'bones'
  const _: never = item
  throw new Error(String(_))
}

export function ripeStage(named: boolean): CropStage {
  return ripeGroup(named)
}

export function treeAtlasStage(stage: 'trunk' | 'grow' | 'unripe' | 'ripe', named: boolean): TreeAtlasStage {
  return stage === 'ripe' ? ripeGroup(named) : stage
}
