import {
  PLAYER_PHOTOS_BUCKET,
  isSupabaseConfigured,
  supabase,
} from './supabase'
import type {
  BattingStyle,
  BowlingStyle,
  FixtureStage,
  FixtureStatus,
  MatchResultType,
  OrganiserAuditEntry,
  PlayerRole,
  PlayerTag,
  TeamAccessLink,
  TournamentBall,
  TournamentFixture,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentSettings,
  TournamentSnapshot,
  TournamentTeam,
} from '../types/tournament'

export const AUTHORIZED_ADMIN_EMAIL = 'arshharshad421@gmail.com'

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Check your .env.local settings.')
  }
  return supabase
}

function mapDbError(error: { message?: string } | null): string {
  const msg = error?.message ?? ''
  if (msg.includes('INVALID_OR_DISABLED_TOKEN')) {
    return 'This Team Manager link is invalid or has been disabled by the organiser.'
  }
  if (msg.includes('UNAUTHORIZED')) {
    return 'Access denied. Only the authorized tournament organiser can perform this action.'
  }
  if (msg.includes('INVALID_NAME')) {
    return 'Player name must be 2–80 characters.'
  }
  if (msg.includes('PLAYER_NOT_FOUND')) {
    return 'Player was not found in this team.'
  }
  if (
    msg.includes('Could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  ) {
    return 'Live Tournament migration required: please run supabase/migrations/live_tournament.sql in Supabase SQL Editor.'
  }
  return msg || 'Request failed. Please check your connection and try again.'
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      const msg = err instanceof Error ? err.message.toLowerCase() : ''
      const isNetwork =
        msg.includes('failed to fetch') ||
        msg.includes('network') ||
        msg.includes('timeout')
      if (!isNetwork || i === retries) throw err
      await new Promise((r) => setTimeout(r, 400 * (i + 1)))
    }
  }
  throw lastError
}

// ============================================================================
// Admin Auth
// ============================================================================
export async function signInAdmin(email: string, password: string) {
  const client = requireSupabase()
  const normalizedEmail = email.trim().toLowerCase()
  if (!isAuthorizedAdminEmail(normalizedEmail)) {
    throw new Error('Access denied. Only the authorized organizer email can access this portal.')
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  })
  if (error) throw new Error(error.message || 'Invalid organizer email or password.')
  if (!isAuthorizedAdminEmail(data.user?.email)) {
    await client.auth.signOut().catch(() => undefined)
    throw new Error('Access denied. Only the authorized organizer email can access this portal.')
  }
  return data
}

export async function signOutAdmin() {
  const client = requireSupabase()
  const { error } = await client.auth.signOut()
  if (error) throw new Error(error.message)
}

// ============================================================================
// Public Live Snapshot (No mobile numbers, no tokens)
// ============================================================================
export async function fetchPublicTournamentSnapshot(): Promise<TournamentSnapshot> {
  const client = requireSupabase()
  return withRetry(async () => {
    const [settingsRes, teamsRes, playersRes, fixturesRes, matchesRes, inningsRes, ballsRes] =
      await Promise.all([
        client.from('tournament_settings').select('*').eq('id', 1).single(),
        client.from('teams').select('*').order('slot_number', { ascending: true }),
        client.from('players').select('*').order('name', { ascending: true }),
        client.from('fixtures').select('*').order('match_no', { ascending: true }),
        client.from('matches').select('*').order('updated_at', { ascending: false }),
        client.from('innings').select('*').order('innings_no', { ascending: true }),
        client.from('balls').select('*').order('sequence_no', { ascending: true }),
      ])

    if (settingsRes.error) throw new Error(mapDbError(settingsRes.error))
    if (teamsRes.error) throw new Error(mapDbError(teamsRes.error))
    if (playersRes.error) throw new Error(mapDbError(playersRes.error))
    if (fixturesRes.error) throw new Error(mapDbError(fixturesRes.error))
    if (matchesRes.error) throw new Error(mapDbError(matchesRes.error))
    if (inningsRes.error) throw new Error(mapDbError(inningsRes.error))
    if (ballsRes.error) throw new Error(mapDbError(ballsRes.error))

    return {
      settings: settingsRes.data as TournamentSettings,
      teams: (teamsRes.data ?? []) as TournamentTeam[],
      players: (playersRes.data ?? []) as TournamentPlayer[],
      fixtures: (fixturesRes.data ?? []) as TournamentFixture[],
      matches: (matchesRes.data ?? []) as TournamentMatch[],
      innings: (inningsRes.data ?? []) as TournamentInnings[],
      balls: (ballsRes.data ?? []) as TournamentBall[],
    }
  })
}

