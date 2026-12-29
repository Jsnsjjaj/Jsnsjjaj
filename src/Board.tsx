import { useEffect, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'

type Props = {
  fen: string
  side: 'white' | 'black'
  /** UCI moves to draw: the last move is highlighted, the best one gets an arrow. */
  last?: string
  best?: string
  /** When set, the side to move can play by dragging or by tapping two squares. */
  onMove?: (uci: string) => void
}

export function Board({ fen, side, last, best, onMove }: Props) {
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
  if (last) for (const s of [last.slice(0, 2), last.slice(2, 4)]) styles[s] = { background: 'rgba(240, 200, 60, .45)' }
  if (from) styles[from] = { background: 'rgba(60, 140, 220, .5)' }
  for (const s of targets) styles[s] = { boxShadow: 'inset 0 0 0 4px rgba(60, 140, 220, .6)' }

  return (
    <Chessboard
      options={{
        position: fen,
        boardOrientation: side,
        squareStyles: styles,
        arrows: best ? [{ startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: '#2f9e5b' }] : [],
        animationDurationInMs: 150,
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
  )
}
