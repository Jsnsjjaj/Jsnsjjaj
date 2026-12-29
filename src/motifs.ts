import { Chess, type Color, type Move, type Square } from 'chess.js'
import { exchange, gain, other, playLine, VALUE } from './analysis'

/** Lesson ids (see themes.ts) that can be recognised in a line of play. */
export type Motif =
  | 'mateIn1' | 'mateIn2' | 'mateIn3' | 'mateIn4' | 'backRankMate' | 'smotheredMate'
  | 'hangingPiece' | 'fork' | 'pin' | 'skewer' | 'discoveredAttack' | 'discoveredCheck' | 'doubleCheck'
  | 'trappedPiece' | 'capturingDefender' | 'deflection' | 'attraction' | 'intermezzo'
  | 'enPassant' | 'promotion' | 'sacrifice'

const at = (file: number, rank: number) => (file >= 0 && file < 8 && rank >= 0 && rank < 8 ? ((String.fromCharCode(97 + file) + (rank + 1)) as Square) : undefined)
const file = (s: Square) => s.charCodeAt(0) - 97
const rank = (s: Square) => Number(s[1]) - 1

const kingOf = (c: Chess, color: Color) => c.findPiece({ type: 'k', color })[0]

function around(s: Square): Square[] {
  const out: Square[] = []
  for (let f = -1; f <= 1; f++) for (let r = -1; r <= 1; r++) if (f || r) out.push(...[at(file(s) + f, rank(s) + r)].filter((x) => x !== undefined))
  return out
}

/** `mid` lies on the straight or diagonal line from a to b, strictly between them. */
function between(a: Square, mid: Square, b: Square): boolean {
  const [df, dr] = [file(b) - file(a), rank(b) - rank(a)]
  if (df && dr && Math.abs(df) !== Math.abs(dr)) return false
  const steps = Math.max(Math.abs(df), Math.abs(dr))
  for (let i = 1; i < steps; i++) if (at(file(a) + (df / steps) * i, rank(a) + (dr / steps) * i) === mid) return true
  return false
}

/** Taking this piece off the board would expose its own king. */
function isPinned(fen: string, square: Square): boolean {
  const c = new Chess(fen)
  const p = c.get(square)
  if (!p || p.type === 'k') return false
  const king = kingOf(c, p.color)
  const before = c.attackers(king, other(p.color)).length
  c.remove(square)
  return c.attackers(king, other(p.color)).length > before
}

/** The same position with the other side to move. */
function passed(fen: string): Chess | undefined {
  const f = fen.split(' ')
  f[1] = f[1] === 'w' ? 'b' : 'w'
  f[3] = '-'
  try {
    const c = new Chess(f.join(' '))
    // Not a real position if the side that just "passed" is in check.
    return c.isAttacked(kingOf(c, other(c.turn())), c.turn()) ? undefined : c
  } catch {
    return undefined
  }
}

function matePattern(m: Move): Motif | undefined {
  const c = new Chess(m.after)
  const them = other(m.color)
  const king = kingOf(c, them)
  const own = (s: Square) => c.get(s)?.color === them
  if (m.piece === 'n' && around(king).every(own)) return 'smotheredMate'
  const home = them === 'w' ? 0 : 7
  const front = around(king).filter((s) => rank(s) === (them === 'w' ? 1 : 6))
  if (rank(king) === home && front.every((s) => own(s) && !c.attackers(s, m.color).length) && c.attackers(king, m.color).some((s) => rank(s) === home)) return 'backRankMate'
}

/** A piece that can't go anywhere without being lost, and is already under attack. */
function isTrapped(fen: string, square: Square): boolean {
  const c = new Chess(fen)
  const p = c.get(square)
  if (!p || p.type === 'k' || p.type === 'p' || c.inCheck()) return false
  const threat = passed(fen)
  if (!threat || exchange(threat, square) <= 0) return false
  return c.moves({ square, verbose: true }).every((m) => exchange(new Chess(m.after), m.to) > (m.captured ? VALUE[m.captured] : 0))
}

/**
 * The tactics in a line, for the side that moves first, most telling first.
 * `line` should be the engine's best play; `previous` is the move that led here.
 * Each rule needs the point of the tactic to show up in the line, not just the shape on the board.
 */
