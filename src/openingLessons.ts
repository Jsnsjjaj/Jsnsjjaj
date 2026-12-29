import { Chess, type Color } from 'chess.js'

export type Variation = {
  id: string
  name: string
  side: Color
  gambit?: boolean
  idea: string
  plan: string
  /** Moves from the starting position, each with a short reason. */
  moves: { san: string; uci: string; note: string }[]
}
export type Opening = { id: string; name: string; side: Color; idea: string; variations: Variation[] }

type Draft = { name: string; side?: Color; gambit?: boolean; idea: string; line: string; plan: string }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Lines are written as "SAN: reason", one move per row. The stem is shared by all variations. */
function opening(name: string, side: Color, idea: string, stem: string, drafts: Draft[]): Opening {
  const id = slug(name)
  return {
    id,
    name,
    side,
    idea,
    variations: drafts.map(({ line, ...d }) => {
      const chess = new Chess()
      const moves = `${stem}\n${line}`
        .split('\n')
        .map((row) => row.trim())
        .filter(Boolean)
        .map((row) => {
          const at = row.indexOf(': ')
          const m = chess.move(row.slice(0, at))
          return { san: m.san, uci: m.from + m.to + (m.promotion ?? ''), note: row.slice(at + 2) }
        })
      return { side, ...d, id: `${id}/${slug(d.name)}`, moves }
    }),
  }
}

const KINGS_PAWN = `
  e4: Takes space in the centre and opens lines for the queen and bishop.
  e5: Black claims an equal share of the centre.`
const KINGS_KNIGHT = `${KINGS_PAWN}
  Nf3: Develops a piece and attacks the e5 pawn at once.
  Nc6: Defends e5 with a developing move.`

