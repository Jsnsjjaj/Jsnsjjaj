import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { terminalEval, type Eval, type Score } from './engine'

export type Grade = 'inaccuracy' | 'mistake' | 'blunder'
export type Kind = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'miss' | Grade
export type Theme = 'hanging' | 'fork' | 'mate' | 'other'
export type ReviewedMove = {
  move: Move
  uci: string
  kind: Kind
  before: Eval
  after: Eval
  /** White's winning chances before and after the move, 0-100. */
  winBefore: number
  win: number
  best?: string
  bestSan?: string
  /** The move this one answered, to recognise recaptures. */
  previous?: Move
  opening?: string
  theme?: Theme
}

export const NAMES: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const signOf = (c: Color) => (c === 'w' ? 1 : -1)

export const isError = (k: Kind) => k === 'inaccuracy' || k === 'mistake' || k === 'miss' || k === 'blunder'

/** White's winning chances (0-100), using Lichess's published centipawn curve. */
export function winChance(e: Score): number {
  if (e.mate !== undefined) return e.mate > 0 ? 100 : 0
  return 100 / (1 + Math.exp(-0.00368208 * (e.cp ?? 0)))
}

/** Winning chances for a position, including finished ones the engine can't score. */
export const winAt = (fen: string, e: Eval) => terminalEval(fen)?.win ?? winChance(e)

export function formatEval(fen: string, e: Eval): string {
  const end = terminalEval(fen)
  if (end) return end.win === 100 ? '1-0' : end.win === 0 ? '0-1' : '½-½'
  if (e.mate !== undefined) return `${e.mate < 0 ? '-' : ''}M${Math.abs(e.mate)}`
  const pawns = (e.cp ?? 0) / 100
  return (pawns > 0 ? '+' : '') + pawns.toFixed(2)
}

export function gradeLoss(loss: number): Grade | undefined {
  return loss >= 20 ? 'blunder' : loss >= 10 ? 'mistake' : loss >= 5 ? 'inaccuracy' : undefined
}

/**
 * Grade a move. Winning chances alone hide errors in lopsided games (they are already near 0 or 100),
 * so short mates and big evaluation drops are flagged there too.
 */
export function gradeMove(m: Move, before: Eval, after: Eval): Grade | undefined {
  const sign = signOf(m.color)
  const grade = gradeLoss((winAt(m.before, before) - winAt(m.after, after)) * sign)
  if (grade || terminalEval(m.after)) return grade
  const mateBefore = (before.mate ?? 0) * sign // positive: I mate, negative: I get mated
  const mateAfter = (after.mate ?? 0) * sign
  if (mateAfter < 0 && mateAfter >= -3 && mateBefore >= 0) return 'mistake'
  if (mateBefore > 0 && mateBefore <= 3 && mateAfter <= 0) return 'mistake'
  // Past 10 pawns the engine's score swings wildly without meaning anything, so ignore differences there.
  const cap = (cp: number) => Math.max(-1000, Math.min(1000, cp))
  if (before.cp !== undefined && after.cp !== undefined && (cap(before.cp) - cap(after.cp)) * sign >= 300) return 'inaccuracy'
}

/** Play UCI moves from a position. */
export function playLine(fen: string, line: string[]): Move[] {
  const c = new Chess(fen)
  return line.map((uci) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))
}

/** Material `color` gains (or loses, if negative) over a sequence of moves. */
export function gain(moves: Move[], color: Color): number {
  return moves.reduce((sum, m) => {
    const v = (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0)
    return sum + (m.color === color ? v : -v)
  }, 0)
}

/** Material the side to move wins by starting a chain of captures on one square. */
export function exchange(c: Chess, square: Square): number {
  const takes = c.moves({ verbose: true }).filter((m) => m.to === square && m.captured)
  if (!takes.length) return 0
  const cheapest = takes.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] ? b : a))
  c.move(cheapest)
  const net = VALUE[cheapest.captured!] - exchange(c, square)
  c.undo()
  return Math.max(0, net)
}

/** The moved piece can be taken for clearly more than it just captured. */
function isSacrifice(m: Move): boolean {
  if (m.piece === 'p' || m.piece === 'k') return false
  return exchange(new Chess(m.after), m.to) - (m.captured ? VALUE[m.captured] : 0) >= 2
}

type Target = { name: string; square: Square }

