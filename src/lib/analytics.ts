// ============================================================================
// Privacy-Safe Product Analytics & Measurement
// Tracks key product metrics (especially Recovery Rate) without sending
// sensitive goal descriptions, private messages, or health numbers.
// ============================================================================

export type AnalyticsEventName =
  | 'registration_completed'
  | 'onboarding_completed'
  | 'goal_created'
  | 'plan_approved'
  | 'first_habit_completed'
  | 'habit_checkin_recorded'
  | 'session_missed'
  | 'recovery_mode_completed'
  | 'circle_invitation_sent'
  | 'circle_invitation_accepted'
  | 'encouragement_sent'
  | 'match_requested'
  | 'match_accepted'
  | 'backup_buddy_recovered'
  | 'milestone_completed'
  | 'reward_unlocked'
  | 'reward_fulfilled'
  | 'ai_call_completed';

export interface AnalyticsEventRecord {
  event: AnalyticsEventName;
  timestamp: string;
  properties: Record<string, string | number | boolean>;
}

const FORBIDDEN_PII_KEYS = [
  'description',
  'notes',
  'body',
  'message',
  'email',
  'weight',
  'source_inspiration_url',
];

class AnalyticsTracker {
  private events: AnalyticsEventRecord[] = [];

  track(
    event: AnalyticsEventName,
    properties: Record<string, string | number | boolean> = {}
  ): void {
    const sanitized: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(properties)) {
      if (!FORBIDDEN_PII_KEYS.includes(key.toLowerCase())) {
        sanitized[key] = value;
      }
    }

    this.events.push({
      event,
      timestamp: new Date().toISOString(),
      properties: sanitized,
    });
  }

  getEvents(): AnalyticsEventRecord[] {
    return [...this.events];
  }

  clear(): void {
    this.events = [];
  }
}

export const analytics = new AnalyticsTracker();
