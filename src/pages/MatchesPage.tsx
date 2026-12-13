import { Award, CalendarDays, MapPin, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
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
          // Newest completed matches first
          return b.match_no - a.match_no
        }
        return orderWeight[a.status] - orderWeight[b.status] || a.match_no - b.match_no
      })
  }, [snapshot.fixtures, filter, teamFilter, stageFilter])

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase text-white flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-amber-400" />
            <span>Matches &amp; History</span>
          </h1>
          <p className="text-xs text-slate-400">Tap any match for full scorecard &amp; ball-by-ball.</p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {/* Filter Tabs (Includes Results / History) */}
      <div className="grid grid-cols-4 gap-1.5 sm:inline-flex rounded-2xl border border-slate-800 bg-[#0B1324] p-1.5">
        {(
          [
            ['ALL', 'All'],
            ['live', 'Live'],
            ['scheduled', 'Upcoming'],
            ['history', 'Results / History'],
          ] as [MatchFilter, string][]
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`min-h-[40px] rounded-xl px-1.5 sm:px-3.5 py-1.5 text-[10px] sm:text-xs font-extrabold uppercase transition leading-tight ${
              filter === val
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Team & Stage Filters */}
      <div className="grid grid-cols-2 gap-2.5 sm:max-w-md">
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          aria-label="Filter by team"
          className="min-h-[42px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-xs sm:text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
        >
          <option value="ALL">All Teams</option>
          {snapshot.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as StageFilter)}
          aria-label="Filter by stage"
          className="min-h-[42px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-xs sm:text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
        >
          <option value="ALL">All Stages</option>
          <option value="league">League Stage</option>
          <option value="knockout">Knockouts</option>
        </select>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 rounded-2xl border border-slate-800 bg-[#0B1324] animate-pulse" />
          ))}
        </div>
      ) : filteredFixtures.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-700 bg-[#0B1324]/60 py-14 text-center px-4 space-y-1">
          <Trophy className="mx-auto h-8 w-8 text-slate-600" />
          <p className="font-display text-xl font-bold uppercase text-slate-300">
            {filter === 'history' ? 'No Completed Matches Yet' : 'No Matches Found'}
          </p>
          <p className="text-xs text-slate-500">
            {filter === 'history'
              ? 'Finished matches with full scorecards will stay archived here.'
              : 'Try changing filters or check back after the fixture draw.'}
          </p>
        </div>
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

            return (
              <Link
                key={fixture.id}
                to={`/matches/${fixture.id}`}
                className={`block rounded-2xl border bg-[#0B1324] p-4 transition hover:border-amber-400/50 ${
                  fixture.status === 'live'
                    ? 'border-emerald-400/60 shadow-lg shadow-emerald-500/10'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase text-slate-400 mb-3">
                  <span>
                    Match #{fixture.match_no} • {fixture.stage.replace('_', ' ')}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      fixture.status === 'live'
                        ? 'bg-rose-500 text-white'
                        : fixture.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                          : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {fixture.status === 'live'
                      ? 'LIVE'
                      : fixture.status === 'scheduled'
                        ? 'UPCOMING'
                        : fixture.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: teamA?.color ?? '#64748B' }}
                      />
                      <span className="font-display text-lg sm:text-xl font-extrabold uppercase text-white truncate">
                        {teamA?.name ?? 'Team A'}
                      </span>
                    </div>
                    <span className="font-display text-lg font-extrabold text-amber-300 shrink-0">
                      {scoreA ?? '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: teamB?.color ?? '#64748B' }}
                      />
                      <span className="font-display text-lg sm:text-xl font-extrabold uppercase text-white truncate">
                        {teamB?.name ?? 'Team B'}
                      </span>
                    </div>
                    <span className="font-display text-lg font-extrabold text-amber-300 shrink-0">
                      {scoreB ?? '—'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    {match?.result_summary ? (
                      <p className="font-bold text-emerald-300">{match.result_summary}</p>
                    ) : (
                      <p className="text-slate-400">
                        {fixture.match_date || 'Date TBA'} {fixture.match_time}
                      </p>
                    )}
                    {potm && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                        <Award className="h-3.5 w-3.5" />
                        POTM: {potm}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    {fixture.match_date && match?.result_summary && (
                      <p>{fixture.match_date}</p>
                    )}
                    {fixture.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-amber-400" />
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
