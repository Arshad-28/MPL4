import type {
  ExtrasType,
  TournamentBall,
  TournamentFixture,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentSnapshot,
  TournamentTeam,
} from '../types/tournament'
import { WICKET_LABELS } from '../types/tournament'

export function formatOvers(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls))
  return `${Math.floor(safe / 6)}.${safe % 6}`
}

export function formatRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return '0.00'
  return (runs / (legalBalls / 6)).toFixed(2)
}

export function getDefaultMaxOversPerBowler(oversPerInnings: number): number {
  return Math.max(1, Math.ceil(oversPerInnings / 5))
}

export function getPlayerCompleteness(
  player: Pick<TournamentPlayer, 'name' | 'photo_url' | 'role' | 'batting_style' | 'bowling_style'>
): { complete: boolean; missing: string[] } {
  const missing: string[] = []
  if (!player.name || player.name.trim().length < 2) missing.push('Name')
  if (!player.photo_url || !player.photo_url.trim()) missing.push('Photo')
  if (!player.role) missing.push('Role')
  if (!player.batting_style) missing.push('Batting style')
  if (!player.bowling_style) missing.push('Bowling style')
  return {
    complete: missing.length === 0,
    missing,
  }
}

export interface BattingLine {
  playerId: string
  name: string
  runs: number
  balls: number
  fours: number
  sixes: number
  strikeRate: number
  isOut: boolean
  dismissalText: string
  atCrease: boolean
}

export interface BowlingLine {
  playerId: string
  name: string
  legalBalls: number
  oversDisplay: string
  maidens: number
  runsConceded: number
  wickets: number
  economy: number
}

export interface FallOfWicket {
  wicketNo: number
  score: number
  overs: string
  outPlayerId: string
  outPlayerName: string
}

export interface OverSummary {
  overNo: number
  bowlerId: string
  bowlerName: string
  runsInOver: number
  wicketsInOver: number
  balls: {
    id: string
    sequenceNo: number
    label: string
    isWicket: boolean
    isBoundary: boolean
    isExtra: boolean
  }[]
}

export interface ComputedInningsSummary {
  totalRuns: number
  wickets: number
  legalBalls: number
  oversDisplay: string
  runRate: string
  extras: {
    wides: number
    noballs: number
    byes: number
    legbyes: number
    total: number
  }
  batting: BattingLine[]
  bowling: BowlingLine[]
  fallOfWickets: FallOfWicket[]
  oversBreakdown: OverSummary[]
  lastOverBowlerId: string | null
  bowlerBallsMap: Record<string, number>
  nextIsFreeHit: boolean
  suggestedStrikerId: string | null
  suggestedNonStrikerId: string | null
  needsNewBatter: boolean
  needsNewBowler: boolean
  isInningsOver: boolean
  endReason: 'all_out' | 'overs_completed' | 'target_chased' | null
}

export function formatBallShortLabel(ball: TournamentBall): string {
  if (ball.is_wicket) {
    if (ball.extras_type === 'wide') return 'Wd+W'
    if (ball.extras_type === 'noball') return 'Nb+W'
    if (ball.runs_bat > 0) return `${ball.runs_bat}+W`
    return 'W'
  }
  if (ball.extras_type === 'wide') {
    return ball.extras_runs > 1 ? `Wd+${ball.extras_runs - 1}` : 'Wd'
  }
  if (ball.extras_type === 'noball') {
    if (ball.runs_bat > 0) return `Nb+${ball.runs_bat}`
    return ball.extras_runs > 1 ? `Nb+${ball.extras_runs - 1}` : 'Nb'
  }
  if (ball.extras_type === 'bye') return `${ball.extras_runs}B`
  if (ball.extras_type === 'legbye') return `${ball.extras_runs}Lb`
  return String(ball.runs_bat)
}

