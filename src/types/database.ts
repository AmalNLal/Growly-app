// ============================================================================
// Shared Database & Domain TypeScript Types
// Matches all 24 PostgreSQL entities in supabase/migrations/
// ============================================================================

export type GoalCategory =
  | 'read'
  | 'learn'
  | 'exercise'
  | 'swim'
  | 'run'
  | 'cook'
  | 'study'
  | 'coding'
  | 'language'
  | 'other';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export type GoalStatus = 'draft' | 'active' | 'paused' | 'completed' | 'archived';

export type GoalVisibility = 'private' | 'friend' | 'circle';

export type SessionStatus =
  | 'upcoming'
  | 'completed'
  | 'partially_completed'
  | 'missed'
  | 'skipped'
  | 'rescheduled'
  | 'cancelled';

export type CompletionType = 'completed' | 'partially_completed' | 'missed' | 'skipped';

export type MeasurementType =
  | 'minutes'
  | 'pages'
  | 'words'
  | 'recipes'
  | 'distance_km'
  | 'laps'
  | 'sessions'
  | 'custom';

export type ObstacleType =
  | 'forget'
  | 'busy'
  | 'lose_motivation'
  | 'no_results'
  | 'partner_cancels'
  | 'dont_know_where_to_start';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  timezone: string;
  locale: string;
  onboarding_complete: boolean;
  adult_eligibility_status: boolean;
  discovery_enabled: boolean;
  is_suspended?: boolean;
  is_admin?: boolean;
  created_at: string;
}

export interface UserPreferences {
  user_id: string;
  preferred_times: string[];
  notification_settings: {
    habit_reminders: boolean;
    shared_sessions: boolean;
    invitations: boolean;
    buddy_cancellations: boolean;
    encouragement: boolean;
    milestones: boolean;
    weekly_digest: boolean;
  };
  quiet_hours: {
    enabled: boolean;
    start: string;
    end: string;
  };
  coaching_preferences: {
    obstacles: ObstacleType[];
    daily_minutes: number;
    accountability_mode: 'solo' | 'social';
    improvement_focus?: string[];
  };
  privacy_defaults: {
    default_goal_visibility: GoalVisibility;
    show_city_in_discovery: boolean;
    show_experience_in_discovery: boolean;
  };
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  category: GoalCategory;
  description: string | null;
  source_inspiration_url?: string | null;
  experience_level: ExperienceLevel;
  target_date: string | null;
  target_metric: MeasurementType;
  target_value: number;
  status: GoalStatus;
  visibility: GoalVisibility;
  created_at: string;
}

export interface WeeklyMilestone {
  week: number;
  title: string;
  targetSessions: number;
  completed?: boolean;
}

export interface PlannedDailyAction {
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  title: string;
  durationMinutes: number;
  measurementType: MeasurementType;
  targetAmount?: number;
}

export interface GoalPlan {
  id: string;
  goal_id: string;
  version: number;
  schedule_configuration: {
    weeklyFrequency: number;
    daysOfWeek: number[];
    reminderTime: string;
    dailyActions: PlannedDailyAction[];
    difficulty: 'gentle' | 'balanced' | 'ambitious';
  };
  fallback_configuration: {
    title: string;
    durationMinutes: number;
    description: string;
  };
  weekly_milestones: WeeklyMilestone[];
  created_at: string;
  approved_at: string | null;
}

export interface HabitTask {
  id: string;
  goal_id: string;
  plan_id: string;
  title: string;
  activity_type: 'standard' | 'fallback' | 'milestone';
  estimated_duration: number;
  measurement_type: MeasurementType;
  fallback_task_id: string | null;
  days_of_week: number[];
  reminder_time: string;
}

export interface HabitSession {
  id: string;
  goal_id: string;
  task_id: string;
  scheduled_start: string;
  scheduled_end: string;
  timezone: string;
  status: SessionStatus;
  rescheduled_from_id: string | null;
  partner_user_id?: string | null;
}

export interface SessionCheckin {
  id: string;
  session_id: string;
  user_id: string;
  completion_type: CompletionType;
  duration_completed: number;
  notes: string | null;
  completed_at: string;
}

export interface GoalMeasurement {
  id: string;
  goal_id: string;
  metric_type: MeasurementType;
  numeric_value: number;
  unit: string;
  recorded_at: string;
}

export interface Circle {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
}

export interface CircleMember {
  circle_id: string;
  user_id: string;
  display_name?: string;
  avatar_url?: string | null;
  active_goal_summary?: string;
  weekly_completion_rate?: number;
  role: 'owner' | 'admin' | 'member';
  membership_status: 'active' | 'left' | 'removed';
  joined_at: string;
}

export interface CircleInvitation {
  id: string;
  circle_id: string;
  inviter_id: string;
  invitee_id: string | null;
  token: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  expires_at: string;
}

export interface GoalShare {
  id: string;
  goal_id: string;
  circle_id: string | null;
  recipient_user_id: string | null;
  permitted_visibility: 'summary' | 'detailed';
}

export interface Venue {
  id: string;
  name: string;
  category: GoalCategory;
  city: string;
  approximate_area: string;
  approved_status: boolean;
}

export interface ActivityOffer {
  id: string;
  organizer_id: string;
  organizer_name: string;
  organizer_avatar?: string | null;
  category: GoalCategory;
  activity_title: string;
  mode: 'online' | 'in_person';
  venue_id: string | null;
  venue_name?: string;
  approximate_area?: string;
  external_meeting_url?: string | null;
  experience_level: ExperienceLevel | 'any';
  scheduled_start: string;
  scheduled_end: string;
  capacity: number;
  participant_count: number;
  availability_status: 'available' | 'full' | 'cancelled' | 'completed' | 'removed_by_admin';
}

export type MatchState =
  | 'available'
  | 'requested'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'completed';

export interface MatchRequest {
  id: string;
  activity_id: string;
  requester_id: string;
  request_status: MatchState;
  created_at: string;
}

export type RewardType = 'personal' | 'friends_family' | 'partner';
export type RewardStatus = 'locked' | 'unlocked' | 'fulfilled' | 'disabled';

export interface Reward {
  id: string;
  goal_id: string | null;
  creator_id: string;
  creator_name?: string;
  beneficiary_id: string;
  reward_type: RewardType;
  title: string;
  description?: string;
  milestone_rule: {
    required_sessions: number;
  };
  reward_status: RewardStatus;
  unlocked_at?: string | null;
  fulfilled_at?: string | null;
  created_at: string;
}

export type NotificationType =
  | 'habit_reminder'
  | 'buddy_invitation'
  | 'activity_request'
  | 'activity_cancellation'
  | 'supportive_message'
  | 'milestone_reached'
  | 'reward_unlocked'
  | 'weekly_progress_summary';

export interface AppNotification {
  id: string;
  recipient_id: string;
  notification_type: NotificationType;
  title: string;
  body: string;
  related_entity_id: string | null;
  deep_link?: string;
  read_at: string | null;
  created_at: string;
}

export interface UserBlock {
  blocker_id: string;
  blocked_user_id: string;
  blocked_display_name?: string;
  created_at: string;
}

export interface UserReport {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  activity_id: string | null;
  reason: 'harassment' | 'spam' | 'impersonation' | 'unsafe_behavior' | 'other';
  details?: string;
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  created_at: string;
}

export interface CoachProposal {
  id: string;
  goalId: string;
  summary: string;
  proposedDurationMinutes?: number;
  proposedDaysOfWeek?: number[];
  fallbackTaskTitle?: string;
  status: 'pending_approval' | 'approved' | 'dismissed';
}
