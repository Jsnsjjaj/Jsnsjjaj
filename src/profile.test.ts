import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { playLine } from './analysis'
import type { GameSummary } from './chesscom'
import { themeCourse, type Puzzle } from './course'
import type { Eval } from './engine'
import { motifs } from './motifs'
import openings from './openings.json'
import { advise, adviseOpening, checkGame, endingOf, mistakesFor, type Finding, type Report } from './profile'
import puzzleData from './puzzles.json'
import { themes } from './themes'

const puzzles = puzzleData as unknown as Record<string, Puzzle[]>
/** Share of a theme's puzzles whose solution is recognised as that theme. */
const recognised = (id: string) => {
  const hits = puzzles[id].filter(([fen, line]) => {
    const [first, ...rest] = line.split(' ')
    const [before] = playLine(fen, [first])
    return (motifs(before.after, rest, before) as string[]).includes(id)
  })
  return hits.length / puzzles[id].length
}

test('tactics are recognised in puzzles labelled by Lichess', () => {
  for (const id of ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate']) expect(recognised(id), id).toBeGreaterThan(0.9)
  for (const id of ['fork', 'skewer']) expect(recognised(id), id).toBeGreaterThan(0.6)
})

test('a fair trade is not called a tactic', () => {
  const [before] = playLine('r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', ['a7a6'])
  expect(motifs(before.after, ['b5c6', 'd7c6', 'e1g1'], before)).toEqual([])
})

const summary = (pgn: string, side: 'white' | 'black'): GameSummary => ({ url: 'g', pgn, side, opponent: 'Rival', opponentRating: 500, result: 'Lost', timeClass: 'rapid', date: new Date(0) })
/** An engine that knows a few positions, by the moves that lead to them, and calls the rest equal. */
const engine = (known: Record<string, Eval>) => {
  const byFen = Object.fromEntries(Object.entries(known).map(([line, e]) => {
    const c = new Chess()
    if (line) c.loadPgn(line)
    return [c.fen(), e]
  }))
  return async (fen: string): Promise<Eval> => byFen[fen] ?? { cp: 0, pv: [new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))[0]] }
}

test('a piece left loose is reported as a hanging piece, with a drill to put it right', async () => {
  const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4 5. hxg4'
  const after = { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] }
  const analyse = engine({ '1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3': { cp: 30, pv: ['g8f6'] }, '1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4': after, [pgn]: { cp: 400, pv: ['g8f6'] } })
  const report = await checkGame(summary(pgn, 'black'), openings, analyse, analyse)
  expect(report.findings).toHaveLength(1)
  expect(report.findings[0]).toMatchObject({ lesson: 'hangingPiece', how: 'allowed', move: 4, played: 'Bg4', best: 'Nf6', reply: 'hxg4', line: ['h2h3', 'g8f6'] })
  // The opponent's own moves are never held against you.
  expect((await checkGame(summary(pgn, 'white'), openings, analyse, analyse)).findings).toEqual([])

  const theme = themes.find((t) => t.id === 'hangingPiece')!
  const own = themeCourse(theme, puzzles.hangingPiece, mistakesFor([report], 'hangingPiece')).parts.at(-1)!
  expect(own).toMatchObject({ own: true, drills: [{ you: 'b', instead: 'c8g4', key: 'g#4' }] })
  expect(own.drills[0].prompt).toContain('You played Bg4, which allowed hxg4.')
  expect(playLine(own.drills[0].fen, own.drills[0].line).at(-1)!.san).toBe('Nf6')
})

test('a missed mate is reported, a found one is counted as spotted', async () => {
  const start = '1. f3 e5 2. g4'
  const mate: Eval = { mate: -1, pv: ['d8h4'] }
  const missed = await checkGame(summary(`${start} a6`, 'black'), {}, engine({ [start]: mate }), engine({ [start]: mate }))
  expect(missed.findings[0]).toMatchObject({ lesson: 'mateIn1', how: 'missed', best: 'Qh4#' })
  const found = await checkGame(summary(`${start} Qh4#`, 'black'), {}, engine({ [start]: mate }), engine({}))
  expect(found).toMatchObject({ found: { mateIn1: 1 }, findings: [] })
})

const finding = (lesson: string, cost: number, how: Finding['how'] = 'missed'): Finding => ({ lesson, how, cost, move: 9, played: 'a6', playedUci: 'a7a6', fen: '', line: [], best: 'h6' })
const report = (n: number, r: Partial<Report>): Report => ({ url: `g${n}`, opponent: 'Rival', date: n, side: 'w', first: 'e4', found: {}, findings: [], other: 0, ...r })

test('lessons are ranked by what the mistakes cost, and need more than one game', () => {
  const plan = advise([
    report(1, { findings: [finding('fork', 20), finding('mateIn2', 30), finding('pin', 90)], found: { fork: 2 } }),
    report(2, { findings: [finding('fork', 25), finding('mateIn1', 40, 'allowed'), finding('mateIn1', 10)] }),
  ])
  expect(plan.map((a) => a.lesson)).toEqual(['mateIn1', 'fork']) // short mates count as one skill; one bad pin is not a habit
  expect(plan[0]).toMatchObject({ missed: 2, allowed: 1, games: 2, cost: 80 })
  expect(plan[1]).toMatchObject({ missed: 2, found: 2 })
})

test('opening advice picks a lesson that fits the side and first move', () => {
  const games = (r: Partial<Report>) => [1, 2, 3].map((n) => report(n, r))
  expect(adviseOpening(games({ side: 'b', opening: 'Sicilian Defense: Old Sicilian', afterOpening: 20 }))).toMatchObject({ lesson: 'sicilian-defense', win: 20, games: 3 })
  expect(adviseOpening(games({ opening: "King's Gambit Accepted", afterOpening: 20 }))).toMatchObject({ lesson: 'king-s-gambit' })
  expect(adviseOpening(games({ side: 'b', opening: 'Alekhine Defense', afterOpening: 20 }))).toMatchObject({ lesson: 'caro-kann-defense', played: 'Alekhine Defense' })
  expect(adviseOpening(games({ first: 'd4', afterOpening: 20 }))).toMatchObject({ lesson: 'london-system' })
  expect(adviseOpening(games({ side: 'b', first: 'd4', afterOpening: 20 }))).toMatchObject({ lesson: 'king-s-indian-defense' })
  expect(adviseOpening(games({ afterOpening: 48 }))).toBeUndefined()
})

test('every lesson the advice can name exists', () => {
  const ids = new Set(themes.map((t) => t.id))
  for (const pieces of ['', 'r', 'q', 'qr', 'b', 'n']) expect(ids).toContain(endingOf(`4k3/8/8/8/8/8/8/${pieces}K${7 - pieces.length} w - - 0 1`))
  expect(endingOf('4k3/8/8/8/8/8/8/rbK5 w - - 0 1')).toBeUndefined()
})
