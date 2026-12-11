// ============================================================================
// Screen 15 — Rewards (Phase 2)
// Supports Personal Rewards, Friends & Family Rewards, and Partner Rewards.
// Unlocks rewards when milestones are reached, and only marks fulfilled when
// explicitly confirmed by the user or supporter.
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
import { AppHeader, EmptyState, ErrorMessage, RewardCard } from '@/components';
import { rewardService } from '@/features/rewards/rewardService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { RewardType } from '@/types/database';

export default function RewardsScreen() {
  const router = useRouter();
  const { goals, rewards } = useAppState();
  const [title, setTitle] = useState('');
  const [rewardType, setRewardType] = useState<RewardType>('personal');
  const [requiredSessions, setRequiredSessions] = useState('4');
  const [error, setError] = useState<string | null>(null);

  const primaryGoal = goals[0];

  const handleCreateReward = () => {
    setError(null);
    if (!primaryGoal) {
      setError('Create a goal first to attach a milestone reward.');
      return;
    }
    try {
      rewardService.createReward({
        goalId: primaryGoal.id,
        rewardType,
        title: title.trim() || 'New book or dinner treat',
        requiredSessions: Number(requiredSessions) || 4,
      });
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create reward');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Rewards"
        subtitle="Celebrate meaningful milestones"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ErrorMessage message={error} />

        {/* Add Milestone Reward */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Promise a Milestone Reward</Text>
          <View style={styles.chipRow}>
            {(['personal', 'friends_family'] as RewardType[]).map((rt) => {
              const active = rewardType === rt;
              return (
                <TouchableOpacity
                  key={rt}
                  accessibilityRole="button"
                  onPress={() => setRewardType(rt)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {rt === 'personal' ? '🎁 Personal Reward' : '🤝 Friends & Family'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Finish reading challenge → Buy a hardcover book"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            accessibilityLabel="Reward title"
          />

          <TextInput
            value={requiredSessions}
            onChangeText={setRequiredSessions}
            keyboardType="numeric"
            placeholder="Sessions required (e.g. 4)"
            placeholderTextColor={COLORS.textMuted}
            style={[styles.input, { marginTop: SPACING.sm }]}
            accessibilityLabel="Required sessions count"
          />

          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleCreateReward}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Save Milestone Reward</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Your Milestone Rewards</Text>
        {rewards.length === 0 ? (
          <EmptyState
            icon="🎁"
            title="No rewards configured yet"
            description="Set a personal or family reward above to celebrate your next milestone."
          />
        ) : (
          rewards.map((r) => (
            <RewardCard
              key={r.id}
              reward={r}
              onMarkFulfilled={() => rewardService.markRewardFulfilled(r.id)}
            />
          ))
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
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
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
  input: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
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
});
