// ============================================================================
// Inspiration Service — turn a shared YouTube video into a habit goal draft
//
// Metadata source, in order:
//   1. Live: `fetch-inspiration` Edge Function (YouTube Data API: title,
//      description, tags, duration). The API key stays server-side.
//   2. Dev adapter / function unavailable: YouTube oEmbed (no key; title,
//      channel, thumbnail only).
//   3. Offline: video ID + thumbnail only — the user fills in the rest.
// All fetched text is treated as untrusted input and only used to suggest
// fields the user reviews before a plan is generated.
// ============================================================================

import { goalService, InspirationSuggestion } from '@/features/goals/goalService';
import { isLiveSupabaseConfigured, supabase } from '@/services/supabase';
import {
  canonicalYouTubeUrl,
  parseYouTubeVideoId,
  youTubeThumbnailUrl,
} from './youtube';

export interface VideoInspiration {
  provider: 'youtube';
  videoId: string;
  url: string;
  title: string | null;
  channelName: string | null;
  description: string | null;
  tags: string[];
  thumbnailUrl: string;
  durationSeconds: number | null;
  /** Which source supplied the details — lets the UI say how much it knows. */
  source: 'youtube_api' | 'oembed' | 'link_only';
}

export interface VideoInspirationSuggestion extends InspirationSuggestion {
  video: VideoInspiration;
}

type FetchFn = typeof fetch;

const MAX_TEXT = 2000;

function clean(value: unknown, max = MAX_TEXT): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim().slice(0, max);
  return trimmed || null;
}

function linkOnly(videoId: string): VideoInspiration {
  return {
    provider: 'youtube',
    videoId,
    url: canonicalYouTubeUrl(videoId),
    title: null,
    channelName: null,
    description: null,
    tags: [],
    thumbnailUrl: youTubeThumbnailUrl(videoId),
    durationSeconds: null,
    source: 'link_only',
  };
}

async function fetchFromEdgeFunction(videoId: string): Promise<VideoInspiration | null> {
  if (!isLiveSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.functions.invoke('fetch-inspiration', {
    body: { url: canonicalYouTubeUrl(videoId) },
  });
  if (error || !data?.data) return null;
  const d = data.data;
  return {
    ...linkOnly(videoId),
    title: clean(d.title, 200),
    channelName: clean(d.channelName, 120),
    description: clean(d.description),
    tags: Array.isArray(d.tags) ? d.tags.slice(0, 20).map(String) : [],
    thumbnailUrl: clean(d.thumbnailUrl, 500) ?? youTubeThumbnailUrl(videoId),
    durationSeconds: typeof d.durationSeconds === 'number' ? d.durationSeconds : null,
    source: d.source === 'oembed' ? 'oembed' : 'youtube_api',
  };
}

async function fetchFromOEmbed(videoId: string, fetchFn: FetchFn): Promise<VideoInspiration | null> {
  const endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
    canonicalYouTubeUrl(videoId)
  )}`;
  const res = await fetchFn(endpoint);
  if (!res.ok) return null;
  const d = await res.json();
  return {
    ...linkOnly(videoId),
    title: clean(d.title, 200),
    channelName: clean(d.author_name, 120),
    source: 'oembed',
  };
}

export const inspirationService = {
  async fetchVideoInspiration(
    input: string,
    fetchFn: FetchFn = fetch
  ): Promise<VideoInspiration | null> {
    const videoId = parseYouTubeVideoId(input);
    if (!videoId) return null;

    try {
      const fromServer = await fetchFromEdgeFunction(videoId);
      if (fromServer) return fromServer;
    } catch {
      // fall through to keyless lookup
    }
    try {
      const fromOEmbed = await fetchFromOEmbed(videoId, fetchFn);
      if (fromOEmbed) return fromOEmbed;
    } catch {
      // offline or private/removed video — still keep the link
    }
    return linkOnly(videoId);
  },

  /** Maps video details onto the existing Flow G goal suggestion. */
  buildSuggestion(video: VideoInspiration): VideoInspirationSuggestion {
    // Title and tags carry the strongest signal; description fills in context.
    const signal = [video.title, video.tags.join(' '), video.description]
      .filter(Boolean)
      .join(' ');
    const base = goalService.parseInspirationInput(signal);
    const matchedCategory = !(base.category === 'learn' && base.suggestedTitle === 'Practice new skill');

    let suggestedTitle = base.suggestedTitle;
    let suggestedOutcome = base.suggestedOutcome;
    if (!matchedCategory && video.title) {
      // No known category — anchor the habit to the video itself.
      suggestedTitle = `Practice: ${video.title}`.slice(0, 140);
      suggestedOutcome = 'Apply what this video teaches a little each day for 4 weeks';
    }

    return {
      suggestedTitle,
      suggestedOutcome,
      category: base.category,
      sourceUrl: video.url,
      video,
    };
  },

  async suggestFromLink(input: string, fetchFn: FetchFn = fetch): Promise<VideoInspirationSuggestion | null> {
    const video = await this.fetchVideoInspiration(input, fetchFn);
    return video ? this.buildSuggestion(video) : null;
  },
};
