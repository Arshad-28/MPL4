-- ============================================================================
-- Update existing auction_teams with Captain, Icon, Poster Banner & 4 Confirmed Teams
-- Safe to run if you already ran add_live_auction.sql.
-- ============================================================================

ALTER TABLE public.auction_teams
  ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS captain_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS icon_player TEXT NOT NULL DEFAULT '';

UPDATE public.auction_teams
SET
  name = 'TIPU TIGER',
  short_code = 'TT',
  color = '#166534',
  banner_url = '/teams/tipu-tiger.jpg',
  owner_name = 'Omar Yaseen',
  captain_name = 'Shahid',
  icon_player = 'Jamshed',
  updated_at = NOW()
WHERE slot_number = 1;

UPDATE public.auction_teams
SET
  name = 'TEAM 777',
  short_code = '777',
  color = '#CA8A04',
  banner_url = '/teams/team-777.jpg',
  owner_name = '',
  captain_name = '',
  icon_player = '',
  updated_at = NOW()
WHERE slot_number = 2;

UPDATE public.auction_teams
SET
  name = 'TIGER FRIENDS',
  short_code = 'TF',
  color = '#16A34A',
  banner_url = '/teams/tiger-friends.jpg',
  owner_name = 'Siddik',
  captain_name = 'Ajaz',
  icon_player = 'Noor Ahmad',
  updated_at = NOW()
WHERE slot_number = 3;

UPDATE public.auction_teams
SET
  name = 'TEAM ALI WARRIOR''S',
  short_code = 'AW',
  color = '#1D4ED8',
  banner_url = '/teams/ali-warriors.jpg',
  owner_name = 'Saqib',
  captain_name = 'Razeek',
  icon_player = 'Mohsin',
  updated_at = NOW()
WHERE slot_number = 4;

UPDATE public.auction_teams
SET
  banner_url = '',
  owner_name = '',
  captain_name = '',
  icon_player = '',
  purse = NULL,
  updated_at = NOW()
WHERE slot_number IN (5, 6, 7, 8);
