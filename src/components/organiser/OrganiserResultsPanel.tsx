import { Award, CheckCircle2, ExternalLink, Wrench } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { computeInningsSummary } from '../../lib/cricketEngine'
import type { TournamentSnapshot } from '../../types/tournament'

interface OrganiserResultsPanelProps {
  snapshot: TournamentSnapshot
  onJumpToMatchScore: (fixtureId: string) => void
}

export function OrganiserResultsPanel({
  snapshot,
  onJumpToMatchScore,
}: OrganiserResultsPanelProps) {
  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  )

  const completedFixtures = useMemo(
    () =>
      snapshot.fixtures
        .filter((f) => f.status === 'completed' || f.status === 'no_result')
        .sort((a, b) => b.match_no - a.match_no),
    [snapshot.fixtures]
  )

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <span>Results &amp; Match History ({completedFixtures.length})</span>
          </h2>
          <p className="text-xs text-slate-400">
            View completed scorecards or jump back into any match to correct an earlier ball.
          </p>
        </div>

        {completedFixtures.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center px-4">
            <p className="text-sm font-bold text-slate-300">No completed matches yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Completed matches and full scorecards will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {completedFixtures.map((f) => {
              const tA = teamMap.get(f.team_a_id)
              const tB = teamMap.get(f.team_b_id)
              const m = snapshot.matches.find((mm) => mm.fixture_id === f.id)
              const innList = m
                ? snapshot.innings.filter((i) => i.match_id === m.id && !i.is_super_over)
                : []
              const getScore = (tid: string) => {
                if (!m) return '—'
                const inn = innList.find((i) => i.batting_team_id === tid)
                if (!inn) return '—'
                const sum = computeInningsSummary(
                  inn,
                  snapshot.balls.filter((b) => b.innings_id === inn.id),
                  snapshot.players,
                  m
                )
                return `${sum.totalRuns}/${sum.wickets} (${sum.oversDisplay})`
              }
              const potm = m?.player_of_match_id
                ? playerMap.get(m.player_of_match_id)?.name ?? null
                : null

              return (
                <div
                  key={f.id}
                  className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-bold uppercase">
                    <span>
                      Match #{f.match_no} • {f.stage.replace('_', ' ')} {f.is_demo ? '• DEMO' : ''}
                    </span>
                    <span>
                      {f.match_date} {f.match_time}
                    </span>
                  </div>

                  <div className="space-y-1 text-sm">
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>{tA?.name ?? 'Team A'}</span>
                      <span className="text-amber-300">{getScore(f.team_a_id)}</span>
                    </div>
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>{tB?.name ?? 'Team B'}</span>
                      <span className="text-amber-300">{getScore(f.team_b_id)}</span>
                    </div>
                  </div>

                  {m?.result_summary && (
                    <p className="text-xs font-extrabold text-emerald-300">{m.result_summary}</p>
                  )}
                  {potm && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      <Award className="h-3.5 w-3.5" />
                      POTM: {potm}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                    <Link
                      to={`/matches/${f.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-amber-300"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>View Full Scorecard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => onJumpToMatchScore(f.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 hover:border-amber-400/50"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>Correct Balls</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
