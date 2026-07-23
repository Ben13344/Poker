import { useEffect, useState } from 'react'

const BUTTON =
  'rounded-xl px-5 py-3 text-sm font-bold uppercase tracking-wide shadow-md transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:px-8 sm:py-4 sm:text-base disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none disabled:active:scale-100'

const CHIP_BUTTON =
  'rounded-lg border border-zinc-600 bg-zinc-800/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-amber-400/60 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-zinc-600 disabled:hover:text-zinc-300'

export function ActionBar({
  legalActions = [],
  toCall = 0,
  maxBet = 0,
  maxRaiseTo = 0,
  highestBet = 0,
  pot = 0,
  onAction,
}) {
  const canFold = legalActions.includes('fold')
  const canCheck = legalActions.includes('check')
  const canCall = legalActions.includes('call')
  const isBet = legalActions.includes('bet')
  const canRaise = isBet || legalActions.includes('raise')

  const min = isBet ? 1 : highestBet + 1
  const max = Math.max(min, isBet ? maxBet : maxRaiseTo)
  const [amount, setAmount] = useState(min)

  useEffect(() => {
    setAmount(min)
  }, [min, canRaise])

  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))

  const presets = isBet
    ? [
        { label: '½ Pot', value: clamp(pot * 0.5) },
        { label: 'Pot', value: clamp(pot) },
        { label: 'All In', value: max },
      ]
    : [
        { label: '½ Pot', value: clamp(highestBet + pot * 0.5) },
        { label: 'Pot', value: clamp(highestBet + pot) },
        { label: 'All In', value: max },
      ]

  return (
    <div className="flex flex-col items-end gap-3">
      <div
        className={`flex items-center gap-3 rounded-xl border border-zinc-700/80 bg-zinc-900/80 px-4 py-3 shadow-lg backdrop-blur-sm transition-opacity ${
          canRaise ? '' : 'opacity-35'
        }`}
      >
        <div className="flex gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={!canRaise}
              onClick={() => setAmount(p.value)}
              className={CHIP_BUTTON}
            >
              {p.label}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={min}
          max={max}
          value={amount}
          disabled={!canRaise}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="w-24 accent-amber-500 disabled:cursor-not-allowed sm:w-40"
        />
        <input
          type="number"
          min={min}
          max={max}
          value={amount}
          disabled={!canRaise}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="w-20 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1 text-right text-sm tabular-nums text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed"
        />
      </div>

      <div className="flex gap-2 sm:gap-3">
        <button
          disabled={!canFold}
          onClick={() => onAction('fold')}
          className={`${BUTTON} bg-zinc-800 text-zinc-200 enabled:hover:-translate-y-0.5 enabled:hover:bg-zinc-700`}
        >
          Fold
        </button>
        <button
          disabled={!canCheck}
          onClick={() => onAction('check')}
          className={`${BUTTON} bg-emerald-700 text-white enabled:hover:-translate-y-0.5 enabled:hover:bg-emerald-600`}
        >
          Check
        </button>
        <button
          disabled={!canCall}
          onClick={() => onAction('call')}
          className={`${BUTTON} bg-emerald-700 text-white enabled:hover:-translate-y-0.5 enabled:hover:bg-emerald-600`}
        >
          Call{canCall ? ` ${toCall.toFixed(2)}` : ''}
        </button>
        <button
          disabled={!canRaise}
          onClick={() => onAction(isBet ? 'bet' : 'raise', amount)}
          className={`${BUTTON} bg-amber-500 text-zinc-950 enabled:hover:-translate-y-0.5 enabled:hover:bg-amber-400 enabled:hover:shadow-[0_0_24px_rgba(217,119,6,0.45)]`}
        >
          {isBet ? 'Bet' : 'Raise'}
          {canRaise ? ` ${amount.toFixed(2)}` : ''}
        </button>
      </div>
    </div>
  )
}
