-- ================================================================
-- Add currency column to expenses table
-- ================================================================
-- Run this in Supabase Dashboard → SQL Editor → New query
-- ================================================================

-- Add currency column with default 'TRY' (existing expenses become TRY)
ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'TRY';
