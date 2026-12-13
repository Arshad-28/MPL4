-- ============================================================================
-- MPL SEASON 4 KODLIPETE – LIVE CRICKET TOURNAMENT SCHEMA & MIGRATION
-- Keeps & reuses existing 8 auction teams, safely archives old registration &
-- auction tables, and enforces all permissions server-side via RLS & RPCs.
-- Run this complete script in Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. SAFE ARCHIVE OF PREVIOUS REGISTRATION & AUCTION DATA (No data lost)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'players' AND column_name = 'registration_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'archive_registration_players'
  ) THEN
    ALTER TABLE public.players RENAME TO archive_registration_players;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournament_settings' AND column_name = 'registration_open'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'archive_registration_settings'
  ) THEN
    ALTER TABLE public.tournament_settings RENAME TO archive_registration_settings;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'auction_results'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'archive_auction_results'
  ) THEN
    ALTER TABLE public.auction_results RENAME TO archive_auction_results;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'auction_settings'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'archive_auction_settings'
  ) THEN
    ALTER TABLE public.auction_settings RENAME TO archive_auction_settings;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'auction_audit_log'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'archive_auction_audit_log'
  ) THEN
    ALTER TABLE public.auction_audit_log RENAME TO archive_auction_audit_log;
  END IF;
END $$;

-- Drop obsolete registration/auction public functions so old endpoints are disabled
DROP FUNCTION IF EXISTS public.get_public_tournament_info();
DROP FUNCTION IF EXISTS public.check_mobile_available(TEXT);
DROP FUNCTION IF EXISTS public.register_player(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.get_public_auction_players();
DROP FUNCTION IF EXISTS public.auction_record_sale(UUID, UUID, INTEGER);
DROP FUNCTION IF EXISTS public.auction_mark_unsold(UUID);
DROP FUNCTION IF EXISTS public.auction_return_to_pool(UUID);
DROP FUNCTION IF EXISTS public.auction_edit_sale(UUID, UUID, INTEGER, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.auction_undo_last_sale();
DROP FUNCTION IF EXISTS public.auction_quick_add_player(TEXT, TEXT, INTEGER);
DROP FUNCTION IF EXISTS public.auction_set_now_bidding(UUID);

-- ----------------------------------------------------------------------------
-- 1. AUTHORIZED ADMIN HELPER (Preserve existing organizer email check)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_tournament_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(COALESCE(auth.jwt() ->> 'email', '')) = 'arshharshad421@gmail.com';
$$;

-- ----------------------------------------------------------------------------
-- 2. TEAMS TABLE (Migrates & keeps the 8 existing teams)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_number INTEGER UNIQUE NOT NULL CHECK (slot_number >= 1),
  name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#F5B700',
  logo_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  captain_name TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Copy existing teams from auction_teams if not yet archived
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'auction_teams'
  ) THEN
    INSERT INTO public.teams (id, slot_number, name, short_code, color, logo_url, banner_url, owner_name, captain_name, is_demo, created_at, updated_at)
    SELECT id, slot_number, name, short_code, color, COALESCE(logo_url, ''), COALESCE(banner_url, ''), COALESCE(owner_name, ''), COALESCE(captain_name, ''), FALSE, created_at, updated_at
    FROM public.auction_teams
    ON CONFLICT (id) DO NOTHING;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'archive_auction_teams'
    ) THEN
      ALTER TABLE public.auction_teams RENAME TO archive_auction_teams;
    END IF;
  END IF;
END $$;

-- Seed fallback 8 teams only if teams table is completely empty
INSERT INTO public.teams (slot_number, name, short_code, color, banner_url, owner_name, captain_name)
SELECT v.slot_number, v.name, v.short_code, v.color, v.banner_url, v.owner_name, v.captain_name
FROM (
  VALUES
    (1, 'TIPU TIGER', 'TT', '#166534', '/teams/tipu-tiger.jpg', 'Omar Yaseen', 'Shahid'),
    (2, 'TEAM 777', '777', '#CA8A04', '/teams/team-777.jpg', 'Saif', 'Dawood'),
    (3, 'TIGER FRIENDS', 'TF', '#16A34A', '/teams/tiger-friends.jpg', 'Siddik', 'Ajaz'),
    (4, 'TEAM ALI WARRIOR''S', 'AW', '#1D4ED8', '/teams/ali-warriors.jpg', 'Saqib', 'Razeek'),
    (5, 'Sulthan Warriors', 'SW', '#7C3AED', '', '', 'Nadeem'),
    (6, 'Taj Warriors', 'TW', '#0891B2', '', '', 'Abbu'),
    (7, 'Team Ghazi', 'TZ', '#EA580C', '', '', 'Towhed'),
    (8, 'Nizam Friends XI', 'NF', '#4F46E5', '', '', 'Shanu')
) AS v(slot_number, name, short_code, color, banner_url, owner_name, captain_name)
WHERE NOT EXISTS (SELECT 1 FROM public.teams);

