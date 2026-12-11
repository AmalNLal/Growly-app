// ============================================================================
// Screen 11 — Discover (Phase 2)
// Purpose: Help users find people and activities aligned with their interests.
// Only displays users who explicitly opted into discovery, never accesses
// precise live location, and offers helpful alternatives when nobody matches.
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
import { ActivityCard, AppHeader, CATEGORY_ICONS, EmptyState } from '@/components';
import { matchingService } from '@/features/discovery/matchingService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { GoalCategory } from '@/types/database';

const DISCOVER_CATEGORIES: Array<{ key: GoalCategory; label: string }> = [
  { key: 'read', label: 'Reading' },
  { key: 'run', label: 'Running' },
  { key: 'swim', label: 'Swimming' },
  { key: 'exercise', label: 'Gym & Home Workout' },
  { key: 'cook', label: 'Cooking' },
  { key: 'study', label: 'Studying & Focus' },
  { key: 'language', label: 'Language Learning' },
];

export default function DiscoverTabScreen() {
  const router = useRouter();
  const { profile } = useAppState();
  const [selectedCategory, setSelectedCategory] = useState<GoalCategory>('swim');
  const [modeFilter, setModeFilter] = useState<'online' | 'in_person' | undefined>(
    undefined
  );

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState
          title="Sign in to explore activities"
          description="Find compatible activity buddies or join small sessions."
          actionLabel="Sign In"
          onAction={() => router.replace('/(auth)/welcome')}
        />
      </SafeAreaView>
    );
  }

  const searchResult = matchingService.findMatches(
    {
      category: selectedCategory,
      mode: modeFilter,
    },
    profile.id
  );

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="Discover"
        subtitle="Find a buddy or join an activity"
        rightActionLabel="🛡️ Safety"
        onRightAction={() => router.push('/safety')}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!profile.discovery_enabled ? (
          <View style={styles.safetyNotice}>
            <Text style={styles.noticeTitle}>🔒 Discovery is currently private</Text>
            <Text style={styles.noticeSubtitle}>
              Your profile is hidden from public matching. You can enable opt-in discovery in Safety &amp; Privacy settings.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push('/safety')}
              style={styles.enableBtn}
            >
              <Text style={styles.enableBtnText}>Manage Discovery Settings</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Activity Categories</Text>
        <View style={styles.chipWrap}>
          {DISCOVER_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedCategory(cat.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {CATEGORY_ICONS[cat.key]} {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Mode</Text>
        <View style={styles.chipWrap}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setModeFilter(undefined)}
            style={[styles.chip, !modeFilter && styles.chipActive]}
          >
            <Text style={[styles.chipText, !modeFilter && styles.chipTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setModeFilter('online')}
            style={[styles.chip, modeFilter === 'online' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                modeFilter === 'online' && styles.chipTextActive,
              ]}
            >
              💻 Online
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setModeFilter('in_person')}
            style={[styles.chip, modeFilter === 'in_person' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                modeFilter === 'in_person' && styles.chipTextActive,
              ]}
            >
              📍 Approved Venue
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/discover/matches',
                params: { category: selectedCategory },
              })
            }
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Find a Buddy</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Available Sessions</Text>
        {searchResult.matches.length === 0 ? (
          <View style={styles.altCard}>
            <Text style={styles.altTitle}>
              No live {selectedCategory} partners at this exact moment
            </Text>
            <Text style={styles.noticeSubtitle}>
              Don&apos;t let that pause your habit. Pick an alternative below:
            </Text>
            {searchResult.emptyStateAlternatives.map((alt) => (
              <TouchableOpacity
                key={alt.type}
                accessibilityRole="button"
                onPress={() => router.push('/(tabs)')}
                style={styles.altItem}
              >
                <Text style={styles.altItemTitle}>→ {alt.title}</Text>
                <Text style={styles.noticeSubtitle}>{alt.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          searchResult.matches.map((m) => (
            <ActivityCard
              key={m.offer.id}
              offer={m.offer}
              onPress={() => router.push(`/activities/${m.offer.id}`)}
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
  safetyNotice: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  noticeTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  noticeSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  enableBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    marginTop: SPACING.sm,
  },
  enableBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '700',
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  chipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  actionRow: {
    marginVertical: SPACING.md,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  altCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  altTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  altItem: {
    backgroundColor: COLORS.secondarySurface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  altItemTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primaryDark,
  },
});
