import { ArrowRight, Shield, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { EmptyState, SkeletonCard } from '../components/ui/DesignSystem'
import { getContrastTextColor, getTeamAccentColor } from '../lib/themeColors'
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
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="ds-page-title text-[var(--text)] flex items-center gap-2">
            <Shield className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">Teams</span>
          </h1>
          <p className="ds-small text-[var(--text-muted)] truncate">
            Tap a team for squad &amp; styles
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
      </div>

      {error && (
        <div
          className="ds-card p-4 ds-small"
          style={{
            borderColor: 'var(--live)',
            backgroundColor: 'var(--live-soft)',
            color: 'var(--live)',
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <SkeletonCard key={n} className="h-56" />
          ))}
        </div>
      ) : snapshot.teams.length === 0 ? (
        <EmptyState
          icon={Shield}
          title="No Teams Loaded Yet"
          description="Teams will appear as soon as the tournament database is initialized."
        />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {snapshot.teams.map((team) => {
            const count = squadCounts.get(team.id) ?? 0
            const st = standingsMap.get(team.id)
            const accent = getTeamAccentColor(team.color, team.slot_number)
            const contrastFg = getContrastTextColor(accent)

            return (
              <Link
                key={team.id}
                to={`/teams/${team.id}`}
                className="group overflow-hidden ds-card flex flex-col justify-between hover:border-[var(--primary)]"
                style={{ borderTopWidth: '4px', borderTopColor: accent }}
              >
                <div>
                  {team.banner_url ? (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--surface-2)]">
                      <img
                        src={team.banner_url}
                        alt={team.name}
                        loading="lazy"
                        className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div
                      className="h-24 w-full flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${accent}26 0%, var(--surface-2) 100%)`,
                      }}
                    >
                      <span
                        className="inline-flex h-12 min-w-[56px] items-center justify-center rounded-2xl px-3 font-display text-2xl font-bold"
                        style={{ backgroundColor: accent, color: contrastFg }}
                      >
                        {team.short_code}
                      </span>
                    </div>
                  )}

                  <div className="p-3 sm:p-4 space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] group-hover:text-[var(--primary)] truncate">
                        {team.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--text)] tabular-nums shrink-0">
                        <Users className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                        {count}
                      </span>
                    </div>
                    <div className="ds-small text-[var(--text-muted)] space-y-0.5 border-t border-[var(--border)] pt-2">
                      <p className="truncate">
                        Owner: <span className="text-[var(--text)] font-medium">{team.owner_name || 'TBA'}</span>
                      </p>
                      <p className="truncate">
                        Captain:{' '}
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                          {team.captain_name || 'TBA'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-3 sm:px-4 pb-3 pt-2 border-t border-[var(--border)] flex items-center justify-between ds-small text-[var(--text-muted)] tabular-nums">
                  <span>{st ? `${st.won}W • ${st.lost}L • ${st.points} pts` : '0 matches'}</span>
                  <ArrowRight className="h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
