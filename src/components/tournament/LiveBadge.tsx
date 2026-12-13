import { Radio, RefreshCw } from 'lucide-react'
import type { LiveConnectionState } from '../../hooks/useTournamentData'

export function LiveBadge({
  liveState,
  onRefresh,
  loading = false,
  compact = false,
}: {
  liveState: LiveConnectionState
  onRefresh?: () => void
  loading?: boolean
  compact?: boolean
}) {
  const isLive = liveState === 'live'

  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
        style={
          isLive
            ? {
                borderColor: 'var(--primary)',
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
              }
            : {
                borderColor: 'var(--warning)',
                backgroundColor: 'var(--warning-soft)',
                color: 'var(--warning)',
              }
        }
      >
        <span
          className={`h-2 w-2 rounded-full ${isLive ? 'animate-ping' : ''}`}
          style={{ backgroundColor: isLive ? 'var(--primary)' : 'var(--warning)' }}
        />
        <Radio className="h-3.5 w-3.5" />
        <span>{isLive ? 'LIVE FEED' : 'SYNCING'}</span>
      </span>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh tournament data"
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--primary)] active:scale-[0.98]"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            style={loading ? { color: 'var(--primary)' } : undefined}
          />
          {!compact && <span className="hidden sm:inline">Refresh</span>}
        </button>
      )}
    </div>
  )
}
