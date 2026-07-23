const PALETTE = [
  'bg-rose-500/20 text-rose-300 ring-rose-500/30',
  'bg-amber-500/20 text-amber-300 ring-amber-500/30',
  'bg-emerald-500/20 text-emerald-300 ring-emerald-500/30',
  'bg-sky-500/20 text-sky-300 ring-sky-500/30',
  'bg-violet-500/20 text-violet-300 ring-violet-500/30',
  'bg-pink-500/20 text-pink-300 ring-pink-500/30',
  'bg-teal-500/20 text-teal-300 ring-teal-500/30',
  'bg-orange-500/20 text-orange-300 ring-orange-500/30',
]

export function avatarColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return PALETTE[hash % PALETTE.length]
}

export function initials(name) {
  return (name || '?').trim().slice(0, 2).toUpperCase()
}
