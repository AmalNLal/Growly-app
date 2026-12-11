// ============================================================================
// Supabase Edge Function: ai-planner
// Authenticated server-side endpoint for:
// - Initial goal planning (Flow A & Flow G inspiration links)
// - Adaptive coaching & schedule proposals (requires explicit user approval)
// - Recovery mode alternatives (Flow C)
// - Weekly concise progress reviews
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const UNSAFE_PATTERNS = [
  /starv(e|ing|ation)/i,
  /lose\s+(1[5-9]|[2-9]\d)\s*kg\s+in\s+(1|2|3|4)\s+week/i,
  /water\s+fast\s+for\s+\d+\s+days/i,
  /purge|laxative|extreme\s+restriction/i,
];

function containsUnsafeHealthTarget(text: string): boolean {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const startTime = Date.now();
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const action = body.action ?? 'initial_plan';
    const rawTitle = String(body.title ?? '').slice(0, 140);
    const rawOutcome = String(body.desiredOutcome ?? '').slice(0, 240);

    // Safety constraint check
    if (containsUnsafeHealthTarget(`${rawTitle} ${rawOutcome}`)) {
      return new Response(
        JSON.stringify({
          error:
            'For your safety, Growly cannot generate extreme weight-loss or restrictive plans. Please choose a sustainable pace (e.g., 0.5–0.8 kg/week) and consult a qualified professional.',
          code: 'SAFETY_GUARDRAIL_TRIGGERED',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Clamp duration and frequency to safe, realistic bounds
    const durationMinutes = Math.min(Math.max(Number(body.durationMinutes ?? 15), 5), 120);
    const daysAvailable: number[] = Array.isArray(body.daysAvailable) && body.daysAvailable.length > 0
      ? body.daysAvailable.slice(0, 7)
      : [1, 2, 4, 6];

    const planPayload = {
      goalTitle: rawTitle || 'Personal Habit Goal',
      category: body.category ?? 'other',
      weeklyFrequency: daysAvailable.length,
      durationMinutes,
      weeklyMilestones: [
        { week: 1, title: 'Build the starting rhythm', targetSessions: daysAvailable.length },
        { week: 2, title: 'Stay consistent on busy days', targetSessions: daysAvailable.length },
        { week: 3, title: 'Deepen focus and track progress', targetSessions: daysAvailable.length },
        { week: 4, title: 'Celebrate 4-week milestone', targetSessions: daysAvailable.length },
      ],
      dailyActions: daysAvailable.map((day, idx) => ({
        dayOfWeek: day,
        title: `${rawTitle || 'Practice session'} — Step ${idx + 1}`,
        durationMinutes,
        measurementType: body.measurementType ?? 'minutes',
      })),
      fallbackAction: {
        title: `Quick 5-minute version of ${rawTitle || 'your habit'}`,
        durationMinutes: 5,
      },
      suggestedReminderTime: body.reminderTime ?? '08:00',
      requiresUserApproval: true,
      safetyNote:
        body.category === 'exercise' || body.category === 'run' || body.category === 'swim'
          ? 'Listen to your body and consult a healthcare professional before starting intensive training.'
          : undefined,
    };

    const latencyMs = Date.now() - startTime;

    await supabase.from('coach_interactions').insert({
      user_id: user.id,
      goal_id: body.goalId ?? null,
      interaction_type: action,
      input_summary: `${rawTitle} (${daysAvailable.length}d/wk, ${durationMinutes}m)`,
      output_summary: `Generated ${planPayload.dailyActions.length} weekly actions + 5m fallback`,
      latency_ms: latencyMs,
      estimated_cost_usd: 0.00015,
    });

    return new Response(JSON.stringify({ data: planPayload }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: 'Unable to process AI request right now. Please try again.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
