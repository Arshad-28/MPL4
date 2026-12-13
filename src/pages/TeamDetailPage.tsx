import { ArrowLeft, Crown, Shield, UserCheck, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { EmptyState, SkeletonCard } from '../components/ui/DesignSystem'
import { getContrastTextColor, getTeamAccentColor } from '../lib/themeColors'
import { useTournamentData } from '../hooks/useTournamentData'

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>()
  const { snapshot, pointsTable, loading, liveState, refresh } = useTournamentData()

  const team = useMemo(
    () => snapshot.teams.find((t) => t.id === teamId) ?? null,
    [snapshot.teams, teamId]
  )

  const squad = useMemo(
    () =>
      snapshot.players
        .filter((p) => p.team_id === teamId)
        .sort(
          (a, b) =>
            Number(b.tags.includes('C')) - Number(a.tags.includes('C')) ||
            Number(b.tags.includes('VC')) - Number(a.tags.includes('VC')) ||
            Number(b.tags.includes('WK')) - Number(a.tags.includes('WK')) ||
            Number(b.tags.includes('Owner')) - Number(a.tags.includes('Owner')) ||
            a.name.localeCompare(b.name)
        ),
    [snapshot.players, teamId]
  )

  const teamRow = useMemo(
    () => pointsTable.find((r) => r.team.id === teamId) ?? null,
    [pointsTable, teamId]
  )

  const teamFixtures = useMemo(
    () =>
      snapshot.fixtures.filter(
        (f) => (f.team_a_id === teamId || f.team_b_id === teamId) && f.status !== 'scheduled'
      ),
    [snapshot.fixtures, teamId]
  )

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 space-y-4">
        <SkeletonCard className="h-48" />
        <SkeletonCard className="h-56" />
      </div>
    )
  }

  if (!team) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          icon={Shield}
          title="Team not found"
          action={
            <Link to="/teams" className="ds-btn ds-btn-primary">
              Back to Teams
            </Link>
          }
        />
      </div>
    )
  }

  const accent = getTeamAccentColor(team.color, team.slot_number)
  const contrastFg = getContrastTextColor(accent)

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link to="/teams" className="ds-btn ds-btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          <span>All Teams</span>
        </Link>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
      </div>

      {/* Team Header with subtle team-color gradient */}
      <section
        className="ds-card overflow-hidden"
        style={{
          borderTopWidth: '5px',
          borderTopColor: accent,
          background: `linear-gradient(180deg, ${accent}1A 0%, var(--surface) 45%)`,
        }}
      >
        {team.banner_url && (
          <div className="max-h-[300px] w-full overflow-hidden bg-[var(--surface-2)] border-b border-[var(--border)]">
            <img
              src={team.banner_url}
              alt={team.name}
              className="w-full h-full max-h-[300px] object-contain mx-auto"
            />
          </div>
        )}

        <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span
              className="inline-flex h-16 min-w-[64px] items-center justify-center rounded-2xl px-3 font-display text-2xl font-bold shrink-0"
              style={{ backgroundColor: accent, color: contrastFg }}
            >
              {team.short_code}
            </span>
            <div className="min-w-0">
              <h1 className="ds-page-title text-[var(--text)] truncate">{team.name}</h1>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 ds-small text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  Owner: <strong className="text-[var(--text)]">{team.owner_name || 'TBA'}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Crown className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Captain:{' '}
                  <strong style={{ color: 'var(--accent)' }}>{team.captain_name || 'TBA'}</strong>
                </span>
              </div>
            </div>
          </div>

          {teamRow && (
            <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
              {[
                ['P', teamRow.played],
                ['W', teamRow.won],
                ['Pts', teamRow.points],
                ['NRR', teamRow.nrr >= 0 ? `+${teamRow.nrr.toFixed(2)}` : teamRow.nrr.toFixed(2)],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="ds-card-raised px-3 py-2">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{lbl}</p>
                  <p className="font-display text-xl font-bold text-[var(--text)]">{val}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Squad Grid (Zero mobile numbers exposed!) */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
            <Users className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <span>Squad ({squad.length})</span>
          </h2>
        </div>

        {squad.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Squad coming soon"
            description={`Players for ${team.name} will appear here as soon as the team manager saves them.`}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {squad.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className="flex items-center gap-3.5 ds-card-raised p-3.5 hover:border-[var(--primary)] transition-colors"
              >
                <PlayerAvatar
                  name={p.name}
                  photoUrl={p.photo_url}
                  className="h-16 w-16 rounded-2xl text-xl"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-semibold text-[var(--text)] truncate">
                      {p.name}
                    </h3>
                    <PlayerTagBadges tags={p.tags} compact />
                  </div>
                  <span
                    className="inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--accent)',
                    }}
                  >
                    {p.role}
                  </span>
                  <p className="ds-small text-[var(--text-muted)] truncate">
                    {p.batting_style}
                    {p.bowling_style !== 'None' ? ` • ${p.bowling_style}` : ''}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Team Results */}
      {teamFixtures.length > 0 && (
        <section className="ds-card p-4 sm:p-6 space-y-3">
          <h2 className="ds-section-title text-[var(--text)]">Team Matches &amp; Results</h2>
          <div className="space-y-2">
            {teamFixtures.map((f) => {
              const m = snapshot.matches.find((mm) => mm.fixture_id === f.id)
              const opp = teamMap.get(f.team_a_id === team.id ? f.team_b_id : f.team_a_id)
              return (
                <Link
                  key={f.id}
                  to={`/matches/${f.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 ds-card-raised px-3.5 py-3 ds-small hover:border-[var(--primary)]"
                >
                  <span className="font-semibold text-[var(--text)]">
                    Match #{f.match_no} vs {opp?.name}
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--primary)' }}>
                    {m?.result_summary || f.status.toUpperCase()}
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
