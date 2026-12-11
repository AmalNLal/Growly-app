// ============================================================================
// Screen 10 — Circle Details
// Allows creating invitation tokens, viewing members, sharing selected goals
// per goal (joining a circle never automatically reveals all personal goals),
// and leaving the circle.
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
import { AppHeader, CircleMemberCard, EmptyState } from '@/components';
import { circleService } from '@/features/circles/circleService';
import { useAppState } from '@/hooks/useAppState';
import { devStore } from '@/services/devStore';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function CircleDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, goals } = useAppState();
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const circle = id ? devStore.state.circles.get(id) : undefined;
  if (!circle || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Circle not found"
          description="Return to your Circle dashboard."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const members = circleService.getCircleMembers(circle.id, profile.id);
  const visibleGoals = circleService.getVisibleGoalsForViewer(profile.id, circle.id);

  const handleGenerateInvite = () => {
    const inv = circleService.createInvitation({ circleId: circle.id });
    setGeneratedToken(inv.token);
  };

  const toggleGoalSharedWithCircle = (goalId: string, currentlyShared: boolean) => {
    circleService.setGoalSharing({
      goalId,
      visibility: currentlyShared ? 'private' : 'circle',
      circleId: currentlyShared ? undefined : circle.id,
    });
    setStatusMsg(
      currentlyShared
        ? 'Goal set back to Private.'
        : `Goal shared with ${circle.name}.`
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title={circle.name}
        subtitle={`${members.length} member(s)`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}

        {/* Invite Section */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Invite Friends or Family</Text>
          <Text style={styles.metaText}>
            Share a single-use code with someone you trust.
          </Text>
          {generatedToken ? (
            <View style={styles.tokenBox}>
              <Text style={styles.tokenText}>{generatedToken}</Text>
            </View>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleGenerateInvite}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Generate Invite Code</Text>
          </TouchableOpacity>
        </View>

        {/* Per-Goal Privacy Control for this Circle */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Choose Which Goals to Share</Text>
          <Text style={styles.metaText}>
            Joining a circle never reveals your goals automatically. Toggle only what you want this circle to see:
          </Text>
          {goals.map((g) => {
            const isSharedHere = devStore.state.goalShares.some(
              (gs) => gs.goal_id === g.id && gs.circle_id === circle.id
            );
            return (
              <View key={g.id} style={styles.goalShareRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalTitle}>{g.title}</Text>
                  <Text style={styles.metaText}>
                    Current: {isSharedHere ? `Shared with ${circle.name}` : 'Private'}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="switch"
                  accessibilityState={{ checked: isSharedHere }}
                  onPress={() => toggleGoalSharedWithCircle(g.id, isSharedHere)}
                  style={[styles.toggleBtn, isSharedHere && styles.toggleBtnActive]}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      isSharedHere && styles.toggleBtnTextActive,
                    ]}
                  >
                    {isSharedHere ? 'Shared' : 'Private'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* Circle Members */}
        <Text style={styles.sectionTitle}>Members</Text>
        {members.map((m) => {
          const shared = visibleGoals.find((vg) => vg.ownerId === m.user_id);
          return (
            <CircleMemberCard
              key={m.user_id}
              member={m}
              goalSummary={
                shared
                  ? `${shared.title} (${shared.weeklyConsistencyPercent}% consistency)`
                  : 'Goals kept private'
              }
              onSendEncouragement={(preset) => {
                circleService.sendEncouragement({
                  recipientUserId: m.user_id,
                  presetMessage: preset,
                });
                setStatusMsg(`Sent encouragement to ${m.display_name}!`);
              }}
            />
          );
        })}

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            circleService.leaveCircle(circle.id);
            router.replace('/(tabs)/circle');
          }}
          style={styles.leaveBtn}
        >
          <Text style={styles.leaveBtnText}>Leave Circle</Text>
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
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: 4,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  statusText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  tokenBox: {
    backgroundColor: COLORS.accent,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginVertical: SPACING.sm,
  },
  tokenText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    letterSpacing: 1,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  goalShareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  goalTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  toggleBtn: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.primary,
  },
  toggleBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  toggleBtnTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  leaveBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  leaveBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.danger,
  },
});
