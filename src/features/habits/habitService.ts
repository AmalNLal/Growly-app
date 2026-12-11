// ============================================================================
// Habit Tracking, Check-ins, Calendar Rescheduling & Progress Service
// ============================================================================

import { analytics } from '@/lib/analytics';
import { rewardService } from '@/features/rewards/rewardService';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import {
  CompletionType,
  Goal,
  GoalMeasurement,
  HabitSession,
  HabitTask,
  MeasurementType,
  SessionCheckin,
} from '@/types/database';

export interface TodayHabitItem {
  session: HabitSession;
  goal: Goal;
  task: HabitTask;
  fallbackTask: HabitTask | null;
  checkin: SessionCheckin | null;
}

export interface TodayDashboardData {
  dateLabel: string;
  items: TodayHabitItem[];
  completedCount: number;
  totalCount: number;
  completionPercentage: number;
  missedSessionsNeedingRecovery: TodayHabitItem[];
}

export interface GoalProgressSummary {
  goalId: string;
  completedSessions: number;
  partialSessions: number;
  missedSessions: number;
  skippedSessions: number;
  weeklyConsistencyPercent: number;
  recoveryRatePercent: number;
  totalMinutesCompleted: number;
  measurements: GoalMeasurement[];
}

export const habitService = {
  /**
   * Flow B — Completing or partially completing a habit session.
   * Idempotent: repeated taps on the same session by the same user update/return
   * the single check-in record instead of creating duplicates.
   * Partial/fallback completion is stored honestly as 'partially_completed'.
   */
  recordSessionCheckin(params: {
    sessionId: string;
    completionType: CompletionType;
    durationCompleted?: number;
    notes?: string;
    usedFallback?: boolean;
    callerUserId?: string;
  }): SessionCheckin {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) throw new Error('Not authenticated');

    const session = devStore.state.habitSessions.get(params.sessionId);
    if (!session) throw new Error('Scheduled session not found.');

    const goal = devStore.state.goals.get(session.goal_id);
    if (!goal || goal.user_id !== userId) {
      throw new Error('Unauthorized to check in to this session.');
    }

    const task = devStore.state.habitTasks.get(session.task_id);
    const standardDuration = task?.estimated_duration || 15;

    // Represent fallback / partial duration honestly:
    // A 5-minute fallback is stored as 'partially_completed', never identical to a full 30-minute workout.
    let effectiveType: CompletionType = params.completionType;
    const actualDuration =
      params.durationCompleted !== undefined
        ? params.durationCompleted
        : params.usedFallback
        ? 5
        : effectiveType === 'completed'
        ? standardDuration
        : 0;

    if (
      params.usedFallback ||
      (effectiveType === 'completed' && actualDuration > 0 && actualDuration < standardDuration * 0.5)
    ) {
      effectiveType = 'partially_completed';
    }

    // Check for existing check-in (idempotency on repeated taps)
    let existingCheckin: SessionCheckin | undefined;
    for (const checkin of devStore.state.sessionCheckins.values()) {
      if (checkin.session_id === params.sessionId && checkin.user_id === userId) {
        existingCheckin = checkin;
        break;
      }
    }

    const checkinRecord: SessionCheckin = existingCheckin
      ? {
          ...existingCheckin,
          completion_type: effectiveType,
          duration_completed: actualDuration,
          notes: params.notes !== undefined ? params.notes : existingCheckin.notes,
        }
      : {
          id: generateId('checkin'),
          session_id: params.sessionId,
          user_id: userId,
          completion_type: effectiveType,
          duration_completed: actualDuration,
          notes: params.notes || null,
          completed_at: new Date().toISOString(),
        };

    devStore.state.sessionCheckins.set(checkinRecord.id, checkinRecord);

    // Update session status
    const updatedSession: HabitSession = {
      ...session,
      status: effectiveType,
    };
    devStore.state.habitSessions.set(session.id, updatedSession);

    if (!existingCheckin) {
      analytics.track('habit_checkin_recorded', {
        completion_type: effectiveType,
        duration_completed: actualDuration,
      });
    }

    // Evaluate milestone rewards whenever a session is completed
    if (effectiveType === 'completed' || effectiveType === 'partially_completed') {
      rewardService.evaluateGoalRewards(goal.id, userId);
    }

    devStore.notify();
    return checkinRecord;
  },

  /**
   * Marks a past session as missed without erasing any historical progress.
   * Note: We never automatically mark a session completed just because time passed.
   */
  markSessionMissed(sessionId: string, callerUserId?: string): HabitSession {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    const session = devStore.state.habitSessions.get(sessionId);
    if (!session) throw new Error('Session not found');
    const goal = devStore.state.goals.get(session.goal_id);
    if (!goal || (userId && goal.user_id !== userId)) {
      throw new Error('Unauthorized');
    }

    const updated: HabitSession = {
      ...session,
      status: 'missed',
    };
    devStore.state.habitSessions.set(sessionId, updated);
    analytics.track('session_missed', { goal_id: session.goal_id });
    devStore.notify();
    return updated;
  },

  /**
   * Reschedules a session to a new start time without creating duplicate sessions on the target day.
   * Preserves history by linking rescheduled_from_id.
   */
  rescheduleSession(params: {
    sessionId: string;
    newStartIso: string;
    callerUserId?: string;
  }): HabitSession {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const session = devStore.state.habitSessions.get(params.sessionId);
    if (!session) throw new Error('Session not found');

    const goal = devStore.state.goals.get(session.goal_id);
    if (!goal || (userId && goal.user_id !== userId)) {
      throw new Error('Unauthorized');
    }

    const task = devStore.state.habitTasks.get(session.task_id);
    const durationMin = task?.estimated_duration || 15;
    const newStart = new Date(params.newStartIso);
    if (Number.isNaN(newStart.getTime())) {
      throw new Error('Invalid reschedule date');
    }
    const newEnd = new Date(newStart.getTime() + durationMin * 60 * 1000);
    const targetDayPrefix = newStart.toISOString().slice(0, 10);

    // Check if there is already an upcoming session for the same task on that date
    const existingOnTargetDay = Array.from(devStore.state.habitSessions.values()).find(
      (s) =>
        s.id !== session.id &&
        s.task_id === session.task_id &&
        s.scheduled_start.slice(0, 10) === targetDayPrefix &&
        s.status === 'upcoming'
    );

    // Mark original session as rescheduled
    devStore.state.habitSessions.set(session.id, {
      ...session,
      status: 'rescheduled',
    });

    if (existingOnTargetDay) {
      const updatedTarget: HabitSession = {
        ...existingOnTargetDay,
        scheduled_start: newStart.toISOString(),
        scheduled_end: newEnd.toISOString(),
        rescheduled_from_id: session.id,
      };
      devStore.state.habitSessions.set(updatedTarget.id, updatedTarget);
      devStore.notify();
      return updatedTarget;
    }

    const newSession: HabitSession = {
      id: generateId('session'),
      goal_id: session.goal_id,
      task_id: session.task_id,
      scheduled_start: newStart.toISOString(),
      scheduled_end: newEnd.toISOString(),
      timezone: session.timezone,
      status: 'upcoming',
      rescheduled_from_id: session.id,
      partner_user_id: session.partner_user_id,
    };
    devStore.state.habitSessions.set(newSession.id, newSession);
    devStore.notify();
    return newSession;
  },

  recordOutcomeMeasurement(params: {
    goalId: string;
    metricType: MeasurementType;
    numericValue: number;
    unit: string;
    callerUserId?: string;
  }): GoalMeasurement {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(params.goalId);
    if (!goal || (userId && goal.user_id !== userId)) {
      throw new Error('Unauthorized');
    }
    const measurement: GoalMeasurement = {
      id: generateId('measure'),
      goal_id: params.goalId,
      metric_type: params.metricType,
      numeric_value: params.numericValue,
      unit: params.unit,
      recorded_at: new Date().toISOString(),
    };
    devStore.state.goalMeasurements.set(measurement.id, measurement);
    devStore.notify();
    return measurement;
  },

  getTodayDashboard(callerUserId?: string, referenceDate = new Date()): TodayDashboardData {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) {
      return {
        dateLabel: referenceDate.toDateString(),
        items: [],
        completedCount: 0,
        totalCount: 0,
        completionPercentage: 0,
        missedSessionsNeedingRecovery: [],
      };
    }

    const todayPrefix = referenceDate.toISOString().slice(0, 10);
    const activeGoals = new Map<string, Goal>();
    for (const g of devStore.state.goals.values()) {
      if (g.user_id === userId && g.status === 'active') {
        activeGoals.set(g.id, g);
      }
    }

    const items: TodayHabitItem[] = [];
    const missedSessionsNeedingRecovery: TodayHabitItem[] = [];

    for (const session of devStore.state.habitSessions.values()) {
      const goal = activeGoals.get(session.goal_id);
      if (!goal) continue;
      if (session.status === 'rescheduled' || session.status === 'cancelled') continue;

      const task = devStore.state.habitTasks.get(session.task_id);
      if (!task) continue;
      const fallbackTask = task.fallback_task_id
        ? devStore.state.habitTasks.get(task.fallback_task_id) || null
        : null;

      let checkin: SessionCheckin | null = null;
      for (const c of devStore.state.sessionCheckins.values()) {
        if (c.session_id === session.id && c.user_id === userId) {
          checkin = c;
          break;
        }
      }

      const item: TodayHabitItem = {
        session,
        goal,
        task,
        fallbackTask,
        checkin,
      };

      if (session.scheduled_start.slice(0, 10) === todayPrefix) {
        items.push(item);
      }
      if (session.status === 'missed') {
        missedSessionsNeedingRecovery.push(item);
      }
    }

    const totalCount = items.length;
    const completedCount = items.filter(
      (i) => i.session.status === 'completed' || i.session.status === 'partially_completed'
    ).length;
    const completionPercentage =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
      dateLabel: referenceDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
      items,
      completedCount,
      totalCount,
      completionPercentage,
      missedSessionsNeedingRecovery,
    };
  },

  calculateGoalProgress(goalId: string): GoalProgressSummary {
    const sessions = Array.from(devStore.state.habitSessions.values())
      .filter((s) => s.goal_id === goalId)
      .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));

    const completedSessions = sessions.filter((s) => s.status === 'completed').length;
    const partialSessions = sessions.filter((s) => s.status === 'partially_completed').length;
    const missedSessions = sessions.filter((s) => s.status === 'missed').length;
    const skippedSessions = sessions.filter((s) => s.status === 'skipped').length;

    const actionableCount =
      completedSessions + partialSessions + missedSessions + skippedSessions;
    const weeklyConsistencyPercent =
      actionableCount > 0
        ? Math.min(100, Math.round(((completedSessions + partialSessions * 0.6) / actionableCount) * 100))
        : 0;

    // North-star metric: Recovery Rate (% of missed/rescheduled sessions followed by a completed/partial session)
    let missedOrInterrupted = 0;
    let recoveredCount = 0;
    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      if (s.status === 'missed' || s.status === 'rescheduled') {
        missedOrInterrupted += 1;
        const subsequentCompleted = sessions
          .slice(i + 1)
          .some((next) => next.status === 'completed' || next.status === 'partially_completed');
        if (subsequentCompleted) {
          recoveredCount += 1;
        }
      }
    }
    const recoveryRatePercent =
      missedOrInterrupted > 0 ? Math.round((recoveredCount / missedOrInterrupted) * 100) : 100;

    let totalMinutesCompleted = 0;
    for (const c of devStore.state.sessionCheckins.values()) {
      const sess = devStore.state.habitSessions.get(c.session_id);
      if (sess?.goal_id === goalId) {
        totalMinutesCompleted += c.duration_completed;
      }
    }

    const measurements = Array.from(devStore.state.goalMeasurements.values())
      .filter((m) => m.goal_id === goalId)
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));

    return {
      goalId,
      completedSessions,
      partialSessions,
      missedSessions,
      skippedSessions,
      weeklyConsistencyPercent,
      recoveryRatePercent,
      totalMinutesCompleted,
      measurements,
    };
  },
};
