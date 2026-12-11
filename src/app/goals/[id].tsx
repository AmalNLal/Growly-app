// ============================================================================
// Screen 6 — Goal Details
// Shows everything associated with one goal: progress, weekly schedule,
// milestones, completed/partial/missed sessions, per-goal sharing, pause/resume.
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
import { AppHeader, CATEGORY_ICONS, EmptyState, GoalMilestone } from '@/components';
import { circleService } from '@/features/circles/circleService';
import { goalService } from '@/features/goals/goalService';
import { habitService } from '@/features/habits/habitService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { GoalVisibility } from '@/types/database';

export default function GoalDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { circles } = useAppState();
  const [, setRefresh] = useState(0);

  const details = id ? goalService.getGoalDetails(id) : null;
  if (!details) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Goal not found or private"
          description="You may not have permission to view this goal."
          actionLabel="Back to Today"
          onAction={() => router.replace('/(tabs)')}
        />
      </SafeAreaView>
    );
  }

  const { goal, plan, sessions } = details;
  const progress = habitService.calculateGoalProgress(goal.id);

  const handleTogglePause = () => {
    const next = goal.status === 'paused' ? 'active' : 'paused';
    goalService.setGoalStatus(goal.id, next);
    setRefresh((r) => r + 1);
  };

  const handleVisibilityChange = (vis: GoalVisibility) => {
    circleService.setGoalSharing({
      goalId: goal.id,
      visibility: vis,
      circleId: vis === 'circle' ? circles[0]?.id : undefined,
    });
    setRefresh((r) => r + 1);
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title={`${CATEGORY_ICONS[goal.category]} ${goal.title}`}
        subtitle={`Status: ${goal.status} • Visibility: ${goal.visibility}`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Progress Overview */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Progress Summary</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{progress.completedSessions}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{progress.partialSessions}</Text>
              <Text style={styles.statLabel}>Partial (5m)</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{progress.weeklyConsistencyPercent}%</Text>
              <Text style={styles.statLabel}>Consistency</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{progress.recoveryRatePercent}%</Text>
              <Text style={styles.statLabel}>Recovery</Text>
            </View>
          </View>
        </View>

        {/* Per-Goal Privacy & Sharing Controls */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Goal Privacy (Per-Goal Control)</Text>
          <View style={styles.chipRow}>
            {(['private', 'friend', 'circle'] as GoalVisibility[]).map((vis) => {
              const active = goal.visibility === vis;
              return (
                <TouchableOpacity
                  key={vis}
                  accessibilityRole="button"
                  onPress={() => handleVisibilityChange(vis)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {vis.charAt(0).toUpperCase() + vis.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Milestones */}
        {plan?.weekly_milestones ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Milestones</Text>
            {plan.weekly_milestones.map((m) => (
              <GoalMilestone key={m.week} milestone={m} />
            ))}
          </View>
        ) : null}

        {/* Sessions List */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Scheduled Sessions</Text>
          {sessions.slice(0, 7).map((sess) => (
            <View key={sess.id} style={styles.sessionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sessionDate}>
                  {new Date(sess.scheduled_start).toLocaleDateString()}
                </Text>
                <Text style={styles.sessionStatus}>Outcome: {sess.status}</Text>
              </View>
              <View style={styles.sessionBtns}>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    habitService.recordSessionCheckin({
                      sessionId: sess.id,
                      completionType: 'completed',
                    });
                    setRefresh((r) => r + 1);
                  }}
                  style={styles.miniBtn}
                >
                  <Text style={styles.miniBtnText}>Done</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    habitService.recordSessionCheckin({
                      sessionId: sess.id,
                      completionType: 'partially_completed',
                      durationCompleted: 5,
                      usedFallback: true,
                    });
                    setRefresh((r) => r + 1);
                  }}
                  style={styles.miniBtn}
                >
                  <Text style={styles.miniBtnText}>5m Partial</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        {/* Goal Actions */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleTogglePause}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>
              {goal.status === 'paused' ? '▶️ Resume Goal' : '⏸️ Pause Goal'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              goalService.setGoalStatus(goal.id, 'archived');
              router.replace('/(tabs)');
            }}
            style={styles.secondaryBtn}
          >
            <Text style={[styles.secondaryBtnText, { color: COLORS.danger }]}>
              Archive Goal
            </Text>
          </TouchableOpacity>
        </View>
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
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    ...TYPOGRAPHY.h2,
    color: COLORS.primaryDark,
  },
  statLabel: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  chip: {
    flex: 1,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.secondarySurface,
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.primary,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  chipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sessionDate: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  sessionStatus: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
  },
  sessionBtns: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  miniBtn: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  miniBtnText: {
    ...TYPOGRAPHY.small,
    color: COLORS.text,
  },
  actionsRow: {
    gap: SPACING.sm,
    marginBottom: SPACING.xxl,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surface,
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
});