function buildDismissalText(
  ball: TournamentBall,
  playerMap: Map<string, TournamentPlayer>
): string {
  const bowler = playerMap.get(ball.bowler_id)?.name ?? 'Bowler'
  const fielder = ball.fielder_id ? playerMap.get(ball.fielder_id)?.name ?? 'Fielder' : ''
  switch (ball.wicket_type) {
    case 'bowled':
      return `b ${bowler}`
    case 'caught':
      return fielder ? `c ${fielder} b ${bowler}` : `c & b ${bowler}`
    case 'lbw':
      return `lbw b ${bowler}`
    case 'stumped':
      return fielder ? `st ${fielder} b ${bowler}` : `st b ${bowler}`
    case 'hit_wicket':
      return `hit wicket b ${bowler}`
    case 'run_out':
      return fielder ? `run out (${fielder})` : 'run out'
    case 'retired':
      return 'retired'
    default:
      return ball.wicket_type ? WICKET_LABELS[ball.wicket_type] : 'out'
  }
}

export function computeInningsSummary(
  innings: TournamentInnings,
  inningsBalls: TournamentBall[],
  players: TournamentPlayer[],
  match: Pick<
    TournamentMatch,
    'team_a_xi' | 'team_b_xi' | 'wide_runs' | 'noball_runs' | 'free_hit_on_noball'
  >,
  allMatchPlayersByTeam?: { teamAXi: string[]; teamBXi: string[] }
): ComputedInningsSummary {
  const playerMap = new Map(players.map((p) => [p.id, p]))
  const sortedBalls = [...inningsBalls].sort((a, b) => a.sequence_no - b.sequence_no)

  const battingXI =
    allMatchPlayersByTeam?.teamAXi &&
    innings.batting_team_id !== players.find((p) => p.id === allMatchPlayersByTeam.teamAXi[0])?.team_id
      ? match.team_b_xi
      : match.team_a_xi

  // Resolve exact batting squad size for all-out rule (last batter has no partner = N - 1 wickets)
  const squadRoster = players.filter((p) => p.team_id === innings.batting_team_id && !p.is_demo)
  const effectiveSquadCount =
    battingXI.length >= 2
      ? battingXI.length
      : squadRoster.length >= 2
        ? squadRoster.length
        : 11
  const maxWickets = innings.is_super_over ? 2 : Math.max(1, effectiveSquadCount - 1)

  const batStats = new Map<string, BattingLine>()
  const ensureBatter = (id: string) => {
    if (!batStats.has(id)) {
      batStats.set(id, {
        playerId: id,
        name: playerMap.get(id)?.name ?? 'Batter',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissalText: 'not out',
        atCrease: false,
      })
    }
    return batStats.get(id)!
  }

  const bowlStats = new Map<string, BowlingLine>()
  const ensureBowler = (id: string) => {
    if (!bowlStats.has(id)) {
      bowlStats.set(id, {
        playerId: id,
        name: playerMap.get(id)?.name ?? 'Bowler',
        legalBalls: 0,
        oversDisplay: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
      })
    }
    return bowlStats.get(id)!
  }

  const fallOfWickets: FallOfWicket[] = []
  const overBuckets = new Map<
    number,
    {
      bowlerId: string
      runsInOver: number
      bowlerRunsInOver: number
      legalInOver: number
      wicketsInOver: number
      balls: OverSummary['balls']
    }
  >()

  let totalRuns = 0
  let wickets = 0
  let legalBalls = 0
  let wides = 0
  let noballs = 0
  let byes = 0
  let legbyes = 0

  let strikerId: string | null = innings.striker_id
  let nonStrikerId: string | null = innings.non_striker_id
  let nextIsFreeHit = false
  let lastOverBowlerId: string | null = null

  if (strikerId) ensureBatter(strikerId)
  if (nonStrikerId) ensureBatter(nonStrikerId)

  for (const ball of sortedBalls) {
    const bat = ensureBatter(ball.batsman_id)
    ensureBatter(ball.non_striker_id)
    const bowl = ensureBowler(ball.bowler_id)

    const ballTotalRuns = ball.runs_bat + ball.extras_runs
    totalRuns += ballTotalRuns

    // ICC Law: Wides do NOT count as a ball faced; No-balls DO count as a ball faced
    if (ball.extras_type !== 'wide') {
      bat.balls += 1
    }
    if (ball.runs_bat > 0) {
      bat.runs += ball.runs_bat
      if (ball.runs_bat === 4) bat.fours += 1
      if (ball.runs_bat === 6) bat.sixes += 1
    }

    // Extras tally
    if (ball.extras_type === 'wide') wides += ball.extras_runs
    if (ball.extras_type === 'noball') noballs += ball.extras_runs
    if (ball.extras_type === 'bye') byes += ball.extras_runs
    if (ball.extras_type === 'legbye') legbyes += ball.extras_runs

    // ICC Law: Wides & No-balls count against bowler; byes & leg-byes do NOT
    const bowlerConceded =
      ball.runs_bat +
      (ball.extras_type === 'wide' || ball.extras_type === 'noball' ? ball.extras_runs : 0)
    bowl.runsConceded += bowlerConceded

    if (ball.is_legal) {
      legalBalls += 1
      bowl.legalBalls += 1
    }

    if (ball.is_wicket) {
      wickets += 1
      const outId = ball.out_player_id ?? ball.batsman_id
      const outBatter = ensureBatter(outId)
      outBatter.isOut = true
      outBatter.dismissalText = buildDismissalText(ball, playerMap)

      // ICC Law: Run out & Retired are NOT credited to the bowler
      if (ball.wicket_type !== 'run_out' && ball.wicket_type !== 'retired') {
        bowl.wickets += 1
      }

      fallOfWickets.push({
        wicketNo: wickets,
        score: totalRuns,
        overs: formatOvers(legalBalls),
        outPlayerId: outId,
        outPlayerName: outBatter.name,
      })
    }

    // Over breakdown tracking
    if (!overBuckets.has(ball.over_no)) {
      overBuckets.set(ball.over_no, {
        bowlerId: ball.bowler_id,
        runsInOver: 0,
        bowlerRunsInOver: 0,
        legalInOver: 0,
        wicketsInOver: 0,
        balls: [],
      })
    }
    const bucket = overBuckets.get(ball.over_no)!
    bucket.runsInOver += ballTotalRuns
    bucket.bowlerRunsInOver += bowlerConceded
    if (ball.is_legal) bucket.legalInOver += 1
    if (ball.is_wicket) bucket.wicketsInOver += 1
    bucket.balls.push({
      id: ball.id,
      sequenceNo: ball.sequence_no,
      label: formatBallShortLabel(ball),
      isWicket: ball.is_wicket,
      isBoundary: ball.runs_bat === 4 || ball.runs_bat === 6,
      isExtra: ball.extras_type !== 'none',
    })

    // Free hit logic
    if (match.free_hit_on_noball) {
      if (ball.extras_type === 'noball') {
        nextIsFreeHit = true
      } else if (ball.is_legal) {
        nextIsFreeHit = false
      }
      // If wide occurred while on a free hit, free hit stays true
    } else {
      nextIsFreeHit = false
    }

    // Completed over tracking
    if (ball.is_legal && legalBalls % 6 === 0) {
      lastOverBowlerId = ball.bowler_id
    }
  }

  // Finalize maidens, averages, SR, economy
  for (const [, bucket] of overBuckets) {
    if (bucket.legalInOver === 6 && bucket.bowlerRunsInOver === 0) {
      const b = bowlStats.get(bucket.bowlerId)
      if (b) b.maidens += 1
    }
  }

  for (const bat of batStats.values()) {
    bat.strikeRate = bat.balls > 0 ? Number(((bat.runs / bat.balls) * 100).toFixed(2)) : 0
    bat.atCrease = !bat.isOut && (bat.playerId === strikerId || bat.playerId === nonStrikerId)
  }

  const bowlerBallsMap: Record<string, number> = {}
  for (const bowl of bowlStats.values()) {
    bowl.oversDisplay = formatOvers(bowl.legalBalls)
    bowl.economy =
      bowl.legalBalls > 0 ? Number((bowl.runsConceded / (bowl.legalBalls / 6)).toFixed(2)) : 0
    bowlerBallsMap[bowl.playerId] = bowl.legalBalls
  }

  // Strike calculation for live next delivery from last ball if innings.striker_id wasn't updated manually
  let suggestedStrikerId = strikerId
  let suggestedNonStrikerId = nonStrikerId
  if (sortedBalls.length > 0 && !strikerId && !nonStrikerId) {
    const last = sortedBalls[sortedBalls.length - 1]
    suggestedStrikerId = last.batsman_id
    suggestedNonStrikerId = last.non_striker_id
  }

  const strikerOut = suggestedStrikerId ? Boolean(batStats.get(suggestedStrikerId)?.isOut) : true
  const nonStrikerOut = suggestedNonStrikerId
    ? Boolean(batStats.get(suggestedNonStrikerId)?.isOut)
    : true

  let endReason: ComputedInningsSummary['endReason'] = null
  if (innings.target_runs !== null && totalRuns >= innings.target_runs) {
    endReason = 'target_chased'
  } else if (wickets >= maxWickets) {
    endReason = 'all_out'
  } else if (legalBalls >= innings.max_overs * 6) {
    endReason = 'overs_completed'
  }

  const isInningsOver = endReason !== null || innings.status === 'completed'
  const needsNewBatter = !isInningsOver && (strikerOut || nonStrikerOut)
  const overJustCompleted =
    !isInningsOver && legalBalls > 0 && legalBalls % 6 === 0 && sortedBalls[sortedBalls.length - 1]?.is_legal
  const needsNewBowler =
    !isInningsOver &&
    (!innings.current_bowler_id ||
      (Boolean(overJustCompleted) && innings.current_bowler_id === lastOverBowlerId))

  const oversBreakdown: OverSummary[] = [...overBuckets.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([overNo, bucket]) => ({
      overNo,
      bowlerId: bucket.bowlerId,
      bowlerName: playerMap.get(bucket.bowlerId)?.name ?? 'Bowler',
      runsInOver: bucket.runsInOver,
      wicketsInOver: bucket.wicketsInOver,
      balls: bucket.balls,
    }))

  return {
    totalRuns,
    wickets,
    legalBalls,
    oversDisplay: formatOvers(legalBalls),
    runRate: formatRunRate(totalRuns, legalBalls),
    extras: {
      wides,
      noballs,
      byes,
      legbyes,
      total: wides + noballs + byes + legbyes,
    },
    batting: [...batStats.values()],
    bowling: [...bowlStats.values()],
    fallOfWickets,
    oversBreakdown,
    lastOverBowlerId,
    bowlerBallsMap,
    nextIsFreeHit,
    suggestedStrikerId,
    suggestedNonStrikerId,
    needsNewBatter,
    needsNewBowler,
    isInningsOver,
    endReason,
  }
}

