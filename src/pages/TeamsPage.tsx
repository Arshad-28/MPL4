import { ArrowRight, Shield, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { useTournamentData } from '../hooks/useTournamentData'

export function TeamsPage() {
  const { snapshot, pointsTable, loading, error, liveState, refresh } = useTournamentData()

  const squadCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of snapshot.players) {
      counts.set(p.team_id, (counts.get(p.team_id) ?? 0) + 1)
    }
    return counts
  }, [snapshot.players])

  const standingsMap = useMemo(
    () => new Map(pointsTable.map((r) => [r.team.id, r])),
    [pointsTable]
  )

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase text-white flex items-center gap-2">
            <Shield className="h-6 w-6 text-amber-400" />
            <span>Tournament Teams</span>
          </h1>
          <p className="text-xs text-slate-400">Tap any team for squad, styles, and match results.</p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-2xl border border-slate-800 bg-[#0B1324] animate-pulse" />
          ))}
        </div>
      ) : snapshot.teams.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-700 bg-[#0B1324]/60 py-14 text-center px-4">
          <p className="font-display text-xl font-bold uppercase text-slate-300">
            No Teams Loaded Yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Teams will appear as soon as the tournament database is initialized.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {snapshot.teams.map((team) => {
            const count = squadCounts.get(team.id) ?? 0
            const st = standingsMap.get(team.id)
            return (
              <Link
                key={team.id}
                to={`/teams/${team.id}`}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1324] flex flex-col justify-between transition hover:border-amber-400/50 shadow-lg"
                style={{ borderTopWidth: '5px', borderTopColor: team.color }}
              >
                <div>
                  {team.banner_url ? (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
                      <img
                        src={team.banner_url}
                        alt={team.name}
                        loading="lazy"
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div
                      className="h-20 w-full flex items-center justify-center font-display text-3xl font-extrabold text-white/90"
                      style={{
                        background: `linear-gradient(135deg, ${team.color}55 0%, #080E1B 100%)`,
                      }}
                    >
                      {team.short_code}
                    </div>
                  )}

                  <div className="p-3 sm:p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase text-white group-hover:text-amber-300 truncate">
                        {team.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-200 shrink-0">
                        <Users className="h-3 w-3 text-amber-400" />
                        {count}
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-300 space-y-0.5 border-t border-slate-800/80 pt-1.5">
                      <p className="truncate">
                        <span className="text-slate-500">Owner:</span> {team.owner_name || 'TBA'}
                      </p>
                      <p className="truncate">
                        <span className="text-slate-500">Captain:</span>{' '}
                        <span className="text-amber-300 font-semibold">
                          {team.captain_name || 'TBA'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-3 sm:px-4 pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {st ? `${st.won}W • ${st.lost}L • ${st.points} pts` : '0 matches'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