// ============================================================================
// Photo Upload Helper (Compressed JPEG under squads/ folder)
// ============================================================================
export async function uploadSquadPlayerPhoto(teamId: string, blob: Blob): Promise<string> {
  const client = requireSupabase()
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const path = `squads/${teamId}/${Date.now()}-${uniqueId}.jpg`

  const { error } = await client.storage.from(PLAYER_PHOTOS_BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '3600',
    upsert: false,
  })
  if (error) {
    throw new Error(`Photo upload failed: ${error.message}`)
  }

  const { data } = client.storage.from(PLAYER_PHOTOS_BUCKET).getPublicUrl(path)
  if (!data?.publicUrl) throw new Error('Could not resolve uploaded photo URL.')
  return data.publicUrl
}

// ============================================================================
// Team Manager Private Workspace APIs (Token validated server-side)
// ============================================================================
export async function fetchTeamManagerWorkspace(
  token: string
): Promise<{ team: TournamentTeam; players: TournamentPlayer[] }> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('tm_get_workspace', { p_token: token })
  if (error) throw new Error(mapDbError(error))
  const res = data as { team: TournamentTeam; players: TournamentPlayer[] }
  return res
}

export async function teamManagerUpsertPlayer(
  token: string,
  input: {
    id?: string | null
    name: string
    mobile: string
    photo_url: string
    batting_style: BattingStyle
    bowling_style: BowlingStyle
    role: PlayerRole
    tags: PlayerTag[]
  }
): Promise<TournamentPlayer> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('tm_upsert_player', {
    p_token: token,
    p_player_id: input.id ?? null,
    p_name: input.name,
    p_mobile: input.mobile,
    p_photo_url: input.photo_url,
    p_batting_style: input.batting_style,
    p_bowling_style: input.bowling_style,
    p_role: input.role,
    p_tags: input.tags,
  })
  if (error) throw new Error(mapDbError(error))
  return data as TournamentPlayer
}

export async function teamManagerDeletePlayer(token: string, playerId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('tm_delete_player', {
    p_token: token,
    p_player_id: playerId,
  })
  if (error) throw new Error(mapDbError(error))
}

// ============================================================================
// Main Organiser Admin APIs
// ============================================================================
export async function adminFetchPlayersWithContacts(): Promise<TournamentPlayer[]> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_get_players_with_contacts')
  if (error) throw new Error(mapDbError(error))
  return (data ?? []) as TournamentPlayer[]
}

export async function adminUpsertPlayer(input: {
  team_id: string
  id?: string | null
  name: string
  mobile: string
  photo_url: string
  batting_style: BattingStyle
  bowling_style: BowlingStyle
  role: PlayerRole
  tags: PlayerTag[]
}): Promise<TournamentPlayer> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_upsert_player', {
    p_team_id: input.team_id,
    p_player_id: input.id ?? null,
    p_name: input.name,
    p_mobile: input.mobile,
    p_photo_url: input.photo_url,
    p_batting_style: input.batting_style,
    p_bowling_style: input.bowling_style,
    p_role: input.role,
    p_tags: input.tags,
  })
  if (error) throw new Error(mapDbError(error))
  return data as TournamentPlayer
}

export async function adminDeletePlayer(playerId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('players').delete().eq('id', playerId)
  if (error) throw new Error(mapDbError(error))
}

