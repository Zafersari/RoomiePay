-- ================================================================
-- Migration: Create guest_members table
-- ================================================================
-- This table stores guest (unregistered) users who join a group
-- via invite code. Guests can only VIEW expenses — they cannot
-- add, edit, or delete anything.
--
-- Run this SQL in your Supabase SQL Editor:
--   Dashboard → SQL Editor → New query → Paste & Run
-- ================================================================

CREATE TABLE IF NOT EXISTS guest_members (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id    UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Index for fast lookups by group
CREATE INDEX IF NOT EXISTS idx_guest_members_group_id
  ON guest_members(group_id);

-- ================================================================
-- Row Level Security (RLS)
-- ================================================================
-- Enable RLS on the table
ALTER TABLE guest_members ENABLE ROW LEVEL SECURITY;

-- Allow anyone (including anonymous/unauthenticated) to INSERT
-- (guests join without a Supabase auth session)
CREATE POLICY "Anyone can insert guest_members"
  ON guest_members
  FOR INSERT
  WITH CHECK (true);

-- Allow anyone to SELECT guest members of a group
CREATE POLICY "Anyone can view guest_members"
  ON guest_members
  FOR SELECT
  USING (true);

-- Guests cannot UPDATE or DELETE their records
-- (only admins via service role key)
