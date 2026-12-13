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
  className = 'h-14 w-14 rounded-2xl',
}: PlayerAvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        className={`${className} object-cover border border-[var(--border)] bg-[var(--surface-2)] shrink-0`}
      />
    )
  }

  return (
    <div
      aria-label={name}
      className={`${className} flex items-center justify-center border border-[var(--border)] bg-[var(--surface-2)] font-display font-bold text-[var(--accent)] shrink-0 select-none`}
    >
      {getInitials(name)}
    </div>
  )
}
