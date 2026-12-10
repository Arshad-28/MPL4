import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PlayerAvatar } from '../../components/admin/PlayerAvatar'
import { AuctionSubNav } from '../../components/auction/AuctionSubNav'
import { useLiveAuction } from '../../hooks/useLiveAuction'
import { formatAuctionAmount } from '../../lib/formatters'
import type { AuctionStatus } from '../../types/auction'
import { PLAYING_ROLES, type PlayingRole } from '../../types/player'

export function AuctionPlayersPage() {
  const { enrichedPlayers, settings, loading, error, liveState, refresh } = useLiveAuction()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<AuctionStatus | 'ALL'>('ALL')
  const [roleFilter, setRoleFilter] = useState<PlayingRole | 'ALL'>('ALL')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '')
    return enrichedPlayers.filter((p) => {
      if (statusFilter !== 'ALL' && p.auction_status !== statusFilter) return false
      if (roleFilter !== 'ALL' && p.playing_role !== roleFilter) return false
      if (!q) return true
      return (
        p.full_name.toLowerCase().includes(q) ||
        String(p.sr_no).includes(q) ||
        (p.team?.name.toLowerCase().includes(q) ?? false)
      )
    })
  }, [enrichedPlayers, search, statusFilter, roleFilter])

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 min-[480px]:px-5 sm:px-6 space-y-6">
      <AuctionSubNav liveState={liveState} onRefresh={refresh} loading={loading} />

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-3xl font-extrabold uppercase text-white">
              All Auction Players ({filtered.length})
            </h1>
            <p className="text-xs text-slate-400">
              Search by name or Sr No to see live auction results.
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player name, Sr No, or team..."
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-2.5 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AuctionStatus | 'ALL')}
              aria-label="Filter by auction status"
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="sold">Sold</option>
              <option value="unsold">Unsold</option>
              <option value="pending">Yet to be auctioned</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as PlayingRole | 'ALL')}
              aria-label="Filter by playing role"
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="ALL">All Roles</option>
              {PLAYING_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Player Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-slate-900/70 animate-pulse border border-slate-800"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center text-sm text-slate-400">
            No players match your search or filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 flex flex-col justify-between gap-3"
                style={
                  p.auction_status === 'sold' && p.team
                    ? { borderLeftWidth: '5px', borderLeftColor: p.team.color }
                    : undefined
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    name={p.full_name}
                    photoUrl={p.photo_url}
                    className="h-12 w-12 rounded-xl text-base"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-300">
                      SR #{p.sr_no} • {p.playing_role}
                    </p>
                    <h2 className="font-bold text-white truncate">{p.full_name}</h2>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80">
                  {p.auction_status === 'sold' ? (
                    <p className="text-xs sm:text-sm font-extrabold text-emerald-300">
                      SOLD to {p.team?.name ?? 'Team'} for{' '}
                      {formatAuctionAmount(p.price, settings.currency_label)}
                    </p>
                  ) : p.auction_status === 'unsold' ? (
                    <p className="text-xs sm:text-sm font-extrabold text-rose-300">UNSOLD</p>
                  ) : (
                    <p className="text-xs sm:text-sm font-semibold text-slate-400">
                      Yet to be auctioned
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
