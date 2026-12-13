import {
  ArrowLeft,
  Award,
  Check,
  Monitor,
  Share2,
  Shield,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import {
  BallChip,
  LiveEventOverlay,
  SoundToggle,
} from '../components/tournament/LiveEventOverlay'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { useTournamentData } from '../hooks/useTournamentData'
import { computeInningsSummary } from '../lib/cricketEngine'

type MatchTab = 'scorecard' | 'overs' | 'xi'

export function MatchCentrePage() {
  const { fixtureId } = useParams<{ fixtureId: string }>()
  const { snapshot, loading, liveState, refresh } = useTournamentData()
  const [tab, setTab] = useState<MatchTab>('scorecard')
  const [copied, setCopied] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)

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
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="h-60 rounded-3xl bg-[#0B1324] animate-pulse border border-slate-800" />
      </div>
    )
  }

  if (!fixture) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center space-y-4">
        <p className="text-lg font-bold text-slate-300">Match not found.</p>
        <Link
          to="/matches"
          className="inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase text-slate-950"
        >
          Back to Matches
        </Link>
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

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 space-y-5">
      <LiveEventOverlay
        match={match}
        innings={activeLiveInn}
        balls={activeLiveBalls}
        players={snapshot.players}
        teams={snapshot.teams}
        soundEnabled={soundEnabled}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/matches"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 hover:border-amber-400/50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Matches</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <SoundToggle enabled={soundEnabled} onToggle={() => setSoundEnabled((s) => !s)} />
          <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
          <Link
            to={`/matches/${fixture.id}/projector`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 hover:border-amber-400/50"
          >
            <Monitor className="h-3.5 w-3.5 text-amber-400" />
            <span>Big Screen</span>
          </Link>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold uppercase text-slate-950"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Share'}</span>
          </button>
        </div>
      </div>

      {/* Match Banner */}
      <section className="rounded-3xl border border-amber-400/30 bg-gradient-to-br from-[#0F1B36] via-[#0B1324] to-[#080D1A] p-5 space-y-3 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase text-slate-400">
          <span>
            Match #{fixture.match_no} • {fixture.stage.replace('_', ' ')} • {fixture.venue}
          </span>
          <span>
            {fixture.match_date} {fixture.match_time}
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase text-white">
          <span style={{ color: teamA?.color }}>{teamA?.name ?? 'Team A'}</span>{' '}
          <span className="text-slate-500 text-xl">vs</span>{' '}
          <span style={{ color: teamB?.color }}>{teamB?.name ?? 'Team B'}</span>
        </h1>

        {match?.toss_winner_team_id && (
          <p className="text-xs text-slate-300">
            Toss:{' '}
            <strong className="text-amber-300">
              {teamMap.get(match.toss_winner_team_id)?.name}
            </strong>{' '}
            elected to <strong>{match.toss_decision}</strong> first ({match.overs_per_innings}{' '}
            overs/innings)
          </p>
        )}

        {match?.result_summary && (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-emerald-300">{match.result_summary}</span>
            {match.player_of_match_id && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Award className="h-4 w-4" />
                POTM: {playerMap.get(match.player_of_match_id)?.name}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1.5 sm:inline-flex rounded-2xl border border-slate-800 bg-[#0B1324] p-1.5">
        {(
          [
            ['scorecard', 'Scorecard'],
            ['overs', 'Overs & Balls'],
            ['xi', 'Playing XIs'],
          ] as [MatchTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-extrabold uppercase transition ${
              tab === k ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!match || matchInnings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1324] p-10 text-center text-sm text-slate-400">
          Match play has not started yet. Check back once the toss is completed.
        </div>
      ) : tab === 'scorecard' ? (
        <div className="space-y-5">
          {matchInnings.map((inn) => {
            const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
            const summary = computeInningsSummary(inn, innBalls, snapshot.players, match)
            const batTeam = teamMap.get(inn.batting_team_id)

            return (
              <section
                key={inn.id}
                className="rounded-3xl border border-slate-800 bg-[#0B1324] overflow-hidden shadow-xl"
                style={{ borderTopWidth: '4px', borderTopColor: batTeam?.color ?? '#F5B700' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 bg-slate-950/70 border-b border-slate-800">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-amber-300">
                      {inn.is_super_over ? 'Super Over' : `Innings ${inn.innings_no}`}
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white">
                      {batTeam?.name ?? 'Batting Team'}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300">
                      {summary.totalRuns}/{summary.wickets}
                    </p>
                    <p className="text-xs text-slate-400">
                      ({summary.oversDisplay} ov • RR {summary.runRate})
                    </p>
                  </div>
                </div>

                {/* Batting Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-950/50 text-[11px] uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="px-3.5 py-2.5">Batter</th>
                        <th className="px-2 py-2.5 text-right">R</th>
                        <th className="px-2 py-2.5 text-right">B</th>
                        <th className="px-2 py-2.5 text-right">4s</th>
                        <th className="px-2 py-2.5 text-right">6s</th>
                        <th className="px-3.5 py-2.5 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {summary.batting.map((b) => (
                        <tr key={b.playerId} className="hover:bg-slate-900/40">
                          <td className="px-3.5 py-2.5">
                            <Link
                              to={`/players/${b.playerId}`}
                              className="font-bold text-white hover:text-amber-300"
                            >
                              {b.name}
                              {b.atCrease && !b.isOut ? ' *' : ''}
                            </Link>
                            <p className="text-[11px] text-slate-400">{b.dismissalText}</p>
                          </td>
                          <td className="px-2 py-2.5 text-right font-extrabold text-amber-300">
                            {b.runs}
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-300">{b.balls}</td>
                          <td className="px-2 py-2.5 text-right text-slate-400">{b.fours}</td>
                          <td className="px-2 py-2.5 text-right text-slate-400">{b.sixes}</td>
                          <td className="px-3.5 py-2.5 text-right text-slate-300">
                            {b.strikeRate.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Extras & Total */}
                <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <span>
                    Extras: <strong className="text-white">{summary.extras.total}</strong> (wd{' '}
                    {summary.extras.wides}, nb {summary.extras.noballs}, b {summary.extras.byes},
                    lb {summary.extras.legbyes})
                  </span>
                  <span className="font-bold text-amber-300">
                    Total: {summary.totalRuns}/{summary.wickets} ({summary.oversDisplay} ov)
                  </span>
                </div>

                {/* Fall of Wickets */}
                {summary.fallOfWickets.length > 0 && (
                  <div className="px-4 py-2.5 border-t border-slate-800/70 text-xs text-slate-400">
                    <span className="font-bold text-slate-300 mr-1.5">Fall of Wickets:</span>
                    {summary.fallOfWickets
                      .map((f) => `${f.score}-${f.wicketNo} (${f.outPlayerName}, ${f.overs})`)
                      .join(', ')}
                  </div>
                )}

                {/* Bowling Table */}
                <div className="overflow-x-auto border-t border-slate-800">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-950/60 text-[11px] uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="px-3.5 py-2.5">Bowler</th>
                        <th className="px-2 py-2.5 text-right">O</th>
                        <th className="px-2 py-2.5 text-right">M</th>
                        <th className="px-2 py-2.5 text-right">R</th>
                        <th className="px-2 py-2.5 text-right">W</th>
                        <th className="px-3.5 py-2.5 text-right">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {summary.bowling.map((bw) => (
                        <tr key={bw.playerId} className="hover:bg-slate-900/40">
                          <td className="px-3.5 py-2.5 font-bold text-white">
                            <Link to={`/players/${bw.playerId}`} className="hover:text-amber-300">
                              {bw.name}
                            </Link>
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-300">
                            {bw.oversDisplay}
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-400">{bw.maidens}</td>
                          <td className="px-2 py-2.5 text-right text-slate-300">
                            {bw.runsConceded}
                          </td>
                          <td className="px-2 py-2.5 text-right font-extrabold text-emerald-300">
                            {bw.wickets}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-slate-300">
                            {bw.economy.toFixed(2)}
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
      ) : tab === 'overs' ? (
        <div className="space-y-4">
          {matchInnings.map((inn) => {
            const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
            const summary = computeInningsSummary(inn, innBalls, snapshot.players, match)
            const batTeam = teamMap.get(inn.batting_team_id)

            return (
              <section
                key={inn.id}
                className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 space-y-3"
              >
                <h2 className="font-display text-xl font-extrabold uppercase text-amber-300">
                  {batTeam?.name} – Over-by-Over
                </h2>
                {summary.oversBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-500">No balls bowled yet.</p>
                ) : (
                  <div className="space-y-2">
                    {summary.oversBreakdown.map((ov) => (
                      <div
                        key={ov.overNo}
                        className="rounded-2xl border border-slate-800 bg-[#080E1B] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">
                            Over {ov.overNo + 1} • {ov.bowlerName}
                          </span>
                          <span className="font-extrabold text-amber-300">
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
                                className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-800 px-1.5 text-xs font-extrabold text-slate-200"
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
                  <div className="pt-3 border-t border-slate-800 space-y-1.5 max-h-72 overflow-y-auto">
                    <p className="text-xs font-bold uppercase text-slate-400">Ball Commentary</p>
                    {[...innBalls].reverse().map((b) => (
                      <p key={b.id} className="text-xs text-slate-300">
                        <span className="font-mono font-bold text-amber-300 mr-1.5">
                          {b.over_no}.{b.ball_in_over}
                        </span>
                        {b.commentary || `${playerMap.get(b.bowler_id)?.name} to ${playerMap.get(b.batsman_id)?.name}`}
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
              className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 space-y-3"
              style={{ borderTopWidth: '4px', borderTopColor: team?.color ?? '#F5B700' }}
            >
              <h2 className="font-display text-xl font-extrabold uppercase text-white flex items-center gap-2">
                <Shield className="h-4 w-4 text-amber-400" />
                <span>{team?.name ?? 'Team'} Playing XI</span>
              </h2>
              <div className="space-y-1.5">
                {xiIds.map((pid, i) => {
                  const p = playerMap.get(pid)
                  if (!p) return null
                  return (
                    <Link
                      key={pid}
                      to={`/players/${pid}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3 py-2 text-xs hover:border-amber-400/40"
                    >
                      <span className="font-bold text-white truncate">
                        {i + 1}. {p.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <PlayerTagBadges tags={p.tags} compact />
                        <span className="text-slate-400">{p.role}</span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