export async function adminUpdateTeam(
  teamId: string,
  updates: {
    name: string
    short_code: string
    color: string
    owner_name: string
    captain_name: string
    banner_url?: string
  }
): Promise<TournamentTeam> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('teams')
    .update({
      name: updates.name.trim(),
      short_code: updates.short_code.trim().toUpperCase(),
      color: updates.color.trim(),
      owner_name: updates.owner_name.trim(),
      captain_name: updates.captain_name.trim(),
      ...(updates.banner_url !== undefined ? { banner_url: updates.banner_url.trim() } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', teamId)
    .select('*')
    .single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentTeam
}

export async function adminFetchTeamLinks(): Promise<TeamAccessLink[]> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_get_team_links')
  if (error) throw new Error(mapDbError(error))
  return (data ?? []) as TeamAccessLink[]
}

export async function adminRegenerateTeamToken(teamId: string): Promise<string> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_regenerate_team_token', {
    p_team_id: teamId,
  })
  if (error) throw new Error(mapDbError(error))
  return String(data)
}

export async function adminToggleTeamToken(teamId: string, enabled: boolean): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('admin_toggle_team_token', {
    p_team_id: teamId,
    p_enabled: enabled,
  })
  if (error) throw new Error(mapDbError(error))
}

export async function adminUpdateTournamentSettings(
  updates: Partial<TournamentSettings>
): Promise<TournamentSettings> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('tournament_settings')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select('*')
    .single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentSettings
}

export async function adminSaveLeagueFixtures(
  drafts: {
    match_no: number
    round_no: number
    team_a_id: string
    team_b_id: string
    match_date: string
    match_time: string
    venue: string
  }[]
): Promise<TournamentFixture[]> {
  const client = requireSupabase()

  // Verify fixtures are not locked
  const { data: sData } = await client
    .from('tournament_settings')
    .select('fixtures_locked')
    .eq('id', 1)
    .single()
  if (sData?.fixtures_locked) {
    throw new Error('Fixtures are locked because the first match has already started.')
  }

  // Delete unstarted non-demo league fixtures before inserting the newly drawn list
  const { error: delErr } = await client
    .from('fixtures')
    .delete()
    .eq('stage', 'league')
    .eq('is_demo', false)
  if (delErr) throw new Error(mapDbError(delErr))

  const { data, error } = await client
    .from('fixtures')
    .insert(
      drafts.map((d) => ({
        match_no: d.match_no,
        stage: 'league' as FixtureStage,
        round_no: d.round_no,
        team_a_id: d.team_a_id,
        team_b_id: d.team_b_id,
        match_date: d.match_date,
        match_time: d.match_time,
        venue: d.venue,
        status: 'scheduled' as FixtureStatus,
        is_demo: false,
      }))
    )
    .select('*')
    .order('match_no', { ascending: true })

  if (error) throw new Error(mapDbError(error))
  return (data ?? []) as TournamentFixture[]
}

export async function adminAddKnockoutFixture(input: {
  match_no: number
  stage: FixtureStage
  team_a_id: string
  team_b_id: string
  match_date: string
  match_time: string
  venue: string
}): Promise<TournamentFixture> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('fixtures')
    .insert({
      match_no: input.match_no,
      stage: input.stage,
      round_no: 99,
      team_a_id: input.team_a_id,
      team_b_id: input.team_b_id,
      match_date: input.match_date,
      match_time: input.match_time,
      venue: input.venue,
      status: 'scheduled',
      is_demo: false,
    })
    .select('*')
    .single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentFixture
}

export async function adminUpdateFixtureDetails(
  fixtureId: string,
  updates: Partial<Pick<TournamentFixture, 'match_date' | 'match_time' | 'venue' | 'status'>>
): Promise<TournamentFixture> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('fixtures')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', fixtureId)
    .select('*')
    .single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentFixture
}

export async function adminDeleteFixture(fixtureId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('fixtures').delete().eq('id', fixtureId)
  if (error) throw new Error(mapDbError(error))
}

