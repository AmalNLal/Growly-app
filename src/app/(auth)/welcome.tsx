// ============================================================================
// Screen 1 — Welcome / Authentication
// Purpose: Allow users to register or sign in quickly with adult eligibility.
// ============================================================================

import React, { useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorMessage } from '@/components';
import { authService } from '@/services/authService';
import { BRAND, COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export default function WelcomeScreen() {
  const router = useRouter();
  const [startingChoice, setStartingChoice] = useState<'habit' | 'explore' | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (provider: 'email' | 'google' | 'apple', presetEmail?: string) => {
    setError(null);
    setLoading(true);
    try {
      const targetEmail = presetEmail || email;
      const profile = await authService.signInOrRegister({
        email: targetEmail,
        displayName,
        isAdultConfirmed,
        provider,
      });

      if (profile.onboarding_complete) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(auth)/onboarding');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.brandBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoEmoji}>🌱</Text>
          </View>
          <Text style={styles.appName}>{BRAND.name}</Text>
          <Text style={styles.headline}>What would you like to build?</Text>
          <Text style={styles.subheadline}>
            Start with one small thing you want to keep doing.
          </Text>
        </View>

        <ErrorMessage message={error} />

        {!startingChoice ? (
          <View style={styles.choiceCard}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setStartingChoice('habit')}
              style={styles.choiceButton}
            >
              <Text style={styles.choiceIcon}>🌱</Text>
              <View style={styles.choiceCopy}>
                <Text style={styles.choiceTitle}>Build a habit</Text>
                <Text style={styles.choiceDescription}>
                  Turn something you care about into a simple daily rhythm.
                </Text>
              </View>
              <Text style={styles.choiceArrow}>→</Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setStartingChoice('explore')}
              style={styles.choiceButton}
            >
              <Text style={styles.choiceIcon}>✨</Text>
              <View style={styles.choiceCopy}>
                <Text style={styles.choiceTitle}>I&apos;m just exploring</Text>
                <Text style={styles.choiceDescription}>
                  Look around first and decide when you&apos;re ready.
                </Text>
              </View>
              <Text style={styles.choiceArrow}>→</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.formCard}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setStartingChoice(null)}
            style={styles.changeChoiceButton}
          >
            <Text style={styles.changeChoiceText}>← Change start</Text>
          </TouchableOpacity>
          <Text style={styles.formTitle}>
            {startingChoice === 'habit' ? "Let's get you started" : 'Take a quick look around'}
          </Text>
          <Text style={styles.formSubtitle}>
            {startingChoice === 'habit'
              ? 'Create a free account to build your first habit.'
              : 'Create a free account so we can save your progress.'}
          </Text>
          <Text style={styles.label}>Your Name (optional)</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Aarav"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            accessibilityLabel="Display Name"
          />

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
            accessibilityLabel="Email Address"
          />

          <TouchableOpacity
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isAdultConfirmed }}
            accessibilityLabel="I confirm that I am 18 years or older"
            onPress={() => setIsAdultConfirmed(!isAdultConfirmed)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkbox, isAdultConfirmed && styles.checkboxChecked]}>
              <Text style={styles.checkboxMark}>{isAdultConfirmed ? '✓' : ''}</Text>
            </View>
            <Text style={styles.checkboxLabel}>I am 18 years or older</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Continue with Email"
            disabled={loading}
            onPress={() => handleSignIn('email')}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {loading ? 'Signing in...' : 'Continue with Email'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            disabled={loading}
            onPress={() => handleSignIn('google', email || 'google.user@growly.app')}
            style={styles.oauthBtn}
          >
            <Text style={styles.oauthBtnText}>Continue with Google</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Continue with Apple"
            disabled={loading}
            onPress={() => handleSignIn('apple', email || 'apple.user@growly.app')}
            style={styles.oauthBtn}
          >
            <Text style={styles.oauthBtnText}>Continue with Apple</Text>
          </TouchableOpacity>
          </View>
        )}

        <Text style={styles.termsText}>
          By continuing, you agree to Growly&apos;s Terms of Use and Privacy Policy.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    padding: SPACING.xl,
    justifyContent: 'center',
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  logoEmoji: {
    fontSize: 32,
  },
  appName: {
    ...TYPOGRAPHY.h1,
    color: COLORS.text,
  },
  headline: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  subheadline: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  choiceCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.sm,
  },
  choiceButton: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 88,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  choiceIcon: {
    fontSize: 28,
    marginRight: SPACING.md,
  },
  choiceCopy: {
    flex: 1,
  },
  choiceTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  choiceDescription: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  choiceArrow: {
    color: COLORS.primary,
    fontSize: 22,
    marginLeft: SPACING.sm,
  },
  changeChoiceButton: {
    alignSelf: 'flex-start',
    paddingVertical: SPACING.xs,
  },
  changeChoiceText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  formTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginTop: SPACING.md,
  },
  formSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  label: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    marginBottom: 4,
    marginTop: SPACING.sm,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: TOUCH_TARGET.minHeight,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    minHeight: 40,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
  },
  checkboxMark: {
    color: COLORS.white,
    fontWeight: '700',
  },
  checkboxLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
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
  oauthBtn: {
    backgroundColor: COLORS.secondarySurface,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  oauthBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  termsText: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
});
