import { m } from '../../paraglide/messages.js'
import { RESEARCH } from '../defs/research.ts'
import type { World } from '../sim/world.ts'
import { useRefresh } from './cycle.ts'
import { Bar } from './frame.tsx'
import { TreePanel } from './tree-panel.tsx'

export function Research({ world, onClose }: { world: World; onClose: () => void }) {
  useRefresh()
  const job = world.job
  return (
    <TreePanel
      world={world}
      onClose={onClose}
      kind="research"
      title={m.names_role_research()}
      footer={
        job.kind === 'run' ? (
          <div className="flex flex-col gap-1.5">
            <div className="text-sm text-ink/55">
              {m.hud_research_run({ name: RESEARCH[job.id].name, secs: Math.ceil(world.realSeconds(job.left)) })}
            </div>
            <Bar
              value={(RESEARCH[job.id].seconds - job.left) / RESEARCH[job.id].seconds}
              color="bg-leaf"
              className="h-3"
            />
          </div>
        ) : (
          <div className="text-sm text-ink/55">{m.hud_research_idle()}</div>
        )
      }
    />
  )
}
