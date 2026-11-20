import { m } from '../../../paraglide/messages.js'
import { ANIMALS, type AnimalKind } from '../../defs/animals.ts'
import type { Animal } from '../animal.ts'
import type { AnimalHouse } from '../building.ts'

export const ANIMAL_NAME: { readonly [K in AnimalKind]: { one: () => string; many: () => string; house: () => string } } = {
  chicken: { one: m.names_animal_chicken, many: m.names_animals_chicken, house: m.names_building_chicken_coop },
}

const HEN_NAMES: readonly (() => string)[] = [
  m.names_hen_0,
  m.names_hen_1,
  m.names_hen_2,
  m.names_hen_3,
  m.names_hen_4,
  m.names_hen_5,
  m.names_hen_6,
  m.names_hen_7,
  m.names_hen_8,
  m.names_hen_9,
  m.names_hen_10,
  m.names_hen_11,
  m.names_hen_12,
  m.names_hen_13,
  m.names_hen_14,
  m.names_hen_15,
  m.names_hen_16,
  m.names_hen_17,
  m.names_hen_18,
  m.names_hen_19,
  m.names_hen_20,
  m.names_hen_21,
  m.names_hen_22,
  m.names_hen_23,
  m.names_hen_24,
  m.names_hen_25,
  m.names_hen_26,
  m.names_hen_27,
  m.names_hen_28,
  m.names_hen_29,
  m.names_hen_30,
  m.names_hen_31,
  m.names_hen_32,
  m.names_hen_33,
  m.names_hen_34,
  m.names_hen_35,
  m.names_hen_36,
  m.names_hen_37,
  m.names_hen_38,
  m.names_hen_39,
]

export function animalName(a: Animal): string {
  return HEN_NAMES[a.name]()
}

export function houseCount(h: AnimalHouse): string {
  return m.hud_animals_count({ n: h.animals.length, cap: ANIMALS[h.animal].houseCap, animals: ANIMAL_NAME[h.animal].many() })
}

export function houseLook(h: AnimalHouse): string[] {
  const head = [ANIMAL_NAME[h.animal].house(), houseCount(h)]
  return h.waiting ? [...head, m.prompt_house_waiting({ animals: ANIMAL_NAME[h.animal].many() })] : head
}
