import { useRef, useState } from 'react'
import type { GameSummary } from './chesscom'
import { Engine } from './engine'
import { checkGame, type Report } from './profile'

const KEY = 'checkup-v1'
/** Older games drop out, so the advice follows how you play now. */
const KEEP = 40

type Saved = { player: string; reports: Report[] }
function load(player: string): Report[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    return saved?.player === player ? saved.reports : []
  } catch {
    return []
  }
}

/** Checks recent games in the background and remembers the results. */
export function useCheckup(username: string) {
  const player = username.trim().toLowerCase()
  const [state, setState] = useState<Saved>(() => ({ player, reports: load(player) }))
  const [progress, setProgress] = useState<{ done: number; total: number }>()
  const [error, setError] = useState('')
  const run = useRef<{ stop: () => void }>(undefined)
  // Another player's results must never show up as yours.
  const reports = state.player === player ? state.reports : []

  function use(name: string) {
    const next = name.trim().toLowerCase()
    if (next === state.player) return
    run.current?.stop()
    setState({ player: next, reports: load(next) })
  }

  async function start(games: GameSummary[]) {
    if (run.current) return
    const known = new Set(reports.map((r) => r.url))
    const todo = games.filter((g) => !known.has(g.url))
    if (!todo.length) return
    // Two engines halve the wait. More would make a phone hot without gaining much.
    const engines = Array.from({ length: (navigator.hardwareConcurrency ?? 1) >= 4 && todo.length > 1 ? 2 : 1 }, () => new Engine())
    let stopped = false
    let lock: WakeLockSentinel | undefined
    const stop = () => {
      stopped = true
      engines.forEach((e) => e.close())
      void lock?.release()
      run.current = undefined
      setProgress(undefined)
    }
    run.current = { stop }
    setError('')
    setProgress({ done: 0, total: todo.length })
    // Keeps the phone awake where that's supported. It works without, too.
    navigator.wakeLock?.request('screen').then(
      (l) => {
        lock = l
        if (stopped) void l.release()
      },
      () => {},
    )
    try {
      const openings = (await import('./openings.json')).default
      const queue = [...todo]
      let found = reports
      let done = 0
      await Promise.all(
        engines.map(async (engine) => {
          for (let game = queue.shift(); game && !stopped; game = queue.shift()) {
            const report = await checkGame(game, openings, (fen) => engine.analyse(fen, { depth: 10, lines: 1 }), (fen) => engine.analyse(fen, { depth: 12, lines: 1 }))
            if (stopped) return
            found = [...found, report].sort((a, b) => b.date - a.date).slice(0, KEEP)
            localStorage.setItem(KEY, JSON.stringify({ player, reports: found }))
            setState({ player, reports: found })
            setProgress({ done: ++done, total: todo.length })
          }
        }),
      )
    } catch (e) {
      if (!stopped) setError((e as Error).message)
    }
    if (!stopped) stop()
  }

  return { reports, progress, error, start, stop: () => run.current?.stop(), use }
}
export type Checkup = ReturnType<typeof useCheckup>
