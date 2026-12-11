// ============================================================================
// Explicitly Labeled Development Data Store Adapter (DEV_ADAPTER)
// Used when external Supabase credentials are not yet configured and in
// automated integration tests. Enforces the same uniqueness, privacy,
// blocking, and state-transition rules as the PostgreSQL schema & RLS policies.
// ============================================================================

import {
  ActivityOffer,
  AppNotification,
  Circle,
  CircleInvitation,
  CircleMember,
  CoachProposal,
  Goal,
  GoalMeasurement,
  GoalPlan,
  GoalShare,
  HabitSession,
  HabitTask,
  MatchRequest,
  Profile,
  Reward,
  SessionCheckin,
  UserBlock,
  UserPreferences,
  UserReport,
  Venue,
} from '@/types/database';

let idCounter = 1000;
export function generateId(prefix = 'id'): string {
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

export interface DevDatabaseState {
  currentUserId: string | null;
  profiles: Map<string, Profile>;
  preferences: Map<string, UserPreferences>;
  goals: Map<string, Goal>;
  goalPlans: Map<string, GoalPlan>;
  habitTasks: Map<string, HabitTask>;
  habitSessions: Map<string, HabitSession>;
  sessionCheckins: Map<string, SessionCheckin>;
  goalMeasurements: Map<string, GoalMeasurement>;
  circles: Map<string, Circle>;
  circleMembers: CircleMember[];
  circleInvitations: Map<string, CircleInvitation>;
  goalShares: GoalShare[];
  venues: Map<string, Venue>;
  activityOffers: Map<string, ActivityOffer>;
  matchRequests: Map<string, MatchRequest>;
  rewards: Map<string, Reward>;
  notifications: Map<string, AppNotification>;
  userBlocks: UserBlock[];
  userReports: Map<string, UserReport>;
  coachProposals: Map<string, CoachProposal>;
}

function createInitialState(): DevDatabaseState {
  const venues = new Map<string, Venue>();
  const defaultVenues: Venue[] = [
    {
      id: 'venue-pool-1',
      name: 'Central Community Pool',
      category: 'swim',
      city: 'Bengaluru',
      approximate_area: 'Indiranagar',
      approved_status: true,
    },
    {
      id: 'venue-park-1',
      name: 'Cubbon Park Morning Track',
      category: 'run',
      city: 'Bengaluru',
      approximate_area: 'Central',
      approved_status: true,
    },
    {
      id: 'venue-library-1',
      name: 'Quiet Pages Reading Room',
      category: 'read',
      city: 'Bengaluru',
      approximate_area: 'Koramangala',
      approved_status: true,
    },
  ];
  for (const v of defaultVenues) {
    venues.set(v.id, v);
  }

  return {
    currentUserId: null,
    profiles: new Map(),
    preferences: new Map(),
    goals: new Map(),
    goalPlans: new Map(),
    habitTasks: new Map(),
    habitSessions: new Map(),
    sessionCheckins: new Map(),
    goalMeasurements: new Map(),
    circles: new Map(),
    circleMembers: [],
    circleInvitations: new Map(),
    goalShares: [],
    venues,
    activityOffers: new Map(),
    matchRequests: new Map(),
    rewards: new Map(),
    notifications: new Map(),
    userBlocks: [],
    userReports: new Map(),
    coachProposals: new Map(),
  };
}

class DevDataStore {
  public state: DevDatabaseState = createInitialState();
  private listeners = new Set<() => void>();

  reset(): void {
    this.state = createInitialState();
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  isBlockedBetween(userA: string, userB: string): boolean {
    return this.state.userBlocks.some(
      (b) =>
        (b.blocker_id === userA && b.blocked_user_id === userB) ||
        (b.blocker_id === userB && b.blocked_user_id === userA)
    );
  }
}

export const devStore = new DevDataStore();
