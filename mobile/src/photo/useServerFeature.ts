import { useCallback, useEffect, useState } from 'react';

import { loadCapabilities } from '@/src/hooks/useCapabilities';

/**
 * Whether the server supports a feature: null while checking. Unlike
 * useCapabilities(), it tells "still checking" apart from "not supported",
 * so the screen doesn't flash an "unavailable" message on open.
 */
export function useServerFeature(feature: 'ocr' | 'documents') {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadCapabilities().then((caps) => {
      if (active) setAvailable(caps[feature]);
    });
    return () => {
      active = false;
    };
  }, [feature, attempt]);

  const recheck = useCallback(() => {
    setAvailable(null);
    setAttempt((n) => n + 1);
  }, []);

  return { available, recheck };
}
