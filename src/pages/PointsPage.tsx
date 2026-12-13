import { ShieldCheck, Trophy } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { CricketCrest } from '../components/CricketCrest'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { SkeletonCard } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { getContrastTextColor, getTeamAccentColor } from '../lib/themeColors'

export function PointsPage() {
  const { snapshot, pointsTable, loading, liveState, refresh } = useTournamentData()

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      {/* Compact Broadcast Header Strip */}
      <section className="ds-card p-3.5 sm:p-5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <CricketCrest className="h-9 w-9 sm:h-11 sm:w-11 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Trophy className="h-3 w-3" />
                <span>Standings</span>
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--primary)',
                }}
              >
                <ShieldCheck className="h-3 w-3" />
                <span>Top 4 Qualify</span>
              </span>
            </div>
            <h1 className="mt-1 ds-page-title text-[var(--text)] truncate">Points Table</h1>
          </div>
        </div>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
      </section>

      {loading ? (
        <SkeletonCard className="h-80" />
      ) : (
        <section className="ds-card overflow-hidden">
          <div className="ds-table-wrap">
            <table className="w-full text-left ds-small tabular-nums">
              <thead className="bg-[var(--surface-2)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border)]">
                <tr>
                  <th className="px-2.5 sm:px-3 py-3.5 w-9 text-center">Pos</th>
                  <th className="ds-sticky-col bg-[var(--surface-2)] px-2.5 sm:px-3 py-3.5 min-w-[144px] sm:min-w-[195px] border-r border-[var(--border)]">
                    Team
                  </th>
                  <th className="px-2 sm:px-2.5 py-3.5 text-center">M</th>
                  <th className="px-2 sm:px-2.5 py-3.5 text-center">W</th>
                  <th className="px-2 sm:px-2.5 py-3.5 text-center">L</th>
                  <th className="px-2 sm:px-2.5 py-3.5 text-center">T</th>
                  <th className="px-2 sm:px-2.5 py-3.5 text-center">NR</th>
                  <th className="px-2.5 sm:px-3 py-3.5 text-center">Pts</th>
                  <th className="px-2.5 sm:px-3 py-3.5 text-right">NRR</th>
                  <th className="px-2.5 sm:px-3 py-3.5 text-right min-w-[128px]">Last 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {pointsTable.map((row, idx) => {
                  const accent = getTeamAccentColor(row.team.color, row.team.slot_number)
                  const badgeFg = getContrastTextColor(accent)
                  const topFour = idx < 4
                  const formSlots = [...row.recentForm.slice(-5)]
                  while (formSlots.length < 5) {
                    formSlots.push('' as never)
                  }

                  return (
                    <Fragment key={row.team.id}>
                      <tr
                        className="transition-colors hover:bg-[var(--surface-2)]/70"
                        style={
                          topFour
                            ? {
                                boxShadow: 'inset 4px 0 0 var(--primary)',
                                backgroundColor:
                                  idx === 0 ? 'var(--accent-soft)' : undefined,
                              }
                            : undefined
                        }
                      >
                        <td className="px-3 py-3.5 text-center">
                          <span
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
                            style={
                              idx === 0
                                ? {
                                    backgroundColor: 'var(--accent)',
                                    color: 'var(--on-accent)',
                                  }
                                : topFour
                                  ? {
                                      backgroundColor: 'var(--primary-soft)',
                                      color: 'var(--primary)',
                                    }
                                  : { color: 'var(--text-muted)' }
                            }
                          >
                            {idx + 1}
                          </span>
                        </td>

                        <td
                          className="ds-sticky-col px-2.5 sm:px-3 py-3.5 border-r border-[var(--border)]"
                          style={{ backgroundColor: 'var(--surface)' }}
                        >
                          <Link
                            to={`/teams/${row.team.id}`}
                            className="flex items-center gap-2 group min-w-0"
                          >
                            <span
                              className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg px-1.5 font-display text-[11px] font-bold uppercase shrink-0"
                              style={{ backgroundColor: accent, color: badgeFg }}
                            >
                              {row.team.short_code}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs sm:text-sm text-[var(--text)] group-hover:text-[var(--primary)] truncate max-w-[88px] sm:max-w-[200px]">
                                {row.team.name}
                              </p>
                              {row.team.captain_name && (
                                <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)] truncate max-w-[88px] sm:max-w-[200px]">
                                  C: {row.team.captain_name}
                                </p>
                              )}
                            </div>
                          </Link>
                        </td>

                        <td className="px-2.5 py-3.5 text-center font-medium text-[var(--text-muted)]">
                          {row.played}
                        </td>
                        <td
                          className="px-2.5 py-3.5 text-center font-bold"
                          style={{ color: row.won > 0 ? 'var(--primary)' : 'var(--text-muted)' }}
                        >
                          {row.won}
                        </td>
                        <td
                          className="px-2.5 py-3.5 text-center font-medium"
                          style={{ color: row.lost > 0 ? 'var(--live)' : 'var(--text-muted)' }}
                        >
                          {row.lost}
                        </td>
                        <td className="px-2.5 py-3.5 text-center text-[var(--text-muted)]">
                          {row.tied}
                        </td>
                        <td className="px-2.5 py-3.5 text-center text-[var(--text-muted)]">
                          {row.noResult}
                        </td>

                        <td className="px-3 py-3.5 text-center">
                          <span
                            className="inline-flex min-w-[38px] items-center justify-center rounded-full px-2.5 py-0.5 font-display text-lg font-bold"
                            style={
                              row.points > 0
                                ? {
                                    backgroundColor: 'var(--primary-soft)',
                                    color: 'var(--primary)',
                                  }
                                : {
                                    backgroundColor: 'var(--surface-2)',
                                    color: 'var(--text)',
                                  }
                            }
                          >
                            {row.points}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 text-right">
                          <span
                            className="inline-block rounded-lg px-2 py-0.5 font-mono text-xs font-bold"
                            style={
                              row.nrr > 0
                                ? {
                                    backgroundColor: 'var(--primary-soft)',
                                    color: 'var(--primary)',
                                  }
                                : row.nrr < 0
                                  ? {
                                      backgroundColor: 'var(--live-soft)',
                                      color: 'var(--live)',
                                    }
                                  : {
                                      color: 'var(--text-muted)',
                                    }
                            }
                          >
                            {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {formSlots.map((f, i) =>
                              f ? (
                                <span
                                  key={i}
                                  title={
                                    f === 'W'
                                      ? 'Won'
                                      : f === 'L'
                                        ? 'Lost'
                                        : f === 'T'
                                          ? 'Tied'
                                          : 'No Result'
                                  }
                                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={
                                    f === 'W'
                                      ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                                      : f === 'L'
                                        ? { backgroundColor: 'var(--live)' }
                                        : {
                                            backgroundColor: 'var(--surface-2)',
                                            color: 'var(--text-muted)',
                                          }
                                  }
                                >
                                  {f}
                                </span>
                              ) : (
                                <span
                                  key={i}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-[var(--border)] text-[10px] text-[var(--text-muted)]"
                                >
                                  -
                                </span>
                              )
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Broadcast Qualification Zone Cutoff Line after Rank 4 */}
                      {idx === 3 && pointsTable.length > 4 && (
                        <tr>
                          <td
                            colSpan={10}
                            className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                            style={{
                              backgroundColor: 'var(--primary-soft)',
                              color: 'var(--primary)',
                              borderTop: '1px dashed var(--primary)',
                              borderBottom: '1px dashed var(--primary)',
                            }}
                          >
                            <div className="sticky left-3 w-max sm:mx-auto">
                              ▲ Top 4 Qualify • Semi-Finals ▲
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>
              Win: <strong className="text-[var(--text)]">{snapshot.settings.points_win} pts</strong> •
              Tie/NR: <strong className="text-[var(--text)]">{snapshot.settings.points_tie} pt</strong>
            </span>
            <span>
              M: Matches • W: Won • L: Lost • NRR: (Runs Scored / Ov Faced) − (Conceded / Ov Bowled)
            </span>
          </div>
        </section>
      )}
    </div>
  )
}
