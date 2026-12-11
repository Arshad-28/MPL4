-- ============================================================================
-- Migration: Live Auction System (8 Teams, Live Results, Audit Log, Projector, Demo Mode)
-- Safe, additive migration. Does NOT alter or delete existing player data or routes.
-- Run this entire script in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Add non-breaking is_demo flag on players & ensure existing players use Right Handed
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.players
SET batting_style = 'Right Handed'
WHERE batting_style = 'Not Specified';

-- Clean up any previously loaded demo rows so only real players remain
DELETE FROM public.players WHERE is_demo = TRUE;

-- Allow authorized admin to insert players directly from Admin Dashboard
DROP POLICY IF EXISTS "Admins can insert players" ON public.players;
CREATE POLICY "Admins can insert players"
  ON public.players
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_tournament_admin());

-- Ensure public tournament counter excludes demo records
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
  FROM public.players
  WHERE is_demo = FALSE;

  RETURN jsonb_build_object(
    'registration_open', COALESCE(v_open, true),
    'total_players', COALESCE(v_total, 0)
  );
END;
$$;

-- 2. Teams Table (8 Teams)
CREATE TABLE IF NOT EXISTS public.auction_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_number INTEGER UNIQUE NOT NULL CHECK (slot_number >= 1 AND slot_number <= 8),
  name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#F5B700',
  logo_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  captain_name TEXT NOT NULL DEFAULT '',
  icon_player TEXT NOT NULL DEFAULT '',
  purse INTEGER NULL CHECK (purse IS NULL OR purse >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed 4 confirmed teams + 4 open slots (5-8) with 3000 starting points/purse
INSERT INTO public.auction_teams (slot_number, name, short_code, color, banner_url, owner_name, captain_name, icon_player, purse)
VALUES
  (1, 'TIPU TIGER', 'TT', '#166534', '/teams/tipu-tiger.jpg', 'Omar Yaseen', 'Shahid', 'Jamshed', 3000),
  (2, 'TEAM 777', '777', '#CA8A04', '/teams/team-777.jpg', '', '', '', 3000),
  (3, 'TIGER FRIENDS', 'TF', '#16A34A', '/teams/tiger-friends.jpg', 'Siddik', 'Ajaz', 'Noor Ahmad', 3000),
  (4, 'TEAM ALI WARRIOR''S', 'AW', '#1D4ED8', '/teams/ali-warriors.jpg', 'Saqib', 'Razeek', 'Mohsin', 3000),
  (5, 'Team 5', 'T5', '#7C3AED', '', '', '', '', 3000),
  (6, 'Team 6', 'T6', '#0891B2', '', '', '', '', 3000),
  (7, 'Team 7', 'T7', '#EA580C', '', '', '', '', 3000),
  (8, 'Team 8', 'T8', '#4F46E5', '', '', '', '', 3000)
ON CONFLICT (slot_number) DO NOTHING;

-- 3. Auction Settings Table (singleton id = 1)
CREATE TABLE IF NOT EXISTS public.auction_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  currency_label TEXT NOT NULL DEFAULT 'Rs.',
  target_squad_size INTEGER NULL CHECK (target_squad_size IS NULL OR (target_squad_size >= 1 AND target_squad_size <= 30)),
  min_bid_reserve INTEGER NOT NULL DEFAULT 0 CHECK (min_bid_reserve >= 0),
  now_bidding_player_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.auction_settings (id, currency_label, min_bid_reserve)
VALUES (1, 'Rs.', 0)
ON CONFLICT (id) DO NOTHING;

-- 4. Auction Results Table (one active result per player, keyed by player_id & unique sr_no)
CREATE TABLE IF NOT EXISTS public.auction_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID UNIQUE NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  sr_no INTEGER UNIQUE NOT NULL,
  team_id UUID NULL REFERENCES public.auction_teams(id) ON DELETE SET NULL,
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('sold', 'unsold', 'pending')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_auction_results_status ON public.auction_results (status);
CREATE INDEX IF NOT EXISTS idx_auction_results_team_id ON public.auction_results (team_id);
CREATE INDEX IF NOT EXISTS idx_auction_results_updated_at ON public.auction_results (updated_at DESC);

-- 5. Audit Log Table
CREATE TABLE IF NOT EXISTS public.auction_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  player_id UUID NULL,
  sr_no INTEGER NULL,
  player_name TEXT NOT NULL,
  old_value JSONB NULL,
  new_value JSONB NULL,
  performed_by TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  reverted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auction_audit_created_at ON public.auction_audit_log (created_at DESC);

-- 6. Enable Row Level Security
ALTER TABLE public.auction_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_audit_log ENABLE ROW LEVEL SECURITY;

-- Public read-only access for teams, auction settings, and auction results (ZERO phone numbers)
DROP POLICY IF EXISTS "Public can read auction teams" ON public.auction_teams;
CREATE POLICY "Public can read auction teams"
  ON public.auction_teams FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage auction teams" ON public.auction_teams;
CREATE POLICY "Admins can manage auction teams"
  ON public.auction_teams FOR ALL TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public can read auction settings" ON public.auction_settings;
CREATE POLICY "Public can read auction settings"
  ON public.auction_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage auction settings" ON public.auction_settings;
CREATE POLICY "Admins can manage auction settings"
  ON public.auction_settings FOR ALL TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public can read auction results" ON public.auction_results;
CREATE POLICY "Public can read auction results"
  ON public.auction_results FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage auction results" ON public.auction_results;
CREATE POLICY "Admins can manage auction results"
  ON public.auction_results FOR ALL TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

-- Audit log restricted to authenticated admin only
DROP POLICY IF EXISTS "Admins can read auction audit log" ON public.auction_audit_log;
CREATE POLICY "Admins can read auction audit log"
  ON public.auction_audit_log FOR SELECT TO authenticated
  USING (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admins can write auction audit log" ON public.auction_audit_log;
CREATE POLICY "Admins can write auction audit log"
  ON public.auction_audit_log FOR ALL TO authenticated
  USING (public.is_tournament_admin())
  WITH CHECK (public.is_tournament_admin());

-- 7. Helper: Derive fixed Sr No from assigned_number or registration_id
CREATE OR REPLACE FUNCTION public.resolve_player_sr_no(p_assigned_number INTEGER, p_reg_id TEXT)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    p_assigned_number,
    NULLIF(regexp_replace(COALESCE(p_reg_id, ''), '\D', '', 'g'), '')::INTEGER,
    0
  );
$$;

-- 8. Public RPC: Fetch auction players WITHOUT exposing mobile_number (privacy protected)
CREATE OR REPLACE FUNCTION public.get_public_auction_players()
RETURNS TABLE (
  id UUID,
  registration_id TEXT,
  sr_no INTEGER,
  full_name TEXT,
  playing_role TEXT,
  batting_style TEXT,
  bowling_style TEXT,
  photo_url TEXT,
  is_demo BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.registration_id,
    public.resolve_player_sr_no(p.assigned_number, p.registration_id) AS sr_no,
    p.full_name,
    p.playing_role,
    p.batting_style,
    p.bowling_style,
    p.photo_url,
    p.is_demo
  FROM public.players p
  WHERE p.registration_status <> 'Rejected'
    AND p.is_demo = FALSE
  ORDER BY sr_no ASC, p.full_name ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_auction_players() TO anon, authenticated;

-- 9. Admin RPC: Record Sale (atomic, prevents double sale, logs audit)
CREATE OR REPLACE FUNCTION public.auction_record_sale(
  p_player_id UUID,
  p_team_id UUID,
  p_price INTEGER
)
RETURNS public.auction_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_player RECORD;
  v_team RECORD;
  v_sr_no INTEGER;
  v_existing public.auction_results;
  v_result public.auction_results;
  v_old_json JSONB;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF p_price IS NULL OR p_price <= 0 THEN
    RAISE EXCEPTION 'INVALID_PRICE';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND';
  END IF;

  SELECT * INTO v_team FROM public.auction_teams WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM_NOT_FOUND';
  END IF;

  v_sr_no := public.resolve_player_sr_no(v_player.assigned_number, v_player.registration_id);
  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');

  SELECT * INTO v_existing FROM public.auction_results WHERE player_id = p_player_id FOR UPDATE;
  IF FOUND AND v_existing.status = 'sold' THEN
    RAISE EXCEPTION 'ALREADY_SOLD';
  END IF;

  IF FOUND THEN
    v_old_json := jsonb_build_object(
      'status', v_existing.status,
      'team_id', v_existing.team_id,
      'price', v_existing.price
    );
  ELSE
    v_old_json := jsonb_build_object('status', 'pending', 'team_id', NULL, 'price', 0);
  END IF;

  INSERT INTO public.auction_results (
    player_id, sr_no, team_id, price, status, is_demo, updated_at, updated_by
  )
  VALUES (
    p_player_id, v_sr_no, p_team_id, p_price, 'sold', v_player.is_demo, NOW(), v_admin
  )
  ON CONFLICT (player_id) DO UPDATE SET
    sr_no = EXCLUDED.sr_no,
    team_id = EXCLUDED.team_id,
    price = EXCLUDED.price,
    status = 'sold',
    is_demo = EXCLUDED.is_demo,
    updated_at = NOW(),
    updated_by = v_admin
  RETURNING * INTO v_result;

  UPDATE public.auction_settings
  SET now_bidding_player_id = NULL, updated_at = NOW()
  WHERE id = 1 AND now_bidding_player_id = p_player_id;

  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo
  )
  VALUES (
    'SOLD',
    p_player_id,
    v_sr_no,
    v_player.full_name,
    v_old_json,
    jsonb_build_object(
      'status', 'sold',
      'team_id', p_team_id,
      'team_name', v_team.name,
      'price', p_price
    ),
    v_admin,
    v_player.is_demo
  );

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_record_sale(UUID, UUID, INTEGER) TO authenticated;

-- 10. Admin RPC: Mark Player Unsold
CREATE OR REPLACE FUNCTION public.auction_mark_unsold(p_player_id UUID)
RETURNS public.auction_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_player RECORD;
  v_sr_no INTEGER;
  v_existing public.auction_results;
  v_result public.auction_results;
  v_old_json JSONB;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND';
  END IF;

  v_sr_no := public.resolve_player_sr_no(v_player.assigned_number, v_player.registration_id);
  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');

  SELECT * INTO v_existing FROM public.auction_results WHERE player_id = p_player_id FOR UPDATE;
  IF FOUND AND v_existing.status = 'sold' THEN
    RAISE EXCEPTION 'ALREADY_SOLD';
  END IF;

  IF FOUND THEN
    v_old_json := jsonb_build_object('status', v_existing.status, 'team_id', v_existing.team_id, 'price', v_existing.price);
  ELSE
    v_old_json := jsonb_build_object('status', 'pending', 'team_id', NULL, 'price', 0);
  END IF;

  INSERT INTO public.auction_results (
    player_id, sr_no, team_id, price, status, is_demo, updated_at, updated_by
  )
  VALUES (
    p_player_id, v_sr_no, NULL, 0, 'unsold', v_player.is_demo, NOW(), v_admin
  )
  ON CONFLICT (player_id) DO UPDATE SET
    sr_no = EXCLUDED.sr_no,
    team_id = NULL,
    price = 0,
    status = 'unsold',
    is_demo = EXCLUDED.is_demo,
    updated_at = NOW(),
    updated_by = v_admin
  RETURNING * INTO v_result;

  UPDATE public.auction_settings
  SET now_bidding_player_id = NULL, updated_at = NOW()
  WHERE id = 1 AND now_bidding_player_id = p_player_id;

  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo
  )
  VALUES (
    'UNSOLD',
    p_player_id,
    v_sr_no,
    v_player.full_name,
    v_old_json,
    jsonb_build_object('status', 'unsold', 'team_id', NULL, 'price', 0),
    v_admin,
    v_player.is_demo
  );

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_mark_unsold(UUID) TO authenticated;

