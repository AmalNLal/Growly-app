// ============================================================================
// YouTube link helpers (pure, no network)
// Recognises the link formats the YouTube app and website share:
//   youtu.be/ID, youtube.com/watch?v=ID, /shorts/ID, /live/ID, /embed/ID,
//   m.youtube.com, music.youtube.com — and links embedded in shared text
//   such as "Check this out https://youtu.be/ID?si=abc".
// ============================================================================

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
]);

/** Pulls the first http(s) URL out of free text (share sheets often add a message). */
export function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  return match ? match[0].replace(/[).,!?]+$/, '') : null;
}

/** Returns the 11-character YouTube video ID, or null if the input is not a YouTube video link. */
export function parseYouTubeVideoId(input: string): string | null {
  const candidate = extractFirstUrl(input.trim()) ?? input.trim();
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;

  let id: string | null = null;
  const segments = url.pathname.split('/').filter(Boolean);

  if (host.endsWith('youtu.be')) {
    id = segments[0] ?? null;
  } else if (segments[0] === 'watch') {
    id = url.searchParams.get('v');
  } else if (['shorts', 'live', 'embed', 'v'].includes(segments[0] ?? '')) {
    id = segments[1] ?? null;
  }

  return id && VIDEO_ID_PATTERN.test(id) ? id : null;
}

export function isYouTubeLink(input: string): boolean {
  return parseYouTubeVideoId(input) !== null;
}

/** Canonical, tracking-free link we store with the goal. */
export function canonicalYouTubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/** Converts an ISO-8601 duration from the YouTube Data API (e.g. "PT1H2M3S") to seconds. */
export function parseIsoDurationSeconds(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const match = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return null;
  const [, d, h, m, s] = match.map((part) => (part ? Number(part) : 0));
  return d * 86400 + h * 3600 + m * 60 + s;
}
