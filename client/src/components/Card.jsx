const BOX_SIZE = {
  sm: 'w-10 h-14',
  md: 'w-14 h-20',
  lg: 'w-20 h-28',
}

const CORNER_TEXT = {
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-sm',
}

const CENTER_TEXT = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-4xl',
}

export function Card({ card, size = 'md', delay = 0, className = '' }) {
  const isRed = card.suit === '♥' || card.suit === '♦'

  return (
    <div
      className={`animate-deal relative ${BOX_SIZE[size]} shrink-0 rounded-lg bg-gradient-to-b from-white to-zinc-100 shadow-[0_3px_10px_rgba(0,0,0,0.5)] ring-1 ring-black/5 flex items-center justify-center font-display ${
        isRed ? 'text-red-600' : 'text-zinc-900'
      } ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-br from-white/70 via-transparent to-transparent" />
      <span className={`absolute top-1 left-1.5 ${CORNER_TEXT[size]} font-bold leading-none text-center`}>
        <span className="block">{card.rank}</span>
        <span className="block">{card.suit}</span>
      </span>
      <span className={`${CENTER_TEXT[size]} font-bold`}>{card.suit}</span>
    </div>
  )
}

export function CardBack({ size = 'md', delay = 0, animated = true, className = '' }) {
  return (
    <div
      className={`${animated ? 'animate-deal' : ''} relative ${BOX_SIZE[size]} shrink-0 overflow-hidden rounded-lg border-2 border-amber-500/40 bg-gradient-to-br from-emerald-900 to-emerald-950 shadow-[0_3px_10px_rgba(0,0,0,0.5)] ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="absolute inset-1 rounded border border-amber-500/25" />
      <div
        className="absolute inset-1 rounded opacity-40 [background-image:repeating-linear-gradient(135deg,_rgba(251,191,36,0.15)_0px,_rgba(251,191,36,0.15)_2px,_transparent_2px,_transparent_8px)]"
      />
    </div>
  )
}
