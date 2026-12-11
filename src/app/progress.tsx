// ============================================================================
// Screen 14 — Progress
// Shows visual progress rather than text-heavy reports: completed sessions,
// weekly consistency, recovery rate, and goal-appropriate outcome metrics.
// ============================================================================

import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader, CATEGORY_ICONS, EmptyState } from '@/components';
import { habitService } from '@/features/habits/habitService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function ProgressScreen() {
  const router = useRouter();
  const { goals } = useAppState();
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(
    goals[0]?.id || null
  );
  const [metricInput, setMetricInput] = useState('');

  const activeGoal =
    goals.find((g) => g.id === selectedGoalId) || goals[0] || null;

  if (!activeGoal) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader title="Progress" onBack={() => router.back()} />
        <View style={{ padding: SPACING.lg }}>
          <EmptyState
            icon="📈"
            title="No goals to measure yet"
            description="Create a goal to start tracking consistency and outcomes."
            actionLabel="Build a Habit"
            onAction={() => router.push('/goals/create')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const summary = habitService.calculateGoalProgress(activeGoal.id);

  const handleLogOutcome = () => {
    const val = Number(metricInput);
    if (!val || val <= 0) return;
    habitService.recordOutcomeMeasurement({
      goalId: activeGoal.id,
      metricType: activeGoal.target_metric,
      numericValue: val,
      unit: activeGoal.target_metric,
    });
    setMetricInput('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Progress"
        subtitle="Consistency, recovery & outcomes"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Goal Selector */}
        <View style={styles.chipWrap}>
          {goals.map((g) => {
            const active = g.id === activeGoal.id;
            return (
              <TouchableOpacity
                key={g.id}
                accessibilityRole="button"
                onPress={() => setSelectedGoalId(g.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {CATEGORY_ICONS[g.category]} {g.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Key Visual Metrics */}
        <View style={styles.grid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{summary.weeklyConsistencyPercent}%</Text>
            <Text style={styles.metricLabel}>Weekly Consistency</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{summary.recoveryRatePercent}%</Text>
            <Text style={styles.metricLabel}>Recovery Rate</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{summary.completedSessions}</Text>
            <Text style={styles.metricLabel}>Full Sessions</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricValue}>{summary.partialSessions}</Text>
            <Text style={styles.metricLabel}>5-Min Recoveries</Text>
          </View>
        </View>

        {/* Goal-Appropriate Outcome Measurement Log */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Log Outcome ({activeGoal.target_metric})
          </Text>
          <View style={styles.row}>
            <TextInput
              value={metricInput}
              onChangeText={setMetricInput}
              keyboardType="numeric"
              placeholder={`Enter ${activeGoal.target_metric} completed`}
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              accessibilityLabel={`Log ${activeGoal.target_metric}`}
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleLogOutcome}
              style={styles.logBtn}
            >
              <Text style={styles.logBtnText}>Record</Text>
            </TouchableOpacity>
          </View>

          {summary.measurements.map((m) => (
            <View key={m.id} style={styles.measureRow}>
              <Text style={styles.measureVal}>
                +{m.numeric_value} {m.unit}
              </Text>
              <Text style={styles.measureDate}>
                {new Date(m.recorded_at).toLocaleDateString()}
              </Text>
            </View>
          ))}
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  chip: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  metricCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
  },
  metricValue: {
    ...TYPOGRAPHY.h1,
    color: COLORS.primaryDark,
  },
  metricLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.minHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  logBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  logBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  measureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  measureVal: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  measureDate: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
});
