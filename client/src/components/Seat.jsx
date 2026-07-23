import { Card } from './Card'
import { avatarColor, initials } from '../lib/avatar'

function ChipIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle
        cx="8"
        cy="8"
        r="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="2.2 2.6"
        opacity="0.6"
      />
      <circle cx="8" cy="8" r="3" fill="currentColor" opacity="0.85" />
    </svg>
  )
}

export function Seat({ player, isMe, isActing, style }) {
  const folded = player.folded

  return (
    <div
      className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 transition-opacity duration-300"
      style={style}
    >
      <div
        className={`relative min-w-28 rounded-xl border px-3 py-2 text-center shadow-lg backdrop-blur-sm transition-all duration-300 ${
          isActing
            ? 'animate-glow-pulse scale-105 border-amber-400 bg-zinc-900/90 ring-2 ring-amber-400 shadow-amber-500/20'
            : 'border-zinc-700/80 bg-zinc-900/75'
        } ${folded ? 'grayscale opacity-45' : ''}`}
      >
        {player.isDealer && (
          <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-b from-amber-50 to-amber-200 text-[10px] font-black text-red-700 ring-2 ring-red-700/70 shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
            D
          </span>
        )}

        <div className="flex items-center justify-center gap-1.5">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ring-1 ${avatarColor(
              player.name
            )}`}
          >
            {initials(player.name)}
          </span>
          <span className="max-w-24 truncate font-display text-xs font-medium text-zinc-300 sm:text-sm">
            {player.name}
            {isMe ? ' (you)' : ''}
          </span>
        </div>
        <div className="font-display text-base font-bold leading-tight tabular-nums text-amber-300 sm:text-lg">
          {player.stack.toFixed(2)}
        </div>
        {isActing && !folded && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-400">
            {isMe ? 'Your turn' : 'Acting'}
          </div>
        )}
        {folded && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
            Folded
          </div>
        )}
        {!folded && player.allIn && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-400">
            All-in
          </div>
        )}
      </div>

      {player.currentBet > 0 && (
        <div className="animate-pop flex items-center gap-1 rounded-full border border-zinc-600 bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300 sm:text-xs">
          <ChipIcon />
          <span className="font-semibold tabular-nums text-amber-300">
            {player.currentBet.toFixed(2)}
          </span>
        </div>
      )}

      {!isMe && player.holeCards && (
        <div className="flex flex-col items-center gap-1">
          <div className="flex gap-1">
            <Card card={player.holeCards[0]} size="sm" />
            <Card card={player.holeCards[1]} size="sm" delay={60} />
          </div>
          {player.handName && (
            <div className="whitespace-nowrap text-[10px] font-medium text-amber-300 sm:text-xs">
              {player.handName}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
