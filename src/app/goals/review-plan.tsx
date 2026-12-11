// ============================================================================
// Screen 4 — Review AI Plan
// Purpose: Convert the user's intention into a realistic schedule.
// Never schedules actions until the user clicks "Accept Plan".
// ============================================================================

import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppHeader, EmptyState, GoalMilestone } from '@/components';
import { goalService } from '@/features/goals/goalService';
import { devStore } from '@/services/devStore';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ReviewPlanScreen() {
  const router = useRouter();
  const { goalId, planId } = useLocalSearchParams<{ goalId: string; planId: string }>();

  const goal = goalId ? devStore.state.goals.get(goalId) : undefined;
  const plan = planId ? devStore.state.goalPlans.get(planId) : undefined;

  const [durationMinutes, setDurationMinutes] = useState(
    plan?.schedule_configuration.dailyActions[0]?.durationMinutes || 15
  );
  const [difficulty, setDifficulty] = useState<'gentle' | 'balanced' | 'ambitious'>(
    plan?.schedule_configuration.difficulty || 'balanced'
  );

  if (!goal || !plan) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Plan not found"
          description="Return to create a new goal."
          actionLabel="Build a Habit"
          onAction={() => router.replace('/goals/create')}
        />
      </SafeAreaView>
    );
  }

  const handleAcceptPlan = async () => {
    await goalService.approvePlanAndScheduleSessions({
      goalId: goal.id,
      planId: plan.id,
      customDurationMinutes: durationMinutes,
      customDifficulty: difficulty,
    });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Your Habit Plan" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.goalTitle}>{goal.title}</Text>
          <Text style={styles.subtitle}>
            {plan.schedule_configuration.weeklyFrequency} days/week • {durationMinutes} min/session
          </Text>
          <Text style={styles.planPromise}>
            A small, repeatable rhythm to help this habit stick.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Your small actions</Text>
        <View style={styles.card}>
          {plan.schedule_configuration.dailyActions.map((act) => (
            <View key={act.dayOfWeek} style={styles.actionRow}>
              <Text style={styles.dayBadge}>{DAY_NAMES[act.dayOfWeek]}</Text>
              <Text style={styles.actionTitle}>{act.title}</Text>
              <Text style={styles.actionDuration}>{durationMinutes} min</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>When life gets busy</Text>
        <View style={styles.fallbackCard}>
          <Text style={styles.fallbackTitle}>
            ⚡ {plan.fallback_configuration.title} ({plan.fallback_configuration.durationMinutes} min)
          </Text>
          <Text style={styles.subtitle}>
            {plan.fallback_configuration.description}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Weekly Milestones</Text>
        <View style={styles.card}>
          {plan.weekly_milestones.map((m) => (
            <GoalMilestone key={m.week} milestone={m} />
          ))}
        </View>

        <Text style={styles.sectionTitle}>Make it fit your life</Text>
        <View style={styles.chipRow}>
          {(['gentle', 'balanced', 'ambitious'] as const).map((diff) => {
            const active = difficulty === diff;
            return (
              <TouchableOpacity
                key={diff}
                accessibilityRole="button"
                onPress={() => {
                  setDifficulty(diff);
                  setDurationMinutes(diff === 'gentle' ? 10 : diff === 'balanced' ? 15 : 30);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {diff.charAt(0).toUpperCase() + diff.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Start my habit"
          onPress={handleAcceptPlan}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Start my habit</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  fallbackCard: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  goalTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
  },
  subtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  planPromise: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginTop: SPACING.sm,
  },
  fallbackTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dayBadge: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.primaryDark,
    width: 48,
  },
  actionTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
    flex: 1,
  },
  actionDuration: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  chip: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  chipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xxl,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
});
