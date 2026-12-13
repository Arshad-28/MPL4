import type { TournamentTeam } from '../types/tournament'

export interface GeneratedFixtureDraft {
  match_no: number
  round_no: number
  team_a_id: string
  team_b_id: string
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

/**
 * Generates random single round-robin pairings using Berger circle rotation,
 * then orders matches greedily to avoid any team playing two consecutive matches.
 */
function generateSingleLegPairs(teamIds: string[]): { roundNo: number; a: string; b: string }[] {
  const shuffled = shuffle(teamIds)
  const list: (string | null)[] = [...shuffled]
  if (list.length % 2 === 1) {
    list.push(null) // bye slot for odd number of teams
  }

  const n = list.length
  const totalRounds = n - 1
  const pairs: { roundNo: number; a: string; b: string }[] = []

  const fixed = list[0]
  let rotating = list.slice(1)

  for (let r = 0; r < totalRounds; r++) {
    const roundSlots = [fixed, ...rotating]
    const roundPairs: { a: string; b: string }[] = []

    for (let i = 0; i < n / 2; i++) {
      const t1 = roundSlots[i]
      const t2 = roundSlots[n - 1 - i]
      if (t1 && t2) {
        if (Math.random() < 0.5) {
          roundPairs.push({ a: t1, b: t2 })
        } else {
          roundPairs.push({ a: t2, b: t1 })
        }
      }
    }

    for (const p of shuffle(roundPairs)) {
      pairs.push({ roundNo: r + 1, a: p.a, b: p.b })
    }

    // Rotate circle
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, -1)]
  }

  return pairs
}

/**
 * Orders pairings so consecutive matches avoid repeating either team whenever possible.
 */
function spreadConsecutiveMatches(
  rawPairs: { roundNo: number; a: string; b: string }[]
): { roundNo: number; a: string; b: string }[] {
  const pool = [...rawPairs]
  const ordered: { roundNo: number; a: string; b: string }[] = []

  while (pool.length > 0) {
    const prev = ordered[ordered.length - 1]
    let chosenIdx = -1

    if (!prev) {
      chosenIdx = 0
    } else {
      // Prefer a match from the earliest available round with neither team in prev match
      const cleanIdx = pool.findIndex(
        (m) => m.a !== prev.a && m.a !== prev.b && m.b !== prev.a && m.b !== prev.b
      )
      if (cleanIdx !== -1) {
        chosenIdx = cleanIdx
      } else {
        // Fallback: pick first remaining if mathematically unavoidable (e.g., < 4 teams)
        chosenIdx = 0
      }
    }

    ordered.push(pool[chosenIdx])
    pool.splice(chosenIdx, 1)
  }

  return ordered
}

export function drawRandomFixtures(
  teams: TournamentTeam[],
  mode: 'single' | 'double'
): GeneratedFixtureDraft[] {
  if (teams.length < 2) {
    throw new Error('At least 2 teams are required to draw fixtures.')
  }

  const teamIds = teams.map((t) => t.id)
  const leg1 = spreadConsecutiveMatches(generateSingleLegPairs(teamIds))

  if (mode === 'single') {
    return leg1.map((m, idx) => ({
      match_no: idx + 1,
      round_no: m.roundNo,
      team_a_id: m.a,
      team_b_id: m.b,
    }))
  }

  // Double round-robin: randomize second leg order separately & reverse home/away
  const maxRound1 = Math.max(...leg1.map((m) => m.roundNo), 0)
  const leg2Raw = generateSingleLegPairs(teamIds).map((m) => ({
    roundNo: m.roundNo + maxRound1,
    a: m.b,
    b: m.a,
  }))
  const combined = spreadConsecutiveMatches([...leg1, ...leg2Raw])

  return combined.map((m, idx) => ({
    match_no: idx + 1,
    round_no: m.roundNo,
    team_a_id: m.a,
    team_b_id: m.b,
  }))
}
