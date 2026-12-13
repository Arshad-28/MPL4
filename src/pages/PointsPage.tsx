import { Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { SkeletonCard } from '../components/ui/DesignSystem'
import { getTeamAccentColor } from '../lib/themeColors'
import { useTournamentData } from '../hooks/useTournamentData'

export function PointsPage() {
  const { snapshot, pointsTable, loading, liveState, refresh } = useTournamentData()

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="ds-page-title text-[var(--text)] flex items-center gap-2">
            <Trophy className="h-6 w-6" style={{ color: 'var(--accent)' }} />
            <span>Points Table</span>
          </h1>
          <p className="ds-small text-[var(--text-muted)]">
            Win: {snapshot.settings.points_win} pts • Tie/NR: {snapshot.settings.points_tie} pt •
            Official NRR
          </p>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} />
      </div>

      {loading ? (
        <SkeletonCard className="h-72" />
      ) : (
        <section className="ds-card overflow-hidden">
          <div className="ds-table-wrap">
            <table className="w-full text-left ds-small tabular-nums">
              <thead className="bg-[var(--surface-2)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border)]">
                <tr>
                  <th className="px-3 py-3 w-8">#</th>
                  <th className="ds-sticky-col bg-[var(--surface-2)] px-3 py-3 min-w-[155px]">
                    Team
                  </th>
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
              <tbody className="divide-y divide-[var(--border)]">
                {pointsTable.map((row, idx) => {
                  const accent = getTeamAccentColor(row.team.color, row.team.slot_number)
                  const topFour = idx < 4
                  return (
                    <tr
                      key={row.team.id}
                      style={
                        topFour
                          ? { boxShadow: 'inset 4px 0 0 var(--primary)' }
                          : undefined
                      }
                    >
                      <td className="px-3 py-3 font-bold text-[var(--text-muted)]">{idx + 1}</td>
                      <td className="ds-sticky-col px-3 py-3">
                        <Link
                          to={`/teams/${row.team.id}`}
                          className="flex items-center gap-2 font-semibold text-[var(--text)] hover:text-[var(--primary)]"
                        >
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="truncate max-w-[140px] sm:max-w-none">
                            {row.team.name}
                          </span>
                        </Link>
                      </td>
                      <td className="px-2.5 py-3 text-center text-[var(--text-muted)]">
                        {row.played}
                      </td>
                      <td
                        className="px-2.5 py-3 text-center font-bold"
                        style={{ color: 'var(--primary)' }}
                      >
                        {row.won}
                      </td>
                      <td
                        className="px-2.5 py-3 text-center"
                        style={{ color: row.lost > 0 ? 'var(--live)' : 'var(--text-muted)' }}
                      >
                        {row.lost}
                      </td>
                      <td className="px-2.5 py-3 text-center text-[var(--text-muted)]">
                        {row.tied}
                      </td>
                      <td className="px-2.5 py-3 text-center text-[var(--text-muted)]">
                        {row.noResult}
                      </td>
                      <td
                        className="px-2.5 py-3 text-center font-display text-xl font-bold"
                        style={{ color: 'var(--accent)' }}
                      >
                        {row.points}
                      </td>
                      <td
                        className="px-3 py-3 text-right font-mono font-bold"
                        style={{ color: row.nrr >= 0 ? 'var(--primary)' : 'var(--live)' }}
                      >
                        {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                      </td>
                      <td className="px-3 py-3 text-right hidden sm:table-cell">
                        <div className="inline-flex gap-1">
                          {row.recentForm.map((f, i) => (
                            <span
                              key={i}
                              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold"
                              style={
                                f === 'W'
                                  ? {
                                      backgroundColor: 'var(--primary-soft)',
                                      color: 'var(--primary)',
                                    }
                                  : f === 'L'
                                    ? {
                                        backgroundColor: 'var(--live-soft)',
                                        color: 'var(--live)',
                                      }
                                    : {
                                        backgroundColor: 'var(--surface-2)',
                                        color: 'var(--text-muted)',
                                      }
                              }
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 ds-small text-[var(--text-muted)]">
            <span className="inline-block h-2.5 w-1 mr-1.5 align-middle" style={{ backgroundColor: 'var(--primary)' }} />
            Top 4 qualify for Knockouts • NRR = (Runs Scored / Overs Faced) − (Runs Conceded / Overs Bowled).
          </div>
        </section>
      )}
    </div>
  )
}
