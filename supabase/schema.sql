-- ============================================================================
-- MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE
-- Complete Supabase Database Schema, RLS Policies, RPCs & Storage Setup
-- Run this entire script in your Supabase Project -> SQL Editor
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Sequence for human-friendly unique Registration IDs (MPL4-0001, MPL4-0002...)
CREATE SEQUENCE IF NOT EXISTS public.player_reg_seq START 1 INCREMENT 1;

-- 3. Tournament Settings Table (singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.tournament_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tournament_name TEXT NOT NULL DEFAULT 'MPL SEASON 4 – KODLIPETE (MUSLIM PREMIER LEAGUE)',
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.tournament_settings (id, tournament_name, registration_open)
VALUES (1, 'MPL SEASON 4 – KODLIPETE (MUSLIM PREMIER LEAGUE)', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 4. Players Table
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  mobile_number TEXT UNIQUE NULL,
  age INTEGER NULL CHECK (age IS NULL OR (age >= 8 AND age <= 75)),
  playing_role TEXT NOT NULL CHECK (playing_role IN ('Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper')),
  batting_style TEXT NOT NULL CHECK (batting_style IN ('Right Handed', 'Left Handed', 'Not Specified')),
  bowling_style TEXT NOT NULL CHECK (
    bowling_style IN (
      'Right Arm Fast',
      'Left Arm Fast',
      'Right Arm Medium',
      'Left Arm Medium',
      'Right Arm Spin',
      'Left Arm Spin',
      'Doesn''t Bowl',
      'Not Specified'
    )
  ),
  photo_url TEXT NOT NULL,
  assigned_number INTEGER NULL CHECK (assigned_number IS NULL OR assigned_number > 0),
  registration_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    registration_status IN ('Pending', 'Approved', 'Rejected')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_playing_role ON public.players (playing_role);
CREATE INDEX IF NOT EXISTS idx_players_status ON public.players (registration_status);
CREATE INDEX IF NOT EXISTS idx_players_full_name ON public.players (full_name);
CREATE INDEX IF NOT EXISTS idx_players_created_at ON public.players (created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS players_assigned_number_unique_idx
  ON public.players (assigned_number)
  WHERE assigned_number IS NOT NULL;

-- 5. Enable Row Level Security
ALTER TABLE public.tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

-- 5.5 Helper: Verify single authorized organizer email
CREATE OR REPLACE FUNCTION public.is_tournament_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT auth.role() = 'authenticated'
    AND lower(COALESCE(auth.jwt() ->> 'email', '')) = 'arshharshad421@gmail.com';
$$;

-- 6. RLS Policies for tournament_settings
DROP POLICY IF EXISTS "Public can read tournament settings" ON public.tournament_settings;
CREATE POLICY "Public can read tournament settings"
  ON public.tournament_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can update tournament settings" ON public.tournament_settings;
CREATE POLICY "Admins can update tournament settings"
  ON public.tournament_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

-- 7. RLS Policies for players
-- IMPORTANT: Public (anon) users CANNOT SELECT, UPDATE, or DELETE player rows.
-- Public registrations go exclusively through the SECURITY DEFINER RPC register_player().
-- Only the authorized organizer email (arshharshad421@gmail.com) passes is_tournament_admin().

DROP POLICY IF EXISTS "Admins can view all players" ON public.players;
CREATE POLICY "Admins can view all players"
  ON public.players
  FOR SELECT
  TO authenticated
  USING (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admins can insert players" ON public.players;
CREATE POLICY "Admins can insert players"
  ON public.players
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admins can update players" ON public.players;
CREATE POLICY "Admins can update players"
  ON public.players
  FOR UPDATE
  TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admins can delete players" ON public.players;
CREATE POLICY "Admins can delete players"
  ON public.players
  FOR DELETE
  TO authenticated
  USING (public.is_tournament_admin());

-- 8. Helper: Normalize mobile number consistently
CREATE OR REPLACE FUNCTION public.normalize_mobile(raw_mobile TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  digits TEXT;
BEGIN
  digits := regexp_replace(COALESCE(raw_mobile, ''), '\D', '', 'g');
  IF length(digits) = 12 AND left(digits, 2) = '91' THEN
    digits := right(digits, 10);
  ELSIF length(digits) = 11 AND left(digits, 1) = '0' THEN
    digits := right(digits, 10);
  END IF;
  RETURN digits;
END;
$$;

-- 9. Public RPC: Fetch tournament registration status & total count (no PII exposed)
CREATE OR REPLACE FUNCTION public.get_public_tournament_info()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_open BOOLEAN;
  v_total INTEGER;
BEGIN
  SELECT registration_open INTO v_open
  FROM public.tournament_settings
  WHERE id = 1;

  SELECT COUNT(*)::INTEGER INTO v_total
  FROM public.players;

  RETURN jsonb_build_object(
    'registration_open', COALESCE(v_open, true),
    'total_players', COALESCE(v_total, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_tournament_info() TO anon, authenticated;

-- 10. Public RPC: Pre-check mobile availability before uploading photo
CREATE OR REPLACE FUNCTION public.check_mobile_available(p_mobile_number TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mobile TEXT;
  v_exists BOOLEAN;
BEGIN
  v_mobile := public.normalize_mobile(p_mobile_number);
  IF length(v_mobile) < 10 OR length(v_mobile) > 15 THEN
    RAISE EXCEPTION 'INVALID_MOBILE';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.players WHERE mobile_number = v_mobile
  ) INTO v_exists;

  RETURN NOT v_exists;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_mobile_available(TEXT) TO anon, authenticated;

-- 11. Public RPC: Register a new player atomically
CREATE OR REPLACE FUNCTION public.register_player(
  p_full_name TEXT,
  p_mobile_number TEXT,
  p_age INTEGER,
  p_playing_role TEXT,
  p_batting_style TEXT,
  p_bowling_style TEXT,
  p_photo_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_open BOOLEAN;
  v_mobile TEXT;
  v_name TEXT;
  v_reg_id TEXT;
  v_player RECORD;
BEGIN
  -- Verify registration is open
  SELECT registration_open INTO v_open
  FROM public.tournament_settings
  WHERE id = 1;

  IF NOT COALESCE(v_open, false) THEN
    RAISE EXCEPTION 'REGISTRATION_CLOSED';
  END IF;

  -- Validate inputs
  v_name := trim(regexp_replace(COALESCE(p_full_name, ''), '\s+', ' ', 'g'));
  IF length(v_name) < 2 OR length(v_name) > 100 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  v_mobile := public.normalize_mobile(p_mobile_number);
  IF length(v_mobile) < 10 OR length(v_mobile) > 15 THEN
    RAISE EXCEPTION 'INVALID_MOBILE';
  END IF;

  IF p_age IS NULL OR p_age < 8 OR p_age > 75 THEN
    RAISE EXCEPTION 'INVALID_AGE';
  END IF;

  IF COALESCE(trim(p_photo_url), '') = '' THEN
    RAISE EXCEPTION 'PHOTO_REQUIRED';
  END IF;

  -- Generate unique sequential registration ID
  v_reg_id := 'MPL4-' || lpad(nextval('public.player_reg_seq')::TEXT, 4, '0');

  -- Insert player record (unique constraint on mobile_number enforces no duplicates)
  INSERT INTO public.players (
    registration_id,
    full_name,
    mobile_number,
    age,
    playing_role,
    batting_style,
    bowling_style,
    photo_url,
    registration_status
  )
  VALUES (
    v_reg_id,
    v_name,
    v_mobile,
    p_age,
    p_playing_role,
    p_batting_style,
    p_bowling_style,
    trim(p_photo_url),
    'Pending'
  )
  RETURNING id, registration_id, full_name, playing_role, registration_status, created_at
  INTO v_player;

  RETURN jsonb_build_object(
    'id', v_player.id,
    'registration_id', v_player.registration_id,
    'full_name', v_player.full_name,
    'playing_role', v_player.playing_role,
    'registration_status', v_player.registration_status,
    'created_at', v_player.created_at
  );
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_MOBILE';
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_player(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- 12. Storage Bucket & Policies for Player Photographs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'player-photos',
  'player-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/jpg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access for player photos (needed for admin dashboard & auction PDF generation)
DROP POLICY IF EXISTS "Public read player photos" ON storage.objects;
CREATE POLICY "Public read player photos"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'player-photos');

-- Restricted upload: only JPG/JPEG/PNG into registrations/ folder, and only while registration is open (or by authorized admin)
DROP POLICY IF EXISTS "Restricted upload player photos" ON storage.objects;
CREATE POLICY "Restricted upload player photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'player-photos'
    AND name LIKE 'registrations/%'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png')
    AND (
      public.is_tournament_admin()
      OR EXISTS (
        SELECT 1 FROM public.tournament_settings
        WHERE id = 1 AND registration_open = true
      )
    )
  );

-- Only authorized admin can update or delete stored photos
DROP POLICY IF EXISTS "Admins can update player photos" ON storage.objects;
CREATE POLICY "Admins can update player photos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'player-photos' AND public.is_tournament_admin())
  WITH CHECK (bucket_id = 'player-photos' AND public.is_tournament_admin());

DROP POLICY IF EXISTS "Admins can delete player photos" ON storage.objects;
CREATE POLICY "Admins can delete player photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'player-photos' AND public.is_tournament_admin());
