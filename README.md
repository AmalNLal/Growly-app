# Growly — AI Habit & Social Accountability Platform

Growly helps people turn personal goals and saved inspiration into lasting habits through simple daily actions, adaptive AI guidance, gentle social accountability, backup activity partners, and milestone rewards.

---

## 1. Architecture Overview

- **Mobile Application (`src/`)**: React Native + Expo SDK 52 + TypeScript + Expo Router.
  - `src/app/`: All 18 mobile screens organized across `(auth)`, `(tabs)`, `goals`, `circles`, `discover`, `activities`, `coach`, `calendar`, `progress`, `rewards`, `notifications`, and `safety`.
  - `src/components/`: 20 reusable, accessible minimalist UI components built on centralized design tokens (`#F7F8F4` Warm White, `#398D74` Soft Green, `#24344B` Dark Navy, `#F3D79E` Soft Gold, `#E9EDEA` Secondary Gray).
  - `src/features/`: Domain services for `goals`, `habits`, `coach`, `circles`, `discovery`, `rewards`, and `notifications`.
  - `src/services/`: Authentication (`authService.ts`), safety & blocking (`safetyService.ts`), Supabase client (`supabase.ts`), and an explicitly labeled local Development Adapter (`devStore.ts`) for offline/local execution before third-party credentials are configured.
- **Database & Backend (`supabase/`)**:
  - `supabase/migrations/20261031000001_initial_schema.sql`: Complete 24-table PostgreSQL schema with UUID keys, foreign keys, indexes, and uniqueness constraints preventing duplicate check-ins and duplicate invitations.
  - `supabase/migrations/20261031000002_rls_policies.sql`: Row Level Security (RLS) enforcing private-by-default goals, per-goal sharing, bidirectional block filtering, and adult-only opt-in discovery.
  - `supabase/functions/ai-planner/index.ts` & `supabase/functions/matchmaking/index.ts`: Authenticated Supabase Edge Functions for server-side AI plan generation and deterministic activity matching.
- **Admin Dashboard (`admin/`)**:
  - Separate Next.js + TypeScript web interface with role-based admin authorization and audit logging across 3 pages:
    1. `/users-reports` — User search, safety report triage, account suspension
    2. `/activities` — Public activity & venue moderation
    3. `/rewards-partners` — Partner reward campaign & fulfillment management

---

## 2. Setup & Local Development

### Prerequisites

- Node.js 20+ and npm (or pnpm)
- Expo CLI (`npx expo`)
- Supabase CLI (for running local Postgres migrations and Edge Functions)

### Step 1 — Install dependencies

```bash
npm install
```

### Step 2 — Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

> **Development Adapter Note:** If `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are left at their placeholder values, Growly automatically runs against its explicitly labeled local Development Adapter (`src/services/devStore.ts`) so you can test all 18 screens and run automated tests immediately without external credentials.

### Step 3 — Run validation and tests

```bash
npm run typecheck
npm test
```

### Step 4 — Start the mobile app

```bash
npm start
```

### Sharing YouTube videos into Growly

In YouTube, tap **Share → Growly**. Growly opens *Build a Habit* with the video's details and a suggested habit filled in, and the user reviews them before a plan is generated. Pasting a YouTube link into the inspiration box does the same.

- Sharing needs a development build (`eas build --profile development`). Expo Go can't load the share module, so sharing is turned off there, but pasting links still works.
- **iOS:** `expo-share-intent` needs its `xcode` patch applied with `patch-package` before iOS builds. See the library README, section "Requirement: patch-package".

---

## 3. Production Configuration Checklist

Before deploying to production:

1. **Supabase Database**:
   - Run `supabase db push` to apply `20261031000001_initial_schema.sql` and `20261031000002_rls_policies.sql`.
   - Run `supabase/tests/rls_and_schema.test.sql` to verify Row Level Security on all 24 tables.
2. **Server-Side AI & Secrets**:
   - Set `OPENAI_API_KEY` in Supabase Edge Function secrets (`supabase secrets set OPENAI_API_KEY=...`). Never place AI keys in `.env.local` or client code.
   - Set `YOUTUBE_API_KEY` (YouTube Data API v3, Google Cloud Console) so shared videos include description, tags and duration: `supabase secrets set YOUTUBE_API_KEY=...`. Without it, `fetch-inspiration` falls back to oEmbed (title and channel only).
   - Deploy Edge Functions: `supabase functions deploy ai-planner`, `supabase functions deploy matchmaking` and `supabase functions deploy fetch-inspiration`.
3. **Push Notifications**:
   - Configure APNs (iOS) and FCM (Android) credentials in Expo EAS (`eas credentials`).
4. **Mobile Builds (Android & iOS)**:
   - Development build: `eas build --profile development --platform all`
   - Production build: `eas build --profile production --platform all`
5. **Admin Web Console**:
   - `cd admin && npm install && npm run build && npm start`
