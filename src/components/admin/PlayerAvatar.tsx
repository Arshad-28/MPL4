interface PlayerAvatarProps {
  name: string
  photoUrl: string
  className?: string
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function PlayerAvatar({
  name,
  photoUrl,
  className = 'h-12 w-12 rounded-xl',
}: PlayerAvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        className={`${className} object-cover border border-amber-400/40 shrink-0`}
      />
    )
  }

  return (
    <div
      aria-label={name}
      className={`${className} flex items-center justify-center border border-amber-400/35 bg-slate-900 font-display font-extrabold text-amber-300 shrink-0 select-none`}
    >
      {getInitials(name)}
    </div>
  )
}
