# Chess Coach

A free web app that reviews your Chess.com games, explains your mistakes, and teaches you to stop making them.

- Enter your Chess.com username to list your recent games, or paste a PGN.
- Stockfish analyzes the game on your own device. There is no server and no account.
- Each error comes with a reason and a chance to find a better move.
- A short lesson with exercises covers hanging pieces.

## Run it

Needs Node.js 22 or newer.

```sh
npm install
npm run dev      # then open the address it prints
npm test
npm run build    # static site in dist/
```

## License

GPL-3.0-or-later, because the app ships with [Stockfish.js](https://github.com/nmrugg/stockfish.js).
