# Chess Coach

A free web app that reviews your Chess.com games, explains your mistakes, and teaches you to stop making them.

- Enter your Chess.com username to list your recent games, or paste a PGN.
- Stockfish analyzes the game on your own device. There is no server and no account.
- Every move gets a grade, shown on the piece's corner, and a short comment.
- A summary shows both players' accuracy, a graph of the game, and how each phase went.
- Retry your mistakes, see the best move, or play out what could have happened.
- A short lesson with exercises covers hanging pieces.

## Run it

Needs Node.js 22 or newer.

```sh
npm install
npm run dev      # then open the address it prints
npm test
npm run build    # static site in dist/
```

## How moves are graded

Moves are compared with Stockfish's first choice by how much they lower the winning chances:

| Grade | Meaning |
|---|---|
| Brilliant | A sound piece sacrifice when nothing else was already winning |
| Great | The only strong move (the next best is at least 10 points worse) |
| Best, Excellent, Good | The first choice, under 2 points worse, under 5 points worse |
| Book | A known opening move |
| Inaccuracy, Mistake, Blunder | At least 5, 10 or 20 points worse |
| Miss | A win was there to take, but the move didn't lose the game |

Chess.com's exact method isn't public, so grades and accuracy can differ from theirs.

## License

GPL-3.0-or-later, because the app ships with [Stockfish.js](https://github.com/nmrugg/stockfish.js).

Opening names in `src/openings.json` come from the public-domain [Lichess opening tables](https://github.com/lichess-org/chess-openings).