// ============================================================================
// Live Scoring Match / Innings / Balls APIs
// ============================================================================
export async function adminCreateOrStartMatch(input: {
  fixture: TournamentFixture
  overs_per_innings: number
  wide_runs: number
  noball_runs: number
  free_hit_on_noball: boolean
  max_overs_per_bowler: number
  toss_winner_team_id: string
  toss_decision: 'bat' | 'bowl'
  team_a_xi: string[]
  team_b_xi: string[]
  striker_id: string
  non_striker_id: string
  bowler_id: string
  scorer_session_id: string
}): Promise<{ match: TournamentMatch; innings: TournamentInnings }> {
  const client = requireSupabase()

  // Determine batting first team from toss
  const battingFirstId =
    input.toss_decision === 'bat'
      ? input.toss_winner_team_id
      : input.toss_winner_team_id === input.fixture.team_a_id
        ? input.fixture.team_b_id
        : input.fixture.team_a_id
  const bowlingFirstId =
    battingFirstId === input.fixture.team_a_id
      ? input.fixture.team_b_id
      : input.fixture.team_a_id

  const { data: matchData, error: mErr } = await client
    .from('matches')
    .upsert(
      {
        fixture_id: input.fixture.id,
        overs_per_innings: input.overs_per_innings,
        wide_runs: input.wide_runs,
        noball_runs: input.noball_runs,
        free_hit_on_noball: input.free_hit_on_noball,
        max_overs_per_bowler: input.max_overs_per_bowler,
        toss_winner_team_id: input.toss_winner_team_id,
        toss_decision: input.toss_decision,
        team_a_xi: input.team_a_xi,
        team_b_xi: input.team_b_xi,
        status: 'live',
        current_innings_no: 1,
        scorer_session_id: input.scorer_session_id,
        scorer_heartbeat_at: new Date().toISOString(),
        is_demo: input.fixture.is_demo,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'fixture_id' }
    )
    .select('*')
    .single()

  if (mErr) throw new Error(mapDbError(mErr))
  const match = matchData as TournamentMatch

  // Lock tournament fixtures once any real match begins
  if (!input.fixture.is_demo) {
    await client
      .from('tournament_settings')
      .update({ fixtures_locked: true, updated_at: new Date().toISOString() })
      .eq('id', 1)
  }

  await client
    .from('fixtures')
    .update({ status: 'live', updated_at: new Date().toISOString() })
    .eq('id', input.fixture.id)

  const { data: innData, error: iErr } = await client
    .from('innings')
    .upsert(
      {
        match_id: match.id,
        innings_no: 1,
        batting_team_id: battingFirstId,
        bowling_team_id: bowlingFirstId,
        max_overs: input.overs_per_innings,
        is_super_over: false,
        status: 'in_progress',
        striker_id: input.striker_id,
        non_striker_id: input.non_striker_id,
        current_bowler_id: input.bowler_id,
        is_demo: input.fixture.is_demo,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'match_id,innings_no' }
    )
    .select('*')
    .single()

  if (iErr) throw new Error(mapDbError(iErr))

  return { match, innings: innData as TournamentInnings }
}

export async function adminAcquireScorerLock(
  matchId: string,
  sessionId: string,
  force = false
): Promise<{ ok: boolean; locked_by_other: boolean; locked_at?: string }> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_acquire_scorer_lock', {
    p_match_id: matchId,
    p_session_id: sessionId,
    p_force: force,
  })
  if (error) throw new Error(mapDbError(error))
  return data as { ok: boolean; locked_by_other: boolean; locked_at?: string }
}

export async function adminInsertBall(
  ball: Omit<TournamentBall, 'id' | 'created_at'>
): Promise<TournamentBall> {
  const client = requireSupabase()
  const { data, error } = await client.from('balls').insert(ball).select('*').single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentBall
}

