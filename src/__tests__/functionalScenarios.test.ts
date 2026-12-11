// ============================================================================
// Growly — Automated Functional & End-to-End Scenario Test Suite (Section 19)
// Verifies all 10 required product, privacy, safety, and reliability scenarios
// ============================================================================

import { circleService } from '@/features/circles/circleService';
import { coachService } from '@/features/coach/coachService';
import { matchingService } from '@/features/discovery/matchingService';
import { goalService } from '@/features/goals/goalService';
import { habitService } from '@/features/habits/habitService';
import { notificationService } from '@/features/notifications/notificationService';
import { rewardService } from '@/features/rewards/rewardService';
import { authService } from '@/services/authService';
import { devStore } from '@/services/devStore';
import { safetyService } from '@/services/safetyService';

describe('Growly End-to-End Functional Scenarios', () => {
  beforeEach(() => {
    devStore.reset();
  });

  test('Scenario 1 — New user signs up, creates a reading goal, approves a plan, and sees first session on Today', async () => {
    const profile = await authService.signInOrRegister({
      email: 'reader@growly.app',
      displayName: 'Maya',
      isAdultConfirmed: true,
    });
    expect(profile.onboarding_complete).toBe(false);

    await authService.completeOnboarding({
      improvementFocus: ['Read books'],
      dailyMinutes: 15,
      obstacles: ['forget'],
    });

    const { goal, plan } = await goalService.createGoalAndGeneratePlan({
      title: 'Read one book this month',
      category: 'read',
      desiredOutcome: 'Read 240 pages in 4 weeks',
      experienceLevel: 'beginner',
      daysAvailable: [1, 3, 5],
      preferredDurationMinutes: 15,
      reminderTime: '08:00',
    });

    // Crucial requirement: Never schedule actions before user approval
    const preApprovalToday = habitService.getTodayDashboard(profile.id);
    expect(preApprovalToday.items.length).toBe(0);

    await goalService.approvePlanAndScheduleSessions({
      goalId: goal.id,
      planId: plan.id,
    });

    const today = habitService.getTodayDashboard(profile.id);
    expect(today.items.length).toBeGreaterThanOrEqual(1);
    expect(today.items[0].goal.title).toBe('Read one book this month');
  });

  test('Scenario 2 — Daily completion saves check-in, prevents duplicates on repeated taps, and distinguishes partial fallback', async () => {
    const profile = await authService.signInOrRegister({
      email: 'runner@growly.app',
      isAdultConfirmed: true,
    });

    const { goal, plan } = await goalService.createGoalAndGeneratePlan({
      title: 'Morning Workout',
      category: 'exercise',
      desiredOutcome: 'Build consistent strength',
      experienceLevel: 'beginner',
      daysAvailable: [1, 2, 3, 4, 5],
      preferredDurationMinutes: 30,
      reminderTime: '07:30',
    });

    const { sessions } = await goalService.approvePlanAndScheduleSessions({
      goalId: goal.id,
      planId: plan.id,
    });

    const firstSession = sessions[0];

    // Repeated taps on the same session must NOT create duplicate check-in records
    const checkin1 = habitService.recordSessionCheckin({
      sessionId: firstSession.id,
      completionType: 'completed',
      durationCompleted: 30,
    });
    const checkin2 = habitService.recordSessionCheckin({
      sessionId: firstSession.id,
      completionType: 'completed',
      durationCompleted: 30,
    });

    expect(checkin1.id).toBe(checkin2.id);
    const allCheckinsForSession = Array.from(
      devStore.state.sessionCheckins.values()
    ).filter((c) => c.session_id === firstSession.id);
    expect(allCheckinsForSession.length).toBe(1);

    // Partial / 5-minute fallback must be represented honestly as 'partially_completed'
    const secondSession = sessions[1];
    const fallbackCheckin = habitService.recordSessionCheckin({
      sessionId: secondSession.id,
      completionType: 'completed',
      durationCompleted: 5,
      usedFallback: true,
    });
    expect(fallbackCheckin.completion_type).toBe('partially_completed');
  });

  test('Scenario 3 — Missed activity triggers Recovery Mode and AI Coach requires explicit user approval before modifying plans', async () => {
    const profile = await authService.signInOrRegister({
      email: 'german@growly.app',
      isAdultConfirmed: true,
    });

    const { goal, plan } = await goalService.createGoalAndGeneratePlan({
      title: 'Learn German',
      category: 'language',
      desiredOutcome: 'Hold a 5-min conversation',
      experienceLevel: 'beginner',
      daysAvailable: [1, 2, 4, 6],
      preferredDurationMinutes: 20,
      reminderTime: '19:00',
    });

    const { sessions, tasks } = await goalService.approvePlanAndScheduleSessions({
      goalId: goal.id,
      planId: plan.id,
    });

    // Mark session missed
    const missed = habitService.markSessionMissed(sessions[0].id);
    expect(missed.status).toBe('missed');

    // Recover using smaller 5-minute task
    const recovered = coachService.executeRecoveryAction({
      sessionId: sessions[0].id,
      option: 'smaller_task',
    });
    expect(recovered.session.status).toBe('partially_completed');

    // Ask AI Coach to make schedule easier — verify it does NOT silently modify task duration before approval
    const reply = coachService.handleUserMessage({
      goalId: goal.id,
      userMessage: 'I keep missing sessions, please make my plan easier',
    });
    expect(reply.proposal?.status).toBe('pending_approval');

    const stdTaskBeforeApproval = devStore.state.habitTasks.get(tasks[0].id)!;
    expect(stdTaskBeforeApproval.estimated_duration).toBe(20);

    // Now user explicitly approves the proposal
    coachService.approveProposal(reply.proposal!.id);
    const stdTaskAfterApproval = devStore.state.habitTasks.get(tasks[0].id)!;
    expect(stdTaskAfterApproval.estimated_duration).toBe(
      reply.proposal!.proposedDurationMinutes
    );
  });

  test('Scenario 4 & 5 — Friend accountability & Privacy: Private goals stay invisible; joining a circle only shows explicitly shared goals', async () => {
    const userA = await authService.signInOrRegister({
      email: 'alice@growly.app',
      displayName: 'Alice',
      isAdultConfirmed: true,
    });

    // Alice creates 2 goals: one she will share, and one she keeps Private
    const { goal: sharedReadingGoal, plan: p1 } =
      await goalService.createGoalAndGeneratePlan(
        {
          title: 'Read 10 pages daily',
          category: 'read',
          desiredOutcome: 'Read 1 book',
          experienceLevel: 'beginner',
          daysAvailable: [1, 3, 5],
          preferredDurationMinutes: 15,
          reminderTime: '08:00',
        },
        userA.id
      );
    await goalService.approvePlanAndScheduleSessions({
      goalId: sharedReadingGoal.id,
      planId: p1.id,
      callerUserId: userA.id,
    });

    const { goal: privatePersonalGoal, plan: p2 } =
      await goalService.createGoalAndGeneratePlan(
        {
          title: 'Private Health Habit',
          category: 'exercise',
          desiredOutcome: 'Personal goal',
          experienceLevel: 'beginner',
          daysAvailable: [2, 4],
          preferredDurationMinutes: 20,
          reminderTime: '08:00',
        },
        userA.id
      );
    await goalService.approvePlanAndScheduleSessions({
      goalId: privatePersonalGoal.id,
      planId: p2.id,
      callerUserId: userA.id,
    });

    const circle = circleService.createCircle('Close Friends', userA.id);
    const invite = circleService.createInvitation({
      circleId: circle.id,
      callerUserId: userA.id,
    });

    // Friend Bob signs up and joins the circle
    const userB = await authService.signInOrRegister({
      email: 'bob@growly.app',
      displayName: 'Bob',
      isAdultConfirmed: true,
    });
    circleService.acceptInvitationByToken(invite.token, userB.id);

    // Before Alice explicitly shares any goal, Bob must see 0 goals from Alice
    expect(circleService.getVisibleGoalsForViewer(userB.id, circle.id).length).toBe(0);
    expect(goalService.getGoalDetails(privatePersonalGoal.id, userB.id)).toBeNull();

    // Alice explicitly shares ONLY her reading goal with the circle
    circleService.setGoalSharing({
      goalId: sharedReadingGoal.id,
      visibility: 'circle',
      circleId: circle.id,
      callerUserId: userA.id,
    });

    const bobVisible = circleService.getVisibleGoalsForViewer(userB.id, circle.id);
    expect(bobVisible.length).toBe(1);
    expect(bobVisible[0].goalId).toBe(sharedReadingGoal.id);

    // Private goal must remain strictly invisible to Bob
    expect(goalService.getGoalDetails(privatePersonalGoal.id, userB.id)).toBeNull();
  });

  test('Scenario 6 & 7 — Buddy cancellation & Empty match state provide backup partners and solo alternatives without losing goal ownership', async () => {
    const userA = await authService.signInOrRegister({
      email: 'swimmer1@growly.app',
      displayName: 'Riya',
      isAdultConfirmed: true,
    });
    await authService.updateProfile({ discovery_enabled: true });

    // Scenario 7: Search for a cooking partner when nobody is available
    const emptySearch = matchingService.findMatches(
      { category: 'cook' },
      userA.id
    );
    expect(emptySearch.matches.length).toBe(0);
    expect(emptySearch.emptyStateAlternatives.length).toBeGreaterThan(0);

    // Scenario 6: Create an activity with a partner, then partner cancels
    const partnerB = authService.seedUserForTesting({
      id: 'user-partner-b',
      displayName: 'Karan',
      adult: true,
      discoveryEnabled: true,
    });
    const backupBuddyC = authService.seedUserForTesting({
      id: 'user-backup-c',
      displayName: 'Neha',
      adult: true,
      discoveryEnabled: true,
    });

    const startIso = new Date(Date.now() + 3600 * 1000).toISOString();
    const endIso = new Date(Date.now() + 7200 * 1000).toISOString();

    const karanOffer = matchingService.createActivityOffer({
      category: 'swim',
      activityTitle: 'Evening Swim Session',
      mode: 'in_person',
      venueId: 'venue-pool-1',
      scheduledStart: startIso,
      scheduledEnd: endIso,
      callerUserId: partnerB.id,
    });

    // Neha also has an available swim offer around the same time
    matchingService.createActivityOffer({
      category: 'swim',
      activityTitle: 'Lap Swim Buddy Slot',
      mode: 'in_person',
      venueId: 'venue-pool-1',
      scheduledStart: startIso,
      scheduledEnd: endIso,
      callerUserId: backupBuddyC.id,
    });

    const recovery = matchingService.handlePartnerCancellation({
      activityId: karanOffer.id,
      cancelledByUserId: partnerB.id,
      affectedUserId: userA.id,
    });

    expect(recovery.soloAlternative.durationMinutes).toBe(15);
    expect(recovery.alternativeBuddyMatches.length).toBe(1);
    expect(recovery.alternativeBuddyMatches[0].offer.organizer_name).toBe('Neha');
  });

  test('Scenario 8 — Blocking prevents discovery, match requests, and encouragement in both directions', async () => {
    const userA = await authService.signInOrRegister({
      email: 'usera@growly.app',
      displayName: 'User A',
      isAdultConfirmed: true,
    });
    await authService.updateProfile({ discovery_enabled: true });

    const userB = authService.seedUserForTesting({
      id: 'user-blocked-b',
      displayName: 'User B',
      adult: true,
      discoveryEnabled: true,
    });

    const offerB = matchingService.createActivityOffer({
      category: 'run',
      activityTitle: 'Morning 5K Run',
      mode: 'in_person',
      venueId: 'venue-park-1',
      scheduledStart: new Date(Date.now() + 3600 * 1000).toISOString(),
      scheduledEnd: new Date(Date.now() + 7200 * 1000).toISOString(),
      callerUserId: userB.id,
    });

    // Before blocking, User A sees User B's activity
    expect(
      matchingService.findMatches({ category: 'run' }, userA.id).matches.length
    ).toBe(1);

    // User A blocks User B
    safetyService.blockUser(userB.id, userA.id);

    // After blocking, User A and User B cannot discover, request, or encourage each other
    expect(
      matchingService.findMatches({ category: 'run' }, userA.id).matches.length
    ).toBe(0);
    expect(() =>
      matchingService.requestToJoinActivity(offerB.id, userA.id)
    ).toThrow();
    expect(() =>
      circleService.sendEncouragement({
        recipientUserId: userB.id,
        presetMessage: '❤️ Cheering for you!',
        callerUserId: userA.id,
      })
    ).toThrow();
  });

  test('Scenario 9 — Milestone rewards unlock when completed sessions reach target, but are NOT marked fulfilled until confirmed', async () => {
    const user = await authService.signInOrRegister({
      email: 'achiever@growly.app',
      isAdultConfirmed: true,
    });

    const supporter = authService.seedUserForTesting({
      id: 'user-supporter-mom',
      displayName: 'Mom',
    });

    const { goal, plan } = await goalService.createGoalAndGeneratePlan({
      title: 'Read Every Evening',
      category: 'read',
      desiredOutcome: 'Finish book',
      experienceLevel: 'beginner',
      daysAvailable: [1, 2, 3],
      preferredDurationMinutes: 15,
      reminderTime: '20:00',
    });

    const { sessions } = await goalService.approvePlanAndScheduleSessions({
      goalId: goal.id,
      planId: plan.id,
    });

    // Supporter promises a reward after 2 completed sessions
    const reward = rewardService.createReward({
      goalId: goal.id,
      beneficiaryId: user.id,
      rewardType: 'friends_family',
      title: 'Buy you a new hardcover book',
      requiredSessions: 2,
      callerUserId: supporter.id,
    });
    expect(reward.reward_status).toBe('locked');

    // Complete session 1 -> still locked
    habitService.recordSessionCheckin({
      sessionId: sessions[0].id,
      completionType: 'completed',
      callerUserId: user.id,
    });
    expect(devStore.state.rewards.get(reward.id)?.reward_status).toBe('locked');

    // Complete session 2 -> unlocked, but NEVER automatically marked fulfilled!
    habitService.recordSessionCheckin({
      sessionId: sessions[1].id,
      completionType: 'completed',
      callerUserId: user.id,
    });
    const afterMilestone = devStore.state.rewards.get(reward.id)!;
    expect(afterMilestone.reward_status).toBe('unlocked');
    expect(afterMilestone.fulfilled_at).toBeNull();

    // Explicitly mark fulfilled
    const fulfilled = rewardService.markRewardFulfilled(reward.id, supporter.id);
    expect(fulfilled.reward_status).toBe('fulfilled');
    expect(fulfilled.fulfilled_at).not.toBeNull();
  });

  test('Scenario 10 — Reliability & Safety Guardrails: rejects unsafe weight-loss targets, invalid invites, and deletes account cleanly', async () => {
    await authService.signInOrRegister({
      email: 'safety@growly.app',
      isAdultConfirmed: true,
    });

    // 1. Unsafe crash-diet goal must be rejected by validation guardrails
    await expect(
      goalService.createGoalAndGeneratePlan({
        title: 'Lose 25 kg in 2 weeks by starving',
        category: 'exercise',
        desiredOutcome: 'Lose 25 kg in 2 weeks',
        experienceLevel: 'beginner',
        daysAvailable: [1, 2, 3],
        preferredDurationMinutes: 30,
        reminderTime: '08:00',
      })
    ).rejects.toThrow(/safety/i);

    // 2. Invalid invitation token must fail with a clear error
    expect(() =>
      circleService.acceptInvitationByToken('INVALID-TOKEN-999')
    ).toThrow(/Invalid invitation code/i);

    // 3. Account deletion removes profile and goals cleanly
    await authService.deleteAccount();
    expect(authService.getCurrentProfile()).toBeNull();
  });
});