/**
 * Determines strike rotation after scoring a delivery under ICC/MCC Laws.
 */
export function computeNextStrikersAfterBall(params: {
  strikerId: string
  nonStrikerId: string
  runsBat: number
  extrasType: ExtrasType
  extrasRuns: number
  wideBaseRuns: number
  noballBaseRuns: number
  legalBallsAfter: number
  isLegal: boolean
  isWicket: boolean
  outPlayerId: string | null
}): { strikerId: string | null; nonStrikerId: string | null } {
  let s: string | null = params.strikerId
  let ns: string | null = params.nonStrikerId

  // Physical runs crossed by the batters
  let crossedRuns = params.runsBat
  if (params.extrasType === 'bye' || params.extrasType === 'legbye') {
    crossedRuns += params.extrasRuns
  } else if (params.extrasType === 'wide') {
    crossedRuns += Math.max(0, params.extrasRuns - params.wideBaseRuns)
  } else if (params.extrasType === 'noball') {
    crossedRuns += Math.max(0, params.extrasRuns - params.noballBaseRuns)
  }

  if (crossedRuns % 2 === 1) {
    const tmp = s
    s = ns
    ns = tmp
  }

  if (params.isWicket && params.outPlayerId) {
    if (s === params.outPlayerId) s = null
    if (ns === params.outPlayerId) ns = null
  }

  // Rotate at end of over
  if (params.isLegal && params.legalBallsAfter % 6 === 0) {
    const tmp = s
    s = ns
    ns = tmp
  }

  return { strikerId: s, nonStrikerId: ns }
}

