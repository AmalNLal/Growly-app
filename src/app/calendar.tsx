// ============================================================================
// Screen 7 — Calendar
// Provides week view by default, optional month view toggle, completion
// indicators, and one-tap rescheduling controls without duplicate sessions.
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
import { useRouter } from 'expo-router';
import { AppHeader, CATEGORY_ICONS, EmptyState, WeeklyCalendar } from '@/components';
import { habitService } from '@/features/habits/habitService';
import { useAppState } from '@/hooks/useAppState';
import { devStore } from '@/services/devStore';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function CalendarScreen() {
  const router = useRouter();
  const { profile } = useAppState();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');

  const allSessions = Array.from(devStore.state.habitSessions.values()).filter((s) => {
    const goal = devStore.state.goals.get(s.goal_id);
    return goal && goal.user_id === profile?.id && s.status !== 'rescheduled';
  });

  // Build 7-day strip
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const daySessions = allSessions.filter((s) => s.scheduled_start.slice(0, 10) === iso);
    return {
      dateIso: iso,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      hasSession: daySessions.length > 0,
      completed:
        daySessions.length > 0 &&
        daySessions.every(
          (s) => s.status === 'completed' || s.status === 'partially_completed'
        ),
    };
  });

  const sessionsForSelectedDay = allSessions.filter(
    (s) => s.scheduled_start.slice(0, 10) === selectedDateIso
  );

  const handleReschedulePlusOneDay = (sessionId: string, currentStart: string) => {
    const nextDate = new Date(new Date(currentStart).getTime() + 24 * 60 * 60 * 1000);
    habitService.rescheduleSession({
      sessionId,
      newStartIso: nextDate.toISOString(),
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Calendar"
        subtitle={`Time zone: ${profile?.timezone || 'UTC'}`}
        onBack={() => router.back()}
        rightActionLabel={viewMode === 'week' ? 'Month View' : 'Week View'}
        onRightAction={() => setViewMode(viewMode === 'week' ? 'month' : 'week')}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <WeeklyCalendar
          selectedDateIso={selectedDateIso}
          onSelectDate={setSelectedDateIso}
          days={weekDays}
        />

        {viewMode === 'month' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>30-Day Overview</Text>
            <Text style={styles.metaText}>
              {allSessions.length} total sessions scheduled across your active goals.
            </Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Sessions on {selectedDateIso}</Text>
        {sessionsForSelectedDay.length === 0 ? (
          <EmptyState
            icon="📅"
            title="No sessions scheduled on this day"
            description="Select another date above or add a new goal."
          />
        ) : (
          sessionsForSelectedDay.map((sess) => {
            const goal = devStore.state.goals.get(sess.goal_id);
            const task = devStore.state.habitTasks.get(sess.task_id);
            if (!goal || !task) return null;

            return (
              <View key={sess.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.cardTitle}>
                      {CATEGORY_ICONS[goal.category]} {task.title}
                    </Text>
                    <Text style={styles.metaText}>
                      {task.estimated_duration} min • Status: {sess.status}
                    </Text>
                  </View>
                  {sess.status === 'upcoming' || sess.status === 'missed' ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() =>
                        handleReschedulePlusOneDay(sess.id, sess.scheduled_start)
                      }
                      style={styles.reschedBtn}
                    >
                      <Text style={styles.reschedBtnText}>Move +1 Day</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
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
  cardTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reschedBtn: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
  },
  reschedBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
});
