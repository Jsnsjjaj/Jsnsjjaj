import { useEffect, useRef, useState } from 'react'
import { useCheckup } from './checkup'
import { recentGames, type GameSummary } from './chesscom'
import { Lessons } from './Lessons'
import { loadGame } from './analysis'
import { Review, type Game } from './Review'

const KEY = 'chesscom-username'

export function App() {
  const [tab, setTab] = useState<'games' | 'lesson'>('games')
  const [username, setUsername] = useState(() => localStorage.getItem(KEY) ?? '')
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pgn, setPgn] = useState('')
  const [game, setGame] = useState<Game | null>(null)
  const [lesson, setLesson] = useState<string | null>(null)
  const [player, setPlayer] = useState(username) // whose games are loaded
  const checkup = useCheckup(player)
  const request = useRef(0)

  async function load() {
    const name = username.trim()
    if (!name) return
    const id = ++request.current
    setLoading(true)
    setError('')
    setGames(null)
    try {
      const found = await recentGames(name)
      if (id !== request.current) return
      setGames(found)
      setPlayer(name)
      checkup.use(name)
      localStorage.setItem(KEY, name)
    } catch (e) {
      if (id === request.current) setError((e as Error).message)
    }
    if (id === request.current) setLoading(false)
  }
  useEffect(() => void load(), []) // a remembered player sees their games straight away

  function open(pgn: string, side?: 'white' | 'black') {
    setError('')
    try {
      const loaded = loadGame(pgn)
      if (!loaded.moves.length) throw new Error('empty')
      const isMe = loaded.black.toLowerCase() === username.trim().toLowerCase()
      setGame({ ...loaded, side: side ?? (isMe ? 'black' : 'white') })
      window.scrollTo(0, 0)
    } catch {
      setError('That game could not be read. Paste the full PGN, including the moves.')
    }
  }

  return (
    <>
      <header>
        <h1>♞ Chess Coach</h1>
        <nav>
          <button className={tab === 'games' ? 'on' : ''} onClick={() => setTab('games')}>My games</button>
          <button className={tab === 'lesson' ? 'on' : ''} onClick={() => { setTab('lesson'); if (tab === 'lesson') setLesson(null) }}>Lessons</button>
        </nav>
      </header>
      <main>
        {tab === 'lesson' && <Lessons open={lesson} onOpen={setLesson} games={games} checkup={checkup} onFindGames={() => { setGame(null); setTab('games') }} />}
        {tab === 'games' && game && <Review game={game} onBack={() => setGame(null)} onLesson={(id) => { setLesson(id); setTab('lesson') }} />}
        {tab === 'games' && !game && (
          <div className="home">
            <form onSubmit={(e) => { e.preventDefault(); void load() }}>
              <label htmlFor="user">Your Chess.com username</label>
              <div className="row">
                <input id="user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
                <button className="primary" disabled={loading}>{loading ? 'Loading…' : games ? 'Refresh' : 'Show my games'}</button>
              </div>
            </form>
            {error && <p className="error" role="alert">{error}</p>}
            {games?.length === 0 && <p>No recent standard games found for this player.</p>}
            {!!games?.length && (
              <>
                <div className="card for-you">
                  <p>{checkup.progress ? `Checking your games: ${checkup.progress.done} of ${checkup.progress.total}` : 'Which mistakes do you repeat? Get lessons picked from all of these games.'}</p>
                  <button className="primary" onClick={() => { setLesson(null); setTab('lesson') }}>{checkup.reports.length || checkup.progress ? 'See my plan' : 'Make my plan'}</button>
                </div>
                <h2>Pick a game to analyze</h2>
                <ul className="games">
                  {games.map((g) => (
                    <li key={g.url}>
                      <button onClick={() => open(g.pgn, g.side)}>
                        <span className={`result ${g.result}`}>{g.result}</span>
                        <span className="grow">vs {g.opponent} ({g.opponentRating})</span>
                        <span className="muted">{g.timeClass}, {g.date.toLocaleDateString()}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <details>
              <summary>Game missing? Paste it instead</summary>
              <p className="muted">New games can take a while to appear. On Chess.com, open the game, choose Share, and copy the PGN.</p>
              <textarea rows={7} value={pgn} onChange={(e) => setPgn(e.target.value)} aria-label="Game PGN" />
              <button onClick={() => open(pgn)} disabled={!pgn.trim()}>Analyze</button>
            </details>
          </div>
        )}
      </main>
      <footer>Analysis by <a href="https://stockfishchess.org">Stockfish</a>, running on your device. Not affiliated with Chess.com.</footer>
    </>
  )
}
