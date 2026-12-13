import { Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { BattingLine, BowlingLine, FallOfWicket } from '../../lib/cricketEngine'
import type { TournamentBall } from '../../types/tournament'
import { BallChip } from './LiveEventOverlay'

interface LiveMiniScorecardProps {
  striker: BattingLine | null
  nonStriker: BattingLine | null
  strikerNameFallback?: string
  nonStrikerNameFallback?: string
  strikerId?: string | null
  nonStrikerId?: string | null
  bowler: BowlingLine | null
  bowlerNameFallback?: string
  bowlerId?: string | null
  recentBalls: TournamentBall[]
  allBalls?: TournamentBall[]
  lastWicket?: FallOfWicket | null
  nextIsFreeHit?: boolean
  compact?: boolean
}

function computePartnership(balls: TournamentBall[]): { runs: number; balls: number } | null {
  if (balls.length === 0) return null
  const sorted = [...balls].sort((a, b) => a.sequence_no - b.sequence_no)
  let startIdx = 0
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].is_wicket) {
      startIdx = i + 1
      break
    }
  }
  const standBalls = sorted.slice(startIdx)
  if (standBalls.length === 0) return { runs: 0, balls: 0 }
  let runs = 0
  let legalOrBatBalls = 0
  for (const b of standBalls) {
    runs += b.runs_bat + b.extras_runs
    if (b.extras_type !== 'wide') legalOrBatBalls += 1
  }
  return { runs, balls: legalOrBatBalls }
}

