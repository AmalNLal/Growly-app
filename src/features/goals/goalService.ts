// ============================================================================
// Goal Creation, AI Plan Generation, Approval & Scheduling Service
// ============================================================================

import { analytics } from '@/lib/analytics';
import {
  AIPlanGeneratedSchema,
  CreateGoalInput,
  CreateGoalInputSchema,
  ValidatedAIPlan,
} from '@/lib/validation';
import { authService } from '@/services/authService';
import { devStore, generateId } from '@/services/devStore';
import {
  Goal,
  GoalCategory,
  GoalPlan,
  GoalVisibility,
  HabitSession,
  HabitTask,
  MeasurementType,
} from '@/types/database';

const CATEGORY_DEFAULT_METRIC: Record<GoalCategory, MeasurementType> = {
  read: 'pages',
  learn: 'minutes',
  exercise: 'minutes',
  swim: 'laps',
  run: 'distance_km',
  cook: 'recipes',
  study: 'minutes',
  coding: 'minutes',
  language: 'words',
  other: 'minutes',
};

const CATEGORY_STEP_TEMPLATES: Record<GoalCategory, string[]> = {
  read: ['Read focused pages', 'Read & note 1 key idea', 'Evening chapter reading', 'Weekend deep reading'],
  learn: ['Core concept practice', 'Hands-on mini exercise', 'Active recall review', 'Build a small example'],
  exercise: ['Strength & mobility circuit', 'Core & bodyweight flow', 'Active recovery session', 'Full-body workout'],
  swim: ['Freestyle breathing drills', 'Continuous lap swim', 'Kickboard & technique', 'Endurance laps'],
  run: ['Easy pace jog', 'Interval walk-run', 'Steady tempo run', 'Weekend recovery run'],
  cook: ['Prep ingredients & cook 1 dish', 'Try a healthy 20-min meal', 'Batch-prep staples', 'Weekend signature recipe'],
  study: ['Focused Pomodoro study block', 'Practice problems', 'Summary notes review', 'Self-quiz session'],
  coding: ['Write & test 1 function', 'Solve 1 coding problem', 'Build feature increment', 'Code refactor & review'],
  language: ['Vocabulary & flashcards', 'Listening comprehension', 'Speaking practice aloud', 'Short review dialogue'],
  other: ['Focused daily action', 'Core practice session', 'Skill building block', 'Weekly review action'],
};

export interface InspirationSuggestion {
  suggestedTitle: string;
  category: GoalCategory;
  suggestedOutcome: string;
  sourceUrl?: string;
}

