// ============================================================================
// Screen 8 — AI Coach
// Minimal conversational interface with quick-action chips.
// Critical rule: The AI takes action ONLY after the user approves the proposed
// changes. Uses real backend goal, schedule, and progress data.
// ============================================================================

import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AIChatBubble, AppHeader, EmptyState, QuickActionButton } from '@/components';
import { CoachReply, coachService } from '@/features/coach/coachService';
import { useAppState } from '@/hooks/useAppState';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  replyData?: CoachReply;
}

export default function AICoachScreen() {
  const router = useRouter();
  const { goals, todayDashboard } = useAppState();
  const activeGoal = goals[0];
  const todaySession = todayDashboard.items[0]?.session;

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome-turn',
      role: 'assistant',
      text: activeGoal
        ? `Hi! We're tracking "${activeGoal.title}". Are you busy today, or would you like to review this week's schedule?`
        : 'Create a goal first so I can help tailor your schedule.',
    },
  ]);

  if (!activeGoal) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader title="AI Coach" onBack={() => router.back()} />
        <View style={{ padding: SPACING.lg }}>
          <EmptyState
            icon="✨"
            title="No active goal yet"
            description="Create a goal first so your AI Coach has real schedule data to work with."
            actionLabel="Build a Habit"
            onAction={() => router.push('/goals/create')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const sendPrompt = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const reply = coachService.handleUserMessage({
      goalId: activeGoal.id,
      userMessage: trimmed,
      sessionId: todaySession?.id,
    });

    const assistantTurn: ChatTurn = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.message,
      replyData: reply,
    };

    setMessages((prev) => [...prev, userTurn, assistantTurn]);
    setInput('');
  };

  const handleQuickAction = (
    action: CoachReply['quickActions'][number]
  ) => {
    if (action.actionType === 'approve_proposal' && action.proposalId) {
      const approved = coachService.approveProposal(action.proposalId);
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          text: `✅ Approved! Updated "${activeGoal.title}" to ${approved.proposedDurationMinutes} min per session.`,
        },
      ]);
      return;
    }

    if (action.actionType === 'do_fallback' && todaySession) {
      coachService.executeRecoveryAction({
        sessionId: todaySession.id,
        option: 'smaller_task',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          text: '⚡ Logged your 5-minute fallback version for today. Way to keep the habit alive!',
        },
      ]);
      return;
    }

    if (action.actionType === 'reschedule_tomorrow' && todaySession) {
      coachService.executeRecoveryAction({
        sessionId: todaySession.id,
        option: 'reschedule_tomorrow',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          text: '📅 Moved today’s session to tomorrow.',
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        role: 'assistant',
        text: 'Got it — keeping your current schedule unchanged.',
      },
    ]);
  };

  const weeklyReview = coachService.getWeeklyReview(activeGoal.id);

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader
        title="AI Coach"
        subtitle={`Coaching for ${activeGoal.title}`}
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Concise Weekly Review Summary Card */}
        <View style={styles.reviewCard}>
          <Text style={styles.reviewTitle}>📊 Weekly Review Snapshot</Text>
          <Text style={styles.reviewText}>
            • Completed: {weeklyReview.completed} session(s)
          </Text>
          <Text style={styles.reviewText}>• Note: {weeklyReview.struggled}</Text>
          <Text style={styles.reviewText}>• Momentum: {weeklyReview.improved}</Text>
          <Text style={styles.reviewText}>
            • Tip: {weeklyReview.suggestedAdjustment}
          </Text>
        </View>

        {/* Preset Quick Prompts */}
        <View style={styles.presetRow}>
          <QuickActionButton
            label="I am busy today"
            onPress={() => sendPrompt('I am busy today')}
          />
          <QuickActionButton
            label="Make my plan easier"
            onPress={() => sendPrompt('Make my plan easier')}
          />
        </View>

        {/* Conversation History */}
        {messages.map((m) => (
          <View key={m.id}>
            <AIChatBubble role={m.role} text={m.text} />
            {m.replyData?.quickActions ? (
              <View style={styles.presetRow}>
                {m.replyData.quickActions.map((qa) => (
                  <QuickActionButton
                    key={qa.id}
                    label={qa.label}
                    variant="primary"
                    onPress={() => handleQuickAction(qa)}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask your coach (e.g. 'I am busy today')"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
          accessibilityLabel="Message AI Coach"
        />
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => sendPrompt(input)}
          style={styles.sendBtn}
        >
          <Text style={styles.sendBtnText}>Send</Text>
        </TouchableOpacity>
      </View>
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
  reviewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  reviewTitle: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.text,
    marginBottom: 4,
  },
  reviewText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: SPACING.md,
  },
  inputBar: {
    flexDirection: 'row',
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.minHeight,
    color: COLORS.text,
  },
  sendBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  sendBtnText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.white,
  },
});
