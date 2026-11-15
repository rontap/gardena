export const HIVE_REACH = 2
export const HONEY_SECONDS = 600
export const HONEY_KIND_CUT = 0.1
export const HONEY_CUT_MAX = 0.9
export const HIVE_SECONDS = 600
export const HIVE_KIND_CUT = 0.025
export const HONEY_SUGAR = 4
export const HONEY_SALE = 13
export const HIVE_VAR_BONUS = 0.025

export function honeySeconds(kinds: number): number {
  const cut = kinds * HONEY_KIND_CUT
  return HONEY_SECONDS * (1 - (cut < HONEY_CUT_MAX ? cut : HONEY_CUT_MAX))
}

export function hiveSeconds(kinds: number): number {
  return HIVE_SECONDS * (1 - kinds * HIVE_KIND_CUT)
}