export const openings: Opening[] = [
  opening('Italian Game', 'w', 'Develop fast and point the bishop at f7, the weakest square near Black’s king. A great first opening.', `${KINGS_KNIGHT}
    Bc4: The bishop aims at f7, which only the king defends.`, [
    {
      name: 'Giuoco Piano',
      idea: 'The calm main line. You build slowly, castle, and prepare to push d4.',
      line: `
        Bc5: Black mirrors you and aims at f2.
        c3: Prepares to push d4 with a pawn ready to recapture.
        Nf6: Develops and attacks your e4 pawn.
        d3: Protects e4 and lets the c1 bishop out.
        d6: Supports e5 and frees Black’s other bishop.
        O-O: King to safety, rook into the game.
        O-O: Black does the same. Both sides are ready for the middlegame.`,
      plan: 'Next: bring a knight from b1 to d2, f1 and g3, play Re1, and push d4 when it’s well supported.',
    },
    {
      name: 'Evans Gambit',
      gambit: true,
      idea: 'Give up the b-pawn to win time. While Black’s bishop runs around, you take over the centre.',
      line: `
        Bc5: The usual reply, and the one this gambit is made for.
        b4: Offers a pawn to pull the bishop off its good square.
        Bxb4: Black accepts.
        c3: Hits the bishop, so you gain a move and prepare d4.
        Ba5: Steps back while still eyeing c3.
        d4: This is what the pawn paid for: a big centre with open lines.
        exd4: Black grabs a second pawn.
        O-O: Don’t rush to recapture. A safe king and quick development matter more.`,
      plan: 'Next: Qb3 puts pressure on f7, and Ba3 can stop Black from castling. Attack before Black catches up.',
    },
    {
      name: 'Fried Liver Attack',
      gambit: true,
      idea: 'Punish a natural-looking mistake by sacrificing a knight on f7 and dragging the king out.',
      line: `
        Nf6: Develops, but allows your knight to jump in.
        Ng5: Two pieces now attack f7.
        d5: The best defence: it blocks the bishop.
        exd5: Takes the pawn and attacks the c6 knight.
        Nxd5: The mistake this attack punishes. Moving the knight to a5 is safer.
        Nxf7: Sacrifices the knight, forking the queen and rook.
        Kxf7: Black has to take, and the king is pulled into the open.
        Qf3+: Checks the king and attacks the d5 knight at the same time.
        Ke6: The only way to hold on to the knight.
        Nc3: Adds another attacker to the pinned d5 knight.`,
      plan: 'Next: castle, open the centre with d4, and use the e-file. Black’s king has no shelter.',
    },
  ]),

  opening('Ruy Lopez', 'w', 'Put pressure on the knight that defends e5. One of the oldest and most respected openings.', `${KINGS_KNIGHT}
    Bb5: Puts pressure on the knight that guards e5.`, [
    {
      name: 'Closed Main Line',
      idea: 'Keep the tension, castle early, and prepare a strong centre with c3 and d4.',
      line: `
        a6: Asks the bishop what it wants to do.
        Ba4: Keeps the pressure on c6.
        Nf6: Develops and attacks e4.
        O-O: You can castle, because taking on e4 lets you open the e-file against Black’s king.
        Be7: Prepares to castle and covers the e-file.
        Re1: Now e4 really is protected.
        b5: Pushes the bishop back for good.
        Bb3: The bishop now looks at f7.
        d6: Protects e5.
        c3: Prepares d4 and gives the bishop a home on c2.
        O-O: Black’s king is safe too.
        h3: Stops a pin with Bg4 before you push d4.`,
      plan: 'Next: push d4 and bring the b1 knight round through d2 and f1 to g3.',
    },
    {
      name: 'Exchange Variation',
      idea: 'Trade the bishop for the knight to give Black doubled pawns, then aim for a good endgame.',
      line: `
        a6: The most common reply.
        Bxc6: Trades a bishop for the knight and damages Black’s pawns.
        dxc6: Opens a line for the c8 bishop.
        O-O: Castle first. Taking on e5 now fails to Qd4, which attacks both the knight and the e4 pawn.
        f6: Protects e5 firmly.
        d4: Opens the centre, where Black’s extra pawn on c6 is no help.
        exd4: Black takes.
        Nxd4: Your king’s side has four pawns against three, which helps in an endgame.`,
      plan: 'Next: trade pieces, especially queens. Your four pawns against three on the king’s side can make a passed pawn.',
    },
    {
      name: 'Berlin Defense',
      idea: 'Black’s famously solid reply. Queens come off early and you play with more space.',
      line: `
        Nf6: The Berlin: Black attacks e4 straight away.
        O-O: Offers the e4 pawn for a moment.
        Nxe4: Black takes it.
        d4: Opens the centre while Black’s king is still there.
        Nd6: Attacks your bishop.
        Bxc6: Trades before the bishop is lost.
        dxc6: The usual recapture.
        dxe5: Wins the pawn back and attacks the knight.
        Nf5: The knight steps away to safety.
        Qxd8+: Trades queens so that Black can’t castle.
        Kxd8: The king has to take, and it stays in the centre.`,
      plan: 'Next: play Nc3 and h3, then slowly push your king’s-side pawns. Black has two bishops, so stay patient.',
    },
  ]),

  opening('Scotch Game', 'w', 'Open the centre on move three. You get clear plans and quick development.', `${KINGS_KNIGHT}
    d4: Strikes in the centre right away.
    exd4: Black nearly always takes.`, [
    {
      name: 'Main Line',
      idea: 'Take back on d4, then use the e-pawn to push Black’s knight around.',
      line: `
        Nxd4: A strong knight in the centre.
        Nf6: Attacks e4.
        Nxc6: Trades so that you can push e5.
        bxc6: Takes back towards the centre.
        e5: Attacks the knight.
        Qe7: Attacks the e5 pawn and pins it, so it can’t take the knight.
        Qe2: Protects the pawn, so the knight must move.
        Nd5: The knight finds a central square.
        c4: Kicks the knight again.`,
      plan: 'Next: untangle with b3 and Bb2, then castle queenside. Your e5 pawn cramps Black.',
    },
    {
      name: 'Scotch Gambit',
      gambit: true,
      idea: 'Leave the pawn on d4 and develop with threats instead.',
      line: `
        Bc4: Instead of taking back, you aim at f7.
        Nf6: The best reply, attacking e4.
        e5: Chases the knight.
        d5: Black hits back at your bishop instead of moving the knight.
        Bb5: Steps away and pins the c6 knight.
        Ne4: The knight reaches a strong square.
        Nxd4: Wins the pawn back and attacks c6 twice.`,
      plan: 'Next: castle, then challenge the e4 knight with f3. Watch the pinned knight on c6.',
    },
    {
      name: 'Göring Gambit',
      gambit: true,
      idea: 'Offer a pawn for fast development and open lines.',
      line: `
        c3: Offers a pawn.
        dxc3: Black accepts.
        Nxc3: Your knight is out while Black has only one piece developed.
        Bb4: Pins the knight.
        Bc4: Aims at f7 again.
        d6: Opens a path for the other bishop.
        O-O: Your king is safe and your rooks are about to join in.`,
      plan: 'Next: Qb3 attacks f7 and b4 together. Keep making threats, because you’re a pawn down.',
    },
  ]),

  opening('King’s Gambit', 'w', 'Offer the f-pawn on move two to open the f-file and attack. Sharp, old and fun.', `${KINGS_PAWN}
    f4: Offers a pawn to pull Black’s e-pawn out of the centre.`, [
    {
      name: 'Accepted',
      gambit: true,
      idea: 'Black takes and tries to hold the pawn. You break up the pawn chain and attack.',
      line: `
        exf4: Black takes the pawn.
        Nf3: Develops and stops a queen check on h4.
        g5: Protects the f4 pawn.
        h4: Attacks the pawn chain before it settles.
        g4: Pushes your knight.
        Ne5: The knight jumps in, looking at f7 and g4.
        Nf6: Develops and protects g4.
        Bc4: Adds a second attacker on f7.`,
      plan: 'Next: play d4 so the c1 bishop attacks f4, then castle or use the f-file.',
    },
    {
      name: 'Declined',
      gambit: true,
      idea: 'Black ignores the pawn and points a bishop at your king.',
      line: `
        Bc5: Stops you from castling. Taking on e5 now loses to Qh4+, so be careful.
        Nf3: Now the queen check is covered, and e5 is a real target.
        d6: Protects e5.
        c3: Prepares d4 to push the bishop back.
        Nf6: Develops and attacks e4.
        d4: Takes the centre and hits the bishop.
        exd4: Black trades.
        cxd4: You have two strong pawns side by side.`,
      plan: 'Next: Black will check on b4. Answer by developing a piece, then castle and use your centre.',
    },
  ]),

  opening('Vienna Game', 'w', 'Develop the knight first and keep the f-pawn free to attack.', `${KINGS_PAWN}
    Nc3: Protects e4 and keeps the f-pawn free to advance.
    Nf6: The most common reply.
    f4: The Vienna Gambit: like a King’s Gambit, but with your knight already out.`, [
    {
      name: 'Vienna Gambit',
      gambit: true,
      idea: 'Black’s best answer strikes back in the centre. You still get easy, active play.',
      line: `
        d5: The right answer: hit the centre.
        fxe5: Takes the pawn and attacks the knight.
        Nxe4: Black’s knight settles on e4.
        Nf3: Develops and stops the queen check on h4.
        Be7: Prepares to castle.
        d4: Supports e5 and opens your c1 bishop.`,
      plan: 'Next: play Bd3 to challenge the knight, castle, and use the half-open f-file.',
    },
    {
      name: 'Gambit Accepted',
      gambit: true,
      idea: 'If Black grabs the pawn, you chase the knight all the way home.',
      line: `
        exf4: Tempting, but it lets you push.
        e5: Attacks the knight, which has no good square.
        Ng8: Back to the start. You’ve gained two moves.
        Nf3: Develops and stops the check on h4.
        d6: Challenges your e5 pawn.
        d4: Builds a big centre and attacks f4 with the bishop.`,
      plan: 'Next: take back on f4, castle quickly, and attack while Black’s pieces are still at home.',
    },
  ]),

  opening('Danish Gambit', 'w', 'Give up two pawns to get both bishops aimed at Black’s king.', `${KINGS_PAWN}
    d4: Opens the centre immediately.
    exd4: Black takes.`, [
    {
      name: 'Accepted',
      gambit: true,
      idea: 'Two pawns buy you two powerful bishops. It’s risky, but great practice for attacking.',
      line: `
        c3: Offers a second pawn.
        dxc3: Black accepts.
        Bc4: Offers a third pawn and points at f7.
        cxb2: Black takes that one too.
        Bxb2: Look at your bishops: both aim at the king’s side.
        d5: The best defence, giving a pawn back to develop.
        Bxd5: Takes back a pawn and keeps the bishop active.`,
      plan: 'Next: develop your knights and castle fast. If Black gets organised, the missing pawn will count.',
    },
  ]),

  opening('Queen’s Gambit', 'w', 'Offer the c-pawn to pull Black’s d-pawn away from the centre. You can nearly always win it back.', `
    d4: Takes the centre with a pawn the queen already protects.
    d5: Black stops you from playing e4.
    c4: Attacks d5 from the side.`, [
    {
      name: 'Accepted',
      gambit: true,
      idea: 'Black takes the pawn. You develop and win it back without rushing.',
      line: `
        dxc4: Black accepts, but gives up the centre.
        Nf3: Develops and stops Black from pushing e5.
        Nf6: Develops and covers e4.
        e3: Opens the bishop’s path to c4.
        e6: Prepares to develop and castle.
        Bxc4: The pawn is back, and your bishop is active.
        c5: Black fights for the centre.
        O-O: King safe. Your development is easy.`,
      plan: 'Next: play Qe2 and Rd1, then push e4 to use your extra space.',
    },
    {
      name: 'Punishing …b5',
      gambit: true,
      idea: 'Many players try to keep the extra pawn. This shows why it fails.',
      line: `
        dxc4: Black accepts.
        e3: Attacks the c4 pawn with your bishop.
        b5: Greedy: Black tries to hold the pawn.
        a4: Attacks the chain from the side.
        c6: Supports b5.
        axb5: Opens the line you need.
        cxb5: Black takes back.
        Qf3: Attacks the rook on a8, and nothing can protect it properly. Black must lose material.`,
      plan: 'Remember the pattern: when Black clings to c4 with b5, play a4 and look at the long diagonal.',
    },
    {
      name: 'Declined',
      gambit: true,
      idea: 'Black keeps a solid pawn on d5. You develop naturally and add pressure.',
      line: `
        e6: Protects d5, but shuts in the c8 bishop.
        Nc3: Adds pressure to d5.
        Nf6: Defends d5 again.
        Bg5: Pins the knight that protects d5.
        Be7: Breaks the pin.
        e3: Supports d4 and opens your other bishop.
        O-O: Black castles.
        Nf3: Completes the setup.
        h6: Asks the bishop to decide.
        Bh4: Keeps the pressure on.`,
      plan: 'Next: Rc1, Bd3 and castle. Trading on d5 and pushing your b-pawn is a classic plan.',
    },
    {
      name: 'Slav Defense',
      gambit: true,
      idea: 'Black protects d5 with the c-pawn and keeps the c8 bishop free.',
      line: `
        c6: Protects d5 without blocking the bishop.
        Nf3: Develops towards the centre.
        Nf6: Black does the same.
        Nc3: Adds pressure to d5.
        dxc4: Takes now, planning to hold on with b5.
        a4: Stops b5.
        Bf5: The bishop gets out, which is the point of the Slav.
        e3: Attacks c4 with your bishop.
        e6: Lets the other bishop out.
        Bxc4: The pawn is back.
        Bb4: Pins the c3 knight.
        O-O: Your king is safe, and e4 is coming.`,
      plan: 'Next: prepare e4 with Qe2 to gain space and push the f5 bishop around.',
    },
  ]),

  opening('London System', 'w', 'The same solid setup against almost anything. Easy to learn and hard to break.', `
    d4: Takes the centre with a protected pawn.`, [
    {
      name: 'Main Setup',
      idea: 'Bishop out first, then build a pawn triangle on c3, d4 and e3.',
      line: `
        d5: The classical reply.
        Bf4: Bring the bishop out before e3 would lock it in.
        Nf6: Develops.
        e3: Supports d4 and opens the other bishop.
        c5: Attacks your centre.
        c3: Finishes the solid triangle.
        Nc6: Adds pressure to d4.
        Nd2: Covers e4 and c4.
        e6: Opens Black’s bishop.
        Ngf3: Both knights are out, and e5 is a good square to aim for.
        Bd6: Offers a bishop trade.
        Bg3: Keeps the tension. If Black takes, your h-file opens.`,
      plan: 'Next: Bd3, Ne5 and f4 build an attack against the king.',
    },
    {
      name: 'Against the King’s Indian',
      idea: 'Black puts a bishop on g7. You keep the same setup and give your bishop an escape square.',
      line: `
        Nf6: Keeps options open.
        Bf4: The same first step as always.
        g6: Prepares to put the bishop on g7.
        e3: Supports d4.
        Bg7: The bishop looks down the long diagonal.
        Nf3: Develops and controls e5.
        O-O: Black castles.
        Be2: Develops and prepares to castle.
        d6: Gets ready to push e5.
        h3: Gives the bishop a retreat on h2 if a knight attacks it.`,
      plan: 'Next: castle, then play c4 or push a4 and a5 to gain space on the queen’s side.',
    },
  ]),

  opening('Sicilian Defense', 'b', 'Fight for the centre from the side. The most popular answer to e4 at every level.', `
    e4: White takes the centre.
    c5: Controls d4 without copying White, so the game is unbalanced from the start.`, [
    {
      name: 'Najdorf',
      idea: 'A small pawn move that prepares everything: b5, e5, and no annoying pieces on b5.',
      line: `
        Nf3: White prepares d4.
        d6: Controls e5 and opens the c8 bishop.
        d4: White opens the centre.
        cxd4: Trades a side pawn for a centre pawn, which is good for you.
        Nxd4: White takes back.
        Nf6: Attacks e4 and makes White defend it.
        Nc3: White protects e4.
        a6: The Najdorf move: keeps White’s pieces off b5 and prepares your own b5.
        Be3: A popular attacking setup.
        e5: Hits the knight and claims the centre.
        Nb3: The knight steps back.
        Be6: Develops and covers d5.`,
      plan: 'Next: Be7, castle, and use the c-file with Nbd7 and Rc8. Pushing b5 starts your attack.',
    },
    {
      name: 'Dragon',
      idea: 'Put the bishop on g7 where it rakes the whole board.',
      line: `
        Nf3: White prepares d4.
        d6: Controls e5.
        d4: White opens the centre.
        cxd4: You trade a side pawn for a centre pawn.
        Nxd4: White takes back.
        Nf6: Attacks e4.
        Nc3: White protects it.
        g6: Prepares the Dragon bishop.
        Be3: White gets ready to attack.
        Bg7: The bishop aims at d4 and beyond.
        f3: Supports e4 and stops Ng4.
        O-O: Your king is tucked behind the bishop.
        Qd2: White plans to trade your bishop with Bh6.
        Nc6: Adds pressure to d4.`,
      plan: 'Next: Bd7 and Rc8, then attack on the c-file. White often castles queenside, so it becomes a race.',
    },
    {
      name: 'Against the Alapin',
      idea: 'White plays c3 to build a big centre. You attack e4 before it’s ready.',
      line: `
        c3: White wants to play d4 and take back with a pawn.
        Nf6: Attacks e4 at once. The c3 pawn blocks the knight that would defend it.
        e5: White chases the knight.
        Nd5: A good central square.
        d4: White builds the centre.
        cxd4: Trades to open lines.
        Nf3: White develops before taking back.
        Nc6: Adds pressure to d4 and e5.
        cxd4: White takes back.
        d6: Attacks the e5 pawn and frees your bishop.`,
      plan: 'Next: trade on e5, develop the c8 bishop, and play e6. White’s d4 pawn can become a target.',
    },
    {
      name: 'Smith-Morra Gambit',
      side: 'w',
      gambit: true,
      idea: 'You’re White here. Give up a pawn to get open lines against the Sicilian.',
      line: `
        d4: Opens the centre straight away.
        cxd4: Black takes.
        c3: Offers a pawn.
        dxc3: Black accepts.
        Nxc3: You’re ahead in development, and the c and d files are open.
        Nc6: Black starts to catch up.
        Nf3: Develops and prepares to castle.
        d6: Controls e5.
        Bc4: Aims at f7 and e6.
        e6: Blocks the bishop.
        O-O: Your rooks are about to take the open files.`,
      plan: 'Next: Qe2 and Rd1 put pressure on d6. Look for e5 to open the centre.',
    },
  ]),

  opening('French Defense', 'b', 'Build a solid chain and hit White’s centre with c5.', `
    e4: White takes the centre.
    e6: Prepares to challenge the centre with d5.
    d4: White builds a full centre.
    d5: Attacks e4.`, [
    {
      name: 'Advance',
      idea: 'White pushes past. You attack the base of the pawn chain at d4.',
      line: `
        e5: White gains space, but the d4 pawn is now the weak link.
        c5: Attacks the base of the chain.
        c3: White supports d4.
        Nc6: Adds pressure to d4.
        Nf3: White defends again.
        Qb6: A third attacker on d4, which also looks at b2.`,
      plan: 'Next: bring a knight to f5 through e7 or h6, and keep piling up on d4.',
    },
    {
      name: 'Winawer',
      idea: 'Pin the knight and give up a bishop to wreck White’s pawns.',
      line: `
        Nc3: White protects e4.
        Bb4: Pins the knight, so e4 is under real attack.
        e5: White pushes past.
        c5: Attacks the centre.
        a3: Asks the bishop to decide.
        Bxc3+: Takes the knight and doubles White’s pawns.
        bxc3: White has the two bishops but weak pawns.
        Ne7: Develops without blocking the c-pawn, and heads for f5.`,
      plan: 'Next: Qc7 or Qa5 attacks the weak c-pawns. White will try to attack your king’s side.',
    },
    {
      name: 'Exchange',
      idea: 'White trades pawns and the board is balanced. Develop actively.',
      line: `
        exd5: White trades.
        exd5: Your c8 bishop is free now, which solves the French’s usual problem.
        Nf3: White develops.
        Nf6: You do too.
        Bd3: Aims at h7.
        Bd6: Aims at h2.
        O-O: White castles.
        O-O: You castle. The position is equal.`,
      plan: 'Next: Bg4 pins the f3 knight, and Re8 takes the open file.',
    },
  ]),

  opening('Caro-Kann Defense', 'b', 'Like the French, but your c8 bishop gets out. Very solid.', `
    e4: White takes the centre.
    c6: Prepares d5 without locking in the c8 bishop.
    d4: White builds a full centre.
    d5: Attacks e4.`, [
    {
      name: 'Classical',
      idea: 'Trade on e4 and develop the bishop with a threat.',
      line: `
        Nc3: White protects e4.
        dxe4: Trades the centre pawn.
        Nxe4: White takes back.
        Bf5: The bishop comes out and attacks the knight.
        Ng3: The knight hits back at your bishop.
        Bg6: Steps back but stays active.
        h4: Threatens to trap the bishop with h5.
        h6: Makes a hole on h7 for the bishop.
        Nf3: White eyes the e5 square.
        Nd7: Covers e5 and prepares your other knight.`,
      plan: 'Next: Ngf6, e6 and castle. You have no weaknesses, so wait for a good moment to play c5.',
    },
    {
      name: 'Advance',
      idea: 'White pushes past. Get the bishop out, then attack the chain.',
      line: `
        e5: White gains space.
        Bf5: Out before e6 would lock it in. The French can’t do this.
        Nf3: A quiet, strong setup.
        e6: Solid, and it opens your other bishop.
        Be2: White prepares to castle.
        c5: Attacks the base of the chain at d4.`,
      plan: 'Next: Nc6 and Qb6 add pressure to d4. A knight on f5 or c4 can be strong.',
    },
    {
      name: 'Exchange',
      idea: 'White trades. You get natural squares for every piece.',
      line: `
        exd5: White trades.
        cxd5: You take back towards the centre.
        Bd3: Stops your bishop from reaching f5.
        Nc6: Develops and attacks d4.
        c3: White protects d4.
        Nf6: Develops.
        Bf4: White develops too.
        Bg4: The bishop finds another active square.`,
      plan: 'Next: e6, Bd6 and castle. Pushing your b-pawn to b4 is a classic way to create a weakness.',
    },
  ]),

  opening('Scandinavian Defense', 'b', 'Challenge e4 on the very first move. Little to memorise.', `
    e4: White takes the centre.
    d5: Attacks it immediately.
    exd5: White takes.`, [
    {
      name: 'Main Line',
      idea: 'Take back with the queen, step aside, and develop smoothly.',
      line: `
        Qxd5: Takes the pawn back.
        Nc3: White develops and attacks your queen.
        Qa5: Safe, and it keeps an eye on the c3 knight.
        d4: White takes the centre.
        Nf6: Develops and covers e4 and d5.
        Nf3: White develops.
        c6: Gives your queen a way back and controls d5.
        Bc4: Aims at f7.
        Bf5: Gets the bishop out before e6.`,
      plan: 'Next: e6, Nbd7 and Be7, then castle. Keep c7 or d8 free for your queen.',
    },
    {
      name: 'Icelandic Gambit',
      gambit: true,
      idea: 'Give up a pawn to get your pieces out fast.',
      line: `
        Nf6: Attacks d5 without bringing out the queen.
        c4: White tries to keep the pawn.
        e6: Offers it to open lines.
        dxe6: White accepts.
        Bxe6: Your bishop is out and attacks c4.`,
      plan: 'Next: develop with threats: Bb4+, Nc6 and castle. You need activity for the pawn.',
    },
  ]),

  opening('Petrov’s Defense', 'b', 'Answer an attack with an attack: hit e4 instead of defending e5.', `${KINGS_PAWN}
    Nf3: White attacks e5.
    Nf6: You attack e4 in return.
    Nxe5: White takes first.`, [
    {
      name: 'Classical',
      idea: 'Chase the knight first, then take e4. The order matters.',
      line: `
        d6: Kick the knight first. Taking e4 at once lets White play Qe2 with a nasty trap on the e-file.
        Nf3: The knight goes back.
        Nxe4: Now it’s safe to take.
        d4: White takes space.
        d5: Supports your strong knight.
        Bd3: White challenges the knight.
        Nc6: Develops and attacks d4.`,
      plan: 'Next: Be7, castle, and Bg4. The position is balanced and open.',
    },
    {
      name: 'Stafford Gambit',
      gambit: true,
      idea: 'A tricky gambit full of traps. Careful play gives White the advantage, so treat it as a surprise weapon.',
      line: `
        Nc6: Offers a pawn for quick development.
        Nxc6: White takes.
        dxc6: Opens lines for both of your bishops.
        d3: White protects e4.
        Bc5: Aims at f2.
        Bg5: A natural pin, and a losing mistake.
        Nxe4: Ignores the pin, because the attack on f2 is worth more than the queen.
        Bxd8: White takes the queen.
        Bxf2+: The king has only one square.
        Ke2: Forced.
        Bg4#: Checkmate with two bishops and a knight.`,
      plan: 'If White avoids Bg5, castle or play Ng4 and h5 to keep making threats at f2.',
    },
  ]),

  opening('King’s Indian Defense', 'b', 'Let White build a big centre, then attack it. Great for players who like attacking the king.', `
    d4: White takes the centre.
    Nf6: Stops e4 for now.
    c4: White grabs more space.
    g6: Prepares to put the bishop on g7.
    Nc3: White prepares e4.
    Bg7: The bishop looks at the centre from a distance.
    e4: White has a huge centre, just as you planned.
    d6: Stops e5 and prepares your own e5.`, [
    {
      name: 'Classical',
      idea: 'Lock the centre with e5, then attack on the king’s side.',
      line: `
        Nf3: The main line.
        O-O: Your king is safe.
        Be2: White prepares to castle.
        e5: Strikes at the centre. If White wins the pawn, you win it back.
        O-O: White castles.
        Nc6: Attacks d4 and makes White decide.
        d5: White closes the centre and hits your knight.
        Ne7: The knight heads for the king’s side.`,
      plan: 'Next: move the f6 knight, push f5 and then f4, and attack the king. White will attack on the other side.',
    },
    {
      name: 'Sämisch',
      idea: 'White supports e4 with f3. You close the centre and go around it.',
      line: `
        f3: A solid wall that also stops Ng4.
        O-O: Your king is safe.
        Be3: White prepares Qd2 and long castling.
        e5: Strikes at the centre.
        d5: White closes it.
        Nh5: Clears the way for f5.`,
      plan: 'Next: push f5 to open lines, and watch White’s attack if White castles on the queen’s side.',
    },
  ]),

  opening('Gambits against d4', 'b', 'Three ways to surprise a player who opens with the queen’s pawn.', `
    d4: White opens with the queen’s pawn.`, [
    {
      name: 'Budapest Gambit',
      gambit: true,
      idea: 'Give a pawn, win it back with quick knights, and set a famous trap.',
      line: `
        Nf6: The normal first move.
        c4: White takes more space.
        e5: The surprise.
        dxe5: White accepts.
        Ng4: Attacks the e5 pawn.
        Nf3: White protects it.
        Nc6: Attacks it again.
        Bf4: White protects it again.
        Bb4+: Develops with check.
        Nbd2: White blocks.
        Qe7: A third attacker on e5, lined up with White’s king.
        a3: Attacks your bishop, and walks into the trap.
        Ngxe5: Ignores the threat to the bishop.
        axb4: White takes it and misses the point.
        Nd3#: Checkmate. The e2 pawn is pinned by your queen and can’t take.`,
      plan: 'If White avoids the trap, you win the pawn back on e5 and have easy development.',
    },
    {
      name: 'Benko Gambit',
      gambit: true,
      idea: 'Give a pawn for long-lasting pressure on the a and b files.',
      line: `
        Nf6: The normal first move.
        c4: White takes more space.
        c5: Attacks d4.
        d5: White pushes past.
        b5: Offers a pawn to break White’s chain.
        cxb5: White accepts.
        a6: Offers another trade to open files.
        bxa6: White takes again.
        Bxa6: Your bishop and rook come alive.
        Nc3: White develops and prepares e4.
        d6: Holds the centre.
        e4: White takes the centre, but it costs the right to castle.
        Bxf1: Trades bishops at the right moment.
        Kxf1: The king has to take back.
        g6: The bishop will go to g7 and aim at the queen’s side.`,
      plan: 'Next: Bg7, castle, and put rooks on a8 and b8. The pressure lasts even into the endgame.',
    },
    {
      name: 'Albin Countergambit',
      gambit: true,
      idea: 'Answer the Queen’s Gambit with a gambit of your own.',
      line: `
        d5: Takes your share of the centre.
        c4: The Queen’s Gambit.
        e5: Counter-attack instead of defending.
        dxe5: White accepts.
        d4: This advanced pawn cramps White’s position.
        Nf3: White attacks it.
        Nc6: Protects d4 and attacks e5.
        g3: White prepares to put the bishop on g2.
        Bg4: Puts pressure on the f3 knight, which attacks your d4 pawn.
        Bg2: White develops.
        Qd7: Prepares to castle queenside and trade bishops with Bh3.`,
      plan: 'Next: castle queenside and push the h-pawn to attack White’s king.',
    },
  ]),
]
