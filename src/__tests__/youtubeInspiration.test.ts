import { inspirationService } from '@/features/inspiration/inspirationService';
import {
  extractFirstUrl,
  parseIsoDurationSeconds,
  parseYouTubeVideoId,
} from '@/features/inspiration/youtube';

jest.mock('@/services/supabase', () => ({ isLiveSupabaseConfigured: false, supabase: null }));

const ID = 'dQw4w9WgXcQ';

describe('YouTube link parsing', () => {
  test.each([
    [`https://youtu.be/${ID}?si=tracking123`],
    [`https://www.youtube.com/watch?v=${ID}&t=42s`],
    [`https://m.youtube.com/watch?v=${ID}`],
    [`https://youtube.com/shorts/${ID}?feature=share`],
    [`https://www.youtube.com/live/${ID}`],
    [`https://www.youtube.com/embed/${ID}`],
    [`https://music.youtube.com/watch?v=${ID}`],
    [`Check out this workout! https://youtu.be/${ID}`],
  ])('extracts the video id from %s', (input) => {
    expect(parseYouTubeVideoId(input)).toBe(ID);
  });

  test.each([
    ['https://www.instagram.com/reel/abc123/'],
    ['https://www.youtube.com/@somechannel'],
    ['https://www.youtube.com/watch?v=short'],
    [`https://evil-youtube.com/watch?v=${ID}`],
    ['learn freestyle swimming'],
  ])('rejects %s', (input) => {
    expect(parseYouTubeVideoId(input)).toBeNull();
  });

  test('extracts URL from shared text and trims trailing punctuation', () => {
    expect(extractFirstUrl(`Watch this: https://youtu.be/${ID}.`)).toBe(`https://youtu.be/${ID}`);
  });

  test('parses ISO durations', () => {
    expect(parseIsoDurationSeconds('PT1H2M3S')).toBe(3723);
    expect(parseIsoDurationSeconds('PT45S')).toBe(45);
    expect(parseIsoDurationSeconds('bogus')).toBeNull();
  });
});

describe('YouTube video → habit suggestion', () => {
  const okFetch = (body: object) =>
    jest.fn().mockResolvedValue({ ok: true, json: async () => body }) as unknown as typeof fetch;

  test('uses oEmbed in dev mode and maps a cooking video to a cooking habit', async () => {
    const fetchFn = okFetch({ title: 'Easy 20-minute healthy meal prep recipes', author_name: 'Chef Sam' });
    const suggestion = await inspirationService.suggestFromLink(`https://youtu.be/${ID}?si=x`, fetchFn);

    expect(suggestion).not.toBeNull();
    expect(suggestion!.category).toBe('cook');
    expect(suggestion!.video.source).toBe('oembed');
    expect(suggestion!.video.channelName).toBe('Chef Sam');
    // Stored link is canonical, without tracking params
    expect(suggestion!.sourceUrl).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });

  test('anchors the habit to the video title when no category matches', async () => {
    const fetchFn = okFetch({ title: 'How to draw portraits', author_name: 'Art Lab' });
    const suggestion = await inspirationService.suggestFromLink(`https://youtu.be/${ID}`, fetchFn);
    expect(suggestion!.suggestedTitle).toBe('Practice: How to draw portraits');
  });

  test('keeps the link when the video details cannot be fetched', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    const suggestion = await inspirationService.suggestFromLink(`https://youtu.be/${ID}`, fetchFn);
    expect(suggestion!.video.source).toBe('link_only');
    expect(suggestion!.video.thumbnailUrl).toContain(ID);
  });

  test('returns null for non-YouTube input', async () => {
    const fetchFn = jest.fn() as unknown as typeof fetch;
    expect(await inspirationService.suggestFromLink('https://example.com/post', fetchFn)).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
