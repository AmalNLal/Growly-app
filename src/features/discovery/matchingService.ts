// ============================================================================
// Activity Discovery, Deterministic Matching & Backup Buddy Service
// (Screens 11, 12, 13 & Flow E)
// ============================================================================

import { analytics } from '@/lib/analytics';
import { notificationService } from '@/features/notifications/notificationService';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import {
  ActivityOffer,
  ExperienceLevel,
  GoalCategory,
  MatchRequest,
} from '@/types/database';

export interface DiscoverySearchFilters {
  category: GoalCategory;
  mode?: 'online' | 'in_person';
  preferredTimeWindowStart?: string; // ISO timestamp
  venueId?: string;
  approximateArea?: string;
  experienceLevel?: ExperienceLevel | 'any';
}

export interface RankedMatchResult {
  offer: ActivityOffer;
  score: number;
  compatibilityReasons: string[];
}

export interface SearchMatchesResponse {
  matches: RankedMatchResult[];
  emptyStateAlternatives: Array<{
    type: 'solo_version' | 'reschedule' | 'create_activity_offer';
    title: string;
    description: string;
  }>;
}

export interface BackupBuddyRecoveryOptions {
  cancelledActivityId: string;
  alternativeBuddyMatches: RankedMatchResult[];
  groupActivities: ActivityOffer[];
  soloAlternative: {
    title: string;
    durationMinutes: number;
  };
  canReschedule: boolean;
}

