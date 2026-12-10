import { isSupabaseConfigured, supabase } from './supabase'
import type {
  AuctionAuditEntry,
  AuctionResult,
  AuctionSettings,
  AuctionTeam,
  EnrichedAuctionPlayer,
  PublicAuctionPlayer,
  PublicAuctionSnapshot,
  TeamSummary,
} from '../types/auction'
import type { PlayingRole } from '../types/player'

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Check your .env.local settings.')
  }
  return supabase
}

function mapAuctionError(error: { message?: string; code?: string } | null): string {
  const msg = error?.message ?? ''
  if (msg.includes('UNAUTHORIZED')) {
    return 'Access denied. Only the authorized organizer can modify auction results.'
  }
  if (msg.includes('ALREADY_SOLD')) {
    return 'This player is already marked SOLD. Edit or Undo the sale instead.'
  }
  if (msg.includes('INVALID_PRICE')) {
    return 'Final price must be a positive number greater than 0.'
  }
  if (msg.includes('PLAYER_NOT_FOUND')) {
    return 'Player not found in database.'
  }
  if (msg.includes('TEAM_NOT_FOUND')) {
    return 'Selected team does not exist.'
  }
  if (msg.includes('CONFLICT_MODIFIED')) {
    return 'This sale was just modified by another session. Data has been refreshed — please review and try again.'
  }
  if (msg.includes('NOTHING_TO_UNDO')) {
    return 'There are no recent sales or unsold entries to undo.'
  }
  if (msg.includes('DUPLICATE_SR_NO')) {
    return 'That Sr No is already assigned to another player.'
  }
  if (
    msg.includes('does not exist') ||
    msg.includes('Could not find the function') ||
    msg.includes('schema cache')
  ) {
    return 'Live Auction database migration required: please run supabase/migrations/add_live_auction.sql in Supabase SQL Editor.'
  }
  return msg || 'Auction request failed. Please check your connection and try again.'
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      const msg = err instanceof Error ? err.message.toLowerCase() : ''
      const isNetwork =
        msg.includes('failed to fetch') ||
        msg.includes('network') ||
        msg.includes('timeout')
      if (!isNetwork || attempt === retries) {
        throw err
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)))
    }
  }
  throw lastError
}

export async function fetchPublicAuctionSnapshot(): Promise<PublicAuctionSnapshot> {
  const client = requireSupabase()

  return withRetry(async () => {
    const [teamsRes, settingsRes, resultsRes, playersRes] = await Promise.all([
      client.from('auction_teams').select('*').order('slot_number', { ascending: true }),
      client.from('auction_settings').select('*').eq('id', 1).single(),
      client.from('auction_results').select('*').order('updated_at', { ascending: false }),
      client.rpc('get_public_auction_players'),
    ])

    if (teamsRes.error) throw new Error(mapAuctionError(teamsRes.error))
    if (settingsRes.error) throw new Error(mapAuctionError(settingsRes.error))
    if (resultsRes.error) throw new Error(mapAuctionError(resultsRes.error))
    if (playersRes.error) throw new Error(mapAuctionError(playersRes.error))

    return {
      teams: ((teamsRes.data ?? []) as AuctionTeam[]).map((t) => ({
        ...t,
        logo_url: t.logo_url ?? '',
        banner_url: t.banner_url ?? '',
        owner_name: t.owner_name ?? '',
        captain_name: t.captain_name ?? '',
        icon_player: t.icon_player ?? '',
      })),
      settings: settingsRes.data as AuctionSettings,
      results: (resultsRes.data ?? []) as AuctionResult[],
      players: (playersRes.data ?? []) as PublicAuctionPlayer[],
    }
  })
}

export function buildEnrichedAuctionData(snapshot: PublicAuctionSnapshot): {
  enrichedPlayers: EnrichedAuctionPlayer[]
  teamSummaries: TeamSummary[]
  soldPlayers: EnrichedAuctionPlayer[]
  unsoldPlayers: EnrichedAuctionPlayer[]
  pendingPlayers: EnrichedAuctionPlayer[]
  nowBiddingPlayer: EnrichedAuctionPlayer | null
} {
  const teamMap = new Map<string, AuctionTeam>()
  for (const t of snapshot.teams) {
    teamMap.set(t.id, t)
  }

  const resultMap = new Map<string, AuctionResult>()
  for (const r of snapshot.results) {
    resultMap.set(r.player_id, r)
  }

  const enrichedPlayers: EnrichedAuctionPlayer[] = snapshot.players.map((p) => {
    const res = resultMap.get(p.id)
    const team = res?.team_id ? teamMap.get(res.team_id) ?? null : null
    return {
      ...p,
      auction_status: res?.status ?? 'pending',
      team_id: res?.team_id ?? null,
      team,
      price: res?.price ?? 0,
      result_updated_at: res?.updated_at ?? null,
    }
  })

  const soldPlayers = enrichedPlayers
    .filter((p) => p.auction_status === 'sold')
    .sort((a, b) =>
      (b.result_updated_at ?? '').localeCompare(a.result_updated_at ?? '')
    )

  const unsoldPlayers = enrichedPlayers
    .filter((p) => p.auction_status === 'unsold')
    .sort((a, b) => a.sr_no - b.sr_no)

  const pendingPlayers = enrichedPlayers
    .filter((p) => p.auction_status === 'pending')
    .sort((a, b) => a.sr_no - b.sr_no)

  const nowBiddingPlayer = snapshot.settings.now_bidding_player_id
    ? enrichedPlayers.find((p) => p.id === snapshot.settings.now_bidding_player_id) ?? null
    : null

  const teamSummaries: TeamSummary[] = snapshot.teams.map((team) => {
    const squad = soldPlayers
      .filter((p) => p.team_id === team.id)
      .sort((a, b) => b.price - a.price || a.sr_no - b.sr_no)
    const totalSpent = squad.reduce((sum, p) => sum + p.price, 0)
    const remainingPurse = team.purse !== null ? team.purse - totalSpent : null

    let maxAllowedBid: number | null = remainingPurse
    if (remainingPurse !== null && snapshot.settings.target_squad_size) {
      const slotsLeftAfterThis = Math.max(
        0,
        snapshot.settings.target_squad_size - squad.length - 1
      )
      const reserve = slotsLeftAfterThis * (snapshot.settings.min_bid_reserve || 0)
      maxAllowedBid = Math.max(0, remainingPurse - reserve)
    }

    return {
      team,
      squad,
      playersBought: squad.length,
      totalSpent,
      remainingPurse,
      maxAllowedBid,
    }
  })

  return {
    enrichedPlayers,
    teamSummaries,
    soldPlayers,
    unsoldPlayers,
    pendingPlayers,
    nowBiddingPlayer,
  }
}

