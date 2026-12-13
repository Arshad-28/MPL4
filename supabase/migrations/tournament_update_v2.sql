-- ============================================================================
-- MPL SEASON 4 KODLIPETE – ADDITIVE UPDATE MIGRATION (v2)
-- Safe additive-only changes. Preserves all existing teams, players & matches.
-- Run this in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Add target_squad_size (safe default 15) for team completeness progress bars
ALTER TABLE public.tournament_settings
  ADD COLUMN IF NOT EXISTS target_squad_size INTEGER NOT NULL DEFAULT 15
  CHECK (target_squad_size >= 1 AND target_squad_size <= 30);

-- 2. Expand allowed bowling_style values additively to include Left-arm orthodox & Leg-spin
ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_bowling_style_check;

ALTER TABLE public.players
  ADD CONSTRAINT players_bowling_style_check
  CHECK (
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
  );
