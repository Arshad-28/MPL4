import { Award, BarChart3 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { SkeletonCard, TeamChip } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import type { PlayerTournamentStats } from '../lib/cricketEngine'

type StatsCategory = 'batting' | 'bowling' | 'fielding'

function LeaderboardCard({
  title,
  accentVar = 'var(--text)',
  rows,
  valueLabel,
  getValue,
  emptyText = 'No stats recorded yet.',
}: {
  title: string
  accentVar?: string
  rows: PlayerTournamentStats[]
  valueLabel: string
  getValue: (r: PlayerTournamentStats) => string
  emptyText?: string
}) {
  return (
    <section className="ds-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="ds-section-title" style={{ color: accentVar }}>
          {title}
        </h2>
        <span className="ds-small font-bold uppercase text-[var(--text-muted)]">
          {valueLabel}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="py-5 text-center ds-small text-[var(--text-muted)]">{emptyText}</p>
      ) : (
        <div className="space-y-2 tabular-nums">
          {rows.slice(0, 5).map((r, idx) => {
            const isLeader = idx === 0
            return (
              <Link
                key={r.player.id}
                to={`/players/${r.player.id}`}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 transition-colors hover:border-[var(--primary)]"
                style={
                  isLeader
                    ? {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--accent-soft)',
                      }
                    : {
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface-2)',
                      }
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-5 text-center ds-small font-bold shrink-0"
                    style={{ color: isLeader ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    {isLeader ? <Award className="h-4 w-4 mx-auto" /> : `${idx + 1}.`}
                  </span>
                  <PlayerAvatar
                    name={r.player.name}
                    photoUrl={r.player.photo_url}
                    className="h-10 w-10 rounded-xl text-sm"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-base font-semibold text-[var(--text)] truncate">
                      {r.player.name}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <TeamChip
                        code={r.team?.short_code ?? 'TEAM'}
                        color={r.team?.color}
                        slotNumber={r.team?.slot_number}
                      />
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {r.inningsBatted || r.inningsBowled} inns
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className="font-display text-2xl font-bold shrink-0"
                  style={{ color: isLeader ? 'var(--accent)' : 'var(--text)' }}
                >
                  {getValue(r)}
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function StatsPage() {
  const { snapshot, leaderboards, loading, liveState, refresh } = useTournamentData()
  const [cat, setCat] = useState<StatsCategory>('batting')

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="ds-page-title text-[var(--text)] flex items-center gap-2">
            <BarChart3 className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">Stats</span>
          </h1>
          <p className="ds-small text-[var(--text-muted)] truncate">
            Live tournament leaderboards
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
      </div>

      {/* Category Switcher: Batting | Bowling | Fielding */}
      <div className="ds-segmented grid grid-cols-3 gap-1 sm:inline-grid">
        {(
          [
            ['batting', 'Batting'],
            ['bowling', 'Bowling'],
            ['fielding', 'Fielding'],
          ] as [StatsCategory, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className="min-h-[48px] rounded-[var(--radius-control)] px-3 sm:px-5 text-xs sm:text-sm font-semibold uppercase tracking-wide transition-colors"
            style={
              cat === k
                ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <SkeletonCard key={n} className="h-52" />
          ))}
        </div>
      ) : cat === 'batting' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Orange Cap • Most Runs"
            accentVar="var(--accent)"
            rows={leaderboards.mostRuns}
            valueLabel="Runs"
            getValue={(r) => `${r.runs}`}
          />
          <LeaderboardCard
            title="Highest Individual Score"
            rows={leaderboards.highestScores}
            valueLabel="HS"
            getValue={(r) => `${r.highestScore}${r.highestNotOut ? '*' : ''}`}
          />
          <LeaderboardCard
            title={`Best Strike Rate (Min ${snapshot.settings.min_sr_balls} balls)`}
            accentVar="var(--primary)"
            rows={leaderboards.bestStrikeRate}
            valueLabel="SR"
            getValue={(r) => r.strikeRate.toFixed(1)}
            emptyText={`Requires at least ${snapshot.settings.min_sr_balls} balls faced.`}
          />
          <LeaderboardCard
            title="Best Batting Average"
            rows={leaderboards.bestBattingAvg}
            valueLabel="Avg"
            getValue={(r) => (r.battingAvg !== null ? r.battingAvg.toFixed(2) : '—')}
          />
          <LeaderboardCard
            title="Most Sixes"
            accentVar="var(--six)"
            rows={leaderboards.mostSixes}
            valueLabel="6s"
            getValue={(r) => `${r.sixes}`}
          />
          <LeaderboardCard
            title="Most Fours"
            accentVar="var(--four)"
            rows={leaderboards.mostFours}
            valueLabel="4s"
            getValue={(r) => `${r.fours}`}
          />
          <LeaderboardCard
            title="Most Fifties (50+)"
            accentVar="var(--accent)"
            rows={leaderboards.mostFifties}
            valueLabel="50s"
            getValue={(r) => `${r.fifties}`}
          />
        </div>
      ) : cat === 'bowling' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Purple Cap • Most Wickets"
            accentVar="var(--six)"
            rows={leaderboards.mostWickets}
            valueLabel="Wkts"
            getValue={(r) => `${r.wickets}`}
          />
          <LeaderboardCard
            title="Best Bowling Figures"
            rows={leaderboards.bestBowlingFigures}
            valueLabel="W/R"
            getValue={(r) => `${r.bestBowlingWickets}/${r.bestBowlingRuns}`}
          />
          <LeaderboardCard
            title={`Best Economy (Min ${snapshot.settings.min_econ_overs} overs)`}
            accentVar="var(--primary)"
            rows={leaderboards.bestEconomy}
            valueLabel="Econ"
            getValue={(r) => (r.economy !== null ? r.economy.toFixed(2) : '—')}
            emptyText={`Requires at least ${snapshot.settings.min_econ_overs} overs bowled.`}
          />
          <LeaderboardCard
            title="Best Bowling Average"
            rows={leaderboards.bestBowlingAvg}
            valueLabel="Avg"
            getValue={(r) => (r.bowlingAvg !== null ? r.bowlingAvg.toFixed(2) : '—')}
          />
          <LeaderboardCard
            title="Best Bowling Strike Rate"
            accentVar="var(--accent)"
            rows={leaderboards.bestBowlingSR}
            valueLabel="Balls/W"
            getValue={(r) =>
              r.bowlingStrikeRate !== null ? r.bowlingStrikeRate.toFixed(1) : '—'
            }
          />
          <LeaderboardCard
            title="Most Maidens"
            rows={leaderboards.mostMaidens}
            valueLabel="Maidens"
            getValue={(r) => `${r.maidens}`}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Most Catches"
            accentVar="var(--accent)"
            rows={leaderboards.mostCatches}
            valueLabel="Catches"
            getValue={(r) => `${r.catches}`}
          />
          <LeaderboardCard
            title="Most Stumpings"
            accentVar="var(--primary)"
            rows={leaderboards.mostStumpings}
            valueLabel="Stumpings"
            getValue={(r) => `${r.stumpings}`}
          />

          <section className="ds-card p-4 space-y-3">
            <h2 className="ds-section-title" style={{ color: 'var(--accent)' }}>
              Best Team Totals
            </h2>
            {leaderboards.bestTeamTotals.length === 0 ? (
              <p className="py-5 text-center ds-small text-[var(--text-muted)]">
                No innings recorded yet.
              </p>
            ) : (
              <div className="space-y-2 tabular-nums">
                {leaderboards.bestTeamTotals.slice(0, 5).map((t, i) => (
                  <Link
                    key={`${t.fixture.id}-${t.team.id}-${i}`}
                    to={`/matches/${t.fixture.id}`}
                    className="flex items-center justify-between ds-card-raised px-3 py-2.5 ds-small hover:border-[var(--primary)]"
                  >
                    <span className="font-semibold text-[var(--text)]">
                      {i + 1}. {t.team.name} (Match #{t.fixture.match_no})
                    </span>
                    <span className="font-display text-lg font-bold" style={{ color: 'var(--accent)' }}>
                      {t.runs}/{t.wickets} ({t.overs})
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="ds-card p-4 space-y-3">
            <h2 className="ds-section-title" style={{ color: 'var(--primary)' }}>
              Completed Match Wins
            </h2>
            {leaderboards.biggestWins.length === 0 ? (
              <p className="py-5 text-center ds-small text-[var(--text-muted)]">
                No completed matches yet.
              </p>
            ) : (
              <div className="space-y-2 tabular-nums">
                {leaderboards.biggestWins.slice(0, 5).map((w) => (
                  <Link
                    key={w.fixture.id}
                    to={`/matches/${w.fixture.id}`}
                    className="flex items-center justify-between gap-2 ds-card-raised px-3 py-2.5 ds-small hover:border-[var(--primary)]"
                  >
                    <span className="font-semibold text-[var(--text)] truncate">
                      Match #{w.fixture.match_no}: {w.winner.short_code} vs {w.loser.short_code}
                    </span>
                    <span className="font-semibold truncate" style={{ color: 'var(--primary)' }}>
                      {w.margin}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