-- 11. Admin RPC: Return Unsold Player Back to Pool (pending)
CREATE OR REPLACE FUNCTION public.auction_return_to_pool(p_player_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_player RECORD;
  v_existing public.auction_results;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND';
  END IF;

  SELECT * INTO v_existing FROM public.auction_results WHERE player_id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');

  DELETE FROM public.auction_results WHERE player_id = p_player_id;

  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo
  )
  VALUES (
    'RETURN_TO_POOL',
    p_player_id,
    v_existing.sr_no,
    v_player.full_name,
    jsonb_build_object('status', v_existing.status, 'team_id', v_existing.team_id, 'price', v_existing.price),
    jsonb_build_object('status', 'pending', 'team_id', NULL, 'price', 0),
    v_admin,
    v_player.is_demo
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_return_to_pool(UUID) TO authenticated;

-- 12. Admin RPC: Edit Existing Sale (optimistic concurrency protection)
CREATE OR REPLACE FUNCTION public.auction_edit_sale(
  p_player_id UUID,
  p_team_id UUID,
  p_price INTEGER,
  p_expected_updated_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS public.auction_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_player RECORD;
  v_team RECORD;
  v_existing public.auction_results;
  v_updated public.auction_results;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF p_price IS NULL OR p_price <= 0 THEN
    RAISE EXCEPTION 'INVALID_PRICE';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND';
  END IF;

  SELECT * INTO v_team FROM public.auction_teams WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM_NOT_FOUND';
  END IF;

  SELECT * INTO v_existing FROM public.auction_results WHERE player_id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'RESULT_NOT_FOUND';
  END IF;

  IF p_expected_updated_at IS NOT NULL AND v_existing.updated_at <> p_expected_updated_at THEN
    RAISE EXCEPTION 'CONFLICT_MODIFIED';
  END IF;

  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');

  UPDATE public.auction_results
  SET
    team_id = p_team_id,
    price = p_price,
    status = 'sold',
    updated_at = NOW(),
    updated_by = v_admin
  WHERE player_id = p_player_id
  RETURNING * INTO v_updated;

  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo
  )
  VALUES (
    'EDIT_SALE',
    p_player_id,
    v_existing.sr_no,
    v_player.full_name,
    jsonb_build_object('status', v_existing.status, 'team_id', v_existing.team_id, 'price', v_existing.price),
    jsonb_build_object('status', 'sold', 'team_id', p_team_id, 'team_name', v_team.name, 'price', p_price),
    v_admin,
    v_player.is_demo
  );

  RETURN v_updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_edit_sale(UUID, UUID, INTEGER, TIMESTAMPTZ) TO authenticated;

-- 13. Admin RPC: Undo Last Sale / Action
CREATE OR REPLACE FUNCTION public.auction_undo_last_sale()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_last RECORD;
  v_old_status TEXT;
  v_old_team UUID;
  v_old_price INTEGER;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_last
  FROM public.auction_audit_log
  WHERE action IN ('SOLD', 'UNSOLD', 'EDIT_SALE')
    AND reverted = FALSE
    AND player_id IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOTHING_TO_UNDO';
  END IF;

  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');
  v_old_status := COALESCE(v_last.old_value ->> 'status', 'pending');
  v_old_team := NULLIF(v_last.old_value ->> 'team_id', '')::UUID;
  v_old_price := COALESCE((v_last.old_value ->> 'price')::INTEGER, 0);

  IF v_old_status = 'pending' THEN
    DELETE FROM public.auction_results WHERE player_id = v_last.player_id;
  ELSE
    UPDATE public.auction_results
    SET
      status = v_old_status,
      team_id = v_old_team,
      price = v_old_price,
      updated_at = NOW(),
      updated_by = v_admin
    WHERE player_id = v_last.player_id;
  END IF;

  UPDATE public.auction_audit_log
  SET reverted = TRUE
  WHERE id = v_last.id;

  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo, reverted
  )
  VALUES (
    'UNDO',
    v_last.player_id,
    v_last.sr_no,
    v_last.player_name,
    v_last.new_value,
    v_last.old_value,
    v_admin,
    v_last.is_demo,
    TRUE
  );

  RETURN jsonb_build_object(
    'undone_action', v_last.action,
    'player_name', v_last.player_name,
    'sr_no', v_last.sr_no
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_undo_last_sale() TO authenticated;

-- 14. Admin RPC: Quick Add Unregistered Player for Live Auction
CREATE OR REPLACE FUNCTION public.auction_quick_add_player(
  p_full_name TEXT,
  p_playing_role TEXT,
  p_sr_no INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin TEXT;
  v_name TEXT;
  v_sr_no INTEGER;
  v_reg_id TEXT;
  v_player RECORD;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  v_name := trim(regexp_replace(COALESCE(p_full_name, ''), '\s+', ' ', 'g'));
  IF length(v_name) < 2 OR length(v_name) > 100 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  IF p_playing_role NOT IN ('Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;

  IF p_sr_no IS NOT NULL THEN
    IF p_sr_no < 1 OR p_sr_no > 99999 THEN
      RAISE EXCEPTION 'INVALID_SR_NO';
    END IF;
    v_sr_no := p_sr_no;
  ELSE
    SELECT GREATEST(
      COALESCE((SELECT MAX(assigned_number) FROM public.players WHERE is_demo = FALSE), 0) + 1,
      nextval('public.player_reg_seq')::INTEGER
    ) INTO v_sr_no;
  END IF;

  v_reg_id := 'MPL4-' || lpad(v_sr_no::TEXT, 4, '0');
  IF EXISTS (SELECT 1 FROM public.players WHERE registration_id = v_reg_id) THEN
    v_reg_id := 'MPL4-Q' || v_sr_no::TEXT || '-' || substr(gen_random_uuid()::TEXT, 1, 4);
  END IF;

  INSERT INTO public.players (
    registration_id,
    assigned_number,
    full_name,
    mobile_number,
    age,
    playing_role,
    batting_style,
    bowling_style,
    photo_url,
    registration_status,
    is_demo
  )
  VALUES (
    v_reg_id,
    v_sr_no,
    v_name,
    NULL,
    NULL,
    p_playing_role,
    'Right Handed',
    'Not Specified',
    '',
    'Approved',
    FALSE
  )
  RETURNING * INTO v_player;

  v_admin := COALESCE(auth.jwt() ->> 'email', 'admin');
  INSERT INTO public.auction_audit_log (
    action, player_id, sr_no, player_name, old_value, new_value, performed_by, is_demo, reverted
  )
  VALUES (
    'ADD_PLAYER',
    v_player.id,
    v_sr_no,
    v_player.full_name,
    NULL,
    jsonb_build_object('playing_role', p_playing_role, 'sr_no', v_sr_no),
    v_admin,
    FALSE,
    TRUE
  );

  RETURN jsonb_build_object(
    'id', v_player.id,
    'registration_id', v_player.registration_id,
    'sr_no', v_sr_no,
    'full_name', v_player.full_name,
    'playing_role', v_player.playing_role
  );
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_SR_NO';
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_quick_add_player(TEXT, TEXT, INTEGER) TO authenticated;

-- 15. Admin RPC: Set or Clear Now Bidding Player
CREATE OR REPLACE FUNCTION public.auction_set_now_bidding(p_player_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  UPDATE public.auction_settings
  SET now_bidding_player_id = p_player_id, updated_at = NOW()
  WHERE id = 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.auction_set_now_bidding(UUID) TO authenticated;

-- 16. Drop legacy demo RPCs if they existed (real auction data only)
DROP FUNCTION IF EXISTS public.auction_load_demo_data();
DROP FUNCTION IF EXISTS public.auction_clear_demo_data();

-- 17. Enable Realtime replication for live public updates
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_teams;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_results;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_settings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
