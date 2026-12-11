// ============================================================================
// Screen 12 — Match Results (Phase 2)
// Displays compact matching cards ranked deterministically by compatibility.
// When no matches exist, provides helpful solo or rescheduling alternatives.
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
import { AppHeader, MatchCard } from '@/components';
import { matchingService } from '@/features/discovery/matchingService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { GoalCategory } from '@/types/database';

export default function MatchResultsScreen() {
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category?: GoalCategory }>();
  const { profile } = useAppState();
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedCategory: GoalCategory = category || 'swim';
  const results = profile
    ? matchingService.findMatches({ category: selectedCategory }, profile.id)
    : { matches: [], emptyStateAlternatives: [] };

  const handleRequest = (activityId: string, hostName: string) => {
    try {
      matchingService.requestToJoinActivity(activityId);
      setFeedback(`Request sent to ${hostName}. Waiting for mutual confirmation.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to send request');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Compatible Partners"
        subtitle={`Activity: ${selectedCategory}`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {results.matches.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              No compatible {selectedCategory} partners available right now
            </Text>
            <Text style={styles.emptyDesc}>
              You never have to miss your habit when no partner is around:
            </Text>
            {results.emptyStateAlternatives.map((alt) => (
              <TouchableOpacity
                key={alt.type}
                accessibilityRole="button"
                onPress={() => router.replace('/(tabs)')}
                style={styles.altBtn}
              >
                <Text style={styles.altBtnTitle}>{alt.title}</Text>
                <Text style={styles.emptyDesc}>{alt.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          results.matches.map((m) => (
            <MatchCard
              key={m.offer.id}
              offer={m.offer}
              reasons={m.compatibilityReasons}
              onRequestJoin={() =>
                handleRequest(m.offer.id, m.offer.organizer_name)
              }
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
  feedbackText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.md,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
  },
  emptyDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  altBtn: {
    backgroundColor: COLORS.secondarySurface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
  },
  altBtnTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primaryDark,
  },
});
