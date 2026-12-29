import { expect, test } from 'vitest'
import { toSummary, type ApiGame } from './chesscom'
import { parseInfo } from './engine'
import { openings as openingLessons } from './openingLessons'
import { themes } from './themes'
import { themeCourse, openingCourse, type Puzzle } from './course'
import puzzleData from './puzzles.json'
import openings from './openings.json'
import { accuracy, bookMoves, comment, loadGame, playLine, reviewMove } from './analysis'

const last = (pgn: string) => loadGame(pgn).moves.at(-1)!
const why = (r: ReturnType<typeof reviewMove>) => comment(r, true).text

test('engine scores are converted to White’s point of view', () => {
  expect(parseInfo('info depth 9 multipv 1 score cp 35 nodes 1 pv e7e5 g1f3', 'b')).toEqual({ rank: 1, cp: -35, pv: ['e7e5', 'g1f3'] })
  expect(parseInfo('info depth 9 score mate 2 nodes 1 pv d8h4', 'b')).toEqual({ rank: 1, mate: -2, pv: ['d8h4'] })
  expect(parseInfo('info depth 9 score cp 35 lowerbound nodes 1 pv e7e5', 'b')).toBeNull()
})

test('allowing mate is a blunder', () => {
  const r = reviewMove(last('1. f3 e5 2. g4'), { cp: -80, pv: ['d2d4'] }, { mate: -1, pv: ['d8h4'] })
  expect(r).toMatchObject({ kind: 'blunder', theme: 'mate', bestSan: 'd4' })
  expect(why(r)).toContain('Qh4#')
})

test('delivering checkmate is best, whatever the engine preferred', () => {
  const r = reviewMove(last('1. f3 e5 2. g4 Qh4#'), { mate: -1, pv: ['d8h4'] }, { cp: 0, pv: [] })
  expect(r).toMatchObject({ win: 0, kind: 'best' })
})

test('an undefended piece is called hanging', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4'), { cp: 40, pv: ['g8f6'] }, { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] })
  expect(r).toMatchObject({ kind: 'blunder', theme: 'hanging' })
  expect(why(r)).toContain('bishop on g4 undefended')
})

test('an even trade is not called a lost piece', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6'), { cp: 40, pv: ['b5a4'] }, { cp: -30, pv: ['d7c6', 'f3e5', 'd8d4'] })
  expect(r.theme).not.toBe('hanging')
})

test('a missed free piece is explained', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4 5. O-O'), { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] }, { cp: 20, pv: ['g4f3'] })
  expect(why(r)).toContain('missed a free bishop')
})

test('Chess.com games are read from the player’s side', () => {
  const g: ApiGame = {
    url: 'u', pgn: '1. e4', end_time: 0, time_class: 'rapid', rules: 'chess',
    white: { username: 'Rival', rating: 900, result: 'win' }, black: { username: 'Me', rating: 880, result: 'resigned' },
  }
  expect(toSummary(g, 'me')).toMatchObject({ side: 'black', opponent: 'Rival', result: 'Lost' })
  expect(toSummary({ ...g, rules: 'chess960' }, 'me')).toBeNull()
})

test('every opening line is legal and its first moves are real theory', () => {
  for (const o of openingLessons)
    for (const v of o.variations) {
      const { moves } = loadGame(v.moves.map((m) => m.san).join(' '))
      expect(moves).toHaveLength(v.moves.length)
      expect(bookMoves(moves, openings).length, v.id).toBeGreaterThanOrEqual(3)
      expect(v.moves.every((m) => m.note.length > 5), v.id).toBe(true)
      expect(openingCourse(v, o.name).parts).toHaveLength(2)
    }
})