/** Enemy pieces that a just-moved, safe piece now threatens to win. */
function threats(m: Move): Target[] {
  const c = new Chess(m.after)
  if (c.attackers(m.to, other(m.color)).length) return []
  return c
    .board()
    .flat()
    .filter((p) => p !== null)
    .filter((p) => p.color !== m.color && c.attackers(p.square, m.color).includes(m.to))
    .filter((p) => VALUE[p.type] > VALUE[m.piece] || (VALUE[p.type] >= 3 && !c.attackers(p.square, p.color).length))
    .map((p) => ({ name: NAMES[p.type], square: p.square }))
}

/** An enemy piece that the moved piece pins to its king. */
function pinned(m: Move): Target | undefined {
  const straight = [[0, 1], [0, -1], [1, 0], [-1, 0]]
  const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  const rays = { r: straight, b: diagonal, q: [...straight, ...diagonal], n: [], p: [], k: [] }[m.piece]
  const c = new Chess(m.after)
  for (const [df, dr] of rays) {
    let front: Target | undefined
    for (let i = 1; i < 8; i++) {
      const file = m.to.charCodeAt(0) + df * i
      const rank = Number(m.to[1]) + dr * i
      if (file < 97 || file > 104 || rank < 1 || rank > 8) break
      const square = (String.fromCharCode(file) + rank) as Square
      const p = c.get(square)
      if (!p) continue
      if (p.color === m.color) break
      if (!front) {
        if (p.type === 'k') break
        front = { name: NAMES[p.type], square }
      } else {
        // A pinned pawn can often still advance, so only report pieces.
        if (p.type === 'k' && front.name !== 'pawn') return front
        break
      }
    }
  }
}

const list = (t: Target[]) => t.length === 1 ? t[0].name : `${t.slice(0, -1).map((x) => x.name).join(', ')} and ${t.at(-1)!.name}`

/**
 * Say why a move was bad. Each rule is only used when the engine's own line backs it up;
 * otherwise we just show the strongest reply instead of guessing at a reason.
 * `mine` picks the wording: the reader's own move, or their opponent's.
 */
export function explain(played: Move, before: Eval, after: Eval, mine = true): { why: string; theme: Theme } {
  const me = played.color
  const sign = signOf(me)
  const best = playLine(played.before, before.pv.slice(0, 3))
  const reply = playLine(played.after, after.pv.slice(0, 3))
  const [bestMove] = best
  const [hit] = reply
  const w = mine
    ? { my: 'your', I: 'You', i: 'you', opp: 'your opponent', opps: 'Your opponent’s' }
    : { my: 'their', I: 'They', i: 'they', opp: 'you', opps: 'Your' }
  const My = mine ? 'Your' : 'Their'

  if (after.mate !== undefined && after.mate * sign < 0 && !(before.mate !== undefined && before.mate * sign < 0)) {
    const n = Math.abs(after.mate)
    return { theme: 'mate', why: n === 1 ? `This allows checkmate next move: ${hit.san}.` : `This lets ${w.opp} force checkmate in ${n}, starting with ${hit.san}.` }
  }
  if (before.mate !== undefined && before.mate * sign > 0) {
    return { theme: 'mate', why: `${w.I} had a forced checkmate in ${before.mate * sign}.` }
  }

  // Count the played move and the best recapture, so fair trades aren't called lost pieces.
  if (hit?.captured && gain([played, ...reply.slice(0, 2)], me) < 0 && gain([played, ...reply], me) < 0) {
    const name = NAMES[hit.captured]
    const at = hit.isEnPassant() ? ((hit.to[0] + hit.from[1]) as Square) : hit.to
    const defended = new Chess(played.after).attackers(at, me).length > 0
    if (!defended) return { theme: 'hanging', why: `This leaves ${w.my} ${name} on ${at} undefended, so ${w.opp} can take it with ${hit.san}.` }
    if (reply.length > 1 && VALUE[hit.piece] < VALUE[hit.captured])
      return { theme: 'hanging', why: `${My} ${name} on ${at} can be taken by a less valuable ${NAMES[hit.piece]} (${hit.san}), so ${w.i} lose material even after recapturing.` }
    // With no recapture in the line we can't tell a trade from a loss, so fall through.
    if (reply.length > 1) return { theme: 'hanging', why: `${My} ${name} on ${at} isn't defended well enough: ${hit.san} wins material.` }
  }
  if (hit && gain(reply, me) < 0) {
    const targets = threats(hit)
    if (targets.length > 1) return { theme: 'fork', why: `This allows a fork: ${hit.san} attacks ${w.my} ${list(targets)} at the same time.` }
  }

  if (bestMove && gain(best, me) > 0) {
    if (bestMove.captured && bestMove.to !== played.to && !new Chess(played.before).attackers(bestMove.to, other(me)).length && !bestMove.isEnPassant())
      return { theme: 'hanging', why: `${w.I} missed a free ${NAMES[bestMove.captured]} on ${bestMove.to}. Nothing defends it.` }
    const targets = threats(bestMove)
    if (targets.length > 1) return { theme: 'fork', why: `${w.I} missed a fork that attacks the ${list(targets)} at the same time.` }
  }
  return { theme: 'other', why: hit ? `${w.opps} strongest reply is ${hit.san}.` : 'This gives away part of the advantage.' }
}

