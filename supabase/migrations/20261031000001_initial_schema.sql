-- ============================================================================
-- Growly — Initial Database Schema Migration
-- Covers: Users, Goals, Plans, Sessions, Check-ins, Circles, Matching,
--         Rewards, Notifications, Safety/Moderation, Audit & Coach logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. User and Account Data
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 80),
  avatar_url TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT NOT NULL DEFAULT 'en',
  onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE,
  adult_eligibility_status BOOLEAN NOT NULL DEFAULT FALSE,
  discovery_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_times JSONB NOT NULL DEFAULT '["morning", "evening"]'::jsonb,
  notification_settings JSONB NOT NULL DEFAULT '{
    "habit_reminders": true,
    "shared_sessions": true,
    "invitations": true,
    "buddy_cancellations": true,
    "encouragement": true,
    "milestones": true,
    "weekly_digest": true
  }'::jsonb,
  quiet_hours JSONB NOT NULL DEFAULT '{"enabled": true, "start": "22:00", "end": "07:00"}'::jsonb,
  coaching_preferences JSONB NOT NULL DEFAULT '{
    "obstacles": [],
    "daily_minutes": 20,
    "accountability_mode": "solo"
  }'::jsonb,
  privacy_defaults JSONB NOT NULL DEFAULT '{
    "default_goal_visibility": "private",
    "show_city_in_discovery": false,
    "show_experience_in_discovery": true
  }'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Goals and Habits
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  category TEXT NOT NULL CHECK (category IN (
    'read', 'learn', 'exercise', 'swim', 'run', 'cook', 'study', 'coding', 'language', 'other'
  )),
  description TEXT,
  source_inspiration_url TEXT,
  experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  target_date DATE,
  target_metric TEXT NOT NULL DEFAULT 'sessions',
  target_value NUMERIC NOT NULL DEFAULT 12 CHECK (target_value > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'friend', 'circle')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_goals_user_status ON public.goals(user_id, status);

CREATE TABLE IF NOT EXISTS public.goal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  schedule_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  fallback_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  weekly_milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  UNIQUE (goal_id, version)
);

CREATE INDEX IF NOT EXISTS idx_goal_plans_goal_id ON public.goal_plans(goal_id);

CREATE TABLE IF NOT EXISTS public.habit_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.goal_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  activity_type TEXT NOT NULL DEFAULT 'standard' CHECK (activity_type IN ('standard', 'fallback', 'milestone')),
  estimated_duration INTEGER NOT NULL DEFAULT 15 CHECK (estimated_duration BETWEEN 1 AND 240),
  measurement_type TEXT NOT NULL DEFAULT 'minutes' CHECK (measurement_type IN (
    'minutes', 'pages', 'words', 'recipes', 'distance_km', 'laps', 'sessions', 'custom'
  )),
  fallback_task_id UUID REFERENCES public.habit_tasks(id) ON DELETE SET NULL,
  days_of_week INTEGER[] NOT NULL DEFAULT ARRAY[1, 3, 5],
  reminder_time TEXT DEFAULT '08:00'
);

CREATE INDEX IF NOT EXISTS idx_habit_tasks_goal_plan ON public.habit_tasks(goal_id, plan_id);

CREATE TABLE IF NOT EXISTS public.habit_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.habit_tasks(id) ON DELETE CASCADE,
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN (
    'upcoming', 'completed', 'partially_completed', 'missed', 'skipped', 'rescheduled', 'cancelled'
  )),
  rescheduled_from_id UUID REFERENCES public.habit_sessions(id) ON DELETE SET NULL,
  partner_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_session_time_order CHECK (scheduled_end >= scheduled_start),
  UNIQUE (task_id, scheduled_start)
);

CREATE INDEX IF NOT EXISTS idx_habit_sessions_goal_start ON public.habit_sessions(goal_id, scheduled_start);
CREATE INDEX IF NOT EXISTS idx_habit_sessions_status ON public.habit_sessions(status, scheduled_start);

