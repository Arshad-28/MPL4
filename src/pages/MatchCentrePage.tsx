import {
  ArrowLeft,
  Award,
  Check,
  Image as ImageIcon,
  Monitor,
  Share2,
  Shield,
  Trophy,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AutoBannerModal } from '../components/tournament/AutoBannerModal'
import { CrexMatchSummaryTab } from '../components/tournament/CrexMatchSummary'
import { LiveBadge } from '../components/tournament/LiveBadge'
import {
  BallChip,
  LiveEventOverlay,
  SoundToggle,
} from '../components/tournament/LiveEventOverlay'
import { LiveMiniScorecard } from '../components/tournament/LiveMiniScorecard'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { EmptyState, SkeletonCard, TeamChip } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { updateDocumentOgMeta } from '../lib/bannerConfig'
import type { BannerKind } from '../lib/bannerGenerator'
import { computeInningsSummary, formatRunRate } from '../lib/cricketEngine'
import { getTeamAccentColor } from '../lib/themeColors'

type MatchTab = 'summary' | 'scorecard' | 'commentary' | 'squads'

export function MatchCentrePage() {
  const { fixtureId } = useParams<{ fixtureId: string }>()
  const { snapshot, loading, liveState, refresh } = useTournamentData()
  const [tab, setTab] = useState<MatchTab>('summary')
  const [copied, setCopied] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [bannerState, setBannerState] = useState<{
    kind: BannerKind
    playerId?: string | null
  } | null>(null)

  const fixture = useMemo(
    () => snapshot.fixtures.find((f) => f.id === fixtureId) ?? null,
    [snapshot.fixtures, fixtureId]
  )
  const match = useMemo(
    () => (fixture ? snapshot.matches.find((m) => m.fixture_id === fixture.id) ?? null : null),
    [fixture, snapshot.matches]
  )
  const matchInnings = useMemo(
    () =>
      match
        ? snapshot.innings
            .filter((i) => i.match_id === match.id)
            .sort((a, b) => a.innings_no - b.innings_no)
        : [],
    [match, snapshot.innings]
  )

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  )

  useEffect(() => {
    if (!fixture) return
    const tA = teamMap.get(fixture.team_a_id)?.name ?? 'Team A'
    const tB = teamMap.get(fixture.team_b_id)?.name ?? 'Team B'
    updateDocumentOgMeta({
      title: `Match #${fixture.match_no}: ${tA} vs ${tB} | MPL SEASON 4`,
      description:
        match?.result_summary ||
        `Follow live scores, full scorecard, and ball-by-ball updates for ${tA} vs ${tB}.`,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
    })
  }, [fixture, match, teamMap])

  async function handleShare() {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: 'MPL Season 4 Live Match', url })
        return
      }
    } catch {
      // Fallback
    }
    await navigator.clipboard.writeText(url).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 space-y-4">
        <SkeletonCard className="h-44" />
        <SkeletonCard className="h-64" />
      </div>
    )
  }

  if (!fixture) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          icon={Trophy}
          title="Match not found"
          action={
            <Link to="/matches" className="ds-btn ds-btn-primary">
              Back to Matches
            </Link>
          }
        />
      </div>
    )
  }

  const teamA = teamMap.get(fixture.team_a_id)
  const teamB = teamMap.get(fixture.team_b_id)
  const activeLiveInn = match
    ? matchInnings.find((i) => i.innings_no === match.current_innings_no) ??
      matchInnings[matchInnings.length - 1] ??
      null
    : null
  const activeLiveBalls = activeLiveInn
    ? snapshot.balls.filter((b) => b.innings_id === activeLiveInn.id)
    : []
  const activeSummary =
    match && activeLiveInn
      ? computeInningsSummary(activeLiveInn, activeLiveBalls, snapshot.players, match)
      : null

  const teamInningsSummary = (teamId: string) => {
    if (!match) return null
    const inn = matchInnings.find((i) => i.batting_team_id === teamId && !i.is_super_over)
    if (!inn) return null
    const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
    return computeInningsSummary(inn, innBalls, snapshot.players, match)
  }

  const scoreSumA = teamInningsSummary(fixture.team_a_id)
  const scoreSumB = teamInningsSummary(fixture.team_b_id)

  return (
    <div className="mx-auto max-w-5xl px-4 py-3.5 sm:px-6 sm:py-6 space-y-3.5">
      <LiveEventOverlay
        match={match}
        innings={activeLiveInn}
        balls={activeLiveBalls}
        players={snapshot.players}
        teams={snapshot.teams}
        soundEnabled={soundEnabled}
      />

      {/* Clean Single-Row Top Action Bar (Fits 360px cleanly!) */}
      <div className="flex items-center justify-between gap-2">
        <Link to="/matches" className="ds-btn ds-btn-secondary shrink-0">
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Matches</span>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <SoundToggle enabled={soundEnabled} onToggle={() => setSoundEnabled((s) => !s)} />
          <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
          <Link
            to={`/matches/${fixture.id}/projector`}
            aria-label="Big Screen Mode"
            title="Big Screen Mode"
            className="ds-icon-btn ds-btn-secondary"
          >
            <Monitor className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden md:inline">Big Screen</span>
          </Link>
          {match && (fixture.status === 'completed' || fixture.status === 'live') && (
            <button
              type="button"
              onClick={() => setBannerState({ kind: 'result' })}
              aria-label="Share Match Banner"
              title="Share Match Banner"
              className="ds-icon-btn ds-btn-secondary"
            >
              <ImageIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="hidden md:inline">Banner</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share Match Link"
            title="Share Match Link"
            className="ds-icon-btn ds-btn-primary"
          >
            {copied ? <Check className="h-4 w-4 shrink-0" /> : <Share2 className="h-4 w-4 shrink-0" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
          </button>
        </div>
      </div>

      {/* CREX Sticky Match Header */}
      <section className="sticky top-[64px] z-20 ds-card p-3.5 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 ds-small font-semibold uppercase text-[var(--text-muted)]">
          <span className="truncate">
            Match #{fixture.match_no} • {fixture.stage.replace('_', ' ')}
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase shrink-0"
            style={
              fixture.status === 'live'
                ? { backgroundColor: 'var(--live)', color: '#FFFFFF' }
                : fixture.status === 'completed'
                  ? { backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }
                  : { backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }
            }
          >
            {fixture.status === 'live'
              ? 'LIVE'
              : fixture.status === 'scheduled'
                ? 'UPCOMING'
                : fixture.status.replace('_', ' ')}
          </span>
        </div>

        {/* Clean Two-Team Score Rows (CREX Style) */}
        <div className="space-y-1.5 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamChip
                code={teamA?.short_code}
                name={teamA?.name}
                color={teamA?.color}
                slotNumber={teamA?.slot_number}
                solid
              />
              <span className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] truncate">
                {teamA?.name ?? 'Team A'}
              </span>
            </div>
            {scoreSumA ? (
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span className="font-display text-2xl sm:text-3xl font-bold text-[var(--text)] leading-none">
                  {scoreSumA.totalRuns}/{scoreSumA.wickets}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({scoreSumA.oversDisplay})
                </span>
              </div>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Yet to bat</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamChip
                code={teamB?.short_code}
                name={teamB?.name}
                color={teamB?.color}
                slotNumber={teamB?.slot_number}
                solid
              />
              <span className="font-display text-lg sm:text-xl font-bold uppercase text-[var(--text)] truncate">
                {teamB?.name ?? 'Team B'}
              </span>
            </div>
            {scoreSumB ? (
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span className="font-display text-2xl sm:text-3xl font-bold text-[var(--text)] leading-none">
                  {scoreSumB.totalRuns}/{scoreSumB.wickets}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({scoreSumB.oversDisplay})
                </span>
              </div>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Yet to bat</span>
            )}
          </div>
        </div>

        {fixture.status === 'live' && activeSummary && activeLiveInn && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-xs font-semibold tabular-nums">
            <span className="text-[var(--text-muted)]">
              CRR <strong className="text-[var(--text)]">{activeSummary.runRate}</strong>
            </span>
            {activeLiveInn.target_runs !== null && (
              <span style={{ color: 'var(--primary)' }}>
                Need {Math.max(0, activeLiveInn.target_runs - activeSummary.totalRuns)} off{' '}
                {Math.max(0, activeLiveInn.max_overs * 6 - activeSummary.legalBalls)}b • RRR{' '}
                {formatRunRate(
                  Math.max(0, activeLiveInn.target_runs - activeSummary.totalRuns),
                  Math.max(1, activeLiveInn.max_overs * 6 - activeSummary.legalBalls)
                )}
              </span>
            )}
          </div>
        )}

        {match?.result_summary && (
          <div
            className="rounded-[var(--radius-control)] border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ds-small font-semibold"
            style={{
              borderColor: 'var(--primary)',
              backgroundColor: 'var(--primary-soft)',
              color: 'var(--primary)',
            }}
          >
            <span>{match.result_summary}</span>
            {match.player_of_match_id && (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                <Award className="h-4 w-4 shrink-0" />
                POTM: {playerMap.get(match.player_of_match_id)?.name}
              </span>
            )}
          </div>
        )}
      </section>

      {fixture.status === 'live' && activeLiveInn && activeSummary && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--live)' }}
            >
              ● On The Crease Now
            </span>
            <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
              {teamMap.get(activeLiveInn.batting_team_id)?.short_code} Batting
            </span>
          </div>
          <LiveMiniScorecard
            striker={
              activeLiveInn.striker_id
                ? activeSummary.batting.find((b) => b.playerId === activeLiveInn.striker_id) ??
                  null
                : null
            }
            nonStriker={
              activeLiveInn.non_striker_id
                ? activeSummary.batting.find(
                    (b) => b.playerId === activeLiveInn.non_striker_id
                  ) ?? null
                : null
            }
            strikerNameFallback={
              activeLiveInn.striker_id ? playerMap.get(activeLiveInn.striker_id)?.name : undefined
            }
            nonStrikerNameFallback={
              activeLiveInn.non_striker_id
                ? playerMap.get(activeLiveInn.non_striker_id)?.name
                : undefined
            }
            strikerId={activeLiveInn.striker_id}
            nonStrikerId={activeLiveInn.non_striker_id}
            bowler={
              activeLiveInn.current_bowler_id
                ? activeSummary.bowling.find(
                    (bw) => bw.playerId === activeLiveInn.current_bowler_id
                  ) ?? null
                : null
            }
            bowlerNameFallback={
              activeLiveInn.current_bowler_id
                ? playerMap.get(activeLiveInn.current_bowler_id)?.name
                : undefined
            }
            bowlerId={activeLiveInn.current_bowler_id}
            recentBalls={activeLiveBalls.slice(-6)}
            allBalls={activeLiveBalls}
            lastWicket={
              activeSummary.fallOfWickets[activeSummary.fallOfWickets.length - 1] ?? null
            }
            nextIsFreeHit={activeSummary.nextIsFreeHit}
          />
        </section>
      )}

      {/* Tabs: Summary | Scorecard | Overs | Squads */}
      <div className="ds-segmented grid grid-cols-4 gap-1 sm:inline-grid">
        {(
          [
            ['summary', 'Summary'],
            ['scorecard', 'Scorecard'],
            ['commentary', 'Overs'],
            ['squads', 'Squads'],
          ] as [MatchTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className="min-h-[44px] rounded-[var(--radius-control)] px-1 sm:px-4 text-xs sm:text-sm font-semibold uppercase tracking-normal sm:tracking-wide whitespace-nowrap transition-colors"
            style={
              tab === k
                ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'summary' ? (
        <CrexMatchSummaryTab
          fixture={fixture}
          match={match}
          innings={matchInnings}
          balls={snapshot.balls}
          players={snapshot.players}
          teamMap={teamMap}
          settings={snapshot.settings}
          onOpenScorecard={() => setTab('scorecard')}
        />
      ) : !match || matchInnings.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Match Play Has Not Started Yet"
          description="Check back once the toss is completed and play begins."
        />
      ) : tab === 'scorecard' ? (
        <div className="space-y-4">
          {matchInnings.map((inn) => {
            const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
            const summary = computeInningsSummary(inn, innBalls, snapshot.players, match)
            const batTeam = teamMap.get(inn.batting_team_id)
            const accent = getTeamAccentColor(batTeam?.color, batTeam?.slot_number)

            return (
              <section
                key={inn.id}
                className="ds-card overflow-hidden"
                style={{ borderTopWidth: '4px', borderTopColor: accent }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 bg-[var(--surface-2)] border-b border-[var(--border)]">
                  <div>
                    <p className="ds-small font-bold uppercase" style={{ color: 'var(--accent)' }}>
                      {inn.is_super_over ? 'Super Over' : `Innings ${inn.innings_no}`}
                    </p>
                    <h2 className="ds-section-title text-[var(--text)]">
                      {batTeam?.name ?? 'Batting Team'}
                    </h2>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-display text-3xl font-bold text-[var(--text)]">
                      {summary.totalRuns}/{summary.wickets}
                    </p>
                    <p className="ds-small text-[var(--text-muted)]">
                      ({summary.oversDisplay} ov • RR {summary.runRate})
                    </p>
                  </div>
                </div>

                {/* Batting Table (Sticky first column, scroll inside card only) */}
                <div className="ds-table-wrap">
                  <table className="w-full text-left ds-small tabular-nums">
                    <thead className="bg-[var(--surface-2)] text-[11px] font-bold uppercase text-[var(--text-muted)] border-b border-[var(--border)]">
                      <tr>
                        <th className="ds-sticky-col bg-[var(--surface-2)] px-3.5 py-2.5 min-w-[140px]">
                          Batter
                        </th>
                        <th className="px-2.5 py-2.5 text-right">R</th>
                        <th className="px-2.5 py-2.5 text-right">B</th>
                        <th className="px-2.5 py-2.5 text-right">4s</th>
                        <th className="px-2.5 py-2.5 text-right">6s</th>
                        <th className="px-3 py-2.5 text-right">SR</th>
                        <th className="px-2 py-2.5 text-right w-10" aria-label="Share batting banner" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {summary.batting.map((b) => (
                        <tr key={b.playerId}>
                          <td className="ds-sticky-col px-3.5 py-2.5">
                            <Link
                              to={`/players/${b.playerId}`}
                              className="font-semibold text-[var(--text)] hover:text-[var(--primary)]"
                            >
                              {b.name}
                              {b.atCrease && !b.isOut ? ' *' : ''}
                            </Link>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {b.dismissalText}
                            </p>
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-bold text-[var(--text)]">
                            {b.runs}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {b.balls}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {b.fours}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {b.sixes}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                            {b.strikeRate.toFixed(1)}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <button
                              type="button"
                              aria-label={`Share batting banner for ${b.name}`}
                              title={`Share ${b.name} batting banner`}
                              onClick={() =>
                                setBannerState({ kind: 'batting', playerId: b.playerId })
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--primary)]"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Extras & Total */}
                <div className="px-4 py-2.5 border-t border-[var(--border)] bg-[var(--surface-2)] flex flex-wrap items-center justify-between gap-2 ds-small text-[var(--text-muted)] tabular-nums">
                  <span>
                    Extras: <strong className="text-[var(--text)]">{summary.extras.total}</strong>{' '}
                    (wd {summary.extras.wides}, nb {summary.extras.noballs}, b {summary.extras.byes}
                    , lb {summary.extras.legbyes})
                  </span>
                  <span className="font-bold text-[var(--text)]">
                    Total: {summary.totalRuns}/{summary.wickets} ({summary.oversDisplay} ov)
                  </span>
                </div>

                {/* Fall of Wickets */}
                {summary.fallOfWickets.length > 0 && (
                  <div className="px-4 py-2.5 border-t border-[var(--border)] ds-small text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)] mr-1.5">Fall of Wickets:</span>
                    {summary.fallOfWickets
                      .map((f) => `${f.score}-${f.wicketNo} (${f.outPlayerName}, ${f.overs})`)
                      .join(', ')}
                  </div>
                )}

                {/* Bowling Table */}
                <div className="ds-table-wrap border-t border-[var(--border)]">
                  <table className="w-full text-left ds-small tabular-nums">
                    <thead className="bg-[var(--surface-2)] text-[11px] font-bold uppercase text-[var(--text-muted)] border-b border-[var(--border)]">
                      <tr>
                        <th className="ds-sticky-col bg-[var(--surface-2)] px-3.5 py-2.5 min-w-[140px]">
                          Bowler
                        </th>
                        <th className="px-2.5 py-2.5 text-right">O</th>
                        <th className="px-2.5 py-2.5 text-right">M</th>
                        <th className="px-2.5 py-2.5 text-right">R</th>
                        <th className="px-2.5 py-2.5 text-right">W</th>
                        <th className="px-3 py-2.5 text-right">Econ</th>
                        <th className="px-2 py-2.5 text-right w-10" aria-label="Share bowling banner" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {summary.bowling.map((bw) => (
                        <tr key={bw.playerId}>
                          <td className="ds-sticky-col px-3.5 py-2.5 font-semibold text-[var(--text)]">
                            <Link to={`/players/${bw.playerId}`} className="hover:text-[var(--primary)]">
                              {bw.name}
                            </Link>
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {bw.oversDisplay}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {bw.maidens}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-[var(--text-muted)]">
                            {bw.runsConceded}
                          </td>
                          <td
                            className="px-2.5 py-2.5 text-right font-bold"
                            style={{ color: 'var(--primary)' }}
                          >
                            {bw.wickets}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                            {bw.economy.toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <button
                              type="button"
                              aria-label={`Share bowling banner for ${bw.name}`}
                              title={`Share ${bw.name} bowling banner`}
                              onClick={() =>
                                setBannerState({ kind: 'bowling', playerId: bw.playerId })
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--primary)]"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </div>
      ) : tab === 'commentary' ? (
        <div className="space-y-4">
          {matchInnings.map((inn) => {
            const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
            const summary = computeInningsSummary(inn, innBalls, snapshot.players, match)
            const batTeam = teamMap.get(inn.batting_team_id)

            return (
              <section key={inn.id} className="ds-card p-4 space-y-3">
                <h2 className="ds-section-title" style={{ color: 'var(--accent)' }}>
                  {batTeam?.name} – Over-by-Over
                </h2>
                {summary.oversBreakdown.length === 0 ? (
                  <p className="ds-small text-[var(--text-muted)]">No balls bowled yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {summary.oversBreakdown.map((ov) => (
                      <div key={ov.overNo} className="ds-card-raised p-3 space-y-2">
                        <div className="flex items-center justify-between ds-small tabular-nums">
                          <span className="font-semibold text-[var(--text)]">
                            Over {ov.overNo + 1} • {ov.bowlerName}
                          </span>
                          <span className="font-bold" style={{ color: 'var(--accent)' }}>
                            {ov.runsInOver} runs {ov.wicketsInOver > 0 ? `• ${ov.wicketsInOver}W` : ''}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {ov.balls.map((b) => {
                            const fullBall = innBalls.find((fb) => fb.id === b.id)
                            if (fullBall) {
                              return <BallChip key={b.id} ball={fullBall} size="sm" />
                            }
                            return (
                              <span
                                key={b.id}
                                className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-bold tabular-nums"
                              >
                                {b.label}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {innBalls.length > 0 && (
                  <div className="pt-3 border-t border-[var(--border)] space-y-2 max-h-80 overflow-y-auto">
                    <p className="ds-small font-bold uppercase text-[var(--text-muted)]">
                      Ball Commentary
                    </p>
                    {[...innBalls].reverse().map((b) => (
                      <p key={b.id} className="ds-small text-[var(--text)]">
                        <span
                          className="font-mono font-bold mr-2 tabular-nums"
                          style={{ color: 'var(--accent)' }}
                        >
                          {b.over_no}.{b.ball_in_over}
                        </span>
                        {b.commentary ||
                          `${playerMap.get(b.bowler_id)?.name} to ${playerMap.get(b.batsman_id)?.name}`}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { team: teamA, xiIds: match.team_a_xi },
            { team: teamB, xiIds: match.team_b_xi },
          ].map(({ team, xiIds }, idx) => (
            <section
              key={team?.id ?? idx}
              className="ds-card p-4 space-y-3"
              style={{
                borderTopWidth: '4px',
                borderTopColor: getTeamAccentColor(team?.color, team?.slot_number),
              }}
            >
              <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
                <Shield className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>{team?.name ?? 'Team'} Playing XI</span>
              </h2>
              <div className="space-y-2">
                {xiIds.map((pid, i) => {
                  const p = playerMap.get(pid)
                  if (!p) return null
                  return (
                    <Link
                      key={pid}
                      to={`/players/${pid}`}
                      className="flex items-center justify-between gap-2 ds-card-raised px-3.5 py-2.5 text-sm hover:border-[var(--primary)]"
                    >
                      <span className="font-semibold text-[var(--text)] truncate">
                        {i + 1}. {p.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <PlayerTagBadges tags={p.tags} compact />
                        <span className="ds-small text-[var(--text-muted)]">{p.role}</span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {bannerState && match && (
        <AutoBannerModal
          tournamentName={snapshot.settings.tournament_name || 'MPL SEASON 4 – KODLIPETE'}
          fixture={fixture}
          match={match}
          innings={matchInnings}
          balls={snapshot.balls}
          teams={snapshot.teams}
          players={snapshot.players}
          initialKind={bannerState.kind}
          initialPlayerId={bannerState.playerId}
          onClose={() => setBannerState(null)}
        />
      )}
    </div>
  )
}
