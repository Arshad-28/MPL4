export const PLAYING_ROLES = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicketkeeper',
] as const

export type PlayingRole = (typeof PLAYING_ROLES)[number]

export const BATTING_STYLES = ['Right Handed', 'Left Handed'] as const

export type BattingStyle = (typeof BATTING_STYLES)[number]

export const BOWLING_STYLES = [
  'Right Arm Fast',
  'Left Arm Fast',
  'Right Arm Medium',
  'Left Arm Medium',
  'Right Arm Spin',
  'Left Arm Spin',
  "Doesn't Bowl",
] as const

export type BowlingStyle = (typeof BOWLING_STYLES)[number]

export const REGISTRATION_STATUSES = ['Pending', 'Approved', 'Rejected'] as const

export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number]

export interface Player {
  id: string
  registration_id: string
  full_name: string
  mobile_number: string | null
  age: number | null
  playing_role: PlayingRole
  batting_style: BattingStyle | 'Not Specified'
  bowling_style: BowlingStyle | 'Not Specified'
  photo_url: string
  assigned_number: number | null
  registration_status: RegistrationStatus
  is_demo?: boolean
  created_at: string
}

export interface RegistrationConfirmation {
  id: string
  registration_id: string
  full_name: string
  playing_role: PlayingRole
  registration_status: RegistrationStatus
  photo_url: string
  created_at: string
}

export interface PublicTournamentInfo {
  registration_open: boolean
  total_players: number
}

export function normalizeMobileNumber(raw: string): string {
  let digits = raw.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  }
  return digits
}
