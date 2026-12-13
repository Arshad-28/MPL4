import { ArrowLeft, Gavel, Radio } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import {
  BallChip,
  LiveEventOverlay,
  SoundToggle,
} from '../components/tournament/LiveEventOverlay'
import { TeamChip } from '../components/ui/DesignSystem'
import { getTeamAccentColor } from '../lib/themeColors'
import { useTournamentData } from '../hooks/useTournamentData'
import { computeInningsSummary, formatRunRate } from '../lib/cricketEngine'

export function MatchProjectorPage() {
  const { fixtureId } = useParams<{ fixtureId: string }>()
  const { snapshot, loading, liveState } = useTournamentData()
  const [soundEnabled, setSoundEnabled] = useState(false)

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
    () => (activeInnings ? snapshot.balls.filter((b) => b.innings_id === activeInnings.id) : []),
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg)] text-[var(--text)] px-4 py-5 sm:px-10 sm:py-8 flex flex-col justify-between gap-6">
      <LiveEventOverlay
        match={match}
        innings={activeInnings}
        balls={innBalls}
        players={snapshot.players}
        teams={snapshot.teams}
        soundEnabled={soundEnabled}
      />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold uppercase tracking-[0.02em] text-[var(--text)]">
            MPL SEASON 4 <span style={{ color: 'var(--accent)' }}>KODLIPETE</span>
          </h1>
          <p className="ds-small font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {fixture ? `Match #${fixture.match_no} • ${fixture.venue}` : 'Live Match Big Screen'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <SoundToggle enabled={soundEnabled} onToggle={() => setSoundEnabled((s) => !s)} />
          <LiveBadge liveState={liveState} compact />
          <Link to={fixture ? `/matches/${fixture.id}` : '/'} className="ds-btn ds-btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            <span>Exit Screen</span>
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-[var(--text-muted)]">
          Loading live scoreboard...
        </div>
      ) : !match || !activeInnings || !summary ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
          <Gavel className="h-14 w-14" style={{ color: 'var(--accent)' }} />
          <h2 className="ds-page-title text-[var(--text)]">Match Waiting to Start</h2>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-6 tabular-nums">
          <div
            className="ds-card p-6 sm:p-10 space-y-5"
            style={{
              borderLeftWidth: '8px',
              borderLeftColor: getTeamAccentColor(batTeam?.color, batTeam?.slot_number),
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamChip
                  code={batTeam?.short_code}
                  color={batTeam?.color}
                  slotNumber={batTeam?.slot_number}
                  solid
                />
                <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase text-[var(--text)]">
                  {batTeam?.name}
                </h2>
                <span className="text-lg font-semibold text-[var(--text-muted)]">
                  vs {bowlTeam?.short_code}
                </span>
              </div>
              <span
                className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase text-white"
                style={{ backgroundColor: 'var(--live)' }}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>{activeInnings.is_super_over ? 'SUPER OVER' : `INNINGS ${activeInnings.innings_no}`}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div className="flex items-baseline gap-4">
                <span className="font-display text-7xl sm:text-9xl font-bold text-[var(--text)] leading-none">
                  {summary.totalRuns}/{summary.wickets}
                </span>
                <span className="font-display text-3xl sm:text-5xl font-bold text-[var(--text-muted)]">
                  ({summary.oversDisplay} / {activeInnings.max_overs} ov)
                </span>
              </div>

              <div className="text-right space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--text)]">
                  CRR: <span style={{ color: 'var(--accent)' }}>{summary.runRate}</span>
                </p>
                {activeInnings.target_runs !== null && (
                  <p className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--primary)' }}>
                    Need {Math.max(0, activeInnings.target_runs - summary.totalRuns)} off{' '}
                    {Math.max(0, activeInnings.max_overs * 6 - summary.legalBalls)} balls (RRR{' '}
                    {formatRunRate(
                      Math.max(0, activeInnings.target_runs - summary.totalRuns),
                      Math.max(1, activeInnings.max_overs * 6 - summary.legalBalls)
                    )}
                    )
                  </p>
                )}
              </div>
            </div>

            {match.result_summary && (
              <div
                className="rounded-2xl border px-5 py-3 text-center"
                style={{
                  borderColor: 'var(--primary)',
                  backgroundColor: 'var(--primary-soft)',
                }}
              >
                <p className="font-display text-3xl font-bold uppercase" style={{ color: 'var(--primary)' }}>
                  {match.result_summary}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="ds-card p-5 space-y-3">
              <p className="ds-small font-bold uppercase tracking-widest text-[var(--text-muted)]">
                Batters at Crease
              </p>
              {striker && (
                <div className="flex items-center justify-between text-2xl font-bold text-[var(--text)]">
                  <span>{striker.name} *</span>
                  <span style={{ color: 'var(--accent)' }}>
                    {striker.runs} ({striker.balls})
                  </span>
                </div>
              )}
              {nonStriker && (
                <div className="flex items-center justify-between text-xl text-[var(--text-muted)]">
                  <span>{nonStriker.name}</span>
                  <span>
                    {nonStriker.runs} ({nonStriker.balls})
                  </span>
                </div>
              )}
            </div>

            <div className="ds-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="ds-small font-bold uppercase tracking-widest text-[var(--text-muted)]">
                  Current Bowler
                </p>
                {bowler && (
                  <p className="text-xl font-bold" style={{ color: 'var(--primary)' }}>
                    {bowler.name} ({bowler.oversDisplay}-{bowler.maidens}-{bowler.runsConceded}-
                    {bowler.wickets})
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {innBalls.slice(-6).map((b) => (
                  <BallChip key={b.id} ball={b} size="lg" />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
