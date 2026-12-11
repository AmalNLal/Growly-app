// ============================================================================
// Screen 16 — Notifications
// Simple notification center with read/unread status, quiet hours toggle,
// and deep links to relevant screens.
// ============================================================================

import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader, EmptyState, NotificationItem } from '@/components';
import { notificationService } from '@/features/notifications/notificationService';
import { useAppState } from '@/hooks/useAppState';
import { authService } from '@/services/authService';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, preferences } = useAppState();

  const toggleQuietHours = async () => {
    if (!preferences) return;
    await authService.updatePreferences({
      quiet_hours: {
        ...preferences.quiet_hours,
        enabled: !preferences.quiet_hours.enabled,
      },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Notifications"
        onBack={() => router.back()}
        rightActionLabel="Mark All Read"
        onRightAction={() => notificationService.markAllAsRead()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Quiet Hours Banner */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>🌙 Quiet Hours (22:00 – 07:00)</Text>
              <Text style={styles.metaText}>
                Suppress push alerts during rest hours.
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(preferences?.quiet_hours.enabled) }}
              onPress={toggleQuietHours}
              style={[
                styles.toggleBtn,
                preferences?.quiet_hours.enabled && styles.toggleBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  preferences?.quiet_hours.enabled && styles.toggleTextActive,
                ]}
              >
                {preferences?.quiet_hours.enabled ? 'On' : 'Off'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {notifications.length === 0 ? (
          <EmptyState
            icon="🔔"
            title="All caught up"
            description="Reminders, buddy invitations, and milestone unlocks appear here."
          />
        ) : (
          notifications.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              onPress={() => {
                notificationService.markAsRead(n.id);
              }}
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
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
  toggleText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  toggleTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
});
