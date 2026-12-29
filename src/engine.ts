import { Chess } from 'chess.js'

/** Scores are always from White's point of view. */
export type Score = {
  cp?: number
  /** Moves to mate: positive when White mates, negative when Black does. */
  mate?: number
}
/** Engine verdict on a position. */
export type Eval = Score & {
  /** Best line in UCI notation, e.g. ["e2e4", "e7e5"]. Empty when the game is over. */
  pv: string[]
  /** Score of the second-best move, when there is one. */
  second?: Score
}

export function parseInfo(line: string, turn: 'w' | 'b'): (Eval & { rank: number }) | null {
  const m = line.match(/^info .*?\bscore (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).*? pv (.+)$/)
  if (!m) return null
  const score = Number(m[2]) * (turn === 'w' ? 1 : -1)
  const rank = Number(line.match(/ multipv (\d+)/)?.[1] ?? 1)
  return { rank, pv: m[3].trim().split(/\s+/), ...(m[1] === 'cp' ? { cp: score } : { mate: score }) }
}

/** Score for a finished position, which the engine has no move for. */
export function terminalEval(fen: string): { win: number; pv: string[] } | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { win: c.turn() === 'w' ? 0 : 100, pv: [] }
  if (c.isStalemate() || c.isInsufficientMaterial()) return { win: 50, pv: [] }
  return null
}

let shared: Engine | undefined
export type Effort = { depth: number; lines: number }
const REVIEW: Effort = { depth: 14, lines: 2 }

/** One engine for the whole app. After a failure, the next call starts a fresh one. */
export async function analyse(fen: string): Promise<Eval> {
  try {
    return await (shared ??= new Engine()).analyse(fen)
  } catch (e) {
    shared = undefined
    throw e
  }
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

  /** Stop the engine for good. Unfinished requests fail. */
  close() {
    this.worker.terminate()
    this.fail(new Error('Stopped.'))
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
  analyse(fen: string, { depth, lines }: Effort = REVIEW): Promise<Eval> {
    const job = this.queue.then(async () => {
      const turn = fen.split(' ')[1] as 'w' | 'b'
      let best: Eval = { cp: 0, pv: [] }
      let second: Score | undefined
      this.worker.postMessage(`setoption name MultiPV value ${lines}`)
      this.worker.postMessage(`position fen ${fen}`)
      await this.command(`go depth ${depth} movetime 1000`, 'bestmove', (line) => {
        const info = parseInfo(line, turn)
        if (!info) return
        const { rank, pv, ...score } = info
        if (rank === 1) best = { ...score, pv }
        else second = score
      })
      return { ...best, second }
    })
    this.queue = job.catch(() => {})
    return job
  }
}
