import { useState } from 'react'
import { formatEval, type ReviewedMove } from './analysis'
import { isNotable, KINDS } from './kinds'
import { moveLabel } from './format'

/** White's winning chances through the game. Tap or hover anywhere to inspect a move. */
export function EvalGraph({ reviewed, total, ply, onPick }: { reviewed: ReviewedMove[]; total: number; ply: number; onPick: (ply: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const x = (n: number) => (n / total) * 100
  const wins = [reviewed[0]?.winBefore ?? 50, ...reviewed.map((r) => r.win)]
  const line = wins.map((w, i) => `${x(i)},${100 - w}`).join(' L')
  const plyAt = (e: React.PointerEvent | React.MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    return Math.max(1, Math.min(reviewed.length, Math.round(((e.clientX - box.left) / box.width) * total)))
  }
  const shown = hover ? reviewed[hover - 1] : undefined

  return (
    <div className="graph-wrap">
      <div
        className="graph"
        onPointerMove={(e) => reviewed.length && setHover(plyAt(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => reviewed.length && onPick(plyAt(e))}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="White’s winning chances after each move">
          <path d={`M${line} L${x(wins.length - 1)},100 L0,100 Z`} fill="#fff" />
          <line x1="0" x2="100" y1="50" y2="50" stroke="#8a97a1" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {ply > 0 && <line x1={x(ply)} x2={x(ply)} y1="0" y2="100" stroke="#4c9bd0" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          {hover && <line x1={x(hover)} x2={x(hover)} y1="0" y2="100" stroke="#4c9bd0" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </svg>
        {reviewed.map((r, i) => isNotable(r.kind) && <i key={i} style={{ left: `${x(i + 1)}%`, top: `${100 - r.win}%`, background: KINDS[r.kind].color }} />)}
      </div>
      <p className="muted graph-note">
        {shown ? `${moveLabel(shown.move)}: ${KINDS[shown.kind].label.toLowerCase()}, ${formatEval(shown.move.after, shown.after)}` : 'White is ahead when the graph is high. Tap a point to jump there.'}
      </p>
    </div>
  )
}
