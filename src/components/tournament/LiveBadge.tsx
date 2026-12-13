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
  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
          liveState === 'live'
            ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
            : 'border border-amber-400/45 bg-amber-500/15 text-amber-300'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            liveState === 'live' ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
          }`}
        />
        <Radio className="h-3 w-3" />
        <span>{liveState === 'live' ? 'LIVE' : 'AUTO SYNC'}</span>
      </span>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh tournament data"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          {!compact && <span className="hidden sm:inline">Refresh</span>}
        </button>
      )}
    </div>
  )
}
