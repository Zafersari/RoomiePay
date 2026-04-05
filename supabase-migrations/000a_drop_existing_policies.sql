-- ================================================================
-- STEP 1: Drop any existing policies (run this FIRST if you get
--         "policy already exists" errors)
-- ================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all policies on groups
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'groups' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON groups', r.policyname);
  END LOOP;

  -- Drop all policies on group_members
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'group_members' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON group_members', r.policyname);
  END LOOP;

  -- Drop all policies on expenses
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'expenses' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON expenses', r.policyname);
  END LOOP;

  -- Drop all policies on users
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'users' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON users', r.policyname);
  END LOOP;

  -- Drop all policies on guest_members (if table exists)
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'guest_members' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON guest_members', r.policyname);
  END LOOP;
END
$$;
