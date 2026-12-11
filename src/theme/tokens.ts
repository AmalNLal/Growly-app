// ============================================================================
// Growly Design Tokens & Branding Configuration
// Branding is centralized here so the working name "Growly" and visual palette
// can be updated in one place.
// ============================================================================

export const BRAND = {
  name: process.env.EXPO_PUBLIC_APP_NAME || 'Growly',
  tagline: 'Small daily actions. Lasting habits.',
  supportEmail: 'support@growly.app',
} as const;

export const COLORS = {
  background: '#F7F8F4', // Warm white
  primary: '#398D74', // Soft green
  primaryDark: '#2B6E5A',
  primaryLight: '#E3F1EC',
  text: '#24344B', // Dark navy
  textSecondary: '#5A6B82',
  textMuted: '#8795A8',
  accent: '#F3D79E', // Soft gold
  accentDark: '#C99E44',
  surface: '#FFFFFF',
  secondarySurface: '#E9EDEA', // Light gray
  border: '#DCE2DE',
  success: '#398D74',
  warning: '#E09F3E',
  danger: '#D9534F',
  white: '#FFFFFF',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  h1: { fontSize: 26, fontWeight: '700' as const, lineHeight: 32 },
  h2: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  h3: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 21 },
  bodyMedium: { fontSize: 15, fontWeight: '600' as const, lineHeight: 21 },
  caption: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18 },
  small: { fontSize: 11, fontWeight: '500' as const, lineHeight: 15 },
} as const;

export const TOUCH_TARGET = {
  minHeight: 48,
  minWidth: 48,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#24344B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;
