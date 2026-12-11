// ============================================================================
// Screen 5 — Today (Main Dashboard)
// Visually calm, minimal text, 1-tap habit completion, bottom sheet for
// timer/notes/fallback, Recovery Mode access, floating "+" goal button,
// and subtle AI Coach pill without adding a 5th tab.
// ============================================================================

import React, { useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppHeader,
  EmptyState,
  HabitChecklistItem,
  ProgressRing,
  RecoveryOptionsSheet,
} from '@/components';
import { coachService } from '@/features/coach/coachService';
import { habitService, TodayHabitItem } from '@/features/habits/habitService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function TodayScreen() {
  const router = useRouter();
  const { profile, todayDashboard, goals, unreadNotificationsCount } = useAppState();
  const [selectedItem, setSelectedItem] = useState<TodayHabitItem | null>(null);
  const [recoveryItem, setRecoveryItem] = useState<TodayHabitItem | null>(null);
  const [notes, setNotes] = useState('');
  const [customMinutes, setCustomMinutes] = useState('');

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <EmptyState
            icon="🌱"
            title="Welcome to Growly"
            description="Sign in to start your daily habit rhythm."
            actionLabel="Sign In"
            onAction={() => router.replace('/(auth)/welcome')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const handleOneTapToggle = (item: TodayHabitItem) => {
    const isAlreadyDone =
      item.session.status === 'completed' ||
      item.session.status === 'partially_completed';

    habitService.recordSessionCheckin({
      sessionId: item.session.id,
      completionType: isAlreadyDone ? 'skipped' : 'completed',
      durationCompleted: isAlreadyDone ? 0 : item.task.estimated_duration,
    });
  };

  const handleCompleteFromSheet = (useFallback: boolean) => {
    if (!selectedItem) return;
    const duration = useFallback
      ? selectedItem.fallbackTask?.estimated_duration || 5
      : Number(customMinutes) || selectedItem.task.estimated_duration;

    habitService.recordSessionCheckin({
      sessionId: selectedItem.session.id,
      completionType: useFallback ? 'partially_completed' : 'completed',
      durationCompleted: duration,
      usedFallback: useFallback,
      notes: notes.trim() || undefined,
    });
    setSelectedItem(null);
    setNotes('');
    setCustomMinutes('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title={`Hi, ${profile.display_name}`}
        subtitle={todayDashboard.dateLabel}
        unreadCount={unreadNotificationsCount}
        onPressNotifications={() => router.push('/notifications')}
        rightActionLabel="📅 Calendar"
        onRightAction={() => router.push('/calendar')}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ProgressRing
          percentage={todayDashboard.completionPercentage}
          completedCount={todayDashboard.completedCount}
          totalCount={todayDashboard.totalCount}
          label="Your rhythm today"
        />

        {/* Subtle AI Coach & Recovery Bar */}
        <View style={styles.quickBar}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open AI Coach"
            onPress={() => router.push('/coach')}
            style={styles.coachPill}
          >
            <Text style={styles.coachPillText}>✨ AI Coach</Text>
          </TouchableOpacity>

          {todayDashboard.missedSessionsNeedingRecovery.length > 0 ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Open Recovery Mode"
              onPress={() =>
                setRecoveryItem(todayDashboard.missedSessionsNeedingRecovery[0])
              }
              style={styles.recoveryPill}
            >
              <Text style={styles.recoveryPillText}>
                🌱 Recover ({todayDashboard.missedSessionsNeedingRecovery.length})
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>
          {todayDashboard.items.length === 1 ? 'Your small action' : 'Small actions for today'}
        </Text>

        {todayDashboard.items.length === 0 ? (
          <EmptyState
            icon="☀️"
            title={goals.length === 0 ? 'Create your first goal' : 'No habits scheduled today'}
            description={
              goals.length === 0
                ? 'Choose one small habit. We’ll turn it into a plan you can keep.'
                : 'Enjoy your rest day or add another habit.'
            }
            actionLabel="Build a Habit"
            onAction={() => router.push('/goals/create')}
          />
        ) : (
          todayDashboard.items.map((item) => (
            <HabitChecklistItem
              key={item.session.id}
              title={item.task.title}
              category={item.goal.category}
              durationMinutes={item.task.estimated_duration}
              status={item.session.status}
              onToggleComplete={() => handleOneTapToggle(item)}
              onOpenOptions={() => {
                setSelectedItem(item);
                setCustomMinutes(String(item.task.estimated_duration));
              }}
            />
          ))
        )}
      </ScrollView>

      {/* Floating "+" Action for creating another goal */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Create a new goal"
        onPress={() => router.push('/goals/create')}
        style={styles.fab}
      >
        <Text style={styles.fabText}>＋</Text>
      </TouchableOpacity>

      {/* Small Bottom Sheet for Timer, Notes, Outcome Measurement, or Fallback */}
      <Modal visible={Boolean(selectedItem)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <Text style={styles.sheetTitle}>{selectedItem?.task.title}</Text>
            <Text style={styles.sheetSubtitle}>
              Target: {selectedItem?.task.estimated_duration} min
            </Text>

            <Text style={styles.inputLabel}>Duration completed (minutes)</Text>
            <TextInput
              value={customMinutes}
              onChangeText={setCustomMinutes}
              keyboardType="numeric"
              style={styles.input}
              accessibilityLabel="Duration completed in minutes"
            />

            <Text style={styles.inputLabel}>Short note (optional)</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="How did it feel?"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              accessibilityLabel="Session notes"
            />

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => handleCompleteFromSheet(false)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>✓ I did it</Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => handleCompleteFromSheet(true)}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>
                🌱 Do the small version
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                if (selectedItem) {
                  const goalId = selectedItem.goal.id;
                  setSelectedItem(null);
                  router.push(`/goals/${goalId}`);
                }
              }}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>Adjust this habit</Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setSelectedItem(null)}
              style={styles.closeBtn}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Recovery Mode Sheet */}
      <RecoveryOptionsSheet
        visible={Boolean(recoveryItem)}
        habitTitle={recoveryItem?.task.title || 'Habit'}
        fallbackTitle={
          recoveryItem?.fallbackTask?.title || '5-minute quick version'
        }
        onSelectOption={(option) => {
          if (recoveryItem) {
            coachService.executeRecoveryAction({
              sessionId: recoveryItem.session.id,
              option,
            });
          }
          setRecoveryItem(null);
        }}
        onClose={() => setRecoveryItem(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: 96,
  },
  quickBar: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  coachPill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
  },
  coachPillText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  recoveryPill: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
  },
  recoveryPillText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '700',
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  fab: {
    position: 'absolute',
    right: SPACING.xl,
    bottom: SPACING.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 52, 75, 0.45)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.xl,
  },
  sheetTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
  },
  sheetSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  inputLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    marginTop: SPACING.sm,
    marginBottom: 4,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: TOUCH_TARGET.minHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  secondaryBtn: {
    backgroundColor: COLORS.secondarySurface,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  secondaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  closeBtn: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  closeBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
});
