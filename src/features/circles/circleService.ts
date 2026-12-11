// ============================================================================
// Private Circles, Invitations, Per-Goal Sharing & Encouragement Service
// Critical rule: Joining a circle never automatically reveals personal goals.
// Visibility is controlled per goal ('private' | 'friend' | 'circle').
// ============================================================================

import { analytics } from '@/lib/analytics';
import { habitService } from '@/features/habits/habitService';
import { notificationService } from '@/features/notifications/notificationService';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import {
  Circle,
  CircleInvitation,
  CircleMember,
  Goal,
  GoalShare,
  GoalVisibility,
} from '@/types/database';

export interface SharedGoalSummary {
  goalId: string;
  ownerId: string;
  ownerName: string;
  title: string;
  category: Goal['category'];
  weeklyConsistencyPercent: number;
  completedSessions: number;
}

export const circleService = {
  createCircle(name: string, callerUserId?: string): Circle {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      throw new Error('Circle name must be between 2 and 80 characters.');
    }

    const circle: Circle = {
      id: generateId('circle'),
      owner_id: userId,
      name: trimmed,
      created_at: new Date().toISOString(),
    };
    devStore.state.circles.set(circle.id, circle);

    const ownerProfile = devStore.state.profiles.get(userId);
    const ownerMember: CircleMember = {
      circle_id: circle.id,
      user_id: userId,
      display_name: ownerProfile?.display_name || 'Owner',
      avatar_url: ownerProfile?.avatar_url || null,
      role: 'owner',
      membership_status: 'active',
      joined_at: new Date().toISOString(),
    };
    devStore.state.circleMembers.push(ownerMember);
    devStore.notify();
    return circle;
  },

  createInvitation(params: {
    circleId: string;
    inviteeUserId?: string;
    callerUserId?: string;
  }): CircleInvitation {
    const inviterId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!inviterId) throw new Error('Not authenticated');

    const circle = devStore.state.circles.get(params.circleId);
    if (!circle) throw new Error('Circle not found');

    const isMember = devStore.state.circleMembers.some(
      (m) =>
        m.circle_id === params.circleId &&
        m.user_id === inviterId &&
        m.membership_status === 'active'
    );
    if (!isMember) {
      throw new Error('Only active circle members can invite others.');
    }

    // Prevent duplicate pending invitations for the same invitee
    if (params.inviteeUserId) {
      if (devStore.isBlockedBetween(inviterId, params.inviteeUserId)) {
        throw new Error('Cannot invite this user.');
      }
      const existing = Array.from(devStore.state.circleInvitations.values()).find(
        (inv) =>
          inv.circle_id === params.circleId &&
          inv.invitee_id === params.inviteeUserId &&
          inv.status === 'pending'
      );
      if (existing) return existing;
    }

    const invitation: CircleInvitation = {
      id: generateId('invite'),
      circle_id: params.circleId,
      inviter_id: inviterId,
      invitee_id: params.inviteeUserId || null,
      token: `GRW-${Math.random().toString(36).substring(2, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
      status: 'pending',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    devStore.state.circleInvitations.set(invitation.id, invitation);

    if (params.inviteeUserId) {
      notificationService.createNotification({
        recipientId: params.inviteeUserId,
        type: 'buddy_invitation',
        title: 'Circle invitation',
        body: `You were invited to join "${circle.name}".`,
        relatedEntityId: invitation.id,
        deepLink: `/circles/${circle.id}`,
      });
    }

    analytics.track('circle_invitation_sent', { circle_id: params.circleId });
    devStore.notify();
    return invitation;
  },

  acceptInvitationByToken(token: string, callerUserId?: string): CircleMember {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const invitation = Array.from(devStore.state.circleInvitations.values()).find(
      (inv) => inv.token === token.trim()
    );
    if (!invitation) {
      throw new Error('Invalid invitation code or link.');
    }
    if (invitation.status !== 'pending') {
      throw new Error(`This invitation has already been ${invitation.status}.`);
    }
    if (new Date(invitation.expires_at).getTime() < Date.now()) {
      devStore.state.circleInvitations.set(invitation.id, {
        ...invitation,
        status: 'expired',
      });
      throw new Error('This invitation has expired.');
    }
    if (devStore.isBlockedBetween(invitation.inviter_id, userId)) {
      throw new Error('Unable to join this circle.');
    }

    devStore.state.circleInvitations.set(invitation.id, {
      ...invitation,
      invitee_id: userId,
      status: 'accepted',
    });

    const existingMember = devStore.state.circleMembers.find(
      (m) => m.circle_id === invitation.circle_id && m.user_id === userId
    );
    const profile = devStore.state.profiles.get(userId);

    if (existingMember) {
      existingMember.membership_status = 'active';
      devStore.notify();
      return existingMember;
    }

    const member: CircleMember = {
      circle_id: invitation.circle_id,
      user_id: userId,
      display_name: profile?.display_name || 'Member',
      avatar_url: profile?.avatar_url || null,
      role: 'member',
      membership_status: 'active',
      joined_at: new Date().toISOString(),
    };
    devStore.state.circleMembers.push(member);
    analytics.track('circle_invitation_accepted', { circle_id: invitation.circle_id });
    devStore.notify();
    return member;
  },

  /**
   * Configures sharing permissions for a specific goal.
   * Setting visibility to 'private' removes all shares so nobody else can view it.
   */
  setGoalSharing(params: {
    goalId: string;
    visibility: GoalVisibility;
    circleId?: string;
    recipientUserId?: string;
    callerUserId?: string;
  }): Goal {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(params.goalId);
    if (!goal) throw new Error('Goal not found');
    if (userId && goal.user_id !== userId) throw new Error('Unauthorized');

    const updatedGoal: Goal = {
      ...goal,
      visibility: params.visibility,
    };
    devStore.state.goals.set(goal.id, updatedGoal);

    // Clear previous shares for this goal
    devStore.state.goalShares = devStore.state.goalShares.filter(
      (gs) => gs.goal_id !== params.goalId
    );

    if (params.visibility === 'circle' && params.circleId) {
      const share: GoalShare = {
        id: generateId('share'),
        goal_id: goal.id,
        circle_id: params.circleId,
        recipient_user_id: null,
        permitted_visibility: 'summary',
      };
      devStore.state.goalShares.push(share);
    } else if (params.visibility === 'friend' && params.recipientUserId) {
      const share: GoalShare = {
        id: generateId('share'),
        goal_id: goal.id,
        circle_id: null,
        recipient_user_id: params.recipientUserId,
        permitted_visibility: 'summary',
      };
      devStore.state.goalShares.push(share);
    }

    devStore.notify();
    return updatedGoal;
  },

  /**
   * Returns only the goals that members of a circle have explicitly shared with
   * that circle or with the viewer, excluding any blocked users or private goals.
   */
  getVisibleGoalsForViewer(viewerUserId: string, circleId?: string): SharedGoalSummary[] {
    const results: SharedGoalSummary[] = [];

    for (const goal of devStore.state.goals.values()) {
      if (goal.status === 'archived') continue;
      if (devStore.isBlockedBetween(goal.user_id, viewerUserId)) continue;

      if (goal.user_id !== viewerUserId) {
        if (goal.visibility === 'private') continue;

        const isPermitted = devStore.state.goalShares.some((gs) => {
          if (gs.goal_id !== goal.id) return false;
          if (gs.recipient_user_id === viewerUserId) return true;
          if (gs.circle_id) {
            if (circleId && gs.circle_id !== circleId) return false;
            return devStore.state.circleMembers.some(
              (cm) =>
                cm.circle_id === gs.circle_id &&
                cm.user_id === viewerUserId &&
                cm.membership_status === 'active'
            );
          }
          return false;
        });

        if (!isPermitted) continue;
      } else if (circleId) {
        const sharedToThisCircle = devStore.state.goalShares.some(
          (gs) => gs.goal_id === goal.id && gs.circle_id === circleId
        );
        if (!sharedToThisCircle) continue;
      }

      const ownerProfile = devStore.state.profiles.get(goal.user_id);
      const progress = habitService.calculateGoalProgress(goal.id);
      results.push({
        goalId: goal.id,
        ownerId: goal.user_id,
        ownerName: ownerProfile?.display_name || 'Member',
        title: goal.title,
        category: goal.category,
        weeklyConsistencyPercent: progress.weeklyConsistencyPercent,
        completedSessions: progress.completedSessions + progress.partialSessions,
      });
    }

    return results;
  },

  sendEncouragement(params: {
    recipientUserId: string;
    presetMessage: '❤️ Cheering for you!' | '👏 Great consistency!' | '💪 You got this today!';
    goalId?: string;
    callerUserId?: string;
  }): void {
    const senderId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!senderId) throw new Error('Not authenticated');
    if (devStore.isBlockedBetween(senderId, params.recipientUserId)) {
      throw new Error('Cannot send encouragement to this user.');
    }

    const senderProfile = devStore.state.profiles.get(senderId);
    notificationService.createNotification({
      recipientId: params.recipientUserId,
      type: 'supportive_message',
      title: `${senderProfile?.display_name || 'A friend'} sent encouragement`,
      body: params.presetMessage,
      relatedEntityId: params.goalId || null,
      deepLink: '/(tabs)/circle',
    });

    analytics.track('encouragement_sent', { preset: params.presetMessage });
  },

  leaveCircle(circleId: string, callerUserId?: string): void {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');
    const member = devStore.state.circleMembers.find(
      (m) => m.circle_id === circleId && m.user_id === userId
    );
    if (member) {
      member.membership_status = 'left';
    }
    // Remove goal shares to this circle by this user
    devStore.state.goalShares = devStore.state.goalShares.filter((gs) => {
      const g = devStore.state.goals.get(gs.goal_id);
      return !(gs.circle_id === circleId && g?.user_id === userId);
    });
    devStore.notify();
  },

  removeMember(params: {
    circleId: string;
    targetUserId: string;
    callerUserId?: string;
  }): void {
    const actorId = params.callerUserId || authService.getCurrentProfile()?.id;
    const circle = devStore.state.circles.get(params.circleId);
    if (!circle || circle.owner_id !== actorId) {
      throw new Error('Only the circle owner can remove members.');
    }
    const member = devStore.state.circleMembers.find(
      (m) => m.circle_id === params.circleId && m.user_id === params.targetUserId
    );
    if (member) {
      member.membership_status = 'removed';
    }
    devStore.notify();
  },

  getUserCircles(callerUserId?: string): Circle[] {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) return [];
    const circleIds = new Set(
      devStore.state.circleMembers
        .filter((m) => m.user_id === userId && m.membership_status === 'active')
        .map((m) => m.circle_id)
    );
    return Array.from(devStore.state.circles.values()).filter((c) => circleIds.has(c.id));
  },

  getCircleMembers(circleId: string, viewerUserId?: string): CircleMember[] {
    const uid = viewerUserId || authService.getCurrentProfile()?.id;
    return devStore.state.circleMembers.filter(
      (m) =>
        m.circle_id === circleId &&
        m.membership_status === 'active' &&
        (!uid || !devStore.isBlockedBetween(uid, m.user_id))
    );
  },
};
