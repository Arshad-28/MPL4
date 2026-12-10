import {
  PLAYER_PHOTOS_BUCKET,
  extractStoragePathFromPublicUrl,
  isSupabaseConfigured,
  supabase,
} from './supabase'
import {
  type BattingStyle,
  type BowlingStyle,
  type Player,
  type PlayingRole,
  type PublicTournamentInfo,
  type RegistrationConfirmation,
  type RegistrationStatus,
  normalizeMobileNumber,
} from '../types/player'

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    )
  }
  return supabase
}

function mapRegistrationError(error: { message?: string } | null): string {
  const msg = error?.message ?? ''
  if (msg.includes('DUPLICATE_MOBILE') || msg.includes('players_mobile_number_key')) {
    return 'This mobile number is already registered for MPL Season 4. Duplicate registrations are not allowed.'
  }
  if (msg.includes('REGISTRATION_CLOSED')) {
    return 'PLAYER REGISTRATION IS CURRENTLY CLOSED. THANK YOU FOR YOUR INTEREST IN MPL SEASON 4.'
  }
  if (msg.includes('INVALID_MOBILE')) {
    return 'Please enter a valid 10-digit mobile number.'
  }
  if (msg.includes('INVALID_NAME')) {
    return 'Please enter a valid full name (at least 2 characters).'
  }
  if (msg.includes('INVALID_AGE')) {
    return 'Please enter a valid age between 8 and 75.'
  }
  if (msg.includes('PHOTO_REQUIRED')) {
    return 'Player photograph is required.'
  }
  return msg || 'Registration could not be completed. Please try again.'
}

export async function fetchPublicTournamentInfo(): Promise<PublicTournamentInfo> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('get_public_tournament_info')
  if (error) {
    throw new Error(error.message || 'Unable to load tournament status.')
  }
  return {
    registration_open: Boolean(data?.registration_open ?? true),
    total_players: Number(data?.total_players ?? 0),
  }
}

export interface RegisterPlayerInput {
  fullName: string
  mobileNumber: string
  age: number
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  photoBlob: Blob
}

export async function registerPlayerWithPhoto(
  input: RegisterPlayerInput
): Promise<RegistrationConfirmation> {
  const client = requireSupabase()
  const normalizedMobile = normalizeMobileNumber(input.mobileNumber)

  if (normalizedMobile.length < 10 || normalizedMobile.length > 15) {
    throw new Error('Please enter a valid 10-digit mobile number.')
  }

  // 1. Verify registration is still open before uploading photo
  const statusInfo = await fetchPublicTournamentInfo()
  if (!statusInfo.registration_open) {
    throw new Error(
      'PLAYER REGISTRATION IS CURRENTLY CLOSED. THANK YOU FOR YOUR INTEREST IN MPL SEASON 4.'
    )
  }

  // 2. Check mobile availability before uploading photo (DB unique constraint also enforces this)
  const { data: available, error: availError } = await client.rpc('check_mobile_available', {
    p_mobile_number: normalizedMobile,
  })
  if (availError) {
    throw new Error(mapRegistrationError(availError))
  }
  if (available === false) {
    throw new Error(
      'This mobile number is already registered for MPL Season 4. Duplicate registrations are not allowed.'
    )
  }

  // 3. Upload compressed photograph to Supabase Storage
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const storagePath = `registrations/${Date.now()}-${uniqueId}.jpg`

  const { error: uploadError } = await client.storage
    .from(PLAYER_PHOTOS_BUCKET)
    .upload(storagePath, input.photoBlob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    if (uploadError.message?.toLowerCase().includes('row-level security')) {
      throw new Error(
        'Photo upload was blocked because registration is closed or storage policies are not configured.'
      )
    }
    throw new Error(`Photo upload failed: ${uploadError.message}`)
  }

  const { data: publicUrlData } = client.storage
    .from(PLAYER_PHOTOS_BUCKET)
    .getPublicUrl(storagePath)

  const photoUrl = publicUrlData?.publicUrl
  if (!photoUrl) {
    throw new Error('Could not generate public URL for uploaded photograph.')
  }

  // 4. Atomically insert player record via SECURITY DEFINER RPC
  const { data, error: rpcError } = await client.rpc('register_player', {
    p_full_name: input.fullName.trim(),
    p_mobile_number: normalizedMobile,
    p_age: input.age,
    p_playing_role: input.playingRole,
    p_batting_style: input.battingStyle,
    p_bowling_style: input.bowlingStyle,
    p_photo_url: photoUrl,
  })

  if (rpcError) {
    throw new Error(mapRegistrationError(rpcError))
  }

  if (!data?.registration_id) {
    throw new Error('Registration did not return a confirmation ID. Please verify with organizer.')
  }

  return {
    ...(data as Omit<RegistrationConfirmation, 'photo_url'>),
    photo_url: photoUrl,
  }
}

// ============================================================================
// Admin APIs (Require Authorized Organizer Session)
// ============================================================================

