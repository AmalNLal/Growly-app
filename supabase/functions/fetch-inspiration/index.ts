// ============================================================================
// Supabase Edge Function: fetch-inspiration
// Authenticated server-side lookup of a shared YouTube video's details so the
// app can turn it into a habit. Uses the YouTube Data API v3 when
// YOUTUBE_API_KEY is set (title, description, tags, duration) and falls back to
// keyless oEmbed (title, channel, thumbnail). Never downloads the video itself.
//
// Secret: supabase secrets set YOUTUBE_API_KEY=...
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const YOUTUBE_HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtu.be',
]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function parseVideoId(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;
  const seg = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (host.endsWith('youtu.be')) id = seg[0] ?? null;
  else if (seg[0] === 'watch') id = url.searchParams.get('v');
  else if (['shorts', 'live', 'embed', 'v'].includes(seg[0] ?? '')) id = seg[1] ?? null;
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function isoToSeconds(iso: string | undefined): number | null {
  const m = iso?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [, d, h, mi, s] = m.map((p) => (p ? Number(p) : 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const videoId = parseVideoId(String(body.url ?? '').slice(0, 500));
    if (!videoId) return json({ error: 'Please share a YouTube video link.', code: 'UNSUPPORTED_LINK' }, 400);

    const canonical = `https://www.youtube.com/watch?v=${videoId}`;
    const apiKey = Deno.env.get('YOUTUBE_API_KEY');

    if (apiKey) {
      const api = new URL('https://www.googleapis.com/youtube/v3/videos');
      api.searchParams.set('part', 'snippet,contentDetails');
      api.searchParams.set('id', videoId);
      api.searchParams.set('key', apiKey);
      const res = await fetch(api);
      if (res.ok) {
        const item = (await res.json()).items?.[0];
        if (!item) return json({ error: 'This video is private or unavailable.', code: 'VIDEO_UNAVAILABLE' }, 404);
        const s = item.snippet ?? {};
        return json({
          data: {
            videoId,
            url: canonical,
            title: s.title ?? null,
            channelName: s.channelTitle ?? null,
            description: typeof s.description === 'string' ? s.description.slice(0, 2000) : null,
            tags: Array.isArray(s.tags) ? s.tags.slice(0, 20) : [],
            thumbnailUrl: s.thumbnails?.high?.url ?? s.thumbnails?.default?.url ?? null,
            durationSeconds: isoToSeconds(item.contentDetails?.duration),
            source: 'youtube_api',
          },
        });
      }
      // Quota exhausted or key misconfigured — degrade to oEmbed below.
    }

    const oembed = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonical)}`
    );
    if (!oembed.ok) return json({ error: 'This video is private or unavailable.', code: 'VIDEO_UNAVAILABLE' }, 404);
    const o = await oembed.json();
    return json({
      data: {
        videoId,
        url: canonical,
        title: o.title ?? null,
        channelName: o.author_name ?? null,
        description: null,
        tags: [],
        thumbnailUrl: o.thumbnail_url ?? null,
        durationSeconds: null,
        source: 'oembed',
      },
    });
  } catch {
    return json({ error: 'Unable to read this video right now. Please try again.' }, 500);
  }
});
