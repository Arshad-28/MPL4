import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  Edit3,
  Gavel,
  Image as ImageIcon,
  Loader2,
  Play,
  Trophy,
  Undo2,
  Wifi,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  adminAcquireScorerLock,
  adminCompleteMatch,
  adminCreateOrStartMatch,
  adminDeleteBall,
  adminInsertBall,
  adminLogAudit,
  adminStartNextInnings,
  adminUpdateBall,
  adminUpdateInningsCrease,
} from '../../lib/api'
import {
  computeInningsSummary,
  computeNextStrikersAfterBall,
  formatBallShortLabel,
  formatOvers,
  formatRunRate,
  getDefaultMaxOversPerBowler,
} from '../../lib/cricketEngine'
import { AutoBannerModal } from '../tournament/AutoBannerModal'
import { BallChip } from '../tournament/LiveEventOverlay'
import {
  type ExtrasType,
  type MatchResultType,
  type TournamentBall,
  type TournamentSnapshot,
  WICKET_LABELS,
  WICKET_TYPES,
  type WicketType,
} from '../../types/tournament'

interface LiveScoringPanelProps {
  snapshot: TournamentSnapshot
  initialFixtureId?: string | null
  onRefresh: () => Promise<void>
}

interface QueuedBallOp {
  localId: string
  ball: Omit<TournamentBall, 'id' | 'created_at'>
  creaseNext: {
    inningsId: string
    striker_id: string | null
    non_striker_id: string | null
    current_bowler_id: string | null
  }
}

const QUEUE_STORAGE_KEY = 'mpl4_scoring_queue_v1'

function loadQueue(): QueuedBallOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as QueuedBallOp[]) : []
  } catch {
    return []
  }
}

function saveQueue(q: QueuedBallOp[]) {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(q))
  } catch {
    // Ignore storage quota errors
  }
}

