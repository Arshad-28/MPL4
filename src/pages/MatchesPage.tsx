import { CalendarDays, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CrexMatchListCard } from '../components/tournament/CrexMatchSummary'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { EmptyState, SkeletonCard } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { getTeamAccentColor } from '../lib/themeColors'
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
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="ds-page-title text-[var(--text)] flex items-center gap-2">
            <CalendarDays className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">Matches</span>
          </h1>
          <p className="ds-small text-[var(--text-muted)] truncate">
            Tap any match for summary &amp; scorecard
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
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
              className="min-h-[44px] rounded-[var(--radius-control)] px-1 sm:px-4 text-xs sm:text-sm font-semibold uppercase tracking-normal sm:tracking-wide whitespace-nowrap transition-colors"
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

      {/* Single Clean Filter Chip Strip (Stage + Team Chips) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            ['ALL', 'All'],
            ['league', 'League'],
            ['knockout', 'Knockouts'],
          ] as [StageFilter, string][]
        ).map(([val, label]) => {
          const active = stageFilter === val
          return (
            <button
              key={val}
              type="button"
              onClick={() => setStageFilter(val)}
              className="min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors"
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

        <span className="h-5 w-px bg-[var(--border)] mx-0.5 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setTeamFilter('ALL')}
          className="min-h-[36px] shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors"
          style={
            teamFilter === 'ALL'
              ? {
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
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
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors"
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
                className="h-2 w-2 rounded-full shrink-0"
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
            const match = snapshot.matches.find((m) => m.fixture_id === fixture.id) ?? null
            return (
              <CrexMatchListCard
                key={fixture.id}
                fixture={fixture}
                match={match}
                innings={
                  match ? snapshot.innings.filter((i) => i.match_id === match.id) : []
                }
                balls={snapshot.balls}
                teams={teamMap}
                players={snapshot.players}
                playerMap={playerMap}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
