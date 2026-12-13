import {
  ArrowRight,
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Trophy,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice'
import { useTournamentData } from '../hooks/useTournamentData'
import {
  computeInningsSummary,
  formatBallShortLabel,
  formatRunRate,
} from '../lib/cricketEngine'
import { isSupabaseConfigured } from '../lib/supabase'

export function HomePage() {
  const { snapshot, pointsTable, leaderboards, loading, error, liveState, refresh } =
    useTournamentData()

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  )

  const liveFixture = useMemo(
    () => snapshot.fixtures.find((f) => f.status === 'live') ?? null,
    [snapshot.fixtures]
  )
  const nextFixture = useMemo(
    () => snapshot.fixtures.find((f) => f.status === 'scheduled') ?? null,
    [snapshot.fixtures]
  )
  const latestCompletedFixture = useMemo(() => {
    const done = snapshot.fixtures.filter(
      (f) => f.status === 'completed' || f.status === 'no_result'
    )
    return done[done.length - 1] ?? null
  }, [snapshot.fixtures])

  const liveMatchCard = useMemo(() => {
    if (!liveFixture) return null
    const match = snapshot.matches.find((m) => m.fixture_id === liveFixture.id)
    if (!match) return null
    const inn =
      snapshot.innings.find(
        (i) => i.match_id === match.id && i.innings_no === match.current_innings_no
      ) ?? null
    const innBalls = inn
      ? snapshot.balls.filter((b) => b.innings_id === inn.id)
      : []
    const summary = inn
      ? computeInningsSummary(inn, innBalls, snapshot.players, match)
      : null
    const batTeam = inn ? teamMap.get(inn.batting_team_id) : teamMap.get(liveFixture.team_a_id)
    const bowlTeam = inn ? teamMap.get(inn.bowling_team_id) : teamMap.get(liveFixture.team_b_id)
    const striker = inn?.striker_id
      ? summary?.batting.find((b) => b.playerId === inn.striker_id) ?? null
      : null
    const nonStriker = inn?.non_striker_id
      ? summary?.batting.find((b) => b.playerId === inn.non_striker_id) ?? null
      : null
    const bowler = inn?.current_bowler_id
      ? summary?.bowling.find((b) => b.playerId === inn.current_bowler_id) ?? null
      : null

    return {
      fixture: liveFixture,
      match,
      inn,
      summary,
      batTeam,
      bowlTeam,
      striker,
      nonStriker,
      bowler,
      recentBalls: innBalls.slice(-8),
    }
  }, [liveFixture, snapshot, teamMap])

  const latestCompletedMatch = useMemo(() => {
    if (!latestCompletedFixture) return null
    return snapshot.matches.find((m) => m.fixture_id === latestCompletedFixture.id) ?? null
  }, [latestCompletedFixture, snapshot.matches])

  const orangeCap = leaderboards.mostRuns[0] ?? null
  const purpleCap = leaderboards.mostWickets[0] ?? null

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 space-y-5">
      {!isSupabaseConfigured && <SupabaseSetupNotice compact />}

      {/* Tournament Title Strip */}
      <section className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-[#0F1B36] via-[#0B1324] to-[#080D1A] p-4 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
              Official Live Tournament
            </p>
            <h1 className="font-display text-xl min-[380px]:text-2xl sm:text-4xl font-extrabold uppercase text-white leading-tight">
              {snapshot.settings.tournament_name || 'MPL SEASON 4 – KODLIPETE'}
            </h1>
          </div>
          <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs sm:text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* LIVE MATCH CARD */}
      {loading ? (
        <div className="h-52 rounded-3xl border border-slate-800 bg-[#0B1324] animate-pulse" />
      ) : liveMatchCard && liveMatchCard.inn && liveMatchCard.summary ? (
        <section className="overflow-hidden rounded-3xl border-2 border-emerald-400/50 bg-gradient-to-br from-[#10203F] via-[#0B1324] to-[#080D1A] shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3 sm:px-6 bg-slate-950/50">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                LIVE • Match #{liveMatchCard.fixture.match_no}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {liveMatchCard.fixture.venue}
              </span>
            </div>
            <Link
              to={`/matches/${liveMatchCard.fixture.id}`}
              className="inline-flex items-center gap-1 text-xs font-extrabold uppercase text-amber-300 hover:underline"
            >
              <span>Full Scorecard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <Link to={`/matches/${liveMatchCard.fixture.id}`} className="block p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ backgroundColor: liveMatchCard.batTeam?.color ?? '#F5B700' }}
                  />
                  <span className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white">
                    {liveMatchCard.batTeam?.name ?? 'Batting Team'}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    vs {liveMatchCard.bowlTeam?.short_code}
                  </span>
                </div>

                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-display text-5xl sm:text-6xl font-extrabold text-amber-300 leading-none">
                    {liveMatchCard.summary.totalRuns}/{liveMatchCard.summary.wickets}
                  </span>
                  <span className="font-display text-xl sm:text-2xl font-bold text-slate-200">
                    ({liveMatchCard.summary.oversDisplay} / {liveMatchCard.inn.max_overs} ov)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-1.5 font-bold text-slate-200">
                  CRR: <strong className="text-amber-300">{liveMatchCard.summary.runRate}</strong>
                </span>
                {liveMatchCard.inn.target_runs !== null && (
                  <span className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 font-bold text-emerald-200">
                    Need{' '}
                    <strong>
                      {Math.max(0, liveMatchCard.inn.target_runs - liveMatchCard.summary.totalRuns)}
                    </strong>{' '}
                    off{' '}
                    <strong>
                      {Math.max(
                        0,
                        liveMatchCard.inn.max_overs * 6 - liveMatchCard.summary.legalBalls
                      )}
                    </strong>{' '}
                    balls (RRR{' '}
                    {formatRunRate(
                      Math.max(0, liveMatchCard.inn.target_runs - liveMatchCard.summary.totalRuns),
                      Math.max(
                        1,
                        liveMatchCard.inn.max_overs * 6 - liveMatchCard.summary.legalBalls
                      )
                    )}
                    )
                  </span>
                )}
              </div>
            </div>

            {/* Batters at crease + Current Bowler */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80 text-xs sm:text-sm">
              <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-3 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  At The Crease
                </p>
                {liveMatchCard.striker ? (
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{liveMatchCard.striker.name} *</span>
                    <span className="text-amber-300">
                      {liveMatchCard.striker.runs} ({liveMatchCard.striker.balls})
                    </span>
                  </div>
                ) : (
                  <p className="text-slate-500">Selecting batter...</p>
                )}
                {liveMatchCard.nonStriker && (
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{liveMatchCard.nonStriker.name}</span>
                    <span>
                      {liveMatchCard.nonStriker.runs} ({liveMatchCard.nonStriker.balls})
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-3 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Bowler &amp; Recent Balls
                </p>
                {liveMatchCard.bowler ? (
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{liveMatchCard.bowler.name}</span>
                    <span className="text-emerald-300">
                      {liveMatchCard.bowler.oversDisplay}-{liveMatchCard.bowler.maidens}-
                      {liveMatchCard.bowler.runsConceded}-{liveMatchCard.bowler.wickets}
                    </span>
                  </div>
                ) : (
                  <p className="text-slate-500">Selecting bowler...</p>
                )}

                {liveMatchCard.recentBalls.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {liveMatchCard.recentBalls.map((b) => (
                      <span
                        key={b.id}
                        className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 text-[10px] font-extrabold ${
                          b.is_wicket
                            ? 'bg-rose-500 text-white'
                            : b.runs_bat === 6
                              ? 'bg-amber-400 text-slate-950'
                              : b.runs_bat === 4
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {formatBallShortLabel(b)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Link>
        </section>
      ) : (
        <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-6 text-center space-y-2">
          <Clock className="mx-auto h-9 w-9 text-amber-400" />
          <h2 className="font-display text-2xl font-extrabold uppercase text-white">
            No Live Match Right Now
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Live ball-by-ball scores will appear here automatically as soon as play starts.
          </p>
        </section>
      )}

      {/* Next Match & Latest Result */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Next Match */}
        <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <CalendarDays className="h-4 w-4" />
              <span>Next Match</span>
            </span>
            <Link to="/matches" className="text-xs font-bold text-slate-400 hover:text-amber-300">
              All Matches →
            </Link>
          </div>

          {nextFixture ? (
            <Link
              to={`/matches/${nextFixture.id}`}
              className="block rounded-xl border border-slate-800 bg-[#080E1B] p-3.5 hover:border-amber-400/40 transition"
            >
              <p className="text-[11px] font-bold uppercase text-slate-400">
                Match #{nextFixture.match_no} • {nextFixture.stage.replace('_', ' ')}
              </p>
              <p className="mt-1 font-display text-xl font-extrabold uppercase text-white">
                {teamMap.get(nextFixture.team_a_id)?.name ?? 'Team A'}{' '}
                <span className="text-amber-400">vs</span>{' '}
                {teamMap.get(nextFixture.team_b_id)?.name ?? 'Team B'}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                {(nextFixture.match_date || nextFixture.match_time) && (
                  <span>
                    {nextFixture.match_date} {nextFixture.match_time}
                  </span>
                )}
                {nextFixture.venue && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-amber-400" />
                    {nextFixture.venue}
                  </span>
                )}
              </p>
            </Link>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">
              Upcoming fixtures will be announced shortly.
            </p>
          )}
        </section>

        {/* Latest Result */}
        <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Latest Result</span>
            </span>
            <Link to="/points" className="text-xs font-bold text-slate-400 hover:text-amber-300">
              Points Table →
            </Link>
          </div>

          {latestCompletedFixture && latestCompletedMatch ? (
            <Link
              to={`/matches/${latestCompletedFixture.id}`}
              className="block rounded-xl border border-slate-800 bg-[#080E1B] p-3.5 hover:border-emerald-400/40 transition space-y-1.5"
            >
              <p className="text-[11px] font-bold uppercase text-slate-400">
                Match #{latestCompletedFixture.match_no}
              </p>
              <p className="font-display text-lg font-extrabold uppercase text-white">
                {teamMap.get(latestCompletedFixture.team_a_id)?.short_code} vs{' '}
                {teamMap.get(latestCompletedFixture.team_b_id)?.short_code}
              </p>
              <p className="text-sm font-bold text-emerald-300">
                {latestCompletedMatch.result_summary || 'Match completed'}
              </p>
              {latestCompletedMatch.player_of_match_id && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                  <Award className="h-3.5 w-3.5" />
                  POTM: {playerMap.get(latestCompletedMatch.player_of_match_id)?.name}
                </p>
              )}
            </Link>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">No completed matches yet.</p>
          )}
        </section>
      </div>

      {/* Quick Snapshot: Top Standings + Orange/Purple Cap */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/points"
          className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 hover:border-amber-400/40 transition space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Trophy className="h-4 w-4" />
              <span>Top Teams</span>
            </span>
            <span className="text-xs text-slate-400">View Table →</span>
          </div>
          {pointsTable.slice(0, 3).map((row, idx) => (
            <div
              key={row.team.id}
              className="flex items-center justify-between text-xs border-t border-slate-800/70 pt-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-slate-400 w-4">{idx + 1}.</span>
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: row.team.color }}
                />
                <span className="font-bold text-white truncate">{row.team.name}</span>
              </div>
              <span className="font-bold text-amber-300 shrink-0">
                {row.points} pts ({row.nrr >= 0 ? `+${row.nrr.toFixed(2)}` : row.nrr.toFixed(2)})
              </span>
            </div>
          ))}
        </Link>

        <Link
          to="/stats"
          className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 hover:border-amber-400/40 transition space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <BarChart3 className="h-4 w-4" />
              <span>Tournament Leaders</span>
            </span>
            <span className="text-xs text-slate-400">All Stats →</span>
          </div>

          <div className="rounded-xl bg-[#080E1B] border border-slate-800 p-2.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase text-amber-400">Orange Cap • Runs</p>
              <p className="text-sm font-bold text-white">
                {orangeCap ? orangeCap.player.name : 'No runs yet'}
              </p>
            </div>
            <span className="font-display text-2xl font-extrabold text-amber-300">
              {orangeCap ? orangeCap.runs : '—'}
            </span>
          </div>

          <div className="rounded-xl bg-[#080E1B] border border-slate-800 p-2.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase text-purple-300">
                Purple Cap • Wickets
              </p>
              <p className="text-sm font-bold text-white">
                {purpleCap ? purpleCap.player.name : 'No wickets yet'}
              </p>
            </div>
            <span className="font-display text-2xl font-extrabold text-purple-300">
              {purpleCap ? purpleCap.wickets : '—'}
            </span>
          </div>
        </Link>
      </div>
    </div>
  )
}
