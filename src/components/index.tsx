// ============================================================================
// Growly Reusable UI Component Library (Section 15)
// Includes all 20 required accessible, minimalist mobile-first components:
// AppHeader, BottomNavigation, GoalCard, HabitChecklistItem, ProgressRing,
// WeeklyCalendar, GoalMilestone, BuddyAvatar, CircleMemberCard, ActivityCard,
// MatchCard, AIChatBubble, QuickActionButton, RecoveryOptionsSheet, RewardCard,
// NotificationItem, EmptyState, LoadingSkeleton, ConfirmationSheet, ErrorMessage
// ============================================================================

import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  COLORS,
  RADIUS,
  SHADOWS,
  SPACING,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import {
  ActivityOffer,
  AppNotification,
  CircleMember,
  Goal,
  GoalCategory,
  Reward,
  WeeklyMilestone,
} from '@/types/database';

export const CATEGORY_ICONS: Record<GoalCategory, string> = {
  read: '📚',
  learn: '🧠',
  exercise: '💪',
  swim: '🏊',
  run: '🏃',
  cook: '🍳',
  study: '📝',
  coding: '💻',
  language: '🗣️',
  other: '🌱',
};

// 1. AppHeader
export function AppHeader(props: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightActionLabel?: string;
  onRightAction?: () => void;
  unreadCount?: number;
  onPressNotifications?: () => void;
}) {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerLeft}>
        {props.onBack ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={props.onBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
        ) : null}
        <View>
          <Text style={styles.headerTitle}>{props.title}</Text>
          {props.subtitle ? (
            <Text style={styles.headerSubtitle}>{props.subtitle}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.headerRight}>
        {props.onPressNotifications ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Notifications, ${props.unreadCount || 0} unread`}
            onPress={props.onPressNotifications}
            style={styles.iconPill}
          >
            <Text style={styles.iconPillText}>
              🔔 {props.unreadCount ? `(${props.unreadCount})` : ''}
            </Text>
          </TouchableOpacity>
        ) : null}
        {props.rightActionLabel && props.onRightAction ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={props.rightActionLabel}
            onPress={props.onRightAction}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>{props.rightActionLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

// 2. BottomNavigation (Used when rendering custom tab bar)
export function BottomNavigation(props: {
  activeTab: 'today' | 'circle' | 'discover' | 'you';
  onSelectTab: (tab: 'today' | 'circle' | 'discover' | 'you') => void;
}) {
  const tabs: Array<{ key: 'today' | 'circle' | 'discover' | 'you'; label: string; icon: string }> = [
    { key: 'today', label: 'Today', icon: '☀️' },
    { key: 'circle', label: 'Circle', icon: '🤝' },
    { key: 'discover', label: 'Discover', icon: '🧭' },
    { key: 'you', label: 'You', icon: '👤' },
  ];

  return (
    <View style={styles.bottomNav}>
      {tabs.map((tab) => {
        const active = props.activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => props.onSelectTab(tab.key)}
            style={styles.bottomNavItem}
          >
            <Text style={styles.bottomNavIcon}>{tab.icon}</Text>
            <Text style={[styles.bottomNavLabel, active && styles.bottomNavLabelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// 3. ProgressRing
export function ProgressRing(props: {
  percentage: number;
  completedCount: number;
  totalCount: number;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, props.percentage));
  return (
    <View style={styles.progressRingCard} accessible accessibilityLabel={`Daily progress ${clamped} percent`}>
      <View style={styles.ringCircle}>
        <Text style={styles.ringPercentText}>{clamped}%</Text>
        <Text style={styles.ringSubText}>
          {props.completedCount}/{props.totalCount} done
        </Text>
      </View>
      <View style={styles.ringInfo}>
        <Text style={styles.ringTitle}>{props.label || "Today's Rhythm"}</Text>
        <Text style={styles.ringDescription}>
          {clamped === 100 && props.totalCount > 0
            ? 'All scheduled habits completed today!'
            : props.totalCount === 0
            ? 'Add a goal to start your daily rhythm.'
            : 'One small action today is enough to keep going.'}
        </Text>
      </View>
    </View>
  );
}

// 4. HabitChecklistItem
export function HabitChecklistItem(props: {
  title: string;
  category: GoalCategory;
  durationMinutes: number;
  status: string;
  partnerName?: string;
  onToggleComplete: () => void;
  onOpenOptions: () => void;
}) {
  const isDone = props.status === 'completed' || props.status === 'partially_completed';
  const isPartial = props.status === 'partially_completed';

  return (
    <View style={[styles.card, isDone && styles.cardDone]}>
      <View style={styles.habitRow}>
        <TouchableOpacity
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isDone }}
          accessibilityLabel={`Complete ${props.title}, ${props.durationMinutes} minutes`}
          onPress={props.onToggleComplete}
          style={[styles.checkCircle, isDone && styles.checkCircleDone]}
        >
          <Text style={styles.checkMark}>{isDone ? '✓' : ''}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.habitTextContainer}
          onPress={props.onOpenOptions}
          accessibilityRole="button"
          accessibilityLabel={`${props.title} details and timer`}
        >
          <Text style={[styles.habitTitle, isDone && styles.habitTitleDone]}>
            {CATEGORY_ICONS[props.category]} {props.title}
          </Text>
          <Text style={styles.habitMeta}>
            {props.durationMinutes} min
            {isPartial ? ' • 5-min fallback done' : ''}
            {props.partnerName ? ` • with ${props.partnerName}` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Options for ${props.title}`}
          onPress={props.onOpenOptions}
          style={styles.smallActionBtn}
        >
          <Text style={styles.smallActionText}>Options</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// 5. GoalCard
export function GoalCard(props: {
  goal: Goal;
  consistencyPercent?: number;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={`Goal ${props.goal.title}`}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>
          {CATEGORY_ICONS[props.goal.category]} {props.goal.title}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{props.goal.visibility}</Text>
        </View>
      </View>
      {props.goal.description ? (
        <Text style={styles.cardSubtitle}>{props.goal.description}</Text>
      ) : null}
      {props.consistencyPercent !== undefined ? (
        <Text style={styles.metaHighlight}>
          {props.consistencyPercent}% weekly consistency
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

// 6. WeeklyCalendar
export function WeeklyCalendar(props: {
  selectedDateIso: string;
  onSelectDate: (dateIso: string) => void;
  days: Array<{ dateIso: string; label: string; dayNum: string; hasSession: boolean; completed: boolean }>;
}) {
  return (
    <View style={styles.weekRow}>
      {props.days.map((d) => {
        const selected = d.dateIso === props.selectedDateIso;
        return (
          <TouchableOpacity
            key={d.dateIso}
            accessibilityRole="button"
            accessibilityLabel={`${d.label} ${d.dayNum}`}
            onPress={() => props.onSelectDate(d.dateIso)}
            style={[styles.dayCell, selected && styles.dayCellSelected]}
          >
            <Text style={[styles.dayLabel, selected && styles.dayLabelSelected]}>{d.label}</Text>
            <Text style={[styles.dayNum, selected && styles.dayLabelSelected]}>{d.dayNum}</Text>
            {d.hasSession ? (
              <View style={[styles.dot, d.completed && styles.dotCompleted]} />
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// 7. GoalMilestone
export function GoalMilestone(props: { milestone: WeeklyMilestone }) {
  return (
    <View style={styles.milestoneRow}>
      <Text style={styles.milestoneBadge}>W{props.milestone.week}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.milestoneTitle}>{props.milestone.title}</Text>
        <Text style={styles.cardSubtitle}>
          Target: {props.milestone.targetSessions} sessions/week
        </Text>
      </View>
    </View>
  );
}

// 8. BuddyAvatar
export function BuddyAvatar(props: { name: string; size?: number }) {
  const initials = props.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const sz = props.size || 36;
  return (
    <View
      style={[
        styles.avatarCircle,
        { width: sz, height: sz, borderRadius: sz / 2 },
      ]}
      accessibilityLabel={props.name}
    >
      <Text style={styles.avatarInitials}>{initials || '👤'}</Text>
    </View>
  );
}

// 9. CircleMemberCard
export function CircleMemberCard(props: {
  member: CircleMember;
  goalSummary?: string;
  onSendEncouragement: (preset: '❤️ Cheering for you!' | '👏 Great consistency!' | '💪 You got this today!') => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <BuddyAvatar name={props.member.display_name || 'Friend'} />
          <View style={{ marginLeft: SPACING.sm }}>
            <Text style={styles.cardTitle}>{props.member.display_name || 'Member'}</Text>
            <Text style={styles.cardSubtitle}>
              {props.goalSummary || 'Sharing progress with circle'}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.encourageRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send heart encouragement"
          onPress={() => props.onSendEncouragement('❤️ Cheering for you!')}
          style={styles.chipButton}
        >
          <Text style={styles.chipText}>❤️ Cheer</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send clap encouragement"
          onPress={() => props.onSendEncouragement('👏 Great consistency!')}
          style={styles.chipButton}
        >
          <Text style={styles.chipText}>👏 Clap</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send strength encouragement"
          onPress={() => props.onSendEncouragement('💪 You got this today!')}
          style={styles.chipButton}
        >
          <Text style={styles.chipText}>💪 Boost</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// 10. ActivityCard
export function ActivityCard(props: {
  offer: ActivityOffer;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.offer.activity_title}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>
          {CATEGORY_ICONS[props.offer.category]} {props.offer.activity_title}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {props.offer.mode === 'online' ? 'Online' : 'In-person'}
          </Text>
        </View>
      </View>
      <Text style={styles.cardSubtitle}>
        Host: {props.offer.organizer_name} • Level: {props.offer.experience_level}
      </Text>
      {props.offer.venue_name ? (
        <Text style={styles.cardSubtitle}>
          Venue: {props.offer.venue_name} ({props.offer.approximate_area})
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

// 11. MatchCard
export function MatchCard(props: {
  offer: ActivityOffer;
  reasons: string[];
  onRequestJoin: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <BuddyAvatar name={props.offer.organizer_name} />
          <View style={{ marginLeft: SPACING.sm }}>
            <Text style={styles.cardTitle}>{props.offer.organizer_name}</Text>
            <Text style={styles.cardSubtitle}>
              {CATEGORY_ICONS[props.offer.category]} {props.offer.activity_title}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Request to join ${props.offer.organizer_name}`}
          onPress={props.onRequestJoin}
          style={styles.primaryButtonSmall}
        >
          <Text style={styles.primaryButtonText}>Request</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.metaHighlight}>{props.reasons.join(' • ')}</Text>
    </View>
  );
}

// 12. AIChatBubble
export function AIChatBubble(props: { role: 'user' | 'assistant'; text: string }) {
  const isUser = props.role === 'user';
  return (
    <View
      style={[
        styles.chatBubble,
        isUser ? styles.chatBubbleUser : styles.chatBubbleAssistant,
      ]}
    >
      <Text style={[styles.chatText, isUser && styles.chatTextUser]}>{props.text}</Text>
    </View>
  );
}

// 13. QuickActionButton
export function QuickActionButton(props: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}) {
  const isPrimary = props.variant === 'primary';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={[styles.quickActionBtn, isPrimary && styles.quickActionBtnPrimary]}
    >
      <Text style={[styles.quickActionText, isPrimary && styles.quickActionTextPrimary]}>
        {props.label}
      </Text>
    </TouchableOpacity>
  );
}

// 14. RecoveryOptionsSheet
export function RecoveryOptionsSheet(props: {
  visible: boolean;
  habitTitle: string;
  fallbackTitle: string;
  onSelectOption: (option: 'smaller_task' | 'reschedule_tomorrow' | 'independent_solo') => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.sheetContainer}>
          <Text style={styles.sheetTitle}>Life happens. Let&apos;s adjust gently.</Text>
          <Text style={styles.cardSubtitle}>
            Choose how you&apos;d like to handle &ldquo;{props.habitTitle}&rdquo; today:
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.sheetOptionBtn}
            onPress={() => props.onSelectOption('smaller_task')}
          >
            <Text style={styles.sheetOptionTitle}>⚡ 5-Minute Version</Text>
            <Text style={styles.cardSubtitle}>{props.fallbackTitle}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.sheetOptionBtn}
            onPress={() => props.onSelectOption('reschedule_tomorrow')}
          >
            <Text style={styles.sheetOptionTitle}>📅 Reschedule to Tomorrow</Text>
            <Text style={styles.cardSubtitle}>Move session without losing progress</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.sheetOptionBtn}
            onPress={() => props.onSelectOption('independent_solo')}
          >
            <Text style={styles.sheetOptionTitle}>🌱 Complete Solo Today</Text>
            <Text style={styles.cardSubtitle}>Finish independently at your own pace</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={props.onClose}
            style={styles.cancelLink}
          >
            <Text style={styles.cancelLinkText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// 15. RewardCard
export function RewardCard(props: {
  reward: Reward;
  onMarkFulfilled?: () => void;
}) {
  const statusLabel =
    props.reward.reward_status === 'locked'
      ? `🔒 Unlocks at ${props.reward.milestone_rule.required_sessions} sessions`
      : props.reward.reward_status === 'unlocked'
      ? '🎉 Unlocked! Ready to claim'
      : '✅ Fulfilled';

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>🎁 {props.reward.title}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{props.reward.reward_type.replace('_', ' ')}</Text>
        </View>
      </View>
      <Text style={styles.metaHighlight}>{statusLabel}</Text>
      {props.reward.reward_status === 'unlocked' && props.onMarkFulfilled ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Mark ${props.reward.title} as fulfilled`}
          onPress={props.onMarkFulfilled}
          style={[styles.primaryButtonSmall, { marginTop: SPACING.sm, alignSelf: 'flex-start' }]}
        >
          <Text style={styles.primaryButtonText}>Mark Fulfilled</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// 16. NotificationItem
export function NotificationItem(props: {
  notification: AppNotification;
  onPress: () => void;
}) {
  const isUnread = !props.notification.read_at;
  return (
    <TouchableOpacity
      style={[styles.card, isUnread && styles.cardUnread]}
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.notification.title}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{props.notification.title}</Text>
        {isUnread ? <View style={styles.unreadDot} /> : null}
      </View>
      <Text style={styles.cardSubtitle}>{props.notification.body}</Text>
    </TouchableOpacity>
  );
}

// 17. EmptyState
export function EmptyState(props: {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>{props.icon || '🌱'}</Text>
      <Text style={styles.emptyTitle}>{props.title}</Text>
      <Text style={styles.emptyDescription}>{props.description}</Text>
      {props.actionLabel && props.onAction ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={props.actionLabel}
          onPress={props.onAction}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>{props.actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// 18. LoadingSkeleton
export function LoadingSkeleton(props: { label?: string }) {
  return (
    <View style={styles.skeletonBox} accessibilityLabel={props.label || 'Loading'}>
      <Text style={styles.cardSubtitle}>{props.label || 'Loading...'}</Text>
    </View>
  );
}

// 19. ConfirmationSheet
export function ConfirmationSheet(props: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.sheetContainer}>
          <Text style={styles.sheetTitle}>{props.title}</Text>
          <Text style={styles.cardSubtitle}>{props.message}</Text>
          <View style={[styles.rowBetween, { marginTop: SPACING.lg }]}>
            <Pressable onPress={props.onCancel} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={props.onConfirm} style={styles.primaryButtonSmall}>
              <Text style={styles.primaryButtonText}>{props.confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// 20. ErrorMessage
export function ErrorMessage(props: { message: string | null; onRetry?: () => void }) {
  if (!props.message) return null;
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <Text style={styles.errorText}>{props.message}</Text>
      {props.onRetry ? (
        <TouchableOpacity onPress={props.onRetry} style={{ marginTop: SPACING.xs }}>
          <Text style={styles.errorRetryText}>Try again</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.background,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  backButton: {
    paddingVertical: SPACING.xs,
    paddingRight: SPACING.sm,
    minHeight: TOUCH_TARGET.minHeight,
    justifyContent: 'center',
  },
  backButtonText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.primary,
  },
  headerTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
  },
  headerSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  iconPill: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    minHeight: 40,
    justifyContent: 'center',
  },
  iconPillText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: SPACING.sm,
  },
  bottomNavItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
  },
  bottomNavIcon: {
    fontSize: 18,
  },
  bottomNavLabel: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  bottomNavLabelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  progressRingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  ringCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 6,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.lg,
  },
  ringPercentText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primaryDark,
  },
  ringSubText: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
  },
  ringInfo: {
    flex: 1,
  },
  ringTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: 4,
  },
  ringDescription: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  cardDone: {
    backgroundColor: COLORS.primaryLight,
  },
  cardUnread: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    backgroundColor: COLORS.surface,
  },
  checkCircleDone: {
    backgroundColor: COLORS.primary,
  },
  checkMark: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
  },
  habitTextContainer: {
    flex: 1,
  },
  habitTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  habitTitleDone: {
    textDecorationLine: 'line-through',
    color: COLORS.textSecondary,
  },
  habitMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  smallActionBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.secondarySurface,
  },
  smallActionText: {
    ...TYPOGRAPHY.small,
    color: COLORS.text,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  cardSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  metaHighlight: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    marginTop: SPACING.sm,
  },
  badge: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    ...TYPOGRAPHY.small,
    color: COLORS.text,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    marginHorizontal: 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.secondarySurface,
  },
  dayCellSelected: {
    backgroundColor: COLORS.primary,
  },
  dayLabel: {
    ...TYPOGRAPHY.small,
    color: COLORS.textSecondary,
  },
  dayNum: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
    marginTop: 2,
  },
  dayLabelSelected: {
    color: COLORS.white,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accentDark,
    marginTop: 4,
  },
  dotCompleted: {
    backgroundColor: COLORS.primary,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  milestoneBadge: {
    ...TYPOGRAPHY.caption,
    backgroundColor: COLORS.accent,
    color: COLORS.text,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    marginRight: SPACING.md,
  },
  milestoneTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  avatarCircle: {
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  encourageRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  chipButton: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.pill,
    minHeight: TOUCH_TARGET.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
  },
  primaryButtonSmall: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
  secondaryButton: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  chatBubble: {
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.sm,
    maxWidth: '85%',
  },
  chatBubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
  },
  chatBubbleAssistant: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
  },
  chatText: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  chatTextUser: {
    color: COLORS.white,
  },
  quickActionBtn: {
    backgroundColor: COLORS.secondarySurface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  quickActionBtnPrimary: {
    backgroundColor: COLORS.primary,
  },
  quickActionText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
  },
  quickActionTextPrimary: {
    color: COLORS.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 52, 75, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.xl,
  },
  sheetTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  sheetOptionBtn: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetOptionTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
  },
  cancelLink: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
    marginTop: SPACING.xs,
  },
  cancelLinkText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textSecondary,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    marginVertical: SPACING.md,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: SPACING.sm,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    textAlign: 'center',
  },
  emptyDescription: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  skeletonBox: {
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.secondarySurface,
    marginVertical: SPACING.sm,
    alignItems: 'center',
  },
  errorBox: {
    backgroundColor: '#FDECEC',
    borderColor: COLORS.danger,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  errorText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.danger,
  },
  errorRetryText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '700',
  },
});