export const goalService = {
  /**
   * Flow G — Turning inspiration (Instagram Reel link, article URL, or text) into a goal draft.
   * Treats external URLs/text as untrusted input and extracts safe structured suggestions.
   */
  parseInspirationInput(rawInput: string): InspirationSuggestion {
    const cleaned = rawInput.trim().slice(0, 500);
    const lower = cleaned.toLowerCase();

    let category: GoalCategory = 'learn';
    let suggestedTitle = 'Practice new skill';
    let suggestedOutcome = 'Build a consistent routine over 4 weeks';

    if (lower.includes('swim') || lower.includes('pool') || lower.includes('freestyle')) {
      category = 'swim';
      suggestedTitle = 'Learn basic swimming skills';
      suggestedOutcome = 'Swim 10 comfortable laps without stopping';
    } else if (lower.includes('german') || lower.includes('spanish') || lower.includes('french') || lower.includes('language')) {
      category = 'language';
      suggestedTitle = 'Practice language 4 times a week';
      suggestedOutcome = 'Hold a 5-minute everyday conversation';
    } else if (lower.includes('book') || lower.includes('read')) {
      category = 'read';
      suggestedTitle = 'Read one book this month';
      suggestedOutcome = 'Finish 250 pages in 4 weeks';
    } else if (lower.includes('run') || lower.includes('5k') || lower.includes('jog')) {
      category = 'run';
      suggestedTitle = 'Run consistently 3 times a week';
      suggestedOutcome = 'Complete a comfortable 5 km run';
    } else if (lower.includes('cook') || lower.includes('recipe') || lower.includes('meal')) {
      category = 'cook';
      suggestedTitle = 'Cook 3 healthy meals weekly';
      suggestedOutcome = 'Cook 12 home-prepared meals this month';
    } else if (lower.includes('code') || lower.includes('python') || lower.includes('javascript') || lower.includes('react')) {
      category = 'coding';
      suggestedTitle = 'Practice coding 4 days a week';
      suggestedOutcome = 'Build and ship 1 small project in 4 weeks';
    } else if (lower.includes('workout') || lower.includes('gym') || lower.includes('weight') || lower.includes('fitness')) {
      category = 'exercise';
      suggestedTitle = 'Consistent home & gym workouts';
      suggestedOutcome = 'Complete 16 balanced workouts in 4 weeks';
    }

    const isUrl = /^https?:\/\//i.test(cleaned);
    return {
      suggestedTitle,
      category,
      suggestedOutcome,
      sourceUrl: isUrl ? cleaned : undefined,
    };
  },

  /**
   * Generates a validated AI plan and creates an unapproved draft Goal + GoalPlan.
   * Never schedules sessions until the user explicitly approves the plan.
   */
  async createGoalAndGeneratePlan(
    rawInput: CreateGoalInput,
    callerUserId?: string
  ): Promise<{ goal: Goal; plan: GoalPlan; validatedAIPlan: ValidatedAIPlan }> {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    if (!userId) {
      throw new Error('Authentication required to create a goal.');
    }

    const parsed = CreateGoalInputSchema.parse(rawInput);
    const metric = CATEGORY_DEFAULT_METRIC[parsed.category] || 'minutes';
    const templates = CATEGORY_STEP_TEMPLATES[parsed.category] || CATEGORY_STEP_TEMPLATES.other;

    const generatedCandidate = {
      goalTitle: parsed.title,
      category: parsed.category,
      weeklyFrequency: parsed.daysAvailable.length,
      durationMinutes: parsed.preferredDurationMinutes,
      difficulty:
        parsed.preferredDurationMinutes <= 15
          ? ('gentle' as const)
          : parsed.preferredDurationMinutes <= 35
          ? ('balanced' as const)
          : ('ambitious' as const),
      suggestedReminderTime: parsed.reminderTime,
      weeklyMilestones: [
        {
          week: 1,
          title: `Week 1: Start ${parsed.title} with easy consistency`,
          targetSessions: parsed.daysAvailable.length,
        },
        {
          week: 2,
          title: 'Week 2: Protect the habit on busy days using fallback actions',
          targetSessions: parsed.daysAvailable.length,
        },
        {
          week: 3,
          title: 'Week 3: Track measurable progress & build momentum',
          targetSessions: parsed.daysAvailable.length,
        },
        {
          week: 4,
          title: `Week 4: Reach "${parsed.desiredOutcome}" milestone`,
          targetSessions: parsed.daysAvailable.length,
        },
      ],
      dailyActions: parsed.daysAvailable.map((day, idx) => ({
        dayOfWeek: day,
        title: `${templates[idx % templates.length]}`,
        durationMinutes: parsed.preferredDurationMinutes,
        measurementType: metric,
        targetAmount: metric === 'pages' ? 10 : metric === 'words' ? 10 : parsed.preferredDurationMinutes,
      })),
      fallbackAction: {
        title:
          parsed.category === 'language'
            ? 'Practice 5 vocabulary words'
            : parsed.category === 'read'
            ? 'Read 2 pages before bed'
            : `5-minute starter version of ${parsed.title}`,
        durationMinutes: 5,
        description: 'Quick 5-minute version when you are short on time or your partner cancels.',
      },
      safetyNote:
        parsed.category === 'exercise' || parsed.category === 'run' || parsed.category === 'swim'
          ? 'Progress gradually and consult a professional for personalized medical or nutrition advice.'
          : undefined,
    };

    const validatedAIPlan = AIPlanGeneratedSchema.parse(generatedCandidate);

    const prefs = authService.getUserPreferences(userId);
    const defaultVisibility: GoalVisibility =
      prefs?.privacy_defaults.default_goal_visibility || 'private';

    const goal: Goal = {
      id: generateId('goal'),
      user_id: userId,
      title: parsed.title,
      category: parsed.category,
      description: parsed.desiredOutcome,
      source_inspiration_url: parsed.sourceInspirationUrl || null,
      experience_level: parsed.experienceLevel,
      target_date: parsed.targetDate || null,
      target_metric: metric,
      target_value: parsed.daysAvailable.length * 4,
      status: 'draft',
      visibility: defaultVisibility,
      created_at: new Date().toISOString(),
    };

    const plan: GoalPlan = {
      id: generateId('plan'),
      goal_id: goal.id,
      version: 1,
      schedule_configuration: {
        weeklyFrequency: validatedAIPlan.weeklyFrequency,
        daysOfWeek: parsed.daysAvailable,
        reminderTime: validatedAIPlan.suggestedReminderTime,
        dailyActions: validatedAIPlan.dailyActions,
        difficulty: validatedAIPlan.difficulty,
      },
      fallback_configuration: validatedAIPlan.fallbackAction,
      weekly_milestones: validatedAIPlan.weeklyMilestones,
      created_at: new Date().toISOString(),
      approved_at: null,
    };

    devStore.state.goals.set(goal.id, goal);
    devStore.state.goalPlans.set(plan.id, plan);
    analytics.track('goal_created', {
      category: goal.category,
      weekly_frequency: validatedAIPlan.weeklyFrequency,
    });
    analytics.track('ai_call_completed', { interaction_type: 'initial_plan' });
    devStore.notify();

    return { goal, plan, validatedAIPlan };
  },

  /**
   * Approves a GoalPlan and generates scheduled tasks + sessions.
   * Enforces the rule: "Never schedule actions without the user's approval."
   */
  async approvePlanAndScheduleSessions(params: {
    goalId: string;
    planId: string;
    customDurationMinutes?: number;
    customDaysOfWeek?: number[];
    customDifficulty?: 'gentle' | 'balanced' | 'ambitious';
    callerUserId?: string;
  }): Promise<{ goal: Goal; plan: GoalPlan; tasks: HabitTask[]; sessions: HabitSession[] }> {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(params.goalId);
    const plan = devStore.state.goalPlans.get(params.planId);

    if (!goal || !plan) {
      throw new Error('Goal or plan not found.');
    }
    if (userId && goal.user_id !== userId) {
      throw new Error('Unauthorized to approve this plan.');
    }

    const updatedDays =
      params.customDaysOfWeek && params.customDaysOfWeek.length > 0
        ? params.customDaysOfWeek
        : plan.schedule_configuration.daysOfWeek;
    const updatedDuration =
      params.customDurationMinutes ||
      plan.schedule_configuration.dailyActions[0]?.durationMinutes ||
      15;

    const updatedActions = updatedDays.map((day, idx) => {
      const existing = plan.schedule_configuration.dailyActions[idx];
      return {
        dayOfWeek: day,
        title: existing?.title || `${goal.title} — Session ${idx + 1}`,
        durationMinutes: updatedDuration,
        measurementType: existing?.measurementType || goal.target_metric,
        targetAmount: existing?.targetAmount || updatedDuration,
      };
    });

    const approvedPlan: GoalPlan = {
      ...plan,
      schedule_configuration: {
        ...plan.schedule_configuration,
        weeklyFrequency: updatedDays.length,
        daysOfWeek: updatedDays,
        dailyActions: updatedActions,
        difficulty: params.customDifficulty || plan.schedule_configuration.difficulty,
      },
      approved_at: new Date().toISOString(),
    };

    const activeGoal: Goal = {
      ...goal,
      status: 'active',
    };

    devStore.state.goals.set(goal.id, activeGoal);
    devStore.state.goalPlans.set(plan.id, approvedPlan);

    // Create Fallback Task first
    const fallbackTask: HabitTask = {
      id: generateId('task-fallback'),
      goal_id: goal.id,
      plan_id: approvedPlan.id,
      title: approvedPlan.fallback_configuration.title,
      activity_type: 'fallback',
      estimated_duration: approvedPlan.fallback_configuration.durationMinutes,
      measurement_type: 'minutes',
      fallback_task_id: null,
      days_of_week: updatedDays,
      reminder_time: approvedPlan.schedule_configuration.reminderTime,
    };
    devStore.state.habitTasks.set(fallbackTask.id, fallbackTask);

    // Create Standard Habit Task
    const standardTask: HabitTask = {
      id: generateId('task-std'),
      goal_id: goal.id,
      plan_id: approvedPlan.id,
      title: goal.title,
      activity_type: 'standard',
      estimated_duration: updatedDuration,
      measurement_type: goal.target_metric,
      fallback_task_id: fallbackTask.id,
      days_of_week: updatedDays,
      reminder_time: approvedPlan.schedule_configuration.reminderTime,
    };
    devStore.state.habitTasks.set(standardTask.id, standardTask);

    // Generate upcoming sessions for the next 14 days (always including today so the user
    // immediately sees their first scheduled session on Today per Scenario 1)
    const profile = devStore.state.profiles.get(goal.user_id);
    const timezone = profile?.timezone || 'UTC';
    const createdSessions = this.generateSessionsForTask(standardTask, timezone, 14, true);

    analytics.track('plan_approved', {
      weekly_frequency: updatedDays.length,
      duration_minutes: updatedDuration,
    });
    devStore.notify();

    return {
      goal: activeGoal,
      plan: approvedPlan,
      tasks: [standardTask, fallbackTask],
      sessions: createdSessions,
    };
  },

  generateSessionsForTask(
    task: HabitTask,
    timezone: string,
    horizonDays = 14,
    ensureTodaySession = true
  ): HabitSession[] {
    const sessions: HabitSession[] = [];
    const now = new Date();
    const [remHour, remMin] = (task.reminder_time || '08:00').split(':').map(Number);

    for (let offset = 0; offset < horizonDays; offset++) {
      const date = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        remHour || 8,
        remMin || 0,
        0,
        0
      );
      const dayOfWeek = date.getDay();
      const shouldSchedule =
        (offset === 0 && ensureTodaySession) || task.days_of_week.includes(dayOfWeek);

      if (!shouldSchedule) continue;

      const startIso = date.toISOString();
      const endDate = new Date(date.getTime() + task.estimated_duration * 60 * 1000);
      const endIso = endDate.toISOString();

      // Prevent duplicate sessions on same task + start time
      const duplicate = Array.from(devStore.state.habitSessions.values()).find(
        (s) => s.task_id === task.id && s.scheduled_start.slice(0, 10) === startIso.slice(0, 10)
      );
      if (duplicate) {
        sessions.push(duplicate);
        continue;
      }

      const session: HabitSession = {
        id: generateId('session'),
        goal_id: task.goal_id,
        task_id: task.id,
        scheduled_start: startIso,
        scheduled_end: endIso,
        timezone,
        status: 'upcoming',
        rescheduled_from_id: null,
      };
      devStore.state.habitSessions.set(session.id, session);
      sessions.push(session);
    }

    return sessions;
  },

  /**
   * Pause, Resume, or Archive a goal without deleting historical sessions.
   */
  setGoalStatus(
    goalId: string,
    status: 'active' | 'paused' | 'completed' | 'archived',
    callerUserId?: string
  ): Goal {
    const userId = callerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(goalId);
    if (!goal) throw new Error('Goal not found');
    if (userId && goal.user_id !== userId) throw new Error('Unauthorized');

    const updated: Goal = { ...goal, status };
    devStore.state.goals.set(goalId, updated);
    devStore.notify();
    return updated;
  },

  /**
   * Updates a recurring plan's schedule while preserving all historical completed/missed sessions.
   */
  updateRecurringPlanSchedule(params: {
    goalId: string;
    newDaysOfWeek: number[];
    newDurationMinutes: number;
    callerUserId?: string;
  }): GoalPlan {
    const userId = params.callerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(params.goalId);
    if (!goal) throw new Error('Goal not found');
    if (userId && goal.user_id !== userId) throw new Error('Unauthorized');

    const existingPlans = Array.from(devStore.state.goalPlans.values())
      .filter((p) => p.goal_id === params.goalId)
      .sort((a, b) => b.version - a.version);
    const latestPlan = existingPlans[0];
    if (!latestPlan) throw new Error('Plan not found');

    const nextPlan: GoalPlan = {
      ...latestPlan,
      id: generateId('plan'),
      version: latestPlan.version + 1,
      schedule_configuration: {
        ...latestPlan.schedule_configuration,
        weeklyFrequency: params.newDaysOfWeek.length,
        daysOfWeek: params.newDaysOfWeek,
        dailyActions: latestPlan.schedule_configuration.dailyActions.map((a) => ({
          ...a,
          durationMinutes: params.newDurationMinutes,
        })),
      },
      created_at: new Date().toISOString(),
      approved_at: new Date().toISOString(),
    };
    devStore.state.goalPlans.set(nextPlan.id, nextPlan);

    // Update standard task duration/days, NEVER overwriting completed or missed sessions
    for (const [taskId, task] of devStore.state.habitTasks.entries()) {
      if (task.goal_id === params.goalId && task.activity_type === 'standard') {
        devStore.state.habitTasks.set(taskId, {
          ...task,
          plan_id: nextPlan.id,
          estimated_duration: params.newDurationMinutes,
          days_of_week: params.newDaysOfWeek,
        });
      }
    }

    devStore.notify();
    return nextPlan;
  },

  getUserGoals(userId?: string): Goal[] {
    const uid = userId || authService.getCurrentProfile()?.id;
    if (!uid) return [];
    return Array.from(devStore.state.goals.values()).filter(
      (g) => g.user_id === uid && g.status !== 'archived'
    );
  },

  getGoalDetails(
    goalId: string,
    viewerUserId?: string
  ): {
    goal: Goal;
    plan: GoalPlan | null;
    tasks: HabitTask[];
    sessions: HabitSession[];
  } | null {
    const uid = viewerUserId || authService.getCurrentProfile()?.id;
    const goal = devStore.state.goals.get(goalId);
    if (!goal) return null;

    // Enforce visibility & blocking rules
    if (uid && goal.user_id !== uid) {
      if (devStore.isBlockedBetween(goal.user_id, uid)) {
        return null;
      }
      if (goal.visibility === 'private') {
        return null;
      }
      const hasShare = devStore.state.goalShares.some((gs) => {
        if (gs.goal_id !== goalId) return false;
        if (gs.recipient_user_id === uid) return true;
        if (gs.circle_id) {
          return devStore.state.circleMembers.some(
            (cm) =>
              cm.circle_id === gs.circle_id &&
              cm.user_id === uid &&
              cm.membership_status === 'active'
          );
        }
        return false;
      });
      if (!hasShare) return null;
    }

    const plans = Array.from(devStore.state.goalPlans.values())
      .filter((p) => p.goal_id === goalId)
      .sort((a, b) => b.version - a.version);
    const tasks = Array.from(devStore.state.habitTasks.values()).filter(
      (t) => t.goal_id === goalId
    );
    const sessions = Array.from(devStore.state.habitSessions.values())
      .filter((s) => s.goal_id === goalId)
      .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));

    return {
      goal,
      plan: plans[0] || null,
      tasks,
      sessions,
    };
  },
};
