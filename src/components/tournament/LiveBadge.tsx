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
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider"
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
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${isLive ? 'animate-ping' : ''}`}
          style={{ backgroundColor: isLive ? 'var(--primary)' : 'var(--warning)' }}
        />
        <Radio className="h-3 w-3 shrink-0 hidden min-[380px]:inline" />
        <span>{compact ? (isLive ? 'LIVE' : 'SYNC') : isLive ? 'LIVE FEED' : 'SYNCING'}</span>
      </span>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh tournament data"
          className="ds-icon-btn ds-btn-secondary"
        >
          <RefreshCw
            className={`h-4 w-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
            style={loading ? { color: 'var(--primary)' } : undefined}
          />
          {!compact && <span className="hidden sm:inline">Refresh</span>}
        </button>
      )}
    </div>
  )
}