export function LiveMiniScorecard({
  striker,
  nonStriker,
  strikerNameFallback,
  nonStrikerNameFallback,
  strikerId,
  nonStrikerId,
  bowler,
  bowlerNameFallback,
  bowlerId,
  recentBalls,
  allBalls,
  lastWicket,
  nextIsFreeHit = false,
  compact = false,
}: LiveMiniScorecardProps) {
  const sName = striker?.name ?? strikerNameFallback
  const nsName = nonStriker?.name ?? nonStrikerNameFallback
  const bwName = bowler?.name ?? bowlerNameFallback

  const sourceBalls = allBalls && allBalls.length > 0 ? allBalls : recentBalls
  const partnership = allBalls ? computePartnership(allBalls) : null

  const latestBall = sourceBalls[sourceBalls.length - 1] ?? null
  const currentOverNo = latestBall?.over_no ?? null
  const thisOverBalls =
    currentOverNo !== null
      ? sourceBalls.filter((b) => b.over_no === currentOverNo)
      : recentBalls.slice(-6)
  const thisOverRuns = thisOverBalls.reduce((sum, b) => sum + b.runs_bat + b.extras_runs, 0)

  if (compact) {
    return (
      <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2 ds-small tabular-nums">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold text-[var(--text)] truncate">
              <span style={{ color: 'var(--primary)' }}>● </span>
              {sName ? `${sName}*` : 'Batter TBA'}{' '}
              <span className="font-bold">
                {striker ? `${striker.runs}(${striker.balls})` : '0(0)'}
              </span>
            </p>
            {nsName && (
              <p className="text-[var(--text-muted)] truncate pl-3">
                {nsName} {nonStriker ? `${nonStriker.runs}(${nonStriker.balls})` : '0(0)'}
              </p>
            )}
          </div>
          {bwName && (
            <div className="text-right shrink-0">
              <p className="font-semibold text-[var(--text)] truncate max-w-[125px]">{bwName}</p>
              <p className="text-[var(--text-muted)]">
                {bowler
                  ? `${bowler.wickets}-${bowler.runsConceded} (${bowler.oversDisplay})`
                  : '0-0 (0.0)'}
              </p>
            </div>
          )}
        </div>

        {thisOverBalls.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] shrink-0 mr-0.5">
                {currentOverNo !== null ? `Ov ${currentOverNo + 1}:` : 'Recent:'}
              </span>
              {thisOverBalls.slice(-6).map((b) => (
                <BallChip key={b.id} ball={b} size="xs" />
              ))}
            </div>
            <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">
              = {thisOverRuns}
            </span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden tabular-nums">
      {/* CREX-style Batters Table */}
      <table className="w-full text-left ds-small">
        <thead className="border-b border-[var(--border)] bg-[var(--surface)]/80 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <tr>
            <th className="px-3 py-2">Batter</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">R</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">B</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">4s</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">6s</th>
            <th className="px-3 py-2 text-right">SR</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {sName ? (
            <tr style={{ backgroundColor: 'var(--primary-soft)' }}>
              <td className="px-3 py-2.5 font-semibold text-[var(--text)]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--primary)' }}
                    aria-hidden="true"
                  />
                  {strikerId ? (
                    <Link
                      to={`/players/${strikerId}`}
                      className="truncate max-w-[120px] sm:max-w-none hover:underline"
                    >
                      {sName}
                      <span style={{ color: 'var(--primary)' }}>*</span>
                    </Link>
                  ) : (
                    <span className="truncate max-w-[120px] sm:max-w-none">
                      {sName}
                      <span style={{ color: 'var(--primary)' }}>*</span>
                    </span>
                  )}
                </div>
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right font-bold text-[var(--text)]">
                {striker?.runs ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {striker?.balls ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {striker?.fours ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {striker?.sixes ?? 0}
              </td>
              <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                {striker ? striker.strikeRate.toFixed(1) : '0.0'}
              </td>
            </tr>
          ) : (
            <tr>
              <td colSpan={6} className="px-3 py-2.5 text-[var(--text-muted)]">
                Selecting incoming batter...
              </td>
            </tr>
          )}

          {nsName && (
            <tr>
              <td className="px-3 py-2.5 font-medium text-[var(--text)]">
                <div className="pl-3.5 min-w-0">
                  {nonStrikerId ? (
                    <Link
                      to={`/players/${nonStrikerId}`}
                      className="block truncate max-w-[110px] sm:max-w-none hover:underline"
                    >
                      {nsName}
                    </Link>
                  ) : (
                    <span className="block truncate max-w-[110px] sm:max-w-none">{nsName}</span>
                  )}
                </div>
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right font-semibold text-[var(--text)]">
                {nonStriker?.runs ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {nonStriker?.balls ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {nonStriker?.fours ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {nonStriker?.sixes ?? 0}
              </td>
              <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                {nonStriker ? nonStriker.strikeRate.toFixed(1) : '0.0'}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* CREX Partnership & Last Wicket Strip */}
      {(partnership || lastWicket) && (
        <div className="border-t border-[var(--border)] bg-[var(--surface)]/50 px-3 py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
          {partnership && (
            <span>
              P&apos;ship:{' '}
              <strong className="text-[var(--text)]">
                {partnership.runs} ({partnership.balls})
              </strong>
            </span>
          )}
          {lastWicket && (
            <span className="truncate">
              Last Wkt:{' '}
              <strong className="text-[var(--text)]">{lastWicket.outPlayerName}</strong> (
              {lastWicket.score}/{lastWicket.wicketNo})
            </span>
          )}
        </div>
      )}

      {/* CREX-style Bowler Row */}
      <table className="w-full text-left ds-small border-t border-[var(--border)]">
        <thead className="border-b border-[var(--border)] bg-[var(--surface)]/80 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <tr>
            <th className="px-3 py-2">Bowler</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">O</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">M</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">R</th>
            <th className="px-1.5 sm:px-2 py-2 text-right">W</th>
            <th className="px-3 py-2 text-right">Econ</th>
          </tr>
        </thead>
        <tbody>
          {bwName ? (
            <tr>
              <td className="px-3 py-2.5 font-semibold text-[var(--text)]">
                {bowlerId ? (
                  <Link
                    to={`/players/${bowlerId}`}
                    className="block truncate max-w-[125px] sm:max-w-none hover:underline"
                  >
                    {bwName}
                  </Link>
                ) : (
                  <span className="block truncate max-w-[125px] sm:max-w-none">{bwName}</span>
                )}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {bowler?.oversDisplay ?? '0.0'}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {bowler?.maidens ?? 0}
              </td>
              <td className="px-1.5 sm:px-2 py-2.5 text-right text-[var(--text-muted)]">
                {bowler?.runsConceded ?? 0}
              </td>
              <td
                className="px-1.5 sm:px-2 py-2.5 text-right font-bold"
                style={{ color: 'var(--primary)' }}
              >
                {bowler?.wickets ?? 0}
              </td>
              <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                {bowler ? bowler.economy.toFixed(2) : '0.00'}
              </td>
            </tr>
          ) : (
            <tr>
              <td colSpan={6} className="px-3 py-2.5 text-[var(--text-muted)]">
                Selecting bowler for next over...
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* CREX This Over / Recent Balls Strip */}
      <div className="border-t border-[var(--border)] bg-[var(--surface)]/80 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
            {currentOverNo !== null ? `Over ${currentOverNo + 1}:` : 'Recent:'}
          </span>
          {thisOverBalls.length > 0 ? (
            thisOverBalls.map((b) => <BallChip key={b.id} ball={b} size="xs" />)
          ) : (
            <span className="text-xs text-[var(--text-muted)]">Awaiting first delivery</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {thisOverBalls.length > 0 && (
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--text)]">
              = {thisOverRuns}
            </span>
          )}
          {nextIsFreeHit && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              <Zap className="h-3 w-3" />
              <span>Free Hit</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
