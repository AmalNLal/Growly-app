// ============================================================================
// Screen 18 — Safety & Privacy (Phase 2)
// Required before enabling stranger discovery:
// - Enable/disable public discovery (adult-only)
// - Block and unblock users
// - Report harassment, spam, impersonation, or unsafe behavior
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
import { AppHeader, ErrorMessage } from '@/components';
import { useAppState } from '@/hooks/useAppState';
import { authService } from '@/services/authService';
import { safetyService } from '@/services/safetyService';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { UserReport } from '@/types/database';

export default function SafetyPrivacyScreen() {
  const router = useRouter();
  const { profile } = useAppState();
  const [blockTargetId, setBlockTargetId] = useState('');
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportReason, setReportReason] =
    useState<UserReport['reason']>('harassment');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blockedUsers = safetyService.getBlockedUsers();

  const handleToggleDiscovery = async () => {
    if (!profile) return;
    setError(null);
    try {
      await authService.updateProfile({
        discovery_enabled: !profile.discovery_enabled,
      });
      setFeedback(
        !profile.discovery_enabled
          ? 'Opt-in discovery enabled.'
          : 'Public discovery disabled.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update discovery');
    }
  };

  const handleBlockUser = () => {
    setError(null);
    if (!blockTargetId.trim()) return;
    try {
      safetyService.blockUser(blockTargetId.trim());
      setBlockTargetId('');
      setFeedback('User blocked. They can no longer discover or contact you.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to block user');
    }
  };

  const handleReport = () => {
    setError(null);
    if (!reportTargetId.trim()) return;
    try {
      safetyService.reportUserOrActivity({
        reportedUserId: reportTargetId.trim(),
        reason: reportReason,
      });
      setReportTargetId('');
      setFeedback('Report submitted to our moderation team.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Safety & Privacy"
        subtitle="Discovery, blocking & reporting"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ErrorMessage message={error} />
        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {/* Public Discovery Control */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Public Activity Discovery</Text>
              <Text style={styles.metaText}>
                Off by default. Only confirmed adults who opt in are visible in partner search. Precise live location is never shared.
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(profile?.discovery_enabled) }}
              onPress={handleToggleDiscovery}
              style={[
                styles.toggleBtn,
                profile?.discovery_enabled && styles.toggleBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  profile?.discovery_enabled && styles.toggleTextActive,
                ]}
              >
                {profile?.discovery_enabled ? 'Enabled' : 'Disabled'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Block a User */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Block an Account</Text>
          <View style={styles.row}>
            <TextInput
              value={blockTargetId}
              onChangeText={setBlockTargetId}
              placeholder="Enter user ID to block"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              accessibilityLabel="User ID to block"
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleBlockUser}
              style={styles.dangerBtn}
            >
              <Text style={styles.dangerBtnText}>Block</Text>
            </TouchableOpacity>
          </View>

          {blockedUsers.map((b) => (
            <View key={b.blocked_user_id} style={styles.blockedRow}>
              <Text style={styles.blockedName}>
                {b.blocked_display_name} ({b.blocked_user_id})
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => safetyService.unblockUser(b.blocked_user_id)}
              >
                <Text style={styles.unblockText}>Unblock</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* Report a User or Activity */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Report Unsafe Behavior</Text>
          <View style={styles.chipWrap}>
            {(
              ['harassment', 'spam', 'impersonation', 'unsafe_behavior'] as const
            ).map((r) => {
              const active = reportReason === r;
              return (
                <TouchableOpacity
                  key={r}
                  accessibilityRole="button"
                  onPress={() => setReportReason(r)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.toggleTextActive]}>
                    {r.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={[styles.row, { marginTop: SPACING.sm }]}>
            <TextInput
              value={reportTargetId}
              onChangeText={setReportTargetId}
              placeholder="Reported user or activity ID"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              accessibilityLabel="User or activity ID to report"
            />
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleReport}
              style={styles.primaryBtnSmall}
            >
              <Text style={styles.dangerBtnText}>Report</Text>
            </TouchableOpacity>
          </View>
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: 4,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  feedbackText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  toggleBtn: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.primary,
  },
  toggleText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  toggleTextActive: {
    color: COLORS.white,
    fontWeight: '700',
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
  dangerBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  primaryBtnSmall: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  dangerBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.white,
    fontWeight: '700',
  },
  blockedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    marginTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  blockedName: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  unblockText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primary,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginVertical: SPACING.xs,
  },
  chip: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
  },
  chipText: {
    ...TYPOGRAPHY.small,
    color: COLORS.text,
  },
});
