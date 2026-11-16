// COMMANDMENT: never test specifically for versions, ever. expect(GAME_VERSION).toBe is disallowed.
import { describe, expect, it, test } from 'vitest'
import { RESEARCH, SKUS } from '../defs/research.ts'
import { DEPRECATED_SKILL_IDS, SKILLS, SKILL_IDS } from '../defs/skills.ts'
import type { ResearchId, SkuId } from '../sim/ids.ts'
import { buildTree, keyFromDomId, keyOfGrant, keyOfResearch, researchIds } from './techtree.ts'

const tree = buildTree()

describe('research.techtree', () => {
  test('#debug-techtree omits SKUs `skuShown` false: `buy-or` `buy-and` `buy-water-system`.', () => {
    const ids = [...tree.nodes.values()].flatMap(n => n.leaves.filter(l => l.kind === 'sku').map(l => l.id))
    expect(ids).not.toContain('buy-or')
    expect(ids).not.toContain('buy-and')
    expect(ids).not.toContain('buy-water-system')
  })
})

describe('techtree', () => {
  it('holds every research exactly once', () => {
    expect(tree.nodes.size).toBe(researchIds().length)
    for (const id of researchIds()) expect(tree.nodes.get(id)?.id).toBe(id)
  })

  it('reaches every research from a root', () => {
    const roots = new Set(tree.roots)
    for (const id of researchIds()) {
      const seen = new Set<ResearchId>([id])
      const queue = [id]
      let hit = roots.has(id)
      while (queue.length > 0 && !hit) {
        const next = queue.shift()
        if (next === undefined) break
        for (const p of tree.nodes.get(next)?.parents ?? []) {
          if (seen.has(p)) continue
          seen.add(p)
          if (roots.has(p)) hit = true
          queue.push(p)
        }
      }
      expect(hit, id).toBe(true)
    }
  })

  it('has no cycles', () => {
    for (const id of researchIds()) {
      expect(tree.nodes.get(id)?.ancestors).not.toContain(id)
    }
  })

  it('attaches every research-gated sku to its unlock research', () => {
    for (const id of Object.keys(SKUS) as SkuId[]) {
      if (id === 'buy-or' || id === 'buy-and' || id === 'buy-water-system') continue
      const sku = SKUS[id]
      const hits = [...tree.nodes.values()].flatMap(n =>
        n.leaves.filter(l => l.kind === 'sku' && l.id === id).map(l => ({ n, l })),
      )
      const primary = hits.filter(h => h.l.kind === 'sku' && !h.l.second)
      if (sku.unlock === 'start') expect(primary.length, id).toBe(0)
      else {
        expect(primary.length, id).toBe(1)
        expect(primary[0].n.id).toBe(sku.unlock)
      }
      const second = hits.filter(h => h.l.kind === 'sku' && h.l.second)
      const needs = sku.need === 'prize' || sku.need === 'off' ? [] : sku.need.filter(r => r !== sku.unlock)
      expect(second.length, id).toBe(needs.length)
      expect(second.map(h => h.n.id).sort(), id).toEqual([...needs].sort())
    }
  })

  it('attaches every research-gated skill', () => {
    for (const id of SKILL_IDS) {
      const gate = SKILLS[id].gate
      if (gate.kind !== 'research') continue
      const leaves = tree.nodes.get(gate.id)?.leaves ?? []
      expect(leaves.some(l => l.kind === 'skill' && l.id === id), id).toBe(true)
    }
  })

  it('attaches no deprecated skill', () => {
    const skills = [...tree.nodes.values()].flatMap(n => n.leaves.filter(l => l.kind === 'skill').map(l => l.id))
    for (const id of DEPRECATED_SKILL_IDS) expect(skills.includes(id), id).toBe(false)
  })

  it('attaches every grant', () => {
    for (const id of researchIds()) {
      const grants = (tree.nodes.get(id)?.leaves ?? []).filter(l => l.kind === 'grant')
      expect(grants.length, id).toBe(RESEARCH[id].grants.length)
    }
  })

  it('counts a diamond ancestor once', () => {
    const n = tree.nodes.get('unlock-smart-irrigation')
    expect(n?.parents).toEqual(['unlock-advanced-sensors'])
    expect(n?.ancestors.slice().sort()).toEqual(
      ['unlock-advanced-sensors', 'unlock-irrigation', 'unlock-sensors'].sort(),
    )
    const sum = (f: 'cost' | 'seconds') =>
      RESEARCH['unlock-smart-irrigation'][f] +
      RESEARCH['unlock-advanced-sensors'][f] +
      RESEARCH['unlock-sensors'][f] +
      RESEARCH['unlock-irrigation'][f]
    expect(n?.totalCost).toBe(sum('cost'))
    expect(n?.totalSeconds).toBe(sum('seconds'))
  })

  it('charges a root only its own cost', () => {
    for (const id of tree.roots) {
      expect(tree.nodes.get(id)?.totalCost).toBe(RESEARCH[id].cost)
      expect(tree.nodes.get(id)?.totalSeconds).toBe(RESEARCH[id].seconds)
    }
  })

  it('round-trips every node key through the mermaid dom id', () => {
    const keys = [
      ...researchIds().map(keyOfResearch),
      ...researchIds().flatMap(id => RESEARCH[id].grants.map((_, i) => keyOfGrant(id, i))),
    ]
    for (const k of keys) {
      expect(keyFromDomId(`flowchart-${k}-0`), k).toBe(k)
      expect(keyFromDomId(`tt-a1b2c3-flowchart-${k}-17`), k).toBe(k)
    }
  })
})
