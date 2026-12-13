import { Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { BattingLine, BowlingLine } from '../../lib/cricketEngine'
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
  nextIsFreeHit?: boolean
  compact?: boolean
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
  nextIsFreeHit = false,
  compact = false,
}: LiveMiniScorecardProps) {
  const sName = striker?.name ?? strikerNameFallback
  const nsName = nonStriker?.name ?? nonStrikerNameFallback
  const bwName = bowler?.name ?? bowlerNameFallback

  if (compact) {
    return (
      <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2 ds-small tabular-nums">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold text-[var(--text)] truncate">
              <span style={{ color: 'var(--primary)' }}>● </span>
              {sName ? `${sName}*` : 'Batter TBA'}{' '}
              {striker ? `${striker.runs} (${striker.balls})` : '0 (0)'}
            </p>
            {nsName && (
              <p className="text-[var(--text-muted)] truncate">
                {nsName} {nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : '0 (0)'}
              </p>
            )}
          </div>
          {bwName && (
            <div className="text-right shrink-0">
              <p className="font-semibold text-[var(--text)]">{bwName}</p>
              <p className="text-[var(--text-muted)]">
                {bowler
                  ? `${bowler.oversDisplay}-${bowler.maidens}-${bowler.runsConceded}-${bowler.wickets}`
                  : '0.0-0-0-0'}
              </p>
            </div>
          )}
        </div>

        {recentBalls.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] mr-1">
              Recent:
            </span>
            {recentBalls.slice(-6).map((b) => (
              <BallChip key={b.id} ball={b} size="xs" />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3 tabular-nums">
      {/* Broadcast Batters Mini-Table */}
      <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)]">
        <table className="w-full text-left ds-small">
          <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-3 py-2">Batter</th>
              <th className="px-2 py-2 text-right">R</th>
              <th className="px-2 py-2 text-right">B</th>
              <th className="px-2 py-2 text-right">4s</th>
              <th className="px-2 py-2 text-right">6s</th>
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
                        className="truncate hover:underline"
                      >
                        {sName} *
                      </Link>
                    ) : (
                      <span className="truncate">{sName} *</span>
                    )}
                  </div>
                </td>
                <td className="px-2 py-2.5 text-right font-bold text-[var(--text)]">
                  {striker?.runs ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {striker?.balls ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {striker?.fours ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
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
                  <div className="pl-3.5 min-w-0 truncate">
                    {nonStrikerId ? (
                      <Link
                        to={`/players/${nonStrikerId}`}
                        className="truncate hover:underline"
                      >
                        {nsName}
                      </Link>
                    ) : (
                      <span>{nsName}</span>
                    )}
                  </div>
                </td>
                <td className="px-2 py-2.5 text-right font-semibold text-[var(--text)]">
                  {nonStriker?.runs ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {nonStriker?.balls ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {nonStriker?.fours ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {nonStriker?.sixes ?? 0}
                </td>
                <td className="px-3 py-2.5 text-right text-[var(--text-muted)]">
                  {nonStriker ? nonStriker.strikeRate.toFixed(1) : '0.0'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Broadcast Bowler Mini-Table */}
      <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)]">
        <table className="w-full text-left ds-small">
          <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-3 py-2">Bowler</th>
              <th className="px-2 py-2 text-right">O</th>
              <th className="px-2 py-2 text-right">M</th>
              <th className="px-2 py-2 text-right">R</th>
              <th className="px-2 py-2 text-right">W</th>
              <th className="px-3 py-2 text-right">Econ</th>
            </tr>
          </thead>
          <tbody>
            {bwName ? (
              <tr>
                <td className="px-3 py-2.5 font-semibold text-[var(--text)]">
                  {bowlerId ? (
                    <Link to={`/players/${bowlerId}`} className="truncate hover:underline">
                      {bwName}
                    </Link>
                  ) : (
                    <span>{bwName}</span>
                  )}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {bowler?.oversDisplay ?? '0.0'}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {bowler?.maidens ?? 0}
                </td>
                <td className="px-2 py-2.5 text-right text-[var(--text-muted)]">
                  {bowler?.runsConceded ?? 0}
                </td>
                <td
                  className="px-2 py-2.5 text-right font-bold"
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
      </div>

      {/* Recent Balls & Free Hit Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Recent Balls:
          </span>
          {recentBalls.length > 0 ? (
            recentBalls.slice(-6).map((b) => <BallChip key={b.id} ball={b} size="xs" />)
          ) : (
            <span className="ds-small text-[var(--text-muted)]">Awaiting delivery</span>
          )}
        </div>

        {nextIsFreeHit && (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
          >
            <Zap className="h-3 w-3" />
            <span>Free Hit</span>
          </span>
        )}
      </div>
    </div>
  )
}
