import { Chess } from 'chess.js'

/** Engine verdict on a position. Scores are always from White's point of view. */
export type Eval = {
  cp?: number
  /** Moves to mate: positive when White mates, negative when Black does. */
  mate?: number
  /** Best line in UCI notation, e.g. ["e2e4", "e7e5"]. Empty when the game is over. */
  pv: string[]
}

export function parseInfo(line: string, turn: 'w' | 'b'): Eval | null {
  const m = line.match(/^info .*?\bscore (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).*? pv (.+)$/)
  if (!m) return null
  const score = Number(m[2]) * (turn === 'w' ? 1 : -1)
  const pv = m[3].trim().split(/\s+/)
  return m[1] === 'cp' ? { cp: score, pv } : { mate: score, pv }
}

/** Score for a finished position, which the engine has no move for. */
export function terminalEval(fen: string): { win: number; pv: string[] } | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { win: c.turn() === 'w' ? 0 : 100, pv: [] }
  if (c.isStalemate() || c.isInsufficientMaterial()) return { win: 50, pv: [] }
  return null
}

export class Engine {
  private worker = new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`)
  private queue: Promise<unknown>
  private fail!: (e: Error) => void
  private failed = new Promise<never>((_, reject) => (this.fail = reject))

  constructor() {
    this.failed.catch(() => {})
    this.worker.onerror = () => this.fail(new Error('The chess engine could not start in this browser.'))
    this.queue = this.command('uci', 'uciok')
  }

  /** Send a command and collect output until a line starts with `until`. */
  private command(cmd: string, until: string, onLine?: (line: string) => void): Promise<void> {
    const done = new Promise<void>((resolve) => {
      this.worker.onmessage = (e: MessageEvent) => {
        const line = String(e.data)
        onLine?.(line)
        if (line.startsWith(until)) resolve()
      }
      this.worker.postMessage(cmd)
    })
    return Promise.race([done, this.failed])
  }

  /** Requests run one at a time, in order. */
  analyse(fen: string): Promise<Eval> {
    const job = this.queue.then(async () => {
      const turn = fen.split(' ')[1] as 'w' | 'b'
      let last: Eval = { cp: 0, pv: [] }
      this.worker.postMessage(`position fen ${fen}`)
      await this.command('go depth 14 movetime 1000', 'bestmove', (line) => {
        last = parseInfo(line, turn) ?? last
      })
      return last
    })
    this.queue = job.catch(() => {})
    return job
  }
}
