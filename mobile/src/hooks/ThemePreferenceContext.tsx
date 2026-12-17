import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { getSettings, updateSettings } from '@/src/storage/settings';
import type { ThemePreference } from '@/src/storage/types';

type ContextValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemePreferenceContext = createContext<ContextValue>({
  preference: 'system',
  setPreference: () => {},
});

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    getSettings().then((settings) => setPreferenceState(settings.theme));
  }, []);

  function setPreference(next: ThemePreference) {
    setPreferenceState(next);
    updateSettings({ theme: next });
  }

  return (
    <ThemePreferenceContext.Provider value={{ preference, setPreference }}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
