import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Trophy,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice'
import { CrexMatchListCard } from '../components/tournament/CrexMatchSummary'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { LiveEventOverlay, SoundToggle } from '../components/tournament/LiveEventOverlay'
import { LiveMiniScorecard } from '../components/tournament/LiveMiniScorecard'
import { SkeletonCard, TeamChip } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { computeInningsSummary, formatRunRate } from '../lib/cricketEngine'
import { isSupabaseConfigured } from '../lib/supabase'
import { getTeamAccentColor } from '../lib/themeColors'

export function HomePage() {
  const { snapshot, pointsTable, leaderboards, loading, error, liveState, refresh } =
    useTournamentData()
  const [soundEnabled, setSoundEnabled] = useState(false)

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
    const innBalls = inn ? snapshot.balls.filter((b) => b.innings_id === inn.id) : []
    const summary = inn ? computeInningsSummary(inn, innBalls, snapshot.players, match) : null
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
    const firstInn =
      match.current_innings_no > 1
        ? snapshot.innings.find((i) => i.match_id === match.id && i.innings_no === 1) ?? null
        : null
    const firstInnSummary = firstInn
      ? computeInningsSummary(
          firstInn,
          snapshot.balls.filter((b) => b.innings_id === firstInn.id),
          snapshot.players,
          match
        )
      : null

    return {
      fixture: liveFixture,
      match,
      inn,
      summary,
      batTeam,
      bowlTeam,
      firstInnSummary,
      striker,
      nonStriker,
      bowler,
      recentBalls: innBalls.slice(-6),
      allBalls: innBalls,
    }
  }, [liveFixture, snapshot, teamMap])

  const latestCompletedMatch = useMemo(() => {
    if (!latestCompletedFixture) return null
    return snapshot.matches.find((m) => m.fixture_id === latestCompletedFixture.id) ?? null
  }, [latestCompletedFixture, snapshot.matches])

  const orangeCap = leaderboards.mostRuns[0] ?? null
  const purpleCap = leaderboards.mostWickets[0] ?? null
  const mostSixes = leaderboards.mostSixes[0] ?? null
  const bestEcon = leaderboards.bestEconomy[0] ?? null

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <LiveEventOverlay
        match={liveMatchCard?.match ?? null}
        innings={liveMatchCard?.inn ?? null}
        balls={liveMatchCard?.allBalls ?? []}
        players={snapshot.players}
        teams={snapshot.teams}
        soundEnabled={soundEnabled}
      />

      {!isSupabaseConfigured && <SupabaseSetupNotice compact />}

      {/* Clean Single-Row Tournament Live Utility Strip */}
      <section className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="ds-small font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--accent)' }}>
            Official Live Centre
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <SoundToggle enabled={soundEnabled} onToggle={() => setSoundEnabled((s) => !s)} />
          <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
        </div>
      </section>

      {error && (
        <div
          className="ds-card p-4 text-sm font-medium"
          style={{
            borderColor: 'var(--live)',
            backgroundColor: 'var(--live-soft)',
            color: 'var(--live)',
          }}
        >
          {error}
        </div>
      )}

      {/* 1. CREX-STYLE LIVE HERO SCOREBOARD CARD */}
      {loading ? (
        <SkeletonCard className="h-56" />
      ) : liveMatchCard && liveMatchCard.inn && liveMatchCard.summary ? (
        <section
          className="ds-card overflow-hidden"
          style={{
            borderColor: 'var(--primary)',
            borderTopWidth: '4px',
            borderTopColor: getTeamAccentColor(
              liveMatchCard.batTeam?.color,
              liveMatchCard.batTeam?.slot_number
            ),
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white shrink-0"
                style={{ backgroundColor: 'var(--live)' }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                LIVE • #{liveMatchCard.fixture.match_no}
              </span>
              <span className="ds-small text-[var(--text-muted)] truncate">
                {liveMatchCard.fixture.venue || 'Kodlipete Ground'}
              </span>
            </div>
            <Link
              to={`/matches/${liveMatchCard.fixture.id}`}
              className="inline-flex items-center gap-1 ds-small font-bold uppercase shrink-0"
              style={{ color: 'var(--primary)' }}
            >
              <span>Summary</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-4 sm:p-5 space-y-3.5">
            <Link to={`/matches/${liveMatchCard.fixture.id}`} className="block space-y-2.5 group">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <TeamChip
                    code={liveMatchCard.batTeam?.short_code}
                    name={liveMatchCard.batTeam?.name}
                    color={liveMatchCard.batTeam?.color}
                    slotNumber={liveMatchCard.batTeam?.slot_number}
                    solid
                  />
                  <span className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] group-hover:text-[var(--primary)] transition-colors truncate">
                    {liveMatchCard.batTeam?.name ?? 'Batting Team'}
                  </span>
                </div>

                {liveMatchCard.firstInnSummary && (
                  <span className="ds-small font-semibold text-[var(--text-muted)] tabular-nums shrink-0">
                    {liveMatchCard.bowlTeam?.short_code}: {liveMatchCard.firstInnSummary.totalRuns}/
                    {liveMatchCard.firstInnSummary.wickets} ({liveMatchCard.firstInnSummary.oversDisplay})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="ds-score-hero text-[var(--text)]">
                    {liveMatchCard.summary.totalRuns}/{liveMatchCard.summary.wickets}
                  </span>
                  <span className="font-display text-xl font-semibold text-[var(--text-muted)] tabular-nums">
                    {liveMatchCard.summary.oversDisplay}/{liveMatchCard.inn.max_overs}
                  </span>
                </div>

                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] tabular-nums">
                  CRR <strong className="ml-0.5">{liveMatchCard.summary.runRate}</strong>
                </span>
              </div>

              {liveMatchCard.inn.target_runs !== null && (
                <div
                  className="rounded-xl border px-3 py-1.5 text-xs font-bold tabular-nums"
                  style={{
                    borderColor: 'var(--primary)',
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }}
                >
                  Need{' '}
                  {Math.max(0, liveMatchCard.inn.target_runs - liveMatchCard.summary.totalRuns)} runs
                  in{' '}
                  {Math.max(
                    0,
                    liveMatchCard.inn.max_overs * 6 - liveMatchCard.summary.legalBalls
                  )}{' '}
                  balls • RRR{' '}
                  {formatRunRate(
                    Math.max(0, liveMatchCard.inn.target_runs - liveMatchCard.summary.totalRuns),
                    Math.max(
                      1,
                      liveMatchCard.inn.max_overs * 6 - liveMatchCard.summary.legalBalls
                    )
                  )}
                </div>
              )}
            </Link>

            {/* CREX-Style Crease Batters, Partnership, Bowler & Over Strip */}
            <LiveMiniScorecard
              striker={liveMatchCard.striker}
              nonStriker={liveMatchCard.nonStriker}
              strikerNameFallback={
                liveMatchCard.inn.striker_id
                  ? playerMap.get(liveMatchCard.inn.striker_id)?.name
                  : undefined
              }
              nonStrikerNameFallback={
                liveMatchCard.inn.non_striker_id
                  ? playerMap.get(liveMatchCard.inn.non_striker_id)?.name
                  : undefined
              }
              strikerId={liveMatchCard.inn.striker_id}
              nonStrikerId={liveMatchCard.inn.non_striker_id}
              bowler={liveMatchCard.bowler}
              bowlerNameFallback={
                liveMatchCard.inn.current_bowler_id
                  ? playerMap.get(liveMatchCard.inn.current_bowler_id)?.name
                  : undefined
              }
              bowlerId={liveMatchCard.inn.current_bowler_id}
              recentBalls={liveMatchCard.recentBalls}
              allBalls={liveMatchCard.allBalls}
              lastWicket={
                liveMatchCard.summary.fallOfWickets[
                  liveMatchCard.summary.fallOfWickets.length - 1
                ] ?? null
              }
              nextIsFreeHit={liveMatchCard.summary.nextIsFreeHit}
            />
          </div>
        </section>
      ) : (
        <section className="ds-card p-6 text-center space-y-2">
          <Clock className="mx-auto h-9 w-9" style={{ color: 'var(--accent)' }} />
          <h2 className="ds-section-title text-[var(--text)]">No Live Match Right Now</h2>
          <p className="text-base text-[var(--text-muted)]">
            Live ball-by-ball scores will appear here automatically as soon as play starts.
          </p>
        </section>
      )}

      {/* 2 & 3. Next Match & Latest Result (CREX Card Style) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span
              className="ds-section-title inline-flex items-center gap-1.5"
              style={{ color: 'var(--accent)' }}
            >
              <CalendarDays className="h-4 w-4" />
              <span>Next Match</span>
            </span>
            <Link
              to="/matches"
              className="ds-small font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
            >
              All Matches →
            </Link>
          </div>

          {nextFixture ? (
            <CrexMatchListCard
              fixture={nextFixture}
              match={snapshot.matches.find((m) => m.fixture_id === nextFixture.id) ?? null}
              innings={snapshot.innings}
              balls={snapshot.balls}
              teams={teamMap}
              players={snapshot.players}
              playerMap={playerMap}
            />
          ) : (
            <div className="ds-card p-6 text-center ds-small text-[var(--text-muted)]">
              Upcoming fixtures will be announced shortly.
            </div>
          )}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span
              className="ds-section-title inline-flex items-center gap-1.5"
              style={{ color: 'var(--primary)' }}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Latest Result</span>
            </span>
            <Link
              to="/points"
              className="ds-small font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
            >
              Points Table →
            </Link>
          </div>

          {latestCompletedFixture && latestCompletedMatch ? (
            <CrexMatchListCard
              fixture={latestCompletedFixture}
              match={latestCompletedMatch}
              innings={snapshot.innings}
              balls={snapshot.balls}
              teams={teamMap}
              players={snapshot.players}
              playerMap={playerMap}
            />
          ) : (
            <div className="ds-card p-6 text-center ds-small text-[var(--text-muted)]">
              No completed matches yet.
            </div>
          )}
        </section>
      </div>

      {/* 4. Top Performers Horizontal Scroll Row */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
            <BarChart3 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>Top Performers</span>
          </h2>
          <Link
            to="/stats"
            className="ds-small font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
          >
            All Stats →
          </Link>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
          <Link
            to={orangeCap ? `/players/${orangeCap.player.id}` : '/stats'}
            className="ds-card shrink-0 w-[172px] sm:w-[210px] p-3.5 sm:p-4 snap-start space-y-1 hover:border-[var(--accent)]"
            style={{ borderTopWidth: '3px', borderTopColor: 'var(--accent)' }}
          >
            <p className="ds-small font-bold uppercase" style={{ color: 'var(--accent)' }}>
              Orange Cap • Runs
            </p>
            <p className="text-base font-semibold text-[var(--text)] truncate">
              {orangeCap ? orangeCap.player.name : 'No runs yet'}
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-[var(--text)]">
              {orangeCap ? orangeCap.runs : '—'}
            </p>
          </Link>

          <Link
            to={purpleCap ? `/players/${purpleCap.player.id}` : '/stats'}
            className="ds-card shrink-0 w-[172px] sm:w-[210px] p-3.5 sm:p-4 snap-start space-y-1 hover:border-[var(--six)]"
            style={{ borderTopWidth: '3px', borderTopColor: 'var(--six)' }}
          >
            <p className="ds-small font-bold uppercase" style={{ color: 'var(--six)' }}>
              Purple Cap • Wkts
            </p>
            <p className="text-base font-semibold text-[var(--text)] truncate">
              {purpleCap ? purpleCap.player.name : 'No wickets yet'}
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-[var(--text)]">
              {purpleCap ? purpleCap.wickets : '—'}
            </p>
          </Link>

          <Link
            to={mostSixes ? `/players/${mostSixes.player.id}` : '/stats'}
            className="ds-card shrink-0 w-[172px] sm:w-[210px] p-3.5 sm:p-4 snap-start space-y-1"
            style={{ borderTopWidth: '3px', borderTopColor: 'var(--primary)' }}
          >
            <p className="ds-small font-bold uppercase" style={{ color: 'var(--primary)' }}>
              Most Sixes
            </p>
            <p className="text-base font-semibold text-[var(--text)] truncate">
              {mostSixes ? mostSixes.player.name : 'No sixes yet'}
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-[var(--text)]">
              {mostSixes ? mostSixes.sixes : '—'}
            </p>
          </Link>

          <Link
            to={bestEcon ? `/players/${bestEcon.player.id}` : '/stats'}
            className="ds-card shrink-0 w-[172px] sm:w-[210px] p-3.5 sm:p-4 snap-start space-y-1"
            style={{ borderTopWidth: '3px', borderTopColor: 'var(--four)' }}
          >
            <p className="ds-small font-bold uppercase" style={{ color: 'var(--four)' }}>
              Best Economy
            </p>
            <p className="text-base font-semibold text-[var(--text)] truncate">
              {bestEcon ? bestEcon.player.name : 'Min overs pending'}
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-[var(--text)]">
              {bestEcon && bestEcon.economy !== null ? bestEcon.economy.toFixed(2) : '—'}
            </p>
          </Link>
        </div>
      </section>

      {/* Top Teams Standings Snapshot */}
      <Link to="/points" className="block ds-card p-4 space-y-3 hover:border-[var(--primary)]">
        <div className="flex items-center justify-between">
          <span
            className="ds-section-title inline-flex items-center gap-1.5"
            style={{ color: 'var(--accent)' }}
          >
            <Trophy className="h-4 w-4" />
            <span>Top Teams</span>
          </span>
          <span className="ds-small text-[var(--text-muted)]">View Table →</span>
        </div>

        <div className="space-y-2 tabular-nums">
          {pointsTable.slice(0, 4).map((row, idx) => (
            <div
              key={row.team.id}
              className="flex items-center justify-between border-t border-[var(--border)] pt-2 text-base"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="ds-small font-bold text-[var(--text-muted)] w-5">{idx + 1}.</span>
                <TeamChip
                  code={row.team.short_code}
                  name={row.team.name}
                  color={row.team.color}
                  slotNumber={row.team.slot_number}
                />
                <span className="font-semibold text-[var(--text)] truncate">{row.team.name}</span>
              </div>
              <span className="ds-small font-bold text-[var(--text)] shrink-0">
                {row.points} pts ({row.nrr >= 0 ? `+${row.nrr.toFixed(2)}` : row.nrr.toFixed(2)})
              </span>
            </div>
          ))}
        </div>
      </Link>
    </div>
  )
}
