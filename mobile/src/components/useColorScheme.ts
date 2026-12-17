import { useColorScheme as useColorSchemeCore } from 'react-native';

import { useThemePreference } from '@/src/hooks/ThemePreferenceContext';

export const useColorScheme = (): 'light' | 'dark' => {
  const { preference } = useThemePreference();
  const systemScheme = useColorSchemeCore();
  if (preference === 'light' || preference === 'dark') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
};
