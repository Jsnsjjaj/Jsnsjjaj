export type Exercise = { fen: string; prompt: string; answers: string[]; right: string; hint: string }

export const hangingLesson = {
  title: 'Hanging pieces',
  intro: [
    'A piece is hanging when your opponent can take it and you cannot take back. Hanging pieces decide more beginner games than anything else.',
    'Before every move, ask two questions:',
  ],
  questions: ['What did my opponent’s last move leave undefended?', 'After my move, can any of my pieces be taken for free?'],
  outro: 'A defended piece can still be in danger: if a pawn attacks your knight, a defender won’t save you from a bad trade.',
}

export const exercises: Exercise[] = [
  {
    fen: 'r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/5N1P/PPPP1PP1/RNBQK2R w KQkq - 1 5',
    prompt: 'White to move. Black just put a bishop on g4. Is it safe there?',
    answers: ['h3g4'],
    right: 'Nothing protects the bishop, so your pawn takes it for free.',
    hint: 'Look at what your h-pawn attacks.',
  },
  {
    fen: 'rnbqkb1r/pppp1ppp/8/4p2n/4P3/3P4/PPP1BPPP/RNBQK1NR w KQkq - 1 4',
    prompt: 'White to move. One of Black’s pieces is loose. Take it.',
    answers: ['e2h5'],
    right: 'The knight on h5 had no defender. Knights on the edge are often left loose.',
    hint: 'Follow your bishop’s diagonal.',
  },
  {
    fen: 'rnbqkbnr/p3pppp/8/1p6/2pP4/4P3/1P3PPP/RNBQKBNR w KQkq - 0 6',
    prompt: 'White to move. No piece can be taken for free yet, but one move attacks something undefended that can’t get away. Find it.',
    answers: ['d1f3'],
    right: 'The queen hits the rook in the corner. It has no safe square, so Black must lose material.',
    hint: 'Look at the long diagonal leading to a8.',
  },
  {
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    prompt: 'Black to move. White’s knight attacks your e5 pawn. Defend the pawn with a knight.',
    answers: ['b8c6'],
    right: 'The knight guards e5 and develops a piece at the same time.',
    hint: 'Which knight can reach a square that covers e5?',
  },
  {
    fen: 'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4',
    prompt: 'White to move. A pawn attacks your bishop. Make sure you don’t lose it for just a pawn.',
    answers: ['b5a4', 'b5c6', 'b5c4', 'b5d3', 'b5e2', 'b5f1'],
    right: 'Either moving it to safety or trading it for the knight works. Leaving it there would lose it to the pawn.',
    hint: 'Move the bishop to a safe square, or trade it for a piece of equal value.',
  },
]