export function motifs(fen: string, line: string[], previous?: Move): Motif[] {
  const moves = playLine(fen, line.slice(0, 10))
  if (!moves.length) return []
  const me = moves[0].color
  const them = other(me)
  const [first, reply, second, reply2, third] = moves as (Move | undefined)[]
  const found: Motif[] = []
  const add = (m: Motif | undefined) => m && !found.includes(m) && found.push(m)
  if (!first) return []

  const mate = moves.findIndex((m) => m.color === me && m.san.endsWith('#'))
  if (mate >= 0) {
    add(matePattern(moves[mate]))
    const n = mate / 2 + 1
    if (n <= 4) {
      add(`mateIn${n as 1 | 2 | 3 | 4}`)
      return found
    }
  } else {
    // Without mate, the line must win material soon and keep it, beyond evening out what was just taken.
    const owed = previous?.captured ? VALUE[previous.captured] : 0
    if (gain(moves.slice(0, 6), me) - owed < 2 || gain(moves, me) - owed < 2) return []
  }

  // Takes a piece that isn't protected well enough. Finishing a trade doesn't count.
  const recapture = previous?.captured && previous.to === first.to && VALUE[previous.captured] >= VALUE[first.captured ?? 'p']
  if (first.captured && first.captured !== 'p' && !recapture && exchange(new Chess(fen), first.to) >= 2 && gain(moves.slice(0, 2), me) >= 2) add('hangingPiece')

  for (const [m, answer, next] of [[first, reply, second], [second, reply2, third]] as const) {
    if (!m) break
    const c = new Chess(m.after)
    const checkers = c.attackers(kingOf(c, them), me)
    if (checkers.length > 1) add('doubleCheck')
    else if (checkers.length === 1 && checkers[0] !== m.to && !m.promotion && !m.isKingsideCastle() && !m.isQueensideCastle()) add('discoveredCheck')
    if (!answer || !next?.captured) continue

    // Discovered attack: the capture runs through the square just vacated.
    if (next.from !== m.to && between(next.from, m.from, next.to) && 'brq'.includes(next.piece) && answer.to !== m.to && answer.to !== next.to) add('discoveredAttack')
    // Skewer: the front piece steps off the line and the one behind it falls.
    if (next.from === m.to && 'brq'.includes(m.piece) && between(m.to, answer.from, next.to) && !between(m.to, answer.to, next.to) && VALUE[answer.piece] > VALUE[next.captured] && next.captured !== 'p' && !answer.captured) add('skewer')
    // Fork: two targets from a safe square, and one of them is taken from there.
    if (next.from === m.to && m.piece !== 'k' && next.captured !== 'p' && !exchange(new Chess(m.after), m.to)) {
      const targets = c.board().flat().filter((p) => p && p.color === them && p.type !== 'p' && c.attackers(p.square, me).includes(m.to))
        .filter((p) => VALUE[p!.type] > VALUE[m.piece] || (!c.attackers(p!.square, them).length && !c.attackers(m.to, them).includes(p!.square)))
      if (targets.length > 1) add('fork')
    }
  }

  // Pin: a defender that can't legally take, or a pinned piece that is won.
  for (const m of [first, second]) {
    if (!m) break
    const c = new Chess(m.after)
    const guards = c.attackers(m.to, them).filter((s) => c.get(s)!.type !== 'k')
    if ((m.captured || m === first) && guards.length && guards.some((s) => isPinned(m.after, s) && !c.moves({ square: s, verbose: true }).some((x) => x.to === m.to)) && !c.moves({ verbose: true }).some((x) => x.to === m.to)) add('pin')
  }
  for (const [before, m] of [[fen, first], [reply?.after, second]] as const) {
    if (before && m?.captured && m.captured !== 'p' && !(m === second && reply?.to === second.to) && isPinned(before, m.to) && exchange(new Chess(before), m.to) >= 2) add('pin')
  }

  if (second?.captured && 'nbrq'.includes(second.captured)) {
    const target = reply?.from && reply.to === second.to ? reply.from : second.to
    if (!first.captured && !first.san.endsWith('+') && !isPinned(first.after, target) && isTrapped(first.after, target)) add('trappedPiece')
  }

  if (reply && second) {
    const start = new Chess(fen)
    const later = new Chess(reply.after)
    // The first capture removes a piece that guarded the second target.
    const guards = start.attackers(second.to, them)
    if (first.captured && second.captured && second.captured !== 'p' && second.from !== first.to && second.to !== reply.to && !first.san.endsWith('+') && guards.length === 1 && guards[0] === first.to && start.attackers(second.to, me).length && !later.attackers(second.to, them).length) add('capturingDefender')

    const lured = reply.to === first.to
    // Attraction: the king is made to take, then gets hit where it lands.
    if (lured && reply.captured && reply.piece === 'k' && VALUE[first.piece] - (first.captured ? VALUE[first.captured] : 0) > 0) {
      if (new Chess(second.after).attackers(first.to, me).includes(second.to) && third) add('attraction')
    }
    // Deflection: the piece that moved was guarding the square that matters next.
    if (reply.piece !== 'k' && (second.captured || second.san.endsWith('#') || second.promotion) && second.to !== reply.to && start.attackers(second.to, them).includes(reply.from) && !later.attackers(second.to, them).length && second.from !== first.to && second.captured !== 'p' && lured) add('deflection')
    // In-between move: the recapture waits.
    if (previous?.captured && first.to !== previous.to && second.to === previous.to && second.captured && start.moves({ verbose: true }).some((m) => m.to === previous.to) && reply.to !== previous.to) add('intermezzo')
  }

  if (moves.some((m) => m.color === me && m.promotion)) add('promotion')
  if (first.isEnPassant()) add('enPassant')
  if (reply && second && gain([first, reply], me) <= -2 && gain([first, reply, second], me) <= -1) add('sacrifice')
  return found
}
