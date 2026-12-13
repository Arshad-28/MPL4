import { type LucideIcon, Moon, ShieldAlert, Smartphone, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTheme } from '../../hooks/useTheme'
import { getContrastTextColor, getTeamAccentColor } from '../../lib/themeColors'

export function TeamChip({
  code,
  name,
  color,
  slotNumber,
  solid = false,
  className = '',
}: {
  code?: string
  name?: string
  color?: string | null
  slotNumber?: number
  solid?: boolean
  className?: string
}) {
  const accent = getTeamAccentColor(color, slotNumber)
  if (solid) {
    const fg = getContrastTextColor(accent)
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider shrink-0 ${className}`}
        style={{ backgroundColor: accent, color: fg }}
      >
        {code || name || 'TM'}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text)] shrink-0 ${className}`}
    >
      <span
        className="h-2.5 w-2.5 rounded-full shrink-0"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />
      <span className="truncate">{code || name || 'TEAM'}</span>
    </span>
  )
}

export function ThemeToggleButton() {
  const { preference, cyclePreference } = useTheme()
  const Icon = preference === 'light' ? Sun : preference === 'system' ? Smartphone : Moon
  const label = preference === 'light' ? 'Light' : preference === 'system' ? 'Auto' : 'Dark'

  return (
    <button
      type="button"
      onClick={cyclePreference}
      aria-label={`Theme: ${label}. Tap to switch dark, light, or phone setting`}
      title={`Theme: ${label} (tap to cycle Dark / Light / Phone)`}
      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--primary)] shrink-0"
    >
      <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

export function SkeletonCard({ className = 'h-32' }: { className?: string }) {
  return <div className={`ds-skeleton ${className}`} aria-hidden="true" />
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="ds-card border-dashed py-12 px-4 text-center space-y-2">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]">
        <Icon className="h-6 w-6" />
      </div>
      <p className="ds-section-title text-[var(--text)]">{title}</p>
      {description && (
        <p className="mx-auto max-w-sm text-sm text-[var(--text-muted)]">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}

/**
 * Thin amber strip rendered ONLY on Organiser routes (/admin-mpl4-koldipete)
 * so organiser tools are visually distinct from the public site.
 */
export function OrganiserStrip({ label = 'ORGANISER MODE' }: { label?: string }) {
  return (
    <div
      className="w-full border-b px-4 py-1.5 text-center text-xs font-bold uppercase tracking-[0.14em]"
      style={{
        backgroundColor: 'var(--accent)',
        color: 'var(--on-accent)',
        borderColor: 'var(--border)',
      }}
    >
      <span className="inline-flex items-center justify-center gap-1.5">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    </div>
  )
}
