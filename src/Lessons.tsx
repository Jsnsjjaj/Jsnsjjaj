import { useEffect, useState } from 'react'
import { defaultPieces } from 'react-chessboard'
import type { PieceSymbol } from 'chess.js'
import type { Checkup } from './checkup'
import type { GameSummary } from './chesscom'
import { findVariation, loadFixed, loadProgress, OPENING_PARTS, openingCourse, saveDone, saveFixed, THEME_PARTS, themeCourse, type Course, type Drill, type Progress, type Puzzle } from './course'
import { openings } from './openingLessons'
import { Plan } from './Plan'
import { mistakesFor } from './profile'
import { themes, type Category } from './themes'
import { Trainer } from './Trainer'

const GROUPS = ['For you', 'Openings', 'Gambits', 'Mate in 1–4', 'Tactics', 'Mate patterns', 'Attacking', 'Endgames'] as const
type Group = (typeof GROUPS)[number]

type Props = {
  /** A theme id, an opening id, or "opening/variation". */
  open: string | null
  onOpen: (id: string | null) => void
  games: GameSummary[] | null
  checkup: Checkup
  onFindGames: () => void
}

export function Lessons({ open, onOpen, games, checkup, onFindGames }: Props) {
  const [group, setGroup] = useState<Group>('For you')
  const [fixed, setFixed] = useState(loadFixed)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [puzzles, setPuzzles] = useState<Record<string, Puzzle[]>>()
  const [error, setError] = useState('')

  const theme = themes.find((t) => t.id === open)
  const opening = openings.find((o) => o.id === open)
  const variation = open ? findVariation(open) : undefined

  useEffect(() => {
    if (!theme || puzzles) return
    import('./puzzles.json').then((m) => setPuzzles(m.default as unknown as Record<string, Puzzle[]>)).catch(() => setError('The puzzles could not be loaded. Check your connection and try again.'))
  }, [theme, puzzles])
  useEffect(() => {
    window.scrollTo(0, 0) // no implicit return: newer browsers return a promise, which React would take for a cleanup
  }, [open])

  const finish = (id: string, part: number) => setProgress((p) => saveDone(p, id, part))
  const count = (id: string) => progress[id]?.length ?? 0

  if (theme) {
    // Mistakes you haven't put right yet come first.
    const own = mistakesFor(checkup.reports, theme.id).sort((a, b) => Number(fixed.includes(a.key)) - Number(fixed.includes(b.key)))
    if (!puzzles) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>
    return <CourseView key={theme.id} course={themeCourse(theme, puzzles[theme.id], own)} done={progress[theme.id] ?? []} onFinish={finish} onFixed={(key) => setFixed((f) => saveFixed(f, key))} onBack={() => onOpen(null)} />
  }
  if (variation) {
    const { opening: o, variation: v } = variation
    const back = () => (group === 'Gambits' ? onOpen(null) : onOpen(o.id))
    return <CourseView key={v.id} course={openingCourse(v, o.name)} done={progress[v.id] ?? []} onFinish={finish} onBack={back} />
  }

  const line = (o: (typeof openings)[number], v: (typeof o.variations)[number], full: boolean) => (
    <li key={v.id}>
      <button className="line" onClick={() => onOpen(v.id)}>
        <strong>{full ? `${o.name}: ${v.name}` : v.name}</strong>
        <span className="tags">
          <span>{v.side === 'w' ? 'Play as White' : 'Play as Black'}</span>
          {v.gambit && <span className="gambit">Gambit</span>}
        </span>
        <span className="muted">{v.idea}</span>
        <Bar value={count(v.id)} max={OPENING_PARTS.length} />
      </button>
    </li>
  )

  if (opening) {
    return (
      <div className="library">
        <button className="link" onClick={() => onOpen(null)}>← All lessons</button>
        <h2>{opening.name}</h2>
        <p>{opening.idea}</p>
        <ul className="lines">{opening.variations.map((v) => line(opening, v, false))}</ul>
      </div>
    )
  }

  return (
    <div className="library">
      <h2>What do you want to work on?</h2>
      <div className="chips" role="group" aria-label="Lesson type">
        {GROUPS.map((g) => (
          <button key={g} className={g === group ? 'on' : ''} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      {group === 'For you' ? (
        <Plan games={games} checkup={checkup} fixed={fixed} onOpen={onOpen} onFindGames={onFindGames} />
      ) : group === 'Gambits' ? (
        <ul className="lines">{openings.flatMap((o) => o.variations.filter((v) => v.gambit).map((v) => line(o, v, true)))}</ul>
      ) : (
        <ul className="tiles">
          {group === 'Openings'
            ? openings.map((o) => (
                <Tile
                  key={o.id}
                  name={o.name}
                  icon={o.side === 'w' ? 'wK' : 'bK'}
                  detail={o.side === 'w' ? 'As White' : 'As Black'}
                  value={o.variations.reduce((n, v) => n + count(v.id), 0)}
                  max={o.variations.length * OPENING_PARTS.length}
                  onClick={() => onOpen(o.id)}
                />
              ))
            : themes
                .filter((t) => t.category === (group as Category))
                .map((t) => <Tile key={t.id} name={t.name} icon={`b${t.icon.toUpperCase() as Uppercase<PieceSymbol>}`} value={count(t.id)} max={THEME_PARTS.length} onClick={() => onOpen(t.id)} />)}
        </ul>
      )}
    </div>
  )
}

function Tile({ name, icon, detail, value, max, onClick }: { name: string; icon: string; detail?: string; value: number; max: number; onClick: () => void }) {
  const Piece = defaultPieces[icon]
  return (
    <li>
      <button onClick={onClick}>
        <span className="tile-name"><Piece svgStyle={{ width: 26, height: 26, flex: 'none' }} />{name}</span>
        {detail && <span className="muted">{detail}</span>}
        <Bar value={value} max={max} />
      </button>
    </li>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <span className="bar-row">
      <span className="bar"><span style={{ width: `${(value / max) * 100}%` }} /></span>
      <small>{value === 0 ? 'Start' : value === max ? 'Done' : `${value} of ${max}`}</small>
    </span>
  )
}

type CourseProps = { course: Course; done: number[]; onFinish: (id: string, part: number) => void; onFixed?: (key: string) => void; onBack: () => void }

function CourseView({ course: latest, done, onFinish, onFixed, onBack }: CourseProps) {
  const [course, setCourse] = useState(latest) // the drills must not shift while someone is working on them
  const own = course.parts.findIndex((p) => p.own)
  // Your own games come right after the introduction.
  const order = course.parts.map((_, i) => i).filter((i) => i !== own)
  if (own >= 0) order.splice(1, 0, own)
  const firstOpen = order.find((i) => i !== own && !done.includes(i)) ?? 0
  const [part, setPart] = useState(firstOpen === 1 && own >= 0 ? own : firstOpen)
  const [run, setRun] = useState(0) // changes when a part is restarted
  // Drills that needed help come back once at the end of the part.
  const [again, setAgain] = useState<Drill[]>([])
  const [at, setAt] = useState(0)

  const base = course.parts[part].drills
  const queue = [...base, ...again]
  const drill = queue[at] as Drill | undefined
  const after = order[order.indexOf(part) + 1] as number | undefined

  function start(n: number) {
    setCourse(latest)
    setPart(n)
    setAt(0)
    setAgain([])
    setRun(run + 1)
    window.scrollTo(0, 0)
  }
  function next(missed: boolean) {
    const { key } = queue[at]
    if (key && !missed) onFixed?.(key)
    if (missed && at < base.length) setAgain([...again, { ...queue[at], prompt: `Once more. ${queue[at].prompt}` }])
    else if (at + 1 === queue.length && part !== own) onFinish(course.id, part)
    setAt(at + 1)
  }

  return (
    <div className="course">
      <div className="course-head">
        <button className="link" onClick={onBack}>← Lessons</button>
        <strong>{course.name}</strong>
      </div>
      <div className="chips parts" role="group" aria-label="Parts of this lesson">
        {order.map((i) => (
          <button key={i} className={i === part ? 'on' : ''} aria-pressed={i === part} onClick={() => start(i)}>
            {done.includes(i) ? '✓ ' : ''}{course.parts[i].name}
          </button>
        ))}
      </div>
      {queue.length > 1 && (
        <span className="bar-row steps">
          <span className="bar"><span style={{ width: `${(Math.min(at, queue.length) / queue.length) * 100}%` }} /></span>
          <small>{Math.min(at + 1, queue.length)} of {queue.length}</small>
        </span>
      )}
      {drill ? (
        <Trainer key={`${run}-${part}-${at}`} drill={drill} onDone={next} />
      ) : (
        <div className="card finished">
          <h2>{course.parts[part].name}: done</h2>
          <p>{again.length ? `You practised ${again.length === 1 ? 'one position' : `${again.length} positions`} again. That’s what makes it stick.` : base.length > 1 ? 'All correct on the first try.' : 'Nicely done.'}</p>
          <div className="actions">
            <button onClick={() => start(part)}>Repeat</button>
            {after !== undefined ? (
              <button className="primary" onClick={() => start(after)}>Next: {course.parts[after].name}</button>
            ) : (
              <button className="primary" onClick={onBack}>Pick another lesson</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
