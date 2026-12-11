-- ============================================================================
-- Update Team Points / Starting Purse to 3000 for all 8 auction teams
-- Run this in Supabase Dashboard -> SQL Editor.
-- ============================================================================

UPDATE public.auction_teams
SET
  purse = 3000,
  updated_at = NOW();
