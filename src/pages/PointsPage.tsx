import { Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { useTournamentData } from '../hooks/useTournamentData'

export function PointsPage() {
  const { snapshot, pointsTable, loading, liveState, refresh } = useTournamentData()

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase text-white flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-400" />
            <span>Points Table</span>
          </h1>
          <p className="text-xs text-slate-400">
            Win: {snapshot.settings.points_win} pts • Tie/NR: {snapshot.settings.points_tie} pt •
            Official NRR formula
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl border border-slate-800 bg-[#0B1324] animate-pulse" />
      ) : (
        <section className="rounded-3xl border border-slate-800 bg-[#0B1324] overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-950 text-[11px] font-bold uppercase tracking-wider text-amber-300 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-3 w-8">#</th>
                  <th className="px-3 py-3">Team</th>
                  <th className="px-2.5 py-3 text-center">P</th>
                  <th className="px-2.5 py-3 text-center">W</th>
                  <th className="px-2.5 py-3 text-center">L</th>
                  <th className="px-2.5 py-3 text-center">T</th>
                  <th className="px-2.5 py-3 text-center">NR</th>
                  <th className="px-2.5 py-3 text-center">Pts</th>
                  <th className="px-3 py-3 text-right">NRR</th>
                  <th className="px-3 py-3 text-right hidden sm:table-cell">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {pointsTable.map((row, idx) => (
                  <tr
                    key={row.team.id}
                    className={`hover:bg-slate-900/50 ${
                      idx < 4 ? 'bg-emerald-500/[0.03]' : ''
                    }`}
                  >
                    <td className="px-3 py-3 font-bold text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-3">
                      <Link
                        to={`/teams/${row.team.id}`}
                        className="flex items-center gap-2 font-bold text-white hover:text-amber-300"
                      >
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: row.team.color }}
                        />
                        <span className="truncate max-w-[140px] sm:max-w-none">
                          {row.team.name}
                        </span>
                      </Link>
                    </td>
                    <td className="px-2.5 py-3 text-center text-slate-300">{row.played}</td>
                    <td className="px-2.5 py-3 text-center font-bold text-emerald-300">
                      {row.won}
                    </td>
                    <td className="px-2.5 py-3 text-center text-rose-300">{row.lost}</td>
                    <td className="px-2.5 py-3 text-center text-slate-400">{row.tied}</td>
                    <td className="px-2.5 py-3 text-center text-slate-400">{row.noResult}</td>
                    <td className="px-2.5 py-3 text-center font-display text-lg font-extrabold text-amber-300">
                      {row.points}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-bold ${
                        row.nrr >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                    </td>
                    <td className="px-3 py-3 text-right hidden sm:table-cell">
                      <div className="inline-flex gap-1">
                        {row.recentForm.map((f, i) => (
                          <span
                            key={i}
                            className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-extrabold ${
                              f === 'W'
                                ? 'bg-emerald-500/25 text-emerald-300'
                                : f === 'L'
                                  ? 'bg-rose-500/25 text-rose-300'
                                  : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-800 bg-slate-950/60 px-4 py-2.5 text-[11px] text-slate-400">
            NRR = (Runs Scored / Overs Faced) − (Runs Conceded / Overs Bowled). Full quota overs
            counted when all out.
          </div>
        </section>
      )}
    </div>
  )
}
