import { ArrowLeft, Gavel, Radio } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { useTournamentData } from '../hooks/useTournamentData'
import {
  computeInningsSummary,
  formatBallShortLabel,
  formatRunRate,
} from '../lib/cricketEngine'

export function MatchProjectorPage() {
  const { fixtureId } = useParams<{ fixtureId: string }>()
  const { snapshot, loading, liveState } = useTournamentData()

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )

  const fixture = useMemo(
    () => snapshot.fixtures.find((f) => f.id === fixtureId) ?? null,
    [snapshot.fixtures, fixtureId]
  )
  const match = useMemo(
    () => (fixture ? snapshot.matches.find((m) => m.fixture_id === fixture.id) ?? null : null),
    [fixture, snapshot.matches]
  )

  const activeInnings = useMemo(() => {
    if (!match) return null
    return (
      snapshot.innings.find(
        (i) => i.match_id === match.id && i.innings_no === match.current_innings_no
      ) ?? null
    )
  }, [match, snapshot.innings])

  const innBalls = useMemo(
    () =>
      activeInnings ? snapshot.balls.filter((b) => b.innings_id === activeInnings.id) : [],
    [activeInnings, snapshot.balls]
  )

  const summary = useMemo(() => {
    if (!match || !activeInnings) return null
    return computeInningsSummary(activeInnings, innBalls, snapshot.players, match)
  }, [match, activeInnings, innBalls, snapshot.players])

  const batTeam = activeInnings ? teamMap.get(activeInnings.batting_team_id) : null
  const bowlTeam = activeInnings ? teamMap.get(activeInnings.bowling_team_id) : null
  const striker = activeInnings?.striker_id
    ? summary?.batting.find((b) => b.playerId === activeInnings.striker_id) ?? null
    : null
  const nonStriker = activeInnings?.non_striker_id
    ? summary?.batting.find((b) => b.playerId === activeInnings.non_striker_id) ?? null
    : null
  const bowler = activeInnings?.current_bowler_id
    ? summary?.bowling.find((b) => b.playerId === activeInnings.current_bowler_id) ?? null
    : null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#060911] text-white px-4 py-5 sm:px-10 sm:py-8 flex flex-col justify-between gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-wider text-white">
            MPL SEASON 4 <span className="text-amber-400">KODLIPETE</span>
          </h1>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            {fixture
              ? `Match #${fixture.match_no} • ${fixture.venue}`
              : 'Live Match Big Screen'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <LiveBadge liveState={liveState} compact />
          <Link
            to={fixture ? `/matches/${fixture.id}` : '/'}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Exit Screen</span>
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-slate-400">
          Loading live scoreboard...
        </div>
      ) : !match || !activeInnings || !summary ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
          <Gavel className="h-14 w-14 text-amber-400" />
          <h2 className="font-display text-4xl font-extrabold uppercase">Match Waiting to Start</h2>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-6">
          {/* Main Scoreboard Banner */}
          <div
            className="rounded-3xl border-2 border-amber-400/45 bg-gradient-to-br from-[#101F3F] via-[#0B1324] to-[#080D1A] p-6 sm:p-10 shadow-2xl space-y-5"
            style={{ borderLeftWidth: '10px', borderLeftColor: batTeam?.color ?? '#F5B700' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-xs font-extrabold uppercase">
                  <Radio className="h-3.5 w-3.5" />
                  {match.status === 'completed'
                    ? 'FINAL'
                    : activeInnings.is_super_over
                      ? 'SUPER OVER'
                      : `INNINGS ${activeInnings.innings_no}`}
                </span>
                <span className="font-display text-2xl sm:text-4xl font-extrabold uppercase text-white">
                  {batTeam?.name} <span className="text-slate-500 text-xl">vs</span> {bowlTeam?.name}
                </span>
              </div>
              <span className="font-display text-xl sm:text-2xl font-bold text-amber-300">
                CRR {summary.runRate}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-5">
              <span className="font-display text-7xl sm:text-9xl font-extrabold text-amber-300 leading-none">
                {summary.totalRuns}/{summary.wickets}
              </span>
              <span className="font-display text-3xl sm:text-5xl font-bold text-slate-200">
                ({summary.oversDisplay} / {activeInnings.max_overs} ov)
              </span>
            </div>

            {activeInnings.target_runs !== null && match.status !== 'completed' && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-5 py-3 font-display text-2xl sm:text-3xl font-extrabold text-emerald-200">
                TARGET {activeInnings.target_runs} • NEED{' '}
                {Math.max(0, activeInnings.target_runs - summary.totalRuns)} RUNS IN{' '}
                {Math.max(0, activeInnings.max_overs * 6 - summary.legalBalls)} BALLS (RRR{' '}
                {formatRunRate(
                  Math.max(0, activeInnings.target_runs - summary.totalRuns),
                  Math.max(1, activeInnings.max_overs * 6 - summary.legalBalls)
                )}
                )
              </div>
            )}

            {match.result_summary && (
              <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/20 px-5 py-3 font-display text-2xl sm:text-4xl font-extrabold text-emerald-300">
                {match.result_summary}
              </div>
            )}
          </div>

          {/* Crease + Bowler + Ball Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Batters</p>
              {striker && (
                <div className="flex items-center justify-between font-display text-2xl font-extrabold text-white">
                  <span>{striker.name} *</span>
                  <span className="text-amber-300">
                    {striker.runs} ({striker.balls})
                  </span>
                </div>
              )}
              {nonStriker && (
                <div className="flex items-center justify-between font-display text-xl font-bold text-slate-300">
                  <span>{nonStriker.name}</span>
                  <span>
                    {nonStriker.runs} ({nonStriker.balls})
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Bowler</p>
              {bowler && (
                <div className="flex items-center justify-between font-display text-2xl font-extrabold text-white">
                  <span>{bowler.name}</span>
                  <span className="text-emerald-300">
                    {bowler.oversDisplay}-{bowler.maidens}-{bowler.runsConceded}-{bowler.wickets}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Recent Balls
              </p>
              <div className="flex flex-wrap gap-2">
                {innBalls.slice(-10).map((b) => (
                  <span
                    key={b.id}
                    className={`inline-flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2 font-display text-lg font-extrabold ${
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
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
