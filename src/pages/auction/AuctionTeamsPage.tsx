import { ArrowRight, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AuctionSubNav } from '../../components/auction/AuctionSubNav'
import { useLiveAuction } from '../../hooks/useLiveAuction'
import { formatAuctionAmount } from '../../lib/formatters'

export function AuctionTeamsPage() {
  const { teamSummaries, settings, loading, error, liveState, refresh } = useLiveAuction()

  const { configuredTeams, openSlots } = useMemo(() => {
    const configured = teamSummaries.filter(
      (s) =>
        s.team.banner_url ||
        s.team.owner_name ||
        s.team.captain_name ||
        s.team.icon_player
    )
    const open = teamSummaries.filter(
      (s) =>
        !s.team.banner_url &&
        !s.team.owner_name &&
        !s.team.captain_name &&
        !s.team.icon_player
    )
    return { configuredTeams: configured, openSlots: open }
  }, [teamSummaries])

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 min-[480px]:px-5 sm:px-6 space-y-6">
      <AuctionSubNav liveState={liveState} onRefresh={refresh} loading={loading} />

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
          Franchise Teams
        </h1>
        <p className="text-sm text-slate-400">
          Tap any team to inspect its squad and shareable link.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-slate-900/70 animate-pulse border border-slate-800"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {configuredTeams.map((summary) => {
              const { team } = summary
              return (
                <Link
                  key={team.id}
                  to={`/auction/team/${team.id}`}
                  className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1324] flex flex-col justify-between transition hover:border-amber-400/50 shadow-lg"
                  style={{ borderTopWidth: '5px', borderTopColor: team.color }}
                >
                  <div>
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

                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-2xl font-extrabold uppercase text-white group-hover:text-amber-300 transition-colors truncate">
                          {team.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 border border-slate-700 px-2.5 py-0.5 text-xs font-bold text-slate-200 shrink-0">
                          <Users className="h-3.5 w-3.5 text-amber-400" />
                          {summary.playersBought}
                        </span>
                      </div>

                      <div className="text-xs text-slate-300 space-y-1 border-t border-slate-800/80 pt-2">
                        <p className="truncate">
                          <span className="text-slate-500">Owner:</span>{' '}
                          <span className="font-semibold text-white">
                            {team.owner_name || 'TBA'}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="text-slate-500">Captain:</span>{' '}
                          <span className="font-semibold text-amber-300">
                            {team.captain_name || 'TBA'}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="text-slate-500">Icon:</span>{' '}
                          <span className="font-semibold text-emerald-300">
                            {team.icon_player || 'TBA'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-slate-800 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Spent</span>
                      <span className="font-bold text-amber-300">
                        {formatAuctionAmount(summary.totalSpent, settings.currency_label)}
                      </span>
                    </div>
                    {summary.remainingPurse !== null && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Purse Left</span>
                        <span
                          className={`font-extrabold ${
                            summary.remainingPurse < 0 ? 'text-rose-400' : 'text-emerald-300'
                          }`}
                        >
                          {formatAuctionAmount(summary.remainingPurse, settings.currency_label)}
                        </span>
                      </div>
                    )}
                    <div className="pt-1 flex justify-end">
                      <span className="inline-flex items-center gap-1 font-bold uppercase text-slate-300 group-hover:text-amber-300">
                        <span>Squad</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>

          {openSlots.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324]/70 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Remaining Team Slots ({openSlots.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {openSlots.map(({ team, playersBought }) => (
                  <Link
                    key={team.id}
                    to={`/auction/team/${team.id}`}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 flex items-center justify-between hover:border-slate-600 transition"
                    style={{ borderLeftWidth: '4px', borderLeftColor: team.color }}
                  >
                    <span className="font-display text-base font-bold uppercase text-slate-300">
                      {team.name}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {playersBought > 0 ? `${playersBought} bought` : 'TBA'}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
