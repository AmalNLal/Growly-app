-- ============================================================================
-- Growly — Row Level Security (RLS) Policies
-- Enforces:
-- 1. Private goals by default; only explicitly shared goals visible to friends/circles
-- 2. Blocked users cannot discover, message, or view each other
-- 3. Adult-only and opt-in public discovery
-- 4. Admin-only access to moderation & partner rewards management
-- ============================================================================

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.is_blocked_between(user_1 UUID, user_2 UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = user_1 AND blocked_user_id = user_2)
       OR (blocker_id = user_2 AND blocked_user_id = user_1)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_goal(target_goal_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.goals g
    WHERE g.id = target_goal_id
      AND (
        g.user_id = auth.uid()
        OR (
          NOT public.is_blocked_between(g.user_id, auth.uid())
          AND g.visibility <> 'private'
          AND EXISTS (
            SELECT 1 FROM public.goal_shares gs
            LEFT JOIN public.circle_members cm
              ON cm.circle_id = gs.circle_id
              AND cm.user_id = auth.uid()
              AND cm.membership_status = 'active'
            WHERE gs.goal_id = g.id
              AND (gs.recipient_user_id = auth.uid() OR cm.user_id IS NOT NULL)
          )
        )
      )
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_interactions ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.is_admin_user()
    OR (
      NOT public.is_blocked_between(id, auth.uid())
      AND NOT is_suspended
      AND (
        (discovery_enabled = TRUE AND adult_eligibility_status = TRUE)
        OR EXISTS (
          SELECT 1 FROM public.circle_members cm1
          JOIN public.circle_members cm2 ON cm1.circle_id = cm2.circle_id
          WHERE cm1.user_id = auth.uid() AND cm2.user_id = profiles.id
            AND cm1.membership_status = 'active' AND cm2.membership_status = 'active'
        )
      )
    )
  );

CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_admin_user());

-- User preferences
CREATE POLICY user_preferences_all ON public.user_preferences
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Goals (Private by default; shared only via explicit goal_shares)
CREATE POLICY goals_select ON public.goals
  FOR SELECT USING (public.can_view_goal(id));

CREATE POLICY goals_modify ON public.goals
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Goal Plans, Habit Tasks, Habit Sessions, Check-ins, Measurements
CREATE POLICY goal_plans_select ON public.goal_plans
  FOR SELECT USING (public.can_view_goal(goal_id));

CREATE POLICY goal_plans_modify ON public.goal_plans
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = auth.uid())
  );

CREATE POLICY habit_tasks_select ON public.habit_tasks
  FOR SELECT USING (public.can_view_goal(goal_id));

CREATE POLICY habit_tasks_modify ON public.habit_tasks
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = auth.uid())
  );

CREATE POLICY habit_sessions_select ON public.habit_sessions
  FOR SELECT USING (public.can_view_goal(goal_id) OR partner_user_id = auth.uid());

CREATE POLICY habit_sessions_modify ON public.habit_sessions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = auth.uid())
  );

CREATE POLICY session_checkins_select ON public.session_checkins
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.habit_sessions hs
      WHERE hs.id = session_id AND public.can_view_goal(hs.goal_id)
    )
  );

CREATE POLICY session_checkins_modify ON public.session_checkins
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY goal_measurements_select ON public.goal_measurements
  FOR SELECT USING (public.can_view_goal(goal_id));

CREATE POLICY goal_measurements_modify ON public.goal_measurements
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = auth.uid())
  );

-- Circles & Members
CREATE POLICY circles_select ON public.circles
  FOR SELECT USING (
    owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_members cm
      WHERE cm.circle_id = id AND cm.user_id = auth.uid() AND cm.membership_status = 'active'
    )
  );

CREATE POLICY circles_modify ON public.circles
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY circle_members_select ON public.circle_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_members cm
      WHERE cm.circle_id = circle_members.circle_id
        AND cm.user_id = auth.uid()
        AND cm.membership_status = 'active'
    )
  );

CREATE POLICY circle_members_modify ON public.circle_members
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circles c WHERE c.id = circle_id AND c.owner_id = auth.uid()
    )
  );

CREATE POLICY circle_invitations_access ON public.circle_invitations
  FOR ALL USING (inviter_id = auth.uid() OR invitee_id = auth.uid());

CREATE POLICY goal_shares_access ON public.goal_shares
  FOR ALL USING (
    recipient_user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = auth.uid())
  );

CREATE POLICY buddy_connections_access ON public.buddy_connections
  FOR ALL USING (
    (user_a_id = auth.uid() OR user_b_id = auth.uid())
    AND NOT public.is_blocked_between(user_a_id, user_b_id)
  );

-- Venues & Discovery Activities (Adult-only, not blocked)
CREATE POLICY venues_select ON public.venues
  FOR SELECT USING (approved_status = TRUE OR public.is_admin_user());

CREATE POLICY activity_offers_select ON public.activity_offers
  FOR SELECT USING (
    organizer_id = auth.uid()
    OR public.is_admin_user()
    OR (
      availability_status = 'available'
      AND NOT public.is_blocked_between(organizer_id, auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.adult_eligibility_status = TRUE AND NOT p.is_suspended
      )
    )
  );

CREATE POLICY activity_offers_modify ON public.activity_offers
  FOR ALL USING (organizer_id = auth.uid() OR public.is_admin_user());

CREATE POLICY match_requests_access ON public.match_requests
  FOR ALL USING (
    requester_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.activity_offers ao
      WHERE ao.id = activity_id AND ao.organizer_id = auth.uid()
    )
  );

CREATE POLICY activity_participants_access ON public.activity_participants
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.activity_offers ao
      WHERE ao.id = activity_id AND ao.organizer_id = auth.uid()
    )
  );

CREATE POLICY activity_messages_access ON public.activity_messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.activity_participants ap
      WHERE ap.activity_id = activity_messages.activity_id
        AND ap.user_id = auth.uid()
        AND ap.participation_status = 'confirmed'
    )
  );

-- Rewards
CREATE POLICY rewards_select ON public.rewards
  FOR SELECT USING (
    creator_id = auth.uid()
    OR beneficiary_id = auth.uid()
    OR (reward_type = 'partner' AND reward_status <> 'disabled')
    OR public.is_admin_user()
  );

CREATE POLICY rewards_modify ON public.rewards
  FOR ALL USING (creator_id = auth.uid() OR beneficiary_id = auth.uid() OR public.is_admin_user());

CREATE POLICY reward_claims_access ON public.reward_claims
  FOR ALL USING (user_id = auth.uid() OR public.is_admin_user());

-- Notifications, Device Tokens, Blocks, Reports, Coach Interactions, Audit
CREATE POLICY notifications_access ON public.notifications
  FOR ALL USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());

CREATE POLICY device_tokens_access ON public.device_tokens
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY user_blocks_access ON public.user_blocks
  FOR ALL USING (blocker_id = auth.uid()) WITH CHECK (blocker_id = auth.uid());

CREATE POLICY user_reports_insert ON public.user_reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid());

CREATE POLICY user_reports_select ON public.user_reports
  FOR SELECT USING (reporter_id = auth.uid() OR public.is_admin_user());

CREATE POLICY user_reports_admin_update ON public.user_reports
  FOR UPDATE USING (public.is_admin_user());

CREATE POLICY coach_interactions_access ON public.coach_interactions
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY audit_events_select ON public.audit_events
  FOR SELECT USING (actor_id = auth.uid() OR public.is_admin_user());
