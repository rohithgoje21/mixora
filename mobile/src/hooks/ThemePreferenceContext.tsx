import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Appearance } from 'react-native';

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

  // Tells Android too, so the system bars (status and the 3-button nav strip)
  // match the app's choice instead of the phone's theme.
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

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
