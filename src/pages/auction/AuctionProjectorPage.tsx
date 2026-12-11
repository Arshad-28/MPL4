import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Gavel,
  Radio,
  Search,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlayerAvatar } from '../../components/admin/PlayerAvatar'
import { useLiveAuction } from '../../hooks/useLiveAuction'
import { formatAuctionAmount } from '../../lib/formatters'
import type { AuctionStatus } from '../../types/auction'

type PoolTab = 'pending' | 'sold' | 'unsold' | 'ALL'

export function AuctionProjectorPage() {
  const {
    settings,
    teamSummaries,
    enrichedPlayers,
    soldPlayers,
    unsoldPlayers,
    pendingPlayers,
    nowBiddingPlayer,
    loading,
    error,
    liveState,
    flashSalePlayerId,
  } = useLiveAuction()

  const [listFilter, setListFilter] = useState<PoolTab>('pending')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const latestSold = useMemo(() => soldPlayers[0] ?? null, [soldPlayers])
  const flashedSold = useMemo(
    () =>
      flashSalePlayerId
        ? soldPlayers.find((p) => p.id === flashSalePlayerId) ?? null
        : null,
    [flashSalePlayerId, soldPlayers]
  )

  const selectedPlayer = useMemo(
    () => enrichedPlayers.find((p) => p.id === selectedId) ?? null,
    [enrichedPlayers, selectedId]
  )

  const confirmedTeams = useMemo(
    () =>
      teamSummaries.filter(
        (s) =>
          s.team.banner_url ||
          s.team.owner_name ||
          s.team.captain_name ||
          s.team.icon_player
      ),
    [teamSummaries]
  )

  const visibleTeams = useMemo(
    () => (confirmedTeams.length > 0 ? confirmedTeams : teamSummaries),
    [confirmedTeams, teamSummaries]
  )

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '')
    return enrichedPlayers.filter((p) => {
      if (listFilter !== 'ALL' && p.auction_status !== (listFilter as AuctionStatus)) {
        return false
      }
      if (!q) return true
      return (
        p.full_name.toLowerCase().includes(q) ||
        String(p.sr_no).includes(q) ||
        p.playing_role.toLowerCase().includes(q)
      )
    })
  }, [enrichedPlayers, listFilter, search])

  const activeSpotlight = selectedPlayer ?? nowBiddingPlayer ?? latestSold

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#060911] text-white px-4 py-5 sm:px-8 sm:py-6 flex flex-col justify-between gap-5">
      {/* Top Venue Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-wider text-white">
            MPL SEASON 4 <span className="text-amber-400">KODLIPETE</span>
          </h1>
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Muslim Premier League • Live Auction Screen
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-2 text-xs sm:text-sm font-extrabold">
            <span className="text-emerald-300">SOLD {soldPlayers.length}</span>
            <span className="text-slate-700">•</span>
            <span className="text-rose-300">UNSOLD {unsoldPlayers.length}</span>
            <span className="text-slate-700">•</span>
            <span className="text-amber-300">LEFT {pendingPlayers.length}</span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold uppercase text-emerald-300">
            <Radio className="h-3.5 w-3.5" />
            {liveState === 'live' ? 'LIVE' : 'SYNC'}
          </span>

          <Link
            to="/auction"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Exit</span>
          </Link>
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Main 2-Column Read-Only Stage: Left (Spotlight + Recent Sales) | Right (Players List) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start flex-1">
        {/* LEFT COLUMN: Spotlight + Recent Sales */}
        <div className="lg:col-span-7 space-y-4">
          {flashedSold ? (
            <div
              className="animate-celebrate-in rounded-3xl border-2 p-6 sm:p-8 shadow-2xl"
              style={{
                borderColor: flashedSold.team?.color ?? '#10B981',
                background: `linear-gradient(135deg, ${flashedSold.team?.color ?? '#10B981'}30 0%, #0B1324 90%)`,
              }}
            >
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1 text-xs font-extrabold uppercase text-slate-950">
                <CheckCircle2 className="h-4 w-4" />
                <span>SOLD</span>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row items-center gap-5">
                <PlayerAvatar
                  name={flashedSold.full_name}
                  photoUrl={flashedSold.photo_url}
                  className="h-28 w-28 rounded-2xl text-4xl border-2 border-white"
                />
                <div className="text-center sm:text-left">
                  <p className="font-display text-xl font-bold text-amber-300">
                    SR #{flashedSold.sr_no} • {flashedSold.playing_role}
                  </p>
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white leading-none mt-1">
                    {flashedSold.full_name}
                  </h2>
                  <p className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-emerald-300">
                    {flashedSold.team?.name} —{' '}
                    {formatAuctionAmount(flashedSold.price, settings.currency_label)}
                  </p>
                </div>
              </div>
            </div>
          ) : activeSpotlight ? (
            <div
              className="rounded-3xl border border-amber-400/45 bg-gradient-to-br from-[#121F3F] to-[#0B1324] p-6 sm:p-8 shadow-2xl"
              style={
                activeSpotlight.auction_status === 'sold' && activeSpotlight.team
                  ? {
                      borderLeftWidth: '8px',
                      borderLeftColor: activeSpotlight.team.color,
                    }
                  : undefined
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                    nowBiddingPlayer?.id === activeSpotlight.id
                      ? 'bg-amber-400 text-slate-950'
                      : activeSpotlight.auction_status === 'sold'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>
                    {nowBiddingPlayer?.id === activeSpotlight.id
                      ? 'NOW BIDDING'
                      : activeSpotlight.auction_status === 'sold'
                        ? 'SOLD PLAYER'
                        : activeSpotlight.auction_status === 'unsold'
                          ? 'UNSOLD PLAYER'
                          : 'PLAYER PREVIEW'}
                  </span>
                </span>

                {selectedPlayer && (
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
                  >
                    Back to Live
                  </button>
                )}
              </div>

              <div className="mt-5 flex flex-col sm:flex-row items-center gap-5">
                <PlayerAvatar
                  name={activeSpotlight.full_name}
                  photoUrl={activeSpotlight.photo_url}
                  className="h-28 w-28 rounded-2xl text-4xl border-2 border-amber-400/60"
                />
                <div className="text-center sm:text-left">
                  <p className="font-display text-xl font-bold text-amber-300">
                    SR #{activeSpotlight.sr_no} • {activeSpotlight.playing_role}
                  </p>
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white leading-none mt-1">
                    {activeSpotlight.full_name}
                  </h2>
                  {activeSpotlight.auction_status === 'sold' && (
                    <p className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-emerald-300">
                      {activeSpotlight.team?.name} •{' '}
                      {formatAuctionAmount(activeSpotlight.price, settings.currency_label)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-800 bg-[#0B1324] p-10 text-center">
              <Gavel className="mx-auto h-12 w-12 text-amber-400" />
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
                Auction Ready
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {pendingPlayers.length > 0
                  ? `${pendingPlayers.length} players waiting in the auction pool.`
                  : 'Waiting for players to load.'}
              </p>
            </div>
          )}

          {/* Read-Only Recent Sales Feed */}
          <div className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-xl font-extrabold uppercase text-white flex items-center gap-2">
              <Gavel className="h-4 w-4 text-amber-400" />
              <span>Latest Sales</span>
            </h3>
            {soldPlayers.length === 0 ? (
              <p className="py-4 text-center text-xs sm:text-sm text-slate-500">
                No sales recorded yet. Updates appear automatically here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {soldPlayers.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#070C18] px-3.5 py-2.5"
                    style={{
                      borderLeftWidth: '4px',
                      borderLeftColor: p.team?.color ?? '#10B981',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate">
                        #{p.sr_no} {p.full_name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {p.team?.name ?? 'Team'} • {p.playing_role}
                      </p>
                    </div>
                    <span className="font-display text-base font-extrabold text-amber-300 shrink-0">
                      {formatAuctionAmount(p.price, settings.currency_label)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Clean Players List (#5 -> #89) */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-2xl font-extrabold uppercase text-amber-300">
              Players List ({filteredList.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['pending', `Pool (${pendingPlayers.length})`],
                  ['sold', `Sold (${soldPlayers.length})`],
                  ['unsold', `Unsold (${unsoldPlayers.length})`],
                  ['ALL', 'All'],
                ] as [PoolTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setListFilter(key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    listFilter === key
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Sr No or Name..."
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-4 py-2 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-400">Loading players...</p>
            ) : filteredList.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No players in this list yet.
              </p>
            ) : (
              filteredList.map((p) => {
                const isSelected = selectedId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50'
                        : 'border-slate-800 bg-[#070C18] hover:border-slate-600'
                    }`}
                    style={
                      p.auction_status === 'sold' && p.team
                        ? { borderLeftWidth: '4px', borderLeftColor: p.team.color }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-8 min-w-[38px] items-center justify-center rounded-lg bg-slate-900 border border-slate-700 px-1.5 font-display text-sm font-extrabold text-amber-300 shrink-0">
                        #{p.sr_no}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-white text-sm truncate">{p.full_name}</p>
                        <p className="text-[11px] text-slate-400">{p.playing_role}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {p.auction_status === 'sold' ? (
                        <>
                          <p className="text-[11px] font-extrabold text-emerald-300">
                            {p.team?.short_code ?? 'SOLD'}
                          </p>
                          <p className="text-xs font-bold text-amber-300">
                            {formatAuctionAmount(p.price, settings.currency_label)}
                          </p>
                        </>
                      ) : p.auction_status === 'unsold' ? (
                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          UNSOLD
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">In Pool</span>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Clean Team Summary Bar (with Purse Left) */}
      {visibleTeams.length > 0 && (
        <footer className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
          {visibleTeams.map(({ team, playersBought, totalSpent, remainingPurse }) => (
            <div
              key={team.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-2.5"
              style={{ borderLeftWidth: '4px', borderLeftColor: team.color }}
            >
              <div className="min-w-0">
                <p className="font-display text-base sm:text-lg font-extrabold uppercase text-white truncate">
                  {team.name}
                </p>
                <p className="text-[11px] text-slate-400">
                  {playersBought} bought • Spent{' '}
                  {formatAuctionAmount(totalSpent, settings.currency_label)}
                </p>
              </div>
              <div className="text-right shrink-0">
                {remainingPurse !== null ? (
                  <>
                    <p className="text-[9px] font-bold uppercase text-slate-400">Purse Left</p>
                    <p
                      className={`font-display text-base sm:text-lg font-extrabold ${
                        remainingPurse < 0 ? 'text-rose-400' : 'text-emerald-300'
                      }`}
                    >
                      {formatAuctionAmount(remainingPurse, settings.currency_label)}
                    </p>
                  </>
                ) : (
                  <span className="font-display text-base sm:text-lg font-extrabold text-amber-300">
                    {formatAuctionAmount(totalSpent, settings.currency_label)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </footer>
      )}
    </div>
  )
}
