import { Card, CardBack } from './Card'
import { Seat } from './Seat'

function seatStyle(index, total) {
  const angle = 90 + (index * 360) / total
  const rad = (angle * Math.PI) / 180
  const rx = 46
  const ry = 36
  const left = 50 + rx * Math.cos(rad)
  const top = 50 + ry * Math.sin(rad)
  return { left: `${left}%`, top: `${top}%` }
}

export function PokerTable({ players, myId, actingPlayerId, communityCards, pots, pot }) {
  const myIndex = players.findIndex((p) => p.id === myId)
  const rotated =
    myIndex >= 0 ? [...players.slice(myIndex), ...players.slice(0, myIndex)] : players
  const communityPlaceholders = Math.max(0, 5 - communityCards.length)

  return (
    <div className="relative mx-auto aspect-[16/10] h-full max-h-full w-auto max-w-4xl">
      <div className="animate-drift pointer-events-none absolute -top-1/4 left-1/4 h-1/2 w-1/2 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="animate-drift-slow pointer-events-none absolute -bottom-1/4 right-1/4 h-1/2 w-1/2 rounded-full bg-emerald-500/10 blur-3xl" />

      {/* Rail */}
      <div className="absolute inset-[6%] rounded-[50%] bg-gradient-to-br from-zinc-800 via-zinc-900 to-black shadow-[0_10px_40px_rgba(0,0,0,0.6)]" />
      <div className="absolute inset-[7.4%] rounded-[50%] ring-1 ring-inset ring-amber-500/25" />

      {/* Felt */}
      <div className="absolute inset-[9%] overflow-hidden rounded-[50%] bg-[radial-gradient(ellipse_at_center,_var(--color-emerald-800)_0%,_var(--color-emerald-950)_100%)] shadow-[inset_0_0_60px_rgba(0,0,0,0.55)]">
        <div className="absolute inset-0 opacity-[0.05] [background-image:radial-gradient(circle,_white_1px,_transparent_1px)] [background-size:5px_5px]" />
      </div>

      <div className="absolute top-[3%] left-1/2 -translate-x-1/2 font-display text-[10px] font-semibold tracking-[0.35em] text-amber-400/70 sm:text-xs">
        TIME TO GET RINSED
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 sm:gap-3">
        <div className="text-center">
          <div className="text-[10px] font-medium tracking-widest text-zinc-400 uppercase">
            Pot
          </div>
          <div
            key={pot}
            className="animate-pop font-display text-xl font-bold tabular-nums text-amber-300 [text-shadow:0_0_16px_rgba(217,119,6,0.35)] sm:text-2xl"
          >
            {pot.toFixed(2)}
          </div>
        </div>

        {pots.length > 1 && (
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-[10px] text-zinc-300 sm:text-xs">
            {pots.map((p, i) => (
              <span key={i}>
                {i === 0 ? 'Main' : `Side ${i}`}:{' '}
                <span className="font-semibold tabular-nums text-amber-300">
                  {p.amount.toFixed(2)}
                </span>
              </span>
            ))}
          </div>
        )}

        <div className="flex gap-1.5 sm:gap-2">
          {communityCards.map((c, i) => (
            <Card key={i} card={c} size="md" delay={i * 70} />
          ))}
          {Array.from({ length: communityPlaceholders }).map((_, i) => (
            <CardBack key={`ph-${i}`} size="md" animated={false} className="opacity-30" />
          ))}
        </div>
      </div>

      {rotated.map((p, i) => (
        <Seat
          key={p.id}
          player={p}
          isMe={p.id === myId}
          isActing={p.id === actingPlayerId}
          style={seatStyle(i, rotated.length)}
        />
      ))}
    </div>
  )
}