// ============================================================================
// Admin Mutations
// ============================================================================

export async function recordAuctionSale(
  playerId: string,
  teamId: string,
  price: number
): Promise<AuctionResult> {
  const client = requireSupabase()
  return withRetry(async () => {
    const { data, error } = await client.rpc('auction_record_sale', {
      p_player_id: playerId,
      p_team_id: teamId,
      p_price: Math.round(price),
    })
    if (error) throw new Error(mapAuctionError(error))
    return data as AuctionResult
  }, 1)
}

export async function markPlayerUnsold(playerId: string): Promise<AuctionResult> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('auction_mark_unsold', {
    p_player_id: playerId,
  })
  if (error) throw new Error(mapAuctionError(error))
  return data as AuctionResult
}

export async function returnPlayerToPool(playerId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('auction_return_to_pool', {
    p_player_id: playerId,
  })
  if (error) throw new Error(mapAuctionError(error))
}

export async function editAuctionSale(
  playerId: string,
  teamId: string,
  price: number,
  expectedUpdatedAt: string | null
): Promise<AuctionResult> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('auction_edit_sale', {
    p_player_id: playerId,
    p_team_id: teamId,
    p_price: Math.round(price),
    p_expected_updated_at: expectedUpdatedAt,
  })
  if (error) throw new Error(mapAuctionError(error))
  return data as AuctionResult
}

export async function undoLastAuctionAction(): Promise<{
  undone_action: string
  player_name: string
  sr_no: number | null
}> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('auction_undo_last_sale')
  if (error) throw new Error(mapAuctionError(error))
  return data as { undone_action: string; player_name: string; sr_no: number | null }
}

export async function quickAddAuctionPlayer(
  fullName: string,
  playingRole: PlayingRole,
  srNo?: number | null
): Promise<{ id: string; sr_no: number; full_name: string; playing_role: PlayingRole }> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('auction_quick_add_player', {
    p_full_name: fullName.trim(),
    p_playing_role: playingRole,
    p_sr_no: srNo ?? null,
  })
  if (error) throw new Error(mapAuctionError(error))
  return data as { id: string; sr_no: number; full_name: string; playing_role: PlayingRole }
}

export async function setNowBiddingPlayer(playerId: string | null): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('auction_set_now_bidding', {
    p_player_id: playerId,
  })
  if (error) throw new Error(mapAuctionError(error))
}

export async function updateAuctionTeam(
  teamId: string,
  updates: {
    name: string
    short_code: string
    color: string
    logo_url: string
    banner_url: string
    owner_name: string
    captain_name: string
    icon_player: string
    purse: number | null
  }
): Promise<AuctionTeam> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('auction_teams')
    .update({
      name: updates.name.trim(),
      short_code: updates.short_code.trim().toUpperCase(),
      color: updates.color.trim(),
      logo_url: updates.logo_url.trim(),
      banner_url: updates.banner_url.trim(),
      owner_name: updates.owner_name.trim(),
      captain_name: updates.captain_name.trim(),
      icon_player: updates.icon_player.trim(),
      purse: updates.purse,
      updated_at: new Date().toISOString(),
    })
    .eq('id', teamId)
    .select('*')
    .single()

  if (error) throw new Error(mapAuctionError(error))
  return data as AuctionTeam
}

export async function applyFixedPurseToAllTeams(purse: number | null): Promise<void> {
  const client = requireSupabase()
  if (purse !== null && (!Number.isFinite(purse) || purse < 0)) {
    throw new Error('Starting purse must be 0 or greater.')
  }
  const { error } = await client
    .from('auction_teams')
    .update({
      purse: purse !== null ? Math.round(purse) : null,
      updated_at: new Date().toISOString(),
    })
    .gte('slot_number', 1)

  if (error) throw new Error(mapAuctionError(error))
}

export async function updateAuctionSettings(updates: {
  currency_label: string
  target_squad_size: number | null
  min_bid_reserve: number
}): Promise<AuctionSettings> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('auction_settings')
    .update({
      currency_label: updates.currency_label.trim() || 'Rs.',
      target_squad_size: updates.target_squad_size,
      min_bid_reserve: Math.max(0, Math.round(updates.min_bid_reserve || 0)),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select('*')
    .single()

  if (error) throw new Error(mapAuctionError(error))
  return data as AuctionSettings
}

export async function fetchAuctionAuditLog(limit = 80): Promise<AuctionAuditEntry[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('auction_audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(mapAuctionError(error))
  return (data ?? []) as AuctionAuditEntry[]
}
