-- ============================================================================
-- Migration: Add Manual Player Number Assignment (`assigned_number`)
-- Safe, non-destructive migration for existing `public.players` table.
-- Does NOT overwrite `registration_id` or any existing player records.
-- Run this in Supabase Dashboard -> SQL Editor.
-- ============================================================================

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS assigned_number INTEGER NULL;

ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_assigned_number_check;

ALTER TABLE public.players
  ADD CONSTRAINT players_assigned_number_check
  CHECK (assigned_number IS NULL OR assigned_number > 0);

CREATE UNIQUE INDEX IF NOT EXISTS players_assigned_number_unique_idx
  ON public.players (assigned_number)
  WHERE assigned_number IS NOT NULL;
