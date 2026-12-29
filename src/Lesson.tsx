import { useState } from 'react'
import { Board } from './Board'
import { exercises, hangingLesson as lesson } from './exercises'
import { playLine } from './analysis'

export function Lesson() {
  const [i, setI] = useState(0)
  const [state, setState] = useState<{ solved: boolean; text: string; fen?: string }>({ solved: false, text: '' })
  const ex = exercises[i]
  const goTo = (n: number) => {
    setI(n)
    setState({ solved: false, text: '' })
  }
  const answer = (uci: string) =>
    setState(
      ex.answers.includes(uci)
        ? { solved: true, text: ex.right, fen: playLine(ex.fen, [uci])[0].after }
        : { solved: false, text: `Not this one. ${ex.hint}` },
    )

  return (
    <>
      <section className="intro">
        <h2>{lesson.title}</h2>
        {lesson.intro.map((p) => <p key={p}>{p}</p>)}
        <ol>{lesson.questions.map((q) => <li key={q}>{q}</li>)}</ol>
        <p>{lesson.outro}</p>
      </section>
    <div className="review">
      <div className="board">
        <Board fen={state.fen ?? ex.fen} side={ex.fen.split(' ')[1] === 'w' ? 'white' : 'black'} onMove={state.solved ? undefined : answer} />
      </div>
      <div className="panel">
        <div className="card" aria-live="polite">
          <strong>Exercise {i + 1} of {exercises.length}</strong>
          <p>{ex.prompt}</p>
          {state.text && <p className={state.solved ? 'good' : 'error'}>{state.solved ? `Correct! ${state.text}` : state.text}</p>}
          {state.solved && i < exercises.length - 1 && <button className="primary" onClick={() => goTo(i + 1)}>Next exercise</button>}
          {state.solved && i === exercises.length - 1 && (
            <>
              <p>Lesson complete. Ask those two questions before every move in your next game.</p>
              <button onClick={() => goTo(0)}>Start again</button>
            </>
          )}
        </div>
      </div>
    </div>
    </>
  )
}
