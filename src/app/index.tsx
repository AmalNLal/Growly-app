import React from 'react';
import { Redirect } from 'expo-router';
import { authService } from '@/services/authService';

export default function AppEntry() {
  const profile = authService.getCurrentProfile();

  if (!profile) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (!profile.onboarding_complete) {
    return <Redirect href="/(auth)/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}
