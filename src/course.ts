import type { Color } from 'chess.js'
import { playLine, remark } from './analysis'
import { openings, type Variation } from './openingLessons'
import type { Mistake } from './profile'
import type { Theme } from './themes'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** One thing to do on the board. */
export type Drill = {
  /** watch: step through with Next. guided: play the moves you're shown. solve: find them yourself. */
  mode: 'watch' | 'guided' | 'solve'
  fen: string
  line: string[]
  /** The side the learner plays. */
  you: Color
  prompt: string
  /** What each move does, by position in the line. */
  notes?: string[]
  /** Other first moves that are just as good. */
  also?: string[]
  hint?: string
  /** Shown once it's finished. */
  done?: string
  /** From the learner's own game: what they played. Any move that isn't a mistake solves it. */
  instead?: string
  /** Identifies that mistake, to remember it's fixed. */
  key?: string
}
/** `own` parts come from the learner's games. They change over time, so they don't count as finished. */
export type Part = { name: string; drills: Drill[]; own?: boolean }
export type Course = { id: string; name: string; parts: Part[] }

/** A puzzle as stored: position, moves (the opponent's comes first), rating. */
export type Puzzle = [fen: string, moves: string, rating: number]

const SIDE = { w: 'White', b: 'Black' }

export const THEME_PARTS = ['Learn', 'Practice', 'Harder', 'Challenge']
export const OPENING_PARTS = ['Learn', 'From memory']

/** Mistakes to practise in one sitting. */
const SITTING = 5

export function themeCourse(theme: Theme, puzzles: Puzzle[], mistakes: Mistake[] = []): Course {
  const drill = ([fen, moves]: Puzzle): Drill => {
    const you = fen.split(' ')[1] === 'w' ? 'b' : 'w'
    return { mode: 'solve', fen, line: moves.split(' '), you, prompt: `You’re ${SIDE[you]}. ${theme.task}`, hint: theme.look }
  }
  const demo = drill(puzzles[0])
  const moves = playLine(demo.fen, demo.line)
  const watch: Drill = {
    ...demo,
    mode: 'watch',
    prompt: theme.idea,
    notes: moves.map((m, i) => (i === 0 ? `The position after this move is where the idea appears. ${theme.look}` : remark(m, moves[i - 1]))),
    done: 'Now you try. The first few are easy.',
  }
  const extra = theme.id === 'hangingPiece' ? safetyDrills : []
  return {
    id: theme.id,
    name: theme.name,
    parts: [
      { name: THEME_PARTS[0], drills: [watch, ...puzzles.slice(1, 4).map(drill), ...extra] },
      { name: THEME_PARTS[1], drills: puzzles.slice(4, 9).map(drill) },
      { name: THEME_PARTS[2], drills: puzzles.slice(9, 14).map(drill) },
      { name: THEME_PARTS[3], drills: puzzles.slice(14, 19).map(drill) },
      // Last in the list so the numbers of the other parts stay the same; shown second.
      ...(mistakes.length ? [{ name: 'Your games', own: true, drills: mistakes.slice(0, SITTING).map((m) => ownDrill(theme, m)) }] : []),
    ],
  }
}

function ownDrill(theme: Theme, m: Mistake): Drill {
  const you = m.line.length === 2 ? (m.fen.split(' ')[1] === 'w' ? 'b' : 'w') : (m.fen.split(' ')[1] as Color)
  const from = `From your game against ${m.opponent}, move ${m.move}. You’re ${SIDE[you]}.`
  return {
    mode: 'solve',
    fen: m.fen,
    line: m.line,
    you,
    prompt: m.how === 'missed' ? `${from} You played ${m.played} and missed something better. ${theme.task}` : `${from} You played ${m.played}${m.reply ? `, which allowed ${m.reply}` : ''}. Find something better.`,
    hint: m.how === 'missed' ? theme.look : 'Before you move, ask what your opponent would like to do next, and stop it.',
    done: `In the game you played ${m.played}. The engine’s first choice was ${m.best}.`,
    instead: m.playedUci,
    key: m.key,
  }
}

/** The other half of hanging pieces: keeping your own safe. */
const safetyDrills: Drill[] = [
  {
    mode: 'solve',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    line: ['b8c6'],
    you: 'b',
    prompt: 'Now protect your own pieces. You’re Black, and White’s knight attacks your e5 pawn. Defend it with a knight.',
    hint: 'Which knight can reach a square that covers e5?',
    done: 'The knight guards e5 and develops a piece at the same time.',
  },
  {
    mode: 'solve',
    fen: 'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4',
    line: ['b5a4'],
    also: ['b5c6', 'b5c4', 'b5d3', 'b5e2', 'b5f1'],
    you: 'w',
    prompt: 'You’re White, and a pawn attacks your bishop. Don’t lose it for just a pawn.',
    hint: 'Move the bishop to a safe square, or trade it for a piece of equal value.',
    done: 'Moving it to safety or trading it for the knight both work. Before every move, ask: can any of my pieces be taken for free?',
  },
]

export function openingCourse(v: Variation, name: string): Course {
  const line = v.moves.map((m) => m.uci)
  const notes = v.moves.map((m) => m.note)
  const base = { fen: START, line, you: v.side, notes, done: v.plan }
  return {
    id: v.id,
    name: `${name}: ${v.name}`,
    parts: [
      { name: OPENING_PARTS[0], drills: [{ ...base, mode: 'guided', prompt: v.idea }] },
      { name: OPENING_PARTS[1], drills: [{ ...base, mode: 'solve', prompt: `Play the line from memory. You’re ${SIDE[v.side]}.` }] },
    ],
  }
}

export const findVariation = (id: string) => {
  for (const o of openings) for (const v of o.variations) if (v.id === id) return { opening: o, variation: v }
}

const KEY = 'lesson-progress'
/** Finished part numbers for each course id. */
export type Progress = Record<string, number[]>
export const loadProgress = (): Progress => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Progress
  } catch {
    return {}
  }
}
export function saveDone(progress: Progress, id: string, part: number): Progress {
  const next = { ...progress, [id]: [...new Set([...(progress[id] ?? []), part])] }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

const FIXED = 'fixed-mistakes'
export const loadFixed = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(FIXED) ?? '[]') as string[]
  } catch {
    return []
  }
}
export function saveFixed(fixed: string[], key: string): string[] {
  const next = [...new Set([...fixed, key])].slice(-400)
  localStorage.setItem(FIXED, JSON.stringify(next))
  return next
}