// ============================================================================
// OFFICIAL POINTS TABLE & NRR CALCULATION
// ============================================================================
export interface PointsTableRow {
  team: TournamentTeam
  played: number
  won: number
  lost: number
  tied: number
  noResult: number
  points: number
  runsScored: number
  ballsFacedEffective: number
  runsConceded: number
  ballsBowledEffective: number
  nrr: number
  recentForm: ('W' | 'L' | 'T' | 'N')[]
}

export function calculatePointsTable(snapshot: TournamentSnapshot): PointsTableRow[] {
  const { teams, fixtures, matches, innings, balls, players, settings } = snapshot
  const rowsMap = new Map<string, PointsTableRow>()

  for (const team of teams) {
    rowsMap.set(team.id, {
      team,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      runsScored: 0,
      ballsFacedEffective: 0,
      runsConceded: 0,
      ballsBowledEffective: 0,
      nrr: 0,
      recentForm: [],
    })
  }

  const fixtureMap = new Map(fixtures.map((f) => [f.id, f]))

  for (const match of matches) {
    if (match.status !== 'completed') continue
    const fixture = fixtureMap.get(match.fixture_id)
    if (!fixture || fixture.stage !== 'league') continue

    const rowA = rowsMap.get(fixture.team_a_id)
    const rowB = rowsMap.get(fixture.team_b_id)
    if (!rowA || !rowB) continue

    rowA.played += 1
    rowB.played += 1

    if (match.result_type === 'no_result') {
      rowA.noResult += 1
      rowB.noResult += 1
      rowA.points += settings.points_nr
      rowB.points += settings.points_nr
      rowA.recentForm.push('N')
      rowB.recentForm.push('N')
      continue
    }

    if (match.result_type === 'tie') {
      rowA.tied += 1
      rowB.tied += 1
      rowA.points += settings.points_tie
      rowB.points += settings.points_tie
      rowA.recentForm.push('T')
      rowB.recentForm.push('T')
    } else if (match.winner_team_id === rowA.team.id) {
      rowA.won += 1
      rowB.lost += 1
      rowA.points += settings.points_win
      rowA.recentForm.push('W')
      rowB.recentForm.push('L')
    } else if (match.winner_team_id === rowB.team.id) {
      rowB.won += 1
      rowA.lost += 1
      rowB.points += settings.points_win
      rowB.recentForm.push('W')
      rowA.recentForm.push('L')
    }

    // NRR excludes Super Overs (innings_no 1 & 2 only)
    const matchInnings = innings.filter((i) => i.match_id === match.id && !i.is_super_over)
    for (const inn of matchInnings) {
      const innBalls = balls.filter((b) => b.innings_id === inn.id)
      const summary = computeInningsSummary(inn, innBalls, players, match)

      const battingRow = rowsMap.get(inn.batting_team_id)
      const bowlingRow = rowsMap.get(inn.bowling_team_id)
      if (!battingRow || !bowlingRow) continue

      const batSquadSize = players.filter((p) => p.team_id === inn.batting_team_id && !p.is_demo).length
      const maxWickets =
        (inn.batting_team_id === fixture.team_a_id ? match.team_a_xi.length : match.team_b_xi.length) ||
        batSquadSize ||
        11
      const isAllOut = summary.wickets >= Math.max(1, maxWickets - 1)
      // Official NRR rule: if all out, count the FULL quota of overs
      const effectiveBalls = isAllOut ? inn.max_overs * 6 : summary.legalBalls

      battingRow.runsScored += summary.totalRuns
      battingRow.ballsFacedEffective += effectiveBalls

      bowlingRow.runsConceded += summary.totalRuns
      bowlingRow.ballsBowledEffective += effectiveBalls
    }
  }

  for (const r of rowsMap.values()) {
    const forRate =
      r.ballsFacedEffective > 0 ? r.runsScored / (r.ballsFacedEffective / 6) : 0
    const againstRate =
      r.ballsBowledEffective > 0 ? r.runsConceded / (r.ballsBowledEffective / 6) : 0
    r.nrr = Number((forRate - againstRate).toFixed(3))
    r.recentForm = r.recentForm.slice(-5)
  }

  return [...rowsMap.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points
    if (b.nrr !== a.nrr) return b.nrr - a.nrr
    if (b.won !== a.won) return b.won - a.won
    return a.team.slot_number - b.team.slot_number
  })
}