export const AUTHORIZED_ADMIN_EMAIL = 'arshharshad421@gmail.com'

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL
}

export async function signInAdmin(email: string, password: string) {
  const client = requireSupabase()
  const normalizedEmail = email.trim().toLowerCase()

  if (!isAuthorizedAdminEmail(normalizedEmail)) {
    throw new Error('Access denied. Only the authorized organizer email can access the admin panel.')
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  })
  if (error) {
    throw new Error(error.message || 'Invalid organizer email or password.')
  }

  if (!isAuthorizedAdminEmail(data.user?.email)) {
    await client.auth.signOut().catch(() => undefined)
    throw new Error('Access denied. Only the authorized organizer email can access the admin panel.')
  }

  return data
}

export async function signOutAdmin() {
  const client = requireSupabase()
  const { error } = await client.auth.signOut()
  if (error) {
    throw new Error(error.message)
  }
}

function normalizePlayerRow(row: Player): Player {
  return {
    ...row,
    batting_style:
      row.batting_style === 'Not Specified' ? 'Right Handed' : row.batting_style,
    assigned_number:
      typeof row.assigned_number === 'number' ? row.assigned_number : null,
  }
}

function mapAssignedNumberError(
  error: { message?: string; code?: string },
  attemptedNumber: number | null
): string {
  const msg = error.message ?? ''
  if (
    error.code === '23505' ||
    msg.includes('players_assigned_number_unique_idx') ||
    msg.includes('duplicate key')
  ) {
    return attemptedNumber !== null
      ? `Player number #${attemptedNumber} is already assigned to another player.`
      : 'This player number is already assigned to another player.'
  }
  if (
    error.code === '42703' ||
    msg.includes('assigned_number') &&
      (msg.includes('does not exist') || msg.includes('schema cache'))
  ) {
    return 'Database migration required: please run supabase/migrations/add_assigned_number.sql in Supabase SQL Editor first.'
  }
  if (msg.includes('players_assigned_number_check')) {
    return 'Assigned player number must be a positive whole number (1 or greater).'
  }
  return msg || 'Failed to update assigned player number.'
}

export async function fetchAllPlayers(): Promise<Player[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('players')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message || 'Failed to fetch player registrations.')
  }
  return ((data ?? []) as Player[])
    .filter((p) => p.is_demo !== true)
    .map(normalizePlayerRow)
}

export async function updatePlayerStatus(
  id: string,
  status: RegistrationStatus
): Promise<Player> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('players')
    .update({ registration_status: status })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update player status.')
  }
  return normalizePlayerRow(data as Player)
}

export async function assignPlayerNumber(
  id: string,
  assignedNumber: number | null
): Promise<Player> {
  const client = requireSupabase()

  if (
    assignedNumber !== null &&
    (!Number.isInteger(assignedNumber) || assignedNumber < 1 || assignedNumber > 99999)
  ) {
    throw new Error('Please enter a valid whole number between 1 and 99999.')
  }

  const { data, error } = await client
    .from('players')
    .update({ assigned_number: assignedNumber })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw new Error(mapAssignedNumberError(error, assignedNumber))
  }
  return normalizePlayerRow(data as Player)
}

export async function createPlayerByAdmin(input: {
  full_name: string
  playing_role: PlayingRole
  assigned_number: number | null
  mobile_number: string | null
  age: number | null
  batting_style: BattingStyle | 'Not Specified'
  bowling_style: BowlingStyle | 'Not Specified'
  registration_status: RegistrationStatus
}): Promise<Player> {
  const client = requireSupabase()
  const trimmedName = input.full_name.trim()
  if (trimmedName.length < 2) {
    throw new Error('Full name must be at least 2 characters.')
  }

  // Try direct admin insert first (requires Admins can insert players RLS policy)
  const nextNumber = input.assigned_number
  const rawMobile = (input.mobile_number ?? '').trim()
  const normalizedMobile = rawMobile ? normalizeMobileNumber(rawMobile) || rawMobile : null

  if (nextNumber !== null) {
    const regId = `MPL4-${String(nextNumber).padStart(4, '0')}`
    const { data, error } = await client
      .from('players')
      .insert({
        registration_id: regId,
        assigned_number: nextNumber,
        full_name: trimmedName,
        mobile_number: normalizedMobile,
        age: input.age,
        playing_role: input.playing_role,
        batting_style: input.batting_style,
        bowling_style: input.bowling_style,
        photo_url: '',
        registration_status: input.registration_status,
      })
      .select('*')
      .single()

    if (!error && data) {
      return normalizePlayerRow(data as Player)
    }

    if (error && (error.code === '23505' || error.message?.includes('duplicate'))) {
      if (error.message?.includes('players_mobile_number_key')) {
        throw new Error('Another player is already registered with this mobile number.')
      }
      if (error.message?.includes('assigned_number')) {
        throw new Error(`Player number #${nextNumber} is already assigned to another player.`)
      }
    }
  }

  // Fallback via SECURITY DEFINER RPC (handles auto Sr No & pre-RLS policy setups)
  const { data: rpcData, error: rpcError } = await client.rpc('auction_quick_add_player', {
    p_full_name: trimmedName,
    p_playing_role: input.playing_role,
    p_sr_no: nextNumber,
  })
  if (rpcError) {
    if (rpcError.message?.includes('DUPLICATE_SR_NO')) {
      throw new Error(`Player number #${nextNumber} is already assigned to another player.`)
    }
    throw new Error(rpcError.message || 'Failed to add player.')
  }

  const createdId = (rpcData as { id?: string } | null)?.id
  if (!createdId) {
    throw new Error('Player creation did not return an ID.')
  }

  return updatePlayerDetails(createdId, {
    full_name: trimmedName,
    mobile_number: normalizedMobile,
    age: input.age,
    playing_role: input.playing_role,
    batting_style: input.batting_style,
    bowling_style: input.bowling_style,
    registration_status: input.registration_status,
    assigned_number: (rpcData as { sr_no?: number })?.sr_no ?? nextNumber,
  })
}

