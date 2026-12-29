import type { Kind } from './analysis'

export const KINDS: Record<Kind, { label: string; phrase: string; color: string; glyph: string }> = {
  brilliant: { label: 'Brilliant', phrase: 'is brilliant', color: '#12988a', glyph: '!!' },
  great: { label: 'Great', phrase: 'is a great move', color: '#3f73b5', glyph: '!' },
  best: { label: 'Best', phrase: 'is best', color: '#3f8a2e', glyph: 'star' },
  excellent: { label: 'Excellent', phrase: 'is excellent', color: '#5b9440', glyph: 'thumb' },
  good: { label: 'Good', phrase: 'is good', color: '#76906a', glyph: 'check' },
  book: { label: 'Book', phrase: 'is a book move', color: '#a0714c', glyph: 'book' },
  inaccuracy: { label: 'Inaccuracy', phrase: 'is an inaccuracy', color: '#cf9500', glyph: '?!' },
  mistake: { label: 'Mistake', phrase: 'is a mistake', color: '#dd7420', glyph: '?' },
  miss: { label: 'Miss', phrase: 'is a miss', color: '#df5264', glyph: 'cross' },
  blunder: { label: 'Blunder', phrase: 'is a blunder', color: '#c02318', glyph: '??' },
}
export const KIND_ORDER = Object.keys(KINDS) as Kind[]

/** Kinds worth pointing out in the graph and the move list; the rest are routine. */
export const isNotable = (k: Kind) => !['best', 'excellent', 'good', 'book'].includes(k)

const SHAPES: Record<string, React.ReactNode> = {
  star: <path d="M12 5.2l2 4.3 4.7.6-3.4 3.2.9 4.7L12 15.7 7.8 18l.9-4.7-3.4-3.2 4.7-.6z" fill="#fff" />,
  check: <path d="M7 12.5l3.4 3.4L17 8.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  cross: <path d="M8 8l8 8M16 8l-8 8" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />,
  thumb: <path d="M6 11h2.3v6.5H6zM9.4 11l2.7-5.4c1.3 0 1.9.9 1.7 2l-.4 2.4h3.3c1 0 1.6.9 1.3 1.8l-1.2 4.3c-.2.8-.8 1.3-1.6 1.3H9.4z" fill="#fff" />,
  book: <path d="M5.5 7.5c2.3-.7 4.3-.4 5.9.7v8.6c-1.6-1.1-3.6-1.4-5.9-.7zM18.5 7.500c-2.3-.7-4.3-.4-5.9.7v8.600c1.6-1.1 3.6-1.4 5.9-.7z" fill="#fff" />,
}

export function Badge({ kind, size = 20 }: { kind: Kind; size?: number | string }) {
  const { label, color, glyph } = KINDS[kind]
  return (
    <svg className="badge" viewBox="0 0 24 24" style={{ width: size, height: size }} role="img" aria-label={label}>
      <circle cx="12" cy="12" r="11.5" fill={color} />
      {SHAPES[glyph] ?? (
        <text x="12" y="17.2" textAnchor="middle" fontSize="14.5" fontWeight="800" fontFamily="system-ui, sans-serif" fill="#fff">{glyph}</text>
      )}
    </svg>
  )
}
