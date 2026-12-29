export type GameSummary = {
  url: string
  pgn: string
  side: 'white' | 'black'
  opponent: string
  opponentRating: number
  result: 'Won' | 'Lost' | 'Drew'
  timeClass: string
  date: Date
}

type ApiPlayer = { username: string; rating: number; result: string }
export type ApiGame = {
  url: string
  pgn?: string
  end_time: number
  time_class: string
  rules: string
  white: ApiPlayer
  black: ApiPlayer
}

const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']

export function toSummary(g: ApiGame, username: string): GameSummary | null {
  if (g.rules !== 'chess' || !g.pgn) return null // skip variants such as Chess960
  const side = g.white.username.toLowerCase() === username.toLowerCase() ? 'white' : 'black'
  const them = g[side === 'white' ? 'black' : 'white']
  const r = g[side].result
  return {
    url: g.url,
    pgn: g.pgn,
    side,
    opponent: them.username,
    opponentRating: them.rating,
    result: r === 'win' ? 'Won' : DRAWS.includes(r) ? 'Drew' : 'Lost',
    timeClass: g.time_class,
    date: new Date(g.end_time * 1000),
  }
}

async function get<T>(url: string): Promise<T> {
  let res: Response
  try {
    // no-cache: check for new games instead of reusing the browser's old copy
    res = await fetch(url, { cache: 'no-cache' })
  } catch {
    throw new Error("Couldn't get your games from Chess.com. Try again in a minute, or paste a game below.")
  }
  if (res.status === 404) throw new Error("Chess.com doesn't have a player with that username.")
  if (res.status === 429) throw new Error('Chess.com is busy. Wait a minute and try again.')
  if (!res.ok) throw new Error(`Chess.com returned an error (${res.status}).`)
  return res.json() as Promise<T>
}

/** The player's most recent games, newest first. */
export async function recentGames(username: string, want = 20): Promise<GameSummary[]> {
  const player = encodeURIComponent(username.toLowerCase())
  const { archives } = await get<{ archives: string[] }>(`https://api.chess.com/pub/player/${player}/games/archives`)
  const games: GameSummary[] = []
  // Archives are one per month, oldest first. Look back up to 6 active months.
  for (const url of archives.slice(-6).reverse()) {
    const month = await get<{ games: ApiGame[] }>(url)
    games.push(...month.games.map((g) => toSummary(g, username)).filter((g) => g !== null))
    if (games.length >= want) break
  }
  return games.sort((a, b) => +b.date - +a.date).slice(0, want)
}
