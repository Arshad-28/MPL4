import { ArrowLeft } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { useTournamentData } from '../hooks/useTournamentData'
import { computeInningsSummary } from '../lib/cricketEngine'

export function PlayerProfilePage() {
  const { playerId } = useParams<{ playerId: string }>()
  const { snapshot, leaderboards, loading } = useTournamentData()

  const playerStats = useMemo(
    () => leaderboards.playerStats.find((s) => s.player.id === playerId) ?? null,
    [leaderboards.playerStats, playerId]
  )

  const matchPerformances = useMemo(() => {
    if (!playerStats) return []
    const teamMap = new Map(snapshot.teams.map((t) => [t.id, t]))
    const fixtureMap = new Map(snapshot.fixtures.map((f) => [f.id, f]))
    const list: {
      fixtureId: string
      matchNo: number
      opponentName: string
      battingText: string | null
      bowlingText: string | null
    }[] = []

    for (const m of snapshot.matches) {
      const f = fixtureMap.get(m.fixture_id)
      if (!f) continue
      const matchInnings = snapshot.innings.filter(
        (i) => i.match_id === m.id && !i.is_super_over
      )
      let battingText: string | null = null
      let bowlingText: string | null = null

      for (const inn of matchInnings) {
        const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
        const summary = computeInningsSummary(inn, innBalls, snapshot.players, m)
        const bat = summary.batting.find((b) => b.playerId === playerStats.player.id)
        if (bat) {
          battingText = `${bat.runs}${bat.isOut ? '' : '*'} (${bat.balls}b)`
        }
        const bowl = summary.bowling.find((bw) => bw.playerId === playerStats.player.id)
        if (bowl) {
          bowlingText = `${bowl.wickets}/${bowl.runsConceded} (${bowl.oversDisplay} ov)`
        }
      }

      if (battingText || bowlingText) {
        const oppId =
          f.team_a_id === playerStats.player.team_id ? f.team_b_id : f.team_a_id
        list.push({
          fixtureId: f.id,
          matchNo: f.match_no,
          opponentName: teamMap.get(oppId)?.name ?? 'Opponent',
          battingText,
          bowlingText,
        })
      }
    }

    return list
  }, [playerStats, snapshot])

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-48 rounded-3xl bg-[#0B1324] animate-pulse border border-slate-800" />
      </div>
    )
  }

  if (!playerStats) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center space-y-4">
        <p className="text-lg font-bold text-slate-300">Player profile not found.</p>
        <Link
          to="/teams"
          className="inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase text-slate-950"
        >
          Back to Teams
        </Link>
      </div>
    )
  }

  const { player, team } = playerStats

  return (
    <div className="mx-auto max-w-4xl px-3.5 py-5 sm:px-6 space-y-5">
      <div className="flex items-center justify-between">
        <Link
          to={team ? `/teams/${team.id}` : '/teams'}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{team ? team.name : 'Teams'}</span>
        </Link>
      </div>

      {/* Player Header (Zero mobile numbers!) */}
      <section
        className="rounded-3xl border border-slate-800 bg-[#0B1324] p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row sm:items-center gap-5"
        style={{ borderTopWidth: '6px', borderTopColor: team?.color ?? '#F5B700' }}
      >
        <PlayerAvatar
          name={player.name}
          photoUrl={player.photo_url}
          className="h-24 w-24 rounded-2xl text-3xl"
        />
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
              {player.name}
            </h1>
            <PlayerTagBadges tags={player.tags} />
          </div>
          {team && (
            <Link
              to={`/teams/${team.id}`}
              className="inline-block rounded-lg px-2.5 py-0.5 text-xs font-extrabold uppercase text-white"
              style={{ backgroundColor: team.color }}
            >
              {team.name}
            </Link>
          )}
          <p className="text-xs sm:text-sm text-slate-300">
            <strong className="text-amber-300">{player.role}</strong> • {player.batting_style} bat •{' '}
            {player.bowling_style === 'None' ? 'Does not bowl' : player.bowling_style}
          </p>
        </div>
      </section>

      {/* Batting, Bowling & Fielding Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
          <h2 className="font-display text-xl font-extrabold uppercase text-amber-300">
            Batting Stats
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              ['Matches', playerStats.matchesPlayed],
              ['Innings', playerStats.inningsBatted],
              ['Runs', playerStats.runs],
              ['High Score', `${playerStats.highestScore}${playerStats.highestNotOut ? '*' : ''}`],
              ['Average', playerStats.battingAvg !== null ? playerStats.battingAvg.toFixed(2) : '—'],
              ['Strike Rate', playerStats.strikeRate.toFixed(1)],
              ['4s / 6s', `${playerStats.fours} / ${playerStats.sixes}`],
              ['Fifties', playerStats.fifties],
              ['Not Outs', playerStats.notOuts],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl border border-slate-800 bg-[#080E1B] p-2.5">
                <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                <p className="font-display text-xl font-extrabold text-white">{val}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
          <h2 className="font-display text-xl font-extrabold uppercase text-emerald-300">
            Bowling &amp; Fielding
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              ['Overs', playerStats.oversBowledDisplay],
              ['Wickets', playerStats.wickets],
              [
                'Best',
                playerStats.inningsBowled > 0
                  ? `${playerStats.bestBowlingWickets}/${playerStats.bestBowlingRuns}`
                  : '—',
              ],
              ['Economy', playerStats.economy !== null ? playerStats.economy.toFixed(2) : '—'],
              ['Bowl Avg', playerStats.bowlingAvg !== null ? playerStats.bowlingAvg.toFixed(2) : '—'],
              [
                'Bowl SR',
                playerStats.bowlingStrikeRate !== null
                  ? playerStats.bowlingStrikeRate.toFixed(1)
                  : '—',
              ],
              ['Maidens', playerStats.maidens],
              ['Catches', playerStats.catches],
              ['Stumpings', playerStats.stumpings],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl border border-slate-800 bg-[#080E1B] p-2.5">
                <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                <p className="font-display text-xl font-extrabold text-white">{val}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Match-by-match performance */}
      <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
        <h2 className="font-display text-xl font-extrabold uppercase text-white">
          Match-by-Match Performance
        </h2>
        {matchPerformances.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No match appearances recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {matchPerformances.map((mp) => (
              <Link
                key={mp.fixtureId}
                to={`/matches/${mp.fixtureId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3.5 py-2.5 text-xs hover:border-amber-400/40"
              >
                <span className="font-bold text-white">
                  Match #{mp.matchNo} vs {mp.opponentName}
                </span>
                <div className="flex items-center gap-3 font-bold">
                  {mp.battingText && <span className="text-amber-300">Bat: {mp.battingText}</span>}
                  {mp.bowlingText && <span className="text-emerald-300">Bowl: {mp.bowlingText}</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
