// ============================================================================
// Screen 3 — Create Goal (Plus Flow G: Turning Inspiration into a Habit)
// Purpose: Let users create a meaningful goal with very little effort, or
// share/paste a YouTube video, article link, or description to prefill.
// A YouTube link shared into Growly arrives here as the `sharedUrl` param.
// ============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppHeader, CATEGORY_ICONS, ErrorMessage } from '@/components';
import { goalService } from '@/features/goals/goalService';
import { inspirationService, VideoInspiration } from '@/features/inspiration/inspirationService';
import { isYouTubeLink } from '@/features/inspiration/youtube';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { ExperienceLevel, GoalCategory } from '@/types/database';

const CATEGORIES: Array<{ key: GoalCategory; label: string }> = [
  { key: 'read', label: 'Read' },
  { key: 'learn', label: 'Learn' },
  { key: 'exercise', label: 'Exercise' },
  { key: 'swim', label: 'Swim' },
  { key: 'run', label: 'Run' },
  { key: 'cook', label: 'Cook' },
  { key: 'language', label: 'Language' },
  { key: 'coding', label: 'Coding' },
  { key: 'study', label: 'Study' },
  { key: 'other', label: 'Other' },
];

const WEEKDAYS = [
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
  { day: 0, label: 'S' },
];

