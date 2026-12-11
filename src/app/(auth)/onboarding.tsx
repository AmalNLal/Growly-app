// ============================================================================
// Screen 2 — Onboarding
// Purpose: Personalize experience with maximum 3 short questions and chips.
// Never forces users to connect friends during onboarding.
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
import { authService } from '@/services/authService';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { ObstacleType } from '@/types/database';

const FOCUS_OPTIONS = [
  'Read books',
  'Learn a language',
  'Exercise & fitness',
  'Swim or run',
  'Cook healthy meals',
  'Coding & study',
];

const TIME_OPTIONS = [10, 15, 20, 30, 45];

const OBSTACLE_OPTIONS: Array<{ key: ObstacleType; label: string }> = [
  { key: 'forget', label: 'I forget' },
  { key: 'busy', label: 'I get busy' },
  { key: 'lose_motivation', label: 'I lose motivation' },
  { key: 'no_results', label: "I don't see results" },
  { key: 'partner_cancels', label: 'My partner cancels' },
  { key: 'dont_know_where_to_start', label: "I don't know where to start" },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [selectedFocus, setSelectedFocus] = useState<string[]>(['Read books']);
  const [dailyMinutes, setDailyMinutes] = useState<number>(15);
  const [selectedObstacles, setSelectedObstacles] = useState<ObstacleType[]>(['busy']);
  const [accountabilityMode, setAccountabilityMode] = useState<'solo' | 'social'>('solo');

  const toggleFocus = (item: string) => {
    setSelectedFocus((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const toggleObstacle = (key: ObstacleType) => {
    setSelectedObstacles((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const handleFinish = async () => {
    await authService.completeOnboarding({
      improvementFocus: selectedFocus,
      dailyMinutes,
      obstacles: selectedObstacles,
      accountabilityMode,
    });
    router.replace('/goals/create');
  };

  const handleSkip = async () => {
    await authService.completeOnboarding({
      improvementFocus: selectedFocus,
      dailyMinutes,
      obstacles: selectedObstacles,
      accountabilityMode,
    });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Let&apos;s make this easy</Text>
        <Text style={styles.subtitle}>A few quick answers help us build a habit you can actually keep.</Text>

        {/* Question 1 */}
        <Text style={styles.questionTitle}>1. What would you like to improve?</Text>
        <View style={styles.chipWrap}>
          {FOCUS_OPTIONS.map((item) => {
            const active = selectedFocus.includes(item);
            return (
              <TouchableOpacity
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => toggleFocus(item)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Question 2 */}
        <Text style={styles.questionTitle}>2. How much time can you usually dedicate?</Text>
        <View style={styles.chipWrap}>
          {TIME_OPTIONS.map((mins) => {
            const active = dailyMinutes === mins;
            return (
              <TouchableOpacity
                key={mins}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setDailyMinutes(mins)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {mins} min/day
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Question 3 */}
        <Text style={styles.questionTitle}>3. What usually stops you?</Text>
        <View style={styles.chipWrap}>
          {OBSTACLE_OPTIONS.map((obs) => {
            const active = selectedObstacles.includes(obs.key);
            return (
              <TouchableOpacity
                key={obs.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => toggleObstacle(obs.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {obs.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Optional preference */}
        <Text style={styles.questionTitle}>Optional: How would you like to start?</Text>
        <View style={styles.chipWrap}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setAccountabilityMode('solo')}
            style={[styles.chip, accountabilityMode === 'solo' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                accountabilityMode === 'solo' && styles.chipTextActive,
              ]}
            >
              🌱 Solo first
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setAccountabilityMode('social')}
            style={[styles.chip, accountabilityMode === 'social' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                accountabilityMode === 'social' && styles.chipTextActive,
              ]}
            >
              🤝 With friends or family
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Start using Growly"
          onPress={handleFinish}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Create my first habit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
          onPress={handleSkip}
          style={styles.skipBtn}
        >
          <Text style={styles.skipText}>I&apos;ll do this later</Text>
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
    padding: SPACING.xl,
  },
  title: {
    ...TYPOGRAPHY.h1,
    color: COLORS.text,
  },
  subtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: SPACING.lg,
  },
  questionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginTop: SPACING.lg,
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
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xxl,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  skipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
});
