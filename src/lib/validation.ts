// ============================================================================
// Zod Schemas & Input Validation
// Validates user inputs and AI-generated plans before persistence
// ============================================================================

import { z } from 'zod';

export const GoalCategorySchema = z.enum([
  'read',
  'learn',
  'exercise',
  'swim',
  'run',
  'cook',
  'study',
  'coding',
  'language',
  'other',
]);

export const ExperienceLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);

export const MeasurementTypeSchema = z.enum([
  'minutes',
  'pages',
  'words',
  'recipes',
  'distance_km',
  'laps',
  'sessions',
  'custom',
]);

const UNSAFE_HEALTH_PATTERNS = [
  /starv(e|ing|ation)/i,
  /lose\s+(1[5-9]|[2-9]\d)\s*kg\s+in\s+(1|2|3|4)\s+week/i,
  /water\s+fast\s+for\s+\d+\s+days/i,
  /purge|laxative|extreme\s+restriction/i,
];

export function hasUnsafeHealthContent(input: string): boolean {
  return UNSAFE_HEALTH_PATTERNS.some((rx) => rx.test(input));
}

export const CreateGoalInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Please enter a short goal title').max(140),
    category: GoalCategorySchema,
    desiredOutcome: z.string().trim().min(2, 'Describe what you want to achieve').max(240),
    sourceInspirationUrl: z.string().trim().max(500).optional(),
    targetDate: z.string().nullable().optional(),
    experienceLevel: ExperienceLevelSchema.default('beginner'),
    daysAvailable: z
      .array(z.number().int().min(0).max(6))
      .min(1, 'Pick at least one day per week')
      .max(7),
    preferredDurationMinutes: z.number().int().min(5).max(120),
    obstacle: z.string().max(120).optional(),
    reminderTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
      .default('08:00'),
  })
  .refine(
    (val) => !hasUnsafeHealthContent(`${val.title} ${val.desiredOutcome}`),
    {
      message:
        'For your safety, Growly does not support extreme weight-loss or restrictive plans. Please choose a gradual, healthy goal.',
      path: ['desiredOutcome'],
    }
  );

export const AIPlanGeneratedSchema = z.object({
  goalTitle: z.string().min(2).max(140),
  category: GoalCategorySchema,
  weeklyFrequency: z.number().int().min(1).max(7),
  durationMinutes: z.number().int().min(5).max(120),
  difficulty: z.enum(['gentle', 'balanced', 'ambitious']).default('balanced'),
  suggestedReminderTime: z.string().regex(/^\d{2}:\d{2}$/),
  weeklyMilestones: z
    .array(
      z.object({
        week: z.number().int().min(1).max(52),
        title: z.string().min(2).max(140),
        targetSessions: z.number().int().min(1).max(7),
      })
    )
    .min(1),
  dailyActions: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        title: z.string().min(2).max(140),
        durationMinutes: z.number().int().min(5).max(120),
        measurementType: MeasurementTypeSchema,
        targetAmount: z.number().positive().optional(),
      })
    )
    .min(1)
    .max(7),
  fallbackAction: z.object({
    title: z.string().min(2).max(140),
    durationMinutes: z.number().int().min(2).max(15),
    description: z.string().min(2).max(200),
  }),
  safetyNote: z.string().optional(),
});

export type CreateGoalInput = z.infer<typeof CreateGoalInputSchema>;
export type ValidatedAIPlan = z.infer<typeof AIPlanGeneratedSchema>;
