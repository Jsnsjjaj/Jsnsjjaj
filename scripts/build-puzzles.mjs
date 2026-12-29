// Picks the lesson puzzles from the public-domain Lichess puzzle database and writes src/puzzles.json.
//   curl https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | node scripts/build-puzzles.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'

const ids = [...readFileSync('src/themes.ts', 'utf8').matchAll(/^    \['(\w+)',/gm)].map((m) => m[1])
// One rating per puzzle, easy to hard: 4 to learn (the first is the worked example), then 5 for each later part.
const TARGETS = [400, 500, 600, 700, 760, 820, 880, 940, 1000, 1060, 1120, 1180, 1240, 1300, 1360, 1420, 1480, 1540, 1600]
const MAX_KEPT = 6000

/** Lichess has one "attraction" theme. Split it by whether the lured piece is the king. */
function lure(fen, moves) {
  const c = new Chess(fen)
  let square
  for (const [i, uci] of moves.entries()) {
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (i % 2) square = m.to
    else if (m.to === square && m.captured) return m.piece === 'k' ? 'attraction' : 'decoy'
  }
}

const kept = Object.fromEntries(ids.map((id) => [id, []]))
for await (const row of createInterface({ input: process.stdin })) {
  const [id, fen, line, rating, , popularity, plays, themes] = row.split(',')
  if (!(+rating < 1900) || +popularity < 75 || +plays < 50) continue
  const tags = themes.split(' ')
  const moves = line.split(' ')
  // The board always promotes to a queen, so skip puzzles that need something else.
  if (moves.length > 8 || moves.some((m, i) => i % 2 && m[4] && m[4] !== 'q')) continue
  for (let tag of tags) {
    if (tag === 'attraction') tag = lure(fen, moves)
    const list = kept[tag]
    if (!list || list.length >= MAX_KEPT) continue
    let penalty = (100 - popularity) * 4 + (plays < 500 ? 60 : 0)
    const pattern = /Mate$/.test(tag)
    if (!pattern && !/^mateIn/.test(tag) && tags.includes('mate')) penalty += 150 // tactics that win material teach more clearly
    if (pattern && moves.length > 4) penalty += 150
    if (moves.length > 6 && !/^mateIn/.test(tag)) penalty += 100
    list.push({ id, fen, line, rating: +rating, penalty })
  }
}

const used = new Set()
const out = {}
for (const id of [...ids].sort((a, b) => kept[a].length - kept[b].length)) {
  const picked = TARGETS.map((target) => {
    let best
    let score = Infinity
    for (const p of kept[id]) {
      const s = Math.abs(p.rating - target) + p.penalty
      if (s < score && !used.has(p.id)) [best, score] = [p, s]
    }
    if (!best) throw new Error(`Not enough puzzles for ${id}`)
    used.add(best.id)
    return best
  }).sort((a, b) => a.rating - b.rating)
  out[id] = picked.map((p) => [p.fen, p.line, p.rating])
  console.log(id.padEnd(18), String(kept[id].length).padStart(5), picked.map((p) => p.rating).join(' '))
}
writeFileSync('src/puzzles.json', `{\n${ids.map((id) => `"${id}": [\n${out[id].map((p) => JSON.stringify(p)).join(',\n')}\n]`).join(',\n')}\n}\n`)
