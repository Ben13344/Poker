import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { Card } from './components/Card'
import { PokerTable } from './components/PokerTable'
import { ActionBar } from './components/ActionBar'
import { avatarColor, initials } from './lib/avatar'

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'

const socket = io(SERVER_URL)

const inputClass =
  'w-full rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 transition-colors focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40'
const primaryButtonClass =
  'w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition-all duration-150 enabled:hover:-translate-y-0.5 enabled:hover:bg-amber-400 enabled:hover:shadow-[0_0_20px_rgba(217,119,6,0.35)] enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900'
const secondaryButtonClass =
  'rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-700 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const panelClass =
  'rounded-2xl border border-white/10 bg-zinc-900/70 p-6 shadow-xl shadow-black/40 backdrop-blur-xl'

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium tracking-wide text-zinc-400 uppercase">
        {label}
      </span>
      {children}
    </label>
  )
}

function Spinner({ className = '' }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CopyIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="7" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

function App() {
  const [message, setMessage] = useState('Connecting...')
  const [createdCode, setCreatedCode] = useState(null)
  const [chipValue, setChipValue] = useState('0.10')
  const [ante, setAnte] = useState('1')
  const [joinCode, setJoinCode] = useState('')
  const [name, setName] = useState('')
  const [buyInAmount, setBuyInAmount] = useState('20')
  const [error, setError] = useState(null)
  const [room, setRoom] = useState(null)
  const [rebuyAmount, setRebuyAmount] = useState('20')
  const [settlement, setSettlement] = useState(null)
  const [holeCards, setHoleCards] = useState(null)
  const [handStrength, setHandStrength] = useState(null)
  const [gameState, setGameState] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    socket.on('hello', (msg) => {
      setMessage(msg)
    })

    socket.on('gameCreated', (code) => {
      setCreatedCode(code)
      setJoinCode(code)
    })

    socket.on('joinError', (msg) => {
      setError(msg)
    })

    socket.on('playersUpdated', ({ code, chipValue: roomChipValue, ante: roomAnte, creatorId, players }) => {
      setError(null)
      setRoom({ code, chipValue: roomChipValue, ante: roomAnte, creatorId, players })
    })

    socket.on('holeCards', ({ cards }) => {
      setHoleCards(cards)
    })

    socket.on('handStrength', ({ descr }) => {
      setHandStrength(descr)
    })

    socket.on('gameState', (state) => {
      setGameState(state)
    })

    socket.on('sessionSettled', ({ nets, payments, balanced, totalNet }) => {
      setSettlement({ nets, payments, balanced, totalNet })
    })

    return () => {
      socket.off('hello')
      socket.off('gameCreated')
      socket.off('joinError')
      socket.off('playersUpdated')
      socket.off('holeCards')
      socket.off('handStrength')
      socket.off('gameState')
      socket.off('sessionSettled')
    }
  }, [])

  const handleCreateGame = () => {
    socket.emit('createGame', { chipValue: Number(chipValue), ante: Number(ante) })
  }

  const handleJoin = (e) => {
    e.preventDefault()
    setError(null)
    socket.emit('joinGame', { code: joinCode, name, buyIn: Number(buyInAmount) })
  }

  const handleRebuy = (e) => {
    e.preventDefault()
    socket.emit('buyIn', { amount: Number(rebuyAmount) })
  }

  const handleStartHand = () => {
    setHoleCards(null)
    setHandStrength(null)
    socket.emit('startHand')
  }

  const handleAction = (type, amount) => {
    socket.emit('action', { type, amount })
  }

  const handleEndSession = () => {
    socket.emit('endSession', {})
  }

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(room?.code ?? '').then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  if (settlement) {
    const topNet = Math.max(...settlement.nets.map((n) => n.net))
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 bg-[radial-gradient(ellipse_at_center,_var(--color-zinc-900)_0%,_var(--color-zinc-950)_70%)] bg-fixed p-6 font-sans text-zinc-100">
        <div className={`animate-rise w-full max-w-md ${panelClass}`}>
          <h1 className="mb-6 font-display text-xl font-bold text-amber-300">Settlement</h1>

          {!settlement.balanced && (
            <p className="mb-4 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-sm text-red-300">
              Warning: nets sum to ${settlement.totalNet.toFixed(2)}, not $0.00. That shouldn't
              happen — check the server logs.
            </p>
          )}

          <h2 className="mb-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase">Net</h2>
          <ul className="mb-6 space-y-1.5">
            {settlement.nets.map((n, i) => (
              <li
                key={i}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
                  n.net === topNet && n.net > 0 ? 'bg-amber-500/10 ring-1 ring-amber-500/30' : ''
                }`}
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  {n.net === topNet && n.net > 0 && (
                    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-amber-400" fill="currentColor">
                      <path d="M10 1.5l2.35 4.76 5.26.77-3.8 3.71.9 5.24L10 13.5l-4.71 2.48.9-5.24-3.8-3.71 5.26-.77L10 1.5z" />
                    </svg>
                  )}
                  {n.name}
                </span>
                <span
                  className={`font-display font-semibold tabular-nums ${n.net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}
                >
                  {n.net >= 0 ? '+' : ''}${n.net.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          <h2 className="mb-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Payments
          </h2>
          {settlement.payments.length === 0 ? (
            <p className="text-sm text-zinc-500">No payments needed.</p>
          ) : (
            <ul className="mb-6 space-y-1.5">
              {settlement.payments.map((p, i) => (
                <li key={i} className="text-sm text-zinc-300">
                  {p.from} pays {p.to}{' '}
                  <span className="font-semibold text-amber-300">${p.amount.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          )}

          <button onClick={() => setSettlement(null)} className={primaryButtonClass}>
            Back to Game
          </button>
        </div>
      </div>
    )
  }

  if (room) {
    const hand = gameState ? gameState.hand : null
    const handOver = !hand || hand.round === 'complete'
    const me = hand ? hand.players.find((p) => p.id === socket.id) : null
    const isMyTurn = hand && hand.actingPlayerId === socket.id
    const legalActions = me && isMyTurn ? me.legalActions || [] : []

    return (
      <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 bg-[radial-gradient(ellipse_at_center,_var(--color-zinc-900)_0%,_var(--color-zinc-950)_70%)] bg-fixed font-sans text-zinc-100">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/60 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tracking-widest text-zinc-500 uppercase">
              Room
            </span>
            <button
              onClick={handleCopyCode}
              className="group flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-display text-lg font-bold text-amber-300 transition-colors hover:bg-amber-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="Copy room code"
            >
              {room.code}
              <CopyIcon className="h-3.5 w-3.5 text-zinc-500 transition-colors group-hover:text-amber-300" />
              {copied && <span className="text-[10px] font-medium text-emerald-400 normal-case">Copied!</span>}
            </button>
            <span className="hidden text-xs text-zinc-500 sm:inline">
              ${room.chipValue.toFixed(2)}/chip · {room.ante} ante
            </span>
          </div>
          <div className="flex items-center gap-2">
            <form onSubmit={handleRebuy} className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                step="0.01"
                value={rebuyAmount}
                onChange={(e) => setRebuyAmount(e.target.value)}
                className="w-20 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
              />
              <button type="submit" className={secondaryButtonClass}>
                Buy In
              </button>
            </form>
            {room.creatorId === socket.id && handOver && hand && (
              <button onClick={handleStartHand} className={secondaryButtonClass}>
                Next Hand
              </button>
            )}
            <button onClick={handleEndSession} className={secondaryButtonClass}>
              End Session
            </button>
          </div>
        </header>

        {!hand ? (
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
            <div className={`animate-rise w-full max-w-md ${panelClass}`}>
              <h2 className="mb-4 font-display text-lg font-semibold text-zinc-100">Players</h2>
              <ul className="mb-6 space-y-2">
                {room.players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-zinc-800/60 px-3 py-2 transition-colors hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1 ${avatarColor(p.name)}`}
                      >
                        {initials(p.name)}
                      </span>
                      <span className="text-sm font-medium text-zinc-200">{p.name}</span>
                    </span>
                    <span className="text-sm text-zinc-400">
                      Buy-in ${p.buyIn.toFixed(2)} ·{' '}
                      <span className="font-display font-semibold tabular-nums text-amber-300">
                        {p.stack.toFixed(2)}
                      </span>{' '}
                      chips
                    </span>
                  </li>
                ))}
              </ul>

              {room.creatorId === socket.id ? (
                <button
                  onClick={handleStartHand}
                  disabled={room.players.length < 2}
                  className={primaryButtonClass}
                >
                  Start Hand
                </button>
              ) : (
                <p className="text-center text-sm text-zinc-500">
                  Waiting for the room creator to start the hand...
                </p>
              )}
              {room.players.length < 2 && (
                <p className="mt-2 text-center text-xs text-zinc-500">
                  Need at least 2 players to start.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 flex items-center justify-center overflow-hidden p-3 sm:p-4">
              <PokerTable
                players={hand.players}
                myId={socket.id}
                actingPlayerId={hand.actingPlayerId}
                communityCards={hand.communityCards}
                pots={hand.pots}
                pot={hand.pot}
              />
            </div>

            {hand.round === 'complete' && (hand.winner || hand.showdown) && (
              <div className="animate-pop mx-4 mb-3 shrink-0 rounded-xl border border-amber-500/30 bg-zinc-900 px-4 py-3 text-sm shadow-[0_0_24px_rgba(217,119,6,0.15)] sm:mx-6">
                {hand.winner && (
                  <p className="text-center text-zinc-200">
                    <span className="font-semibold text-amber-300">{hand.winner.name}</span> wins{' '}
                    {hand.winner.amount.toFixed(2)} chips — everyone else folded.
                  </p>
                )}
                {hand.showdown && hand.showdown.pots.length > 1 ? (
                  <ul className="space-y-1">
                    {hand.showdown.pots.map((pot, i) => (
                      <li key={i} className="text-center text-zinc-300">
                        {i === 0 ? 'Main pot' : `Side pot ${i}`} ({pot.amount.toFixed(2)}):{' '}
                        {pot.winners.length === 0
                          ? 'unclaimed'
                          : pot.winners
                              .map((w) => `${w.name} wins ${w.amount.toFixed(2)}`)
                              .join(' · ')}
                      </li>
                    ))}
                  </ul>
                ) : (
                  hand.showdown && (
                    <p className="text-center text-zinc-200">
                      {hand.showdown.winners
                        .map((w) => `${w.name} wins ${w.amount.toFixed(2)} chips with ${w.handName}`)
                        .join(' · ')}
                    </p>
                  )
                )}
              </div>
            )}

            <div className="flex shrink-0 items-end justify-between gap-4 px-4 pb-3 sm:px-6 sm:pb-4">
              <div className="flex flex-col items-start gap-1.5">
                {handStrength && (
                  <span className="text-xs font-semibold tracking-wide text-amber-300 uppercase sm:text-sm">
                    {handStrength}
                  </span>
                )}
                <div className="flex gap-2 sm:gap-3">
                  {holeCards ? (
                    holeCards.map((c, i) => <Card key={i} card={c} size="lg" delay={i * 80} />)
                  ) : (
                    <p className="text-sm text-zinc-500">Waiting for cards...</p>
                  )}
                </div>
              </div>

              <ActionBar
                legalActions={legalActions}
                toCall={me?.toCall}
                maxBet={me?.maxBet}
                maxRaiseTo={me?.maxRaiseTo}
                highestBet={hand.highestBet}
                pot={hand.pot}
                onAction={handleAction}
              />
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 bg-[radial-gradient(ellipse_at_center,_var(--color-zinc-900)_0%,_var(--color-zinc-950)_70%)] bg-fixed p-6 font-sans text-zinc-100">
      <div className="w-full max-w-3xl">
        <h1 className="mb-1 flex items-center justify-center gap-2 text-center font-display text-4xl font-bold tracking-tight text-amber-300 [text-shadow:0_0_30px_rgba(217,119,6,0.25)]">
          <span aria-hidden="true">♠</span>
          Poker
          <span aria-hidden="true">♥</span>
        </h1>
        <p className="mb-8 flex items-center justify-center gap-1.5 text-center text-sm text-zinc-500">
          {message === 'Connecting...' && <Spinner className="h-3.5 w-3.5" />}
          {message}
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          <section className={`${panelClass} animate-rise`}>
            <h2 className="mb-4 font-display text-lg font-semibold text-zinc-100">Create Game</h2>
            <div className="space-y-4">
              <Field label="Chip value ($ per chip)">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={chipValue}
                  onChange={(e) => setChipValue(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Ante (chips per hand)">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={ante}
                  onChange={(e) => setAnte(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <button onClick={handleCreateGame} className={primaryButtonClass}>
                Create Game
              </button>
              {createdCode && (
                <p className="text-center text-sm text-zinc-400">
                  Room code: <span className="font-mono font-semibold text-amber-300">{createdCode}</span>
                </p>
              )}
            </div>
          </section>

          <section className={`${panelClass} animate-rise`} style={{ animationDelay: '80ms' }}>
            <h2 className="mb-4 font-display text-lg font-semibold text-zinc-100">Join Game</h2>
            <form onSubmit={handleJoin} className="space-y-4">
              <Field label="Room code">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  className={inputClass}
                />
              </Field>
              <Field label="Display name">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Buy-in ($)">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={buyInAmount}
                  onChange={(e) => setBuyInAmount(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <button type="submit" className={primaryButtonClass}>
                Join Game
              </button>
              {error && <p className="text-sm text-red-400">{error}</p>}
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}

export default App
