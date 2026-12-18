import { useEffect, useState } from 'react';

import { getCapabilities, resolveBaseUrl } from '@/src/api/client';
import type { Capabilities } from '@/src/api/types';
import { getSettings } from '@/src/storage/settings';

// Used until /capabilities answers (or if an older server has no such
// endpoint): plain translation only, so nothing unsupported is offered.
export const BASIC_CAPABILITIES: Capabilities = {
  engine: 'unknown',
  tone: false,
  alternatives: false,
  alternative_notes: false,
  word_details: false,
  romanize: false,
  explain: false,
  ocr: false,
  transcribe: false,
  documents: false,
  max_targets: 1,
};

const cache = new Map<string, Capabilities>();

export async function loadCapabilities(): Promise<Capabilities> {
  const { backendUrlOverride } = await getSettings();
  const key = resolveBaseUrl(backendUrlOverride);
  const cached = cache.get(key);
  if (cached) return cached;
  try {
    const caps = await getCapabilities(backendUrlOverride);
    cache.set(key, caps);
    return caps;
  } catch {
    return BASIC_CAPABILITIES;
  }
}

/** What the current server supports; re-checked when `refreshKey` changes. */
export function useCapabilities(refreshKey?: unknown): Capabilities {
  const [caps, setCaps] = useState<Capabilities>(BASIC_CAPABILITIES);
  useEffect(() => {
    let active = true;
    loadCapabilities().then((loaded) => {
      if (active) setCaps(loaded);
    });
    return () => {
      active = false;
    };
  }, [refreshKey]);
  return caps;
}
