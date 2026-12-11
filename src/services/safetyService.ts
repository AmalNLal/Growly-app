// ============================================================================
// Safety, Privacy, Blocking & Reporting Service (Screen 18 & RLS Enforcement)
// ============================================================================

import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import { UserBlock, UserReport } from '@/types/database';

export const safetyService = {
  blockUser(blockedUserId: string, callerUserId?: string): UserBlock {
    const blockerId = callerUserId || authService.getCurrentProfile()?.id;
    if (!blockerId) throw new Error('Not authenticated');
    if (blockerId === blockedUserId) {
      throw new Error('You cannot block yourself.');
    }

    const existing = devStore.state.userBlocks.find(
      (b) => b.blocker_id === blockerId && b.blocked_user_id === blockedUserId
    );
    if (existing) return existing;

    const blockedProfile = devStore.state.profiles.get(blockedUserId);
    const block: UserBlock = {
      blocker_id: blockerId,
      blocked_user_id: blockedUserId,
      blocked_display_name: blockedProfile?.display_name || 'Blocked User',
      created_at: new Date().toISOString(),
    };
    devStore.state.userBlocks.push(block);

    // Also cancel any pending match requests between the two users
    for (const [reqId, req] of devStore.state.matchRequests.entries()) {
      const offer = devStore.state.activityOffers.get(req.activity_id);
      const isPair =
        (req.requester_id === blockerId && offer?.organizer_id === blockedUserId) ||
        (req.requester_id === blockedUserId && offer?.organizer_id === blockerId);
      if (isPair && req.request_status === 'requested') {
        devStore.state.matchRequests.set(reqId, {
          ...req,
          request_status: 'cancelled',
        });
      }
    }

    devStore.notify();
    return block;
  },

  unblockUser(blockedUserId: string, callerUserId?: string): void {
    const blockerId = callerUserId || authService.getCurrentProfile()?.id;
    if (!blockerId) throw new Error('Not authenticated');
    devStore.state.userBlocks = devStore.state.userBlocks.filter(
      (b) => !(b.blocker_id === blockerId && b.blocked_user_id === blockedUserId)
    );
    devStore.notify();
  },

  getBlockedUsers(callerUserId?: string): UserBlock[] {
    const blockerId = callerUserId || authService.getCurrentProfile()?.id;
    if (!blockerId) return [];
    return devStore.state.userBlocks.filter((b) => b.blocker_id === blockerId);
  },

  reportUserOrActivity(params: {
    reportedUserId?: string;
    activityId?: string;
    reason: UserReport['reason'];
    details?: string;
    callerUserId?: string;
  }): UserReport {
    const reporterId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!reporterId) throw new Error('Not authenticated');
    if (!params.reportedUserId && !params.activityId) {
      throw new Error('Specify a user or activity to report.');
    }

    const report: UserReport = {
      id: generateId('report'),
      reporter_id: reporterId,
      reported_user_id: params.reportedUserId || null,
      activity_id: params.activityId || null,
      reason: params.reason,
      details: params.details?.trim() || undefined,
      status: 'open',
      created_at: new Date().toISOString(),
    };
    devStore.state.userReports.set(report.id, report);
    devStore.notify();
    return report;
  },
};
