import { Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { formatBallShortLabel } from '../../lib/cricketEngine'
import type {
  TournamentBall,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentTeam,
} from '../../types/tournament'
import { WICKET_LABELS } from '../../types/tournament'

export function BallChip({
  ball,
  size = 'sm',
}: {
  ball: TournamentBall
  size?: 'xs' | 'sm' | 'lg'
}) {
  const label = formatBallShortLabel(ball)
  const chipStyle = ball.is_wicket
    ? { backgroundColor: 'var(--wicket)', color: '#FFFFFF', borderColor: 'transparent' }
    : ball.runs_bat === 6
      ? { backgroundColor: 'var(--six)', color: '#FFFFFF', borderColor: 'transparent' }
      : ball.runs_bat === 4
        ? { backgroundColor: 'var(--four)', color: '#FFFFFF', borderColor: 'transparent' }
        : ball.extras_type !== 'none'
          ? {
              backgroundColor: 'var(--warning-soft)',
              color: 'var(--warning)',
              borderColor: 'var(--warning)',
            }
          : {
              backgroundColor: 'var(--surface-2)',
              color: 'var(--text)',
              borderColor: 'var(--border)',
            }

  const sizeClass =
    size === 'lg'
      ? 'h-11 min-w-[44px] rounded-xl px-2.5 font-display text-lg'
      : size === 'xs'
        ? 'h-7 min-w-[28px] rounded-full px-1.5 text-[11px]'
        : 'h-8 min-w-[32px] rounded-full px-2 text-xs'

  return (
    <span
      style={chipStyle}
      className={`inline-flex items-center justify-center border font-bold tabular-nums shrink-0 ${sizeClass}`}
    >
      {label}
    </span>
  )
}

export function SoundToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={enabled ? 'Mute event sound effects' : 'Enable event sound effects'}
      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors"
      style={
        enabled
          ? {
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }
          : {
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface-2)',
              color: 'var(--text-muted)',
            }
      }
    >
      {enabled ? <Volume2 className="h-4 w-4 shrink-0" /> : <VolumeX className="h-4 w-4 shrink-0" />}
      <span className="hidden sm:inline">{enabled ? 'Sound On' : 'Sound Off'}</span>
    </button>
  )
}

function playEventChime(kind: 'four' | 'six' | 'wicket' | 'milestone' | 'win') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const freqs =
      kind === 'wicket'
        ? [340, 220]
        : kind === 'six' || kind === 'win'
          ? [523, 659, 784]
          : [440, 587]

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = kind === 'wicket' ? 'sawtooth' : 'triangle'
      osc.frequency.setValueAtTime(f, now + idx * 0.1)
      gain.gain.setValueAtTime(0.08, now + idx * 0.1)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.1)
      osc.stop(now + idx * 0.1 + 0.26)
    })
  } catch {
    // Ignore Web Audio restrictions
  }
}

type LiveEventPayload =
  | { kind: 'four'; teamColor: string; batterName: string }
  | { kind: 'six'; teamColor: string; batterName: string }
  | { kind: 'wicket'; batterName: string; howOut: string; bowlerName: string }
  | { kind: 'fifty' | 'hundred'; batterName: string; runs: number }
  | { kind: 'five_for'; bowlerName: string; wickets: number }
  | { kind: 'hat_trick'; bowlerName: string }
  | { kind: 'free_hit' }
  | { kind: 'extra_tag'; label: 'WIDE' | 'NO BALL' }
  | { kind: 'innings_end'; teamName: string; scoreText: string }
  | { kind: 'match_win'; teamName: string; teamColor: string; summary: string }

interface LiveEventOverlayProps {
  match: TournamentMatch | null
  innings: TournamentInnings | null
  balls: TournamentBall[]
  players: TournamentPlayer[]
  teams: TournamentTeam[]
  soundEnabled: boolean
}

