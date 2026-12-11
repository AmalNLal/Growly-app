// ============================================================================
// Feature Flags Configuration
// Keeps Phase 2 / Phase 3 features cleanly controlled without broken links
// ============================================================================

export const FEATURE_FLAGS = {
  enablePhase2Discovery:
    process.env.EXPO_PUBLIC_ENABLE_PHASE2_DISCOVERY !== 'false',
  enablePhase2Rewards:
    process.env.EXPO_PUBLIC_ENABLE_PHASE2_REWARDS !== 'false',
  // Sponsored partner rewards remain disabled until genuine partnerships exist
  enableSponsoredRewards:
    process.env.EXPO_PUBLIC_ENABLE_SPONSORED_REWARDS === 'true',
  enableExternalCalendarSync: false,
  enableNativeShareSheet: false,
} as const;
