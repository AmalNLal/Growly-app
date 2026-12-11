// ============================================================================
// AI Coach, Adaptive Planning & Recovery Mode Service (Screen 8 & Flow C)
// Critical rule: The AI Coach never silently modifies the user's calendar or
// plan. All schedule/difficulty changes are created as proposals and applied
// ONLY after the user explicitly approves them.
// ============================================================================

import { analytics } from '@/lib/analytics';
import { goalService } from '@/features/goals/goalService';
import { habitService } from '@/features/habits/habitService';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import { CoachProposal, HabitSession, SessionCheckin } from '@/types/database';

export interface CoachReply {
  message: string;
  quickActions: Array<{
    id: string;
    label: string;
    actionType: 'do_fallback' | 'reschedule_tomorrow' | 'approve_proposal' | 'keep_current';
    proposalId?: string;
    sessionId?: string;
  }>;
  proposal?: CoachProposal;
}

export const coachService = {
  /**
   * Handles conversational prompts in the AI Coach screen using real backend
   * goal, schedule, and check-in data.
   */
  handleUserMessage(params: {
    goalId: string;
    userMessage: string;
    sessionId?: string;
    callerUserId?: string;
  }): CoachReply {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const details = goalService.getGoalDetails(params.goalId, userId);
    if (!details) throw new Error('Goal not found');

    const { goal, plan, tasks } = details;
    const fallbackMinutes = plan?.fallback_configuration.durationMinutes || 5;
    const fallbackTitle =
      plan?.fallback_configuration.title || `5-minute version of ${goal.title}`;
    const lower = params.userMessage.toLowerCase();

    if (lower.includes('busy') || lower.includes('tired') || lower.includes('no time')) {
      return {
        message: `Would you like to do the ${fallbackMinutes}-minute version ("${fallbackTitle}") or reschedule for tomorrow?`,
        quickActions: [
          {
            id: 'qa-fallback',
            label: `Do ${fallbackMinutes}-min version`,
            actionType: 'do_fallback',
            sessionId: params.sessionId,
          },
          {
            id: 'qa-resched',
            label: 'Reschedule to tomorrow',
            actionType: 'reschedule_tomorrow',
            sessionId: params.sessionId,
          },
        ],
      };
    }

    if (lower.includes('miss') || lower.includes('hard') || lower.includes('easier') || lower.includes('adjust')) {
      const currentDuration = tasks.find((t) => t.activity_type === 'standard')?.estimated_duration || 20;
      const lighterDuration = Math.max(10, Math.round(currentDuration * 0.65));
      const currentDays = plan?.schedule_configuration.daysOfWeek || [1, 3, 5];

      const proposal: CoachProposal = {
        id: generateId('proposal'),
        goalId: goal.id,
        summary: `Adjust "${goal.title}" from ${currentDuration} min to ${lighterDuration} min per session so it is easier to sustain.`,
        proposedDurationMinutes: lighterDuration,
        proposedDaysOfWeek: currentDays,
        fallbackTaskTitle: fallbackTitle,
        status: 'pending_approval',
      };
      devStore.state.coachProposals.set(proposal.id, proposal);
      devStore.notify();

      return {
        message: `I noticed things have been busy. I can adjust "${goal.title}" to ${lighterDuration} minutes per session. Would you like me to apply this change?`,
        proposal,
        quickActions: [
          {
            id: 'qa-approve',
            label: `Approve ${lighterDuration}-min plan`,
            actionType: 'approve_proposal',
            proposalId: proposal.id,
          },
          {
            id: 'qa-keep',
            label: 'Keep current schedule',
            actionType: 'keep_current',
          },
        ],
      };
    }

    const progress = habitService.calculateGoalProgress(goal.id);
    return {
      message: `You've completed ${progress.completedSessions} full sessions and ${progress.partialSessions} quick sessions on "${goal.title}" (${progress.weeklyConsistencyPercent}% weekly consistency). How can we make today's step easier?`,
      quickActions: [
        {
          id: 'qa-fallback-default',
          label: `Do ${fallbackMinutes}-min fallback today`,
          actionType: 'do_fallback',
          sessionId: params.sessionId,
        },
      ],
    };
  },

  /**
   * Explicitly approves a CoachProposal. Before this call, the user's plan and
   * scheduled tasks remain untouched.
   */
  approveProposal(proposalId: string, callerUserId?: string): CoachProposal {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    const proposal = devStore.state.coachProposals.get(proposalId);
    if (!proposal) throw new Error('Coach proposal not found');

    const goal = devStore.state.goals.get(proposal.goalId);
    if (!goal || (userId && goal.user_id !== userId)) {
      throw new Error('Unauthorized');
    }

    const details = goalService.getGoalDetails(goal.id, userId);
    const currentDays =
      proposal.proposedDaysOfWeek ||
      details?.plan?.schedule_configuration.daysOfWeek || [1, 3, 5];
    const nextDuration = proposal.proposedDurationMinutes || 15;

    goalService.updateRecurringPlanSchedule({
      goalId: goal.id,
      newDaysOfWeek: currentDays,
      newDurationMinutes: nextDuration,
      callerUserId: userId,
    });

    const updated: CoachProposal = {
      ...proposal,
      status: 'approved',
    };
    devStore.state.coachProposals.set(proposalId, updated);
    devStore.notify();
    return updated;
  },

  /**
   * Flow C — Recovery Mode when a session is missed or the user is short on time.
   * Never erases legitimate historical activity.
   */
  executeRecoveryAction(params: {
    sessionId: string;
    option: 'smaller_task' | 'reschedule_tomorrow' | 'independent_solo';
    callerUserId?: string;
  }): { session: HabitSession; checkin?: SessionCheckin } {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const session = devStore.state.habitSessions.get(params.sessionId);
    if (!session) throw new Error('Session not found');

    if (params.option === 'smaller_task') {
      const checkin = habitService.recordSessionCheckin({
        sessionId: params.sessionId,
        completionType: 'partially_completed',
        durationCompleted: 5,
        usedFallback: true,
        notes: 'Completed 5-minute Recovery Mode task',
        callerUserId: userId,
      });
      analytics.track('recovery_mode_completed', { option: 'smaller_task' });
      const updatedSession = devStore.state.habitSessions.get(params.sessionId)!;
      return { session: updatedSession, checkin };
    }

    if (params.option === 'independent_solo') {
      const task = devStore.state.habitTasks.get(session.task_id);
      const checkin = habitService.recordSessionCheckin({
        sessionId: params.sessionId,
        completionType: 'completed',
        durationCompleted: task?.estimated_duration || 15,
        notes: 'Completed independently (solo backup)',
        callerUserId: userId,
      });
      analytics.track('recovery_mode_completed', { option: 'independent_solo' });
      const updatedSession = devStore.state.habitSessions.get(params.sessionId)!;
      return { session: updatedSession, checkin };
    }

    // Reschedule to tomorrow at the same hour
    const currentStart = new Date(session.scheduled_start);
    const tomorrow = new Date(currentStart.getTime() + 24 * 60 * 60 * 1000);
    const rescheduled = habitService.rescheduleSession({
      sessionId: params.sessionId,
      newStartIso: tomorrow.toISOString(),
      callerUserId: userId,
    });
    analytics.track('recovery_mode_completed', { option: 'reschedule_tomorrow' });
    return { session: rescheduled };
  },

  getWeeklyReview(goalId: string, callerUserId?: string): {
    completed: number;
    struggled: string;
    improved: string;
    suggestedAdjustment: string;
  } {
    const details = goalService.getGoalDetails(goalId, callerUserId);
    if (!details) throw new Error('Goal not found');
    const progress = habitService.calculateGoalProgress(goalId);

    return {
      completed: progress.completedSessions + progress.partialSessions,
      struggled:
        progress.missedSessions > 0
          ? `${progress.missedSessions} session(s) were missed mid-week.`
          : 'No missed sessions this week.',
      improved: `Recovery rate is at ${progress.recoveryRatePercent}% and weekly consistency is ${progress.weeklyConsistencyPercent}%.`,
      suggestedAdjustment:
        progress.missedSessions >= 2
          ? 'Use the 5-minute fallback task on busy days or shorten session duration by 5 minutes.'
          : 'Keep your current schedule steady for next week.',
    };
  },
};
