import type { Move } from 'chess.js'

/** "12.Nf3" or "12...Nf6" */
export const moveLabel = (m: Move) => `${m.before.split(' ')[5]}${m.color === 'w' ? '.' : '...'}${m.san}`