-- Private Team Manager Access Tokens (Admin-only RLS; NEVER readable by public anon)
CREATE TABLE IF NOT EXISTS public.team_access_tokens (
  team_id UUID PRIMARY KEY REFERENCES public.teams(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.team_access_tokens (team_id)
SELECT id FROM public.teams
ON CONFLICT (team_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. PLAYERS & PRIVATE CONTACTS (Zero mobile exposure on public tables)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  photo_url TEXT NOT NULL DEFAULT '',
  batting_style TEXT NOT NULL DEFAULT 'Right-hand' CHECK (batting_style IN ('Right-hand', 'Left-hand')),
  bowling_style TEXT NOT NULL DEFAULT 'None' CHECK (
    bowling_style IN (
      'Right-arm fast',
      'Right-arm medium',
      'Right-arm off-spin',
      'Left-arm orthodox',
      'Left-arm fast',
      'Leg-spin',
      'Right-arm leg-spin',
      'Left-arm medium',
      'Left-arm spin',
      'None'
    )
  ),
  role TEXT NOT NULL DEFAULT 'Batsman' CHECK (role IN ('Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper')),
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tournament_players_team_id ON public.players (team_id);

CREATE TABLE IF NOT EXISTS public.player_contacts (
  player_id UUID PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
  mobile TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. TOURNAMENT SETTINGS, FIXTURES, MATCHES, INNINGS, BALLS & AUDIT LOG
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournament_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tournament_name TEXT NOT NULL DEFAULT 'MPL SEASON 4 – KODLIPETE',
  overs_per_innings INTEGER NOT NULL DEFAULT 8 CHECK (overs_per_innings >= 1 AND overs_per_innings <= 50),
  wide_runs INTEGER NOT NULL DEFAULT 1 CHECK (wide_runs >= 0 AND wide_runs <= 5),
  noball_runs INTEGER NOT NULL DEFAULT 1 CHECK (noball_runs >= 0 AND noball_runs <= 5),
  free_hit_on_noball BOOLEAN NOT NULL DEFAULT TRUE,
  max_overs_per_bowler INTEGER NULL CHECK (max_overs_per_bowler IS NULL OR max_overs_per_bowler >= 1),
  points_win INTEGER NOT NULL DEFAULT 2 CHECK (points_win >= 0),
  points_tie INTEGER NOT NULL DEFAULT 1 CHECK (points_tie >= 0),
  points_nr INTEGER NOT NULL DEFAULT 1 CHECK (points_nr >= 0),
  min_sr_balls INTEGER NOT NULL DEFAULT 10 CHECK (min_sr_balls >= 1),
  min_econ_overs INTEGER NOT NULL DEFAULT 2 CHECK (min_econ_overs >= 1),
  target_squad_size INTEGER NOT NULL DEFAULT 15 CHECK (target_squad_size >= 1 AND target_squad_size <= 30),
  fixtures_locked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.tournament_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.fixtures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_no INTEGER NOT NULL CHECK (match_no >= 1),
  stage TEXT NOT NULL DEFAULT 'league' CHECK (stage IN ('league', 'quarter_final', 'semi_final', 'eliminator', 'final')),
  round_no INTEGER NOT NULL DEFAULT 1,
  team_a_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  team_b_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  match_date TEXT NOT NULL DEFAULT '',
  match_time TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT 'Kodlipete Ground',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'no_result')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (team_a_id <> team_b_id)
);

CREATE INDEX IF NOT EXISTS idx_fixtures_match_no ON public.fixtures (match_no ASC);

CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id UUID UNIQUE NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  overs_per_innings INTEGER NOT NULL DEFAULT 8 CHECK (overs_per_innings >= 1 AND overs_per_innings <= 50),
  wide_runs INTEGER NOT NULL DEFAULT 1 CHECK (wide_runs >= 0 AND wide_runs <= 5),
  noball_runs INTEGER NOT NULL DEFAULT 1 CHECK (noball_runs >= 0 AND noball_runs <= 5),
  free_hit_on_noball BOOLEAN NOT NULL DEFAULT TRUE,
  max_overs_per_bowler INTEGER NOT NULL DEFAULT 2 CHECK (max_overs_per_bowler >= 1),
  toss_winner_team_id UUID NULL REFERENCES public.teams(id) ON DELETE SET NULL,
  toss_decision TEXT NULL CHECK (toss_decision IS NULL OR toss_decision IN ('bat', 'bowl')),
  team_a_xi UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  team_b_xi UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  status TEXT NOT NULL DEFAULT 'setup' CHECK (status IN ('setup', 'live', 'completed')),
  current_innings_no INTEGER NOT NULL DEFAULT 1 CHECK (current_innings_no IN (1, 2, 3, 4)),
  result_type TEXT NULL CHECK (result_type IS NULL OR result_type IN ('runs', 'wickets', 'tie', 'super_over', 'no_result')),
  winner_team_id UUID NULL REFERENCES public.teams(id) ON DELETE SET NULL,
  result_summary TEXT NOT NULL DEFAULT '',
  player_of_match_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  scorer_session_id TEXT NULL,
  scorer_heartbeat_at TIMESTAMPTZ NULL,
  version INTEGER NOT NULL DEFAULT 1,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.innings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_no INTEGER NOT NULL CHECK (innings_no IN (1, 2, 3, 4)),
  batting_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  bowling_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  target_runs INTEGER NULL,
  max_overs INTEGER NOT NULL DEFAULT 8 CHECK (max_overs >= 1),
  is_super_over BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  striker_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  non_striker_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  current_bowler_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  total_runs INTEGER NOT NULL DEFAULT 0,
  wickets INTEGER NOT NULL DEFAULT 0,
  legal_balls INTEGER NOT NULL DEFAULT 0,
  extras_wides INTEGER NOT NULL DEFAULT 0,
  extras_noballs INTEGER NOT NULL DEFAULT 0,
  extras_byes INTEGER NOT NULL DEFAULT 0,
  extras_legbyes INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, innings_no)
);

CREATE TABLE IF NOT EXISTS public.balls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_id UUID NOT NULL REFERENCES public.innings(id) ON DELETE CASCADE,
  sequence_no INTEGER NOT NULL CHECK (sequence_no >= 1),
  over_no INTEGER NOT NULL CHECK (over_no >= 0),
  ball_in_over INTEGER NOT NULL CHECK (ball_in_over >= 1),
  is_legal BOOLEAN NOT NULL DEFAULT TRUE,
  batsman_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  non_striker_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  bowler_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  runs_bat INTEGER NOT NULL DEFAULT 0 CHECK (runs_bat >= 0 AND runs_bat <= 10),
  extras_type TEXT NOT NULL DEFAULT 'none' CHECK (extras_type IN ('none', 'wide', 'noball', 'bye', 'legbye')),
  extras_runs INTEGER NOT NULL DEFAULT 0 CHECK (extras_runs >= 0 AND extras_runs <= 10),
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  wicket_type TEXT NULL CHECK (
    wicket_type IS NULL OR wicket_type IN ('bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket', 'retired')
  ),
  out_player_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  fielder_id UUID NULL REFERENCES public.players(id) ON DELETE SET NULL,
  is_free_hit BOOLEAN NOT NULL DEFAULT FALSE,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  commentary TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (innings_id, sequence_no)
);

