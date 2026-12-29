import { Chess, type Color, type Move } from 'chess.js'
import { bookMoves, exchange, gain, gradeMove, loadGame, other, playLine, winAt } from './analysis'
import type { GameSummary } from './chesscom'
import type { Eval } from './engine'
import { motifs } from './motifs'
import { openings as openingLessons } from './openingLessons'

/** One mistake that a lesson can fix. */
export type Finding = {
  /** Theme id, see themes.ts. */
  lesson: string
  /** missed: you had this chance. allowed: your move gave it to your opponent. */
  how: 'missed' | 'allowed'
  /** Winning chances lost, 0-100. */
  cost: number
  move: number
  played: string
  playedUci: string
  /** A drill: the position, your opponent's move, and the best answer. */
  fen: string
  line: string[]
  best: string
  /** What your opponent could do after your move. */
  reply?: string
}
export type Report = {
  url: string
  opponent: string
  date: number
  side: Color
  /** White's first move. */
  first: string
  opening?: string
  /** Your winning chances after move 10. */
  afterOpening?: number
  /** Tactics you spotted, by lesson. */
  found: Record<string, number>
  findings: Finding[]
  /** Mistakes no lesson matches. */
  other: number
}
export type Analyse = (fen: string) => Promise<Eval>

const uciOf = (m: Move) => m.from + m.to + (m.promotion ?? '')
const mine = (c: Color, win: number) => (c === 'w' ? win : 100 - win)

/** The kind of ending on the board, if it is one we teach. */
export function endingOf(fen: string): string | undefined {
  const kinds = new Set(fen.split(' ')[0].toLowerCase().replace(/[^nbrq]/g, ''))
  const key = [...kinds].sort().join('')
  return { '': 'pawnEndgame', r: 'rookEndgame', q: 'queenEndgame', qr: 'queenRookEndgame', b: 'bishopEndgame', n: 'knightEndgame' }[key]
}

/** The line starts by taking a loose pawn and stays ahead. Too small to call a tactic, but it adds up. */
function winsPawn(fen: string, pv: string[], previous?: Move): boolean {
  const line = playLine(fen, pv.slice(0, 6))
  const owed = previous?.captured ? gain([previous], previous.color) : 0
  return !!line[0]?.captured && exchange(new Chess(fen), line[0].to) >= 1 && gain(line, line[0].color) - owed >= 1
}

/** What a mistake was about: a chance you missed, or one you gave away. */
function diagnose(m: Move, before: Eval, after: Eval, previous?: Move): { lesson: string; how: Finding['how'] } | undefined {
  // Not taking back counts as missing a free piece, so look again without the previous move.
  const missed = motifs(m.before, before.pv, previous)[0] ?? (previous?.captured ? motifs(m.before, before.pv)[0] : undefined)
  const [allowed] = motifs(m.after, after.pv, m)
  const ahead = (e: Eval, c: Color) => (e.mate ?? 0) * (c === 'w' ? 1 : -1) > 0
  if (missed && allowed) {
    // Blame the bigger of the two.
    const size = (fen: string, e: Eval, c: Color) => (ahead(e, c) ? 100 : gain(playLine(fen, e.pv.slice(0, 6)), c))
    const got = size(m.after, after, other(m.color)) - (m.captured ? gain([m], m.color) : 0)
    return size(m.before, before, m.color) > got ? { lesson: missed, how: 'missed' } : { lesson: allowed, how: 'allowed' }
  }
  if (allowed) return { lesson: allowed, how: 'allowed' }
  if (missed) return { lesson: missed, how: 'missed' }
  if (winsPawn(m.after, after.pv, m)) return { lesson: 'hangingPiece', how: 'allowed' }
  if (winsPawn(m.before, before.pv, previous)) return { lesson: 'hangingPiece', how: 'missed' }
  const ending = endingOf(m.before)
  return ending ? { lesson: ending, how: 'missed' } : undefined
}

/**
 * Check one game. `quick` looks at every position; `deep` then confirms the suspicious ones,
 * so most of the time goes where the mistakes are.
 */
