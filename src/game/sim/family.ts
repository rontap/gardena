import { DEPRECATED_SKILL_IDS, SKILLS, SKILL_IDS, type SkillDef } from '../defs/skills.ts'
import type { SkillId } from './ids.ts'
import type { World } from './world.ts'

export function initFamily(w: World): void {
  w.family.owned.clear()
}

export function skillOpen(w: World, id: SkillId): boolean {
  const parent = SKILLS[id].parent
  return parent === null || w.skillTier(parent) >= 1
}

export function skillKnown(w: World, id: SkillId): boolean {
  const { parent, gate } = SKILLS[id]
  const researched = gate.kind === 'none' || w.done.has(gate.id)
  return !DEPRECATED_SKILL_IDS.includes(id) && researched && (parent === null || skillOpen(w, parent))
}

export function pickSkillBody(w: World, id: SkillId): void {
  if (w.local !== 0) return
  if (!skillKnown(w, id) || !skillOpen(w, id)) return
  const def: SkillDef = SKILLS[id]
  const have = w.skillTier(id)
  if (have >= def.maxTier) return
  const rank = have + 1
  if (w.points < rank) return
  w.points -= rank
  w.family.owned.set(id, rank)
  w.ping()
}

export function unlockAllSkillsBody(w: World): void {
  SKILL_IDS.forEach(id => {
    w.family.owned.set(id, SKILLS[id].maxTier)
  })
  w.ping()
}
