-- ============================================================================
-- Growly — Development-Only Sample Data (Seed)
-- Safe approved venues for in-person discovery testing
-- ============================================================================

INSERT INTO public.venues (id, name, category, city, approximate_area, approved_status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Central Community Pool', 'swim', 'Bengaluru', 'Indiranagar', TRUE),
  ('11111111-1111-4111-8111-111111111102', 'Cubbon Park Morning Track', 'run', 'Bengaluru', 'Central', TRUE),
  ('11111111-1111-4111-8111-111111111103', 'Quiet Pages Reading Room', 'read', 'Bengaluru', 'Koramangala', TRUE),
  ('11111111-1111-4111-8111-111111111104', 'Greenline Fitness Studio', 'exercise', 'Mumbai', 'Bandra West', TRUE)
ON CONFLICT (id) DO NOTHING;