CREATE TABLE IF NOT EXISTS public.session_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.habit_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completion_type TEXT NOT NULL CHECK (completion_type IN ('completed', 'partially_completed', 'missed', 'skipped')),
  duration_completed INTEGER NOT NULL DEFAULT 0 CHECK (duration_completed >= 0),
  notes TEXT,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Prevent duplicate check-ins on repeated taps
  UNIQUE (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_session_checkins_user_completed ON public.session_checkins(user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.goal_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL,
  numeric_value NUMERIC NOT NULL,
  unit TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_goal_measurements_goal_recorded ON public.goal_measurements(goal_id, recorded_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Social and Accountability
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.circles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.circle_members (
  circle_id UUID NOT NULL REFERENCES public.circles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  membership_status TEXT NOT NULL DEFAULT 'active' CHECK (membership_status IN ('active', 'left', 'removed')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (circle_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_circle_members_user ON public.circle_members(user_id, membership_status);

CREATE TABLE IF NOT EXISTS public.circle_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id UUID NOT NULL REFERENCES public.circles(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE NULLS NOT DISTINCT (circle_id, invitee_id, status)
);

CREATE TABLE IF NOT EXISTS public.goal_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  circle_id UUID REFERENCES public.circles(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  permitted_visibility TEXT NOT NULL DEFAULT 'summary' CHECK (permitted_visibility IN ('summary', 'detailed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_goal_share_target CHECK (
    (circle_id IS NOT NULL AND recipient_user_id IS NULL) OR
    (circle_id IS NULL AND recipient_user_id IS NOT NULL)
  ),
  UNIQUE NULLS NOT DISTINCT (goal_id, circle_id, recipient_user_id)
);

CREATE TABLE IF NOT EXISTS public.buddy_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_b_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  connection_status TEXT NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('pending', 'accepted', 'declined', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_distinct_buddies CHECK (user_a_id <> user_b_id),
  UNIQUE (user_a_id, user_b_id)
);

-- ----------------------------------------------------------------------------
-- 4. Activities and Matching (Phase 2)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  approximate_area TEXT NOT NULL,
  approved_status BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activity_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  activity_title TEXT NOT NULL CHECK (char_length(trim(activity_title)) BETWEEN 3 AND 120),
  mode TEXT NOT NULL CHECK (mode IN ('online', 'in_person')),
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  external_meeting_url TEXT,
  experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced', 'any')),
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 2 CHECK (capacity BETWEEN 2 AND 25),
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN (
    'available', 'full', 'cancelled', 'completed', 'removed_by_admin'
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_activity_time CHECK (scheduled_end > scheduled_start)
);

CREATE INDEX IF NOT EXISTS idx_activity_offers_search ON public.activity_offers(category, mode, availability_status, scheduled_start);

CREATE TABLE IF NOT EXISTS public.match_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activity_offers(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_status TEXT NOT NULL DEFAULT 'requested' CHECK (request_status IN (
    'requested', 'accepted', 'declined', 'cancelled', 'completed'
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (activity_id, requester_id)
);

CREATE TABLE IF NOT EXISTS public.activity_participants (
  activity_id UUID NOT NULL REFERENCES public.activity_offers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participation_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (participation_status IN (
    'confirmed', 'cancelled', 'attended', 'no_show'
  )),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (activity_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.activity_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activity_offers(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. Rewards
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID REFERENCES public.goals(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  beneficiary_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('personal', 'friends_family', 'partner')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  description TEXT,
  milestone_rule JSONB NOT NULL DEFAULT '{"required_sessions": 12}'::jsonb,
  redemption_limit INTEGER,
  expires_at TIMESTAMPTZ,
  reward_status TEXT NOT NULL DEFAULT 'locked' CHECK (reward_status IN (
    'locked', 'unlocked', 'fulfilled', 'disabled'
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id UUID NOT NULL REFERENCES public.rewards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fulfilled_at TIMESTAMPTZ,
  fulfillment_status TEXT NOT NULL DEFAULT 'unlocked' CHECK (fulfillment_status IN (
    'unlocked', 'pending_supporter', 'fulfilled', 'expired'
  )),
  UNIQUE (reward_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 6. Notifications, Safety & Audit
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL CHECK (notification_type IN (
    'habit_reminder',
    'buddy_invitation',
    'activity_request',
    'activity_cancellation',
    'supportive_message',
    'milestone_reached',
    'reward_unlocked',
    'weekly_progress_summary'
  )),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  related_entity_id UUID,
  deep_link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread ON public.notifications(recipient_id, read_at, created_at DESC);

CREATE TABLE IF NOT EXISTS public.device_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_platform TEXT NOT NULL CHECK (device_platform IN ('ios', 'android', 'web')),
  token TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_user_id),
  CONSTRAINT chk_no_self_block CHECK (blocker_id <> blocked_user_id)
);

CREATE TABLE IF NOT EXISTS public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  activity_id UUID REFERENCES public.activity_offers(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('harassment', 'spam', 'impersonation', 'unsafe_behavior', 'other')),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coach_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN (
    'initial_plan', 'adaptive_coaching', 'recovery_mode', 'weekly_review', 'inspiration_import', 'chat'
  )),
  input_summary TEXT NOT NULL,
  output_summary TEXT NOT NULL,
  latency_ms INTEGER,
  estimated_cost_usd NUMERIC(10, 6) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. Account Deletion & Anonymization RPC
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.audit_events (actor_id, action, resource_type, resource_id)
  VALUES (v_uid, 'account_deleted', 'profile', v_uid);

  DELETE FROM public.profiles WHERE id = v_uid;
END;
$$;
