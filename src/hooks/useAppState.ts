// ============================================================================
// Shared Reactive Hook for Mobile Screens
// Connects React components to the authenticated user & domain services
// ============================================================================

import { useEffect, useState } from 'react';
import { circleService } from '@/features/circles/circleService';
import { goalService } from '@/features/goals/goalService';
import { habitService } from '@/features/habits/habitService';
import { notificationService } from '@/features/notifications/notificationService';
import { rewardService } from '@/features/rewards/rewardService';
import { authService } from '@/services/authService';
import { devStore } from '@/services/devStore';

export function useAppState() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = devStore.subscribe(() => {
      setTick((t) => t + 1);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const profile = authService.getCurrentProfile();
  const preferences = authService.getUserPreferences();
  const todayDashboard = habitService.getTodayDashboard();
  const goals = goalService.getUserGoals();
  const circles = circleService.getUserCircles();
  const notifications = notificationService.getUserNotifications();
  const unreadNotificationsCount = notifications.filter((n) => !n.read_at).length;
  const rewards = rewardService.getUserRewards();

  return {
    profile,
    preferences,
    todayDashboard,
    goals,
    circles,
    notifications,
    unreadNotificationsCount,
    rewards,
  };
}
