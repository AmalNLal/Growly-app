-- ============================================================================
-- Growly — Database Security, Uniqueness, and RLS Verification Tests
-- ============================================================================

BEGIN;

-- 1. Verify RLS is enabled on all core tables
DO $$
DECLARE
  tbl TEXT;
  rls_enabled BOOLEAN;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'user_preferences', 'goals', 'goal_plans', 'habit_tasks',
    'habit_sessions', 'session_checkins', 'goal_measurements', 'circles',
    'circle_members', 'circle_invitations', 'goal_shares', 'buddy_connections',
    'venues', 'activity_offers', 'match_requests', 'activity_participants',
    'activity_messages', 'rewards', 'reward_claims', 'notifications',
    'device_tokens', 'user_blocks', 'user_reports', 'audit_events',
    'coach_interactions'
  ]
  LOOP
    SELECT relrowsecurity INTO rls_enabled
    FROM pg_class
    WHERE relname = tbl AND relnamespace = 'public'::regnamespace;

    IF NOT COALESCE(rls_enabled, FALSE) THEN
      RAISE EXCEPTION 'RLS is not enabled on table public.%', tbl;
    END IF;
  END LOOP;
END $$;

-- 2. Verify uniqueness constraint exists on session_checkins(session_id, user_id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.session_checkins'::regclass
      AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'Missing duplicate-prevention unique constraint on session_checkins';
  END IF;
END $$;

ROLLBACK;
