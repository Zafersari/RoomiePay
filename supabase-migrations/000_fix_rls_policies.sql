-- ================================================================
-- FIX: Row Level Security policies for ALL tables
-- ================================================================
-- Run this in Supabase Dashboard → SQL Editor → New query
-- ================================================================

-- ========================
-- 1. GROUPS TABLE
-- ========================
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

-- Authenticated users can create groups
CREATE POLICY "Authenticated users can create groups"
  ON groups FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Anyone can view groups (needed for invite code lookup)
CREATE POLICY "Anyone can view groups"
  ON groups FOR SELECT
  USING (true);

-- ========================
-- 2. GROUP_MEMBERS TABLE
-- ========================
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

-- Authenticated users can join groups
CREATE POLICY "Authenticated users can join groups"
  ON group_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Anyone can view group members
CREATE POLICY "Anyone can view group members"
  ON group_members FOR SELECT
  USING (true);

-- ========================
-- 3. EXPENSES TABLE
-- ========================
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- Authenticated users can add expenses
CREATE POLICY "Authenticated users can add expenses"
  ON expenses FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = paid_by);

-- Anyone can view expenses (guests need this)
CREATE POLICY "Anyone can view expenses"
  ON expenses FOR SELECT
  USING (true);

-- ========================
-- 4. USERS TABLE
-- ========================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Users can view all profiles
CREATE POLICY "Anyone can view user profiles"
  ON users FOR SELECT
  USING (true);

-- Users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- ========================
-- 5. GUEST_MEMBERS TABLE
-- ========================
CREATE TABLE IF NOT EXISTS guest_members (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id    UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE guest_members ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (guests are unauthenticated)
CREATE POLICY "Anyone can insert guest_members"
  ON guest_members FOR INSERT
  WITH CHECK (true);

-- Anyone can view guest members
CREATE POLICY "Anyone can view guest_members"
  ON guest_members FOR SELECT
  USING (true);
