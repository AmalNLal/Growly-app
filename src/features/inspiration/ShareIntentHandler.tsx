// ============================================================================
// Receives links shared into Growly from other apps (YouTube "Share" →
// Growly) and opens Create Goal prefilled from the video.
// Requires a development/production build — disabled in Expo Go, which
// cannot load the native share-intent module.
// ============================================================================

import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { extractFirstUrl } from './youtube';

export function ShareIntentHandler() {
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (!hasShareIntent) return;
    const shared = shareIntent.webUrl ?? extractFirstUrl(shareIntent.text ?? '') ?? shareIntent.text ?? '';
    resetShareIntent();
    if (shared.trim()) {
      router.push({ pathname: '/goals/create', params: { sharedUrl: shared.trim().slice(0, 500) } });
    }
  }, [hasShareIntent, shareIntent, resetShareIntent, router]);

  return null;
}
