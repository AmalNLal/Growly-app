// ============================================================================
// Milestone-Based Rewards Service (Screen 15 & Flow F)
// Supports:
// 1. Personal Rewards
// 2. Friends & Family Rewards
// 3. Partner Rewards (disabled until FEATURE_FLAGS.enableSponsoredRewards is true)
// Critical rule: Reaching a milestone unlocks the reward ('unlocked'), NEVER
// automatically marking it as paid or 'fulfilled' until explicitly confirmed.
// ============================================================================

import { analytics } from '@/lib/analytics';
import { FEATURE_FLAGS } from '@/lib/featureFlags';
import { notificationService } from '@/features/notifications/notificationService';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import { Reward, RewardType } from '@/types/database';

export const rewardService = {
  createReward(params: {
    goalId: string;
    beneficiaryId?: string;
    rewardType: RewardType;
    title: string;
    description?: string;
    requiredSessions: number;
    callerUserId?: string;
  }): Reward {
    const creatorId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!creatorId) throw new Error('Not authenticated');

    if (params.rewardType === 'partner' && !FEATURE_FLAGS.enableSponsoredRewards) {
      throw new Error('Sponsored partner rewards are disabled until verified partnerships are active.');
    }

    const goal = devStore.state.goals.get(params.goalId);
    if (!goal) throw new Error('Goal not found');

    const creatorProfile = devStore.state.profiles.get(creatorId);
    const reward: Reward = {
      id: generateId('reward'),
      goal_id: params.goalId,
      creator_id: creatorId,
      creator_name: creatorProfile?.display_name || 'Supporter',
      beneficiary_id: params.beneficiaryId || goal.user_id,
      reward_type: params.rewardType,
      title: params.title.trim(),
      description: params.description?.trim(),
      milestone_rule: {
        required_sessions: Math.max(1, params.requiredSessions),
      },
      reward_status: 'locked',
      unlocked_at: null,
      fulfilled_at: null,
      created_at: new Date().toISOString(),
    };

    devStore.state.rewards.set(reward.id, reward);
    devStore.notify();
    return reward;
  },

  /**
   * Evaluates all locked rewards tied to a goal when a session is completed.
   * Transitions eligible rewards from 'locked' -> 'unlocked' (never 'fulfilled').
   */
  evaluateGoalRewards(goalId: string, beneficiaryUserId: string): Reward[] {
    const completedSessionsCount = Array.from(devStore.state.habitSessions.values()).filter(
      (s) =>
        s.goal_id === goalId &&
        (s.status === 'completed' || s.status === 'partially_completed')
    ).length;

    const newlyUnlocked: Reward[] = [];

    for (const [rewardId, reward] of devStore.state.rewards.entries()) {
      if (reward.goal_id !== goalId) continue;
      if (reward.reward_status !== 'locked') continue;

      if (completedSessionsCount >= reward.milestone_rule.required_sessions) {
        const unlocked: Reward = {
          ...reward,
          reward_status: 'unlocked',
          unlocked_at: new Date().toISOString(),
          fulfilled_at: null,
        };
        devStore.state.rewards.set(rewardId, unlocked);
        newlyUnlocked.push(unlocked);

        // Notify beneficiary
        notificationService.createNotification({
          recipientId: beneficiaryUserId,
          type: 'reward_unlocked',
          title: 'Milestone reward unlocked! 🎉',
          body: `You reached ${reward.milestone_rule.required_sessions} sessions and unlocked: "${reward.title}".`,
          relatedEntityId: reward.id,
          deepLink: '/rewards',
        });

        // If Friends & Family reward, also notify the supporter who promised it
        if (reward.creator_id !== beneficiaryUserId) {
          notificationService.createNotification({
            recipientId: reward.creator_id,
            type: 'milestone_reached',
            title: 'Your promised reward was unlocked!',
            body: `Milestone reached for "${reward.title}". Mark it fulfilled once delivered.`,
            relatedEntityId: reward.id,
            deepLink: '/rewards',
          });
        }

        analytics.track('reward_unlocked', { reward_type: reward.reward_type });
      }
    }

    if (newlyUnlocked.length > 0) {
      devStore.notify();
    }
    return newlyUnlocked;
  },

  /**
   * Explicitly records fulfillment of an unlocked reward by the user or supporter.
   */
  markRewardFulfilled(rewardId: string, callerUserId?: string): Reward {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    const reward = devStore.state.rewards.get(rewardId);
    if (!reward) throw new Error('Reward not found');

    if (userId && reward.creator_id !== userId && reward.beneficiary_id !== userId) {
      throw new Error('Only the reward creator or beneficiary can mark it fulfilled.');
    }
    if (reward.reward_status !== 'unlocked') {
      throw new Error('Reward must be unlocked before it can be marked as fulfilled.');
    }

    const fulfilled: Reward = {
      ...reward,
      reward_status: 'fulfilled',
      fulfilled_at: new Date().toISOString(),
    };
    devStore.state.rewards.set(rewardId, fulfilled);
    analytics.track('reward_fulfilled', { reward_type: reward.reward_type });
    devStore.notify();
    return fulfilled;
  },

  getUserRewards(userId?: string): Reward[] {
    const uid = userId || authService.getCurrentProfile()?.id;
    if (!uid) return [];
    return Array.from(devStore.state.rewards.values()).filter(
      (r) =>
        (r.beneficiary_id === uid || r.creator_id === uid) &&
        r.reward_status !== 'disabled'
    );
  },
};