export async function checkGame(game: GameSummary, openings: Record<string, string>, quick: Analyse, deep: Analyse): Promise<Report> {
  const { moves } = loadGame(game.pgn)
  const side: Color = game.side === 'white' ? 'w' : 'b'
  const book = moves[0]?.before.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w') ? bookMoves(moves, openings) : []
  const report: Report = { url: game.url, opponent: game.opponent, date: +game.date, side, first: moves[0]?.san ?? '', opening: book.at(-1), found: {}, findings: [], other: 0 }
  if (!moves.length) return report

  let before = await quick(moves[0].before)
  for (const [i, m] of moves.entries()) {
    const after = await quick(m.after)
    if (i === 19) report.afterOpening = Math.round(mine(side, winAt(m.after, after)))
    if (m.color === side && i >= book.length) {
      if (uciOf(m) === before.pv[0] || m.san.endsWith('#')) {
        const [spotted] = motifs(m.before, before.pv, moves[i - 1])
        if (spotted) report.found[spotted] = (report.found[spotted] ?? 0) + 1
      } else {
        const grade = gradeMove(m, before, after)
        const loss = mine(side, winAt(m.before, before)) - mine(side, winAt(m.after, after))
        if (grade && (grade !== 'inaccuracy' || loss >= 7)) await confirm(m, moves[i - 1])
      }
    }
    before = after
  }
  return report

  async function confirm(m: Move, previous?: Move) {
    const [was, now] = [await deep(m.before), await deep(m.after)]
    const grade = gradeMove(m, was, now)
    if (!grade || grade === 'inaccuracy') return
    const topic = diagnose(m, was, now, previous)
    if (!topic) {
      report.other++
      return
    }
    const [best] = playLine(m.before, was.pv.slice(0, 1))
    const [reply] = playLine(m.after, now.pv.slice(0, 1))
    report.findings.push({
      ...topic,
      // A missed mate can cost little when you're winning anyway, but it's still worth fixing.
      cost: Math.max(10, Math.round(mine(side, winAt(m.before, was)) - mine(side, winAt(m.after, now)))),
      move: Number(m.before.split(' ')[5]),
      played: m.san,
      playedUci: uciOf(m),
      fen: previous?.before ?? m.before,
      line: [...(previous ? [uciOf(previous)] : []), was.pv[0]],
      best: best.san,
      reply: reply?.san,
    })
  }
}

export type Mistake = Finding & { key: string; opponent: string }
export type Advice = { lesson: string; missed: number; allowed: number; found: number; games: number; cost: number }
export type OpeningAdvice = { lesson: string; name: string; played?: string; side: Color; against?: string; win: number; games: number }

/** The four short mates are one skill, so they are counted together. */
export const familyOf = (lesson: string) => (lesson.startsWith('mateIn') ? 'mate' : lesson)

/** Your own mistakes that belong to a lesson, most expensive first. */
export function mistakesFor(reports: Report[], lesson: string): Mistake[] {
  return reports
    .flatMap((r) => r.findings.map((f) => ({ ...f, key: `${r.url}#${f.move}`, opponent: r.opponent })))
    .filter((f) => familyOf(f.lesson) === familyOf(lesson))
    .sort((a, b) => b.cost - a.cost)
}

/** The lessons that would have saved you the most, best first. One bad game is not a habit, so it takes two. */
export function advise(reports: Report[], top = 3): Advice[] {
  const families = new Set(reports.flatMap((r) => r.findings.map((f) => familyOf(f.lesson))))
  return [...families]
    .map((family) => {
      const own = reports.map((r) => r.findings.filter((f) => familyOf(f.lesson) === family))
      const all = own.flat()
      const times = (id: string) => all.filter((f) => f.lesson === id).length
      return {
        // Within a family, open the lesson you need most often; on a tie, the easier one.
        lesson: [...new Set(all.map((f) => f.lesson))].sort((a, b) => times(b) - times(a) || a.localeCompare(b))[0],
        missed: all.filter((f) => f.how === 'missed').length,
        allowed: all.filter((f) => f.how === 'allowed').length,
        found: reports.reduce((n, r) => n + Object.entries(r.found).reduce((k, [id, times]) => k + (familyOf(id) === family ? times : 0), 0), 0),
        games: own.filter((f) => f.length).length,
        cost: all.reduce((n, f) => n + f.cost, 0),
      }
    })
    .filter((a) => a.games > 1)
    .sort((a, b) => b.cost - a.cost)
    .slice(0, top)
}

/** The part of your opening play that costs you most, if it clearly goes badly. */
export function adviseOpening(reports: Report[]): OpeningAdvice | undefined {
  const groups = new Map<string, Report[]>()
  for (const r of reports) {
    if (r.afterOpening === undefined) continue
    const key = r.side === 'w' ? 'w' : r.first === 'e4' ? 'e4' : 'other'
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const average = (rs: Report[]) => rs.reduce((n, r) => n + r.afterOpening!, 0) / rs.length
  const deficit = (rs: Report[]) => (50 - average(rs)) * rs.length
  const worst = [...groups].filter(([, rs]) => rs.length >= 3 && average(rs) < 45).sort((a, b) => deficit(b[1]) - deficit(a[1]))[0]
  if (!worst) return undefined
  const [key, rs] = worst
  const common = (names: string[]) => [...new Set(names)].sort((a, b) => names.filter((n) => n === b).length - names.filter((n) => n === a).length)[0] as string | undefined
  const side = rs[0].side
  const plain = (s: string) => s.replace(/’/g, "'").toLowerCase()
  const played = common(rs.flatMap((r) => (r.opening && r.opening !== 'Opening theory' ? [r.opening.split(/[:,]/)[0]] : [])))
  const fallback = key === 'w' ? (common(rs.map((r) => r.first)) === 'd4' ? 'london-system' : 'italian-game') : key === 'e4' ? 'caro-kann-defense' : 'king-s-indian-defense'
  const lesson = openingLessons.find((o) => o.side === side && played && plain(played).startsWith(plain(o.name))) ?? openingLessons.find((o) => o.id === fallback)!
  return { lesson: lesson.id, name: lesson.name, played, side, against: key === 'e4' ? '1. e4' : key === 'other' ? 'other first moves' : undefined, win: Math.round(average(rs)), games: rs.length }
}
