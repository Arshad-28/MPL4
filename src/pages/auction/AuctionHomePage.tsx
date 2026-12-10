import {
  ArrowRight,
  Award,
  CheckCircle2,
  Gavel,
  Radio,
  Search,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlayerAvatar } from '../../components/admin/PlayerAvatar'
import { AuctionSubNav } from '../../components/auction/AuctionSubNav'
import { useLiveAuction } from '../../hooks/useLiveAuction'
import { formatAuctionAmount } from '../../lib/formatters'

export function AuctionHomePage() {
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
    refresh,
  } = useLiveAuction()

  const [quickSearch, setQuickSearch] = useState('')

  const totalSpent = useMemo(
    () => soldPlayers.reduce((sum, p) => sum + p.price, 0),
    [soldPlayers]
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

  const topBuys = useMemo(
    () => [...soldPlayers].sort((a, b) => b.price - a.price).slice(0, 5),
    [soldPlayers]
  )

  const flashedPlayer = useMemo(
    () =>
      flashSalePlayerId
        ? soldPlayers.find((p) => p.id === flashSalePlayerId) ?? null
        : null,
    [flashSalePlayerId, soldPlayers]
  )

  const quickLookupMatches = useMemo(() => {
    const q = quickSearch.trim().toLowerCase().replace(/^#/, '')
    if (!q) return []
    return enrichedPlayers
      .filter(
        (p) => p.full_name.toLowerCase().includes(q) || String(p.sr_no) === q
      )
      .slice(0, 5)
  }, [quickSearch, enrichedPlayers])

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 min-[480px]:px-5 sm:px-6 space-y-6">
      <AuctionSubNav liveState={liveState} onRefresh={refresh} loading={loading} />

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Live SOLD Flash Banner */}
      {flashedPlayer && (
        <div
          className="animate-celebrate-in rounded-2xl border-2 p-5 shadow-xl text-center"
          style={{
            borderColor: flashedPlayer.team?.color ?? '#F5B700',
            background: `linear-gradient(135deg, ${flashedPlayer.team?.color ?? '#10B981'}28 0%, #0B1324 90%)`,
          }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-0.5 text-xs font-extrabold uppercase text-slate-950">
            <CheckCircle2 className="h-3.5 w-3.5" />
            SOLD!
          </span>
          <h2 className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
            #{flashedPlayer.sr_no} {flashedPlayer.full_name}
          </h2>
          <p className="mt-1 text-base font-bold text-amber-300">
            {flashedPlayer.team?.name} •{' '}
            {formatAuctionAmount(flashedPlayer.price, settings.currency_label)}
          </p>
        </div>
      )}

      {/* NOW BIDDING Spotlight */}
      {nowBiddingPlayer && (
        <section className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-[#142244] to-[#0B1324] p-4 sm:p-5 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <PlayerAvatar
                name={nowBiddingPlayer.full_name}
                photoUrl={nowBiddingPlayer.photo_url}
                className="h-16 w-16 rounded-2xl text-2xl border-2 border-amber-400"
              />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                  <Radio className="h-3 w-3" />
                  Now Bidding
                </span>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                  #{nowBiddingPlayer.sr_no} {nowBiddingPlayer.full_name}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-amber-300">
                  {nowBiddingPlayer.playing_role}
                </p>
              </div>
            </div>

            <Link
              to="/auction/projector"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-extrabold uppercase text-amber-300 hover:bg-amber-400/20"
            >
              <span>Big Screen</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      {/* Clean Confirmed Teams Showcase */}
      {!loading && confirmedTeams.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white">
              Teams
            </h2>
            <Link
              to="/auction/teams"
              className="inline-flex items-center gap-1 text-xs font-bold uppercase text-amber-300 hover:underline"
            >
              <span>All Teams</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {confirmedTeams.map(({ team, playersBought, totalSpent: teamSpent, remainingPurse }) => (
              <Link
                key={team.id}
                to={`/auction/team/${team.id}`}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1324] transition hover:border-amber-400/50"
                style={{ borderTopWidth: '4px', borderTopColor: team.color }}
              >
                {team.banner_url && (
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
                    <img
                      src={team.banner_url}
                      alt={team.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                )}
                <div className="p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="font-display text-base sm:text-xl font-extrabold uppercase text-white truncate">
                      {team.name}
                    </h3>
                    <span className="text-[11px] sm:text-xs font-bold text-slate-300 shrink-0">
                      {playersBought}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-300 space-y-0.5 border-t border-slate-800/80 pt-1.5 sm:pt-2">
                    <p className="truncate">
                      <span className="text-slate-500">Own:</span> {team.owner_name || 'TBA'}
                    </p>
                    <p className="truncate">
                      <span className="text-slate-500">Cap:</span>{' '}
                      <span className="text-amber-300">{team.captain_name || 'TBA'}</span>
                    </p>
                    <p className="truncate">
                      <span className="text-slate-500">Icon:</span>{' '}
                      <span className="text-emerald-300">{team.icon_player || 'TBA'}</span>
                    </p>
                  </div>
                  <div className="pt-1.5 sm:pt-2 border-t border-slate-800/80 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-0.5 text-[11px] sm:text-xs">
                    <span className="text-slate-400 truncate">
                      Spent:{' '}
                      <strong className="text-amber-300">
                        {formatAuctionAmount(teamSpent, settings.currency_label)}
                      </strong>
                    </span>
                    {remainingPurse !== null && (
                      <span
                        className={`font-extrabold truncate ${
                          remainingPurse < 0 ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        Left: {formatAuctionAmount(remainingPurse, settings.currency_label)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Clean Single-Row Summary Counters */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-emerald-300">Sold</p>
          <p className="font-display text-3xl font-extrabold text-white">
            {loading ? '—' : soldPlayers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-rose-300">Unsold</p>
          <p className="font-display text-3xl font-extrabold text-white">
            {loading ? '—' : unsoldPlayers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-amber-300">Remaining</p>
          <p className="font-display text-3xl font-extrabold text-white">
            {loading ? '—' : pendingPlayers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-400">Total Spent</p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 truncate">
            {loading ? '—' : formatAuctionAmount(totalSpent, settings.currency_label)}
          </p>
        </div>
      </section>

      {/* Main Feed + Sidebar (Quick Lookup & Top Buys) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Latest Sales Live Feed */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-4">
          <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
            <Gavel className="h-5 w-5 text-amber-400" />
            <span>Latest Sales</span>
          </h2>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-2xl bg-slate-900/80 animate-pulse border border-slate-800"
                />
              ))}
            </div>
          ) : soldPlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center px-4">
              <p className="font-display text-xl font-bold uppercase text-slate-300">
                Auction Starting Soon
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Live sales will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {soldPlayers.slice(0, 25).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080E1B] px-3.5 py-3"
                  style={{
                    borderLeftWidth: '4px',
                    borderLeftColor: p.team?.color ?? '#10B981',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={p.full_name}
                      photoUrl={p.photo_url}
                      className="h-11 w-11 rounded-xl text-sm"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        #{p.sr_no} {p.full_name}
                      </p>
                      <p className="text-xs text-slate-400">{p.playing_role}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <Link
                      to={`/auction/team/${p.team_id}`}
                      className="inline-block rounded px-2 py-0.5 text-[11px] font-extrabold uppercase text-white"
                      style={{ backgroundColor: p.team?.color ?? '#059669' }}
                    >
                      {p.team?.short_code ?? 'TEAM'}
                    </Link>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-amber-300">
                      {formatAuctionAmount(p.price, settings.currency_label)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Sidebar: Quick Result Check + Top Buys */}
        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase text-amber-300">
              Check Player Result
            </h2>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search Name or Sr No (e.g. 15)..."
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-2 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {quickSearch.trim() !== '' && (
              <div className="space-y-2 pt-1">
                {quickLookupMatches.length === 0 ? (
                  <p className="text-xs text-slate-400">No player found.</p>
                ) : (
                  quickLookupMatches.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          #{p.sr_no} {p.full_name}
                        </p>
                        <p className="text-[11px] text-slate-400">{p.playing_role}</p>
                      </div>
                      <span className="text-xs font-bold shrink-0">
                        {p.auction_status === 'sold' ? (
                          <span className="text-emerald-300">
                            {p.team?.short_code} •{' '}
                            {formatAuctionAmount(p.price, settings.currency_label)}
                          </span>
                        ) : p.auction_status === 'unsold' ? (
                          <span className="text-rose-300">UNSOLD</span>
                        ) : (
                          <span className="text-slate-400">Not sold yet</span>
                        )}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase text-white flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-amber-400" />
              <span>Top Buys</span>
            </h2>
            {topBuys.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No sales yet.</p>
            ) : (
              <div className="space-y-2">
                {topBuys.map((p, index) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-xs font-extrabold text-amber-300">
                        {index === 0 ? <Award className="h-4 w-4" /> : `#${index + 1}`}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          #{p.sr_no} {p.full_name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{p.team?.name}</p>
                      </div>
                    </div>
                    <span className="font-display text-base font-extrabold text-amber-300 shrink-0">
                      {formatAuctionAmount(p.price, settings.currency_label)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
