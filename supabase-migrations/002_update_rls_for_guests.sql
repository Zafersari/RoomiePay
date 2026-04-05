-- ================================================================
-- Migration: Update RLS policies to support guest access
-- ================================================================
-- Guests need to be able to:
--   1. READ the `groups` table (to look up a group by invite code)
--   2. READ the `expenses` table (to view group expenses)
--
-- They should NOT be able to INSERT into expenses.
--
-- NOTE: Only run these if your existing RLS policies don't already
-- allow anonymous/public read access to these tables.
-- Check your current policies first in Supabase Dashboard → Auth → Policies.
-- ================================================================

-- Allow anonymous users to SELECT from groups (needed for invite code lookup)
-- If you already have a permissive SELECT policy, this is a no-op.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'groups'
      AND policyname = 'Anyone can view groups'
  ) THEN
    EXECUTE 'CREATE POLICY "Anyone can view groups" ON groups FOR SELECT USING (true)';
  END IF;
END
$$;

-- Allow anonymous users to SELECT from expenses (needed for guest viewing)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'expenses'
      AND policyname = 'Anyone can view expenses'
  ) THEN
    EXECUTE 'CREATE POLICY "Anyone can view expenses" ON expenses FOR SELECT USING (true)';
  END IF;
END
$$;
