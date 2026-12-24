import { useState } from 'react'
import { m } from '../../paraglide/messages.js'

const SIDES = ['turn-dark', 'turn-lit', 'turn-dark', 'turn-lit'] as const

export function Turn({ on }: { on: boolean }) {
  const [held, setHeld] = useState(on)
  if (on && !held) setHeld(true)
  if (!held) return undefined
  return (
    <div
      role="status"
      aria-label={m.hud_loading()}
      data-turn
      className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-grass-dark ${on ? '' : 'turn-out'}`}
      onAnimationEnd={e => {
        if (e.target === e.currentTarget && !on) setHeld(false)
      }}
    >
      <div className="turn-cube">
        <div className="turn-face turn-top" />
        {SIDES.map((shade, i) => (
          <div key={i} className={`turn-face ${shade}`} style={{ transform: `rotateY(${i * 90}deg) translateZ(var(--turn-half))` }} />
        ))}
      </div>
    </div>
  )
}
