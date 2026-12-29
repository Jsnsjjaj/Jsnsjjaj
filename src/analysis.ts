import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { terminalEval, type Eval } from './engine'

export type Grade = 'inaccuracy' | 'mistake' | 'blunder'
export type Theme = 'hanging' | 'fork' | 'mate' | 'other'
export type ReviewedMove = {
  san: string
  uci: string
  color: Color
  fenBefore: string
  fenAfter: string
  /** White's winning chances after the move, 0-100. */
  win: number
  grade?: Grade
  best?: string
  bestSan?: string
  why?: string
  theme?: Theme
}

export const NAMES: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** White's winning chances (0-100), using Lichess's published centipawn curve. */
export function winChance(e: Eval): number {
  if (e.mate !== undefined) return e.mate > 0 ? 100 : 0
  return 100 / (1 + Math.exp(-0.00368208 * (e.cp ?? 0)))
}

/** Winning chances for a position, including finished ones the engine can't score. */
export const winAt = (fen: string, e: Eval) => terminalEval(fen)?.win ?? winChance(e)

export function gradeLoss(loss: number): Grade | undefined {
  return loss >= 15 ? 'blunder' : loss >= 10 ? 'mistake' : loss >= 5 ? 'inaccuracy' : undefined
}

/**
 * Grade a move. Winning chances alone hide errors in lopsided games (they are already near 0 or 100),
 * so short mates and big evaluation drops are flagged there too.
 */
export function gradeMove(m: Move, before: Eval, after: Eval): Grade | undefined {
  const sign = m.color === 'w' ? 1 : -1
  const grade = gradeLoss((winAt(m.before, before) - winAt(m.after, after)) * sign)
  if (grade || terminalEval(m.after)) return grade
  const mateBefore = (before.mate ?? 0) * sign // positive: I mate, negative: I get mated
  const mateAfter = (after.mate ?? 0) * sign
  if (mateAfter < 0 && mateAfter >= -3 && mateBefore >= 0) return 'mistake'
  if (mateBefore > 0 && mateBefore <= 3 && mateAfter <= 0) return 'mistake'
  if (before.cp !== undefined && after.cp !== undefined && (before.cp - after.cp) * sign >= 300) return 'inaccuracy'
}

/** Play UCI moves from a position. */
export function playLine(fen: string, line: string[]): Move[] {
  const c = new Chess(fen)
  return line.map((uci) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))
}

/** Material `color` gains (or loses, if negative) over a sequence of moves. */
function gain(moves: Move[], color: Color): number {
  return moves.reduce((sum, m) => {
    const v = (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0)
    return sum + (m.color === color ? v : -v)
  }, 0)
}

/** Enemy pieces that a just-moved piece threatens to win; two or more make a fork. */
function forked(m: Move): string[] {
  const c = new Chess(m.after)
  if (c.attackers(m.to, other(m.color)).length) return []
  return c
    .board()
    .flat()
    .filter((p) => p && p.color !== m.color && c.attackers(p.square, m.color).includes(m.to))
    .filter((p) => VALUE[p!.type] > VALUE[m.piece] || (VALUE[p!.type] >= 3 && !c.attackers(p!.square, p!.color).length))
    .map((p) => NAMES[p!.type])
}

const list = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/**
 * Say why a move was bad. Each rule is only used when the engine's own line backs it up;
 * otherwise we just show the better move instead of guessing at a reason.
 */
export function explain(played: Move, before: Eval, after: Eval): { why: string; theme: Theme } {
  const me = played.color
  const sign = me === 'w' ? 1 : -1
  const best = playLine(played.before, before.pv.slice(0, 3))
  const reply = playLine(played.after, after.pv.slice(0, 3))
  const [bestMove] = best
  const [hit] = reply

  if (after.mate !== undefined && after.mate * sign < 0 && !(before.mate !== undefined && before.mate * sign < 0)) {
    const n = Math.abs(after.mate)
    return { theme: 'mate', why: n === 1 ? `This allows checkmate next move: ${hit.san}.` : `This lets your opponent force checkmate in ${n}, starting with ${hit.san}.` }
  }
  if (before.mate !== undefined && before.mate * sign > 0) {
    return { theme: 'mate', why: `You had a forced checkmate in ${before.mate * sign}, starting with ${bestMove.san}.` }
  }

  // Count the played move and your best recapture, so fair trades aren't called lost pieces.
  if (hit?.captured && gain([played, ...reply.slice(0, 2)], me) < 0 && gain([played, ...reply], me) < 0) {
    const name = NAMES[hit.captured]
    const at = hit.isEnPassant() ? ((hit.to[0] + hit.from[1]) as Square) : hit.to
    const defended = new Chess(played.after).attackers(at, me).length > 0
    if (!defended) return { theme: 'hanging', why: `This leaves your ${name} on ${at} undefended, so your opponent can take it with ${hit.san}.` }
    if (reply.length > 1 && VALUE[hit.piece] < VALUE[hit.captured])
      return { theme: 'hanging', why: `Your ${name} on ${at} can be taken by a less valuable ${NAMES[hit.piece]} (${hit.san}), so you lose material even if you recapture.` }
    // With no recapture in the line we can't tell a trade from a loss, so fall through.
    if (reply.length > 1) return { theme: 'hanging', why: `Your ${name} on ${at} isn't defended well enough: ${hit.san} wins material.` }
  }
  if (hit && gain(reply, me) < 0) {
    const targets = forked(hit)
    if (targets.length > 1) return { theme: 'fork', why: `This allows a fork: ${hit.san} attacks your ${list(targets)} at the same time.` }
  }

  if (bestMove && gain(best, me) > 0) {
    if (bestMove.captured && bestMove.to !== played.to && !new Chess(played.before).attackers(bestMove.to, other(me)).length && !bestMove.isEnPassant())
      return { theme: 'hanging', why: `You missed a free ${NAMES[bestMove.captured]}: ${bestMove.san} takes it, and nothing defends it.` }
    const targets = forked(bestMove)
    if (targets.length > 1) return { theme: 'fork', why: `You missed a fork: ${bestMove.san} attacks the ${list(targets)} at the same time.` }
  }
  return { theme: 'other', why: hit ? `Your opponent's strongest reply is ${hit.san}.` : 'This gives away part of your advantage.' }
}

export function loadMoves(pgn: string): Move[] {
  const c = new Chess()
  c.loadPgn(pgn)
  return c.history({ verbose: true })
}

export function reviewMove(m: Move, before: Eval, after: Eval): ReviewedMove {
  const uci = m.from + m.to + (m.promotion ?? '')
  const win = winAt(m.after, after)
  const base = { san: m.san, uci, color: m.color, fenBefore: m.before, fenAfter: m.after, win }
  const best = before.pv[0]
  const grade = best && best !== uci ? gradeMove(m, before, after) : undefined
  if (!grade) return base
  return { ...base, grade, best, bestSan: playLine(m.before, [best])[0].san, ...explain(m, before, after) }
}
