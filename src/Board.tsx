import { useEffect, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Kind } from './analysis'
import { Badge, KINDS } from './kinds'

export type Arrow = { from: string; to: string; color: string }

type Props = {
  fen: string
  side: 'white' | 'black'
  /** The move just played (UCI). Its squares are tinted, and its grade sits on the piece's corner. */
  last?: string
  kind?: Kind
  arrows?: Arrow[]
  /** A square to point out as a hint. */
  hint?: string
  /** When set, the side to move can play by dragging or by tapping two squares. */
  onMove?: (uci: string) => void
}

export function Board({ fen, side, last, kind, arrows = [], hint, onMove }: Props) {
  const [from, setFrom] = useState<string | null>(null)
  useEffect(() => setFrom(null), [fen, onMove === undefined])

  const chess = new Chess(fen)
  const targets = from ? chess.moves({ square: from as Square, verbose: true }).map((m) => m.to as string) : []

  function play(a: string, b: string): boolean {
    const move = chess.moves({ square: a as Square, verbose: true }).find((m) => m.to === b)
    if (!move || !onMove) return false
    setFrom(null)
    onMove(a + b + (move.promotion ? 'q' : '')) // shortcut: always promotes to a queen
    return true
  }

  const styles: Record<string, React.CSSProperties> = {}
  if (last) for (const s of [last.slice(0, 2), last.slice(2, 4)]) styles[s] = { background: kind ? `${KINDS[kind].color}99` : 'rgba(240, 200, 60, .45)' }
  if (chess.inCheck()) styles[chess.findPiece({ type: 'k', color: chess.turn() })[0]] = { background: 'rgba(200, 40, 30, .6)' }
  if (hint) styles[hint] = { boxShadow: 'inset 0 0 0 5px #2f9e5b' }
  if (from) styles[from] = { background: 'rgba(60, 140, 220, .5)' }
  for (const s of targets) styles[s] = { boxShadow: 'inset 0 0 0 4px rgba(60, 140, 220, .6)' }

  return (
    <div className="board">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: side,
          squareStyles: styles,
          arrows: arrows.map((a) => ({ startSquare: a.from, endSquare: a.to, color: a.color })),
          animationDurationInMs: 200,
          darkSquareStyle: { backgroundColor: '#7b93a8' },
          lightSquareStyle: { backgroundColor: '#e8edf1' },
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          canDragPiece: ({ piece }) => piece.pieceType[0] === chess.turn(),
          onPieceDrop: ({ sourceSquare, targetSquare }) => !!targetSquare && play(sourceSquare, targetSquare),
          onSquareClick: ({ square }) => {
            if (!onMove || (from && play(from, square))) return
            setFrom(chess.get(square as Square)?.color === chess.turn() ? square : null)
          },
        }}
      />
      {last && kind && <CornerBadge key={fen} square={last.slice(2, 4)} side={side} kind={kind} />}
    </div>
  )
}

/** The grade, centred on the top-right corner of a square and nudged inward at the board's edges. */
function CornerBadge({ square, side, kind }: { square: string; side: 'white' | 'black'; kind: Kind }) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const col = side === 'white' ? file : 7 - file
  const row = side === 'white' ? 7 - rank : rank
  return (
    <div
      className="corner-badge"
      data-kind={kind}
      style={{ left: `${(col + 1) * 12.5}%`, top: `${row * 12.5}%`, transform: `translate(${col === 7 ? -100 : -62}%, ${row === 0 ? 0 : -38}%)` }}
    >
      <Badge kind={kind} size="100%" />
    </div>
  )
}
