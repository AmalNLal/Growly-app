// ============================================================================
// Screen 13 — Activity Details & Backup Buddy Recovery (Phase 2)
// Supports requesting to join, accepting/declining, cancelling participation,
// and Backup Buddy options if an existing buddy cancels.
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
import { AppHeader, CATEGORY_ICONS, EmptyState } from '@/components';
import {
  BackupBuddyRecoveryOptions,
  matchingService,
} from '@/features/discovery/matchingService';
import { useAppState } from '@/hooks/useAppState';
import { devStore } from '@/services/devStore';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function ActivityDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAppState();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupOptions, setBackupOptions] =
    useState<BackupBuddyRecoveryOptions | null>(null);

  const offer = id ? devStore.state.activityOffers.get(id) : undefined;
  if (!offer || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Activity not found"
          description="Return to Discover to browse open activities."
          actionLabel="Back to Discover"
          onAction={() => router.replace('/(tabs)/discover')}
        />
      </SafeAreaView>
    );
  }

  const handleRequestJoin = () => {
    try {
      matchingService.requestToJoinActivity(offer.id, profile.id);
      setStatusMessage('Join request sent! Mutual confirmation is required.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not request');
    }
  };

  const handleSimulateBuddyCancel = () => {
    const recovery = matchingService.handlePartnerCancellation({
      activityId: offer.id,
      cancelledByUserId: offer.organizer_id,
      affectedUserId: profile.id,
    });
    setBackupOptions(recovery);
    setStatusMessage(
      'Your buddy had to cancel — your goal remains active! Pick a backup option below.'
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Activity Details"
        subtitle={`Status: ${offer.availability_status}`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {statusMessage ? (
          <Text style={styles.statusText}>{statusMessage}</Text>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.title}>
            {CATEGORY_ICONS[offer.category]} {offer.activity_title}
          </Text>
          <Text style={styles.metaText}>
            Organizer: {offer.organizer_name} • Level: {offer.experience_level}
          </Text>
          <Text style={styles.metaText}>
            Mode: {offer.mode === 'online' ? 'Online Meeting' : `In-person (${offer.venue_name || 'Approved Venue'})`}
          </Text>
          <Text style={styles.metaText}>
            Scheduled: {new Date(offer.scheduled_start).toLocaleString()}
          </Text>
          <Text style={styles.metaText}>
            Participants: {offer.participant_count}/{offer.capacity}
          </Text>

          {offer.availability_status === 'available' ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleRequestJoin}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Request to Join</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleSimulateBuddyCancel}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>
              Partner Cancelled? See Backup Options
            </Text>
          </TouchableOpacity>
        </View>

        {/* Flow E: Backup Buddy Recovery Options */}
        {backupOptions ? (
          <View style={styles.backupCard}>
            <Text style={styles.sectionTitle}>
              🌱 Keep Going — Backup Options
            </Text>
            <Text style={styles.metaText}>
              Your goal belongs to you. Choose how you want to complete this session:
            </Text>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.replace('/(tabs)')}
              style={styles.optionItem}
            >
              <Text style={styles.optionTitle}>
                1. {backupOptions.soloAlternative.title}
              </Text>
              <Text style={styles.metaText}>
                Complete independently right from Today
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/discover/matches',
                  params: { category: offer.category },
                })
              }
              style={styles.optionItem}
            >
              <Text style={styles.optionTitle}>
                2. Find another available buddy ({backupOptions.alternativeBuddyMatches.length} opted-in)
              </Text>
              <Text style={styles.metaText}>
                Send a request only if you choose to
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push('/calendar')}
              style={styles.optionItem}
            >
              <Text style={styles.optionTitle}>3. Reschedule Session</Text>
              <Text style={styles.metaText}>Move to another day on your calendar</Text>
            </TouchableOpacity>
          </View>
        ) : null}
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
  statusText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  backupCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  title: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primaryDark,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.lg,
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
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '600',
  },
  optionItem: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
  },
  optionTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
});