test('every theme has a full set of legal puzzles that end on the learner’s move', () => {
  const puzzles = puzzleData as unknown as Record<string, Puzzle[]>
  expect(new Set(themes.map((t) => t.id)).size).toBe(themes.length)
  for (const t of themes) {
    expect(puzzles[t.id]?.length, t.id).toBe(19)
    for (const part of themeCourse(t, puzzles[t.id]).parts)
      for (const d of part.drills) {
        const moves = playLine(d.fen, d.line)
        expect(moves.at(-1)!.color, t.id).toBe(d.you)
        if (/mate/i.test(t.id)) expect(moves.at(-1)!.san, `${t.id} ${d.fen}`).toMatch(/#$/)
        const n = t.id.match(/^mateIn(\d)$/)?.[1]
        if (n) expect(moves.filter((m) => m.color === d.you)).toHaveLength(Number(n))
      }
  }
})

test('walking into a short mate is flagged even in a lost position', () => {
  const r = reviewMove(last('1. f3 e5 2. g4'), { cp: -1200, pv: ['d2d4'] }, { mate: -1, pv: ['d8h4'] })
  expect(r).toMatchObject({ kind: 'mistake', theme: 'mate' })
})

test('missing a short mate is flagged even when still winning', () => {
  const r = reviewMove(last('1. f3 e5 2. g4 a6'), { mate: -1, pv: ['d8h4'] }, { cp: -1200, pv: ['d2d4'] })
  expect(r.kind).toBe('miss')
  expect(why(r)).toContain('forced checkmate in 1')
})

test('sound moves are graded by how close they are to the best one', () => {
  const m = last('1. e4 e5 2. Nf3')
  const kind = (before: object, after: number) => reviewMove(m, { pv: ['b1c3'], cp: 30, ...before }, { cp: after, pv: ['b8c6'] }).kind
  expect(kind({ pv: ['g1f3'], second: { cp: 20 } }, 30)).toBe('best')
  expect(kind({ pv: ['g1f3'], second: { cp: -300 } }, 30)).toBe('great')
  expect(kind({}, 20)).toBe('excellent')
  expect(kind({}, -10)).toBe('good')
  expect(kind({}, -80)).toBe('mistake')
  expect(kind({}, -400)).toBe('blunder')
})

test('a sound queen sacrifice is brilliant, a plain recapture is not great', () => {
  const sac = last('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Bxf7+')
  expect(reviewMove(sac, { cp: 100, pv: ['c4f7'], second: { cp: 20 } }, { cp: 100, pv: ['e8f7'] }).kind).toBe('brilliant')
  const { moves } = loadGame('1. e4 d5 2. exd5 Qxd5')
  expect(reviewMove(moves[3], { cp: 40, pv: ['d8d5'], second: { cp: 300 } }, { cp: 40, pv: ['b1c3'] }, moves[2]).kind).toBe('best')
})

test('opening moves are named until the game leaves theory', () => {
  const { moves } = loadGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 5. h4')
  const names = bookMoves(moves, openings)
  expect(names).toHaveLength(8)
  expect(names[4]).toBe('Ruy Lopez')
})

test('comments speak to the reader about either player', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4'), { cp: 40, pv: ['g8f6'] }, { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] })
  expect(comment(r, true).text).toBe('This leaves your bishop on g4 undefended, so your opponent can take it with hxg4.')
  expect(comment(r, false).text).toBe('This leaves their bishop on g4 undefended, so you can take it with hxg4.')
})

test('accuracy is high for steady play and drops with blunders', () => {
  const { moves } = loadGame('1. e4 e5 2. Nf3 Nc6')
  const play = (cps: number[]) => moves.map((m, i) => reviewMove(m, { cp: cps[i], pv: [m.from + m.to] }, { cp: cps[i + 1], pv: [] }))
  expect(accuracy(play([20, 20, 20, 20, 20]), 'b')).toBeGreaterThan(99)
  expect(accuracy(play([20, 20, 20, 20, 600]), 'b')).toBeLessThan(70)
})

test('score swings in a completely decided game are not errors', () => {
  const kind = (from: number, to: number) => reviewMove(last('1. e4 e5 2. Nf3'), { cp: from, pv: ['b1c3'] }, { cp: to, pv: ['b8c6'] }).kind
  expect(kind(-1200, -6300)).toBe('excellent')
  expect(kind(900, 550)).toBe('inaccuracy')
})