export default function CreateGoalScreen() {
  const router = useRouter();
  const { sharedUrl } = useLocalSearchParams<{ sharedUrl?: string }>();
  const [video, setVideo] = useState<VideoInspiration | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showInspiration, setShowInspiration] = useState(false);
  const [inspirationInput, setInspirationInput] = useState('');
  const [category, setCategory] = useState<GoalCategory>('read');
  const [title, setTitle] = useState('');
  const [desiredOutcome, setDesiredOutcome] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('beginner');
  const [daysAvailable, setDaysAvailable] = useState<number[]>([1, 2, 3, 4, 5]);
  const [durationMinutes, setDurationMinutes] = useState<number>(20);
  const [error, setError] = useState<string | null>(null);

  const applyInspiration = useCallback(async (raw: string) => {
    if (!raw.trim()) return;
    setError(null);
    if (isYouTubeLink(raw)) {
      setLoadingVideo(true);
      try {
        const suggestion = await inspirationService.suggestFromLink(raw);
        if (suggestion) {
          setVideo(suggestion.video);
          setCategory(suggestion.category);
          setTitle(suggestion.suggestedTitle);
          setDesiredOutcome(suggestion.suggestedOutcome);
        }
      } finally {
        setLoadingVideo(false);
      }
      return;
    }
    setVideo(null);
    const suggestion = goalService.parseInspirationInput(raw);
    setCategory(suggestion.category);
    setTitle(suggestion.suggestedTitle);
    setDesiredOutcome(suggestion.suggestedOutcome);
  }, []);

  const handleApplyInspiration = () => applyInspiration(inspirationInput);

  // Video shared into Growly from the YouTube app (see ShareIntentHandler).
  useEffect(() => {
    if (typeof sharedUrl === 'string' && sharedUrl) {
      setInspirationInput(sharedUrl);
      applyInspiration(sharedUrl);
    }
  }, [sharedUrl, applyInspiration]);

  const toggleDay = (day: number) => {
    setDaysAvailable((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleCreatePlan = async () => {
    setError(null);
    try {
      const { goal, plan } = await goalService.createGoalAndGeneratePlan({
        title: title.trim() || `Practice ${category}`,
        category,
        desiredOutcome: desiredOutcome.trim() || `Build consistent ${category} habit`,
        sourceInspirationUrl: video?.url ?? (inspirationInput.trim() || undefined),
        experienceLevel,
        daysAvailable,
        preferredDurationMinutes: durationMinutes,
        reminderTime: '08:00',
      });

      router.push({
        pathname: '/goals/review-plan',
        params: { goalId: goal.id, planId: plan.id },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate plan');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader title="Build a Habit" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ErrorMessage message={error} />

        {loadingVideo ? (
          <View style={styles.videoCard}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.videoMeta}>Reading the video…</Text>
          </View>
        ) : video ? (
          <View style={styles.videoCard} accessibilityLabel={`Inspired by ${video.title ?? 'a YouTube video'}`}>
            <Image source={{ uri: video.thumbnailUrl }} style={styles.videoThumb} accessibilityIgnoresInvertColors />
            <View style={styles.videoCopy}>
              <Text style={styles.videoLabel}>Inspired by</Text>
              <Text style={styles.videoTitle} numberOfLines={2}>{video.title ?? 'YouTube video'}</Text>
              {video.channelName ? <Text style={styles.videoMeta}>{video.channelName}</Text> : null}
              {video.source === 'link_only' ? (
                <Text style={styles.videoMeta}>Couldn&apos;t read the details — describe the habit below.</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <Text style={styles.introTitle}>What small habit would you like to build?</Text>
        <Text style={styles.introSubtitle}>Start with something you can do even on a busy day.</Text>
        <View style={styles.planSummary}>
          <Text style={styles.planSummaryIcon}>🌱</Text>
          <View style={styles.planSummaryCopy}>
            <Text style={styles.planSummaryTitle}>Your starting rhythm</Text>
            <Text style={styles.planSummaryText}>5 days a week · 20 minutes a day</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Category</Text>
        <View style={styles.chipWrap}>
          {CATEGORIES.map((c) => {
            const active = category === c.key;
            return (
              <TouchableOpacity
                key={c.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(c.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {CATEGORY_ICONS[c.key]} {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>What do you want to achieve?</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Read one book this month or Practice German"
          placeholderTextColor={COLORS.textMuted}
          style={styles.fullInput}
          accessibilityLabel="What do you want to achieve"
        />

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ expanded: showOptions }}
          onPress={() => setShowOptions((visible) => !visible)}
          style={styles.optionsToggle}
        >
          <Text style={styles.optionsToggleText}>
            {showOptions ? 'Hide options' : 'Adjust days, time, and goal details'}
          </Text>
          <Text style={styles.optionsToggleIcon}>{showOptions ? '⌃' : '⌄'}</Text>
        </TouchableOpacity>

        {showOptions ? (
          <View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setShowInspiration((visible) => !visible)}
              style={styles.optionalLink}
            >
              <Text style={styles.optionalLinkText}>✨ Start from a YouTube video, article, or idea</Text>
            </TouchableOpacity>

            {showInspiration ? (
              <View style={styles.inspirationCard}>
                <Text style={styles.cardSubtitle}>Paste a link or short note and we&apos;ll prefill a realistic plan.</Text>
                <View style={styles.row}>
                  <TextInput
                    value={inspirationInput}
                    onChangeText={setInspirationInput}
                    placeholder="YouTube link or e.g. Learn freestyle swimming"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                    accessibilityLabel="Inspiration link or description"
                  />
                  <TouchableOpacity accessibilityRole="button" onPress={handleApplyInspiration} style={styles.smallBtn}>
                    <Text style={styles.smallBtnText}>Use</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>What would success look like?</Text>
            <TextInput
              value={desiredOutcome}
              onChangeText={setDesiredOutcome}
              placeholder="Optional, e.g. finish one book"
              placeholderTextColor={COLORS.textMuted}
              style={styles.fullInput}
              accessibilityLabel="Desired outcome"
            />

            <Text style={styles.sectionTitle}>How often?</Text>
            <View style={styles.daysRow}>
              {WEEKDAYS.map((w) => {
                const active = daysAvailable.includes(w.day);
                return (
                  <TouchableOpacity key={w.day} accessibilityRole="button" onPress={() => toggleDay(w.day)} style={[styles.dayCircle, active && styles.dayCircleActive]}>
                    <Text style={[styles.dayCircleText, active && styles.chipTextActive]}>{w.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>Time per session</Text>
            <View style={styles.chipWrap}>
              {[10, 15, 20, 30, 45].map((mins) => {
                const active = durationMinutes === mins;
                return (
                  <TouchableOpacity key={mins} accessibilityRole="button" onPress={() => setDurationMinutes(mins)} style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{mins} min</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Build my habit plan"
          onPress={handleCreatePlan}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Build my habit plan</Text>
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
  videoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.lg,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  videoThumb: {
    width: 96,
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.border,
  },
  videoCopy: {
    flex: 1,
  },
  videoLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primary,
  },
  videoTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
    fontWeight: '600',
  },
  videoMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  inspirationCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  introTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginTop: SPACING.sm,
  },
  introSubtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  planSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  planSummaryIcon: {
    fontSize: 24,
    marginRight: SPACING.sm,
  },
  planSummaryCopy: {
    flex: 1,
  },
  planSummaryTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primaryDark,
  },
  planSummaryText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  optionsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  optionsToggleText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primaryDark,
  },
  optionsToggleIcon: {
    color: COLORS.primaryDark,
    fontSize: 22,
  },
  optionalLink: {
    paddingTop: SPACING.md,
  },
  optionalLinkText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  cardTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primaryDark,
  },
  cardSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    color: COLORS.text,
  },
  fullInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.minHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  smallBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
  },
  smallBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.white,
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
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayCircleActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayCircleText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xl,
    marginBottom: SPACING.xl,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
});