CREATE INDEX IF NOT EXISTS idx_balls_innings_seq ON public.balls (innings_id, sequence_no ASC);
CREATE INDEX IF NOT EXISTS idx_balls_match ON public.balls (match_id);

CREATE TABLE IF NOT EXISTS public.organiser_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NULL,
  details JSONB NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_organiser_audit_created_at ON public.organiser_audit_log (created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.balls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organiser_audit_log ENABLE ROW LEVEL SECURITY;

-- Public read-only access for non-sensitive tournament data
DROP POLICY IF EXISTS "Public read teams" ON public.teams;
CREATE POLICY "Public read teams" ON public.teams FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage teams" ON public.teams;
CREATE POLICY "Admin manage teams" ON public.teams FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admin manage team tokens" ON public.team_access_tokens;
CREATE POLICY "Admin manage team tokens" ON public.team_access_tokens FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read players" ON public.players;
CREATE POLICY "Public read players" ON public.players FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage players" ON public.players;
CREATE POLICY "Admin manage players" ON public.players FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admin manage player contacts" ON public.player_contacts;
CREATE POLICY "Admin manage player contacts" ON public.player_contacts FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read settings" ON public.tournament_settings;
CREATE POLICY "Public read settings" ON public.tournament_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage settings" ON public.tournament_settings;
CREATE POLICY "Admin manage settings" ON public.tournament_settings FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read fixtures" ON public.fixtures;
CREATE POLICY "Public read fixtures" ON public.fixtures FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage fixtures" ON public.fixtures;
CREATE POLICY "Admin manage fixtures" ON public.fixtures FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read matches" ON public.matches;
CREATE POLICY "Public read matches" ON public.matches FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage matches" ON public.matches;
CREATE POLICY "Admin manage matches" ON public.matches FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read innings" ON public.innings;
CREATE POLICY "Public read innings" ON public.innings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage innings" ON public.innings;
CREATE POLICY "Admin manage innings" ON public.innings FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Public read balls" ON public.balls;
CREATE POLICY "Public read balls" ON public.balls FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage balls" ON public.balls;
CREATE POLICY "Admin manage balls" ON public.balls FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

DROP POLICY IF EXISTS "Admin manage audit log" ON public.organiser_audit_log;
CREATE POLICY "Admin manage audit log" ON public.organiser_audit_log FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin());

-- Archive tables remain locked to admin only
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'archive_registration_players',
    'archive_registration_settings',
    'archive_auction_results',
    'archive_auction_settings',
    'archive_auction_audit_log',
    'archive_auction_teams'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "Admin only archive" ON public.%I', t);
      EXECUTE format('CREATE POLICY "Admin only archive" ON public.%I FOR ALL TO authenticated USING (public.is_tournament_admin()) WITH CHECK (public.is_tournament_admin())', t);
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 6. STORAGE POLICIES FOR TEAM SQUAD PHOTOS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Restricted upload player photos" ON storage.objects;
DROP POLICY IF EXISTS "Squad upload player photos" ON storage.objects;
CREATE POLICY "Squad upload player photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'player-photos'
    AND (name LIKE 'squads/%' OR public.is_tournament_admin())
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png')
  );