export function loadGame(pgn: string): { moves: Move[]; white: string; black: string } {
  const c = new Chess()
  c.loadPgn(pgn)
  const h = c.getHeaders()
  const name = (v: string | undefined, fallback: string) => (v && v !== '?' ? v : fallback)
  return { moves: c.history({ verbose: true }), white: name(h.White, 'White'), black: name(h.Black, 'Black') }
}

/** For each move that follows a known opening, the most specific opening name reached so far. */
export function bookMoves(moves: Move[], openings: Record<string, string>): (string | undefined)[] {
  const lines = Object.keys(openings)
  const names: (string | undefined)[] = []
  let played = ''
  let name = 'Opening theory'
  for (const m of moves) {
    played += (played && ' ') + m.san
    if (!lines.some((l) => l === played || l.startsWith(played + ' '))) break
    name = openings[played] ?? name
    names.push(name)
  }
  return names
}

function classify(m: Move, uci: string, before: Eval, after: Eval, previous?: Move, opening?: string): Kind {
  const mover = (win: number) => (m.color === 'w' ? win : 100 - win)
  const was = mover(winAt(m.before, before))
  const now = mover(winAt(m.after, after))
  const isBest = uci === before.pv[0] || m.san.endsWith('#')
  const error = isBest ? undefined : gradeMove(m, before, after)
  if (error) {
    const missedMate = (before.mate ?? 0) * signOf(m.color) > 0
    // A miss: a win was there to take, but the move didn't lose the game either.
    if (error !== 'inaccuracy' && now >= 40 && (missedMate || was >= 70)) return 'miss'
    return error
  }
  if (opening) return 'book'
  if ((isBest || was - now < 2) && before.second && mover(winChance(before.second)) < 97 && now >= 45 && isSacrifice(m)) return 'brilliant'
  if (isBest) {
    const recapture = previous?.captured && previous.to === m.to
    if (before.second && !recapture && was - mover(winChance(before.second)) >= 10) return 'great'
    return 'best'
  }
  return was - now < 2 ? 'excellent' : 'good'
}

export function reviewMove(m: Move, before: Eval, after: Eval, previous?: Move, opening?: string): ReviewedMove {
  const uci = m.from + m.to + (m.promotion ?? '')
  const kind = classify(m, uci, before, after, previous, opening)
  const best = before.pv[0]
  return {
    move: m,
    uci,
    kind,
    before,
    after,
    winBefore: winAt(m.before, before),
    win: winAt(m.after, after),
    best,
    bestSan: best && playLine(m.before, [best])[0].san,
    previous,
    opening: kind === 'book' ? opening : undefined,
    theme: isError(kind) ? explain(m, before, after).theme : undefined,
  }
}

/** A sentence about any move, plus the squares it threatens (to draw as arrows). */
export function comment(r: ReviewedMove, mine: boolean): { text: string; targets: Square[] } {
  const { move: m, kind } = r
  const say = (text: string, targets: Target[] = []) => ({ text, targets: targets.map((t) => t.square) })
  if (isError(kind)) {
    const { why, theme } = explain(m, r.before, r.after, mine)
    return say(kind === 'miss' && theme === 'other' ? `${mine ? 'You' : 'They'} had a winning chance here and let it go. ${why}` : why)
  }
  if (m.san.endsWith('#')) return say('Checkmate. That ends the game.')
  if (kind === 'book') return say(`A known opening move: ${r.opening}.`)
  if (kind === 'brilliant') return say(`A sacrifice that works: ${mine ? 'you offer' : 'they offer'} the ${NAMES[m.piece]} and come out better for it.`)

  const facts = describe(m, r.previous)
  const only = kind === 'great' ? 'The only strong move here; everything else was clearly worse. ' : ''
  if (facts) return say(only + facts.text, facts.targets)
  if (only) return say(only.trim())
  if (new Chess(m.before).moves().length === 1) return say('The only legal move.')
  if (kind === 'best') return say('The engine’s first choice.')
  return say(kind === 'excellent' ? `Practically as good as the engine’s first choice, ${r.bestSan}.` : `A solid move, though ${r.bestSan} was a little better.`)
}

