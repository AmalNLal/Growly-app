// ============================================================================
// Main 4-Tab Navigation Layout (Section 2)
// Exactly 4 tabs:
// 1. Today — Daily habits and upcoming activities
// 2. Circle — Friends, family, and social accountability
// 3. Discover — Find people and activities
// 4. You — Profile, progress, rewards, and settings
// ============================================================================

import React from 'react';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { COLORS, TYPOGRAPHY } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          ...TYPOGRAPHY.small,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>☀️</Text>,
        }}
      />
      <Tabs.Screen
        name="circle"
        options={{
          title: 'Circle',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>🤝</Text>,
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>🧭</Text>,
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: 'You',
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>👤</Text>,
        }}
      />
    </Tabs>
  );
}
