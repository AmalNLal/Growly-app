// ============================================================================
// Root Expo Router Layout
// ============================================================================

import React from 'react';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { ShareIntentProvider } from 'expo-share-intent';
import { ShareIntentHandler } from '@/features/inspiration/ShareIntentHandler';
import { COLORS } from '@/theme/tokens';

// Share-into-app needs the native module: unavailable in Expo Go and on web
// (on web, users paste YouTube links instead).
const shareIntentDisabled = Platform.OS === 'web' || Constants.appOwnership === 'expo';

export default function RootLayout() {
  return (
    <ShareIntentProvider options={{ disabled: shareIntentDisabled, resetOnBackground: true }}>
      <ShareIntentHandler />
      <StatusBar style="dark" backgroundColor={COLORS.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)/welcome" />
        <Stack.Screen name="(auth)/onboarding" />
        <Stack.Screen name="goals/create" />
        <Stack.Screen name="goals/review-plan" />
        <Stack.Screen name="goals/[id]" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="coach" />
        <Stack.Screen name="circles/[id]" />
        <Stack.Screen name="discover/matches" />
        <Stack.Screen name="activities/[id]" />
        <Stack.Screen name="progress" />
        <Stack.Screen name="rewards" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="safety" />
      </Stack>
    </ShareIntentProvider>
  );
}
