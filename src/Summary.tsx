import { accuracy, isError, phaseOf, type Phase, type ReviewedMove } from './analysis'
import { EvalGraph } from './EvalGraph'
import { moveLabel } from './format'
import { Badge, KIND_ORDER, KINDS } from './kinds'

type Props = {
  white: string
  black: string
  side: 'white' | 'black'
  reviewed: ReviewedMove[]
  total: number
  ply: number
  onPick: (ply: number) => void
  onLesson: (id: string) => void
}

const PHASES: Phase[] = ['Opening', 'Middlegame', 'Endgame']
const LESSONS = [
  { theme: 'hanging', id: 'hangingPiece', label: 'a loose piece' },
  { theme: 'mate', id: 'mateIn1', label: 'a checkmate' },
  { theme: 'fork', id: 'fork', label: 'a fork' },
]
const show = (n: number | undefined) => (n === undefined ? '–' : n.toFixed(1))

export function Summary({ white, black, side, reviewed, total, ply, onPick, onLesson }: Props) {
  const done = reviewed.length === total
  const mine = side === 'white' ? 'w' : 'b'
  const errors = reviewed.filter((r) => isError(r.kind) && r.move.color === mine)
  // Suggest the lesson for the reader's most common kind of error.
  const topic = LESSONS.map((l) => ({ ...l, n: errors.filter((r) => r.theme === l.theme).length })).sort((a, b) => b.n - a.n)[0]
  const drop = (r: ReviewedMove) => Math.abs(r.winBefore - r.win)
  const worst = errors.length ? errors.reduce((a, b) => (drop(b) > drop(a) ? b : a)) : undefined
  const opening = reviewed.findLast((r) => r.opening)?.opening
  const count = (kind: string, color: string) => reviewed.filter((r) => r.kind === kind && r.move.color === color).length

  return (
    <div className="summary">
      <EvalGraph reviewed={reviewed} total={total} ply={ply} onPick={onPick} />
      {done && worst && (
        <p>
          Your biggest turning point was{' '}
          <button className="link" onClick={() => onPick(reviewed.indexOf(worst) + 1)}>{moveLabel(worst.move)}</button>, {worst.kind === 'miss' ? 'a missed chance' : KINDS[worst.kind].phrase.replace('is ', '')}.
        </p>
      )}
      {done && !errors.length && <p>No mistakes found. Well played!</p>}
      {opening && <p className="muted">Opening: {opening}</p>}

      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">{white}{mine === 'w' && <small>you</small>}</th>
            <td />
            <th scope="col">{black}{mine === 'b' && <small>you</small>}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="accuracy">
            <th scope="row">Accuracy</th>
            <td>{done ? show(accuracy(reviewed, 'w')) : '…'}</td>
            <td />
            <td>{done ? show(accuracy(reviewed, 'b')) : '…'}</td>
          </tr>
          {KIND_ORDER.map((k) => (
            <tr key={k} data-row={k}>
              <th scope="row">{KINDS[k].label}</th>
              <td>{count(k, 'w')}</td>
              <td><Badge kind={k} size={22} /></td>
              <td>{count(k, 'b')}</td>
            </tr>
          ))}
        </tbody>
        {done && (
          <tbody className="phases">
            <tr><th scope="rowgroup" colSpan={4}>Accuracy by phase</th></tr>
            {PHASES.filter((p) => reviewed.some((r) => phaseOf(r.move) === p)).map((p) => (
              <tr key={p}>
                <th scope="row">{p}</th>
                <td>{show(accuracy(reviewed, 'w', p))}</td>
                <td />
                <td>{show(accuracy(reviewed, 'b', p))}</td>
              </tr>
            ))}
          </tbody>
        )}
      </table>
      {topic.n > 0 && (
        <p className="tip">
          Errors involving {topic.label}: {topic.n} of {errors.length}. <button className="link" onClick={() => onLesson(topic.id)}>Practice this</button>
        </p>
      )}
    </div>
  )
}
