// ============================================================================
// Authentication, Onboarding & Account Management Service
// ============================================================================

import { analytics } from '@/lib/analytics';
import { devStore, generateId } from '@/services/devStore';
import { isLiveSupabaseConfigured, supabase } from '@/services/supabase';
import { ObstacleType, Profile, UserPreferences } from '@/types/database';

export interface SignInParams {
  email: string;
  password?: string;
  displayName?: string;
  isAdultConfirmed: boolean;
  provider?: 'email' | 'google' | 'apple';
}

export interface OnboardingInput {
  improvementFocus: string[];
  dailyMinutes: number;
  obstacles: ObstacleType[];
  preferredTimes?: string[];
  timezone?: string;
  accountabilityMode?: 'solo' | 'social';
}

function createDefaultPreferences(userId: string): UserPreferences {
  return {
    user_id: userId,
    preferred_times: ['morning', 'evening'],
    notification_settings: {
      habit_reminders: true,
      shared_sessions: true,
      invitations: true,
      buddy_cancellations: true,
      encouragement: true,
      milestones: true,
      weekly_digest: true,
    },
    quiet_hours: {
      enabled: true,
      start: '22:00',
      end: '07:00',
    },
    coaching_preferences: {
      obstacles: [],
      daily_minutes: 20,
      accountability_mode: 'solo',
      improvement_focus: [],
    },
    privacy_defaults: {
      default_goal_visibility: 'private',
      show_city_in_discovery: false,
      show_experience_in_discovery: true,
    },
  };
}