// ============================================================================
// OFFICIAL LEADERBOARDS & PLAYER STATS
// ============================================================================
export interface PlayerTournamentStats {
  player: TournamentPlayer
  team: TournamentTeam | null
  matchesPlayed: number
  // Batting
  inningsBatted: number
  notOuts: number
  runs: number
  ballsFaced: number
  fours: number
  sixes: number
  highestScore: number
  highestNotOut: boolean
  fifties: number
  battingAvg: number | null
  strikeRate: number
  // Bowling
  inningsBowled: number
  ballsBowled: number
  oversBowledDisplay: string
  maidens: number
  runsConceded: number
  wickets: number
  bestBowlingWickets: number
  bestBowlingRuns: number
  economy: number | null
  bowlingAvg: number | null
  bowlingStrikeRate: number | null
  // Fielding
  catches: number
  stumpings: number
  runOuts: number
}

export interface TournamentLeaderboards {
  playerStats: PlayerTournamentStats[]
  mostRuns: PlayerTournamentStats[]
  highestScores: PlayerTournamentStats[]
  bestStrikeRate: PlayerTournamentStats[]
  mostFours: PlayerTournamentStats[]
  mostSixes: PlayerTournamentStats[]
  bestBattingAvg: PlayerTournamentStats[]
  mostFifties: PlayerTournamentStats[]
  mostWickets: PlayerTournamentStats[]
  bestBowlingFigures: PlayerTournamentStats[]
  bestEconomy: PlayerTournamentStats[]
  bestBowlingAvg: PlayerTournamentStats[]
  bestBowlingSR: PlayerTournamentStats[]
  mostMaidens: PlayerTournamentStats[]
  mostCatches: PlayerTournamentStats[]
  mostStumpings: PlayerTournamentStats[]
  bestTeamTotals: { team: TournamentTeam; runs: number; wickets: number; overs: string; fixture: TournamentFixture }[]
  biggestWins: { winner: TournamentTeam; loser: TournamentTeam; margin: string; fixture: TournamentFixture }[]
}

