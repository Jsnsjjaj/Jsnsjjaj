import { defaultPieces } from 'react-chessboard'
import type { Checkup } from './checkup'
import type { GameSummary } from './chesscom'
import { advise, adviseOpening, familyOf, mistakesFor, type Advice } from './profile'
import { themes } from './themes'

type Props = {
  games: GameSummary[] | null
  checkup: Checkup
  fixed: string[]
  onOpen: (id: string) => void
  onFindGames: () => void
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** What your games say about a lesson, in plain words. */
function evidence(a: Advice): string {
  if (/Endgame$/.test(a.lesson)) return `You went wrong ${times(a.missed)} in this kind of ending.`
  const family = familyOf(a.lesson)
  const allowed = { hangingPiece: 'You left a piece or pawn open to capture', mate: 'You allowed a quick checkmate' }[family] ?? 'You gave your opponent a chance like this'
  const [chance, one] = { hangingPiece: ['a free capture', 'one'], mate: ['a quick checkmate', 'one'] }[family] ?? ['your own chance', 'it']
  const found = a.found ? ` and spotted ${one} ${times(a.found)}` : ''
  return [a.allowed && `${allowed} ${times(a.allowed)}.`, a.missed && `You missed ${chance} ${times(a.missed)}${found}.`, !a.missed && a.found && `You spotted ${chance} ${times(a.found)}, so that side is fine.`].filter(Boolean).join(' ')
}

function focus(a: Advice): string {
  const theme = themes.find((t) => t.id === a.lesson)!
  if (a.allowed <= a.missed) return theme.look
  if (a.lesson === 'hangingPiece') return 'Before every move, ask: what can be taken after this?'
  return 'Before every move, look at your opponent’s checks and captures first.'
}

/** Lessons picked from the mistakes in your own games. */
export function Plan({ games, checkup, fixed, onOpen, onFindGames }: Props) {
  const { reports, progress, error, start, stop } = checkup
  const fresh = games?.filter((g) => !reports.some((r) => r.url === g.url)) ?? []
  const advice = advise(reports)
  const opening = adviseOpening(reports)
  const fits = !opening?.played || opening.played.startsWith(opening.name.replace(/’/g, "'"))
  const other = reports.reduce((n, r) => n + r.other, 0)
  const total = reports.reduce((n, r) => n + r.findings.length, other)

  return (
    <div className="plan">
      {!reports.length && !progress && (
        <div className="card">
          <h3>Find out what to work on</h3>
          <p>I’ll go through your recent games, look for the mistakes you make most, and pick the lessons that fix them.</p>
          {fresh.length ? (
            <>
              <button className="primary" onClick={() => void start(games!)}>Check my last {plural(fresh.length, 'game')}</button>
              <p className="muted">This usually takes a minute or two and runs on your device. Keep the app open until it’s done.</p>
            </>
          ) : (
            <button className="primary" onClick={onFindGames}>Load my games first</button>
          )}
        </div>
      )}
      {progress && (
        <div className="card" aria-live="polite">
          <label className="progress">
            Checked {progress.done} of {plural(progress.total, 'game')}
            <progress value={progress.done} max={progress.total} />
          </label>
          <p className="muted">Your plan fills in as I go. Keep the app open.</p>
          <button onClick={stop}>Stop</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {!!reports.length && (
        <>
          <p className="plan-intro">
            Based on your last {plural(reports.length, 'game')}{progress ? ' so far' : ''}, most costly first.
            {!progress && fresh.length > 0 && <> <button className="link" onClick={() => void start(games!)}>Check {plural(fresh.length, 'new game')}</button></>}
          </p>
          {!advice.length && !opening && !progress && <p>No repeated mistakes yet. Play a few more games and check again.</p>}
          <ol className="advice">
            {advice.map((a, i) => {
              const theme = themes.find((t) => t.id === a.lesson)!
              const Piece = defaultPieces[`b${theme.icon.toUpperCase()}`]
              const own = mistakesFor(reports, a.lesson)
              const done = own.filter((m) => fixed.includes(m.key)).length
              return (
                <li key={familyOf(a.lesson)} className="card">
                  <h3><Piece svgStyle={{ width: 28, height: 28, flex: 'none' }} />{i + 1}. {theme.name}<small>in {a.games} of {plural(reports.length, 'game')}</small></h3>
                  <p>{evidence(a)}</p>
                  <p className="focus">{focus(a)}</p>
                  <span className="bar-row">
                    <span className="bar"><span style={{ width: `${(done / own.length) * 100}%` }} /></span>
                    <small>{done} of {own.length} put right</small>
                  </span>
                  <button className="primary" onClick={() => onOpen(a.lesson)}>{done ? 'Continue' : 'Start'} lesson</button>
                </li>
              )
            })}
            {opening && (
              <li className="card">
                <h3>Opening: {opening.name}</h3>
                <p>
                  {opening.side === 'w' ? 'With White' : `With Black against ${opening.against}`}, you’re often worse by move 10: {opening.win}% winning chances on average over {opening.games} games{opening.played ? `, most often in the ${opening.played}` : ''}.{!fits && ` The ${opening.name} is a solid choice to learn instead.`}
                </p>
                <button className="primary" onClick={() => onOpen(opening.lesson)}>Learn the {opening.name}</button>
              </li>
            )}
          </ol>
          {total > 0 && !progress && (
            <p className="muted">I found {plural(total, 'clear mistake')}. {other > 0 && `${other} of them ${other === 1 ? 'was' : 'were'} about plans or position rather than a pattern, so no lesson matches ${other === 1 ? 'it' : 'them'}.`}</p>
          )}
        </>
      )}
    </div>
  )
}