export function LiveEventOverlay({
  match,
  innings,
  balls,
  players,
  teams,
  soundEnabled,
}: LiveEventOverlayProps) {
  const [queue, setQueue] = useState<LiveEventPayload[]>([])
  const [activeEvent, setActiveEvent] = useState<LiveEventPayload | null>(null)

  const initializedForMatchRef = useRef<string | null>(null)
  const seenBallIdsRef = useRef<Set<string>>(new Set())
  const seenInningsDoneRef = useRef<Set<string>>(new Set())
  const seenMatchWinRef = useRef<Set<string>>(new Set())

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])

  // Track new live events cleanly without replaying history on initial load/refresh
  useEffect(() => {
    if (!match) return

    if (initializedForMatchRef.current !== match.id) {
      initializedForMatchRef.current = match.id
      seenBallIdsRef.current = new Set(balls.map((b) => b.id))
      seenInningsDoneRef.current = new Set(
        innings && innings.status === 'completed' ? [innings.id] : []
      )
      seenMatchWinRef.current = new Set(match.status === 'completed' ? [match.id] : [])
      return
    }

    const sorted = [...balls].sort((a, b) => a.sequence_no - b.sequence_no)
    const newEvents: LiveEventPayload[] = []
    const batTeamColor =
      (innings ? teamMap.get(innings.batting_team_id)?.color : null) ?? '#2563EB'

    for (let idx = 0; idx < sorted.length; idx++) {
      const b = sorted[idx]
      if (seenBallIdsRef.current.has(b.id)) continue
      seenBallIdsRef.current.add(b.id)

      const batterName = playerMap.get(b.batsman_id)?.name ?? 'Batter'
      const bowlerName = playerMap.get(b.bowler_id)?.name ?? 'Bowler'

      // Compute batter runs before & after this ball for 50 / 100 check
      let prevBatRuns = 0
      let bowlerWicketsBefore = 0
      const bowlerRecentLegalBalls: TournamentBall[] = []
      for (let j = 0; j < idx; j++) {
        const prev = sorted[j]
        if (prev.batsman_id === b.batsman_id) prevBatRuns += prev.runs_bat
        if (
          prev.bowler_id === b.bowler_id &&
          prev.is_wicket &&
          prev.wicket_type !== 'run_out' &&
          prev.wicket_type !== 'retired'
        ) {
          bowlerWicketsBefore += 1
        }
        if (prev.bowler_id === b.bowler_id && prev.is_legal) {
          bowlerRecentLegalBalls.push(prev)
        }
      }
      const nextBatRuns = prevBatRuns + b.runs_bat

      if (b.is_wicket) {
        const outName = playerMap.get(b.out_player_id ?? b.batsman_id)?.name ?? batterName
        newEvents.push({
          kind: 'wicket',
          batterName: outName,
          howOut: b.wicket_type ? WICKET_LABELS[b.wicket_type] : 'Out',
          bowlerName,
        })

        const bowlerCredited =
          b.wicket_type !== 'run_out' && b.wicket_type !== 'retired'
        if (bowlerCredited) {
          const totalBowlerWkts = bowlerWicketsBefore + 1
          if (totalBowlerWkts === 5) {
            newEvents.push({ kind: 'five_for', bowlerName, wickets: 5 })
          }
          if (b.is_legal && bowlerRecentLegalBalls.length >= 2) {
            const p1 = bowlerRecentLegalBalls[bowlerRecentLegalBalls.length - 1]
            const p2 = bowlerRecentLegalBalls[bowlerRecentLegalBalls.length - 2]
            const w1 = p1.is_wicket && p1.wicket_type !== 'run_out' && p1.wicket_type !== 'retired'
            const w2 = p2.is_wicket && p2.wicket_type !== 'run_out' && p2.wicket_type !== 'retired'
            if (w1 && w2) {
              newEvents.push({ kind: 'hat_trick', bowlerName })
            }
          }
        }
      } else if (b.runs_bat === 6) {
        newEvents.push({ kind: 'six', teamColor: batTeamColor, batterName })
      } else if (b.runs_bat === 4) {
        newEvents.push({ kind: 'four', teamColor: batTeamColor, batterName })
      } else if (b.extras_type === 'noball') {
        newEvents.push({ kind: 'extra_tag', label: 'NO BALL' })
      } else if (b.extras_type === 'wide') {
        newEvents.push({ kind: 'extra_tag', label: 'WIDE' })
      }

      if (b.extras_type === 'noball' && match.free_hit_on_noball) {
        newEvents.push({ kind: 'free_hit' })
      }

      if (prevBatRuns < 100 && nextBatRuns >= 100) {
        newEvents.push({ kind: 'hundred', batterName, runs: nextBatRuns })
      } else if (prevBatRuns < 50 && nextBatRuns >= 50) {
        newEvents.push({ kind: 'fifty', batterName, runs: nextBatRuns })
      }
    }

    if (innings && innings.status === 'completed' && !seenInningsDoneRef.current.has(innings.id)) {
      seenInningsDoneRef.current.add(innings.id)
      const batName = teamMap.get(innings.batting_team_id)?.name ?? 'Batting Team'
      newEvents.push({
        kind: 'innings_end',
        teamName: batName,
        scoreText: `${innings.total_runs}/${innings.wickets}`,
      })
    }

    if (match.status === 'completed' && !seenMatchWinRef.current.has(match.id)) {
      seenMatchWinRef.current.add(match.id)
      const winTeam = match.winner_team_id ? teamMap.get(match.winner_team_id) : null
      newEvents.push({
        kind: 'match_win',
        teamName: winTeam?.name ?? 'Match Complete',
        teamColor: winTeam?.color ?? '#F5B700',
        summary: match.result_summary || 'Match Completed',
      })
    }

    if (newEvents.length > 0) {
      queueMicrotask(() => {
        setQueue((prev) => [...prev, ...newEvents])
      })
    }
  }, [match, innings, balls, playerMap, teamMap])

  // Play queued events sequentially (1.9s each)
  useEffect(() => {
    if (activeEvent || queue.length === 0) return
    const next = queue[0]
    const showTimer = window.setTimeout(() => {
      setActiveEvent(next)
      setQueue((prev) => prev.slice(1))

      if (soundEnabled) {
        if (next.kind === 'wicket') playEventChime('wicket')
        else if (next.kind === 'six') playEventChime('six')
        else if (next.kind === 'four') playEventChime('four')
        else if (next.kind === 'match_win') playEventChime('win')
        else if (next.kind === 'fifty' || next.kind === 'hundred' || next.kind === 'hat_trick' || next.kind === 'five_for') {
          playEventChime('milestone')
        }
      }
    }, 20)
    return () => window.clearTimeout(showTimer)
  }, [activeEvent, queue, soundEnabled])

  useEffect(() => {
    if (!activeEvent) return
    const duration = activeEvent.kind === 'match_win' ? 2500 : 1850
    const hideTimer = window.setTimeout(() => {
      setActiveEvent(null)
    }, duration)
    return () => window.clearTimeout(hideTimer)
  }, [activeEvent])

  if (!activeEvent) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"
    >
      {activeEvent.kind === 'four' && (
        <div
          className="animate-celebrate-in relative w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border-2 px-6 py-4 text-center"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--four)',
          }}
        >
          <div
            className="animate-boundary-race absolute top-1/2 left-0 h-5 w-5 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: 'var(--four)' }}
          />
          <p
            className="font-display text-5xl font-bold uppercase tracking-[0.02em]"
            style={{ color: 'var(--four)' }}
          >
            FOUR!
          </p>
          <p className="ds-small font-semibold uppercase tracking-wider text-[var(--text)] mt-1">
            {activeEvent.batterName} races it to the boundary
          </p>
        </div>
      )}

      {activeEvent.kind === 'six' && (
        <div
          className="animate-celebrate-in relative w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border-2 px-6 py-5 text-center"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--six)',
          }}
        >
          <div
            className="animate-six-launch mx-auto mb-1 h-4 w-4 rounded-full"
            style={{ backgroundColor: 'var(--six)' }}
          />
          <p
            className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-[0.02em]"
            style={{ color: 'var(--six)' }}
          >
            SIX!
          </p>
          <p
            className="ds-small font-semibold uppercase tracking-wider mt-1"
            style={{ color: 'var(--accent)' }}
          >
            Maximum by {activeEvent.batterName}!
          </p>
        </div>
      )}

      {activeEvent.kind === 'wicket' && (
        <div
          className="animate-celebrate-in w-full max-w-md rounded-[var(--radius-card)] border-2 px-6 py-4 text-center"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--wicket)',
          }}
        >
          <div className="animate-wicket-shake mx-auto mb-1 inline-flex items-end gap-1.5">
            <span className="h-5 w-1 rounded-t" style={{ backgroundColor: 'var(--accent)' }} />
            <span
              className="h-5 w-1 rounded-t -rotate-12"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span
              className="h-5 w-1 rounded-t rotate-12"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          </div>
          <p
            className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-[0.02em]"
            style={{ color: 'var(--wicket)' }}
          >
            WICKET!
          </p>
          <p className="text-base font-bold text-[var(--text)] mt-0.5">{activeEvent.batterName}</p>
          <p className="ds-small text-[var(--text-muted)]">
            {activeEvent.howOut} • b {activeEvent.bowlerName}
          </p>
        </div>
      )}

      {(activeEvent.kind === 'fifty' || activeEvent.kind === 'hundred') && (
        <div
          className="animate-celebrate-in w-full max-w-sm rounded-[var(--radius-card)] border-2 px-5 py-3.5 text-center"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--accent)' }}
        >
          <Sparkles className="mx-auto h-5 w-5" style={{ color: 'var(--accent)' }} />
          <p
            className="font-display text-3xl font-bold uppercase"
            style={{ color: 'var(--accent)' }}
          >
            {activeEvent.kind === 'hundred' ? 'CENTURY! 100*' : 'FIFTY! 50*'}
          </p>
          <p className="ds-small font-semibold text-[var(--text)]">
            {activeEvent.batterName} ({activeEvent.runs})
          </p>
        </div>
      )}

      {activeEvent.kind === 'five_for' && (
        <div
          className="animate-celebrate-in w-full max-w-sm rounded-[var(--radius-card)] border-2 px-5 py-3.5 text-center"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--six)' }}
        >
          <p
            className="font-display text-3xl font-bold uppercase"
            style={{ color: 'var(--six)' }}
          >
            5-WICKET HAUL!
          </p>
          <p className="ds-small font-semibold text-[var(--text)]">{activeEvent.bowlerName}</p>
        </div>
      )}

      {activeEvent.kind === 'hat_trick' && (
        <div
          className="animate-celebrate-in w-full max-w-sm rounded-[var(--radius-card)] border-2 px-5 py-3.5 text-center"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--wicket)' }}
        >
          <p
            className="font-display text-4xl font-bold uppercase"
            style={{ color: 'var(--accent)' }}
          >
            HAT-TRICK!
          </p>
          <p className="ds-small font-semibold text-[var(--text)]">
            3 in 3 by {activeEvent.bowlerName}!
          </p>
        </div>
      )}

      {activeEvent.kind === 'free_hit' && (
        <div
          className="animate-celebrate-in rounded-full border-2 px-5 py-2 text-center"
          style={{
            backgroundColor: 'var(--accent)',
            borderColor: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
        >
          <p className="font-display text-xl font-bold uppercase flex items-center gap-1.5">
            <Zap className="h-4 w-4" />
            <span>FREE HIT NEXT BALL!</span>
          </p>
        </div>
      )}

      {activeEvent.kind === 'extra_tag' && (
        <div
          className="animate-celebrate-in rounded-full border px-4 py-1.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--warning)',
          }}
        >
          <p
            className="font-display text-lg font-bold uppercase"
            style={{ color: 'var(--warning)' }}
          >
            {activeEvent.label}
          </p>
        </div>
      )}

      {activeEvent.kind === 'innings_end' && (
        <div
          className="animate-celebrate-in w-full max-w-sm rounded-[var(--radius-card)] border px-5 py-3.5 text-center"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--accent)' }}
        >
          <p
            className="font-display text-2xl font-bold uppercase"
            style={{ color: 'var(--accent)' }}
          >
            END OF INNINGS
          </p>
          <p className="ds-small font-semibold text-[var(--text)]">
            {activeEvent.teamName}: {activeEvent.scoreText}
          </p>
        </div>
      )}

      {activeEvent.kind === 'match_win' && (
        <div
          className="animate-celebrate-in relative w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border-2 px-6 py-5 text-center"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: activeEvent.teamColor,
          }}
        >
          {['#F5B301', '#22C55E', '#3B82F6', '#A855F7', '#F5B301', '#22C55E'].map((c, idx) => (
            <span
              key={idx}
              className="animate-confetti-fall absolute top-0 h-2.5 w-2.5 rounded-sm"
              style={{
                backgroundColor: c,
                left: `${12 + idx * 15}%`,
                animationDelay: `${idx * 0.12}s`,
              }}
            />
          ))}
          <Trophy className="mx-auto h-8 w-8" style={{ color: 'var(--accent)' }} />
          <p className="font-display text-3xl sm:text-4xl font-bold uppercase text-[var(--text)] mt-1">
            {activeEvent.teamName}
          </p>
          <p className="text-sm font-bold mt-0.5" style={{ color: 'var(--primary)' }}>
            {activeEvent.summary}
          </p>
        </div>
      )}
    </div>
  )
}
