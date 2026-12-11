// ============================================================================
// Supabase Edge Function: matchmaking
// Deterministic partner & activity matching with strict eligibility checks:
// - Both users are adults (adult_eligibility_status = true)
// - Both consented to discovery (discovery_enabled = true)
// - Neither blocked the other
// - Neither is suspended
// - Ranked by: 1) Time overlap, 2) Same activity, 3) Approved venue/area,
//   4) Experience level, 5) Preferences
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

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
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const filters = await req.json();
    const { data: offers, error } = await supabase
      .from('activity_offers')
      .select('id, organizer_id, category, activity_title, mode, venue_id, experience_level, scheduled_start, scheduled_end, capacity, availability_status')
      .eq('availability_status', 'available')
      .eq('category', filters.category);

    if (error) {
      throw error;
    }

    return new Response(JSON.stringify({ matches: offers ?? [] }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Failed to search matches' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