export async function adminUpdateBall(
  ballId: string,
  updates: Partial<
    Pick<
      TournamentBall,
      | 'runs_bat'
      | 'extras_type'
      | 'extras_runs'
      | 'is_legal'
      | 'is_wicket'
      | 'wicket_type'
      | 'out_player_id'
      | 'fielder_id'
      | 'commentary'
      | 'is_edited'
    >
  >
): Promise<TournamentBall> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('balls')
    .update({ ...updates, is_edited: true })
    .eq('id', ballId)
    .select('*')
    .single()
  if (error) throw new Error(mapDbError(error))
  return data as TournamentBall
}

export async function adminDeleteBall(ballId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('balls').delete().eq('id', ballId)
  if (error) throw new Error(mapDbError(error))
}

export async function adminUpdateInningsCrease(
  inningsId: string,
  updates: Partial<
    Pick<TournamentInnings, 'striker_id' | 'non_striker_id' | 'current_bowler_id' | 'status'>
  >
): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('innings')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', inningsId)
  if (error) throw new Error(mapDbError(error))
}

export async function adminStartNextInnings(input: {
  matchId: string
  previousInningsId: string
  inningsNo: number
  battingTeamId: string
  bowlingTeamId: string
  targetRuns: number
  maxOvers: number
  isSuperOver: boolean
  strikerId: string
  nonStrikerId: string
  bowlerId: string
  isDemo: boolean
}): Promise<TournamentInnings> {
  const client = requireSupabase()

  await client
    .from('innings')
    .update({ status: 'completed', updated_at: new Date().toISOString() })
    .eq('id', input.previousInningsId)

  await client
    .from('matches')
    .update({
      current_innings_no: input.inningsNo,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.matchId)

  const { data, error } = await client
    .from('innings')
    .upsert(
      {
        match_id: input.matchId,
        innings_no: input.inningsNo,
        batting_team_id: input.battingTeamId,
        bowling_team_id: input.bowlingTeamId,
        target_runs: input.targetRuns,
        max_overs: input.maxOvers,
        is_super_over: input.isSuperOver,
        status: 'in_progress',
        striker_id: input.strikerId,
        non_striker_id: input.nonStrikerId,
        current_bowler_id: input.bowlerId,
        is_demo: input.isDemo,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'match_id,innings_no' }
    )
    .select('*')
    .single()

  if (error) throw new Error(mapDbError(error))
  return data as TournamentInnings
}

export async function adminCompleteMatch(input: {
  matchId: string
  fixtureId: string
  activeInningsId?: string
  resultType: MatchResultType
  winnerTeamId: string | null
  resultSummary: string
  playerOfMatchId: string | null
}): Promise<void> {
  const client = requireSupabase()

  if (input.activeInningsId) {
    await client
      .from('innings')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', input.activeInningsId)
  }

  const { error: mErr } = await client
    .from('matches')
    .update({
      status: 'completed',
      result_type: input.resultType,
      winner_team_id: input.winnerTeamId,
      result_summary: input.resultSummary,
      player_of_match_id: input.playerOfMatchId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.matchId)
  if (mErr) throw new Error(mapDbError(mErr))

  const fixtureStatus: FixtureStatus =
    input.resultType === 'no_result' ? 'no_result' : 'completed'
  const { error: fErr } = await client
    .from('fixtures')
    .update({ status: fixtureStatus, updated_at: new Date().toISOString() })
    .eq('id', input.fixtureId)
  if (fErr) throw new Error(mapDbError(fErr))
}

export async function adminLogAudit(
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown>,
  isDemo = false
): Promise<void> {
  const client = requireSupabase()
  try {
    await client.from('organiser_audit_log').insert({
      actor: AUTHORIZED_ADMIN_EMAIL,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
      is_demo: isDemo,
    })
  } catch {
    // Non-blocking audit insert
  }
}

export async function adminFetchAuditLog(limit = 60): Promise<OrganiserAuditEntry[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('organiser_audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(mapDbError(error))
  return (data ?? []) as OrganiserAuditEntry[]
}

export async function adminLoadDemoTournament(): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('admin_load_demo_tournament')
  if (error) throw new Error(mapDbError(error))
}

export async function adminClearDemoTournament(): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.rpc('admin_clear_demo_tournament')
  if (error) throw new Error(mapDbError(error))
}