export const matchingService = {
  createActivityOffer(params: {
    category: GoalCategory;
    activityTitle: string;
    mode: 'online' | 'in_person';
    venueId?: string;
    externalMeetingUrl?: string;
    experienceLevel?: ExperienceLevel | 'any';
    scheduledStart: string;
    scheduledEnd: string;
    capacity?: number;
    callerUserId?: string;
  }): ActivityOffer {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const profile = devStore.state.profiles.get(userId);
    if (!profile?.adult_eligibility_status) {
      throw new Error('Public activity discovery is restricted to adults (18+).');
    }
    if (!profile.discovery_enabled) {
      throw new Error('Enable public discovery in Safety & Privacy settings before posting an activity.');
    }

    const venue = params.venueId ? devStore.state.venues.get(params.venueId) : undefined;
    const offer: ActivityOffer = {
      id: generateId('activity'),
      organizer_id: userId,
      organizer_name: profile.display_name,
      organizer_avatar: profile.avatar_url,
      category: params.category,
      activity_title: params.activityTitle.trim(),
      mode: params.mode,
      venue_id: venue?.id || null,
      venue_name: venue?.name,
      approximate_area: venue?.approximate_area,
      external_meeting_url: params.externalMeetingUrl || null,
      experience_level: params.experienceLevel || 'any',
      scheduled_start: params.scheduledStart,
      scheduled_end: params.scheduledEnd,
      capacity: Math.min(Math.max(params.capacity || 2, 2), 20),
      participant_count: 1,
      availability_status: 'available',
    };

    devStore.state.activityOffers.set(offer.id, offer);
    devStore.notify();
    return offer;
  },

  /**
   * Deterministic matching function (Section 10):
   * Eligibility:
   * - Both users are adults
   * - Both consented to discovery
   * - Neither blocked the other
   * - Neither is suspended
   * - Activity has available capacity
   * Ranking priority:
   * 1. Time compatibility
   * 2. Same activity
   * 3. Same approved venue or suitable area (for in-person)
   * 4. Experience compatibility
   * 5. Additional preferences (online/in-person mode)
   * Never matches based only on proximity.
   */
  findMatches(
    filters: DiscoverySearchFilters,
    callerUserId?: string
  ): SearchMatchesResponse {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const callerProfile = devStore.state.profiles.get(userId);
    if (!callerProfile?.adult_eligibility_status) {
      throw new Error('Stranger matching is restricted to confirmed adult users.');
    }

    const ranked: RankedMatchResult[] = [];

    for (const offer of devStore.state.activityOffers.values()) {
      if (offer.organizer_id === userId) continue;
      if (offer.availability_status !== 'available') continue;
      if (offer.participant_count >= offer.capacity) continue;

      const organizer = devStore.state.profiles.get(offer.organizer_id);
      if (!organizer) continue;
      if (!organizer.adult_eligibility_status || !organizer.discovery_enabled) continue;
      if (organizer.is_suspended) continue;
      if (devStore.isBlockedBetween(userId, offer.organizer_id)) continue;

      // Must match activity category (never match based only on proximity)
      if (offer.category !== filters.category) continue;

      if (filters.mode && offer.mode !== filters.mode) continue;

      let score = 0;
      const reasons: string[] = [];

      // Priority 1: Time compatibility (+40 pts)
      if (filters.preferredTimeWindowStart) {
        const targetMs = new Date(filters.preferredTimeWindowStart).getTime();
        const offerMs = new Date(offer.scheduled_start).getTime();
        const diffHours = Math.abs(targetMs - offerMs) / (1000 * 60 * 60);
        if (diffHours <= 2) {
          score += 40;
          reasons.push('Compatible time window');
        } else if (diffHours <= 12) {
          score += 20;
          reasons.push('Same day availability');
        }
      } else {
        score += 30;
        reasons.push('Upcoming available slot');
      }

      // Priority 2: Same activity category (+30 pts)
      score += 30;
      reasons.push(`Same activity (${offer.category})`);

      // Priority 3: Approved venue or approximate area (+15 pts)
      if (offer.mode === 'in_person') {
        if (filters.venueId && offer.venue_id === filters.venueId) {
          score += 15;
          reasons.push(`Same venue (${offer.venue_name || 'Approved venue'})`);
        } else if (
          filters.approximateArea &&
          offer.approximate_area?.toLowerCase() === filters.approximateArea.toLowerCase()
        ) {
          score += 10;
          reasons.push(`Same area (${offer.approximate_area})`);
        }
      } else {
        score += 15;
        reasons.push('Online session');
      }

      // Priority 4: Experience level compatibility (+10 pts)
      if (
        !filters.experienceLevel ||
        filters.experienceLevel === 'any' ||
        offer.experience_level === 'any' ||
        offer.experience_level === filters.experienceLevel
      ) {
        score += 10;
        reasons.push(`Compatible level (${offer.experience_level})`);
      }

      ranked.push({
        offer,
        score,
        compatibilityReasons: reasons,
      });
    }

    ranked.sort((a, b) => b.score - a.score);

    const emptyStateAlternatives =
      ranked.length === 0
        ? [
            {
              type: 'solo_version' as const,
              title: `Do a 15-minute solo ${filters.category} session`,
              description: 'Keep your momentum going today without waiting for a partner.',
            },
            {
              type: 'reschedule' as const,
              title: 'Reschedule to another day',
              description: 'Move this session to an evening or weekend slot.',
            },
            {
              type: 'create_activity_offer' as const,
              title: 'Post an open activity slot',
              description: 'Let other opted-in members request to join your time window.',
            },
          ]
        : [];

    return {
      matches: ranked,
      emptyStateAlternatives,
    };
  },

  /**
   * Sends a match request. Mutual agreement is required before confirming a shared activity.
   */
  requestToJoinActivity(activityId: string, callerUserId?: string): MatchRequest {
    const requesterId = callerUserId || authService.getCurrentProfile()?.id;
    if (!requesterId) throw new Error('Not authenticated');

    const offer = devStore.state.activityOffers.get(activityId);
    if (!offer || offer.availability_status !== 'available') {
      throw new Error('Activity is no longer available.');
    }
    if (devStore.isBlockedBetween(requesterId, offer.organizer_id)) {
      throw new Error('Cannot request to join this activity.');
    }

    // Prevent duplicate requests
    const existing = Array.from(devStore.state.matchRequests.values()).find(
      (r) => r.activity_id === activityId && r.requester_id === requesterId
    );
    if (existing) return existing;

    const req: MatchRequest = {
      id: generateId('matchreq'),
      activity_id: activityId,
      requester_id: requesterId,
      request_status: 'requested',
      created_at: new Date().toISOString(),
    };
    devStore.state.matchRequests.set(req.id, req);

    notificationService.createNotification({
      recipientId: offer.organizer_id,
      type: 'activity_request',
      title: 'New activity partner request',
      body: `Someone requested to join "${offer.activity_title}".`,
      relatedEntityId: offer.id,
      deepLink: `/activities/${offer.id}`,
    });

    analytics.track('match_requested', { category: offer.category });
    devStore.notify();
    return req;
  },

  respondToMatchRequest(params: {
    requestId: string;
    decision: 'accepted' | 'declined';
    callerUserId?: string;
  }): MatchRequest {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const req = devStore.state.matchRequests.get(params.requestId);
    if (!req) throw new Error('Match request not found');

    const offer = devStore.state.activityOffers.get(req.activity_id);
    if (!offer || (userId && offer.organizer_id !== userId)) {
      throw new Error('Only the activity organizer can accept or decline requests.');
    }

    const updatedReq: MatchRequest = {
      ...req,
      request_status: params.decision,
    };
    devStore.state.matchRequests.set(req.id, updatedReq);

    if (params.decision === 'accepted') {
      const nextCount = offer.participant_count + 1;
      devStore.state.activityOffers.set(offer.id, {
        ...offer,
        participant_count: nextCount,
        availability_status: nextCount >= offer.capacity ? 'full' : 'available',
      });
      analytics.track('match_accepted', { category: offer.category });
    }

    devStore.notify();
    return updatedReq;
  },

  /**
   * Flow E — Backup Buddy when a partner cancels a planned activity.
   * Never cancels the user's own goal! Immediately offers:
   * 1) Another available opted-in buddy
   * 2) Suitable group activities
   * 3) Solo alternative
   * 4) Rescheduling
   * Never automatically messages strangers without consent.
   */
  handlePartnerCancellation(params: {
    activityId: string;
    cancelledByUserId: string;
    affectedUserId: string;
  }): BackupBuddyRecoveryOptions {
    const offer = devStore.state.activityOffers.get(params.activityId);
    if (!offer) throw new Error('Activity not found');

    devStore.state.activityOffers.set(offer.id, {
      ...offer,
      availability_status: 'cancelled',
    });

    notificationService.createNotification({
      recipientId: params.affectedUserId,
      type: 'activity_cancellation',
      title: 'Your activity partner had to cancel',
      body: `"${offer.activity_title}" was cancelled, but your goal is still on track. Choose a backup buddy or solo version.`,
      relatedEntityId: offer.id,
      deepLink: `/activities/${offer.id}`,
    });

    // Find compatible opted-in alternatives without messaging anyone automatically
    const searchResults = this.findMatches(
      {
        category: offer.category,
        preferredTimeWindowStart: offer.scheduled_start,
      },
      params.affectedUserId
    );

    const groupActivities = searchResults.matches
      .filter((m) => m.offer.capacity > 2)
      .map((m) => m.offer);

    devStore.notify();
    return {
      cancelledActivityId: offer.id,
      alternativeBuddyMatches: searchResults.matches,
      groupActivities,
      soloAlternative: {
        title: `Complete 15-minute solo ${offer.category} session`,
        durationMinutes: 15,
      },
      canReschedule: true,
    };
  },
};