export function LiveScoringPanel({
  snapshot,
  initialFixtureId,
  onRefresh,
}: LiveScoringPanelProps) {
  const [scorerSessionId] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess-${Date.now()}`
  )

  const [lastPropFixtureId, setLastPropFixtureId] = useState<string | null | undefined>(
    initialFixtureId
  )
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>(() => {
    if (initialFixtureId && snapshot.fixtures.some((f) => f.id === initialFixtureId)) {
      return initialFixtureId
    }
    const live = snapshot.fixtures.find((f) => f.status === 'live')
    const next = snapshot.fixtures.find((f) => f.status === 'scheduled')
    return live?.id ?? next?.id ?? snapshot.fixtures[0]?.id ?? ''
  })

  if (initialFixtureId !== lastPropFixtureId) {
    setLastPropFixtureId(initialFixtureId)
    if (initialFixtureId && snapshot.fixtures.some((f) => f.id === initialFixtureId)) {
      setSelectedFixtureId(initialFixtureId)
    }
  }

  const fixture = useMemo(
    () =>
      snapshot.fixtures.find((f) => f.id === selectedFixtureId) ??
      snapshot.fixtures[0] ??
      null,
    [snapshot.fixtures, selectedFixtureId]
  )

  const match = useMemo(
    () => (fixture ? snapshot.matches.find((m) => m.fixture_id === fixture.id) ?? null : null),
    [fixture, snapshot.matches]
  )

  const matchInnings = useMemo(
    () =>
      match
        ? snapshot.innings
            .filter((i) => i.match_id === match.id)
            .sort((a, b) => a.innings_no - b.innings_no)
        : [],
    [match, snapshot.innings]
  )

  const activeInnings = useMemo(
    () =>
      match
        ? matchInnings.find((i) => i.innings_no === match.current_innings_no) ??
          matchInnings[matchInnings.length - 1] ??
          null
        : null,
    [match, matchInnings]
  )

  const activeBalls = useMemo(
    () =>
      activeInnings
        ? snapshot.balls
            .filter((b) => b.innings_id === activeInnings.id)
            .sort((a, b) => a.sequence_no - b.sequence_no)
        : [],
    [activeInnings, snapshot.balls]
  )

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  )

  const inningsSummary = useMemo(() => {
    if (!match || !activeInnings) return null
    return computeInningsSummary(activeInnings, activeBalls, snapshot.players, match)
  }, [match, activeInnings, activeBalls, snapshot.players])

  // Concurrency & Sync State
  const [lockWarning, setLockWarning] = useState<string | null>(null)
  const [syncState, setSyncState] = useState<'saved' | 'saving' | 'queued'>('saved')
  const [queue, setQueue] = useState<QueuedBallOp[]>(loadQueue)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState<
    'swap' | 'undo' | 'start_next_innings' | 'finalize_match' | 'no_result' | null
  >(null)
  const [bannerOpen, setBannerOpen] = useState(false)

  // Match Setup State
  const [setupOvers, setSetupOvers] = useState(String(snapshot.settings.overs_per_innings || 8))
  const [setupWideRuns, setSetupWideRuns] = useState(String(snapshot.settings.wide_runs ?? 1))
  const [setupNoballRuns, setSetupNoballRuns] = useState(
    String(snapshot.settings.noball_runs ?? 1)
  )
  const [setupFreeHit, setSetupFreeHit] = useState(snapshot.settings.free_hit_on_noball ?? true)
  const [setupMaxBowlerOvers, setSetupMaxBowlerOvers] = useState(
    String(
      snapshot.settings.max_overs_per_bowler ??
        getDefaultMaxOversPerBowler(snapshot.settings.overs_per_innings || 8)
    )
  )
  const [tossWinnerId, setTossWinnerId] = useState('')
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat')
  const [teamAXi, setTeamAXi] = useState<string[]>([])
  const [teamBXi, setTeamBXi] = useState<string[]>([])
  const [openStriker, setOpenStriker] = useState('')
  const [openNonStriker, setOpenNonStriker] = useState('')
  const [openBowler, setOpenBowler] = useState('')

  // Scoring sheets (Extras / Wicket / Edit Ball / Innings Break / Complete Match)
  const [extraSheet, setExtraSheet] = useState<ExtrasType | null>(null)
  const [extraAdditionalRuns, setExtraAdditionalRuns] = useState(0)
  const [wicketSheet, setWicketSheet] = useState(false)
  const [wType, setWType] = useState<WicketType>('caught')
  const [wOutPlayerId, setWOutPlayerId] = useState('')
  const [wFielderId, setWFielderId] = useState('')
  const [wRunsCompleted, setWRunsCompleted] = useState(0)

  const [nextBatterId, setNextBatterId] = useState('')
  const [nextBowlerId, setNextBowlerId] = useState('')

  // Next innings setup
  const [inn2Striker, setInn2Striker] = useState('')
  const [inn2NonStriker, setInn2NonStriker] = useState('')
  const [inn2Bowler, setInn2Bowler] = useState('')
  const [potmId, setPotmId] = useState('')

  // Ball Correction modal
  const [editingBall, setEditingBall] = useState<TournamentBall | null>(null)
  const [editBallRunsBat, setEditBallRunsBat] = useState('0')
  const [editBallExtrasType, setEditBallExtrasType] = useState<ExtrasType>('none')
  const [editBallExtrasRuns, setEditBallExtrasRuns] = useState('0')
  const [editBallIsWicket, setEditBallIsWicket] = useState(false)
  const [editBallWicketType, setEditBallWicketType] = useState<WicketType>('caught')

  // Acquire & maintain scorer lock for live match
  useEffect(() => {
    if (!match || match.status !== 'live') return

    let active = true
    const checkLock = async (force = false) => {
      try {
        const res = await adminAcquireScorerLock(match.id, scorerSessionId, force)
        if (!active) return
        if (res.locked_by_other) {
          setLockWarning(
            'Warning: Another organiser session scored this match recently. Avoid simultaneous scoring or take over explicitly.'
          )
        } else {
          setLockWarning(null)
        }
      } catch {
        // Ignore transient offline lock check errors
      }
    }

    void checkLock(false)
    const heartbeat = window.setInterval(() => {
      void checkLock(false)
    }, 30000)
    return () => {
      active = false
      window.clearInterval(heartbeat)
    }
  }, [match, scorerSessionId])

  const activeLockWarning = match?.status === 'live' ? lockWarning : null

  // Flush offline queued balls automatically when network returns
  const flushQueue = useCallback(async () => {
    const current = loadQueue()
    if (current.length === 0) return

    setSyncState('saving')
    const remaining: QueuedBallOp[] = []
    for (let i = 0; i < current.length; i++) {
      const item = current[i]
      try {
        await adminInsertBall(item.ball)
        await adminUpdateInningsCrease(item.creaseNext.inningsId, {
          striker_id: item.creaseNext.striker_id,
          non_striker_id: item.creaseNext.non_striker_id,
          current_bowler_id: item.creaseNext.current_bowler_id,
        })
      } catch {
        remaining.push(...current.slice(i))
        break
      }
    }
    saveQueue(remaining)
    setQueue(remaining)
    setSyncState(remaining.length > 0 ? 'queued' : 'saved')
    if (remaining.length < current.length) {
      await onRefresh()
    }
  }, [onRefresh])

  useEffect(() => {
    const onOnline = () => {
      void flushQueue()
    }
    window.addEventListener('online', onOnline)
    const retryTimer = window.setInterval(() => {
      if (loadQueue().length > 0) void flushQueue()
    }, 6000)
    return () => {
      window.removeEventListener('online', onOnline)
      window.clearInterval(retryTimer)
    }
  }, [flushQueue])

  // Squads for selected fixture
  const teamAPlayers = useMemo(() => {
    if (!fixture) return []
    return snapshot.players.filter(
      (p) => p.team_id === fixture.team_a_id && p.is_demo === fixture.is_demo
    )
  }, [fixture, snapshot.players])

  const teamBPlayers = useMemo(() => {
    if (!fixture) return []
    return snapshot.players.filter(
      (p) => p.team_id === fixture.team_b_id && p.is_demo === fixture.is_demo
    )
  }, [fixture, snapshot.players])

  const effTossWinnerId =
    tossWinnerId &&
    fixture &&
    (tossWinnerId === fixture.team_a_id || tossWinnerId === fixture.team_b_id)
      ? tossWinnerId
      : fixture?.team_a_id ?? ''

  const effTeamAXi =
    teamAXi.length > 0 && teamAXi.every((id) => teamAPlayers.some((p) => p.id === id))
      ? teamAXi
      : teamAPlayers.slice(0, 11).map((p) => p.id)

  const effTeamBXi =
    teamBXi.length > 0 && teamBXi.every((id) => teamBPlayers.some((p) => p.id === id))
      ? teamBXi
      : teamBPlayers.slice(0, 11).map((p) => p.id)

  const batFirstIsA = fixture
    ? (tossDecision === 'bat' && effTossWinnerId === fixture.team_a_id) ||
      (tossDecision === 'bowl' && effTossWinnerId === fixture.team_b_id)
    : true
  const effBatPool = batFirstIsA ? effTeamAXi : effTeamBXi
  const effBowlPool = batFirstIsA ? effTeamBXi : effTeamAXi
  const effOpenStriker =
    openStriker && effBatPool.includes(openStriker) ? openStriker : effBatPool[0] ?? ''
  const effOpenNonStriker =
    openNonStriker && effBatPool.includes(openNonStriker) && openNonStriker !== effOpenStriker
      ? openNonStriker
      : effBatPool.find((id) => id !== effOpenStriker) ?? ''
  const effOpenBowler =
    openBowler && effBowlPool.includes(openBowler)
      ? openBowler
      : effBowlPool[effBowlPool.length - 1] ?? effBowlPool[0] ?? ''

  // Record a ball cleanly with weak-network queue protection
  async function recordDelivery(opts: {
    runsBat: number
    extrasType: ExtrasType
    extrasRuns: number
    isWicket: boolean
    wicketType: WicketType | null
    outPlayerId: string | null
    fielderId: string | null
  }) {
    if (!match || !activeInnings || !inningsSummary) return
    if (!activeInnings.striker_id || !activeInnings.non_striker_id || !activeInnings.current_bowler_id) {
      setError('Select striker, non-striker, and bowler before scoring.')
      return
    }
    if (inningsSummary.isInningsOver) {
      setError('This innings is already complete.')
      return
    }

    setError(null)
    const isLegal = opts.extrasType !== 'wide' && opts.extrasType !== 'noball'
    const legalAfter = inningsSummary.legalBalls + (isLegal ? 1 : 0)
    const overNo = Math.floor(inningsSummary.legalBalls / 6)
    const ballInOver = (inningsSummary.legalBalls % 6) + 1
    const seqNo = (activeBalls[activeBalls.length - 1]?.sequence_no ?? 0) + 1

    const strikerName = playerMap.get(activeInnings.striker_id)?.name ?? 'Batter'
    const bowlerName = playerMap.get(activeInnings.current_bowler_id)?.name ?? 'Bowler'
    const commParts = [`${bowlerName} to ${strikerName}`]
    if (opts.isWicket) {
      commParts.push(`OUT (${WICKET_LABELS[opts.wicketType ?? 'bowled']})`)
    } else if (opts.extrasType !== 'none') {
      commParts.push(`${opts.extrasType.toUpperCase()} +${opts.runsBat + opts.extrasRuns}`)
    } else if (opts.runsBat === 4) {
      commParts.push('FOUR!')
    } else if (opts.runsBat === 6) {
      commParts.push('SIX!')
    } else {
      commParts.push(`${opts.runsBat} run${opts.runsBat === 1 ? '' : 's'}`)
    }

    const ballPayload: Omit<TournamentBall, 'id' | 'created_at'> = {
      match_id: match.id,
      innings_id: activeInnings.id,
      sequence_no: seqNo,
      over_no: overNo,
      ball_in_over: ballInOver,
      is_legal: isLegal,
      batsman_id: activeInnings.striker_id,
      non_striker_id: activeInnings.non_striker_id,
      bowler_id: activeInnings.current_bowler_id,
      runs_bat: opts.runsBat,
      extras_type: opts.extrasType,
      extras_runs: opts.extrasRuns,
      is_wicket: opts.isWicket,
      wicket_type: opts.wicketType,
      out_player_id: opts.outPlayerId,
      fielder_id: opts.fielderId,
      is_free_hit: inningsSummary.nextIsFreeHit,
      is_edited: false,
      commentary: commParts.join(' — '),
      is_demo: match.is_demo,
    }

    const nextCrease = computeNextStrikersAfterBall({
      strikerId: activeInnings.striker_id,
      nonStrikerId: activeInnings.non_striker_id,
      runsBat: opts.runsBat,
      extrasType: opts.extrasType,
      extrasRuns: opts.extrasRuns,
      wideBaseRuns: match.wide_runs,
      noballBaseRuns: match.noball_runs,
      legalBallsAfter: legalAfter,
      isLegal,
      isWicket: opts.isWicket,
      outPlayerId: opts.outPlayerId,
    })

    const nextBowler =
      isLegal && legalAfter % 6 === 0 ? null : activeInnings.current_bowler_id

    setSyncState('saving')
    try {
      await adminInsertBall(ballPayload)
      await adminUpdateInningsCrease(activeInnings.id, {
        striker_id: nextCrease.strikerId,
        non_striker_id: nextCrease.nonStrikerId,
        current_bowler_id: nextBowler,
      })
      setExtraSheet(null)
      setExtraAdditionalRuns(0)
      setWicketSheet(false)
      setWRunsCompleted(0)
      setSyncState('saved')
      await onRefresh()
    } catch {
      // Queue offline cleanly so delivery is never lost
      const item: QueuedBallOp = {
        localId: `${Date.now()}-${seqNo}`,
        ball: ballPayload,
        creaseNext: {
          inningsId: activeInnings.id,
          striker_id: nextCrease.strikerId,
          non_striker_id: nextCrease.nonStrikerId,
          current_bowler_id: nextBowler,
        },
      }
      const nextQ = [...loadQueue(), item]
      saveQueue(nextQ)
      setQueue(nextQ)
      setSyncState('queued')
      setError('Weak connection: ball saved to offline queue and will auto-sync.')
    }
  }

  async function handleUndoLastBall() {
    if (!activeInnings || activeBalls.length === 0) return
    const last = activeBalls[activeBalls.length - 1]
    setBusy(true)
    setError(null)
    try {
      await adminDeleteBall(last.id)
      // Restore crease to who faced the undone delivery
      await adminUpdateInningsCrease(activeInnings.id, {
        striker_id: last.batsman_id,
        non_striker_id: last.non_striker_id,
        current_bowler_id: last.bowler_id,
      })
      await adminLogAudit('UNDO_BALL', 'ball', last.id, { match_id: match?.id, seq: last.sequence_no }, match?.is_demo)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Undo failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSwapStrike() {
    if (!activeInnings) return
    await adminUpdateInningsCrease(activeInnings.id, {
      striker_id: activeInnings.non_striker_id,
      non_striker_id: activeInnings.striker_id,
    })
    await onRefresh()
  }

  async function handleStartMatch() {
    if (!fixture) return
    setError(null)
    if (effTeamAXi.length < 2 || effTeamBXi.length < 2) {
      setError('Pick at least 2 players in Playing XI for both teams.')
      return
    }
    if (!effOpenStriker || !effOpenNonStriker || effOpenStriker === effOpenNonStriker || !effOpenBowler) {
      setError('Select opening striker, non-striker, and opening bowler.')
      return
    }

    setBusy(true)
    try {
      const overs = Math.max(1, Number(setupOvers) || 8)
      await adminCreateOrStartMatch({
        fixture,
        overs_per_innings: overs,
        wide_runs: Math.max(0, Number(setupWideRuns) || 1),
        noball_runs: Math.max(0, Number(setupNoballRuns) || 1),
        free_hit_on_noball: setupFreeHit,
        max_overs_per_bowler: Math.max(
          1,
          Number(setupMaxBowlerOvers) || getDefaultMaxOversPerBowler(overs)
        ),
        toss_winner_team_id: effTossWinnerId,
        toss_decision: tossDecision,
        team_a_xi: effTeamAXi,
        team_b_xi: effTeamBXi,
        striker_id: effOpenStriker,
        non_striker_id: effOpenNonStriker,
        bowler_id: effOpenBowler,
        scorer_session_id: scorerSessionId,
      })
      await adminLogAudit('MATCH_START', 'fixture', fixture.id, { overs }, fixture.is_demo)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start match.')
    } finally {
      setBusy(false)
    }
  }

  // Active batting & bowling XI lists
  const battingSquadPlayers = useMemo(() => {
    if (!fixture || !match || !activeInnings) return []
    const xiIds =
      activeInnings.batting_team_id === fixture.team_a_id ? match.team_a_xi : match.team_b_xi
    const fallback = snapshot.players.filter(
      (p) => p.team_id === activeInnings.batting_team_id && p.is_demo === fixture.is_demo
    )
    const chosen = xiIds.map((id) => playerMap.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
    return chosen.length >= 2 ? chosen : fallback
  }, [fixture, match, activeInnings, snapshot.players, playerMap])

  const bowlingSquadPlayers = useMemo(() => {
    if (!fixture || !match || !activeInnings) return []
    const xiIds =
      activeInnings.bowling_team_id === fixture.team_a_id ? match.team_a_xi : match.team_b_xi
    const fallback = snapshot.players.filter(
      (p) => p.team_id === activeInnings.bowling_team_id && p.is_demo === fixture.is_demo
    )
    const chosen = xiIds.map((id) => playerMap.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
    return chosen.length >= 2 ? chosen : fallback
  }, [fixture, match, activeInnings, snapshot.players, playerMap])

  const availableNextBatters = useMemo(() => {
    if (!inningsSummary || !activeInnings) return []
    const outIds = new Set(inningsSummary.batting.filter((b) => b.isOut).map((b) => b.playerId))
    return battingSquadPlayers.filter(
      (p) =>
        !outIds.has(p.id) &&
        p.id !== activeInnings.striker_id &&
        p.id !== activeInnings.non_striker_id
    )
  }, [battingSquadPlayers, inningsSummary, activeInnings])

  // Compute match outcome proposal when innings 2 ends
  const proposedResult = useMemo(() => {
    if (!match || matchInnings.length < 2) return null
    const i1 = matchInnings.find((i) => i.innings_no === (match.current_innings_no >= 3 ? 3 : 1))
    const i2 = matchInnings.find((i) => i.innings_no === (match.current_innings_no >= 3 ? 4 : 2))
    if (!i1 || !i2) return null
    const s1 = computeInningsSummary(
      i1,
      snapshot.balls.filter((b) => b.innings_id === i1.id),
      snapshot.players,
      match
    )
    const s2 = computeInningsSummary(
      i2,
      snapshot.balls.filter((b) => b.innings_id === i2.id),
      snapshot.players,
      match
    )
    const t1Name = teamMap.get(i1.batting_team_id)?.name ?? 'Team 1'
    const t2Name = teamMap.get(i2.batting_team_id)?.name ?? 'Team 2'

    if (s2.totalRuns > s1.totalRuns) {
      const xiCount =
        i2.batting_team_id === fixture?.team_a_id ? match.team_a_xi.length : match.team_b_xi.length
      const wktsLeft = Math.max(1, (xiCount || 11) - 1 - s2.wickets)
      return {
        type: (match.current_innings_no >= 3 ? 'super_over' : 'wickets') as MatchResultType,
        winnerId: i2.batting_team_id,
        summary: `${t2Name} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}${
          match.current_innings_no >= 3 ? ' (Super Over)' : ''
        }`,
      }
    }
    if (s1.totalRuns > s2.totalRuns) {
      const margin = s1.totalRuns - s2.totalRuns
      return {
        type: (match.current_innings_no >= 3 ? 'super_over' : 'runs') as MatchResultType,
        winnerId: i1.batting_team_id,
        summary: `${t1Name} won by ${margin} run${margin === 1 ? '' : 's'}${
          match.current_innings_no >= 3 ? ' (Super Over)' : ''
        }`,
      }
    }
    return {
      type: 'tie' as MatchResultType,
      winnerId: null,
      summary: 'Match Tied',
    }
  }, [match, matchInnings, snapshot.balls, snapshot.players, teamMap, fixture])

  return (
    <div className="space-y-4">
      {/* Match Selector & Sync Toast */}
      <div className="ds-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={selectedFixtureId}
          onChange={(e) => setSelectedFixtureId(e.target.value)}
          aria-label="Select match to score"
          className="ds-input flex-1 font-semibold"
        >
          {snapshot.fixtures.length === 0 ? (
            <option value="">No fixtures available — Draw Fixtures first</option>
          ) : (
            snapshot.fixtures.map((f) => {
              const tA = teamMap.get(f.team_a_id)?.short_code ?? 'A'
              const tB = teamMap.get(f.team_b_id)?.short_code ?? 'B'
              return (
                <option key={f.id} value={f.id}>
                  #{f.match_no} • {tA} vs {tB} ({f.status.toUpperCase()})
                  {f.is_demo ? ' [DEMO]' : ''}
                </option>
              )
            })
          )}
        </select>

        <div className="flex items-center gap-2 shrink-0">
          {syncState === 'saved' ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={{
                borderColor: 'var(--primary)',
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
              }}
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>Saved</span>
            </span>
          ) : syncState === 'saving' ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={{
                borderColor: 'var(--warning)',
                backgroundColor: 'var(--warning-soft)',
                color: 'var(--warning)',
              }}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Saving...</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={flushQueue}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
              style={{
                borderColor: 'var(--live)',
                backgroundColor: 'var(--live-soft)',
                color: 'var(--live)',
              }}
            >
              <CloudOff className="h-3.5 w-3.5" />
              <span>Not saved, retrying ({queue.length})</span>
            </button>
          )}
        </div>
      </div>

      {activeLockWarning && (
        <div
          className="ds-card p-3.5 flex flex-wrap items-center justify-between gap-2 ds-small"
          style={{
            borderColor: 'var(--warning)',
            backgroundColor: 'var(--warning-soft)',
            color: 'var(--warning)',
          }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{activeLockWarning}</span>
          </div>
          {match && (
            <button
              type="button"
              onClick={async () => {
                await adminAcquireScorerLock(match.id, scorerSessionId, true)
                setLockWarning(null)
              }}
              className="ds-btn min-h-[40px] px-3 text-xs uppercase"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              Take Over Scoring
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          className="ds-card px-4 py-3 flex items-start gap-2 ds-small"
          style={{
            borderColor: 'var(--live)',
            backgroundColor: 'var(--live-soft)',
            color: 'var(--live)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!fixture ? (
        <div className="ds-card border-dashed py-14 text-center px-4 text-base text-[var(--text-muted)]">
          Draw fixtures first (or load Demo Tournament in Settings) to start live scoring.
        </div>
      ) : !match ? (
        /* MATCH SETUP SCREEN (Toss, Rules, Playing XI, Openers) */
        <section className="ds-card p-4 sm:p-6 space-y-5">
          <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
            <Gavel className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <span>
              Match #{fixture.match_no} Setup: {teamMap.get(fixture.team_a_id)?.short_code} vs{' '}
              {teamMap.get(fixture.team_b_id)?.short_code}
            </span>
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                Overs / Innings
              </label>
              <input
                type="number"
                min={1}
                value={setupOvers}
                onChange={(e) => {
                  setSetupOvers(e.target.value)
                  setSetupMaxBowlerOvers(
                    String(getDefaultMaxOversPerBowler(Number(e.target.value) || 8))
                  )
                }}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                Max Ov / Bowler
              </label>
              <input
                type="number"
                min={1}
                value={setupMaxBowlerOvers}
                onChange={(e) => setSetupMaxBowlerOvers(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                Wide Runs
              </label>
              <input
                type="number"
                min={0}
                value={setupWideRuns}
                onChange={(e) => setSetupWideRuns(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                No-Ball Runs
              </label>
              <input
                type="number"
                min={0}
                value={setupNoballRuns}
                onChange={(e) => setSetupNoballRuns(e.target.value)}
                className="ds-input"
              />
            </div>
            <label className="flex items-center gap-2 ds-small font-semibold text-[var(--text)] pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={setupFreeHit}
                onChange={(e) => setSetupFreeHit(e.target.checked)}
                className="h-5 w-5"
                style={{ accentColor: 'var(--primary)' }}
              />
              <span>Free Hit</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                Toss Winner
              </label>
              <select
                value={effTossWinnerId}
                onChange={(e) => setTossWinnerId(e.target.value)}
                className="ds-input"
              >
                <option value={fixture.team_a_id}>{teamMap.get(fixture.team_a_id)?.name}</option>
                <option value={fixture.team_b_id}>{teamMap.get(fixture.team_b_id)?.name}</option>
              </select>
            </div>
            <div>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                Elected To
              </label>
              <select
                value={tossDecision}
                onChange={(e) => setTossDecision(e.target.value as 'bat' | 'bowl')}
                className="ds-input"
              >
                <option value="bat">Bat First</option>
                <option value="bowl">Bowl First</option>
              </select>
            </div>
          </div>

          {/* Playing XI Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                team: teamMap.get(fixture.team_a_id),
                roster: teamAPlayers,
                selected: effTeamAXi,
                setSelected: setTeamAXi,
              },
              {
                team: teamMap.get(fixture.team_b_id),
                roster: teamBPlayers,
                selected: effTeamBXi,
                setSelected: setTeamBXi,
              },
            ].map(({ team, roster, selected, setSelected }, idx) => (
              <div key={team?.id ?? idx} className="ds-card-raised p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="ds-small font-bold" style={{ color: 'var(--accent)' }}>
                    {team?.name} Playing XI ({selected.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelected(roster.slice(0, 11).map((p) => p.id))}
                    className="ds-small font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    Select First 11
                  </button>
                </div>
                {roster.length === 0 ? (
                  <p className="ds-small" style={{ color: 'var(--live)' }}>
                    No players in this team yet. Add players in &ldquo;Teams &amp; Links&rdquo;
                    first.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {roster.map((p) => {
                      const checked = selected.includes(p.id)
                      return (
                        <label
                          key={p.id}
                          className="flex items-center justify-between rounded-lg px-2 py-1.5 ds-small cursor-pointer hover:bg-[var(--surface)]"
                        >
                          <span className="flex items-center gap-2 text-[var(--text)]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelected((prev) => {
                                  const base = prev.length > 0 ? prev : selected
                                  return base.includes(p.id)
                                    ? base.filter((x) => x !== p.id)
                                    : [...base, p.id]
                                })
                              }
                              className="h-4 w-4"
                              style={{ accentColor: 'var(--primary)' }}
                            />
                            {p.name}
                          </span>
                          <span className="text-[var(--text-muted)]">{p.role}</span>
                        </label>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Openers & Opening Bowler */}
          {(() => {
            const batPool = effBatPool
              .map((id) => playerMap.get(id))
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
            const bowlPool = effBowlPool
              .map((id) => playerMap.get(id))
              .filter((x): x is NonNullable<typeof x> => Boolean(x))

            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                    Striker
                  </label>
                  <select
                    value={effOpenStriker}
                    onChange={(e) => setOpenStriker(e.target.value)}
                    className="ds-input"
                  >
                    <option value="">Select Striker...</option>
                    {batPool.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                    Non-Striker
                  </label>
                  <select
                    value={effOpenNonStriker}
                    onChange={(e) => setOpenNonStriker(e.target.value)}
                    className="ds-input"
                  >
                    <option value="">Select Non-Striker...</option>
                    {batPool.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                    Opening Bowler
                  </label>
                  <select
                    value={effOpenBowler}
                    onChange={(e) => setOpenBowler(e.target.value)}
                    className="ds-input"
                  >
                    <option value="">Select Bowler...</option>
                    {bowlPool.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })()}

          <button
            type="button"
            disabled={busy}
            onClick={handleStartMatch}
            className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            <span>Start Match &amp; Open Live Scoring</span>
          </button>
        </section>
      ) : activeInnings && inningsSummary ? (
        /* LIVE ONE-HAND MOBILE SCORING PAD */
        <div className="space-y-4">
          {/* 1. Sticky Score Header + 2. Batsmen/Bowler Row + 3. Last 6 Balls Chips */}
          <section className="sticky top-[92px] z-20 ds-card p-4 sm:p-5 space-y-3 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="ds-small font-bold uppercase" style={{ color: 'var(--accent)' }}>
                  {activeInnings.is_super_over
                    ? 'Super Over'
                    : `Innings ${activeInnings.innings_no}`}{' '}
                  • {teamMap.get(activeInnings.batting_team_id)?.name}
                </p>
                <div className="flex items-baseline gap-3">
                  <span className="ds-score-hero text-[var(--text)]">
                    {inningsSummary.totalRuns}/{inningsSummary.wickets}
                  </span>
                  <span className="font-display text-xl font-bold text-[var(--text-muted)]">
                    ({inningsSummary.oversDisplay} / {activeInnings.max_overs} ov)
                  </span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <p className="ds-small font-semibold text-[var(--text-muted)]">
                  CRR <strong className="text-[var(--text)]">{inningsSummary.runRate}</strong>
                </p>
                {activeInnings.target_runs !== null && (
                  <p className="ds-small font-bold" style={{ color: 'var(--primary)' }}>
                    Target {activeInnings.target_runs} • Need{' '}
                    {Math.max(0, activeInnings.target_runs - inningsSummary.totalRuns)} off{' '}
                    {Math.max(0, activeInnings.max_overs * 6 - inningsSummary.legalBalls)}b (RRR{' '}
                    {formatRunRate(
                      Math.max(0, activeInnings.target_runs - inningsSummary.totalRuns),
                      Math.max(1, activeInnings.max_overs * 6 - inningsSummary.legalBalls)
                    )}
                    )
                  </p>
                )}
                {inningsSummary.nextIsFreeHit && (
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                  >
                    FREE HIT NEXT BALL
                  </span>
                )}
              </div>
            </div>

            {/* Crease & Bowler Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-[var(--border)]">
              <div className="ds-card-raised p-3 flex items-center justify-between gap-2 ds-small">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-[var(--text)] truncate">
                    *{playerMap.get(activeInnings.striker_id ?? '')?.name ?? 'Select Striker'} —{' '}
                    <span style={{ color: 'var(--accent)' }}>
                      {inningsSummary.batting.find((b) => b.playerId === activeInnings.striker_id)
                        ?.runs ?? 0}
                      (
                      {inningsSummary.batting.find((b) => b.playerId === activeInnings.striker_id)
                        ?.balls ?? 0}
                      )
                    </span>
                  </p>
                  <p className="text-[var(--text-muted)] truncate">
                    {playerMap.get(activeInnings.non_striker_id ?? '')?.name ?? 'Select Non-Striker'}{' '}
                    —{' '}
                    {inningsSummary.batting.find(
                      (b) => b.playerId === activeInnings.non_striker_id
                    )?.runs ?? 0}
                    (
                    {inningsSummary.batting.find(
                      (b) => b.playerId === activeInnings.non_striker_id
                    )?.balls ?? 0}
                    )
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction((prev) => (prev === 'swap' ? null : 'swap'))
                  }
                  title="Swap Strike"
                  aria-label="Swap Strike"
                  className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0 shrink-0"
                  style={
                    confirmAction === 'swap'
                      ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                      : { color: 'var(--accent)' }
                  }
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
              </div>

              <div className="ds-card-raised p-3 ds-small space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text)] truncate">
                    Bowler:{' '}
                    {playerMap.get(activeInnings.current_bowler_id ?? '')?.name ?? 'Pick Bowler'}
                  </span>
                  {activeInnings.current_bowler_id && (
                    <span className="font-bold shrink-0" style={{ color: 'var(--primary)' }}>
                      {formatOvers(
                        inningsSummary.bowlerBallsMap[activeInnings.current_bowler_id] ?? 0
                      )}{' '}
                      / {match.max_overs_per_bowler} ov
                    </span>
                  )}
                </div>

                {/* Last 6 balls chips */}
                {(() => {
                  const targetOver = inningsSummary.needsNewBowler
                    ? (activeBalls[activeBalls.length - 1]?.over_no ?? 1)
                    : Math.floor(inningsSummary.legalBalls / 6) + 1
                  const overChips = activeBalls.filter((b) => b.over_no === targetOver).slice(-6)
                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase text-[var(--text-muted)] mr-0.5">
                        Over {targetOver}:
                      </span>
                      {overChips.length > 0 ? (
                        overChips.map((b) => <BallChip key={b.id} ball={b} size="xs" />)
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">New over — ready</span>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>

            {confirmAction === 'swap' && (
              <div
                className="rounded-[var(--radius-control)] border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ds-small"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                }}
              >
                <span className="font-semibold text-[var(--text)]">
                  Swap striker and non-striker at the crease?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setConfirmAction(null)
                      await handleSwapStrike()
                    }}
                    className="ds-btn min-h-[40px] px-3 text-xs uppercase"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                  >
                    Yes, Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Match Completed Banner */}
          {match.status === 'completed' ? (
            <section
              className="ds-card p-5 text-center space-y-3"
              style={{ borderColor: 'var(--primary)' }}
            >
              <Trophy className="mx-auto h-9 w-9" style={{ color: 'var(--accent)' }} />
              <h3 className="ds-section-title text-[var(--text)]">{match.result_summary}</h3>
              <p className="ds-small text-[var(--text-muted)]">
                You can still correct any past delivery below — Points Table &amp; Stats will update
                automatically.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setBannerOpen(true)}
                  className="ds-btn ds-btn-primary uppercase"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>Generate Banner</span>
                </button>
              </div>
            </section>
          ) : inningsSummary.isInningsOver ? (
            /* Innings Over -> Start 2nd Innings / Super Over / Complete Match */
            <section
              className="ds-card p-5 space-y-4"
              style={{ borderColor: 'var(--accent)' }}
            >
              <h3 className="ds-section-title" style={{ color: 'var(--accent)' }}>
                Innings {activeInnings.innings_no} Complete (
                {inningsSummary.endReason?.replace('_', ' ')})
              </h3>

              {activeInnings.innings_no === 1 || activeInnings.innings_no === 3 ? (
                <div className="space-y-3">
                  <p className="text-base font-semibold text-[var(--text)] tabular-nums">
                    Target for {teamMap.get(activeInnings.bowling_team_id)?.name}:{' '}
                    <span style={{ color: 'var(--accent)' }}>{inningsSummary.totalRuns + 1}</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={inn2Striker}
                      onChange={(e) => setInn2Striker(e.target.value)}
                      className="ds-input"
                    >
                      <option value="">Opening Striker...</option>
                      {bowlingSquadPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={inn2NonStriker}
                      onChange={(e) => setInn2NonStriker(e.target.value)}
                      className="ds-input"
                    >
                      <option value="">Non-Striker...</option>
                      {bowlingSquadPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={inn2Bowler}
                      onChange={(e) => setInn2Bowler(e.target.value)}
                      className="ds-input"
                    >
                      <option value="">Opening Bowler...</option>
                      {battingSquadPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {confirmAction === 'start_next_innings' ? (
                    <div
                      className="rounded-[var(--radius-control)] border p-3 flex flex-wrap items-center justify-between gap-2"
                      style={{
                        borderColor: 'var(--primary)',
                        backgroundColor: 'var(--primary-soft)',
                      }}
                    >
                      <span className="ds-small font-semibold text-[var(--text)]">
                        Confirm ending Innings {activeInnings.innings_no} and starting Innings{' '}
                        {activeInnings.innings_no + 1}?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              !inn2Striker ||
                              !inn2NonStriker ||
                              inn2Striker === inn2NonStriker ||
                              !inn2Bowler
                            ) {
                              setConfirmAction(null)
                              setError('Pick Striker, Non-Striker, and Bowler for next innings.')
                              return
                            }
                            setConfirmAction(null)
                            await adminStartNextInnings({
                              matchId: match.id,
                              previousInningsId: activeInnings.id,
                              inningsNo: activeInnings.innings_no + 1,
                              battingTeamId: activeInnings.bowling_team_id,
                              bowlingTeamId: activeInnings.batting_team_id,
                              targetRuns: inningsSummary.totalRuns + 1,
                              maxOvers: activeInnings.is_super_over ? 1 : match.overs_per_innings,
                              isSuperOver: activeInnings.is_super_over,
                              strikerId: inn2Striker,
                              nonStrikerId: inn2NonStriker,
                              bowlerId: inn2Bowler,
                              isDemo: match.is_demo,
                            })
                            setInn2Striker('')
                            setInn2NonStriker('')
                            setInn2Bowler('')
                            await onRefresh()
                          }}
                          className="ds-btn ds-btn-primary min-h-[40px] px-4 text-xs uppercase"
                        >
                          Yes, Start Innings {activeInnings.innings_no + 1}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          !inn2Striker ||
                          !inn2NonStriker ||
                          inn2Striker === inn2NonStriker ||
                          !inn2Bowler
                        ) {
                          setError('Pick Striker, Non-Striker, and Bowler for next innings.')
                          return
                        }
                        setConfirmAction('start_next_innings')
                      }}
                      className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
                    >
                      Start Innings {activeInnings.innings_no + 1}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-lg font-bold" style={{ color: 'var(--primary)' }}>
                    {proposedResult?.summary ?? 'Match Completed'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={potmId}
                      onChange={(e) => setPotmId(e.target.value)}
                      className="ds-input"
                    >
                      <option value="">Player of the Match (Optional)...</option>
                      {[...teamAPlayers, ...teamBPlayers].map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {confirmAction === 'finalize_match' ? (
                      <div
                        className="w-full rounded-[var(--radius-control)] border p-3 flex flex-wrap items-center justify-between gap-2"
                        style={{
                          borderColor: 'var(--primary)',
                          backgroundColor: 'var(--primary-soft)',
                        }}
                      >
                        <span className="ds-small font-semibold text-[var(--text)]">
                          Finalize result &ldquo;{proposedResult?.summary}&rdquo;?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!proposedResult) return
                              setConfirmAction(null)
                              await adminCompleteMatch({
                                matchId: match.id,
                                fixtureId: fixture.id,
                                activeInningsId: activeInnings.id,
                                resultType: proposedResult.type,
                                winnerTeamId: proposedResult.winnerId,
                                resultSummary: proposedResult.summary,
                                playerOfMatchId: potmId || null,
                              })
                              await adminLogAudit(
                                'MATCH_COMPLETE',
                                'match',
                                match.id,
                                proposedResult,
                                match.is_demo
                              )
                              await onRefresh()
                            }}
                            className="ds-btn ds-btn-primary min-h-[40px] px-4 text-xs uppercase"
                          >
                            Yes, Finalize
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction(null)}
                            className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('finalize_match')}
                        className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
                      >
                        Confirm &amp; Finalize Result
                      </button>
                    )}

                    {proposedResult?.type === 'tie' && activeInnings.innings_no === 2 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const s1 = battingSquadPlayers[0]?.id
                          const s2 = battingSquadPlayers[1]?.id
                          const bw = bowlingSquadPlayers[0]?.id
                          if (!s1 || !s2 || !bw) return
                          await adminStartNextInnings({
                            matchId: match.id,
                            previousInningsId: activeInnings.id,
                            inningsNo: 3,
                            battingTeamId: activeInnings.batting_team_id,
                            bowlingTeamId: activeInnings.bowling_team_id,
                            targetRuns: 0,
                            maxOvers: 1,
                            isSuperOver: true,
                            strikerId: s1,
                            nonStrikerId: s2,
                            bowlerId: bw,
                            isDemo: match.is_demo,
                          })
                          await onRefresh()
                        }}
                        className="ds-btn uppercase"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                      >
                        Start Super Over
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          ) : inningsSummary.needsNewBatter ? (
            /* Prompt for Next Batter after Wicket */
            <section className="ds-card p-4 sm:p-5 space-y-3" style={{ borderColor: 'var(--accent)' }}>
              <p className="ds-section-title" style={{ color: 'var(--accent)' }}>
                Select Next Batter
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="ds-input flex-1"
                >
                  <option value="">Choose incoming batter...</option>
                  {availableNextBatters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!nextBatterId) return
                    const patch = !activeInnings.striker_id
                      ? { striker_id: nextBatterId }
                      : { non_striker_id: nextBatterId }
                    await adminUpdateInningsCrease(activeInnings.id, patch)
                    setNextBatterId('')
                    await onRefresh()
                  }}
                  className="ds-btn ds-btn-primary uppercase"
                >
                  Confirm Batter
                </button>
              </div>
            </section>
          ) : inningsSummary.needsNewBowler ? (
            /* Prompt for Next Bowler after Over */
            <section
              className="ds-card p-4 sm:p-5 space-y-3"
              style={{ borderColor: 'var(--primary)' }}
            >
              <p className="ds-section-title" style={{ color: 'var(--primary)' }}>
                Over Complete — Select Next Bowler
              </p>
              <p className="ds-small text-[var(--text-muted)]">
                Consecutive overs by the same bowler and exceeding max {match.max_overs_per_bowler}{' '}
                overs are blocked.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={nextBowlerId}
                  onChange={(e) => setNextBowlerId(e.target.value)}
                  className="ds-input flex-1"
                >
                  <option value="">Choose next bowler...</option>
                  {bowlingSquadPlayers.map((p) => {
                    const ballsBowled = inningsSummary.bowlerBallsMap[p.id] ?? 0
                    const oversBowled = ballsBowled / 6
                    const prevBowled = inningsSummary.lastOverBowlerId === p.id
                    const capped = oversBowled >= match.max_overs_per_bowler
                    return (
                      <option key={p.id} value={p.id} disabled={prevBowled || capped}>
                        {p.name} ({formatOvers(ballsBowled)} ov)
                        {prevBowled ? ' [Prev Over]' : capped ? ' [Max Reached]' : ''}
                      </option>
                    )
                  })}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!nextBowlerId) return
                    await adminUpdateInningsCrease(activeInnings.id, {
                      current_bowler_id: nextBowlerId,
                    })
                    setNextBowlerId('')
                    await onRefresh()
                  }}
                  className="ds-btn ds-btn-primary uppercase"
                >
                  Start Over
                </button>
              </div>
            </section>
          ) : (
            /* ONE-HAND SCORING PAD: 4x2 Run/Extra Grid + 4-Button Action Row */
            <section className="ds-card p-4 space-y-2.5 tabular-nums">
              {/* Row 1 & 2: 4 x 2 Grid (0 1 2 3 / 4 6 Wd Nb), min-h-[64px], gap-2 (8px) */}
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3, 4, 6].map((run) => {
                  const style =
                    run === 4
                      ? {
                          backgroundColor: 'var(--four-soft)',
                          borderColor: 'var(--four)',
                          color: 'var(--four)',
                        }
                      : run === 6
                        ? {
                            backgroundColor: 'var(--six-soft)',
                            borderColor: 'var(--six)',
                            color: 'var(--six)',
                          }
                        : {
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }
                  return (
                    <button
                      key={run}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        recordDelivery({
                          runsBat: run,
                          extrasType: 'none',
                          extrasRuns: 0,
                          isWicket: false,
                          wicketType: null,
                          outPlayerId: null,
                          fielderId: null,
                        })
                      }
                      style={style}
                      className="min-h-[64px] rounded-[var(--radius-control)] border font-display text-3xl font-bold active:scale-[0.97] transition"
                    >
                      {run}
                    </button>
                  )
                })}

                {(
                  [
                    ['wide', 'Wd'],
                    ['noball', 'Nb'],
                  ] as [ExtrasType, string][]
                ).map(([ex, lbl]) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setExtraSheet(ex)
                      setExtraAdditionalRuns(0)
                      setWicketSheet(false)
                    }}
                    className="min-h-[64px] rounded-[var(--radius-control)] border font-display text-xl font-bold uppercase active:scale-[0.97] transition"
                    style={{
                      backgroundColor: 'var(--warning-soft)',
                      borderColor: 'var(--warning)',
                      color: 'var(--warning)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {/* Second Row: Wicket (red), Bye, Leg-bye, UNDO (outlined) */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWicketSheet(true)
                    setExtraSheet(null)
                    setWOutPlayerId(activeInnings.striker_id ?? '')
                  }}
                  className="min-h-[52px] rounded-[var(--radius-control)] font-display text-base font-bold uppercase text-white active:scale-[0.97] transition"
                  style={{ backgroundColor: 'var(--wicket)' }}
                >
                  Wicket
                </button>

                {(
                  [
                    ['bye', 'Bye'],
                    ['legbye', 'Leg-bye'],
                  ] as [ExtrasType, string][]
                ).map(([ex, lbl]) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setExtraSheet(ex)
                      setExtraAdditionalRuns(1)
                      setWicketSheet(false)
                    }}
                    className="min-h-[52px] rounded-[var(--radius-control)] border text-xs sm:text-sm font-semibold active:scale-[0.97] transition"
                    style={{
                      backgroundColor: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={busy || activeBalls.length === 0}
                  onClick={() =>
                    setConfirmAction((prev) => (prev === 'undo' ? null : 'undo'))
                  }
                  className="inline-flex min-h-[52px] items-center justify-center gap-1 rounded-[var(--radius-control)] border text-xs sm:text-sm font-bold uppercase disabled:opacity-40 active:scale-[0.97] transition"
                  style={{
                    backgroundColor: 'transparent',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <Undo2 className="h-4 w-4 shrink-0" />
                  <span>Undo</span>
                </button>
              </div>

              {/* Extras Sheet */}
              {extraSheet && (
                <div className="ds-card-raised p-4 space-y-3" style={{ borderColor: 'var(--warning)' }}>
                  <p className="ds-small font-bold uppercase" style={{ color: 'var(--warning)' }}>
                    {extraSheet === 'wide'
                      ? `Wide (+${match.wide_runs} base + runs crossed)`
                      : extraSheet === 'noball'
                        ? `No-Ball (+${match.noball_runs} base + bat runs)`
                        : `${extraSheet.toUpperCase()} Runs`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(extraSheet === 'bye' || extraSheet === 'legbye'
                      ? [1, 2, 3, 4]
                      : [0, 1, 2, 3, 4, 6]
                    ).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setExtraAdditionalRuns(r)}
                        className="h-12 min-w-[48px] rounded-[var(--radius-control)] border px-3 text-base font-bold"
                        style={
                          extraAdditionalRuns === r
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--on-accent)',
                                borderColor: 'transparent',
                              }
                            : {
                                backgroundColor: 'var(--surface)',
                                color: 'var(--text)',
                                borderColor: 'var(--border)',
                              }
                        }
                      >
                        +{r}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        recordDelivery({
                          runsBat: extraSheet === 'noball' ? extraAdditionalRuns : 0,
                          extrasType: extraSheet,
                          extrasRuns:
                            extraSheet === 'wide'
                              ? match.wide_runs + extraAdditionalRuns
                              : extraSheet === 'noball'
                                ? match.noball_runs
                                : extraAdditionalRuns,
                          isWicket: false,
                          wicketType: null,
                          outPlayerId: null,
                          fielderId: null,
                        })
                      }
                      className="ds-btn ds-btn-primary uppercase"
                    >
                      Save {extraSheet}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtraSheet(null)}
                      className="ds-btn ds-btn-secondary"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Wicket Sheet */}
              {wicketSheet && (
                <div className="ds-card-raised p-4 space-y-3" style={{ borderColor: 'var(--wicket)' }}>
                  <p className="ds-small font-bold uppercase" style={{ color: 'var(--wicket)' }}>
                    Record Wicket
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={wType}
                      onChange={(e) => setWType(e.target.value as WicketType)}
                      className="ds-input"
                    >
                      {WICKET_TYPES.map((wt) => (
                        <option key={wt} value={wt}>
                          {WICKET_LABELS[wt]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={wOutPlayerId}
                      onChange={(e) => setWOutPlayerId(e.target.value)}
                      className="ds-input"
                    >
                      {activeInnings.striker_id && (
                        <option value={activeInnings.striker_id}>
                          Out: {playerMap.get(activeInnings.striker_id)?.name} (Striker)
                        </option>
                      )}
                      {activeInnings.non_striker_id && wType === 'run_out' && (
                        <option value={activeInnings.non_striker_id}>
                          Out: {playerMap.get(activeInnings.non_striker_id)?.name} (Non-Striker)
                        </option>
                      )}
                    </select>
                    {(wType === 'caught' || wType === 'run_out' || wType === 'stumped') && (
                      <select
                        value={wFielderId}
                        onChange={(e) => setWFielderId(e.target.value)}
                        className="ds-input"
                      >
                        <option value="">Fielder (optional)...</option>
                        {bowlingSquadPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  {wType === 'run_out' && (
                    <div className="flex items-center gap-2 ds-small text-[var(--text)]">
                      <span>Completed runs:</span>
                      {[0, 1, 2, 3].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setWRunsCompleted(r)}
                          className="h-10 w-10 rounded-xl border font-bold"
                          style={
                            wRunsCompleted === r
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--on-accent)',
                                  borderColor: 'transparent',
                                }
                              : {
                                  backgroundColor: 'var(--surface)',
                                  color: 'var(--text)',
                                  borderColor: 'var(--border)',
                                }
                          }
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        recordDelivery({
                          runsBat: wType === 'run_out' ? wRunsCompleted : 0,
                          extrasType: 'none',
                          extrasRuns: 0,
                          isWicket: true,
                          wicketType: wType,
                          outPlayerId: wOutPlayerId || activeInnings.striker_id,
                          fielderId:
                            wType === 'caught' || wType === 'run_out' || wType === 'stumped'
                              ? wFielderId || null
                              : null,
                        })
                      }
                      className="ds-btn ds-btn-danger uppercase"
                    >
                      Confirm Wicket
                    </button>
                    <button
                      type="button"
                      onClick={() => setWicketSheet(false)}
                      className="ds-btn ds-btn-secondary"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Undo Confirmation & Manual No Result */}
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setBannerOpen(true)}
                    className="ds-btn ds-btn-secondary min-h-[44px] ds-small"
                  >
                    <ImageIcon className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <span>Live Banner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction((prev) => (prev === 'no_result' ? null : 'no_result'))
                    }
                    className="ds-btn ds-btn-ghost min-h-[44px] ds-small"
                    style={{ color: 'var(--live)' }}
                  >
                    End as No Result
                  </button>
                </div>

                {confirmAction === 'undo' && activeBalls.length > 0 && (
                  <div
                    className="rounded-[var(--radius-control)] border p-3 flex flex-wrap items-center justify-between gap-2 ds-small"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    <span className="font-semibold text-[var(--text)]">
                      Undo last delivery ({activeBalls[activeBalls.length - 1].over_no}.
                      {activeBalls[activeBalls.length - 1].ball_in_over} [
                      {formatBallShortLabel(activeBalls[activeBalls.length - 1])}])?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setConfirmAction(null)
                          await handleUndoLastBall()
                        }}
                        className="ds-btn min-h-[40px] px-3 text-xs uppercase"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                      >
                        Yes, Undo
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {confirmAction === 'no_result' && (
                  <div
                    className="rounded-[var(--radius-control)] border p-3 flex flex-wrap items-center justify-between gap-2 ds-small"
                    style={{
                      borderColor: 'var(--live)',
                      backgroundColor: 'var(--live-soft)',
                    }}
                  >
                    <span className="font-semibold text-[var(--text)]">
                      End this match as No Result (Abandoned)? Both teams get 1 point.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setConfirmAction(null)
                          await adminCompleteMatch({
                            matchId: match.id,
                            fixtureId: fixture.id,
                            activeInningsId: activeInnings.id,
                            resultType: 'no_result',
                            winnerTeamId: null,
                            resultSummary: 'No Result (Abandoned)',
                            playerOfMatchId: null,
                          })
                          await onRefresh()
                        }}
                        className="ds-btn ds-btn-danger min-h-[40px] px-3 text-xs uppercase"
                      >
                        Confirm No Result
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Ball-by-Ball Correction Panel */}
          {activeBalls.length > 0 && (
            <section className="ds-card p-4 space-y-2.5">
              <p className="ds-small font-bold uppercase text-[var(--text-muted)] flex items-center gap-1.5">
                <Wifi className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>Correct Any Past Ball (Innings {activeInnings.innings_no})</span>
              </p>
              <div className="max-h-56 overflow-y-auto space-y-1.5 tabular-nums">
                {[...activeBalls].reverse().map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 ds-card-raised px-3 py-2 ds-small"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold mr-2" style={{ color: 'var(--accent)' }}>
                        {b.over_no}.{b.ball_in_over}
                      </span>
                      <span className="font-bold text-[var(--text)] mr-2">
                        [{formatBallShortLabel(b)}]
                      </span>
                      <span className="text-[var(--text-muted)] truncate">{b.commentary}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBall(b)
                        setEditBallRunsBat(String(b.runs_bat))
                        setEditBallExtrasType(b.extras_type)
                        setEditBallExtrasRuns(String(b.extras_runs))
                        setEditBallIsWicket(b.is_wicket)
                        setEditBallWicketType(b.wicket_type ?? 'caught')
                      }}
                      className="ds-btn ds-btn-secondary min-h-[40px] px-3 text-xs shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : null}

      {/* Ball Edit Modal */}
      {editingBall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md ds-card p-5 space-y-4">
            <h3 className="ds-section-title text-[var(--text)]">
              Correct Ball {editingBall.over_no}.{editingBall.ball_in_over}
            </h3>
            <div className="grid grid-cols-2 gap-3 ds-small tabular-nums">
              <div>
                <label className="block text-[var(--text-muted)] mb-1">Runs off Bat</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={editBallRunsBat}
                  onChange={(e) => setEditBallRunsBat(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">Extras Type</label>
                <select
                  value={editBallExtrasType}
                  onChange={(e) => setEditBallExtrasType(e.target.value as ExtrasType)}
                  className="ds-input"
                >
                  <option value="none">None</option>
                  <option value="wide">Wide</option>
                  <option value="noball">No-Ball</option>
                  <option value="bye">Bye</option>
                  <option value="legbye">Leg-Bye</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">Extras Runs</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={editBallExtrasRuns}
                  onChange={(e) => setEditBallExtrasRuns(e.target.value)}
                  className="ds-input"
                />
              </div>
              <label className="flex items-center gap-2 text-[var(--text)] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editBallIsWicket}
                  onChange={(e) => setEditBallIsWicket(e.target.checked)}
                  className="h-5 w-5"
                  style={{ accentColor: 'var(--wicket)' }}
                />
                <span>Wicket</span>
              </label>
            </div>
            {editBallIsWicket && (
              <select
                value={editBallWicketType}
                onChange={(e) => setEditBallWicketType(e.target.value as WicketType)}
                className="ds-input"
              >
                {WICKET_TYPES.map((w) => (
                  <option key={w} value={w}>
                    {WICKET_LABELS[w]}
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBall(null)}
                className="ds-btn ds-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const isLegal =
                    editBallExtrasType !== 'wide' && editBallExtrasType !== 'noball'
                  await adminUpdateBall(editingBall.id, {
                    runs_bat: Number(editBallRunsBat) || 0,
                    extras_type: editBallExtrasType,
                    extras_runs: Number(editBallExtrasRuns) || 0,
                    is_legal: isLegal,
                    is_wicket: editBallIsWicket,
                    wicket_type: editBallIsWicket ? editBallWicketType : null,
                    out_player_id: editBallIsWicket ? editingBall.batsman_id : null,
                  })
                  await adminLogAudit(
                    'EDIT_BALL',
                    'ball',
                    editingBall.id,
                    { match_id: match?.id },
                    match?.is_demo
                  )
                  setEditingBall(null)
                  await onRefresh()
                }}
                className="ds-btn ds-btn-primary uppercase"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Save Correction</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {bannerOpen && fixture && match && (
        <AutoBannerModal
          tournamentName={snapshot.settings.tournament_name || 'MPL SEASON 4 – KODLIPETE'}
          fixture={fixture}
          match={match}
          innings={matchInnings}
          balls={snapshot.balls}
          teams={snapshot.teams}
          players={snapshot.players}
          initialKind="result"
          onClose={() => setBannerOpen(false)}
        />
      )}
    </div>
  )
}