export function calculateLeaderboards(snapshot: TournamentSnapshot): TournamentLeaderboards {
  const { teams, players, fixtures, matches, innings, balls, settings } = snapshot
  const teamMap = new Map(teams.map((t) => [t.id, t]))
  const fixtureMap = new Map(fixtures.map((f) => [f.id, f]))

  const statsMap = new Map<string, PlayerTournamentStats>()
  const matchParticipation = new Map<string, Set<string>>()

  for (const p of players) {
    statsMap.set(p.id, {
      player: p,
      team: teamMap.get(p.team_id) ?? null,
      matchesPlayed: 0,
      inningsBatted: 0,
      notOuts: 0,
      runs: 0,
      ballsFaced: 0,
      fours: 0,
      sixes: 0,
      highestScore: 0,
      highestNotOut: false,
      fifties: 0,
      battingAvg: null,
      strikeRate: 0,
      inningsBowled: 0,
      ballsBowled: 0,
      oversBowledDisplay: '0.0',
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      bestBowlingWickets: 0,
      bestBowlingRuns: 9999,
      economy: null,
      bowlingAvg: null,
      bowlingStrikeRate: null,
      catches: 0,
      stumpings: 0,
      runOuts: 0,
    })
    matchParticipation.set(p.id, new Set())
  }

  for (const m of matches) {
    for (const pid of [...m.team_a_xi, ...m.team_b_xi]) {
      matchParticipation.get(pid)?.add(m.id)
    }
  }

  const bestTeamTotals: TournamentLeaderboards['bestTeamTotals'] = []

  // Process balls grouped by innings (exclude Super Overs from standard tournament totals if desired, or keep standard innings <= 2)
  for (const inn of innings) {
    if (inn.is_super_over) continue
    const match = matches.find((m) => m.id === inn.match_id)
    if (!match) continue
    const fixture = fixtureMap.get(match.fixture_id)
    if (!fixture) continue

    const innBalls = balls.filter((b) => b.innings_id === inn.id)
    if (innBalls.length === 0) continue

    const summary = computeInningsSummary(inn, innBalls, players, match)

    const batTeam = teamMap.get(inn.batting_team_id)
    if (batTeam) {
      bestTeamTotals.push({
        team: batTeam,
        runs: summary.totalRuns,
        wickets: summary.wickets,
        overs: summary.oversDisplay,
        fixture,
      })
    }

    for (const bat of summary.batting) {
      const s = statsMap.get(bat.playerId)
      if (!s) continue
      matchParticipation.get(bat.playerId)?.add(match.id)
      s.inningsBatted += 1
      if (!bat.isOut) s.notOuts += 1
      s.runs += bat.runs
      s.ballsFaced += bat.balls
      s.fours += bat.fours
      s.sixes += bat.sixes
      if (bat.runs >= 50) s.fifties += 1
      if (
        bat.runs > s.highestScore ||
        (bat.runs === s.highestScore && !bat.isOut && s.highestNotOut === false)
      ) {
        s.highestScore = bat.runs
        s.highestNotOut = !bat.isOut
      }
    }

    for (const bowl of summary.bowling) {
      const s = statsMap.get(bowl.playerId)
      if (!s) continue
      matchParticipation.get(bowl.playerId)?.add(match.id)
      s.inningsBowled += 1
      s.ballsBowled += bowl.legalBalls
      s.maidens += bowl.maidens
      s.runsConceded += bowl.runsConceded
      s.wickets += bowl.wickets
      if (
        bowl.wickets > s.bestBowlingWickets ||
        (bowl.wickets === s.bestBowlingWickets && bowl.runsConceded < s.bestBowlingRuns)
      ) {
        s.bestBowlingWickets = bowl.wickets
        s.bestBowlingRuns = bowl.runsConceded
      }
    }

    for (const ball of innBalls) {
      if (ball.is_wicket && ball.fielder_id) {
        const fs = statsMap.get(ball.fielder_id)
        if (!fs) continue
        if (ball.wicket_type === 'caught') fs.catches += 1
        if (ball.wicket_type === 'stumped') fs.stumpings += 1
        if (ball.wicket_type === 'run_out') fs.runOuts += 1
      }
    }
  }

  for (const s of statsMap.values()) {
    s.matchesPlayed = matchParticipation.get(s.player.id)?.size ?? 0
    const dismissals = s.inningsBatted - s.notOuts
    s.battingAvg = dismissals > 0 ? Number((s.runs / dismissals).toFixed(2)) : null
    s.strikeRate = s.ballsFaced > 0 ? Number(((s.runs / s.ballsFaced) * 100).toFixed(2)) : 0
    s.oversBowledDisplay = formatOvers(s.ballsBowled)
    s.economy =
      s.ballsBowled > 0 ? Number((s.runsConceded / (s.ballsBowled / 6)).toFixed(2)) : null
    s.bowlingAvg = s.wickets > 0 ? Number((s.runsConceded / s.wickets).toFixed(2)) : null
    s.bowlingStrikeRate = s.wickets > 0 ? Number((s.ballsBowled / s.wickets).toFixed(2)) : null
    if (s.bestBowlingRuns === 9999) s.bestBowlingRuns = 0
  }

  const allStats = [...statsMap.values()]
  const minEconBalls = (settings.min_econ_overs || 2) * 6
  const minSrBalls = settings.min_sr_balls || 10

  const biggestWins: TournamentLeaderboards['biggestWins'] = []
  for (const m of matches) {
    if (m.status !== 'completed' || !m.winner_team_id) continue
    const fixture = fixtureMap.get(m.fixture_id)
    if (!fixture) continue
    const winner = teamMap.get(m.winner_team_id)
    const loserId =
      m.winner_team_id === fixture.team_a_id ? fixture.team_b_id : fixture.team_a_id
    const loser = teamMap.get(loserId)
    if (!winner || !loser) continue
    biggestWins.push({
      winner,
      loser,
      margin: m.result_summary || `${winner.name} won`,
      fixture,
    })
  }

  return {
    playerStats: allStats,
    mostRuns: [...allStats]
      .filter((s) => s.runs > 0)
      .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate),
    highestScores: [...allStats]
      .filter((s) => s.inningsBatted > 0)
      .sort((a, b) => b.highestScore - a.highestScore || Number(b.highestNotOut) - Number(a.highestNotOut)),
    bestStrikeRate: [...allStats]
      .filter((s) => s.ballsFaced >= minSrBalls)
      .sort((a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs),
    mostFours: [...allStats].filter((s) => s.fours > 0).sort((a, b) => b.fours - a.fours),
    mostSixes: [...allStats].filter((s) => s.sixes > 0).sort((a, b) => b.sixes - a.sixes),
    bestBattingAvg: [...allStats]
      .filter((s) => s.battingAvg !== null && s.runs > 0)
      .sort((a, b) => (b.battingAvg ?? 0) - (a.battingAvg ?? 0)),
    mostFifties: [...allStats].filter((s) => s.fifties > 0).sort((a, b) => b.fifties - a.fifties),
    mostWickets: [...allStats]
      .filter((s) => s.wickets > 0)
      .sort((a, b) => b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99)),
    bestBowlingFigures: [...allStats]
      .filter((s) => s.inningsBowled > 0)
      .sort(
        (a, b) =>
          b.bestBowlingWickets - a.bestBowlingWickets || a.bestBowlingRuns - b.bestBowlingRuns
      ),
    bestEconomy: [...allStats]
      .filter((s) => s.ballsBowled >= minEconBalls && s.economy !== null)
      .sort((a, b) => (a.economy ?? 99) - (b.economy ?? 99)),
    bestBowlingAvg: [...allStats]
      .filter((s) => s.wickets > 0 && s.bowlingAvg !== null)
      .sort((a, b) => (a.bowlingAvg ?? 999) - (b.bowlingAvg ?? 999)),
    bestBowlingSR: [...allStats]
      .filter((s) => s.wickets > 0 && s.bowlingStrikeRate !== null)
      .sort((a, b) => (a.bowlingStrikeRate ?? 999) - (b.bowlingStrikeRate ?? 999)),
    mostMaidens: [...allStats].filter((s) => s.maidens > 0).sort((a, b) => b.maidens - a.maidens),
    mostCatches: [...allStats].filter((s) => s.catches > 0).sort((a, b) => b.catches - a.catches),
    mostStumpings: [...allStats].filter((s) => s.stumpings > 0).sort((a, b) => b.stumpings - a.stumpings),
    bestTeamTotals: bestTeamTotals.sort((a, b) => b.runs - a.runs || a.wickets - b.wickets).slice(0, 10),
    biggestWins: biggestWins.slice(0, 10),
  }
}