export const authService = {
  async signInOrRegister(params: SignInParams): Promise<Profile> {
    const emailTrimmed = params.email.trim().toLowerCase();
    if (!emailTrimmed || !emailTrimmed.includes('@')) {
      throw new Error('Please enter a valid email address.');
    }
    if (!params.isAdultConfirmed) {
      throw new Error('You must confirm that you are 18 or older to use Growly.');
    }

    if (isLiveSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithOtp({
        email: emailTrimmed,
      });
      if (error) throw new Error(error.message);
      void data;
    }

    // Check if user exists in devStore by email or create one
    let existingProfile: Profile | undefined;
    for (const profile of devStore.state.profiles.values()) {
      if (profile.id === `user-${emailTrimmed}`) {
        existingProfile = profile;
        break;
      }
    }

    if (existingProfile) {
      if (existingProfile.is_suspended) {
        throw new Error('This account has been suspended.');
      }
      devStore.state.currentUserId = existingProfile.id;
      devStore.notify();
      return existingProfile;
    }

    const userId = `user-${emailTrimmed}`;
    const displayName =
      params.displayName?.trim() ||
      emailTrimmed.split('@')[0].replace(/[^a-zA-Z0-9]/g, ' ') ||
      'Member';

    const newProfile: Profile = {
      id: userId,
      display_name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
      avatar_url: null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      locale: 'en',
      onboarding_complete: false,
      adult_eligibility_status: params.isAdultConfirmed,
      discovery_enabled: false,
      is_suspended: false,
      is_admin: emailTrimmed.startsWith('admin@'),
      created_at: new Date().toISOString(),
    };

    devStore.state.profiles.set(userId, newProfile);
    devStore.state.preferences.set(userId, createDefaultPreferences(userId));
    devStore.state.currentUserId = userId;
    analytics.track('registration_completed', { provider: params.provider || 'email' });
    devStore.notify();
    return newProfile;
  },

  getCurrentProfile(): Profile | null {
    const uid = devStore.state.currentUserId;
    if (!uid) return null;
    return devStore.state.profiles.get(uid) || null;
  },

  getUserPreferences(userId?: string): UserPreferences | null {
    const uid = userId || devStore.state.currentUserId;
    if (!uid) return null;
    let prefs = devStore.state.preferences.get(uid);
    if (!prefs) {
      prefs = createDefaultPreferences(uid);
      devStore.state.preferences.set(uid, prefs);
    }
    return prefs;
  },

  async completeOnboarding(input: OnboardingInput): Promise<Profile> {
    const profile = this.getCurrentProfile();
    if (!profile) {
      throw new Error('Not authenticated');
    }

    const updatedProfile: Profile = {
      ...profile,
      onboarding_complete: true,
      timezone: input.timezone || profile.timezone,
    };
    devStore.state.profiles.set(profile.id, updatedProfile);

    const existingPrefs =
      devStore.state.preferences.get(profile.id) || createDefaultPreferences(profile.id);
    devStore.state.preferences.set(profile.id, {
      ...existingPrefs,
      preferred_times: input.preferredTimes || existingPrefs.preferred_times,
      coaching_preferences: {
        obstacles: input.obstacles,
        daily_minutes: input.dailyMinutes,
        accountability_mode: input.accountabilityMode || 'solo',
        improvement_focus: input.improvementFocus,
      },
    });

    analytics.track('onboarding_completed', {
      daily_minutes: input.dailyMinutes,
      accountability_mode: input.accountabilityMode || 'solo',
    });
    devStore.notify();
    return updatedProfile;
  },

  async updateProfile(
    updates: Partial<Pick<Profile, 'display_name' | 'timezone' | 'discovery_enabled'>>
  ): Promise<Profile> {
    const profile = this.getCurrentProfile();
    if (!profile) throw new Error('Not authenticated');

    if (updates.discovery_enabled && !profile.adult_eligibility_status) {
      throw new Error('Public discovery is restricted to confirmed adult accounts.');
    }

    const updated: Profile = {
      ...profile,
      ...updates,
    };
    devStore.state.profiles.set(profile.id, updated);
    devStore.notify();
    return updated;
  },

  async updatePreferences(updates: Partial<UserPreferences>): Promise<UserPreferences> {
    const profile = this.getCurrentProfile();
    if (!profile) throw new Error('Not authenticated');
    const current = this.getUserPreferences(profile.id)!;
    const next: UserPreferences = {
      ...current,
      ...updates,
      user_id: profile.id,
    };
    devStore.state.preferences.set(profile.id, next);
    devStore.notify();
    return next;
  },

  async exportUserData(): Promise<Record<string, unknown>> {
    const profile = this.getCurrentProfile();
    if (!profile) throw new Error('Not authenticated');

    const goals = Array.from(devStore.state.goals.values()).filter(
      (g) => g.user_id === profile.id
    );
    const checkins = Array.from(devStore.state.sessionCheckins.values()).filter(
      (c) => c.user_id === profile.id
    );

    return {
      exportedAt: new Date().toISOString(),
      profile,
      preferences: this.getUserPreferences(profile.id),
      goals,
      checkins,
    };
  },

  async deleteAccount(): Promise<void> {
    const profile = this.getCurrentProfile();
    if (!profile) throw new Error('Not authenticated');
    const uid = profile.id;

    // Cascade delete user data
    devStore.state.profiles.delete(uid);
    devStore.state.preferences.delete(uid);

    for (const [goalId, goal] of devStore.state.goals.entries()) {
      if (goal.user_id === uid) {
        devStore.state.goals.delete(goalId);
      }
    }
    for (const [checkinId, checkin] of devStore.state.sessionCheckins.entries()) {
      if (checkin.user_id === uid) {
        devStore.state.sessionCheckins.delete(checkinId);
      }
    }
    devStore.state.circleMembers = devStore.state.circleMembers.filter(
      (m) => m.user_id !== uid
    );
    devStore.state.currentUserId = null;
    devStore.notify();
  },

  async signOut(): Promise<void> {
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    devStore.state.currentUserId = null;
    devStore.notify();
  },

  seedUserForTesting(params: {
    id: string;
    displayName: string;
    adult?: boolean;
    discoveryEnabled?: boolean;
  }): Profile {
    const profile: Profile = {
      id: params.id,
      display_name: params.displayName,
      avatar_url: null,
      timezone: 'UTC',
      locale: 'en',
      onboarding_complete: true,
      adult_eligibility_status: params.adult ?? true,
      discovery_enabled: params.discoveryEnabled ?? false,
      created_at: new Date().toISOString(),
    };
    devStore.state.profiles.set(profile.id, profile);
    devStore.state.preferences.set(profile.id, createDefaultPreferences(profile.id));
    return profile;
  },
};
void generateId;
