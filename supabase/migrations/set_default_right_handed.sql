-- ============================================================================
-- Update imported players' batting_style from 'Not Specified' to 'Right Handed'
-- Safe, non-destructive update. Run this in Supabase SQL Editor.
-- ============================================================================

UPDATE public.players
SET batting_style = 'Right Handed'
WHERE batting_style = 'Not Specified';
