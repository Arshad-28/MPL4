import { ArrowRight, Award, Calendar, Info, MapPin, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { computeInningsSummary } from '../../lib/cricketEngine'
import { getContrastTextColor, getTeamAccentColor } from '../../lib/themeColors'
import type {
  TournamentBall,
  TournamentFixture,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentSettings,
  TournamentTeam,
} from '../../types/tournament'
import { LiveMiniScorecard } from './LiveMiniScorecard'

interface CrexMatchListCardProps {
  fixture: TournamentFixture
  match?: TournamentMatch | null
  innings: TournamentInnings[]
  balls: TournamentBall[]
  teams: Map<string, TournamentTeam>
  players: TournamentPlayer[]
  playerMap: Map<string, TournamentPlayer>
}

function getTeamScoreDisplay(
  teamId: string,
  match: TournamentMatch | null | undefined,
  inningsList: TournamentInnings[],
  balls: TournamentBall[],
  players: TournamentPlayer[]
) {
  if (!match) return null
  const inn = inningsList.find((i) => i.batting_team_id === teamId && !i.is_super_over)
  if (!inn) return null
  const sum = computeInningsSummary(
    inn,
    balls.filter((b) => b.innings_id === inn.id),
    players,
    match
  )
  return {
    runs: sum.totalRuns,
    wickets: sum.wickets,
    overs: sum.oversDisplay,
    isLiveInnings: inn.innings_no === match.current_innings_no && match.status !== 'completed',
  }
}

export function CrexMatchListCard({
  fixture,
  match,
  innings,
  balls,
  teams,
  players,
  playerMap,
}: CrexMatchListCardProps) {
  const teamA = teams.get(fixture.team_a_id)
  const teamB = teams.get(fixture.team_b_id)
  const scoreA = getTeamScoreDisplay(fixture.team_a_id, match, innings, balls, players)
  const scoreB = getTeamScoreDisplay(fixture.team_b_id, match, innings, balls, players)

  const winnerId = match?.winner_team_id ?? null
  const potm = match?.player_of_match_id
    ? playerMap.get(match.player_of_match_id)?.name ?? null
    : null

  const liveInn =
    fixture.status === 'live' && match
      ? innings.find((i) => i.innings_no === match.current_innings_no && !i.is_super_over) ?? null
      : null
  const liveInnBalls = liveInn ? balls.filter((b) => b.innings_id === liveInn.id) : []
  const liveSummary =
    liveInn && match ? computeInningsSummary(liveInn, liveInnBalls, players, match) : null

  const statusMeta =
    fixture.status === 'live'
      ? { label: 'LIVE', bg: 'var(--live)', color: '#FFFFFF', dot: true }
      : fixture.status === 'completed'
        ? { label: 'RESULT', bg: 'var(--primary-soft)', color: 'var(--primary)', dot: false }
        : fixture.status === 'no_result'
          ? { label: 'NO RESULT', bg: 'var(--surface-2)', color: 'var(--text-muted)', dot: false }
          : { label: 'UPCOMING', bg: 'var(--surface-2)', color: 'var(--text-muted)', dot: false }

  const renderTeamRow = (
    team: TournamentTeam | undefined,
    score: ReturnType<typeof getTeamScoreDisplay>,
    teamId: string
  ) => {
    const accent = getTeamAccentColor(team?.color, team?.slot_number)
    const fg = getContrastTextColor(accent)
    const isWinner = winnerId === teamId
    const isDimmed = Boolean(winnerId && !isWinner)

    return (
      <div
        className={`flex items-center justify-between gap-2.5 ${isDimmed ? 'opacity-65' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg px-1.5 font-display text-xs font-bold uppercase shrink-0"
            style={{ backgroundColor: accent, color: fg }}
          >
            {team?.short_code ?? 'TM'}
          </span>
          <span className="font-semibold text-[15px] text-[var(--text)] truncate">
            {team?.name ?? 'Team'}
          </span>
          {score?.isLiveInnings && (
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--primary)' }}
              aria-label="Currently batting"
            />
          )}
        </div>

        <div className="text-right shrink-0 tabular-nums">
          {score ? (
            <span className="inline-flex items-baseline gap-1.5">
              <strong
                className="font-display text-xl font-bold leading-none"
                style={{ color: isWinner ? 'var(--primary)' : 'var(--text)' }}
              >
                {score.runs}/{score.wickets}
              </strong>
              <span className="text-xs text-[var(--text-muted)]">({score.overs})</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {fixture.status === 'scheduled' ? 'Scheduled' : 'Yet to bat'}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <Link
      to={`/matches/${fixture.id}`}
      className="block ds-card overflow-hidden transition-colors hover:border-[var(--primary)]"
      style={fixture.status === 'live' ? { borderColor: 'var(--live)' } : undefined}
    >
      {/* Top Match Meta Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        <span className="truncate">
          Match #{fixture.match_no} • {fixture.stage.replace('_', ' ')}
          {fixture.venue ? ` • ${fixture.venue}` : ''}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase shrink-0"
          style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
        >
          {statusMeta.dot && <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />}
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {/* Team Rows */}
      <div className="p-4 space-y-2.5">
        {renderTeamRow(teamA, scoreA, fixture.team_a_id)}
        {renderTeamRow(teamB, scoreB, fixture.team_b_id)}

        {/* Live Crease Footer */}
        {fixture.status === 'live' && liveInn && liveSummary && (
          <div className="pt-1.5">
            <LiveMiniScorecard
              striker={
                liveInn.striker_id
                  ? liveSummary.batting.find((b) => b.playerId === liveInn.striker_id) ?? null
                  : null
              }
              nonStriker={
                liveInn.non_striker_id
                  ? liveSummary.batting.find((b) => b.playerId === liveInn.non_striker_id) ?? null
                  : null
              }
              strikerNameFallback={
                liveInn.striker_id ? playerMap.get(liveInn.striker_id)?.name : undefined
              }
              nonStrikerNameFallback={
                liveInn.non_striker_id ? playerMap.get(liveInn.non_striker_id)?.name : undefined
              }
              bowler={
                liveInn.current_bowler_id
                  ? liveSummary.bowling.find((bw) => bw.playerId === liveInn.current_bowler_id) ??
                    null
                  : null
              }
              bowlerNameFallback={
                liveInn.current_bowler_id
                  ? playerMap.get(liveInn.current_bowler_id)?.name
                  : undefined
              }
              recentBalls={liveInnBalls.slice(-6)}
              allBalls={liveInnBalls}
              compact
            />
          </div>
        )}

        {/* Result / Schedule Footer */}
        {(match?.result_summary ||
          potm ||
          fixture.match_date ||
          fixture.match_time ||
          liveInn?.target_runs != null) && (
          <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            {match?.result_summary ? (
              <span className="font-semibold" style={{ color: 'var(--primary)' }}>
                {match.result_summary}
              </span>
            ) : liveInn && liveInn.target_runs !== null && liveSummary ? (
              <span className="font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                Need {Math.max(0, liveInn.target_runs - liveSummary.totalRuns)} runs in{' '}
                {Math.max(0, liveInn.max_overs * 6 - liveSummary.legalBalls)} balls
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">
                {fixture.match_date || 'Date TBA'} {fixture.match_time || ''}
              </span>
            )}

            {potm && (
              <span
                className="inline-flex items-center gap-1 font-semibold shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>POTM: {potm}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  )
}

interface CrexMatchSummaryTabProps {
  fixture: TournamentFixture
  match: TournamentMatch | null
  innings: TournamentInnings[]
  balls: TournamentBall[]
  players: TournamentPlayer[]
  teamMap: Map<string, TournamentTeam>
  settings: TournamentSettings
  onOpenScorecard: () => void
}

export function CrexMatchSummaryTab({
  fixture,
  match,
  innings,
  balls,
  players,
  teamMap,
  settings,
  onOpenScorecard,
}: CrexMatchSummaryTabProps) {
  return (
    <div className="space-y-4">
      {match && innings.length > 0 ? (
        innings.map((inn) => {
          const innBalls = balls.filter((b) => b.innings_id === inn.id)
          const sum = computeInningsSummary(inn, innBalls, players, match)
          const batTeam = teamMap.get(inn.batting_team_id)
          const accent = getTeamAccentColor(batTeam?.color, batTeam?.slot_number)
          const fg = getContrastTextColor(accent)

          const topBatters = [...sum.batting]
            .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
            .slice(0, 3)

          const topBowlers = [...sum.bowling]
            .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
            .slice(0, 3)

          return (
            <section
              key={inn.id}
              className="ds-card overflow-hidden tabular-nums"
              style={{ borderTopWidth: '4px', borderTopColor: accent }}
            >
              {/* Innings Summary Header */}
              <div className="flex items-center justify-between gap-3 bg-[var(--surface-2)] px-4 py-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg px-2 font-display text-xs font-bold uppercase shrink-0"
                    style={{ backgroundColor: accent, color: fg }}
                  >
                    {batTeam?.short_code ?? 'TM'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase" style={{ color: 'var(--accent)' }}>
                      {inn.is_super_over ? 'Super Over' : `Innings ${inn.innings_no}`}
                    </p>
                    <h3 className="font-display text-lg font-bold uppercase text-[var(--text)] truncate">
                      {batTeam?.name ?? 'Team'}
                    </h3>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--text)] leading-none">
                    {sum.totalRuns}/{sum.wickets}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {sum.oversDisplay} ov • RR {sum.runRate}
                  </p>
                </div>
              </div>

              {/* CREX Key Performers Split Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
                {/* Top Batters */}
                <div className="p-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Top Batters
                  </p>
                  {topBatters.length === 0 ? (
                    <p className="ds-small text-[var(--text-muted)]">No batting stats yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {topBatters.map((b) => (
                        <div
                          key={b.playerId}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <Link
                            to={`/players/${b.playerId}`}
                            className="font-semibold text-[var(--text)] hover:text-[var(--primary)] truncate"
                          >
                            {b.name}
                            {!b.isOut ? '*' : ''}
                          </Link>
                          <div className="flex items-center gap-2 shrink-0">
                            {(b.fours > 0 || b.sixes > 0) && (
                              <span className="text-[11px] text-[var(--text-muted)]">
                                {b.fours > 0 ? `${b.fours}×4` : ''}
                                {b.fours > 0 && b.sixes > 0 ? ' ' : ''}
                                {b.sixes > 0 ? `${b.sixes}×6` : ''}
                              </span>
                            )}
                            <span className="font-bold text-[var(--text)]">
                              {b.runs} <span className="text-xs font-normal text-[var(--text-muted)]">({b.balls})</span>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Top Bowlers */}
                <div className="p-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Top Bowlers
                  </p>
                  {topBowlers.length === 0 ? (
                    <p className="ds-small text-[var(--text-muted)]">No bowling stats yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {topBowlers.map((bw) => (
                        <div
                          key={bw.playerId}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <Link
                            to={`/players/${bw.playerId}`}
                            className="font-semibold text-[var(--text)] hover:text-[var(--primary)] truncate"
                          >
                            {bw.name}
                          </Link>
                          <span className="font-bold text-[var(--text)] shrink-0">
                            <span style={{ color: bw.wickets > 0 ? 'var(--primary)' : 'var(--text)' }}>
                              {bw.wickets}/{bw.runsConceded}
                            </span>{' '}
                            <span className="text-xs font-normal text-[var(--text-muted)]">
                              ({bw.oversDisplay} ov)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-[var(--border)] bg-[var(--surface-2)]/50 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>
                  Extras: <strong className="text-[var(--text)]">{sum.extras.total}</strong>
                </span>
                <button
                  type="button"
                  onClick={onOpenScorecard}
                  className="inline-flex items-center gap-1 font-bold uppercase tracking-wider hover:underline"
                  style={{ color: 'var(--primary)' }}
                >
                  <span>Full Scorecard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>
          )
        })
      ) : (
        <section className="ds-card p-6 text-center space-y-1.5">
          <p className="ds-section-title text-[var(--text)]">Match Summary Pending</p>
          <p className="ds-small text-[var(--text-muted)]">
            Key batters, bowlers, and innings summaries will appear here once play starts.
          </p>
        </section>
      )}

      {/* Match Info Card (embedded neatly in Summary) */}
      <section className="ds-card p-4 space-y-3">
        <h3 className="ds-section-title text-[var(--text)] flex items-center gap-2">
          <Info className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          <span>Match Info</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
          <div className="ds-card-raised p-3 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Toss</p>
            <p className="font-semibold text-[var(--text)]">
              {match?.toss_winner_team_id
                ? `${teamMap.get(match.toss_winner_team_id)?.name} opted to ${match.toss_decision} first`
                : 'Toss pending'}
            </p>
          </div>
          <div className="ds-card-raised p-3 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Format</p>
            <p className="font-semibold text-[var(--text)] tabular-nums">
              {match
                ? `${match.overs_per_innings} overs/innings • Max ${match.max_overs_per_bowler} ov/bowler`
                : `${settings.overs_per_innings} overs/innings`}
            </p>
          </div>
          <div className="ds-card-raised p-3 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Schedule</p>
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>
                {fixture.match_date || 'Date TBA'} {fixture.match_time || ''}
              </span>
            </p>
          </div>
          <div className="ds-card-raised p-3 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Venue</p>
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{fixture.venue || 'Kodlipete Main Ground'}</span>
            </p>
          </div>
        </div>
        {match && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1">
            <Shield className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primary)' }} />
            <span>
              Playing XIs: {match.team_a_xi.length} &amp; {match.team_b_xi.length} players named
            </span>
          </div>
        )}
      </section>
    </div>
  )
}
