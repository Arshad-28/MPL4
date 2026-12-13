import { Award, CalendarDays, MapPin, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { LiveMiniScorecard } from '../components/tournament/LiveMiniScorecard'
import { EmptyState, SkeletonCard, TeamChip } from '../components/ui/DesignSystem'
import { getTeamAccentColor } from '../lib/themeColors'
import { useTournamentData } from '../hooks/useTournamentData'
import { computeInningsSummary } from '../lib/cricketEngine'
import type { FixtureStatus } from '../types/tournament'

type MatchFilter = 'ALL' | 'live' | 'scheduled' | 'history'
type StageFilter = 'ALL' | 'league' | 'knockout'

export function MatchesPage() {
  const { snapshot, loading, error, liveState, refresh } = useTournamentData()
  const [filter, setFilter] = useState<MatchFilter>('ALL')
  const [teamFilter, setTeamFilter] = useState<string>('ALL')
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL')

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  )

  const filteredFixtures = useMemo(() => {
    const orderWeight: Record<FixtureStatus, number> = {
      live: 0,
      scheduled: 1,
      completed: 2,
      no_result: 3,
    }
    return [...snapshot.fixtures]
      .filter((f) => {
        if (filter === 'history') {
          if (f.status !== 'completed' && f.status !== 'no_result') return false
        } else if (filter !== 'ALL' && f.status !== filter) {
          return false
        }
        if (teamFilter !== 'ALL' && f.team_a_id !== teamFilter && f.team_b_id !== teamFilter) {
          return false
        }
        if (stageFilter === 'league' && f.stage !== 'league') return false
        if (stageFilter === 'knockout' && f.stage === 'league') return false
        return true
      })
      .sort((a, b) => {
        if (filter === 'history') {
          return b.match_no - a.match_no
        }
        return orderWeight[a.status] - orderWeight[b.status] || a.match_no - b.match_no
      })
  }, [snapshot.fixtures, filter, teamFilter, stageFilter])

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="ds-page-title text-[var(--text)] flex items-center gap-2">
            <CalendarDays className="h-6 w-6" style={{ color: 'var(--accent)' }} />
            <span>Matches &amp; History</span>
          </h1>
          <p className="ds-small text-[var(--text-muted)]">
            Tap any match for full scorecard &amp; ball-by-ball.
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {/* Segmented Control: Live | Upcoming | Results | All */}
      <div className="ds-segmented grid grid-cols-4 gap-1 sm:inline-grid">
        {(
          [
            ['live', 'Live'],
            ['scheduled', 'Upcoming'],
            ['history', 'Results'],
            ['ALL', 'All'],
          ] as [MatchFilter, string][]
        ).map(([val, label]) => {
          const active = filter === val
          return (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className="min-h-[48px] rounded-[var(--radius-control)] px-1 sm:px-4 text-[11px] sm:text-sm font-semibold uppercase tracking-normal sm:tracking-wide whitespace-nowrap transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Stage Filter Chips (Horizontal scroll) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['ALL', 'All Stages'],
            ['league', 'League Stage'],
            ['knockout', 'Knockouts'],
          ] as [StageFilter, string][]
        ).map(([val, label]) => {
          const active = stageFilter === val
          return (
            <button
              key={val}
              type="button"
              onClick={() => setStageFilter(val)}
              className="min-h-[40px] shrink-0 rounded-full border px-3.5 ds-small font-semibold transition-colors"
              style={
                active
                  ? {
                      borderColor: 'var(--primary)',
                      backgroundColor: 'var(--primary-soft)',
                      color: 'var(--primary)',
                    }
                  : {
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Team Filter Chips (Horizontal scroll) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTeamFilter('ALL')}
          className="min-h-[40px] shrink-0 rounded-full border px-3.5 ds-small font-semibold transition-colors"
          style={
            teamFilter === 'ALL'
              ? {
                  borderColor: 'var(--primary)',
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--primary)',
                }
              : {
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--text-muted)',
                }
          }
        >
          All Teams
        </button>
        {snapshot.teams.map((t) => {
          const active = teamFilter === t.id
          const accent = getTeamAccentColor(t.color, t.slot_number)
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTeamFilter(t.id)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 ds-small font-semibold transition-colors"
              style={
                active
                  ? {
                      borderColor: accent,
                      backgroundColor: 'var(--surface-2)',
                      color: 'var(--text)',
                    }
                  : {
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: accent }}
              />
              <span>{t.short_code}</span>
            </button>
          )
        })}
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
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <SkeletonCard key={n} className="h-36" />
          ))}
        </div>
      ) : filteredFixtures.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title={filter === 'history' ? 'No Completed Matches Yet' : 'No Matches Found'}
          description={
            filter === 'history'
              ? 'Finished matches with full scorecards will stay archived here.'
              : 'Try changing filters or check back after the fixture draw.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredFixtures.map((fixture) => {
            const teamA = teamMap.get(fixture.team_a_id)
            const teamB = teamMap.get(fixture.team_b_id)
            const match = snapshot.matches.find((m) => m.fixture_id === fixture.id)
            const matchInnings = match
              ? snapshot.innings.filter((i) => i.match_id === match.id && !i.is_super_over)
              : []

            const getTeamScoreText = (teamId: string) => {
              if (!match) return null
              const inn = matchInnings.find((i) => i.batting_team_id === teamId)
              if (!inn) return null
              const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
              const sum = computeInningsSummary(inn, innBalls, snapshot.players, match)
              return `${sum.totalRuns}/${sum.wickets} (${sum.oversDisplay})`
            }

            const scoreA = getTeamScoreText(fixture.team_a_id)
            const scoreB = getTeamScoreText(fixture.team_b_id)
            const potm = match?.player_of_match_id
              ? playerMap.get(match.player_of_match_id)?.name ?? null
              : null

            const liveInn =
              fixture.status === 'live' && match
                ? matchInnings.find((i) => i.innings_no === match.current_innings_no) ?? null
                : null
            const liveInnBalls = liveInn
              ? snapshot.balls.filter((b) => b.innings_id === liveInn.id)
              : []
            const liveSum =
              liveInn && match
                ? computeInningsSummary(liveInn, liveInnBalls, snapshot.players, match)
                : null

            return (
              <Link
                key={fixture.id}
                to={`/matches/${fixture.id}`}
                className="block ds-card p-4 transition-colors hover:border-[var(--primary)]"
                style={
                  fixture.status === 'live' ? { borderColor: 'var(--live)' } : undefined
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2 ds-small font-semibold uppercase text-[var(--text-muted)] mb-3">
                  <span>
                    Match #{fixture.match_no} • {fixture.stage.replace('_', ' ')}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                    style={
                      fixture.status === 'live'
                        ? { backgroundColor: 'var(--live)', color: '#FFFFFF' }
                        : fixture.status === 'completed'
                          ? {
                              backgroundColor: 'var(--primary-soft)',
                              color: 'var(--primary)',
                            }
                          : {
                              backgroundColor: 'var(--surface-2)',
                              color: 'var(--text-muted)',
                            }
                    }
                  >
                    {fixture.status === 'live'
                      ? 'LIVE'
                      : fixture.status === 'scheduled'
                        ? 'UPCOMING'
                        : fixture.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <TeamChip
                        code={teamA?.short_code}
                        color={teamA?.color}
                        slotNumber={teamA?.slot_number}
                        solid
                      />
                      <span className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] truncate">
                        {teamA?.name ?? 'Team A'}
                      </span>
                    </div>
                    <span className="font-display text-xl font-bold text-[var(--text)] shrink-0">
                      {scoreA ?? '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <TeamChip
                        code={teamB?.short_code}
                        color={teamB?.color}
                        slotNumber={teamB?.slot_number}
                        solid
                      />
                      <span className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] truncate">
                        {teamB?.name ?? 'Team B'}
                      </span>
                    </div>
                    <span className="font-display text-xl font-bold text-[var(--text)] shrink-0">
                      {scoreB ?? '—'}
                    </span>
                  </div>
                </div>

                {liveInn && liveSum && (
                  <div className="mt-3">
                    <LiveMiniScorecard
                      compact
                      striker={
                        liveInn.striker_id
                          ? liveSum.batting.find((b) => b.playerId === liveInn.striker_id) ?? null
                          : null
                      }
                      nonStriker={
                        liveInn.non_striker_id
                          ? liveSum.batting.find((b) => b.playerId === liveInn.non_striker_id) ??
                            null
                          : null
                      }
                      strikerNameFallback={
                        liveInn.striker_id ? playerMap.get(liveInn.striker_id)?.name : undefined
                      }
                      nonStrikerNameFallback={
                        liveInn.non_striker_id
                          ? playerMap.get(liveInn.non_striker_id)?.name
                          : undefined
                      }
                      bowler={
                        liveInn.current_bowler_id
                          ? liveSum.bowling.find((bw) => bw.playerId === liveInn.current_bowler_id) ??
                            null
                          : null
                      }
                      bowlerNameFallback={
                        liveInn.current_bowler_id
                          ? playerMap.get(liveInn.current_bowler_id)?.name
                          : undefined
                      }
                      recentBalls={liveInnBalls.slice(-6)}
                      nextIsFreeHit={liveSum.nextIsFreeHit}
                    />
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 ds-small">
                  <div className="space-y-0.5">
                    {match?.result_summary ? (
                      <p className="font-semibold" style={{ color: 'var(--primary)' }}>
                        {match.result_summary}
                      </p>
                    ) : (
                      <p className="text-[var(--text-muted)]">
                        {fixture.match_date || 'Date TBA'} {fixture.match_time}
                      </p>
                    )}
                    {potm && (
                      <p
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Award className="h-3.5 w-3.5" />
                        POTM: {potm}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-[var(--text-muted)]">
                    {fixture.match_date && match?.result_summary && <p>{fixture.match_date}</p>}
                    {fixture.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                        {fixture.venue}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
