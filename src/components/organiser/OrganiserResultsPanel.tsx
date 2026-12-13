import { Award, CheckCircle2, ExternalLink, Image as ImageIcon, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { computeInningsSummary } from '../../lib/cricketEngine'
import type { TournamentFixture, TournamentMatch, TournamentSnapshot } from '../../types/tournament'
import { AutoBannerModal } from '../tournament/AutoBannerModal'
import { EmptyState, TeamChip } from '../ui/DesignSystem'

interface OrganiserResultsPanelProps {
  snapshot: TournamentSnapshot
  onJumpToMatchScore: (fixtureId: string) => void
}

export function OrganiserResultsPanel({
  snapshot,
  onJumpToMatchScore,
}: OrganiserResultsPanelProps) {
  const [bannerTarget, setBannerTarget] = useState<{
    fixture: TournamentFixture
    match: TournamentMatch
  } | null>(null)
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
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" style={{ color: 'var(--primary)' }} />
            <span>Results &amp; Match History ({completedFixtures.length})</span>
          </h2>
          <p className="ds-small text-[var(--text-muted)]">
            View completed scorecards or jump back into any match to correct an earlier ball.
          </p>
        </div>

        {completedFixtures.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No completed matches yet"
            description="Completed matches and full scorecards will appear here automatically."
          />
        ) : (
          <div className="space-y-3 tabular-nums">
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
                <div key={f.id} className="ds-card-raised p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 ds-small text-[var(--text-muted)] font-semibold uppercase">
                    <span>
                      Match #{f.match_no} • {f.stage.replace('_', ' ')} {f.is_demo ? '• DEMO' : ''}
                    </span>
                    <span>
                      {f.match_date} {f.match_time}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-base">
                    <div className="flex items-center justify-between gap-2 font-semibold text-[var(--text)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamChip
                          code={tA?.short_code}
                          color={tA?.color}
                          slotNumber={tA?.slot_number}
                        />
                        <span className="truncate">{tA?.name ?? 'Team A'}</span>
                      </div>
                      <span className="font-bold shrink-0">{getScore(f.team_a_id)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-semibold text-[var(--text)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamChip
                          code={tB?.short_code}
                          color={tB?.color}
                          slotNumber={tB?.slot_number}
                        />
                        <span className="truncate">{tB?.name ?? 'Team B'}</span>
                      </div>
                      <span className="font-bold shrink-0">{getScore(f.team_b_id)}</span>
                    </div>
                  </div>

                  {m?.result_summary && (
                    <p className="ds-small font-bold" style={{ color: 'var(--primary)' }}>
                      {m.result_summary}
                    </p>
                  )}
                  {potm && (
                    <p
                      className="inline-flex items-center gap-1 ds-small font-semibold"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Award className="h-3.5 w-3.5" />
                      POTM: {potm}
                    </p>
                  )}

                  <div className="pt-2 border-t border-[var(--border)] grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    <Link
                      to={`/matches/${f.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ds-btn ds-btn-secondary"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" />
                      <span>Scorecard</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => onJumpToMatchScore(f.id)}
                      className="ds-btn ds-btn-primary"
                    >
                      <Wrench className="h-4 w-4 shrink-0" />
                      <span>Edit Balls</span>
                    </button>

                    {m && (
                      <button
                        type="button"
                        onClick={() => setBannerTarget({ fixture: f, match: m })}
                        className="col-span-2 sm:col-span-1 ds-btn ds-btn-secondary"
                      >
                        <ImageIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>Generate Banner</span>
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {bannerTarget && (
        <AutoBannerModal
          tournamentName={snapshot.settings.tournament_name || 'MPL SEASON 4 – KODLIPETE'}
          fixture={bannerTarget.fixture}
          match={bannerTarget.match}
          innings={snapshot.innings.filter((i) => i.match_id === bannerTarget.match.id)}
          balls={snapshot.balls}
          teams={snapshot.teams}
          players={snapshot.players}
          initialKind="result"
          onClose={() => setBannerTarget(null)}
        />
      )}
    </div>
  )
}
