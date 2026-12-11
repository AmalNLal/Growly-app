// ============================================================================
// Screen 9 — Circle (Friends and Family Dashboard)
// Purpose: Allow close friends and family to support each other across
// different goals with 1-tap encouragement and zero leaderboard pressure.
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
import { AppHeader, CircleMemberCard, EmptyState, ErrorMessage } from '@/components';
import { circleService } from '@/features/circles/circleService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function CircleTabScreen() {
  const router = useRouter();
  const { profile, circles } = useAppState();
  const [newCircleName, setNewCircleName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Sign in to view your Circle"
          description="Connect with friends or family for gentle accountability."
          actionLabel="Sign In"
          onAction={() => router.replace('/(auth)/welcome')}
        />
      </SafeAreaView>
    );
  }

  const sharedGoals = circleService.getVisibleGoalsForViewer(profile.id);

  const handleCreateCircle = () => {
    setError(null);
    try {
      const circle = circleService.createCircle(newCircleName || 'Family & Friends');
      setNewCircleName('');
      router.push(`/circles/${circle.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create circle');
    }
  };

  const handleAcceptInvite = () => {
    setError(null);
    try {
      const member = circleService.acceptInvitationByToken(inviteCode);
      setInviteCode('');
      setFeedback('Joined circle!');
      router.push(`/circles/${member.circle_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Your Circle"
        subtitle="Support without pressure"
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ErrorMessage message={error} />
        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {/* Create or Join Circle Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Create a Private Circle</Text>
          <View style={styles.row}>
            <TextInput
              value={newCircleName}
              onChangeText={setNewCircleName}
              placeholder="e.g. Morning Crew or Family"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              accessibilityLabel="New circle name"
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleCreateCircle}
              style={styles.primaryBtnSmall}
            >
              <Text style={styles.primaryBtnText}>Create</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: SPACING.md }]}>
            Have an Invite Code?
          </Text>
          <View style={styles.row}>
            <TextInput
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder="Paste GRW-XXXXXX code"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              style={styles.input}
              accessibilityLabel="Invitation code"
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleAcceptInvite}
              style={styles.secondaryBtnSmall}
            >
              <Text style={styles.secondaryBtnText}>Join</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Circles */}
        <Text style={styles.sectionTitle}>My Circles</Text>
        {circles.length === 0 ? (
          <EmptyState
            icon="🤝"
            title="No circles yet"
            description="Create a private circle above and invite 1–5 close people."
          />
        ) : (
          circles.map((circle) => {
            const members = circleService.getCircleMembers(circle.id);
            return (
              <View key={circle.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>🤝 {circle.name}</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => router.push(`/circles/${circle.id}`)}
                    style={styles.secondaryBtnSmall}
                  >
                    <Text style={styles.secondaryBtnText}>Manage & Invite</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.cardSubtitle}>
                  {members.length} active member(s)
                </Text>

                {members
                  .filter((m) => m.user_id !== profile.id)
                  .map((member) => {
                    const memberGoal = sharedGoals.find(
                      (g) => g.ownerId === member.user_id
                    );
                    return (
                      <CircleMemberCard
                        key={`${member.circle_id}-${member.user_id}`}
                        member={member}
                        goalSummary={
                          memberGoal
                            ? `${memberGoal.title} • ${memberGoal.weeklyConsistencyPercent}% consistency`
                            : 'Personal goals private'
                        }
                        onSendEncouragement={(preset) => {
                          circleService.sendEncouragement({
                            recipientUserId: member.user_id,
                            presetMessage: preset,
                            goalId: memberGoal?.goalId,
                          });
                          setFeedback(`Sent "${preset}" to ${member.display_name}!`);
                        }}
                      />
                    );
                  })}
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
  cardSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: TOUCH_TARGET.minHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  primaryBtnSmall: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  secondaryBtnSmall: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    minHeight: 40,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '600',
  },
  feedbackText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
});
