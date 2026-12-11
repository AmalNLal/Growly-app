// ============================================================================
// iOS share extensions open Growly with a `growly://dataUrl=...` deep link.
// That isn't a screen, so send it to the root; ShareIntentHandler then reads
// the shared content from the native module.
// ============================================================================

import { getShareExtensionKey } from 'expo-share-intent';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) {
      return '/';
    }
  } catch {
    // Expo Go / module unavailable — fall through.
  }
  return path;
}
