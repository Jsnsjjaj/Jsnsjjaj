import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { toSummary, type ApiGame } from './chesscom'
import { parseInfo } from './engine'
import { exercises } from './exercises'
import { loadMoves, reviewMove } from './analysis'

const last = (pgn: string) => loadMoves(pgn).at(-1)!

test('engine scores are converted to White’s point of view', () => {
  expect(parseInfo('info depth 9 multipv 1 score cp 35 nodes 1 pv e7e5 g1f3', 'b')).toEqual({ cp: -35, pv: ['e7e5', 'g1f3'] })
  expect(parseInfo('info depth 9 score mate 2 nodes 1 pv d8h4', 'b')).toEqual({ mate: -2, pv: ['d8h4'] })
  expect(parseInfo('info depth 9 score cp 35 lowerbound nodes 1 pv e7e5', 'b')).toBeNull()
})

test('allowing mate is a blunder', () => {
  const r = reviewMove(last('1. f3 e5 2. g4'), { cp: -80, pv: ['d2d4'] }, { mate: -1, pv: ['d8h4'] })
  expect(r).toMatchObject({ grade: 'blunder', theme: 'mate', bestSan: 'd4' })
  expect(r.why).toContain('Qh4#')
})

test('delivering checkmate is never an error', () => {
  expect(reviewMove(last('1. f3 e5 2. g4 Qh4#'), { mate: -1, pv: ['d8h4'] }, { cp: 0, pv: [] })).toMatchObject({ win: 0 })
  expect(reviewMove(last('1. f3 e5 2. g4 Qh4#'), { mate: -1, pv: ['d8h4'] }, { cp: 0, pv: [] }).grade).toBeUndefined()
})

test('an undefended piece is called hanging', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4'), { cp: 40, pv: ['g8f6'] }, { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] })
  expect(r).toMatchObject({ grade: 'blunder', theme: 'hanging' })
  expect(r.why).toContain('bishop on g4 undefended')
})

test('an even trade is not called a lost piece', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6'), { cp: 40, pv: ['b5a4'] }, { cp: -30, pv: ['d7c6', 'f3e5', 'd8d4'] })
  expect(r.theme).not.toBe('hanging')
})

test('a missed free piece is explained', () => {
  const r = reviewMove(last('1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. h3 Bg4 5. O-O'), { cp: 400, pv: ['h3g4', 'g8f6', 'd2d3'] }, { cp: 20, pv: ['g4f3'] })
  expect(r.why).toContain('missed a free bishop')
})

test('Chess.com games are read from the player’s side', () => {
  const g: ApiGame = {
    url: 'u', pgn: '1. e4', end_time: 0, time_class: 'rapid', rules: 'chess',
    white: { username: 'Rival', rating: 900, result: 'win' }, black: { username: 'Me', rating: 880, result: 'resigned' },
  }
  expect(toSummary(g, 'me')).toMatchObject({ side: 'black', opponent: 'Rival', result: 'Lost' })
  expect(toSummary({ ...g, rules: 'chess960' }, 'me')).toBeNull()
})

test('every lesson answer is a legal move', () => {
  for (const ex of exercises) for (const a of ex.answers) expect(() => new Chess(ex.fen).move(a)).not.toThrow()
})

test('walking into a short mate is flagged even in a lost position', () => {
  const r = reviewMove(last('1. f3 e5 2. g4'), { cp: -1200, pv: ['d2d4'] }, { mate: -1, pv: ['d8h4'] })
  expect(r).toMatchObject({ grade: 'mistake', theme: 'mate' })
})

test('missing a short mate is flagged even when still winning', () => {
  const r = reviewMove(last('1. f3 e5 2. g4 a6'), { mate: -1, pv: ['d8h4'] }, { cp: -1200, pv: ['d2d4'] })
  expect(r.grade).toBe('mistake')
  expect(r.why).toContain('forced checkmate in 1')
})
