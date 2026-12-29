import { useEffect, useRef, useState } from 'react'
import type { Move } from 'chess.js'
import { bookMoves, comment, formatEval, gradeMove, isError, playLine, reviewMove, type Kind, type ReviewedMove } from './analysis'
import { Board, type Arrow } from './Board'
import { Engine } from './engine'
import { Badge, isNotable, KINDS } from './kinds'
import { Summary } from './Summary'

export type Game = { moves: Move[]; white: string; black: string; side: 'white' | 'black' }

let engine: Engine | undefined
const getEngine = () => (engine ??= new Engine())

/** Something other than the game itself on the board: a retry, the best move, or a line being played out. */
type Detour = { mode: 'trying' | 'checking' | 'wrong' | 'result' | 'line'; fen: string; text: string; last?: string; kind?: Kind; queue?: Move[] }

const GREEN = '#2f9e5b'
const ORANGE = '#e08a1e'

export function Review({ game, onBack, onLesson }: { game: Game; onBack: () => void; onLesson: () => void }) {
  const { moves } = game
  const [side, setSide] = useState(game.side)
  const [reviewed, setReviewed] = useState<ReviewedMove[]>([])
  const [error, setError] = useState('')
  const [ply, setPly] = useState(0) // number of moves played on the board
  const [stepping, setStepping] = useState(false) // phones show either the summary or the board
  const [detour, setDetour] = useState<Detour | null>(null)
  const strip = useRef<HTMLOListElement>(null)

  useEffect(() => {
    let cancelled = false
    async function run() {
      const openings = moves[0].before.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w') ? (await import('./openings.json')).default : {}
      const book = bookMoves(moves, openings)
      const results: ReviewedMove[] = []
      let before = await getEngine().analyse(moves[0].before)
      for (const [i, m] of moves.entries()) {
        if (cancelled) return
        const after = await getEngine().analyse(m.after)
        results.push(reviewMove(m, before, after, moves[i - 1], book[i]))
        if (!cancelled) setReviewed([...results])
        before = after
      }
    }
    run().catch((e: Error) => {
      engine = undefined // start a fresh engine next time
      if (!cancelled) setError(e.message)
    })
    return () => {
      cancelled = true
    }
  }, [moves])

  const go = (n: number) => {
    setDetour(null)
    setStepping(true)
    setPly(Math.max(0, Math.min(moves.length, n)))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(ply - 1)
      if (e.key === 'ArrowRight') go(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  // Keep the current move centred in the strip without scrolling the page.
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('.on')
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - strip.current.clientWidth / 2 + el.offsetWidth / 2 })
  }, [ply, stepping])
  // Play a line out one move at a time.
  useEffect(() => {
    if (detour?.mode !== 'line' || !detour.queue?.length) return
    const [next, ...queue] = detour.queue
    const timer = setTimeout(() => setDetour({ ...detour, fen: next.after, last: next.from + next.to, queue }), 900)
    return () => clearTimeout(timer)
  }, [detour])

  const mine = side === 'white' ? 'w' : 'b'
  const current = ply > 0 ? reviewed[ply - 1] : undefined
  const isMine = current?.move.color === mine
  const bad = !!current && isError(current.kind)
  const done = reviewed.length === moves.length
  const nextError = reviewed.findIndex((r, i) => i >= ply && r.move.color === mine && isError(r.kind)) + 1
  const note = current && comment(current, isMine)
  const latest = current ?? reviewed[0]
  const win = current ? current.win : (latest?.winBefore ?? 50)
  const score = current ? formatEval(current.move.after, current.after) : latest ? formatEval(latest.move.before, latest.before) : '0.00'
  const canShowBest = !!current?.best && current.best !== current.uci

  const arrows: Arrow[] = []
  if (current && note && !detour) {
    for (const to of note.targets) arrows.push({ from: current.move.to, to, color: ORANGE })
    if (bad && current.after.pv[0]) arrows.push({ from: current.after.pv[0].slice(0, 2), to: current.after.pv[0].slice(2, 4), color: ORANGE })
    // Don't give away the answer to the reader's own errors: they can retry those first.
    if (canShowBest && current.kind !== 'book' && !(bad && isMine)) arrows.push({ from: current.best!.slice(0, 2), to: current.best!.slice(2, 4), color: GREEN })
  }

  function showBest() {
    if (!current?.best) return
    const [m] = playLine(current.move.before, [current.best])
    setDetour({ mode: 'result', fen: m.after, last: current.best, kind: 'best', text: `${m.san} was the best move, instead of ${current.move.san}.` })
  }
  function showLine() {
    if (!current) return
    const queue = playLine(current.move.after, current.after.pv.slice(0, 4))
    setDetour({ mode: 'line', fen: current.move.after, last: current.uci, queue, text: `How play could go on: ${queue.map((m) => m.san).join(' ')}` })
  }
  async function tryMove(uci: string) {
    if (!current) return
    const { before, best, bestSan } = current
    const [m] = playLine(current.move.before, [uci])
    if (uci === best) return setDetour({ mode: 'result', fen: m.after, last: uci, kind: 'best', text: `${m.san} is the best move. Well found!` })
    setDetour({ mode: 'checking', fen: m.after, last: uci, text: `Checking ${m.san}…` })
    let result: Detour
    try {
      // Other moves can be just as good, so grade the move instead of demanding the engine's favourite.
      const bad = gradeMove(m, before, await getEngine().analyse(m.after))
      result = bad
        ? { mode: 'wrong', fen: m.before, text: `${m.san} isn’t it. Try again.` }
        : { mode: 'result', fen: m.after, last: uci, kind: 'good', text: `${m.san} is a good move too. The engine’s first choice was ${bestSan}.` }
    } catch (e) {
      result = { mode: 'wrong', fen: m.before, text: (e as Error).message }
    }
    // Ignore the answer if the player has moved on meanwhile.
    setDetour((d) => (d?.mode === 'checking' && d.fen === m.after ? result : d))
  }

  const canPlay = detour?.mode === 'trying' || detour?.mode === 'wrong'
  const lastMove = moves[ply - 1]

  return (
    <div className={`review ${stepping ? 'stepping' : ''}`}>
      <div className="play">
        <div className="evalbar" role="img" aria-label={`Evaluation ${score}. White’s winning chances: ${Math.round(win)}%`}>
          <div style={{ width: `${win}%` }} />
          <span className={win < 14 ? 'light' : ''}>{score}</span>
        </div>
        <Board
          fen={detour?.fen ?? lastMove?.after ?? moves[0].before}
          side={side}
          last={detour ? detour.last : lastMove && lastMove.from + lastMove.to}
          kind={detour ? detour.kind : current?.kind}
          arrows={arrows}
          onMove={canPlay ? tryMove : undefined}
        />
        <ol className="moves" ref={strip}>
          {moves.map((m, i) => {
            const kind = reviewed[i]?.kind
            const notable = kind && isNotable(kind)
            return (
              <li key={i}>
                {(m.color === 'w' || i === 0) && <span className="num">{m.before.split(' ')[5]}{m.color === 'w' ? '.' : '…'}</span>}
                <button className={ply === i + 1 ? 'on' : ''} onClick={() => go(i + 1)}>
                  {notable && <Badge kind={kind} size={18} />}
                  {m.san}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="actions">
          <button onClick={() => go(ply - 1)} disabled={ply === 0} aria-label="Previous move">◀</button>
          {bad && isMine ? (
            <button onClick={() => setDetour({ mode: 'trying', fen: current.move.before, text: 'Find a better move on the board.' })}>Retry</button>
          ) : null}
          <button onClick={showBest} disabled={!canShowBest}>Best</button>
          <button onClick={showLine} disabled={!current?.after.pv.length}>Show</button>
          <button className="primary" onClick={() => go(ply + 1)} disabled={ply === moves.length}>{ply === 0 ? 'Start' : 'Next'}</button>
        </div>
        <div className="card" aria-live="polite">
          {detour ? (
            <>
              <p>{detour.text}</p>
              <button onClick={() => setDetour(null)}>Back to the game</button>
            </>
          ) : current && note ? (
            <>
              <strong className="verdict">
                <Badge kind={current.kind} size={24} />
                <span>{current.move.san} {KINDS[current.kind].phrase}</span>
                <span className="score">{score}</span>
              </strong>
              <p>{note.text}</p>
            </>
          ) : (
            <p>{ply === 0 ? 'Step through the game with Next, or tap any move.' : 'Still analyzing this move…'}</p>
          )}
          {!detour && nextError > 0 && <button className="link" onClick={() => go(nextError)}>Skip to my next mistake</button>}
        </div>
        <button className="link phone-only" onClick={() => setStepping(false)}>← Summary</button>
      </div>

      <div className="panel">
        <button className="link" onClick={onBack}>← All games</button>
        <h2>{game.white} vs {game.black}</h2>
        <p className="muted">
          Reviewing {side === 'white' ? 'White' : 'Black'}’s moves as yours. <button className="link" onClick={() => setSide(side === 'white' ? 'black' : 'white')}>Switch side</button>
        </p>
        {error && <p className="error">{error}</p>}
        {!done && !error && (
          <label className="progress">
            Analyzing move {reviewed.length} of {moves.length}
            <progress value={reviewed.length} max={moves.length} />
          </label>
        )}
        <button className="primary phone-only start" onClick={() => go(Math.max(1, ply))}>{ply ? 'Continue review' : 'Start review'}</button>
        <Summary white={game.white} black={game.black} side={side} reviewed={reviewed} total={moves.length} ply={ply} onPick={go} onLesson={onLesson} />
      </div>
    </div>
  )
}
