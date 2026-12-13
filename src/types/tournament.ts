export const PLAYER_ROLES = [
  'Batsman',
  'Bowler',
  'All-rounder',
  'Wicket-keeper',
] as const

export type PlayerRole = (typeof PLAYER_ROLES)[number]

export const BATTING_STYLES = ['Right-hand', 'Left-hand'] as const
export type BattingStyle = (typeof BATTING_STYLES)[number]

export const BOWLING_STYLES = [
  'Right-arm fast',
  'Right-arm medium',
  'Right-arm off-spin',
  'Left-arm orthodox',
  'Left-arm fast',
  'Leg-spin',
  'Right-arm leg-spin',
  'Left-arm medium',
  'Left-arm spin',
  'None',
] as const
export type BowlingStyle = (typeof BOWLING_STYLES)[number]

export const PLAYER_TAGS = ['C', 'VC', 'Owner', 'WK'] as const
export type PlayerTag = (typeof PLAYER_TAGS)[number]

export const WICKET_TYPES = [
  'bowled',
  'caught',
  'lbw',
  'run_out',
  'stumped',
  'hit_wicket',
  'retired',
] as const
export type WicketType = (typeof WICKET_TYPES)[number]

export const WICKET_LABELS: Record<WicketType, string> = {
  bowled: 'Bowled',
  caught: 'Caught',
  lbw: 'LBW',
  run_out: 'Run out',
  stumped: 'Stumped',
  hit_wicket: 'Hit wicket',
  retired: 'Retired',
}

export type ExtrasType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye'
export type FixtureStage = 'league' | 'quarter_final' | 'semi_final' | 'eliminator' | 'final'
export type FixtureStatus = 'scheduled' | 'live' | 'completed' | 'no_result'
export type MatchStatus = 'setup' | 'live' | 'completed'
export type MatchResultType = 'runs' | 'wickets' | 'tie' | 'super_over' | 'no_result'

export interface TournamentTeam {
  id: string
  slot_number: number
  name: string
  short_code: string
  color: string
  logo_url: string
  banner_url: string
  owner_name: string
  captain_name: string
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface TeamAccessLink {
  team_id: string
  slot_number: number
  name: string
  short_code: string
  color: string
  token: string
  enabled: boolean
  updated_at: string
}

export interface TournamentPlayer {
  id: string
  team_id: string
  name: string
  mobile?: string
  photo_url: string
  batting_style: BattingStyle
  bowling_style: BowlingStyle
  role: PlayerRole
  tags: PlayerTag[]
  is_demo: boolean
  created_at: string
}

export interface TournamentSettings {
  id: number
  tournament_name: string
  overs_per_innings: number
  wide_runs: number
  noball_runs: number
  free_hit_on_noball: boolean
  max_overs_per_bowler: number | null
  points_win: number
  points_tie: number
  points_nr: number
  min_sr_balls: number
  min_econ_overs: number
  target_squad_size?: number
  fixtures_locked: boolean
  updated_at: string
}

export interface TournamentFixture {
  id: string
  match_no: number
  stage: FixtureStage
  round_no: number
  team_a_id: string
  team_b_id: string
  match_date: string
  match_time: string
  venue: string
  status: FixtureStatus
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface TournamentMatch {
  id: string
  fixture_id: string
  overs_per_innings: number
  wide_runs: number
  noball_runs: number
  free_hit_on_noball: boolean
  max_overs_per_bowler: number
  toss_winner_team_id: string | null
  toss_decision: 'bat' | 'bowl' | null
  team_a_xi: string[]
  team_b_xi: string[]
  status: MatchStatus
  current_innings_no: number
  result_type: MatchResultType | null
  winner_team_id: string | null
  result_summary: string
  player_of_match_id: string | null
  scorer_session_id: string | null
  scorer_heartbeat_at: string | null
  version: number
  is_demo: boolean
  updated_at: string
}

export interface TournamentInnings {
  id: string
  match_id: string
  innings_no: number
  batting_team_id: string
  bowling_team_id: string
  target_runs: number | null
  max_overs: number
  is_super_over: boolean
  status: 'not_started' | 'in_progress' | 'completed'
  striker_id: string | null
  non_striker_id: string | null
  current_bowler_id: string | null
  total_runs: number
  wickets: number
  legal_balls: number
  extras_wides: number
  extras_noballs: number
  extras_byes: number
  extras_legbyes: number
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface TournamentBall {
  id: string
  match_id: string
  innings_id: string
  sequence_no: number
  over_no: number
  ball_in_over: number
  is_legal: boolean
  batsman_id: string
  non_striker_id: string
  bowler_id: string
  runs_bat: number
  extras_type: ExtrasType
  extras_runs: number
  is_wicket: boolean
  wicket_type: WicketType | null
  out_player_id: string | null
  fielder_id: string | null
  is_free_hit: boolean
  is_edited: boolean
  commentary: string
  is_demo: boolean
  created_at: string
}

export interface OrganiserAuditEntry {
  id: string
  actor: string
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown> | null
  is_demo: boolean
  created_at: string
}

export interface TournamentSnapshot {
  settings: TournamentSettings
  teams: TournamentTeam[]
  players: TournamentPlayer[]
  fixtures: TournamentFixture[]
  matches: TournamentMatch[]
  innings: TournamentInnings[]
  balls: TournamentBall[]
}
