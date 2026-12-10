import { Gavel, Monitor, Radio, RefreshCw, Shield, Users } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { LiveConnectionState } from '../../hooks/useLiveAuction'

interface AuctionSubNavProps {
  liveState: LiveConnectionState
  onRefresh: () => void
  loading?: boolean
}

export function AuctionSubNav({ liveState, onRefresh, loading = false }: AuctionSubNavProps) {
  const pillClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center justify-center sm:justify-start gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
      isActive
        ? 'bg-amber-400 text-slate-950 shadow'
        : 'border border-slate-700/80 bg-slate-900/90 text-slate-200 hover:border-amber-400/50 hover:text-amber-300'
    }`

  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-400/25 bg-[#0B1324]/95 p-3.5 sm:p-4 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-display text-lg min-[400px]:text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-white leading-tight">
            MPL4 <span className="text-amber-400">LIVE AUCTION</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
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
            <span>{liveState === 'live' ? 'LIVE' : 'SYNC'}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh auction data"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          <span className="hidden min-[380px]:inline">Refresh</span>
        </button>
      </div>

      <nav className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2" aria-label="Auction sections">
        <NavLink to="/auction" end className={pillClass}>
          <Gavel className="h-4 w-4 shrink-0" />
          <span>Live Feed</span>
        </NavLink>
        <NavLink to="/auction/teams" className={pillClass}>
          <Shield className="h-4 w-4 shrink-0" />
          <span>Teams (8)</span>
        </NavLink>
        <NavLink to="/auction/players" className={pillClass}>
          <Users className="h-4 w-4 shrink-0" />
          <span>Players</span>
        </NavLink>
        <NavLink to="/auction/projector" className={pillClass}>
          <Monitor className="h-4 w-4 shrink-0" />
          <span>Projector</span>
        </NavLink>
      </nav>
    </div>
  )
}