export async function updatePlayerDetails(
  id: string,
  updates: {
    full_name: string
    mobile_number: string | null
    age: number | null
    playing_role: PlayingRole
    batting_style: BattingStyle | 'Not Specified'
    bowling_style: BowlingStyle | 'Not Specified'
    registration_status: RegistrationStatus
    assigned_number?: number | null
  }
): Promise<Player> {
  const client = requireSupabase()
  const rawMobile = (updates.mobile_number ?? '').trim()
  const normalizedMobile = rawMobile ? normalizeMobileNumber(rawMobile) || rawMobile : null

  if (
    updates.assigned_number !== undefined &&
    updates.assigned_number !== null &&
    (!Number.isInteger(updates.assigned_number) ||
      updates.assigned_number < 1 ||
      updates.assigned_number > 99999)
  ) {
    throw new Error('Assigned player number must be a whole number between 1 and 99999.')
  }

  const payload: Record<string, unknown> = {
    full_name: updates.full_name.trim(),
    mobile_number: normalizedMobile,
    age: updates.age,
    playing_role: updates.playing_role,
    batting_style: updates.batting_style,
    bowling_style: updates.bowling_style,
    registration_status: updates.registration_status,
  }
  if (updates.assigned_number !== undefined) {
    payload.assigned_number = updates.assigned_number
  }

  const { data, error } = await client
    .from('players')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    if (error.message?.includes('players_mobile_number_key')) {
      throw new Error('Another player is already registered with this mobile number.')
    }
    if (
      error.code === '23505' ||
      error.message?.includes('players_assigned_number') ||
      error.message?.includes('assigned_number')
    ) {
      throw new Error(
        mapAssignedNumberError(error, updates.assigned_number ?? null)
      )
    }
    throw new Error(error.message || 'Failed to save player details.')
  }
  return normalizePlayerRow(data as Player)
}

export async function replacePlayerPhoto(player: Player, photoBlob: Blob): Promise<Player> {
  const client = requireSupabase()
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const newPath = `registrations/${Date.now()}-${uniqueId}.jpg`

  const { error: uploadError } = await client.storage
    .from(PLAYER_PHOTOS_BUCKET)
    .upload(newPath, photoBlob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    throw new Error(`Failed to upload replacement photo: ${uploadError.message}`)
  }

  const { data: urlData } = client.storage.from(PLAYER_PHOTOS_BUCKET).getPublicUrl(newPath)
  const newUrl = urlData?.publicUrl
  if (!newUrl) {
    throw new Error('Could not resolve new photo URL.')
  }

  const { data: updated, error: dbError } = await client
    .from('players')
    .update({ photo_url: newUrl })
    .eq('id', player.id)
    .select('*')
    .single()

  if (dbError) {
    throw new Error(dbError.message || 'Failed to update player photo URL.')
  }

  // Best-effort cleanup of previous photo from storage
  const oldPath = extractStoragePathFromPublicUrl(player.photo_url)
  if (oldPath) {
    await client.storage.from(PLAYER_PHOTOS_BUCKET).remove([oldPath]).catch(() => undefined)
  }

  return normalizePlayerRow(updated as Player)
}

export async function deletePlayerRecord(player: Player): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('players').delete().eq('id', player.id)
  if (error) {
    throw new Error(error.message || 'Failed to delete player registration.')
  }

  // Best-effort cleanup of stored photo
  const path = extractStoragePathFromPublicUrl(player.photo_url)
  if (path) {
    await client.storage.from(PLAYER_PHOTOS_BUCKET).remove([path]).catch(() => undefined)
  }
}

export async function setTournamentRegistrationOpen(isOpen: boolean): Promise<boolean> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('tournament_settings')
    .update({ registration_open: isOpen, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('registration_open')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update registration status.')
  }
  return Boolean(data.registration_open)
}
