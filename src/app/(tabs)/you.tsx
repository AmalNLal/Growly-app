// ============================================================================
// Screen 17 — You / Profile / Settings
// Purpose: Display profile, personal achievements, shortcuts to Progress,
// Rewards, Safety & Privacy, data export, account deletion, and sign out.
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
import { AppHeader, BuddyAvatar, ConfirmationSheet, EmptyState, GoalCard } from '@/components';
import { habitService } from '@/features/habits/habitService';
import { useAppState } from '@/hooks/useAppState';
import { authService } from '@/services/authService';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function YouTabScreen() {
  const router = useRouter();
  const { profile, goals, rewards } = useAppState();
  const [timezone, setTimezone] = useState(profile?.timezone || 'UTC');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Not signed in"
          description="Sign in to view your profile, progress, and rewards."
          actionLabel="Sign In"
          onAction={() => router.replace('/(auth)/welcome')}
        />
      </SafeAreaView>
    );
  }

  const handleSaveTimezone = async () => {
    await authService.updateProfile({ timezone: timezone.trim() || 'UTC' });
    setStatusMessage('Time zone updated.');
  };

  const handleExportData = async () => {
    const exported = await authService.exportUserData();
    setStatusMessage(
      `Exported ${Array.isArray(exported.goals) ? exported.goals.length : 0} goals and check-in history.`
    );
  };

  const handleDeleteAccount = async () => {
    setConfirmDelete(false);
    await authService.deleteAccount();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="You" subtitle="Profile, progress & settings" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Summary Card */}
        <View style={styles.profileCard}>
          <BuddyAvatar name={profile.display_name} size={56} />
          <View style={{ marginLeft: SPACING.md, flex: 1 }}>
            <Text style={styles.nameText}>{profile.display_name}</Text>
            <Text style={styles.metaText}>
              Joined {new Date(profile.created_at).toLocaleDateString()} • {profile.timezone}
            </Text>
          </View>
        </View>

        {statusMessage ? (
          <Text style={styles.statusText}>{statusMessage}</Text>
        ) : null}

        {/* Quick Shortcuts */}
        <View style={styles.shortcutGrid}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push('/progress')}
            style={styles.shortcutCard}
          >
            <Text style={styles.shortcutEmoji}>📈</Text>
            <Text style={styles.shortcutTitle}>Progress</Text>
            <Text style={styles.metaText}>{goals.length} active goals</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push('/rewards')}
            style={styles.shortcutCard}
          >
            <Text style={styles.shortcutEmoji}>🎁</Text>
            <Text style={styles.shortcutTitle}>Rewards</Text>
            <Text style={styles.metaText}>{rewards.length} milestones</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push('/safety')}
            style={styles.shortcutCard}
          >
            <Text style={styles.shortcutEmoji}>🛡️</Text>
            <Text style={styles.shortcutTitle}>Safety &amp; Privacy</Text>
            <Text style={styles.metaText}>Discovery &amp; blocks</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push('/notifications')}
            style={styles.shortcutCard}
          >
            <Text style={styles.shortcutEmoji}>🔔</Text>
            <Text style={styles.shortcutTitle}>Notifications</Text>
            <Text style={styles.metaText}>Quiet hours</Text>
          </TouchableOpacity>
        </View>

        {/* Active Goals List */}
        <Text style={styles.sectionTitle}>Your Goals</Text>
        {goals.map((g) => {
          const prog = habitService.calculateGoalProgress(g.id);
          return (
            <GoalCard
              key={g.id}
              goal={g}
              consistencyPercent={prog.weeklyConsistencyPercent}
              onPress={() => router.push(`/goals/${g.id}`)}
            />
          );
        })}

        {/* Settings & Account Controls */}
        <View style={styles.settingsCard}>
          <Text style={styles.sectionTitle}>Time Zone</Text>
          <View style={styles.row}>
            <TextInput
              value={timezone}
              onChangeText={setTimezone}
              style={styles.input}
              accessibilityLabel="Time Zone"
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleSaveTimezone}
              style={styles.smallBtn}
            >
              <Text style={styles.smallBtnText}>Save</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleExportData}
            style={styles.MenuAction}
          >
            <Text style={styles.menuActionText}>📦 Export My Data</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={async () => {
              await authService.signOut();
              router.replace('/(auth)/welcome');
            }}
            style={styles.MenuAction}
          >
            <Text style={styles.menuActionText}>🚪 Sign Out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setConfirmDelete(true)}
            style={styles.MenuAction}
          >
            <Text style={[styles.menuActionText, { color: COLORS.danger }]}>
              🗑️ Delete Account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ConfirmationSheet
        visible={confirmDelete}
        title="Delete your account?"
        message="This permanently removes your profile, goals, check-ins, and circle memberships."
        confirmLabel="Delete Account"
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDelete(false)}
      />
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  nameText: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  shortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  shortcutCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  shortcutEmoji: {
    fontSize: 22,
  },
  shortcutTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
    marginTop: 4,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginVertical: SPACING.sm,
  },
  settingsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginTop: SPACING.md,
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
  smallBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  smallBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.white,
    fontWeight: '700',
  },
  MenuAction: {
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  menuActionText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
});
