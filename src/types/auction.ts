import type { PlayingRole } from './player'

export type AuctionStatus = 'sold' | 'unsold' | 'pending'

export interface AuctionTeam {
  id: string
  slot_number: number
  name: string
  short_code: string
  color: string
  logo_url: string
  banner_url: string
  owner_name: string
  captain_name: string
  icon_player: string
  purse: number | null
  created_at: string
  updated_at: string
}

export interface AuctionSettings {
  id: number
  currency_label: string
  target_squad_size: number | null
  min_bid_reserve: number
  now_bidding_player_id: string | null
  updated_at: string
}

export interface AuctionResult {
  id: string
  player_id: string
  sr_no: number
  team_id: string | null
  price: number
  status: AuctionStatus
  is_demo: boolean
  updated_at: string
  updated_by: string | null
}

export interface PublicAuctionPlayer {
  id: string
  registration_id: string
  sr_no: number
  full_name: string
  playing_role: PlayingRole
  batting_style: string
  bowling_style: string
  photo_url: string
  is_demo: boolean
}

export interface EnrichedAuctionPlayer extends PublicAuctionPlayer {
  auction_status: AuctionStatus
  team_id: string | null
  team: AuctionTeam | null
  price: number
  result_updated_at: string | null
}

export interface TeamSummary {
  team: AuctionTeam
  squad: EnrichedAuctionPlayer[]
  playersBought: number
  totalSpent: number
  remainingPurse: number | null
  maxAllowedBid: number | null
}

export interface AuctionAuditEntry {
  id: string
  action: string
  player_id: string | null
  sr_no: number | null
  player_name: string
  old_value: Record<string, unknown> | null
  new_value: Record<string, unknown> | null
  performed_by: string
  is_demo: boolean
  reverted: boolean
  created_at: string
}

export interface PublicAuctionSnapshot {
  teams: AuctionTeam[]
  settings: AuctionSettings
  results: AuctionResult[]
  players: PublicAuctionPlayer[]
}
