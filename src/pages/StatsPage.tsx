import { Award, BarChart3 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { useTournamentData } from '../hooks/useTournamentData'
import type { PlayerTournamentStats } from '../lib/cricketEngine'

type StatsCategory = 'batting' | 'bowling' | 'fielding'

function LeaderboardCard({
  title,
  accent,
  rows,
  valueLabel,
  getValue,
  emptyText = 'No stats recorded yet.',
}: {
  title: string
  accent: string
  rows: PlayerTournamentStats[]
  valueLabel: string
  getValue: (r: PlayerTournamentStats) => string
  emptyText?: string
}) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className={`font-display text-xl font-extrabold uppercase ${accent}`}>{title}</h2>
        <span className="text-[10px] font-bold uppercase text-slate-500">{valueLabel}</span>
      </div>

      {rows.length === 0 ? (
        <p className="py-5 text-center text-xs text-slate-500">{emptyText}</p>
      ) : (
        <div className="space-y-1.5">
          {rows.slice(0, 5).map((r, idx) => (
            <Link
              key={r.player.id}
              to={`/players/${r.player.id}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3 py-2 text-xs hover:border-amber-400/40"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 font-bold text-slate-400 shrink-0">
                  {idx === 0 ? <Award className="h-4 w-4 text-amber-400" /> : `${idx + 1}.`}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{r.player.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {r.team?.short_code ?? 'TEAM'} • {r.inningsBatted || r.inningsBowled} inns
                  </p>
                </div>
              </div>
              <span className="font-display text-lg font-extrabold text-amber-300 shrink-0">
                {getValue(r)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export function StatsPage() {
  const { snapshot, leaderboards, loading, liveState, refresh } = useTournamentData()
  const [cat, setCat] = useState<StatsCategory>('batting')

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-amber-400" />
            <span>Stats &amp; Leaderboards</span>
          </h1>
          <p className="text-xs text-slate-400">
            Calculated automatically from official ball-by-ball scorecards.
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {/* Category Switcher */}
      <div className="grid grid-cols-3 gap-1.5 sm:inline-flex rounded-2xl border border-slate-800 bg-[#0B1324] p-1.5">
        {(
          [
            ['batting', 'Batting'],
            ['bowling', 'Bowling'],
            ['fielding', 'Fielding & Team'],
          ] as [StatsCategory, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-extrabold uppercase transition ${
              cat === k ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-48 rounded-2xl border border-slate-800 bg-[#0B1324] animate-pulse" />
          ))}
        </div>
      ) : cat === 'batting' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Orange Cap • Most Runs"
            accent="text-amber-300"
            rows={leaderboards.mostRuns}
            valueLabel="Runs"
            getValue={(r) => `${r.runs}`}
          />
          <LeaderboardCard
            title="Highest Individual Score"
            accent="text-white"
            rows={leaderboards.highestScores}
            valueLabel="HS"
            getValue={(r) => `${r.highestScore}${r.highestNotOut ? '*' : ''}`}
          />
          <LeaderboardCard
            title={`Best Strike Rate (Min ${snapshot.settings.min_sr_balls} balls)`}
            accent="text-emerald-300"
            rows={leaderboards.bestStrikeRate}
            valueLabel="SR"
            getValue={(r) => r.strikeRate.toFixed(1)}
            emptyText={`Requires at least ${snapshot.settings.min_sr_balls} balls faced.`}
          />
          <LeaderboardCard
            title="Best Batting Average"
            accent="text-sky-300"
            rows={leaderboards.bestBattingAvg}
            valueLabel="Avg"
            getValue={(r) => (r.battingAvg !== null ? r.battingAvg.toFixed(2) : '—')}
          />
          <LeaderboardCard
            title="Most Sixes"
            accent="text-amber-300"
            rows={leaderboards.mostSixes}
            valueLabel="6s"
            getValue={(r) => `${r.sixes}`}
          />
          <LeaderboardCard
            title="Most Fours"
            accent="text-slate-200"
            rows={leaderboards.mostFours}
            valueLabel="4s"
            getValue={(r) => `${r.fours}`}
          />
          <LeaderboardCard
            title="Most Fifties (50+)"
            accent="text-amber-300"
            rows={leaderboards.mostFifties}
            valueLabel="50s"
            getValue={(r) => `${r.fifties}`}
          />
        </div>
      ) : cat === 'bowling' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Purple Cap • Most Wickets"
            accent="text-purple-300"
            rows={leaderboards.mostWickets}
            valueLabel="Wkts"
            getValue={(r) => `${r.wickets}`}
          />
          <LeaderboardCard
            title="Best Bowling Figures"
            accent="text-white"
            rows={leaderboards.bestBowlingFigures}
            valueLabel="W/R"
            getValue={(r) => `${r.bestBowlingWickets}/${r.bestBowlingRuns}`}
          />
          <LeaderboardCard
            title={`Best Economy (Min ${snapshot.settings.min_econ_overs} overs)`}
            accent="text-emerald-300"
            rows={leaderboards.bestEconomy}
            valueLabel="Econ"
            getValue={(r) => (r.economy !== null ? r.economy.toFixed(2) : '—')}
            emptyText={`Requires at least ${snapshot.settings.min_econ_overs} overs bowled.`}
          />
          <LeaderboardCard
            title="Best Bowling Average"
            accent="text-sky-300"
            rows={leaderboards.bestBowlingAvg}
            valueLabel="Avg"
            getValue={(r) => (r.bowlingAvg !== null ? r.bowlingAvg.toFixed(2) : '—')}
          />
          <LeaderboardCard
            title="Best Bowling Strike Rate"
            accent="text-amber-300"
            rows={leaderboards.bestBowlingSR}
            valueLabel="Balls/W"
            getValue={(r) =>
              r.bowlingStrikeRate !== null ? r.bowlingStrikeRate.toFixed(1) : '—'
            }
          />
          <LeaderboardCard
            title="Most Maidens"
            accent="text-slate-200"
            rows={leaderboards.mostMaidens}
            valueLabel="Maidens"
            getValue={(r) => `${r.maidens}`}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LeaderboardCard
            title="Most Catches"
            accent="text-amber-300"
            rows={leaderboards.mostCatches}
            valueLabel="Catches"
            getValue={(r) => `${r.catches}`}
          />
          <LeaderboardCard
            title="Most Stumpings"
            accent="text-emerald-300"
            rows={leaderboards.mostStumpings}
            valueLabel="Stumpings"
            getValue={(r) => `${r.stumpings}`}
          />

          <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase text-amber-300">
              Best Team Totals
            </h2>
            {leaderboards.bestTeamTotals.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">No innings recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {leaderboards.bestTeamTotals.slice(0, 5).map((t, i) => (
                  <Link
                    key={`${t.fixture.id}-${t.team.id}-${i}`}
                    to={`/matches/${t.fixture.id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080E1B] px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-white">
                      {i + 1}. {t.team.name} (Match #{t.fixture.match_no})
                    </span>
                    <span className="font-display text-base font-extrabold text-amber-300">
                      {t.runs}/{t.wickets} ({t.overs})
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
            <h2 className="font-display text-xl font-extrabold uppercase text-emerald-300">
              Completed Match Wins
            </h2>
            {leaderboards.biggestWins.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">No completed matches yet.</p>
            ) : (
              <div className="space-y-1.5">
                {leaderboards.biggestWins.slice(0, 5).map((w) => (
                  <Link
                    key={w.fixture.id}
                    to={`/matches/${w.fixture.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-white truncate">
                      Match #{w.fixture.match_no}: {w.winner.short_code} vs {w.loser.short_code}
                    </span>
                    <span className="text-emerald-300 font-semibold truncate">{w.margin}</span>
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
