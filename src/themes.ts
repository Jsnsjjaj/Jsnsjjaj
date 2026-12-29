import type { PieceSymbol } from 'chess.js'

export type Category = 'Mate in 1–4' | 'Tactics' | 'Mate patterns' | 'Attacking' | 'Endgames'
export type Theme = {
  /** Matches the Lichess puzzle theme, except decoy and attraction, which split one theme in two. */
  id: string
  name: string
  icon: PieceSymbol
  category: Category
  /** What it is, in plain words. */
  idea: string
  /** What to look for. Doubles as the first hint. */
  look: string
  task: string
}

const group = (category: Category, task: string, rows: [id: string, name: string, icon: PieceSymbol, idea: string, look: string, task?: string][]): Theme[] =>
  rows.map(([id, name, icon, idea, look, own]) => ({ id, name, icon, category, idea, look, task: own ?? task }))

export const themes: Theme[] = [
  ...group('Mate in 1–4', '', [
    ['mateIn1', 'Mate in 1', 'q', 'One move ends the game. The king is attacked, can’t move away, can’t block, and nothing can take the attacker.', 'Try every check. For each one, ask: can the king run, can something block, can anything take?', 'Find checkmate in one move.'],
    ['mateIn2', 'Mate in 2', 'r', 'Your first move forces a reply, and your second is mate. Forcing moves leave your opponent little choice.', 'Start with checks and captures. Picture the reply before you move.', 'Find checkmate in two moves.'],
    ['mateIn3', 'Mate in 3', 'n', 'The same idea with one more step. Keep forcing, and look for moves that take escape squares away.', 'Which squares can the king run to? Find checks that close them one by one.', 'Find checkmate in three moves.'],
    ['mateIn4', 'Mate in 4', 'k', 'A longer hunt. Don’t calculate everything: follow the checks and keep the king boxed in.', 'Look for a check with only one legal reply, then look again from there.', 'Find checkmate in four moves.'],
  ]),
  ...group('Tactics', 'Find the tactic.', [
    ['sacrifice', 'Sacrifice', 'q', 'You give up material on purpose because you get more back: mate, a bigger piece, or a winning attack.', 'Look at captures and checks that seem to lose a piece. What happens after your opponent takes?', 'Give something up to get something better.'],
    ['hangingPiece', 'Hanging piece', 'p', 'A hanging piece can be taken for free, because nothing protects it well enough. Spotting these wins more games than anything else.', 'Ask what your opponent’s last move left undefended.', 'Something is loose. Take it.'],
    ['fork', 'Fork', 'n', 'One piece attacks two targets at once. Your opponent can only save one.', 'Look for a square where one piece hits the king and something valuable, or two loose pieces.', 'Attack two things at once.'],
    ['pin', 'Pin', 'b', 'A pinned piece can’t move without exposing something more valuable behind it.', 'Find a piece stuck in front of its king or queen. It can’t defend properly, so attack it or ignore it.', 'Use the pin.'],
    ['skewer', 'Skewer', 'r', 'The reverse of a pin: attack the valuable piece first, and win the one behind it when it moves.', 'Look for a king or queen lined up with another piece.', 'Attack through one piece to win another.'],
    ['discoveredAttack', 'Discovered attack', 'n', 'Move one piece out of the way and the piece behind it attacks. You make two threats with one move.', 'Find your own piece blocking your rook, bishop or queen. Where could it jump with a threat?', 'Uncover an attack.'],
    ['discoveredCheck', 'Discovered check', 'n', 'The uncovered attack is a check, so the piece that moved can do almost anything.', 'Which of your pieces stands between your attacker and the king? Move it to the most damaging square.', 'Uncover a check.'],
    ['doubleCheck', 'Double check', 'k', 'Two pieces give check at once. Blocking or taking can’t stop both, so the king has to move.', 'Look for a discovered check where the moving piece also gives check.', 'Check with two pieces at once.'],
    ['xRayAttack', 'X-ray', 'q', 'A piece attacks or defends a square through another piece standing in between.', 'Look past the first piece on a line. Who really controls the square at the end?', 'Look through the pieces.'],
    ['deflection', 'Deflection', 'q', 'Force a defender away from the job it’s doing.', 'Which enemy piece is holding everything together? Make it move.', 'Drag a defender away.'],
    ['decoy', 'Decoy', 'q', 'Offer something to pull an enemy piece onto a bad square, then hit it there.', 'Where would you love that piece to stand? Put something there that it has to take.', 'Lure a piece to a bad square.'],
    ['attraction', 'Attraction', 'k', 'A decoy aimed at the king: give up a piece to drag the king into the open.', 'Look for a sacrifice right next to the king that it has to take.', 'Pull the king out.'],
    ['interference', 'Interference', 'r', 'Put a piece between a defender and what it defends, so the connection is cut.', 'Find the line between a defender and its target. Can you land on it with a threat?', 'Cut the connection.'],
    ['clearance', 'Clearance', 'q', 'Your own piece is in the way. Move it with a threat so another piece can use the square or line.', 'Which square or line do you wish was empty? Clear it without giving your opponent time.', 'Clear the way.'],
    ['intermezzo', 'Zwischenzug', 'q', 'An in-between move. Instead of the expected recapture, you make a bigger threat first.', 'Before you take back, ask if there’s a check or a stronger threat available.', 'Don’t recapture yet.'],
    ['capturingDefender', 'Remove the defender', 'r', 'Take the piece that protects your real target.', 'Pick a target and ask what protects it. Can you take that first?', 'Take the guard away.'],
    ['trappedPiece', 'Trapped piece', 'b', 'A piece with no safe squares is as good as lost, even before you attack it.', 'Look for an enemy piece deep in your territory or stuck behind its own pawns. Take away its exits.', 'Trap a piece.'],
  ]),
  ...group('Mate patterns', 'Find the checkmate.', [
    ['backRankMate', 'Back rank', 'r', 'A rook or queen mates along the last row because the king is shut in by its own pawns.', 'Is the king stuck behind its pawns? Get a rook or queen to the last row.'],
    ['smotheredMate', 'Smothered', 'n', 'A knight mates a king that is completely surrounded by its own pieces.', 'If the king can’t move at all, any knight check may be mate.'],
    ['operaMate', 'Opera mate', 'r', 'A rook mates next to the king while a bishop protects the rook. Named after a game Morphy played at the opera.', 'Look for a rook landing beside the king on a square your bishop covers.'],
    ['anastasiaMate', 'Anastasia', 'n', 'A knight covers the escape squares while a rook or queen mates along the edge of the board.', 'Is the king on the edge with its own piece beside it? Use the knight to cover the rest.'],
    ['pillsburysMate', 'Pillsbury', 'r', 'A rook mates on the open file while a bishop covers the king’s way out.', 'Open the file in front of the castled king, with your bishop aimed at the corner.'],
    ['epauletteMate', 'Epaulette', 'q', 'The king’s own pieces stand on both sides of it, so a queen in front gives mate.', 'Look for a king with its own rooks or pieces at both shoulders.'],
    ['hookMate', 'Hook mate', 'r', 'A rook, knight and pawn work in a chain: the pawn protects the knight, and the knight protects the rook.', 'Find a knight protected by a pawn, then a rook check on a square the knight covers.'],
    ['swallowstailMate', 'Swallow’s tail', 'q', 'The queen checks from right next to the king, and the two squares behind it are blocked by its own pieces.', 'If two squares behind the king are filled, bring a protected queen up close.'],
    ['doubleBishopMate', 'Two bishops', 'b', 'Two bishops on neighbouring diagonals sweep the king off every square.', 'Which two diagonals point at the king? Get a bishop on each.'],
    ['arabianMate', 'Arabian', 'n', 'A rook mates a cornered king, protected by a knight that also covers the escape square.', 'King in the corner? Put the knight two squares away on the diagonal, then bring in the rook.'],
    ['dovetailMate', 'Dovetail', 'q', 'The queen mates diagonally next to the king, whose last two squares are filled by its own pieces.', 'Look for a protected queen check from the diagonal when the king’s own pieces are in its way.'],
    ['triangleMate', 'Triangle', 'q', 'Queen and rook form a triangle with the king and cover all of its exits.', 'Bring the queen and rook close, on the same row or column with a gap between them.'],
    ['blindSwineMate', 'Blind swine', 'r', 'Two rooks on the seventh row mate a castled king that’s blocked by its own rook.', 'Get both rooks on the seventh row and check from there.'],
    ['bodenMate', 'Boden’s mate', 'b', 'Two bishops on crossing diagonals mate a king that is hemmed in by its own pieces.', 'King castled queenside? See if your bishops’ diagonals cross in front of it. A sacrifice often opens the way.'],
    ['killBoxMate', 'Kill box', 'r', 'A rook next to the king, protected by the queen, traps it in a three-by-three box.', 'Put the rook beside the king with the queen protecting it from a diagonal.'],
    ['morphysMate', 'Morphy’s mate', 'b', 'A bishop gives check along the long diagonal while a rook covers the open file.', 'If your rook controls the file next to the king, look for a bishop check on the diagonal.'],
    ['cornerMate', 'Corner mate', 'n', 'A knight mates a king in the corner while a rook or queen keeps it there.', 'King in the corner with one file covered? Look for a knight check.'],
    ['balestraMate', 'Balestra', 'b', 'A bishop gives mate while the queen covers the remaining squares.', 'Let the queen take away the squares, and use the bishop for the final check.'],
    ['vukovicMate', 'Vukovic', 'r', 'A protected rook mates right in front of the king, and a knight covers the squares beside it.', 'Knight close to the king? Look for a protected rook check on the edge.'],
  ]),
  ...group('Attacking', 'Find the strongest attacking move.', [
    ['kingsideAttack', 'Kingside attack', 'q', 'Your opponent castled short. Bring more attackers than they have defenders, then break through.', 'Count your attackers near the king, then look at h7, g7 and f7, or h2, g2 and f2.'],
    ['queensideAttack', 'Queenside attack', 'q', 'A king castled long has more open squares to guard, especially on the a and b files.', 'Look for checks and captures around a7, b7 and c7, or a2, b2 and c2.'],
    ['attackingF2F7', 'Attacking f2 and f7', 'k', 'At the start of the game only the king protects f2 and f7. That makes them the weakest squares on the board.', 'Can two of your pieces reach f7 (or f2)?'],
    ['exposedKing', 'Exposed king', 'k', 'A king without pawns around it can be checked again and again. Every check may win something.', 'Look for a check that also attacks a loose piece, or that drives the king further out.'],
  ]),
  ...group('Endgames', 'Find the winning move.', [
    ['promotion', 'Promotion', 'q', 'A pawn that reaches the last row becomes a queen. That threat can be worth a whole piece.', 'How many moves until your pawn promotes, and what is stopping it?', 'Get a pawn to the last row.'],
    ['advancedPawn', 'Advanced pawn', 'p', 'A pawn close to promotion ties down your opponent’s pieces.', 'Can you push with a threat, or remove the piece that blocks the pawn?', 'Use the far-advanced pawn.'],
    ['enPassant', 'En passant', 'p', 'If a pawn moves two squares and lands beside yours, you may take it as if it had moved one. Only on the very next move.', 'Did a pawn just jump past yours? Take it diagonally, on the square it skipped.', 'Use the en passant capture.'],
    ['pawnEndgame', 'Pawn endings', 'p', 'Only kings and pawns are left. The king becomes a fighting piece, and one tempo can decide the game.', 'Can you make a passed pawn, or get your king in front of your pawn?'],
    ['rookEndgame', 'Rook endings', 'r', 'The most common ending. Active rooks win: behind passed pawns, or checking from far away.', 'Look for checks, loose pawns, and ways to cut the king off.'],
    ['queenEndgame', 'Queen endings', 'q', 'Queens can check from everywhere, so king safety still matters.', 'Look for checks that win a pawn or force the queens off.'],
    ['queenRookEndgame', 'Queen and rook endings', 'q', 'Heavy pieces only. The side with the safer king usually wins.', 'Attack first. Checks matter more than pawns here.'],
    ['bishopEndgame', 'Bishop endings', 'b', 'A bishop covers only one colour. Put your pawns and king where the enemy bishop can’t reach.', 'Which squares can your opponent’s bishop never touch?'],
    ['knightEndgame', 'Knight endings', 'n', 'Knights are slow over long distances, so a far-off passed pawn is very strong.', 'Look for knight forks, and for pawns the enemy knight can’t catch.'],
  ]),
]
