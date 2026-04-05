-- ================================================================
-- Expense UPDATE & DELETE RLS policies
-- ================================================================
-- Users can only update/delete expenses that they created (paid_by = auth.uid()).
-- Run this in Supabase Dashboard → SQL Editor → New query
-- ================================================================

-- Users can update their own expenses
CREATE POLICY "Users can update their own expenses"
  ON expenses FOR UPDATE
  TO authenticated
  USING (auth.uid() = paid_by)
  WITH CHECK (auth.uid() = paid_by);

-- Users can delete their own expenses
CREATE POLICY "Users can delete their own expenses"
  ON expenses FOR DELETE
  TO authenticated
  USING (auth.uid() = paid_by);