/** A short remark on a good move in a lesson. */
export function remark(m: Move, previous?: Move): string {
  if (m.san.endsWith('#')) return 'Checkmate!'
  if (new Chess(m.before).moves().length === 1) return 'The only legal move.'
  if (isSacrifice(m)) return `Gives up the ${NAMES[m.piece]} on purpose, for something bigger.`
  return describe(m, previous)?.text ?? ''
}

/** What a sound move does, using only facts that can be checked on the board. */
function describe(m: Move, previous?: Move): { text: string; targets: Target[] } | undefined {
  const before = new Chess(m.before)
  const enemy = other(m.color)
  const piece = NAMES[m.piece]
  const t = threats(m)
  if (t.length > 1) return { text: `A fork: it attacks the ${list(t)} at the same time.`, targets: t }
  if (m.captured && previous?.captured && previous.to === m.to) return { text: `Takes back on ${m.to}.`, targets: [] }
  if (m.captured && !m.isEnPassant() && !before.attackers(m.to, enemy).length) return { text: `Takes the undefended ${NAMES[m.captured]} for free.`, targets: [] }
  if (m.isKingsideCastle() || m.isQueensideCastle()) return { text: 'Castling tucks the king away and brings the rook into play.', targets: [] }
  if (m.promotion) return { text: `The pawn becomes a ${NAMES[m.promotion]}.`, targets: [] }
  const pin = pinned(m)
  if (pin) return { text: `Pins the ${pin.name} on ${pin.square} to the king, so it can’t move away freely.`, targets: [pin] }
  if (before.inCheck()) return { text: 'Gets out of check.', targets: [] }
  const target = t.find((x) => x.name !== 'king')
  if (target) return { text: `Threatens the ${target.name} on ${target.square}.`, targets: [target] }
  const attackers = before.attackers(m.from, enemy)
  const inDanger = attackers.length > 0 && (!before.attackers(m.from, m.color).length || attackers.some((s) => VALUE[before.get(s)!.type] < VALUE[m.piece]))
  if (!m.captured && inDanger && m.piece !== 'k' && m.piece !== 'p' && !exchange(new Chess(m.after), m.to)) return { text: `Moves the ${piece} out of danger.`, targets: [] }
  if (new Chess(m.after).inCheck()) return { text: 'Gives check.', targets: [] }
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === (m.color === 'w' ? '1' : '8') && Number(m.before.split(' ')[5]) <= 12) return { text: `Develops the ${piece}.`, targets: [] }
}

export type Phase = 'Opening' | 'Middlegame' | 'Endgame'

export function phaseOf(m: Move): Phase {
  const [board, , , , , number] = m.before.split(' ')
  const pieces = board.match(/[nbrq]/gi)?.length ?? 0
  return pieces <= 6 ? 'Endgame' : Number(number) <= 10 ? 'Opening' : 'Middlegame'
}

/** Accuracy from 0 to 100, using Lichess's published formula: big swings count more than quiet moves. */
export function accuracy(all: ReviewedMove[], color: Color, phase?: Phase): number | undefined {
  const wins = [all[0]?.winBefore ?? 50, ...all.map((r) => r.win)]
  const size = Math.min(8, Math.max(2, Math.floor(all.length / 10)))
  const scored = all.flatMap((r, i) => {
    if (r.move.color !== color || (phase && phaseOf(r.move) !== phase)) return []
    const start = Math.max(0, Math.min(i + 2 - size, wins.length - size))
    const window = wins.slice(start, start + size)
    const mean = window.reduce((a, b) => a + b, 0) / window.length
    const spread = Math.sqrt(window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length)
    const drop = Math.max(0, (r.winBefore - r.win) * signOf(color))
    const value = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669 + 1))
    return [{ value, weight: Math.max(0.5, Math.min(12, spread)) }]
  })
  if (!scored.length) return undefined
  const weighted = scored.reduce((a, s) => a + s.value * s.weight, 0) / scored.reduce((a, s) => a + s.weight, 0)
  const harmonic = scored.length / scored.reduce((a, s) => a + 1 / Math.max(1, s.value), 0)
  return (weighted + harmonic) / 2
}
