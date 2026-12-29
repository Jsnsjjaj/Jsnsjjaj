import { useEffect, useMemo, useRef, useState } from 'react'
import type { Move } from 'chess.js'
import { gradeMove, playLine, remark } from './analysis'
import { Board, type Arrow } from './Board'
import type { Drill } from './course'
import { analyse } from './engine'

const GREEN = '#2f9e5b'

/** Teaches one line on the board, one move at a time. */
export function Trainer({ drill, onDone }: { drill: Drill; onDone: (missed: boolean) => void }) {
  const { mode, you, notes } = drill
  const moves = useMemo(() => playLine(drill.fen, drill.line), [drill])
  const [at, setAt] = useState(0) // moves played so far
  const [other, setOther] = useState<Move>() // a different move that also solves it
  const [wrong, setWrong] = useState('')
  const [hints, setHints] = useState(0)
  const [checking, setChecking] = useState('')
  const missed = useRef(false)

  const last = other ?? moves[at - 1]
  const next = moves[at]
  const done = !!other || at === moves.length
  const yourTurn = !done && next.color === you

  // The other side answers by itself, after a pause long enough to see it.
  useEffect(() => {
    if (done || yourTurn || mode === 'watch') return
    const timer = setTimeout(() => setAt(at + 1), at === 0 ? 900 : 700)
    return () => clearTimeout(timer)
  }, [at, done, yourTurn, mode])

  function advance() {
    setWrong('')
    setHints(0)
    setAt(at + 1)
  }

  function play(uci: string) {
    if (uci === drill.line[at]) return advance()
    const [m] = playLine(next.before, [uci])
    if (m.san.endsWith('#') || (at === 0 && drill.also?.includes(uci))) {
      setWrong('')
      return setOther(m)
    }
    if (drill.instead) return void judge(m, uci)
    if (mode === 'guided') return setWrong(`${m.san} is a different line. Follow the arrow for this one.`)
    missed.current = true
    if (notes) return setWrong(`${m.san} isn’t the move in this line. ${notes[at]}`)
    setWrong(`${m.san} isn’t it.`)
    // Show what's wrong with it, if the player is still on this move when the engine answers.
    analyse(m.after)
      .then((e) => {
        const reply = e.pv[0] ? playLine(m.after, [e.pv[0]])[0].san : ''
        setWrong((w) => (w === `${m.san} isn’t it.` && reply ? `${m.san} isn’t it: your opponent has ${reply}.` : w))
      })
      .catch(() => {})
  }

  /** Positions from real games have many good moves, so ask the engine whether this one is a mistake. */
  async function judge(m: Move, uci: string) {
    if (uci === drill.instead) {
      missed.current = true
      return setWrong(`${m.san} is what you played in the game. Look for something else.`)
    }
    setWrong('')
    setChecking(m.san)
    try {
      const [before, after] = [await analyse(m.before), await analyse(m.after)]
      const grade = gradeMove(m, before, after)
      if (!grade || grade === 'inaccuracy') setOther(m)
      else {
        missed.current = true
        const reply = after.pv[0] ? playLine(m.after, [after.pv[0]])[0].san : ''
        setWrong(`${m.san} isn’t it${reply ? `: your opponent has ${reply}` : ''}.`)
      }
    } catch (e) {
      setWrong((e as Error).message)
    }
    setChecking('')
  }

  const side = you === 'w' ? 'white' : 'black'
  const name = (m: Move) => (m.color === 'w' ? 'White' : 'Black')
  const arrows: Arrow[] = yourTurn && (mode === 'guided' || hints > 2) ? [{ from: next.from, to: next.to, color: GREEN }] : []
  const hint = notes?.[at] ?? drill.hint

  /** What the last move did. */
  const comment = (i: number) => (other ? remark(other) : (notes?.[i] ?? remark(moves[i], moves[i - 1])))

  return (
    <div className="trainer">
      <Board
        fen={last?.after ?? drill.fen}
        side={side}
        last={last && last.from + last.to}
        arrows={arrows}
        hint={yourTurn && hints === 2 ? next.from : undefined}
        onMove={yourTurn && !checking && mode !== 'watch' ? play : undefined}
      />
      <div className="card" aria-live="polite">
        {(at === 0 || (mode === 'solve' && !done)) && <p className="prompt">{drill.prompt}</p>}
        {last && (mode !== 'solve' || last.color === you) && (
          <p className={mode === 'solve' ? 'good' : ''}>
            {mode === 'solve' ? 'Yes, ' : `${name(last)} plays `}
            <strong>{last.san}</strong>. {comment(at - 1)}
          </p>
        )}
        {mode === 'solve' && last && last.color !== you && !done && (
          <p>
            {at > 1 && moves[at - 2] && <span className="good">Yes, {moves[at - 2].san}. {notes ? '' : remark(moves[at - 2], moves[at - 3])} </span>}
            {name(last)} played <strong>{last.san}</strong>. Your move.
          </p>
        )}
        {mode === 'guided' && yourTurn && (
          <p className="turn">
            Your move: <strong>{next.san}</strong>. {notes?.[at]}
          </p>
        )}
        {checking && <p>Checking {checking}…</p>}
        {wrong && <p className="error">{wrong}</p>}
        {yourTurn && mode === 'solve' && hints > 0 && (
          <p className="tip">{hints === 1 ? hint : hints === 2 ? 'Move the highlighted piece.' : `The move is ${next.san}. Play it to continue.`}</p>
        )}
        {done && drill.done && <p>{drill.done}</p>}
        <div className="actions">
          {at > 0 && mode === 'watch' && <button onClick={() => setAt(at - 1)}>Back</button>}
          {mode === 'watch' && !done && <button className="primary" onClick={advance}>{at === 0 ? 'Show me' : 'Next move'}</button>}
          {mode === 'solve' && !done && (
            <button
              disabled={!yourTurn || hints > 2}
              onClick={() => {
                if (hints > 0) missed.current = true // the first hint is free
                setHints(hints + 1)
              }}
            >
              {hints === 0 ? 'Hint' : hints === 1 ? 'Another hint' : 'Show the move'}
            </button>
          )}
          {done && <button className="primary" onClick={() => onDone(missed.current)}>Continue</button>}
        </div>
      </div>
    </div>
  )
}
