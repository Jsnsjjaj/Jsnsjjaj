import { useEffect, useRef, useState } from 'react'
import { type Move } from 'chess.js'
import { Board } from './Board'
import { Engine } from './engine'
import { gradeMove, playLine, reviewMove, type ReviewedMove } from './analysis'

export type Game = { moves: Move[]; side: 'white' | 'black'; title: string }

let engine: Engine | undefined
const getEngine = () => (engine ??= new Engine())

type Retry = { status: 'trying' | 'checking' | 'right' | 'wrong'; fen: string; text: string }
const MARK = { inaccuracy: '?!', mistake: '?', blunder: '??' }

export function Review({ game, onBack, onLesson }: { game: Game; onBack: () => void; onLesson: () => void }) {
  const { moves } = game
  const [side, setSide] = useState(game.side)
  const [reviewed, setReviewed] = useState<ReviewedMove[]>([])
  const [error, setError] = useState('')
  const [ply, setPly] = useState(0) // number of moves played on the board
  const [retry, setRetry] = useState<Retry | null>(null)

  useEffect(() => {
    let cancelled = false
    async function run() {
      const results: ReviewedMove[] = []
      let before = await getEngine().analyse(moves[0].before)
      for (const m of moves) {
        if (cancelled) return
        const after = await getEngine().analyse(m.after)
        results.push(reviewMove(m, before, after))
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

  const boardRef = useRef<HTMLDivElement>(null)
  // On phones the buttons sit below the board, so bring it back into view when it's needed.
  const showBoard = () => boardRef.current?.scrollIntoView({ block: 'nearest' })

  const go = (n: number) => {
    setRetry(null)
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

  const current = ply > 0 ? reviewed[ply - 1] : undefined
  const mine = side === 'white' ? 'w' : 'b'
  const isMine = current?.color === mine
  const done = reviewed.length === moves.length
  const myErrors = reviewed.map((r, i) => ({ ...r, ply: i + 1 })).filter((r) => r.grade && r.color === mine)
  const count = (g: string, one: string, many: string) => {
    const n = myErrors.filter((r) => r.grade === g).length
    return `${n} ${n === 1 ? one : many}`
  }
  const hanging = myErrors.filter((r) => r.theme === 'hanging').length
  const next = myErrors.find((r) => r.ply > ply) ?? myErrors[0]
  const win = ply === 0 ? 50 : (current?.win ?? 50)

  async function tryMove(uci: string) {
    if (!current) return
    const [m] = playLine(current.fenBefore, [uci])
    if (uci === current.best) return setRetry({ status: 'right', fen: m.after, text: `${m.san} is the best move.` })
    setRetry({ status: 'checking', fen: m.after, text: `Checking ${m.san}…` })
    let result: Retry
    try {
      // Other moves can be just as good, so compare against the best one instead of demanding it.
      const before = await getEngine().analyse(current.fenBefore)
      const after = await getEngine().analyse(m.after)
      result =
        !gradeMove(m, before, after)
          ? { status: 'right', fen: m.after, text: `${m.san} is a good move too. The engine’s first choice was ${current.bestSan}.` }
          : { status: 'wrong', fen: current.fenBefore, text: `${m.san} isn’t it. Try again.` }
    } catch (e) {
      result = { status: 'wrong', fen: current.fenBefore, text: (e as Error).message }
    }
    // Ignore the answer if the player has moved on meanwhile.
    setRetry((r) => (r?.status === 'checking' && r.fen === m.after ? result : r))
  }

  const canPlay = retry?.status === 'trying' || retry?.status === 'wrong'

  return (
    <div className="review">
      <div>
        <div className="board-row" ref={boardRef}>
          <div className="evalbar" role="img" aria-label={`White’s winning chances: ${Math.round(win)}%`}>
            <div style={{ height: `${side === 'white' ? 100 - win : win}%`, background: side === 'white' ? '#333c44' : '#fff' }} />
            <div style={{ flex: 1, background: side === 'white' ? '#fff' : '#333c44' }} />
          </div>
          <div className="board">
            <Board
              fen={retry?.fen ?? (ply === 0 ? moves[0].before : moves[ply - 1].after)}
              side={side}
              last={retry || ply === 0 ? undefined : moves[ply - 1].from + moves[ply - 1].to}
              onMove={canPlay ? tryMove : undefined}
            />
          </div>
        </div>
        <div className="controls">
          <button onClick={() => go(0)} aria-label="Start">⏮</button>
          <button onClick={() => go(ply - 1)} aria-label="Previous move">◀</button>
          <button onClick={() => go(ply + 1)} aria-label="Next move">▶</button>
          <button onClick={() => go(moves.length)} aria-label="End">⏭</button>
          <button onClick={() => setSide(side === 'white' ? 'black' : 'white')}>Switch side</button>
        </div>

        {current?.grade && (
          <div className={`card ${current.grade}`} aria-live="polite">
            <strong>
              {current.san}: {current.grade}
            </strong>
            {!isMine && <p>Your opponent’s error.</p>}
            {isMine && !retry && (
              <>
                <p>{current.why}</p>
                <p>
                  <button onClick={() => { setRetry({ status: 'trying', fen: current.fenBefore, text: 'Find a better move on the board.' }); showBoard() }}>
                    Find a better move
                  </button>{' '}
                  <button onClick={() => setRetry({ status: 'right', fen: playLine(current.fenBefore, [current.best!])[0].after, text: `The best move was ${current.bestSan}.` })}>
                    Show me
                  </button>
                </p>
              </>
            )}
            {retry && (
              <>
                <p>{retry.text}</p>
                <button onClick={() => setRetry(null)}>Back to the game</button>
              </>
            )}
          </div>
        )}

      </div>

      <div className="panel">
        <button className="link" onClick={onBack}>← All games</button>
        <h2>{game.title}</h2>
        <p className="muted">Reviewing {side === 'white' ? 'White' : 'Black'}’s moves as yours.</p>
        {error && <p className="error">{error}</p>}
        {!done && !error && (
          <label className="progress">
            Analyzing move {reviewed.length} of {moves.length}
            <progress value={reviewed.length} max={moves.length} />
          </label>
        )}
        <p className="counts">
          <span className="blunder">{count('blunder', 'blunder', 'blunders')}</span>
          <span className="mistake">{count('mistake', 'mistake', 'mistakes')}</span>
          <span className="inaccuracy">{count('inaccuracy', 'inaccuracy', 'inaccuracies')}</span>
        </p>
        {next && next.ply !== ply && <button className="primary" onClick={() => { go(next.ply); showBoard() }}>{ply === 0 ? 'Show my first mistake' : 'Next mistake'}</button>}
        {done && !myErrors.length && <p>No mistakes found. Well played!</p>}
        {hanging > 0 && (
          <p className="tip">
            Errors involving a loose piece: {hanging} of {myErrors.length}.{' '}
            <button className="link" onClick={onLesson}>Take the hanging pieces lesson</button>
          </p>
        )}

        <ol className="moves">
          {moves.map((m, i) => {
            const grade = reviewed[i]?.grade
            return (
              <li key={i}>
                {(m.color === 'w' || i === 0) && <span className="num">{m.before.split(' ')[5]}{m.color === 'w' ? '.' : '…'}</span>}
                <button className={`${grade ?? ''} ${ply === i + 1 ? 'on' : ''}`} onClick={() => { go(i + 1); showBoard() }}>
                  {m.san}
                  {grade && MARK[grade]}
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
