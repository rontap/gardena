import { m } from '../../paraglide/messages.js'
import type { World } from '../sim/world.ts'
import { SKILL_POINT } from '../view/svgs.ts'
import { TreePanel } from './tree-panel.tsx'

export function Family({ world, onClose }: { world: World; onClose: () => void }) {
  const n = world.points
  return (
    <TreePanel
      world={world}
      onClose={onClose}
      kind="skill"
      title={m.family_title()}
      footer={
        <div className={`flex items-center gap-1.5 text-sm ${n > 0 ? 'font-semibold text-ink' : 'text-ink/55'}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" dangerouslySetInnerHTML={{ __html: SKILL_POINT }} />
          <span className="tabular-nums">{n}</span>
          <span>{n === 1 ? m.family_point_one() : m.family_point_many()}</span>
        </div>
      }
    />
  )
}