-- ----------------------------------------------------------------------------
-- 7. INTERNAL HELPER: VALIDATE PLAYER UPSERT + SINGLE CAPTAIN PER TEAM
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._upsert_team_player_internal(
  p_team_id UUID,
  p_player_id UUID,
  p_name TEXT,
  p_mobile TEXT,
  p_photo_url TEXT,
  p_batting_style TEXT,
  p_bowling_style TEXT,
  p_role TEXT,
  p_tags TEXT[],
  p_actor TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name TEXT;
  v_clean_mobile TEXT;
  v_tags TEXT[];
  v_player RECORD;
  v_cap_name TEXT;
  v_owner_name TEXT;
BEGIN
  v_clean_name := trim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g'));
  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  v_clean_mobile := regexp_replace(COALESCE(p_mobile, ''), '\D', '', 'g');
  IF char_length(v_clean_mobile) > 15 THEN
    v_clean_mobile := right(v_clean_mobile, 15);
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT x
    FROM unnest(COALESCE(p_tags, ARRAY[]::TEXT[])) AS x
    WHERE x IN ('C', 'VC', 'Owner', 'WK')
  ) INTO v_tags;

  IF p_player_id IS NULL THEN
    INSERT INTO public.players (
      team_id, name, photo_url, batting_style, bowling_style, role, tags
    )
    VALUES (
      p_team_id,
      v_clean_name,
      COALESCE(trim(p_photo_url), ''),
      COALESCE(NULLIF(p_batting_style, ''), 'Right-hand'),
      COALESCE(NULLIF(p_bowling_style, ''), 'None'),
      COALESCE(NULLIF(p_role, ''), 'Batsman'),
      v_tags
    )
    RETURNING * INTO v_player;
  ELSE
    UPDATE public.players
    SET
      name = v_clean_name,
      photo_url = CASE WHEN p_photo_url IS NOT NULL AND trim(p_photo_url) <> '' THEN trim(p_photo_url) ELSE photo_url END,
      batting_style = COALESCE(NULLIF(p_batting_style, ''), batting_style),
      bowling_style = COALESCE(NULLIF(p_bowling_style, ''), bowling_style),
      role = COALESCE(NULLIF(p_role, ''), role),
      tags = v_tags,
      updated_at = NOW()
    WHERE id = p_player_id AND team_id = p_team_id
    RETURNING * INTO v_player;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PLAYER_NOT_FOUND';
    END IF;
  END IF;

  INSERT INTO public.player_contacts (player_id, mobile, updated_at)
  VALUES (v_player.id, v_clean_mobile, NOW())
  ON CONFLICT (player_id) DO UPDATE SET
    mobile = EXCLUDED.mobile,
    updated_at = NOW();

  -- Enforce strictly ONE Captain ('C') per team
  IF 'C' = ANY(v_tags) THEN
    UPDATE public.players
    SET tags = array_remove(tags, 'C'), updated_at = NOW()
    WHERE team_id = p_team_id AND id <> v_player.id AND 'C' = ANY(tags);
  END IF;

  -- Keep team header captain_name & owner_name synced when tagged
  SELECT name INTO v_cap_name
  FROM public.players
  WHERE team_id = p_team_id AND 'C' = ANY(tags)
  LIMIT 1;

  SELECT name INTO v_owner_name
  FROM public.players
  WHERE team_id = p_team_id AND 'Owner' = ANY(tags)
  LIMIT 1;

  UPDATE public.teams
  SET
    captain_name = COALESCE(v_cap_name, captain_name),
    owner_name = COALESCE(v_owner_name, owner_name),
    updated_at = NOW()
  WHERE id = p_team_id;

  INSERT INTO public.organiser_audit_log (actor, action, entity_type, entity_id, details)
  VALUES (
    p_actor,
    CASE WHEN p_player_id IS NULL THEN 'PLAYER_ADD' ELSE 'PLAYER_EDIT' END,
    'player',
    v_player.id,
    jsonb_build_object('team_id', p_team_id, 'name', v_player.name, 'role', v_player.role, 'tags', v_tags)
  );

  RETURN jsonb_build_object(
    'id', v_player.id,
    'team_id', v_player.team_id,
    'name', v_player.name,
    'mobile', v_clean_mobile,
    'photo_url', v_player.photo_url,
    'batting_style', v_player.batting_style,
    'bowling_style', v_player.bowling_style,
    'role', v_player.role,
    'tags', v_player.tags,
    'is_demo', v_player.is_demo,
    'created_at', v_player.created_at
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. TEAM MANAGER TOKEN-PROTECTED RPCs (Public users cannot forge without token)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tm_get_workspace(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok RECORD;
  v_team RECORD;
  v_players JSONB;
BEGIN
  SELECT * INTO v_tok
  FROM public.team_access_tokens
  WHERE token = trim(COALESCE(p_token, '')) AND enabled = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_OR_DISABLED_TOKEN';
  END IF;

  SELECT * INTO v_team FROM public.teams WHERE id = v_tok.team_id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'team_id', p.team_id,
        'name', p.name,
        'mobile', COALESCE(pc.mobile, ''),
        'photo_url', p.photo_url,
        'batting_style', p.batting_style,
        'bowling_style', p.bowling_style,
        'role', p.role,
        'tags', p.tags,
        'is_demo', p.is_demo,
        'created_at', p.created_at
      )
      ORDER BY ('C' = ANY(p.tags)) DESC, ('VC' = ANY(p.tags)) DESC, p.name ASC
    ),
    '[]'::jsonb
  ) INTO v_players
  FROM public.players p
  LEFT JOIN public.player_contacts pc ON pc.player_id = p.id
  WHERE p.team_id = v_team.id AND p.is_demo = FALSE;

  RETURN jsonb_build_object(
    'team', to_jsonb(v_team),
    'players', v_players
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.tm_get_workspace(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.tm_upsert_player(
  p_token TEXT,
  p_player_id UUID,
  p_name TEXT,
  p_mobile TEXT,
  p_photo_url TEXT,
  p_batting_style TEXT,
  p_bowling_style TEXT,
  p_role TEXT,
  p_tags TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok RECORD;
BEGIN
  SELECT * INTO v_tok
  FROM public.team_access_tokens
  WHERE token = trim(COALESCE(p_token, '')) AND enabled = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_OR_DISABLED_TOKEN';
  END IF;

  RETURN public._upsert_team_player_internal(
    v_tok.team_id,
    p_player_id,
    p_name,
    p_mobile,
    p_photo_url,
    p_batting_style,
    p_bowling_style,
    p_role,
    p_tags,
    'team_manager:' || v_tok.team_id::TEXT
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.tm_upsert_player(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.tm_delete_player(p_token TEXT, p_player_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok RECORD;
  v_deleted RECORD;
BEGIN
  SELECT * INTO v_tok
  FROM public.team_access_tokens
  WHERE token = trim(COALESCE(p_token, '')) AND enabled = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_OR_DISABLED_TOKEN';
  END IF;

  DELETE FROM public.players
  WHERE id = p_player_id AND team_id = v_tok.team_id
  RETURNING * INTO v_deleted;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND';
  END IF;

  INSERT INTO public.organiser_audit_log (actor, action, entity_type, entity_id, details)
  VALUES (
    'team_manager:' || v_tok.team_id::TEXT,
    'PLAYER_DELETE',
    'player',
    v_deleted.id,
    jsonb_build_object('team_id', v_tok.team_id, 'name', v_deleted.name)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.tm_delete_player(TEXT, UUID) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 9. ORGANISER ADMIN RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_upsert_player(
  p_team_id UUID,
  p_player_id UUID,
  p_name TEXT,
  p_mobile TEXT,
  p_photo_url TEXT,
  p_batting_style TEXT,
  p_bowling_style TEXT,
  p_role TEXT,
  p_tags TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  RETURN public._upsert_team_player_internal(
    p_team_id,
    p_player_id,
    p_name,
    p_mobile,
    p_photo_url,
    p_batting_style,
    p_bowling_style,
    p_role,
    p_tags,
    COALESCE(auth.jwt() ->> 'email', 'organiser')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_upsert_player(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_get_players_with_contacts()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  RETURN (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'team_id', p.team_id,
          'name', p.name,
          'mobile', COALESCE(pc.mobile, ''),
          'photo_url', p.photo_url,
          'batting_style', p.batting_style,
          'bowling_style', p.bowling_style,
          'role', p.role,
          'tags', p.tags,
          'is_demo', p.is_demo,
          'created_at', p.created_at
        )
        ORDER BY p.name ASC
      ),
      '[]'::jsonb
    )
    FROM public.players p
    LEFT JOIN public.player_contacts pc ON pc.player_id = p.id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_players_with_contacts() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_get_team_links()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  RETURN (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'team_id', t.id,
          'slot_number', t.slot_number,
          'name', t.name,
          'short_code', t.short_code,
          'color', t.color,
          'token', tok.token,
          'enabled', tok.enabled,
          'updated_at', tok.updated_at
        )
        ORDER BY t.slot_number ASC
      ),
      '[]'::jsonb
    )
    FROM public.teams t
    JOIN public.team_access_tokens tok ON tok.team_id = t.id
    WHERE t.is_demo = FALSE
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_team_links() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_regenerate_team_token(p_team_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token TEXT;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  v_token := encode(gen_random_bytes(16), 'hex');

  INSERT INTO public.team_access_tokens (team_id, token, enabled, updated_at)
  VALUES (p_team_id, v_token, TRUE, NOW())
  ON CONFLICT (team_id) DO UPDATE SET
    token = EXCLUDED.token,
    enabled = TRUE,
    updated_at = NOW();

  INSERT INTO public.organiser_audit_log (actor, action, entity_type, entity_id)
  VALUES (COALESCE(auth.jwt() ->> 'email', 'organiser'), 'TOKEN_REGENERATE', 'team', p_team_id);

  RETURN v_token;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_regenerate_team_token(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_team_token(p_team_id UUID, p_enabled BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  UPDATE public.team_access_tokens
  SET enabled = p_enabled, updated_at = NOW()
  WHERE team_id = p_team_id;

  INSERT INTO public.organiser_audit_log (actor, action, entity_type, entity_id, details)
  VALUES (
    COALESCE(auth.jwt() ->> 'email', 'organiser'),
    CASE WHEN p_enabled THEN 'TOKEN_ENABLE' ELSE 'TOKEN_DISABLE' END,
    'team',
    p_team_id,
    jsonb_build_object('enabled', p_enabled)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_toggle_team_token(UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_acquire_scorer_lock(
  p_match_id UUID,
  p_session_id TEXT,
  p_force BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_m RECORD;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT scorer_session_id, scorer_heartbeat_at INTO v_m
  FROM public.matches
  WHERE id = p_match_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_NOT_FOUND';
  END IF;

  IF NOT p_force
     AND v_m.scorer_session_id IS NOT NULL
     AND v_m.scorer_session_id <> p_session_id
     AND v_m.scorer_heartbeat_at IS NOT NULL
     AND v_m.scorer_heartbeat_at > NOW() - INTERVAL '90 seconds' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'locked_by_other', true,
      'locked_at', v_m.scorer_heartbeat_at
    );
  END IF;

  UPDATE public.matches
  SET scorer_session_id = p_session_id, scorer_heartbeat_at = NOW()
  WHERE id = p_match_id;

  RETURN jsonb_build_object('ok', true, 'locked_by_other', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_acquire_scorer_lock(UUID, TEXT, BOOLEAN) TO authenticated;

-- ----------------------------------------------------------------------------
-- 10. DEMO TOURNAMENT SEED & SAFE CLEAR (Never touches real records)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_clear_demo_tournament()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  DELETE FROM public.balls WHERE is_demo = TRUE;
  DELETE FROM public.innings WHERE is_demo = TRUE;
  DELETE FROM public.matches WHERE is_demo = TRUE;
  DELETE FROM public.fixtures WHERE is_demo = TRUE;
  DELETE FROM public.players WHERE is_demo = TRUE;
  DELETE FROM public.teams WHERE is_demo = TRUE;
  DELETE FROM public.organiser_audit_log WHERE is_demo = TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_clear_demo_tournament() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_load_demo_tournament()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_t1 UUID;
  v_t2 UUID;
  v_t3 UUID;
  v_t4 UUID;
  v_f1 UUID;
  v_f2 UUID;
  v_f3 UUID;
  v_m1 UUID;
  v_m2 UUID;
  v_i1 UUID;
  v_i2 UUID;
  v_i3 UUID;
  v_t1_p UUID[];
  v_t2_p UUID[];
  v_t3_p UUID[];
  v_t4_p UUID[];
  i INTEGER;
  v_pid UUID;
  v_next_match_no INTEGER;
BEGIN
  IF NOT public.is_tournament_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  -- Reset previous demo records safely first
  PERFORM public.admin_clear_demo_tournament();

  SELECT id INTO v_t1 FROM public.teams WHERE slot_number = 1 LIMIT 1;
  SELECT id INTO v_t2 FROM public.teams WHERE slot_number = 2 LIMIT 1;
  SELECT id INTO v_t3 FROM public.teams WHERE slot_number = 3 LIMIT 1;
  SELECT id INTO v_t4 FROM public.teams WHERE slot_number = 4 LIMIT 1;

  IF v_t1 IS NULL OR v_t2 IS NULL OR v_t3 IS NULL OR v_t4 IS NULL THEN
    RAISE EXCEPTION 'NEED_AT_LEAST_4_TEAMS';
  END IF;

  SELECT COALESCE(MAX(match_no), 0) + 1 INTO v_next_match_no FROM public.fixtures;

  -- Create 11 realistic demo players for the first 4 teams
  v_t1_p := ARRAY[]::UUID[];
  v_t2_p := ARRAY[]::UUID[];
  v_t3_p := ARRAY[]::UUID[];
  v_t4_p := ARRAY[]::UUID[];

  FOR i IN 1..11 LOOP
    INSERT INTO public.players (team_id, name, batting_style, bowling_style, role, tags, is_demo)
    VALUES (
      v_t1,
      CASE i WHEN 1 THEN 'Shahid (Demo)' WHEN 2 THEN 'Jamshed (Demo)' WHEN 3 THEN 'Imran K (Demo)' ELSE 'Tipu Player ' || i END,
      CASE WHEN i % 3 = 0 THEN 'Left-hand' ELSE 'Right-hand' END,
      CASE WHEN i >= 7 THEN 'Right-arm fast' WHEN i >= 5 THEN 'Right-arm off-spin' ELSE 'None' END,
      CASE WHEN i <= 4 THEN 'Batsman' WHEN i = 5 THEN 'Wicket-keeper' WHEN i <= 7 THEN 'All-rounder' ELSE 'Bowler' END,
      CASE WHEN i = 1 THEN ARRAY['C']::TEXT[] WHEN i = 5 THEN ARRAY['WK']::TEXT[] ELSE ARRAY[]::TEXT[] END,
      TRUE
    ) RETURNING id INTO v_pid;
    v_t1_p := array_append(v_t1_p, v_pid);

    INSERT INTO public.players (team_id, name, batting_style, bowling_style, role, tags, is_demo)
    VALUES (
      v_t2,
      CASE i WHEN 1 THEN 'Dawood (Demo)' WHEN 2 THEN 'Ashiq (Demo)' WHEN 3 THEN 'Zaid M (Demo)' ELSE '777 Player ' || i END,
      CASE WHEN i % 4 = 0 THEN 'Left-hand' ELSE 'Right-hand' END,
      CASE WHEN i >= 7 THEN 'Left-arm fast' WHEN i >= 5 THEN 'Left-arm spin' ELSE 'None' END,
      CASE WHEN i <= 4 THEN 'Batsman' WHEN i = 5 THEN 'Wicket-keeper' WHEN i <= 7 THEN 'All-rounder' ELSE 'Bowler' END,
      CASE WHEN i = 1 THEN ARRAY['C']::TEXT[] WHEN i = 5 THEN ARRAY['WK']::TEXT[] ELSE ARRAY[]::TEXT[] END,
      TRUE
    ) RETURNING id INTO v_pid;
    v_t2_p := array_append(v_t2_p, v_pid);

    INSERT INTO public.players (team_id, name, batting_style, bowling_style, role, tags, is_demo)
    VALUES (
      v_t3,
      CASE i WHEN 1 THEN 'Ajaz (Demo)' WHEN 2 THEN 'Noor Ahmad (Demo)' ELSE 'Tiger Player ' || i END,
      'Right-hand',
      CASE WHEN i >= 7 THEN 'Right-arm medium' ELSE 'None' END,
      CASE WHEN i <= 5 THEN 'Batsman' ELSE 'Bowler' END,
      CASE WHEN i = 1 THEN ARRAY['C']::TEXT[] ELSE ARRAY[]::TEXT[] END,
      TRUE
    ) RETURNING id INTO v_pid;
    v_t3_p := array_append(v_t3_p, v_pid);

    INSERT INTO public.players (team_id, name, batting_style, bowling_style, role, tags, is_demo)
    VALUES (
      v_t4,
      CASE i WHEN 1 THEN 'Razeek (Demo)' WHEN 2 THEN 'Mohsin (Demo)' ELSE 'Ali Warrior ' || i END,
      'Right-hand',
      CASE WHEN i >= 7 THEN 'Right-arm off-spin' ELSE 'None' END,
      CASE WHEN i <= 5 THEN 'Batsman' ELSE 'Bowler' END,
      CASE WHEN i = 1 THEN ARRAY['C']::TEXT[] ELSE ARRAY[]::TEXT[] END,
      TRUE
    ) RETURNING id INTO v_pid;
    v_t4_p := array_append(v_t4_p, v_pid);
  END LOOP;

  -- Demo Fixture 1 (Completed 2-over match)
  INSERT INTO public.fixtures (match_no, stage, round_no, team_a_id, team_b_id, match_date, match_time, venue, status, is_demo)
  VALUES (v_next_match_no, 'league', 1, v_t1, v_t2, 'Today', '10:00 AM', 'Kodlipete Main Ground', 'completed', TRUE)
  RETURNING id INTO v_f1;

  INSERT INTO public.matches (fixture_id, overs_per_innings, max_overs_per_bowler, toss_winner_team_id, toss_decision, team_a_xi, team_b_xi, status, current_innings_no, result_type, winner_team_id, result_summary, player_of_match_id, is_demo)
  VALUES (v_f1, 2, 1, v_t1, 'bat', v_t1_p, v_t2_p, 'completed', 2, 'runs', v_t1, 'TIPU TIGER won by 6 runs (Demo)', v_t1_p[1], TRUE)
  RETURNING id INTO v_m1;

  INSERT INTO public.innings (match_id, innings_no, batting_team_id, bowling_team_id, max_overs, status, striker_id, non_striker_id, current_bowler_id, total_runs, wickets, legal_balls, extras_wides, extras_noballs, extras_byes, extras_legbyes, is_demo)
  VALUES (v_m1, 1, v_t1, v_t2, 2, 'completed', v_t1_p[1], v_t1_p[3], v_t2_p[9], 24, 1, 12, 1, 0, 0, 0, TRUE)
  RETURNING id INTO v_i1;

  INSERT INTO public.balls (match_id, innings_id, sequence_no, over_no, ball_in_over, is_legal, batsman_id, non_striker_id, bowler_id, runs_bat, extras_type, extras_runs, is_wicket, wicket_type, out_player_id, fielder_id, commentary, is_demo)
  VALUES
    (v_m1, v_i1, 1, 0, 1, TRUE, v_t1_p[1], v_t1_p[2], v_t2_p[10], 4, 'none', 0, FALSE, NULL, NULL, NULL, 'FOUR! Crisp drive through covers.', TRUE),
    (v_m1, v_i1, 2, 0, 2, TRUE, v_t1_p[1], v_t1_p[2], v_t2_p[10], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Quick single to mid-on.', TRUE),
    (v_m1, v_i1, 3, 0, 3, TRUE, v_t1_p[2], v_t1_p[1], v_t2_p[10], 6, 'none', 0, FALSE, NULL, NULL, NULL, 'SIX! Launched over deep mid-wicket.', TRUE),
    (v_m1, v_i1, 4, 0, 4, FALSE, v_t1_p[2], v_t1_p[1], v_t2_p[10], 0, 'wide', 1, FALSE, NULL, NULL, NULL, 'Wide down the leg side.', TRUE),
    (v_m1, v_i1, 5, 0, 4, TRUE, v_t1_p[2], v_t1_p[1], v_t2_p[10], 0, 'none', 0, TRUE, 'caught', v_t1_p[2], v_t2_p[3], 'OUT! Caught at long-on.', TRUE),
    (v_m1, v_i1, 6, 0, 5, TRUE, v_t1_p[3], v_t1_p[1], v_t2_p[10], 2, 'none', 0, FALSE, NULL, NULL, NULL, 'Two runs pushed to deep cover.', TRUE),
    (v_m1, v_i1, 7, 0, 6, TRUE, v_t1_p[3], v_t1_p[1], v_t2_p[10], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to end over 1.', TRUE),
    (v_m1, v_i1, 8, 1, 1, TRUE, v_t1_p[3], v_t1_p[1], v_t2_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Rotated strike to Shahid.', TRUE),
    (v_m1, v_i1, 9, 1, 2, TRUE, v_t1_p[1], v_t1_p[3], v_t2_p[9], 4, 'none', 0, FALSE, NULL, NULL, NULL, 'FOUR! Pulled hard to square leg.', TRUE),
    (v_m1, v_i1, 10, 1, 3, TRUE, v_t1_p[1], v_t1_p[3], v_t2_p[9], 2, 'none', 0, FALSE, NULL, NULL, NULL, 'Two more into the gap.', TRUE),
    (v_m1, v_i1, 11, 1, 4, TRUE, v_t1_p[1], v_t1_p[3], v_t2_p[9], 0, 'none', 0, FALSE, NULL, NULL, NULL, 'Dot ball, good yorker.', TRUE),
    (v_m1, v_i1, 12, 1, 5, TRUE, v_t1_p[1], v_t1_p[3], v_t2_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to long-off.', TRUE),
    (v_m1, v_i1, 13, 1, 6, TRUE, v_t1_p[3], v_t1_p[1], v_t2_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single finishes innings at 24/1.', TRUE);

  INSERT INTO public.innings (match_id, innings_no, batting_team_id, bowling_team_id, target_runs, max_overs, status, striker_id, non_striker_id, current_bowler_id, total_runs, wickets, legal_balls, extras_wides, extras_noballs, extras_byes, extras_legbyes, is_demo)
  VALUES (v_m1, 2, v_t2, v_t1, 25, 2, 'completed', v_t2_p[1], v_t2_p[3], v_t1_p[9], 18, 2, 12, 0, 0, 0, 0, TRUE)
  RETURNING id INTO v_i2;

  INSERT INTO public.balls (match_id, innings_id, sequence_no, over_no, ball_in_over, is_legal, batsman_id, non_striker_id, bowler_id, runs_bat, extras_type, extras_runs, is_wicket, wicket_type, out_player_id, fielder_id, commentary, is_demo)
  VALUES
    (v_m1, v_i2, 1, 0, 1, TRUE, v_t2_p[1], v_t2_p[2], v_t1_p[10], 4, 'none', 0, FALSE, NULL, NULL, NULL, 'FOUR! Clean lofted shot.', TRUE),
    (v_m1, v_i2, 2, 0, 2, TRUE, v_t2_p[1], v_t2_p[2], v_t1_p[10], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to deep point.', TRUE),
    (v_m1, v_i2, 3, 0, 3, TRUE, v_t2_p[2], v_t2_p[1], v_t1_p[10], 0, 'none', 0, TRUE, 'bowled', v_t2_p[2], NULL, 'BOWLED! Right through the gate.', TRUE),
    (v_m1, v_i2, 4, 0, 4, TRUE, v_t2_p[3], v_t2_p[1], v_t1_p[10], 2, 'none', 0, FALSE, NULL, NULL, NULL, 'Good running for two.', TRUE),
    (v_m1, v_i2, 5, 0, 5, TRUE, v_t2_p[3], v_t2_p[1], v_t1_p[10], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to cover.', TRUE),
    (v_m1, v_i2, 6, 0, 6, TRUE, v_t2_p[1], v_t2_p[3], v_t1_p[10], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to end over 1.', TRUE),
    (v_m1, v_i2, 7, 1, 1, TRUE, v_t2_p[1], v_t2_p[3], v_t1_p[9], 6, 'none', 0, FALSE, NULL, NULL, NULL, 'SIX! Huge strike over extra cover.', TRUE),
    (v_m1, v_i2, 8, 1, 2, TRUE, v_t2_p[1], v_t2_p[3], v_t1_p[9], 0, 'none', 0, FALSE, NULL, NULL, NULL, 'Dot ball under pressure.', TRUE),
    (v_m1, v_i2, 9, 1, 3, TRUE, v_t2_p[1], v_t2_p[3], v_t1_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single to third man.', TRUE),
    (v_m1, v_i2, 10, 1, 4, TRUE, v_t2_p[3], v_t2_p[1], v_t1_p[9], 0, 'none', 0, TRUE, 'run_out', v_t2_p[3], v_t1_p[5], 'RUN OUT! Sharp throw by WK.', TRUE),
    (v_m1, v_i2, 11, 1, 5, TRUE, v_t2_p[4], v_t2_p[1], v_t1_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Single taken.', TRUE),
    (v_m1, v_i2, 12, 1, 6, TRUE, v_t2_p[1], v_t2_p[4], v_t1_p[9], 1, 'none', 0, FALSE, NULL, NULL, NULL, 'Tipu Tiger seal a 6-run win!', TRUE);

  -- Demo Fixture 2 (LIVE match in progress)
  INSERT INTO public.fixtures (match_no, stage, round_no, team_a_id, team_b_id, match_date, match_time, venue, status, is_demo)
  VALUES (v_next_match_no + 1, 'league', 1, v_t3, v_t4, 'Today', '11:30 AM', 'Kodlipete Main Ground', 'live', TRUE)
  RETURNING id INTO v_f2;

  INSERT INTO public.matches (fixture_id, overs_per_innings, max_overs_per_bowler, toss_winner_team_id, toss_decision, team_a_xi, team_b_xi, status, current_innings_no, is_demo)
  VALUES (v_f2, 8, 2, v_t3, 'bat', v_t3_p, v_t4_p, 'live', 1, TRUE)
  RETURNING id INTO v_m2;

  INSERT INTO public.innings (match_id, innings_no, batting_team_id, bowling_team_id, max_overs, status, striker_id, non_striker_id, current_bowler_id, total_runs, wickets, legal_balls, extras_wides, extras_noballs, extras_byes, extras_legbyes, is_demo)
  VALUES (v_m2, 1, v_t3, v_t4, 8, 'in_progress', v_t3_p[1], v_t3_p[2], v_t4_p[10], 17, 0, 4, 0, 1, 0, 0, TRUE)
  RETURNING id INTO v_i3;

  INSERT INTO public.balls (match_id, innings_id, sequence_no, over_no, ball_in_over, is_legal, batsman_id, non_striker_id, bowler_id, runs_bat, extras_type, extras_runs, is_wicket, is_free_hit, commentary, is_demo)
  VALUES
    (v_m2, v_i3, 1, 0, 1, TRUE, v_t3_p[1], v_t3_p[2], v_t4_p[10], 4, 'none', 0, FALSE, FALSE, 'FOUR! Cracking pull shot.', TRUE),
    (v_m2, v_i3, 2, 0, 2, TRUE, v_t3_p[1], v_t3_p[2], v_t4_p[10], 1, 'none', 0, FALSE, FALSE, 'Single down to long-on.', TRUE),
    (v_m2, v_i3, 3, 0, 3, FALSE, v_t3_p[2], v_t3_p[1], v_t4_p[10], 4, 'noball', 1, FALSE, FALSE, 'NO BALL + FOUR! Free hit next ball.', TRUE),
    (v_m2, v_i3, 4, 0, 3, TRUE, v_t3_p[2], v_t3_p[1], v_t4_p[10], 6, 'none', 0, FALSE, TRUE, 'FREE HIT SIX! Massive hit straight down the ground.', TRUE),
    (v_m2, v_i3, 5, 0, 4, TRUE, v_t3_p[2], v_t3_p[1], v_t4_p[10], 1, 'none', 0, FALSE, FALSE, 'Single taken cleanly.', TRUE);

  -- Demo Fixture 3 (Upcoming next match)
  INSERT INTO public.fixtures (match_no, stage, round_no, team_a_id, team_b_id, match_date, match_time, venue, status, is_demo)
  VALUES (v_next_match_no + 2, 'league', 2, v_t1, v_t3, 'Today', '02:00 PM', 'Kodlipete Main Ground', 'scheduled', TRUE)
  RETURNING id INTO v_f3;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_load_demo_tournament() TO authenticated;

-- ----------------------------------------------------------------------------
-- 10b. SERVER TRIGGER: AUTO-RECALCULATE INNINGS TOTALS FROM BALLS
-- Guarantees innings totals stay exact after any insert, edit, or undo.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalc_innings_totals_from_balls()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_innings_id UUID;
BEGIN
  v_innings_id := COALESCE(NEW.innings_id, OLD.innings_id);

  UPDATE public.innings i
  SET
    total_runs = COALESCE(agg.total_runs, 0),
    wickets = COALESCE(agg.wickets, 0),
    legal_balls = COALESCE(agg.legal_balls, 0),
    extras_wides = COALESCE(agg.wides, 0),
    extras_noballs = COALESCE(agg.noballs, 0),
    extras_byes = COALESCE(agg.byes, 0),
    extras_legbyes = COALESCE(agg.legbyes, 0),
    updated_at = NOW()
  FROM (
    SELECT
      SUM(b.runs_bat + b.extras_runs)::INTEGER AS total_runs,
      COUNT(*) FILTER (WHERE b.is_wicket)::INTEGER AS wickets,
      COUNT(*) FILTER (WHERE b.is_legal)::INTEGER AS legal_balls,
      COALESCE(SUM(b.extras_runs) FILTER (WHERE b.extras_type = 'wide'), 0)::INTEGER AS wides,
      COALESCE(SUM(b.extras_runs) FILTER (WHERE b.extras_type = 'noball'), 0)::INTEGER AS noballs,
      COALESCE(SUM(b.extras_runs) FILTER (WHERE b.extras_type = 'bye'), 0)::INTEGER AS byes,
      COALESCE(SUM(b.extras_runs) FILTER (WHERE b.extras_type = 'legbye'), 0)::INTEGER AS legbyes
    FROM public.balls b
    WHERE b.innings_id = v_innings_id
  ) agg
  WHERE i.id = v_innings_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_balls_recalc_innings ON public.balls;
CREATE TRIGGER trg_balls_recalc_innings
  AFTER INSERT OR UPDATE OR DELETE ON public.balls
  FOR EACH ROW
  EXECUTE FUNCTION public.recalc_innings_totals_from_balls();

-- ----------------------------------------------------------------------------
-- 11. ENABLE SUPABASE REALTIME ON LIVE TOURNAMENT TABLES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'teams',
    'players',
    'tournament_settings',
    'fixtures',
    'matches',
    'innings',
    'balls'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;
